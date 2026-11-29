/* ============================================================
   resume.js — keep a day that is half played
   A day is 1,440 minutes. Refreshing the tab used to throw all of
   it away; this keeps one snapshot per browser so the player can
   come back to the minute they left. Local only, like history.
   ============================================================ */

const KEY = 'sq:day';
const MIN_SAVE_MINUTE = 10;

export function saveDayProgress(game) {
  if (!game || !game.state || !game.scenario) return;
  if (game.status === 'ended' || game.status === 'select') return;
  if (typeof game.snapshot !== 'function') return;
  try {
    // the payload lives in game.snapshot(), so the resume path can be tested in Node
    localStorage.setItem(KEY, JSON.stringify(game.snapshot()));
  } catch {
    /* private mode or a full quota: the game works without it */
  }
}

export function loadDayProgress() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!raw || raw.v !== 1 || typeof raw.id !== 'string') return null;
    if (!raw.state || !Array.isArray(raw.state.series)) return null;
    if ((raw.t || 0) < MIN_SAVE_MINUTE) return null;
    return raw;
  } catch {
    return null;
  }
}

export function clearDayProgress() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
}
