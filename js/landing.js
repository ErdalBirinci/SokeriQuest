/* ============================================================
   landing.js — interactions for the marketing page
   ============================================================ */

import { INSULINS, activityOf, fractionUsed } from './model.js';
import { SCENARIOS } from './data.js';
import { SKILL_MIN_DAYS, SKILL_MIN_SLIPS, drillFor, loadSkills, weakestSkill } from './skills.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------------- nav ---------------- */

const nav = $('#nav');
const onScroll = () => nav.classList.toggle('scrolled', window.scrollY > 10);
onScroll();
window.addEventListener('scroll', onScroll, { passive: true });

/* ---------------- reveal ---------------- */

const revealTargets = $$('.reveal');
if (reduced || !('IntersectionObserver' in window)) {
  revealTargets.forEach((el) => el.classList.add('in'));
} else {
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('in');
      io.unobserve(entry.target);
    }
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  revealTargets.forEach((el) => io.observe(el));
}
// tells the inline watchdog in index.html that reveal is up and running
document.documentElement.classList.add('anim-ready');

/* ---------------- count-up stats ---------------- */

function countUp(el) {
  const target = Number(el.dataset.count || 0);
  if (reduced) { el.textContent = target.toLocaleString('en-US'); return; }
  const start = performance.now();
  const dur = 1100;
  const tick = (now) => {
    const p = Math.min(1, (now - start) / dur);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(target * eased).toLocaleString('en-US');
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

const counters = $$('[data-count]');
if (counters.length) {
  if (!('IntersectionObserver' in window)) counters.forEach(countUp);
  else {
    const cio = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        countUp(e.target);
        cio.unobserve(e.target);
      }
    }, { threshold: 0.6 });
    counters.forEach((el) => cio.observe(el));
  }
}

/* ---------------- 3D tilt ---------------- */

// tilts `el` while the pointer moves across `surface`; the hero tilts its card from a
// wider hit area, so the rotation stays gentle near the edges
function attachTilt(el, maxX, maxY = maxX, surface = el) {
  if (reduced) return;
  let raf = 0;
  const set = (rx, ry) => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      el.style.setProperty('--ry', ry);
      el.style.setProperty('--rx', rx);
    });
  };
  surface.addEventListener('pointermove', (e) => {
    const r = surface.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    set(`${(-y * maxY).toFixed(2)}deg`, `${(x * maxX).toFixed(2)}deg`);
  });
  surface.addEventListener('pointerleave', () => set('0deg', '0deg'));
}

const scene = $('.scene');
const heroScene = $('#heroScene');
if (scene && heroScene) attachTilt(scene, 14, 11, heroScene);
$$('.tilt').forEach((el) => attachTilt(el, 6));

/* ---------------- scenarios ---------------- */

const scenGrid = $('#landingScenarios');
if (scenGrid) {
  scenGrid.innerHTML = SCENARIOS.filter((s) => !s.micro).map((s) => `
    <button class="scenario tilt" data-scenario="${s.id}" type="button">
      <span class="sc-ico" aria-hidden="true">${s.icon}</span>
      <h3>${s.title}</h3>
      <p>${s.blurb}</p>
      <span class="sc-meta">
        <span class="diff" title="Difficulty ${s.difficulty} of 5: a careful player finishes at ${s.refTir}% in range">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= s.difficulty ? 'on' : ''}"></i>`).join('')}</span>
        <span class="ref-tir">${s.refTir}% careful</span>
        <span>${s.tag}</span>
        <span>·</span>
        <span>${s.duration / 60} h</span>
      </span>
    </button>`).join('');

  $$('.scenario', scenGrid).forEach((card) => {
    attachTilt(card, 5);
    card.addEventListener('click', () => {
      window.location.href = `game.html?scenario=${encodeURIComponent(card.dataset.scenario)}`;
    });
  });
}

/* ---------------- insulin curve ---------------- */

const chart = $('#modelChart');
const tabs = $('#insTabs');
const noteEl = $('#modelNote');
const statEls = {
  onset: $('[data-stat="onset"]'),
  peak: $('[data-stat="peak"]'),
  duration: $('[data-stat="duration"]'),
  iob: $('[data-stat="iob"]'),
};

const PROFILE_ORDER = ['aspart', 'lispro', 'fiasp', 'glarjin'];
let selected = 'aspart';

const W = 560;
const H = 300;
const PAD = { l: 34, r: 18, t: 20, b: 34 };

function samplesFor(ins, span) {
  const out = [];
  for (let t = 0; t <= span; t += 4) out.push({ t, a: activityOf(ins, t) });
  return out;
}

function drawChart(id) {
  if (!chart) return;
  const ins = INSULINS[id];
  const isBasal = ins.kind === 'basal';
  const span = isBasal ? 1440 : 360;

  const X = (t) => PAD.l + (t / span) * (W - PAD.l - PAD.r);
  const Y = (a) => PAD.t + (1 - a) * (H - PAD.t - PAD.b);
  const peakOf = (pts) => Math.max(...pts.map((p) => p.a)) || 1;
  // an SVG path through the samples, normalised to its own peak
  const curve = (pts, norm) => pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'}${X(p.t).toFixed(1)},${Y(p.a / norm).toFixed(1)}`)
    .join('');

  const sel = samplesFor(ins, span);
  const selMax = peakOf(sel);
  const ghosts = PROFILE_ORDER
    .filter((k) => k !== id && INSULINS[k].kind === ins.kind)
    .map((k) => {
      const pts = samplesFor(INSULINS[k], span);
      return { pts, norm: peakOf(pts) };
    });

  const parts = [];

  // horizontal grid
  for (let i = 0; i <= 4; i++) {
    const y = PAD.t + (i / 4) * (H - PAD.t - PAD.b);
    parts.push(`<line x1="${PAD.l}" y1="${y}" x2="${W - PAD.r}" y2="${y}" stroke="rgba(16,32,32,0.07)" stroke-width="1"/>`);
  }
  // vertical grid
  const xTicks = isBasal ? [0, 360, 720, 1080, 1440] : [0, 60, 120, 180, 240, 300, 360];
  xTicks.forEach((t) => {
    const x = X(t);
    parts.push(`<line x1="${x}" y1="${PAD.t}" x2="${x}" y2="${H - PAD.b}" stroke="rgba(16,32,32,0.06)" stroke-width="1"/>`);
    const label = isBasal ? `${t / 60}h` : `${t}m`;
    parts.push(`<text x="${x}" y="${H - PAD.b + 17}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9.5" fill="#6b7976">${label}</text>`);
  });
  parts.push(`<text x="${PAD.l - 8}" y="${PAD.t + 4}" text-anchor="end" font-family="ui-monospace,monospace" font-size="8.5" fill="#6b7976">peak</text>`);
  parts.push(`<text x="${PAD.l - 8}" y="${H - PAD.b}" text-anchor="end" font-family="ui-monospace,monospace" font-size="8.5" fill="#6b7976">0</text>`);

  // ghost profiles
  ghosts.forEach(({ pts, norm }) => {
    parts.push(`<path d="${curve(pts, norm)}" fill="none" stroke="rgba(16,32,32,0.16)" stroke-width="1.4" stroke-linejoin="round"/>`);
  });

  // selected area + line
  const line = curve(sel, selMax);
  const area = `${line} L${X(span).toFixed(1)},${Y(0).toFixed(1)} L${PAD.l},${Y(0).toFixed(1)} Z`;

  parts.push(`<defs>
    <linearGradient id="mFill" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#12c79b" stop-opacity="0.26"/>
      <stop offset="100%" stop-color="#12c79b" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="mLine" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#0e9f7e"/>
      <stop offset="100%" stop-color="#19d8a8"/>
    </linearGradient>
  </defs>`);
  parts.push(`<path d="${area}" fill="url(#mFill)"/>`);
  parts.push(`<path class="sel-line" d="${line}" fill="none" stroke="url(#mLine)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" ${reduced ? '' : 'stroke-dasharray="1400" stroke-dashoffset="1400"'}/>`);

  // peak marker
  if (ins.peak) {
    const x = X(ins.peak);
    parts.push(`<line x1="${x}" y1="${PAD.t}" x2="${x}" y2="${H - PAD.b}" stroke="rgba(14,159,126,0.4)" stroke-width="1.2" stroke-dasharray="3 4"/>`);
    parts.push(`<circle cx="${x}" cy="${Y(1)}" r="4" fill="#fff" stroke="#0e9f7e" stroke-width="2.4"/>`);
    parts.push(`<text x="${x}" y="${Y(1) - 10}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9.5" fill="#0e7f66">${ins.peak} min</text>`);
  }

  // end of action marker
  const xEnd = X(Math.min(ins.duration, span));
  parts.push(`<line x1="${xEnd}" y1="${PAD.t}" x2="${xEnd}" y2="${H - PAD.b}" stroke="rgba(16,32,32,0.18)" stroke-width="1" stroke-dasharray="2 4"/>`);
  parts.push(`<text x="${xEnd - 6}" y="${PAD.t + 11}" text-anchor="end" font-family="ui-monospace,monospace" font-size="9" fill="#6b7976">${(ins.duration / 60).toFixed(1)} h</text>`);

  chart.innerHTML = parts.join('');

  const lineEl = $('.sel-line', chart);
  if (lineEl && !reduced) {
    requestAnimationFrame(() => {
      lineEl.style.transition = 'stroke-dashoffset 1.1s cubic-bezier(0.3,0.7,0.2,1)';
      lineEl.style.strokeDashoffset = '0';
    });
  }

  // stats
  statEls.onset.textContent = `${ins.onset} min`;
  statEls.peak.textContent = ins.peak ? `${ins.peak} min` : 'flat';
  statEls.duration.textContent = `${(ins.duration / 60).toFixed(1)} h`;
  statEls.iob.textContent = `${Math.round((1 - fractionUsed(ins, 120)) * 100)}%`;
  noteEl.textContent = ins.note;
}

if (tabs) {
  tabs.innerHTML = PROFILE_ORDER.map((id) => {
    const i = INSULINS[id];
    return `<button role="tab" data-ins="${id}" aria-selected="${id === selected}">${i.name}</button>`;
  }).join('');

  tabs.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ins]');
    if (!b) return;
    selected = b.dataset.ins;
    $$('[data-ins]', tabs).forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    drawChart(selected);
  });

  drawChart(selected);
}

/* ---------------- the habit that keeps slipping ---------------- */

const ledger = $('#skillLedger');
if (ledger) {
  const state = loadSkills();
  const weak = weakestSkill(state);
  if (weak) {
    const drill = drillFor(weak.id) ? SCENARIOS.find((s) => s.id === drillFor(weak.id)) : null;
    ledger.innerHTML = `In the last ${weak.days} days played in this browser, <b>${weak.label}</b> is the habit that slips most: ${weak.count} of ${weak.days}. Older days drop out of this ledger, so a habit that is answered again stops leading it.`
      + (drill ? ` The mistake lab has <a href="game.html?scenario=${drill.id}">a four-hour drill for it: ${drill.title}</a>.` : '');
  } else if (state.days < SKILL_MIN_DAYS) {
    /* the ledger is not empty, it is only too young to name anything */
    const wait = SKILL_MIN_DAYS - state.days;
    ledger.innerHTML = (state.days
      ? `Played ${state.days} ${state.days === 1 ? 'day' : 'days'} in this browser, so `
      : `No days played in this browser yet, so `)
      + `the ledger has ${wait} ${wait === 1 ? 'day' : 'days'} to wait before it names the habit that slips most.`;
  } else {
    ledger.innerHTML = `Nothing has slipped ${SKILL_MIN_SLIPS} times in the last ${state.days} days, so this ledger has no weakest habit to name yet.`;
  }
  ledger.hidden = false;
}

/* The mobile section menu closes after a jump, or with Escape. */
const sectionMenu = document.querySelector('.nav-menu');
if (sectionMenu) {
  sectionMenu.addEventListener('click', (event) => {
    if (event.target.closest('a')) sectionMenu.open = false;
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && sectionMenu.open) sectionMenu.open = false;
  });
}
