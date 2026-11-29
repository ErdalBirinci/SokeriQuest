#!/usr/bin/env node
/**
 * Scaffolds a scenario so a new one starts from something that already passes
 * the checks instead of from an empty object.
 *
 *   npm run new:scenario -- myScenario
 *   npm run new:scenario -- myScenario --write   # also insert it into js/data.js
 *
 * The generated day is deliberately boring but valid: a meal, a moment and a
 * second meal, all inside the time window, with a profile the audit can play.
 * Replace the events with the mechanism you want to teach, then run
 * `npm run validate && npm run audit && npm test`.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [, , rawId, ...flags] = process.argv;
const write = flags.includes('--write');

if (!rawId) {
  console.error('usage: npm run new:scenario -- <id> [--write]');
  process.exit(1);
}

const id = rawId.replace(/[^a-zA-Z]/g, '');
if (!id || id[0] !== id[0].toLowerCase()) {
  console.error(`scenario id must start lowercase and contain only letters: got "${rawId}"`);
  process.exit(1);
}

const dataPath = resolve(import.meta.dirname, '..', 'js', 'data.js');
const source = readFileSync(dataPath, 'utf8');

if (new RegExp(`id: '${id}'`).test(source)) {
  console.error(`js/data.js already has a scenario with id "${id}"`);
  process.exit(1);
}

const snippet = `
  {
    id: '${id}',
    title: 'TODO title',
    subtitle: 'TODO',
    icon: '🩸',
    refTir: 92,
    tag: 'TODO',
    blurb: 'One sentence a player sees before starting.',
    startMin: 7 * 60,
    duration: 1440,
    rapid: 'aspart',
    basalMode: 'pump',
    profile: { weight: 72, isf: 50, icr: 12, basalRate: 0.7, startGlucose: 120, egpBaseline: 0.52 },
    goals: [...baseRules, 'One sentence about the habit this day rewards.'],
    intro: 'Two or three sentences: what is happening and why it is hard.',
    events: [
      {
        at: 60, kind: 'meal', title: 'Breakfast',
        text: 'What the player sees here.',
        hint: 'The lesson, phrased as a nudge rather than an answer.',
        options: [
          { label: 'Toast and yogurt', detail: '21 g carbs', eat: [{ food: 'tamBugday' }, { food: 'yogurt' }] },
          { label: 'Skip breakfast', detail: '0 g carbs', skip: true },
        ],
      },
      {
        at: 300, kind: 'moment', title: 'A decision',
        text: 'What happened at 12:00.',
        options: [
          { label: 'Take the stairs', detail: 'Small dip', effect: { type: 'exercise', value: 0.25, dur: 25, label: 'Stairs' } },
          { label: 'Take the lift', detail: 'No change', skip: true },
        ],
      },
      {
        at: 720, kind: 'meal', title: 'Dinner',
        text: 'What is on the table.',
        options: [
          { label: 'Lentil soup and bread', detail: '35 g carbs', eat: [{ food: 'mercimek' }, { food: 'beyazEkmek' }] },
        ],
      },
    ],
  },
`;

const marker = '];\n\nexport const SCENARIO_MAP';
if (!source.includes(marker)) {
  console.error('could not find the end of SCENARIOS in js/data.js — insert the scenario by hand');
  console.error(snippet);
  process.exit(1);
}

if (write) {
  writeFileSync(dataPath, source.replace(marker, `${snippet}${marker}`), 'utf8');
  console.log(`added "${id}" to js/data.js`);
} else {
  console.log(snippet);
  console.log('# re-run with --write to insert it into js/data.js');
}

console.log(`
next:
  1. fill in the events, the intro and the goal — the mechanism is the lesson
  2. npm run measure      play it with the reference player and set refTir
  3. npm run validate     content shape: ids, foods, effects
  4. npm run audit        can a careful player win it without a severe low?
  5. npm test             the scenario automatically joins the reference tests
  6. add a line about it to README.md and to the landing page's scenario list
`);
