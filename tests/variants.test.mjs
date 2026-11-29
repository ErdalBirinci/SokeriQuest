import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENARIOS } from '../js/data.js';
import { playReferenceDay } from '../js/reference.js';
import { bodyLines, meanOf, withBody } from '../js/variants.js';

const day = SCENARIOS.find((s) => s.id === 'firstDay');

test('a body variant changes the profile, never the scenario it came from', () => {
  const before = day.profile.isf;
  const variant = withBody(day, 1.15);
  assert.equal(day.profile.isf, before);
  assert.ok(variant.profile.isf > before);
  assert.equal(variant.id, day.id);
  assert.equal(variant.events, day.events);
});

test('the same choices on two bodies produce two different days', () => {
  const played = playReferenceDay(day);
  const lines = bodyLines(day, played.actions);
  assert.equal(lines.length, 2);
  for (const line of lines) {
    assert.ok(line.series.length > 100, `${line.id} has no series`);
    assert.equal(line.series.length, played.series.length);
  }
  const sensitive = lines.find((l) => l.id === 'sensitive');
  const resistant = lines.find((l) => l.id === 'resistant');
  // more sensitive to insulin means the same doses pull harder
  assert.ok(meanOf(sensitive.series) < meanOf(resistant.series),
    `${meanOf(sensitive.series)} should be below ${meanOf(resistant.series)}`);
});
