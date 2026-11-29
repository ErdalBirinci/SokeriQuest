/* ============================================================
   difficulty.js — what a difficulty number promises
   A label is a claim about the day, so it has to be checkable.
   The claim is: a careful player (js/reference.js) finishes this
   day inside the band for its level, in time in range, without a
   severe low. Too high and the label oversells the day; too low
   and it hides that the day is a trap.

   The label is derived from the measurement, never stored: a scenario
   carries `refTir` and `levelFor(refTir)` is its difficulty. There is no
   second number to forget to update, and `npm run measure` refreshes the
   one that exists.
   ============================================================ */

/**
 * [floor, ceiling] of the reference player's time in range, per level.
 * The bands are contiguous and ordered, so a level is a fact about the day
 * rather than a mood: 1 means a careful player finishes at 95% or better,
 * 5 means even careful play leaves you below 78%.
 */
export const BANDS = {
  1: [95, 100],
  2: [90, 94],
  3: [85, 89],
  4: [78, 84],
  5: [0, 77],
};

export const MAX_LOW_MINUTES = 120;

export const bandFor = (difficulty) => BANDS[difficulty] ?? BANDS[1];

/** The level a measured day actually earns. */
export function levelFor(tir) {
  for (const level of [1, 2, 3, 4, 5]) {
    const [floor, ceiling] = bandFor(level);
    if (tir >= floor && tir <= ceiling) return level;
  }
  return 5;
}
