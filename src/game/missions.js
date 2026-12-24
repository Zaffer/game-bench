// BAD PENNY — mission scripting. Each mission is a generator: `yield fn` waits until fn() is true (checked every sim step),
// `yield seconds` waits. Story beats are soft-scripted: the player keeps control except for brief freezes.
import { W, TEAM, rnd } from './world.js';
import { hud } from '../ui/hud.js';
import { fx, COL } from '../gfx/fx.js';
import { gfx } from '../gfx/renderer.js';
import { SHAPE } from '../gfx/sprites.js';
import { audio } from '../core/audio.js';
import { S } from '../core/save.js';
import { MISSION_BRIEFS, COMMS } from '../story/script.js';
import { ENEMIES } from './enemies.js';
import { makeVortex } from '../gfx/bursts.js';
import RAPIER from '@dimforge/rapier2d-compat';

const TAU = Math.PI * 2;
const P = () => W.players[0];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const nearestPlayerDist = (t) => { let d = 1e9; for (const p of W.players) if (p && !p.down) d = Math.min(d, dist(p, t)); return d; };
const anyPlayer = (fn) => W.players.some((p) => p && fn(p));
const G = (s) => hud.glyphs(s);

export const Mission = {
  id: null, def: null, gen: null, waitFn: null, waitT: 0, done: false, failed: null, result: null, onEnd: null, t: 0,
  cp: 0, bank: 0, rescues: 2, retries: 0,

  start(id, opts = {}) {
    const def = MISSIONS[id]; this.id = id; this.def = def; this.done = false; this.failed = null; this._reviveAt = 0; this._failAt = 0; this.result = null; this.t = 0; this.opts = opts;
    this.cp = opts.cp || 0; this.bank = opts.bank || 0; this.retries = opts.retries || 0;
    if (this.cp >= 1) sideDone = new Set(sideBanked); else { sideDone = new Set(); sideBanked = new Set(); }
    W.coopScale = 1;
    W.drink = S.flags.drink || null; if (S.flags.drink) { S.flags.drink = null; }
    W.reset({ bound: def.bound || 120, theme: def.theme, seed: def.seed || 1, mode: def.mode || 'mission' });
    hud.reset();
    def.setup(opts);
    W.dmgScale = def.dmg || 1 + ((def.tough || 1) - 1) * 0.4;
    { const ref = { m4: 75, m5: 95, m6: 105, contract: 115 }[id], p0 = W.players[0]; W.bossScale = ref && p0 ? Math.max(1, Math.min(2.1, p0.st.dps / ref)) : 1; } // a boss is a boss whatever you bolted on: big guns buy speed, not a skip // later missions hit harder as well as soak more
    W.stats.scrap = this.bank;
    W.hooks.playerDown = (p) => this._down(p);
    this._refill();
    this.gen = def.script(opts); this.waitFn = null; this.waitT = 0;
    audio.music(def.music || 'calm');
    // an honest warning beats a wall: if the fit is far below what this job expects, Tam says so before the shooting starts
    { const need = { m3: 44, m4: 52, m5: 62, m6: 70 }[id], p0 = W.players[0]; if (need && p0 && p0.st.dps < need && !this.cp) { hud.say([{ who: 'tam', text: "Rook. You are flying a stock gun into THIS. You have scrap, I have blueprints." }, { who: 'tam', text: "Pause. Go home. Hangar. I am not scraping you off a rock today." }], { keep: true }); hud.hint('UNDERGUNNED for this job — pause, return to the Penny, build and fit upgrades in the HANGAR', 12); } }
    const b = MISSION_BRIEFS[id];
    if (b && !def.noBanner) hud.banner(b.title, this.cp ? 'checkpoint' : def.sub || '', this.cp ? 2000 : 2800);
  },
  /** Pip can drag you clear a couple of times per checkpoint. Story: always. Brutal: never. The tutorial: always. */
  _refill() { const d = S.settings.difficulty; this.rescues = this.def.mode === 'duel' ? Infinity : this.def.safe || d === 'story' ? Infinity : d === 'brutal' ? 0 : 3; hud.setRescues(this.rescues); },
  checkpoint(n) { if (n <= this.cp) return; this.cp = n; this.bank = Math.round(W.stats.scrap); sideBanked = new Set(sideDone); this._refill(); for (const p of W.players) if (p && !p.down) { p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.35); } if (W.pop && W.players[0]) W.pop(W.players[0].x, W.players[0].y + 3, 'CHECKPOINT', 'teal'); audio.sfx('objective', { vol: 0.4, pitch: 0.8 }); },

  _down(p) {
    hud.say(COMMS.player_down, { pool: true });
    const other = W.players.find((q) => q && q !== p && !q.down && !q.dead); // [net] works for 3 pilots too
    const solo = !other || other.down;
    if (W.mode === 'duel') return;
    if (!solo) return;
    if (this.rescues > 0) { this.rescues--; hud.setRescues(this.rescues); this._reviveAt = W.time + 1.9; } // sim-time, so it behaves the same at any game speed
    else this._failAt = W.time + 2.2;
  },
  _revive() {
    this._reviveAt = 0;
    if (this.done || this.failed || !W.players[0]) return;
    // Pip drags you clear; Tam's field patch. The fight goes on — bosses claw back a little.
    const boss = W.enemies.find((e) => e.def.boss);
    const heal = S.settings.difficulty === 'story' ? 0 : 0.08;
    if (boss && !boss.dead) boss.hp = Math.min(boss.maxHp, boss.hp + boss.maxHp * heal);
    for (const q of W.players) if (q && q.down) W.revivePlayer(q, 1);
    W.stats.scrap = Math.round(W.stats.scrap * 0.85);
    hud.say(COMMS.retry, { pool: true });
    if (W.pop && W.players[0]) W.pop(W.players[0].x, W.players[0].y + 3, this.rescues > 0 ? 'PIP RESCUE' : 'LAST RESCUE', 'teal');
  },

  update(dt) {
    if (!this.gen || this.done || this.failed) return;
    this.t += dt;
    if (this._reviveAt && W.time >= this._reviveAt) this._revive();
    if (this._failAt && W.time >= this._failAt) { this._failAt = 0; if (W.players.every((q) => !q || q.down)) { this.fail('No rescues left. Pip could not reach you in time.'); return; } }
    // co-op: scale as soon as a second pilot is in
    { const n = W.players.filter((q) => q && !q.dead).length; const want = W.mode !== 'duel' ? 1 + 0.55 * Math.max(0, n - 1) : 1; if (W.coopScale !== want) W.coopScale = want; } // [net] 1.55 for two pilots, 2.1 for three
    let guard = 0;
    while (guard++ < 20) {
      if (this.waitFn) { if (!this.waitFn()) return; this.waitFn = null; }
      if (this.waitT > 0) { this.waitT -= dt; if (this.waitT > 0) return; }
      const r = this.gen.next();
      if (r.done) { this.done = true; this.result = this._result(); if (this.onEnd) this.onEnd(this.result); return; }
      const v = r.value;
      if (typeof v === 'number') this.waitT = v; else if (typeof v === 'function') this.waitFn = v;
    }
  },
  fail(reason) { if (this.failed || this.done) return; this.failed = reason; hud.cine(false); W.hold = false; if (this.onFail) this.onFail(reason); },

  _result() {
    const st = W.stats, par = this.def.par || 360, p = W.players[0];
    const hullF = p ? p.hp / p.maxHp : 0, clean = st.deaths === 0 && this.retries === 0;
    const style = st.slingKills >= 2 || st.ventKills >= 5; // A and S are earned with the brain, not just the trigger
    let score = 2; if (clean && style) score++; if (clean && hullF >= 0.6 && st.slingKills >= 3 && st.ventKills >= 3) score++;
    if (st.deaths > 2 || this.retries > 0) score--; if (st.time > par * 1.6) score--;
    if (this.def.safe) score = Math.min(score, 3); // the tutorial never hands out an S
    const rating = ['D', 'C', 'B', 'A', 'S'][Math.max(0, Math.min(4, score))];
    const bonus = rating === 'S' ? 0.5 : rating === 'A' ? 0.25 : 0;
    let worst = '', wv = 0; for (const k in st.by || {}) if (st.by[k] > wv) { wv = st.by[k]; worst = k; }
    return { id: this.id, worst, side: st.side || 0, time: st.time, kills: st.kills, deaths: st.deaths, retries: this.retries, slingKills: st.slingKills, ventKills: st.ventKills, scrap: Math.round(st.scrap), rating, bonus };
  },
};

// ── script helpers ───────────────────────────────────────────────────────────
const say = (k) => hud.say(k);
const tut = (k) => hud.say(k, { tut: true });
const quiet = () => !hud.busy;
function* sayWait(k) { hud.say(k); yield quiet; }
/** A staged story beat: the world holds its breath, letterbox in, camera goes where the story is. */
function* beat(key, cam, o = {}) {
  W.hold = true; hud.cine(true); hud.flush(); if (cam) W.camLock = cam;
  yield o.pre ?? 1.0; if (typeof key === 'function') yield* key(); else yield* sayWait(key); yield o.post ?? 0.5;
  if (!o.keep) { hud.cine(false); W.camLock = null; W.hold = false; }
}
function endBeat() { hud.cine(false); W.camLock = null; W.hold = false; }
const allDead = (arr) => () => arr.every((e) => e.dead);
const fieldClear = () => W.enemies.length === 0;
function warp(x, y, aim) { let i = 0; for (const p of W.players) { if (!p) continue; const px = x + i * 3, py = y - i * 3; p.x = p.px = px; p.y = p.py = py; p.body.setTranslation({ x: px, y: py }, true); p.body.setLinvel({ x: 0, y: 0 }, true); if (aim !== undefined) p.aim = p.rot = aim; i++; } gfx.cam.x = x; gfx.cam.y = y; if (W.pip) { W.pip.x = x - 2; W.pip.y = y - 2; } }
/** Spawn a wave around a centre, out of sight where possible. list: [['mite',5],...] */
function wave(list, { x, y, rmin = 34, rmax = 46, arc = TAU, dir = null, opts = {} } = {}) {
  const p = P(); const cx = x ?? p.x, cy = y ?? p.y; const out = [];
  const base = dir ?? rnd(TAU);
  for (const [kind, n] of list) for (let i = 0; i < n; i++) {
    let px = 0, py = 0, tries = 0;
    do { const a = base + (Math.random() - 0.5) * arc, d = rnd(rmin, rmax); px = cx + Math.cos(a) * d; py = cy + Math.sin(a) * d; } while (tries++ < 12 && (Math.hypot(px, py) > W.bound - 4 || blocked(px, py, ENEMIES[kind].r)));
    const e = W.spawnEnemy(kind, px, py, { ...opts, hpMul: (opts.hpMul || 1) * (ENEMIES[kind].boss ? 1 : (Mission.def && Mission.def.tough) || 1) }); if (e) out.push(e);
  }
  audio.sfx('warp', { vol: 0.5 });
  return out;
}
function blocked(x, y, r) { for (const o of W.rocks) if (Math.hypot(o.x - x, o.y - y) < o.r + r + 0.5) return true; for (const o of W.props) if (o.fixed && Math.hypot(o.x - x, o.y - y) < o.r + r + 0.5) return true; return false; }
function player(x, y) { const p = W.spawnPlayer(0, x, y); W.spawnPip(p); gfx.cam.x = x; gfx.cam.y = y; return p; }
/** Late-join / keep P2 in sync (called from main each frame). */
export function ensureP2(active) {
  if (W.mode !== 'mission' || !W.players[0]) return;
  const q = W.players[1];
  if (active && !q) { const p = W.players[0]; W.spawnPlayer(1, p.x + 3, p.y - 3); hud.say(COMMS.coop_join); fx.warpIn(p.x + 3, p.y - 3, 2, COL.amber); if (!hud.hintHtml) hud.hint('WINGMATES: tether each other — the cable between two ships cuts whatever crosses it. Hover by a downed partner to revive', 12); }
  else if (!active && q && !q.remote && !q.bot) { // their controller went away: the second ship warps out rather than sitting there as a target
    fx.warpIn(q.x, q.y, 2, COL.amber); W.tetherRelease(q, true); W.remove(q);
    W.players[1] = undefined; while (W.players.length && !W.players[W.players.length - 1]) W.players.pop();
    const p = W.players[0]; if (p.down && !Mission._reviveAt && !Mission._failAt) Mission._down(p);
  }
}
/** Keep a critical tow object from being lost in the void. */
function leash(obj, max = W.bound - 6) { const d = Math.hypot(obj.x, obj.y); if (d > max && obj.body) { obj.body.setTranslation({ x: (obj.x / d) * (max - 4), y: (obj.y / d) * (max - 4) }, true); obj.body.setLinvel({ x: 0, y: 0 }, true); } }
/** Weld a prop to a fixed prop until something rips it out. */
function RAPIER_pin(a, b) { try { return W.world.createImpulseJoint(RAPIER.JointData.fixed({ x: a.x - b.x, y: a.y - b.y }, 0, { x: 0, y: 0 }, 0), b.body, a.body, true); } catch (e) { return null; } }
function unpin(j) { if (j) { try { W.world.removeImpulseJoint(j, true); } catch (e) { /* already gone with the body */ } } }
/** Optional salvage: crates hidden off the path. Tether one for a moment and Pip tags it for pickup. Never required. */
/* crates tagged before the last checkpoint are banked with it: they stay gone (and counted) on a checkpoint retry */
let sideDone = new Set(), sideBanked = new Set();
function sideSalvage(spots, each = 70) {
  const total = spots.length, crates = []; spots.forEach(([x, y], i) => { if (sideDone.has(i)) return; const c = W.spawnProp('cargo', x, y, { side: true }); c.sideI = i; crates.push(c); }); let got = sideDone.size; W.stats.side = got; const hold = new Map();
  W.hooks.side = (dt) => {
    for (const c of crates) { if (c.dead) continue; if (c.tetheredBy) { const t = (hold.get(c) || 0) + dt; hold.set(c, t); if (t > 1.1) { for (const q of W.players) if (q && q.tether.target === c) W.tetherRelease(q, true); got++; sideDone.add(c.sideI); W.stats.scrap += each; W.stats.side = got; fx.warpIn(c.x, c.y, 2, COL.teal); audio.sfx('pickup_rare'); if (W.pop) W.pop(c.x, c.y + 2, `SALVAGE TAGGED ${got}/${total}  +${each}`, 'teal'); if (got === total) hud.say([{ who: 'pip', text: 'Bweep-bweep-BWEEEP!' }, { who: 'kettle', text: 'Pip says that is all of it. Pip is insufferably pleased.' }]); W.remove(c); } } else hold.set(c, 0); }
  };
  W.hooks.sideDraw = (A, T) => { for (const c of crates) if (!c.dead && !c.tetheredBy) { const p = W.players[0]; if (p && Math.hypot(c.x - p.x, c.y - p.y) < 60) A.add(c.x, c.y, 0.5, 3.2 + Math.sin(T * 3 + c.id) * 0.5, ...COL.teal, 0.35, T, 1, SHAPE.RING, 0.07); } };
  return crates;
}
function music(m) { audio.music(m); }
function combat(on) { audio.music(on ? 'combat' : 'calm'); }

export const MISSIONS = {
  // ═════════════════════════════════════ M1 — FIRST DAY ════════════════════════════════════
  m1: {
    theme: 'hollow', seed: 1, bound: 125, par: 330, sub: 'The Hollow — day one', safe: true,
    setup() {
      W.spawnProp('penny', 0, 0, { rot: 0.25 });
      const w = W.spawnProp('wreck', 78, 26, { seed: 1, rot: 1.1, r: 7 });
      W.rockField(70, 120, { avoid: [{ x: 0, y: 0, r: 26 }, { x: 78, y: 26, r: 13 }, { x: 14, y: -22, r: 10 }, { x: 40, y: 0, r: 9 }] });
      this.wreck = w; this.box = W.spawnProp('blackbox', 70, 17);
      player(10, -24); P().aim = 0.4; P().rot = 0.4;
    },
    *script() {
      const m = MISSIONS.m1, p = P(), penny = W.props[0];
      W._maxDivers = 2;
      // no cutscene: you're flying inside two seconds, the crew talks over it
      hud.objective('Fly out to the wreck', m.wreck);
      hud.hint(G('{move} fly &nbsp;·&nbsp; {aim} aim')); yield 0.4; say('m1_intro'); tut('m1_move');
      const sx = p.x, sy = p.y; yield () => Math.hypot(p.x - sx, p.y - sy) > 10;
      hud.dropTut(); hud.hint(G('{fire} fire the rivet driver')); tut('m1_shoot');
      const s0 = W.stats.shots; yield () => W.stats.shots - s0 >= 4 || nearestPlayerDist(m.wreck) < 34;
      hud.dropTut(); hud.hint('');
      yield () => nearestPlayerDist(m.wreck) < 34;
      combat(true); say('m1_mites'); hud.objective('Clear the Gleaners off the wreck');
      hud.hint('Your ship wears its gauges: LEFT arc = hull · RIGHT arc = heat'); let gh = 7;
      let heatSaid = false; W.hooks.heatHigh = () => { if (!heatSaid) { heatSaid = true; tut('m1_heat'); hud.hint(G('Hot guns hit harder — but overheat locks them. {vent} VENT dumps the heat as a shockwave')); gh = 10; } };
      W.hooks.vented = () => { if (heatSaid) { hud.dropTut(); gh = Math.min(gh, 0.5); } };
      W.hooks.step = (dt) => { if (gh > 0) { gh -= dt; if (gh <= 0) hud.hint(''); } };
      let w1 = wave([['mite', 4]], { x: m.wreck.x, y: m.wreck.y, rmin: 8, rmax: 14 });
      yield allDead(w1);
      // the vent, by doing: a tight pack, and the objective asks for the shockwave
      let vented = false, vt = 0; W.hooks.vented = (pl, forced, kills) => { if (!forced && kills >= 2) { vented = true; hud.dropTut(); } else if (!forced && W.pop) W.pop(pl.x, pl.y + 3, 'TOO FAR — VENT IN THE PACK', 'teal'); };
      W.hooks.heatHigh = null; gh = 0; W.dmgScale = 0.45; // a lesson, not a mugging
      w1 = wave([['mite', 8]], { x: m.wreck.x, y: m.wreck.y, rmin: 14, rmax: 20 });
      hud.objective('Run hot, then VENT in the middle of them — catch two in the blast'); tut('m1_heat');
      hud.hint(G('Hold {fire} to build heat (right arc) · {vent} VENT near enemies: the shockwave is a weapon'));
      yield () => { vt += W.dt; if (w1.every((e) => e.dead) && !vented && vt < 60) w1 = wave([['mite', 5]], { x: P().x, y: P().y, rmin: 16, rmax: 22 }); return vented || vt > 60; };
      hud.hint(''); hud.objective('Clear the Gleaners off the wreck'); W.dmgScale = 1; for (const q of W.players) if (q && !q.down) q.hp = Math.min(q.maxHp, q.hp + 25);
      yield () => W.enemies.length === 0;
      W.hooks.step = null; W.hooks.vented = null; hud.hint('');
      combat(false); say('m1_cleared'); yield 1.0;
      hud.objective('Tether the black box', m.box); tut('m1_tether'); hud.hint(G('Aim at the black box · {tether} fire the TETHER' + (S.settings.toggleTether || p.inp.device === 'touch' ? '' : ' (hold)')));
      yield () => !!m.box.tetheredBy || dist(m.box, penny) < 33;
      hud.objective('Tow the black box to the Bad Penny', penny); tut('m1_tow'); hud.hint(G('Keep holding {tether} · tow it home'));
      // the crane's reach: get the box inside this ring and Tam does the rest
      W.hooks.draw = (A, T) => { const n = 40; for (let i = 0; i < n; i++) { if (i % 2) continue; const a0 = (i / n) * TAU + T * 0.05, a1 = ((i + 1) / n) * TAU + T * 0.05; A.line(penny.x + Math.cos(a0) * 33, penny.y + Math.sin(a0) * 33, penny.x + Math.cos(a1) * 33, penny.y + Math.sin(a1) * 33, 0.3, 0.22, ...COL.amber, 0.35 + 0.15 * Math.sin(T * 3)); } };
      const mark = () => { leash(m.box); hud.objTarget = m.box.tetheredBy ? penny : m.box; };
      yield () => { mark(); return dist(m.box, penny) < 62 || W.stats.time > 600; };
      hud.dropTut(); hud.hint(''); combat(true); say('m1_ambush');
      const w2 = wave([['mite', 8]], { x: m.box.x, y: m.box.y, rmin: 26, rmax: 34 });
      let kicked = false; W.hooks.kicked = () => { kicked = true; hud.dropTut(); if (hud.hintHtml.includes('KICK')) hud.hint(''); }; W.hooks.yanked = W.hooks.kicked; // on the cable the same button yanks: that counts
      yield 1.2; if (!kicked) { tut('m1_kick'); hud.objective('KICK through the ambush'); hud.hint(G(m.box.tetheredBy ? 'Let go of the cable, then {kick} KICK — a burst of speed; nothing can hit you mid-kick. (On the cable it YANKS instead)' : '{kick} KICK — a burst of speed; nothing can hit you mid-kick')); }
      let kt = 0; yield () => { mark(); kt += W.dt; return kicked || kt > 25 || w2.every((e) => e.dead); };
      hud.hint(''); hud.objective('Fight them off');
      yield () => { mark(); return w2.every((e) => e.dead); };
      hud.dropTut(); hud.hint(''); combat(false);
      hud.objective('Tow the black box to the Bad Penny', penny);
      let looseT = 0, onT = 0; yield () => { mark(); if (m.box.tetheredBy) { looseT = 0; onT += W.dt; if (onT > 0.5) hud.hint(''); } else { onT = 0; looseT += W.dt; if (looseT > 0.6) hud.hint(G('{tether} re-attach the tether to the black box')); } return dist(m.box, penny) < 33; };
      W.hooks.draw = null;
      for (const q of W.players) if (q) W.tetherRelease(q, true);
      fx.ring(m.box.x, m.box.y, 5, COL.amber, 0.6); fx.flare(m.box.x, m.box.y, 5, COL.amber, 0.3); audio.sfx('dock'); W.remove(m.box);
      hud.objective(''); hud.hint(''); hud.dropTut();
      music('none');
      // the hook, staged: back out to the thing you just stripped
      yield* beat('m1_home', { x: (penny.x + P().x) / 2 + 3, y: (penny.y + P().y) / 2, h: 52 }, { pre: 0.9, post: 0.2, keep: true });
      W.camLock = { x: m.wreck.x, y: m.wreck.y + 1, h: 34 }; yield 1.2; W.lightPlate(m.wreck, 2.6); gfx.light(m.wreck.x, m.wreck.y, 0xffe0a0, 120, 2.5, 8); audio.sfx('boss_phase', { vol: 0.5, pitch: 1.3 });
      yield* beat('m1_outro', { x: m.wreck.x, y: m.wreck.y + 1, h: 34 }, { pre: 1.2, keep: true });
      hud.banner('BAD PENNY', 'registry MC-7714 — the wreck you just stripped', 3800); audio.sfx('boss_phase', { vol: 0.7 });
      yield 4.4; hud.clearBanner(); endBeat();
    },
  },

  // ═════════════════════════════════════ M2 — PAPER TRAIL ══════════════════════════════════
  m2: {
    theme: 'hollow', seed: 4, bound: 120, par: 420, sub: 'Coordinates from a dead woman', dmg: 0.8,
    setup(o) {
      this.wreck = W.spawnProp('wreck', 30, 8, { seed: 2, rot: -0.6, r: 8 });
      W.rockField(85, 115, { avoid: [{ x: 30, y: 8, r: 14 }, { x: -70, y: 0, r: 10 }, { x: 6, y: -6, r: 8 }] });
      if (o.cp >= 1) player(6, -6); else player(-70, 0);
      sideSalvage([[-30, 52], [62, -46]]);
    },
    *script() {
      const m = MISSIONS.m2, cp = Mission.cp;
      let w;
      if (cp < 1) {
        hud.objective('Find the second wreck', m.wreck); yield 0.6; say('m2_intro');
        yield () => nearestPlayerDist(m.wreck) < 36;
        combat(true); say('m2_wreck'); hud.objective('Clear the Gleaners');
        w = wave([['mite', 9]], { x: m.wreck.x, y: m.wreck.y, rmin: 9, rmax: 18 });
        yield allDead(w);
        music('none'); yield 0.8;
      }
      Mission.checkpoint(1);
      if (cp < 2) {
      // Voss: his ships arrive first, then his voice
      const p = P(), a0 = Math.atan2(p.y - m.wreck.y, p.x - m.wreck.x);
      w = wave([['bailiff', 1], ['notary', 1]], { rmin: 26, rmax: 30, arc: 0.5, dir: a0 });
      hud.objective('');
      yield* beat('m2_voss_arrives', { x: (p.x + w[0].x) / 2, y: (p.y + w[0].y) / 2, h: 88 });
      music('combat');
      hud.objective('Repel the Combine — break the Notary\'s shield link first'); tut('m2_notary'); hud.hint(G('The NOTARY makes its friends nearly bulletproof. Kill it first — or {tether} it: dragging it CUTS the link'), 16);
      yield 5; w = w.concat(wave([['bailiff', 1]], { rmin: 32, rmax: 38 }));
      yield allDead(w); hud.hint(''); hud.dropTut();
      tut('m2_sling'); hud.hint(G('{tether} a rock · swing it · let go when the yellow line finds a target — SLING'));
      w = wave([['bailiff', 2], ['notary', 1], ['mite', 4]], { rmin: 32, rmax: 40, arc: 1.5 });
      let slung = false, yanked = false; W.hooks.released = (pl, e) => { if (e.type === 'rock' && e.thrownT > 0) slung = true; }; W.hooks.yanked = () => { yanked = true; };
      yield () => slung || w.every((e) => e.dead);
      hud.dropTut();
      if (!w.every((e) => e.dead)) { tut('m2_yank'); hud.hint(G('While tethered: {kick} to YANK — light things come to you, you fly to heavy things')); }
      yield () => { if (yanked) { hud.dropTut(); hud.hint(''); } return w.every((e) => e.dead); };
      hud.hint(''); hud.dropTut(); combat(false);
      }
      Mission.checkpoint(2);
      // the box
      // the fragment is pinned under a hull plate: only a YANK tears it loose (the verb, required once)
      m.box = W.spawnProp('blackbox', m.wreck.x - 6.2, m.wreck.y - 4.2); fx.ring(m.box.x, m.box.y, 4, COL.amber, 0.5);
      const pin = RAPIER_pin(m.box, m.wreck);
      say('m2_box'); hud.objective('Tether the pinned fragment and YANK it free', m.box); hud.hint(G('{tether} the black box, then {kick} to YANK it out of the wreck'));
      let freed = false; W.hooks.yanked = (pl, e) => { if (e === m.box && !freed) { freed = true; unpin(pin); const a = Math.atan2(pl.y - e.y, pl.x - e.x); e.body.applyImpulse({ x: Math.cos(a) * 30, y: Math.sin(a) * 30 }, true); fx.explosion(e.x, e.y, 1.2, COL.amber, { light: 'amber' }); fx.debris(e.x, e.y, 14, 12); if (W.pop) W.pop(e.x, e.y + 2, 'TORN FREE', 'big'); } };
      yield () => freed;
      hud.hint('');
      combat(true); say('m2_wave2'); hud.objective('Protect the fragment until Kettle plots the jump');
      w = wave([['bailiff', 1], ['notary', 1], ['mite', 6]], { rmin: 34, rmax: 42 });
      let t = 40; W.hooks.step = (dt) => { t -= dt; hud.timer(t > 0 ? `JUMP PLOT ${Math.ceil(t)}s` : ''); leash(m.box); };
      yield 14; const w3 = wave([['bailiff', 1], ['mite', 6]], { rmin: 34, rmax: 42 });
      yield () => t <= 0 || (w.every((e) => e.dead) && w3.every((e) => e.dead));
      W.hooks.step = null; hud.timer('');
      hud.objective('Grab the fragment and hold on', m.box);
      yield () => !!m.box.tetheredBy || nearestPlayerDist(m.box) < 7;
      combat(false); hud.objective('');
      for (const e of [...W.enemies]) { fx.warpIn(e.x, e.y, e.r); W.remove(e); }
      gfx.flash(0xffffff, 0.6); audio.sfx('warp');
      yield* sayWait('m2_outro');
    },
  },

  // ═════════════════════════════════════ M3 — STANDING ORDER ═══════════════════════════════
  m3: {
    theme: 'anvil', seed: 7, bound: 108, par: 520, sub: 'The Anvil — bait', tough: 1.45, dmg: 1.25,
    setup(o) {
      const penny = (this.penny = W.spawnProp('penny', 0, 0, { rot: -0.4 })); penny.hp = penny.maxHp = 1500;
      this.pylons = []; this.cells = [];
      for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + (i * TAU) / 3; this.pylons.push(W.spawnProp('pylon', Math.cos(a) * 31, Math.sin(a) * 31, { active: o.cp >= 1 })); }
      const cp = [[66, 34], [-72, 12], [8, -74]];
      if (!(o.cp >= 1)) for (const [x, y] of cp) this.cells.push(W.spawnProp('cell', x, y));
      W.rockField(64, 104, { avoid: [{ x: 0, y: 0, r: 40 }, ...cp.map(([x, y]) => ({ x, y, r: 5 }))] });
      player(12, -26);
      sideSalvage([[-58, -58], [70, -30]]);
    },
    *script() {
      const m = MISSIONS.m3, penny = m.penny, cp = Mission.cp;
      let armed = cp >= 1 ? 3 : 0, hurtSaid = false;
      W._maxDivers = 4;
      W.hooks.propDamaged = (pr) => { if (pr === penny && !hurtSaid && penny.hp < penny.maxHp * 0.5) { hurtSaid = true; say('m3_penny_hurt'); } };
      W.hooks.propDestroyed = (pr) => { if (pr === penny) { fx.explosion(0, 0, 9, COL.fire); Mission.fail('The Bad Penny was lost.'); } };
      // arc fence between armed pylons
      const fence = () => { const out = []; const P3 = m.pylons; for (let i = 0; i < 3; i++) { const a = P3[i], b = P3[(i + 1) % 3]; if (a.active && b.active) out.push([a, b]); } return out; };
      W.hooks.step = (dt) => {
        { const f = Math.max(0, penny.hp / penny.maxHp); hud.timer(`BAD PENNY HULL ${Math.ceil(f * 100)}%` + (f < 0.35 ? '  ◄ SHE IS DYING' : '')); }
        for (const c of m.cells) { if (c.dead) continue; leash(c, 100); for (const py of m.pylons) if (!py.active && dist(c, py) < 6.2) { py.active = true; armed++; for (const q of W.players) if (q && q.tether.target === c) W.tetherRelease(q, true); fx.ring(py.x, py.y, 8, COL.cyan, 0.6, 0.1); fx.flare(py.x, py.y, 8, COL.cyan, 0.4); gfx.light(py.x, py.y, 0x60d0ff, 80, 0.5); audio.sfx('craft_done'); W.remove(c); if (W.pop) W.pop(py.x, py.y, `PYLON ${armed}/3`, 'teal'); say('m3_cell' + armed); hud.objective(`Tow power cells to the pylons (${armed}/3)`, m.cells.find((k) => !k.dead) || null); break; } }
        for (const [a, b] of fence()) { const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy), nx = dx / L, ny = dy / L; for (const e of W.enemies) { const ox = e.x - a.x, oy = e.y - a.y, pr = ox * nx + oy * ny; if (pr < 0 || pr > L) continue; if (Math.abs(ox * ny - oy * nx) < e.r + 0.7) { W.damage(e, 34 * dt, { src: P(), wire: true }); if (Math.random() < 0.4) fx.sparks(e.x, e.y, 2, COL.cyan, 12); } } }
      };
      W.hooks.draw = (A, T) => {
        for (const py of m.pylons) { A.add(py.x, py.y, 1.5, py.active ? 2.2 + Math.sin(T * 6) * 0.3 : 12.4, ...(py.active ? COL.cyan : COL.amber), py.active ? 0.9 : 0.22 + 0.12 * Math.sin(T * 3), 0, 1, py.active ? SHAPE.DOT : SHAPE.RING, 0.03); }
        for (const [a, b] of fence()) { let lx = a.x, ly = a.y; const N = 10; for (let i = 1; i <= N; i++) { const u = i / N, j = i < N ? (Math.random() - 0.5) * 0.9 : 0; const qx = a.x + (b.x - a.x) * u + j, qy = a.y + (b.y - a.y) * u + j; A.line(lx, ly, qx, qy, 0.4, 0.3, ...COL.cyan, 0.85); lx = qx; ly = qy; } }
      };
      let w;
      if (cp < 1) {
        hud.objective('Tow power cells to the pylons (0/3)', m.cells[0]);
        yield 0.6; say('m3_intro'); tut('m3_cells');
        hud.hint(G('{tether} a power cell and drag it into the ring around an empty pylon'));
        let harass = 6;
        yield () => { harass += W.dt; if (harass > 15 && W.enemies.length < 4) { harass = 0; wave([['mite', 4]], { rmin: 30, rmax: 40 }); } if (armed >= 1) hud.hint(''); return armed >= 3; };
        hud.hint(''); hud.objective('Hold the line — protect the Bad Penny', null);
        yield* sayWait('m3_cell3'); yield fieldClear;
      }
      Mission.checkpoint(1);
      if (cp < 2) {
        hud.objective('Hold the line — protect the Bad Penny', null);
        combat(true); say('m3_wave1');
        w = wave([['lien', 7]], { x: 0, y: 0, rmin: 70, rmax: 85, opts: { targetProp: penny } }).concat(wave([['lien', 4], ['mite', 10]], { rmin: 36, rmax: 46 }));
        hud.hint(G('LIEN drones explode on contact — shoot them early, or {tether} one and throw it back'), 12);
        yield 9; w = w.concat(wave([['lien', 6], ['welder', 2]], { x: 0, y: 0, rmin: 70, rmax: 85, opts: { targetProp: penny } }), wave([['bailiff', 2], ['mite', 6]], { rmin: 36, rmax: 46 }));
        yield allDead(w); hud.hint(''); yield 1.5;
        say('m3_wave2'); hud.hint('AUDITORS need line of sight. Their lance goes through shields — rocks are cover, tow one with you', 12);
        w = wave([['auditor', 3], ['bailiff', 3]], { rmin: 40, rmax: 50, arc: 2 }).concat(wave([['lien', 5], ['mite', 8]], { x: 0, y: 0, rmin: 70, rmax: 85, opts: { targetProp: penny } }));
        yield 10; w = w.concat(wave([['auditor', 2], ['bailiff', 2], ['notary', 1]], { rmin: 40, rmax: 50, arc: 2 }), wave([['lien', 5], ['mite', 6]], { x: 0, y: 0, rmin: 70, rmax: 85, opts: { targetProp: penny } }));
        yield allDead(w); hud.hint(''); yield 1.5;
      }
      Mission.checkpoint(2); penny.hp = Math.min(penny.maxHp, penny.hp + 300);
      hud.objective('Hold the line — the last push', null); combat(true);
      say('m3_wave3'); audio.intensity(1);
      w = wave([['notary', 2], ['bailiff', 4], ['auditor', 2]], { rmin: 40, rmax: 52 }).concat(wave([['lien', 8], ['welder', 2], ['mite', 10]], { x: 0, y: 0, rmin: 70, rmax: 88, opts: { targetProp: penny } }));
      yield 12; let w2 = wave([['lien', 6], ['bailiff', 2]], { x: 0, y: 0, rmin: 70, rmax: 88, opts: { targetProp: penny } });
      yield 12; w2 = w2.concat(wave([['lien', 6], ['welder', 3], ['bailiff', 2]], { x: 0, y: 0, rmin: 70, rmax: 88, opts: { targetProp: penny } }), wave([['auditor', 2], ['notary', 1], ['mite', 8]], { rmin: 42, rmax: 52 }));
      yield () => w.every((e) => e.dead) && w2.every((e) => e.dead);
      // the fence dumps what is left of its charge: a quiet field, then three suns
      yield 0.8; for (const py of m.pylons) { fx.nova(py.x, py.y, 13, COL.cyan, 1.4); fx.burst(py.x, py.y, 2.4, COL.cyan, 18); yield 0.28; }
      gfx.flash(0x80e0ff, 0.5);
      combat(false); hud.objective(''); W.hooks.step = null; hud.timer('');
      yield* sayWait('m3_outro');
    },
  },

  // ═════════════════════════════════════ M4 — THE BONEYARD ═════════════════════════════════
  m4: {
    theme: 'boneyard', seed: 11, bound: 135, par: 600, sub: 'Deep Hollow', music: 'calm', tough: 1.8, dmg: 1.5,
    setup(o) {
      const spots = [[0, 0, 9], [38, 30, 7], [-30, 38, 8], [22, -40, 7], [-46, -22, 6], [64, -8, 8], [-8, 66, 7], [70, 48, 6], [-78, 30, 7], [40, -78, 6], [-40, -70, 8], [96, 20, 7], [-96, -40, 7], [10, 100, 8], [100, -60, 7], [-20, -104, 6]];
      this.wrecks = spots.map(([x, y, r], i) => W.spawnProp('wreck', x, y, { seed: i + 3, rot: rnd(TAU), r }));
      W.rockField(95, 128, { avoid: [...spots.map(([x, y, r]) => ({ x, y, r: r + 5 })), { x: -112, y: 0, r: 12 }, { x: -62, y: -8, r: 10 }], max: 3.6 });
      if (o.cp >= 1) player(-62, -8); else player(-112, 0);
      sideSalvage([[-60, 72], [52, -18], [84, 70]]);
    },
    *script() {
      const m = MISSIONS.m4, cp = Mission.cp; let w;
      W._maxDivers = 4;
      if (cp < 1) {
        hud.objective('Follow the signal into the Boneyard', m.wrecks[4]); yield 0.6; say('m4_intro');
        yield () => nearestPlayerDist(m.wrecks[4]) < 30;
        // the reveal: pull the camera way out and let it sit
        music('none'); hud.objective('');
        { let i = 0, acc = 0; const order = m.wrecks.slice().sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y)); W.hooks.step = (dt) => { acc += dt; while (acc > 0.42 && i < order.length) { acc -= 0.42; const wk = order[i++]; W.lightPlate(wk, 3.0); gfx.light(wk.x, wk.y, 0xffd9a0, 60, 1.2, 10); audio.sfx('log_blip', { vol: 0.5, pitch: 0.7 + i * 0.03 }); } }; }
        yield* beat('m4_wrecks', { x: 0, y: 5, h: 150 }, { pre: 2.6, post: 1.4 });
        W.hooks.step = null; for (const wk of m.wrecks) W.lightPlate(wk, 1.1);
        yield 0.8;
      }
      Mission.checkpoint(1);
      if (cp < 2) {
        combat(true); say('m4_haulers'); hud.objective('Survive the Gleaner harvesters');
        hud.hint('HAULERS throw rocks. A glowing rock is coming your way — sidestep, or shoot the Hauler first', 11);
        w = wave([['hauler', 3], ['mite', 12]], { rmin: 30, rmax: 42 });
        yield 8; w = w.concat(wave([['hauler', 1], ['mite', 8]], { rmin: 32, rmax: 44 }));
        yield allDead(w); hud.hint('');
        // brood pods welded to the dead hulls: bullets do nothing, the cable does. (The tether, required.)
        { const pl = P(); const hosts = m.wrecks.slice().sort((a, b) => dist(a, pl) - dist(b, pl)).slice(0, 3);
          const pods = hosts.map((wk) => { const a = Math.atan2(pl.y - wk.y, pl.x - wk.x), d = wk.r * 0.82 + 1.4; const pod = W.spawnProp('cell', wk.x + Math.cos(a) * d, wk.y + Math.sin(a) * d, { pod: true }); pod.pin = RAPIER_pin(pod, wk); fx.warpIn(pod.x, pod.y, 2, COL.green); return pod; });
          let torn = 0, hatch = 2.5; for (const q of pods) for (let k = 0; k < 2; k++) W.spawnEnemy('mite', q.x + rnd(-2, 2), q.y + rnd(-2, 2), { quiet: true });
          hud.say([{ who: 'tam', text: "Brood pods, welded to our hulls. Bullets barely scratch them. TEAR them off — cable and a hard yank." }]);
          hud.hint(G('{tether} a brood pod, then {kick} to YANK it off the hull. Every pod keeps hatching Mites'));
          const prevY = W.hooks.yanked;
          const tear = (plr, e) => { if (!e.pod || e.dead || e.torn) return; e.torn = true; torn++; unpin(e.pin); fx.explosion(e.x, e.y, 2, COL.green, { light: 'green' }); W.blast(e.x, e.y, 7, 45, TEAM.PLAYER, { src: plr, sling: true }); W._later.push(() => { for (let k = 0; k < 3; k++) W.spawnEnemy('mite', e.x + rnd(-2, 2), e.y + rnd(-2, 2), { quiet: true }); }); if (W.pop) W.pop(e.x, e.y + 2, `TORN OFF ${torn}/3`, 'big'); if (plr && plr.tether.target === e) W.tetherRelease(plr, true); W._later.push(() => W.remove(e)); hud.hint(G('{tether} the next pod · {kick} to YANK it off')); };
          W.hooks.yanked = tear;
          // gunfire does chew through a pod eventually (slowly, and it keeps hatching): the cable is the answer, not the only one
          for (const q of pods) { q.hp = q.maxHp = 420; } W.hooks.propDestroyed = (e) => tear(P(), e);
          let podT = 0; yield () => { hatch -= W.dt; podT += W.dt; const live = pods.filter((q) => !q.dead), tired = podT > 75; /* a long siege runs the nests dry: never a stalemate */ if (hatch <= 0) { hatch = tired ? 12 : 6; for (const q of live) { if (W.enemies.length >= (tired ? 4 : 9)) break; W.spawnEnemy('mite', q.x + rnd(-1, 1), q.y + rnd(-1, 1), { quiet: true }); if (W.enemies.length < 6) W.spawnEnemy('mite', q.x + rnd(-1, 1), q.y + rnd(-1, 1), { quiet: true }); fx.puff(q.x, q.y, 3, [0.2, 0.5, 0.2], 3, 1.6, 0.7, 0.5); } } // hatchlings: pressure, not a wall
            let near = null, nd = 1e9; for (const q of live) { const dd = nearestPlayerDist(q); if (dd < nd) { nd = dd; near = q; } }
            hud.objective(`Rip the brood pods off the hulls (${torn}/3)`, near); return torn >= 3; };
          W.hooks.yanked = prevY; W.hooks.propDestroyed = null; hud.hint(''); hud.objective('Clear out the hatchlings'); yield fieldClear; }
        say('m4_welders');
        let lat = 0; W.hooks.latched = () => { if (!lat) { lat = 7; hud.hint(G('A WELDER has latched on — {kick} to shake it off')); } };
        W.hooks.step = (dt) => { if (lat > 0) { lat -= dt; if (lat <= 0) { hud.hint(''); lat = 0.0001; } } };
        w = wave([['welder', 6], ['mite', 10], ['hauler', 1]], { rmin: 30, rmax: 42 });
        yield 10; w = w.concat(wave([['welder', 3], ['mite', 8]], { rmin: 32, rmax: 44 }));
        yield allDead(w); hud.hint(''); W.hooks.step = null; music('none'); yield 1.5;
      }
      Mission.checkpoint(2);
      // Matriarch
      const p = P(); const a = Math.atan2(-p.y, -p.x);
      const boss = W.spawnEnemy('matriarch', p.x + Math.cos(a) * 40, p.y + Math.sin(a) * 40, {});
      gfx.addShake(0.9); audio.sfx('boss_phase'); hud.objective('');
      yield* beat('m4_matriarch', { x: boss.x, y: boss.y, h: 54 }, { pre: 1.4 });
      hud.boss(boss); music('boss'); W.zoomBias = 1;
      hud.objective('Kill the Matriarch', boss); hud.hint(G('Bulletproof from the front. {tether} a rock and SLING it into her to STUN — then unload into the glowing rear'));
      let half = false, ht = 14;
      W.hooks.step = (dt) => { if (ht > 0) { ht -= dt; if (ht <= 0) hud.hint(''); } };
      W.hooks.bossStunned = () => { hud.hint('STUNNED — her armour is down. Unload!'); ht = 4; };
      yield () => { if (!half && boss.hp < boss.maxHp * 0.5) { half = true; say('m4_matriarch_half'); } return boss.dead; };
      W.zoomBias = 0; hud.hint(''); W.hooks.step = null; combat(false); music('none'); yield 2.5;
      yield* sayWait('m4_matriarch_dead');
      m.box = W.spawnProp('blackbox', boss.x, boss.y); fx.ring(m.box.x, m.box.y, 4, COL.amber, 0.5);
      hud.objective('Recover the black box', m.box);
      yield () => !!m.box.tetheredBy || nearestPlayerDist(m.box) < 3;
      hud.objective(''); yield* beat('m4_box', { x: m.box.x, y: m.box.y, h: 40 }, { pre: 0.6 }); yield 0.4; yield* sayWait('m4_outro');
    },
  },

  // ═════════════════════════════════════ M5 — TERMS & CONDITIONS ═══════════════════════════
  m5: {
    theme: 'combine', seed: 15, bound: 112, par: 560, sub: 'An offer, in writing', music: 'none', tough: 2.4, dmg: 1.55,
    setup() {
      W.rockField(52, 106, { avoid: [{ x: 0, y: 26, r: 26 }, { x: 0, y: -40, r: 10 }], max: 3.4 });
      player(0, -42); P().aim = Math.PI / 2; P().rot = Math.PI / 2;
      sideSalvage([[-70, -30], [72, 44]]);
    },
    *script() {
      const cp = Mission.cp;
      hud.objective('Hold position — incoming hail');
      if (cp < 1) {
        yield 0.8; hud.say('m5_intro', { keep: true });
        // the Combine never arrives without paperwork: a picket line first
        yield 2.5; combat(true); hud.objective('Break the Combine picket line');
        let w = wave([['bailiff', 3], ['notary', 1], ['auditor', 2], ['lien', 4]], { rmin: 34, rmax: 44, arc: 1.6 });
        hud.say([{ who: 'kettle', text: 'Picket line. Two Auditors on overwatch, one Notary holding hands. Order of operations, Rook.' }]);
        yield 16; w = w.concat(wave([['bailiff', 2], ['notary', 1], ['lien', 5], ['auditor', 1]], { rmin: 36, rmax: 46 }));
        yield allDead(w);
        music('none'); hud.objective('Hold position — incoming hail'); yield 1.8;
      }
      // she drops out of warp right on top of you: this is a one-to-one
      const pl0 = P(), bx = Math.max(-50, Math.min(50, pl0.x)), by = Math.max(-50, Math.min(40, pl0.y + 27));
      for (const r of [...W.rocks]) if (Math.hypot(r.x - bx, r.y - by) < 14) W.remove(r);
      const boss = W.spawnEnemy('frigate', bx, by, { rot: 0 });
      gfx.addShake(1); audio.sfx('warp'); audio.sfx('boss_phase'); fx.ring(bx, by, 30, COL.magenta, 0.9, 0.06);
      hud.objective('');
      if (cp < 1) {
        let pick = null;
        yield* beat(function* () { yield* sayWait('m5_offer'); hud.choice('m5_offer').then((o) => { pick = o || { next: 'm5_refuse_a' }; }); yield () => !!pick; S.flags.refusal = pick.next;
          if (pick.next === 'm5_accept') { // you reached for the pen. Tam planned for that.
            S.flags.signed = true; yield* sayWait('m5_accept_a'); yield 0.6;
            const pl = P(); audio.sfx('overheat'); audio.sfx('alarm', { vol: 0.6 }); gfx.flash(0xffffff, 0.9); gfx.addShake(0.8); fx.nova(pl.x, pl.y, 5, COL.cyan, 0.6); pl.heat = 0; pl.lock = 6; music('none');
            yield 1.4; yield* sayWait('m5_accept_b');
          } else yield* sayWait(pick.next); }, { x: bx + 9, y: (by + pl0.y) / 2, h: 74 }, { pre: 1.6 });
      } else yield 1.2;
      Mission.checkpoint(1);
      music('boss'); hud.boss(boss); say('m5_boss_start'); W.zoomBias = 1;
      hud.objective('Destroy the shield generators on the Fine Print');
      let tip = 0, esc = 14, ph = 1, p2said = false;
      W.hooks.immuneHit = () => { if (++tip === 20) hud.hint('The hull is shielded. Destroy the glowing SHIELD GENERATORS on its flanks first'); };
      W.hooks.bossPhase = (e, n) => { ph = n; hud.hint(''); if (n === 2) { if (!p2said) { p2said = true; say('m5_phase2'); } hud.objective('Break the Fine Print'); if (W.pop) W.pop(e.x, e.y + 6, 'SHIELDS DOWN', 'big'); } else if (n === 1) { hud.objective('Backup generators — knock them out again'); if (W.pop) W.pop(e.x, e.y + 6, 'SHIELDS RE-ARMED', 'big'); tip = 0; } else { say('m5_phase3'); audio.intensity(1); } };
      W.hooks.tractor = () => hud.hint(G('REPOSSESSION BEAM — {kick} to break free, or put a rock between you'));
      W.hooks.tractorBroken = () => hud.hint('');
      W.hooks.bossChase = () => { if (W.pop) W.pop(boss.x, boss.y + 6, 'PURSUIT', 'big'); };
      yield () => { hud.objTarget = boss.parts.find((q) => !q.dead && q.kind === 'shieldgen') || boss; esc -= W.dt; if (esc <= 0 && !boss.dead) { esc = ph === 1 ? 20 : 26; if (W.enemies.filter((e) => e.kind === 'bailiff').length < 3) wave([['bailiff', 2], ['lien', 3]], { rmin: 34, rmax: 44 }); } return boss.dead; };
      hud.hint(''); hud.objective(''); music('none'); W.zoomBias = 0; yield 3;
      yield* sayWait('m5_boss_dead'); yield 0.5; yield* sayWait('m5_outro');
    },
  },

  // ═════════════════════════════════════ M6 — BAD PENNY ════════════════════════════════════
  m6: {
    theme: 'lantern', seed: 21, bound: 118, par: 640, sub: 'The Lantern', music: 'calm', tough: 2.7, dmg: 1.6,
    setup(o) {
      this.lantern = W.spawnProp('lantern', 0, 30, {}); this.lantern.mesh.position.z = -14; this.lantern.noBlock = true;
      try { const v = makeVortex(gfx.qName === 'low' ? 1200 : gfx.qName === 'medium' ? 3500 : 8000, 36); v.position.set(0, 30, -4); W.root.add(v); this.vortex = v; } catch (e) { this.vortex = null; }
      this.penny = W.spawnProp('penny', -30, -92, { rot: 0.6 });
      const spots = [[60, -30, 7], [-66, 10, 7], [44, 78, 6], [-50, 80, 7]];
      for (const [x, y, r] of spots) W.spawnProp('wreck', x, y, { seed: (x + 100) | 0, rot: rnd(TAU), r });
      W.rockField(60, 112, { avoid: [{ x: 0, y: 30, r: 20 }, { x: -30, y: -92, r: 24 }, { x: -6, y: -14, r: 9 }, ...spots.map(([x, y, r]) => ({ x, y, r: r + 4 }))], max: 3.4 });
      if (o.cp >= 1) player(-6, -14); else player(-14, -66);
      P().aim = Math.PI / 2; P().rot = Math.PI / 2;
      sideSalvage([[-78, 52], [80, 0], [30, 96]]);
    },
    *script() {
      const m = MISSIONS.m6, L = m.lantern, cp = Mission.cp;
      const pulses = []; W._maxDivers = 4;
      W.hooks.draw = (A, T) => {
        // the wound itself
        for (let i = 0; i < 5; i++) A.add(L.x, L.y, -3, 26 - i * 4 + Math.sin(T * (1 + i * 0.4) + i) * 1.5, 2.0, 0.9 + i * 0.25, 3.8, 0.06 + i * 0.03, T * (0.2 + i * 0.1) * (i % 2 ? 1 : -1), 1, SHAPE.RING, 0.14);
        A.add(L.x, L.y, -3, 20 + Math.sin(T * 2) * 2, 2.2, 1.2, 3.6, 0.2); A.add(L.x, L.y, -3, 6, 4, 4, 4, 0.55);
        for (const pz of pulses) { A.add(L.x, L.y, 0.5, pz.r * 2, 3.2, 1.2, 4, 0.9, 0, 1, SHAPE.RING, Math.min(0.2, 1.6 / pz.r)); A.add(L.x, L.y, 0.5, pz.r * 2 + 1.2, 2, 0.8, 3.5, 0.35, 0, 1, SHAPE.RING, Math.min(0.3, 3 / pz.r)); }
      };
      W.hooks.step = (dt) => {
        if (m.vortex) m.vortex.userData.tick(dt);
        if (Math.random() < 0.5) { const a = rnd(TAU), d = rnd(16, 40); fx.p(L.x + Math.cos(a) * d, L.y + Math.sin(a) * d, { vx: -Math.cos(a) * 9, vy: -Math.sin(a) * 9, life: 1.3, s0: 0.1, s1: 0.5, col: COL.violet, a: 0.7, drag: 0 }); }
        if (W.hold) return;
        for (let i = pulses.length - 1; i >= 0; i--) { const pz = pulses[i]; pz.r += 26 * dt; for (const q of W.players) { if (!q || q.down) continue; const d = Math.hypot(q.x - L.x, q.y - L.y); if (Math.abs(d - pz.r) < 1.3 && !pz.hit[q.index]) { pz.hit[q.index] = 1; if (q.iframes <= 0) { W.damage(q, 14, { ang: Math.atan2(L.y - q.y, L.x - q.x), what: 'lantern pulse' }); } else { fx.sparks(q.x, q.y, 8, COL.violet, 14); if (W.pop) W.pop(q.x, q.y + 2, 'THREADED', 'teal'); } } } if (pz.r > 150) pulses.splice(i, 1); }
      };
      let w;
      if (cp < 1) {
        hud.objective('Approach the Lantern', L); yield 0.6; say('m6_intro');
        yield () => nearestPlayerDist(L) < 58;
        hud.objective(''); music('none');
        yield* beat('m6_lantern', { x: L.x, y: L.y - 6, h: 125 }, { pre: 2.2, post: 1 });
        yield 0.6;
      }
      Mission.checkpoint(1);
      if (cp < 2) {
        combat(true); hud.objective('Something is coming through — hold');
        w = wave([['mite', 14], ['bailiff', 2], ['welder', 3]], { x: L.x, y: L.y, rmin: 6, rmax: 14 });
        yield allDead(w);
        w = wave([['hauler', 2], ['auditor', 2], ['lien', 6], ['notary', 1], ['mite', 10]], { x: L.x, y: L.y, rmin: 6, rmax: 14 });
        yield allDead(w);
        hud.say([{ who: 'kettle', text: 'Those last ones have our transponder codes. Older ones. Thirty-seven sets of them.' }]);
        w = wave([['echoling', 4], ['bailiff', 2], ['notary', 1], ['welder', 3]], { x: L.x, y: L.y, rmin: 6, rmax: 14 });
        yield allDead(w);
        music('none'); hud.objective(''); yield 1.6;
      }
      Mission.checkpoint(2);
      // Echo
      gfx.addShake(1); audio.sfx('warp'); audio.sfx('boss_phase'); fx.nova(L.x, L.y, 16, COL.violet, 1.5);
      const boss = W.spawnEnemy('echo', L.x, L.y - 17, { rot: -Math.PI / 2 });
      hud.objective('');
      if (cp < 2 || Mission.retries === 0) yield* beat('m6_echo_arrives', { x: boss.x, y: boss.y - 2, h: 24 }, { pre: 1.8 }); else yield 1.5;
      hud.boss(boss); music('boss'); hud.objective('Break the loop', boss); W.zoomBias = 1;
      { const pw = P().st.primary; if (pw) hud.say([{ who: 'kettle', text: `It is flying your fit, Rook. Same ${pw.name}. I have checked four times.` }]); }
      let pulseT = 0, ph = 1;
      W.hooks.bossPhase = (e, n) => { ph = n; if (n === 2) { say('m6_echo_p2'); wave([['echoling', 3]], { x: L.x, y: L.y, rmin: 5, rmax: 10 }); } else { say('m6_echo_p3'); audio.intensity(1); hud.hint(G('The Lantern is pulsing — {kick} THROUGH the wave')); pulseT = 3; } };
      let hintT = 11;
      yield () => { if (ph === 3) { hintT -= W.dt; if (hintT < 0 && hud.hintHtml) hud.hint(''); pulseT -= W.dt; if (pulseT <= 0) { pulseT = 5.5; pulses.push({ r: 4, hit: [0, 0, 0] }); audio.sfx('boss_phase', { vol: 0.5, pitch: 1.5 }); gfx.addShake(0.3); } } return boss.dead; };
      hud.hint(''); hud.objective(''); music('none'); pulses.length = 0; W.zoomBias = 0;
      for (const e of [...W.enemies]) W.killEnemy(e, {});
      yield 3.2;
      { const pl = P(); yield* beat('m6_echo_dead', { x: (pl.x * 2 + boss.x) / 3, y: (pl.y * 2 + boss.y) / 3, h: 30 }, { pre: 0.8, post: 1.2 }); } // your ship, alone in the wreckage of yourself
      music('victory');
      yield* beat('m6_ending', { x: L.x, y: L.y - 10, h: 110 }, { pre: 1.6, post: 0.6, keep: true });
      // the new recorder goes into the Lantern: a small amber light falling into a very large violet one
      { const pl = P(), box = W.spawnProp('blackbox', pl.x, pl.y + 2, {}); box.noBlock = true; let t = 0; const sx = box.x, sy = box.y;
        W.camLock = { x: L.x, y: L.y - 4, h: 78 };
        yield () => { t += W.dt / 3.4; const k = Math.min(1, t), e = k * k * (3 - 2 * k), sw = Math.sin(k * Math.PI) * 14; box.body.setTranslation({ x: sx + (L.x - sx) * e + sw, y: sy + (L.y - sy) * e }, true); box.body.setLinvel({ x: 0, y: 0 }, true); if (Math.random() < 0.6) fx.p(box.x, box.y, { life: 0.7, s0: 0.5, s1: 0.05, col: COL.amber, a: 0.8, drag: 0 }); return k >= 1; };
        W.remove(box); fx.nova(L.x, L.y, 26, COL.violet, 2); fx.burst(L.x, L.y, 3, COL.amber, 30); fx.burst(L.x, L.y, 3, COL.white, 22); gfx.flash(0xffffff, 1); gfx.addShake(1); audio.sfx('warp'); audio.sfx('boss_phase', { vol: 0.8, pitch: 0.7 });
        if (m.vortex) m.vortex.userData.intensity.value = 1.8;
        yield 1.4; }
      hud.banner('TRUST THE PILOT', 'day twenty', 4600); yield 4.8; endBeat();
    },
  },

  // ═════════════════════════════════════ CONTRACTS (endgame / side work) ═══════════════════
  contract: {
    bound: 115, noBanner: true,
    setup(opts) {
      const T = (this.T = opts.threat || 1);
      const themes = ['hollow', 'combine', 'anvil', 'boneyard'];
      W.reset({ bound: 115, theme: themes[(Math.random() * themes.length) | 0], seed: Math.random() * 50 });
      // a retry keeps the same contract (type + mutator ride along in opts)
      this.type = opts.type || ['cull', 'salvage', 'bounty'][(Math.random() * 3) | 0];
      if (T < 2 && this.type === 'bounty') this.type = 'cull';
      this.mod = opts.mod !== undefined ? opts.mod : (T >= 2 ? ['swarm', 'armoured', 'volatile', 'nest', 'hunters'][(Math.random() * 5) | 0] : null);
      opts.type = this.type; opts.mod = this.mod;
      const avoid = [{ x: -60, y: 0, r: 10 }];
      if (this.type !== 'cull') for (let i = 0; i < 3; i++) W.spawnProp('wreck', rnd(-60, 70), rnd(-70, 70), { seed: (Math.random() * 12) | 0, rot: rnd(TAU), r: rnd(5, 8) });
      for (const pr of W.props) avoid.push({ x: pr.x, y: pr.y, r: pr.r + 5 });
      W.rockField(60 + Math.random() * 30, 108, { avoid, max: 3.8 });
      player(-60, 0);
      const MOD = { swarm: 'SWARM — Mites in numbers', armoured: 'ARMOURED — hulls +30%', volatile: 'VOLATILE — Lien drones everywhere', nest: 'SNIPER NEST — Auditors on overwatch', hunters: 'HUNTERS — Welders hunt in packs' };
      hud.banner(`CONTRACT — THREAT ${T}`, ({ cull: 'Clear the sector', salvage: 'Recover the cargo', bounty: 'Bring down the target' }[this.type]) + (this.mod ? ' · ' + MOD[this.mod] : ''), 4200);
    },
    *script(opts) {
      const m = MISSIONS.contract, T = m.T, mod = m.mod;
      W._maxDivers = 3 + Math.min(3, Math.floor(T / 2));
      W.dmgScale = 1 + 0.1 * (T - 1);
      const cost = { mite: 1, lien: 1, welder: 2, bailiff: 3, hauler: 4, notary: 4, auditor: 4, echoling: 5 };
      const pools = [['mite', 'mite', 'welder', 'hauler'], ['bailiff', 'notary', 'lien', 'auditor', 'mite'], ['mite', 'bailiff', 'lien', 'welder', 'auditor', 'notary', 'hauler']];
      if (T >= 6) pools.push(['echoling', 'bailiff', 'auditor', 'notary', 'mite']);
      const hpMul = (1 + 0.22 * (T - 1)) * (mod === 'armoured' ? 1.3 : 1);
      const mk = (budget) => { const pool = pools[(Math.random() * pools.length) | 0]; const list = {}; let b = budget, guard = 0; while (b > 0 && guard++ < 80) { const k = pool[(Math.random() * pool.length) | 0]; if (cost[k] > b + 1) continue; if (k === 'notary' && (list.notary || 0) >= 2) continue; list[k] = (list[k] || 0) + 1; b -= cost[k]; }
        if (mod === 'swarm') list.mite = (list.mite || 0) + 8 + T; if (mod === 'volatile') list.lien = (list.lien || 0) + 4 + Math.floor(T / 2); if (mod === 'nest') list.auditor = (list.auditor || 0) + 2; if (mod === 'hunters') list.welder = (list.welder || 0) + 3;
        return wave(Object.entries(list), { rmin: 34, rmax: 46, opts: { hpMul } }); };
      const elite = () => { const kind = S.storyComplete && T >= 4 && T % 3 === 1 ? 'echo' : T % 2 === 0 ? 'matriarch' : 'frigate'; const p = P(), a = rnd(TAU); const boss = W.spawnEnemy(kind, p.x + Math.cos(a) * 46, p.y + Math.sin(a) * 46, { hpMul: 0.45 + T * 0.17 }); hud.boss(boss); music('boss'); audio.sfx('boss_phase'); gfx.addShake(0.7); hud.objective(kind === 'matriarch' ? 'Kill the Matriarch' : kind === 'echo' ? 'Echo hunt — another loop\'s pilot' : 'Destroy the Combine frigate', boss); return boss; };
      yield 0.5; hud.say(COMMS.contract_intro, { pool: true });
      combat(true);
      if (m.type === 'cull') {
        const waves = 4 + Math.min(2, Math.floor(T / 3));
        for (let i = Mission.cp >= 1 ? 2 : 0; i < waves; i++) { hud.objective(`Clear the sector — wave ${i + 1}/${waves}`); const w = mk(9 + T * 4.4 + i * 2.5); yield 6; if (i % 2 === 1) w.push(...mk(4 + T * 1.5)); yield allDead(w); if (i === 1) Mission.checkpoint(1); yield 1.2; }
        if (T >= 3) { const boss = elite(); let esc = 18; yield () => { esc -= W.dt; if (esc <= 0) { esc = 22; if (W.enemies.length < 7) mk(4 + T * 1.5); } return boss.dead; }; yield 2.5; }
      } else if (m.type === 'salvage') {
        const crates = []; for (let i = 0; i < 3; i++) crates.push(W.spawnProp('cargo', rnd(-20, 80), rnd(-70, 70)));
        const beacon = { x: -60, y: 0, r: 2 }; let got = 0, spawnT = 4;
        W.hooks.draw = (A, T2) => { A.add(beacon.x, beacon.y, 0.3, 13 + Math.sin(T2 * 3), ...COL.teal, 0.5, T2, 1, SHAPE.RING, 0.05); A.add(beacon.x, beacon.y, 0.3, 2, ...COL.teal, 0.8, T2, 1, SHAPE.FLARE, 0); };
        W.hooks.step = (dt) => { for (const c of crates) { if (c.dead) continue; leash(c, 105); if (dist(c, beacon) < 6.5) { for (const q of W.players) if (q && q.tether.target === c) W.tetherRelease(q, true); fx.warpIn(c.x, c.y, 2, COL.teal); audio.sfx('craft_done'); W.dropScrap(c.x, c.y, 30 + T * 6, 2); W.remove(c); got++; if (W.pop) W.pop(beacon.x, beacon.y, `CRATE ${got}/3`, 'teal'); if (got === 2) Mission.checkpoint(1); } } };
        yield () => { const next = crates.find((c) => !c.dead); hud.objective(`Tow salvage crates to the beacon (${got}/3)`, next && next.tetheredBy ? beacon : next); spawnT -= W.dt; if (spawnT <= 0 && W.enemies.length < 5 + T) { spawnT = 14; mk(6 + T * 2.8); } return got >= 3; };
        W.hooks.step = null;
        if (T >= 3) { hud.say([{ who: 'kettle', text: 'Something large just noticed the beacon. I did say it was loud.' }]); yield 2; const boss = elite(); let esc = 18; yield () => { esc -= W.dt; if (esc <= 0) { esc = 22; if (W.enemies.length < 7) mk(4 + T * 1.5); } return boss.dead; }; yield 2.5; }
        else { hud.objective('Mop up'); yield fieldClear; }
      } else {
        hud.objective('Draw out the target'); let w = mk(7 + T * 3); yield allDead(w); w = mk(8 + T * 3); yield allDead(w); Mission.checkpoint(1); yield 1;
        const boss = elite();
        let esc = 16; yield () => { esc -= W.dt; if (esc <= 0) { esc = 22; if (W.enemies.length < 7) mk(4 + T * 1.8); } return boss.dead; };
        yield 2.5;
      }
      combat(false); hud.objective(''); hud.say(COMMS.contract_done, { pool: true }); yield 2.5;
    },
  },

  // ═════════════════════════════════════ SIM POD DUELS ═════════════════════════════════════
  duel: {
    bound: 62, theme: 'sim', mode: 'duel', noBanner: true, music: 'combat',
    setup(opts) {
      W.rockField(26, 58, { avoid: [{ x: -34, y: 0, r: 10 }, { x: 34, y: 0, r: 10 }], max: 3.2 });
      const a = W.spawnPlayer(0, -34, 0); a.aim = a.rot = 0;
      this.vsAI = !opts.pvp;
      if (opts.pvp) { const b = W.spawnPlayer(1, 34, 0, { team: TEAM.ENEMY }); b.aim = b.rot = Math.PI; }
      gfx.cam.x = 0; gfx.cam.y = 0;
      this.score = [0, 0];
    },
    *script(opts) {
      const m = MISSIONS.duel; const first = 3;
      hud.say(COMMS.duel_intro);
      while (m.score[0] < first && m.score[1] < first) {
        const a = W.players[0], b = W.players[1];
        W.B.n = 0; for (const mm of [...W.missiles]) W.remove(mm);
        W.revivePlayer(a, 1, -34, 0); if (b) W.revivePlayer(b, 1, 34, 0);
        let foe = null;
        if (m.vsAI) { for (const e of [...W.enemies]) W.remove(e); foe = W.spawnEnemy('echo', 34, 0, { hpMul: 0.3 + 0.06 * (S.duel.wins || 0) }); foe.def = { ...foe.def, name: 'SIM: ECHO PATTERN' }; // the pod builds the pattern to match whatever you flew in with
          const pst = a.st, wins = S.duel.wins || 0; foe.hp = foe.maxHp = Math.max(520, pst.dps * (17 + 2 * Math.min(8, wins))); foe.shieldMax = Math.max(80, pst.shield * 1.2); foe.shield = foe.shieldMax; W.dmgScale = Math.max(0.8, (pst.hull + pst.shield) / 150) * (1 + 0.05 * Math.min(8, wins)); hud.boss(foe); }
        hud.banner(`ROUND ${m.score[0] + m.score[1] + 1}`, `${m.score[0]} — ${m.score[1]}`, 1800);
        hud.objective(m.vsAI ? 'First to 3 rounds — beat the Echo pattern' : 'First to 3 rounds');
        W.frozen = true; if (foe) foe.stun = 2; yield 1.8; W.frozen = false;
        yield () => a.down || (b ? b.down : foe.dead);
        if (a.down) m.score[1]++; else m.score[0]++;
        yield 2.2;
      }
      const won = m.score[0] >= first;
      hud.banner(won ? (m.vsAI ? 'SIMULATION WON' : 'PLAYER 1 WINS') : (m.vsAI ? 'SIMULATION LOST' : 'PLAYER 2 WINS'), `${m.score[0]} — ${m.score[1]}`, 3000);
      Mission.duelWon = won;
      yield 3;
    },
  },
};
