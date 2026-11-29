/* ============================================================
   model.js — physiology & pharmacokinetics
   Pure calculation layer: no DOM, easy to test.
   ============================================================ */

export const RANGE = { low: 70, high: 180, severe: 54, veryHigh: 250 };

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ---------- insulin action profiles ---------- */

export const INSULINS = {
  aspart: {
    id: 'aspart', name: 'Aspart', brand: 'NovoRapid', kind: 'rapid',
    onset: 15, peak: 70, duration: 300, color: '#9b8cff',
    tagline: '10–15 min before eating',
    note: 'The standard rapid analogue. Starts in 15 minutes, peaks around minute 70, clears by five hours.',
  },
  lispro: {
    id: 'lispro', name: 'Lispro', brand: 'Humalog', kind: 'rapid',
    onset: 15, peak: 80, duration: 320, color: '#9b8cff',
    tagline: '10–15 min before eating',
    note: 'Very close to aspart: a slightly later peak and a longer tail.',
  },
  fiasp: {
    id: 'fiasp', name: 'Fiasp', brand: 'ultra-rapid', kind: 'rapid',
    onset: 8, peak: 50, duration: 260, color: '#b9a9ff',
    tagline: 'Right at the first bite (0–5 min)',
    note: 'Ultra-rapid analogue. Easier to match to a fast meal, but the low arrives earlier too.',
  },
  glarjin: {
    id: 'glarjin', name: 'Glargine', brand: 'Lantus / Toujeo', kind: 'basal',
    onset: 90, peak: 0, duration: 1400, color: '#4fa9ff',
    tagline: 'Once daily, flat profile',
    note: 'Basal insulin. Gives an almost flat level of action — it cannot catch a meal peak.',
  },
  detemir: {
    id: 'detemir', name: 'Detemir', brand: 'Levemir', kind: 'basal',
    onset: 80, peak: 0, duration: 1000, color: '#4fa9ff',
    tagline: 'Once or twice daily, flat profile',
    note: 'Basal insulin. Its effect lasts a little less long than glargine.',
  },
};

/* ---------- curve shapes ---------- */

const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Raw action shape (not normalised). t = minutes after the dose. */
export function rawShape(ins, t) {
  if (t <= 0) return 0;
  if (ins.kind === 'basal') {
    if (t >= ins.duration) return 0;
    const rampIn = Math.min(150, ins.duration * 0.12);
    const rampOut = Math.min(220, ins.duration * 0.16);
    return smoothstep(0, rampIn, t) * (1 - smoothstep(ins.duration - rampOut, ins.duration, t));
  }
  // rapid-acting: soft rise, then a long, thick tail
  const p = Math.max(8, ins.peak);
  const d = Math.max(p * 1.25, ins.duration);
  if (t >= d) return 0;
  if (t <= p) return Math.pow(smoothstep(0, p, t), 0.9);
  return Math.pow(1 - (t - p) / (d - p), 1.0);
}

const areaCache = new Map();

/** Area under the curve, used for normalisation. */
export function shapeArea(ins) {
  const key = ins.id;
  if (areaCache.has(key)) return areaCache.get(key);
  const end = ins.duration;
  const steps = 1600;
  const dt = end / steps;
  let area = 0;
  for (let i = 0; i < steps; i++) area += rawShape(ins, (i + 0.5) * dt) * dt;
  areaCache.set(key, area);
  return area;
}

/** Action of 1 U at time t, in U/min. */
export function activityOf(ins, t) {
  return rawShape(ins, t) / shapeArea(ins);
}

const cumCache = new Map();

/** Fraction of the dose already spent between 0 and t (0..1). */
export function fractionUsed(ins, t) {
  if (t <= 0) return 0;
  const end = ins.duration;
  if (t >= end) return 1;
  const key = ins.id + '|' + Math.round(t);
  if (cumCache.has(key)) return cumCache.get(key);
  const steps = 220;
  const dt = t / steps;
  let acc = 0;
  for (let i = 0; i < steps; i++) acc += activityOf(ins, (i + 0.5) * dt) * dt;
  const v = clamp(acc, 0, 1);
  cumCache.set(key, v);
  return v;
}

/** Sampled curve, handy for charts. */
export function activitySamples(ins, units, horizonMin = null, stepMin = 3) {
  const end = horizonMin || (ins.kind === 'basal' ? ins.duration : ins.duration * 1.4);
  const out = [];
  for (let t = 0; t <= end; t += stepMin) {
    out.push({ t, a: activityOf(ins, t) * units });
  }
  return out;
}

/* ---------- state ---------- */

export function createState(profile) {
  // injected basal replaces the pump: running both would double the basal insulin
  const injected = profile.basalMode === 'injection';
  const state = {
    t: 0,
    g: profile.startGlucose,
    series: [],
    doses: [],
    meals: [],
    effects: [],
    basalMode: injected ? 'injection' : 'pump',
    basalInfusion: injected ? 0 : profile.basalRate / 60,
    tempBasal: null,
    // a marker of insulin deficiency, in mmol/L. It follows sustained high
    // glucose and does not feed back into glucose: it is a reading, not a force.
    ketones: 0,
    nextId: 1,
  };
  state.series.push({ t: 0, g: state.g, ins: profile.basalRate / 60, carb: 0 });
  return state;
}

export function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

/* ---------- actions ---------- */

/** Add a rapid-acting bolus. */
export function addBolus(state, units, insulinId) {
  if (units <= 0) return null;
  const dose = {
    id: state.nextId++,
    type: insulinId,
    units,
    t0: state.t,
    label: 'Bolus',
  };
  state.doses.push(dose);
  return dose;
}

/** Long-acting (basal) injection. */
export function addBasalInjection(state, units, insulinId) {
  const dose = {
    id: state.nextId++,
    type: insulinId,
    units,
    t0: state.t,
    label: 'Long-acting',
  };
  state.doses.push(dose);
  return dose;
}

/**
 * Meal kinetics. Fat and protein slow gastric emptying; glycemic index
 * sets intestinal absorption. A third, fast compartment covers the
 * quickly digested part of a meal.
 */
export function mealKinetics(food) {
  const fat = food.fat || 0;
  const protein = food.protein || 0;
  const gastric = Math.pow(1 + fat / 20 + protein / 40, -1.32);
  let k1 = 0.045 * gastric;
  // liquids and rescue carbs are absorbed almost immediately
  if (food.rescue) k1 = 0.075;
  else if (food.liquid) k1 *= 1.8;
  const gi = food.rescue ? 100 : food.gi;
  const k2 = (0.006 + 0.00066 * gi) * (0.8 + 0.2 * gastric);
  const fastFraction = food.rescue ? 0.75 : food.liquid ? 0.5 : 0.15;
  return { k1, k2, gastric, gi, fastFraction, kq: 0.085 };
}

/** Add a food to the gut. */
export function addMeal(state, food, count = 1) {
  const carbs = food.carbs * count;
  if (carbs <= 0) return null;
  const fat = (food.fat || 0) * count;
  const protein = (food.protein || 0) * count;
  const { k1, k2, gi, fastFraction, kq } = mealKinetics(food);
  const quick = carbs * fastFraction;
  const meal = {
    id: state.nextId++,
    name: food.name,
    foodId: food.id,
    emoji: food.emoji,
    carbs,
    gi,
    fat,
    protein,
    t0: state.t,
    stomach: carbs - quick,
    intestine: 0,
    quick,
    absorbed: 0,
    k1,
    k2,
    kq,
  };
  state.meals.push(meal);
  return meal;
}

/** Timed physiological effect (stress, illness, exercise...). */
export function addEffect(state, spec) {
  const eff = {
    type: spec.type,                 // 'egp' | 'sens' | 'exercise'
    value: spec.value,
    from: spec.from != null ? spec.from : state.t,
    to: (spec.from != null ? spec.from : state.t) + spec.dur,
    label: spec.label || '',
  };
  state.effects.push(eff);
  return eff;
}

export function setTempBasal(state, percent, durMin) {
  state.tempBasal = { percent, until: state.t + durMin, startedAt: state.t };
}

/* ---------- derived values ---------- */

export function activeEffects(state, t = state.t) {
  return state.effects.filter((e) => t >= e.from && t < e.to);
}

/** Insulin on board from rapid-acting doses, in U. */
export function iob(state, t = state.t) {
  let total = 0;
  for (const d of state.doses) {
    const ins = INSULINS[d.type];
    if (!ins || ins.kind !== 'rapid') continue;
    const age = t - d.t0;
    if (age < 0) continue;
    total += d.units * (1 - fractionUsed(ins, age));
  }
  return total;
}

/** Unabsorbed carbohydrate, in g. */
export function cob(state) {
  let total = 0;
  for (const m of state.meals) total += Math.max(0, m.stomach + m.intestine + (m.quick || 0));
  return total;
}

/** Total insulin action right now, in U/min. */
export function insulinActivity(state, t = state.t) {
  let act = state.basalInfusion;
  for (const d of state.doses) {
    const ins = INSULINS[d.type];
    if (!ins) continue;
    const age = t - d.t0;
    if (age < 0) continue;
    act += activityOf(ins, age) * d.units;
  }
  return act;
}

/** Instant carb absorption, in g/min. */
export function carbRate(state) {
  let r = 0;
  for (const m of state.meals) r += m.intestine * m.k2 + (m.quick || 0) * (m.kq || 0);
  return r;
}

/** Rate of change of glucose, in mg/dL per minute. */
export function glucoseRate(state, profile) {
  return computeRates(state, profile).dg;
}

function computeRates(state, profile) {
  const t = state.t;

  let egpAdd = 0;
  let sensMul = 1;
  let exercise = 0;
  for (const e of state.effects) {
    if (t < e.from || t >= e.to) continue;
    if (e.type === 'egp') egpAdd += e.value;
    else if (e.type === 'sens') sensMul *= e.value;
    else if (e.type === 'exercise') exercise = Math.max(exercise, e.value);
  }

  const act = insulinActivity(state, t);           // U/min
  const cRate = carbRate(state);                   // g/min
  const baseline = profile.basalRate / 60 || 0.012;

  // hepatic glucose output plus the counter-regulatory response to a low
  const counter = state.g < 72
    ? Math.min(1.9, (72 - state.g) * 0.028 + (state.g < 54 ? 0.55 : 0))
    : 0;
  const egp = profile.egpBaseline + egpAdd + counter;

  // insulin action: 1 U lowers glucose by ISF over its full curve
  const insulinDrop = act * profile.isf * sensMul;

  // exercise: muscle uptake, much stronger when insulin is around
  const insulinNorm = clamp(act / baseline, 0, 6);
  const exerciseUptake = Math.min(2.2, exercise * (0.5 + 0.7 * Math.min(4, insulinNorm)));

  // renal threshold: above 180 glucose spills into urine
  const renal = state.g > 180 ? (state.g - 180) * 0.012 : 0;

  const dg = egp + cRate * profile.carbGain - insulinDrop - exerciseUptake - renal;
  return { dg, egp, insulinDrop, exerciseUptake, renal, carb: cRate, act, egpAdd, sensMul };
}

/* ---------- integration ---------- */

function substep(state, profile, dt) {
  // pump-like basal lag, tau = 45 min. With an injection there is no pump:
  // the glargine dose on board is the whole basal supply.
  const pumpRate = state.basalMode === 'injection' ? 0 : profile.basalRate / 60;
  const target = state.tempBasal && state.t < state.tempBasal.until
    ? pumpRate * (state.tempBasal.percent / 100)
    : pumpRate;
  state.basalInfusion += (target - state.basalInfusion) * Math.min(1, dt / 45);

  // gut compartments
  let absorbedNow = 0;
  for (const m of state.meals) {
    if (m.stomach <= 0.0001 && m.intestine <= 0.0001 && m.quick <= 0.0001) continue;
    const emptied = Math.min(m.stomach, m.stomach * m.k1 * dt);
    m.stomach -= emptied;
    m.intestine += emptied;
    const taken = Math.min(m.intestine, m.intestine * m.k2 * dt);
    m.intestine -= taken;
    m.absorbed += taken;
    absorbedNow += taken;
    const fastTaken = Math.min(m.quick, m.quick * m.kq * dt);
    m.quick -= fastTaken;
    m.absorbed += fastTaken;
    absorbedNow += fastTaken;
  }

  const r = computeRates(state, profile);
  state.g = clamp(state.g + r.dg * dt, 25, 600);
  state.t += dt;
  updateKetones(state, dt);

  return { ins: r.act, carb: absorbedNow / dt, r };
}

/**
 * Ketones, in mmol/L, 0–8. Above 200 mg/dL the body starts making them; the
 * longer the glucose stays high, the higher the reading. Insulin, fluid and a
 * working site bring it down. Deliberately one-way: the number never changes
 * glucose, so measuring the scenarios stays valid.
 */
function updateKetones(state, dt) {
  const hyper = clamp((state.g - 170) / 90, 0, 3);
  const stress = activeEffects(state).reduce((a, e) => a + (e.type === 'egp' ? e.value : 0), 0);
  const drive = 0.0058 * hyper * (1 + Math.min(0.6, stress * 0.55));
  const clearance = 0.0018 * Math.max(0, state.ketones || 0);
  state.ketones = clamp((state.ketones || 0) + (drive - clearance) * dt, 0, 8);
}

/**
 * Advance n minutes. Records one sample per full minute.
 * Returns the recorded samples.
 */
export function advance(state, profile, minutes) {
  const out = [];
  const whole = Math.floor(minutes);
  for (let i = 0; i < whole; i++) {
    let ins = 0;
    let carb = 0;
    let lastR = null;
    for (let j = 0; j < 2; j++) {
      const r = substep(state, profile, 0.5);
      ins += r.ins;
      carb += r.carb;
      lastR = r.r;
    }
    const sample = {
      t: Math.round(state.t),
      g: state.g,
      ins: ins / 2,
      carb: carb / 2,
      k: state.ketones,
      // the terms behind dg/dt for this minute, so the game can say why the
      // line moved instead of only how far (all in mg/dL per min)
      egp: lastR ? lastR.egp : 0,
      drop: lastR ? lastR.insulinDrop : 0,
      ex: lastR ? lastR.exerciseUptake : 0,
      ren: lastR ? lastR.renal : 0,
      carbDg: lastR ? lastR.carb * profile.carbGain : 0,
    };
    state.series.push(sample);
    out.push(sample);
  }
  return out;
}

/**
 * Why the line moved over the last `minutes`: the same terms the integrator
 * used, summed. mg/dL, so they add up to the change in glucose.
 */
export function explainWindow(state, minutes = 60) {
  const series = state.series || [];
  if (series.length < 3) return null;
  const end = series.length - 1;
  const start = Math.max(0, end - Math.min(minutes, end));
  const sum = { carbs: 0, insulin: 0, liver: 0, exercise: 0, renal: 0, ketones: 0 };
  for (let i = start + 1; i <= end; i++) {
    const s = series[i];
    sum.carbs += s.carbDg || 0;
    sum.insulin += s.drop || 0;
    sum.liver += s.egp || 0;
    sum.exercise += s.ex || 0;
    sum.renal += s.ren || 0;
  }
  const fromT = series[start].t;
  const toT = series[end].t;
  const delta = series[end].g - series[start].g;
  const net = sum.carbs - sum.insulin - sum.exercise - sum.renal + sum.liver;
  return { ...sum, delta, net, fromT, toT, minutes: toT - fromT, ketones: state.ketones || 0 };
}

/**
 * Forecast: where the line goes if nothing else happens.
 * Does not mutate the original state.
 */
export function predict(state, profile, horizonMin = 240) {
  const sim = cloneState(state);
  sim.series = [];
  advance(sim, profile, horizonMin);
  return sim.series;
}

/* ---------- helpers ---------- */

export function trendInfo(rate) {
  // rate in mg/dL per minute
  if (rate > 2.2) return { arrow: '↑↑', label: 'Rising fast', dir: 3 };
  if (rate > 1.1) return { arrow: '↑', label: 'Rising', dir: 2 };
  if (rate > 0.45) return { arrow: '↗', label: 'Rising slowly', dir: 1 };
  if (rate > -0.45) return { arrow: '→', label: 'Steady', dir: 0 };
  if (rate > -1.1) return { arrow: '↘', label: 'Falling slowly', dir: -1 };
  if (rate > -2.2) return { arrow: '↓', label: 'Falling', dir: -2 };
  return { arrow: '↓↓', label: 'Falling fast', dir: -3 };
}

export function glucoseState(g) {
  if (g < 54) return { key: 'severe', label: 'Severe low', cls: 'danger' };
  if (g < 70) return { key: 'low', label: 'Low', cls: 'low' };
  if (g <= 180) return { key: 'range', label: 'In range', cls: '' };
  if (g <= 250) return { key: 'high', label: 'High', cls: 'high' };
  return { key: 'veryHigh', label: 'Very high', cls: 'danger' };
}

/** Approximate time of peak glucose appearance for a food, in minutes. */
export function mealPeakMinutes(food) {
  const { k1, k2 } = mealKinetics(food);
  if (Math.abs(k1 - k2) < 1e-4) return Math.round(60 / k1);
  const t = Math.log(k1 / k2) / (k1 - k2);
  // the absorption-rate peak arrives about ten minutes before the glucose peak
  return Math.round(t + 10);
}
