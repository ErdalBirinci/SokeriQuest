/* The week is five separate days joined by one carry-over effect. The tests
   pin the things that would silently break it: the order, the effect that
   crosses a day boundary, and the fact that a calm day leaves nothing. */

import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

const {
  WEEK_DAYS, CARRY, loadWeek, startWeek, clearWeek, currentWeekDay, recordWeekDay, weekProgress,
} = await import('../js/week.js');

test('a new week starts at day one of the five', () => {
  clearWeek();
  startWeek();
  const day = currentWeekDay();
  assert.equal(day.id, WEEK_DAYS[0]);
  assert.equal(day.dayNumber, 1);
  assert.equal(day.carry, null);
});

test('a training day leaves sensitivity for the next morning', () => {
  clearWeek();
  startWeek();
  recordWeekDay({ scenario: { id: 'firstDay' }, tir: 88 });
  recordWeekDay({ scenario: { id: 'workdayStress' }, tir: 84 });
  const state = recordWeekDay({ scenario: { id: 'trainingDay' }, tir: 80 });
  assert.equal(state.i, 3);
  assert.deepEqual(state.carry, CARRY.trainingDay.effect);
  const next = currentWeekDay(state);
  assert.equal(next.id, WEEK_DAYS[3]);
  assert.equal(next.carry.type, 'sens');
  assert.ok(next.carry.value > 1, 'the next day needs less insulin, not more');
  assert.match(next.why, /glycogen|insulin/i);
});

test('a calm day leaves nothing behind', () => {
  clearWeek();
  startWeek();
  const state = recordWeekDay({ scenario: { id: 'firstDay' }, tir: 90 });
  assert.equal(state.carry, null);
  assert.equal(currentWeekDay(state).carry, null);
});

test('the week ends after the fifth day and reports its average', () => {
  clearWeek();
  startWeek();
  let state = loadWeek();
  for (const id of WEEK_DAYS) {
    state = recordWeekDay({ scenario: { id }, tir: 80 });
  }
  assert.equal(state.i, WEEK_DAYS.length);
  assert.equal(currentWeekDay(state), null);
  const p = weekProgress(state);
  assert.equal(p.done, true);
  assert.equal(p.avg, 80);
});

test('replaying a week day replaces its result instead of skipping the next one', () => {
  clearWeek();
  startWeek();
  let state = recordWeekDay({ scenario: { id: 'firstDay', weekDay: 1 }, tir: 80 });
  assert.equal(state.i, 1);

  // the same day, played again from its own debrief
  state = recordWeekDay({ scenario: { id: 'firstDay', weekDay: 1 }, tir: 60 });
  assert.equal(state.i, 1, 'a retry must not advance the week');
  assert.deepEqual(state.results, [{ id: 'firstDay', tir: 60 }], 'the second result replaces the first');
  assert.equal(currentWeekDay(state).id, 'workdayStress', 'day two is still day two');
  assert.equal(weekProgress(state).avg, 60);
});
