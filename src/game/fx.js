// Effect recipes. Gameplay code asks for "an explosion here"; this decides which particles, debris, decals and lights that is.
import * as THREE from 'three/webgpu';
import { Particles, Debris, Beams, Markers, LightPool, T, rgb } from '../gfx/fx.js';
import { D, Grass } from '../gfx/terrain.js';
import { rnd, rndS, clamp, dist } from '../core/util.js';

const MATS = { wood: ['#7d5f3f', '#9a7a50'], metal: ['#4c5256', '#2c2f31'], concrete: ['#8b8a84', '#6e6d67'], brick: ['#b89c72', '#8f7250'], sand: ['#a8966f', '#8f7a55'], hay: ['#b8963e', '#8a6f2c'], cloth: ['#6b6f50', '#4d513a'] };

// A cube with its corners knocked about: reads as broken stone, not a toy block.
function shard() {
  const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), p = g.attributes.position, K = {}, J = [0.35, -0.3, 0.22, -0.42, 0.1, -0.15, 0.4, -0.25, 0.3, -0.38, 0.18, -0.08]; let n = 0;
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.sign(v)).join(); const o = (K[k] ??= [J[n++ % 12], J[(n * 5 + 3) % 12], J[(n * 7 + 1) % 12]]); p.setXYZ(i, p.getX(i) * (1 - Math.abs(o[0])) + o[0] * 0.3, p.getY(i) * (1 - Math.abs(o[1])), p.getZ(i) * (1 - Math.abs(o[2])) + o[2] * 0.3); }
  g.computeVertexNormals(); return g;
}
export class Fx {
  constructor(game, scene) {
    this.g = game; const q = game.settings.quality;
    this.p = new Particles(scene, q >= 2 ? 32000 : q === 1 ? 18000 : 9000);
    this.chunks = new Debris(scene, shard(), q >= 1 ? 5000 : 2000, { bounce: 0.3 });
    this.brass = new Debris(scene, new THREE.CylinderGeometry(0.17, 0.17, 1, 6), q >= 1 ? 1600 : 600, { bounce: 0.42, metal: 0.8, rough: 0.35 });
    this.beams = new Beams(scene); this.marks = new Markers(scene); this.lights = new LightPool(scene, q >= 2 ? 10 : q === 1 ? 7 : 4);
    this.dustCol = '#a08a68'; this.bends = []; this.lingers = []; this.shockT = 0;
  }
  gy(x, z) { return this.g.world?.at(x, z) ?? 0; }
  begin() { this.beams.begin(); this.marks.begin(); }
  update(dt, renderer) {
    for (let i = this.bends.length - 1; i >= 0; i--) { const b = this.bends[i]; b.t -= dt; if (b.t <= 0) this.bends.splice(i, 1); }
    for (let i = 0; i < 6; i++) { const b = this.bends[i]; if (b) { const k = b.t / b.d; Grass.push(i, b.x, b.z, b.r, k * b.s); } else Grass.push(i, 0, 0, 0.01, 0); }
    for (let i = this.lingers.length - 1; i >= 0; i--) { const f = this.lingers[i]; f.t -= dt; f.a += dt * f.rate; while (f.a > 1) { f.a--; f.fn(f); } if (f.t <= 0) this.lingers.splice(i, 1); }
    this.lights.update(dt); this.beams.end(); this.marks.end(); this.p.flush(renderer, dt); this.chunks.flush(renderer, dt); this.brass.flush(renderer, dt);
  }
  bend(x, z, r, s, t) { this.bends.unshift({ x, z, r, s, t, d: t }); if (this.bends.length > 6) this.bends.pop(); }
  linger(t, rate, fn, data) { this.lingers.push({ t, rate, a: 0, fn, ...data }); }
  clear() { this.burns = []; this.lingers.length = 0; this.bends.length = 0; this.lights.clear(); }

  dust(x, z, n = 8, s = 1, y) { const g = this.gy(x, z); this.p.emit(T.DUST, n, { x, y: (y ?? 0.25) + g, z, spread: 0.4 * s, sy: 0.15, dy: 0.5, cone: 0.8, v0: 0.8 * s, v1: 3.2 * s, l0: 0.6, l1: 1.7, s0: 0.25 * s, s1: 1.25 * s, color: this.dustCol, g }); }
  step(x, z, speed) { const g = this.gy(x, z); this.p.emit(T.DUST, 1, { x, y: g + 0.08, z, spread: 0.08, sy: 0.03, dy: 0.6, cone: 0.7, v0: 0.2, v1: 0.9, l0: 0.4, l1: 0.9, s0: 0.1, s1: 0.4 + speed * 0.04, color: this.dustCol, g }); }

  muzzle(x, y, z, a, w = {}) {
    const c = w.color ?? '#ffb347', k = (w.flash ?? 1) * rnd(0.88, 1.12), dx = Math.sin(a), dz = Math.cos(a), g = this.gy(x, z);
    this.p.emit(T.STAR, 1, { x: x + dx * 0.12, y, z: z + dz * 0.12, dy: 0, v0: 0, v1: 0, l0: 0.055, l1: 0.08, s0: 0.55 * k, s1: 0.85 * k, color: c, em: 8 });
    this.p.emit(T.FIRE, 2, { x: x + dx * 0.15, y, z: z + dz * 0.15, dx, dz, dy: 0.05, cone: 0.12, v0: 3, v1: 9, l0: 0.05, l1: 0.1, s0: 0.12 * k, s1: 0.3 * k, color: c, em: 6 });
    this.p.emit(T.SMOKE, 1, { x: x + dx * 0.2, y, z: z + dz * 0.2, dx, dz, dy: 0.3, cone: 0.25, v0: 0.8, v1: 2.4, l0: 0.35, l1: 0.8, s0: 0.1, s1: 0.45 * k, color: '#8c8a86', g });
    if (Math.random() < 0.5) this.p.emit(T.SPARK, 2, { x, y, z, dx, dz, dy: 0.1, cone: 0.3, v0: 5, v1: 14, l0: 0.08, l1: 0.2, s0: 0.015, s1: 0.01, color: c, em: 8, g });
    this.lights.flash(x + dx * 0.5, y + 0.4, z + dz * 0.5, c, 34 * k, 10 * Math.sqrt(k), 0.08, 0.5 * k);
  }
  casing(x, y, z, a, big = 1) { const r = a - 1.5; this.brass.emit(1, { x, y, z, dx: Math.sin(r), dy: 1.1, dz: Math.cos(r), cone: 0.22, v0: 1.8, v1: 3.6, l0: 14, l1: 22, s0: 0.075 * big, s1: 0.095 * big, color: big > 1.5 ? '#b43a24' : '#d6a545', g: this.gy(x, z), flat: 0.4 }); }

  impact(mat, x, y, z, nx, nz, k = 1) {
    const g = this.gy(x, z), c = MATS[mat] ?? MATS.concrete;
    if (mat === 'metal') { this.p.emit(T.SPARK, 7 * k, { x, y, z, dx: nx, dz: nz, dy: 0.5, cone: 0.45, v0: 3, v1: 13, l0: 0.12, l1: 0.42, s0: 0.022, s1: 0.012, color: '#ffc46b', em: 9, g }); this.p.emit(T.GLOW, 1, { x, y, z, dy: 0, v0: 0, v1: 0, l0: 0.05, l1: 0.07, s0: 0.22, s1: 0.3, color: '#ffb860', em: 4 }); } else {
      this.p.emit(T.DUST, 3 * k, { x, y, z, dx: nx, dz: nz, dy: 0.5, cone: 0.45, v0: 0.8, v1: 3.4, l0: 0.35, l1: 0.9, s0: 0.14, s1: 0.85, color: c[0], g }); this.chunks.emit(4 * k, { x, y, z, dx: nx, dz: nz, dy: 0.9, cone: 0.35, v0: 1.5, v1: 5, l0: 4, l1: 9, s0: 0.03, s1: 0.1, color: c[0], g });
      if (Math.random() < 0.35) this.p.emit(T.SPARK, 2, { x, y, z, dx: nx, dz: nz, dy: 0.5, cone: 0.45, v0: 3, v1: 9, l0: 0.08, l1: 0.2, s0: 0.016, s1: 0.01, color: '#ffc46b', em: 6, g });
    }
  }
  groundHit(x, z) { const g = this.gy(x, z); this.p.emit(T.DUST, 3, { x, y: g + 0.05, z, dy: 1, cone: 0.35, v0: 1, v1: 4, l0: 0.3, l1: 0.8, s0: 0.1, s1: 0.6, color: this.dustCol, g }); this.g.world?.decals.add(D.CHIP, x, z, 0.16, 0.16, 0, '#1c1712', 0.7); }
  blood(x, y, z, dx, dz, k = 1) {
    const g = this.gy(x, z); if (!this.g.settings.blood) { this.dust(x, z, 2, 0.5, y); return; }
    this.p.emit(T.MIST, 4 * k, { x, y, z, dx, dz, dy: 0.25, cone: 0.35, v0: 1.5, v1: 6, l0: 0.18, l1: 0.42, s0: 0.08, s1: 0.5, color: '#7a120c', g }); this.chunks.emit(3 * k, { x, y, z, dx, dz, dy: 0.5, cone: 0.3, v0: 3, v1: 8, l0: 1.2, l1: 2.6, s0: 0.03, s1: 0.09, color: '#5a0d08', g }); if (Math.random() < 0.6) this.g.world?.decals.add(D.SPLAT, x + dx * rnd(0.5, 1.6), z + dz * rnd(0.5, 1.6), rnd(0.3, 0.8), rnd(0.3, 0.9), rnd(6.28), '#3a0805', 0.85);
  }
  pool(x, z) { if (this.g.settings.blood) this.g.world?.decals.add(D.BLOOD, x, z, rnd(0.6, 1.0), rnd(0.6, 1.0), rnd(6.28), '#2e0604', 0.85); }

  // Strings of blasts share one flash: each that follows within a third of a second burns dimmer.
  explosion(x, y, z, r, { big = false, color = '#ff8a2e', smoke = 1, ground = true, fire = false } = {}) {
    const g = this.gy(x, z), s = r / 4, pl = this.g.players.find((q) => !q.dead), nearK = pl ? clamp((dist(pl.x, pl.z, x, z) - 2) / 8, 0.28, 1) : 1, n = clamp(s, 0.5, 2.6) * nearK;
    if (this.g.time - (this.flT ?? -9) > 0.2) this.p.emit(T.GLOW, 1, { x, y: y + 0.4, z, dy: 0, v0: 0, v1: 0, l0: 0.07, l1: 0.08, s0: r * 0.7, s1: r * 1.05, color: '#ffb468', em: 1.5 });
    this.p.emit(T.FIRE, 16 * n, { x, y: y + 0.4, z, spread: 0.3 * s, dy: 0.7, cone: 0.8, v0: 2 * s, v1: 10 * s, l0: 0.25, l1: 0.65, s0: 0.45 * s, s1: 1.5 * s, color, em: 4.2 * (0.5 + nearK * 0.5), g });
    this.p.emit(T.FIRE, 8 * n, { x, y: y + 0.6, z, spread: 0.4 * s, dy: 1, cone: 0.4, v0: 3 * s, v1: 8 * s, l0: 0.4, l1: 0.9, s0: 0.5 * s, s1: 1.8 * s, color: '#ff6a1e', em: 3.5, g });
    this.p.emit(T.SPARK, 34 * n, { x, y: y + 0.3, z, dy: 0.7, cone: 0.75, v0: 5, v1: 24 * Math.sqrt(s), l0: 0.3, l1: 1.0, s0: 0.03, s1: 0.012, color: '#ffb04a', em: 10, g });
    this.p.emit(T.EMBER, 12 * n, { x, y: y + 0.6, z, spread: s, dy: 1, cone: 0.7, v0: 1, v1: 5, l0: 0.9, l1: 2.6, s0: 0.035, s1: 0.02, color: '#ff8a3a', em: 9, g });
    this.p.emit(T.SMOKE, 13 * n * smoke, { x, y: y + 0.5, z, spread: 0.6 * s, dy: 0.9, cone: 0.7, v0: 1 * s, v1: 5 * s, l0: 1.1, l1: 3.0, s0: 0.4 * s, s1: 1.8 * s, color: '#231f1c', em: 0.7, g });
    if (smoke && r > 2.4) for (let q = 0; q < 3; q++) this.g.after(0.12 + q * 0.16, () => this.p.emit(T.SMOKE, 5 * n * smoke, { x: x + rndS(0.4 * s), y: y + 0.8 + q * 0.7 * s, z: z + rndS(0.4 * s), spread: 0.45 * s, dy: 1, cone: 0.35, v0: 1.4 * s, v1: 4.2 * s, l0: 1.3, l1: 3.2, s0: 0.35 * s, s1: 1.5 * s, color: ['#1d1a18', '#2b2724', '#3b3632'][q], em: 0.25, g }));
    if (ground) {
      this.p.emit(T.DUST, 22 * n, { x, y: g + 0.2, z, spread: 0.3 * s, sy: 0.05, dy: 0.12, cone: 0.85, v0: 5 * s, v1: 13 * s, l0: 0.5, l1: 1.6, s0: 0.35 * s, s1: 1.7 * s, color: this.dustCol, g });
      if (nearK > 0.7 && this.g.time - (this.rgT ?? -9) > 0.12 && (this.rgT = this.g.time)) this.p.emit(T.RING, 1, { x, y: g + 0.18, z, dy: 0, v0: 0, v1: 0, l0: 0.28, l1: 0.3, s0: r * 0.3, s1: r * 1.55, color: '#ffe2b8', em: 0.55 });
      this.chunks.emit(16 * n, { x, y: g + 0.3, z, spread: 0.4 * s, dy: 1.2, cone: 0.55, v0: 5, v1: 17, l0: 6, l1: 16, s0: 0.04, s1: 0.17, color: this.debrisCol ?? this.dustCol, em: 0, g }); this.chunks.emit(5 * n, { x, y: g + 0.4, z, dy: 1.2, cone: 0.6, v0: 6, v1: 15, l0: 7, l1: 12, s0: 0.05, s1: 0.16, color: '#2a2522', em: 6, g });
      this.scorch(x, z, r); this.bend(x, z, r * 2.6, 1.6, 0.9);
    }
    const now = this.g.time, lk = clamp((now - (this.flT ?? -9)) / 0.35, 0.22, 1); this.flT = now; this.lights.flash(x, y + 2.2, z, '#ffab5e', 235 * lk * s * (big ? 1.6 : 1), 14 + r * 3.2, big ? 0.6 : 0.36, 4 * s);
    if (big) { this.linger(4.5, 9, (f) => this.p.emit(T.SMOKE, 1, { x: x + rndS(1), y: g + 1.2, z: z + rndS(1), spread: 0.6, dy: 1, cone: 0.25, v0: 1.4, v1: 3.6, l0: 2, l1: 4.4, s0: 1.2, s1: 4.2, color: '#1f1c1b', em: 0.6, g })); }
    if (fire || big) this.fire(x, z, r * 0.35, big ? 7 : 3.5);
  }
  // Overlapping craters share one burn instead of stacking to black.
  scorch(x, z, r) { const L = this.burns ??= []; let k = 1; for (const b of L) { const d = dist(b.x, b.z, x, z); if (d < b.r * 0.9) k *= 0.35 + 0.5 * (d / b.r); } if (k > 0.3) { L.push({ x, z, r }); if (L.length > 90) L.shift(); } const w = r * rnd(0.62, 0.95); this.g.world?.decals.add(D.SCORCH, x + rndS(0.2), z + rndS(0.2), w, w * rnd(0.8, 1.15), rnd(6.28), this.scorchCol ?? '#14100c', k); }
  fire(x, z, r, t) { const g = this.gy(x, z); this.linger(t, 22, (f) => { const k = clamp(f.t / 1.5, 0.15, 1), px = x + rndS(r), pz = z + rndS(r); this.p.emit(T.FIRE, 1, { x: px, y: g + 0.15, z: pz, dy: 1, cone: 0.15, v0: 0.6, v1: 2, l0: 0.4, l1: 0.9, s0: 0.35 * k, s1: 0.75 * k, color: '#ff7a22', em: 3.4, g }); if (Math.random() < 0.25) this.p.emit(T.SMOKE, 1, { x: px, y: g + 1.2, z: pz, dy: 1, cone: 0.2, v0: 0.8, v1: 2, l0: 1.2, l1: 2.6, s0: 0.4, s1: 1.8, color: '#282422', g }); if (Math.random() < 0.2) { this.p.emit(T.EMBER, 1, { x: px, y: g + 0.6, z: pz, dy: 1, cone: 0.4, v0: 1, v1: 3, l0: 0.8, l1: 1.8, s0: 0.03, s1: 0.02, color: '#ff9a4a', em: 8, g }); this.lights.flash(x, g + 1.6, z, '#ff7a2a', 34 * k * rnd(0.7, 1.1), 11, 0.28, 0.3); } }); }
  flame(x, y, z, a, enemy) { const dx = Math.sin(a), dz = Math.cos(a), g = this.gy(x, z); this.p.emit(T.FIRE, enemy ? 5 : 9, { x, y, z, dx, dz, dy: 0.0, cone: 0.1, v0: 14, v1: 25, l0: 0.3, l1: 0.6, s0: 0.16, s1: 1.5, color: enemy ? '#ff4a1a' : '#ff8a26', em: 4.2, g }); if (Math.random() < 0.3) this.p.emit(T.SMOKE, 1, { x: x + dx * 4, y: y + 0.6, z: z + dz * 4, dx, dz, dy: 0.6, cone: 0.3, v0: 2, v1: 5, l0: 0.8, l1: 1.6, s0: 0.5, s1: 1.7, color: '#2c2725', g }); this.lights.flash(x + dx * 3, y + 0.8, z + dz * 3, '#ff7a2a', 60, 12, 0.12, 1); }
  trail(x, y, z, k = 1) { this.p.emit(T.SMOKE, 1, { x, y, z, spread: 0.05, dy: 0.2, cone: 1, v0: 0.1, v1: 0.5, l0: 0.5, l1: 1.2, s0: 0.12 * k, s1: 0.6 * k, color: '#b8b2aa', g: 0 }); this.p.emit(T.FIRE, 1, { x, y, z, dy: 0, cone: 1, v0: 0, v1: 0.6, l0: 0.06, l1: 0.14, s0: 0.2 * k, s1: 0.1 * k, color: '#ff9a3a', em: 6, g: 0 }); }
  breakup(o, dx, dz, ex) {
    const c = MATS[o.mat] ?? MATS.concrete, g = this.gy(o.x, o.z), vol = Math.min(110, 14 + (o.c ? o.r * o.r * 3 : o.hw * o.hd * 4) * o.h * 6), sp = o.rad * 0.55, y = g + o.h * 0.45;
    this.chunks.emit(vol, { x: o.x, y, z: o.z, spread: sp, sy: o.h * 0.4, dx: dx * 0.9, dz: dz * 0.9, dy: 0.9, cone: 0.45, v0: 1.5, v1: ex ? 10 : 6, l0: 10, l1: 26, s0: 0.05, s1: 0.27, color: c[0], g }); this.chunks.emit(vol * 0.5, { x: o.x, y, z: o.z, spread: sp, sy: o.h * 0.4, dx, dz, dy: 0.8, cone: 0.5, v0: 1, v1: 5, l0: 8, l1: 20, s0: 0.05, s1: 0.25, color: c[1], g });
    this.p.emit(T.DUST, 8 + vol * 0.25, { x: o.x, y, z: o.z, spread: sp, sy: o.h * 0.3, dy: 0.3, cone: 0.9, v0: 0.6, v1: 3.4, l0: 0.8, l1: 2.2, s0: 0.5, s1: 1.9, color: c[0], g });
    this.g.audio?.at(o.mat === 'wood' ? 'woodbreak' : o.mat === 'metal' ? 'metalbreak' : 'stonebreak', o.x, o.z);
  }
  // cheap shield/armour spark with a hard flash
  ping(x, y, z, nx, nz) { this.p.emit(T.SPARK, 9, { x, y, z, dx: nx, dz: nz, dy: 0.4, cone: 0.35, v0: 5, v1: 16, l0: 0.1, l1: 0.35, s0: 0.024, s1: 0.012, color: '#ffe0a0', em: 9, g: 0 }); this.p.emit(T.GLOW, 1, { x, y, z, dy: 0, v0: 0, v1: 0, l0: 0.05, l1: 0.06, s0: 0.3, s1: 0.4, color: '#ffe0a0', em: 3 }); }
  ground(type, ...a) { this.g.world?.decals.add(type, ...a); }
}
export { D, T };
