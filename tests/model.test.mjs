/* Physiology model: the claims the whole simulation rests on. */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INSULINS, RANGE, clamp, activityOf, fractionUsed, mealKinetics, mealPeakMinutes,
  createState, addBolus, addMeal, iob, cob, advance, predict, glucoseState, trendInfo,
} from '../js/model.js';
import { FOOD_MAP } from '../js/data.js';

const asp = INSULINS.aspart;
const glar = INSULINS.glarjin;

// the same profile shape Game.start builds for a 70 kg adult
const profile = {
  weight: 70, isf: 45, icr: 12, basalRate: 0.72,
  startGlucose: 112, egpBaseline: 0.54, carbGain: 4,
};

const range = (from, to, step = 1) => {
  const out = [];
  for (let t = from; t <= to; t += step) out.push(t);
  return out;
};

test('a rapid bolus does nothing at the needle and nothing after it clears', () => {
  assert.equal(activityOf(asp, 0), 0);
  assert.equal(activityOf(asp, -5), 0);
  assert.equal(activityOf(asp, asp.duration), 0);
  assert.equal(activityOf(asp, asp.duration + 60), 0);
});

test('the action peak lands within ten minutes of the label', () => {
  for (const ins of [INSULINS.aspart, INSULINS.lispro, INSULINS.fiasp]) {
    const peak = range(0, ins.duration).reduce((best, t) => (activityOf(ins, t) > activityOf(ins, best) ? t : best), 0);
    assert.ok(Math.abs(peak - ins.peak) <= 10, `${ins.id}: peak at ${peak}, label says ${ins.peak}`);
  }
});

test('action falls monotonically after the peak', () => {
  const after = range(asp.peak, asp.duration - 1);
  for (let i = 1; i < after.length; i++) {
    assert.ok(activityOf(asp, after[i]) < activityOf(asp, after[i - 1]), `not falling at ${after[i]}`);
  }
});

test('fraction used runs from 0 to 1 and never goes back', () => {
  assert.equal(fractionUsed(asp, 0), 0);
  assert.equal(fractionUsed(asp, asp.duration), 1);
  assert.equal(fractionUsed(asp, asp.duration + 100), 1);
  const points = range(0, asp.duration, 10).map((t) => fractionUsed(asp, t));
  for (let i = 1; i < points.length; i++) assert.ok(points[i] >= points[i - 1], 'fraction went backwards');
  const atTwoHours = fractionUsed(asp, 120);
  assert.ok(atTwoHours > 0.35 && atTwoHours < 0.65, `half the dose should still be pending at 2 h, got ${atTwoHours}`);
});

test('insulin on board follows the curve and never goes negative', () => {
  const state = createState(profile);
  addBolus(state, 1, 'aspart');
  assert.equal(iob(state, 0), 1);
  assert.ok(Math.abs(iob(state, 120) - (1 - fractionUsed(asp, 120))) < 1e-6);
  assert.equal(iob(state, asp.duration), 0);
  for (const t of range(0, 400, 5)) assert.ok(iob(state, t) >= 0);
  const state2 = createState(profile);
  addBolus(state2, 4, 'aspart');
  assert.ok(Math.abs(iob(state2, 60) - 4 * (1 - fractionUsed(asp, 60))) < 1e-6, 'IOB must scale with the dose');
});

test('basal insulin is flat, with no peak to catch a meal', () => {
  assert.equal(glar.peak, 0);
  assert.ok(activityOf(glar, 720) > 0, 'a long-acting dose is still working at noon');
  const mid = fractionUsed(glar, 700);
  assert.ok(mid > 0.3 && mid < 0.7, `about half the basal should be left at 12 h, got ${mid}`);
});

test('a basal rate alone holds glucose steady', () => {
  const state = createState(profile);
  advance(state, profile, 240);
  assert.ok(Math.abs(state.g - profile.startGlucose) < 25, `drifted to ${state.g.toFixed(1)} over four hours`);
});

test('fat and protein slow gastric emptying', () => {
  const pizza = mealKinetics(FOOD_MAP.pizza);
  const melon = mealKinetics(FOOD_MAP.karpuz);
  assert.ok(pizza.k1 < melon.k1 * 0.6, 'a fatty meal must leave the stomach slower');
  assert.ok(pizza.gastric < melon.gastric);
  assert.ok(mealPeakMinutes(FOOD_MAP.pizza) > mealPeakMinutes(FOOD_MAP.glukozTablet));
  assert.ok(mealPeakMinutes(FOOD_MAP.glukozTablet) < 30, 'a glucose tablet is the fastest thing in the list');
});

test('carbs on board only ever fall after a meal', () => {
  const state = createState(profile);
  addMeal(state, FOOD_MAP.pilav);
  const start = cob(state);
  assert.ok(start > 40, 'a serving of rice should be on board');
  let previous = start;
  for (let i = 0; i < 40; i++) {
    advance(state, profile, 5);
    const now = cob(state);
    assert.ok(now <= previous + 1e-9, 'carbs went up without eating');
    previous = now;
  }
  assert.ok(previous < start * 0.2, 'most of the meal should be absorbed within three hours');
});

test('glucose is clamped inside the physiologically possible range', () => {
  const state = createState(profile);
  state.g = 900;
  advance(state, profile, 1);
  assert.ok(state.g <= 600);
  state.g = -40;
  advance(state, profile, 1);
  assert.ok(state.g >= 25);
  assert.equal(clamp(5, 0, 3), 3);
  assert.equal(clamp(-5, 0, 3), 0);
});

test('target ranges match the clinical bands', () => {
  assert.equal(glucoseState(53).key, 'severe');
  assert.equal(glucoseState(54).key, 'low');
  assert.equal(glucoseState(69).key, 'low');
  assert.equal(glucoseState(RANGE.low).key, 'range');
  assert.equal(glucoseState(180).key, 'range');
  assert.equal(glucoseState(181).key, 'high');
  assert.equal(glucoseState(250).key, 'high');
  assert.equal(glucoseState(251).key, 'veryHigh');
});

test('the trend arrow follows the rate of change', () => {
  assert.equal(trendInfo(3).arrow, '↑↑');
  assert.equal(trendInfo(-3).arrow, '↓↓');
  assert.equal(trendInfo(0).arrow, '→');
  assert.equal(trendInfo(0.1).dir, 0);
});

test('a prediction does not disturb the live day', () => {
  const state = createState(profile);
  addBolus(state, 3, 'aspart');
  addMeal(state, FOOD_MAP.simit);
  advance(state, profile, 30);
  const before = { t: state.t, g: state.g, series: state.series.length, meals: state.meals.length };
  const forecast = predict(state, profile, 240);
  assert.ok(forecast.length >= 240);
  assert.deepEqual({ t: state.t, g: state.g, series: state.series.length, meals: state.meals.length }, before);
  for (const p of forecast) assert.ok(Number.isFinite(p.g));
});
