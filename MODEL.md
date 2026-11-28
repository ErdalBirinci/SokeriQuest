# The glucose model

SokeriQuest is a teaching model, not a therapy tool. This document records what the
engine actually computes, which assumptions it makes, and where those assumptions
stop being true. Every number below is implemented in `js/model.js` and covered by
`tests/model.test.mjs`.

## What is simulated

One day = 1,440 one-minute steps. Each step integrates glucose from four terms:

```
dg/dt = EGP + carbAbsorption × carbGain − insulinAction × ISF × sensitivity − exerciseUptake − renalLoss
```

| Term | Meaning | Where it lives |
| --- | --- | --- |
| `EGP` | hepatic glucose output, plus a counter-regulatory rise below 72 mg/dL | `computeRates` |
| `carbAbsorption` | g/min leaving a three-compartment gut model | `substep`, `mealKinetics` |
| `insulinAction` | U/min from every active dose and the basal rate | `insulinActivity` |
| `exerciseUptake` | muscle uptake, stronger when insulin is present | `computeRates` |
| `renalLoss` | glucose spilling above 180 mg/dL | `computeRates` |

Glucose is clamped to 25–600 mg/dL. The step is 0.5 minutes, and one sample per
minute is recorded for the chart, the score and the debrief.

## Insulin

Each insulin is a normalised action curve with an onset, a peak and a duration:

- **Rapid analogues** rise on a smoothstep to `peak`, then decay linearly to zero at
  `duration`. Area is normalised to 1, so 1 U always delivers exactly 1 U of action
  spread over its curve.
- **Basal insulins** are flat: a 150-minute ramp in, a long plateau, then a ramp out.
  They have no peak by design, which is the point the scenarios try to teach.

| Insulin | Onset | Peak | Duration |
| --- | --- | --- | --- |
| Aspart | 15 min | 70 min | 300 min |
| Lispro | 15 min | 80 min | 320 min |
| Fiasp | 8 min | 50 min | 260 min |
| Glargine | 90 min | flat | ~1,400 min |
| Detemir | 80 min | flat | ~1,000 min |

`fractionUsed(ins, t)` is the integral of that curve, and insulin on board is
`units × (1 − fractionUsed)` summed over rapid doses. A 1 U aspart bolus therefore
leaves roughly half of its effect for after the second hour — the single number the
"stacking" lesson depends on.

**Simplification:** one curve per insulin, no injection-site or absorption
variability, no diurnal variation in insulin sensitivity.

## Carbohydrate

A meal is split into three compartments:

1. **quick** — already-digested sugar (75% for rescue carbs, 50% for liquids, 15% for
   solid food), absorbed at `kq = 0.085/min`.
2. **stomach** — empties at `k1`, which falls as fat and protein rise:
   `k1 = 0.045 × (1 + fat/20 + protein/40)^-1.32`.
3. **intestine** — absorbed at `k2 = (0.006 + 0.00066 × GI) × (0.8 + 0.2 × gastricFactor)`.

This is what makes a pizza arrive twice and a glucose tablet arrive in ten minutes.
`mealPeakMinutes(food)` returns the model's own time-to-peak and is shown in the food
picker so the player can see the assumption instead of guessing it.

**Simplification:** no fibre-specific term beyond GI, no protein gluconeogenesis
after the meal window, no gastric emptying delay for very high-fat meals beyond `k1`.

## Basal, stress, illness, exercise

- The pump delivers `basalRate/60` U/min with a 45-minute first-order lag, which is
  why a temporary basal of 0% takes a couple of hours to bite.
- Injection scenarios start with a glargine dose placed 150 minutes before the clock,
  so the day begins with basal already on board. In those scenarios the pump infusion
  is **zero** and stays zero: the glargine curve is the whole basal supply. Running
  both would silently double the background insulin — the sick-day scenario used to
  drift into a ten-hour low because of exactly that, which is how the audit caught it.
- The two basal mechanisms are therefore exclusive, and `basalMode` travels with the
  profile (`pump` or `injection`) so the model, the UI and the tests agree on which
  one is active.
- Effects are timed windows: `egp` adds glucose output (stress, illness), `sens`
  multiplies insulin sensitivity (illness, steroid-like states), `exercise` adds
  muscle uptake that scales with how much insulin is active.
- Below 72 mg/dL the model adds a counter-regulatory `EGP` term that grows as glucose
  falls, and a stronger one below 54. This is why a treated low recovers on its own
  and an untreated one still bottoms out.

**Simplification:** no glucagon physiology, no ketones, no dehydration, no
gastrointestinal symptoms. "Sick day" is a glucose phenomenon here, nothing more.

## What the model deliberately does not claim

- It is **not** a dosing calculator. `ISF` and `ICR` are scenario constants; real
  ratios move with time of day, activity, illness and site rotation.
- It does **not** predict an individual's glucose. Two people with the same numbers
  would not have the same day.
- It does **not** include insulin pens vs pumps beyond the basal mechanism, CGM lag
  (5–15 minutes), or sensor error.

## Checks

`npm test` runs the suite: curve shape, monotonic IOB, basal steady state (both modes),
meal absorption, prediction isolation, scoring bounds, determinism, a reference-day
audit that every scenario is winnable and never dips into severe lows, the causal-low
prose, share-link round trips, and the content validator.

`npm run audit` prints the per-scenario numbers, `npm run validate` checks the
hand-written scenario data.

Held to two standards per scenario: safety (no severe lows, at most two hours below 70
in a well-played day) and range (time in range above a difficulty-scaled floor). A sick
day that lands at 58% in range with no lows is an honest lesson; a scenario with four
hours of lows is a bug.
