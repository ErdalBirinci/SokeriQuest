/* ============================================================
   share.js — turn a played day into a link, and play it back
   The engine is deterministic, so a list of actions is enough:
   replaying them produces exactly the same glucose line.
   ============================================================ */

import { Game } from './game.js';
import { SCENARIO_MAP } from './data.js';

const b64 = {
  encode(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    for (const b of bytes) binary += String.fromCharCode(b);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  decode(str) {
    const padded = str.replace(/-/g, '+').replace(/_/g, '/');
    const binary = atob(padded + '='.repeat((4 - (padded.length % 4)) % 4));
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  },
};

/** Compact: [minute, kind, ...payload] keeps links short enough to paste. */
function pack(actions) {
  return actions.map((a) => {
    switch (a.k) {
      case 'bolus': return [a.t, 'b', a.u, a.ins];
      case 'eat': return [a.t, 'e', a.items];
      case 'temp': return [a.t, 't', a.p, a.d];
      case 'glar': return [a.t, 'g', a.u];
      default: return [a.t, 'o', a.id, a.i];
    }
  });
}

function unpack(rows) {
  return rows.map((r) => {
    switch (r[1]) {
      case 'b': return { t: r[0], k: 'bolus', u: r[2], ins: r[3] };
      case 'e': return { t: r[0], k: 'eat', items: r[2] };
      case 't': return { t: r[0], k: 'temp', p: r[2], d: r[3] };
      case 'g': return { t: r[0], k: 'glar', u: r[2] };
      default: return { t: r[0], k: 'opt', id: r[2], i: r[3] };
    }
  });
}

/** game.html?day=<payload> — one scenario plus its decisions and context. */
export function dayLink(scenario, actions, baseUrl, target = 0, rival = 0) {
  // The scenario object carries what the day was handed: a daily condition's
  // label and effect, or the effect yesterday left in the week. Sending only
  // the id replayed the plain day, so the same decisions drew a different line.
  const sc = typeof scenario === 'string' ? { id: scenario } : scenario;
  const body = { s: sc.id, a: pack(actions) };
  if (sc.dailyLabel) body.d = sc.dailyLabel;
  if (Array.isArray(sc.startEffects) && sc.startEffects.length) body.e = sc.startEffects;
  if (sc.weekDay) {
    body.w = sc.weekDay;
    body.y = sc.weekWhy || '';
  }
  if (target > 0) body.t = Math.round(target);
  if (rival > 0) body.r = Math.round(rival);
  const payload = b64.encode(JSON.stringify(body));
  return `${baseUrl}?day=${payload}`;
}

export function readDay(search = '') {
  const raw = new URLSearchParams(search).get('day');
  if (!raw) return null;
  try {
    const data = JSON.parse(b64.decode(raw));
    const base = SCENARIO_MAP[data.s];
    if (!base || !Array.isArray(data.a)) return null;
    // old links carry none of this and still play as the plain day they were
    const scenario = { ...base };
    if (typeof data.d === 'string' && data.d) scenario.dailyLabel = data.d;
    if (Array.isArray(data.e) && data.e.length) scenario.startEffects = data.e;
    if (Number.isInteger(data.w) && data.w > 0) {
      scenario.weekDay = data.w;
      scenario.weekWhy = typeof data.y === 'string' ? data.y : '';
    }
    return { scenario, actions: unpack(data.a), target: Number(data.t) || 0, rival: Number(data.r) || 0 };
  } catch {
    return null;
  }
}

/** Play the actions back on a fresh engine. Unknown events take the first option. */
export function replayDay(scenario, actions) {
  const game = new Game();
  game.start(scenario);
  game.begin();

  const byEvent = new Map();
  const timed = [];
  for (const a of actions) {
    if (a.k === 'opt') byEvent.set(a.id, a);
    else timed.push(a);
  }
  timed.sort((a, b) => a.t - b.t);

  let pending = null;
  game.on('event', (ev) => { pending = ev; });

  const limit = scenario.duration + 20 * (scenario.events.length + 2) + 30;
  let guard = 0;
  while (game.status !== 'ended' && guard++ < limit) {
    if (game.status === 'event' && pending) {
      const ev = pending;
      pending = null;
      const choice = byEvent.get(ev.id);
      const opt = choice && ev.options[choice.i] ? ev.options[choice.i] : ev.options[0];
      game.applyOption(opt, ev);
      continue;
    }
    if (game.status !== 'running') break;

    while (timed.length && timed[0].t <= game.state.t) {
      const a = timed.shift();
      if (a.k === 'bolus') game.bolus(a.u, a.ins);
      else if (a.k === 'eat') game.eat(a.items.map(([food, n]) => ({ food, n })));
      else if (a.k === 'temp') game.tempBasal(a.p, a.d);
      else if (a.k === 'glar') game.basalInjection(a.u);
    }

    game.advanceTime(1);
  }

  return game.result;
}
