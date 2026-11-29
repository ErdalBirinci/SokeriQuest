import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drillFor, loadSkills, nextDay, recordSkills, skillFlags, weakestSkill } from '../js/skills.js';

const memory = () => {
  const data = {};
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = v; },
  };
};

const lateDay = { flags: { lateBolus: true }, stackEvents: 0, minutes: { low: 0, vhigh: 0 } };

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
  assert.deepEqual(loadSkills(broken), { days: 0, counts: {} });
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
