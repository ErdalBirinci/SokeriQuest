/* Does every scenario keep its promises?
   Run: npm run audit

   Difficulty is not stored: it is `levelFor(refTir)`. That removes one class of
   bug (a label disagreeing with the day), but it creates another — a stale
   `refTir` is a wrong label with extra steps. So the audit holds a reference
   day to two standards:

   1. safety — no severe lows and at most two hours below 70,
   2. freshness — `refTir` in js/data.js must equal what the engine measures now.

   `npm run measure` fixes the second one. tests/reference.test.mjs runs the same
   checks before a push can reach main. */

import { SCENARIOS } from '../js/data.js';
import { referenceSummary } from '../js/reference.js';
import { bandFor, MAX_LOW_MINUTES } from '../js/difficulty.js';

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
  const stale = scenario.refTir === r.tir
    ? null
    : `stale refTir: js/data.js says ${scenario.refTir}, measured ${r.tir} — run npm run measure`;
  if (!safe || stale) failures += 1;

  let verdict = 'ok';
  if (!safe) verdict = r.severe ? `UNSAFE: ${r.severe} severe` : `UNSAFE: ${r.low} min low`;
  else if (stale) verdict = stale;

  console.log(
    `${pad(r.id, 18)}${padL(r.difficulty, 5)}${padL(`${floor}–${ceiling}`, 8)}${padL(r.tir + '%', 5)}${padL(r.score, 7)}${padL(r.low, 6)}${padL(r.severe, 5)}  ${verdict}`,
  );
}

console.log('-'.repeat(76));
console.log(
  failures
    ? `${failures} scenario(s) need attention`
    : 'every scenario is winnable, safe, and measured against the player it claims',
);
process.exitCode = failures ? 1 : 0;
