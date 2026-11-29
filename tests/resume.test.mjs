/* The half-played day has to come back exactly as it left.
   The case that used to break: the tab closed while a situation was on screen.
   That event is already marked as delivered, so a naive restore resumed from the
   same minute with the decision silently skipped — the player never saw it. */

import test from 'node:test';
import assert from 'node:assert/strict';

import { Game } from '../js/game.js';
import { SCENARIO_MAP } from '../js/data.js';

/** Advance until a situation is waiting (or give up). */
function runToEvent(game, limit = 4000) {
  let guard = 0;
  while (game.status !== 'event' && guard++ < limit) game.advanceTime(5);
  return game.status === 'event';
}

test('a day saved with a situation on screen comes back with that situation', () => {
  const original = new Game();
  original.start(SCENARIO_MAP.firstDay);
  original.begin();
  assert.ok(runToEvent(original), 'first day should reach a situation');

  const waitingId = original.pendingEventId;
  assert.ok(waitingId, 'a delivered situation must be remembered while it is open');

  const saved = original.snapshot();
  assert.equal(saved.pendingEvent, waitingId, 'the snapshot carries the unanswered event');
  assert.equal(saved.t, original.state.t);

  const restored = new Game();
  let delivered = null;
  restored.on('event', (ev) => { delivered = ev; });
  assert.equal(restored.restore(saved), true);

  assert.equal(restored.status, 'event', 'the day waits for the answer, it does not run on');
  assert.equal(delivered?.id, waitingId, 'restore re-opens the situation that was saved');
  assert.equal(restored.pendingEventId, waitingId);
  assert.equal(restored.state.t, saved.t, 'and it is the same minute');
});

test('answering the restored situation does not deliver it a second time', () => {
  const original = new Game();
  original.start(SCENARIO_MAP.firstDay);
  original.begin();
  assert.ok(runToEvent(original));

  const saved = original.snapshot();
  const restored = new Game();
  const seen = [];
  restored.on('event', (ev) => seen.push(ev.id));
  restored.restore(saved);

  const waiting = restored.events.find((e) => e.id === saved.pendingEvent);
  seen.length = 0;
  restored.applyOption(waiting.options[0], waiting);
  assert.equal(restored.pendingEventId, null, 'the answer clears the waiting state');

  for (let i = 0; i < 20 && restored.status === 'running'; i++) restored.advanceTime(3);
  assert.ok(!seen.includes(saved.pendingEvent), 'the same situation must not fire again');
});

test('a save taken between situations resumes without inventing one', () => {
  const original = new Game();
  original.start(SCENARIO_MAP.firstDay);
  original.begin();
  original.advanceTime(30);
  assert.equal(original.status, 'running');

  const saved = original.snapshot();
  assert.equal(saved.pendingEvent, null);

  const restored = new Game();
  let delivered = 0;
  restored.on('event', () => { delivered += 1; });
  restored.restore(saved);

  assert.equal(restored.status, 'paused');
  assert.equal(delivered, 0, 'nothing is opened that was not open when saved');
  assert.equal(restored.state.t, 30);
});

test('a snapshot survives the round trip through JSON', () => {
  const original = new Game();
  original.start(SCENARIO_MAP.dawn);
  original.begin();
  assert.ok(runToEvent(original));
  original.bolus(2, 'aspart');

  const saved = JSON.parse(JSON.stringify(original.snapshot()));
  const restored = new Game();
  assert.equal(restored.restore(saved), true);
  assert.equal(restored.state.t, original.state.t);
  assert.equal(restored.state.doses.length, original.state.doses.length);
  assert.deepEqual(restored.actions, original.actions);
  assert.equal(restored.pendingEventId, saved.pendingEvent);
});
