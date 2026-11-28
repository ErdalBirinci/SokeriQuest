/* ============================================================
   main.js — entry point and main loop
   ============================================================ */

import { Game } from './game.js';
import { UI } from './ui.js';

const game = new Game();
const ui = new UI(game);
ui.init();

let last = performance.now();

function frame(ts) {
  const dt = Math.min(0.12, (ts - last) / 1000);
  last = ts;

  if (game.status === 'running') {
    // at 1x, four simulated minutes pass per real second: a day takes about six minutes
    ui.acc += dt * 4 * game.speed;
    if (ui.acc >= 1) {
      const n = Math.floor(ui.acc);
      ui.acc -= n;
      const completed = game.advanceTime(n);
      if (!completed) ui.acc = 0;
    }
  }

  ui.render();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// handy for inspecting state from the console
window.__sokeri = { game, ui };
