/* ============================================================
   skills.js — the habits a player keeps getting wrong
   Seventeen days are a curriculum only if something remembers what
   the last few days said. This keeps a rolling window of the last
   seven days in this browser, never on a server, and drops a day once
   it is old enough that the habit it tested has been answered since.
   ============================================================ */

const KEY = 'sq:skills';

/** How far back the ledger looks. Older days leave, so an old slip cannot vote forever. */
export const SKILL_WINDOW = 7;

/** The smallest sample that may name a habit, and the slips it needs inside the window. */
export const SKILL_MIN_DAYS = 3;
export const SKILL_MIN_SLIPS = 3;

export const SKILL_LABELS = {
  timing: 'bolus timing',
  stacking: 'counting insulin on board',
  lows: 'avoiding lows',
  highs: 'avoiding long highs',
};

/** Which habits the day tested, from the flags the engine already produces. */
export function skillFlags(result) {
  if (!result) return {};
  const minutes = result.minutes || {};
  return {
    timing: Boolean(result.flags && result.flags.lateBolus),
    stacking: (result.stackEvents || 0) > 0,
    lows: (minutes.low || 0) > 0,
    highs: (minutes.vhigh || 0) > 60,
  };
}

const empty = () => ({ days: 0, counts: {}, log: [] });

/** Where a habit last slipped, as an index into the window; -1 when it has not. */
function lastSlip(log, id) {
  for (let i = log.length - 1; i >= 0; i -= 1) {
    if (log[i] && log[i][id]) return i;
  }
  return -1;
}

/** Totals read off the window, so the window is the only thing that decides them. */
function summarize(log) {
  const counts = {};
  for (const flags of log) {
    for (const id of Object.keys(SKILL_LABELS)) {
      if (flags && flags[id]) counts[id] = (counts[id] || 0) + 1;
    }
  }
  return { days: log.length, counts, log };
}

/**
 * A ledger written before the window kept only totals. Its rate is the one thing
 * worth keeping, so it is laid out inside the window, oldest first — those days
 * are the first to age out.
 */
function fromTotals(raw) {
  const total = Math.floor(Number(raw.days) || 0);
  const days = Math.max(0, Math.min(total, SKILL_WINDOW));
  const log = Array.from({ length: days }, () => ({}));
  for (const id of Object.keys(SKILL_LABELS)) {
    const count = Number(raw.counts[id]) || 0;
    const kept = Math.max(0, Math.min(days, Math.round((count * days) / total)));
    for (let i = 0; i < kept; i += 1) log[i][id] = true;
  }
  return log;
}

export function loadSkills(store = localStorage) {
  try {
    const raw = JSON.parse(store.getItem(KEY) || 'null');
    if (!raw || typeof raw.counts !== 'object' || raw.counts === null) return empty();
    const log = Array.isArray(raw.log) ? raw.log.slice(-SKILL_WINDOW) : fromTotals(raw);
    return summarize(log);
  } catch {
    return empty();
  }
}

/** One more day at the end of the window, with the habits it tested counted against it. */
export function recordSkills(result, store = localStorage) {
  const log = loadSkills(store).log.slice();
  log.push(skillFlags(result));
  const state = summarize(log.slice(-SKILL_WINDOW));
  try {
    store.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode: the ledger is optional */
  }
  return state;
}

/**
 * The habit that slips most often in the window, once it holds at least three
 * days and the habit has slipped on three of them. Two slips in a week are
 * usually one bad evening, and a wrong drill costs more than a quiet strip.
 * A tie goes to the habit that slipped most recently: over one shared window
 * equal rates mean equal counts, and the fresher slip is the open wound.
 */
export function weakestSkill(state, { minDays = SKILL_MIN_DAYS, minSlips = SKILL_MIN_SLIPS } = {}) {
  if (!state || state.days < minDays) return null;
  const log = Array.isArray(state.log) ? state.log : null;
  let worst = null;
  let worstLast = -1;
  for (const id of Object.keys(SKILL_LABELS)) {
    const count = state.counts[id] || 0;
    if (count < minSlips) continue;
    const rate = count / state.days;
    const last = log ? lastSlip(log, id) : -1;
    if (!worst || rate > worst.rate || (rate === worst.rate && last > worstLast)) {
      worst = { id, label: SKILL_LABELS[id], count, days: state.days, rate };
      worstLast = last;
    }
  }
  return worst;
}

/** The drill that isolates a habit, or null when there is no clean match. */
export function drillFor(skillId) {
  return {
    timing: 'microLateBolus',
    stacking: 'microStacking',
    lows: 'microHypo',
    highs: 'restaurantNight',
  }[skillId] || null;
}

/**
 * The day to put in front of the player next: the drill for the habit that
 * slips most, once the window is sure of it, and otherwise the caller's own
 * pick. The reason travels with the id so the strip can say why it chose it.
 */
export function nextDay(state, fallbackId = null) {
  const weak = weakestSkill(state);
  const id = weak ? drillFor(weak.id) : null;
  if (!id) return fallbackId ? { id: fallbackId, why: null } : null;
  return { id, why: { label: weak.label, count: weak.count, days: weak.days } };
}
