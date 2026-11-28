/* ============================================================
   metrics.js — the numbers clinicians actually look at
   TIR alone hides a lot: two days with 70% in range can feel
   completely different. CV, tight range and GMI tell the rest.
   ============================================================ */

const pct = (count, total) => (total ? Math.round((count / total) * 100) : 0);

export function dayMetrics(series, state = null) {
  const g = series.map((p) => p.g);
  const n = g.length || 1;
  const mean = g.reduce((a, b) => a + b, 0) / n;
  const sd = Math.sqrt(g.reduce((a, b) => a + (b - mean) ** 2, 0) / n);

  const inBand = (lo, hi) => g.filter((v) => v >= lo && v <= hi).length;

  // largest rise after a meal, measured from shortly before the first bite
  let postPeak = 0;
  for (const meal of state ? state.meals : []) {
    const before = series.find((p) => p.t >= meal.t0 - 10);
    const after = series.filter((p) => p.t >= meal.t0 && p.t <= meal.t0 + 240);
    if (!before || !after.length) continue;
    const peak = Math.max(...after.map((p) => p.g)) - before.g;
    if (peak > postPeak) postPeak = peak;
  }

  return {
    mean: Math.round(mean),
    sd: Math.round(sd),
    cv: mean ? Math.round((sd / mean) * 100) : 0,
    tir: pct(inBand(70, 180), n),
    titr: pct(inBand(70, 140), n),
    tbr: pct(g.filter((v) => v < 70).length, n),
    tar: pct(g.filter((v) => v > 180).length, n),
    // GMI (Bergenstal et al., 2018): 3.31 + 0.02392 × mean glucose in mg/dL
    gmi: Number((3.31 + 0.02392 * mean).toFixed(1)),
    postPeak: Math.round(postPeak),
  };
}
