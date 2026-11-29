/* ============================================================
   protocol.js — the steps a day is supposed to follow
   A sick day has a protocol: fluids, rest, cool down, keep checking.
   Each step is anchored to a decision the scenario offers, and the
   debrief marks it from the choice that was actually made.
   ============================================================ */

/** The events in a scenario that carry a protocol step. */
export function protocolSteps(scenario) {
  if (!scenario || !scenario.events) return [];
  return scenario.events
    .map((event, i) => ({ event, i }))
    .filter(({ event }) => event.protocol && typeof event.protocol.best === 'number')
    .map(({ event, i }) => ({
      id: `${scenario.id}:${i}`,
      at: event.at,
      title: event.title,
      label: event.protocol.label,
      best: event.protocol.best,
      bestLabel: event.options[event.protocol.best] ? event.options[event.protocol.best].label : '',
    }));
}

/** Done when the option the scenario marks as the protocol step was chosen. */
export function protocolReview(scenario, actions = []) {
  const chosen = new Map(
    actions.filter((a) => a && a.k === 'opt' && a.id).map((a) => [a.id, a.i]),
  );
  return protocolSteps(scenario).map((step) => {
    const picked = chosen.has(step.id) ? chosen.get(step.id) : null;
    return { ...step, picked, done: picked === step.best };
  });
}
