// BAD PENNY — the simulation: Rapier2D world, ships, bullets, tether, pickups, collisions, camera, draw.
import * as THREE from 'three/webgpu';
import RAPIER from '@dimforge/rapier2d-compat';
import { gfx } from '../gfx/renderer.js';
import { fx, COL, LIGHTCOL } from '../gfx/fx.js';
import { SHAPE } from '../gfx/sprites.js';
import { bg } from '../gfx/background.js';
import { buildModel, asteroidGeometry, MAT_ROCK, MAT_BODY } from '../gfx/models.js';
import { computeStats } from './data.js';
import { S, buffActive } from '../core/save.js';
import { input } from '../core/input.js';
import { audio } from '../core/audio.js';
import { ENEMIES, enemyInit, enemyAI, enemyDamageFilter, enemyDeath, enemyDraw } from './enemies.js';

export const TEAM = { PLAYER: 0, ENEMY: 1, NEUTRAL: 2 };
let _plateTex = null;
/** Stencilled registry plate, scorched. One shared texture for every wreck. */
function plateTexture() {
  if (_plateTex) return _plateTex;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 192; const g = c.getContext('2d');
  g.fillStyle = 'rgba(18,16,14,0.82)'; g.fillRect(0, 0, 1024, 192);
  g.strokeStyle = 'rgba(255,240,210,0.9)'; g.lineWidth = 6; g.strokeRect(10, 10, 1004, 172);
  g.fillStyle = '#fff3d6'; g.textBaseline = 'middle'; g.textAlign = 'left';
  g.font = '900 112px "Arial Black", Impact, "Bahnschrift", sans-serif'; g.fillText('BAD PENNY', 34, 100);
  g.font = '700 46px ui-monospace, Menlo, Consolas, monospace'; g.textAlign = 'right'; g.fillText('MC-7714', 990, 64); g.font = '700 26px ui-monospace, Menlo, Consolas, monospace'; g.fillText('CLASS-D SALVAGE', 990, 124);
  // stencil bridges + scorch marks
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,1)'; for (let x = 60; x < 760; x += 97) g.fillRect(x, 30, 7, 140);
  for (let i = 0; i < 26; i++) { g.globalAlpha = 0.25 + Math.random() * 0.5; g.beginPath(); g.ellipse(Math.random() * 1024, Math.random() * 192, 10 + Math.random() * 46, 4 + Math.random() * 14, Math.random() * 3, 0, 6.3); g.fill(); }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  _plateTex = new THREE.CanvasTexture(c); _plateTex.colorSpace = THREE.SRGBColorSpace; _plateTex.anisotropy = 4;
  return _plateTex;
}
const G_PLAYER = 0x0001, G_ENEMY = 0x0002, G_ROCK = 0x0004, G_PROP = 0x0008, G_STATIC = 0x0010;
const grp = (member, filter) => ((member << 16) | filter) >>> 0;
const MAT_FLASH = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3, 3) });
const MAT_FLASH_SOFT = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 1.2, 1.2) }); // big hulls: a blink, not a white-out
export const MAT_ECHOLING = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x6a4a9a, roughness: 0.6, metalness: 0.5, flatShading: true, emissive: 0x1a0a30 });
export /* [net] */ const MAT_WRECK = new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xd8cabb, roughness: 0.9, metalness: 0.1, flatShading: true, emissive: 0x2a211a });
const MAXB = 1600;
const ROCK_VARIANTS = 6, ROCK_CAP = 96;
const TAU = Math.PI * 2;
export const VIS = 1.3; // small craft are drawn larger than their hitbox: readable ships, forgiving dodges
export const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export const W = {
  ready: false, world: null, events: null, root: null,
  ents: [], players: [], enemies: [], rocks: [], props: [], missiles: [], drones: [],
  byHandle: new Map(), nextId: 1,
  B: { n: 0, x: new Float32Array(MAXB), y: new Float32Array(MAXB), vx: new Float32Array(MAXB), vy: new Float32Array(MAXB), life: new Float32Array(MAXB), max: new Float32Array(MAXB), dmg: new Float32Array(MAXB), r: new Float32Array(MAXB), team: new Uint8Array(MAXB), col: new Uint8Array(MAXB), pierce: new Int8Array(MAXB), owner: new Int32Array(MAXB), last: new Int32Array(MAXB), size: new Float32Array(MAXB), flags: new Uint8Array(MAXB), near: new Uint8Array(MAXB) },
  PK: [], // pickups {x,y,vx,vy,val,life,kind}
  beams: [], // transient lines {x1,y1,x2,y2,w,col,life,max}
  time: 0, dt: 1 / 120, bound: 150, timeScale: 1, slowT: 0,
  hooks: {}, // mission callbacks: enemyKilled(e, info), playerDown(p), propDamaged(p), delivered(...)
  mode: 'mission', // 'mission' | 'duel' | 'hub'
  diff: { dmgIn: 1, hp: 1 }, coopScale: 1,
  stats: { kills: 0, scrap: 0, deaths: 0, slingKills: 0, ventKills: 0, time: 0, dmgTaken: 0 },
  combo: 0, comboT: 0,
  pip: null, respawn: { x: 0, y: 0 },
  camLock: null, // {x,y,h} cinematic override
  rockMeshes: [], cells: new Map(), cellKeys: [],
  bark: null, pop: null, // set by HUD
  _later: [], frozen: false, focus: null, zoomBias: 0, drink: null,
  colList: [COL.amber, COL.cyan, COL.orange, COL.white, COL.violet, COL.red, COL.magenta, COL.green, COL.teal],
  colIdx: { amber: 0, cyan: 1, orange: 2, white: 3, violet: 4, red: 5, magenta: 6, green: 7, teal: 8 },

  async initOnce() {
    if (this.ready) return;
    { const w = console.warn; console.warn = (...a) => { if (!/deprecated parameters for the initialization/.test(String(a[0]))) w.apply(console, a); }; try { await RAPIER.init({}); } finally { console.warn = w; } } // the compat build warns about its own loader call
    this.root = new THREE.Group(); gfx.scene.add(this.root);
    for (let v = 0; v < ROCK_VARIANTS; v++) {
      const m = new THREE.InstancedMesh(asteroidGeometry(v * 7 + 1, gfx.qName === 'low' ? 0 : 1), MAT_ROCK, ROCK_CAP);
      m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      gfx.scene.add(m); this.rockMeshes.push(m);
    }
    this.ready = true;
  },

  reset(opts = {}) {
    if (this.world) { this.world.free(); this.events.free(); }
    this.world = new RAPIER.World({ x: 0, y: 0 });
    this.world.timestep = this.dt;
    this.events = new RAPIER.EventQueue(true);
    for (const e of this.ents) if (e.mesh) this.root.remove(e.mesh);
    while (this.root.children.length) this.root.remove(this.root.children[0]);
    this.ents = []; this.players = []; this.enemies = []; this.rocks = []; this.props = []; this.missiles = []; this.drones = [];
    this.byHandle.clear(); this.B.n = 0; this.PK = []; this.beams = [];
    this.time = 0; this.timeScale = 1; this.slowT = 0; this.hooks = {}; this.combo = 0; this.camLock = null; this._later = []; this.frozen = false; this.hold = false; this.bossScale = 1; this.focus = null; this.zoomBias = 0; this._divers = 0; this._maxDivers = 3;
    this.bound = opts.bound || 150; this.mode = opts.mode || 'mission';
    this.stats = { kills: 0, scrap: 0, deaths: 0, slingKills: 0, ventKills: 0, time: 0, dmgTaken: 0, shots: 0 };
    const d = S.settings.difficulty;
    this.diff = d === 'story' ? { dmgIn: 0.55, hp: 0.7 } : d === 'brutal' ? { dmgIn: 1.45, hp: 1.25 } : { dmgIn: 1, hp: 1 };
    this.pip = null; fx.clear();
    bg.setTheme(opts.theme || 'hollow', opts.seed || 1);
    for (const m of this.rockMeshes) m.count = 0;
  },

  // ── entity plumbing ─────────────────────────────────────────────────────
  _body(e, { dynamic = true, mass = 1, group = G_PROP, filter = 0xffff, damping = 0.4, fixed = false, sensor = false, restitution = 0.35, capsule = null } = {}) {
    const bd = (fixed ? RAPIER.RigidBodyDesc.fixed() : dynamic ? RAPIER.RigidBodyDesc.dynamic() : RAPIER.RigidBodyDesc.kinematicPositionBased()).setTranslation(e.x, e.y).setLinearDamping(damping).setAngularDamping(0.6).setCcdEnabled(false);
    const body = this.world.createRigidBody(bd);
    const cd = (capsule ? RAPIER.ColliderDesc.capsule(capsule[0], capsule[1]).setRotation(Math.PI / 2) : RAPIER.ColliderDesc.ball(e.r)).setRestitution(restitution).setFriction(0.1).setCollisionGroups(grp(group, filter)).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS).setSensor(sensor);
    cd.setMass(mass);
    const col = this.world.createCollider(cd, body);
    e.body = body; e.col = col; e.mass = mass;
    this.byHandle.set(col.handle, e);
  },
  _add(e) { e.id = this.nextId++; e.px = e.x; e.py = e.y; e.prot = e.rot = e.rot || 0; e.vx = e.vx || 0; e.vy = e.vy || 0; e.flashT = 0; e.thrownT = 0; this.ents.push(e); if (e.mesh) this.root.add(e.mesh); return e; },
  remove(e) {
    if (e.dead) return; e.dead = true;
    if (e.type === 'player' && e.tether && e.tether.state === 1) { e.dead = false; this.tetherRelease(e, true); e.dead = true; }
    // drop any tether holding it
    for (const p of this.players) if (p && /* [net] slots can be empty */ p.tether.target === e) this.tetherRelease(p, true);
    for (const en of this.enemies) if (en.cable && en.cable.target === e) { if (en.cable.joint) this.world.removeImpulseJoint(en.cable.joint, true); en.cable = null; }
    if (e.cable && e.cable.joint) { this.world.removeImpulseJoint(e.cable.joint, true); e.cable = null; }
    if (e.body) { this.byHandle.delete(e.col.handle); this.world.removeRigidBody(e.body); e.body = null; }
    if (e.mesh) this.root.remove(e.mesh);
  },
  _sweep() {
    const f = (a) => { let j = 0; for (let i = 0; i < a.length; i++) if (!a[i].dead) a[j++] = a[i]; a.length = j; };
    f(this.ents); f(this.enemies); f(this.rocks); f(this.props); f(this.missiles); f(this.drones);
  },

  spawnRock(x, y, r, opts = {}) {
    const e = { type: 'rock', kind: 'rock', x, y, r, team: TEAM.NEUTRAL, hp: r < 1.6 ? 26 * r : Infinity, maxHp: 1, variant: (Math.random() * ROCK_VARIANTS) | 0, tumble: rnd(-0.5, 0.5), ax: new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), ta: rnd(6), tint: rnd(0.72, 1.1), tetherable: true, ...opts };
    this._body(e, { mass: 0.75 * r * r, group: G_ROCK, damping: 0.25, restitution: 0.5 });
    if (opts.vx || opts.vy) e.body.setLinvel({ x: opts.vx || 0, y: opts.vy || 0 }, true);
    this._add(e); this.rocks.push(e); return e;
  },
  /** Scatter a field: avoid list of {x,y,r} keep-outs. */
  rockField(n, radius, { min = 0.8, max = 4.2, avoid = [], cx = 0, cy = 0, big = 0.18 } = {}) {
    let tries = 0, made = 0;
    while (made < n && tries++ < n * 30) {
      const a = rnd(TAU), d = Math.sqrt(Math.random()) * radius;
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      const r = Math.random() < big ? rnd(max * 0.7, max * 1.5) : min + Math.pow(Math.random(), 2.2) * (max - min);
      let ok = true;
      for (const k of avoid) if (Math.hypot(x - k.x, y - k.y) < k.r + r + 2) { ok = false; break; }
      if (ok) for (const o of this.rocks) if (Math.hypot(x - o.x, y - o.y) < o.r + r + 1.5) { ok = false; break; }
      if (!ok) continue;
      this.spawnRock(x, y, r, { vx: rnd(-0.6, 0.6), vy: rnd(-0.6, 0.6) }); made++;
    }
  },

  spawnProp(kind, x, y, opts = {}) {
    const def = { penny: { r: 15, fixed: true, hp: 1200, team: TEAM.PLAYER }, wreck: { r: opts.r || 7, fixed: true }, blackbox: { r: 0.8, mass: 1.6 }, cell: { r: 0.9, mass: 2.2 }, pylon: { r: 1.5, fixed: true }, cargo: { r: 0.9, mass: 1.2 }, mine: { r: 0.6, mass: 0.5 }, lantern: { r: 9, fixed: true, noCollide: true } }[kind] || { r: 1 };
    const e = { type: 'prop', kind, x, y, r: def.r, team: def.team ?? TEAM.NEUTRAL, hp: def.hp || Infinity, maxHp: def.hp || 1, tetherable: kind !== 'lantern', fixed: !!def.fixed, rot: opts.rot || 0, spin: 0, ...opts };
    e.mesh = buildModel(kind, { radius: kind === 'wreck' ? def.r : undefined, seed: opts.seed });
    e.mesh.position.set(x, y, kind === 'penny' ? -2.5 : kind === 'wreck' ? -1.5 : 0); e.mesh.rotation.z = e.rot;
    if (kind === 'wreck') { const b = e.mesh.getObjectByName('body'); if (b) b.material = MAT_WRECK; const g = e.mesh.getObjectByName('glow'); if (g) g.visible = false; e.mesh.rotation.x = (opts.seed || 0) % 2 ? 0.25 : -0.2;
      // the hull plate: every wreck in the Hollow carries the same name. Dim until the story lights it.
      const pm = new THREE.MeshBasicMaterial({ map: plateTexture(), transparent: true, depthWrite: false, color: new THREE.Color(0.5, 0.46, 0.4) });
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(def.r * 1.9, def.r * 1.9 * 0.19), pm); plate.position.set(0, 0, def.r * 0.42 + 1.2); plate.rotation.z = -e.rot + ((opts.seed || 0) % 3 - 1) * 0.1; plate.rotation.x = -e.mesh.rotation.x; plate.renderOrder = 5; e.mesh.add(plate); e.plate = plate; }
    if (!def.noCollide) {
      this._body(e, { fixed: !!def.fixed, mass: def.mass || 1, group: def.fixed ? G_STATIC : G_PROP, damping: 0.5 });
      if (kind === 'penny' || kind === 'wreck') { e.col.setRadius ? e.col.setRadius(def.r * 0.82) : 0; }
    }
    this._add(e); this.props.push(e); return e;
  },

  spawnEnemy(kind, x, y, opts = {}) {
    const def = ENEMIES[kind]; if (!def) { console.warn('no enemy', kind); return null; }
    const hpMul = this.diff.hp * (def.boss ? (1 + 0.6 * (this.coopScale - 1)) * (this.mode === 'duel' ? 1 : this.bossScale || 1) : this.coopScale) * (opts.hpMul || 1);
    const e = { type: 'enemy', kind, def, x, y, r: def.r, team: TEAM.ENEMY, hp: def.hp * hpMul, maxHp: def.hp * hpMul, rot: opts.rot ?? rnd(TAU), t: rnd(1), state: 'spawn', st: 0, tetherable: def.tetherable !== false, shield: 0, stun: 0, slot: rnd(TAU), thinkT: rnd(0.2), fireT: rnd(0.5, 1.5), target: null, ...opts };
    e.mesh = buildModel(def.model || kind, { radius: def.r });
    e.mesh.position.set(x, y, 0); e.mesh.rotation.order = 'ZYX'; if (def.r < 2) e.mesh.scale.setScalar(VIS);
    e.bodyMesh = e.mesh.getObjectByName('body');
    this._body(e, { mass: def.mass || 1, group: G_ENEMY, damping: def.damping ?? 0.2, sensor: !!def.sensor, capsule: def.capsule || null });
    if (def.capsule) { e.body.lockRotations(true, true); e.body.setRotation(e.rot, true); }
    this._add(e); this.enemies.push(e);
    if (kind === 'echoling') e.baseMat = MAT_ECHOLING;
    enemyInit(e, this);
    if (!opts.quiet) fx.warpIn(x, y, def.r, def.faction === 'gleaner' ? COL.green : def.faction === 'echo' ? COL.violet : COL.magenta);
    return e;
  },

  spawnPlayer(index, x, y, opts = {}) {
    const frame = opts.frame || S.frame, loadout = opts.loadout || S.loadout, tune = opts.tune || S.tune;
    const st = computeStats(frame, loadout, tune);
    // sortie buffs
    if (!opts.noBuffs) {
      const dr = this.drink;
      if (dr === 'fury') { if (st.primary) st.primary.dmg *= 1.12; if (st.secondary) st.secondary.dmg *= 1.12; }
      if (dr === 'cool') st.cooling *= 1.18;
      if (dr === 'iron') st.hull += 25;
    }
    const e = { type: 'player', kind: 'player', index, x, y, r: st.radius, team: opts.team ?? TEAM.PLAYER, st, hp: st.hull, maxHp: st.hull, shield: st.shield, shieldT: 0, heat: 0, lock: 0, ventCd: 0,
      kicks: st.kicks, kickT: 0, kicking: 0, iframes: 0, fireT: 0, altT: 0, charge: 0, beamT: 0, beamTarget: null, muz: 0,
      aim: 0, aimX: x + 10, aimY: y, rot: 0, roll: 0, down: false, downT: 0, revive: 0, lastHit: 0, noFireT: 0, lastTarget: null, mines: [],
      tether: { state: 0, target: null, joint: null, len: 0, t: 0, cd: 0, ax: 0, ay: 0, toggled: false, ratchet: 0 },
      tetherable: true, inp: input.players[index], bot: opts.bot || null, color: index === 0 ? COL.teal : COL.amber, engT: 0 };
    e.mesh = buildModel(opts.model || st.model, { radius: st.radius }); e.mesh.rotation.order = 'ZYX'; e.mesh.scale.setScalar(VIS);
    e.bodyMesh = e.mesh.getObjectByName('body');
    this._body(e, { mass: 1 + st.mass * 0.05, group: G_PLAYER, filter: this.mode === 'duel' ? 0xffff : 0xffff & ~G_PLAYER, damping: 0 });
    this._add(e); this.players[index] = e;
    if (st.secondary && st.secondary.kind === 'drone') for (let i = 0; i < st.secondary.count; i++) this.drones.push(this._add({ type: 'drone', kind: 'drone', owner: e, x, y, r: 0.4, slot: i, fireT: 0, team: e.team, mesh: buildModel('drone') }));
    return e;
  },
  spawnPip(owner) { const e = this._add({ type: 'pip', kind: 'pip', x: owner.x - 2, y: owner.y - 2, r: 0.35, owner, bob: 0, fireT: 0, mesh: buildModel('pip') }); this.pip = e; return e; },

  // ── bullets ─────────────────────────────────────────────────────────────
  shoot(x, y, ang, speed, dmg, team, o = {}) {
    const B = this.B; if (B.n >= MAXB) return;
    const i = B.n++;
    B.x[i] = x; B.y[i] = y; B.vx[i] = Math.cos(ang) * speed + (o.ivx || 0); B.vy[i] = Math.sin(ang) * speed + (o.ivy || 0);
    B.life[i] = B.max[i] = o.life || 1.2; B.dmg[i] = dmg; B.team[i] = team; B.r[i] = o.r || 0.25; B.col[i] = this.colIdx[o.color] ?? 0;
    B.pierce[i] = o.pierce || 1; B.owner[i] = o.owner || 0; B.last[i] = 0; B.size[i] = o.size || 1; B.flags[i] = (o.knock ? 1 : 0) | (o.crit ? 2 : 0); B.near[i] = 0;
  },
  _killBullet(i) { const B = this.B; if (B.n <= 0 || i >= B.n) { if (B.n < 0) B.n = 0; return; } const n = --B.n; if (i !== n) { B.x[i] = B.x[n]; B.y[i] = B.y[n]; B.vx[i] = B.vx[n]; B.vy[i] = B.vy[n]; B.life[i] = B.life[n]; B.max[i] = B.max[n]; B.dmg[i] = B.dmg[n]; B.team[i] = B.team[n]; B.r[i] = B.r[n]; B.col[i] = B.col[n]; B.pierce[i] = B.pierce[n]; B.owner[i] = B.owner[n]; B.last[i] = B.last[n]; B.size[i] = B.size[n]; B.flags[i] = B.flags[n]; B.near[i] = B.near[n]; } },
  clearBullets(x, y, radius, team = TEAM.ENEMY) {
    const B = this.B; let c = 0;
    for (let i = B.n - 1; i >= 0; i--) if (B.team[i] === team && (B.x[i] - x) ** 2 + (B.y[i] - y) ** 2 < radius * radius) { fx.sparks(B.x[i], B.y[i], 2, this.colList[B.col[i]], 6); this._killBullet(i); c++; }
    return c;
  },

  // ── spatial hash ────────────────────────────────────────────────────────
  _hash() {
    const cells = this.cells; for (const k of this.cellKeys) cells.get(k).length = 0; this.cellKeys.length = 0;
    const CS = 8;
    for (const e of this.ents) {
      if (e.dead || !e.body || e.type === 'pip') continue;
      const x0 = Math.floor((e.x - e.r) / CS), x1 = Math.floor((e.x + e.r) / CS), y0 = Math.floor((e.y - e.r) / CS), y1 = Math.floor((e.y + e.r) / CS);
      for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
        const k = (cx + 512) * 1024 + (cy + 512); let a = cells.get(k); if (!a) { a = []; cells.set(k, a); }
        if (a.length === 0) this.cellKeys.push(k); a.push(e);
      }
    }
  },
  cellAt(x, y) { return this.cells.get((Math.floor(x / 8) + 512) * 1024 + (Math.floor(y / 8) + 512)); },
  /** Entities whose circle overlaps (x,y,r). cb(e) */
  query(x, y, r, cb) {
    const CS = 8, x0 = Math.floor((x - r) / CS), x1 = Math.floor((x + r) / CS), y0 = Math.floor((y - r) / CS), y1 = Math.floor((y + r) / CS);
    const stamp = ++this._stamp;
    for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) { const a = this.cells.get((cx + 512) * 1024 + (cy + 512)); if (!a) continue; for (const e of a) { if (e._q === stamp || e.dead) continue; e._q = stamp; if ((e.x - x) ** 2 + (e.y - y) ** 2 < (r + e.r) ** 2) cb(e); } }
  },
  _stamp: 0,
  /** First blocking entity along a ray (rocks, static props, and optionally a team). Returns {e, t} or null. */
  raycast(x, y, dx, dy, maxT, filter) {
    let best = null, bt = maxT; const step = 6; const stamp = ++this._stamp;
    for (let t = 0; t <= maxT + step; t += step) {
      const a = this.cellAt(x + dx * Math.min(t, maxT), y + dy * Math.min(t, maxT)); if (!a) continue;
      for (const e of a) {
        if (e._q === stamp || e.dead) continue; e._q = stamp; if (filter && !filter(e)) continue;
        const ox = e.x - x, oy = e.y - y, proj = ox * dx + oy * dy; if (proj < 0) continue;
        const perp2 = ox * ox + oy * oy - proj * proj; if (perp2 > e.r * e.r) continue;
        const th = proj - Math.sqrt(e.r * e.r - perp2); if (th < bt) { bt = Math.max(0, th); best = e; }
      }
      if (best && bt < t - step) break;
    }
    return best ? { e: best, t: bt } : null;
  },
  /** Line of sight between two points, blocked by rocks / wrecks / penny. */
  los(x1, y1, x2, y2) { const d = Math.hypot(x2 - x1, y2 - y1); if (d < 0.01) return true; return !this.raycast(x1, y1, (x2 - x1) / d, (y2 - y1) / d, d, (e) => e.type === 'rock' || (e.type === 'prop' && e.fixed)); },

  // ── damage ──────────────────────────────────────────────────────────────
  damage(e, amount, info = {}) {
    if (e.dead || amount <= 0) return 0;
    if (e.type === 'player') return this._damagePlayer(e, amount, info);
    if (e.type === 'enemy') {
      amount = enemyDamageFilter(e, amount, info, this); if (amount <= 0) return 0;
      if (e.shield > 0) { const a = Math.min(e.shield, amount); e.shield -= a; amount -= a; fx.shieldHit(e.x, e.y, e.r, info.ang ?? 0, COL.magenta); if (e.shield <= 0) { audio.sfx('shield_down', { vol: 0.5 }); this.say('shield_break', 0.25); } if (amount <= 0) return a; }
      e.hp -= amount; if (amount > 1.5 || e.flashT < -0.12) e.flashT = e.r >= 4 ? 0.045 : 0.07; e.lastHitBy = info.src || null; e.hurtT = 0.6;
      if (info.src && info.src.type === 'player') info.src.lastTarget = e;
      if (e.hp <= 0) this.killEnemy(e, info);
      return amount;
    }
    if (e.type === 'rock') {
      if (e.hp !== Infinity) { e.hp -= amount; if (e.hp <= 0) { fx.puff(e.x, e.y, 5, COL.dust, 4, e.r * 1.5, 0.8, 0.5); fx.debris(e.x, e.y, 8, 9, [0.3, 0.27, 0.24]); audio.sfx('hit_rock', { vol: 0.7 }); if (Math.random() < 0.5) this.dropScrap(e.x, e.y, 3, 2); this.remove(e); } }
      return amount;
    }
    if (e.type === 'prop') {
      if (e.kind === 'mine') { this.explodeMine(e, e.team); return amount; }
      if (e.hp !== Infinity && info.team !== e.team) { e.hp -= amount; e.flashT = 0.05; if (this.hooks.propDamaged) this.hooks.propDamaged(e, amount); if (e.hp <= 0 && this.hooks.propDestroyed) this.hooks.propDestroyed(e); }
      return amount;
    }
    return 0;
  },
  _damagePlayer(p, amount, info) {
    if (p.iframes > 0 || p.down) return 0;
    if (p.team === TEAM.PLAYER) amount *= (this.mode === 'duel' ? 1 : this.diff.dmgIn) * (this.dmgScale || 1);
    amount *= 1 - p.st.armor;
    this.stats.dmgTaken += amount; p.lastHit = this.time; p.shieldT = p.st.shieldDelay;
    { const k = info.src ? (info.src.def && info.src.def.name) || info.src.kind : info.what || 'debris'; const by = this.stats.by || (this.stats.by = {}); by[k] = (by[k] || 0) + amount; }
    if (p.shield > 0) {
      const a = Math.min(p.shield, amount); p.shield -= a; amount -= a;
      fx.shieldHit(p.x, p.y, p.r * 1.5, info.ang ?? 0, COL.cyan); audio.sfx('hit_shield', { vol: 0.7 });
      if (p.st.reflect && info.src && info.src.type === 'enemy') this.damage(info.src, a * p.st.reflect * 3, { src: p });
      if (p.shield <= 0) { audio.sfx('shield_down'); fx.ring(p.x, p.y, 4, COL.cyan, 0.4, 0.08); }
      if (amount <= 0) { input.rumble(p.index, 0.2, 0.4, 80); return a; }
    }
    p.hp -= amount; p.flashT = 0.09;
    audio.sfx('player_hit', { vol: clamp(0.5 + amount / 40, 0.5, 1) });
    gfx.addShake(clamp(amount / 45, 0.12, 0.6)); gfx.flash(0xff2030, clamp(amount / 55, 0.1, 0.75)); gfx.chroma(clamp(amount / 50, 0.08, 0.5)); // feedback proportional to the hit: a graze is a flicker, not a red-out
    input.rumble(p.index, 0.8, 0.6, 160);
    fx.sparks(p.x, p.y, 8, COL.spark, 16);
    if (p.hp <= 0) this.playerDown(p, info);
    else if (p.hp < p.maxHp * 0.3 && !p._lowWarn) { p._lowWarn = true; this.say('low_hull', 1); audio.sfx('alarm', { vol: 0.5 }); }
    return amount;
  },
  playerDown(p, info) {
    p.down = true; p.downT = 0; p.hp = 0; p.revive = 0; p._lowWarn = false;
    this.tetherRelease(p, true);
    p.charge = 0; audio.loop('charge', false); if (p._beamOn) { p._beamOn = false; audio.loop('beam', false); }
    fx.explosion(p.x, p.y, 2.4, COL.fire); audio.sfx('player_down');
    this.slowT = 0.9; this.stats.deaths++;
    p.mesh.visible = true;
    if (this.hooks.playerDown) this.hooks.playerDown(p, info);
  },
  revivePlayer(p, frac = 1, x, y) {
    p.down = false; p.hp = p.maxHp * frac; p.shield = p.st.shield; p.heat = 0; p.lock = 0; p.iframes = 2.5; p.kicks = p.st.kicks;
    if (x !== undefined) { p.x = x; p.y = y; p.body.setTranslation({ x, y }, true); p.body.setLinvel({ x: 0, y: 0 }, true); }
    fx.ring(p.x, p.y, 6, COL.teal, 0.5, 0.1); fx.flare(p.x, p.y, 6, COL.teal, 0.3); audio.sfx('revive');
    this.clearBullets(p.x, p.y, 14);
    for (const e of this.enemies) { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < 12 && e.body && !e.def.boss) { const k = (12 - d) * 2.5 * e.mass; e.body.applyImpulse({ x: ((e.x - p.x) / (d || 1)) * k, y: ((e.y - p.y) / (d || 1)) * k }, true); e.stun = Math.max(e.stun, 0.8); } }
  },
  killEnemy(e, info = {}) {
    if (e.dead) return;
    const def = e.def;
    enemyDeath(e, info, this);
    const fcol = def.faction === 'gleaner' ? COL.green : def.faction === 'echo' ? COL.violet : COL.magenta;
    fx.explosion(e.x, e.y, def.boom || 1.25 + e.r * 0.9, def.faction === 'gleaner' ? COL.green : def.faction === 'echo' ? COL.violet : COL.fire, { light: def.faction === 'gleaner' ? 'green' : 'fire' });
    // a second, faction-coloured beat so every kill reads as a pop, not a fizzle
    fx.ring(e.x, e.y, 2.4 + e.r * 2.2, fcol, 0.32, 0.07, 0.9); fx.sparks(e.x, e.y, 8 + e.r * 6, fcol, 24 + e.r * 6, null, Math.PI, 0.4, 0.34); fx.flare(e.x, e.y, 3 + e.r * 2.5, COL.white, 0.1);
    if (!def.attached && e.r >= 0.8) fx.hitstop = Math.max(fx.hitstop, 0.022);
    gfx.kick((Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3);
    this.dropScrap(e.x, e.y, (def.scrap || 4) * (1 + Math.min(0.35, this.combo * 0.02)), e.r + 1); // kill chains pay better
    // slams and slings shake repair paste loose far more often than gunfire does: the clever kill is also the one that keeps you alive
    if (Math.random() < (info.sling ? 0.6 : def.heal || 0.05)) this.PK.push({ x: e.x, y: e.y, vx: rnd(-3, 3), vy: rnd(-3, 3), val: info.sling ? 18 : 14, life: 14, kind: 1 });
    if (info.sling && info.src && info.src.type === 'player') info.src.heat = Math.max(0, info.src.heat - 18);
    this.stats.kills++; S.stats.kills++;
    this.combo++; this.comboT = 2.6;
    if (this.combo > 0 && this.combo % 8 === 0) this.say('kill_streak', 0.6);
    if (this.pop && this.combo >= 5 && this.combo % 5 === 0) this.pop(e.x, e.y + 1.5, 'CHAIN ×' + this.combo);
    if (info.sling) { this.stats.slingKills++; S.stats.slingKills++; this.say('sling_kill', 0.7); if (this.pop) this.pop(e.x, e.y, e.kind === 'lien' || info.src && info.src.kind === 'lien' ? 'RETURN TO SENDER' : 'SLAM!', 'big'); }
    else if (info.wire && this.pop && Math.random() < 0.5) this.pop(e.x, e.y, 'FRIED', 'teal');
    if (info.vent) { this.stats.ventKills++; S.stats.ventKills++; }
    if (info.src && info.src.type === 'player') input.rumble(info.src.index, 0.3, 0.5, 60 + e.r * 40);
    if (this.hooks.enemyKilled) this.hooks.enemyKilled(e, info);
    this.remove(e);
    // last one standing: a breath of slow-motion punctuates the wave
    if (this.mode === 'mission' && !def.attached && this.stats.kills > 2) { let left = 0; for (const o of this.enemies) if (!o.dead) left++; if (left === 0) { this.slowT = Math.max(this.slowT, 0.5); gfx.chroma(0.5); audio.sfx('objective', { vol: 0.5, pitch: 1.3 }); } }
  },
  dropScrap(x, y, total, spread = 2) {
    let n = Math.min(10, Math.max(1, Math.round(total / 3)));
    const each = total / n;
    for (let i = 0; i < n; i++) { const a = rnd(TAU), s = rnd(2, 9); this.PK.push({ x: x + Math.cos(a) * rnd(spread * 0.4), y: y + Math.sin(a) * rnd(spread * 0.4), vx: Math.cos(a) * s, vy: Math.sin(a) * s, val: each, life: 22, kind: 0 }); }
  },
  /** Bring a wreck's registry plate up to a glow (k≈2.4 blooms) or back down. */
  lightPlate(e, k = 2.4) { if (e && e.plate) e.plateK = k; },
  say(event, chance = 1) { if (this.bark && Math.random() < chance) this.bark(event); },

  /** Area damage + radial impulse. */
  blast(x, y, radius, dmg, team, info = {}) {
    let kills = 0;
    this.query(x, y, radius, (e) => {
      if (e.type === 'pip') return;
      const d = Math.hypot(e.x - x, e.y - y) || 0.01, k = clamp(1 - (d - e.r) / radius, 0.25, 1);
      if (e.body && !e.fixed && e !== info.src) { const imp = (info.push ?? 14) * k * Math.min(e.mass, 6); e.body.applyImpulse({ x: ((e.x - x) / d) * imp, y: ((e.y - y) / d) * imp }, true); }
      if (e.team === team && !info.friendly) return;
      if (e.type === 'player' && info.src === e) return;
      const before = e.dead; this.damage(e, dmg * k, { ...info, ang: Math.atan2(y - e.y, x - e.x), team });
      if (!before && e.dead && e.type === 'enemy') kills++;
    });
    return kills;
  },
  explodeMine(m, team = TEAM.PLAYER) {
    if (m.dead) return; const x = m.x, y = m.y, dmg = m.dmg || 70, rad = m.blastR || 5.5, src = m.owner;
    this.remove(m);
    fx.explosion(x, y, 2.2, COL.amber, { light: 'amber' });
    this.blast(x, y, rad, dmg, team, { src, sling: m.wasThrown, friendly: false });
  },

  // ── tether ──────────────────────────────────────────────────────────────
  tetherPick(p) {
    const range = p.st.tether.range, dx = Math.cos(p.aim), dy = Math.sin(p.aim);
    const mouse = p.inp.device === 'kbm' && !p.bot;
    let best = null, bs = 1e9;
    for (const e of this.ents) {
      if (e === p || e.dead || !e.body || !e.tetherable) continue;
      if (e.type === 'player' && (e.down)) continue;
      const ox = e.x - p.x, oy = e.y - p.y, d = Math.hypot(ox, oy);
      if (d - e.r > range) continue;
      let score;
      if (mouse && Math.hypot(p.aimX - e.x, p.aimY - e.y) < e.r + 1.2) score = -100 + Math.hypot(p.aimX - e.x, p.aimY - e.y);
      else { const proj = ox * dx + oy * dy; if (proj < 0) continue; const perp = Math.abs(ox * dy - oy * dx); const want = e.type === 'prop' && (e.kind === 'blackbox' || e.kind === 'cell' || e.kind === 'cargo'); const tol = e.r + (mouse ? 0.9 : 1.6) + proj * (mouse ? 0.02 : 0.07) + (want ? 2.6 : 0); if (perp > tol) continue; score = proj - e.r + perp * 1.5; }
      // prefer mission-critical things slightly
      if (e.type === 'prop' && (e.kind === 'blackbox' || e.kind === 'cell' || e.kind === 'cargo')) score -= 14; // the thing the mission wants is the thing you get
      else if (e.fixed) score += 7; // hulls and wrecks are anchors of last resort
      if (score < bs) { bs = score; best = e; }
    }
    return best;
  },
  tetherFire(p) {
    const t = p.tether; if (!p.st.tether || t.cd > 0 || p.down) return;
    if (t.state) { this.tetherRelease(p); return; }
    const target = this.tetherPick(p);
    audio.sfx('tether_fire', { vol: 0.7 });
    if (!target) { t.state = 3; t.t = 0.16; t.ax = p.x + Math.cos(p.aim) * p.st.tether.range; t.ay = p.y + Math.sin(p.aim) * p.st.tether.range; t.cd = 0.4; return; }
    const d = Math.hypot(target.x - p.x, target.y - p.y);
    t.len = Math.max(d, p.r + target.r + 1.5);
    t.joint = this.world.createImpulseJoint(RAPIER.JointData.rope(t.len, { x: 0, y: 0 }, { x: 0, y: 0 }), p.body, target.body, true);
    t.state = 1; t.target = target; t.t = 0; target.tetheredBy = p; target.wasThrown = false;
    if (target.type === 'enemy') { this.say('tether_latch_enemy', 0.3); }
    if (target.type === 'player') this.say('coop_tether', 0.5);
    fx.sparks(target.x, target.y, 6, COL.teal, 10); audio.sfx('tether_latch', { vol: 0.8 }); input.rumble(p.index, 0.5, 0.2, 70);
    if (this.hooks.tethered) this.hooks.tethered(p, target);
  },
  tetherRelease(p, silent = false) {
    const t = p.tether;
    if (t.state === 1 && t.target) {
      const e = t.target;
      if (t.joint) this.world.removeImpulseJoint(t.joint, true);
      e.tetheredBy = null;
      if (!e.dead) { let sp = Math.hypot(e.vx, e.vy); if (sp > 9) { e.thrownT = 3; e.thrownBy = p; e.wasThrown = true;
          // the throw you meant: if something hostile sits near the line of flight, the release bends onto it and gets a floor on speed
          const tg = !silent && e.body && !e.fixed ? this.slingTarget(e) : null;
          e.slingAt = null; if (tg) { sp = Math.max(sp, 30); const tt = Math.hypot(tg.x - e.x, tg.y - e.y) / sp, ax = tg.x + tg.vx * tt * 0.7 - e.x, ay = tg.y + tg.vy * tt * 0.7 - e.y, al = Math.hypot(ax, ay) || 1; e.body.setLinvel({ x: (ax / al) * sp, y: (ay / al) * sp }, true); e.vx = (ax / al) * sp; e.vy = (ay / al) * sp; e.slingAt = tg; e.slingSp = sp; e.slingT = 1.8; fx.ring(e.x, e.y, 2.5 + e.r, COL.teal, 0.25, 0.1, 0.8); }
          if (!silent) audio.sfx('tether_release', { vol: 0.8, pitch: clamp(0.8 + sp / 60, 0.8, 1.6) }); } }
      if (this.hooks.released) this.hooks.released(p, e);
    }
    t.state = 0; t.target = null; t.joint = null; t.cd = silent ? 0.75 : 0.12; t.toggled = false;
  },
  /** Hostile nearest the towed object's line of flight (±~28°, 42 m). Used for the release assist and the on-screen cue. */
  slingTarget(e) {
    const sp = Math.hypot(e.vx, e.vy); if (sp < 7) return null;
    const dx = e.vx / sp, dy = e.vy / sp; let best = null, bs = 0.5;
    for (const o of this.enemies) { if (o.dead || o === e || o.def.attached) continue; const ox = o.x - e.x, oy = o.y - e.y, d = Math.hypot(ox, oy); if (d > 42 || d < 0.5) continue; const a = Math.abs(angDiff(Math.atan2(oy, ox), Math.atan2(dy, dx))) - Math.atan2(o.r, d); const sc = a - (o.def.boss ? 0.1 : 0); if (sc < bs) { bs = sc; best = o; } }
    return best;
  },
  tetherYank(p) {
    const t = p.tether, e = t.target; if (t.state !== 1 || !e || !e.body) return false;
    const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
    const J = 26 * p.st.tether.yank * Math.min(e.fixed ? 99 : e.mass, 5) ** 0.5;
    if (!e.fixed) e.body.applyImpulse({ x: -nx * J, y: -ny * J }, true);
    const selfJ = e.fixed ? 34 : Math.min(40, (J / p.mass) * clamp(e.mass / (p.mass + e.mass), 0.1, 0.95));
    p.yankVx = nx * selfJ; p.yankVy = ny * selfJ; p.yankT = 0.22;
    t.ratchet = 0.6; e.thrownT = 2.5; e.thrownBy = p; e.wasThrown = true;
    audio.sfx('yank'); fx.sparks(p.x + nx * p.r, p.y + ny * p.r, 6, COL.teal, 14, Math.atan2(ny, nx), 0.4); input.rumble(p.index, 0.7, 0.3, 110);
    gfx.kick(nx * 0.5, ny * 0.5);
    if (this.hooks.yanked) this.hooks.yanked(p, e);
    return true;
  },

  // ── players ─────────────────────────────────────────────────────────────
  _player(p, dt) {
    const st = p.st, inp = p.inp, bot = p.bot;
    p.iframes = Math.max(0, p.iframes - dt); p.flashT -= dt; p.fireT -= dt; p.altT -= dt; p.ventCd -= dt; p.tether.cd -= dt;
    if (p.down) {
      if (bot) bot.kick = bot.vent = bot.tetherPress = false; else inp.kickQ = inp.ventQ = inp.tetherQ = false; // presses made while down must not fire on revive
      p.downT += dt; p.body.setLinvel({ x: p.vx * 0.985, y: p.vy * 0.985 }, true);
      if (Math.random() < 0.2) fx.puff(p.x, p.y, 1, COL.smoke, 1, 1, 1, 0.5);
      // co-op revive: partner hovers close
      const other = this.players.find((q) => q && q !== p && !q.down && !q.dead && q.team === p.team && Math.hypot(q.x - p.x, q.y - p.y) < 4.5) || this.players[1 - p.index]; // [net] any wingman (3 pilots online) can revive
      if (this.mode !== 'duel' && other && !other.down && Math.hypot(other.x - p.x, other.y - p.y) < 4.5) { p.revive += dt / 2.2; if (p.revive >= 1) { this.revivePlayer(p, 0.45); this.say('coop_revive'); } } else p.revive = Math.max(0, p.revive - dt * 0.5);
      return;
    }
    // input → intent
    let mx, my, fire, alt, tHeld, kick = false, vent = false, tPress = false;
    if (bot) { mx = bot.mx; my = bot.my; fire = bot.fire; alt = bot.alt; tHeld = bot.tether; p.aim = bot.aim; kick = bot.kick; vent = bot.vent; tPress = bot.tetherPress; bot.kick = bot.vent = bot.tetherPress = false; }
    else {
      mx = inp.mx; my = inp.my; fire = inp.fire; alt = inp.alt; tHeld = inp.tether;
      if (inp.kickQ) { kick = true; inp.kickQ = false; } if (inp.ventQ) { vent = true; inp.ventQ = false; } if (inp.tetherQ) { tPress = true; inp.tetherQ = false; }
      let target = p.aim;
      if (inp.aimScreen) target = Math.atan2(p.aimY - p.y, p.aimX - p.x);
      else if (inp.aimMag > 0) target = Math.atan2(inp.ay, inp.ax);
      else if (mx * mx + my * my > 0.2 && !fire) target = Math.atan2(my, mx);
      const turn = inp.aimScreen ? 34 : 20;
      const d = angDiff(target, p.aim); p.aim += clamp(d, -turn * dt, turn * dt);
    }
    if (this.frozen || this.hold) { mx = my = 0; fire = alt = false; kick = vent = tPress = false; }
    p.rot = p.aim;
    // movement: velocity-target with snappy accel
    const slow = (p.lock > 0 ? 0.8 : 1) * (p.latched > 0 ? 0.6 : 1);
    p.latched = 0;
    let vx = p.vx, vy = p.vy;
    if (p.kicking > 0) { p.kicking -= dt; vx = p.kdx * 52; vy = p.kdy * 52; if (p.st.kickBurn) { this.query(p.x, p.y, p.r + 1.6, (e) => { if (e.team !== p.team && e.type === 'enemy' && e._burn !== p.kickSeq) { e._burn = p.kickSeq; this.damage(e, p.st.kickBurn, { src: p }); } }); fx.p(p.x, p.y, { life: 0.5, s0: 1.6, s1: 0.2, col: COL.fire, a: 0.7, drag: 0 }); } fx.p(p.x, p.y, { life: 0.22, s0: p.r * 2.2, s1: p.r * 0.6, col: p.color, a: 0.35, drag: 0, z: 0.1 }); }
    else {
      const tvx = mx * st.maxSpeed * slow, tvy = my * st.maxSpeed * slow;
      const moving = mx * mx + my * my > 0.01;
      const acc = (moving ? st.accel : st.accel * 0.75) * (p.yankT > 0 ? 0.15 : 1);
      const dvx = tvx - vx, dvy = tvy - vy, dl = Math.hypot(dvx, dvy), maxd = acc * dt;
      if (dl > maxd) { vx += (dvx / dl) * maxd; vy += (dvy / dl) * maxd; } else { vx = tvx; vy = tvy; }
    }
    if (p.yankT > 0) { p.yankT -= dt; vx += p.yankVx * dt * 9; vy += p.yankVy * dt * 9; }
    p.body.setLinvel({ x: vx, y: vy }, true);
    // bank into lateral acceleration
    const lat = (-(vx - p.vx) * Math.sin(p.aim) + (vy - p.vy) * Math.cos(p.aim)) / dt;
    p.roll += (clamp(-lat * 0.012, -0.7, 0.7) - p.roll) * Math.min(1, dt * 9);
    // engines
    p.engT -= dt; const sp = Math.hypot(vx, vy);
    if (st.sputter && sp > 3 && Math.random() < dt * 1.6) { p.engT = 0.16; fx.puff(p.x - Math.cos(p.aim) * p.r, p.y - Math.sin(p.aim) * p.r, 2, [0.16, 0.14, 0.13], 2.5, 1.3, 0.7, 0.55); if (Math.random() < 0.3) audio.sfx('hit_rock', { vol: 0.12, pitch: 0.5 }); }
    if (p.engT <= 0 && (sp > 1.5 || (mx * mx + my * my) > 0.05)) { p.engT = 0.011; const eng = p.mesh.userData.engines; const c = Math.cos(p.aim), s = Math.sin(p.aim); for (const g of eng) fx.engine(p.x + (g.x * c - g.y * s) * VIS, p.y + (g.x * s + g.y * c) * VIS, Math.atan2(vy, vx), sp, p.color, 0.8 + sp * 0.02); }
    // kick
    p.kickT -= dt; if (p.kicks < st.kicks && p.kickT <= 0) { p.kicks++; p.kickT = st.kickCd; if (p.kicks === st.kicks) p.kickT = 0; }
    // input buffer: a kick pressed a hair before the charge is back still fires the instant it can
    if (p.kickBuf > 0) { p.kickBuf -= dt; if (!kick && p.kicks > 0) { kick = true; p.kickBuf = 0; } }
    if (kick && !this.frozen) {
      if (p.tether.state === 1 && this.tetherYank(p)) { /* yank instead */ }
      else if (p.kicks > 0) {
        if (p.kicks === st.kicks) p.kickT = st.kickCd; p.kicks--;
        let kx = mx, ky = my; if (kx * kx + ky * ky < 0.05) { kx = Math.cos(p.aim); ky = Math.sin(p.aim); } const kl = Math.hypot(kx, ky); p.kdx = kx / kl; p.kdy = ky / kl;
        p.kicking = 0.15; p.iframes = Math.max(p.iframes, 0.26); p.kickSeq = (p.kickSeq || 0) + 1;
        audio.sfx('dash'); fx.ring(p.x, p.y, 2.5, p.color, 0.25, 0.1, 0.7); fx.sparks(p.x, p.y, 8, p.color, 20, Math.atan2(-p.kdy, -p.kdx), 0.5); input.rumble(p.index, 0.3, 0.7, 90);
        gfx.kick(-p.kdx * 0.4, -p.kdy * 0.4);
        // shake off welders
        for (const e of this.enemies) if (e.latch === p && !e.dead && e.body) { e.latch = null; e.stun = 1.2; e.body.applyImpulse({ x: -p.kdx * 14 * e.mass, y: -p.kdy * 14 * e.mass }, true); }
        if (this.hooks.kicked) this.hooks.kicked(p);
      } else if (p.kickT < 0.22) p.kickBuf = 0.22; else audio.sfx('ui_deny', { vol: 0.4 });
    }
    // heat
    p.noFireT += dt;
    const cool = st.cooling * (p.noFireT > 0.6 ? 1.7 : 1) * (p.lock > 0 ? 2.2 : 1);
    p.heat = Math.max(0, p.heat - cool * dt);
    if (p.lock > 0) { p.lock -= dt; if (Math.random() < 0.5) fx.puff(p.x, p.y, 1, [0.35, 0.3, 0.3], 3, 1.2, 0.6, 0.35); if (p.lock <= 0) audio.sfx('shield_up', { vol: 0.5 }); }
    const hf = p.heat / st.heatCap;
    // hot guns hit harder: riding the redline is a choice, venting is the release
    p.hot = 1 + 0.45 * clamp((hf - 0.45) / 0.5, 0, 1);
    if (hf > 0.72 && p.lock <= 0 && this.pop && this.time - (p._hotPop || -9) > 7 && p.noFireT < 0.3) { p._hotPop = this.time; this.pop(p.x, p.y - 3.6, 'RUNNING HOT  +' + Math.round((p.hot - 1) * 100) + '% DMG'); }
    if (hf > 0.7) { p._shim = (p._shim || 0) - dt; if (p._shim <= 0) { p._shim = 0.22; gfx.shock(p.x, p.y, 0.22 * hf, 0.035, 0.3); fx.p(p.x + (Math.random() - 0.5) * 2, p.y + (Math.random() - 0.5) * 2, { vx: 0, vy: 0, life: 0.5, s0: 0.25, s1: 1.2, col: COL.fire, a: 0.25, drag: 0 }); } }
    if (hf > 0.8 && !p._hw) { p._hw = true; audio.sfx('heat_warn', { vol: 0.6 }); if (this.hooks.heatHigh) this.hooks.heatHigh(p); } else if (hf < 0.6) p._hw = false;
    if (p.heat >= st.heatCap && p.lock <= 0) { this.vent(p, true); }
    if (vent && p.lock <= 0) { if (p.heat >= st.heatCap * 0.2 && p.ventCd <= 0) this.vent(p, false); else audio.sfx('ui_deny', { vol: 0.4 }); }
    // weapons
    const canFire = p.lock <= 0 && p.kicking <= 0;
    if (st.primary) this._weapon(p, st.primary, fire && canFire, dt, false);
    if (st.secondary) this._weapon(p, st.secondary, alt && canFire, dt, true);
    // tether control
    const tg = S.settings.toggleTether || inp.device === 'touch' || p.bot;
    if (tPress) { if (p.tether.state === 0) this.tetherFire(p); else if (tg) this.tetherRelease(p); }
    if (!tg && p.tether.state === 1 && !tHeld && p.tether.t > 0.12) this.tetherRelease(p);
    if (!tg && tHeld && p.tether.state === 0 && p.tether.cd <= 0 && !this.frozen && !this.hold) this.tetherFire(p); // holding the trigger keeps casting
    this._tetherUpdate(p, dt);
    // regen
    if (st.shield > 0) { p.shieldT -= dt; if (p.shieldT <= 0 && p.shield < st.shield) { if (p.shield <= 0) audio.sfx('shield_up', { vol: 0.5 }); p.shield = Math.min(st.shield, p.shield + st.shieldRegen * dt); } }
    if (st.hullRegen && this.time - p.lastHit > 4 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + st.hullRegen * dt);
    if (p.hp > p.maxHp * 0.4) p._lowWarn = false;
    // world bound: soft wall
    const bd = Math.hypot(p.x, p.y); if (bd > this.bound) { const k = (bd - this.bound) * 1.2; p.body.applyImpulse({ x: (-p.x / bd) * k * p.mass * dt * 30, y: (-p.y / bd) * k * p.mass * dt * 30 }, true); p.oob = true; } else p.oob = false;
  },

  vent(p, forced) {
    const st = p.st, hf = clamp(p.heat / st.heatCap, 0, 1.2);
    const mul = st.ventMul * (forced ? 0.5 : 1);
    const radius = (5.5 + hf * 6.5) * Math.sqrt(st.ventMul);
    const dmg = (14 + p.heat * 0.95) * mul;
    const kills = this.blast(p.x, p.y, radius, dmg, p.team, { src: p, vent: true, push: 16 + hf * 14 });
    this.clearBullets(p.x, p.y, radius * 0.9, p.team === TEAM.PLAYER ? TEAM.ENEMY : TEAM.PLAYER);
    for (const m of this.missiles) if (!m.dead && m.team !== p.team && Math.hypot(m.x - p.x, m.y - p.y) < radius) { fx.explosion(m.x, m.y, 0.8, COL.orange); this.remove(m); }
    fx.nova(p.x, p.y, radius, forced ? COL.red : COL.orange, 0.5 + hf);
    audio.sfx(forced ? 'overheat' : 'vent', { vol: 0.6 + hf * 0.4 });
    input.rumble(p.index, 1, 0.8, forced ? 420 : 240);
    p.heat = 0; p.ventCd = 0.8;
    if (forced) { p.lock = 2.2; this.say('overheat', 0.6); gfx.flash(0xff5020, 0.5); }
    else { fx.hitstop = Math.max(fx.hitstop, 0.04); if (kills >= 3) this.say('vent_multi', 0.9); if (kills >= 2 && this.pop) this.pop(p.x, p.y + 2, 'NOVA ×' + kills, 'big'); }
    if (this.hooks.vented) this.hooks.vented(p, forced, kills);
  },

  _muzzle(p, alt) {
    const mz = p.mesh.userData.muzzles; const c = Math.cos(p.aim), s = Math.sin(p.aim);
    if (!mz || !mz.length) return { x: p.x + c * p.r, y: p.y + s * p.r };
    const g = mz[alt ? (p.muz++ % mz.length) : 0];
    return { x: p.x + (g.x * c - g.y * s) * VIS, y: p.y + (g.x * s + g.y * c) * VIS };
  },
  _aimAssist(p, ang, range) {
    if (!S.settings.aimAssist || p.bot || (p.inp.device !== 'pad' && p.inp.device !== 'touch')) return ang;
    let best = null, bd = 0.2;
    const pool = this.mode === 'duel' && this.players[1] ? this.players : this.enemies;
    for (const e of pool) { if (e === p || e.dead || e.down) continue; const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy); if (d > range) continue; const a = Math.abs(angDiff(Math.atan2(dy, dx), ang)); const tol = 0.07 + Math.atan2(e.r, d); if (a < bd && a < tol + 0.1) { bd = a; best = e; } }
    if (!best) return ang;
    const d = Math.hypot(best.x - p.x, best.y - p.y), t = d / 70;
    return ang + angDiff(Math.atan2(best.y + best.vy * t - p.y, best.x + best.vx * t - p.x), ang) * 0.7;
  },
  _weapon(p, w, held, dt, isAlt) {
    const st = p.st, kind = w.kind, tk = isAlt ? 'altT' : 'fireT';
    const colName = w.color || 'amber', col = COL[colName];
    const heatOK = () => p.heat + w.heat * 0.5 <= st.heatCap + w.heat; // can always fire the shot that overheats you
    if (kind === 'bullet') {
      if (!held || p[tk] > 0 || !heatOK()) return;
      p[tk] = 1 / w.rate; p.noFireT = 0; p.heat += w.heat; this.stats.shots++;
      const m = this._muzzle(p, w.alt || w.count > 1);
      const base = this._aimAssist(p, p.aim, w.speed * w.life);
      for (let i = 0; i < w.count; i++) {
        const fan = w.fan ? (i - (w.count - 1) / 2) * w.fan : 0;
        const a = base + fan + (Math.random() - 0.5) * 2 * w.spread;
        const crit = st.crit > 0 && Math.random() < st.crit;
        const hot = isAlt ? 1 : p.hot || 1;
        this.shoot(m.x, m.y, a, w.speed * (w.count > 3 ? rnd(0.85, 1.1) : 1), w.dmg * hot * (crit ? st.critMul : 1), p.team, { life: w.life, color: crit || hot > 1.34 ? 'white' : colName, owner: p.id, size: w.size * (crit ? 1.35 : 1) * (1 + (hot - 1) * 0.7), knock: w.knock, crit, ivx: p.vx * 0.25, ivy: p.vy * 0.25 });
      }
      fx.muzzle(m.x, m.y, p.aim, col, w.count > 3 ? 1.6 : 1);
      gfx.light(m.x, m.y, LIGHTCOL[colName] || 0xffffff, 55, 0.09, 2.2);
      audio.sfx(w.sfx, { vol: 0.75, pitch: 0.94 + Math.random() * 0.12 });
      const k = w.count > 3 ? 0.5 : 0.12 + w.dmg * 0.006; gfx.kick(-Math.cos(p.aim) * k, -Math.sin(p.aim) * k);
      if (w.count > 3) { gfx.addShake(0.2); input.rumble(p.index, 0.5, 0.3, 80); p.body.applyImpulse({ x: -Math.cos(p.aim) * 3 * p.mass, y: -Math.sin(p.aim) * 3 * p.mass }, true); }
      else input.rumble(p.index, 0.0, 0.18, 30);
    } else if (kind === 'rail') {
      if (held && p[tk] <= 0 && p.lock <= 0) {
        p.charge += dt / w.charge; p.noFireT = 0;
        audio.loop('charge', true, { vol: 0.5, pitch: 1 + p.charge });
        const m = this._muzzle(p, false); fx.p(m.x + rnd(-1, 1), m.y + rnd(-1, 1), { vx: (m.x - p.x) * -2, vy: (m.y - p.y) * -2, life: 0.15, s0: 0.3, s1: 0.05, col, drag: 0 });
        if (p.charge >= 1) {
          p.charge = 0; p[tk] = 1 / w.rate; p.heat += w.heat; audio.loop('charge', false);
          const a = this._aimAssist(p, p.aim, w.range), dx = Math.cos(a), dy = Math.sin(a);
          let hits = 0;
          const stamp = ++this._stamp;
          for (let t = 0; t < w.range; t += 5) { const cell = this.cellAt(m.x + dx * t, m.y + dy * t); if (!cell) continue; for (const e of cell) { if (e._q === stamp || e.dead || e === p || e.team === p.team) continue; e._q = stamp; const ox = e.x - m.x, oy = e.y - m.y, pr = ox * dx + oy * dy; if (pr < 0 || pr > w.range) continue; if (Math.abs(ox * dy - oy * dx) < e.r + 0.5) { const crit = st.crit > 0 && Math.random() < st.crit; this.damage(e, w.dmg * (p.hot || 1) * (crit ? st.critMul : 1) * (e.type === 'rock' ? 0.3 : 1), { src: p, ang: a + Math.PI, rail: true }); fx.hit(m.x + dx * pr, m.y + dy * pr, a, COL.white, true); if (e.body && !e.fixed) e.body.applyImpulse({ x: dx * 10, y: dy * 10 }, true); hits++; } } }
          this.beams.push({ x1: m.x, y1: m.y, x2: m.x + dx * w.range, y2: m.y + dy * w.range, w: 1.1, col: COL.white, life: 0.28, max: 0.28 });
          this.beams.push({ x1: m.x, y1: m.y, x2: m.x + dx * w.range, y2: m.y + dy * w.range, w: 2.6, col: COL.cyan, life: 0.4, max: 0.4 });
          fx.flare(m.x, m.y, 5, COL.white, 0.15); gfx.light(m.x, m.y, 0xc0e0ff, 80, 0.2); gfx.addShake(0.4); gfx.kick(-dx * 1.2, -dy * 1.2); gfx.chroma(0.4);
          audio.sfx('shoot_rail'); input.rumble(p.index, 1, 0.5, 160); p.body.applyImpulse({ x: -dx * 6 * p.mass, y: -dy * 6 * p.mass }, true);
          if (hits >= 3) fx.hitstop = Math.max(fx.hitstop, 0.05);
        }
      } else { if (p.charge > 0) audio.loop('charge', false); p.charge = Math.max(0, p.charge - dt * 3); }
    } else if (kind === 'beam') {
      const on = held && p.lock <= 0;
      if (p._beamOn !== on) { p._beamOn = on; audio.loop('beam', on, { vol: 0.6 }); }
      if (!on) { p.beamT = 0; return; }
      p.noFireT = 0; p.heat += w.heat * dt;
      const m = this._muzzle(p, false), a = this._aimAssist(p, p.aim, w.range), dx = Math.cos(a), dy = Math.sin(a);
      const hit = this.raycast(m.x, m.y, dx, dy, w.range, (e) => e !== p && e.team !== p.team && e.type !== 'pip' && !(e.type === 'prop' && e.noBlock));
      const t = hit ? hit.t : w.range, ex = m.x + dx * t, ey = m.y + dy * t;
      if (hit) { if (p.beamTarget === hit.e) p.beamT = Math.min(1, p.beamT + dt / 1.5); else { p.beamTarget = hit.e; p.beamT = 0; } this.damage(hit.e, w.dmg * (p.hot || 1) * (1 + p.beamT * (w.ramp - 1)) * dt * (hit.e.type === 'rock' ? 0.4 : 1), { src: p, ang: a + Math.PI, beam: true }); if (Math.random() < 0.6) fx.sparks(ex, ey, 1, col, 12, a + Math.PI, 1.2, 0.2, 0.25); }
      p.beam = { x1: m.x, y1: m.y, x2: ex, y2: ey, k: 0.6 + p.beamT * 0.7 + Math.random() * 0.2, col };
      gfx.light(ex, ey, LIGHTCOL[colName], 10, 0.05, 2);
    } else if (kind === 'missile') {
      if (!held || p[tk] > 0 || !heatOK()) return;
      p[tk] = 1 / w.rate; p.heat += w.heat; p.noFireT = 0;
      for (let i = 0; i < w.count; i++) { const side = (i % 2 ? 1 : -1) * (0.5 + Math.floor(i / 2) * 0.28); const a = p.aim + side; this.missiles.push(this._add({ type: 'missile', kind: 'missile', x: p.x, y: p.y, vx: p.vx + Math.cos(a) * 16, vy: p.vy + Math.sin(a) * 16, rot: a, r: 0.3, team: p.team, owner: p, dmg: w.dmg, blastR: w.radius, speed: w.speed, life: w.life, delay: 0.12 + i * 0.03, target: null, col, mesh: buildModel('missile') })); }
      audio.sfx('shoot_missile'); gfx.addShake(0.15); input.rumble(p.index, 0.4, 0.4, 100);
    } else if (kind === 'mine') {
      if (!held || p[tk] > 0 || !heatOK()) return;
      p[tk] = 1 / w.rate; p.heat += w.heat;
      p.mines = p.mines.filter((m) => !m.dead); if (p.mines.length >= w.max) this.explodeMine(p.mines.shift(), p.team);
      const m = this.spawnProp('mine', p.x - Math.cos(p.aim) * (p.r + 1), p.y - Math.sin(p.aim) * (p.r + 1), { owner: p, dmg: w.dmg, blastR: w.radius, arm: 0.7, life: w.life, team: p.team });
      m.body.setLinvel({ x: p.vx * 0.3, y: p.vy * 0.3 }, true); p.mines.push(m); audio.sfx('mine_arm');
    } else if (kind === 'emp') {
      if (!held || p[tk] > 0 || !heatOK()) return;
      p[tk] = 1 / w.rate; p.heat += w.heat;
      fx.ring(p.x, p.y, w.radius, COL.cyan, 0.5, 0.2, 1); fx.ring(p.x, p.y, w.radius * 0.6, COL.white, 0.35, 0.05, 1); gfx.shock(p.x, p.y, 0.8, w.radius / 46, 0.5); gfx.light(p.x, p.y, 0x60d0ff, 120, 0.4); gfx.chroma(0.7);
      this.clearBullets(p.x, p.y, w.radius, p.team === TEAM.PLAYER ? TEAM.ENEMY : TEAM.PLAYER);
      this.query(p.x, p.y, w.radius, (e) => { if (e.type === 'enemy') { e.shield = 0; e.stun = Math.max(e.stun, e.def.boss ? w.stun * 0.35 : w.stun); this.damage(e, w.dmg, { src: p }); fx.sparks(e.x, e.y, 6, COL.cyan, 8); } else if (e.type === 'player' && e !== p && e.team !== p.team) { e.shield = 0; e.heat = Math.min(e.st.heatCap * 0.95, e.heat + 40); } });
      audio.sfx('vent', { pitch: 1.6 }); input.rumble(p.index, 0.6, 1, 200);
    }
  },

  _tetherUpdate(p, dt) {
    const t = p.tether;
    if (t.state === 3) { t.t -= dt; if (t.t <= 0) t.state = 0; return; }
    if (t.state !== 1) return;
    const e = t.target; if (!e || e.dead || !e.body) { this.tetherRelease(p, true); return; }
    t.t += dt;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d > t.len + 14) { this.tetherRelease(p); audio.sfx('tether_snap'); return; }
    // ratchet after a yank: rope shortens as the gap closes
    if (t.ratchet > 0) { t.ratchet -= dt; const want = Math.max(p.r + e.r + 1.2, d); if (want < t.len - 0.4) { t.len = want; this.world.removeImpulseJoint(t.joint, true); t.joint = this.world.createImpulseJoint(RAPIER.JointData.rope(t.len, { x: 0, y: 0 }, { x: 0, y: 0 }), p.body, e.body, true); } }
    if (e.type === 'enemy' && !e.def.boss) e.held = 0.25;
    // livewire: the cable itself cooks whatever crosses it
    const wire = p.st.tether.wire || (e.type === 'player' && e.team === p.team ? 20 : 0); // two pilots roped together always make a cutting line
    if (wire > 0 && d > 1) {
      const dx = (e.x - p.x) / d, dy = (e.y - p.y) / d; const stamp = ++this._stamp;
      for (let s = 0; s <= d; s += 6) { const cell = this.cellAt(p.x + dx * s, p.y + dy * s); if (!cell) continue; for (const o of cell) { if (o._q === stamp || o.dead || o === e || o.type !== 'enemy') continue; o._q = stamp; const ox = o.x - p.x, oy = o.y - p.y, pr = ox * dx + oy * dy; if (pr < 0 || pr > d) continue; if (Math.abs(ox * dy - oy * dx) < o.r + 0.3) { this.damage(o, wire * dt, { src: p, wire: true }); if (Math.random() < 0.3) fx.sparks(p.x + dx * pr, p.y + dy * pr, 1, COL.cyan, 10); } } }
    }
  },

  // ── step ────────────────────────────────────────────────────────────────
  step(dt) {
    this.time += dt; this.stats.time += dt;
    const ents = this.ents;
    for (const e of ents) { e.px = e.x; e.py = e.y; e.prot = e.rot; }
    this._hash();
    for (const p of this.players) if (p && !p.dead) this._player(p, dt);
    // `hold` = a story beat is on screen: the world waits (enemies idle, shots hang, pilots are untouchable)
    if (this.hold) { for (const p of this.players) if (p) p.iframes = Math.max(p.iframes, 0.25); } else for (const e of this.enemies) if (!e.dead) enemyAI(e, dt, this);
    // props
    for (const m of this.props) {
      if (m.dead) continue;
      if (m.kind === 'mine') { m.arm -= dt; m.life -= dt; if (m.life <= 0) { this.explodeMine(m, m.team); continue; } if (m.arm <= 0) { let trig = false; this.query(m.x, m.y, 2.2, (e) => { if (e.type === 'enemy' || (e.type === 'player' && e.team !== m.team && !e.down)) trig = true; }); if (trig) this.explodeMine(m, m.team); } }
    }
    if (!this.hold) this._missiles(dt); this._drones(dt); this._pip(dt);
    // physics
    this.world.step(this.events);
    this.events.drainCollisionEvents((h1, h2, started) => { if (!started) return; const a = this.byHandle.get(h1), b = this.byHandle.get(h2); if (a && b && !a.dead && !b.dead) this._impact(a, b); });
    for (const e of ents) {
      if (!e.body || e.dead) continue;
      const tr = e.body.translation(), lv = e.body.linvel(); e.x = tr.x; e.y = tr.y; e.vx = lv.x; e.vy = lv.y;
      if (e.thrownT > 0) e.thrownT -= dt;
      if (e.slingAt) { /* the throw you meant: a released sling curves gently onto the target it was let go at, until it connects or passes */
        const g = e.slingAt; let sp = Math.hypot(e.vx, e.vy); e.slingT = (e.slingT || 0) - dt;
        const tt = Math.min(0.8, Math.hypot(g.x - e.x, g.y - e.y) / Math.max(sp, 12)), gx = g.x + (g.vx || 0) * tt - e.x, gy = g.y + (g.vy || 0) * tt - e.y, gd = Math.hypot(gx, gy) || 1; /* lead it: a strafing target is met, not chased */
        if (!(e.slingT > 0) || e.thrownT <= 0 || g.dead || e.tetheredBy || sp < 6 || gx * e.vx + gy * e.vy <= 0) e.slingAt = null;
        else { const k = Math.min(1, (8 + 50 / Math.max(gd, 2.5)) * dt), nx = e.vx / sp + (gx / gd - e.vx / sp) * k, ny = e.vy / sp + (gy / gd - e.vy / sp) * k, nl = Math.hypot(nx, ny) || 1; sp = Math.max(sp, (e.slingSp || 0) * 0.92); e.vx = (nx / nl) * sp; e.vy = (ny / nl) * sp; e.body.setLinvel({ x: e.vx, y: e.vy }, true); }
      }
      if (e.type === 'rock') { e.ta += e.tumble * dt; const bd = Math.hypot(e.x, e.y); if (bd > this.bound + 25) e.body.applyImpulse({ x: (-e.x / bd) * e.mass * 0.2, y: (-e.y / bd) * e.mass * 0.2 }, true); }
    }
    if (!this.hold) this._bullets(dt); this._pickups(dt);
    if (this._later.length) { const q = this._later; this._later = []; for (const f of q) f(); }
    if (this.hooks.step) this.hooks.step(dt);
    if (this.hooks.side) this.hooks.side(dt);
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }
    for (let i = this.beams.length - 1; i >= 0; i--) { this.beams[i].life -= dt; if (this.beams[i].life <= 0) this.beams.splice(i, 1); }
    this._sweep();
  },

  _impact(a, b) {
    const rel = Math.hypot(a.vx - b.vx, a.vy - b.vy);
    if (a.slingAt === b) a.slingAt = null; if (b.slingAt === a) b.slingAt = null; // delivered: the assist lets go
    // kamikazes & mines detonate on touch
    for (const [m, o] of [[a, b], [b, a]]) {
      if (m.type === 'prop' && m.kind === 'mine' && (m.thrownT > 0 || m.tetheredBy) && o.type !== 'player' && rel > 5) { m.wasThrown = true; this.explodeMine(m, m.team); return; }
      if (m.type === 'enemy' && m.def.contactBoom && (o.type === 'player' ? !o.down && m.thrownT <= 0 && !m.tetheredBy : (m.thrownT > 0 || m.tetheredBy) && rel > 6)) { m.boomSling = o.type !== 'player'; this.killEnemy(m, { src: m.thrownBy, sling: m.boomSling }); return; }
    }
    if (rel < 7) return;
    const mx = (a.x * b.r + b.x * a.r) / (a.r + b.r), my = (a.y * b.r + b.y * a.r) / (a.r + b.r);
    const base = rel - 6;
    const hurt = (v, o) => {
      const thrown = o.thrownT > 0 || o.tetheredBy;
      const thrower = o.thrownBy || o.tetheredBy;
      if (v.type === 'enemy') {
        const selfThrown = v.thrownT > 0 || v.tetheredBy;
        if (!thrown && !selfThrown && o.type !== 'player') return;
        if (o.type === 'player') { if (o.kicking > 0 || o.st.thorns) this.damage(v, (o.st.thorns || 0) + (o.kicking > 0 ? 8 : 0), { src: o }); return; }
        const slam = (thrower && thrower.st && thrower.st.tether ? thrower.st.tether.slam : 1) * 1.0;
        const mr = o.fixed ? 3 : v.def.boss ? clamp(o.mass / 2.4, 0.9, 4) : clamp(o.mass / v.mass, 0.4, 4);
        let dmg = base * 2.6 * mr * slam * (thrown ? 1.5 : 0.8);
        if (thrown && o.type === 'rock' && !v.def.boss) dmg = Math.max(dmg, 34 + o.r * 10); // a rock that connects always matters
        if (v.def.onSlam) v.def.onSlam(v, dmg, this);
        this.damage(v, dmg, { src: (thrower || v.thrownBy), sling: !(o.type === 'prop' && !o.fixed && o.kind !== 'mine'), ang: Math.atan2(o.y - v.y, o.x - v.x), slam: true });
        fx.hitstop = Math.max(fx.hitstop, Math.min(0.07, dmg * 0.001)); gfx.addShake(Math.min(0.5, dmg * 0.006));
      } else if (v.type === 'player') {
        if (o.type === 'rock' && o.hostile > 0) { if (o.hostileDmg > 0) { this.damage(v, o.hostileDmg, { ang: Math.atan2(o.y - v.y, o.x - v.x), what: 'thrown rock' }); o.hostile = 0; } }
        else if (o.type === 'rock' && rel > 26 && !o.tetheredBy && o.thrownBy !== v) this.damage(v, (rel - 22) * 0.5, { ang: Math.atan2(o.y - v.y, o.x - v.x), what: 'collision' });
        else if (o.type === 'enemy' && o.def.ram && o.ramT > 0) { this.damage(v, o.def.ram, { src: o, ang: Math.atan2(o.y - v.y, o.x - v.x) }); o.ramT = 0; }
        else if (o.type === 'player' && this.mode === 'duel' && o.kicking > 0) this.damage(v, 10, { src: o });
      } else if (v.type === 'rock' && v.hp !== Infinity && rel > 14) this.damage(v, base * 2, {});
      else if (v.type === 'prop' && v.hp !== Infinity && o.type === 'rock' && o.hostile > 0) { this.damage(v, 30, { team: TEAM.ENEMY }); o.hostile = 0; }
    };
    hurt(a, b); hurt(b, a);
    if (rel > 9) { fx.sparks(mx, my, Math.min(10, rel * 0.4), COL.spark, rel * 0.6); if (a.type === 'rock' || b.type === 'rock') { fx.puff(mx, my, 2, COL.dust, 2, 1.2, 0.6, 0.35); audio.sfx('hit_rock', { vol: clamp(rel / 40, 0.2, 0.9) }); } else audio.sfx('hit', { vol: clamp(rel / 40, 0.2, 0.8), pitch: 0.7 }); }
  },

  _bullets(dt) {
    const B = this.B;
    for (let i = B.n - 1; i >= 0; i--) {
      B.life[i] -= dt; if (B.life[i] <= 0) { this._killBullet(i); continue; }
      const x = (B.x[i] += B.vx[i] * dt), y = (B.y[i] += B.vy[i] * dt);
      const cell = this.cellAt(x, y); if (!cell) continue;
      const team = B.team[i], br = B.r[i];
      let late = null;
      for (let k = 0; k <= cell.length; k++) {
        // hull-mounted parts (turrets, generators) are tested before the hull they sit on
        let e = cell[k]; if (k === cell.length) { if (!late) break; e = late; late = null; } else if (e.parts) { late = e; continue; }
        if (e.dead || e.id === B.last[i] || e.id === B.owner[i]) continue;
        if (e.team === team && e.type !== 'rock') { continue; }
        if (e.type === 'prop' && (e.kind === 'mine' ? e.team === team : e.hp === Infinity && !e.fixed)) continue;
        const dx = x - e.x, dy = y - e.y, rr = (e.type === 'enemy' && e.r < 2 ? e.r * 1.25 : e.r) + br; let d2 = dx * dx + dy * dy;
        if (e.def && e.def.capsule) { const cp = e.def.capsule, c = Math.cos(e.rot), sn = Math.sin(e.rot), lx = dx * c + dy * sn, ly = -dx * sn + dy * c, cx = lx < -cp[0] ? -cp[0] : lx > cp[0] ? cp[0] : lx; d2 = ((lx - cx) ** 2 + ly * ly) * ((rr * rr) / ((cp[1] + br) ** 2)); }
        if (e.type === 'player') {
          if (e.down) continue;
          // graze: near miss vents a little heat
          if (d2 < (rr + 1.4) ** 2 && d2 >= rr * rr && !B.near[i]) { B.near[i] = 1; if (e.st.graze) { e.heat = Math.max(0, e.heat - e.st.graze); fx.sparks(x, y, 2, COL.cyan, 6); audio.sfx('pickup', { vol: 0.25, pitch: 1.8 }); } if (e.iframes > 0 && e.kicking > 0) this.say('close_call', 0.12); }
          if (e.iframes > 0) continue;
        }
        if (d2 > rr * rr) continue;
        const ang = Math.atan2(-B.vy[i], -B.vx[i]);
        const owner = B.owner[i] ? this.players.find((p) => p && p.id === B.owner[i]) || null : null;
        if (e.type === 'rock' || (e.type === 'prop' && e.fixed && e.hp === Infinity)) { fx.hit(x, y, ang, COL.dust); if (e.body && !e.fixed) e.body.applyImpulse({ x: B.vx[i] * 0.012 * B.dmg[i] * 0.1, y: B.vy[i] * 0.012 * B.dmg[i] * 0.1 }, true); this.damage(e, B.dmg[i] * 0.5, {}); audio.sfx('hit_rock', { vol: 0.25 }); B.pierce[i] = 0; }
        else {
          const dealt = this.damage(e, B.dmg[i], { src: owner, ang, team, crit: B.flags[i] & 2, what: 'gunfire' });
          if (dealt > 0 || e.type === 'enemy') { fx.hit(x, y, ang, this.colList[B.col[i]], (B.flags[i] & 2) > 0); if (team === TEAM.PLAYER && e.type === 'enemy') audio.sfx('hit', { vol: 0.4, pitch: 0.9 + Math.random() * 0.3 }); }
          if ((B.flags[i] & 1) && e.body && !e.dead && !e.fixed) e.body.applyImpulse({ x: B.vx[i] * 0.03, y: B.vy[i] * 0.03 }, true);
          else if (team === TEAM.PLAYER && e.type === 'enemy' && e.body && !e.dead && !e.def.boss && !e.def.attached) { const sp = Math.hypot(B.vx[i], B.vy[i]) || 1, k = Math.min(2.4, B.dmg[i] * 0.13) * Math.min(1.5, e.mass); e.body.applyImpulse({ x: (B.vx[i] / sp) * k, y: (B.vy[i] / sp) * k }, true); } // every hit shoves: shots have weight
          if ((B.flags[i] & 2) && dealt > 0) { fx.ring(x, y, 2.2, COL.white, 0.18, 0.12, 0.9); fx.hitstop = Math.max(fx.hitstop, 0.018); }
          B.pierce[i]--; B.last[i] = e.id;
        }
        if (B.pierce[i] <= 0) { this._killBullet(i); break; }
      }
    }
  },

  _missiles(dt) {
    for (const m of this.missiles) {
      if (m.dead) continue;
      m.life -= dt; m.px = m.x; m.py = m.y;
      if (m.delay > 0) m.delay -= dt;
      else {
        if (!m.target || m.target.dead || m.target.down) { // acquire: owner's last target, else nearest hostile
          let best = null, bd = 60;
          const own = m.owner;
          if (own && own.lastTarget && !own.lastTarget.dead) best = own.lastTarget;
          else { const pool = m.team === TEAM.ENEMY ? this.players : (this.mode === 'duel' && this.players[1] ? this.players : this.enemies); for (const e of pool) { if (!e || e.dead || e.down || e.team === m.team) continue; const d = Math.hypot(e.x - m.x, e.y - m.y); if (d < bd) { bd = d; best = e; } } }
          m.target = best;
        }
        let ta = m.rot; if (m.target) ta = Math.atan2(m.target.y - m.y, m.target.x - m.x);
        m.rot += clamp(angDiff(ta, m.rot), -(m.turn || 5.5) * dt, (m.turn || 5.5) * dt);
        const sp = m.speed; m.vx += (Math.cos(m.rot) * sp - m.vx) * Math.min(1, dt * 6); m.vy += (Math.sin(m.rot) * sp - m.vy) * Math.min(1, dt * 6);
      }
      m.x += m.vx * dt; m.y += m.vy * dt;
      if (Math.random() < 0.7) fx.p(m.x, m.y, { vx: -m.vx * 0.1, vy: -m.vy * 0.1, life: 0.3, s0: 0.5, s1: 0.1, col: m.col || COL.orange, a: 0.7, drag: 1 });
      let boom = m.life <= 0;
      if (!boom) this.query(m.x, m.y, m.r + 0.2, (e) => { if (e.team !== m.team && e !== m.owner && e.type !== 'pip' && !(e.type === 'player' && (e.down || e.iframes > 0)) && !(e.type === 'prop' && e.noBlock)) boom = true; });
      if (boom) { fx.explosion(m.x, m.y, 1.3, m.col || COL.orange); this.blast(m.x, m.y, m.blastR, m.dmg, m.team, { src: m.owner, push: 6 }); this.remove(m); }
    }
  },
  _drones(dt) {
    for (const d of this.drones) {
      const o = d.owner; if (!o || o.dead) { this.remove(d); continue; }
      d.px = d.x; d.py = d.y; d.prot = d.rot;
      const a = this.time * 1.6 + d.slot * Math.PI, tx = o.x + Math.cos(a) * 3.4, ty = o.y + Math.sin(a) * 3.4;
      d.x += (tx - d.x) * Math.min(1, dt * 7); d.y += (ty - d.y) * Math.min(1, dt * 7);
      let tg = o.lastTarget && !o.lastTarget.dead ? o.lastTarget : null;
      if (!tg) { let bd = 26; const pool = this.mode === 'duel' && this.players[1] ? this.players : this.enemies; for (const e of pool) { if (!e || e.dead || e.down || e.team === d.team) continue; const dd = Math.hypot(e.x - d.x, e.y - d.y); if (dd < bd) { bd = dd; tg = e; } } }
      const w = o.st.secondary;
      if (tg) { d.rot = Math.atan2(tg.y - d.y, tg.x - d.x); d.fireT -= dt; if (d.fireT <= 0 && !o.down && Math.hypot(tg.x - d.x, tg.y - d.y) < 34) { d.fireT = 1 / w.rate; this.shoot(d.x, d.y, d.rot + rnd(-0.04, 0.04), 60, w.dmg, d.team, { life: 0.6, color: 'amber', owner: o.id, size: 0.7 }); fx.muzzle(d.x, d.y, d.rot, COL.amber, 0.6); audio.sfx('shoot_pulse', { vol: 0.25, pitch: 1.5 }); } } else d.rot = o.aim;
    }
  },
  _pip(dt) {
    const pip = this.pip; if (!pip) return;
    const o = pip.owner; pip.px = pip.x; pip.py = pip.y; pip.prot = pip.rot; pip.bob += dt;
    // fetch the nearest scrap within reach, otherwise heel
    let tx = o.x - Math.cos(o.aim) * 2.6 + Math.cos(pip.bob * 1.3) * 0.6, ty = o.y - Math.sin(o.aim) * 2.6 + Math.sin(pip.bob * 1.7) * 0.6, bd = 16 * 16, got = null;
    for (const k of this.PK) { const d = (k.x - o.x) ** 2 + (k.y - o.y) ** 2; if (d < bd) { bd = d; got = k; } }
    if (got) { tx = got.x; ty = got.y; }
    const dx = tx - pip.x, dy = ty - pip.y, d = Math.hypot(dx, dy) || 1, sp = Math.min(d * 6, got ? 30 : 46);
    pip.x += (dx / d) * sp * dt; pip.y += (dy / d) * sp * dt; if (d > 0.3) pip.rot = Math.atan2(dy, dx);
    if (Math.hypot(pip.x - o.x, pip.y - o.y) > 60) { pip.x = o.x; pip.y = o.y; }
    if (o.st.pipGun && !o.down) { pip.fireT -= dt; if (pip.fireT <= 0) { let tg = null, b = 20; for (const e of this.enemies) { const dd = Math.hypot(e.x - pip.x, e.y - pip.y); if (dd < b) { b = dd; tg = e; } } if (tg) { pip.fireT = 0.35; const a = Math.atan2(tg.y - pip.y, tg.x - pip.x); this.shoot(pip.x, pip.y, a, 55, 5, TEAM.PLAYER, { life: 0.5, color: 'green', owner: o.id, size: 0.6 }); audio.sfx('shoot_pulse', { vol: 0.15, pitch: 2 }); } else pip.fireT = 0.2; } }
  },
  _pickups(dt) {
    const PK = this.PK;
    for (let i = PK.length - 1; i >= 0; i--) {
      const k = PK[i]; k.life -= dt; k.vx *= Math.exp(-2.2 * dt); k.vy *= Math.exp(-2.2 * dt);
      let taken = null;
      for (const p of this.players) { if (!p || p.down || p.team !== TEAM.PLAYER && this.mode !== 'duel') continue; const dx = p.x - k.x, dy = p.y - k.y, d = Math.hypot(dx, dy); const mag = p.st.magnet + 1.5; if (d < mag) { const pull = (1 - d / mag) * 70 + 14; k.vx += (dx / d) * pull * dt; k.vy += (dy / d) * pull * dt; } if (d < p.r + 0.7) taken = p; }
      const pip = this.pip; if (!taken && pip && Math.hypot(pip.x - k.x, pip.y - k.y) < 1) taken = pip.owner;
      k.x += k.vx * dt; k.y += k.vy * dt;
      if (taken) {
        if (k.kind === 0) { const v = k.val * (buffActive('cat') ? 1.1 : 1); this.stats.scrap += v; this._pkPitch = Math.min(2.2, (this.time - (this._pkT || 0) < 0.4 ? (this._pkPitch || 1) + 0.07 : 1)); this._pkT = this.time; audio.sfx('pickup', { vol: 0.45, pitch: this._pkPitch }); fx.sparks(k.x, k.y, 2, COL.amber, 5); }
        else if (k.kind === 1) { taken.hp = Math.min(taken.maxHp, taken.hp + k.val); audio.sfx('pickup_rare', { vol: 0.5 }); fx.ring(taken.x, taken.y, 3, COL.green, 0.4, 0.1); gfx.flash(0x40ff80, 0.25); }
        PK.splice(i, 1);
      } else if (k.life <= 0) PK.splice(i, 1);
    }
  },

  // ── frame update / draw ─────────────────────────────────────────────────
  /** Called once per rendered frame before stepping: resolve mouse aim to world. */
  preFrame() {
    for (const p of this.players) { if (!p || p.bot) continue; const inp = p.inp; if (inp.aimScreen) { const w = gfx.screenToWorld(inp.aimScreen.x, inp.aimScreen.y); p.aimX = w.x; p.aimY = w.y; } }
  },

  camera(dt, zoomIn) {
    const c = gfx.cam;
    if (this.camLock) { const L = this.camLock; c.x += (L.x - c.x) * Math.min(1, dt * 2.2); c.y += (L.y - c.y) * Math.min(1, dt * 2.2); c.th = L.h; return; }
    let n = 0, cx = 0, cy = 0, minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9, lx = 0, ly = 0;
    for (const p of this.players) { if (!p || (this.camSkip && this.camSkip(p) /* [net] online: follow the local ship only */)) continue; cx += p.x; cy += p.y; n++; minx = Math.min(minx, p.x); maxx = Math.max(maxx, p.x); miny = Math.min(miny, p.y); maxy = Math.max(maxy, p.y);
      if (!p.down) { if (p.inp.aimScreen && !p.bot) { lx += clamp((p.aimX - p.x) * 0.16, -7, 7); ly += clamp((p.aimY - p.y) * 0.16, -5, 5); } else { lx += Math.cos(p.aim) * 3.2 + p.vx * 0.1; ly += Math.sin(p.aim) * 2.6 + p.vy * 0.1; } } }
    if (!n) return;
    cx = cx / n + lx / n; cy = cy / n + ly / n;
    if (this.focus) { cx += (this.focus.x - cx) * this.focus.w; cy += (this.focus.y - cy) * this.focus.w; }
    // a boss (or duel rival) is a camera subject too: lean toward it and widen so you fight a ship, not a chevron
    let bossFit = 0; { let b = null, bd = 72; for (const e of this.enemies) { if (!e.def.boss || e.dead) continue; const d = Math.hypot(e.x - cx, e.y - cy); if (d < bd) { bd = d; b = e; } } if (b) { const w = 0.5, my = 84 * S.settings.zoom * 0.3, mx = my * gfx.camera.aspect; /* never lean so far that the pilot leaves the frame */ const ox = clamp((b.x - cx) * w, -mx, mx), oy = clamp((b.y - cy) * w, -my, my); cx += ox; cy += oy; bossFit = Math.max(Math.abs(b.x - cx) / gfx.camera.aspect, Math.abs(b.y - cy)) * 2.1 + b.r * 2 + 10; } }
    if (n > 1) cy -= (maxy - miny) * 0.06 + 1.5;
    // whatever leans the camera (a boss, a focus point), a solo pilot stays inside a safe box — and clear of the radio panel at the bottom
    const solo = n === 1 ? this.players.find((q) => q && !(this.camSkip && this.camSkip(q))) : null;
    if (solo) { const hh = Math.min(c.h || 40, c.th || 40), sx = hh * gfx.camera.aspect * 0.36, up = hh * 0.36, dn = hh * 0.24; cx = clamp(cx, solo.x - sx, solo.x + sx); cy = clamp(cy, solo.y - up, solo.y + dn); }
    const k = Math.min(1, dt * 6.5);
    c.x += (cx - c.x) * k; c.y += (cy - c.y) * k;
    const z = S.settings.zoom;
    let thr = 0; if (this.mode !== 'hub') for (const e of this.enemies) { if (e.def.attached) continue; const d = Math.hypot(e.x - cx, e.y - cy); if (d < 55) thr += e.def.boss ? 4 : d < 30 ? 1 : 0.5; }
    this._thr = (this._thr || 0) + (Math.min(1, thr / 9) - (this._thr || 0)) * Math.min(1, dt * 0.9);
    let h = (33 + this._thr * 12) * z * (gfx.h < 800 ? 0.9 : 1);
    if (bossFit) h = Math.max(h, Math.min(84 * z, bossFit * 1.5));
    if (n > 1) { const need = Math.max((maxx - minx) / gfx.camera.aspect * 1.15, (maxy - miny) * 1.45) + 30; h = Math.max(h, need * 1.3); } // margins: the comms box and hint bar live at the bottom
    const p0 = this.players[0]; if (p0) h += Math.min(6, Math.hypot(p0.vx, p0.vy) * 0.12);
    if (this.zoomBias) h *= this.zoomBias;
    c.th = clamp(h, 12, 150);
  },

  draw(alpha, dt) {
    const A = fx.add, T = this.time;
    const L = (a, b) => a + (b - a) * alpha;
    // meshes
    for (const e of this.ents) {
      const m = e.mesh; if (!m) continue;
      const x = L(e.px, e.x), y = L(e.py, e.y);
      if (e.type === 'player') {
        m.position.set(x, y, 0); m.rotation.z = e.rot; m.rotation.x = e.roll;
        m.visible = !(e.iframes > 0 && !e.down && e.kicking <= 0 && !this.hold && Math.floor(T * 20) % 2 === 0);
        if (e.down) { m.rotation.x = T * 2; m.rotation.z = e.rot + T; }
        if (e.bodyMesh) e.bodyMesh.material = e.flashT > 0 ? MAT_FLASH : MAT_BODY;
        if (dt > 0 && !e.down && e.hp < e.maxHp * 0.35 && Math.random() < 0.3) { fx.puff(x - Math.cos(e.rot) * e.r, y - Math.sin(e.rot) * e.r, 1, COL.smoke, 1.2, 1.1, 0.8, 0.45); if (Math.random() < 0.3) fx.sparks(x, y, 1, COL.spark, 9, null, Math.PI, 0.3, 0.2); }
      } else if (e.type === 'enemy') {
        m.position.set(x, y, e.z || 0); m.rotation.z = e.prot + angDiff(e.rot, e.prot) * alpha; m.rotation.x = e.roll || 0;
        if (e.bodyMesh) e.bodyMesh.material = e.flashT > 0 ? (e.r >= 4 ? MAT_FLASH_SOFT : MAT_FLASH) : e.baseMat || MAT_BODY; e.flashT -= dt;
        if (dt > 0 && e.hp < e.maxHp * 0.45 && !e.def.attached && Math.random() < (e.def.boss ? 0.5 : 0.16)) { const ox = (Math.random() - 0.5) * e.r * 1.4, oy = (Math.random() - 0.5) * e.r * 1.4; fx.puff(x + ox, y + oy, 1, COL.smoke, 1.5, 0.9 + e.r * 0.25, 0.9, 0.5); if (Math.random() < 0.35) fx.sparks(x + ox, y + oy, 1, COL.fire, 8, null, Math.PI, 0.3, 0.2); }
      } else if (e.type === 'prop') {
        if (!e.fixed) { m.position.set(x, y, 0); e.rot += (e.spin || 0.3) * dt; m.rotation.z = e.rot; m.rotation.x = Math.sin(T * 0.7 + e.id) * 0.25; }
        else if (e.kind === 'lantern') { m.rotation.z += dt * 0.03; }
        if (e.plate && e.plateK) { const c = e.plate.material.color, t = Math.min(1, dt * 2.2); c.r += (0.5 * e.plateK * 2 - c.r) * t; c.g += (0.46 * e.plateK * 2 - c.g) * t; c.b += (0.4 * e.plateK * 1.6 - c.b) * t; }
        if (e.kind === 'mine' && e.arm <= 0 && Math.floor(T * 4) % 2 === 0) A.add(x, y, 1, 1.2, ...COL.amber, 0.7);
        if ((e.kind === 'blackbox' || e.kind === 'cell') && !e.tetheredBy) { const pu = 0.5 + 0.5 * Math.sin(T * 4); A.add(x, y, 0.5, 2.4 + pu, ...(e.kind === 'cell' ? COL.cyan : COL.amber), 0.25 + pu * 0.2, 0, 1, SHAPE.RING, 0.08); }
      } else if (e.type === 'pip' || e.type === 'drone') { m.position.set(x, y, 0.6 + Math.sin(T * 3 + e.id) * 0.15); m.rotation.z = e.rot; }
      else if (e.type === 'missile') { m.position.set(x, y, 0.3); m.rotation.z = e.rot; }
    }
    // rocks → instanced
    const counts = this._rc || (this._rc = new Array(ROCK_VARIANTS).fill(0)); counts.fill(0);
    const mat = this._m4 || (this._m4 = new THREE.Matrix4()), q = this._q4 || (this._q4 = new THREE.Quaternion()), sc = this._s3 || (this._s3 = new THREE.Vector3()), ps = this._p3 || (this._p3 = new THREE.Vector3()), colr = this._c3 || (this._c3 = new THREE.Color());
    for (const e of this.rocks) {
      const v = e.variant, mesh = this.rockMeshes[v], k = counts[v]; if (k >= ROCK_CAP) continue; counts[v]++;
      q.setFromAxisAngle(e.ax, e.ta); ps.set(L(e.px, e.x), L(e.py, e.y), -e.r * 0.25); sc.setScalar(e.r * 1.04);
      mat.compose(ps, q, sc); mesh.setMatrixAt(k, mat);
      const hot = e.hostile > 0 ? 1 : 0; const th = e.tetheredBy ? 1 : 0;
      colr.setRGB(e.tint + hot * 2.5 + th * 0.1, e.tint * (1 - hot * 0.5) + th * 0.5, e.tint * (0.95 - hot * 0.6) + th * 0.5); mesh.setColorAt(k, colr);
      if (e.hostile > 0) e.hostile -= dt;
    }
    for (let v = 0; v < ROCK_VARIANTS; v++) { const m = this.rockMeshes[v]; m.count = counts[v]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    // bullets
    const B = this.B, CL = this.colList;
    for (let i = 0; i < B.n; i++) {
      const c = CL[B.col[i]], enemy = B.team[i] === TEAM.ENEMY, s = B.size[i];
      const ang = Math.atan2(B.vy[i], B.vx[i]);
      const x = B.x[i] + B.vx[i] * this.dt * (alpha - 1), y = B.y[i] + B.vy[i] * this.dt * (alpha - 1);
      if (enemy) { A.add(x, y, 0.5, 1.35 * s, c[0], c[1], c[2], 1, 0, 1, SHAPE.DOT, 0); A.add(x, y, 0.5, 2.0 * s, c[0], c[1], c[2], 0.35, 0, 1, SHAPE.RING, 0.2); A.add(x, y, 0.55, 0.5 * s, 3.5, 3.5, 3.5, 1, 0, 1, SHAPE.DOT, 0); }
      else A.add(x, y, 0.5, 0.62 * s, c[0], c[1], c[2], 1, ang, 4.6, SHAPE.BOLT, 0);
    }
    // pickups
    for (const k of this.PK) { const tw = 0.7 + 0.3 * Math.sin(T * 9 + k.x); const blink = k.life < 3 ? (Math.floor(T * 8) % 2 ? 0.3 : 1) : 1; if (k.kind === 0) A.add(k.x, k.y, 0.4, 0.55, 3.2 * tw, 2.2 * tw, 0.5, blink, T * 3 + k.x, 1, SHAPE.FLARE, 0); else { A.add(k.x, k.y, 0.4, 1.1, 0.5, 3.2 * tw, 0.6, blink, 0, 1, SHAPE.FLARE, 0); A.add(k.x, k.y, 0.4, 1.5, 0.5, 3.2, 0.6, 0.5 * blink, 0, 1, SHAPE.RING, 0.1); } }
    // beams
    for (const b of this.beams) { const k = b.life / b.max; A.line(b.x1, b.y1, b.x2, b.y2, 0.6, b.w * k, b.col[0], b.col[1], b.col[2], k); }
    // players: tether, rings, beam, reticle
    for (const p of this.players) {
      if (!p) continue;
      const x = L(p.px, p.x), y = L(p.py, p.y), t = p.tether;
      if (p.beam) { const b = p.beam; A.line(b.x1, b.y1, b.x2, b.y2, 0.6, 0.5 * b.k, b.col[0], b.col[1], b.col[2], 1); A.line(b.x1, b.y1, b.x2, b.y2, 0.6, 1.5 * b.k, b.col[0], b.col[1], b.col[2], 0.3); A.add(b.x2, b.y2, 0.7, 2 * b.k, b.col[0], b.col[1], b.col[2], 1); p.beam = null; }
      if (t.state === 1 && t.target && !t.target.dead) {
        const e = t.target, ex = L(e.px, e.x), ey = L(e.py, e.y), d = Math.hypot(ex - x, ey - y), slack = Math.max(0, t.len - d);
        const wire = p.st.tether.wire > 0 || (e.type === 'player' && e.team === p.team), c = wire ? COL.cyan : COL.teal; const N = 8; let lx = x, ly = y;
        const nx = -(ey - y) / (d || 1), ny = (ex - x) / (d || 1), sag = Math.min(slack * 0.35, 3) * Math.sin(T * 2 + p.index);
        for (let i = 1; i <= N; i++) { const u = i / N, s = Math.sin(u * Math.PI) * sag + (wire ? (Math.random() - 0.5) * 0.35 * Math.sin(u * Math.PI) : 0); const qx = x + (ex - x) * u + nx * s, qy = y + (ey - y) * u + ny * s; A.line(lx, ly, qx, qy, 0.3, wire ? 0.34 : 0.22, c[0], c[1], c[2], slack < 0.3 ? 1 : 0.6); lx = qx; ly = qy; }
        A.add(ex, ey, 0.5, e.r * 2.3 + 0.6, c[0], c[1], c[2], 0.5, 0, 1, SHAPE.RING, 0.06);
        if (e.body && !e.fixed) { const sv = Math.hypot(e.vx, e.vy); if (sv > 7) { const tgt = this.slingTarget(e), ux = e.vx / sv, uy = e.vy / sv, len = Math.min(30, sv * 0.9); if (tgt) { A.line(ex, ey, tgt.x, tgt.y, 0.45, 0.2, 3.2, 3.0, 1.2, 0.85); A.add(tgt.x, tgt.y, 0.7, tgt.r * 2.4 + 1.6 + Math.sin(T * 14) * 0.25, 3.2, 3.0, 1.2, 0.95, T * 3, 1, SHAPE.RING, 0.1); } else for (let i = 1; i <= 5; i++) A.add(ex + ux * len * (i / 5), ey + uy * len * (i / 5), 0.45, 0.28, c[0], c[1], c[2], 0.5 - i * 0.07); } }
      } else if (t.state === 3) { const k = t.t / 0.16; A.line(x, y, x + (t.ax - x) * (1 - k * 0.5), y + (t.ay - y) * (1 - k * 0.5), 0.3, 0.18, ...COL.teal, k); }
      if (p.down) { // revive ring
        A.add(x, y, 0.5, 4.5 * 2, 3, 0.4, 0.3, 0.35 + 0.2 * Math.sin(T * 6), 0, 1, SHAPE.RING, 0.03);
        if (p.revive > 0) arc(A, x, y, 3.2, -Math.PI / 2, p.revive * TAU, 0.3, COL.green, 1);
        continue;
      }
      // diegetic rings: hull (left arc), heat (right arc), shield (thin halo), kick pips
      const R = p.r * VIS + 0.85, hpF = clamp(p.hp / p.maxHp, 0, 1), heatF = clamp(p.heat / p.st.heatCap, 0, 1);
      const hc = hpF > 0.5 ? COL.green : hpF > 0.25 ? COL.amber : COL.red;
      arc(A, x, y, R, Math.PI * 0.62, Math.PI * 0.76, 0.1, [0.25, 0.25, 0.25], 0.5);
      arc(A, x, y, R, Math.PI * 0.62 + Math.PI * 0.76 * (1 - hpF), Math.PI * 0.76 * hpF, 0.16, hc, hpF < 0.25 ? 0.6 + 0.4 * Math.sin(T * 12) : 0.85);
      arc(A, x, y, R, -Math.PI * 0.38, Math.PI * 0.76, 0.1, [0.25, 0.25, 0.25], 0.5);
      const heatC = p.lock > 0 ? COL.red : heatF > 0.88 ? COL.red : heatF > 0.7 ? COL.white : heatF > 0.45 ? COL.orange : COL.amber;
      if (p.lock > 0) arc(A, x, y, R, -Math.PI * 0.38, Math.PI * 0.76 * (p.lock / 2.2), 0.2, COL.red, 0.5 + 0.5 * Math.sin(T * 30));
      else if (heatF > 0.01) arc(A, x, y, R, -Math.PI * 0.38, Math.PI * 0.76 * heatF, 0.16, heatC, heatF > 0.8 ? 0.7 + 0.3 * Math.sin(T * 18) : 0.85);
      if (p.st.shield > 0 && p.shield > 0) A.add(x, y, 0.5, (p.r + 0.75) * 2, ...COL.cyan, 0.12 + 0.3 * (p.shield / p.st.shield), 0, 1, SHAPE.RING, 0.05);
      for (let i = 0; i < p.st.kicks; i++) { const a = -Math.PI / 2 + (i - (p.st.kicks - 1) / 2) * 0.22; const on = i < p.kicks; A.add(x + Math.cos(a) * (R + 0.1), y + Math.sin(a) * (R + 0.1), 0.5, on ? 0.34 : 0.2, ...(on ? COL.teal : [0.3, 0.3, 0.3]), on ? 1 : 0.6); }
      if (p.charge > 0) arc(A, x, y, R + 0.45, p.aim - p.charge * 1.2, p.charge * 2.4, 0.14, COL.white, 0.9);
      // lead computer: where to shoot to hit the thing you're pointing at
      if (p.st.lead && p.st.primary && p.st.primary.speed) { let best = null, ba = 0.5; for (const e of this.enemies) { const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy); if (d > 50) continue; const a = Math.abs(angDiff(Math.atan2(dy, dx), p.aim)); if (a < ba) { ba = a; best = e; } } if (best) { const t = Math.hypot(best.x - x, best.y - y) / p.st.primary.speed; const lx = best.x + best.vx * t, ly = best.y + best.vy * t; A.add(lx, ly, 0.6, 1.3, 3, 2.4, 0.6, 0.9, Math.PI / 4, 1, SHAPE.RING, 0.12); A.line(best.x, best.y, lx, ly, 0.5, 0.08, 3, 2.4, 0.6, 0.5); } }
      // aim line / reticle
      const ca = Math.cos(p.aim), sa = Math.sin(p.aim);
      if (!p.bot && p.inp.aimScreen) { A.add(p.aimX, p.aimY, 0.6, 1.5, 3, 3, 3, 0.8, T, 1, SHAPE.RING, 0.08); A.add(p.aimX, p.aimY, 0.6, 0.25, 3, 3, 3, 1); }
      else { for (let i = 0; i < 4; i++) A.add(x + ca * (4 + i * 2.4), y + sa * (4 + i * 2.4), 0.4, 0.2, p.color[0], p.color[1], p.color[2], 0.5 - i * 0.1); }
      if (p.index === 1 || this.players[1]) A.add(x, y - R - 0.9, 0.5, 0.45, ...p.color, 0.9, Math.PI / 4, 1, SHAPE.CHUNK, 0);
    }
    // enemy extras (telegraphs, shields, links)
    for (const e of this.enemies) enemyDraw(e, A, alpha, T, this);
    // off-screen threats: chevrons on the edge of the view (snipers and flankers should never be a surprise)
    if (this.mode !== 'hub' && this.enemies.length) {
      const c = gfx.cam, vh = gfx.viewHalf(), hw = vh.hw * 0.93, hh = vh.hh * 0.9, cy = c.y + c.h * c.tilt * 0.12;
      for (const e of this.enemies) {
        if (e.def.attached) continue; const dx = e.x - c.x, dy = e.y - cy; if (Math.abs(dx) < hw + e.r && Math.abs(dy) < hh + e.r) continue;
        const k = Math.min(hw / Math.abs(dx || 1e-3), hh / Math.abs(dy || 1e-3)), ex = c.x + dx * k, ey = cy + dy * k, a = Math.atan2(dy, dx);
        const far = Math.hypot(dx, dy), al0 = Math.max(0.25, 1 - (far - hh) / 70), hot = e.kind === 'auditor' && e.state === 'aim' || e.kind === 'lien' || e.def.boss;
        const col = hot ? COL.red : e.def.faction === 'gleaner' ? COL.green : e.def.faction === 'echo' ? COL.violet : COL.magenta, small = e.kind === 'mite' || e.kind === 'echoling', sz = e.def.boss ? 2.0 : hot ? 1.25 : small ? 0.5 : 0.85, al = e.def.boss ? 0.95 : hot ? Math.max(0.6, al0) : small ? al0 * 0.55 : al0;
        A.add(ex, ey, 0.6, sz * (hot ? 1 + 0.25 * Math.sin(T * 14) : 1), col[0], col[1], col[2], al, a, 1.9, SHAPE.BOLT, 0);
      }
    }
    // the ship's own glow lights nearby rock and hull
    const p0 = this.players[0]; if (p0 && !p0.down && this.mode !== 'hub') { gfx.shipLight.position.set(p0.x - Math.cos(p0.aim) * 1.5, p0.y - Math.sin(p0.aim) * 1.5, 2.6); gfx.shipLight.intensity = 16 + Math.min(14, Math.hypot(p0.vx, p0.vy) * 0.6) + (p0.heat / p0.st.heatCap) * 22; gfx.shipLight.color.setRGB(0.4 + (p0.heat / p0.st.heatCap) * 0.8, 0.9 - (p0.heat / p0.st.heatCap) * 0.4, 0.85 - (p0.heat / p0.st.heatCap) * 0.6); } else gfx.shipLight.intensity = 0;
    if (this.hooks.draw) this.hooks.draw(A, T);
    if (this.hooks.sideDraw) this.hooks.sideDraw(A, T);
  },
};

export function arc(A, x, y, R, a0, sweep, w, col, alpha) {
  if (sweep <= 0.001) return;
  const n = Math.max(2, Math.ceil(Math.abs(sweep) / 0.22));
  let px = x + Math.cos(a0) * R, py = y + Math.sin(a0) * R;
  for (let i = 1; i <= n; i++) { const a = a0 + (sweep * i) / n, qx = x + Math.cos(a) * R, qy = y + Math.sin(a) * R; A.line(px, py, qx, qy, 0.45, w, col[0], col[1], col[2], alpha); px = qx; py = qy; }
}
