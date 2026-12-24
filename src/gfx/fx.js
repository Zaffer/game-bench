// BAD PENNY — particle sim + effect recipes. CPU-simulated SoA particles drawn through SpriteBatch (works on WebGPU and WebGL2).
import { SpriteBatch, SHAPE } from './sprites.js';
import { gfx } from './renderer.js';
import { audio } from '../core/audio.js';
import { Bursts } from './bursts.js';

// HDR colour palette (values > 1 bloom)
export const COL = {
  amber: [3.2, 1.7, 0.35], orange: [3.4, 1.05, 0.2], cyan: [0.45, 2.3, 3.2], white: [3, 3, 3], violet: [2.0, 0.8, 3.8],
  red: [3.6, 0.35, 0.5], magenta: [3.6, 0.3, 1.4], green: [0.7, 3.2, 0.5], teal: [0.4, 2.6, 2.2], blue: [0.5, 1.2, 3.6],
  fire: [3.6, 1.5, 0.3], ember: [2.6, 0.6, 0.1], smoke: [0.09, 0.085, 0.1], spark: [3.4, 2.6, 1.2], dust: [0.5, 0.45, 0.4],
};
export const LIGHTCOL = { amber: 0xffb050, orange: 0xff7a30, cyan: 0x60d0ff, white: 0xffffff, violet: 0xa070ff, red: 0xff4050, magenta: 0xff40a0, green: 0x80ff60, teal: 0x50ffe0, fire: 0xff9040, blue: 0x5080ff };

const MAXP = 9000;
const P = {
  n: 0,
  x: new Float32Array(MAXP), y: new Float32Array(MAXP), z: new Float32Array(MAXP),
  vx: new Float32Array(MAXP), vy: new Float32Array(MAXP),
  life: new Float32Array(MAXP), max: new Float32Array(MAXP),
  s0: new Float32Array(MAXP), s1: new Float32Array(MAXP),
  r: new Float32Array(MAXP), g: new Float32Array(MAXP), b: new Float32Array(MAXP), a: new Float32Array(MAXP),
  drag: new Float32Array(MAXP), shape: new Uint8Array(MAXP), rot: new Float32Array(MAXP), spin: new Float32Array(MAXP),
  stretch: new Float32Array(MAXP), layer: new Uint8Array(MAXP), extra: new Float32Array(MAXP),
};

export const fx = {
  add: null, alpha: null, // batches
  scale: 1,              // particle count multiplier from quality
  flashLoad: 0,
  hitstop: 0,

  init(scene) {
    this.alpha = new SpriteBatch(1400, { additive: false, renderOrder: 8 });
    this.add = new SpriteBatch(11000, { additive: true, renderOrder: 12 });
    scene.add(this.alpha.mesh, this.add.mesh);
    // GPU bursts: dense spark showers for the big moments, free on the CPU
    const per = { low: 0, medium: 200, high: 420, ultra: 760 }[gfx.qName] ?? 300;
    if (per) { try { this.bursts = new Bursts(per); scene.add(this.bursts.mesh); } catch (e) { console.warn('bursts off', e); this.bursts = null; } }
  },
  burst(x, y, power, col, radius) { if (this.bursts) this.bursts.fire(x, y, power, col, radius); },
  clear() { P.n = 0; },

  /** Low-level emit. o: {vx,vy,life,s0,s1,col:[r,g,b],a,drag,shape,rot,spin,stretch,layer(0 add,1 alpha),z,extra} */
  p(x, y, o) {
    if (P.n >= MAXP) return;
    const i = P.n++;
    P.x[i] = x; P.y[i] = y; P.z[i] = o.z ?? 0.6;
    P.vx[i] = o.vx || 0; P.vy[i] = o.vy || 0;
    P.life[i] = P.max[i] = o.life || 0.5;
    P.s0[i] = o.s0 ?? 0.5; P.s1[i] = o.s1 ?? 0;
    const c = o.col || COL.white;
    P.r[i] = c[0]; P.g[i] = c[1]; P.b[i] = c[2]; P.a[i] = o.a ?? 1;
    P.drag[i] = o.drag ?? 2; P.shape[i] = o.shape || 0; P.rot[i] = o.rot || 0; P.spin[i] = o.spin || 0;
    P.stretch[i] = o.stretch || 0; P.layer[i] = o.layer || 0; P.extra[i] = o.extra || 0;
  },

  update(dt) {
    this.flashLoad = Math.max(0, this.flashLoad - dt * 5);
    if (this.bursts) this.bursts.update(dt);
    let n = P.n;
    for (let i = 0; i < n; i++) {
      P.life[i] -= dt;
      if (P.life[i] <= 0) { // swap-remove
        n--;
        if (i !== n) { P.x[i] = P.x[n]; P.y[i] = P.y[n]; P.z[i] = P.z[n]; P.vx[i] = P.vx[n]; P.vy[i] = P.vy[n]; P.life[i] = P.life[n]; P.max[i] = P.max[n]; P.s0[i] = P.s0[n]; P.s1[i] = P.s1[n]; P.r[i] = P.r[n]; P.g[i] = P.g[n]; P.b[i] = P.b[n]; P.a[i] = P.a[n]; P.drag[i] = P.drag[n]; P.shape[i] = P.shape[n]; P.rot[i] = P.rot[n]; P.spin[i] = P.spin[n]; P.stretch[i] = P.stretch[n]; P.layer[i] = P.layer[n]; P.extra[i] = P.extra[n]; }
        i--; continue;
      }
      const d = Math.exp(-P.drag[i] * dt);
      P.vx[i] *= d; P.vy[i] *= d;
      P.x[i] += P.vx[i] * dt; P.y[i] += P.vy[i] * dt;
      P.rot[i] += P.spin[i] * dt;
    }
    P.n = n;
  },

  /** Write all live particles into the batches (call between begin/end). */
  draw() {
    const A = this.add, B = this.alpha;
    for (let i = 0; i < P.n; i++) {
      const t = 1 - P.life[i] / P.max[i];
      const size = P.s0[i] + (P.s1[i] - P.s0[i]) * t;
      const batch = P.layer[i] ? B : A;
      const shape = P.shape[i];
      if (shape === SHAPE.RING) { const k = 1 - t; batch.add(P.x[i], P.y[i], P.z[i], size, P.r[i], P.g[i], P.b[i], P.a[i] * k * k, 0, 1, shape, P.extra[i]); continue; }
      let fade = t < 0.1 && P.layer[i] ? t * 10 : 1 - t; if (!P.layer[i]) fade = fade * fade * (3 - 2 * fade) * 1.0;
      if (P.stretch[i] > 0) {
        const sp = Math.hypot(P.vx[i], P.vy[i]);
        batch.add(P.x[i], P.y[i], P.z[i], size, P.r[i], P.g[i], P.b[i], P.a[i] * fade, Math.atan2(P.vy[i], P.vx[i]), 1 + sp * P.stretch[i], SHAPE.BOLT, 0);
      } else batch.add(P.x[i], P.y[i], P.z[i], size, P.r[i], P.g[i], P.b[i], P.a[i] * fade, P.rot[i], 1, shape, P.extra[i]);
    }
  },

  // ── recipes ────────────────────────────────────────────────────────────
  sparks(x, y, n, col = COL.spark, speed = 18, dir = null, spread = Math.PI, life = 0.35, size = 0.28) {
    n = Math.max(1, Math.round(n * this.scale));
    for (let i = 0; i < n; i++) {
      const a = dir == null ? Math.random() * 6.283 : dir + (Math.random() - 0.5) * 2 * spread;
      const s = speed * (0.35 + Math.random() * 0.9);
      this.p(x, y, { vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * (0.5 + Math.random()), s0: size * (0.6 + Math.random() * 0.8), s1: 0.02, col, drag: 3.2, stretch: 0.07 });
    }
  },
  puff(x, y, n, col = COL.smoke, speed = 3, size = 1.2, life = 0.9, a = 0.5) {
    n = Math.max(1, Math.round(n * this.scale));
    for (let i = 0; i < n; i++) {
      const an = Math.random() * 6.283, s = speed * Math.random();
      this.p(x + Math.cos(an) * 0.3, y + Math.sin(an) * 0.3, { vx: Math.cos(an) * s, vy: Math.sin(an) * s, life: life * (0.6 + Math.random() * 0.8), s0: size * 0.5, s1: size * (1.4 + Math.random()), col, a, drag: 1.6, shape: SHAPE.SMOKE, layer: 1, z: 0.4 });
    }
  },
  ring(x, y, size, col = COL.white, life = 0.4, thick = 0.12, a = 1) {
    this.p(x, y, { life, s0: size * 0.15, s1: size * 2, col, a, shape: SHAPE.RING, extra: thick, drag: 0 });
  },
  flashDot(x, y, size, col = COL.white, life = 0.12, a = 1) { this.p(x, y, { life, s0: size, s1: size * 0.4, col, a, drag: 0, z: 0.8 }); },
  flare(x, y, size, col = COL.white, life = 0.2) { this.p(x, y, { life, s0: size, s1: size * 1.6, col, a: 1, drag: 0, shape: SHAPE.FLARE, z: 0.9 }); },
  debris(x, y, n, speed = 10, col = [0.25, 0.22, 0.2]) {
    n = Math.round(n * this.scale);
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = speed * (0.3 + Math.random()); this.p(x, y, { vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.8 + Math.random() * 1.2, s0: 0.12 + Math.random() * 0.22, s1: 0.05, col, a: 1, drag: 0.8, shape: SHAPE.CHUNK, layer: 1, spin: (Math.random() - 0.5) * 14, rot: Math.random() * 6 }); }
  },
  muzzle(x, y, ang, col = COL.amber, size = 1) {
    this.p(x, y, { life: 0.06, s0: 1.5 * size, s1: 0.6 * size, col, a: 0.9, drag: 0, shape: SHAPE.FLARE, rot: ang, z: 0.9 });
    this.sparks(x, y, 3, col, 16 * size, ang, 0.35, 0.14, 0.2);
  },
  hit(x, y, ang, col = COL.spark, big = false) {
    this.sparks(x, y, big ? 9 : 4, col, big ? 22 : 14, ang, 0.9, 0.22, 0.22);
    this.flashDot(x, y, big ? 1.6 : 0.9, col, 0.08, 0.8);
  },
  shieldHit(x, y, r, ang, col = COL.cyan) {
    this.p(x, y, { life: 0.22, s0: r * 2.5, s1: r * 2.9, col, a: 0.55, shape: SHAPE.RING, extra: 0.1, drag: 0 });
    this.sparks(x + Math.cos(ang) * r, y + Math.sin(ang) * r, 5, col, 10, ang, 1.2, 0.2, 0.2);
  },
  /** Scaled explosion. scale ≈ 1 small drone, 2.5 gunship, 6+ boss chunk. */
  explosion(x, y, scale = 1, col = COL.fire, opts = {}) {
    const s = scale;
    // flash budget: the first blast of a chain is bright, the rest pile on sparks instead of white — your ship stays visible
    const fk = 1 / (1 + this.flashLoad * 0.9); this.flashLoad += 0.5 + s * 0.25;
    this.flashDot(x, y, 3.0 * s, COL.white, 0.09, Math.min(1, 0.55 + 0.1 / s) * fk);
    this.flashDot(x, y, 5.5 * s, col, 0.26, 0.42 * fk);
    this.ring(x, y, 4.5 * s, col, 0.38 + s * 0.04, 0.1, 0.9);
    this.sparks(x, y, 10 + 9 * s, COL.spark, 16 + 9 * s, null, Math.PI, 0.5 + 0.08 * s, 0.3);
    this.sparks(x, y, 6 + 5 * s, col, 9 + 4 * s, null, Math.PI, 0.9, 0.42);
    // fireball: a rolling body of colour behind the flash, kept under the bloom threshold so it reads as fire, not white
    const nf = Math.round((3 + 2 * s) * this.scale);
    for (let i = 0; i < nf; i++) { const a = Math.random() * 6.283, d = Math.random() * 1.1 * s, sp = 1.5 + Math.random() * 3 * s; this.p(x + Math.cos(a) * d, y + Math.sin(a) * d, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.36 + Math.random() * 0.3 + 0.05 * s, s0: (0.9 + Math.random() * 0.8) * s, s1: (2.1 + Math.random() * 1.2) * s, col: i & 1 ? [col[0] * 0.4, col[1] * 0.3, col[2] * 0.3] : [1.5, 0.42, 0.07], a: 0.3 + 0.4 * fk, drag: 2.5 }); }
    // embers: slow, long-lived — the quiet after the bang
    const ne = Math.round((4 + 4 * s) * this.scale);
    for (let i = 0; i < ne; i++) { const a = Math.random() * 6.283, sp = (2 + Math.random() * 5) * Math.sqrt(s); this.p(x, y, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.1 + Math.random() * 1.6, s0: 0.22, s1: 0.04, col: COL.ember, drag: 0.9 }); }
    this.puff(x, y, 3 + 2 * s, COL.smoke, 2 + s, 1.6 * s, 1.2 + 0.2 * s, 0.55);
    this.debris(x, y, 4 + 3 * s, 7 + 3 * s, opts.debris);
    if (s >= 1.15 && this.flashLoad < 3.2) this.burst(x, y, Math.min(3, s * 0.7), col, 4 + s * 3.2);
    gfx.light(x, y, LIGHTCOL[opts.light || 'fire'], 240 * s, 0.34 + 0.07 * s, 3 + s);
    if (s >= 1.6) gfx.shock(x, y, Math.min(1.6, 0.3 * s), 0.11 * s, 0.5 + 0.05 * s);
    gfx.addShake(Math.min(0.9, 0.16 * s));
    if (s >= 2.2) { gfx.chroma(Math.min(1, 0.2 * s)); this.hitstop = Math.max(this.hitstop, Math.min(0.09, 0.02 * s)); }
    audio.sfx(s < 1.5 ? 'explode_s' : s < 4 ? 'explode_m' : 'explode_l', { vol: Math.min(1, 0.55 + s * 0.12), pitch: 1.1 - Math.min(0.3, s * 0.04) + Math.random() * 0.1 });
  },
  nova(x, y, radius, col = COL.orange, power = 1) {
    this.flashDot(x, y, radius * 0.6, COL.white, 0.09, 0.3); // a pulse, not a white-out: the ship and its targets stay readable
    this.ring(x, y, radius * 1.05, col, 0.45, 0.16, 0.8);
    this.ring(x, y, radius * 0.7, COL.white, 0.3, 0.06, 0.8);
    const n = Math.round(46 * this.scale * Math.min(2, power));
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + Math.random() * 0.1, sp = radius * (2.4 + Math.random() * 1.2); this.p(x, y, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.3 + Math.random() * 0.25, s0: 0.5, s1: 0.05, col, drag: 2.6, stretch: 0.05 }); }
    this.puff(x, y, 8, [0.3, 0.3, 0.34], radius * 1.2, 2.2, 0.8, 0.3);
    this.burst(x, y, 1.2 + power, col, radius * 1.5);
    gfx.light(x, y, LIGHTCOL.orange, 520 * power, 0.45, 5);
    gfx.shock(x, y, 1.1 * Math.min(1.5, power), radius / 46, 0.5);
    gfx.addShake(0.45 * Math.min(1.5, power)); gfx.chroma(0.5);
  },
  engine(x, y, ang, speed, col = COL.teal, size = 1) {
    // called per sim-frame per engine; emits a short-lived streak
    const a = ang + Math.PI + (Math.random() - 0.5) * 0.2, s = 8 + speed * 0.25;
    this.p(x, y, { vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.2 + Math.random() * 0.12, s0: 0.62 * size, s1: 0.06, col, a: 0.75, drag: 1.5, z: 0.2, stretch: 0.11 });
  },
  warpIn(x, y, r, col = COL.magenta) {
    this.ring(x, y, r * 2.2, col, 0.5, 0.08, 1);
    this.flare(x, y, r * 5, col, 0.25);
    this.sparks(x, y, 14, col, 20, null, Math.PI, 0.4, 0.3);
    gfx.light(x, y, LIGHTCOL.magenta, 50, 0.3);
  },
  textPop: null, // set by HUD: fn(x, y, text, cls)
};
