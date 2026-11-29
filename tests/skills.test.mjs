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

test('more slips inside the window wins the pick', () => {
  const store = memory();
  const stacking = { flags: {}, stackEvents: 2, minutes: { low: 0, vhigh: 0 } };
  for (let i = 0; i < 4; i += 1) recordSkills(stacking, store);
  for (let i = 0; i < 3; i += 1) recordSkills(lateDay, store);
  // 4 against 3 over the same window
  assert.deepEqual(loadSkills(store).counts, { stacking: 4, timing: 3 });
  assert.equal(nextDay(loadSkills(store), 'lateDinner').id, 'microStacking');
  // two more late days and the ledger tips the other way
  recordSkills(lateDay, store);
  recordSkills(lateDay, store);
  assert.deepEqual(loadSkills(store).counts, { stacking: 2, timing: 5 });
  assert.equal(nextDay(loadSkills(store), 'lateDinner').id, 'microLateBolus');
});

test('a habit that stopped slipping ages out of the ledger', () => {
  const store = memory();
  for (let i = 0; i < 3; i += 1) recordSkills(lateDay, store);
  assert.equal(weakestSkill(loadSkills(store)).id, 'timing');
  // clean days fill the window: the three slips stay while they are still inside it
  for (let i = 0; i < SKILL_WINDOW - 3; i += 1) recordSkills(cleanDay, store);
  assert.equal(loadSkills(store).days, SKILL_WINDOW);
  assert.deepEqual(loadSkills(store).counts, { timing: 3 });
  assert.equal(weakestSkill(loadSkills(store)).rate, 3 / SKILL_WINDOW);
  // then one clean day per old slip pushes them out, oldest first
  recordSkills(cleanDay, store);
  assert.deepEqual(loadSkills(store).counts, { timing: 2 });
  recordSkills(cleanDay, store);
  assert.deepEqual(loadSkills(store).counts, { timing: 1 });
  // a window of clean days leaves nothing to name, so the strip offers the fit again
  recordSkills(cleanDay, store);
  assert.deepEqual(loadSkills(store).counts, {});
  assert.equal(weakestSkill(loadSkills(store)), null);
  assert.deepEqual(nextDay(loadSkills(store), 'lateDinner'), { id: 'lateDinner', why: null });
});

test('the recent days outrank a habit that slipped more often, once, long ago', () => {
  const store = memory();
  // eight late days: a lifetime total the window will never show again
  for (let i = 0; i < 8; i += 1) recordSkills(lateDay, store);
  // then a run where timing is mostly answered and stacking slips four times
  for (let i = 0; i < 4; i += 1) recordSkills(stackDay, store);
  recordSkills(lateDay, store);
  for (let i = 0; i < 2; i += 1) recordSkills(cleanDay, store);
  const state = loadSkills(store);
  // lifetime totals favour timing 9 to 4; the window sees 1 against 4
  assert.equal(state.days, SKILL_WINDOW);
  assert.deepEqual(state.counts, { stacking: 4, timing: 1 });
  assert.deepEqual(nextDay(state, 'lateDinner'), {
    id: 'microStacking',
    why: { label: 'counting insulin on board', count: 4, days: SKILL_WINDOW },
  });
});

test('a ledger saved before the window keeps its rate inside the window', () => {
  const store = memory();
  store.setItem('sq:skills', JSON.stringify({ days: 6, counts: { timing: 4 } }));
  const kept = loadSkills(store);
  assert.equal(kept.days, Math.min(6, SKILL_WINDOW));
  assert.equal(kept.counts.timing, 4);
  assert.equal(weakestSkill(kept).label, 'bolus timing');
  // a long history is read over its most recent window, not its whole length
  store.setItem('sq:skills', JSON.stringify({ days: 40, counts: { timing: 20, lows: 4 } }));
  const older = loadSkills(store);
  assert.equal(older.days, SKILL_WINDOW);
  assert.deepEqual(older.counts, {
    timing: Math.round((20 * SKILL_WINDOW) / 40),
    lows: Math.round((4 * SKILL_WINDOW) / 40),
  });
});

test('two slips in a week are not enough to name a habit', () => {
  const store = memory();
  recordSkills(lateDay, store);
  recordSkills(cleanDay, store);
  recordSkills(lateDay, store);
  recordSkills(cleanDay, store);
  recordSkills(cleanDay, store);
  const state = loadSkills(store);
  // 2 of 5 days is 40%, but it is one bad evening counted twice, not a pattern
  assert.deepEqual(state.counts, { timing: 2 });
  assert.equal(weakestSkill(state), null);
  assert.deepEqual(nextDay(state, 'lateDinner'), { id: 'lateDinner', why: null });
  // the third slip is what makes it a habit worth a drill
  recordSkills(lateDay, store);
  assert.deepEqual(nextDay(loadSkills(store), 'lateDinner'), {
    id: 'microLateBolus',
    why: { label: 'bolus timing', count: 3, days: 6 },
  });
});

test('a tie goes to the habit that slipped most recently', () => {
  const store = memory();
  // three late days first, three stacked days last: 3 against 3
  for (let i = 0; i < 3; i += 1) recordSkills(lateDay, store);
  recordSkills(cleanDay, store);
  for (let i = 0; i < 3; i += 1) recordSkills(stackDay, store);
  let state = loadSkills(store);
  assert.deepEqual(state.counts, { timing: 3, stacking: 3 });
  assert.deepEqual(nextDay(state), {
    id: 'microStacking',
    why: { label: 'counting insulin on board', count: 3, days: SKILL_WINDOW },
  });
  // the same tie the other way round: the rule is recency, not the label order
  const mirror = memory();
  for (let i = 0; i < 3; i += 1) recordSkills(stackDay, mirror);
  recordSkills(cleanDay, mirror);
  for (let i = 0; i < 3; i += 1) recordSkills(lateDay, mirror);
  state = loadSkills(mirror);
  assert.deepEqual(state.counts, { stacking: 3, timing: 3 });
  assert.deepEqual(nextDay(state), {
    id: 'microLateBolus',
    why: { label: 'bolus timing', count: 3, days: SKILL_WINDOW },
  });
});
