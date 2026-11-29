/* ============================================================
   main.js — entry point and main loop
   ============================================================ */

import { Game } from './game.js';
import { UI } from './ui.js';

const game = new Game();
const ui = new UI(game);
ui.init();

let last = performance.now();
let lastIdleRender = 0;

// A hidden tab and a paused day both stop being work: the clock is re-based on
// the way back so the day does not jump forward while nobody was looking.
document.addEventListener('visibilitychange', () => {
  last = performance.now();
});

function frame(ts) {
  const dt = Math.min(0.12, (ts - last) / 1000);
  last = ts;

  if (document.hidden) {
    requestAnimationFrame(frame);
    return;
  }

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

  // a paused board changes only when something happens, so twice a second is
  // plenty; the running board is redrawn every frame
  if (game.status === 'running' || ts - lastIdleRender > 400) {
    lastIdleRender = ts;
    ui.render();
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// handy for inspecting state from the console
window.__sokeri = { game, ui };
