/* ============================================================
   lessons.js — the one sentence each day is built to teach
   Kept out of game.js so the lesson audit can require one for
   every scenario, including a scenario added tomorrow.
   ============================================================ */

export const LESSONS = {
  firstDay: 'The core lesson: the glucose line is the difference between two curves — insulin action and carb absorption. Getting them to meet matters more than the size of the dose.',
  lateDinner: 'With a late, fatty meal, one bolus rarely covers the tail. Giving part of the dose 1.5–2 hours later (a split bolus) flattens the second peak.',
  workdayStress: 'Stress raises glucose without food. When you notice it, a small correction is enough; a large dose turns into a low once the stress passes.',
  sickDay: 'Infection increases insulin needs. Stopping basal lets glucose run away; fluids, frequent checks and extra doses are the answer.',
  trainingDay: 'Exercise makes insulin work better, and the effect lasts 12–24 hours. The night low after training is the most commonly missed risk.',
  restaurantNight: 'Fat plus carbs produces two waves. Plan for a single peak and you will miss the second one.',
  dawn: 'The dawn rise is the liver responding to morning hormones, not a mistake. Correct it early and small, or let breakfast carry it.',
  nightOut: 'Alcohol switches the liver off for hours. The low arrives after you stop paying attention, which is why the bed check matters more than the last drink.',
  slowStomach: 'When the stomach is slow, the dose has to be split: some up front, some when the food actually arrives. One large dose cannot cover both ends.',
  shiftWork: 'The clock moved but the body did not. Night-shift glucose is hardest in the hours that used to be sleep.',
  pumpFailure: 'A pump with a blocked set delivers nothing, and it reports no error. High and rising plus a pump means ketones, a new site and insulin by pen — not another bolus into the same dead site.',
  steroidDay: 'A steroid raises liver glucose for most of the day. The rise is not a counting error, so chasing it with meal-sized boluses turns the afternoon into a low.',
  fastingDay: 'A day without food still needs basal insulin, and it still has a dawn rise. Nothing eaten is not nothing to manage.',
  microStacking: 'Two doses inside the first one’s lifetime add up hours later. IOB is the number to read before the second dose, not the glucose value.',
  microLateBolus: 'Insulin needs a head start. Dosing after the first bite lets the carbs arrive first, so the line rises and then falls past the meal.',
  microWalk: 'A walk after a bolus makes the same insulin go further. The fix is carbohydrate or a smaller dose before the walk, not a correction afterwards.',
  microHypo: 'A low is treated with fast carbohydrate and a recheck, never with insulin. The rebound is not a reason to dose — it is the reason to wait fifteen minutes and look again.',
  microNight: 'An overnight low is built in the evening: a basal that is a little too high, or a late correction, shows up at 03:00 when nobody is watching.',
};
