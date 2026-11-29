/* ============================================================
   ui.js — DOM, modals, chart wiring
   ============================================================ */

import { FOODS, FOOD_CATEGORIES, SCENARIOS, SCENARIO_MAP, INFO } from './data.js';
import { dailyFor, dailyKey, withTweak } from './daily.js';
import {
  loadWeek, startWeek, clearWeek, currentWeekDay, recordWeekDay, weekProgress,
} from './week.js';
import { parseCgm, cgmSummary, alignToDay } from './cgm.js';
import {
  INSULINS, iob, cob, insulinActivity, carbRate, fractionUsed,
  glucoseState, trendInfo, glucoseRate, mealPeakMinutes, explainWindow,
} from './model.js';
import { GlucoseChart, drawBolusCurve, drawDayChart } from './chart.js';
import { bodyLines, meanOf } from './variants.js';
import { uncertaintyBand } from './uncertainty.js';
import { checkTimes, lastReading, readingsAt, trendSentence } from './blind.js';
import { hideGrams, mealDoses } from './carbs.js';
import { loadSkills, nextDay, recordSkills } from './skills.js';
import { protocolReview } from './protocol.js';
import { playReferenceDay } from './reference.js';
import { dayLink, readDay, replayDay } from './share.js';
import { saveDay, loadDays } from './history.js';
import { saveDayProgress, loadDayProgress, clearDayProgress } from './resume.js';
import { drawAgp } from './agp.js';
import { pickQuestions } from './quiz.js';
import { dueTopics, recordAnswer } from './recall.js';
import { exportData, importData } from './backup.js';
import { describeAction, alternativesFor, replayAlternative } from './counterfactual.js';

const $ = (id) => document.getElementById(id);

const fmt = (min) => {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

const phaseOf = (min) => {
  const h = (((min % 1440) + 1440) % 1440) / 60;
  if (h >= 5 && h < 11) return 'Morning';
  if (h >= 11 && h < 17) return 'Midday';
  if (h >= 17 && h < 22) return 'Evening';
  return 'Night';
};

const giClass = (gi) => (gi >= 70 ? 'high' : gi >= 56 ? 'mid' : 'low');
const giLabel = (gi) => (gi >= 70 ? 'high GI' : gi >= 56 ? 'medium GI' : 'low GI');

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea, [tabindex]:not([tabindex="-1"])';

// A dialog takes focus when it opens, gives it back when it closes, and hides the
// rest of the page from the keyboard and the screen reader while it is up.
let dialogReturn = null;

const open = (id) => {
  const el = $(id);
  if (!el) return;
  if (!dialogReturn) dialogReturn = document.activeElement;
  el.classList.add('open');
  el.inert = false;
  const first = el.querySelector('[data-autofocus]') || el.querySelector(FOCUSABLE);
  requestAnimationFrame(() => {
    if (el.classList.contains('open') && first) first.focus({ preventScroll: true });
  });
};

const close = (id) => {
  const el = $(id);
  if (!el) return;
  const wasOpen = el.classList.contains('open');
  el.classList.remove('open');
  el.inert = true;
  if (!wasOpen || !dialogReturn || !document.contains(dialogReturn)) return;
  try { dialogReturn.focus({ preventScroll: true }); } catch { /* detached node */ }
  dialogReturn = null;
};

// the first three minutes, shown once per browser
const COACH_KEY = 'sq:coach';
const COACH_STEPS = [
  'Glucose now is the big number; the arrow under it shows where it is heading. The whole day is scored on one question: did the line stay between 70 and 180?',
  'Bolus about twelve minutes before you eat, not after. In the chart the insulin curve and the carb curve should rise together — that is what “matching” means.',
  'Before a second dose, look at IOB: insulin that is still working will keep working. Dosing on top of it is how a good afternoon becomes a night low.',
];

export class UI {
  constructor(game) {
    this.game = game;
    this.acc = 0;
    this.lastChart = 0;
    this.lastLogCount = -1;
    this.lastChipKey = '';
    this.showOverlays = true;
    this.bolusUnits = 0;
    this.bolusType = 'aspart';
    this.foodCat = 'main';
    this.picked = {};
    this.tempPercent = 100;
    this.tempDur = 120;
    this.glargineUnits = 0;
    this.menuResume = false;
    this.ghost = null;
    this.micro = { asked: 0, shown: 0, seen: new Set(), q: null, timer: null, resume: false };
    // how the day on screen was handed out, so "Play again" can rebuild it
    this.daySpec = null;
  }

  init() {
    document.querySelectorAll('.overlay').forEach((el) => { el.inert = !el.classList.contains('open'); });
    this.chart = new GlucoseChart($('chart'), $('chartTip'));
    // the same sentence for a reader who never sees the line
    this.chart.onScrub = (t) => {
      if (!this.game.state || !this.game.scenario || t === null) return;
      this.say(trendSentence(this.game.state.series, t, this.game.scenario.startMin));
    };
    this.buildScenarioCards();
    this.buildFoodGrid();
    this.bind();
    this.game.on('event', (ev) => this.showEvent(ev));
    this.game.on('end', (res) => this.showEnd(res));
    this.render();
    this.renderProgress();
    this.renderPickStrip();
    this.offerResume();
    this.maybeGate();

    // a day in progress is kept on the way out
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) saveDayProgress(this.game);
    });
    window.addEventListener('pagehide', () => saveDayProgress(this.game));
    // the debrief charts are drawn in pixels, so they are drawn again on resize
    window.addEventListener('resize', () => this.redrawDebrief());

    // a challenge link carries a time-in-range target with it
    const target = Number(new URLSearchParams(location.search).get('target')) || 0;
    this.target = target;
    if (target) $('targetInput').value = String(target);

    // a shared day replays itself and opens its own debrief
    const shared = readDay(location.search);
    if (shared) {
      const res = replayDay(shared.scenario, shared.actions);
      if (res) {
        close('overlaySelect');
        this.showEnd({ ...res, shared: true, target: shared.target || target, rival: shared.rival || 0 });
      }
      return;
    }

    // deep link: game.html?scenario=lateDinner
    const wanted = new URLSearchParams(location.search).get('scenario');
    if (wanted && SCENARIOS.some((s) => s.id === wanted)) this.openIntro(wanted);
  }

  /** Builds the link a class plays against: same page, one number attached. */
  copyChallenge() {
    const note = $('challengeNote');
    const target = Math.round(Number($('targetInput').value));
    note.style.color = '';
    if (!Number.isFinite(target) || target < 50 || target > 100) {
      note.style.color = 'var(--amber)';
      note.textContent = 'Choose a target between 50 and 100%.';
      return;
    }
    const url = `${location.origin}${location.pathname}?target=${target}`;
    const done = () => { note.textContent = `Copied — this link asks for ${target}% in range.`; };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).then(done).catch(() => this.offerChallengeUrl(note, url));
    } else {
      this.offerChallengeUrl(note, url);
    }
  }

  /** Clipboard blocked (http, permissions): show the link so it can be copied by hand. */
  offerChallengeUrl(note, url) {
    const a = document.createElement('a');
    a.href = url;
    a.className = 'back-link';
    a.textContent = url;
    note.textContent = 'Copy this link: ';
    note.append(a);
  }

  /* ==================== one strip: today, next, the week ==================== */

  /*
   * Three ways in, one compact strip: today's challenge, the day that fits the
   * last three results, and the week. Each item is its own button, so a strip
   * with one item hidden still reads as a single row.
   */
  renderPickStrip() {
    const strip = $('pickStrip');
    if (!strip) return;
    let shown = 0;

    const today = $('stripToday');
    const entry = dailyFor(new Date());
    const dsc = SCENARIO_MAP[entry.id];
    today.hidden = !dsc;
    if (dsc) {
      shown += 1;
      today.innerHTML = `<span class="si-k">Today · ${dailyKey()}</span>
        <b>${dsc.icon} ${dsc.title}</b>
        <small>${entry.label} · careful ${entry.tir}%</small>`;
      today.onclick = () => { this.weekDay = null; this.openIntro(dsc.id, entry); };
    }

    /* the day that fits what this browser has played, when it has played */
    const next = $('stripNext');
    const days = loadDays();
    let pick = null;
    let recent = [];
    let avg = 0;
    if (days.length) {
      const tirOf = (d) => Math.round((d.g.filter((g) => g >= 70 && g <= 180).length / d.g.length) * 100);
      recent = days.slice(-3);
      avg = Math.round(recent.reduce((a, d) => a + tirOf(d), 0) / recent.length);
      const wantLevel = avg < 60 ? 2 : avg < 80 ? 3 : 4;
      const played = new Set(days.map((d) => d.s));
      const pool = SCENARIOS.filter((s) => !s.micro);
      const unplayed = pool.filter((s) => !played.has(s.id));
      const byFit = (a, b) => Math.abs(a.difficulty - wantLevel) - Math.abs(b.difficulty - wantLevel);
      pick = (unplayed.length ? unplayed : pool).slice().sort(byFit)[0];
    }
    // The habit ledger does not depend on the saved days: three days in this
    // browser are enough to name the next drill, even when the history was cleared.
    const suggested = nextDay(loadSkills(), pick ? pick.id : null);
    if (suggested) {
      const drill = suggested.why ? SCENARIO_MAP[suggested.id] : null;
      next.hidden = false;
      shown += 1;
      next.innerHTML = drill
        ? `<span class="si-k">Next for you</span>
          <b>${drill.icon} ${drill.title}</b>
          <small>${suggested.why.label} slipped on ${suggested.why.count} of the last ${suggested.why.days} days</small>`
        : `<span class="si-k">Next for you</span>
          <b>${pick.icon} ${pick.title}</b>
          <small>last ${recent.length === 1 ? 'day' : `${recent.length} days`} ${avg}% · pitched at ${pick.refTir}%</small>`;
      next.onclick = () => this.openIntro(drill ? drill.id : pick.id);
    } else {
      next.hidden = true;
    }

    const week = $('stripWeek');
    const state = loadWeek();
    const progress = weekProgress(state);
    week.hidden = false;
    shown += 1;
    if (!progress) {
      week.innerHTML = '<span class="si-k">The week</span><b>Five linked days</b><small>yesterday carries into today</small>';
      week.onclick = () => { startWeek(); this.openWeekDay(); };
    } else {
      const day = currentWeekDay(state);
      const title = progress.done ? 'Week complete' : `${SCENARIO_MAP[day.id].icon} ${SCENARIO_MAP[day.id].title}`;
      week.innerHTML = `<span class="si-k">Week · ${progress.done ? '5 of 5' : `day ${progress.dayNumber} of ${progress.of}`}</span>
        <b>${title}</b>
        <small>${progress.avg ? `${progress.avg}% average so far` : 'five days, one patient'}</small>`;
      week.onclick = () => {
        // a finished week starts again from day one
        if (progress.done) { clearWeek(); startWeek(); }
        this.openWeekDay();
      };
    }

    strip.hidden = shown === 0;
  }

  /** Shown once per browser, before the first day. */
  maybeGate() {
    let seen = false;
    try { seen = localStorage.getItem('sq:gate') === '1'; } catch { seen = true; }
    if (seen) return;
    $('overlaySelect').inert = true;
    open('overlayGate');
  }

  /** Start the week day that is next, with whatever yesterday left behind. */
  openWeekDay() {
    const day = currentWeekDay();
    if (!day) return;
    this.openIntro(day.id, null, day);
  }

  /* ==================== text mode and tones ==================== */

  toggleText() {
    this.textMode = !this.textMode;
    $('btnText').setAttribute('aria-pressed', String(this.textMode));
    $('btnText').classList.toggle('active', this.textMode);
    $('chartText').hidden = !this.textMode;
    $('chart').style.display = this.textMode ? 'none' : '';
    this.lastTextKey = '';
    this.render();
  }

  /** The chart, as sentences: the same information without the picture. */
  renderText(series, clockMin, tr, iobV, cobV) {
    const box = $('chartText');
    if (!box || !this.textMode) return;
    const key = `${Math.round(clockMin)}|${Math.round(series.at(-1).g)}|${Math.round(iobV * 10)}`;
    const w = explainWindow(this.game.state, 60);
    const hourKey = w ? Math.round(w.delta) : 0;
    if (key + hourKey === this.lastTextKey) return;
    this.lastTextKey = key + hourKey;
    const st = this.game.state;
    const g = Math.round(series.at(-1).g);
    const last = series.slice(-6).filter((_, i, a) => i === 0 || i === a.length - 1);
    const parts = [];
    if (w) {
      const moved = w.delta >= 0 ? `rose ${Math.round(w.delta)}` : `fell ${Math.abs(Math.round(w.delta))}`;
      parts.push(`Over the last hour the line ${moved} mg/dL: carbohydrate ${w.carbs >= 0 ? '+' : ''}${Math.round(w.carbs)}, insulin −${Math.round(w.insulin)}, liver ${w.liver >= 0 ? '+' : ''}${Math.round(w.liver)}, exercise −${Math.round(w.exercise)}, kidneys −${Math.round(w.renal)}.`);
    }
    const ket = st.ketones || 0;
    box.innerHTML = `
      <p class="ct-now"><b>${fmt(clockMin)}</b> · ${g} mg/dL, ${tr.label.toLowerCase()}, ${g < 70 ? 'below the target range' : g > 180 ? 'above the target range' : 'inside the target range'}.</p>
      <p>${iobV.toFixed(1)} units of insulin on board, ${Math.round(cobV)} grams of carbohydrate still arriving.${ket >= 0.3 ? ` Ketones ${ket.toFixed(1)} mmol/L.` : ''}</p>
      <p class="ct-line">${parts.join(' ') || 'Nothing has moved the line much in the last hour.'}</p>
      <p class="muted">Readings: ${last.map((p) => `${fmt(this.game.scenario.startMin + p.t)} ${Math.round(p.g)}`).join(' · ')}</p>`;
  }

  /* The line as pitch: low is low, high is high. Not a replacement for the
     chart, a second way in for anyone who cannot see it. */
  hearDay() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { this.showToast('This browser has no audio output', false); return; }
    if (this.audioCtx) {
      this.audioCtx.close();
      this.audioCtx = null;
      $('btnHear').classList.remove('active');
      return;
    }
    const series = this.game.state?.series || [];
    if (series.length < 2) return;
    const ctx = new AC();
    this.audioCtx = ctx;
    $('btnHear').classList.add('active');
    const step = Math.max(1, Math.ceil(series.length / 48));
    const pts = series.filter((_, i) => i % step === 0);
    const t0 = ctx.currentTime + 0.06;
    const gap = Math.min(0.16, 5 / pts.length);
    pts.forEach((p, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const g = Math.min(300, Math.max(40, p.g));
      osc.type = 'sine';
      osc.frequency.value = 180 + ((g - 40) / 260) * 700;
      gain.gain.setValueAtTime(0, t0 + i * gap);
      gain.gain.linearRampToValueAtTime(0.1, t0 + i * gap + gap * 0.2);
      gain.gain.linearRampToValueAtTime(0, t0 + i * gap + gap);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0 + i * gap);
      osc.stop(t0 + i * gap + gap);
    });
    const total = (pts.length * gap + 0.4) * 1000;
    setTimeout(() => {
      if (this.audioCtx === ctx) {
        ctx.close();
        this.audioCtx = null;
        $('btnHear').classList.remove('active');
      }
    }, total);
  }

  /* ==================== setup ==================== */
  buildScenarioCards() {
    const grid = $('scenGrid');
    const lab = $('mistakeGrid');
    const played = new Set(loadDays().map((d) => d.s));
    const card = (s, i, main) => `
      <button class="scen-card${s.micro ? ' drill' : ''}" data-scen="${s.id}">
        <div class="sc-top">
          <span class="sc-ico">${s.icon}</span>
          <span class="sc-tag">${s.tag}</span>
          ${main && i === 0 ? '<span class="sc-here">Start here</span>' : ''}
          ${played.has(s.id) ? '<span class="sc-done" title="You have played this day">✓</span>' : ''}
        </div>
        <h3>${s.title}</h3>
        <p>${s.blurb}</p>
        <div class="sc-meta">
          ${s.micro ? '' : `<span class="diff" title="Difficulty ${s.difficulty} of 5: a careful player finishes at ${s.refTir}% in range">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= s.difficulty ? 'on' : ''}"></i>`).join('')}</span>
          <span class="ref-tir">${s.refTir}% careful</span>`}
          <span>${s.duration / 60} h</span>
          ${s.micro ? '' : `<span>·</span><span>${s.profile.icr} g/U</span>`}
        </div>
      </button>`;

    grid.innerHTML = SCENARIOS.filter((s) => !s.micro).map((s, i) => card(s, i, true)).join('');
    const drills = SCENARIOS.filter((s) => s.micro);
    $('mistakeLab').hidden = drills.length === 0;
    lab.innerHTML = drills.map((s, i) => card(s, i, false)).join('');

    document.querySelectorAll('#scenGrid [data-scen], #mistakeGrid [data-scen]').forEach((el) => {
      el.addEventListener('click', () => this.openIntro(el.dataset.scen));
    });
  }

  bind() {
    $('speedGroup').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-speed]');
      if (!b) return;
      this.game.speed = Number(b.dataset.speed);
      $('speedGroup').querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
    });

    $('btnPause').addEventListener('click', () => this.togglePause());
    $('btnInfo').addEventListener('click', () => this.openInfo());
    document.querySelectorAll('[data-act]').forEach((b) => {
      b.addEventListener('click', () => {
        const act = b.dataset.act;
        if (act === 'bolus') this.openBolus();
        if (act === 'food') this.openFood();
        if (act === 'basal') this.openBasal();
        if (act === 'info') this.openInfo();
      });
    });

    // a day picked up from the browser
    $('resumeGo').addEventListener('click', () => {
      const saved = this.saved || loadDayProgress();
      if (!saved) { this.offerResume(); return; }
      this.saved = null;
      $('resume').hidden = true;
      this.chart.ghost = null;
      this.acc = 0;
      this.lastRenderKey = '';
      this.lastSpoken = -99;
      this.lastSaveAt = 0;
      // close the picker first: if the saved minute holds an unanswered situation,
      // restore opens it and it must not land behind this overlay
      close('overlaySelect');
      if (!this.game.restore(saved)) {
        open('overlaySelect');
        this.offerResume();
        return;
      }
      const waiting = this.game.status === 'event';
      if (!waiting) this.game.status = 'running';
      $('btnPause').textContent = waiting ? '▶' : '❙❙';
      this.render();
      this.showToast(waiting ? 'Day restored — a situation is still waiting' : 'Day restored — welcome back', false);
    });
    $('resumeDrop').addEventListener('click', () => {
      clearDayProgress();
      this.saved = null;
      $('resume').hidden = true;
    });

    // the one-step undo, which only exists while the toast is up
    $('toastUndo').addEventListener('click', () => {
      if (this.game.undo()) {
        this.showToast('Undone', false);
        this.lastRenderKey = '';
        saveDayProgress(this.game);
      } else {
        $('toast').hidden = true;
      }
    });

    // the hour behind the current number, term by term
    $('btnWhy').addEventListener('click', () => this.openWhy());
    // the same chart without the picture
    $('btnText').addEventListener('click', () => this.toggleText());
    $('btnHear').addEventListener('click', () => this.hearDay());
    $('endOwnFile').addEventListener('change', (e) => this.loadOwnDay(e.target.files && e.target.files[0]));

    // the one-time safety gate: a game is not a dosing calculator
    $('gateOk').addEventListener('click', () => {
      try { localStorage.setItem('sq:gate', '1'); } catch { /* private mode */ }
      $('overlaySelect').inert = false;
      close('overlayGate');
    });

    // the same day played carefully, live, so the player can see the target
    $('btnBlind').addEventListener('click', () => {
      this.blind = !this.blind;
      const btn = $('btnBlind');
      btn.classList.toggle('active', this.blind);
      btn.setAttribute('aria-pressed', String(this.blind));
      if (this.blind && this.game.scenario) this.blindChecks = checkTimes(this.game.scenario.duration);
      this.chart.setBlind(this.blind, this.blindChecks || []);
      this.lastBlindCheck = null;
      this.lastRenderKey = '';
      this.render();
      this.say(this.blind
        ? 'Fingersticks only: five checks a day, and nothing between them.'
        : 'Sensor back on: the whole line is visible again.');
    });
    $('btnGhost').addEventListener('click', () => {
      const sc = this.game.scenario;
      if (!sc) return;
      const btn = $('btnGhost');
      const on = btn.getAttribute('aria-pressed') === 'true';
      if (on) {
        this.ghost = null;
      } else {
        if (!this.ghost || this.ghostFor !== sc.id) {
          const ref = playReferenceDay(sc);
          this.ghost = ref && ref.series && ref.series.length ? ref.series : null;
          this.ghostFor = sc.id;
        }
      }
      btn.setAttribute('aria-pressed', String(!on));
      btn.classList.toggle('active', !on);
      document.querySelector('.lg-ghost').hidden = !this.ghost;
      this.chart.ghost = this.ghost;
      this.chart.render();
    });

    // quick check: one question, answered in the middle of the day
    $('microOpts').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-micro]');
      if (b) this.answerMicro(Number(b.dataset.micro));
    });

    // one toggle for both overlays: glucose alone, or glucose with carbs and insulin
    $('btnLayers').addEventListener('click', () => {
      this.showOverlays = !this.showOverlays;
      this.chart.setLayers({ carb: this.showOverlays, ins: this.showOverlays });
      $('btnLayers').classList.toggle('active', this.showOverlays);
      document.querySelectorAll('.lg-carb, .lg-ins').forEach((el) => el.classList.toggle('off', !this.showOverlays));
      this.chart.render();
    });

    // intro
    $('introBack').addEventListener('click', () => {
      close('overlayIntro');
      this.showSelect();
    });
    $('introStart').addEventListener('click', () => {
      close('overlayIntro');
      this.game.begin();
      this.acc = 0;
      this.maybeCoach();
    });

    // coach
    $('coachNext').addEventListener('click', () => {
      if (this.coachStep >= COACH_STEPS.length - 1) this.closeCoach();
      else {
        this.coachStep += 1;
        this.renderCoach();
      }
    });
    $('coachSkip').addEventListener('click', () => this.closeCoach());

    // bolus
    document.querySelectorAll('[data-bolus]').forEach((b) => {
      b.addEventListener('click', () => {
        this.bolusUnits = Math.max(0, Math.min(40, this.bolusUnits + Number(b.dataset.bolus)));
        this.updateBolus();
      });
    });
    $('quickChips').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const v = Number(b.dataset.add);
      if (v === 0) this.bolusUnits = 0;
      else this.bolusUnits = Math.min(40, this.bolusUnits + v);
      this.updateBolus();
    });
    $('insTabs').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-ins]');
      if (!b) return;
      this.bolusType = b.dataset.ins;
      this.updateBolus();
    });
    $('calcToggle').addEventListener('click', () => {
      const body = $('calcBody');
      body.hidden = !body.hidden;
      $('calcToggle').querySelector('span').textContent = body.hidden ? '+' : '−';
    });
    $('bolusConfirm').addEventListener('click', () => {
      if (this.bolusUnits <= 0) return;
      this.game.bolus(this.bolusUnits, this.bolusType);
      this.closeMenu();
      this.flash('ins');
      this.showToast(`Bolus ${this.bolusUnits} U`, true);
      saveDayProgress(this.game);
    });

    // food
    $('foodCats').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-cat]');
      if (!b) return;
      this.foodCat = b.dataset.cat;
      this.buildFoodGrid();
    });
    $('foodGrid').addEventListener('click', (e) => {
      const card = e.target.closest('[data-food]');
      if (!card) return;
      const id = card.dataset.food;
      const next = ((this.picked[id] || 0) + 1) % 4;
      if (next === 0) delete this.picked[id];
      else this.picked[id] = next;
      this.buildFoodGrid();
    });
    $('foodConfirm').addEventListener('click', () => {
      const items = Object.entries(this.picked).map(([food, n]) => ({ food, n }));
      if (!items.length) return;
      const carbs = this.game.eat(items);
      this.picked = {};
      this.buildFoodGrid();
      this.closeMenu();
      this.flash('carb');
      this.showToast(`Meal · ${Math.round(carbs || 0)} g carbs`, true);
      saveDayProgress(this.game);
    });

    // basal
    $('tempSlider').addEventListener('input', (e) => {
      this.tempPercent = Number(e.target.value);
      $('tempPercent').textContent = this.tempPercent;
      this.updateBasalWarn();
    });
    $('durChips').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-dur]');
      if (!b) return;
      this.tempDur = Number(b.dataset.dur);
      $('durChips').querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
    });
    $('glarginePanel').querySelectorAll('[data-glargine]').forEach((b) => {
      b.addEventListener('click', () => {
        this.glargineUnits = Math.max(0, Math.min(60, this.glargineUnits + Number(b.dataset.glargine)));
        $('glargineValue').textContent = this.glargineUnits;
      });
    });
    $('basalConfirm').addEventListener('click', () => {
      const pump = this.game.scenario.basalMode === 'pump';
      // an empty long-acting dose is not an action: do not claim it was given
      if (!pump && this.glargineUnits <= 0) return;
      if (pump) this.game.tempBasal(this.tempPercent, this.tempDur);
      else this.game.basalInjection(this.glargineUnits);
      this.closeMenu();
      this.flash('ins');
      this.showToast(pump ? `Temporary basal ${this.tempPercent}%` : `Long-acting ${this.glargineUnits} U`, true);
      saveDayProgress(this.game);
    });

    // guide
    $('infoTabs').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-tab]');
      if (!b) return;
      $('infoTabs').querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
      $('infoBody').innerHTML = INFO[b.dataset.tab];
      $('infoBody').scrollTop = 0;
    });

    // closing
    document.querySelectorAll('[data-close]').forEach((b) => {
      b.addEventListener('click', () => this.closeMenu());
    });

    // debrief extras
    $('endTableToggle').addEventListener('click', () => {
      const wrap = $('endTableWrap');
      wrap.hidden = !wrap.hidden;
      $('endTableToggle').classList.toggle('active', !wrap.hidden);
    });
    $('endQuizBody').addEventListener('click', (e) => {
      const b = e.target.closest('button.quiz-opt');
      if (b) this.answerQuiz(Number(b.dataset.q), Number(b.dataset.o));
    });
    $('endDecisionList').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-whatif]');
      if (b && this.lastEnd) this.openWhatIf(this.lastEnd, Number(b.dataset.whatif));
    });
    $('whatIfOptions').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-alt]');
      if (b) this.runWhatIf(Number(b.dataset.alt));
    });
    $('whatIfBack').addEventListener('click', () => close('overlayWhatIf'));

    // a teacher needs to hand out the target, not just follow one
    $('copyChallenge').addEventListener('click', () => this.copyChallenge());

    // the days live in this browser; a file is how they leave it
    $('exportData').addEventListener('click', () => {
      const blob = new Blob([exportData()], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `sokeriquest-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      $('dataNote').textContent = 'Exported: days, habits, week, recall.';
    });
    $('importData').addEventListener('click', () => $('importFile').click());
    $('importFile').addEventListener('change', async () => {
      const file = $('importFile').files && $('importFile').files[0];
      if (!file) return;
      if (!window.confirm('Importing replaces the days and progress stored in this browser. Continue?')) {
        $('importFile').value = '';
        return;
      }
      try {
        const { summary } = importData(await file.text());
        $('dataNote').textContent = `Imported ${summary.days} days, ${summary.skillDays} habit days, ${summary.recallTopics} recall topics. Reload to see them.`;
      } catch (err) {
        $('dataNote').textContent = err.message;
      }
      $('importFile').value = '';
    });

    // end
    $('endRetry').addEventListener('click', () => {
      close('overlayEnd');
      // replay the day as it was handed out: today's condition and, in the week,
      // yesterday's effect — not the plain scenario behind them
      const spec = this.daySpec && this.game.scenario && this.daySpec.scenId === this.game.scenario.id
        ? this.daySpec
        : null;
      if (spec) this.openIntro(spec.scenId, spec.variant, spec.weekCtx);
      else if (this.game.scenario) this.openIntro(this.game.scenario.id);
      else this.showSelect();
    });
    $('endSelect').addEventListener('click', () => {
      close('overlayEnd');
      this.showSelect();
    });

    // focus stays inside the dialog that is up
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const top = [...document.querySelectorAll('.overlay.open')].pop();
      if (!top) return;
      const items = [...top.querySelectorAll(FOCUSABLE)].filter((n) => n.offsetParent !== null);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    });

    // keyboard
    window.addEventListener('keydown', (e) => {
      // a key event can be aimed at the document itself, which has no matches()
      const el = e.target instanceof Element ? e.target : null;
      if (el && el.matches('input, textarea')) return;
      const anyAction = ['overlayBolus', 'overlayFood', 'overlayBasal', 'overlayInfo', 'overlayWhatIf', 'overlayWhy'].some((id) => $(id).classList.contains('open'));
      if (e.key === 'Escape' && anyAction) {
        this.closeMenu();
        return;
      }
      if (e.code === 'Space' && (!el || !el.closest('button, a, input, [role="button"]'))) {
        e.preventDefault();
        this.togglePause();
        return;
      }
      // the quick check takes the keyboard while it is up
      if (!$('micro').hidden) {
        if (/^[1-9]$/.test(e.key)) {
          const b = $('microOpts').querySelectorAll('button')[Number(e.key) - 1];
          if (b) { e.preventDefault(); b.click(); }
        } else if (e.key === 'Escape') {
          this.closeMicro();
        }
        return;
      }
      // a situation is a question: answer it with the number keys
      if ($('overlayEvent').classList.contains('open') && /^[1-9]$/.test(e.key)) {
        const btn = $('eventOptions').querySelectorAll('button')[Number(e.key) - 1];
        if (btn) { e.preventDefault(); btn.click(); }
        return;
      }
      if ($('overlayEnd').classList.contains('open') && (e.key === 'r' || e.key === 'R')) {
        $('endRetry').click();
        return;
      }
      if (anyAction || !this.game.state) return;
      if (this.game.status === 'event' || this.game.status === 'intro' || this.game.status === 'ended') return;
      if (e.key === 'b' || e.key === 'B') this.openBolus();
      if (e.key === 'f' || e.key === 'F') this.openFood();
      if (e.key === 'g' || e.key === 'G') this.openBasal();
      if (e.key === '?' || e.key === '/') this.openInfo();
    });
  }

  /* ==================== flow ==================== */

  showSelect() {
    saveDayProgress(this.game);
    this.game.reset();
    this.renderProgress();
    this.buildScenarioCards();
    this.renderPickStrip();
    this.offerResume();
    if (location.search) history.replaceState(null, '', location.pathname);
    close('overlayEnd');
    close('overlayEvent');
    close('overlayIntro');
    open('overlaySelect');
    this.render();
  }

  /**
   * `weekCtx` is the week card this day belongs to, when it is one: it carries
   * yesterday's effect and the day number. It is kept in `daySpec` so "Play
   * again" rebuilds the same day instead of the plain scenario behind it.
   */
  openIntro(scenId, variant = null, weekCtx = null) {
    const base = SCENARIOS.find((s) => s.id === scenId);
    if (!base) return;
    // the daily challenge is the same day with one condition added
    let sc = variant ? withTweak(base, variant) : base;
    // a week day starts with what yesterday left behind
    if (weekCtx) {
      sc = {
        ...sc,
        startEffects: [...(sc.startEffects || []), ...(weekCtx.carry ? [weekCtx.carry] : [])],
        weekDay: weekCtx.dayNumber,
        weekWhy: weekCtx.why || '',
      };
    }
    this.daySpec = { scenId, variant, weekCtx };
    this.weekDay = weekCtx;
    this.game.start(sc);
    // a new day starts with no ghost and no questions owed
    this.ghost = null;
    this.ghostFor = null;
    $('btnGhost').setAttribute('aria-pressed', 'false');
    $('btnGhost').classList.remove('active');
    document.querySelector('.lg-ghost').hidden = true;
    this.chart.ghost = null;
    this.chart.decisionForecast = null;
    // fingerstick checks belong to the day that is starting, not the last one
    if (this.blind) {
      this.blindChecks = checkTimes(sc.duration);
      this.lastBlindCheck = null;
      this.chart.setBlind(true, this.blindChecks);
    }
    this.micro = { asked: 0, shown: 0, seen: new Set(), q: null, timer: null, resume: false };
    $('micro').hidden = true;
    clearDayProgress();
    this.saved = null;
    $('resume').hidden = true;
    this.lastSaveAt = 0;
    // the board is redrawn from scratch: the last day's caches are not this day's
    this.lastRenderKey = '';
    this.lastLogCount = -1;
    this.lastChipKey = '';
    this.lastDoseKey = '';
    this.lastSpoken = -99;
    $('introKicker').textContent = `${sc.icon} ${sc.subtitle} · Difficulty ${sc.difficulty}/5 · a careful player finishes at ${sc.refTir}% in range`
      + (sc.dailyLabel ? ` · Today's day: ${sc.dailyLabel}` : '');
    $('introTitle').textContent = sc.title;
    $('introText').textContent = sc.intro;
    $('introBrief').innerHTML = `
      <div class="brief-item"><span>Insulin</span><b>${INSULINS[sc.rapid].name} · ${INSULINS[sc.rapid].brand}</b></div>
      <div class="brief-item"><span>Basal</span><b>${sc.basalMode === 'pump' ? `Pump ${sc.profile.basalRate} U/h` : `Glargine ${Math.round(sc.profile.basalRate * 24)} U`}</b></div>
      <div class="brief-item"><span>Carb ratio (ICR)</span><b>1 U → ${sc.profile.icr} g carbs</b></div>
      <div class="brief-item"><span>Sensitivity (ISF)</span><b>1 U → ${sc.profile.isf} mg/dL</b></div>
      <div class="brief-item wide"><span>Goals</span><ul>${sc.goals.map((g) => `<li>${g}</li>`).join('')}</ul></div>
      ${sc.weekWhy ? `<div class="brief-item wide"><span>From yesterday</span><b>${sc.weekWhy}</b></div>` : ''}`;
    close('overlaySelect');
    open('overlayIntro');
  }

  togglePause() {
    if (!this.game.state) return;
    if (this.game.status === 'running') this.game.status = 'paused';
    else if (this.game.status === 'paused') this.game.status = 'running';
    $('btnPause').textContent = this.game.status === 'paused' ? '▶' : '❙❙';
  }

  /* ==================== coach ==================== */

  maybeCoach() {
    let seen = false;
    try { seen = localStorage.getItem(COACH_KEY) === '1'; } catch { seen = true; }
    if (seen || !$('coach')) return;
    this.coachStep = 0;
    $('coach').hidden = false;
    this.renderCoach();
  }

  renderCoach() {
    $('coachDots').innerHTML = COACH_STEPS.map((_, i) => `<i class="${i === this.coachStep ? 'on' : ''}"></i>`).join('');
    $('coachText').textContent = COACH_STEPS[this.coachStep];
    $('coachNext').textContent = this.coachStep >= COACH_STEPS.length - 1 ? 'Got it' : 'Next';
  }

  closeCoach() {
    $('coach').hidden = true;
    try { localStorage.setItem(COACH_KEY, '1'); } catch { /* private mode */ }
  }

  pauseForMenu() {
    if (this.game.status === 'running') {
      this.game.status = 'menu';
      this.menuResume = true;
    }
  }

  closeMenu() {
    ['overlayBolus', 'overlayFood', 'overlayBasal', 'overlayInfo', 'overlayWhatIf', 'overlayWhy'].forEach(close);
    if (this.menuResume && this.game.status === 'menu') {
      this.game.status = 'running';
    }
    this.menuResume = false;
    this.acc = 0;
  }

  /* ==================== why ==================== */

  openWhy() {
    const st = this.game.state;
    const sc = this.game.scenario;
    if (!st || !sc) return;
    const w = explainWindow(st, 60);
    if (!w) return;
    this.menuResume = this.game.status === 'running';
    if (this.menuResume) this.game.status = 'menu';

    $('whySub').textContent = `${fmt(sc.startMin + w.fromT)} → ${fmt(sc.startMin + w.toT)} · `
      + `the line ${w.delta >= 0 ? 'rose' : 'fell'} ${Math.abs(Math.round(w.delta))} mg/dL`;

    const rows = [
      ['Carbohydrate arriving', w.carbs, 'carb'],
      ['Insulin working', -w.insulin, 'ins'],
      ['Liver output', w.liver, 'liver'],
      ['Exercise uptake', -w.exercise, 'move'],
      ['Kidneys above 180', -w.renal, 'kidney'],
    ].filter(([, v]) => Math.abs(v) >= 1);
    const max = Math.max(10, ...rows.map(([, v]) => Math.abs(v)));
    $('whyRows').innerHTML = rows.map(([label, v, cls]) => `
      <div class="why-row">
        <span class="why-label">${label}</span>
        <span class="why-bar ${cls}"><i style="width:${(Math.abs(v) / max * 100).toFixed(0)}%"></i></span>
        <b class="why-val ${v >= 0 ? 'up' : 'down'}">${v >= 0 ? '+' : '−'}${Math.abs(Math.round(v))}</b>
      </div>`).join('') || '<p class="end-ghost">Nothing moved the line much in the last hour.</p>';

    const biggest = rows.slice().sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
    $('whyNote').textContent = biggest
      ? `The largest single term is ${biggest[0].toLowerCase()}. These are the same terms the engine adds up every minute, shown in mg/dL, so they account for the change in the number.`
      : 'A flat hour is still information: nothing was absorbing and nothing was working hard.';
    open('overlayWhy');
  }

  /* ==================== events ==================== */
  showEvent(ev) {
    $('eventKicker').textContent = ev.kind === 'meal' ? 'Meal' : ev.kind === 'predict' ? 'Forecast' : 'Situation';
    $('eventTime').textContent = fmt(this.game.scenario.startMin + ev.at);
    $('eventTitle').textContent = ev.title;
    $('eventText').textContent = ev.text;
    const hint = $('eventHint');
    hint.hidden = !ev.hint;
    const hidden = this.game.scenario && this.game.scenario.carbsHidden;
    hint.textContent = hidden
      ? `${ev.hint ? hideGrams(ev.hint) : 'Restaurant portions have no label.'} These are estimates from a menu, not a scale: the app shows the band a person could guess.`
      : (ev.hint || '');

    const opts = $('eventOptions');
    opts.innerHTML = '';
    ev.options.forEach((opt) => {
      const b = document.createElement('button');
      b.className = 'option';
      const detail = hidden && opt.detail ? hideGrams(opt.detail) : opt.detail;
      b.innerHTML = `<span class="op-main"><b>${opt.label}</b>${detail ? `<small>${detail}</small>` : ''}</span><span class="op-arrow">›</span>`;
      b.addEventListener('click', () => {
        close('overlayEvent');
        this.game.applyOption(opt, ev);
        this.acc = 0;
        this.flash(opt.eat ? 'carb' : 'ins');
        saveDayProgress(this.game);
        this.maybeMicro(ev);
      });
      opts.appendChild(b);
    });
    open('overlayEvent');
    const first = opts.querySelector('button');
    if (first) first.focus({ preventScroll: true });
  }

  /* ==================== bolus ==================== */

  openBolus() {
    if (!this.game.state) return;
    this.pauseForMenu();
    this.bolusUnits = 0;
    this.bolusType = this.game.scenario.rapid;
    $('calcBody').hidden = true;
    $('calcToggle').querySelector('span').textContent = '+';
    this.buildInsTabs();
    this.buildQuickChips();
    this.updateBolus();
    open('overlayBolus');
  }

  // the two static strips are built once per opening, not on every click
  buildInsTabs() {
    const rapid = Object.values(INSULINS).filter((i) => i.kind === 'rapid');
    $('insTabs').innerHTML = rapid.map((ins) => `
      <button data-ins="${ins.id}">
        <b>${ins.name}</b>${ins.onset} min · peak ${ins.peak} min · ${(ins.duration / 60).toFixed(1)} h
      </button>`).join('');
  }

  buildQuickChips() {
    $('quickChips').innerHTML = [1, 2, 3, 5].map((v) => `<button data-add="${v}">+${v} U</button>`).join('')
      + '<button data-add="0">reset</button>';
  }

  updateBolus() {
    const st = this.game.state;
    $('insTabs').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.ins === this.bolusType));
    $('bolusValue').textContent = this.bolusUnits.toFixed(1).replace('.0', '');
    $('bolusConfirm').disabled = this.bolusUnits <= 0;

    const ins = INSULINS[this.bolusType];
    const sc = this.game.scenario;
    $('curveCaption').textContent = `${this.bolusUnits > 0 ? this.bolusUnits.toFixed(1) + ' U · ' : ''}${ins.name} · onset ${ins.onset} min · peak ${ins.peak} min · ends ${(ins.duration / 60).toFixed(1)} h`;
    requestAnimationFrame(() => drawBolusCurve($('bolusCurve'), ins, this.bolusUnits || 1));

    const iobNow = iob(st);
    const rate = glucoseRate(st, this.game.profile);
    const warn = $('bolusWarn');
    const msgs = [];
    if (rate < -1.0) msgs.push('Glucose is falling. Insulin may still be doing its work; another dose here buys a low.');
    if (iobNow >= 1.2) msgs.push(`${iobNow.toFixed(1)} U of insulin is still active (IOB). Reduce the new dose accordingly.`);
    if (st.g < 90) msgs.push(`Glucose is ${Math.round(st.g)} mg/dL. A bolus at this level carries a low within one to two hours.`);
    if (this.bolusUnits > 0 && this.bolusUnits * sc.profile.isf > st.g - 70 + 40) {
      msgs.push(`The full effect of this dose is about ${Math.round(this.bolusUnits * sc.profile.isf)} mg/dL of drop. Current glucose is ${Math.round(st.g)}.`);
    }
    warn.hidden = msgs.length === 0;
    warn.className = 'warn' + (rate < -1.0 || st.g < 80 ? ' bad' : '');
    warn.textContent = msgs.join(' ');

    this.renderCalc();
  }

  renderCalc() {
    const st = this.game.state;
    const p = this.game.profile;
    if (!st) return;
    const remainingCarbs = cob(st);
    const carbDose = remainingCarbs / p.icr;
    const correction = Math.max(0, (st.g - 120) / p.isf);
    const activeIns = iob(st);
    const total = Math.max(0, carbDose + correction - activeIns);
    $('calcBody').innerHTML = `
      <div class="calc-line"><span>Unabsorbed carbs (${Math.round(remainingCarbs)} g ÷ ${p.icr})</span><b>${carbDose.toFixed(1)} U</b></div>
      <div class="calc-line"><span>Correction (${Math.round(st.g)} → 120 mg/dL ÷ ${p.isf})</span><b>${correction.toFixed(1)} U</b></div>
      <div class="calc-line"><span>Active insulin (IOB)</span><b>−${activeIns.toFixed(1)} U</b></div>
      <div class="calc-line total"><span>Rough need</span><b>${total.toFixed(1)} U</b></div>
      <div class="calc-note">An estimate, not a prescription. Real needs shift with activity, stress, illness and individual factors. Try it here and see the difference.</div>`;
  }

  /* ==================== food ==================== */

  buildFoodGrid() {
    // the category strip only changes when the category does
    const cats = $('foodCats');
    if (cats.dataset.cat !== this.foodCat) {
      cats.dataset.cat = this.foodCat;
      cats.innerHTML = FOOD_CATEGORIES.map((c) => `<button data-cat="${c.id}" class="${c.id === this.foodCat ? 'active' : ''}">${c.label}</button>`).join('');
    }
    const list = FOODS.filter((f) => f.cat === this.foodCat);
    const grid = $('foodGrid');
    grid.innerHTML = list.map((f) => {
      const n = this.picked[f.id] || 0;
      return `<button class="food-card ${n ? 'picked' : ''}" data-food="${f.id}">
        <span class="gi-badge ${giClass(f.gi)}">GI ${f.gi}</span>
        <span class="fc-top"><span class="fc-emoji">${f.emoji}</span><span class="fc-name">${f.name}${n ? ` ×${n}` : ''}</span></span>
        <span class="fc-macros"><span><b>${f.carbs * (n || 1)}</b> g carbs</span><span>${f.fat || 0}g fat</span></span>
        <span class="fc-note">peak ~${mealPeakMinutes(f)} min${f.note ? ` · ${f.note}` : ''}</span>
      </button>`;
    }).join('');

    const entries = Object.entries(this.picked);
    let carbs = 0;
    let giSum = 0;
    for (const [id, n] of entries) {
      const f = FOODS.find((x) => x.id === id);
      if (!f) continue;
      carbs += f.carbs * n;
      giSum += f.gi * f.carbs * n;
    }
    $('foodCarbs').textContent = Math.round(carbs);
    $('foodConfirm').disabled = carbs <= 0;
    $('foodGiHint').textContent = carbs > 0 ? `average GI ${Math.round(giSum / carbs)} · ${giLabel(giSum / carbs)}` : 'Pick a food';
  }

  openFood() {
    if (!this.game.state) return;
    this.pauseForMenu();
    this.picked = {};
    this.foodCat = 'main';
    this.buildFoodGrid();
    open('overlayFood');
  }

  /* ==================== basal ==================== */

  openBasal() {
    if (!this.game.state) return;
    this.pauseForMenu();
    const sc = this.game.scenario;
    const pump = sc.basalMode === 'pump';
    $('basalPanel').hidden = !pump;
    $('glarginePanel').hidden = pump;
    $('basalTitle').textContent = pump ? 'Temporary basal rate' : 'Long-acting insulin';
    $('basalText').textContent = pump
      ? 'A pump delivers a steady hourly rate. You can change it temporarily for stress, illness or exercise. Stopping it entirely pushes glucose up within hours.'
      : 'Long-acting insulin is taken once a day and spread across 24 hours. It is not the tool for correcting a meal rise.';
    $('basalNow').textContent = pump
      ? `${sc.profile.basalRate.toFixed(2)} U/h`
      : `Glargine ${Math.round(sc.profile.basalRate * 24)} U / day`;
    this.tempPercent = 100;
    this.tempDur = 120;
    this.glargineUnits = 0;
    $('tempSlider').value = 100;
    $('tempPercent').textContent = '100';
    $('glargineValue').textContent = '0';
    $('durChips').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.dur === '120'));
    this.updateBasalWarn();
    open('overlayBasal');
  }

  updateBasalWarn() {
    const w = $('basalWarn');
    const p = this.tempPercent;
    let msg = '';
    if (p === 0) msg = 'Stopping basal entirely will push glucose up sharply within two to three hours. Only consider it for a short window such as exercise.';
    else if (p <= 40) msg = 'Below 40%, prolonged for hours, glucose will climb.';
    else if (p >= 160) msg = 'Above 160% for hours creates a real risk of hypoglycemia.';
    w.hidden = !msg;
    w.textContent = msg;
  }

  /* ==================== guide ==================== */

  openInfo() {
    this.pauseForMenu();
    $('infoBody').innerHTML = INFO.ins;
    $('infoTabs').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.tab === 'ins'));
    open('overlayInfo');
  }

  /* ==================== end ==================== */

  showEnd(res) {
    const badge = $('gradeBadge');
    badge.textContent = res.grade;
    badge.className = 'grade-badge' + (res.grade === 'A' || res.grade === 'B' ? '' : res.grade === 'C' ? ' mid' : ' poor');
    $('endScore').textContent = res.score;
    $('endTitle').textContent = res.grade === 'A' ? 'A near-perfect day' : res.grade === 'B' ? 'A good day' : res.grade === 'C' ? 'A middling day' : 'A hard day';
    $('endSub').textContent = `${res.shared ? 'Shared day · ' : ''}${res.scenario.title}
      · ${Math.round(res.minutes.total)} minutes simulated${res.scenario.dailyLabel ? ` · Today's day: ${res.scenario.dailyLabel}` : ''}`;

    const ms = res.minutes;
    const pct = (v) => Math.round((v / ms.total) * 100);
    $('endStats').innerHTML = `
      <div class="end-stat good"><span>In range</span><b>${res.tir}<small>%</small></b></div>
      <div class="end-stat ${ms.low ? 'bad' : ''}"><span>Low</span><b>${pct(ms.low)}<small>%</small></b></div>
      <div class="end-stat ${ms.severe ? 'bad' : ''}"><span>Severe low</span><b>${ms.severe}<small>min</small></b></div>
      <div class="end-stat ${ms.high + ms.vhigh > 120 ? 'warn' : ''}"><span>High</span><b>${pct(ms.high + ms.vhigh)}<small>%</small></b></div>
      <div class="end-stat"><span>Total dose</span><b>${res.totalInsulin}<small>U</small></b></div>
      <div class="end-stat ${res.stackEvents ? 'bad' : 'good'}"><span>Stacking</span><b>${res.stackEvents}<small>×</small></b></div>`;

    if (this.blind) res.notes.unshift({ kind: 'note', text: 'You played this day on fingersticks: five checks and nothing in between. The shape of the line was never on screen, so the decisions were made on the last number you had.' });
    if (res.scenario && res.scenario.carbsHidden) {
      const meals = mealDoses(this.game.state, res.scenario.startMin);
      const ratio = res.scenario.profile.icr;
      for (const meal of meals.slice(-3)) {
        const at = `${String(Math.floor(meal.min / 60)).padStart(2, '0')}:${String(meal.min % 60).padStart(2, '0')}`;
        res.notes.push({
          kind: 'note',
          text: meal.units > 0
            ? `${at} — the plate was ${meal.carbs} g and you gave ${meal.units} U: 1 U per ${meal.ratio} g, against your usual 1 U per ${ratio} g. The number was only knowable afterwards.`
            : `${at} — the plate was ${meal.carbs} g and no rapid insulin was given within 45 minutes of it.`
        });
      }
    }
    $('endNotes').innerHTML = res.notes.map((n) => `<li class="${n.kind}${n.why ? ' why' : ''}">${n.text}</li>`).join('');

    this.lastEnd = res;
    clearDayProgress();
    // the ledger remembers which habit this day tested, in this browser only
    if (!res.shared) recordSkills(res);

    // a week day hands over to the next one; anything else hides the button
    $('endOwnWrap').hidden = false;
    $('endOwnNote').textContent = '';
    const weekBtn = $('endWeek');
    weekBtn.hidden = true;
    if (res.scenario.weekDay && !res.shared) {
      const state = recordWeekDay(res);
      const next = currentWeekDay(state);
      this.weekDay = next;
      weekBtn.hidden = false;
      weekBtn.textContent = next
        ? `Next: ${SCENARIO_MAP[next.id].title} · day ${next.dayNumber}`
        : 'Week complete — back to the days';
      weekBtn.onclick = () => {
        close('overlayEnd');
        if (next) this.openIntro(next.id, null, next);
        else { this.weekDay = null; clearWeek(); this.showSelect(); }
      };
    }
    this.renderMetrics(res);
    this.renderTarget(res);
    this.renderRival(res);
    this.renderMoments(res);
    this.renderDecisions(res);
    this.renderBodies(res);
    this.renderQuiz(res);
    this.renderTable(res);

    const shareBtn = $('endShare');
    shareBtn.textContent = 'Copy link to this day';
    shareBtn.onclick = async () => {
      const url = dayLink(res.scenario, res.actions || [], location.origin + location.pathname, res.target || this.target || 0);
      try {
        await navigator.clipboard.writeText(url);
        shareBtn.textContent = 'Link copied';
      } catch {
        shareBtn.textContent = 'Copy failed — select the address bar';
        console.warn('clipboard unavailable', url);
      }
    };
    const duelBtn = $('endDuelBtn');
    duelBtn.textContent = 'Copy a duel link';
    duelBtn.onclick = async () => {
      const url = dayLink(res.scenario, res.actions || [], location.origin + location.pathname,
        res.target || this.target || 0, res.tir);
      try {
        await navigator.clipboard.writeText(url);
        duelBtn.textContent = `Copied — your ${res.tir}% is the number to beat`;
      } catch {
        duelBtn.textContent = 'Copy failed — select the address bar';
        console.warn('clipboard unavailable', url);
      }
    };
    $('endRetry').focus({ preventScroll: true });

    // the same day, played carefully: a target line, not a scolding
    const legend = $('endGhost');
    let ghost = null;
    try {
      const ref = playReferenceDay(res.scenario);
        this.lastReference = ref;
      if (ref && ref.series && ref.series.length) {
        ghost = ref.series;
        legend.textContent = `Dashed line: the same day played carefully — ${ref.tir}% in range, ${ref.minutes.low} min below 70.`;
        legend.hidden = false;
      }
    } catch {
      ghost = null;
    }
    if (!ghost) legend.hidden = true;
    this.renderCarefulDiff(res);
    this.renderUncertainty(res);
    this.renderProtocol(res);

    // what the debrief has drawn, so a resized window can draw it again
    this.debrief = { res, ghost, band: null, bodies: null, own: null, days: null };

    open('overlayEnd');
    requestAnimationFrame(() => {
      drawDayChart($('endChart'), res.series, res.scenario.duration, res.scenario.startMin, ghost);
      this.renderAgp(res);
    });
  }

  /* ---------------- debrief extras ---------------- */

  renderTarget(res) {
    const el = $('endTarget');
    const target = res.target || this.target || 0;
    el.hidden = !target;
    if (!target) return;
    el.textContent = res.tir >= target
      ? `Challenge target ${target}% in range — met with ${res.tir}%.`
      : `Challenge target ${target}% in range — this day finished at ${res.tir}%.`;
  }

  /* A file from the player's own CGM, read here and drawn as the second line. */
  async loadOwnDay(file) {
    if (!file) return;
    const note = $('endOwnNote');
    note.textContent = 'Reading the file…';
    try {
      const parsed = parseCgm(await file.text());
      if (parsed.error) { note.textContent = parsed.error; return; }
      const s = cgmSummary(parsed.series);
      const res = this.lastEnd;
      $('endOwnWrap').hidden = false;
      // the file is placed on the scenario's clock, not stretched across it
      const aligned = alignToDay(parsed, res.scenario.startMin, res.scenario.duration);
      const where = parsed.startMin === null
        ? 'No timestamps in the file, so the dashed line starts where this scenario starts: the shape is comparable, the time of day is not.'
        : `Placed on the same clock: the file starts at ${fmt(parsed.startMin)}.`;
      // a partly readable file is still a file: say how much of it could not be read
      const skipped = parsed.skipped
        ? ` ${parsed.skipped} row${parsed.skipped === 1 ? '' : 's'} had no readable glucose value and were skipped.`
        : '';
      const unitNote = parsed.unit === 'mmol/L' ? ' Values were read as mmol/L and converted to mg/dL.' : '';
      const dropped = aligned.dropped
        ? ` ${aligned.dropped} readings outside this scenario's window were left out.`
        : '';
      if (!aligned.series.length) {
        note.textContent = `${s.count} readings were found, but none fall inside this scenario's window (${fmt(res.scenario.startMin)} to ${fmt(res.scenario.startMin + res.scenario.duration)}). A day from another time of day cannot be lined up with this one.${unitNote}${skipped}`;
        if (this.debrief) this.debrief.own = null;
        $('endOwnChart').innerHTML = '';
        return;
      }
      note.textContent = `${s.count} readings over ${s.hours} h, from the "${parsed.column}" column: ${s.tir}% in range, ${s.low}% below 70, ${s.high}% above 180, average ${s.avg} mg/dL. ${where}${dropped}${unitNote}${skipped} Nothing was uploaded or saved.`;
      if (this.debrief) this.debrief.own = aligned.series;
      requestAnimationFrame(() => {
        drawDayChart($('endOwnChart'), res.series, res.scenario.duration, res.scenario.startMin, aligned.series);
      });
    } catch {
      note.textContent = 'That file could not be read. A plain CSV export works best.';
    }
  }

  /* A duel link carries the sender's result, so the replay can answer it. */
  renderRival(res) {
    const el = $('endRival');
    const rival = res.rival || 0;
    el.hidden = !rival;
    if (!rival) return;
    const diff = res.tir - rival;
    el.textContent = diff === 0
      ? `Duel: both days finished at ${res.tir}% in range.`
      : `Duel: the rival finished at ${rival}%, this replay at ${res.tir}% — ${Math.abs(diff)} points ${diff > 0 ? 'ahead' : 'behind'}.`;
  }

  renderMetrics(res) {
    const m = res.metrics;
    const el = $('endMetrics');
    if (!m) { el.innerHTML = ''; return; }
    el.innerHTML = `
      <div class="end-stat"><span>Tight range 70–140</span><b>${m.titr}<small>%</small></b></div>
      <div class="end-stat ${m.cv > 36 ? 'warn' : 'good'}"><span>Variability (CV)</span><b>${m.cv}<small>%</small></b></div>
      <div class="end-stat"><span>Estimated A1c (GMI)</span><b>${m.gmi}<small>%</small></b></div>`;
  }

  /** A window that changed width needs the debrief drawn again, not stretched. */
  redrawDebrief() {
    const d = this.debrief;
    if (!d || !$('overlayEnd').classList.contains('open')) return;
    clearTimeout(this.debriefTimer);
    this.debriefTimer = setTimeout(() => {
      const sc = d.res.scenario;
      drawDayChart($('endChart'), d.res.series, sc.duration, sc.startMin, d.ghost);
      if (d.band) drawDayChart($('endBandChart'), d.res.series, sc.duration, sc.startMin, null, [], d.band);
      if (d.bodies) drawDayChart($('endBodiesChart'), d.res.series, sc.duration, sc.startMin, null, d.bodies);
      if (d.own) drawDayChart($('endOwnChart'), d.res.series, sc.duration, sc.startMin, d.own);
      if (d.days && d.days.length) drawAgp($('endAgp'), d.days);
    }, 120);
  }

  renderAgp(res) {
    if (res.shared) return; // a replayed day must not be stored twice
    const days = saveDay(res.scenario.id, res.series, res.scenario.startMin);
    if (!days.length) return;
    if (this.debrief) this.debrief.days = days;
    $('endAgpWrap').hidden = false;
    $('endAgpNote').textContent = `${days.length} day${days.length > 1 ? 's' : ''} saved in this browser — the band is the middle 50% of readings, the line is the median, by time of day.`;
    drawAgp($('endAgp'), days);
  }

  renderTable(res) {
    const rows = [];
    for (let t = 0; t <= res.scenario.duration; t += 60) {
      const p = res.series.find((q) => q.t >= t) || res.series[res.series.length - 1];
      const cls = p.g < 70 ? 'low' : p.g > 180 ? 'high' : '';
      rows.push(`<tr class="${cls}"><td class="num">${fmt(res.scenario.startMin + t)}</td><td class="num">${Math.round(p.g)}</td><td>${p.g < 70 ? 'Low' : p.g > 180 ? 'High' : 'In range'}</td></tr>`);
    }
    $('endTable').innerHTML = `<table><caption class="visually-hidden">Glucose every hour through the day</caption><thead><tr><th>Time</th><th>mg/dL</th><th>Band</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
    $('endTableWrap').hidden = true;
  }

  renderDecisions(res) {
    const actions = res.actions || [];
    const interesting = actions
      .map((a, i) => ({ a, i }))
      .filter(({ a }) => {
        if (a.k === 'bolus') return true;
        if (a.k !== 'opt') return false;
        // a forecast changes nothing in the body, so there is nothing to replay
        const ev = res.scenario.events[Number(String(a.id).split(':')[1])];
        return Boolean(ev) && ev.kind !== 'predict';
      })
      .slice(-6);
    $('endDecisions').hidden = !interesting.length;
    $('endDecisionList').innerHTML = interesting.map(({ a, i }) => `
      <li><span>${describeAction(a, res.scenario)}</span><button class="tiny-btn" data-whatif="${i}">What if…</button></li>`).join('');
  }

  /* The same decisions on a body that responds differently to insulin. */
  renderBodies(res) {
    const wrap = $('endBodiesWrap');
    const btn = $('endBodies');
    const note = $('endBodiesNote');
    const svg = $('endBodiesChart');
    if (!res.actions || !res.actions.length) { wrap.hidden = true; return; }
    wrap.hidden = false;
    btn.textContent = 'Same day, three bodies';
    btn.classList.remove('active');
    svg.innerHTML = '';
    note.textContent = '';
    btn.onclick = () => {
      const lines = bodyLines(res.scenario, res.actions);
      if (!lines.length) { note.textContent = 'This day cannot be replayed.'; return; }
      btn.classList.add('active');
      if (this.debrief) this.debrief.bodies = lines;
      drawDayChart(svg, res.series, res.scenario.duration, res.scenario.startMin, null, lines);
      const sensitive = lines.find((l) => l.id === 'sensitive');
      const resistant = lines.find((l) => l.id === 'resistant');
      note.textContent = `Your choices, replayed by the same engine on bodies that respond differently to insulin: ${meanOf(sensitive.series)} mg/dL average when 15% more sensitive (blue), ${meanOf(resistant.series)} when 15% less (amber), against ${meanOf(res.series)} on the profile this day assumes. Same decisions, different bodies — which is why nobody copies a dose.`;
    };
  }


  /* What the careful day chose where you chose something else. */
  renderCarefulDiff(res) {
    const wrap = $('endGapWrap');
    const list = $('endGap');
    const note = $('endGapNote');
    const ref = this.lastReference;
    const chosen = new Map((res.actions || []).filter((a) => a.k === 'opt').map((a) => [a.id, a.i]));
    if (!ref || !ref.referenceChoices || !chosen.size) { wrap.hidden = true; return; }
    const scen = res.scenario;
    const rows = [];
    for (const choice of ref.referenceChoices) {
      const mine = chosen.get(choice.id);
      if (mine === undefined || mine === choice.index) continue;
      const idx = Number(String(choice.id).split(':').pop());
      const ev = scen.events[idx];
      const mineLabel = ev && ev.options[mine] ? ev.options[mine].label : 'another option';
      const at = ref.scenario ? ref.scenario.startMin + choice.at : choice.at;
      rows.push(`<li><b>${fmt(at)} · ${choice.title}</b><span>You: ${mineLabel}</span><span>The careful day: ${choice.label}</span></li>`);
    }
    wrap.hidden = false;
    if (!rows.length) {
      list.innerHTML = '';
      note.textContent = 'You made the same calls the careful day made. The line still differs — the game is not one right answer.';
      return;
    }
    list.innerHTML = rows.slice(0, 5).join('');
    note.textContent = `${rows.length} decision${rows.length === 1 ? ' differs' : 's differ'} from the careful day. ${rows.length === 1 ? 'Both are' : 'All are'} legitimate choices; the debrief just shows what the careful day did.`;
  }

  /* How much of the shape survives when the two unknowns move. */
  renderUncertainty(res) {
    const wrap = $('endBandWrap');
    const btn = $('endBand');
    const note = $('endBandNote');
    const svg = $('endBandChart');
    if (!res.actions || !res.actions.length) { wrap.hidden = true; return; }
    wrap.hidden = false;
    btn.textContent = 'Show the band';
    btn.classList.remove('active');
    svg.innerHTML = '';
    note.textContent = '';
    btn.onclick = () => {
      const band = uncertaintyBand(res.scenario, res.actions);
      if (!band) { note.textContent = 'This day cannot be replayed.'; return; }
      btn.classList.add('active');
      if (this.debrief) this.debrief.band = band.band;
      drawDayChart(svg, res.series, res.scenario.duration, res.scenario.startMin, null, [], band.band);
      const widths = band.band.map((p) => p.hi - p.lo);
      const width = Math.round(widths.reduce((a, b) => a + b, 0) / widths.length);
      const maxWidth = Math.round(Math.max(...widths));
      note.textContent = `The same decisions replayed with the carb count and insulin sensitivity each off by 10–15%: four days, and the shaded band is where they land. The line moves by ${width} mg/dL on average, and up to ${maxWidth} at its widest. Inside that band the shape is your decisions; the exact number is the model.`;
    };
  }


  /* The steps a day is supposed to follow, marked from the choices made. */
  renderProtocol(res) {
    const wrap = $('endProtocolWrap');
    const list = $('endProtocol');
    const note = $('endProtocolNote');
    const steps = protocolReview(res.scenario, res.actions || []);
    if (!steps.length) { wrap.hidden = true; return; }
    wrap.hidden = false;
    list.innerHTML = steps.map((step) => {
      const verdict = step.done ? 'kept' : step.picked === null ? 'not reached' : 'skipped';
      return `<li class="${step.done ? 'good' : 'warn'}"><b>${step.label}</b><span>${verdict}</span><span class="muted">${step.done ? '' : `the protocol step was: ${step.bestLabel}`}</span></li>`;
    }).join('');
    const kept = steps.filter((s) => s.done).length;
    note.textContent = `${kept} of ${steps.length} protocol step${steps.length === 1 ? '' : 's'} ${kept === 1 ? 'was' : 'were'} kept. These are the steps this day can judge from your own decisions; nothing here is a medical instruction.`;
  }


  renderQuiz(res) {
    // a shared day is somebody else's answers, so it does not move this browser's schedule
    this.recording = !res.shared;
    const questions = pickQuestions(res.flags || {}, 3, dueTopics().map((t) => t.topic));
    $('endQuiz').hidden = !questions.length;
    if (!questions.length) return;
    this.quiz = questions;
    $('endQuizBody').innerHTML = questions.map((q, qi) => `
      <div class="quiz-q" data-q="${qi}">
        <p>${q.q}${q.recall ? ' <span class="quiz-tag">earlier day</span>' : ''}</p>
        <div class="quiz-opts">
          ${q.options.map((o, oi) => `<button class="tiny-btn quiz-opt" data-q="${qi}" data-o="${oi}">${o}</button>`).join('')}
        </div>
        <p class="quiz-why" hidden></p>
      </div>`).join('');
  }

  answerQuiz(qi, oi) {
    const q = this.quiz[qi];
    const box = $('endQuizBody').querySelector(`.quiz-q[data-q="${qi}"]`);
    const right = q.right === oi;
    box.querySelectorAll('.quiz-opt').forEach((b) => {
      const o = Number(b.dataset.o);
      b.classList.toggle('right', o === q.right);
      b.classList.toggle('wrong', o === oi && !right);
      b.disabled = true;
    });
    const why = box.querySelector('.quiz-why');
    why.hidden = false;
    why.textContent = (right ? 'Correct. ' : 'Not quite. ') + q.why;
    if (this.recording !== false) recordAnswer(q.topic, right);
  }

  openWhatIf(res, index) {
    const action = res.actions[index];
    const alts = alternativesFor(action, res.scenario, index);
    if (!alts.length) return;
    this.whatIf = { res, alts };
    $('whatIfTitle').textContent = describeAction(action, res.scenario);
    $('whatIfText').textContent = 'Pick a different choice for this moment. The rest of the day stays exactly as you played it.';
    $('whatIfResult').textContent = '';
    $('whatIfChart').innerHTML = '';
    $('whatIfOptions').innerHTML = alts.map((alt, i) => `
      <button class="option" data-alt="${i}">
        <span class="op-main"><b>${alt.label}</b></span><span class="op-arrow">›</span>
      </button>`).join('');
    open('overlayWhatIf');
  }

  runWhatIf(index) {
    const { res, alts } = this.whatIf;
    const alt = alts[index];
    const result = replayAlternative(res.scenario, res.actions, alt);
    if (!result) return;
    const delta = result.tir - res.tir;
    $('whatIfResult').textContent = `${alt.label}: ${result.tir}% in range (${delta > 0 ? '+' : ''}${delta} points), score ${result.score}. The dashed line is that alternative; the solid line is what you played.`;
    requestAnimationFrame(() => drawDayChart($('whatIfChart'), res.series, res.scenario.duration, res.scenario.startMin, result.series));
  }

  /* ==================== the middle of the day ==================== */

  /** What the player has done so far, in the shape the quiz bank understands. */
  liveFlags() {
    const s = this.game.state ? this.game.state.series : [];
    let low = 0;
    let vhigh = 0;
    for (const p of s) {
      if (p.g < 70) low += 1;
      if (p.g > 250) vhigh += 1;
    }
    return {
      stacking: this.game.stackEvents > 0,
      lateBolus: this.game.mealsEaten > 0 && this.game.preBoluses === 0,
      lows: low > 0,
      highs: vhigh > 30,
    };
  }

  /**
   * One question every third decision, at most three a day.
   *
   * The debrief quiz asks what the day taught after it is over; this asks the same
   * kind of question while the day is still happening, which is when the answer can
   * still change it.
   */
  maybeMicro(ev) {
    const game = this.game;
    if (!game.state || game.status !== 'running') return;
    if (ev && ev.kind === 'predict') return;
    this.micro.asked += 1;
    if (this.micro.asked % 3 !== 0 || this.micro.shown >= 3) return;
    const fresh = pickQuestions(this.liveFlags(), 3).find((q) => !this.micro.seen.has(q.q));
    if (!fresh) return;
    this.showMicro(fresh);
  }

  showMicro(q) {
    this.micro.q = q;
    this.micro.shown += 1;
    this.micro.seen.add(q.q);
    this.micro.resume = this.game.status === 'running';
    if (this.micro.resume) this.game.status = 'paused';
    $('microQ').textContent = q.q;
    $('microOpts').innerHTML = q.options
      .map((o, i) => `<button class="micro-opt" data-micro="${i}"><b>${i + 1}</b><span>${o}</span></button>`)
      .join('');
    $('microWhy').hidden = true;
    $('toast').hidden = true;
    $('micro').hidden = false;
    const first = $('microOpts').querySelector('button');
    if (first) first.focus({ preventScroll: true });
  }

  answerMicro(i) {
    const q = this.micro.q;
    if (!q) return;
    const right = q.right === i;
    $('microOpts').querySelectorAll('button').forEach((b, bi) => {
      b.disabled = true;
      b.classList.toggle('right', bi === q.right);
      b.classList.toggle('wrong', bi === i && !right);
    });
    const why = $('microWhy');
    why.hidden = false;
    why.textContent = (right ? 'Correct. ' : 'Not quite. ') + q.why;
    this.game.log(right ? 'good' : 'warn', `Quick check (${q.topic}): ${right ? 'right' : 'missed'}`, '🧠');
    recordAnswer(q.topic, right);
    clearTimeout(this.micro.timer);
    this.micro.timer = setTimeout(() => this.closeMicro(), 2800);
  }

  closeMicro() {
    clearTimeout(this.micro.timer);
    $('micro').hidden = true;
    if (this.micro.resume && this.game.status === 'paused') this.game.status = 'running';
    this.micro.resume = false;
    this.acc = 0;
  }

  /* ==================== debrief: the three moments ==================== */

  renderMoments(res) {
    const s = res.series || [];
    if (s.length < 2) { $('endMoments').hidden = true; return; }
    let lowP = s[0];
    let highP = s[0];
    for (const p of s) {
      if (p.g < lowP.g) lowP = p;
      if (p.g > highP.g) highP = p;
    }
    // the longest unbroken stretch outside 70–180, which is what the eye forgets
    let run = null;
    let worst = null;
    for (const p of s) {
      const out = p.g < 70 || p.g > 180;
      if (out) { if (run) run.to = p.t; else run = { from: p.t, to: p.t }; }
      else {
        if (run && (!worst || run.to - run.from > worst.to - worst.from)) worst = run;
        run = null;
      }
    }
    if (run && (!worst || run.to - run.from > worst.to - worst.from)) worst = run;

    const nearest = (t) => (res.actions || []).reduce((best, a) => (
      !best || Math.abs(a.t - t) < Math.abs(best.t - t) ? a : best
    ), null);

    const items = [
      { label: 'Lowest point', t: lowP.t, value: `${Math.round(lowP.g)} mg/dL`, kind: lowP.g < 70 ? 'bad' : 'good' },
      { label: 'Highest point', t: highP.t, value: `${Math.round(highP.g)} mg/dL`, kind: highP.g > 180 ? 'warn' : 'good' },
      worst ? { label: 'Longest stretch out of range', t: worst.from, value: `${worst.to - worst.from} min`, kind: 'warn' } : null,
    ].filter(Boolean);

    $('endMoments').hidden = false;
    $('endMomentList').innerHTML = items.map((m) => {
      const a = nearest(m.t);
      const what = a ? describeAction(a, res.scenario) : 'nothing — the line moved on its own';
      return `<li class="${m.kind}">
        <span class="em-time">${fmt(res.scenario.startMin + m.t)}</span>
        <span class="em-main">${m.label}: <b>${m.value}</b></span>
        <span class="em-what">Closest decision: ${what}</span>
      </li>`;
    }).join('');
  }

  /* ==================== polish ==================== */

  /** A short physical answer to a dose: a ring on the chart, a tick in the hand. */
  flash(kind) {
    const host = $('chartHost');
    if (host) {
      const cls = kind === 'carb' ? 'pulse-carb' : 'pulse-ins';
      host.classList.remove('pulse-carb', 'pulse-ins');
      void host.offsetWidth;
      host.classList.add(cls);
      clearTimeout(this.flashTimer);
      this.flashTimer = setTimeout(() => host.classList.remove(cls), 650);
    }
    try { navigator.vibrate?.(12); } catch { /* no haptics on this device */ }
  }

  showToast(text, undoable) {
    const el = $('toast');
    $('toastText').textContent = text;
    $('toastUndo').hidden = !undoable;
    el.hidden = false;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { el.hidden = true; }, undoable ? 6500 : 3200);
  }

  /** The last seven days, as a strip of bars, on the screen where a day is chosen. */
  renderProgress() {
    const el = $('selectProgress');
    if (!el) return;
    const days = loadDays().slice(-7);
    if (!days.length) { el.hidden = true; return; }
    const tirs = days.map((d) => {
      const n = d.g.length || 1;
      return Math.round((d.g.filter((g) => g >= 70 && g <= 180).length / n) * 100);
    });
    const avg = Math.round(tirs.reduce((a, b) => a + b, 0) / tirs.length);
    el.hidden = false;
    el.innerHTML = `
      <span class="progress-label">Your last ${tirs.length} day${tirs.length > 1 ? 's' : ''} · <b>${avg}%</b> in range</span>
      <span class="progress-bars" aria-hidden="true">${tirs.map((t) => `<i style="height:${Math.max(8, Math.min(100, t))}%" title="${t}% in range"></i>`).join('')}</span>`;
  }

  /** A half-played day, offered rather than silently discarded. */
  offerResume() {
    const box = $('resume');
    if (!box) return;
    const saved = loadDayProgress();
    const sc = saved ? SCENARIOS.find((s) => s.id === saved.id) : null;
    if (!saved || !sc || this.game.state) { box.hidden = true; return; }
    this.saved = saved;
    const pct = Math.round((saved.t / sc.duration) * 100);
    $('resumeText').textContent = `A day is already in progress: ${sc.title}, paused at ${fmt(sc.startMin + saved.t)} — ${pct}% of the way through.`;
    box.hidden = false;
  }

  /* ==================== frame ==================== */

  /** One sentence for the live region — the same thing the eyes get. */
  say(text) {
    const status = $('srStatus');
    if (status && text) status.textContent = text;
  }

  render() {
    const game = this.game;
    const st = game.state;
    if (!st || !game.scenario) return;

    // the frame loop calls this sixty times a second, but the day only moves
    // in whole minutes: one repaint per minute is enough
    const lastLog = game.logs[game.logs.length - 1];
    const key = `${game.scenario.id}|${st.t}|${game.status}|${game.logs.length}|${lastLog ? lastLog.t + lastLog.text : ''}`;
    if (key === this.lastRenderKey) return;
    this.lastRenderKey = key;

    const sc = game.scenario;
    const clockMin = (sc.startMin + st.t) % 1440;

    $('clock').textContent = fmt(clockMin);
    $('phase').textContent = phaseOf(clockMin);
    $('daybarFill').style.width = `${(st.t / sc.duration) * 100}%`;
    $('scenName').textContent = `${sc.icon} ${sc.title}`;
    $('scenSub').textContent = `${sc.rapid === 'fiasp' ? 'Ultra-rapid' : 'Rapid'} analogue · ${sc.basalMode === 'pump' ? 'pump' : 'long-acting'}`;

    const score = game.score();
    const scoreEl = $('score');
    scoreEl.textContent = score;
    scoreEl.className = 'score' + (score >= 70 ? '' : score >= 45 ? ' mid' : ' low');

    // CGM
    const gs = glucoseState(st.g);
    const gColor = gs.key === 'range' ? 'var(--mint)' : gs.key === 'high' ? 'var(--amber)' : 'var(--red)';
    const gEl = $('gValue');
    gEl.textContent = Math.round(st.g);
    gEl.style.color = gColor;

    const series = st.series;
    const ref = series[Math.max(0, series.length - 16)];
    const rate = (st.g - ref.g) / Math.max(1, st.t - ref.t);
    const tr = trendInfo(rate);
    $('trendArrow').textContent = tr.arrow;
    const chip = $('stateChip');
    chip.textContent = gs.label;
    chip.className = 'state-chip ' + gs.cls;
    $('cgmTime').textContent = `${fmt(clockMin)} · ${tr.label}`;
    $('chart').setAttribute('aria-label', `Glucose chart at ${fmt(clockMin)}: ${Math.round(st.g)} mg/dL and ${tr.label.toLowerCase()}`);
    $('rbDot').style.left = `${Math.max(0, Math.min(100, ((st.g - 40) / 260) * 100))}%`;
    $('rbDot').style.background = gColor;

    // no sensor: the number on screen is the last check, not the current value
    if (this.blind) {
      const readings = readingsAt(st.series, this.blindChecks || checkTimes(sc.duration));
      const known = lastReading(readings, st.t);
      const blind = glucoseState(known ? known.g : st.g);
      gEl.textContent = known ? Math.round(known.g) : '—';
      gEl.style.color = known ? (blind.key === 'range' ? 'var(--mint)' : blind.key === 'high' ? 'var(--amber)' : 'var(--red)') : 'var(--muted)';
      $('trendArrow').textContent = '·';
      chip.textContent = known ? 'Fingerstick' : 'No reading yet';
      chip.className = 'state-chip';
      $('cgmTime').textContent = known ? `last check ${fmt(sc.startMin + known.t)}` : 'next check soon';
      $('chart').setAttribute('aria-label', known
        ? `Fingerstick mode. Last check at ${fmt(sc.startMin + known.t)}: ${Math.round(known.g)} mg/dL. The line between checks is not shown.`
        : 'Fingerstick mode. No reading yet.');
      $('rbDot').style.opacity = known ? '' : '0';
      if (known && known.t !== this.lastBlindCheck) {
        this.lastBlindCheck = known.t;
        this.say(`Check at ${fmt(sc.startMin + known.t)}: ${Math.round(known.g)} mg/dL.`);
      }
    } else {
      $('rbDot').style.opacity = '';
    }

    // IOB / COB
    const iobV = iob(st);
    const cobV = cob(st);
    $('iobValue').innerHTML = `${iobV.toFixed(1)} <small>U</small>`;
    $('cobValue').innerHTML = `${Math.round(cobV)} <small>g</small>`;

    const actIns = insulinActivity(st);
    const actCarb = carbRate(st);
    // fixed references: 3 U/h of insulin action and 60 g/h of absorption fill the bar
    $('insActLabel').textContent = `${(actIns * 60).toFixed(1)} U/h`;
    $('carbActLabel').textContent = `${(actCarb * 60).toFixed(0)} g/h`;
    $('insActBar').style.width = `${Math.min(100, ((actIns * 60) / 3) * 100)}%`;
    $('carbActBar').style.width = `${Math.min(100, ((actCarb * 60) / 60) * 100)}%`;

    // basal
    const pump = sc.basalMode === 'pump';
    if (pump) {
      const temp = st.tempBasal && st.t < st.tempBasal.until ? st.tempBasal : null;
      const eff = sc.profile.basalRate * (temp ? temp.percent / 100 : 1);
      $('basalValue').textContent = `${eff.toFixed(2)} U/h`;
      const tag = $('tempBasalTag');
      tag.hidden = !temp;
      if (temp) tag.textContent = `${temp.percent}% · ${Math.max(0, Math.round((temp.until - st.t) / 6) / 10)} h`;
      $('basalBtnSub').textContent = 'Temporary rate';
    } else {
      $('basalValue').textContent = `Glargine ${Math.round(sc.profile.basalRate * 24)} U`;
      $('tempBasalTag').hidden = true;
      $('basalBtnSub').textContent = 'Long-acting';
    }

    // active doses
    const doses = st.doses
      .filter((d) => INSULINS[d.type] && INSULINS[d.type].kind === 'rapid' && fractionUsed(INSULINS[d.type], st.t - d.t0) < 0.97)
      .slice(-3)
      .reverse();
    const doseKey = doses.map((d) => `${d.t0}:${d.units}`).join('|');
    if (doseKey !== this.lastDoseKey) {
      this.lastDoseKey = doseKey;
      $('doseList').innerHTML = doses.map((d) => {
        const ins = INSULINS[d.type];
        const used = fractionUsed(ins, st.t - d.t0);
        const left = Math.round((1 - used) * ins.duration);
        return `<div class="dose-item">
          <span class="dt">${fmt(sc.startMin + d.t0)}</span>
          <span class="du">${d.units} U</span>
          <span class="dbar"><i style="width:${((1 - used) * 100).toFixed(0)}%"></i></span>
          <span class="dt">${left} min</span>
        </div>`;
      }).join('');
    }

    // effect chips
    const active = st.effects.filter((e) => st.t >= e.from && st.t < e.to);
    // ketones get a chip of their own, but only once they are worth reading
    const ket = st.ketones || 0;
    const ketShown = ket >= 0.3;
    const chipKey = active.map((e) => e.label + e.type).join('|')
      + (pump && st.tempBasal && st.t < st.tempBasal.until ? '|temp' : '')
      + (ketShown ? `|k${Math.round(ket * 5)}` : '');
    if (chipKey !== this.lastChipKey) {
      this.lastChipKey = chipKey;
      const items = active.map((e) => {
        const kind = e.type === 'exercise' ? 'good' : e.type === 'sens' ? 'bad' : 'warn';
        return `<span class="chip ${kind}"><i></i>${e.label || e.type}</span>`;
      });
      if (pump && st.tempBasal && st.t < st.tempBasal.until) {
        items.push(`<span class="chip"><i></i>Temporary basal ${st.tempBasal.percent}%</span>`);
      }
      if (ketShown) {
        const bad = ket >= 1.5;
        items.push(`<span class="chip ${bad ? 'danger' : 'warn'}" title="Blood ketones"><i></i>Ketones ${ket.toFixed(1)} mmol/L${bad ? ' — not a wait' : ''}</span>`);
      }
      $('chips').innerHTML = items.join('');
    }

    // timeline
    if (game.logs.length !== this.lastLogCount) {
      this.lastLogCount = game.logs.length;
      const list = $('log');
      list.innerHTML = game.logs.slice(-40).reverse().map((l) => `
        <li class="${l.type}">
          <span class="lt">${fmt(sc.startMin + l.t)}</span>
          <span class="msg">${l.icon ? l.icon + ' ' : ''}${l.text}</span>
        </li>`).join('');
      $('logCount').textContent = game.logs.length;
    }

    // chart
    const now = performance.now();
    if (now - this.lastChart > 100) {
      this.lastChart = now;
      this.chart.setScenario(sc, game.profile);
      this.chart.lastState = st;
      this.chart.lastPrediction = game.prediction;
      this.chart.decisionForecast = game.decisionForecast;
      this.chart.ghost = this.ghost;
      this.chart.render();

      // say which forecast is on screen, in the legend and in the chart's label
      const shown = this.chart.activeForecast();
      const frozen = shown?.kind === 'frozen';
      const legend = $('predLegend');
      legend.classList.toggle('frozen', frozen);
      legend.lastElementChild.textContent = frozen
        ? `Forecast from ${fmt(sc.startMin + shown.at)}`
        : 'Forecast · next 4 h';

      let inR = 0;
      let sum = 0;
      for (const p of series) {
        if (p.g >= 70 && p.g <= 180) inR += 1;
        sum += p.g;
      }
      const tir = Math.round((inR / series.length) * 100);
      const avg = Math.round(sum / series.length);
      if (this.textMode) this.renderText(series, clockMin, tr, iobV, cobV);
      $('chartFoot').innerHTML = `
        <span>In range <b>${tir}%</b></span><span class="foot-sep"></span>
        <span>Average <b>${avg}</b> mg/dL</span><span class="foot-sep"></span>
        <span>Active insulin <b>${iobV.toFixed(1)} U</b></span><span class="foot-sep"></span>
        <span>Absorption <b>${(actCarb * 60).toFixed(1)} g/h</b></span>`;
    }

    // the day is kept every half hour of its own time, not of the player's
    if (st.t - (this.lastSaveAt ?? 0) >= 30) {
      this.lastSaveAt = st.t;
      saveDayProgress(game);
    }

    // A polite summary every five simulated minutes: enough to follow the day
    // with a screen reader, not so often that it talks over the player.
    if (!this.blind && st.t - (this.lastSpoken ?? -99) >= 5) {
      this.lastSpoken = st.t;
      const status = $('srStatus');
      if (status) {
        status.textContent = `${fmt(clockMin)}. ${Math.round(st.g)} mg/dL, ${tr.label.toLowerCase()}. `
          + `${iobV.toFixed(1)} units of insulin on board, ${Math.round(cobV)} grams of carbs. Score ${score}.`;
      }
    }
  }
}
