/* ============================================================
   week.js — five linked days
   The scenarios are separate days by design. A week joins five of
   them so yesterday can matter: a training day leaves muscles
   sensitive, a late dinner leaves a short night behind it. The
   carry-over is one ordinary model effect, so nothing new has to
   be trusted in the engine.
   ============================================================ */

const KEY = 'sq:week';

/** The order a week is played in: guided, busy, training, late night, dawn. */
export const WEEK_DAYS = ['firstDay', 'workdayStress', 'trainingDay', 'nightOut', 'dawn'];

/**
 * What yesterday leaves behind. One effect, chosen because it is the same
 * mechanism the day itself taught; a calm day leaves nothing.
 */
export const CARRY = {
  trainingDay: {
    effect: { type: 'sens', value: 1.15, dur: 720, label: "Yesterday's training" },
    why: 'Muscles are still refilling their glycogen, so the same insulin goes further this morning.',
  },
  nightOut: {
    effect: { type: 'egp', value: 0.2, dur: 480, label: 'A short night' },
    why: 'A late meal and a short night raise overnight liver output into the morning.',
  },
  workdayStress: {
    effect: { type: 'egp', value: 0.15, dur: 300, label: 'Tension in the shoulders' },
    why: 'A tense day keeps stress hormones up for a few hours after it ends.',
  },
};

export function loadWeek() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!raw || !Number.isInteger(raw.i) || raw.i < 0 || raw.i > WEEK_DAYS.length) return null;
    return { i: raw.i, carry: raw.carry || null, results: Array.isArray(raw.results) ? raw.results : [] };
  } catch {
    return null;
  }
}

function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode: the week simply does not survive a reload */
  }
  return state;
}

export function startWeek() {
  return save({ i: 0, carry: null, results: [] });
}

export function clearWeek() {
  try { localStorage.removeItem(KEY); } catch { /* nothing to clear */ }
}

/** The day to play now: which scenario, which number, and what yesterday left. */
export function currentWeekDay(state = loadWeek()) {
  if (!state || state.i >= WEEK_DAYS.length) return null;
  const prev = state.results.at(-1);
  return {
    id: WEEK_DAYS[state.i],
    dayNumber: state.i + 1,
    of: WEEK_DAYS.length,
    carry: state.carry,
    why: prev ? CARRY[prev.id]?.why || null : null,
  };
}

/**
 * Record a finished week day and work out what it leaves for tomorrow.
 * Returns the updated state; `i` advances past the day just played.
 */
export function recordWeekDay(result, state = loadWeek()) {
  if (!state) return null;
  const id = result.scenario.id;
  // A retry replays the same week day; it replaces that day's result instead of
  // appending a second copy, which used to count the day twice, skip the day
  // after it and skew the average.
  const number = Number(result.scenario.weekDay) || state.i + 1;
  const index = Math.min(Math.max(0, number - 1), WEEK_DAYS.length - 1);
  const results = state.results.slice(0, index + 1);
  results[index] = { id, tir: result.tir };
  const carry = CARRY[id]?.effect || null;
  const next = Math.max(state.i, index + 1);
  return save({ i: Math.min(next, WEEK_DAYS.length), carry, results });
}

/** How many results are in, for the card. */
export function weekProgress(state = loadWeek()) {
  if (!state) return null;
  const avg = state.results.length
    ? Math.round(state.results.reduce((a, r) => a + r.tir, 0) / state.results.length)
    : 0;
  return { dayNumber: Math.min(state.i + 1, WEEK_DAYS.length), of: WEEK_DAYS.length, avg, done: state.i >= WEEK_DAYS.length };
}
