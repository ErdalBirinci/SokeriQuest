import test from 'node:test';
import assert from 'node:assert/strict';

import { SCENARIO_MAP } from '../js/data.js';
import { playReferenceDay } from '../js/reference.js';
import { dayLink, readDay, replayDay } from '../js/share.js';

const rounded = (series) => series.map((p) => `${p.t}:${p.g.toFixed(2)}`).join('|');

test('a shared link replays the exact same day', () => {
  const res = playReferenceDay(SCENARIO_MAP.trainingDay);
  const link = dayLink(res.scenario.id, res.actions, 'http://127.0.0.1/game.html');
  const parsed = readDay(link.slice(link.indexOf('?')));

  assert.ok(parsed, 'the link must decode');
  assert.equal(parsed.scenario.id, 'trainingDay');

  const replay = replayDay(parsed.scenario, parsed.actions);
  assert.equal(rounded(replay.series), rounded(res.series));
  assert.equal(replay.score, res.score);
  assert.equal(replay.tir, res.tir);
});

test('a link stays short enough to paste', () => {
  const res = playReferenceDay(SCENARIO_MAP.firstDay);
  const link = dayLink(res.scenario.id, res.actions, 'http://127.0.0.1/game.html');
  assert.ok(link.length < 2000, `link is ${link.length} characters`);
});

test('a corrupt link is ignored instead of thrown', () => {
  assert.equal(readDay('?day=not-base64-!!'), null);
  assert.equal(readDay('?day=' + btoa(JSON.stringify({ s: 'nope', a: [] }))), null);
  assert.equal(readDay(''), null);
});
