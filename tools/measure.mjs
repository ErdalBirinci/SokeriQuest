/* Refresh the measured difficulty of every scenario.
   Run: npm run measure

   `refTir` is the one number in js/data.js that is not a design decision: it is
   what the reference player actually scores on the day. Everything else follows
   from it — difficulty is levelFor(refTir), the card shows it, and the audit
   fails when it goes stale. So there is exactly one command to run after the
   engine or a scenario changes, and no second number to keep in sync. */

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { SCENARIOS } from '../js/data.js';
import { referenceSummary } from '../js/reference.js';
import { levelFor } from '../js/difficulty.js';

const dataPath = resolve(import.meta.dirname, '..', 'js', 'data.js');
const source = readFileSync(dataPath, 'utf8');
const crlf = source.includes('\r\n');
const lines = source.split(/\r?\n/);

const measured = SCENARIOS.map((scenario) => {
  const r = referenceSummary(scenario);
  if (!r) throw new Error(`${scenario.id} did not finish — the engine is broken, not the label`);
  return { id: scenario.id, stored: scenario.refTir, tir: r.tir, level: levelFor(r.tir), low: r.low, severe: r.severe };
});

const pad = (s, n) => String(s).padEnd(n);
console.log(`${pad('scenario', 18)}${pad('stored', 9)}${pad('measured', 11)}${pad('level', 7)}${pad('low', 6)}severe`);
console.log('-'.repeat(56));

let replaced = 0;
const out = [];
for (const line of lines) {
  if (/^\s*refTir: \d+,$/.test(line)) {
    const entry = measured[replaced];
    if (!entry) throw new Error('js/data.js has more refTir lines than scenarios');
    out.push(line.replace(/refTir: \d+,/, `refTir: ${entry.tir},`));
    replaced += 1;
    continue;
  }
  out.push(line);
}

if (replaced !== measured.length) {
  throw new Error(`found ${replaced} refTir lines for ${measured.length} scenarios`);
}

for (const m of measured) {
  const change = m.stored === m.tir ? 'unchanged' : `${m.stored} → ${m.tir}`;
  console.log(`${pad(m.id, 18)}${pad(m.stored, 9)}${pad(m.tir, 11)}${pad(`d${m.level}`, 7)}${pad(m.low, 6)}${m.severe}  ${change}`);
}

writeFileSync(dataPath, out.join(crlf ? '\r\n' : '\n'), 'utf8');
console.log('-'.repeat(56));
console.log(`updated ${dataPath} — difficulty is derived from refTir, so nothing else to edit`);
