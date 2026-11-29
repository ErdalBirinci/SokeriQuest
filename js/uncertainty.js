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

/**
 * The four corners of that uncertainty. `carbs` scales the glucose the counted
 * plate actually delivers, which is what a 10% miscount changes; `isf` scales
 * insulin sensitivity by 15%.
 */
export const PERTURBATIONS = [
  { isf: 1.15, carbs: 1.1 },
  { isf: 1.15, carbs: 0.9 },
  { isf: 0.85, carbs: 1.1 },
  { isf: 0.85, carbs: 0.9 },
];

const round1 = (v) => Math.round(v * 10) / 10;

/** The carb gain a scenario plays with when its profile does not carry one. */
export const carbGainOf = (scenario) =>
  scenario.profile.carbGain ?? 4.0 * (70 / scenario.profile.weight);

/**
 * A carb count off by 10% is modelled as the same plate delivering 10% more or
 * less glucose, which is `profile.carbGain`. The ICR lives in the player's
 * decisions, not in the engine, so changing it moved nothing.
 */
export function cornerScenario(scenario, { isf, carbs }) {
  return {
    ...scenario,
    profile: {
      ...scenario.profile,
      isf: round1(scenario.profile.isf * isf),
      carbGain: round1(carbGainOf(scenario) * carbs),
    },
  };
}

/**
 * The envelope of the four corners of that uncertainty.
 * @returns {{band:{t:number,lo:number,hi:number}[], days:number} | null}
 */
export function uncertaintyBand(scenario, actions) {
  if (!actions || !actions.length) return null;
  const runs = PERTURBATIONS.map((p) => replayDay(cornerScenario(scenario, p), actions))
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
