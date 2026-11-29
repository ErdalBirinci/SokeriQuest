import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SKILL_WINDOW, drillFor, loadSkills, nextDay, recordSkills, skillFlags, weakestSkill } from '../js/skills.js';

const memory = () => {
  const data = {};
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = v; },
  };
};

const lateDay = { flags: { lateBolus: true }, stackEvents: 0, minutes: { low: 0, vhigh: 0 } };
const cleanDay = { flags: {}, stackEvents: 0, minutes: { low: 0, vhigh: 0 } };
const stackDay = { flags: {}, stackEvents: 1, minutes: { low: 0, vhigh: 0 } };

test('a day records only the habits it tested', () => {
  assert.deepEqual(skillFlags(lateDay), { timing: true, stacking: false, lows: false, highs: false });
  const store = memory();
  recordSkills(lateDay, store);
  const state = loadSkills(store);
  assert.equal(state.days, 1);
  assert.equal(state.counts.timing, 1);
  assert.equal(loadSkills(store).counts.stacking, undefined);
});

test('a habit needs a few days before it is called the weakest', () => {
  const store = memory();
  recordSkills(lateDay, store);
  recordSkills(lateDay, store);
  assert.equal(weakestSkill(loadSkills(store)), null);
  recordSkills(lateDay, store);
  const weak = weakestSkill(loadSkills(store));
  assert.equal(weak.id, 'timing');
  assert.equal(weak.count, 3);
  assert.equal(weak.days, 3);
});

test('the ledger survives a browser that refuses to store', () => {
  const broken = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.deepEqual(loadSkills(broken), { days: 0, counts: {}, log: [] });
  assert.equal(recordSkills(lateDay, broken).days, 1);
});

test('each habit points at the drill that isolates it', () => {
  assert.equal(drillFor('timing'), 'microLateBolus');
  assert.equal(drillFor('stacking'), 'microStacking');
  assert.equal(drillFor('lows'), 'microHypo');
  assert.equal(drillFor('nothing'), null);
});

test('the next day is the drill for the habit that slips most', () => {
  const store = memory();
  recordSkills(lateDay, store);
  recordSkills(lateDay, store);
  recordSkills(lateDay, store);
  const state = loadSkills(store);
  assert.deepEqual(nextDay(state, 'lateDinner'), {
    id: 'microLateBolus',
    why: { label: 'bolus timing', count: 3, days: 3 },
  });
  // the same habit weakestSkill names is the one the strip is built from
  assert.equal(nextDay(state, 'lateDinner').id, drillFor(weakestSkill(state).id));
});

test('the ledger names a drill with no fallback and no saved days', () => {
  const store = memory();
  const lowDay = { flags: {}, stackEvents: 0, minutes: { low: 20, vhigh: 0 } };
  recordSkills(lowDay, store);
  recordSkills(lowDay, store);
  recordSkills(lowDay, store);
  // no fallbackId: the strip still has a day to offer after the history is cleared
  assert.deepEqual(nextDay(loadSkills(store)), {
    id: 'microHypo',
    why: { label: 'avoiding lows', count: 3, days: 3 },
  });
});

test('without enough days the next day stays the caller\'s pick', () => {
  const store = memory();
  recordSkills(lateDay, store);
  assert.deepEqual(nextDay(loadSkills(store), 'lateDinner'), { id: 'lateDinner', why: null });
  assert.deepEqual(nextDay(loadSkills(memory()), 'lateDinner'), { id: 'lateDinner', why: null });
  assert.equal(nextDay(null), null);
});

test('the habit with the higher slip rate wins, not the higher count', () => {
  const store = memory();
  const stacking = { flags: {}, stackEvents: 2, minutes: { low: 0, vhigh: 0 } };
  recordSkills(stacking, store);
  recordSkills(stacking, store);
  recordSkills(lateDay, store);
  recordSkills(lateDay, store);
  recordSkills(lateDay, store);
  // timing 3/5, stacking 2/5: rarer, so the pick is not the raw count
  assert.equal(nextDay(loadSkills(store), 'lateDinner').id, 'microLateBolus');
  recordSkills(stacking, store);
  recordSkills(stacking, store);
  // stacking 4/7 against timing 3/7: now the stack day is the weaker habit
  assert.equal(nextDay(loadSkills(store), 'lateDinner').id, 'microStacking');
});

test('a habit that stopped slipping ages out of the ledger', () => {
  const store = memory();
  for (let i = 0; i < 3; i += 1) recordSkills(lateDay, store);
  assert.equal(weakestSkill(loadSkills(store)).id, 'timing');
  // clean days fill the window: the three slips stay until they slide off its start
  for (let i = 0; i < 7; i += 1) recordSkills(cleanDay, store);
  assert.equal(loadSkills(store).days, SKILL_WINDOW);
  assert.deepEqual(loadSkills(store).counts, { timing: 3 });
  assert.equal(weakestSkill(loadSkills(store)).rate, 0.3);
  // two more clean days and only one old slip is still inside the window
  for (let i = 0; i < 2; i += 1) recordSkills(cleanDay, store);
  assert.deepEqual(loadSkills(store).counts, { timing: 1 });
  // a window of clean days leaves nothing to name, so the strip offers the fit again
  recordSkills(cleanDay, store);
  assert.deepEqual(loadSkills(store).counts, {});
  assert.equal(weakestSkill(loadSkills(store)), null);
  assert.deepEqual(nextDay(loadSkills(store), 'lateDinner'), { id: 'lateDinner', why: null });
});

test('the recent days outrank a habit that slipped more often, once, long ago', () => {
  const store = memory();
  // six late days: the biggest total the ledger will ever hold for one habit
  for (let i = 0; i < 6; i += 1) recordSkills(lateDay, store);
  // then a run where timing is mostly answered and stacking slips five times
  recordSkills(lateDay, store);
  for (let i = 0; i < 5; i += 1) recordSkills(stackDay, store);
  for (let i = 0; i < 4; i += 1) recordSkills(cleanDay, store);
  const state = loadSkills(store);
  // lifetime totals would still favour timing 7 to 5; the window sees 1 against 5
  assert.equal(state.days, SKILL_WINDOW);
  assert.deepEqual(state.counts, { timing: 1, stacking: 5 });
  assert.deepEqual(nextDay(state, 'lateDinner'), {
    id: 'microStacking',
    why: { label: 'counting insulin on board', count: 5, days: SKILL_WINDOW },
  });
});

test('a ledger saved before the window keeps its rate inside the window', () => {
  const store = memory();
  store.setItem('sq:skills', JSON.stringify({ days: 6, counts: { timing: 4 } }));
  const kept = loadSkills(store);
  assert.equal(kept.days, 6);
  assert.equal(kept.counts.timing, 4);
  assert.equal(weakestSkill(kept).label, 'bolus timing');
  // a long history is read over its most recent window, not its whole length
  store.setItem('sq:skills', JSON.stringify({ days: 40, counts: { timing: 20, lows: 4 } }));
  const older = loadSkills(store);
  assert.equal(older.days, SKILL_WINDOW);
  assert.deepEqual(older.counts, { timing: 5, lows: 1 });
});
