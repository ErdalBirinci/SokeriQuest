/* Content check for hand-written data.
   Run: npm run validate — also imported by tests/content.test.mjs

   The scenarios are edited by hand, so the failure mode is a typo: a food id that
   does not exist, an event outside the day, an effect type the model ignores, or a
   stray non-English word. Each of those silently makes a scenario worse. */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { FOODS, FOOD_MAP, SCENARIOS, SCENARIO_MAP, SCENARIO_SOURCE_RAW, INFO } from '../js/data.js';
import { INSULINS } from '../js/model.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EFFECT_TYPES = new Set(['sens', 'egp', 'exercise']);
const KINDS = new Set(['meal', 'moment', 'predict']);
const FORECASTS = new Set(['low', 'range', 'high']);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
// words that assert how hard a day is; the measurement already says that
const SEVERITY_WORDS = /\b(advanced|expert|hardest|easiest|brutal|difficult|challenging|easy)\b/i;

function checkScenario(sc, problems) {
  const at = (msg) => problems.push(`${sc.id}: ${msg}`);

  if (!sc.title || !sc.blurb || !sc.intro) at('title, blurb and intro are required');
  if (typeof sc.icon !== 'string' || !sc.icon) at('missing icon');
  if (typeof sc.tag !== 'string' || !sc.tag) at('missing tag');
  if (!Number.isInteger(sc.difficulty) || sc.difficulty < 1 || sc.difficulty > 5) at('difficulty must be 1–5');
  // difficulty is measured, so the card may not argue with it: a tag or blurb
  // that calls a day "advanced" can contradict two pips on the same card
  for (const [field, text] of Object.entries({ tag: sc.tag, subtitle: sc.subtitle, blurb: sc.blurb })) {
    if (!text) at(`${field} is empty`);
    else if (SEVERITY_WORDS.test(text)) {
      at(`${field} claims a difficulty ("${text}"): the pips are measured, the copy should name the mechanism`);
    }
  }
  // difficulty is derived from refTir, so there is nothing to keep in sync here —
  // but a leftover literal would shadow the derived one and is worth catching
  if (!Number.isInteger(sc.refTir) || sc.refTir < 0 || sc.refTir > 100) at('refTir must be 0–100');
  if (Object.hasOwn(SCENARIO_SOURCE_RAW.find((s) => s.id === sc.id) || {}, 'difficulty')) {
    at('difficulty is derived from refTir: remove the literal from js/data.js');
  }
  if (!Number.isInteger(sc.duration) || sc.duration < 120) at('duration must be at least 120 minutes');
  if (!Number.isInteger(sc.startMin) || sc.startMin < 0 || sc.startMin >= 1440) at('startMin must be inside one day');
  if (!INSULINS[sc.rapid] || INSULINS[sc.rapid].kind !== 'rapid') at(`rapid insulin "${sc.rapid}" is not a rapid analogue`);
  if (!['pump', 'injection'].includes(sc.basalMode)) at('basalMode must be pump or injection');
  if (!Array.isArray(sc.goals) || sc.goals.length === 0) at('at least one goal is required');

  const p = sc.profile || {};
  for (const key of ['weight', 'isf', 'icr', 'basalRate', 'startGlucose', 'egpBaseline']) {
    if (!isNum(p[key])) at(`profile.${key} must be a number`);
  }
  if (p.isf <= 0 || p.icr <= 0 || p.basalRate < 0) at('profile.isf, icr and basalRate must be positive');
  if (p.startGlucose < 40 || p.startGlucose > 400) at('startGlucose is outside a plausible range');

  for (const eff of sc.startEffects || []) {
    if (!EFFECT_TYPES.has(eff.type)) at(`startEffect "${eff.type}" is not a model effect`);
    if (!isNum(eff.value)) at('startEffect value must be a number');
  }

  const events = sc.events || [];
  if (events.length < 3) at('a scenario needs at least three events');
  const seen = new Set();
  let meals = 0;

  for (const ev of events) {
    if (!Number.isInteger(ev.at) || ev.at < 0 || ev.at >= sc.duration) at(`event "${ev.title}" is outside the day`);
    if (seen.has(ev.at)) at(`two events at minute ${ev.at}`);
    seen.add(ev.at);
    if (!KINDS.has(ev.kind)) at(`event "${ev.title}" has kind "${ev.kind}"`);
    if (!ev.title || !ev.text) at('every event needs a title and text');
    if (!Array.isArray(ev.options) || ev.options.length < 2) at(`event "${ev.title}" needs at least two options`);
    if (ev.kind === 'meal') meals += 1;

    for (const opt of ev.options || []) {
      if (!opt.label) at(`an option of "${ev.title}" has no label`);
      if (ev.kind === 'predict') {
        if (!FORECASTS.has(opt.prediction)) at(`forecast "${opt.label}" must predict low, range or high`);
        if (opt.eat || opt.effect || opt.tempBasal || opt.danger) at(`forecast "${opt.label}" must not change anything`);
      } else if (opt.prediction) {
        at(`option "${opt.label}" predicts, but "${ev.title}" is not a forecast event`);
      }
      if (opt.label && opt.label.length > 64) at(`option label too long in "${ev.title}"`);
      for (const it of opt.eat || []) {
        if (!FOOD_MAP[it.food]) at(`unknown food "${it.food}" in "${ev.title}"`);
        if (it.n !== undefined && (!isNum(it.n) || it.n <= 0 || it.n > 4)) {
          at(`bad portion "${it.n}" in "${ev.title}"`);
        }
      }
      for (const eff of [opt.effect, opt.effect2].filter(Boolean)) {
        if (!EFFECT_TYPES.has(eff.type)) at(`option effect "${eff.type}" is not a model effect`);
        if (!isNum(eff.value)) at('option effect value must be a number');
        if (!isNum(eff.dur) || eff.dur <= 0) at('option effect needs a positive duration');
      }
      if (opt.tempBasal) {
        const { percent, dur } = opt.tempBasal;
        if (!isNum(percent) || percent < 0 || percent > 200) at('tempBasal percent must be 0–200');
        if (!isNum(dur) || dur <= 0) at('tempBasal needs a positive duration');
      }
      if (opt.eat && opt.skip) at(`option "${opt.label}" eats and skips at once`);
    }
  }

  if (meals === 0) at('no meal event: the day teaches nothing about carbs');
}

export function validate() {
  const problems = [];

  if (!Array.isArray(SCENARIOS) || SCENARIOS.length === 0) problems.push('no scenarios');
  if (SCENARIO_MAP && Object.keys(SCENARIO_MAP).length !== SCENARIOS.length) {
    problems.push('SCENARIO_MAP does not match SCENARIOS');
  }

  const ids = new Set();
  for (const sc of SCENARIOS) {
    if (ids.has(sc.id)) problems.push(`duplicate scenario id "${sc.id}"`);
    ids.add(sc.id);
    checkScenario(sc, problems);
  }

  for (const food of FOODS) {
    if (!food.id || !food.name) problems.push('a food is missing an id or name');
    if (!isNum(food.carbs) || food.carbs < 0) problems.push(`food "${food.id}" has bad carbs`);
    if (!isNum(food.gi) || food.gi < 0 || food.gi > 110) problems.push(`food "${food.id}" has bad gi`);
    if (!['main', 'snack', 'fast'].includes(food.cat)) problems.push(`food "${food.id}" has category "${food.cat}"`);
  }

  for (const [tab, html] of Object.entries(INFO || {})) {
    if (typeof html !== 'string' || html.trim().length < 40) problems.push(`INFO.${tab} is missing or too short`);
  }

  return problems;
}

/** Leftover Turkish letters or words anywhere in content or markup. */
const TURKISH_LETTERS = /[ğĞışİŞçÇöÖüÜ]/;
const TURKISH_WORDS = /\b(ve|için|bir|ile|gibi|ancak|değil|şeker|yemek|sabah|akşam)\b/;
const TEXT_FILES = ['js/data.js', 'js/ui.js', 'game.html', 'index.html', 'trainer.html', 'js/trainer.js', 'accuracy.html', 'README.md'];

export function languageProblems() {
  const problems = [];
  for (const rel of TEXT_FILES) {
    const file = path.join(ROOT, rel);
    if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    text.split('\n').forEach((line, i) => {
      if (TURKISH_LETTERS.test(line) || TURKISH_WORDS.test(line)) {
        problems.push(`${rel}:${i + 1} still contains non-English text: ${line.trim().slice(0, 80)}`);
      }
    });
  }
  return problems;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const problems = [...validate(), ...languageProblems()];
  if (problems.length) {
    console.error(`${problems.length} content problem(s):`);
    for (const p of problems) console.error(`  · ${p}`);
    process.exitCode = 1;
  } else {
    console.log(`content ok: ${SCENARIOS.length} scenarios, ${FOODS.length} foods, no leftovers`);
  }
}
