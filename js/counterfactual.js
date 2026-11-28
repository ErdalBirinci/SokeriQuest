/* ============================================================
   counterfactual.js — "what if I had done that differently?"
   The engine is deterministic, so a day can be replayed with one
   action changed. This is the cheapest way to turn a debrief into
   an experiment.
   ============================================================ */

import { replayDay } from './share.js';
import { FOOD_MAP } from './data.js';

const clock = (min) => {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

const eventOf = (scenario, id) => {
  const index = Number(String(id || '').split(':')[1]);
  return Number.isInteger(index) ? scenario.events[index] : null;
};

/** Human line for a recorded action, e.g. "12:10 · Bolus 3 U". */
export function describeAction(action, scenario) {
  const at = clock(scenario.startMin + action.t);
  if (action.k === 'bolus') return `${at} · Bolus ${action.u} U`;
  if (action.k === 'eat') return `${at} · Ate ${action.items.map(([food, n]) => `${n}× ${FOOD_MAP[food] ? FOOD_MAP[food].name : food}`).join(', ')}`;
  if (action.k === 'temp') return `${at} · Temporary basal ${action.p}% for ${action.d / 60} h`;
  if (action.k === 'glar') return `${at} · Long-acting ${action.u} U`;
  const ev = eventOf(scenario, action.id);
  const opt = ev ? ev.options[action.i] : null;
  return `${at} · ${opt ? opt.label : 'A choice'}`;
}

/**
 * Concrete alternatives for one action. Only actions the player actually
 * recognised as a decision get alternatives: a bolus can go up or down, an
 * event can be answered differently.
 */
export function alternativesFor(action, scenario, index) {
  const out = [];

  if (action.k === 'bolus') {
    for (const step of [-1, 1]) {
      const units = Math.round((action.u + step) * 2) / 2;
      if (units >= 0.5) {
        out.push({
          label: `${units} U instead of ${action.u} U`,
          index,
          patch: { ...action, u: units },
        });
      }
    }
    return out;
  }

  if (action.k === 'opt') {
    const ev = eventOf(scenario, action.id);
    if (!ev) return out;
    ev.options.forEach((opt, i) => {
      if (i === action.i) return;
      out.push({ label: opt.label, index, patch: { ...action, i } });
    });
    return out;
  }

  return out;
}

/** Replays the whole day with one action replaced. */
export function replayAlternative(scenario, actions, alternative) {
  const swapped = actions.map((a, i) => (i === alternative.index ? alternative.patch : a));
  return replayDay(scenario, swapped);
}
