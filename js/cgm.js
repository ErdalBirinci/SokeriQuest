/* ============================================================
   cgm.js — read a CGM export, in the page
   Dexcom Clarity and Libre View both export CSV with a timestamp
   and a glucose column, and both change the column names between
   versions. Rather than a format list, this finds the glucose
   column by name, falls back to the widest numeric column, and
   reads timestamps where it can.

   The start time is returned as minutes past midnight, so the
   caller can place the line on the same clock as the day it is
   minutes. A file with no timestamped row at all has no start time, and
   the caller has to say so rather than pretend.

   Nothing leaves the page: the file is read as text and drawn,
   never uploaded or stored.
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

/** Milliseconds for a timestamp cell, or null when it is not a timestamp. */
function timeOf(cell) {
  if (!cell) return null;
  const text = String(cell).trim();
  // ISO or "YYYY-MM-DD hh:mm" (Dexcom). Parsed as local time, as exported.
  const iso = Date.parse(text.replace(' ', 'T'));
  if (Number.isFinite(iso)) return iso;
  // "28-11-2026 07:00" (Libre View in most locales)
  const dmy = text.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})[ T](\d{1,2}):(\d{2})/);
  if (dmy) {
    const [, d, m, y, hh, mm] = dmy;
    return new Date(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm)).getTime();
  }
  return null;
}

/** Minutes past midnight, in the reader's local time. */
function clockMinutes(ms) {
  const d = new Date(ms);
  return d.getHours() * 60 + d.getMinutes();
}

/**
 * Minutes for every row, relative to the first timestamped row.
 * Anchors are exact; the gaps between them are linear in row index, and rows
 * before or after all anchors use the median interval of the file.
 */
function placeInTime(points, anchors) {
  if (!anchors.length) return null;
  const base = anchors[0].ms;
  const times = new Array(points.length).fill(null);
  for (const a of anchors) times[a.i] = (a.ms - base) / 60000;

  const steps = [];
  for (let k = 1; k < anchors.length; k++) {
    const gap = (anchors[k].ms - anchors[k - 1].ms) / 60000;
    const rows = anchors[k].i - anchors[k - 1].i;
    if (gap > 0 && rows > 0) steps.push(gap / rows);
  }
  steps.sort((a, b) => a - b);
  const step = steps.length ? steps[Math.floor(steps.length / 2)] : 5;

  for (let i = 0; i < times.length; i++) {
    if (times[i] !== null) continue;
    let prev = null;
    let next = null;
    for (const a of anchors) {
      if (a.i < i) prev = a;
      else if (a.i > i) { next = a; break; }
    }
    if (prev && next) {
      const span = next.i - prev.i;
      times[i] = times[prev.i] + (times[next.i] - times[prev.i]) * ((i - prev.i) / span);
    } else if (prev) {
      times[i] = times[prev.i] + step * (i - prev.i);
    } else {
      times[i] = times[next.i] - step * (next.i - i);
    }
  }
  return times;
}

/**
 * @returns {{series: {t:number,g:number}[], startMin: number|null, to:number,
 *            column:string} | {error:string}}
 *
 * `startMin` is null when the file carries no readable clock, and the line
 * cannot be placed on a real time axis.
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
    // a headerless export can still have the timestamp in the first column;
    // it cannot be the glucose column at the same time
    if (timeCol < 0 && glucoseCol > 0 && timeOf(body[0]?.[0])) timeCol = 0;
  }
  if (glucoseCol < 0) return { error: 'No glucose column found. A CSV with a glucose (mg/dL) column works best.' };

  const points = [];
  for (const r of body) {
    const g = Number(String(r[glucoseCol]).replace(',', '.'));
    if (!Number.isFinite(g) || g < 20 || g > 600) continue;
    const ms = timeCol >= 0 ? timeOf(r[timeCol]) : null;
    points.push({ ms, g });
  }
  if (points.length < 8) return { error: 'Only a handful of readings were found — is this the right file?' };

  // A timestamped row is an anchor at its real time. Rows without a stamp are
  // still placed in order: interpolated between the anchors around them, and
  // spaced by the file's own median interval outside them. A file with one
  // clocked row still keeps that row's time instead of throwing the clock away.
  const anchors = points.map((p, i) => ({ i, ms: p.ms })).filter((a) => a.ms !== null);
  const placed = placeInTime(points, anchors);
  let series;
  let startMin = null;

  if (placed) {
    const base = anchors[0].ms;
    const shift = Math.min(...placed);
    // the clock time of the earliest reading, wrapped into one day
    startMin = ((clockMinutes(base) + Math.round(shift)) % 1440 + 1440) % 1440;
    series = points.map((p, i) => ({ t: Math.round(placed[i] - shift), g: Math.round(p.g) }));
    series.sort((a, b) => a.t - b.t);
  } else {
    // no clock at all: the readings are still in order, so the shape survives,
    // and `startMin: null` makes the caller say the time axis is not real
    series = points.map((p, i) => ({ t: i * 5, g: Math.round(p.g) }));
  }

  const columns = looksLikeHeader ? header[glucoseCol] : `column ${glucoseCol + 1}`;
  return { series, startMin, to: series.at(-1).t, column: columns };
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

/**
 * Put an imported day on the scenario's clock.
 * @returns {{series: {t:number,g:number}[], offset:number, dropped:number, anchored:boolean}}
 */
export function alignToDay(parsed, startMin, duration) {
  if (parsed.startMin === null) {
    // the file has no clock at all: it starts where the scenario starts, and the
    // caller must say that this is a shape, not a time of day
    return { series: parsed.series.map((p) => ({ ...p })), offset: 0, dropped: 0, anchored: false };
  }
  const offset = parsed.startMin - startMin;
  const placed = parsed.series.map((p) => ({ t: p.t + offset, g: p.g }));
  const kept = placed.filter((p) => p.t >= 0 && p.t <= duration);
  return { series: kept, offset, dropped: placed.length - kept.length, anchored: true };
}
