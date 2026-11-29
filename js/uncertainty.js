/* ============================================================
   uncertainty.js — how much of the line is the decision, and how
   much is the model?
   The engine is deterministic, so a band drawn from random noise
   would be a lie. This band is the honest version: the same day
   replayed with the two constants a real person never knows
   exactly — how many carbs were counted and how hard insulin
   pulls — each off by a realistic margin.
   ============================================================ */

import { replayDay } from './share.js';

const PERTURBATIONS = [
  { isf: 1.15, icr: 1.1 },
  { isf: 1.15, icr: 0.9 },
  { isf: 0.85, icr: 1.1 },
  { isf: 0.85, icr: 0.9 },
];

function withPerturbation(scenario, { isf, icr }) {
  return {
    ...scenario,
    profile: {
      ...scenario.profile,
      isf: Math.round(scenario.profile.isf * isf * 10) / 10,
      icr: Math.round(scenario.profile.icr * icr * 10) / 10,
    },
  };
}

/**
 * The envelope of the four corners of that uncertainty.
 * @returns {{band:{t:number,lo:number,hi:number}[], days:number} | null}
 */
export function uncertaintyBand(scenario, actions) {
  if (!actions || !actions.length) return null;
  const runs = PERTURBATIONS.map((p) => replayDay(withPerturbation(scenario, p), actions))
    .filter((r) => r && r.series && r.series.length);
  if (runs.length < 2) return null;

  const shortest = Math.min(...runs.map((r) => r.series.length));
  const band = [];
  for (let i = 0; i < shortest; i++) {
    const values = runs.map((r) => r.series[i].g);
    band.push({
      t: runs[0].series[i].t,
      lo: Math.min(...values),
      hi: Math.max(...values),
    });
  }
  return { band, days: runs.length };
}
