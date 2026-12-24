// BAD PENNY — online co-op (host + up to 2 guests) and online duels. Host-authoritative:
// the host runs the normal simulation; guests send inputs (~60 Hz) and render replicas from ~20 Hz snapshots.
// Everything lives here; other files only carry small `// [net]` hooks.
import * as THREE from 'three/webgpu';
import { W, TEAM, VIS, angDiff, MAT_WRECK, MAT_ECHOLING } from '../game/world.js';
import { ENEMIES } from '../game/enemies.js';
import { Mission } from '../game/missions.js';
import { computeStats, FRAMES } from '../game/data.js';
import { S, save, addScrap } from '../core/save.js';
import { input } from '../core/input.js';
import { audio } from '../core/audio.js';
import { gfx } from '../gfx/renderer.js';
import { fx, COL } from '../gfx/fx.js';
import { bg } from '../gfx/background.js';
import { buildModel } from '../gfx/models.js';
import { hud } from '../ui/hud.js';
import { ui, el } from '../ui/ui.js';
import { showDebrief } from '../ui/menus.js';
import { COMMS, MISSION_BRIEFS } from '../story/script.js';
import { openTransport } from './transport.js';

const SNAP = 0.05;                 // snapshot interval (s)
const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const DUMMY_INP = { index: 9, device: 'net', aimScreen: null, aimMag: 0, ax: 1, ay: 0, mx: 0, my: 0, fire: false, alt: false, tether: false, padIndex: -1 };
const PCOL = [COL.teal, COL.amber, COL.violet, COL.green];
const FXN = ['sparks', 'puff', 'ring', 'flashDot', 'flare', 'debris', 'muzzle', 'hit', 'shieldHit', 'explosion', 'nova', 'warpIn'];
const FX_CHEAP = new Set([0, 1, 6, 7]); // dropped first when a snapshot's event list overflows

let ctx = null;        // { G, startMission, toHub, netEnter } from main
let tr = null;         // transport
let badge = null, modal = null, modalPop = null, pingT = null;

export const net = {
  role: null,          // null | 'host' | 'guest'
  kind: null,          // 'coop' | 'duel'
  code: '',
  alpha: 1,            // guest: interpolation factor for W.draw
  get active() { return !!this.role; },
  get isHost() { return this.role === 'host'; },
  get isGuest() { return this.role === 'guest'; },
  get guests() { return H.peers.size; },

  bind(c) { ctx = c; },

  // ═══════════════════════════════ session entry (hub SIM POD buttons) ═══════════════════════════════
  /** o.mode: 'host' | 'join' (online duel) | 'coop-host' | 'coop-join'; o.code for joins. */
  async launch(o) {
    try {
      const kind = o.mode.startsWith('coop') ? 'coop' : 'duel';
      if (o.mode === 'host' || o.mode === 'coop-host') {
        if (this.role === 'host' && this.kind === kind) {
          if (kind === 'duel' && H.peers.size && ctx.G.state === 'hub') { ctx.startMission('duel', { pvp: true, net: true }); return; }
          if (await ui.confirm(`Room <b>${this.code}</b> is open (${H.peers.size} linked). Close it?`, 'Close room', 'Keep open')) { this.leave(); ui.toast('Room closed'); }
          return;
        }
        this.leave();
        this._host(kind);
      } else {
        const code = String(o.code || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
        if (code.length !== 4) { ui.toast('Room codes are four letters', 'bad'); return; }
        this.leave();
        this._join(kind, code);
      }
    } catch (e) { console.error('[net] launch failed', e); ui.toast('Could not open the link: ' + (e && e.message || e), 'bad'); this.leave(); }
  },

  /** Tear the session down (either role). Safe to call at any time, any number of times. */
  leave(silent) {
    const was = this.role; if (!was && !tr) return;
    try { if (tr) { tr.send('bye', 0); } } catch {}
    if (was === 'host') {
      for (const p of H.peers.values()) dropShip(p);
      H.peers.clear(); uninstallRecorders();
    }
    try { if (tr) tr.close(); } catch {}
    tr = null; this.role = null; this.kind = null; this.code = '';
    clearInterval(pingT); pingT = null;
    W.camSkip = null;
    closeModal(); setBadge();
    if (was === 'guest') guestCleanup();
    void silent;
  },

  // ═══════════════════════════════ hooks called by main.js ═══════════════════════════════
  /** After Mission.start on the host: pull every linked guest into the mission. */
  onMissionStart(id, opts = {}) {
    if (this.role !== 'host') return;
    H.epoch++; H.inMission = true; H.rockSent.clear(); H.full = true; H.pSig = ''; H.snapT = 0; rec.ev = []; rec.obj = rec.hint = rec.timer = rec.boss = null;
    H.info = { id, mode: W.mode, bound: W.bound, theme: rec.theme || 'hollow', seed: rec.seed || 1, threat: opts.threat || 0 };
    H.netDuel = id === 'duel' && this.kind === 'duel' && !!opts.net;
    let k = 0;
    for (const p of H.peers.values()) {
      p.ship = null; p.idx = -1;
      if (H.netDuel && k === 0) spawnDuelist(p);
      else if (this.kind === 'coop' && W.mode === 'mission') spawnGuest(p, k);
      k++;
      sendStart(p, true);
    }
  },
  /** Host: mission finished with a result (before the debrief). */
  onMissionEnd(r) {
    if (this.role !== 'host' || !H.inMission) return;
    H.inMission = false;
    if (H.netDuel) { if (Mission.duelWon) S.duel.wins++; else S.duel.losses++; }
    tr.send('end', { ep: H.epoch, r: { id: r.id, time: r.time, kills: r.kills, deaths: r.deaths, slingKills: r.slingKills, ventKills: r.ventKills, scrap: r.scrap, rating: r.rating, bonus: r.bonus }, duelWon: !!Mission.duelWon, netDuel: H.netDuel, threat: H.info ? H.info.threat : 0 });
    for (const p of H.peers.values()) { p.ship = null; p.idx = -1; }
  },
  /** Host: mission failed (fail screen is up on the host). */
  onMissionFail(reason) { if (this.role === 'host' && H.inMission) tr.send('note', { text: 'Mission failed — the host is deciding what next.' }); void reason; },
  /** Either role: main is (re)entering the hub. */
  onHub() {
    if (this.role === 'guest') { Gs.ready = false; Gs.me = null; W.camSkip = null; return; }
    if (this.role !== 'host') return;
    if (H.inMission) { H.inMission = false; tr.send('abort', { ep: H.epoch }); }
    for (const p of H.peers.values()) { p.ship = null; p.idx = -1; }
    // a duel opponent linked in while the host was busy: start now
    if (this.kind === 'duel') { const p = [...H.peers.values()].find((q) => q.fresh); if (p) { p.fresh = false; setTimeout(() => { if (this.role === 'host' && ctx.G.state === 'hub' && H.peers.size) ctx.startMission('duel', { pvp: true, net: true }); }, 900); } }
  },
  /** Host: called every rendered frame while a mission is in play (after the sim steps). */
  hostTick(rdt) {
    if (this.role !== 'host' || !H.inMission || !H.peers.size) { rec.ev.length = 0; return; }
    const now = performance.now();
    for (const p of H.peers.values()) {
      const s = p.ship, b = p.bot; if (!s || s.dead) continue;
      if (now - p.lastIn > 600) { b.mx = b.my = 0; b.fire = b.alt = false; p.held = false; }
      // hold-to-tether pilots: translate the held trigger into the toggle presses remote ships use
      if (p.hold) {
        if (p.held && s.tether.state === 0 && s.tether.cd <= 0 && !s.down) b.tetherPress = true;
        else if (!p.held && p.wasHeld && s.tether.state === 1) b.tetherPress = true;
        p.wasHeld = p.held;
      }
    }
    H.snapT += rdt;
    if (H.snapT >= SNAP) { H.snapT = Math.min(H.snapT - SNAP, SNAP); try { tr.send('x', snapshot()); } catch (e) { console.error('[net] snapshot failed', e); } }
  },
  /** Guest: replaces sim stepping while in the replica ('net') state. */
  guestFrame(rdt) { if (this.role === 'guest') guestFrame(rdt); },
  /** Guest: pause button → session menu. */
  guestMenu() {
    if (this.role !== 'guest' || modal) return;
    input.setMode('ui');
    const resume = () => { closeModal(); if (ctx.G.state === 'net') input.setMode('game'); };
    showModal(el('div.panel.dialog', el('h2', { text: `Room ${this.code}` }), el('p.dim', { text: 'You are flying in the host\'s mission. The fight does not pause.' }),
      el('div.row', el('button.btn.primary', { text: 'Resume', onclick: resume }), el('button.btn.back', { text: 'Leave session', onclick: () => { closeModal(); this.leave(); document.body.classList.remove('playing'); ctx.toHub(); ui.toast('Left the room'); } }))),
    { onBack: resume, onEvent: (ev) => { if (ev === 'start') { resume(); return true; } } });
  },

  // ═══════════════════════════════ host ═══════════════════════════════
  _host(kind) {
    const code = Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[(Math.random() * 24) | 0]).join('');
    this.role = 'host'; this.kind = kind; this.code = code;
    H.peers.clear(); H.inMission = false; H.epoch = 0; H.info = null;
    tr = openTransport(code, { onPeer: (id) => { if (this.role === 'host') tr.send('hello', { kind, code, v: 1 }, id); }, onLeave: (id) => hostPeerLeft(id), onMsg: (id, t, d) => { try { hostMsg(id, t, d); } catch (e) { console.error('[net] host msg', t, e); } } });
    installRecorders();
    W.camSkip = (p) => !!p.remote;
    clearInterval(pingT);
    pingT = setInterval(() => {
      if (this.role !== 'host' || !tr) return;
      tr.send('ping', 0);
      const now = performance.now();
      for (const p of [...H.peers.values()]) if (now - p.last > 9000) hostPeerLeft(p.id, true);
    }, 1000);
    setBadge();
    ui.toast(`Room <b>${code}</b> is open — ${kind === 'duel' ? 'the duel starts when your rival links in' : 'launch any mission and linked pilots come with you'}`, 'rare');
  },

  // ═══════════════════════════════ guest ═══════════════════════════════
  _join(kind, code) {
    this.role = 'guest'; this.kind = kind; this.code = code;
    Gs.host = null; Gs.lastMsg = performance.now(); Gs.joinedAt = performance.now(); Gs.epoch = -1; Gs.ready = false;
    tr = openTransport(code, { onPeer: () => {}, onLeave: (id) => { if (id === Gs.host) guestLost('The host closed the room'); }, onMsg: (id, t, d) => { try { guestMsg(id, t, d); } catch (e) { console.error('[net] guest msg', t, e); } } });
    clearInterval(pingT);
    pingT = setInterval(() => {
      if (this.role !== 'guest') return;
      const now = performance.now();
      if (!Gs.host) { if (now - Gs.joinedAt > 60000) guestLost(`No host answered on room ${code}`); return; }
      if (now - Gs.lastMsg > (ctx.G.state === 'net' ? 3000 : 7000)) guestLost('Connection lost');
    }, 500);
    showWaiting();
  },
};

// ═════════════════════════════════════════ shared UI bits ═════════════════════════════════════════
function setBadge() {
  if (!net.role) { if (badge) { badge.remove(); badge = null; } return; }
  if (!badge) { badge = document.createElement('div'); badge.id = 'net-badge'; badge.style.cssText = 'position:fixed;right:0.8rem;bottom:0.7rem;z-index:60;font:600 0.8rem/1.2 ui-monospace,Menlo,Consolas,monospace;letter-spacing:0.12em;color:#7ff5e0;background:rgba(6,14,18,0.78);border:1px solid rgba(127,245,224,0.45);border-radius:0.3rem;padding:0.35rem 0.6rem;pointer-events:none;text-shadow:0 0 6px rgba(80,255,220,0.5)'; document.body.append(badge); }
  const n = H.peers.size;
  badge.textContent = net.role === 'host' ? `ROOM ${net.code} · ${n} guest${n === 1 ? '' : 's'}${net.kind === 'duel' ? ' · DUEL' : ''}` : `ROOM ${net.code} · ${Gs.host ? 'linked' : 'searching…'}`;
  badge.dataset.code = net.code; badge.dataset.guests = n;
}
function showModal(panel, opts) { closeModal(); modal = el('div.modal', panel); modal.dataset.net = '1'; ui.root.append(modal); modalPop = ui.pushScope(modal, opts || {}); }
function closeModal() { if (modal) { try { modalPop && modalPop(); } catch {} modal.remove(); modal = null; modalPop = null; } }
function showWaiting() {
  if (net.role !== 'guest') return;
  const leave = () => { net.leave(); ui.toast('Left the room'); };
  const msg = Gs.host ? `Connected to ROOM ${net.code} — waiting for the host to ${net.kind === 'duel' ? 'start the duel' : 'launch'}` : `Searching for ROOM ${net.code}…`;
  showModal(el('div.panel.dialog', el('h2', { text: net.kind === 'duel' ? 'Online duel' : 'Online co-op' }), el('p', { id: 'net-wait', text: msg }), el('p.dim', { text: 'Your own ship and fit come with you. Scrap from the sortie is yours to keep.' }), el('div.row', el('button.btn.back', { text: 'Leave', onclick: leave }))), { onBack: leave });
  setBadge();
}

// ═════════════════════════════════════════ HOST ═════════════════════════════════════════
const H = { peers: new Map(), inMission: false, epoch: 0, info: null, netDuel: false, rockSent: new Map(), full: true, pSig: '', snapT: 0 };
const rec = { on: false, depth: 0, ev: [], orig: null, music: null, theme: null, seed: 1, obj: null, hint: null, timer: null, boss: null, banner: null };
const q = (v) => (typeof v === 'number' ? r2(v) : Array.isArray(v) ? v.map(q) : v);
function pushEv(e) { if (!H.inMission || !H.peers.size) return; const ev = rec.ev; if (ev.length > 90) { if (e[0] === 'f' && FX_CHEAP.has(e[1])) return; if (ev.length > 240) return; } ev.push(e); }
const tref = (t) => (t ? (t.id ? t.id : { x: r1(t.x || 0), y: r1(t.y || 0), r: t.r || 1 }) : 0);

function installRecorders() {
  if (rec.on) return; rec.on = true; rec.depth = 0; rec.ev = [];
  const o = (rec.orig = { fx: {}, sfx: audio.sfx, music: audio.music, say: hud.say, bark: hud.bark, objective: hud.objective, hint: hud.hint, timer: hud.timer, boss: hud.boss, banner: hud.banner, cine: hud.cine, pop: hud.pop, theme: bg.setTheme });
  FXN.forEach((n, i) => { const f = fx[n]; o.fx[n] = f; fx[n] = function (...a) { if (rec.depth === 0) { while (a.length && a[a.length - 1] === undefined) a.pop(); pushEv(['f', i, ...a.map(q)]); } rec.depth++; try { return f.apply(this, a); } finally { rec.depth--; } }; });
  audio.sfx = function (name, opts) { if (rec.depth === 0 && !/^ui_|^comms_/.test(name)) pushEv(opts ? ['s', name, opts] : ['s', name]); return o.sfx.call(this, name, opts); };
  audio.music = function (st) { rec.music = st; pushEv(['m', st]); return o.music.call(this, st); };
  bg.setTheme = function (name, seed) { rec.theme = name; rec.seed = seed; return o.theme.call(this, name, seed); };
  hud.say = function (k, opts) { if (k) pushEv(['hs', k, opts || 0]); return o.say.call(this, k, opts); };
  hud.bark = function (ev) { pushEv(['hb', ev]); return o.bark.call(this, ev); };
  hud.objective = function (text, target = null) { const tr_ = tref(target), key = text + '|' + JSON.stringify(tr_); if (key !== rec.obj) { rec.obj = key; pushEv(['ho', text || '', tr_]); } rec.depth++; try { return o.objective.call(this, text, target); } finally { rec.depth--; } };
  hud.hint = function (html, ttl) { if (html !== rec.hint) { rec.hint = html; pushEv(['hh', html || '']); } return o.hint.call(this, html, ttl); };
  hud.timer = function (text) { if (text !== rec.timer) { rec.timer = text; pushEv(['ht', text || '']); } return o.timer.call(this, text); };
  hud.boss = function (ent) { const id = ent ? ent.id : 0; if (id !== rec.boss) { rec.boss = id; pushEv(['hB', id, ent && ent.def ? ent.def.name || ent.kind : '']); } return o.boss.call(this, ent); };
  hud.banner = function (title, sub, ms) { rec.banner = { a: [title, sub || '', ms || 3200], t: performance.now() }; pushEv(['hn', title, sub || '', ms || 3200]); return o.banner.call(this, title, sub, ms); };
  // story beats and arcade callouts reach the guests too
  hud.cine = function (on) { pushEv(['hc', on ? 1 : 0]); return o.cine.call(this, on); };
  hud.pop = function (x, y, text, cls) { pushEv(['hp', r1(x), r1(y), text, cls || '']); return o.pop.call(this, x, y, text, cls); };
}
function uninstallRecorders() {
  if (!rec.on) return; rec.on = false; const o = rec.orig;
  for (const n of FXN) fx[n] = o.fx[n];
  audio.sfx = o.sfx; audio.music = o.music; bg.setTheme = o.theme;
  hud.say = o.say; hud.bark = o.bark; hud.objective = o.objective; hud.hint = o.hint; hud.timer = o.timer; hud.boss = o.boss; hud.banner = o.banner; hud.cine = o.cine; hud.pop = o.pop;
  rec.ev = [];
}

function freeIndex() { for (let i = 1; i < 4; i++) if (!W.players[i] || W.players[i].dead) return i; return -1; }
function buildOf(p) { const b = p.build || {}; return b.frame && FRAMES[b.frame] && b.loadout ? { frame: b.frame, loadout: b.loadout, tune: b.tune || {} } : { frame: S.frame, loadout: S.loadout, tune: S.tune }; }
function mkShip(p, idx, x, y, extra = {}) {
  p.bot = { mx: 0, my: 0, aim: extra.aim || 0, fire: false, alt: false, tether: false, kick: false, vent: false, tetherPress: false };
  let b = buildOf(p), e;
  try { e = W.spawnPlayer(idx, x, y, { ...b, bot: p.bot, noBuffs: true, team: extra.team }); }
  catch (err) { console.warn('[net] guest build rejected, using host fit', err); b = { frame: S.frame, loadout: S.loadout, tune: S.tune }; e = W.spawnPlayer(idx, x, y, { ...b, bot: p.bot, noBuffs: true, team: extra.team }); }
  e.inp = DUMMY_INP; e.remote = p.id; e.netBuild = b; e.color = PCOL[idx] || COL.amber;
  if (extra.aim != null) e.aim = e.rot = extra.aim;
  p.ship = e; p.idx = idx; p.wasHeld = false; p.held = false; H.pSig = '';
  return e;
}
function spawnGuest(p, k = 0) {
  const h = W.players[0]; if (!h) return; const idx = freeIndex(); if (idx < 0) return;
  const x = h.x + 3 + k * 2.5, y = h.y - 3 - k * 1.5;
  mkShip(p, idx, x, y); fx.warpIn(x, y, 2, PCOL[idx]);
}
function spawnDuelist(p) {
  const old = W.players[1]; let x = 34, y = 0;
  if (old) { x = old.x; y = old.y; W.remove(old); }
  mkShip(p, 1, x, y, { team: TEAM.ENEMY, aim: Math.PI });
}
function dropShip(p) {
  const s = p.ship; p.ship = null;
  if (!s || s.dead || W.players[s.index] !== s) return;
  try { fx.warpIn(s.x, s.y, 2, COL.white); W.remove(s); } catch (e) { console.warn(e); }
  W.players[s.index] = undefined; while (W.players.length && !W.players[W.players.length - 1]) W.players.pop();
  H.pSig = '';
}
function sendStart(p, fresh) {
  const be = hud.bossEnt, b = rec.banner;
  tr.send('start', { ep: H.epoch, ...H.info, you: p.idx, music: rec.music, title: (MISSION_BRIEFS[H.info.id] || {}).title || '',
    hud: { obj: hud.objText, target: tref(hud.objTarget), hint: hud.hintHtml, timer: hud.timerText, boss: be && !be.dead ? be.id : 0, bossName: be && be.def ? be.def.name || be.kind : '' },
    banner: b && performance.now() - b.t < (fresh ? 1500 : 0) ? b.a : null }, p.id);
}
function hostMsg(id, t, d) {
  const p = H.peers.get(id);
  if (t === 'join') {
    if (p) return;
    if (H.peers.size >= (net.kind === 'duel' ? 1 : 2)) { tr.send('full', 0, id); return; }
    const np = { id, build: d && d.build, ship: null, idx: -1, bot: null, last: performance.now(), lastIn: 0, k: 0, v: 0, t: 0, hold: true, held: false, wasHeld: false, fresh: true };
    H.peers.set(id, np); setBadge();
    tr.send('welcome', { kind: net.kind, code: net.code }, id);
    ui.toast(`A pilot linked in to room <b>${net.code}</b>`, 'rare'); audio.sfx('craft_done', { vol: 0.5 });
    const G = ctx.G;
    if (net.kind === 'duel') { if (G.state === 'hub') { np.fresh = false; ctx.startMission('duel', { pvp: true, net: true }); } else ui.toast('Your duel rival is waiting — head back to the Penny'); }
    else if (G.state === 'play' && H.inMission) {
      if (W.mode === 'mission' && !Mission.done && !Mission.failed) { spawnGuest(np, 0); try { hud.say(COMMS.coop_join); } catch {} }
      H.full = true; sendStart(np, false);
    }
    return;
  }
  if (!p) return;
  p.last = performance.now();
  if (t === 'i') {
    const b = p.bot; p.lastIn = p.last; if (!b || !Array.isArray(d)) return;
    b.mx = clamp(+d[0] || 0, -1, 1); b.my = clamp(+d[1] || 0, -1, 1); const ml = Math.hypot(b.mx, b.my); if (ml > 1) { b.mx /= ml; b.my /= ml; }
    if (Number.isFinite(d[2])) b.aim = d[2];
    b.fire = !!d[3]; b.alt = !!d[4]; p.held = !!d[5]; p.hold = !!d[9];
    if (d[6] !== p.k) { if (p.k !== undefined && p.seq) b.kick = true; p.k = d[6]; }
    if (d[7] !== p.v) { if (p.seq) b.vent = true; p.v = d[7]; }
    if (d[8] !== p.t) { if (p.seq && !p.hold) b.tetherPress = true; p.t = d[8]; }
    p.seq = true;
  } else if (t === 'ready') { if (d === H.epoch) H.full = true; }
  else if (t === 'bye') hostPeerLeft(id);
}
function hostPeerLeft(id, timeout) {
  const p = H.peers.get(id); if (!p || net.role !== 'host') return;
  H.peers.delete(id); setBadge();
  const hadShip = !!p.ship;
  dropShip(p);
  ui.toast(timeout ? 'A linked pilot timed out' : 'A linked pilot left the room');
  if (H.netDuel && H.inMission && hadShip && ctx.G.state === 'play') { H.inMission = false; ctx.G.paused = false; document.body.classList.remove('playing'); ui.toast('Your rival disconnected — duel called off', 'bad'); ctx.toHub(); }
}

function snapshot() {
  const full = H.full; H.full = false;
  const s = { ep: H.epoch, t: r2(W.time), s: [Math.round(W.stats.scrap), W.combo, W.frozen ? 1 : 0, W.zoomBias || 0, W.hold ? 1 : 0] };
  if (W.focus) s.fo = [r1(W.focus.x), r1(W.focus.y), r2(W.focus.w)];
  if (W.camLock) s.cl = [r1(W.camLock.x), r1(W.camLock.y), r1(W.camLock.h)];
  // players
  const P = (s.P = []); let sig = '';
  for (const p of W.players) {
    if (!p || p.dead) continue; sig += p.id + ',';
    const t = p.tether, b = p.beam;
    P.push([p.index, r2(p.x), r2(p.y), r1(p.vx), r1(p.vy), r2(p.aim), r1(p.hp), r1(p.shield), r1(p.heat), r2(Math.max(0, p.lock)), p.kicks,
      (p.down ? 1 : 0) | (p.kicking > 0 ? 2 : 0) | (p.iframes > 0 ? 4 : 0) | (p.flashT > 0 ? 8 : 0), r2(p.revive || 0), r2(p.charge || 0), r2(p.roll || 0),
      t.state, t.state === 1 && t.target ? t.target.id : 0, r1(t.len || 0), r1(t.ax || 0), r1(t.ay || 0), r2(t.t || 0),
      b ? [r1(b.x1), r1(b.y1), r1(b.x2), r1(b.y2), r2(b.k), b.col] : 0]);
  }
  if (full || sig !== H.pSig) { H.pSig = sig; s.pb = []; for (const p of W.players) { if (!p || p.dead) continue; const b = p.netBuild || { frame: S.frame, loadout: S.loadout, tune: S.tune }; s.pb.push([p.index, p.id, b.frame, b.loadout, b.tune, p.team, r1(p.maxHp)]); } }
  // enemies
  const E = (s.E = []);
  for (const e of W.enemies) {
    if (e.dead) continue; let ex = 0; const X = () => ex || (ex = {});
    if (e.r !== e.def.r) X().r = e.r; if (e.z) X().z = e.z; if (e.roll) X().roll = r2(e.roll);
    if (e.kind === 'lien') X().beep = r2(e.beep || 0);
    if (e.cable && e.cable.target && !e.cable.target.dead) X().cable = e.cable.target.id;
    if (e.links && e.links.length) X().links = e.links.filter((o) => o && !o.dead).map((o) => o.id);
    if (e.parts) X().parts = e.parts.filter((o) => o && !o.dead).map((o) => o.id);
    if (e.tractor && e.tractor.p) X().tractor = e.tractor.p.index;
    if (e.novaT > 0) X().novaT = r2(e.novaT); if (e.shieldMax) X().sm = e.shieldMax; if (e.phase) X().ph = e.phase;
    if (e.linkT > 0) X().lk = 1; if (e.lanceT > 0) { X().lt = r2(e.lanceT); X().la = r2(e.lanceA || 0); } if (e.immune) X().im = 1;
    E.push([e.id, e.kind, r2(e.x), r2(e.y), r2(e.rot), r1(e.hp), r1(e.maxHp), r1(e.shield || 0), typeof e.state === 'string' ? e.state : '', r2(typeof e.st === 'number' ? e.st : 0),
      (e.hurtT > 0 ? 1 : 0) | (e.tetheredBy || e.thrownT > 0 ? 2 : 0) | (e.immune ? 4 : 0) | (e.latch ? 8 : 0) | (e.stun > 0 ? 16 : 0) | (e.held > 0 ? 32 : 0), ex]);
  }
  // props
  const O = (s.O = []);
  for (const e of W.props) { if (e.dead) continue; O.push([e.id, e.kind, r2(e.x), r2(e.y), r2(e.fixed ? e.rot : 0), (e.tetheredBy ? 1 : 0) | (e.fixed ? 2 : 0) | (e.arm <= 0 ? 4 : 0) | (e.active ? 8 : 0), e.r, e.seed || 0, e.mesh ? r1(e.mesh.position.z) : 0]); }
  s.M = W.missiles.filter((m) => !m.dead).map((m) => [m.id, r2(m.x), r2(m.y), r2(m.rot)]);
  s.D = W.drones.filter((d) => !d.dead).map((d) => [d.id, 0, r2(d.x), r2(d.y), r2(d.rot || 0)]);
  if (W.pip && !W.pip.dead) s.D.push([W.pip.id, 1, r2(W.pip.x), r2(W.pip.y), r2(W.pip.rot || 0)]);
  // rocks: everything once, then only what moved (plus removals)
  const sent = H.rockSent;
  if (full) {
    sent.clear(); s.R = [];
    for (const e of W.rocks) { if (e.dead) continue; sent.set(e.id, [e.x, e.y]); s.R.push([e.id, r2(e.x), r2(e.y), r2(e.r), e.variant, r2(e.tint), r2(e.ta), r2(e.tumble), r2(e.ax.x), r2(e.ax.y), r2(e.ax.z), (e.hostile > 0 ? 1 : 0) | (e.tetheredBy ? 2 : 0)]); }
  } else {
    const Rm = [], live = new Set();
    for (const e of W.rocks) {
      if (e.dead) continue; live.add(e.id); const fl = (e.hostile > 0 ? 1 : 0) | (e.tetheredBy ? 2 : 0); const k = sent.get(e.id);
      if (!k) { sent.set(e.id, [e.x, e.y, fl]); Rm.push([e.id, r2(e.x), r2(e.y), fl, r2(e.r), e.variant, r2(e.tint), r2(e.ta), r2(e.tumble), r2(e.ax.x), r2(e.ax.y), r2(e.ax.z)]); }
      else if (Math.abs(e.x - k[0]) + Math.abs(e.y - k[1]) > 0.05 || fl !== k[2]) { k[0] = e.x; k[1] = e.y; k[2] = fl; Rm.push([e.id, r2(e.x), r2(e.y), fl]); }
    }
    const Rx = []; for (const id of sent.keys()) if (!live.has(id)) { Rx.push(id); sent.delete(id); }
    if (Rm.length) s.Rm = Rm; if (Rx.length) s.Rx = Rx;
  }
  // bullets / pickups / beams
  const B = W.B, n = Math.min(B.n, 600), bl = (s.B = new Array(n * 5));
  for (let i = 0, j = 0; i < n; i++) { bl[j++] = r1(B.x[i]); bl[j++] = r1(B.y[i]); bl[j++] = r1(B.vx[i]); bl[j++] = r1(B.vy[i]); bl[j++] = B.team[i] + B.col[i] * 4 + Math.min(40, Math.round(B.size[i] * 10)) * 64; }
  const K = (s.K = []); for (let i = 0, m = Math.min(W.PK.length, 160); i < m; i++) { const k = W.PK[i]; K.push(r1(k.x), r1(k.y), r1(k.vx), r1(k.vy), k.kind + (k.life < 3 ? 2 : 0)); }
  if (W.beams.length) s.Bm = W.beams.map((b) => [r1(b.x1), r1(b.y1), r1(b.x2), r1(b.y2), b.w, b.col, r2(b.life), b.max]);
  // mission-specific visuals (arc fence, Lantern + its pulse waves, salvage beacon) are drawn by a script hook on the host: ship the sprites
  if (W.hooks.draw || W.hooks.sideDraw) { const D = []; const cap = { add: (...a) => { if (D.length < 90) D.push(a.map((v) => (typeof v === 'number' ? r2(v) : v))); }, line: (...a) => { if (D.length < 90) D.push(['L', ...a.map((v) => r2(v))]); } }; try { if (W.hooks.draw) W.hooks.draw(cap, W.time); if (W.hooks.sideDraw) W.hooks.sideDraw(cap, W.time); } catch (e) { /* cosmetic */ } if (D.length) s.Hd = D; }
  if (rec.ev.length) { s.ev = rec.ev; rec.ev = []; }
  return s;
}

// ═════════════════════════════════════════ GUEST ═════════════════════════════════════════
const Gs = { host: null, lastMsg: 0, joinedAt: 0, epoch: -1, ready: false, you: -1, map: new Map(), rocks: new Map(), players: new Map(), stamp: 0, lastSnap: 0, interval: SNAP, me: null, k: 0, v: 0, t: 0, lastSend: 0, info: null, entering: false };

function guestCleanup() { Gs.host = null; Gs.ready = false; Gs.me = null; Gs.map.clear(); Gs.rocks.clear(); Gs.players.clear(); }
function guestLost(why) {
  if (net.role !== 'guest') return;
  const st = ctx.G.state;
  net.leave();
  ui.toast(why || 'Connection lost', 'bad');
  if (st === 'net') { document.body.classList.remove('playing'); ctx.toHub(); }
}
function guestMsg(id, t, d) {
  if (t === 'hello') { if (!Gs.host && d && d.code === net.code) { Gs.host = id; Gs.lastMsg = performance.now(); if (d.kind) net.kind = d.kind; tr.send('join', { build: { frame: S.frame, loadout: S.loadout, tune: S.tune } }, id); } return; }
  if (id !== Gs.host) return;
  Gs.lastMsg = performance.now();
  if (t === 'welcome') { const w = document.getElementById('net-wait'); if (w) w.textContent = `Connected to ROOM ${net.code} — waiting for the host to ${net.kind === 'duel' ? 'start the duel' : 'launch'}`; setBadge(); ui.toast(`Linked to room <b>${net.code}</b>`, 'rare'); }
  else if (t === 'full') { net.leave(); ui.toast('That room is full', 'bad'); }
  else if (t === 'ping') tr.send('pong', 0, Gs.host);
  else if (t === 'start') guestStart(d);
  else if (t === 'x') { if (Gs.ready && d && d.ep === Gs.epoch) applySnap(d); }
  else if (t === 'end') guestEnd(d);
  else if (t === 'note') { if (d && d.text) ui.toast(d.text); }
  else if (t === 'abort') { if (ctx.G.state === 'net' && d && d.ep === Gs.epoch) { Gs.ready = false; document.body.classList.remove('playing'); ui.toast('The host left the mission'); ctx.toHub({ after: showWaiting }); } }
  else if (t === 'bye') guestLost('The host closed the room');
}
function guestStart(d) {
  Gs.epoch = d.ep; Gs.ready = false; Gs.info = d; Gs.you = d.you;
  closeModal();
  for (const m of document.querySelectorAll('#ui > .menu, #ui > .modal')) m.remove(); // a debrief or dialog left open
  const ep = d.ep;
  ctx.netEnter(() => {
    if (net.role !== 'guest' || Gs.epoch !== ep) return false;
    W.reset({ bound: d.bound, theme: d.theme, seed: d.seed, mode: d.mode });
    Gs.map.clear(); Gs.rocks.clear(); Gs.players.clear(); Gs.me = null; Gs.stamp = 0; Gs.lastSnap = performance.now(); Gs.interval = SNAP;
    W.players = []; W.camSkip = (p) => !!Gs.me && p !== Gs.me;
    gfx.cam.th = 42 * S.settings.zoom;
    const h = d.hud || {};
    Gs.pendingHud = h;
    hud.hint(h.hint || ''); hud.timer(h.timer || '');
    if (d.music != null) audio.music(d.music);
    if (d.banner) hud.banner(...d.banner);
    Gs.ready = true; tr.send('ready', ep, Gs.host);
    return true;
  });
}
async function guestEnd(d) {
  if (ctx.G.state !== 'net' || d.ep !== Gs.epoch) return;
  const G = ctx.G, ep = Gs.epoch, r = d.r; Gs.ready = false;
  G.state = 'netdebrief'; input.setMode('ui'); document.body.classList.remove('playing'); closeModal();
  let kind = 'story', title = (Gs.info && Gs.info.title) || 'Sortie complete', pay = 0, payLabel = '', note = 'Co-op assist: the salvage is yours, the story is the host\'s.', scrap = r.scrap, rating = r.rating, bonus = r.bonus || 0;
  if (r.id === 'contract') { kind = 'contract'; title = 'Paid in full'; pay = Math.round((120 + 90 * (d.threat || 1)) * 0.5); payLabel = 'Wingman\'s half'; note = ''; }
  else if (r.id === 'duel') {
    kind = 'duel'; scrap = 0; rating = null; bonus = 0; note = '';
    if (d.netDuel) { const won = !d.duelWon; title = won ? 'Victory' : 'Defeat'; if (won) S.duel.wins++; else S.duel.losses++; } else title = 'Simulation over';
  }
  const bonusScrap = Math.round((scrap + pay) * bonus), total = scrap + pay + bonusScrap;
  addScrap(total); S.stats.missions++; save();
  await new Promise((res) => setTimeout(res, 500));
  if (Gs.epoch !== ep || G.state !== 'netdebrief') return;
  await showDebrief({ ...r, threat: d.threat || 1, kind, title, scrap, pay, payLabel, bonusScrap, total, unlocks: [], note, rating });
  if (Gs.epoch !== ep || G.state !== 'netdebrief') return;
  ctx.toHub({ after: () => { if (net.role === 'guest') showWaiting(); } });
}

// ── replica construction ──
const ref = (id) => (id ? Gs.map.get(id) || Gs.rocks.get(id) || null : null);
function drop(e) { e.dead = true; if (e.mesh) W.root.remove(e.mesh); Gs.map.delete(e.id); }
function mkPlayer(row) {
  const [index, id, frame, loadout, tune, team, maxHp] = row;
  let st; try { st = computeStats(frame, loadout, tune || {}); } catch { st = computeStats(S.frame, S.loadout, S.tune); }
  const mine = index === Gs.you;
  const e = { type: 'player', kind: 'player', index, id, x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, r: st.radius, team, st, hp: maxHp, maxHp, shield: st.shield, heat: 0, lock: 0, kicks: st.kicks, kicking: 0, iframes: 0, charge: 0,
    aim: 0, aimX: 0, aimY: 0, rot: 0, prot: 0, trot: 0, roll: 0, down: false, revive: 0, flashT: 0, engT: 0, beam: null, _beam: null, _new: true,
    tether: { state: 0, target: null, len: 0, t: 0, ax: 0, ay: 0 }, inp: mine ? input.players[0] : DUMMY_INP, bot: mine ? null : DUMMY_INP, color: PCOL[index] || COL.amber, sig: JSON.stringify([frame, loadout, tune]) };
  e.mesh = buildModel(st.model, { radius: st.radius }); e.mesh.rotation.order = 'ZYX'; e.mesh.scale.setScalar(VIS); e.bodyMesh = e.mesh.getObjectByName('body');
  return e;
}
function mkEnemy(row) {
  const kind = row[1], def = ENEMIES[kind] || ENEMIES.mite, ex = row[11] || {};
  const e = { type: 'enemy', kind, def, x: row[2], y: row[3], r: ex.r || def.r, team: TEAM.ENEMY, rot: row[4], hp: row[5], maxHp: row[6], shield: 0, state: '', st: 0, stun: 0, hurtT: 0, thrownT: 0, flashT: 0, links: null, parts: [], cable: null };
  e.mesh = buildModel(def.model || kind, { radius: def.r }); e.mesh.position.set(e.x, e.y, 0); e.mesh.rotation.order = 'ZYX'; if (def.r < 2) e.mesh.scale.setScalar(VIS); if (kind === 'echoling') e.baseMat = MAT_ECHOLING;
  e.bodyMesh = e.mesh.getObjectByName('body');
  return e;
}
function mkProp(row) {
  const kind = row[1], fixed = !!(row[5] & 2), r = row[6], seed = row[7];
  const e = { type: 'prop', kind, x: row[2], y: row[3], r, team: TEAM.NEUTRAL, fixed, rot: row[4] || 0, spin: 0, seed, arm: 1, body: fixed ? {} : null, hp: Infinity };
  e.mesh = buildModel(kind, { radius: kind === 'wreck' ? r : undefined, seed: seed || undefined });
  e.mesh.position.set(e.x, e.y, row[8] || 0); e.mesh.rotation.z = e.rot;
  if (kind === 'wreck') { const b = e.mesh.getObjectByName('body'); if (b) b.material = MAT_WRECK; const g = e.mesh.getObjectByName('glow'); if (g) g.visible = false; e.mesh.rotation.x = (seed || 0) % 2 ? 0.25 : -0.2; }
  return e;
}
function upsert(id, row, make) {
  let e = Gs.map.get(id);
  if (!e) { e = make(row); e.id = id; e._new = true; if (e.flashT === undefined) e.flashT = 0; Gs.map.set(id, e); if (e.mesh) W.root.add(e.mesh); }
  e._seen = Gs.stamp; return e;
}
function place(e, x, y, a) {
  if (e._new || Math.abs(x - e.x) + Math.abs(y - e.y) > 40) { e.px = e.x = x; e.py = e.y = y; e._new = false; }
  else { e.px += (e.x - e.px) * a; e.py += (e.y - e.py) * a; e.x = x; e.y = y; }
}
function mkRock(k) { return { type: 'rock', kind: 'rock', id: k[0], x: k[1], y: k[2], px: k[1], py: k[2], r: k[4], variant: k[5] | 0, tint: k[6], ta: k[7], tumble: k[8], ax: new THREE.Vector3(k[9], k[10], k[11]).normalize(), team: TEAM.NEUTRAL, hostile: 0, tetheredBy: null, body: {} }; }

function applySnap(s) {
  const now = performance.now(), a = net.alpha, me0 = Gs.me;
  const gap = now - Gs.lastSnap; Gs.lastSnap = now; Gs.interval = clamp(Gs.interval * 0.8 + (gap / 1000) * 0.2, 0.04, 0.2);
  Gs.stamp++;
  W.time = s.t; W.stats.scrap = s.s[0]; W.combo = s.s[1]; W.frozen = !!s.s[2]; W.zoomBias = s.s[3] || 0; W.hold = !!s.s[4];
  W.focus = s.fo ? { x: s.fo[0], y: s.fo[1], w: s.fo[2] } : null;
  W.camLock = s.cl ? { x: s.cl[0], y: s.cl[1], h: s.cl[2] } : null;
  // rocks first (things tether to them)
  if (s.R) { const keep = new Set(); for (const k of s.R) { keep.add(k[0]); let e = Gs.rocks.get(k[0]); const row = [k[0], k[1], k[2], k[11], k[3], k[4], k[5], k[6], k[7], k[8], k[9], k[10]]; if (!e) { e = mkRock(row); Gs.rocks.set(e.id, e); } else { e.px = e.x; e.py = e.y; e.x = k[1]; e.y = k[2]; } e.hostile = k[11] & 1 ? 0.3 : 0; e.tetheredBy = k[11] & 2 ? true : null; } for (const [id, e] of Gs.rocks) if (!keep.has(id)) { e.dead = true; Gs.rocks.delete(id); } }
  if (s.Rm) for (const k of s.Rm) { let e = Gs.rocks.get(k[0]); if (!e) { if (k.length < 6) continue; e = mkRock(k); Gs.rocks.set(e.id, e); } else { e.px += (e.x - e.px) * a; e.py += (e.y - e.py) * a; e.x = k[1]; e.y = k[2]; } e.hostile = k[3] & 1 ? 0.3 : 0; e.tetheredBy = k[3] & 2 ? true : null; e._mv = Gs.stamp; }
  if (s.Rx) for (const id of s.Rx) { const e = Gs.rocks.get(id); if (e) { e.dead = true; Gs.rocks.delete(id); } }
  for (const e of Gs.rocks.values()) if (e._mv !== Gs.stamp && (e.px !== e.x || e.py !== e.y)) { e.px = e.x; e.py = e.y; }
  // player builds
  if (s.pb) {
    const live = new Set();
    for (const row of s.pb) {
      live.add(row[1]); let e = Gs.map.get(row[1]);
      if (e && e.sig !== JSON.stringify([row[2], row[3], row[4]])) { drop(e); e = null; }
      if (!e) { e = mkPlayer(row); Gs.map.set(e.id, e); W.root.add(e.mesh); }
      e.team = row[5]; e.maxHp = row[6]; Gs.players.set(row[0], e);
    }
    for (const [idx, e] of Gs.players) if (!live.has(e.id)) { drop(e); Gs.players.delete(idx); }
    Gs.me = Gs.players.get(Gs.you) || null;
  }
  for (const k of s.P) {
    const e = Gs.players.get(k[0]); if (!e) continue; e._seen = Gs.stamp;
    const wasHp = e.hp, wasNew = e._new;
    place(e, k[1], k[2], a); e.vx = k[3]; e.vy = k[4]; e.trot = k[5];
    if (e !== Gs.me || wasNew) { if (wasNew) e.aim = e.rot = k[5]; }
    e.hp = k[6]; e.shield = k[7]; e.heat = k[8]; e.lock = k[9]; e.kicks = k[10];
    e.down = !!(k[11] & 1); e.kicking = k[11] & 2 ? 1 : 0; e.iframes = k[11] & 4 ? 1 : 0; if (k[11] & 8) e.flashT = 0.09;
    e.revive = k[12]; e.charge = k[13]; if (e !== Gs.me) e.roll = k[14];
    e._t = k; e._beam = k[21] || null;
    if (e === Gs.me && !wasNew && e.hp < wasHp - 0.5) { const d = wasHp - e.hp; gfx.addShake(clamp(d / 45, 0.15, 0.6)); gfx.flash(0xff2030, clamp(d / 30, 0.3, 0.9)); gfx.chroma(0.5); input.rumble(0, 0.8, 0.6, 160); }
  }
  // enemies
  for (const k of s.E) {
    const e = upsert(k[0], k, mkEnemy), ex = k[11] || {}, f = k[10];
    if (!e._new) e.prot = e.prot + angDiff(e.rot, e.prot) * a; else e.prot = k[4];
    place(e, k[2], k[3], a); e.rot = k[4];
    if (k[5] < e.hp - 0.01) e.flashT = 0.07;
    e.hp = k[5]; e.maxHp = k[6]; e.shield = k[7]; e.state = k[8]; e.st = k[9];
    e.hurtT = f & 1 ? 0.6 : 0; e.tetheredBy = f & 2 ? true : null; e.immune = !!(f & 4); e.latch = f & 8 ? true : null; e.stun = f & 16 ? 0.5 : 0; e.held = f & 32 ? 0.25 : 0;
    e.z = ex.z || 0; e.roll = ex.roll || 0; e.beep = ex.beep || 0; e.novaT = ex.novaT || 0; e.shieldMax = ex.sm || 0; e.phase = ex.ph || 0; e.linkT = ex.lk ? 0.3 : 0; e.lanceT = ex.lt || 0; e.lanceA = ex.la || 0; if (ex.im !== undefined || e.kind === 'frigate') e.immune = !!ex.im;
    e._ex = ex;
  }
  // props / missiles / drones
  for (const k of s.O) { const e = upsert(k[0], k, mkProp); place(e, k[2], k[3], a); e.tetheredBy = k[5] & 1 ? true : null; e.arm = k[5] & 4 ? 0 : 1; e.active = !!(k[5] & 8); }
  for (const k of s.M) { const e = upsert(k[0], k, () => ({ type: 'missile', kind: 'missile', x: k[1], y: k[2], r: 0.3, rot: k[3], mesh: buildModel('missile') })); place(e, k[1], k[2], a); e.rot = k[3]; }
  for (const k of s.D) { const e = upsert(k[0], k, () => (k[1] ? { type: 'pip', kind: 'pip', x: k[2], y: k[3], r: 0.35, rot: k[4], mesh: buildModel('pip') } : { type: 'drone', kind: 'drone', x: k[2], y: k[3], r: 0.4, rot: k[4], mesh: buildModel('drone') })); place(e, k[2], k[3], a); e.rot = k[4]; }
  for (const e of [...Gs.map.values()]) if (e._seen !== Gs.stamp) { if (e.type === 'player') { for (const [i, p] of Gs.players) if (p === e) Gs.players.delete(i); if (Gs.me === e) Gs.me = null; } drop(e); }
  // cross references
  for (const k of s.E) { const e = Gs.map.get(k[0]), ex = e._ex; const ct = ref(ex.cable); e.cable = ct ? { target: ct } : null; e.links = ex.links ? ex.links.map(ref).filter(Boolean) : null; e.parts = ex.parts ? ex.parts.map(ref).filter(Boolean) : []; const tp = ex.tractor != null ? Gs.players.get(ex.tractor) : null; e.tractor = tp ? { p: tp } : null; }
  for (const p of Gs.players.values()) { const k = p._t; if (!k) continue; const t = p.tether, tg = k[15] === 1 ? ref(k[16]) : null; t.state = k[15] === 1 && !tg ? 0 : k[15]; t.target = tg; t.len = k[17]; t.ax = k[18]; t.ay = k[19]; t.t = k[20]; }
  // world lists (own ship first so camera + HUD markers centre on it)
  const me = Gs.me, pl = [...Gs.players.values()].sort((x, y) => x.index - y.index);
  W.players = me ? [me, ...pl.filter((p) => p !== me)] : pl;
  if (me && !me0) { gfx.cam.x = me.x; gfx.cam.y = me.y; }
  const ents = [...Gs.map.values()];
  W.enemies = ents.filter((e) => e.type === 'enemy'); W.props = ents.filter((e) => e.type === 'prop'); W.missiles = ents.filter((e) => e.type === 'missile'); W.drones = ents.filter((e) => e.type === 'drone');
  W.pip = ents.find((e) => e.type === 'pip') || null;
  W.rocks = [...Gs.rocks.values()]; W.ents = ents.concat(W.rocks);
  try { W._hash(); } catch {}
  // bullets / pickups / beams
  const B = W.B, bl = s.B || [], n = Math.min((bl.length / 5) | 0, B.x.length);
  for (let i = 0, j = 0; i < n; i++) { B.x[i] = bl[j++]; B.y[i] = bl[j++]; B.vx[i] = bl[j++]; B.vy[i] = bl[j++]; const pk = bl[j++]; B.team[i] = pk & 3; B.col[i] = (pk >> 2) & 15; B.size[i] = (pk >> 6) / 10; }
  B.n = n;
  const K = s.K || [], PK = (W.PK = []); for (let j = 0; j < K.length; j += 5) PK.push({ x: K[j], y: K[j + 1], vx: K[j + 2], vy: K[j + 3], kind: K[j + 4] & 1, life: K[j + 4] & 2 ? 2 : 10, val: 0 });
  W.beams = s.Bm ? s.Bm.map((b) => ({ x1: b[0], y1: b[1], x2: b[2], y2: b[3], w: b[4], col: b[5], life: b[6], max: b[7] })) : [];
  Gs.hd = s.Hd || null; W.hooks.draw = Gs.hd ? (A) => { const D = Gs.hd; if (D) for (const d of D) { if (d[0] === 'L') A.line(d[1], d[2], d[3], d[4], d[5], d[6], d[7], d[8], d[9], d[10]); else A.add(...d); } } : null;
  net.alpha = 0;
  if (Gs.pendingHud) { const h = Gs.pendingHud; Gs.pendingHud = null; playEv(['ho', h.obj || '', h.target]); if (h.boss) playEv(['hB', h.boss, h.bossName]); }
  if (s.ev) for (const ev of s.ev) { try { playEv(ev); } catch (e) { console.warn('[net] event', ev && ev[0], e); } }
}
const un = (v) => (v === null ? undefined : v);
function playEv(ev) {
  switch (ev[0]) {
    case 'f': { const f = fx[FXN[ev[1]]]; if (f) f.apply(fx, ev.slice(2).map(un)); break; }
    case 's': audio.sfx(ev[1], ev[2] || undefined); break;
    case 'm': audio.music(ev[1]); break;
    case 'hs': hud.say(ev[1], ev[2] || {}); break;
    case 'hb': hud.bark(ev[1]); break;
    case 'ho': { const t = ev[2]; hud.objective(ev[1], t ? (typeof t === 'object' ? t : ref(t)) : null); break; }
    case 'hh': hud.hint(ev[1]); break;
    case 'ht': hud.timer(ev[1]); break;
    case 'hB': { const e = ref(ev[1]); if (e && e.def) { if (ev[2] && ev[2] !== e.def.name) e.def = { ...e.def, name: ev[2] }; hud.boss(e); } else hud.boss(null); break; }
    case 'hn': hud.banner(ev[1], ev[2], ev[3]); break;
    case 'hc': hud.cine(!!ev[1]); break;
    case 'hp': hud.pop(ev[1], ev[2], ev[3], ev[4]); break;
  }
}

function guestFrame(rdt) {
  const G = ctx.G, now = performance.now(); if (!Gs.ready) return;
  net.alpha = Math.min(1, (now - Gs.lastSnap) / 1000 / Gs.interval);
  W.time += rdt;
  const B = W.B; for (let i = 0; i < B.n; i++) { B.x[i] += B.vx[i] * rdt; B.y[i] += B.vy[i] * rdt; }
  const dk = Math.exp(-2.2 * rdt); for (const k of W.PK) { k.x += k.vx * rdt; k.y += k.vy * rdt; k.vx *= dk; k.vy *= dk; }
  for (let i = W.beams.length - 1; i >= 0; i--) { W.beams[i].life -= rdt; if (W.beams[i].life <= 0) W.beams.splice(i, 1); }
  for (const e of W.rocks) e.ta += e.tumble * rdt;
  const me = Gs.me, inp = input.players[0];
  // local aim for the own ship (sent to the host, shown immediately)
  if (me && !G.paused) {
    let target = me.aim;
    if (inp.aimScreen) { const w = gfx.screenToWorld(inp.aimScreen.x, inp.aimScreen.y); me.aimX = w.x; me.aimY = w.y; const x = me.px + (me.x - me.px) * net.alpha, y = me.py + (me.y - me.py) * net.alpha; target = Math.atan2(w.y - y, w.x - x); }
    else if (inp.aimMag > 0) target = Math.atan2(inp.ay, inp.ax);
    else if (inp.mx * inp.mx + inp.my * inp.my > 0.2 && !inp.fire) target = Math.atan2(inp.my, inp.mx);
    const turn = inp.aimScreen ? 34 : 20, d = angDiff(target, me.aim); me.aim += clamp(d, -turn * rdt, turn * rdt);
    if (W.frozen || me.down) me.aim = me.trot;
    me.rot = me.aim;
    const lat = clamp(-(-me.vx * Math.sin(me.aim) + me.vy * Math.cos(me.aim)) * 0.02, -0.5, 0.5); me.roll += (lat - me.roll) * Math.min(1, rdt * 6);
  }
  for (const p of W.players) {
    if (!p) continue;
    if (p !== me) { p.aim += angDiff(p.trot, p.aim) * Math.min(1, rdt * 18); p.rot = p.aim; }
    p.flashT -= rdt; p.beam = p._beam;
    const sp = Math.hypot(p.vx, p.vy); p.engT -= rdt;
    if (!p.down && sp > 1.5 && p.engT <= 0) { p.engT = 0.016; const eng = p.mesh.userData.engines || [], c = Math.cos(p.aim), s = Math.sin(p.aim), x = p.px + (p.x - p.px) * net.alpha, y = p.py + (p.y - p.py) * net.alpha; for (const g of eng) fx.engine(x + (g.x * c - g.y * s) * VIS, y + (g.x * s + g.y * c) * VIS, Math.atan2(p.vy, p.vx), sp, p.color, 0.8 + sp * 0.02); }
    if (p.down && Math.random() < 0.2) fx.puff(p.x, p.y, 1, COL.smoke, 1, 1, 1, 0.5);
  }
  for (const m of W.missiles) if (Math.random() < 0.7) fx.p(m.px + (m.x - m.px) * net.alpha, m.py + (m.y - m.py) * net.alpha, { life: 0.3, s0: 0.5, s1: 0.1, col: COL.orange, a: 0.7, drag: 1 });
  // HUD-level buttons (mirrors main's play branch)
  if (inp.interactQ) { inp.interactQ = false; hud.skip(); }
  if (inp.zoomStep) { inp.zoomStep = 0; const z = S.settings.zoom; S.settings.zoom = z < 0.8 ? 1 : z < 1.3 ? 1.6 : 0.6; }
  if (inp.zoom) { S.settings.zoom = Math.max(0.45, Math.min(2.4, S.settings.zoom * (1 + inp.zoom * 0.08))); inp.zoom = 0; }
  // inputs → host
  if (inp.kickQ) { inp.kickQ = false; Gs.k++; } if (inp.ventQ) { inp.ventQ = false; Gs.v++; } if (inp.tetherQ) { inp.tetherQ = false; Gs.t++; }
  if (now - Gs.lastSend >= 15 && tr && Gs.host) {
    Gs.lastSend = now;
    const hold = !(S.settings.toggleTether || inp.device === 'touch');
    tr.send('i', [r2(inp.mx), r2(inp.my), me ? r2(me.aim) : 0, inp.fire ? 1 : 0, inp.alt ? 1 : 0, inp.tether ? 1 : 0, Gs.k, Gs.v, Gs.t, hold ? 1 : 0], Gs.host);
  }
  audio.intensity(Math.min(1, W.enemies.length / 14));
}

// debugging / tests
if (typeof window !== 'undefined' && /[?&]agent=1/.test(location.search)) {
  window.__bpNet = { info: () => ({ role: net.role, kind: net.kind, code: net.code, guests: H.peers.size, linked: !!Gs.host, ready: Gs.ready, you: Gs.you, state: ctx && ctx.G.state,
    players: W.players.filter(Boolean).map((p) => ({ index: p.index, x: r2(p.x), y: r2(p.y), hp: p.hp, remote: !!p.remote, aim: r2(p.aim) })), me: Gs.me ? { index: Gs.me.index, x: r2(Gs.me.x), y: r2(Gs.me.y), hp: Gs.me.hp } : null,
    enemies: W.enemies.length, rocks: W.rocks.length, props: W.props.length, bullets: W.B.n, pickups: W.PK.length, scrap: W.stats.scrap, obj: hud.objText, time: r2(W.time), meshes: W.root ? W.root.children.length : 0 }) };
}
