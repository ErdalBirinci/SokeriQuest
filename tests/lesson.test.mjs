import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENARIOS } from '../js/data.js';
import { LESSONS } from '../js/lessons.js';
import { playCarelessDay } from '../js/careless.js';
import { referenceSummary } from '../js/reference.js';

test('every scenario carries a lesson sentence, including the drills', () => {
  for (const scenario of SCENARIOS) {
    assert.ok(LESSONS[scenario.id], `${scenario.id} has no lesson`);
    assert.ok(LESSONS[scenario.id].length > 40, `${scenario.id}'s lesson is too thin`);
  }
});

test('a day played carelessly comes out worse than the same day played carefully', () => {
  const scenario = SCENARIOS.find((s) => s.id === 'firstDay');
  const reference = referenceSummary(scenario);
  const careless = playCarelessDay(scenario);
  assert.ok(careless.tir < reference.tir, `careless ${careless.tir}% vs careful ${reference.tir}%`);
  assert.ok(careless.score < reference.score);
  // and the mistake is the one the debrief names
  assert.equal(careless.flags.lateBolus, true);
});

test('a low that the careless player causes arrives with a named cause', () => {
  const scenario = SCENARIOS.find((s) => s.id === 'microNight');
  const careless = playCarelessDay(scenario);
  assert.ok(careless.minutes.low > 0, 'ignoring the fall has to cost something');
  const causes = careless.notes.filter((n) => n.why);
  assert.ok(causes.length >= 1, 'a low with no explanation teaches nothing');
  assert.match(causes[0].text, /^\d\d:\d\d — /);
});
