/* ============================================================
   blind.js — a day with no CGM
   Before sensors, a day was five numbers and a lot of inference.
   These helpers keep that mode honest: the checks are fixed points,
   and everything between them is unknown until the next one.
   ============================================================ */

const clock = (min) => {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

/** Five scheduled checks: the start, then every quarter of the day. */
export function checkTimes(duration) {
  return [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(duration * f));
}

/** The reading taken at each check, from the line the engine actually produced. */
export function readingsAt(series, times) {
  if (!series || !series.length) return [];
  return times
    .map((t) => {
      const point = series.find((p) => p.t >= t) || series[series.length - 1];
      return point ? { t, g: point.g } : null;
    })
    .filter(Boolean);
}

/** The most recent check that has already happened. */
export function lastReading(readings, now) {
  let latest = null;
  for (const r of readings) {
    if (r.t <= now) latest = r;
  }
  return latest;
}

/**
 * One sentence for a keyboard reader: where the line is and which way it is
 * going, in the same words a person would use out loud.
 */
export function trendSentence(series, t, startMin) {
  if (!series || !series.length) return '';
  const at = series.find((p) => p.t >= t) || series[series.length - 1];
  const back = [...series].reverse().find((p) => p.t <= at.t - 15) || series[0];
  const span = Math.max(1, at.t - back.t);
  const rate = (at.g - back.g) / span;
  const direction = Math.abs(rate) < 0.3 ? 'steady' : rate > 0 ? 'rising' : 'falling';
  const speed = Math.abs(rate) < 0.3 ? '' : ` ${Math.abs(rate).toFixed(1)} per minute`;
  return `${clock(startMin + at.t)}, ${Math.round(at.g)} mg/dL, ${direction}${speed}`;
}
