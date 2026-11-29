/* ============================================================
   skills.js — the habits a player keeps getting wrong
   Seventeen days are a curriculum only if something remembers what
   the last few days said. This keeps counts in this browser, never
   on a server, and only ever reports a habit once it has enough
   days behind it to mean something.
   ============================================================ */

const KEY = 'sq:skills';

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

const empty = () => ({ days: 0, counts: {} });

export function loadSkills(store = localStorage) {
  try {
    const raw = JSON.parse(store.getItem(KEY) || 'null');
    if (!raw || typeof raw.days !== 'number' || typeof raw.counts !== 'object') return empty();
    return { days: raw.days, counts: { ...raw.counts } };
  } catch {
    return empty();
  }
}

/** One more day, with the habits it tested counted against it. */
export function recordSkills(result, store = localStorage) {
  const state = loadSkills(store);
  const flags = skillFlags(result);
  state.days += 1;
  for (const [id, bad] of Object.entries(flags)) {
    if (bad) state.counts[id] = (state.counts[id] || 0) + 1;
  }
  try {
    store.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode: the ledger is optional */
  }
  return state;
}

/**
 * The habit that slips most often, once there are at least three days and it
 * has actually slipped on two of them. Small samples produce confident nonsense.
 */
export function weakestSkill(state, { minDays = 3, minSlips = 2 } = {}) {
  if (!state || state.days < minDays) return null;
  let worst = null;
  for (const id of Object.keys(SKILL_LABELS)) {
    const count = state.counts[id] || 0;
    if (count < minSlips) continue;
    const rate = count / state.days;
    if (!worst || rate > worst.rate) {
      worst = { id, label: SKILL_LABELS[id], count, days: state.days, rate };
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
 * slips most, once the ledger is sure of it, and otherwise the caller's own
 * pick. The reason travels with the id so the strip can say why it chose it.
 */
export function nextDay(state, fallbackId = null) {
  const weak = weakestSkill(state);
  const id = weak ? drillFor(weak.id) : null;
  if (!id) return fallbackId ? { id: fallbackId, why: null } : null;
  return { id, why: { label: weak.label, count: weak.count, days: weak.days } };
}
