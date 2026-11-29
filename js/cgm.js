/* ============================================================
   cgm.js — read a CGM export, in the page
   Dexcom Clarity and Libre View both export CSV with a timestamp
   and a glucose column, and both change the column names, the date
   format, the decimal mark and the unit between versions and
   locales. Rather than a format list, this finds the glucose column
   by name, reads the timestamps it recognises, and counts the rows
   it could not read instead of dropping them silently.

   The start time is returned as minutes past midnight, so the
   caller can place the line on the same clock as the day it is
   compared with. A file with no timestamped row at all has no start
   time, and the caller has to say so rather than pretend.

   Nothing leaves the page: the file is read as text and drawn,
   never uploaded or stored.
   ============================================================ */

const GLUCOSE_NAME = /(glucose|glukoz|sgv|mg\/?dl|sensor)/i;
const TIME_NAME = /(timestamp|time|date|tarih|saat)/i;
const NOT_GLUCOSE = /ketone|insulin|carbs|carb|rate|basal|bolus|step|heart/i;

/** One line, split on `sep`, respecting quoted cells ("112,5" is one value). */
function splitLine(line, sep) {
  const out = [];
  let cell = '';
  let quoted = false;
  for (const ch of line) {
    if (ch === '"') { quoted = !quoted; continue; }
    if (!quoted && ch === sep) { out.push(cell.trim()); cell = ''; continue; }
    cell += ch;
  }
  out.push(cell.trim());
  return out;
}

/** Counts separators outside quotes, so a decimal comma does not pick the delimiter. */
function countOutsideQuotes(line, sep) {
  let count = 0;
  let quoted = false;
  for (const ch of line) {
    if (ch === '"') quoted = !quoted;
    else if (!quoted && ch === sep) count += 1;
  }
  return count;
}

const splitRows = (text) => {
  const clean = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  const lines = clean.split('\n').filter((l) => l.trim());
  const counts = [[',', 0], [';', 0], ['\t', 0]];
  for (const line of lines.slice(0, 8)) {
    for (const pair of counts) pair[1] += countOutsideQuotes(line, pair[0]);
  }
  counts.sort((a, b) => b[1] - a[1]);
  const sep = counts[0][1] > 0 ? counts[0][0] : ',';
  return lines.map((l) => splitLine(l, sep));
};

/** "5,6" or " 5.6 " → 5.6. Anything else is NaN. */
function num(cell) {
  if (cell === null || cell === undefined) return NaN;
  const text = String(cell).replace(/\s/g, '').replace(',', '.');
  if (!text || !/^-?\d*(\.\d+)?$/.test(text)) return NaN;
  return Number(text);
}

function localMs(day, month, year, hh, mm, ss, ampm) {
  let h = Number(hh);
  if (ampm) {
    const p = ampm.toLowerCase();
    if (p === 'pm' && h < 12) h += 12;
    if (p === 'am' && h === 12) h = 0;
  }
  return new Date(Number(year), Number(month) - 1, Number(day), h, Number(mm), Number(ss || 0)).getTime();
}

/**
 * Milliseconds for a timestamp cell, or null when it is not a timestamp.
 * Understands ISO (with or without a timezone), "YYYY/MM/DD",
 * day-first and month-first dates with slashes, dots or dashes, an optional
 * AM/PM, and Unix seconds or milliseconds.
 */
function timeOf(cell) {
  if (cell === null || cell === undefined) return null;
  const text = String(cell).trim();
  if (!text) return null;

  if (/^\d{10}$/.test(text)) return Number(text) * 1000;
  if (/^\d{13}$/.test(text)) return Number(text);

  // ISO 8601, with or without a time or an offset
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) {
    const iso = Date.parse(text.replace(' ', 'T'));
    if (Number.isFinite(iso)) return iso;
  }

  // 2026/11/28 07:02, 2026.11.28 07:02
  let m = text.match(/^(\d{4})[/.](\d{1,2})[/.](\d{1,2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (m) return localMs(m[3], m[2], m[1], m[4], m[5], m[6], m[7]);

  // 28.11.2026 07:02, 11/28/2026 07:02, with optional AM/PM
  m = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    // 28/11 is day-first, 11/28 is month-first; 05/06 is read as day-first,
    // which is what a European export means and is stated in the note
    const dayFirst = a > 12 || b <= 12;
    const day = dayFirst ? a : b;
    const month = dayFirst ? b : a;
    return localMs(day, month, m[3], m[4], m[5], m[6], m[7]);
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
 *            column:string, skipped:number, unit:string} | {error:string}}
 *
 * `skipped` counts data rows whose glucose cell could not be read at all, so
 * the debrief can say how much of the file was dropped. `startMin` is null when
 * no row carries a readable clock.
 */
export function parseCgm(text) {
  if (!text || typeof text !== 'string') return { error: 'That file is empty.' };
  const rows = splitRows(text);
  if (rows.length < 5) return { error: 'That file has too few rows to draw a day.' };

  // Libre exports put a few metadata lines above the real header; the header is
  // the first row that names a glucose column, wherever it is near the top.
  let headerIndex = -1;
  for (let i = 0; i < Math.min(rows.length, 12); i++) {
    const cells = rows[i].filter((c) => c);
    // two cells at least: a title line like "Glucose Data" names glucose but is
    // not a header row, and treating it as one makes column 1 the readings
    if (cells.length >= 2 && rows[i].some((c) => c && GLUCOSE_NAME.test(c) && !NOT_GLUCOSE.test(c))) {
      headerIndex = i;
      break;
    }
  }
  let header = null;
  let body;
  if (headerIndex >= 0) {
    header = rows[headerIndex];
    body = rows.slice(headerIndex + 1);
  } else {
    const first = rows[0];
    const genericHeader = first.some((c) => c && !Number.isFinite(Number(c)) && /[a-z]/i.test(c));
    header = genericHeader ? first : null;
    body = genericHeader ? rows.slice(1) : rows;
  }
  if (!body.length) return { error: 'That file has no readings under its header.' };

  let glucoseCol = -1;
  let timeCol = -1;
  if (header) {
    glucoseCol = header.findIndex((c) => c && GLUCOSE_NAME.test(c) && !NOT_GLUCOSE.test(c));
    timeCol = header.findIndex((c) => c && TIME_NAME.test(c));
  }
  if (glucoseCol < 0) {
    // no usable name: take the column whose values sit in a glucose range most often
    const width = Math.max(...body.map((r) => r.length));
    let best = -1;
    let bestScore = 0;
    for (let c = 0; c < width; c++) {
      let score = 0;
      for (const r of body) {
        const v = num(r[c]);
        if (Number.isFinite(v) && v >= 1 && v <= 600) score += 1;
      }
      if (score > bestScore) { bestScore = score; best = c; }
    }
    glucoseCol = bestScore >= Math.min(5, body.length) ? best : -1;
    // a headerless export can still have the timestamp in the first column;
    // it cannot be the glucose column at the same time
    if (timeCol < 0 && glucoseCol > 0 && timeOf(body[0]?.[0])) timeCol = 0;
  }
  if (glucoseCol < 0) return { error: 'No glucose column found. A CSV with a glucose (mg/dL) column works best.' };

  // read what can be read, and count what cannot
  const raw = [];
  let skipped = 0;
  for (const r of body) {
    const value = num(r[glucoseCol]);
    if (!Number.isFinite(value) || value <= 0) { skipped += 1; continue; }
    const ms = timeCol >= 0 ? timeOf(r[timeCol]) : null;
    raw.push({ ms, g: value });
  }

  // a whole file in mmol/L (Libre View outside the US) is converted, not dropped
  const unit = raw.length && Math.max(...raw.map((p) => p.g)) < 35 ? 'mmol/L' : 'mg/dL';
  const factor = unit === 'mmol/L' ? 18.0182 : 1;

  const points = [];
  for (const p of raw) {
    const g = p.g * factor;
    if (g < 20 || g > 600) { skipped += 1; continue; }
    points.push({ ms: p.ms, g });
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

  const columns = header && glucoseCol >= 0 && header[glucoseCol] ? header[glucoseCol] : `column ${glucoseCol + 1}`;
  return { series, startMin, to: series.at(-1).t, column: columns, skipped, unit };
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
