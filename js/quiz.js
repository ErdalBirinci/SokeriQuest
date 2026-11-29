/* ============================================================
   quiz.js — three questions after the day
   The questions are chosen from what actually went wrong, so the
   check lands on the decision the player just made rather than on
   a generic syllabus.
   ============================================================ */

const BANK = {
  stacking: [
    {
      q: 'You bolused while 2.5 U was still active. What was the risk?',
      options: ['The two doses cancel out', 'The drops add up hours later, often at night', 'Nothing, insulin is always additive by design'],
      right: 1,
      why: 'Insulin on board keeps working for four to five hours. A second dose lands on top of the first, so the fall is deeper and later than either dose alone.',
    },
    {
      q: 'Which number tells you how much rapid insulin is still working?',
      options: ['COB', 'IOB', 'The trend arrow'],
      right: 1,
      why: 'IOB (insulin on board) is the active insulin left. COB is carbs still absorbing — related, but a different tap.',
    },
  ],
  lateBolus: [
    {
      q: 'You ate before dosing. What does that produce on the chart?',
      options: ['A single early peak', 'A rise first, then a deeper fall', 'A flat line'],
      right: 1,
      why: 'Carbs arrive while insulin is still near its onset, so glucose rises first; when insulin peaks there is no food left to match it, so it keeps falling.',
    },
    {
      q: 'Roughly how long before a meal does a rapid analogue need to be given?',
      options: ['Right after the last bite', '10–20 minutes before', '2 hours before'],
      right: 1,
      why: 'Aspart and lispro start working around 15 minutes in and peak near 70. A 10–20 minute head start lets the two peaks meet.',
    },
  ],
  lows: [
    {
      q: 'Treating a low with 15 g of fast carbohydrate, what happens next?',
      options: ['Recheck after 15 minutes', 'Take another dose of insulin to balance it', 'Wait an hour before checking'],
      right: 0,
      why: 'The 15/15 rule: 15 g of fast carbs, wait 15 minutes, recheck. Treating again without checking is how a low turns into a high.',
    },
    {
      q: 'A low that arrives four hours after a bolus is usually caused by…',
      options: ['Too little insulin at the meal', 'Too much insulin for the carbs eaten, or exercise', 'A CGM error'],
      right: 1,
      why: 'Late lows follow a dose that outlasted its meal, or activity that made the same dose act stronger.',
    },
  ],
  highs: [
    {
      q: 'Glucose stays above 250 for two hours after a fatty meal. The usual cause is…',
      options: ['The bolus was given too early', 'Fat and protein delay absorption, so the carbs arrive late', 'The CGM is lagging'],
      right: 1,
      why: 'Fat slows gastric emptying. The carbs land hours after the bolus has peaked, which is why split doses exist.',
    },
    {
      q: 'Before correcting a high, what should you check first?',
      options: ['Insulin on board', 'How much water you drank', 'The time of day'],
      right: 0,
      why: 'A correction stacked on active insulin is the most common route from a high to a severe low.',
    },
  ],
  wellDone: [
    {
      q: 'You kept the line in range. What made the biggest difference?',
      options: ['Giving the bolus before eating', 'Choosing smaller portions', 'Checking the CGM less often'],
      right: 0,
      why: 'Timing the dose so the insulin peak meets the carb peak does more for the line than portion size alone.',
    },
    {
      q: 'Two days both show 80% in range. What else separates them?',
      options: ['Nothing, TIR says it all', 'Variability — how wide the swings are', 'The number of meals'],
      right: 1,
      why: 'Coefficient of variation separates a steady day from a day of sharp swings that happen to average out in range.',
    },
  ],
};

/** flags come from the game result; the first matching topics win. */
export function pickQuestions(flags = {}, limit = 3) {
  const topics = [];
  if (flags.stacking) topics.push('stacking');
  if (flags.lateBolus) topics.push('lateBolus');
  if (flags.lows) topics.push('lows');
  if (flags.highs) topics.push('highs');
  if (!topics.length) topics.push('wellDone');
  // a single topic is topped up with the "what worked" pair, but never with
  // itself: pushing wellDone twice asked the same question three times on a
  // clean day
  if (topics.length < 2 && topics[0] !== 'wellDone') topics.push('wellDone');

  const picked = [];
  const seen = new Set();
  for (const topic of topics) {
    for (const item of BANK[topic] || []) {
      if (picked.length >= limit) break;
      if (seen.has(item.q)) continue;
      seen.add(item.q);
      picked.push({ ...item, topic });
    }
  }
  return picked.slice(0, limit);
}
