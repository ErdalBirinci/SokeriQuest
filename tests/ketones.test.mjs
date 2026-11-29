/* The two things the chart panel now says besides the number:
   why the line moved (terms that add up), and how high the ketones are.

   Ketones are deliberately one-way: they follow glucose, they never change it.
   The last test here protects that, because a feedback loop would silently
   change every measured difficulty in the project. */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createState, advance, addEffect, addMeal, explainWindow,
} from '../js/model.js';
import { SCENARIO_MAP, FOOD_MAP } from '../js/data.js';

const profileOf = (id) => ({ ...SCENARIO_MAP[id].profile, carbGain: 4.2 });

test('ketones stay at zero on a day that stays in range', () => {
  const profile = profileOf('firstDay');
  const state = createState(profile);
  advance(state, profile, 240);
  assert.equal(state.ketones, 0);
});

test('ketones climb when glucose stays high, and the number is plausible', () => {
  const profile = profileOf('pumpFailure');
  const state = createState(profile);
  addEffect(state, { type: 'egp', value: 0.5, dur: 480, label: 'Blocked set' });
  advance(state, profile, 300);
  assert.ok(state.ketones > 0.4, `expected a rising ketone reading, got ${state.ketones}`);
  assert.ok(state.ketones < 8, 'ketones must stay inside the strip range');
});

test('ketones do not touch glucose: the same day with and without them is identical', () => {
  const profile = profileOf('pumpFailure');
  const a = createState(profile);
  const b = createState(profile);
  advance(a, profile, 200);
  b.ketones = 4; // a state that starts with a high reading
  advance(b, profile, 200);
  assert.equal(Math.round(a.g * 10) / 10, Math.round(b.g * 10) / 10);
});

test('explainWindow adds up to the change in glucose', () => {
  const profile = profileOf('firstDay');
  const state = createState(profile);
  addMeal(state, FOOD_MAP.simit);
  advance(state, profile, 120);
  const w = explainWindow(state, 60);
  assert.ok(w, 'a played hour has a breakdown');
  assert.equal(w.minutes, 60);
  // the terms are the integrator's own numbers, so they must close the gap
  assert.ok(Math.abs(w.net - w.delta) <= Math.max(6, Math.abs(w.delta) * 0.12),
    `terms ${w.net.toFixed(1)} vs delta ${w.delta.toFixed(1)}`);
  assert.ok(w.carbs > 0, 'a bagel an hour ago is still arriving');
});

test('explainWindow has nothing to say before the first minute', () => {
  const profile = profileOf('firstDay');
  const state = createState(profile);
  assert.equal(explainWindow(state, 60), null);
});
