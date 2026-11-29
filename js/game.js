/* ============================================================
   game.js — state, time flow, scoring
   ============================================================ */

import * as M from './model.js';
import { FOOD_MAP, SCENARIOS } from './data.js';
import { explainLows } from './review.js';
import { dayMetrics } from './metrics.js';

const FORECAST_LABEL = { low: 'below 70', range: '70–180', high: 'above 180' };
const classify = (g) => (g < 70 ? 'low' : g > 180 ? 'high' : 'range');

const clock = (startMin, t) => {
  const m = ((Math.round(startMin + t) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

export class Game {
  constructor() {
    this.listeners = {};
    this.status = 'select';
    this.speed = 1;
    this.reset();
  }

  on(evt, fn) { (this.listeners[evt] ||= []).push(fn); }
  emit(evt, payload) { (this.listeners[evt] || []).forEach((f) => f(payload)); }

  reset() {
    this.scenario = null;
    this.profile = null;
    this.state = null;
    this.status = 'select';
    this.stackEvents = 0;
    this.preBoluses = 0;
    this.totalInsulin = 0;
    this.mealsEaten = 0;
    this.prediction = [];
    this.predTick = -99;
    // the forecast frozen at the last decision, and the promise it made
    this.decisionForecast = null;
    this.pendingForecast = null;
    // one step back, for the dose that was typed instead of intended
    this.undoSnap = null;
    this.lastBolusAt = -999;
    this.lastMealAt = -999;
    this.result = null;
    this.fired = new Set();
    // the situation currently waiting for an answer, if any
    this.pendingEventId = null;
    this.logs = [];
    this.actions = [];
    this.silent = false;
    this.predictions = [];
  }

  /* ---------- setup ---------- */

  start(scenario) {
    this.reset();
    this.scenario = scenario;
    this.profile = {
      ...scenario.profile,
      basalMode: scenario.basalMode,
      carbGain: 4.0 * (70 / scenario.profile.weight),
    };
    this.state = M.createState(this.profile);

    for (const eff of scenario.startEffects || []) {
      M.addEffect(this.state, { ...eff, from: 0 });
    }

    if (scenario.basalMode === 'injection') {
      this.state.basalInfusion = 0;
      const daily = Math.round(scenario.profile.basalRate * 24);
      const dose = M.addBasalInjection(this.state, daily, 'glarjin');
      dose.t0 = -150;
      this.totalInsulin += daily;
    }

    this.events = scenario.events
      .map((e, i) => ({ ...e, id: `${scenario.id}:${i}` }))
      .sort((a, b) => a.at - b.at);

    this.status = 'intro';
    this.log('note', 'Scenario started', '🚩');
    this.recomputePrediction();
    this.emit('start', scenario);
  }

  begin() {
    if (this.status === 'intro') this.status = 'running';
    this.emit('change');
  }

  /* ---------- time ---------- */

  advanceTime(n) {
    let stopped = false;
    for (let i = 0; i < n; i++) {
      if (this.status !== 'running') { stopped = true; break; }
      if (this.state.t >= this.scenario.duration) { this.finish(); stopped = true; break; }

      const ev = this.events.find((e) => !this.fired.has(e.id) && e.at === this.state.t);
      if (ev) {
        this.fired.add(ev.id);
        this.pendingEventId = ev.id;
        this.status = 'event';
        this.emit('event', ev);
        stopped = true;
        break;
      }

      const before = this.state.g;
      M.advance(this.state, this.profile, 1);
      this.postMinute(before);
      this.resolvePredictions();
      this.checkForecast();

      if (this.state.t >= this.scenario.duration) {
        this.finish();
        stopped = true;
        break;
      }
    }
    if (this.state && this.state.t - this.predTick >= 5) this.recomputePrediction();
    this.emit('change');
    return !stopped;
  }

  /** A forecast made two hours ago is scored against what glucose actually did. */
  resolvePredictions() {
    for (const p of this.predictions) {
      if (p.right !== null || this.state.t < p.due) continue;
      const g = this.state.g;
      p.right = classify(g) === p.guess;
      p.g = Math.round(g);
      this.log(
        p.right ? 'good' : 'warn',
        p.right
          ? `Your forecast held: ${Math.round(g)} mg/dL`
          : `Forecast missed: ${Math.round(g)} mg/dL, not ${FORECAST_LABEL[p.guess]}`,
        p.right ? '🎯' : '🔮',
      );
    }
  }

  postMinute(before) {
    const g = this.state.g;

    if (before >= 54 && g < 54) this.log('bad', `Severe low: ${Math.round(g)} mg/dL`, '⚠️');
    else if (before >= 70 && g < 70) this.log('bad', `Low: ${Math.round(g)} mg/dL`, '🔻');
    else if (before <= 180 && g > 180 && before < 250) this.log('warn', `Above target: ${Math.round(g)} mg/dL`, '🔺');
    else if (before > 250 && g > 300) this.log('bad', `Very high: ${Math.round(g)} mg/dL`, '🔥');
    else if (before < 70 && g >= 70 && g < 100) this.log('good', `Recovered: ${Math.round(g)} mg/dL`, '✅');
  }

  /**
   * Score = time in range (60%) + time not low (15%)
   *       + time not very high (15%) + no stacking (10%).
   */
  score() {
    const s = this.state.series;
    if (!s.length) return 100;
    let inR = 0;
    let low = 0;
    let vhigh = 0;
    for (const p of s) {
      if (p.g >= 70 && p.g <= 180) inR += 1;
      if (p.g < 70) low += 1;
      if (p.g > 250) vhigh += 1;
    }
    const n = s.length;
    const tech = Math.max(0, 1 - this.stackEvents * 0.15);
    const raw = 60 * (inR / n) + 15 * (1 - low / n) + 15 * (1 - vhigh / n) + 10 * tech;
    return Math.max(0, Math.min(100, Math.round(raw)));
  }

  recomputePrediction() {
    if (!this.state) return;
    this.prediction = M.predict(this.state, this.profile, 240);
    this.predTick = this.state.t;
  }

  /**
   * Freeze the forecast at the moment of a decision.
   *
   * The chart already shows where the line is heading, but a forecast that keeps
   * being redrawn is never wrong: it moves with the glucose. A copy taken at the
   * decision and held for ninety minutes can be compared with what happened, and
   * that comparison is the lesson.
   */
  captureForecast() {
    if (!this.state) return;
    const points = M.predict(this.state, this.profile, 90);
    if (points.length < 2) return;
    this.decisionForecast = { t: this.state.t, points };
    const predicted = Math.round(points[points.length - 1].g);
    this.pendingForecast = { t: this.state.t, due: this.state.t + 90, predicted };
  }

  checkForecast() {
    const f = this.pendingForecast;
    if (!f || this.state.t < f.due) return;
    this.pendingForecast = null;
    const actual = Math.round(this.state.g);
    const delta = actual - f.predicted;
    const verdict = Math.abs(delta) <= 30
      ? 'as forecast'
      : delta > 0 ? `${delta} higher than forecast` : `${Math.abs(delta)} lower than forecast`;
    this.log(
      Math.abs(delta) <= 30 ? 'good' : 'warn',
      `Forecast at ${clock(this.scenario.startMin, f.t)} was ${f.predicted}; ninety minutes later the line is ${actual} (${verdict})`,
      '🔮',
    );
    this.emit('change');
  }

  /* ---------- actions ---------- */

  /** Remember the world just before a dose, so a fat finger is not a whole day. */
  pushUndo(label) {
    if (!this.state) return;
    try {
      this.undoSnap = {
        label,
        state: structuredClone(this.state),
        logs: this.logs.slice(),
        actions: this.actions.slice(),
        counters: {
          totalInsulin: this.totalInsulin,
          lastBolusAt: this.lastBolusAt,
          lastMealAt: this.lastMealAt,
          stackEvents: this.stackEvents,
          preBoluses: this.preBoluses,
          mealsEaten: this.mealsEaten,
        },
        prediction: this.prediction,
        decisionForecast: this.decisionForecast,
        pendingForecast: this.pendingForecast,
      };
    } catch {
      this.undoSnap = null;
    }
  }

  undo() {
    const s = this.undoSnap;
    if (!s) return false;
    this.state = s.state;
    this.logs = s.logs;
    this.actions = s.actions;
    Object.assign(this, s.counters);
    this.prediction = s.prediction;
    this.decisionForecast = s.decisionForecast;
    this.pendingForecast = s.pendingForecast;
    this.undoSnap = null;
    this.recomputePrediction();
    this.emit('change');
    return true;
  }

  bolus(units, insulinId) {
    if (!this.state || units <= 0) return;
    this.pushUndo(`Bolus ${units} U`);
    const iobBefore = M.iob(this.state);
    const rate = M.glucoseRate(this.state, this.profile);
    const ins = M.INSULINS[insulinId];

    this.record({ k: 'bolus', u: units, ins: insulinId });
    M.addBolus(this.state, units, insulinId);
    this.lastBolusAt = this.state.t;
    this.totalInsulin += units;

    if (iobBefore >= 1 && rate < 0.5) {
      this.stackEvents += 1;
      this.log('bad', `Insulin stacking: ${iobBefore.toFixed(1)} U active, +${units} U`, '🧨');
    } else if (rate < -1.2) {
      this.log('warn', `Bolus during a fall (+${units} U)`, '⚠️');
    } else {
      this.log('ins', `Bolus ${units} U ${ins ? ins.name : ''}`, '💉');
    }

    this.captureForecast();
    this.recomputePrediction();
    this.emit('change');
  }

  eat(items) {
    if (!this.state) return null;
    this.pushUndo('Meal');
    this.record({ k: 'eat', items: items.map((it) => [it.food, it.n || 1]) });
    let carbs = 0;
    const names = [];
    for (const it of items) {
      const food = FOOD_MAP[it.food];
      if (!food) continue;
      M.addMeal(this.state, food, it.n || 1);
      carbs += food.carbs * (it.n || 1);
      names.push(food.name);
    }
    if (carbs <= 0 && names.length === 0) return null;
    if (carbs > 0) this.mealsEaten += 1;
    this.lastMealAt = this.state.t;

    const dtBolus = this.state.t - this.lastBolusAt;
    if (carbs >= 12) {
      if (dtBolus >= 0 && dtBolus <= 30) {
        this.preBoluses += 1;
        this.log('good', `Good timing: bolus ${dtBolus < 3 ? 'right before' : dtBolus + ' min before'}`, '🎯');
      } else if (dtBolus > 45 || dtBolus < 0) {
        this.log('warn', 'Meal without a bolus: the carb peak may go unmatched', '⚠️');
      }
    }
    this.log('carb', `${names.join(' + ')} · ${Math.round(carbs)} g`, '🍽️');
    this.captureForecast();
    this.recomputePrediction();
    this.emit('change');
    return carbs;
  }

  tempBasal(percent, durMin) {
    if (!this.state) return;
    this.pushUndo(`Temporary basal ${percent}%`);
    this.record({ k: 'temp', p: percent, d: durMin });
    M.setTempBasal(this.state, percent, durMin);
    this.log('note', `Temporary basal ${percent}% · ${durMin / 60} h`, '⚙️');
    this.captureForecast();
    this.recomputePrediction();
    this.emit('change');
  }

  basalInjection(units) {
    if (!this.state || units <= 0) return;
    this.pushUndo(`Long-acting ${units} U`);
    this.record({ k: 'glar', u: units });
    M.addBasalInjection(this.state, units, 'glarjin');
    this.totalInsulin += units;
    this.log('ins', `Long-acting ${units} U`, '💧');
    this.captureForecast();
    this.recomputePrediction();
    this.emit('change');
  }

  applyEffect(spec) {
    if (!this.state || !spec) return;
    M.addEffect(this.state, spec);
    this.log('note', spec.label || 'Conditions changed', '•');
    this.recomputePrediction();
    this.emit('change');
  }

  applyOption(opt, ev = null) {
    if (!opt) return;
    this.record({ k: 'opt', id: ev ? ev.id : null, i: ev ? ev.options.indexOf(opt) : 0 });
    // the option already records everything it does; keep the inner calls quiet
    const wasSilent = this.silent;
    this.silent = true;
    if (opt.eat) this.eat(opt.eat);
    if (opt.effect) this.applyEffect(opt.effect);
    if (opt.effect2) this.applyEffect(opt.effect2);
    if (opt.tempBasal) this.tempBasal(opt.tempBasal.percent, opt.tempBasal.dur);
    if (opt.danger) this.log('bad', 'Low left untreated', '⚠️');
    this.silent = wasSilent;
    if (opt.prediction) {
      this.predictions.push({
        at: this.state.t,
        due: this.state.t + 120,
        guess: opt.prediction,
        label: opt.label,
        right: null,
      });
      this.log('note', `Forecast: ${opt.label} in two hours`, '🔮');
    }
    this.pendingEventId = null;
    this.status = 'running';
    this.captureForecast();
    this.recomputePrediction();
    this.emit('change');

    // if another event is due at the same minute, open it next
    const next = this.events.find((e) => !this.fired.has(e.id) && e.at === this.state.t);
    if (next) {
      this.fired.add(next.id);
      this.pendingEventId = next.id;
      this.status = 'event';
      this.emit('event', next);
    }
  }

  /* ---------- log & results ---------- */

  /** Every decision, in order — this is what a shared link stores. */
  record(action) {
    if (!this.state || this.silent) return;
    this.actions.push({ t: this.state.t, ...action });
  }

  log(type, text, icon = '') {
    this.logs.push({
      t: this.state ? this.state.t : 0,
      type, text, icon,
    });
    if (this.logs.length > 200) this.logs.shift();
  }

  finish() {
    const s = this.state.series;
    const total = Math.max(1, s.length);
    let inR = 0, low = 0, sev = 0, high = 0, vhigh = 0;
    for (const p of s) {
      if (p.g < 54) { sev += 1; low += 1; }
      else if (p.g < 70) low += 1;
      else if (p.g <= 180) inR += 1;
      else if (p.g <= 250) high += 1;
      else vhigh += 1;
    }
    const tir = Math.round((inR / total) * 100);
    const score = this.score();
    const grade = score >= 86 ? 'A' : score >= 70 ? 'B' : score >= 55 ? 'C' : score >= 40 ? 'D' : 'E';

    const notes = [];
    if (tir >= 70) notes.push({ kind: 'good', text: `${tir}% of the day was spent in range. That is a good day.` });
    else notes.push({ kind: 'warn', text: `Only ${tir}% of the day was in range. Aim for 70% or higher.` });
    if (sev > 0) notes.push({ kind: 'bad', text: `${sev} minutes of severe hypoglycemia (below 54 mg/dL). That is the main risk factor for a dangerous night low.` });
    if (vhigh > 60) notes.push({ kind: 'warn', text: `${vhigh} minutes above 250 mg/dL. Long stretches of high glucose leave you tired and thirsty.` });
    if (this.mealsEaten > 0 && this.preBoluses === 0) notes.push({ kind: 'warn', text: 'You never bolused before eating. Dose after the food and you rise first, then fall — a two-sided swing.' });
    if (this.preBoluses > 0) notes.push({ kind: 'good', text: `You bolused before the meal ${this.preBoluses} times. Matching the two peaks is the single most useful habit.` });
    if (this.stackEvents > 0) notes.push({ kind: 'bad', text: `You dosed on top of active insulin ${this.stackEvents} times. Counting IOB prevents most delayed lows.` });

    // the causal pass: name the decision behind the worst low, not the number
    notes.push(...explainLows(this.state, { startMin: this.scenario.startMin, limit: 2 }));

    const tail = {
      firstDay: 'The core lesson: the glucose line is the difference between two curves — insulin action and carb absorption. Getting them to meet matters more than the size of the dose.',
      lateDinner: 'With a late, fatty meal, one bolus rarely covers the tail. Giving part of the dose 1.5–2 hours later (a split bolus) flattens the second peak.',
      workdayStress: 'Stress raises glucose without food. When you notice it, a small correction is enough; a large dose turns into a low once the stress passes.',
      sickDay: 'Infection increases insulin needs. Stopping basal lets glucose run away; fluids, frequent checks and extra doses are the answer.',
      trainingDay: 'Exercise makes insulin work better, and the effect lasts 12–24 hours. The night low after training is the most commonly missed risk.',
      restaurantNight: 'Fat plus carbs produces two waves. Plan for a single peak and you will miss the second one.',
      dawn: 'The dawn rise is the liver responding to morning hormones, not a mistake. Correct it early and small, or let breakfast carry it.',
      nightOut: 'Alcohol switches the liver off for hours. The low arrives after you stop paying attention, which is why the bed check matters more than the last drink.',
      slowStomach: 'When the stomach is slow, the dose has to be split: some up front, some when the food actually arrives. One large dose cannot cover both ends.',
      shiftWork: 'The clock moved but the body did not. Night-shift glucose is hardest in the hours that used to be sleep.',
      pumpFailure: 'A pump with a blocked set delivers nothing, and it reports no error. High and rising plus a pump means ketones, a new site and insulin by pen — not another bolus into the same dead site.',
    };
    if (tail[this.scenario.id]) notes.push({ kind: 'note', text: tail[this.scenario.id] });

    const metrics = dayMetrics(this.state.series, this.state);
    const flags = {
      stacking: this.stackEvents > 0,
      lateBolus: this.mealsEaten > 0 && this.preBoluses === 0,
      lows: low > 0,
      highs: vhigh > 60,
    };

    this.result = {
      score, grade, tir, metrics, flags, predictions: this.predictions,
      minutes: { inR, low, severe: sev, high, vhigh, total },
      preBoluses: this.preBoluses,
      stackEvents: this.stackEvents,
      totalInsulin: Math.round(this.totalInsulin * 10) / 10,
      notes,
      series: this.state.series,
      scenario: this.scenario,
      actions: this.actions.slice(),
    };
    this.pendingEventId = null;
    this.status = 'ended';
    this.emit('end', this.result);
  }

  /**
   * The whole day as plain data, including a situation that is still waiting.
   *
   * A save taken while a situation is on screen used to lose that situation: the
   * event was already in `fired` (it is marked when delivered), so the restored day
   * resumed from that minute with the decision silently skipped. `pendingEvent`
   * carries the one that was never answered, and restore re-opens it.
   */
  snapshot() {
    return {
      v: 1,
      id: this.scenario.id,
      t: this.state.t,
      state: structuredClone(this.state),
      logs: this.logs.slice(-60),
      actions: this.actions.slice(-200),
      fired: [...this.fired],
      pendingEvent: this.status === 'event' ? this.pendingEventId : null,
      counters: {
        totalInsulin: this.totalInsulin,
        lastBolusAt: this.lastBolusAt,
        lastMealAt: this.lastMealAt,
        stackEvents: this.stackEvents,
        preBoluses: this.preBoluses,
        mealsEaten: this.mealsEaten,
      },
      decisionForecast: this.decisionForecast,
      pendingForecast: this.pendingForecast,
      savedAt: Date.now(),
    };
  }

  /** Pick up a day that was saved mid-play. */
  restore(saved) {
    const sc = SCENARIOS.find((s) => s.id === saved.id);
    if (!sc || !saved.state) return false;
    this.start(sc);
    this.state = saved.state;
    this.logs = saved.logs || [];
    this.actions = saved.actions || [];
    this.fired = new Set(saved.fired || []);
    Object.assign(this, saved.counters || {});
    this.decisionForecast = saved.decisionForecast || null;
    this.pendingForecast = saved.pendingForecast || null;
    this.undoSnap = null;
    this.pendingEventId = null;

    // the situation that was on screen when the tab closed, if it is still due here
    const waiting = saved.pendingEvent
      ? this.events.find((e) => e.id === saved.pendingEvent && e.at === this.state.t)
      : null;

    this.status = waiting ? 'event' : 'paused';
    this.recomputePrediction();
    this.emit('change');

    if (waiting) {
      this.fired.add(waiting.id);
      this.pendingEventId = waiting.id;
      this.emit('event', waiting);
    }
    return true;
  }

  get elapsedMinutes() {
    return this.state ? this.state.t : 0;
  }
}

export { SCENARIOS };
