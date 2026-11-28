# SokeriQuest

[![Checks](https://github.com/ErdalBirinci/SokeriQuest/actions/workflows/checks.yml/badge.svg)](https://github.com/ErdalBirinci/SokeriQuest/actions/workflows/checks.yml)

A browser simulation of one day with type 1 diabetes. You wake up, eat, dose, work,
train, get ill or eat out — and the glucose line shows exactly how each decision
landed. No accounts, no backend, no tracking: an HTML page and a physiology model.

**[index.html](index.html)** is the landing page, **[game.html](game.html)** is the game.

## Run it

```bash
npm start          # http://127.0.0.1:4173
```

ES modules need a real origin, so opening `index.html` from the file system will not
work. Any static server is fine; `serve.mjs` is a 40-line one with no dependencies.

```bash
npm test           # physiology + engine + debrief tests (node --test)
npm run audit      # is every scenario winnable and safe when played carefully?
npm run validate   # content check: ids, foods, effects, Turkish leftovers
```

Node 20+ is enough. There are no dependencies to install.

### Being told when it breaks

A red run is no use if nobody sees it. The workflow's `Notify` job keeps one issue open
while `main` is red: the first failure opens **"Checks are failing on main"**, assigned to
the repository owner, with the commit, the per-check results and a link to the run; later
failures are added as comments to that same issue, and the next green run closes it. No
setup, no secret, and it survives you not looking at the Actions tab.

If you want the failure to reach somewhere outside GitHub, add a repository secret named
`NOTIFY_WEBHOOK_URL` (Settings → Secrets and variables → Actions → New repository
secret) pointing at an incoming webhook — Slack, Discord, a Teams connector, ntfy, or
your own endpoint. On a red run the `Notify` job POSTs a small JSON body with a `text`
field (also duplicated as `content` for Discord) and the run URL. Without the secret that
step is skipped, and the issue is the only channel.

### Checks

Those three commands also run in GitHub Actions on every push to `main`
(`.github/workflows/checks.yml`), and `main` is protected by a repository ruleset that
requires the `Test, validate, audit` check to pass: a direct push is refused and a pull
request cannot merge while the run is red. The run summary says which of the three
failed. Pages therefore only ever serves a merge that was green.

## What is simulated

Six scenarios, each one day long (1440 simulated minutes), each with a different
lesson: the first day, a late fatty dinner, a stressful workday, a sick day, a
training day, a restaurant night.

The model (`js/model.js`, documented in [MODEL.md](MODEL.md)) tracks:

- rapid-acting insulin action curves (aspart, lispro, fiasp) with a real onset,
  peak and duration, plus insulin on board;
- long-acting glargine as a flat curve, and a pump with temporary basal rates;
- carbohydrate absorption with gastric emptying slowed by fat and protein;
- insulin sensitivity, exercise, stress and infection as modifiers;
- hepatic glucose output with counter-regulation below 70 mg/dL.

`Game` (`js/game.js`) is DOM-free and free of `Math.random`, so the same inputs always
produce the same day. That is what makes the tests, the reference day and the share
link possible.

## The debrief

The end screen does three things beyond a score:

- **Causal notes.** Every low gets a sentence naming the decision behind it — stacking,
  insulin still active with no meal left, exercise, or a basal that was too high.
  See `js/review.js`.
- **A reference ghost.** A dashed line shows the same scenario played carefully by a
  headless player (`js/reference.js`), so you can compare your day with a good one
  rather than with a number.
- **Winnability.** That same reference player is the audit: every scenario must stay
  out of severe lows and clear its difficulty's time-in-range floor, or `npm run audit`
  fails. A scenario nobody can win is a bug.

## Structure

```
index.html          landing page
game.html           the simulation
css/style.css       all styling
js/main.js          entry point + frame loop
js/game.js          state, time, scoring, action log
js/model.js         the physiology
js/data.js          foods, scenarios, info copy
js/ui.js            DOM wiring, modals, debrief
js/chart.js         SVG glucose chart, bolus curve, day summary
js/review.js        why a low happened
js/reference.js     well-played day + winnability
tools/audit.mjs     scenario audit
tests/              node --test suites
MODEL.md            equations, constants, calibration notes
```

## Accessibility

Keyboard reachable controls, visible focus, `aria-live` glucose value, reduced-motion
support and touch targets sized for phones. The game is playable at 390 px wide.

## Disclaimer

SokeriQuest is a teaching toy built on a simplified model. It is not a medical device,
not a dosing calculator, and not advice. Never use it to decide insulin doses.

## License

MIT — see [LICENSE](LICENSE).
