import test from 'node:test';
import assert from 'node:assert/strict';

import { lowEpisodes, explainLows } from '../js/review.js';

const seriesOf = (values, step = 5) => values.map((g, i) => ({ t: i * step, g }));

const state = (series, { doses = [], meals = [], effects = [] } = {}) => ({
  t: series[series.length - 1].t,
  g: series[series.length - 1].g,
  series,
  doses,
  meals,
  effects,
});

test('lowEpisodes finds each run below 70 and its lowest point', () => {
  const eps = lowEpisodes(seriesOf([120, 90, 68, 60, 55, 72, 80, 66, 64, 80]));
  assert.equal(eps.length, 2);
  assert.deepEqual(eps[0], { from: 10, to: 20, min: 55 });
  assert.deepEqual(eps[1], { from: 35, to: 40, min: 64 });
});

test('lowEpisodes returns nothing when the day stays in range', () => {
  assert.deepEqual(lowEpisodes(seriesOf([100, 120, 140, 150])), []);
});

test('a low after two boluses inside two hours is called stacking', () => {
  const s = seriesOf([200, 190, 170, 150, 130, 110, 95, 78, 64, 58, 55, 60, 70], 10);
  const notes = explainLows(state(s, {
    doses: [
      { type: 'aspart', units: 4, t0: 0 },
      { type: 'aspart', units: 3, t0: 60 },
    ],
  }), { startMin: 6 * 60 });

  assert.equal(notes.length, 1);
  assert.match(notes[0].text, /still active when this low started/);
  assert.match(notes[0].text, /2 boluses/);
  assert.equal(notes[0].why, true);
  assert.equal(notes[0].kind, 'warn');
})

test('a severe low is flagged as bad', () => {
  const s = seriesOf([160, 140, 110, 80, 62, 48, 52, 70, 90], 10);
  const notes = explainLows(state(s), { startMin: 0 });
  assert.equal(notes.length, 1);
  assert.equal(notes[0].kind, 'bad');
  assert.match(notes[0].text, /no rapid insulin was active/);
});
