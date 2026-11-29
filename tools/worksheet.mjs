/* Printable classroom worksheets, one per full scenario.
   Run: npm run worksheet

   A teacher cannot hand out a browser game without a lesson. This writes a
   self-contained page per day: the case, the decision points with blank space
   to commit to an answer, and a teacher's key with the careful choice and the
   measured reference result. Everything comes from js/data.js and the same
   reference player the audit uses, so the key cannot drift from the game.

   Print to PDF from the browser: the page is laid out for A4. */

import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { SCENARIOS } from '../js/data.js';
import { chooseOption } from '../js/reference.js';
import { INSULINS } from '../js/model.js';

const OUT = resolve(import.meta.dirname, '..', 'worksheets');
mkdirSync(OUT, { recursive: true });

const fmt = (min) => {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const sheet = (sc) => {
  const insulin = INSULINS[sc.rapid];
  const events = sc.events.map((ev) => ({ ...ev, clock: fmt(sc.startMin + ev.at) }));

  const brief = `
    <div class="brief">
      <div><span>Insulin</span><b>${insulin.name} · ${insulin.brand} (onset ${insulin.onset} min, peak ${insulin.peak || 'flat'}${insulin.peak ? ' min' : ''}, duration ${Math.round(insulin.duration / 60 * 10) / 10} h)</b></div>
      <div><span>Basal</span><b>${sc.basalMode === 'pump' ? `Pump ${sc.profile.basalRate} U/h` : `Long-acting ${Math.round(sc.profile.basalRate * 24)} U/day`}</b></div>
      <div><span>Carb ratio</span><b>1 U for ${sc.profile.icr} g</b></div>
      <div><span>Sensitivity</span><b>1 U lowers ${sc.profile.isf} mg/dL</b></div>
      <div><span>Start</span><b>${fmt(sc.startMin)} · ${sc.profile.startGlucose} mg/dL</b></div>
      <div><span>Length</span><b>${sc.duration / 60} hours</b></div>
    </div>`;

  const timeline = events.map((ev, i) => `
    <tr>
      <td class="num">${ev.clock}</td>
      <td>
        <b>${esc(ev.title)}</b><br /><span class="muted">${esc(ev.text)}</span>
        <ol class="opts">${ev.options.map((o) => `<li>${esc(o.label)}${o.detail ? ` <span class="muted">— ${esc(o.detail)}</span>` : ''}</li>`).join('')}</ol>
        <div class="write"><span>Your choice and dose:</span></div>
      </td>
    </tr>`).join('');

  const key = events.map((ev, i) => {
    const opt = chooseOption(ev);
    return `
    <tr>
      <td class="num">${ev.clock}</td>
      <td><b>${esc(opt.label)}</b>${opt.detail ? ` <span class="muted">— ${esc(opt.detail)}</span>` : ''}
        ${ev.hint ? `<div class="hint">${esc(ev.hint)}</div>` : ''}</td>
    </tr>`;
  }).join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${esc(sc.title)} — SokeriQuest worksheet</title>
<style>
  @page { size: A4; margin: 16mm; }
  :root { color-scheme: light; }
  body { margin: 0; color: #10151d; background: #fff; font: 11pt/1.45 "Segoe UI", system-ui, sans-serif; }
  header { border-bottom: 2px solid #10151d; padding-bottom: 8px; margin-bottom: 14px; }
  .kicker { font-size: 8.5pt; letter-spacing: 0.12em; text-transform: uppercase; color: #5a6472; }
  h1 { font-size: 20pt; margin: 2px 0 4px; }
  h2 { font-size: 12pt; margin: 20px 0 6px; border-bottom: 1px solid #c8ced8; padding-bottom: 3px; }
  p { margin: 0 0 8px; }
  .muted { color: #5a6472; }
  .brief { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px 14px; border: 1px solid #c8ced8; border-radius: 6px; padding: 8px 10px; }
  .brief div { font-size: 9.5pt; }
  .brief span { display: block; color: #5a6472; font-size: 8pt; text-transform: uppercase; letter-spacing: 0.06em; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  th, td { text-align: left; vertical-align: top; padding: 7px 6px; border-bottom: 1px solid #dfe3ea; }
  th { font-size: 8.5pt; text-transform: uppercase; letter-spacing: 0.06em; color: #5a6472; }
  td.num { width: 52px; font-variant-numeric: tabular-nums; font-weight: 600; }
  .opts { margin: 4px 0 0 16px; padding: 0; }
  .opts li { margin: 1px 0; }
  .write { margin-top: 7px; border-bottom: 1px solid #9aa4b2; height: 17px; }
  .write span { font-size: 8pt; color: #5a6472; }
  .hint { margin-top: 3px; font-size: 9pt; color: #38424f; border-left: 2px solid #9aa4b2; padding-left: 7px; }
  .goals li { margin: 2px 0; }
  .key { page-break-before: always; }
  footer { margin-top: 18px; border-top: 1px solid #c8ced8; padding-top: 6px; font-size: 8pt; color: #5a6472; }
</style>
</head>
<body>
  <header>
    <div class="kicker">SokeriQuest · classroom worksheet</div>
    <h1>${esc(sc.title)} <span class="muted">· ${esc(sc.subtitle)}</span></h1>
    <p class="muted">${esc(sc.blurb)} ${sc.duration / 60} hours, starting at ${fmt(sc.startMin)}. A careful player finishes this day at ${sc.refTir}% in range.</p>
  </header>

  <p>${esc(sc.intro)}</p>
  <h2>Learning goals</h2>
  <ul class="goals">${sc.goals.map((g) => `<li>${esc(g)}</li>`).join('')}</ul>

  <h2>The case</h2>
  ${brief}

  <h2>Decision points</h2>
  <p class="muted">Read the situation, choose an option, and write the dose you would give. The point of the exercise is the plan behind the number.</p>
  <table>
    <thead><tr><th>Time</th><th>Situation and options</th></tr></thead>
    <tbody>${timeline}</tbody>
  </table>

  <h2>After the day</h2>
  <p class="muted">1. Which decision moved the line the most, and why?<br />
  2. Where did insulin peak relative to carbohydrate arrival?<br />
  3. What would you change about the timing, not the amount?</p>

  <section class="key">
    <h2>Teacher's key</h2>
    <p class="muted">The careful choice for each decision, from the same reference player the game uses to measure the day. It is the reasonable answer, not the only defensible one: accept a different choice if the reasoning holds.</p>
    <table>
      <thead><tr><th>Time</th><th>Careful choice</th></tr></thead>
      <tbody>${key}</tbody>
    </table>
    <p style="margin-top:12px"><b>Reference result:</b> ${sc.refTir}% of the day in range, difficulty ${sc.difficulty} of 5 by measurement.</p>
    <p class="muted">Discussion: the score is time in range, but the lesson is the mechanism. A day can score well for the wrong reason — ask what the insulin curve was doing at each peak.</p>
  </section>

  <footer>SokeriQuest · educational simulation, not medical advice. Numbers come from a teaching model; dose decisions belong to the person and their diabetes team. Generated from js/data.js — regenerate with <code>npm run worksheet</code>.</footer>
</body>
</html>
`;
};

let count = 0;
for (const sc of SCENARIOS.filter((s) => !s.micro)) {
  writeFileSync(resolve(OUT, `${sc.id}.html`), sheet(sc), 'utf8');
  count += 1;
}
console.log(`wrote ${count} worksheets to worksheets/ (print to PDF from a browser)`);
