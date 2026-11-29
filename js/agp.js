/* ============================================================
   agp.js — ambulatory glucose profile across the saved days
   The same shape a clinic report uses: percentile bands by time
   of day, so a pattern ("every evening after 20:00") is visible
   even when no single day looks bad.
   ============================================================ */

const BIN = 30;
const BINS = (24 * 60) / BIN;

/** Aligns every saved day on the clock and buckets it into 30-minute bins. */
export function agpBuckets(days) {
  const buckets = Array.from({ length: BINS }, () => []);
  for (const day of days) {
    // a day carries one sample per minute up to and including its last minute;
    // that closing sample is 24:00, the same clock as 00:00 of the next day, so
    // it must not be folded into the first bin
    const count = Math.min(day.g.length, 1440);
    for (let i = 0; i < count; i++) {
      const clock = (((day.t || 0) + i) % 1440 + 1440) % 1440;
      buckets[Math.floor(clock / BIN)].push(day.g[i]);
    }
  }
  return buckets.map((values) => {
    if (!values.length) return null;
    values.sort((a, b) => a - b);
    const q = (p) => values[Math.min(values.length - 1, Math.round(p * (values.length - 1)))];
    return { p10: q(0.1), p25: q(0.25), p50: q(0.5), p75: q(0.75), p90: q(0.9) };
  });
}

export function drawAgp(svg, days) {
  if (!svg) return;
  const buckets = agpBuckets(days || []);
  const w = svg.clientWidth || 640;
  const h = svg.clientHeight || 150;
  const left = 34;
  const right = 10;
  const top = 10;
  const bottom = 18;
  const plotW = w - left - right;
  const plotH = h - top - bottom;
  const lo = 40;
  const hi = 320;
  const X = (bin) => left + (bin / (BINS - 1)) * plotW;
  const Y = (v) => top + plotH - ((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * plotH;

  const path = (key) => buckets
    .map((b, i) => (b ? `${i === 0 || !buckets[i - 1] ? 'M' : 'L'}${X(i).toFixed(1)},${Y(b[key]).toFixed(1)}` : ''))
    .join('');

  const area = (a, b) => {
    const top_ = [];
    const bottom_ = [];
    buckets.forEach((bin, i) => {
      if (!bin) return;
      top_.push(`${top_.length ? 'L' : 'M'}${X(i).toFixed(1)},${Y(bin[a]).toFixed(1)}`);
      bottom_.unshift(`L${X(i).toFixed(1)},${Y(bin[b]).toFixed(1)}`);
    });
    return top_.length ? `${top_.join('')}${bottom_.join('')}Z` : '';
  };

  const parts = [];
  parts.push(`<rect x="${left}" y="${Y(180)}" width="${plotW}" height="${Y(70) - Y(180)}" fill="rgba(62,224,176,0.07)"/>`);
  for (const v of [70, 180]) {
    parts.push(`<line x1="${left}" y1="${Y(v)}" x2="${left + plotW}" y2="${Y(v)}" stroke="rgba(255,255,255,0.12)" stroke-dasharray="2 4"/>`);
    parts.push(`<text x="${left - 6}" y="${Y(v) + 3}" text-anchor="end" font-family="ui-monospace,monospace" font-size="8.5" fill="#5d6e86">${v}</text>`);
  }
  parts.push(`<path d="${area('p10', 'p90')}" fill="rgba(155,140,255,0.14)"/>`);
  parts.push(`<path d="${area('p25', 'p75')}" fill="rgba(155,140,255,0.24)"/>`);
  parts.push(`<path d="${path('p50')}" fill="none" stroke="#9b8cff" stroke-width="1.8" stroke-linejoin="round"/>`);

  for (let i = 0; i <= 4; i++) {
    const bin = Math.round(((BINS - 1) / 4) * i);
    const minute = bin * BIN;
    const anchor = i === 0 ? 'start' : i === 4 ? 'end' : 'middle';
    parts.push(`<text x="${X(bin)}" y="${h - 3}" text-anchor="${anchor}" font-family="ui-monospace,monospace" font-size="9" fill="#5d6e86">${String(Math.floor(minute / 60)).padStart(2, '0')}:00</text>`);
  }

  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.innerHTML = parts.join('');
}
