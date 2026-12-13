# SokeriQuest

[![Checks](https://github.com/ErdalBirinci/SokeriQuest/actions/workflows/checks.yml/badge.svg)](https://github.com/ErdalBirinci/SokeriQuest/actions/workflows/checks.yml)

A browser simulation of one day with type 1 diabetes. You wake up, eat, dose, work,
train, get ill or eat out — and the glucose line shows exactly how each decision
landed. No accounts, no backend, no tracking: an HTML page and a physiology model.

**[index.html](index.html)** is the landing page, **[game.html](game.html)** is the game,
**[trainer.html](trainer.html)** is a five-plate carb counting drill, and
**[accuracy.html](accuracy.html)** says exactly what the model does and does not claim.

## Run it

```bash
npm start          # http://127.0.0.1:4173
```

ES modules need a real origin, so opening `index.html` from the file system will not
work. Any static server is fine; `serve.mjs` is a 40-line one with no dependencies.

```bash
npm test           # physiology + engine + debrief tests (node --test)
npm run audit      # is every scenario winnable and safe when played carefully?
npm run lesson     # does every day punish the mistake it claims to teach?
npm run validate   # content check: ids, foods, effects, language
npm run e2e        # Playwright smoke test: do the four pages actually boot?
npm run new:scenario -- myDay   # scaffold a scenario (add --write to insert it)
```

Node 20+ is enough to run the site: the app has no dependencies at all. The browser
test needs the one dev dependency, `@playwright/test` (`npm install`, then
`npx playwright install chromium` once).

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

Those commands also run in GitHub Actions on every push to `main`
(`.github/workflows/checks.yml`), and `main` is protected by a repository ruleset that
requires the `Test, validate, audit` check to pass: a direct push is refused and a pull
request cannot merge while the run is red. The run summary — and the failure issue — says
which step failed, including the browser smoke test. Pages therefore only ever serves a
merge that was green.

See [CONTRIBUTING.md](CONTRIBUTING.md) for the short version of how to change something
here.

## What is simulated

Eighteen simulated days: eleven full days, two special ones (a steroid course, a fasting
day) and five short drills in the mistake lab. Each is a day of simulated minutes with a different
lesson: the first day, a late fatty dinner, a stressful workday, a sick day, a training
day, a restaurant night, a dawn rise with no food involved, a night out with alcohol, a
slow stomach (gastroparesis), a night shift, and a pump failure with ketones.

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

## During the day

Four things are visible while the day is still happening, because that is when they can
still change it:

- **A frozen forecast.** Every dose or choice snapshots a ninety-minute forecast in amber;
  ninety minutes later the log compares it with what the line actually did. A forecast
  that is redrawn every five minutes can never be wrong, which is why it teaches nothing.
- **The careful line, live.** The Ghost button in the chart header draws the reference
  player's day up to the current minute.
- **A quick check.** One question every third decision, at most three a day, chosen from
  what has actually gone wrong so far (stacking, no pre-bolus, lows, highs). It pauses,
  explains and resumes.
- **One step back.** A dose or meal can be undone for a few seconds, so a typed 30 instead
  of 3 is a small mistake instead of the whole day.

A day is saved as you play it (`js/resume.js`): the scenario screen offers to continue a
day paused at 14:20 rather than throwing it away on a refresh.

## The debrief

The end screen does three things beyond a score:

- **Causal notes.** Every low gets a sentence naming the decision behind it — stacking,
  insulin still active with no meal left, exercise, or a basal that was too high.
  See `js/review.js`.
- **Where the day parted.** Every event records the careful player's choice, so the debrief
  lists the decisions where you chose something else, with both labels.
- **How wide the model is.** The same decisions are replayed with the carb count and insulin
  sensitivity each off by 10–15%, drawn as a band: inside it the shape is your decision, the
  exact number is the model.
- **Three bodies.** The same choices on a body 15% more and 15% less sensitive to insulin.
- **A reference ghost.** A dashed line shows the same scenario played carefully by a
  headless player (`js/reference.js`), so you can compare your day with a good one
  rather than with a number.
- **Three moments.** The lowest point, the highest point and the longest stretch out of
  range, each with the closest decision beside it, so the day reads as three causes.
- **Winnability.** That same reference player is the audit: every scenario must stay
  out of severe lows and land inside its difficulty band, or `npm run audit` fails. A
  scenario nobody can win is a bug.
- **Honest difficulty.** A difficulty number is not an opinion and not a field someone
  types: each scenario stores the reference player's measured time in range (`refTir`)
  and the level is derived from it, the card shows it, and the audit fails when the
  measurement goes stale — `npm run measure` is the one command that refreshes it. A "5"
  is a day where careful play still finishes below 78% in range.

The rest of the end screen is built for the second question, not the first:

- **Clinical metrics.** Time in range, time below 70, coefficient of variation and an
  estimated A1c (GMI), each compared with the published targets rather than with a mood.
  See `js/metrics.js`; the targets and their sources are on `accuracy.html`.
- **An AGP band.** The last fourteen days you played are kept in this browser and drawn
  as a 30-minute percentile band, the way a clinic reviews patterns (`js/agp.js`).
- **What if.** Any decision in the day can be changed and replayed. The day is
  deterministic, so the alternative line is not an estimate — it is the same engine with
  one decision different (`js/counterfactual.js`).
- **Forecasts.** Some scenarios ask you to call the next two hours before the CGM
  answers. The forecast is scored at the end, next to what actually happened.
- **A readings table.** Every 30 minutes of the day as numbers, behind a toggle, for
  anyone who reads better without a chart (`#endTable`).
- **Print.** The debrief prints to one page of paper with the chart, the metrics and the
  decisions, which is what a classroom actually needs.

## A classroom, not just a game

- `game.html?target=80` opens the game with a time-in-range challenge: hit the number or
  the day does not count. Share the link with a class and everyone plays the same bar.
- The end screen prints, so a debrief can be handed in.
- `trainer.html` isolates carb counting: five fixed plates, the error in grams and in
  insulin units, so estimates can be compared across a room.
- `accuracy.html` is safe to hand to a sceptical teacher: what is cited, what is
  simplified, what the model refuses to claim.

## Structure

```
index.html          landing page
game.html           the simulation
trainer.html        carb counting drill
accuracy.html       what the model takes from data, and what it simplifies
css/style.css       game styling
css/landing.css     landing and accuracy styling
js/main.js          entry point + frame loop
js/game.js          state, time, scoring, action log, forecasts, action replay
js/model.js         the physiology
js/data.js          foods, scenarios, info copy
js/ui.js            DOM wiring, modals, debrief
js/chart.js         SVG glucose chart, bolus curve, day summary
js/metrics.js       TIR, time below range, CV, GMI, post-peak rise
js/agp.js           the 14-day ambulatory glucose profile
js/history.js       the days kept in localStorage
js/counterfactual.js  one decision changed, the day replayed
js/quiz.js          the questions the debrief asks
js/trainer.js       the carb counting drill
js/review.js        why a low happened
js/reference.js     well-played day + winnability
tools/audit.mjs     scenario audit
tools/validate.mjs  content and language checks
tools/new-scenario.mjs  scenario scaffolding
e2e/                Playwright smoke test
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
