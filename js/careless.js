/* ============================================================
   careless.js — a day played with the common mistakes
   Headless, deterministic, and deliberately not a villain: this
   player eats, doses and corrects, just at the wrong times. The
   lesson audit plays it to check that a day actually punishes the
   mistake it claims to teach.
   ============================================================ */

import { Game } from './game.js';
import { FOOD_MAP } from './data.js';

const carbsOf = (opt) =>
  (opt.eat || []).reduce((n, it) => n + (FOOD_MAP[it.food]?.carbs || 0) * (it.n || 1), 0);

/** The biggest plate at a meal, the most disruptive change otherwise. */
export function chooseCareless(ev) {
  // the "do nothing" options are not mistakes to test; skipping them keeps the
  // audit about ordinary habits rather than about ignoring an alarm
  const usable = ev.options.filter((o) => !o.danger);
  if (!usable.length) return ev.options[0];

  if (ev.kind === 'meal') {
    return usable.reduce((worst, o) => (carbsOf(o) > carbsOf(worst) ? o : worst), usable[0]);
  }
  // away from the table the careless habit is doing nothing: keep the full basal,
  // let the dip settle, keep walking. The warning is the thing being ignored.
  const idle = usable.filter((o) => o.skip && !o.eat);
  if (idle.length) return idle[0];
  const changing = usable.filter((o) => o.effect || o.tempBasal);
  if (changing.length) {
    const weight = (o) =>
      Math.abs(o.tempBasal ? o.tempBasal.percent - 100 : 0) + Math.abs((o.effect && o.effect.value) || 0) * 100;
    return changing.reduce((least, o) => (weight(o) < weight(least) ? o : least), changing[0]);
  }
  return usable[0];
}

const roundHalf = (v) => Math.round(v * 2) / 2;

/**
 * Eats first and doses 25 minutes later, chases every high with 3 U while the
 * last dose is still active, and never treats a low.
 */
export function playCarelessDay(scenario) {
  const game = new Game();
  game.start(scenario);
  game.begin();

  const { profile, rapid } = scenario;
  const late = [];
  let pending = null;
  game.on('event', (ev) => { pending = ev; });

  const limit = scenario.duration + 20 * (scenario.events.length + 2) + 30;
  let guard = 0;
  let lastChase = -999;

  while (game.status !== 'ended' && guard++ < limit) {
    if (game.status === 'event' && pending) {
      const ev = pending;
      pending = null;
      const opt = chooseCareless(ev);
      const carbs = carbsOf(opt);
      if (ev.kind === 'meal' && carbs > 0) late.push({ at: game.state.t + 25, u: carbs / profile.icr });
      game.applyOption(opt, ev);
      continue;
    }
    if (game.status !== 'running') break;

    while (late.length && late[0].at <= game.state.t) {
      game.bolus(roundHalf(late.shift().u), rapid);
    }

    // a high feels like an argument for more insulin, even with insulin on board
    if (game.state.t % 20 === 0 && game.state.t - lastChase >= 20 && game.state.g > 200) {
      game.bolus(3, rapid);
      lastChase = game.state.t;
    }

    game.advanceTime(1);
  }

  return game.result;
}
