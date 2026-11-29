/* The accuracy page lists published insulin and meal kinetics. Those claims
   were prose; here they are executable, so a model change that breaks a
   published curve fails the build instead of quietly making the site wrong.

   Ranges are the broad, uncontroversial ones quoted in accuracy.html:
   rapid analogues start in about a quarter of an hour, peak near an hour and
   are gone by about five; basal insulin is flat; fat delays a meal. */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  INSULINS, rawShape, fractionUsed, mealKinetics, mealPeakMinutes,
} from '../js/model.js';
import { FOOD_MAP } from '../js/data.js';

const rapid = Object.values(INSULINS).filter((i) => i.kind === 'rapid');
const basal = Object.values(INSULINS).filter((i) => i.kind === 'basal');

test('every rapid analogue sits inside the published onset, peak and duration', () => {
  for (const ins of rapid) {
    assert.ok(ins.onset >= 5 && ins.onset <= 20, `${ins.id} onset ${ins.onset} min`);
    assert.ok(ins.peak >= 45 && ins.peak <= 95, `${ins.id} peak ${ins.peak} min`);
    assert.ok(ins.duration >= 240 && ins.duration <= 360, `${ins.id} duration ${ins.duration} min`);
  }
});

test('the ultra-rapid analogue peaks before the standard ones', () => {
  assert.ok(INSULINS.fiasp.peak < INSULINS.aspart.peak);
  assert.ok(INSULINS.fiasp.peak < INSULINS.lispro.peak);
  assert.ok(INSULINS.fiasp.onset < INSULINS.aspart.onset);
});

test('a rapid dose is about half spent at two hours and nearly gone at five', () => {
  const two = fractionUsed(INSULINS.aspart, 120);
  const four = fractionUsed(INSULINS.aspart, 240);
  assert.ok(two > 0.3 && two < 0.65, `two hours spent ${two.toFixed(2)}`);
  assert.ok(four > 0.7 && four < 0.98, `four hours spent ${four.toFixed(2)}`);
  assert.equal(fractionUsed(INSULINS.aspart, 0), 0);
  assert.equal(fractionUsed(INSULINS.aspart, 400), 1);
});

test('basal insulin is flat, with no meal-sized peak to point at', () => {
  for (const ins of basal) {
    assert.equal(ins.peak, 0, `${ins.id} should be advertised as flat`);
    const at6h = rawShape(ins, 360);
    const at12h = rawShape(ins, 720);
    // the plateau is the whole point: six hours in must already be near it
    assert.ok(at6h > 0.9, `${ins.id} at six hours is ${at6h.toFixed(2)}`);
    assert.ok(Math.abs(at6h - at12h) < 0.15, `${ins.id} is not flat: ${at6h.toFixed(2)} vs ${at12h.toFixed(2)}`);
  }
});

test('fat delays a meal and glycemic index decides how early the peak lands', () => {
  const bagel = FOOD_MAP.simit;
  const pizza = FOOD_MAP.pizza;
  const lentil = FOOD_MAP.mercimek;
  assert.ok(mealKinetics(pizza).gastric < mealKinetics(bagel).gastric, 'pizza must empty more slowly');
  assert.ok(mealPeakMinutes(bagel) < mealPeakMinutes(pizza), 'the bagel peaks before the pizza');
  assert.ok(mealPeakMinutes(lentil) > mealPeakMinutes(bagel), 'lentils peak later than a bagel');
  assert.ok(mealPeakMinutes(bagel) > 20 && mealPeakMinutes(bagel) < 90, 'a bagel peaks inside an hour or so');
});

test('rescue carbs arrive faster than the same amount of bread', () => {
  const tablet = mealKinetics(FOOD_MAP.glukozTablet);
  const bread = mealKinetics(FOOD_MAP.tamBugday);
  assert.ok(tablet.fastFraction > bread.fastFraction);
  assert.ok(tablet.k1 > bread.k1);
});
