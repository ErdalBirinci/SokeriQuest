/* Does every day actually teach the lesson it claims?
   Run: npm run lesson

   `npm run audit` proves a scenario is winnable and safe when played well.
   It says nothing about the other half of the promise: that the mistakes the
   day is built around are punished, and that a low comes with a cause the
   player can read.

   So each scenario is played once more by `playCarelessDay` — eats first,
   doses 25 minutes later, chases highs with insulin on board, never treats a
   low — and must come out worse than the careful day, with a named cause for
   every low it produces. Every scenario also needs its lesson sentence.

   A day that survives its own mistake is a day that teaches nothing. */

import { SCENARIOS } from '../js/data.js';
import { LESSONS } from '../js/lessons.js';
import { playCarelessDay } from '../js/careless.js';
import { referenceSummary } from '../js/reference.js';

const pad = (s, n) => String(s).padEnd(n);
const padL = (s, n) => String(s).padStart(n);

console.log(
  `${pad('scenario', 18)}${padL('care', 5)}${padL('ref', 5)}${padL('ref#', 6)}${padL('low', 5)}${padL('cause', 6)}  verdict`,
);
console.log('-'.repeat(84));

let failures = 0;
for (const scenario of SCENARIOS) {
  const problems = [];
  if (!LESSONS[scenario.id]) problems.push('no lesson sentence');

  const careless = playCarelessDay(scenario);
  const reference = referenceSummary(scenario);
  if (!careless || !reference) {
    problems.push('did not finish');
    console.log(`${pad(scenario.id, 18)}  ${problems.join('; ')}`);
    failures += 1;
    continue;
  }

  const causes = careless.notes.filter((n) => n.why).length;
  const lowMinutes = careless.minutes.low;

  // the mistake the day is about has to cost something
  if (!(careless.score < reference.score || careless.tir <= reference.tir - 5)) {
    problems.push(`careless play kept up (${careless.tir}% vs ${reference.tir}%)`);
  }
  // a low with no explanation is the debrief failing at its only job
  if (lowMinutes >= 8 && causes === 0) problems.push('a low with no named cause');

  if (problems.length) failures += 1;
  console.log(
    `${pad(scenario.id, 18)}${padL(`${careless.tir}%`, 5)}${padL(`${reference.tir}%`, 5)}${padL(reference.score, 6)}${padL(lowMinutes, 5)}${padL(causes, 6)}  ${problems.length ? problems.join('; ') : 'lesson holds'}`,
  );
}

console.log('-'.repeat(84));
console.log(
  failures
    ? `${failures} scenario(s) do not punish the mistake they teach`
    : 'every day costs the player something, and every low has a name',
);
process.exitCode = failures ? 1 : 0;
