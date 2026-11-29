import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkTimes, lastReading, readingsAt, trendSentence } from '../js/blind.js';

test('a fingerstick day has five checks spread across it', () => {
  assert.deepEqual(checkTimes(1440), [0, 360, 720, 1080, 1440]);
  assert.deepEqual(checkTimes(300), [0, 75, 150, 225, 300]);
});

test('only the checks that have happened are known', () => {
  const series = Array.from({ length: 100 }, (_, i) => ({ t: i * 5, g: 100 + i }));
  const readings = readingsAt(series, checkTimes(500));
  assert.equal(readings.length, 5);
  const known = lastReading(readings, 260);
  assert.equal(known.t, 250);
  assert.equal(lastReading(readings, -1), null);
});

test('the keyboard reader gets a sentence, not a shape', () => {
  const series = Array.from({ length: 60 }, (_, i) => ({ t: i * 5, g: 100 + i * 2 }));
  assert.equal(trendSentence(series, 120, 360), '08:00, 148 mg/dL, rising 0.4 per minute');
  const flat = series.map((p) => ({ ...p, g: 120 }));
  assert.equal(trendSentence(flat, 120, 360), '08:00, 120 mg/dL, steady');
  assert.equal(trendSentence([], 0, 0), '');
});
