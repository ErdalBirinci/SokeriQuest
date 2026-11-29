/* Refresh the measured difficulty of every scenario.
   Run: npm run measure

   `refTir` is the one number in a scenario file that is not a design decision:
   it is what the reference player actually scores on the day. Everything else
   follows from it — difficulty is levelFor(refTir), the card shows it, and the
   audit fails when it goes stale. So there is exactly one command to run after
   the engine or a scenario changes, and no second number to keep in sync.

   Scenarios live in more than one file now, so the update is by id: each
   `refTir:` is rewritten inside the block that starts with that id, rather
   than by position. */

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { SCENARIOS } from '../js/data.js';
import { referenceSummary } from '../js/reference.js';
import { levelFor } from '../js/difficulty.js';

const FILES = ['js/data.js', 'js/scenarios-extra.js'];
const measured = SCENARIOS.map((scenario) => {
  const r = referenceSummary(scenario);
  if (!r) throw new Error(`${scenario.id} did not finish — the engine is broken, not the label`);
  return { id: scenario.id, stored: scenario.refTir, tir: r.tir, level: levelFor(r.tir), low: r.low, severe: r.severe };
});

const pad = (s, n) => String(s).padEnd(n);
console.log(`${pad('scenario', 18)}${pad('stored', 9)}${pad('measured', 11)}${pad('level', 7)}${pad('low', 6)}severe`);
console.log('-'.repeat(56));

const wanted = new Map(measured.map((m) => [m.id, m]));
const seen = new Set();

for (const rel of FILES) {
  const path = resolve(import.meta.dirname, '..', rel);
  const source = readFileSync(path, 'utf8');
  const crlf = source.includes('\r\n');
  const lines = source.split(/\r?\n/);
  const out = [];
  let current = null;

  for (const line of lines) {
    const idLine = line.match(/^\s*id: '([^']+)',$/);
    if (idLine) current = idLine[1];
    const refLine = line.match(/^(\s*refTir: )(\d+)(,)$/);
    if (refLine && current && wanted.has(current)) {
      const entry = wanted.get(current);
      out.push(`${refLine[1]}${entry.tir}${refLine[3]}`);
      seen.add(current);
      continue;
    }
    out.push(line);
  }

  writeFileSync(path, out.join(crlf ? '\r\n' : '\n'), 'utf8');
}

for (const m of measured) {
  if (!seen.has(m.id)) throw new Error(`no refTir line found for ${m.id}`);
  const change = m.stored === m.tir ? 'unchanged' : `${m.stored} → ${m.tir}`;
  console.log(`${pad(m.id, 18)}${pad(m.stored, 9)}${pad(m.tir, 11)}${pad(`d${m.level}`, 7)}${pad(m.low, 6)}${m.severe}  ${change}`);
}

console.log('-'.repeat(56));
console.log(`updated ${measured.length} scenarios — difficulty is derived from refTir, so nothing else to edit`);
