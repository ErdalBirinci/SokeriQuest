import { test } from 'node:test';
import assert from 'node:assert/strict';
import { carbBand, hideGrams, mealDoses } from '../js/carbs.js';

test('a carb count becomes a band, not a number', () => {
  assert.deepEqual(carbBand(58), { lo: 45, hi: 75 });
  assert.deepEqual(carbBand(6), { lo: 5, hi: 10 });
  assert.deepEqual(carbBand(133), { lo: 105, hi: 170 });
});

test('hidden grams keep the food and lose the certainty', () => {
  const text = hideGrams('Pizza is 58 g of carbs plus 26 g of fat.');
  assert.ok(!text.includes('58 g'), text);
  assert.ok(text.includes('~45–75 g'), text);
  assert.ok(text.includes('~20–35 g'), text);
  assert.equal(hideGrams(''), '');
});

test('the day is read back as units per gram', () => {
  const state = {
    meals: [{ t0: 100, carbs: 48 }, { t0: 600, carbs: 60 }],
    doses: [
      { t0: 92, units: 4, type: 'aspart' },
      { t0: 610, units: 5, type: 'aspart' },
      { t0: 615, units: 1, type: 'glarjin' },
    ],
  };
  const meals = mealDoses(state, 7 * 60);
  assert.equal(meals.length, 2);
  assert.equal(meals[0].min, 520);
  assert.equal(meals[0].units, 4);
  assert.equal(meals[0].ratio, 12);
  assert.equal(meals[1].ratio, 12);
});

test('a meal with no bolus is reported as such, not as a ratio', () => {
  const state = { meals: [{ t0: 200, carbs: 40 }], doses: [] };
  const [meal] = mealDoses(state, 0);
  assert.equal(meal.units, 0);
  assert.equal(meal.ratio, null);
});
