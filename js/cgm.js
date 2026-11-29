/* ============================================================
   cgm.js — read a CGM export, in the page
   Dexcom Clarity and Libre View both export CSV with a timestamp
   and a glucose column, and both change the column names between
   versions. Rather than a format list, this finds the glucose
   column by name, falls back to the widest numeric column, and
   reads timestamps where it can. Nothing leaves the page: the
   file is read as text and drawn, never uploaded or stored.
   ============================================================ */

const GLUCOSE_NAME = /(glucose|glukoz|sgv|mg\/?dl|sensor)/i;
const TIME_NAME = /(timestamp|time|date|tarih|saat)/i;

const splitRows = (text) => {
  const clean = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  const lines = clean.split('\n').filter((l) => l.trim());
  const counts = [[',', 0], [';', 0], ['\t', 0]];
  for (const line of lines.slice(0, 5)) {
    for (const pair of counts) pair[1] += line.split(pair[0]).length - 1;
  }
  counts.sort((a, b) => b[1] - a[1]);
  const sep = counts[0][1] > 0 ? counts[0][0] : ',';
  return lines.map((l) => l.split(sep).map((c) => c.trim().replace(/^"|"$/g, '')));
};

const asMinutes = (cell) => {
  if (!cell) return null;
  const numeric = Number(cell);
  // a bare number is either a minute offset or a serial date; both are fine
  if (Number.isFinite(numeric) && numeric > 0) return numeric;
  const t = Date.parse(cell.replace(' ', 'T'));
  return Number.isFinite(t) ? t : null;
};

/** "2026-11-28 07:05" or "28-11-2026 07:05" → minutes from the first reading. */
function timestampCell(cell) {
  const t = Date.parse(cell.replace(' ', 'T'));
  if (Number.isFinite(t)) return t / 60000;
  const dmy = cell.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})[ T](\d{1,2}):(\d{2})/);
  if (dmy) {
    const [, d, m, y, hh, mm] = dmy;
    return Date.UTC(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm)) / 60000;
  }
  return null;
}

/**
 * @returns {{series: {t:number,g:number}[], from:number, to:number, column:string} | {error:string}}
 */
export function parseCgm(text) {
  if (!text || typeof text !== 'string') return { error: 'That file is empty.' };
  const rows = splitRows(text);
  if (rows.length < 5) return { error: 'That file has too few rows to draw a day.' };

  const header = rows[0];
  const looksLikeHeader = header.some((c) => c && !Number.isFinite(Number(c)) && /[a-z]/i.test(c));
  const body = looksLikeHeader ? rows.slice(1) : rows;

  let glucoseCol = -1;
  let timeCol = -1;
  if (looksLikeHeader) {
    glucoseCol = header.findIndex((c) => GLUCOSE_NAME.test(c) && !/ketone|insulin|carbs|rate/i.test(c));
    timeCol = header.findIndex((c) => TIME_NAME.test(c));
  }
  if (glucoseCol < 0) {
    // no usable name: take the column whose values sit in a glucose range most often
    const width = Math.max(...body.map((r) => r.length));
    let best = -1;
    let bestScore = 0;
    for (let c = 0; c < width; c++) {
      let score = 0;
      for (const r of body) {
        const v = Number(r[c]);
        if (Number.isFinite(v) && v >= 30 && v <= 500) score += 1;
      }
      if (score > bestScore) { bestScore = score; best = c; }
    }
    glucoseCol = bestScore >= Math.min(5, body.length) ? best : -1;
  }
  if (glucoseCol < 0) return { error: 'No glucose column found. A CSV with a glucose (mg/dL) column works best.' };

  const points = [];
  for (const r of body) {
    const g = Number(String(r[glucoseCol]).replace(',', '.'));
    if (!Number.isFinite(g) || g < 20 || g > 600) continue;
    let stamp = null;
    if (timeCol >= 0 && r[timeCol]) stamp = timestampCell(r[timeCol]);
    if (stamp === null && looksLikeHeader === false && r[0]) stamp = asMinutes(r[0]);
    // no timestamp at all: assume the usual five-minute sensor interval
    if (stamp === null) stamp = points.length * 5;
    points.push({ t: stamp, g });
  }
  if (points.length < 8) return { error: 'Only a handful of readings were found — is this the right file?' };

  points.sort((a, b) => a.t - b.t);
  const base = points[0].t;
  const series = points.map((p) => ({ t: Math.round(p.t - base), g: Math.round(p.g) }));
  const columns = looksLikeHeader ? header[glucoseCol] : `column ${glucoseCol + 1}`;
  return { series, from: 0, to: series.at(-1).t, column: columns };
}

/** Time in range for an imported day, on the same 70–180 band the game uses. */
export function cgmSummary(series) {
  const inRange = series.filter((p) => p.g >= 70 && p.g <= 180).length;
  const low = series.filter((p) => p.g < 70).length;
  const high = series.filter((p) => p.g > 180).length;
  const sum = series.reduce((a, p) => a + p.g, 0);
  return {
    count: series.length,
    hours: Math.round((series.at(-1).t / 60) * 10) / 10,
    tir: Math.round((inRange / series.length) * 100),
    low: Math.round((low / series.length) * 100),
    high: Math.round((high / series.length) * 100),
    avg: Math.round(sum / series.length),
  };
}
