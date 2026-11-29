import test from 'node:test';
import assert from 'node:assert/strict';

import { SCENARIO_MAP } from '../js/data.js';
import { Game } from '../js/game.js';
import { dayMetrics } from '../js/metrics.js';
import { pickQuestions } from '../js/quiz.js';
import { agpBuckets } from '../js/agp.js';
import { alternativesFor, replayAlternative, describeAction } from '../js/counterfactual.js';

const seriesOf = (values) => values.map((g, i) => ({ t: i, g }));

test('metrics separate a steady day from a swinging one', () => {
  const steady = dayMetrics(seriesOf([120, 122, 118, 121, 119, 120]));
  const swingy = dayMetrics(seriesOf([80, 200, 75, 220, 85, 210]));

  assert.equal(steady.cv, 1);
  assert.equal(steady.tir, 100);
  assert.equal(steady.titr, 100);
  assert.ok(swingy.cv > 36, `expected a high CV, got ${swingy.cv}`);
  assert.equal(swingy.tir, 50, 'three of the six readings are in range');
  assert.ok(steady.gmi < swingy.gmi);
});

test('GMI follows the published formula from mean glucose', () => {
  const m = dayMetrics(seriesOf([150, 150, 150]));
  assert.equal(m.mean, 150);
  assert.equal(m.gmi, Number((3.31 + 0.02392 * 150).toFixed(1)));
});

test('the post-meal rise is measured from just before the first bite', () => {
  const series = seriesOf([100, 100, 100, 150, 210, 190, 160, 140, 120]);
  const state = { meals: [{ t0: 3, carbs: 40 }] };
  const m = dayMetrics(series, state);
  assert.equal(m.postPeak, 110);
});

test('quiz topics follow what actually went wrong', () => {
  const qs = pickQuestions({ stacking: true, lows: true }, 3);
  assert.equal(qs.length, 3);
  assert.equal(qs[0].topic, 'stacking');
  assert.ok(qs.every((q) => typeof q.right === 'number' && q.options[q.right] && q.why));
});

test('a clean day still gets questions, about what worked', () => {
  const qs = pickQuestions({}, 2);
  assert.equal(qs.length, 2);
  assert.equal(qs[0].topic, 'wellDone');
});

test('AGP aligns days on the clock, not on the file', () => {
  const buckets = agpBuckets([
    { t: 0, g: [100] },
    { t: 1438, g: [220] },
  ]);
  assert.equal(buckets[0].p50, 100, 'a day starting at midnight lands in the first bin');
  assert.equal(buckets[47].p50, 220, 'a reading at 23:58 lands in the last bin');
});

/** Plays firstDay the way a person would, with a hook for event choices. */
const playDay = (scenario, choose = () => 0, doseAt = []) => {
  const game = new Game();
  game.start(scenario);
  game.begin();
  let pending = null;
  game.on('event', (ev) => { pending = ev; });
  let guard = 0;
  while (game.status !== 'ended' && guard++ < 2200) {
    if (game.status === 'event' && pending) {
      const ev = pending;
      pending = null;
      game.applyOption(ev.options[choose(ev)], ev);
      continue;
    }
    if (game.status !== 'running') break;
    const dose = doseAt.find((d) => d.t === game.state.t);
    if (dose) game.bolus(dose.u, 'aspart');
    game.advanceTime(1);
  }
  return game.result;
};

test('a forecast is scored against what glucose actually did', () => {
  const result = playDay(SCENARIO_MAP.firstDay, (ev) => {
    if (ev.kind !== 'predict') return 0;
    return ev.options.findIndex((o) => o.prediction === 'high');
  });

  assert.equal(result.predictions.length, 1);
  const forecast = result.predictions[0];
  assert.equal(forecast.guess, 'high');
  assert.equal(typeof forecast.right, 'boolean');
  assert.ok(Number.isFinite(forecast.g));
});

test('a what-if replay changes only the line, not the story', () => {
  const scenario = SCENARIO_MAP.firstDay;
  const played = playDay(scenario, () => 0, [{ t: 60, u: 3 }]);
  const actions = played.actions;
  const index = actions.findIndex((a) => a.k === 'bolus');
  assert.ok(index >= 0, 'the day should contain the bolus');

  const alts = alternativesFor(actions[index], scenario, index);
  assert.equal(alts.length, 2);
  assert.match(describeAction(actions[index], scenario), /Bolus 3 U/);

  const changed = replayAlternative(scenario, actions, alts[0]);
  const diff = played.series.reduce((sum, p, i) => sum + Math.abs(p.g - changed.series[i].g), 0);
  assert.equal(changed.minutes.total, played.minutes.total);
  assert.ok(diff > 1, 'a different dose must move the glucose line');
});

test('a meal choice can be replayed with another option', () => {
  const scenario = SCENARIO_MAP.trainingDay;
  const played = playDay(scenario, () => 0);
  const eventOf = (a) => scenario.events[Number(String(a.id).split(':')[1])];
  const index = played.actions.findIndex((a) => a.k === 'opt' && eventOf(a) && eventOf(a).kind === 'meal');
  assert.ok(index >= 0, 'the day should contain a meal choice');

  const alts = alternativesFor(played.actions[index], scenario, index);
  assert.ok(alts.length >= 1);

  const changed = replayAlternative(scenario, played.actions, alts[0]);
  const moved = played.series.some((p, i) => Math.abs(p.g - changed.series[i].g) > 0.01);
  assert.ok(moved, 'a different meal must move the glucose line');
});

test('a clean day never asks the same question twice', () => {
  const qs = pickQuestions({}, 3);
  assert.ok(qs.length >= 2, 'a clean day still gets the "what worked" questions');
  assert.equal(new Set(qs.map((q) => q.q)).size, qs.length, qs.map((q) => q.q).join(' | '));
  assert.ok(qs.every((q) => q.topic === 'wellDone'));
});

test('the closing sample of a day does not land in the first bin', () => {
  const g = Array.from({ length: 1441 }, () => 100);
  g[1440] = 300;
  const buckets = agpBuckets([{ t: 0, g }]);
  assert.equal(buckets[0].p90, 100, 'minute 1440 is 24:00, not a second 00:00');
  assert.equal(buckets[47].p90, 100);
});
