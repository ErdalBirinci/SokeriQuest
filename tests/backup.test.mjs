import test from 'node:test';
import assert from 'node:assert/strict';

import { exportData, importData } from '../js/backup.js';

function memoryStore(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    has: (k) => map.has(k),
    value: (k) => map.get(k),
  };
}

const SEED = {
  'sq:days': JSON.stringify([{ s: 'firstDay', t: 420, g: [110, 120] }]),
  'sq:skills': JSON.stringify({ days: 3, counts: { lows: 2 }, log: [{}, {}, { lows: true }] }),
  'sq:week': JSON.stringify({ i: 2, carry: null, results: [{ id: 'firstDay', tir: 88 }] }),
  'sq:recall': JSON.stringify({ topics: { lows: { step: 0, wrong: 1, right: 0, due: 0 } } }),
  'sq:day': JSON.stringify({ scenario: { id: 'firstDay' } }),
  'sq:gate': '1',
  'sq:coach': '1',
};

test('a backup carries the learning data and leaves the device flags behind', () => {
  const text = exportData(memoryStore(SEED), new Date('2026-01-01T00:00:00Z'));
  const parsed = JSON.parse(text);

  assert.equal(parsed.format, 'sokeri-backup');
  assert.equal(parsed.formatVersion, 1);
  assert.equal(parsed.app, 'quest');
  assert.equal(parsed.exported, '2026-01-01T00:00:00.000Z');
  assert.deepEqual(Object.keys(parsed.data).sort(), ['sq:day', 'sq:days', 'sq:recall', 'sq:skills', 'sq:week']);
  assert.equal(parsed.data['sq:gate'], undefined);
  assert.equal(parsed.data['sq:coach'], undefined);
});

test('an import restores every key and reports what arrived', () => {
  const text = exportData(memoryStore(SEED), new Date('2026-01-01T00:00:00Z'));
  const target = memoryStore();
  const { keys, summary } = importData(text, target);

  assert.equal(keys.length, 5);
  assert.equal(target.value('sq:days'), SEED['sq:days']);
  assert.equal(target.value('sq:recall'), SEED['sq:recall']);
  assert.equal(target.has('sq:gate'), false, 'a new device must still see the safety gate');
  assert.deepEqual(summary, { days: 1, skillDays: 3, recallTopics: 1 });
});

test('a file that is not an export is refused without touching storage', () => {
  const target = memoryStore({ 'sq:days': '[]' });
  assert.throws(() => importData('not json', target), /not JSON/);
  assert.throws(() => importData('{"app":"other","data":{}}', target), /not a SokeriQuest export/);
  // A valid file from a sibling tool carries the same envelope, not this app.
  assert.throws(
    () =>
      importData(
        '{"format":"sokeri-backup","formatVersion":1,"app":"sport","data":{"sq:days":"[]"}}',
        target,
      ),
    /not a SokeriQuest export/,
  );
  assert.throws(() => importData('{"app":"sokeriquest-backup","data":{}}', target), /no SokeriQuest data/);
  assert.throws(() => importData('{"app":"sokeriquest-backup","data":{"sq:days":5}}', target), /damaged/);
  assert.throws(() => importData('{"app":"sokeriquest-backup","data":{"sq:days":"{oops"}}', target), /damaged/);
  assert.equal(target.value('sq:days'), '[]');
});

test('unknown keys in a file are ignored', () => {
  const text = JSON.stringify({
    app: 'sokeriquest-backup',
    data: { 'sq:days': '[]', 'sq:somethingElse': '"x"' },
  });
  const target = memoryStore();
  const { keys } = importData(text, target);
  assert.deepEqual(keys, ['sq:days']);
  assert.equal(target.has('sq:somethingElse'), false);
});
