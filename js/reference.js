/* ============================================================
   reference.js — a well-played day, computed headlessly
   Used twice: as the ghost line in the debrief, and as the
   winnability audit that keeps every scenario fair.
   ============================================================ */

import { Game } from './game.js';
import { iob, cob, glucoseRate } from './model.js';
import { FOOD_MAP } from './data.js';

const carbsOf = (opt) =>
  (opt.eat || []).reduce((n, it) => n + (FOOD_MAP[it.food]?.carbs || 0) * (it.n || 1), 0);

const effectWeight = (opt) => {
  if (opt.tempBasal) return Math.abs(opt.tempBasal.percent - 100) / 20;
  if (opt.effect) return Math.abs(opt.effect.value || 0);
  return 0;
};

/**
 * What a careful player picks: a normal portion at meals, the mildest
 * physiological change otherwise, and the calm option when the only
 * alternatives are skipping or indulging.
 */
export function chooseOption(ev) {
  const usable = ev.options.filter((o) => !o.danger);
  if (!usable.length) return ev.options[0];

  if (ev.kind === 'meal') {
    // a careful player eats the meal, then doses for it — declining to a salad
    // is not the skill this game teaches, and it would make every dinner easy
    const real = usable.filter((o) => carbsOf(o) >= 20);
    const pool = real.length ? real : usable;
    return pool.reduce(
      (best, o) => (Math.abs(carbsOf(o) - 45) < Math.abs(carbsOf(best) - 45) ? o : best),
      pool[0],
    );
  }

  const changing = usable.filter((o) => o.effect || o.tempBasal);
  if (changing.length) {
    return changing.reduce((best, o) => (effectWeight(o) < effectWeight(best) ? o : best), changing[0]);
  }
  return usable.find((o) => o.skip) || usable[0];
}

const roundHalf = (v) => Math.round(v * 2) / 2;

/**
 * Plays a scenario with the habits the game teaches: bolus about twelve
 * minutes before eating, count the carbs, never dose on top of active
 * insulin, and correct only when nothing is still absorbing.
 */
export function playReferenceDay(scenario) {
  const game = new Game();
  game.start(scenario);
  game.begin();

  const { profile, rapid } = scenario;
  const plan = new Map(game.events.map((e) => [e.id, chooseOption(e)]));
  const preBolused = new Set();
  let basalToppedUp = false;
  let lastRescue = -999;
  // counted, not assumed: tests/reference.test.mjs asserts that every way of
  // catching a low is actually used by at least one scenario
  const rescues = { low: 0, fastFall: 0 };

  let pending = null;
  game.on('event', (ev) => { pending = ev; });

  const dose = (units) => {
    const u = roundHalf(Math.max(0, units));
    if (u >= 0.5) game.bolus(u, rapid);
  };

  // carbs to cover, minus what is already on board; a meal eaten at a low
  // needs less, a meal eaten high needs a little more
  const mealDose = (carbs) => {
    const g = game.state.g;
    let units = carbs / profile.icr;
    if (g < 90) units *= 0.6;
    else if (g > 180) units += Math.min(2, (g - 170) / profile.isf);
    return units - iob(game.state);
  };

  const limit = scenario.duration + 20 * (scenario.events.length + 2) + 30;
  let guard = 0;
  while (game.status !== 'ended' && guard++ < limit) {
    if (game.status === 'event' && pending) {
      const ev = pending;
      pending = null;
      const opt = plan.get(ev.id) || chooseOption(ev);
      if (ev.kind === 'meal' && !preBolused.has(ev.id)) dose(mealDose(carbsOf(opt)));
      // a cake at a birthday is still carbohydrate: a careful player doses for it
      // too, a little under, because the arrival time is less predictable
      else if (ev.kind !== 'meal' && carbsOf(opt) > 0) dose(mealDose(carbsOf(opt)) * 0.9);
      // on injections the only way to answer a sustained rise is more long-acting
      // insulin; half a day of corrections never fixes a basal that is too low
      if (scenario.basalMode === 'injection' && !basalToppedUp && ev.kind !== 'meal'
        && game.state.t >= 240 && game.state.g > 180) {
        game.basalInjection(2);
        basalToppedUp = true;
      }
      game.applyOption(opt, ev);
      continue;
    }
    if (game.status !== 'running') break;

    const t = game.state.t;
    const soon = game.events.find((e) => !game.fired.has(e.id) && e.at - t === 12);
    if (soon && soon.kind === 'meal') {
      dose(mealDose(carbsOf(plan.get(soon.id) || chooseOption(soon))));
      preBolused.add(soon.id);
    } else if (t % 5 === 0 && cob(game.state) < 6 && t - lastRescue > 20
      && glucoseRate(game.state, game.profile) < 0.2
      && (game.state.g < 85 || (game.state.g < 115 && glucoseRate(game.state, game.profile) < -0.6))) {
      // two cases, both careful: already low, or 110 and falling fast — with a
      // steep slope a level that looks fine now is a low thirty minutes later
      // a careful player treats a low early and rechecks: 12 g now, another 12 g
      // in twenty-five minutes if the line is still falling, which is what keeps
      // a night with alcohol on board from reaching 54
      rescues[game.state.g < 85 ? 'low' : 'fastFall'] += 1;
      game.eat([{ food: 'glukozTablet' }]);
      lastRescue = t;
    } else if (t % 20 === 0 && game.state.g > 170 && iob(game.state) < 0.6 && cob(game.state) < 12
      && glucoseRate(game.state, game.profile) > -0.3) {
      // correct towards 150, and only when nothing else is still arriving
      dose(Math.min(3, (game.state.g - 150) / profile.isf));
    }

    // a pump can lean on a temporary basal during exercise, which is exactly
    // what the scenario is trying to teach
    if (scenario.basalMode === 'pump' && t % 5 === 0) {
      const exercising = game.state.effects.some((e) => e.type === 'exercise' && t >= e.from && t < e.to);
      const temp = game.state.tempBasal && t < game.state.tempBasal.until;
      if (exercising && !temp) game.tempBasal(60, 90);
    }

    game.advanceTime(1);
  }

  // the choices the careful day made, so the debrief can show the difference
  game.result.referenceChoices = [...plan.entries()].map(([id, opt]) => {
    const ev = game.events.find((e) => e.id === id);
    return {
      id,
      at: ev ? ev.at : 0,
      title: ev ? ev.title : '',
      label: opt.label,
      index: ev ? ev.options.indexOf(opt) : -1,
    };
  });
  game.result.rescues = rescues;
  return game.result;
}

/** Compact summary used by the audit tool and the tests. */
export function referenceSummary(scenario) {
  const result = playReferenceDay(scenario);
  if (!result) return null;
  return {
    id: scenario.id,
    title: scenario.title,
    difficulty: scenario.difficulty,
    tir: result.tir,
    score: result.score,
    grade: result.grade,
    severe: result.minutes.severe,
    low: result.minutes.low,
  };
}

