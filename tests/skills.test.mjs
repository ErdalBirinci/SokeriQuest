import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drillFor, loadSkills, recordSkills, skillFlags, weakestSkill } from '../js/skills.js';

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
