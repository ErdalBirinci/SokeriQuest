/* ============================================================
   backup.js — take the days with you
   Everything the game remembers is a handful of localStorage keys.
   A player who changes phone, or a teacher collecting a term of work,
   should be able to carry them as a file instead of losing them.
   Deliberately not included: the safety gate and the coach flag.
   A new device should still see the gate before it plays.
   ============================================================ */

const APP = 'sokeriquest-backup';
const VERSION = 1;
const KEYS = ['sq:days', 'sq:skills', 'sq:week', 'sq:recall', 'sq:day'];

/** The file a player downloads: a small, readable JSON document. */
export function exportData(store = localStorage, now = new Date()) {
  const data = {};
  for (const key of KEYS) {
    const raw = store.getItem(key);
    if (raw !== null) data[key] = raw;
  }
  return JSON.stringify({ app: APP, version: VERSION, exported: now.toISOString(), data }, null, 2);
}

/**
 * Reads a file back. Every value must be the JSON the app itself wrote;
 * unknown keys are ignored rather than trusted. Replaces the keys it carries.
 */
export function importData(text, store = localStorage) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('That file is not JSON.');
  }
  if (!parsed || parsed.app !== APP || !parsed.data || typeof parsed.data !== 'object') {
    throw new Error('That is not a SokeriQuest export.');
  }
  const keys = Object.keys(parsed.data).filter((k) => KEYS.includes(k));
  if (!keys.length) throw new Error('The file has no SokeriQuest data in it.');
  for (const key of keys) {
    const value = parsed.data[key];
    if (typeof value !== 'string') throw new Error('The file is damaged.');
    try {
      JSON.parse(value);
    } catch {
      throw new Error('The file is damaged.');
    }
  }
  for (const key of keys) store.setItem(key, parsed.data[key]);
  return { keys, summary: summarize(parsed.data, keys) };
}

function summarize(data, keys) {
  const read = (key, fallback) => {
    if (!keys.includes(key)) return fallback;
    try {
      return JSON.parse(data[key]) ?? fallback;
    } catch {
      return fallback;
    }
  };
  const days = read('sq:days', []);
  const skills = read('sq:skills', { days: 0 });
  const recall = read('sq:recall', { topics: {} });
  return {
    days: Array.isArray(days) ? days.length : 0,
    skillDays: Number(skills && skills.days) || 0,
    recallTopics: recall && recall.topics ? Object.keys(recall.topics).length : 0,
  };
}
