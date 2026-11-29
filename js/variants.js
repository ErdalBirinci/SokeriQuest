/* ============================================================
   variants.js — the same choices on a different body
   The engine is deterministic, so replaying a recorded day with one
   profile constant changed is not an estimate: it is the same day
   played by someone whose insulin works differently.
   ============================================================ */

import { replayDay } from './share.js';

export const BODIES = [
  { id: 'sensitive', label: '15% more sensitive to insulin', isf: 1.15, color: '#7fd4ff' },
  { id: 'resistant', label: '15% less sensitive to insulin', isf: 0.85, color: '#ffb454' },
];

/** A copy of the scenario with insulin sensitivity scaled; never mutates the input. */
export function withBody(scenario, isfMul) {
  return {
    ...scenario,
    profile: {
      ...scenario.profile,
      isf: Math.round(scenario.profile.isf * isfMul * 10) / 10,
    },
  };
}

/**
 * Replay the recorded actions for each body.
 * @returns {{id:string,label:string,color:string,series:{t:number,g:number}[]}[]}
 */
export function bodyLines(scenario, actions, bodies = BODIES) {
  return bodies.map((body) => {
    const result = replayDay(withBody(scenario, body.isf), actions);
    return {
      id: body.id,
      label: body.label,
      color: body.color,
      series: result ? result.series : [],
    };
  });
}

/** Mean glucose is enough to say which way a body moved the same day. */
export function meanOf(series) {
  if (!series.length) return 0;
  return Math.round(series.reduce((sum, p) => sum + p.g, 0) / series.length);
}
