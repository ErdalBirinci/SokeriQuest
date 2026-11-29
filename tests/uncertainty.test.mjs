import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENARIOS } from '../js/data.js';
import { playReferenceDay } from '../js/reference.js';
import { uncertaintyBand } from '../js/uncertainty.js';

const day = SCENARIOS.find((s) => s.id === 'firstDay');
const played = playReferenceDay(day);

test('the careful day records the choice it made at every event', () => {
  assert.ok(Array.isArray(played.referenceChoices));
  assert.equal(played.referenceChoices.length, day.events.length);
  for (const choice of played.referenceChoices) {
    assert.ok(choice.label, `${choice.id} has no label`);
    assert.ok(choice.index >= 0, `${choice.id} has no option index`);
  }
});

test('the uncertainty band brackets the day it came from', () => {
  const result = uncertaintyBand(day, played.actions);
  assert.ok(result, 'no band');
  assert.equal(result.days, 4);
  assert.ok(result.band.length > 100);
  for (const point of result.band) assert.ok(point.lo <= point.hi);

  const inside = result.band.filter((p, i) => {
    const g = played.series[i] ? played.series[i].g : null;
    return g !== null && g >= p.lo - 1 && g <= p.hi + 1;
  }).length;
  assert.ok(inside / result.band.length >= 0.8, `only ${Math.round((inside / result.band.length) * 100)}% inside`);
});

test('the band is the same twice: no random noise', () => {
  const a = uncertaintyBand(day, played.actions).band;
  const b = uncertaintyBand(day, played.actions).band;
  assert.deepEqual(a, b);
});
