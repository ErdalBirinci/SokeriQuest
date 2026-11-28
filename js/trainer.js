/* ============================================================
   trainer.js — five plates, five estimates
   Counting carbs is the skill every other decision depends on, and
   it is trainable on its own. The plates are deterministic so a
   class can compare the same five estimates.
   ============================================================ */

import { FOODS } from './data.js';

const ROUNDS = 5;
const ICR = 12; // 1 U covers 12 g in the game's default profile
const PORTIONS = [0.5, 1, 1.5, 2];

const $ = (id) => document.getElementById(id);

/** Small deterministic generator: the same five plates on every device. */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const candidates = FOODS.filter((f) => f.carbs > 0 && f.cat !== 'fast');

function buildPlate(rand) {
  const count = 1 + Math.floor(rand() * 3); // 1–3 items
  const items = [];
  const used = new Set();
  while (items.length < count) {
    const food = candidates[Math.floor(rand() * candidates.length)];
    if (used.has(food.id)) continue;
    used.add(food.id);
    const portion = PORTIONS[Math.floor(rand() * PORTIONS.length)];
    items.push({ food, portion });
  }
  return items;
}

const platesOf = () => {
  const rand = rng(20260101);
  return Array.from({ length: ROUNDS }, () => buildPlate(rand));
};

const carbsOf = (plate) => Math.round(plate.reduce((sum, it) => sum + it.food.carbs * it.portion, 0));
const unitsFor = (carbs) => Math.round((carbs / ICR) * 2) / 2;

const verdict = (error) => {
  if (error <= 5) return { kind: 'good', text: 'Within 5 g — that is a dose you could trust.' };
  if (error <= 15) return { kind: 'warn', text: `${error} g off. At 1 U per ${ICR} g that is about ${(error / ICR).toFixed(1)} U of insulin — enough to matter.` };
  return { kind: 'bad', text: `${error} g off, roughly ${(error / ICR).toFixed(1)} U of insulin in the wrong direction.` };
};

const state = { plates: [], index: 0, errors: [], answered: false };

function renderPlate() {
  const plate = state.plates[state.index];
  $('roundLabel').textContent = `Round ${state.index + 1} / ${ROUNDS}`;
  $('plate').innerHTML = plate.map(({ food, portion }) => `
    <li class="plate-item">
      <span class="plate-emoji" aria-hidden="true">${food.emoji}</span>
      <span class="plate-name">${food.name}</span>
      <span class="plate-portion">${portion === 1 ? '1 portion' : `${portion} portions`}</span>
    </li>`).join('');
  $('guess').value = '';
  $('guess').focus();
  $('feedback').textContent = '';
  $('feedback').className = 'trainer-feedback';
  $('next').hidden = true;
  $('again').hidden = true;
  $('check').disabled = false;
  state.answered = false;
}

function check(guess) {
  if (state.answered) return;
  const plate = state.plates[state.index];
  const truth = carbsOf(plate);
  const error = Math.abs(guess - truth);
  state.errors.push(error);
  state.answered = true;

  const v = verdict(error);
  const gi = plate.map(({ food }) => `${food.name} (GI ${food.gi})`).join(', ');
  const feedback = $('feedback');
  feedback.className = `trainer-feedback ${v.kind}`;
  feedback.innerHTML = `
    <p><b>${truth} g</b> of carbohydrate — you said ${guess} g.</p>
    <p>${v.text}</p>
    <p class="trainer-dose">A dose at 1 U per ${ICR} g would be <b>${unitsFor(truth)} U</b>; your estimate would have given <b>${unitsFor(guess)} U</b>.</p>
    <p class="trainer-gi">${gi}</p>`;

  $('check').disabled = true;
  if (state.index < ROUNDS - 1) $('next').hidden = false;
  else finish();
}

function finish() {
  const total = state.errors.reduce((a, b) => a + b, 0);
  const avg = Math.round(total / state.errors.length);
  const best = Math.min(...state.errors);
  const grade = avg <= 8 ? 'A' : avg <= 15 ? 'B' : avg <= 25 ? 'C' : avg <= 40 ? 'D' : 'E';
  const feedback = $('feedback');
  feedback.className = `trainer-feedback ${avg <= 15 ? 'good' : avg <= 25 ? 'warn' : 'bad'}`;
  feedback.insertAdjacentHTML('beforeend', `
    <p class="trainer-summary"><b>${avg} g</b> average error over five plates, best ${best} g. Grade ${grade}.</p>`);
  $('next').hidden = true;
  $('again').hidden = false;
  $('again').focus();
}

function start() {
  state.plates = platesOf();
  state.index = 0;
  state.errors = [];
  renderPlate();
}

$('guessForm').addEventListener('submit', (event) => {
  event.preventDefault();
  const guess = Number($('guess').value);
  if (!Number.isFinite(guess) || guess < 0) return;
  check(guess);
});

$('next').addEventListener('click', () => {
  state.index += 1;
  renderPlate();
});

$('again').addEventListener('click', start);

start();
