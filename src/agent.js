// BAD PENNY — agent interface (enabled with ?agent=1). It exposes what a human sees and the inputs a human has:
// a virtual gamepad and menu buttons. No state can be written, nothing is skipped, damage is never altered.
// The only accommodation: in missions, time advances only while an act() is running, so slow tool calls
// aren't punished by real-time reactions.
import { W } from './game/world.js';
import { S } from './core/save.js';
import { input } from './core/input.js';
import { hud } from './ui/hud.js';
import { ui } from './ui/ui.js';
import { Mission } from './game/missions.js';
import { hubStatus } from './ui/hub.js';

export const agentCtl = {
  enabled: false, budget: 0, cmd: null, resolve: null, stepMs: 0,
  tick() {
    const c = this.cmd, a = input.agent, p = W.players[0]; if (!c || !a || !p) return;
    // re-evaluate tracking inputs every sim step, like a thumb following a target
    if (c.moveTo) { const t = target(c.moveTo); if (t) { const dx = t.x - p.x, dy = t.y - p.y, d = Math.hypot(dx, dy); const stop = c.stopAt ?? 1.5; if (d > stop) { const k = Math.min(1, (d - stop) / 4 + 0.25) / d; a.mx = dx * k; a.my = dy * k; } else { a.mx = a.my = 0; } } }
    if (c.aimAt) { const t = target(c.aimAt); if (t) { a.ax = t.x - p.x; a.ay = t.y - p.y; } }
  },
  done() { this.budget = 0; if (this.resolve) { const r = this.resolve; this.resolve = null; r(observe()); } },
};
/** What an enemy visibly is doing right now (its telegraph), as a person would read it off the screen. */
function doing(e) {
  if (e.stun > 0) return 'stunned'; if (e.held > 0) return 'held on your tether';
  switch (e.kind) {
    case 'mite': return e.state === 'wind' ? 'winding up a dive (red flash)' : e.state === 'dive' ? 'diving' : 'swarming';
    case 'welder': return e.latch ? 'latched on, cutting' : 'closing to latch';
    case 'hauler': return e.state === 'wind' ? 'winding up a rock throw' : e.state === 'seek' ? 'fetching a rock' : 'repositioning';
    case 'matriarch': return e.state === 'lungeWind' ? 'winding up a lunge' : e.state === 'lunge' ? 'lunging' : 'turning to face you (front is armoured)';
    case 'bailiff': case 'echoling': return e.burst > 0 ? 'firing a burst' : e._push ? 'rushing you (you are hot)' : 'strafing';
    case 'notary': return e.linkCut > 0 ? 'link cut' : e.links && e.links.length ? 'shield-linking allies' : 'hiding behind the pack';
    case 'auditor': return e.state === 'aim' ? (e.st >= 1.05 ? 'laser LOCKED, about to fire' : 'aiming a laser at you') : 'relocating';
    case 'lien': return 'homing in to explode';
    case 'frigate': return e.immune ? 'shielded (kill the shield generators)' : e.tractor ? 'holding you in a tractor beam' : e.farT > 3 ? 'pursuing' : 'broadside';
    case 'echo': return e.dashT > 0 ? 'dashing (untouchable)' : e.novaT > 0 ? 'charging a nova — get clear' : e.lanceT > 0 ? 'lance telegraph' : e.cable ? 'winding up a rock throw' : 'strafing';
    default: return e.def.attached ? 'mounted on the hull' : 'active';
  }
}
function target(t) { if (t == null) return null; if (typeof t === 'object') return t; const e = W.ents.find((x) => x.id === t && !x.dead); return e || null; }
const r1 = (v) => Math.round(v * 10) / 10;
const deg = (dx, dy) => Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
let Gref = null;

function uiItems() {
  const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const sel = 'button, [tabindex="0"], input, select';
  // only the top-most layer is interactive, exactly as for a person: modal > dialogue / in-mission choice > full-screen menu or sub-screen > hub
  const layers = [...document.querySelectorAll('#ui .modal, #ui .dlg:not(.out), #ui .credits:not(.out), #ui .hud-choice, #ui .menu, #ui .scram, #ui .hangar')].filter((n) => vis(n) && n.querySelector(sel));
  let top = null;
  for (const n of layers) if (!top || n.classList.contains('modal') || !top.classList.contains('modal')) { if (!top || !(top.classList.contains('modal') && !n.classList.contains('modal'))) top = n; }
  const scope = top || document.getElementById('ui');
  return [...scope.querySelectorAll(sel)].filter(vis).map((e, i) => ({ i, el: e, text: (e.innerText || e.value || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 90), disabled: !!e.disabled, focused: document.activeElement === e }));
}

function observe() {
  const G = Gref, p = W.players[0];
  const o = { scene: G.paused ? 'paused' : G.state, storyComplete: !!S.storyComplete, stage: S.stage, scrap: S.scrap, frame: S.frame };
  const items = uiItems(); if (items.length) o.ui = items.map(({ i, text, disabled, focused }) => ({ i, text, ...(disabled ? { disabled } : {}), ...(focused ? { focused } : {}) }));
  const dlg = document.querySelector('#ui .dlg:not(.out)'); if (dlg) o.dialogue = dlg.innerText.replace(/\s+/g, ' ').trim().slice(0, 400);
  if (G.state === 'hub') o.hub = hubStatus();
  if (G.state === 'play' && p) {
    o.mission = { id: Mission.id, objective: hud.objText.replace(/<[^>]+>/g, ''), hint: hud.hintHtml.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(), timer: hud.timerText, time: r1(W.stats.time), cutscene: !!(W.frozen || W.hold), choiceOpen: !!hud.choiceOpen, bound: W.bound, sortieScrap: Math.round(W.stats.scrap), rescuesLeft: Mission.rescues === Infinity ? 'unlimited' : Mission.rescues, checkpoint: Mission.cp, timesDowned: W.stats.deaths, damageTakenFrom: Object.fromEntries(Object.entries(W.stats.by || {}).map(([k, v]) => [k, Math.round(v)])) };
    o.comms = hud.log.slice(-4);
    const t = p.tether.target;
    o.player = { x: r1(p.x), y: r1(p.y), vx: r1(p.vx), vy: r1(p.vy), aimDeg: deg(Math.cos(p.aim), Math.sin(p.aim)), hull: Math.round(p.hp), hullMax: p.maxHp, shield: Math.round(p.shield), heat: Math.round(p.heat), heatCap: p.st.heatCap, overheated: p.lock > 0, kicks: p.kicks, down: p.down, invulnerable: p.iframes > 0,
      tether: p.tether.state === 1 && t ? { id: t.id, kind: t.kind, range: p.st.tether.range } : null, tetherRange: p.st.tether ? p.st.tether.range : 0, weapon: p.st.primary ? p.st.primary.name : null, secondary: p.st.secondary ? p.st.secondary.name : null, maxSpeed: p.st.maxSpeed };
    const ot = hud.objTarget; if (ot && !ot.dead) o.objectiveTarget = { id: ot.id, kind: ot.kind, x: r1(ot.x), y: r1(ot.y), dist: r1(Math.hypot(ot.x - p.x, ot.y - p.y)), bearingDeg: deg(ot.x - p.x, ot.y - p.y) };
    const near = (list, n, f) => list.map((e) => ({ e, d: Math.hypot(e.x - p.x, e.y - p.y) })).filter((k) => k.d < 95).sort((a, b) => a.d - b.d).slice(0, n).map(({ e, d }) => ({ id: e.id, kind: e.kind, x: r1(e.x), y: r1(e.y), dist: r1(d), bearingDeg: deg(e.x - p.x, e.y - p.y), ...f(e) }));
    o.enemies = near(W.enemies, 24, (e) => ({ vx: r1(e.vx), vy: r1(e.vy), r: e.r, hp: Math.round(e.hp), hpMax: Math.round(e.maxHp), ...(e.shield > 0 ? { shield: Math.round(e.shield) } : {}), ...(e.def.boss ? { boss: true, phase: e.phase } : {}), ...(e.immune ? { immune: true } : {}), doing: doing(e), ...(e.linkT > 0 ? { linked: true } : {}), facingDeg: deg(Math.cos(e.rot), Math.sin(e.rot)) }));
    o.enemyCount = W.enemies.length;
    o.perf = { simStepMs: +agentCtl.stepMs.toFixed(3), bullets: W.B.n, entities: W.ents.length };
    o.rocks = near(W.rocks, 10, (e) => ({ r: r1(e.r), vx: r1(e.vx), vy: r1(e.vy), ...(e.hostile > 0 ? { incoming: true } : {}), ...(e.tetheredBy ? { tethered: true } : {}) }));
    o.props = near(W.props, 12, (e) => ({ r: e.r, ...(e.tetheredBy ? { tethered: true } : {}), ...(e.hp !== Infinity ? { hp: Math.round(e.hp), hpMax: e.maxHp } : {}), ...(e.active !== undefined ? { active: e.active } : {}) }));
    const B = W.B, bl = []; for (let i = 0; i < B.n; i++) { if (B.team[i] !== 1) continue; const d = Math.hypot(B.x[i] - p.x, B.y[i] - p.y); if (d < 26) bl.push({ x: r1(B.x[i]), y: r1(B.y[i]), vx: r1(B.vx[i]), vy: r1(B.vy[i]), dist: r1(d) }); }
    o.bullets = bl.sort((a, b) => a.dist - b.dist).slice(0, 14);
    o.missiles = W.missiles.filter((m) => m.team === 1).map((m) => ({ x: r1(m.x), y: r1(m.y), dist: r1(Math.hypot(m.x - p.x, m.y - p.y)) })).slice(0, 8);
    let np = null, nd = 1e9; for (const k of W.PK) { const d = Math.hypot(k.x - p.x, k.y - p.y); if (d < nd) { nd = d; np = k; } }
    o.pickups = { count: W.PK.length, ...(np ? { nearest: { x: r1(np.x), y: r1(np.y), dist: r1(nd), kind: np.kind ? 'repair' : 'scrap' } } : {}) };
    if (W.players[1]) { const q = W.players[1]; o.partner = { x: r1(q.x), y: r1(q.y), hull: Math.round(q.hp), heat: Math.round(q.heat), down: q.down }; }
  }
  return o;
}

export function installAgent(G, ctx) {
  Gref = G;
  const on = /[?&]agent=1/.test(location.search);
  if (!on) return;
  agentCtl.enabled = true;
  input.agent = { mx: 0, my: 0, ax: 1, ay: 0, fire: false, alt: false, tether: false, kick: false, vent: false };
  S.settings.toggleTether = false;
  const api = {
    version: 1,
    help: () => 'See AGENTS.md next to index.html. state() → observation. act({move:[x,y], moveTo:id|{x,y}, aim:[x,y], aimAt:id|{x,y}, fire, alt, tether, kick, vent, ms}) → Promise<observation>. ui() / click(iOrText) / press(ev) for menus.',
    /** What a player can see right now. */
    state: () => observe(),
    /** Hold the virtual pad in this state for `ms` of game time (default 250, max 2000), then get a fresh observation. Fields persist between calls unless changed; kick/vent are one-shot presses. */
    act(cmd = {}) {
      return new Promise((res) => {
        const a = input.agent;
        if (cmd.move && cmd.moveTo == null) { a.mx = +cmd.move[0] || 0; a.my = +cmd.move[1] || 0; agentCtl.cmd = { ...(agentCtl.cmd || {}), moveTo: null }; } // a moveTo in the same call wins
        if (cmd.aim && cmd.aimAt == null) { a.ax = +cmd.aim[0] || 0; a.ay = +cmd.aim[1] || 0; agentCtl.cmd = { ...(agentCtl.cmd || {}), aimAt: null }; }
        const c = (agentCtl.cmd = { ...(agentCtl.cmd || {}) });
        if ('moveTo' in cmd) { c.moveTo = cmd.moveTo; c.stopAt = cmd.stopAt; if (cmd.moveTo == null && !cmd.move) { a.mx = a.my = 0; } }
        if ('aimAt' in cmd) c.aimAt = cmd.aimAt;
        if ('fire' in cmd) a.fire = !!cmd.fire; if ('alt' in cmd) a.alt = !!cmd.alt; if ('tether' in cmd) a.tether = !!cmd.tether;
        if (cmd.kick) a.kick = true; if (cmd.vent) a.vent = true;
        const ms = Math.max(16, Math.min(2000, cmd.ms ?? 250));
        if (G.state !== 'play' || G.paused) { setTimeout(() => res(observe()), Math.min(ms, 300)); return; }
        if (agentCtl.resolve) agentCtl.resolve(observe());
        agentCtl.resolve = res; agentCtl.budget = ms / 1000;
      });
    },
    /** Visible menu buttons of the top-most screen. */
    ui: () => uiItems().map(({ i, text, disabled, focused }) => ({ i, text, disabled, focused })),
    /** Click a menu button by index (from ui()) or by (partial, case-insensitive) label. */
    click(sel) { if (typeof sel === 'string' && /^\d+$/.test(sel)) sel = +sel; const items = uiItems(); const norm = (t) => String(t).toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, ''); const q = norm(sel); const live = items.filter((k) => !k.disabled); const it = typeof sel === 'number' ? items[sel] : !q ? live.find((k) => k.text.trim() === String(sel).trim()) : live.find((k) => norm(k.text) === q) || live.find((k) => norm(k.text).startsWith(q)) || live.find((k) => new RegExp('(^|[^a-z0-9])' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z0-9]|$)').test(k.text.toLowerCase())) || items.find((k) => k.text.toLowerCase().includes(q)); if (!it) return { ok: false, error: 'no such button', ui: items.map((k) => k.text) }; if (it.disabled) return { ok: false, error: 'disabled' }; it.el.focus(); it.el.click(); return { ok: true, clicked: it.text }; },
    /** Send a navigation press: up down left right ok back tabL tabR start. Also skips the current comms line in missions ('ok'). */
    press(ev) { if (G.state === 'play' && !G.paused && ui.scopeDepth === 0) { if (ev === 'ok') hud.skip(); if (ev === 'start') ui.handle('start', 0); return observe(); } ui.handle(ev, 0); return observe(); },
    /** Resolve after real milliseconds (for real-time jobs in the hub). */
    wait: (ms) => new Promise((r) => setTimeout(() => r(observe()), Math.min(60000, ms))),
  };
  Object.freeze(api);
  Object.defineProperty(window, 'badPenny', { value: api, writable: false, configurable: false });
  console.log('[BAD PENNY] agent interface ready: window.badPenny');
}
