/* Is every scenario winnable and safe when played carefully?
   Run: npm run audit

   A reference day is held to two standards:
   1. safety — no severe lows and at most two hours below 70,
   2. range — the harder the scenario, the more it is allowed to fall short
      of a perfect day. A sick day that ends at 58% in range with no lows is
      an honest lesson, not a broken scenario. */

import { SCENARIOS } from '../js/data.js';
import { referenceSummary } from '../js/reference.js';

const FLOOR = { 1: 85, 2: 80, 3: 75, 4: 55, 5: 55 };
const MAX_LOW_MINUTES = 120;

const pad = (s, n) => String(s).padEnd(n);
const padL = (s, n) => String(s).padStart(n);

console.log(`${pad('scenario', 18)}${padL('diff', 5)}${padL('TIR', 6)}${padL('score', 7)}${padL('grade', 7)}${padL('low', 6)}${padL('sev', 5)}`);
console.log('-'.repeat(54));

let failures = 0;
for (const scenario of SCENARIOS) {
  const r = referenceSummary(scenario);
  if (!r) {
    console.log(`${pad(scenario.id, 18)}  did not finish`);
    failures += 1;
    continue;
  }
  const floor = FLOOR[r.difficulty] ?? 70;
  const safe = r.severe === 0 && r.low <= MAX_LOW_MINUTES;
  const inRange = r.tir >= floor;
  if (!safe || !inRange) failures += 1;
  console.log(
    `${pad(r.id, 18)}${padL(r.difficulty, 5)}${padL(r.tir + '%', 6)}${padL(r.score, 7)}${padL(r.grade, 7)}${padL(r.low, 6)}${padL(r.severe, 5)}  ${safe && inRange ? 'ok' : (!safe ? 'UNSAFE' : 'below floor ' + floor + '%')}`,
  );
}

console.log('-'.repeat(54));
console.log(failures ? `${failures} scenario(s) need attention` : 'every scenario is winnable and safe');
process.exitCode = failures ? 1 : 0;
