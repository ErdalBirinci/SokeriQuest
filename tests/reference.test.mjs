import test from 'node:test';
import assert from 'node:assert/strict';

import { SCENARIOS, SCENARIO_MAP } from '../js/data.js';
import { playReferenceDay, chooseOption, referenceSummary } from '../js/reference.js';
import { BANDS, levelFor, MAX_LOW_MINUTES } from '../js/difficulty.js';

// Difficulty is derived from the measurement, so the only thing that can go wrong
// is a stale measurement: the reference result stored in js/data.js has to equal
// what the engine produces here. `npm run measure` is the fix when this fails.

for (const scenario of SCENARIOS) {
  test(`a careful player can survive ${scenario.id}`, () => {
    const r = playReferenceDay(scenario);
    assert.ok(r, 'the reference day must finish');
    // one sample per minute, including t = 0
    assert.equal(r.minutes.total, scenario.duration + 1);
    assert.equal(r.minutes.severe, 0, 'no severe low in a well-played day');
    assert.ok(r.minutes.low <= MAX_LOW_MINUTES, `below-70 minutes: ${r.minutes.low}`);
    assert.equal(
      scenario.refTir,
      r.tir,
      `${scenario.id}: refTir in js/data.js is stale — run npm run measure`,
    );
    assert.equal(scenario.difficulty, levelFor(scenario.refTir), `${scenario.id}: difficulty must be derived from refTir`);
  });
}

test('both ways of catching a low are used by at least one scenario', () => {
  // the reference player has two reasons to eat: already low, or 110 and falling
  // steeply. The second one was added for a single steep night; if it stops
  // firing it is dead code that looks like care, so the test says so
  const totals = SCENARIOS.reduce((acc, scenario) => {
    const r = playReferenceDay(scenario);
    acc.low += r.rescues.low;
    acc.fastFall += r.rescues.fastFall;
    return acc;
  }, { low: 0, fastFall: 0 });
  assert.ok(totals.low > 0, 'the low rescue never fires in any scenario');
  assert.ok(
    totals.fastFall > 0,
    'the fast-fall rescue never fires: remove it or make it reachable',
  );
});

test('the bands are ordered, contiguous and cover every result', () => {
  // the label is a lookup, so the table is the only place a mistake can hide
  let expectedFloor = 0;
  for (const level of [5, 4, 3, 2, 1]) {
    const [floor, ceiling] = BANDS[level];
    assert.equal(floor, expectedFloor, `level ${level} must start where the level below ends`);
    assert.ok(ceiling >= floor, `level ${level} has an inverted band`);
    expectedFloor = ceiling + 1;
  }
  assert.equal(expectedFloor, 101, 'the bands must reach 100%');
});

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
