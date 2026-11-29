/* ============================================================
   carbs.js — when the portion is a guess
   A pasta bowl at a restaurant has no label. This module turns a
   known carb count into the band a person could honestly estimate,
   and reads back what a recorded day actually dosed per gram.
   ============================================================ */

import { INSULINS } from './model.js';

/** ±20% down, +25% up, rounded to the nearest five grams. */
export function carbBand(grams) {
  const n = Number(grams) || 0;
  return {
    lo: Math.max(5, Math.floor((n * 0.8) / 5) * 5),
    hi: Math.max(10, Math.ceil((n * 1.25) / 5) * 5),
  };
}

/** "58 g carbs" → "~45–75 g carbs": the number stays, the certainty does not. */
export function hideGrams(text) {
  if (!text) return text;
  return String(text).replace(/(\d+)\s*g\b/gi, (_, digits) => {
    const { lo, hi } = carbBand(digits);
    return `~${lo}–${hi} g`;
  });
}

/**
 * What the recorded day did for each meal: the true carbs (only known after the
 * fact), the rapid insulin given around it, and the ratio that implies.
 */
export function mealDoses(state, startMin = 0) {
  if (!state) return [];
  const rapids = state.doses.filter((d) => INSULINS[d.type] && INSULINS[d.type].kind === 'rapid');
  return state.meals.map((meal) => {
    const units = rapids
      .filter((d) => d.t0 >= meal.t0 - 30 && d.t0 <= meal.t0 + 45)
      .reduce((sum, d) => sum + d.units, 0);
    const rounded = Math.round(units * 2) / 2;
    return {
      min: ((Math.round(startMin + meal.t0) % 1440) + 1440) % 1440,
      carbs: Math.round(meal.carbs),
      units: rounded,
      ratio: rounded > 0 ? Math.round((meal.carbs / rounded) * 10) / 10 : null,
    };
  });
}
