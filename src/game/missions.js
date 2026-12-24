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

const TAU = Math.PI * 2;
const P = () => W.players[0];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const nearestPlayerDist = (t) => { let d = 1e9; for (const p of W.players) if (p && !p.down) d = Math.min(d, dist(p, t)); return d; };
const anyPlayer = (fn) => W.players.some((p) => p && fn(p));
const G = (s) => hud.glyphs(s);

export const Mission = {
  id: null, def: null, gen: null, waitFn: null, waitT: 0, done: false, failed: null, phase: '', result: null, onEnd: null, t: 0, storyBeat: false,

  start(id, opts = {}) {
    const def = MISSIONS[id]; this.id = id; this.def = def; this.done = false; this.failed = null; this._reviveAt = 0; this.result = null; this.t = 0; this.opts = opts;
    W.coopScale = 1;
    W.drink = S.flags.drink || null; if (S.flags.drink) { S.flags.drink = null; }
    W.reset({ bound: def.bound || 120, theme: def.theme, seed: def.seed || 1, mode: def.mode || 'mission' });
    hud.reset();
    def.setup(opts);
    W.hooks.playerDown = (p) => this._down(p);
    this.gen = def.script(opts); this.waitFn = null; this.waitT = 0;
    audio.music(def.music || 'calm');
    const b = MISSION_BRIEFS[id];
    if (b && !def.noBanner) hud.banner(b.title, def.sub || '', 3600);
  },

  _down(p) {
    hud.say(COMMS.player_down, { pool: true });
    const other = W.players.find((q) => q && q !== p && !q.down && !q.dead); // [net] works for 3 pilots too
    const boss = W.enemies.find((e) => e.def.boss);
    const solo = !other || other.down;
    if (W.mode === 'duel') return;
    if (solo) this._reviveAt = W.time + 1.9; // sim-time, so it behaves the same at any game speed
  },
  _revive() {
    this._reviveAt = 0;
    if (this.done || this.failed || !W.players[0]) return;
    // Pip drags you clear; Tam's field patch. The fight goes on — bosses claw back a little, less each time.
    const boss = W.enemies.find((e) => e.def.boss);
    const dth = W.stats.deaths; const heal = S.settings.difficulty === 'brutal' ? 0.3 : S.settings.difficulty === 'story' ? 0 : Math.max(0, 0.12 - 0.04 * (dth - 1));
    if (boss && !boss.dead) boss.hp = Math.min(boss.maxHp, boss.hp + boss.maxHp * heal);
    for (const q of W.players) if (q && q.down) W.revivePlayer(q, 1);
    W.stats.scrap = Math.round(W.stats.scrap * 0.85);
    hud.say(COMMS.retry, { pool: true });
  },

  update(dt) {
    if (!this.gen || this.done || this.failed) return;
    this.t += dt;
    if (this._reviveAt && W.time >= this._reviveAt) this._revive();
    // co-op: scale as soon as a second pilot is in
    { const n = W.players.filter((q) => q && !q.dead).length; if (n > 1 && W.mode !== 'duel' ? W.coopScale !== 1 + 0.55 * (n - 1) : false) W.coopScale = 1 + 0.55 * (n - 1); } // [net] 1.55 for two pilots, 2.1 for three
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
  fail(reason) { if (this.failed || this.done) return; this.failed = reason; if (this.onFail) this.onFail(reason); },

  _result() {
    const st = W.stats, par = this.def.par || 360;
    let score = 3; if (st.deaths > 0) score--; if (st.deaths > 2) score--; if (st.time > par * 1.5) score--; if (st.slingKills >= 3 || st.ventKills >= 4) score++;
    const rating = ['C', 'C', 'B', 'A', 'S'][Math.max(0, Math.min(4, score))];
    const bonus = rating === 'S' ? 0.5 : rating === 'A' ? 0.25 : 0;
    let worst = '', wv = 0; for (const k in st.by || {}) if (st.by[k] > wv) { wv = st.by[k]; worst = k; }
    return { id: this.id, worst, time: st.time, kills: st.kills, deaths: st.deaths, slingKills: st.slingKills, ventKills: st.ventKills, scrap: Math.round(st.scrap), rating, bonus };
  },
};

// ── script helpers ───────────────────────────────────────────────────────────
const say = (k) => hud.say(k);
const quiet = () => !hud.busy;
function* sayWait(k) { hud.say(k); yield quiet; }
function* freezeSay(k) { W.frozen = true; hud.say(k); yield quiet; W.frozen = false; }
const allDead = (arr) => () => arr.every((e) => e.dead);
const fieldClear = () => W.enemies.length === 0;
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
  if (active && !W.players[1]) { const p = W.players[0]; W.spawnPlayer(1, p.x + 3, p.y - 3); hud.say(COMMS.coop_join); fx.warpIn(p.x + 3, p.y - 3, 2, COL.amber); }
}
/** Keep a critical tow object from being lost in the void. */
function leash(obj, max = W.bound - 6) { const d = Math.hypot(obj.x, obj.y); if (d > max && obj.body) { obj.body.setTranslation({ x: (obj.x / d) * (max - 4), y: (obj.y / d) * (max - 4) }, true); obj.body.setLinvel({ x: 0, y: 0 }, true); } }
function music(m) { audio.music(m); }
function combat(on) { audio.music(on ? 'combat' : 'calm'); }

export const MISSIONS = {
  // ═════════════════════════════════════ M1 — FIRST DAY ════════════════════════════════════
  m1: {
    theme: 'hollow', seed: 1, bound: 125, par: 330, sub: 'The Hollow — day one',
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
      hud.hint(G('{move} fly &nbsp;·&nbsp; {aim} aim')); yield 0.4; say('m1_intro'); say('m1_move');
      const sx = p.x, sy = p.y; yield () => Math.hypot(p.x - sx, p.y - sy) > 10;
      hud.hint(G('{fire} fire the rivet driver')); say('m1_shoot');
      const s0 = W.stats.shots; yield () => W.stats.shots - s0 >= 4;
      hud.hint(''); hud.objective('Reach the wreck', m.wreck);
      yield () => nearestPlayerDist(m.wreck) < 34;
      combat(true); say('m1_mites'); hud.objective('Clear the Gleaners off the wreck');
      let heatSaid = false; W.hooks.heatHigh = () => { if (!heatSaid) { heatSaid = true; say('m1_heat'); hud.hint(G('Running hot — {vent} VENT: dump heat as a shockwave')); setTimeout(() => hud.hint(''), 9000); } };
      let w1 = wave([['mite', 4]], { x: m.wreck.x, y: m.wreck.y, rmin: 8, rmax: 14 });
      yield allDead(w1);
      w1 = wave([['mite', 6]], { x: m.wreck.x, y: m.wreck.y, rmin: 18, rmax: 28 });
      yield allDead(w1);
      combat(false); say('m1_cleared'); yield 1.2;
      say('m1_tether'); hud.objective('Tether the black box', m.box); hud.hint(G('Aim at the black box · {tether} fire the TETHER' + (S.settings.toggleTether || p.inp.device === 'touch' ? '' : ' (hold)')));
      yield () => !!m.box.tetheredBy || dist(m.box, penny) < 26;
      say('m1_tow'); hud.hint(G('Keep holding {tether} · tow it home')); hud.objective('Tow the black box to the Bad Penny', penny);
      const mark = () => { leash(m.box); hud.objTarget = m.box.tetheredBy ? penny : m.box; };
      yield () => { mark(); return dist(m.box, penny) < 62 || W.stats.time > 600; };
      hud.hint(''); combat(true); say('m1_ambush');
      const w2 = wave([['mite', 7]], { x: m.box.x, y: m.box.y, rmin: 26, rmax: 34 });
      yield 2.5; say('m1_kick'); hud.hint(G('{kick} KICK — a burst of speed that slips through fire'));
      let kicked = false; W.hooks.kicked = () => { kicked = true; };
      yield () => { mark(); return w2.every((e) => e.dead); };
      hud.hint(''); combat(false);
      hud.objective('Tow the black box to the Bad Penny', penny);
      yield () => { mark(); hud.hint(m.box.tetheredBy ? '' : G('{tether} re-attach the tether to the black box')); return dist(m.box, penny) < 25; };
      for (const q of W.players) if (q) W.tetherRelease(q, true);
      fx.ring(m.box.x, m.box.y, 5, COL.amber, 0.6); fx.flare(m.box.x, m.box.y, 5, COL.amber, 0.3); audio.sfx('dock'); W.remove(m.box);
      hud.objective(''); hud.hint('');
      yield* sayWait('m1_home');
      music('none'); W.frozen = true; W.camLock = { x: penny.x, y: penny.y, h: 62 };
      yield 0.6; yield* sayWait('m1_outro'); yield 0.8;
    },
  },

  // ═════════════════════════════════════ M2 — PAPER TRAIL ══════════════════════════════════
  m2: {
    theme: 'hollow', seed: 4, bound: 120, par: 400, sub: 'Coordinates from a dead woman',
    setup() {
      this.wreck = W.spawnProp('wreck', 30, 8, { seed: 2, rot: -0.6, r: 8 });
      W.rockField(85, 115, { avoid: [{ x: 30, y: 8, r: 14 }, { x: -70, y: 0, r: 10 }] });
      player(-70, 0);
    },
    *script() {
      const m = MISSIONS.m2, p = P();
      yield 0.6; say('m2_intro'); hud.objective('Find the second wreck', m.wreck);
      yield () => nearestPlayerDist(m.wreck) < 36;
      combat(true); say('m2_wreck'); hud.objective('Clear the Gleaners');
      let w = wave([['mite', 8]], { x: m.wreck.x, y: m.wreck.y, rmin: 9, rmax: 18 });
      yield allDead(w);
      music('none'); yield 0.8;
      // Voss
      yield* freezeSay('m2_voss_arrives');
      music('combat');
      w = wave([['bailiff', 2], ['notary', 1]], { rmin: 30, rmax: 38, arc: 1.2 });
      yield 1.5; say('m2_notary'); hud.objective('Repel the Combine — break the Notary\'s shield link first'); hud.hint(G('The NOTARY shields its friends. Kill it first — or {tether} it and drag it away'));
      yield allDead(w); hud.hint('');
      say('m2_sling'); hud.hint(G('{tether} a rock · swing it · release to SLING'));
      w = wave([['bailiff', 2], ['notary', 1], ['mite', 3]], { rmin: 32, rmax: 40, arc: 1.5 });
      let slung = false, yanked = false; W.hooks.released = (pl, e) => { if (e.type === 'rock' && e.thrownT > 0) slung = true; }; W.hooks.yanked = () => { yanked = true; };
      yield () => slung || w.every((e) => e.dead);
      say('m2_yank'); hud.hint(G('While tethered: {kick} to YANK — light things come to you, you fly to heavy things'));
      yield () => (yanked && w.every((e) => e.dead)) || w.every((e) => e.dead);
      hud.hint(''); combat(false);
      // the box
      m.box = W.spawnProp('blackbox', m.wreck.x - 9, m.wreck.y - 6); fx.ring(m.box.x, m.box.y, 4, COL.amber, 0.5);
      say('m2_box'); hud.objective('Tether the black box fragment', m.box);
      yield () => !!m.box.tetheredBy;
      combat(true); say('m2_wave2'); hud.objective('Protect the fragment until Kettle plots the jump');
      w = wave([['bailiff', 2], ['notary', 1], ['mite', 4]], { rmin: 34, rmax: 42 });
      let t = 40; W.hooks.step = (dt) => { t -= dt; hud.timer(t > 0 ? `JUMP PLOT ${Math.ceil(t)}s` : ''); leash(m.box); };
      yield 14; const w3 = wave([['bailiff', 1], ['mite', 4]], { rmin: 34, rmax: 42 });
      yield () => t <= 0 || (w.every((e) => e.dead) && w3.every((e) => e.dead));
      W.hooks.step = null; hud.timer('');
      hud.objective('Grab the fragment and hold on', m.box);
      yield () => !!m.box.tetheredBy || nearestPlayerDist(m.box) < 7;
      combat(false); hud.objective('');
      for (const e of [...W.enemies]) { fx.warpIn(e.x, e.y, e.r); W.remove(e); }
      yield* sayWait('m2_outro');
    },
  },

  // ═════════════════════════════════════ M3 — STANDING ORDER ═══════════════════════════════
  m3: {
    theme: 'anvil', seed: 7, bound: 108, par: 460, sub: 'The Anvil — bait', tough: 1.45,
    setup() {
      const penny = (this.penny = W.spawnProp('penny', 0, 0, { rot: -0.4 })); penny.hp = penny.maxHp = 1500;
      this.pylons = []; this.cells = [];
      for (let i = 0; i < 3; i++) { const a = Math.PI / 2 + (i * TAU) / 3; this.pylons.push(W.spawnProp('pylon', Math.cos(a) * 31, Math.sin(a) * 31, { active: false })); }
      const cp = [[66, 34], [-72, 12], [8, -74]];
      for (const [x, y] of cp) this.cells.push(W.spawnProp('cell', x, y));
      W.rockField(64, 104, { avoid: [{ x: 0, y: 0, r: 40 }, ...cp.map(([x, y]) => ({ x, y, r: 5 }))] });
      player(12, -26);
    },
    *script() {
      const m = MISSIONS.m3, penny = m.penny;
      let armed = 0, hurtSaid = false;
      W.hooks.propDamaged = (pr) => { if (pr === penny && !hurtSaid && penny.hp < penny.maxHp * 0.5) { hurtSaid = true; say('m3_penny_hurt'); } };
      W.hooks.propDestroyed = (pr) => { if (pr === penny) { fx.explosion(0, 0, 9, COL.fire); Mission.fail('The Bad Penny was lost.'); } };
      // arc fence between armed pylons
      const fence = () => { const out = []; const P3 = m.pylons; for (let i = 0; i < 3; i++) { const a = P3[i], b = P3[(i + 1) % 3]; if (a.active && b.active) out.push([a, b]); } return out; };
      W.hooks.step = (dt) => {
        for (const c of m.cells) { if (c.dead) continue; leash(c, 100); for (const py of m.pylons) if (!py.active && dist(c, py) < 4.2) { py.active = true; armed++; for (const q of W.players) if (q && q.tether.target === c) W.tetherRelease(q, true); fx.ring(py.x, py.y, 8, COL.cyan, 0.6, 0.1); fx.flare(py.x, py.y, 8, COL.cyan, 0.4); gfx.light(py.x, py.y, 0x60d0ff, 80, 0.5); audio.sfx('craft_done'); W.remove(c); say('m3_cell' + armed); hud.objective(`Tow power cells to the pylons (${armed}/3)`, m.cells.find((k) => !k.dead) || null); break; } }
        for (const [a, b] of fence()) { const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy), nx = dx / L, ny = dy / L; for (const e of W.enemies) { const ox = e.x - a.x, oy = e.y - a.y, pr = ox * nx + oy * ny; if (pr < 0 || pr > L) continue; if (Math.abs(ox * ny - oy * nx) < e.r + 0.7) { W.damage(e, 34 * dt, { src: P(), wire: true }); if (Math.random() < 0.4) fx.sparks(e.x, e.y, 2, COL.cyan, 12); } } }
      };
      W.hooks.draw = (A, T) => {
        for (const py of m.pylons) { A.add(py.x, py.y, 1.5, py.active ? 2.2 + Math.sin(T * 6) * 0.3 : 4.5, ...(py.active ? COL.cyan : COL.amber), py.active ? 0.9 : 0.25 + 0.15 * Math.sin(T * 3), 0, 1, py.active ? SHAPE.DOT : SHAPE.RING, 0.06); }
        for (const [a, b] of fence()) { let lx = a.x, ly = a.y; const N = 10; for (let i = 1; i <= N; i++) { const u = i / N, j = i < N ? (Math.random() - 0.5) * 0.9 : 0; const qx = a.x + (b.x - a.x) * u + j, qy = a.y + (b.y - a.y) * u + j; A.line(lx, ly, qx, qy, 0.4, 0.3, ...COL.cyan, 0.85); lx = qx; ly = qy; } }
      };
      yield 0.6; yield* sayWait('m3_intro'); say('m3_cells');
      hud.objective('Tow power cells to the pylons (0/3)', m.cells[0]); hud.hint(G('{tether} a power cell and drag it into an empty pylon'));
      let harass = 0;
      yield () => { harass += W.dt; if (harass > 16 && W.enemies.length < 3) { harass = 0; wave([['mite', 3]], { rmin: 30, rmax: 40 }); } if (armed >= 1) hud.hint(''); return armed >= 3; };
      hud.hint(''); hud.objective('Hold the line — protect the Bad Penny', null);
      yield* sayWait('m3_cell3'); yield 1;
      combat(true); say('m3_wave1');
      let w = wave([['lien', 7]], { x: 0, y: 0, rmin: 70, rmax: 85, opts: { targetProp: penny } }).concat(wave([['lien', 4], ['mite', 6]], { rmin: 36, rmax: 46 }));
      yield 9; w = w.concat(wave([['lien', 6], ['welder', 2]], { x: 0, y: 0, rmin: 70, rmax: 85, opts: { targetProp: penny } }), wave([['bailiff', 2]], { rmin: 36, rmax: 46 }));
      hud.hint(G('LIEN drones explode on contact — shoot them early, or {tether} one and throw it back'));
      yield allDead(w); hud.hint(''); yield 1.5;
      say('m3_wave2'); hud.hint('AUDITORS need line of sight. Rocks are cover — tow one with you');
      w = wave([['auditor', 3], ['bailiff', 3]], { rmin: 40, rmax: 50, arc: 2 }).concat(wave([['lien', 5]], { x: 0, y: 0, rmin: 70, rmax: 85, opts: { targetProp: penny } }));
      yield 10; w = w.concat(wave([['auditor', 2], ['bailiff', 2], ['notary', 1]], { rmin: 40, rmax: 50, arc: 2 }), wave([['lien', 5], ['mite', 5]], { x: 0, y: 0, rmin: 70, rmax: 85, opts: { targetProp: penny } }));
      yield allDead(w); hud.hint(''); yield 1.5;
      say('m3_wave3'); audio.intensity(1);
      w = wave([['notary', 2], ['bailiff', 4], ['auditor', 2]], { rmin: 40, rmax: 52 }).concat(wave([['lien', 8], ['welder', 2]], { x: 0, y: 0, rmin: 70, rmax: 88, opts: { targetProp: penny } }));
      yield 12; let w2 = wave([['lien', 6], ['bailiff', 2]], { x: 0, y: 0, rmin: 70, rmax: 88, opts: { targetProp: penny } });
      yield 12; w2 = w2.concat(wave([['lien', 6], ['welder', 3], ['bailiff', 2]], { x: 0, y: 0, rmin: 70, rmax: 88, opts: { targetProp: penny } }), wave([['auditor', 2], ['notary', 1]], { rmin: 42, rmax: 52 }));
      yield () => w.every((e) => e.dead) && w2.every((e) => e.dead);
      combat(false); hud.objective(''); W.hooks.step = null;
      yield* sayWait('m3_outro');
    },
  },

  // ═════════════════════════════════════ M4 — THE BONEYARD ═════════════════════════════════
  m4: {
    theme: 'boneyard', seed: 11, bound: 135, par: 520, sub: 'Deep Hollow', music: 'calm', tough: 1.8,
    setup() {
      const spots = [[0, 0, 9], [38, 30, 7], [-30, 38, 8], [22, -40, 7], [-46, -22, 6], [64, -8, 8], [-8, 66, 7], [70, 48, 6], [-78, 30, 7], [40, -78, 6], [-40, -70, 8], [96, 20, 7]];
      this.wrecks = spots.map(([x, y, r], i) => W.spawnProp('wreck', x, y, { seed: i + 3, rot: rnd(TAU), r }));
      W.rockField(95, 128, { avoid: [...spots.map(([x, y, r]) => ({ x, y, r: r + 5 })), { x: -112, y: 0, r: 12 }], max: 3.6 });
      player(-112, 0);
    },
    *script() {
      const m = MISSIONS.m4;
      yield 0.6; say('m4_intro'); hud.objective('Follow the signal into the Boneyard', m.wrecks[4]);
      yield () => nearestPlayerDist(m.wrecks[4]) < 30;
      // the reveal: pull the camera way out, let it sit
      music('none'); hud.objective(''); W.frozen = true; W.camLock = { x: 0, y: 5, h: 150 };
      yield 2.2; yield* sayWait('m4_wrecks'); yield 0.8;
      W.camLock = null; W.frozen = false; yield 0.8;
      combat(true); say('m4_haulers'); hud.objective('Survive the Gleaner harvesters');
      hud.hint('HAULERS throw rocks. A glowing rock is coming your way — sidestep, or shoot the Hauler first');
      let w = wave([['hauler', 3], ['mite', 5]], { rmin: 30, rmax: 42 });
      yield allDead(w); hud.hint('');
      say('m4_welders');
      let lat = false; W.hooks.latched = () => { if (!lat) { lat = true; hud.hint(G('A WELDER has latched on — {kick} to shake it off')); setTimeout(() => hud.hint(''), 7000); } };
      w = wave([['welder', 5], ['mite', 5], ['hauler', 1]], { rmin: 30, rmax: 42 });
      yield allDead(w); hud.hint(''); music('none'); yield 1.5;
      // Matriarch
      const p = P(); const a = Math.atan2(-p.y, -p.x);
      const boss = W.spawnEnemy('matriarch', p.x + Math.cos(a) * 44, p.y + Math.sin(a) * 44, {});
      W.focus = { x: boss.x, y: boss.y, w: 0.5 }; W.zoomBias = 1.25; W.frozen = true;
      gfx.addShake(0.8); audio.sfx('boss_phase');
      yield* sayWait('m4_matriarch'); W.focus = null; W.frozen = false; hud.boss(boss); music('boss');
      hud.objective('Kill the Matriarch'); hud.hint(G('Armoured from the front. Get behind her — or {tether} a rock and SLING it into her to stun'));
      let half = false, tip = 0;
      W.hooks.armorHit = () => { tip++; };
      W.hooks.bossStunned = () => hud.hint('STUNNED — her armour is down. Unload!');
      yield () => { if (!half && boss.hp < boss.maxHp * 0.5) { half = true; say('m4_matriarch_half'); hud.hint(''); } return boss.dead; };
      W.zoomBias = 0; hud.hint(''); combat(false); music('none'); yield 2.5;
      yield* sayWait('m4_matriarch_dead');
      m.box = W.spawnProp('blackbox', boss.x, boss.y); fx.ring(m.box.x, m.box.y, 4, COL.amber, 0.5);
      hud.objective('Recover the black box', m.box);
      yield () => !!m.box.tetheredBy || nearestPlayerDist(m.box) < 3;
      hud.objective(''); yield* sayWait('m4_box'); yield 0.6; yield* sayWait('m4_outro');
    },
  },

  // ═════════════════════════════════════ M5 — TERMS & CONDITIONS ═══════════════════════════
  m5: {
    theme: 'combine', seed: 15, bound: 112, par: 480, sub: 'An offer, in writing', music: 'none', tough: 2.1,
    setup() {
      W.rockField(52, 106, { avoid: [{ x: 0, y: 26, r: 26 }, { x: 0, y: -40, r: 10 }], max: 3.4 });
      player(0, -42); P().aim = Math.PI / 2; P().rot = Math.PI / 2;
    },
    *script() {
      yield 0.8; yield* sayWait('m5_intro');
      const boss = W.spawnEnemy('frigate', 0, 30, { rot: 0 });
      gfx.addShake(1); audio.sfx('warp'); audio.sfx('boss_phase'); fx.ring(0, 30, 30, COL.magenta, 0.9, 0.06);
      W.frozen = true; W.camLock = { x: 0, y: 4, h: 78 };
      boss.stun = 999; for (const q of boss.parts) q.stun = 999;
      yield 1.2; yield* sayWait('m5_offer');
      let pick = null; hud.choice('m5_offer').then((o) => { pick = o || { next: 'm5_refuse_a' }; });
      yield () => !!pick;
      S.flags.refusal = pick.next;
      yield* sayWait(pick.next);
      W.camLock = null; W.frozen = false; boss.stun = 0; for (const q of boss.parts) q.stun = 0;
      music('boss'); hud.boss(boss); say('m5_boss_start'); W.zoomBias = 1.4;
      hud.objective('Destroy the shield generators on the Fine Print');
      let tip = 0, esc = 18, ph = 1;
      W.hooks.immuneHit = () => { if (++tip === 25) hud.hint('The hull is shielded. Destroy the two glowing SHIELD GENERATORS first'); };
      W.hooks.bossPhase = (e, n) => { ph = n; hud.hint(''); if (n === 2) { say('m5_phase2'); hud.objective('Break the Fine Print'); } else { say('m5_phase3'); audio.intensity(1); } };
      W.hooks.tractor = () => hud.hint(G('REPOSSESSION BEAM — {kick} to break free, or put a rock between you'));
      W.hooks.tractorBroken = () => hud.hint('');
      yield () => { esc -= W.dt; if (esc <= 0 && !boss.dead) { esc = ph === 1 ? 22 : 30; if (W.enemies.filter((e) => e.kind === 'bailiff').length < 3) wave([['bailiff', 2]], { rmin: 34, rmax: 44 }); } return boss.dead; };
      hud.hint(''); hud.objective(''); music('none'); W.zoomBias = 0; yield 3;
      yield* sayWait('m5_boss_dead'); yield 0.5; yield* sayWait('m5_outro');
    },
  },

  // ═════════════════════════════════════ M6 — BAD PENNY ════════════════════════════════════
  m6: {
    theme: 'lantern', seed: 21, bound: 118, par: 540, sub: 'The Lantern', music: 'calm', tough: 2.4,
    setup() {
      this.lantern = W.spawnProp('lantern', 0, 30, {}); this.lantern.mesh.position.z = -14; this.lantern.noBlock = true;
      this.penny = W.spawnProp('penny', -30, -92, { rot: 0.6 });
      const spots = [[60, -30, 7], [-66, 10, 7], [44, 78, 6], [-50, 80, 7]];
      for (const [x, y, r] of spots) W.spawnProp('wreck', x, y, { seed: (x + 100) | 0, rot: rnd(TAU), r });
      W.rockField(60, 112, { avoid: [{ x: 0, y: 30, r: 20 }, { x: -30, y: -92, r: 24 }, ...spots.map(([x, y, r]) => ({ x, y, r: r + 4 }))], max: 3.4 });
      player(-14, -66); P().aim = Math.PI / 2; P().rot = Math.PI / 2;
    },
    *script() {
      const m = MISSIONS.m6, L = m.lantern;
      const pulses = [];
      W.hooks.draw = (A, T) => {
        // the wound itself
        for (let i = 0; i < 5; i++) A.add(L.x, L.y, -3, 26 - i * 4 + Math.sin(T * (1 + i * 0.4) + i) * 1.5, 2.0, 0.9 + i * 0.25, 3.8, 0.1 + i * 0.05, T * (0.2 + i * 0.1) * (i % 2 ? 1 : -1), 1, SHAPE.RING, 0.14);
        A.add(L.x, L.y, -3, 20 + Math.sin(T * 2) * 2, 2.2, 1.2, 3.6, 0.3); A.add(L.x, L.y, -3, 7, 4, 4, 4, 0.75);
        for (const pz of pulses) { A.add(L.x, L.y, 0.5, pz.r * 2, 3.2, 1.2, 4, 0.9, 0, 1, SHAPE.RING, Math.min(0.2, 1.6 / pz.r)); A.add(L.x, L.y, 0.5, pz.r * 2 + 1.2, 2, 0.8, 3.5, 0.35, 0, 1, SHAPE.RING, Math.min(0.3, 3 / pz.r)); }
      };
      W.hooks.step = (dt) => {
        if (Math.random() < 0.5) { const a = rnd(TAU), d = rnd(16, 40); fx.p(L.x + Math.cos(a) * d, L.y + Math.sin(a) * d, { vx: -Math.cos(a) * 9, vy: -Math.sin(a) * 9, life: 1.3, s0: 0.1, s1: 0.5, col: COL.violet, a: 0.7, drag: 0 }); }
        for (let i = pulses.length - 1; i >= 0; i--) { const pz = pulses[i]; pz.r += 26 * dt; for (const q of W.players) { if (!q || q.down) continue; const d = Math.hypot(q.x - L.x, q.y - L.y); if (Math.abs(d - pz.r) < 1.3 && !pz.hit[q.index]) { pz.hit[q.index] = 1; if (q.iframes <= 0) { W.damage(q, 14, { ang: Math.atan2(L.y - q.y, L.x - q.x), what: 'lantern pulse' }); } else { fx.sparks(q.x, q.y, 8, COL.violet, 14); W.say('close_call', 0.5); } } } if (pz.r > 150) pulses.splice(i, 1); }
      };
      yield 0.6; say('m6_intro'); hud.objective('Approach the Lantern', L);
      yield () => nearestPlayerDist(L) < 58;
      hud.objective(''); W.frozen = true; W.camLock = { x: L.x, y: L.y - 6, h: 120 }; music('none');
      yield 1.8; yield* sayWait('m6_lantern'); W.camLock = null; W.frozen = false; yield 0.6;
      combat(true); hud.objective('Something is coming through — hold');
      let w = wave([['mite', 6], ['bailiff', 2], ['welder', 2]], { x: L.x, y: L.y, rmin: 6, rmax: 14 });
      yield allDead(w);
      w = wave([['hauler', 2], ['auditor', 2], ['lien', 5], ['notary', 1]], { x: L.x, y: L.y, rmin: 6, rmax: 14 });
      yield allDead(w);
      music('none'); hud.objective(''); yield 1.6;
      // Echo
      gfx.addShake(1); audio.sfx('warp'); audio.sfx('boss_phase'); fx.nova(L.x, L.y, 16, COL.violet, 1.5);
      const boss = W.spawnEnemy('echo', L.x, L.y - 4, {}); boss.stun = 999;
      W.frozen = true; W.focus = { x: boss.x, y: boss.y, w: 0.6 }; W.zoomBias = 0.8;
      yield* sayWait('m6_echo_arrives');
      W.frozen = false; W.focus = null; W.zoomBias = 0; boss.stun = 0; hud.boss(boss); music('boss'); hud.objective('Break the loop'); W.zoomBias = 1.15;
      let pulseT = 0, ph = 1;
      W.hooks.bossPhase = (e, n) => { ph = n; if (n === 2) { say('m6_echo_p2'); wave([['echoling', 2]], { x: L.x, y: L.y, rmin: 5, rmax: 10 }); } else { say('m6_echo_p3'); audio.intensity(1); hud.hint(G('The Lantern is pulsing — {kick} THROUGH the wave')); setTimeout(() => hud.hint(''), 8000); } };
      yield () => { if (ph === 3) { pulseT -= W.dt; if (pulseT <= 0) { pulseT = 5.5; pulses.push({ r: 4, hit: [0, 0] }); audio.sfx('boss_phase', { vol: 0.5, pitch: 1.5 }); gfx.addShake(0.3); } } return boss.dead; };
      hud.hint(''); hud.objective(''); music('none'); pulses.length = 0;
      yield 3.2; yield* sayWait('m6_echo_dead'); yield 1;
      W.frozen = true; W.camLock = { x: L.x, y: L.y - 10, h: 100 }; music('victory');
      yield 1.5; yield* sayWait('m6_ending'); yield 1.5;
    },
  },

  // ═════════════════════════════════════ CONTRACTS (endgame / side work) ═══════════════════
  contract: {
    bound: 115, noBanner: true,
    setup(opts) {
      const T = (this.T = opts.threat || 1);
      const themes = ['hollow', 'combine', 'anvil', 'boneyard'];
      W.reset({ bound: 115, theme: themes[(Math.random() * themes.length) | 0], seed: Math.random() * 50 });
      this.type = ['cull', 'salvage', 'bounty'][(Math.random() * 3) | 0];
      if (T < 2 && this.type === 'bounty') this.type = 'cull';
      const avoid = [{ x: -60, y: 0, r: 10 }];
      if (this.type !== 'cull') for (let i = 0; i < 3; i++) W.spawnProp('wreck', rnd(-60, 70), rnd(-70, 70), { seed: (Math.random() * 12) | 0, rot: rnd(TAU), r: rnd(5, 8) });
      for (const pr of W.props) avoid.push({ x: pr.x, y: pr.y, r: pr.r + 5 });
      W.rockField(60 + Math.random() * 30, 108, { avoid, max: 3.8 });
      player(-60, 0);
      hud.banner(`CONTRACT — THREAT ${T}`, { cull: 'Clear the sector', salvage: 'Recover the cargo', bounty: 'Bring down the target' }[this.type]);
    },
    *script(opts) {
      const m = MISSIONS.contract, T = m.T;
      const cost = { mite: 1, lien: 1, welder: 2, bailiff: 3, hauler: 4, notary: 4, auditor: 4, echoling: 5 };
      const pools = [['mite', 'welder', 'hauler'], ['bailiff', 'notary', 'lien', 'auditor'], ['mite', 'bailiff', 'lien', 'welder', 'auditor', 'notary', 'hauler']];
      if (T >= 7) pools.push(['echoling', 'bailiff', 'auditor', 'notary']);
      const hpMul = 1 + 0.14 * (T - 1);
      const mk = (budget) => { const pool = pools[(Math.random() * pools.length) | 0]; const list = {}; let b = budget, guard = 0; while (b > 0 && guard++ < 60) { const k = pool[(Math.random() * pool.length) | 0]; if (cost[k] > b + 1) continue; if (k === 'notary' && (list.notary || 0) >= 2) continue; list[k] = (list[k] || 0) + 1; b -= cost[k]; } return wave(Object.entries(list), { rmin: 34, rmax: 46, opts: { hpMul } }); };
      yield 0.5; hud.say(COMMS.contract_intro, { pool: true });
      combat(true);
      if (m.type === 'cull') {
        const waves = 3 + Math.min(2, Math.floor(T / 4));
        for (let i = 0; i < waves; i++) { hud.objective(`Clear the sector — wave ${i + 1}/${waves}`); const w = mk(7 + T * 3.2 + i * 2); yield allDead(w); yield 1.5; }
      } else if (m.type === 'salvage') {
        const crates = []; for (let i = 0; i < 3; i++) crates.push(W.spawnProp('cargo', rnd(-20, 80), rnd(-70, 70)));
        const beacon = { x: -60, y: 0, r: 2 }; let got = 0, spawnT = 4;
        W.hooks.draw = (A, T2) => { A.add(beacon.x, beacon.y, 0.3, 12 + Math.sin(T2 * 3), ...COL.teal, 0.5, T2, 1, SHAPE.RING, 0.05); A.add(beacon.x, beacon.y, 0.3, 2, ...COL.teal, 0.8, T2, 1, SHAPE.FLARE, 0); };
        W.hooks.step = (dt) => { for (const c of crates) { if (c.dead) continue; leash(c, 105); if (dist(c, beacon) < 6.5) { for (const q of W.players) if (q && q.tether.target === c) W.tetherRelease(q, true); fx.warpIn(c.x, c.y, 2, COL.teal); audio.sfx('craft_done'); W.dropScrap(c.x, c.y, 30 + T * 6, 2); W.remove(c); got++; } } };
        yield () => { const next = crates.find((c) => !c.dead); hud.objective(`Tow salvage crates to the beacon (${got}/3)`, next && next.tetheredBy ? beacon : next); spawnT -= W.dt; if (spawnT <= 0 && W.enemies.length < 4 + T) { spawnT = 16; mk(5 + T * 2.4); } return got >= 3; };
        W.hooks.step = null; hud.objective('Mop up'); yield fieldClear;
      } else {
        const w = mk(6 + T * 2.5); yield allDead(w); yield 1;
        const kind = T % 2 === 0 ? 'matriarch' : 'frigate';
        const p = P(); const a = rnd(TAU); const boss = W.spawnEnemy(kind, p.x + Math.cos(a) * 46, p.y + Math.sin(a) * 46, { hpMul: 0.55 + T * 0.09 });
        hud.boss(boss); music('boss'); hud.objective(kind === 'matriarch' ? 'Kill the Matriarch' : 'Destroy the Combine frigate'); audio.sfx('boss_phase');
        let esc = 20; yield () => { esc -= W.dt; if (esc <= 0) { esc = 24; if (W.enemies.length < 6) mk(4 + T * 1.5); } return boss.dead; };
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
        if (m.vsAI) { for (const e of [...W.enemies]) W.remove(e); foe = W.spawnEnemy('echo', 34, 0, { hpMul: 0.32 + 0.06 * (S.duel.wins || 0) }); foe.def = { ...foe.def, name: 'SIM: ECHO PATTERN' }; hud.boss(foe); }
        hud.banner(`ROUND ${m.score[0] + m.score[1] + 1}`, `${m.score[0]} — ${m.score[1]}`, 1800);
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
