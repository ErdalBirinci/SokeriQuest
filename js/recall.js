/* ============================================================
   recall.js — the questions a day does not ask again
   The debrief picks from what went wrong today, so a topic missed on
   day three could go unasked for weeks. This keeps the miss and brings
   the topic back on a widening schedule: 1, 3, 7, then 14 days. A wrong
   answer starts the schedule over; a right one moves it out.
   Local only, like everything else in this game.
   ============================================================ */

const KEY = 'sq:recall';
const DAY = 86400000;

/** Days until the next ask, by how many times it has been recalled right. */
export const RECALL_STEPS = [1, 3, 7, 14];

const empty = () => ({ topics: {} });

export function loadRecall(store = localStorage) {
  try {
    const raw = JSON.parse(store.getItem(KEY) || 'null');
    if (!raw || typeof raw.topics !== 'object' || raw.topics === null) return empty();
    return { topics: raw.topics };
  } catch {
    return empty();
  }
}

function save(state, store) {
  try {
    store.setItem(KEY, JSON.stringify(state));
  } catch {
    /* private mode: the schedule is optional */
  }
  return state;
}

/**
 * One answer, right or wrong, moves the topic's next ask.
 * A miss returns it tomorrow; a right answer widens the gap.
 */
export function recordAnswer(topic, correct, { store = localStorage, now = Date.now() } = {}) {
  if (!topic) return loadRecall(store);
  const state = loadRecall(store);
  const prev = state.topics[topic] || { step: 0, wrong: 0, right: 0 };
  const step = correct ? Math.min(prev.step + 1, RECALL_STEPS.length - 1) : 0;
  const days = correct ? RECALL_STEPS[step] : 1;
  state.topics[topic] = {
    step,
    wrong: prev.wrong + (correct ? 0 : 1),
    right: prev.right + (correct ? 1 : 0),
    due: now + days * DAY,
  };
  return save(state, store);
}

/** Topics whose next ask has arrived, oldest first; a miss sorts before a right. */
export function dueTopics({ store = localStorage, now = Date.now() } = {}) {
  const { topics } = loadRecall(store);
  return Object.keys(topics)
    .map((topic) => ({ topic, ...topics[topic] }))
    .filter((t) => Number.isFinite(t.due) && t.due <= now)
    .sort((a, b) => a.due - b.due || (b.wrong || 0) - (a.wrong || 0));
}
