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
    {
      q: 'You gave 4 U at noon and 2 U at 13:30. At 14:00, IOB includes…',
      options: ['Only the 2 U', 'Both doses, each partly used up', 'Neither dose any more'],
      right: 1,
      why: 'Both doses are still inside their action curves. The older one is partly spent, but it is still lowering glucose, so the new dose has to account for it.',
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
    {
      q: 'Which insulin is meant to be given before a meal?',
      options: ['The rapid analogue', 'Long-acting glargine', 'Only a correction after the meal'],
      right: 0,
      why: 'A rapid analogue covers the meal; glargine is the flat background dose and is not timed to food.',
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
    {
      q: 'Fifteen minutes after 15 g of glucose, the value is still 65 mg/dL. What now?',
      options: ['Another 15 g, then recheck', 'A correction dose of rapid insulin', 'Wait an hour'],
      right: 0,
      why: 'The 15/15 rule repeats until the value is back above the low range. Insulin while low is the one move that makes it worse.',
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
    {
      q: 'A pump user is 280 mg/dL, rising, with ketones. The first move is…',
      options: ['Another bolus through the same pump', 'Change the site and give insulin by pen', 'Wait for the next meal'],
      right: 1,
      why: 'A blocked set can report no error while delivering nothing. Insulin through a new route is what stops ketones from climbing.',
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
    {
      q: 'A flat line after a meal usually means…',
      options: ['The dose matched the carbs, and the timing matched the arrival', 'No insulin was given', 'The sensor stopped reading'],
      right: 0,
      why: 'A flat line is two curves meeting: insulin action and carb absorption. Getting one right and the other wrong shows up as a rise or a fall.',
    },
  ],
};

/**
 * flags come from the game result; due topics come from recall.js.
 * One due topic leads the quiz, so a miss comes back even on a day that
 * did not repeat it; today's own topics fill the rest.
 */
export function pickQuestions(flags = {}, limit = 3, due = []) {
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

  // a topic that is due for review comes first, but a day that already asks it
  // does not need it twice
  const recall = due.filter((t) => BANK[t] && !topics.includes(t)).slice(0, 1);
  const order = [...recall, ...topics];

  // one question per topic per round, so a topic with a deep bank cannot crowd
  // the others out of a three-question debrief
  const picked = [];
  const seen = new Set();
  for (let round = 0; round < limit && picked.length < limit; round += 1) {
    for (const topic of order) {
      if (picked.length >= limit) break;
      const item = (BANK[topic] || [])[round];
      if (!item || seen.has(item.q)) continue;
      seen.add(item.q);
      picked.push({ ...item, topic, recall: recall.includes(topic) });
    }
  }
  return picked.slice(0, limit);
}
