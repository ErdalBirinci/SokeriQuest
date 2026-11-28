/* ============================================================
   review.js — the "why did this low happen" pass
   Pure functions over a finished day: no DOM, no state mutation.
   ============================================================ */

import { iob, INSULINS } from './model.js';

const clock = (min) => {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

/** Contiguous runs below the low threshold, with their deepest point. */
export function lowEpisodes(series, threshold = 70) {
  const episodes = [];
  let current = null;
  for (const p of series) {
    if (p.g < threshold) {
      if (!current) current = { from: p.t, to: p.t, min: p.g };
      current.to = p.t;
      current.min = Math.min(current.min, p.g);
    } else if (current) {
      episodes.push(current);
      current = null;
    }
  }
  if (current) episodes.push(current);
  return episodes;
}

/** mg/dL per minute over the window ending at t. */
function fallRate(series, t, window = 15) {
  const later = series.find((p) => p.t >= t);
  const earlier = [...series].reverse().find((p) => p.t <= t - window);
  if (!later || !earlier || later.t === earlier.t) return 0;
  return (later.g - earlier.g) / (later.t - earlier.t);
}

const minutes = (n) => `${Math.round(n)} minutes`;

/**
 * One readable cause per low. Prose beats a number here: the player has to
 * recognise the decision, not the value.
 */
export function explainLows(state, { startMin = 0, limit = 2 } = {}) {
  const rapids = state.doses.filter((d) => INSULINS[d.type] && INSULINS[d.type].kind === 'rapid');
  const episodes = lowEpisodes(state.series)
    .filter((e) => e.to - e.from >= 8)
    .sort((a, b) => a.min - b.min)
    .slice(0, limit)
    .sort((a, b) => a.from - b.from);

  return episodes.map((e) => {
    const at = clock(startMin + e.from);
    const recent = rapids.filter((d) => d.t0 <= e.from && e.from - d.t0 <= 300);
    const latest = recent[recent.length - 1];
    const active = iob(state, e.from);
    const rate = fallRate(state.series, e.from);
    const meal = [...state.meals].reverse().find((m) => m.t0 <= e.from && e.from - m.t0 <= 150);
    const exercise = state.effects.find((x) => x.type === 'exercise' && e.from >= x.from && e.from < x.to);

    let text;
    if (recent.length >= 2 && latest.t0 - recent[0].t0 <= 120 && active >= 1) {
      text = `${at} — ${active.toFixed(1)} U was still active when this low started: ${recent.length} boluses were given inside ${minutes(latest.t0 - recent[0].t0)}, so the later one landed on insulin that had not finished working. That is the stack that carries glucose through the floor.`;
    } else if (active >= 1) {
      const covered = meal
        ? `, and the meal it covered (${Math.round(meal.carbs)} g) had already absorbed`
        : ', with no meal left to absorb';
      text = `${at} — ${active.toFixed(1)} U of insulin was still active from a ${latest.units} U bolus given ${minutes(e.from - latest.t0)} earlier${covered}. Glucose was falling ${Math.abs(rate).toFixed(1)} mg/dL per minute when it crossed 70.`;
    } else if (exercise) {
      text = `${at} — glucose dropped into the low range during "${exercise.label || 'exercise'}". Working muscle takes up glucose faster while insulin is on board, so the same insulin went further than it would at rest.`;
    } else if (!recent.length) {
      text = `${at} — no rapid insulin was active in the five hours before this low. It came from the basal rate and the overnight profile: the kind of low that a 03:00 check is meant to catch.`;
    } else {
      text = `${at} — glucose fell ${Math.abs(rate).toFixed(1)} mg/dL per minute into the low range, with ${active.toFixed(1)} U of residual insulin active.`;
    }

    return { kind: e.min < 54 ? 'bad' : 'warn', why: true, text: `${text} (lowest ${Math.round(e.min)} mg/dL, ${minutes(e.to - e.from)}.)` };
  });
}
