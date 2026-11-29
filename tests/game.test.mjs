import test from 'node:test';
import assert from 'node:assert/strict';

import { Game } from '../js/game.js';
import { SCENARIO_MAP } from '../js/data.js';

const runDay = (game) => {
  let pending = null;
  game.on('event', (ev) => { pending = ev; });
  let guard = 0;
  while (game.status !== 'ended' && guard++ < 2000) {
    if (game.status === 'event' && pending) {
      const ev = pending;
      pending = null;
      game.applyOption(ev.options[0]);
      continue;
    }
    if (game.status !== 'running') break;
    game.advanceTime(1);
  }
  return game.result;
};

test('a full day runs to the end and scores inside its bounds', () => {
  const game = new Game();
  game.start(SCENARIO_MAP.firstDay);
  game.begin();
  const result = runDay(game);

  assert.equal(game.status, 'ended');
  assert.ok(result, 'finish() must produce a result');
  assert.equal(result.minutes.total, SCENARIO_MAP.firstDay.duration + 1);
  assert.ok(result.score >= 0 && result.score <= 100, `score ${result.score}`);
  assert.match(result.grade, /^[ABCDE]$/);
  assert.ok(Array.isArray(result.notes) && result.notes.length > 0);
  assert.equal(result.series.length, result.minutes.total);
});

test('the same inputs always produce the same day', () => {
  const play = () => {
    const game = new Game();
    game.start(SCENARIO_MAP.firstDay);
    game.begin();
    const r = runDay(game);
    return r.series.map((p) => `${p.t}:${p.g.toFixed(3)}`).join('|');
  };
  assert.equal(play(), play());
});

test('an injected basal does not run the pump on top', () => {
  const game = new Game();
  game.start(SCENARIO_MAP.sickDay);
  game.begin();
  assert.equal(game.state.basalMode, 'injection');
  assert.equal(game.state.basalInfusion, 0);
  game.advanceTime(240);
  assert.equal(game.state.basalInfusion, 0, 'glargine must be the only basal');
  const glargine = game.state.doses.filter((d) => d.type === 'glarjin');
  assert.equal(glargine.length, 1);
  assert.ok(glargine[0].units > 0);
});

test('a pump scenario keeps its programmed basal infusion', () => {
  const game = new Game();
  game.start(SCENARIO_MAP.firstDay);
  game.begin();
  game.advanceTime(120);
  const expected = SCENARIO_MAP.firstDay.profile.basalRate / 60;
  assert.ok(Math.abs(game.state.basalInfusion - expected) < 0.2 * expected);
});

test('a meal with no carbohydrates leaves no undo point and no action', () => {
  const game = new Game();
  game.start(SCENARIO_MAP.firstDay);
  game.begin();

  assert.equal(game.eat([]), null);
  assert.equal(game.eat([{ food: 'nothing' }]), null);
  assert.equal(game.eat([{ food: 'cay' }]), null, 'tea has no carbohydrate to count');
  assert.equal(game.actions.length, 0, 'nothing was decided');
  assert.equal(game.undoSnap, null, 'nothing to undo');
  assert.equal(game.state.meals.length, 0);
  assert.equal(game.logs.length, 1, 'only the scenario-start note');
});
