import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENARIOS } from '../js/data.js';
import { protocolReview, protocolSteps } from '../js/protocol.js';

const sick = SCENARIOS.find((s) => s.id === 'sickDay');

test('the sick day carries its protocol steps', () => {
  const steps = protocolSteps(sick);
  assert.equal(steps.length, 4);
  for (const step of steps) {
    assert.ok(step.best >= 0 && step.best < 2, `${step.label} has no option`);
    assert.ok(step.bestLabel, `${step.label} has no recommended option label`);
  }
});

test('a step is judged by the choice that was made, not by the outcome', () => {
  const steps = protocolSteps(sick);
  const actions = [
    { k: 'opt', id: steps[0].id, i: steps[0].best },
    { k: 'opt', id: steps[1].id, i: steps[1].best === 0 ? 1 : 0 },
  ];
  const review = protocolReview(sick, actions);
  assert.equal(review[0].done, true);
  assert.equal(review[1].done, false);
  assert.equal(review[1].picked, steps[1].best === 0 ? 1 : 0);
  assert.equal(review[2].done, false);
  assert.equal(review[2].picked, null);
});

test('a scenario with no protocol has no checklist', () => {
  const plain = SCENARIOS.find((s) => s.id === 'firstDay');
  assert.deepEqual(protocolSteps(plain), []);
});
