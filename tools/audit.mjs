/* Does every scenario keep its promises?
   Run: npm run audit

   A reference day is held to three standards:
   1. safety — no severe lows and at most two hours below 70,
   2. winnable — at least the floor of its difficulty's band,
   3. honest — no more than the ceiling of that band either.

   The third one is the point of the band. A day labelled 5 where a careful
   player strolls to 98% in range is not a hard day; it is a day whose label
   is decoration. js/difficulty.js holds the bands, tests/reference.test.mjs
   checks the same thing before a push can reach main. */

import { SCENARIOS } from '../js/data.js';
import { referenceSummary } from '../js/reference.js';
import { bandFor, labelProblem, MAX_LOW_MINUTES } from '../js/difficulty.js';

const pad = (s, n) => String(s).padEnd(n);
const padL = (s, n) => String(s).padStart(n);

console.log(
  `${pad('scenario', 18)}${padL('diff', 5)}${padL('band', 8)}${padL('TIR', 5)}${padL('score', 7)}${padL('low', 6)}${padL('sev', 5)}  verdict`,
);
console.log('-'.repeat(76));

let failures = 0;
for (const scenario of SCENARIOS) {
  const r = referenceSummary(scenario);
  if (!r) {
    console.log(`${pad(scenario.id, 18)}  did not finish`);
    failures += 1;
    continue;
  }
  const [floor, ceiling] = bandFor(r.difficulty);
  const safe = r.severe === 0 && r.low <= MAX_LOW_MINUTES;
  const label = labelProblem(r.difficulty, r.tir);
  // the number on the scenario card is measured, so it is checked against the
  // measurement rather than trusted
  const stale = scenario.refTir === r.tir
    ? null
    : `refTir is stale: js/data.js says ${scenario.refTir}, measured ${r.tir}`;
  if (!safe || label || stale) failures += 1;

  let verdict = 'ok';
  if (!safe) verdict = r.severe ? `UNSAFE: ${r.severe} severe` : `UNSAFE: ${r.low} min low`;
  else if (label) verdict = label;
  else if (stale) verdict = stale;

  console.log(
    `${pad(r.id, 18)}${padL(r.difficulty, 5)}${padL(`${floor}–${ceiling}`, 8)}${padL(r.tir + '%', 5)}${padL(r.score, 7)}${padL(r.low, 6)}${padL(r.severe, 5)}  ${verdict}`,
  );
}

console.log('-'.repeat(76));
console.log(
  failures
    ? `${failures} scenario(s) need attention`
    : 'every scenario is winnable, safe, and honest about its difficulty',
);
process.exitCode = failures ? 1 : 0;
