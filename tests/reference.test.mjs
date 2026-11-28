import test from 'node:test';
import assert from 'node:assert/strict';

import { SCENARIOS, SCENARIO_MAP } from '../js/data.js';
import { playReferenceDay, chooseOption, referenceSummary } from '../js/reference.js';

// The same floors the audit tool prints, so a change to the model that makes
// a scenario unwinnable fails here first.
const FLOOR = { 1: 85, 2: 80, 3: 75, 4: 55, 5: 55 };
const MAX_LOW_MINUTES = 120;

for (const scenario of SCENARIOS) {
  test(`a careful player can survive ${scenario.id}`, () => {
    const r = playReferenceDay(scenario);
    assert.ok(r, 'the reference day must finish');
    // one sample per minute, including t = 0
    assert.equal(r.minutes.total, scenario.duration + 1);
    assert.equal(r.minutes.severe, 0, 'no severe low in a well-played day');
    assert.ok(r.minutes.low <= MAX_LOW_MINUTES, `below-70 minutes: ${r.minutes.low}`);
    assert.ok(r.tir >= FLOOR[scenario.difficulty], `TIR ${r.tir}% below the ${FLOOR[scenario.difficulty]}% floor`);
  });
}

test('the reference day is deterministic', () => {
  const a = playReferenceDay(SCENARIO_MAP.firstDay);
  const b = playReferenceDay(SCENARIO_MAP.firstDay);
  assert.deepEqual(
    a.series.map((p) => Math.round(p.g)),
    b.series.map((p) => Math.round(p.g)),
  );
  assert.deepEqual(referenceSummary(SCENARIO_MAP.firstDay).tir, referenceSummary(SCENARIO_MAP.firstDay).tir);
});

test('at a meal the reference picks a normal portion', () => {
  const ev = {
    kind: 'meal',
    options: [
      { label: 'tiny', eat: [{ food: 'yogurt' }] },
      { label: 'normal', eat: [{ food: 'mercimek' }, { food: 'beyazEkmek' }] },
      { label: 'huge', eat: [{ food: 'pilav' }, { food: 'pilav' }] },
    ],
  };
  assert.equal(chooseOption(ev).label, 'normal');
});

test('when the only choice is a treat or nothing, nothing wins', () => {
  const ev = {
    kind: 'moment',
    options: [
      { label: 'take one', eat: [{ food: 'baklava' }] },
      { label: 'walk past', skip: true },
    ],
  };
  assert.equal(chooseOption(ev).label, 'walk past');
});

test('a dangerous option is never chosen', () => {
  const ev = {
    kind: 'moment',
    options: [
      { label: 'sleep it off', danger: true, skip: true },
      { label: 'treat the low', eat: [{ food: 'kesmeSeker' }] },
    ],
  };
  assert.equal(chooseOption(ev).label, 'treat the low');
});
