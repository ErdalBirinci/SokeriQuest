/* ============================================================
   history.js — the last two weeks of played days
   Stored in this browser only: no account, no upload. The AGP
   report is drawn from these, and nothing leaves the device.
   ============================================================ */

const KEY = 'sq:days';
const MAX_DAYS = 14;

export function loadDays() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(raw) ? raw.filter((d) => d && Array.isArray(d.g)) : [];
  } catch {
    return [];
  }
}

export function saveDay(scenarioId, series, startMin) {
  const day = {
    s: scenarioId,
    t: ((startMin % 1440) + 1440) % 1440,
    g: series.map((p) => Math.round(p.g)),
  };
  const days = [...loadDays(), day].slice(-MAX_DAYS);
  try {
    localStorage.setItem(KEY, JSON.stringify(days));
  } catch {
    /* private mode or a full quota: the game works without history */
  }
  return days;
}

export function clearDays() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
}
