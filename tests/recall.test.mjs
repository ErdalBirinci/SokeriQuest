import test from 'node:test';
import assert from 'node:assert/strict';

import { dueTopics, loadRecall, recordAnswer } from '../js/recall.js';
import { pickQuestions } from '../js/quiz.js';

const DAY = 86400000;
const NOW = Date.UTC(2026, 0, 1);

function memoryStore() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

test('a miss comes back tomorrow, and right answers widen the gap', () => {
  const store = memoryStore();
  recordAnswer('stacking', false, { store, now: NOW });

  assert.equal(dueTopics({ store, now: NOW + DAY - 1 }).length, 0);
  assert.deepEqual(dueTopics({ store, now: NOW + DAY }).map((t) => t.topic), ['stacking']);

  recordAnswer('stacking', true, { store, now: NOW + DAY });
  let state = loadRecall(store).topics.stacking;
  assert.equal(state.step, 1);
  assert.equal(state.wrong, 1);
  assert.equal(state.right, 1);
  assert.equal(dueTopics({ store, now: NOW + DAY + 3 * DAY - 1 }).length, 0);
  assert.equal(dueTopics({ store, now: NOW + DAY + 3 * DAY }).length, 1);

  recordAnswer('stacking', true, { store, now: NOW + DAY + 3 * DAY });
  assert.equal(loadRecall(store).topics.stacking.step, 2);
  recordAnswer('stacking', true, { store, now: NOW + DAY + 3 * DAY });
  recordAnswer('stacking', true, { store, now: NOW + DAY + 3 * DAY });
  assert.equal(loadRecall(store).topics.stacking.step, 3, 'the step stops at the last interval');
});

test('a wrong answer starts the schedule over', () => {
  const store = memoryStore();
  for (let i = 0; i < 3; i += 1) recordAnswer('lows', true, { store, now: NOW });
  recordAnswer('lows', false, { store, now: NOW });

  const state = loadRecall(store).topics.lows;
  assert.equal(state.step, 0);
  assert.equal(state.due, NOW + DAY);
});

test('an overdue topic leads the quiz, and is not asked twice', () => {
  const questions = pickQuestions({ lows: true }, 3, ['stacking']);
  assert.equal(questions[0].topic, 'stacking');
  assert.equal(questions[0].recall, true);
  assert.ok(questions.some((q) => q.topic === 'lows'));
  assert.equal(new Set(questions.map((q) => q.q)).size, questions.length);

  // a topic the day already asks is not marked as a recall
  const same = pickQuestions({ stacking: true }, 3, ['stacking']);
  assert.equal(same[0].topic, 'stacking');
  assert.equal(same[0].recall, false);
});

test('a day without a due topic behaves exactly as before', () => {
  const clean = pickQuestions({}, 3, []);
  assert.equal(clean.length, 3);
  assert.equal(clean[0].topic, 'wellDone');
  assert.ok(clean.every((q) => q.recall === false));
  assert.equal(new Set(clean.map((q) => q.q)).size, clean.length);
});
