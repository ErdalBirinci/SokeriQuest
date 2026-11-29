/* ============================================================
   chart.js — SVG glucose chart + bolus curve
   ============================================================ */

import { INSULINS, RANGE, activityOf } from './model.js';
import { readingsAt } from './blind.js';

const Y_MIN = 40;
const Y_MAX = 320;

const COLORS = {
  mint: '#3ee0b0',
  mintSoft: 'rgba(62,224,176,0.18)',
  amber: '#ffb454',
  violet: '#9b8cff',
  red: '#ff5f6d',
  grid: 'rgba(255,255,255,0.055)',
  axis: '#8496ad',
  ink: '#e9eff8',
};

const fmt = (min) => {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

export class GlucoseChart {
  constructor(svg, tip) {
    this.svg = svg;
    this.tip = tip;
    this.hoverT = null;
    this.layers = { carb: true, ins: true };
    this.lastState = null;
    this.lastPrediction = [];
    this.ghost = null;
    this.decisionForecast = null;
    this.scenario = null;
    this.profile = null;
    // fingerstick mode: the line is not drawn, only the checks
    this.blind = false;
    this.checkTimes = [];
    this.onScrub = null;
    this._bind();
  }

  _bind() {
    const at = (ev) => {
      if (!this.lastState) return null;
      const g = this.geom;
      if (!g) return null;
      const rect = this.svg.getBoundingClientRect();
      const x = ev.clientX - rect.left;
      const t = Math.round(((x - g.left) / g.plotW) * this.scenario.duration);
      return { x, t: Math.max(0, Math.min(this.state.now, t)) };
    };
    const show = (ev) => {
      const p = at(ev);
      if (!p) return;
      this.hoverT = p.t;
      this._drawTip(p.x);
      this.render();
    };
    const hide = () => {
      this.dragging = false;
      this.hoverT = null;
      this.tip.hidden = true;
      this.render();
    };

    // One path for mouse, pen and finger. A phone has no mousemove, and scrubbing
    // the line is how you read a day you were not watching.
    this.svg.addEventListener('pointerdown', (ev) => {
      this.dragging = true;
      this.svg.setPointerCapture?.(ev.pointerId);
      show(ev);
    });
    this.svg.addEventListener('pointermove', (ev) => {
      if (ev.pointerType === 'touch' && !this.dragging) return;
      show(ev);
    });
    this.svg.addEventListener('pointerup', () => { this.dragging = false; });
    this.svg.addEventListener('pointercancel', hide);
    this.svg.addEventListener('pointerleave', () => { if (!this.dragging) hide(); });
    this.svg.addEventListener('blur', hide);

    // The same reading without a pointer: focus the chart, then step through time.
    this.svg.addEventListener('keydown', (ev) => {
      if (!this.lastState) return;
      const step = ev.shiftKey ? 30 : 5;
      if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
        ev.preventDefault();
        const base = this.hoverT ?? this.state.now;
        this.hoverT = Math.max(0, Math.min(this.state.now, base + (ev.key === 'ArrowRight' ? step : -step)));
        this.tip.hidden = false;
        this._drawTip(null);
        this.render();
        this.onScrub?.(this.hoverT);
      } else if (ev.key === 'Escape') {
        hide();
      }
    });

    this._onResize = () => this.render();
    window.addEventListener('resize', this._onResize);
  }

  setScenario(scenario, profile) {
    this.scenario = scenario;
    this.profile = profile;
  }

  setLayers(layers) {
    this.layers = { ...this.layers, ...layers };
  }

  setBlind(on, times = []) {
    this.blind = Boolean(on);
    this.checkTimes = times;
    this.hoverT = null;
    this.tip.hidden = true;
    this.render();
  }

  render() {
    if (!this.scenario || !this.lastState) return;
    const host = this.svg.parentElement;
    const w = Math.max(320, host.clientWidth);
    const h = Math.max(200, host.clientHeight);
    const left = 42;
    const right = 14;
    const top = 18;
    const bottom = 30;
    const plotW = w - left - right;
    const plotH = h - top - bottom;

    const state = this.lastState;
    const now = state.t;
    const dur = this.scenario.duration;
    const X = (t) => left + (t / dur) * plotW;
    const Y = (v) => top + plotH - ((Math.min(Y_MAX, Math.max(Y_MIN, v)) - Y_MIN) / (Y_MAX - Y_MIN)) * plotH;

    this.geom = { left, top, plotW, plotH, w, h };
    this.state = { now };

    const parts = [];
    parts.push(`<defs>
      <linearGradient id="gArea" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${COLORS.mint}" stop-opacity="0.22"/>
        <stop offset="100%" stop-color="${COLORS.mint}" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="gLine" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#2fd3a6"/>
        <stop offset="100%" stop-color="#5df0c4"/>
      </linearGradient>
    </defs>`);

    // target bands
    parts.push(`<rect x="${left}" y="${Y(RANGE.high)}" width="${plotW}" height="${Math.max(0, Y(RANGE.low) - Y(RANGE.high))}" fill="rgba(62,224,176,0.07)"/>`);
    parts.push(`<rect x="${left}" y="${Y(RANGE.severe)}" width="${plotW}" height="${Math.max(0, Y(Y_MIN) - Y(RANGE.severe))}" fill="rgba(255,95,109,0.06)"/>`);
    parts.push(`<rect x="${left}" y="${top}" width="${plotW}" height="${Math.max(0, Y(RANGE.veryHigh) - top)}" fill="rgba(255,180,84,0.05)"/>`);

    // grid and axes
    const ticks = [
      [40, '40'], [70, '70'], [120, '120'], [180, '180'], [250, '250'], [300, '300'],
    ];
    for (const [v, lab] of ticks) {
      const y = Y(v);
      const edge = v === RANGE.low || v === RANGE.high;
      parts.push(`<line x1="${left}" y1="${y}" x2="${left + plotW}" y2="${y}" stroke="${edge ? 'rgba(255,255,255,0.16)' : COLORS.grid}" stroke-width="1" ${edge ? 'stroke-dasharray="3 5"' : ''}/>`);
      parts.push(`<text x="${left - 8}" y="${y + 3.5}" text-anchor="end" font-family="ui-monospace,monospace" font-size="9.5" fill="${edge ? '#96a7bd' : COLORS.axis}">${lab}</text>`);
    }

    const hours = 6;
    for (let i = 0; i <= hours; i++) {
      const t = (dur / hours) * i;
      const x = X(t);
      parts.push(`<line x1="${x}" y1="${top}" x2="${x}" y2="${top + plotH}" stroke="${COLORS.grid}"/>`);
      parts.push(`<text x="${x}" y="${top + plotH + 17}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9.5" fill="${COLORS.axis}">${fmt((this.scenario.startMin + t) % 1440)}</text>`);
    }

    // carb absorption area
    const series = state.series;
    if (this.layers.carb) {
      const maxCarb = Math.max(0.6, ...series.map((p) => p.carb));
      const carbH = plotH * 0.32;
      let area = '';
      for (let i = 0; i < series.length; i++) {
        const p = series[i];
        const x = X(p.t);
        const y = top + plotH - (Math.min(1, p.carb / maxCarb) * carbH);
        area += i === 0 ? `M${x.toFixed(1)},${y.toFixed(1)}` : `L${x.toFixed(1)},${y.toFixed(1)}`;
      }
      if (series.length > 1) {
        area += `L${X(series[series.length - 1].t)},${top + plotH}L${X(series[0].t)},${top + plotH}Z`;
        parts.push(`<path d="${area}" fill="rgba(255,180,84,0.13)" stroke="rgba(255,180,84,0.45)" stroke-width="1.2"/>`);
      }
    }

    // insulin action
    if (this.layers.ins) {
      const maxIns = Math.max(0.02, ...series.map((p) => p.ins));
      const insH = plotH * 0.26;
      let d = '';
      for (let i = 0; i < series.length; i++) {
        const p = series[i];
        const x = X(p.t);
        const y = top + plotH - (Math.min(1, p.ins / maxIns) * insH);
        d += i === 0 ? `M${x.toFixed(1)},${y.toFixed(1)}` : `L${x.toFixed(1)},${y.toFixed(1)}`;
      }
      if (series.length > 1) parts.push(`<path d="${d}" fill="none" stroke="rgba(155,140,255,0.65)" stroke-width="1.3"/>`);
    }

    // the same day, played carefully: a target the player can steer by, not a scold
    if (!this.blind && this.ghost && this.ghost.length > 1) {
      let gd = '';
      for (const p of this.ghost) {
        if (p.t > now) break;
        gd += `${gd ? 'L' : 'M'}${X(p.t).toFixed(1)},${Y(p.g).toFixed(1)}`;
      }
      if (gd.includes('L')) {
        parts.push(`<path d="${gd}" fill="none" stroke="#9b8cff" stroke-width="1.1" stroke-dasharray="4 4" opacity="0.75" stroke-linejoin="round"/>`);
      }
    }

    // ONE forecast at a time. Two dashed lines meant two guesses with no way to
    // tell which was which; the frozen promise outranks the rolling one while it
    // is still being settled, and each carries its own label.
    const forecast = this.activeForecast();
    if (!this.blind && forecast) {
      const frozen = forecast.kind === 'frozen';
      let fd = '';
      for (const p of forecast.points) {
        fd += `${fd ? 'L' : 'M'}${X(p.t).toFixed(1)},${Y(p.g).toFixed(1)}`;
      }
      const end = forecast.points[forecast.points.length - 1];
      const stroke = frozen ? 'rgba(255,180,84,0.9)' : 'rgba(233,239,248,0.5)';
      parts.push(`<path data-layer="forecast-${frozen ? 'frozen' : 'live'}" d="${fd}" fill="none" stroke="${stroke}" stroke-width="${frozen ? 1.6 : 1.4}" stroke-dasharray="${frozen ? '2 4' : '5 5'}" stroke-linecap="round"/>`);
      const label = frozen
        ? `${fmt(this.scenario.startMin + forecast.at)} · ${Math.round(end.g)}`
        : '+4 h';
      parts.push(`<text data-layer="forecast-label" x="${(X(end.t) - 4).toFixed(1)}" y="${(Y(end.g) + (frozen ? -6 : 14)).toFixed(1)}" text-anchor="end" font-family="ui-monospace,monospace" font-size="9.5" fill="${frozen ? 'rgba(255,180,84,0.95)' : 'rgba(233,239,248,0.6)'}">${label}</text>`);
    }

    // glucose line, coloured by zone
    if (!this.blind && series.length > 1) {
      let areaD = `M${X(series[0].t).toFixed(1)},${Y(series[0].g).toFixed(1)}`;
      for (const p of series) areaD += ` L${X(p.t).toFixed(1)},${Y(p.g).toFixed(1)}`;
      areaD += ` L${X(series[series.length - 1].t).toFixed(1)},${top + plotH} L${X(series[0].t).toFixed(1)},${top + plotH} Z`;
      parts.push(`<path d="${areaD}" fill="url(#gArea)"/>`);

      const zoneOf = (v) => (v < 54 ? 'sev' : v < 70 ? 'low' : v > 250 ? 'vhigh' : v > 180 ? 'high' : 'ok');
      const zoneColor = { sev: COLORS.red, low: COLORS.red, ok: 'url(#gLine)', high: COLORS.amber, vhigh: COLORS.red };
      let seg = null;
      const segs = [];
      for (let i = 0; i < series.length; i++) {
        const p = series[i];
        const z = zoneOf(p.g);
        if (!seg || seg.z !== z) {
          if (seg && i > 0) segs.push({ z: seg.z, pts: [series[i - 1], p] });
          seg = { z, pts: i === 0 ? [p] : [] };
          segs.push(seg);
        }
        seg.pts.push(p);
      }
      for (const s of segs) {
        if (s.pts.length < 2) continue;
        let d = '';
        s.pts.forEach((p, i) => {
          d += `${i === 0 ? 'M' : 'L'}${X(p.t).toFixed(1)},${Y(p.g).toFixed(1)}`;
        });
        parts.push(`<path d="${d}" fill="none" stroke="${zoneColor[s.z]}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`);
      }
    }

    // no sensor: five checks, and nothing between them
    if (this.blind) {
      const readings = readingsAt(state.series, this.checkTimes);
      for (const r of readings) {
        if (r.t > now) continue;
        const x = X(r.t).toFixed(1);
        parts.push(`<line x1="${x}" y1="${top}" x2="${x}" y2="${top + plotH}" stroke="rgba(233,239,248,0.12)" stroke-dasharray="2 5"/>`);
        parts.push(`<circle cx="${x}" cy="${Y(r.g).toFixed(1)}" r="3.4" fill="${COLORS.mint}" stroke="#0b1220" stroke-width="1.2"/>`);
        parts.push(`<text x="${x}" y="${(Y(r.g) - 7).toFixed(1)}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="9.5" fill="#dfe7f1">${Math.round(r.g)}</text>`);
      }
      const next = readings.find((r) => r.t > now);
      if (next) {
        const nx = X(next.t).toFixed(1);
        parts.push(`<text x="${nx}" y="${top + 10}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="8.5" fill="#8496ad">${fmt(this.scenario.startMin + next.t)}</text>`);
      }
    }

    // meal markers
    for (const m of state.meals) {
      if (m.t0 > now + 1) continue;
      const x = X(m.t0);
      parts.push(`<g opacity="0.95"><path d="M${x - 4.5},${top + plotH + 3} L${x + 4.5},${top + plotH + 3} L${x},${top + plotH - 3} Z" fill="rgba(255,180,84,0.85)"/></g>`);
      if (m.emoji) {
        parts.push(`<text x="${x}" y="${top + plotH - 7}" text-anchor="middle" font-size="10">${m.emoji}</text>`);
      }
    }

    // dose markers
    for (const d of state.doses) {
      if (d.t0 > now + 1 || d.t0 < 0) continue;
      const x = X(d.t0);
      const s = Math.min(5.5, 2.6 + Math.sqrt(d.units) * 0.7);
      parts.push(`<path d="M${x},${top - s - 2} L${x + s},${top - 2} L${x},${top + s - 2} L${x - s},${top - 2} Z" fill="rgba(155,140,255,0.9)"/>`);
    }

    // now
    const xn = X(now);
    parts.push(`<line x1="${xn}" y1="${top}" x2="${xn}" y2="${top + plotH}" stroke="rgba(255,255,255,0.16)" stroke-width="1"/>`);
    const gy = Y(state.g);
    const gcol = state.g < 70 ? COLORS.red : state.g > 180 ? COLORS.amber : COLORS.mint;
    parts.push(`<circle cx="${xn}" cy="${gy}" r="9" fill="${gcol}" opacity="0.16"/>`);
    parts.push(`<circle cx="${xn}" cy="${gy}" r="4.2" fill="${gcol}" stroke="#06101a" stroke-width="2"/>`);
    parts.push(`<text x="${xn}" y="${gy - 14}" text-anchor="middle" font-family="ui-monospace,monospace" font-size="11.5" font-weight="600" fill="${gcol}">${Math.round(state.g)}</text>`);

    // hover crosshair
    if (this.hoverT != null) {
      const x = X(this.hoverT);
      parts.push(`<line x1="${x}" y1="${top}" x2="${x}" y2="${top + plotH}" stroke="rgba(255,255,255,0.35)" stroke-width="1" stroke-dasharray="2 3"/>`);
    }

    this.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    this.svg.innerHTML = parts.join('');
    this.svg.setAttribute('aria-label', this.blind ? 'Fingerstick mode: five checks a day, and nothing between them.' : this.summary());

    if (this.hoverT != null) this._drawTip(null);
  }

  /**
   * The forecast the chart is showing, and why.
   *
   * Frozen = the promise made at the last decision, drawn until it has been settled
   * (the comparison lands ninety minutes later, so it stays a little longer).
   * Live = where the current line is heading over the next four hours.
   */
  activeForecast() {
    const df = this.decisionForecast;
    if (df && df.points && df.points.length > 1 && this.lastState && this.lastState.t <= df.t + 120) {
      return { kind: 'frozen', points: df.points, at: df.t };
    }
    if (this.lastPrediction && this.lastPrediction.length > 1) {
      return { kind: 'live', points: this.lastPrediction };
    }
    return null;
  }

  /** The line as one sentence, for anyone who cannot see it. */
  summary() {
    const st = this.lastState;
    if (!st) return 'Glucose chart';
    const s = st.series;
    const back = s[Math.max(0, s.length - 16)];
    const rate = (st.g - back.g) / Math.max(1, st.t - back.t);
    const trend = rate < -0.6 ? 'falling quickly' : rate < -0.15 ? 'falling'
      : rate > 0.6 ? 'rising quickly' : rate > 0.15 ? 'rising' : 'steady';
    const zone = st.g < 70 ? 'below the target range' : st.g > 180 ? 'above the target range' : 'in range';
    const f = this.activeForecast();
    const forecast = f
      ? f.kind === 'frozen'
        ? ` The dashed line is the forecast made at ${fmt(this.scenario.startMin + f.at)}.`
        : ' The dashed line is the forecast for the next four hours.'
      : '';
    return `Glucose chart at ${fmt(this.scenario.startMin + st.t)}: ${Math.round(st.g)} mg/dL, ${trend}, ${zone}.${forecast} Target range 70 to 180. Arrow keys read the line.`;
  }

  _drawTip(clientX) {
    if (this.hoverT == null || !this.lastState) return;
    const g = this.geom;
    if (!g) return;
    const x = clientX != null ? clientX : g.left + (this.hoverT / this.scenario.duration) * g.plotW;
    const t = this.hoverT;
    const s = this.lastState.series;
    let near = s[0];
    for (const p of s) if (Math.abs(p.t - t) < Math.abs(near.t - t)) near = p;
    const events = [];
    for (const m of this.lastState.meals) if (Math.abs(m.t0 - near.t) <= 4) events.push(`${m.emoji || '🍽'} ${m.name}`);
    for (const d of this.lastState.doses) if (Math.abs(d.t0 - near.t) <= 4) events.push(`💉 ${d.units} U`);
    this.tip.innerHTML = `<div class="tt-time">${fmt(this.scenario.startMin + near.t)}</div>
      <b>${Math.round(near.g)}</b> mg/dL
      ${events.length ? `<div class="tt-time" style="margin-top:2px">${events.slice(0, 2).join(' · ')}</div>` : ''}`;
    this.tip.hidden = false;
    this.tip.style.left = `${Math.min(g.w - 60, Math.max(60, x))}px`;
    const rect = this.svg.getBoundingClientRect();
    const gy = rect.height - ((near.g - Y_MIN) / (Y_MAX - Y_MIN)) * g.plotH - 30;
    this.tip.style.top = `${Math.max(46, gy)}px`;
  }
}

/** Small action curve shown in the bolus picker. */
export function drawBolusCurve(canvas, ins, units) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth || 420;
  const h = 118;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const padL = 6;
  const padB = 20;
  const plotH = h - padB - 8;
  const end = ins.kind === 'basal' ? ins.duration : ins.duration * 1.35;
  const maxA = Math.max(...Array.from({ length: 120 }, (_, i) => activityOf(ins, (i / 119) * end)));
  const X = (t) => padL + (t / end) * (w - 12);
  const Y = (a) => 8 + plotH - (a / maxA) * plotH * 0.92;

  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const y = 8 + (plotH / 4) * i;
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - 6, y); ctx.stroke();
  }

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(155,140,255,0.42)');
  grad.addColorStop(1, 'rgba(155,140,255,0)');

  ctx.beginPath();
  ctx.moveTo(X(0), Y(0));
  for (let i = 1; i <= 160; i++) {
    const t = (i / 160) * end;
    ctx.lineTo(X(t), Y(activityOf(ins, t) * units));
  }
  ctx.lineTo(X(end), Y(0));
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(X(0), Y(0));
  for (let i = 1; i <= 160; i++) {
    const t = (i / 160) * end;
    ctx.lineTo(X(t), Y(activityOf(ins, t) * units));
  }
  ctx.strokeStyle = ins.color;
  ctx.lineWidth = 2;
  ctx.stroke();

  // peak marker
  const peak = ins.kind === 'basal' ? null : ins.peak;
  ctx.font = '9.5px ui-monospace, monospace';
  ctx.textAlign = 'center';
  if (peak && peak < end) {
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(X(peak), 8);
    ctx.lineTo(X(peak), 8 + plotH);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#b7aaff';
    ctx.fillText(`peak ${peak} min`, Math.min(w - 40, Math.max(50, X(peak))), h - 6);
  } else {
    ctx.fillStyle = '#8fb8e6';
    ctx.fillText('flat profile', w / 2, h - 6);
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillText('0', padL, h - 6);
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(end)} min`, w - 6, h - 6);
}

/** End-of-day summary chart. */
export function drawDayChart(svg, series, duration, startMin, ghost = null, extra = [], envelope = null) {
  if (!svg) return;
  const w = svg.clientWidth || 640;
  const h = svg.clientHeight || 110;
  const left = 32, right = 34, top = 8, bottom = 16;
  const plotW = w - left - right;
  const plotH = h - top - bottom;
  const lo = 50;
  const hi = 260;
  const X = (t) => left + (t / duration) * plotW;
  const Y = (v) => top + plotH - ((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo)) * plotH;

  const parts = [];
  parts.push(`<rect x="${left}" y="${Y(180)}" width="${plotW}" height="${Y(70) - Y(180)}" fill="rgba(62,224,176,0.06)"/>`);
  for (const v of [70, 180]) {
    parts.push(`<line x1="${left}" y1="${Y(v)}" x2="${left + plotW}" y2="${Y(v)}" stroke="rgba(255,255,255,0.1)" stroke-dasharray="2 4"/>`);
  }
  // the envelope of the same day under the model's own uncertainty
  if (envelope && envelope.length) {
    let up = '';
    envelope.forEach((p, i) => { up += `${i === 0 ? 'M' : 'L'}${X(p.t).toFixed(1)},${Y(p.hi).toFixed(1)}`; });
    const down = envelope.slice().reverse().map((p) => `L${X(p.t).toFixed(1)},${Y(p.lo).toFixed(1)}`).join('');
    parts.push(`<path d="${up}${down}Z" fill="rgba(155,140,255,0.14)" stroke="none"/>`);
  }
  if (ghost && ghost.length) {
    let gd = '';
    ghost.forEach((p, i) => { gd += `${i === 0 ? 'M' : 'L'}${X(p.t).toFixed(1)},${Y(p.g).toFixed(1)}`; });
    parts.push(`<path d="${gd}" fill="none" stroke="#9b8cff" stroke-width="1.2" stroke-dasharray="4 4" opacity="0.85" stroke-linejoin="round"/>`);
  }
  // alternates: the same decisions on a different body, drawn behind the day
  for (const line of extra) {
    if (!line.series || !line.series.length) continue;
    let ed = '';
    line.series.forEach((p, i) => { ed += `${i === 0 ? 'M' : 'L'}${X(p.t).toFixed(1)},${Y(p.g).toFixed(1)}`; });
    parts.push(`<path d="${ed}" fill="none" stroke="${line.color || '#7fd4ff'}" stroke-width="1.1" opacity="0.8" stroke-linejoin="round"/>`);
  }
  let d = '';
  series.forEach((p, i) => { d += `${i === 0 ? 'M' : 'L'}${X(p.t).toFixed(1)},${Y(p.g).toFixed(1)}`; });
  parts.push(`<path d="${d}" fill="none" stroke="#3ee0b0" stroke-width="1.6" stroke-linejoin="round"/>`);

  // shapes mark where the line leaves each band, so the day reads without colour
  let band = 'range';
  for (const p of series) {
    const next = p.g < 70 ? 'low' : p.g > 180 ? 'high' : 'range';
    if (next === band) continue;
    if (next === 'low') parts.push(`<circle cx="${X(p.t).toFixed(1)}" cy="${Y(p.g).toFixed(1)}" r="3" fill="none" stroke="#ff5f6d" stroke-width="1.4"/>`);
    if (next === 'high') parts.push(`<rect x="${(X(p.t) - 2.6).toFixed(1)}" y="${(Y(p.g) - 2.6).toFixed(1)}" width="5.2" height="5.2" fill="none" stroke="#ffb454" stroke-width="1.2"/>`);
    band = next;
  }
  parts.push(`<text x="${left - 6}" y="${Y(180) + 3}" text-anchor="end" font-family="ui-monospace,monospace" font-size="8.5" fill="#8496ad">180</text>`);
  parts.push(`<text x="${left - 6}" y="${Y(70) + 3}" text-anchor="end" font-family="ui-monospace,monospace" font-size="8.5" fill="#8496ad">70</text>`);
  for (let i = 0; i <= 4; i++) {
    const t = (duration / 4) * i;
    const anchor = i === 0 ? 'start' : i === 4 ? 'end' : 'middle';
    parts.push(`<text x="${X(t)}" y="${h - 2}" text-anchor="${anchor}" font-family="ui-monospace,monospace" font-size="9" fill="#8496ad">${fmt(startMin + t)}</text>`);
  }
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.innerHTML = parts.join('');
}
