# Contributing

SokeriQuest is a small project with a strict idea of what it is: a browser simulation
that teaches insulin timing with no backend, no accounts and no tracking. Changes that
keep that shape are welcome.

## Before you start

- **The project is English only.** Code, comments, UI copy, commit messages and issues
  are in English. `npm run validate` fails on leftover non-English text in the UI files.
- **No runtime dependencies.** The game is plain HTML, CSS and ES modules, and it must
  keep working from a static server with nothing installed. `@playwright/test` is the
  only dev dependency, and it exists for the browser smoke test.
- **The engine stays deterministic.** `Math.random` is banned in `js/game.js`,
  `js/model.js` and `js/reference.js`: the tests, the reference day, the share link and
  the what-if replay all depend on the same inputs producing the same curve.
- **The model stays DOM-free.** Model and engine code may not touch `document` or
  `window`. UI code may not compute physiology.

## Run it

```bash
npm start            # http://127.0.0.1:4173
npm test             # model, engine, debrief and share tests
npm run validate     # content: ids, foods, effects, language
npm run audit        # every scenario must be winnable and free of severe lows
npm run e2e          # Playwright smoke test (first run: npx playwright install chromium)
```

Node 20 or newer. A browser is only needed for `npm run e2e`.

## The process

`main` is protected by a ruleset: direct pushes are refused, and a pull request cannot
merge until the **Test, validate, audit** check is green. So every change is:

```bash
git checkout -b feat/short-name
# ... edit ...
npm test && npm run validate && npm run audit && npm run e2e
git commit -am "One sentence about why, not what"
git push -u origin feat/short-name
gh pr create --fill
# wait for the check, then
gh pr merge --squash --delete-branch
```

Two habits matter more than style here:

1. **Say why in the commit message.** "Fix basal" is useless in a year; "the injection
   scenarios were counting basal twice" is not.
2. **Do not skip a failing check.** If a scenario cannot be won, fix the scenario or fix
   the reference player. Weakening the audit so it passes defeats its only purpose.

## Adding a scenario

```bash
npm run new:scenario -- nightShift --write
npm run validate                 # shape: ids, foods, effects, time window
npm run audit                    # can a careful player win it?
npm test                         # the scenario joins the reference tests automatically
```

A scenario is a single day: a profile (`isf`, `icr`, `basalRate`, `startGlucose`), an
`intro`, and `events` at fixed minutes. Each event offers two or three options, and the
option is what makes the day interesting:

| Option field | Meaning |
| --- | --- |
| `eat: [{ food, n }]` | carbs from `FOODS` in `js/data.js` |
| `effect: { type, value, dur }` | `egp` (liver output up or down) or `exercise` |
| `skip: true` | no consequence, no carbs |
| `danger: true` | clearly unsafe choice, used for untreated lows |
| `prediction: 'low' \| 'range' \| 'high'` | a forecast the debrief later scores |

## Difficulty is measured, not chosen

A difficulty number is a promise about the day, so the reference player measures it.
`js/difficulty.js` holds the bands and the audit and the tests both enforce them:

| Level | A careful player finishes at |
| --- | --- |
| 1 | 95–100% in range |
| 2 | 90–94% |
| 3 | 85–89% |
| 4 | 78–84% |
| 5 | below 78% |

Each scenario stores one number, `refTir`, and the level is derived from it: `js/data.js`
exports `SCENARIOS` as `SCENARIO_SOURCE.map((s) => ({ ...s, difficulty: levelFor(s.refTir) }))`.
There is no second number to forget, and the card shows the measured result next to the
pips. To refresh it after changing a scenario or the engine:

```bash
npm run measure
```

That plays every day with the reference player and rewrites `refTir` in `js/data.js`,
printing what changed. The audit and the tests fail when `refTir` disagrees with the
engine, so a stale number cannot reach `main`. Never set it to what the day was meant to
feel like: if the day lands easier than you intended, make the day harder; if the number
is not what you expected, the number was wrong.

The copy may not argue with the measurement: `tag`, `subtitle` and `blurb` are checked for
severity words ("advanced", "expert", "easy"…), because a card that says "Advanced"
beside two pips is two different claims about the same day. Name the mechanism instead —
"Pizza effect", "Alcohol", "Pump failure".

A day must still be winnable and safe: no severe lows and at most two hours below 70 for
the reference player. If you cannot clear that, the day is not playable as designed.

Write a `hint` on the decisive events. The hint is the lesson; the day is the evidence.

## Adding a food

Foods live in `FOODS` in `js/data.js`: `name`, `emoji`, `carbs`, `gi`, `fat`, `protein`
and a category. `npm run validate` checks that every food is reachable and that rescue
carbs (glucose tablets, juice, sugar) are marked as fast. Add the item to a scenario or
the trainer picks it up on its own.

## Accessibility

The game is playable on a 390 px screen with a keyboard. If you touch UI:

- keep the `aria-live` glucose value and the visible focus ring;
- do not encode meaning in colour alone (band crossings use shapes as well);
- keep touch targets at least 40 px;
- check that `prefers-reduced-motion` still leaves the game usable.

## The accuracy page

`accuracy.html` is the honesty page: what the model takes from published data, what it
simplifies. If you change a constant that has a clinical source, change the page too —
and cite a real paper, not a plausible one. A wrong citation is worse than no citation.

## License

Contributions are MIT, like the rest of the project.
