// Wild-area props: rocks & seabed litter, plants & coral, shipwreck graveyard set-dressing.
// All static / looping props (dirs 1, anim 'idle'). Everything is deterministic (seeded RNG, no Math.random).
import { Scene, mat, mTrans, mRotX, mRotY, mRotZ, mMul, mApply, mIdent, mInvRigid, type Mat, type M34 } from './sdf';
import { prop } from './registry';

// ───────────────────────────── small maths helpers ─────────────────────────────
type V3 = [number, number, number];
const PI = Math.PI, TAU = Math.PI * 2;
const CAML = Math.hypot(1, 1, 0.8);
const CAM: V3 = [1 / CAML, 1 / CAML, 0.8 / CAML];         // unit vector toward the camera
const SCR: V3 = [Math.SQRT1_2, -Math.SQRT1_2, 0];          // screen-right in world space
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const norm = (v: V3): V3 => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

/** mulberry32 — deterministic RNG. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function h3(i: number, j: number, k: number) {
  let n = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1440662683)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
const h1 = (i: number) => h3(i, 17, 91);
/** 3D value noise 0..1 */
function vn(x: number, y: number, z: number) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let fx = x - xi, fy = y - yi, fz = z - zi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const a = lerp(lerp(h3(xi, yi, zi), h3(xi + 1, yi, zi), fx), lerp(h3(xi, yi + 1, zi), h3(xi + 1, yi + 1, zi), fx), fy);
  const b = lerp(lerp(h3(xi, yi, zi + 1), h3(xi + 1, yi, zi + 1), fx), lerp(h3(xi, yi + 1, zi + 1), h3(xi + 1, yi + 1, zi + 1), fx), fy);
  return lerp(a, b, fz);
}
const fr = (v: number) => v - Math.floor(v);
const RI = (n: string) => mat(n).ramp;
function rot3(R: () => number, tilt = 0.35) { return mMul(mRotZ(R() * PI), mMul(mRotX((R() - 0.5) * 2 * tilt), mRotY((R() - 0.5) * 2 * tilt))); }
/** orientation: local +x → azimuth az, pitched up by `up`, rolled about its own axis */
const aim = (az: number, up = 0, roll = 0) => mMul(mRotZ(az), mMul(mRotY(-up), mRotX(roll)));

// ───────────────────────────── Body: a mirror of one smooth group, so we can query its surface ─────────────────────────────
interface BPrim { t: number; L: M34; inv: M34; a: number; b: number; c: number; d: number; carve: boolean; m?: Mat }
class Body {
  ps: BPrim[] = [];
  constructor(public k = 0.08, public M: M34 = mIdent(), public ground = true) {}
  private add(t: number, L: M34, a: number, b: number, c: number, d: number, carve: boolean, m?: Mat) {
    this.ps.push({ t, L, inv: mInvRigid(mMul(this.M, L)), a, b, c, d, carve, m }); return this;
  }
  box(x: number, y: number, z: number, hx: number, hy: number, hz: number, round = 0.06, rot?: M34, m?: Mat) { return this.add(0, rot ? mMul(mTrans(x, y, z), rot) : mTrans(x, y, z), hx, hy, hz, Math.min(round, hx, hy, hz), false, m); }
  ell(x: number, y: number, z: number, rx: number, ry: number, rz: number, rot?: M34, m?: Mat) { return this.add(1, rot ? mMul(mTrans(x, y, z), rot) : mTrans(x, y, z), rx, ry, rz, 0, false, m); }
  cBox(x: number, y: number, z: number, hx: number, hy: number, hz: number, rot?: M34, m?: Mat) { return this.add(0, rot ? mMul(mTrans(x, y, z), rot) : mTrans(x, y, z), hx, hy, hz, 0, true, m); }
  cEll(x: number, y: number, z: number, rx: number, ry: number, rz: number, rot?: M34, m?: Mat) { return this.add(1, rot ? mMul(mTrans(x, y, z), rot) : mTrans(x, y, z), rx, ry, rz, 0, true, m); }
  private pd(p: BPrim, x: number, y: number, z: number) {
    const m = p.inv;
    const lx = m[0] * x + m[1] * y + m[2] * z + m[3], ly = m[4] * x + m[5] * y + m[6] * z + m[7], lz = m[8] * x + m[9] * y + m[10] * z + m[11];
    if (p.t === 0) {
      const r = p.d, qx = Math.abs(lx) - p.a + r, qy = Math.abs(ly) - p.b + r, qz = Math.abs(lz) - p.c + r;
      const ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0);
      return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, qy, qz), 0) - r;
    }
    const ax = lx / p.a, ay = ly / p.b, az = lz / p.c, k0 = Math.sqrt(ax * ax + ay * ay + az * az);
    if (k0 < 1e-6) return -Math.min(p.a, p.b, p.c);
    const bx = ax / p.a, by = ay / p.b, bz = az / p.c;
    return k0 * (k0 - 1) / Math.sqrt(bx * bx + by * by + bz * bz);
  }
  dist(x: number, y: number, z: number) {
    let d = 1e9; const k = this.k;
    for (const p of this.ps) {
      if (p.carve) continue;
      const pd = this.pd(p, x, y, z);
      if (k > 0 && d < 1e8) { const h = Math.max(k - Math.abs(d - pd), 0) / k; d = Math.min(d, pd) - h * h * k * 0.25; } else d = Math.min(d, pd);
    }
    for (const p of this.ps) if (p.carve) d = Math.max(d, -this.pd(p, x, y, z));
    return this.ground ? Math.max(d, -z) : d;
  }
  normal(p: V3): V3 {
    const e = 0.01, [x, y, z] = p;
    return norm([this.dist(x + e, y, z) - this.dist(x - e, y, z), this.dist(x, y + e, z) - this.dist(x, y - e, z), this.dist(x, y, z + e) - this.dist(x, y, z - e)]);
  }
  /** First surface point seen by the camera along the view ray through q. */
  hit(q: V3): V3 | null {
    let t = 9;
    for (let i = 0; i < 160 && t > -9; i++) {
      const x = q[0] + CAM[0] * t, y = q[1] + CAM[1] * t, z = q[2] + CAM[2] * t;
      const d = this.dist(x, y, z);
      if (d < 0.004) return [x, y, z];
      t -= Math.max(d * 0.8, 0.004);
    }
    return null;
  }
  emit(s: Scene, m: Mat) {
    s.push(this.M); s.group(this.k);
    for (const pass of [false, true]) for (const p of this.ps) {
      if (p.carve !== pass) continue;
      s.push(p.L); const pm = p.m ?? m;
      if (p.t === 0) { if (p.carve) s.carveBox(0, 0, 0, p.a, p.b, p.c, pm); else s.box(0, 0, 0, p.a, p.b, p.c, pm, p.d); }
      else { if (p.carve) s.carveEllipsoid(0, 0, 0, p.a, p.b, p.c, pm); else s.ellipsoid(0, 0, 0, p.a, p.b, p.c, pm); }
      s.pop();
    }
    s.pop();
    if (this.ground) s.carveBox(0, 0, -6, 40, 40, 6, m);
    s.endGroup();
  }
}
/** Cut everything in the CURRENT group below the sand (call before endGroup). */
function bury(s: Scene, m: Mat) { s.carveBox(0, 0, -6, 40, 40, 6, m); }

type Box6 = [number, number, number, number, number, number]; // x0,x1,y0,y1,z0,z1
interface Hit { p: V3; n: V3 }
/** n camera-visible surface points of a body, sampled by shooting view rays through random points of a box. */
function surf(b: Body, R: () => number, n: number, bx: Box6, ok?: (p: V3, n: V3) => boolean): Hit[] {
  const out: Hit[] = [];
  for (let i = 0; i < n * 14 && out.length < n; i++) {
    const p = b.hit([lerp(bx[0], bx[1], R()), lerp(bx[2], bx[3], R()), lerp(bx[4], bx[5], R())]);
    if (!p || p[2] < 0.05) continue;
    const nr = b.normal(p);
    if (ok && !ok(p, nr)) continue;
    out.push({ p, n: nr });
  }
  return out;
}

const boneM = mat('bone'), boneD = mat('bone', { bias: -1 }), boneL = mat('bone', { bias: 0.6 });
/** Clusters of little bone-white barnacle domes on the visible surface of a body. */
function barnacles(s: Scene, b: Body, R: () => number, clusters: number, bx: Box6, size = 1, per = 5, ok?: (p: V3, n: V3) => boolean) {
  for (const c of surf(b, R, clusters, bx, ok)) {
    const k = 2 + Math.floor(R() * per);
    for (let j = 0; j < k; j++) {
      const p = j === 0 ? c.p : b.hit([c.p[0] + (R() - 0.5) * 0.26 * size, c.p[1] + (R() - 0.5) * 0.26 * size, c.p[2] + (R() - 0.5) * 0.2 * size]);
      if (!p || p[2] < 0.04) continue;
      s.sphere(p[0], p[1], p[2], (0.032 + R() * 0.03) * size, R() < 0.3 ? boneD : boneM);
    }
  }
}
/** Tapered chain of round cones through points. */
function chain(s: Scene, pts: V3[], r0: number, r1: number, m: Mat) {
  const n = pts.length - 1;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[i + 1];
    s.roundCone(a[0], a[1], a[2], b[0], b[1], b[2], lerp(r0, r1, i / n), lerp(r0, r1, (i + 1) / n), m);
  }
}
const kelpM = mat('kelp', { bias: 0.6 }), kelpD = mat('kelp', { bias: -0.2 }), grassM = mat('seagrass', { bias: 0.3 }), grassL = mat('seagrass', { bias: 1, spec: 1 });
/** A strand of weed that starts at a surface point and drapes downhill over the body, hanging free past overhangs. */
function drape(s: Scene, b: Body, R: () => number, start: V3, len: number, m: Mat, r0 = 0.05, pref?: V3) {
  let p: V3 = [start[0], start[1], start[2]];
  const hd = norm(pref ?? [0.2 + R(), 0.2 + R(), 0]);
  const pts: V3[] = []; const step = 0.1; let free = false;
  const wob = R() * TAU;
  for (let i = 0; i <= Math.ceil(len / step); i++) {
    if (free) {
      pts.push([p[0], p[1], p[2]]);
      p = [p[0] + Math.sin(wob + i * 1.3) * 0.02, p[1] + Math.cos(wob + i * 1.1) * 0.02, p[2] - step];
      if (p[2] < 0.03) break; continue;
    }
    const n = b.normal(p);
    pts.push([p[0] + n[0] * 0.02, p[1] + n[1] * 0.02, p[2] + n[2] * 0.02]);
    const g: V3 = [n[0] * n[2], n[1] * n[2], n[2] * n[2] - 1];
    const w = Math.sin(wob + i * 0.9) * 0.25;
    const dir = norm([g[0] + hd[0] * 0.5 * Math.max(0, n[2]) + SCR[0] * w, g[1] + hd[1] * 0.5 * Math.max(0, n[2]) + SCR[1] * w, g[2] - 0.05]);
    let q: V3 = [p[0] + dir[0] * step, p[1] + dir[1] * step, p[2] + dir[2] * step];
    for (let it = 0; it < 3; it++) { const d = b.dist(q[0], q[1], q[2]); const nn = b.normal(q); q = [q[0] - nn[0] * d, q[1] - nn[1] * d, q[2] - nn[2] * d]; }
    if (Math.abs(b.dist(q[0], q[1], q[2])) > 0.03 || Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) > step * 2.2) { free = true; p = [p[0] + dir[0] * step * 0.6, p[1] + dir[1] * step * 0.6, p[2] - step * 0.5]; if (p[2] < 0.03) break; continue; }
    if (q[2] < 0.04) break;
    p = q;
  }
  if (pts.length > 1) chain(s, pts, r0, r0 * 0.45, m);
}
/** Weed hanging free from a point. */
function hang(s: Scene, R: () => number, x: number, y: number, z: number, len: number, m: Mat, r0 = 0.045) {
  const pts: V3[] = []; const ph = R() * TAU; const n = Math.max(3, Math.ceil(len / 0.12)); const amp = 0.05 + R() * 0.05;
  for (let i = 0; i <= n; i++) { const t = i / n, zz = z - len * t; if (zz < 0.02) break; const w = Math.sin(ph + t * (3 + len * 2.5)) * amp * Math.sqrt(t); pts.push([x + SCR[0] * w + 0.02 * Math.cos(ph + i), y + SCR[1] * w, zz]); }
  if (pts.length > 1) chain(s, pts, r0, r0 * 0.3, m);
}
/** A few weed strands draped from random high points of a body. */
function weeds(s: Scene, b: Body, R: () => number, n: number, bx: Box6, len: [number, number], r0 = 0.05) {
  for (const h of surf(b, R, n, bx, (p, nr) => nr[2] > 0.25)) drape(s, b, R, h.p, lerp(len[0], len[1], R()), R() < 0.35 ? grassM : R() < 0.5 ? kelpD : kelpM, r0 * (0.8 + R() * 0.4));
}

/** prop wrapper: w = cell width (anchor centred), up/down = px above/below the anchor row. */
function P(name: string, w: number, up: number, down: number, build: (s: Scene, f: number, n: number) => void, o: { frames?: number; fps?: number; shadow?: number } = {}) {
  // CELL holds measured tight cells [cw, ax, up, down] (all frames, 3 px margin); the inline numbers are generous authoring cells.
  // After changing a model's silhouette, delete its CELL entry (or re-measure) so it cannot clip.
  const c = process.env.WILD_LOOSE ? undefined : CELL[name];
  if (c) prop(name, c[0], c[2] + c[3], build, { ax: c[1], ay: c[2], frames: o.frames, fps: o.fps, shadow: o.shadow ?? 0 });
  else prop(name, w + 24, up + down + 24, build, { ay: up + 12, frames: o.frames, fps: o.fps, shadow: o.shadow ?? 0 });
}
const CELL: Record<string, [number, number, number, number]> = {
  rock_s1: [28, 14, 12, 8],
  rock_s2: [26, 15, 17, 9],
  rock_s3: [29, 14, 12, 10],
  rock_m1: [40, 19, 30, 12],
  rock_m2: [54, 27, 27, 13],
  rock_m3: [40, 23, 37, 12],
  rock_l1: [67, 33, 54, 20],
  rock_l2: [85, 42, 67, 24],
  stack1: [73, 40, 120, 22],
  stack2: [75, 42, 109, 22],
  tidepool: [50, 24, 19, 14],
  shell1: [18, 10, 10, 5],
  shell2: [18, 9, 10, 7],
  shell3: [15, 7, 9, 6],
  starfish1: [24, 12, 8, 7],
  starfish2: [22, 11, 8, 8],
  driftwood1: [51, 27, 20, 4],
  driftwood2: [51, 23, 23, 7],
  ribs1: [83, 42, 49, 25],
  ribs2: [81, 40, 52, 22],
  whale_skull: [64, 29, 23, 17],
  coral_a: [43, 22, 28, 8],
  coral_b: [40, 20, 33, 6],
  coral_c: [38, 22, 18, 14],
  coral_d: [33, 17, 29, 10],
  coral_e: [37, 20, 40, 7],
  kelp1: [63, 34, 75, 9],
  kelp2: [72, 33, 90, 7],
  kelp3: [71, 32, 65, 12],
  seagrass1: [26, 12, 19, 6],
  seagrass2: [27, 12, 18, 8],
  anemone_d1: [28, 14, 18, 7],
  anemone_d2: [25, 13, 15, 8],
  glowcap1: [26, 13, 20, 7],
  glowcap2: [29, 14, 12, 9],
  crate1: [34, 17, 24, 11],
  crate2: [31, 15, 18, 12],
  crate_open: [40, 23, 24, 13],
  barrel: [24, 12, 24, 7],
  barrel_oil: [26, 14, 24, 11],
  chest: [30, 15, 20, 10],
  chest_open: [35, 15, 27, 10],
  cannon: [42, 21, 24, 15],
  anchor_prop: [44, 21, 37, 14],
  ship_wheel: [40, 20, 31, 10],
  net_pile: [43, 24, 31, 13],
  lantern_wreck: [22, 12, 39, 8],
  mast_fallen: [125, 59, 33, 31],
  mast_stump: [44, 24, 70, 19],
  figurehead: [33, 13, 43, 10],
  rowboat: [67, 35, 20, 22],
  divesuit: [50, 21, 32, 14],
  bloom_pod1: [31, 15, 21, 11],
  bloom_pod2: [43, 21, 29, 13],
  vent: [44, 23, 45, 14],
  bones1: [53, 28, 16, 11],
  bones2: [49, 27, 25, 15],
  hull_mid1: [143, 74, 83, 37],
  hull_mid2: [158, 77, 76, 28],
  hull_bow: [146, 63, 70, 20],
  hull_stern: [112, 56, 78, 39],
};

// ───────────────────────────── materials & patterns ─────────────────────────────
const R_slate = RI('slate'), R_stoneWarm = RI('stoneWarm'), R_stone = RI('stone'), R_kelp = RI('kelp'), R_feather = RI('feather'), R_woodWet = RI('woodWet'),
  R_rust = RI('rust'), R_ink = RI('ink'), R_oilRed = RI('oilRed'), R_glass = RI('glass'), R_wood = RI('wood'), R_seagrass = RI('seagrass'), R_brass = RI('brass'), R_bone = RI('bone'), R_iron = RI('iron');

/** mottled rock: low-frequency blotches, a few dark cracks, darker wet foot. */
const rockPat = (f = 3.0, amp = 1.1, wet = 0.16, algae = 0) => (_lx: number, _ly: number, _lz: number, wx: number, wy: number, wz: number) => {
  const n = vn(wx * f + 3.7, wy * f + 1.3, wz * f * 1.5);
  let b = (n - 0.5) * amp;
  const c = vn(wx * 1.7 + 11.2, wy * 1.7 + 5.1, wz * 2.4 + 2.3);
  if (Math.abs(c - 0.5) < 0.02) b -= 1.3;
  if (wz < wet + n * 0.12) b -= 0.9;
  if (algae && wz < algae && vn(wx * 2.2 + 40, wy * 2.2, wz * 2.2) > 0.6) return { ramp: R_kelp, bias: b + 1.2 };
  return b;
};
const stoneM = mat('stone', { dither: 0.8, bias: -0.3, pat: rockPat() });
const stoneAlg = mat('stone', { dither: 0.8, bias: -0.3, pat: rockPat(3, 1.1, 0.16, 0.9) });
const warmM = mat('stoneWarm', { dither: 0.8, bias: -0.3, pat: rockPat(3.4, 1.0) });
const slateM = mat('slate', { dither: 0.8, bias: 0.6, pat: rockPat(2.6, 1.2, 0.1) });
const slateWet = mat('slate', { dither: 0.6, bias: 0.8, spec: 1.2, pat: rockPat(3.5, 0.9, 0) });
const slateL = mat('stone', { dither: 0.8, bias: -1.0, pat: rockPat(2.6, 1.2, 0.2, 0.8) });
const pebA = mat('stone', { dither: 0.5 }), pebB = mat('stoneWarm', { dither: 0.5 }), pebC = mat('slate', { dither: 0.5, bias: 1 }), pebD = mat('bone', { dither: 0.5, bias: -1 });

/** boulder made of smooth-blended, randomly tilted rounded slabs → faceted rather than blobby */
function boulder(seed: number, w: number, d: number, h: number, o: { n?: number; k?: number; round?: number; tilt?: number; spread?: number } = {}) {
  const R = rng(seed); const n = o.n ?? 4; const b = new Body(o.k ?? 0.1); const rd = o.round ?? 0.08; const sp = o.spread ?? 1;
  b.box((R() - 0.5) * 0.1 * w, (R() - 0.5) * 0.1 * d, h * 0.42, w * 0.31, d * 0.31, h * 0.56, rd, rot3(R, o.tilt ?? 0.3));
  for (let i = 0; i < n; i++) {
    const a = (i + R() * 0.7) / n * TAU, rr = (0.19 + R() * 0.13) * sp, hh = h * (0.3 + R() * 0.45), sz = 0.19 + R() * 0.13;
    b.box(Math.cos(a) * rr * w, Math.sin(a) * rr * d, hh * 0.4, w * sz, d * sz * (0.7 + R() * 0.5), hh * 0.62, rd, rot3(R, 0.42));
  }
  return b;
}

// ───────────────────────────── ROCKS ─────────────────────────────
function pebbles(s: Scene, seed: number, list: [number, number, number, number, number, Mat][]) {
  const R = rng(seed);
  for (const [x, y, rx, ry, h, m] of list) {
    const b = new Body(0.05);
    b.box(x, y, h * 0.3, rx, ry, h * 0.7, Math.min(rx, ry, h * 0.7) * 0.7, rot3(R, 0.3));
    if (rx > 0.14) b.box(x + (R() - 0.5) * rx, y + (R() - 0.5) * ry, h * 0.2, rx * 0.7, ry * 0.7, h * 0.6, 0.05, rot3(R, 0.5));
    b.emit(s, m);
  }
}
P('rock_s1', 34, 16, 14, (s) => {
  pebbles(s, 3, [[-0.16, -0.1, 0.2, 0.16, 0.26, pebA], [0.2, 0.05, 0.13, 0.11, 0.16, pebB], [-0.02, 0.24, 0.1, 0.08, 0.11, pebC], [0.3, -0.2, 0.07, 0.06, 0.08, pebA], [-0.34, 0.16, 0.06, 0.06, 0.07, pebD]]);
});
P('rock_s2', 36, 22, 14, (s) => {
  const R = rng(21);
  const b = boulder(7, 0.62, 0.52, 0.5, { n: 3, k: 0.06, round: 0.05 }); b.emit(s, stoneM);
  barnacles(s, b, R, 1, [-0.2, 0.3, -0.2, 0.3, 0.1, 0.4], 0.8, 3);
  pebbles(s, 5, [[0.34, 0.2, 0.08, 0.07, 0.09, pebB], [-0.36, 0.22, 0.07, 0.06, 0.08, pebC]]);
});
P('rock_s3', 38, 20, 14, (s) => {
  // flat shale slabs, one leaning on another
  const b = new Body(0.03);
  b.box(-0.08, -0.05, 0.07, 0.3, 0.22, 0.07, 0.03, mRotZ(0.4));
  b.box(0.1, 0.02, 0.2, 0.22, 0.17, 0.05, 0.03, mMul(mRotZ(-0.3), mRotY(0.38)));
  b.box(-0.2, 0.22, 0.06, 0.12, 0.1, 0.06, 0.04, mRotZ(1.1));
  b.emit(s, slateM);
  pebbles(s, 9, [[0.33, 0.24, 0.08, 0.06, 0.08, pebA], [0.3, -0.25, 0.06, 0.05, 0.06, pebB]]);
});

function rockProp(name: string, w: number, up: number, down: number, seed: number, dims: [number, number, number], m: Mat, o: { n?: number; k?: number; round?: number; tilt?: number; spread?: number; barn?: number; weed?: number; weedLen?: [number, number]; extra?: (s: Scene, b: Body, R: () => number) => void; pre?: (b: Body, R: () => number) => void }) {
  P(name, w, up, down, (s) => {
    const R = rng(seed * 31 + 5);
    const b = boulder(seed, dims[0], dims[1], dims[2], o);
    o.pre?.(b, R);
    b.emit(s, m);
    const hw = dims[0] * 0.6, hd = dims[1] * 0.6;
    if (o.barn) barnacles(s, b, R, o.barn, [-hw, hw, -hd, hd, 0.08, dims[2] * 0.75], 1, 5);
    if (o.weed) weeds(s, b, R, o.weed, [-hw * 0.7, hw * 0.7, -hd * 0.7, hd * 0.7, dims[2] * 0.5, dims[2] * 1.1], o.weedLen ?? [0.5, 0.9]);
    o.extra?.(s, b, R);
  });
}
rockProp('rock_m1', 52, 34, 22, 11, [1.35, 1.15, 1.0], stoneM, { barn: 3, weed: 2 });
rockProp('rock_m2', 60, 30, 24, 23, [1.75, 1.3, 0.7], warmM, { n: 5, barn: 4, weed: 1, tilt: 0.2, spread: 1.15 });
rockProp('rock_m3', 48, 42, 20, 37, [1.15, 1.0, 1.5], stoneAlg, { n: 3, barn: 2, weed: 2, tilt: 0.38, weedLen: [0.6, 1.1] });
rockProp('rock_l1', 96, 60, 40, 41, [2.9, 2.3, 2.0], stoneAlg, { n: 6, k: 0.16, round: 0.12, barn: 9, weed: 6, weedLen: [0.9, 1.7] });
rockProp('rock_l2', 108, 70, 42, 58, [3.4, 2.2, 1.2], slateL, {
  n: 6, k: 0.14, round: 0.1, barn: 10, weed: 5, weedLen: [0.8, 1.5], spread: 1.1,
  pre: (b) => { b.box(-0.9, -0.1, 1.2, 0.6, 0.5, 1.2, 0.12, mMul(mRotZ(0.5), mRotY(-0.2))); b.box(-0.2, -0.5, 1.5, 0.45, 0.4, 0.8, 0.1, mMul(mRotZ(1.0), mRotX(0.3))); b.box(1.15, -0.2, 0.5, 0.5, 0.6, 0.55, 0.1, mMul(mRotZ(-0.2), mRotX(0.3))); },
});

// sea stacks: layered pillars
const strataPat = (tide: number, top: number) => (_lx: number, _ly: number, _lz: number, wx: number, wy: number, wz: number) => {
  const warp = vn(wx * 1.1 + 5, wy * 1.1, 0.5) * 0.5 + (wx - wy) * 0.07;
  const zz = (wz + warp) * 2.3 + vn(wx * 0.7, wy * 0.7, wz * 0.9) * 0.8; const band = Math.floor(zz), f = zz - band;
  let b = (h1(band) - 0.5) * 1.5 + (vn(wx * 4, wy * 4, wz * 7) - 0.5) * 0.7;
  if (f < 0.13) b -= 1.0;
  if (wz < tide + vn(wx * 2, wy * 2, 3) * 0.5) b -= 0.7;                    // wet below the tide line
  if (wz < 0.2) b -= 0.6;
  if (wz > top - 0.75 * vn(wx * 3 + 9, wy * 3, wz * 1.5) - 0.05 && vn(wx * 5, wy * 5, wz * 1.2) > 0.5) return { ramp: R_feather, bias: b * 0.3 - 0.4 }; // guano
  return h1(band + 77) > 0.62 ? { ramp: R_stoneWarm, bias: b } : b;
};
function stack(name: string, seed: number, H: number, w: number, prof: number[], cw: number, lean: [number, number]) {
  const m = mat('stone', { dither: 0.9, bias: -0.3, pat: strataPat(H * 0.42, H) });
  P(name, cw, Math.round(H * 20 + w * 9 + 8), Math.round(w * 14 + 6), (s) => {
    const R = rng(seed); const b = new Body(0.14);
    const N = prof.length;
    for (let i = 0; i < N; i++) {
      const z0 = H * i / N, z1 = H * (i + 1) / N, r = w * 0.5 * prof[i];
      const t = (i + 0.5) / N;
      const ox = lean[0] * t * t + (R() - 0.5) * 0.2, oy = lean[1] * t * t + (R() - 0.5) * 0.2, zc = (z0 + z1) / 2, hz = (z1 - z0) * 0.6;
      b.box(ox, oy, zc, r * (0.84 + R() * 0.2), r * (0.84 + R() * 0.2), hz, r * 0.55, mMul(mRotZ(R() * PI), mMul(mRotX((R() - 0.5) * 0.2), mRotY((R() - 0.5) * 0.2))));
      if (i % 2 === 0) { const a = R() * TAU; b.box(ox + Math.cos(a) * r * 0.45, oy + Math.sin(a) * r * 0.45, zc + (R() - 0.5) * hz, r * 0.55, r * 0.5, hz * 0.7, 0.08, rot3(R, 0.3)); }
    }
    b.emit(s, m);
    // talus at the foot
    const tal = new Body(0.06);
    tal.box(w * 0.5, w * 0.36, 0.16, 0.3, 0.24, 0.24, 0.08, rot3(R, 0.4));
    tal.box(-w * 0.42, w * 0.5, 0.12, 0.24, 0.2, 0.18, 0.08, rot3(R, 0.4));
    tal.box(w * 0.62, -w * 0.1, 0.1, 0.18, 0.16, 0.15, 0.07, rot3(R, 0.4));
    tal.emit(s, stoneM);
    barnacles(s, b, R, 12, [-w * 0.7, w * 0.7, -w * 0.7, w * 0.7, 0.1, H * 0.36], 1, 5);
    weeds(s, b, R, 5, [-w * 0.6, w * 0.6, -w * 0.6, w * 0.6, H * 0.12, H * 0.4], [0.7, 1.4]);
  });
}
stack('stack1', 101, 5.6, 2.0, [1.0, 0.92, 0.74, 0.62, 0.66, 0.8, 0.86, 0.7, 0.62, 0.5, 0.34], 84, [0.25, -0.15]);
stack('stack2', 202, 5.0, 2.1, [1.0, 0.8, 0.6, 0.52, 0.7, 0.9, 0.95, 0.72, 0.42], 88, [-0.3, 0.2]);

// tide pool
const tpA = mat('slate', { dither: 0.5, bias: 1.5, spec: 1 }), tpB = mat('stone', { dither: 0.5, bias: -1, spec: 1 }), tpC = mat('slate', { dither: 0.5, bias: 0.2, spec: 1.5 });
const poolM = mat('glass', {
  spec: 0, pat: (_lx, _ly, _lz, wx, wy) => {
    const r = Math.hypot(wx, wy * 1.1); let b = -2.4;
    if (r > 0.5) b -= 0.8;
    const g = wx - wy * 0.5;
    if (Math.abs(g + 0.12) < 0.035 && Math.abs(wx + wy) < 0.5) b += 2.6;       // glint
    else if (Math.abs(g - 0.1) < 0.025 && wx + wy > -0.1 && wx + wy < 0.45) b += 1.8;
    else if (vn(wx * 7, wy * 7, 1) > 0.72) b += 1;
    return b;
  },
});
const starO = mat('coralOrange', { pat: (_x, _y, _z, wx, wy) => (vn(wx * 26, wy * 26, 2) > 0.62 ? 1 : 0) });
const starP = mat('coralPurple', { bias: 0.4, pat: (_x, _y, _z, wx, wy) => (vn(wx * 26, wy * 26, 5) > 0.6 ? 1.2 : 0) });
function starfish(s: Scene, x: number, y: number, z: number, R0: number, m: Mat, a0: number, seed: number, th = 0.055) {
  const R = rng(seed);
  s.group(0.025);
  s.ellipsoid(x, y, z + th * 0.6, R0 * 0.24, R0 * 0.24, th, m);
  for (let i = 0; i < 5; i++) {
    const a = a0 + i * TAU / 5 + (R() - 0.5) * 0.3, L = R0 * (1.0 + R() * 0.3), bend = (R() - 0.5) * 0.7;
    const mx = x + Math.cos(a) * L * 0.55, my = y + Math.sin(a) * L * 0.55;
    const ex = mx + Math.cos(a + bend) * L * 0.45, ey = my + Math.sin(a + bend) * L * 0.45;
    s.roundCone(x, y, z + th * 0.6, mx, my, z + th * 0.5, R0 * 0.17, R0 * 0.11, m);
    s.roundCone(mx, my, z + th * 0.5, ex, ey, z + th * 0.35, R0 * 0.11, R0 * 0.04, m);
  }
  s.endGroup();
}
P('tidepool', 60, 22, 26, (s) => {
  const R = rng(77);
  s.ellipsoid(0, 0, 0.0, 0.74, 0.7, 0.04, poolM);
  const N = 13;
  for (let i = 0; i < N; i++) {
    const a = i / N * TAU + R() * 0.15, rr = 0.76 + (R() - 0.5) * 0.1;
    const sz = 0.11 + R() * 0.09, hh = 0.1 + R() * 0.2;
    const b = new Body(0.04);
    b.box(Math.cos(a) * rr, Math.sin(a) * rr * 0.94, hh * 0.3, sz, sz * (0.7 + R() * 0.4), hh * 0.8, 0.06, rot3(R, 0.3));
    b.emit(s, [slateWet, tpA, tpB, slateWet, tpC][i % 5]);
  }
  starfish(s, 0.2, 0.18, 0.03, 0.13, starO, 0.3, 4, 0.03);
  s.sphere(-0.25, 0.1, 0.03, 0.05, pebD);
  s.sphere(0.02, -0.3, 0.02, 0.04, pebB);
});

// shells
const conchM = mat('sail', { pat: (lx, ly, lz) => (fr(lz * 9 + Math.atan2(ly, lx) * 0.3) < 0.3 ? -1 : 0) });
const conchLip = mat('coralPink', { bias: 0.5, spec: 1 });
const scallopM = mat('shellRed', { bias: 0.8, pat: (lx, ly) => { const a = Math.atan2(ly, lx + 0.18); const r = Math.hypot(lx + 0.18, ly); return (fr(a * 2.6) < 0.36 ? -1.4 : 0.5) + (r > 0.3 ? 1 : 0); } });
const spiralM = mat('shellGold', { bias: 0.3, pat: (_x, _y, _z, wx, wy, wz) => (fr(wz * 13 + (wx - wy) * 3) < 0.4 ? -1.3 : 0.4) });
P('shell1', 26, 16, 10, (s) => {
  s.push(mRotZ(-0.5));
  s.group(0.03);
  s.roundCone(-0.1, 0, 0.11, 0.15, 0, 0.075, 0.11, 0.035, conchM);
  s.roundCone(-0.1, 0, 0.11, -0.21, 0, 0.12, 0.09, 0.03, conchM);
  s.sphere(-0.25, 0, 0.125, 0.03, conchM);
  for (let i = 0; i < 4; i++) { const a = -0.6 + i * 0.5; s.sphere(-0.1 + Math.sin(a) * 0.02, Math.cos(a + 1.2) * 0.1, 0.11 + Math.sin(a + 1.2) * 0.11, 0.03, conchM); }
  s.endGroup();
  s.ellipsoid(0.0, 0.095, 0.075, 0.14, 0.04, 0.06, conchLip, mRotZ(-0.15));
  s.pop();
});
P('shell2', 24, 14, 10, (s) => {
  s.push(mRotZ(0.8), mRotY(0.5));
  s.ellipsoid(0, 0, 0.09, 0.19, 0.19, 0.045, scallopM);
  s.box(-0.19, 0, 0.085, 0.035, 0.08, 0.025, mat('shellRed', { bias: -0.5 }), 0.01);
  s.pop();
});
P('shell3', 22, 18, 10, (s) => {
  s.push(mRotZ(0.3), mRotY(0.5));
  s.group(0.02);
  s.sphere(0, 0, 0.11, 0.125, spiralM);
  s.sphere(0.02, 0.015, 0.21, 0.09, spiralM);
  s.sphere(0.035, 0.025, 0.285, 0.06, spiralM);
  s.sphere(0.045, 0.03, 0.335, 0.035, spiralM);
  s.endGroup();
  s.ellipsoid(0.03, 0.1, 0.08, 0.065, 0.04, 0.055, mat('shellGold', { flat: 0 }));
  s.pop();
});
P('starfish1', 30, 12, 12, (s) => starfish(s, 0, 0, 0, 0.3, starO, 0.2, 12));
P('starfish2', 30, 12, 12, (s) => starfish(s, 0, 0, 0, 0.27, starP, 0.9, 31));

// driftwood
const driftM = mat('woodPale', { dither: 0.4, pat: (lx, ly, lz) => { const a = Math.atan2(ly, lx); return (vn(a * 2.5, lz * 1.2, 3) - 0.5) * 1.6 + (fr(a * 1.9 + lz * 0.3) < 0.14 ? -1 : 0); } });
const driftEnd = mat('woodPale', { bias: -1.4 });
P('driftwood1', 60, 22, 22, (s) => {
  s.group(0.04);
  chain(s, [[-1.0, 0.25, 0.08], [-0.5, 0.12, 0.1], [0.0, 0.0, 0.16], [0.45, -0.12, 0.3], [0.85, -0.3, 0.5]], 0.11, 0.055, driftM);
  chain(s, [[0.0, 0.0, 0.16], [0.3, 0.25, 0.3], [0.5, 0.42, 0.52], [0.52, 0.5, 0.72]], 0.07, 0.035, driftM);
  chain(s, [[-0.5, 0.12, 0.1], [-0.62, -0.2, 0.2], [-0.6, -0.42, 0.36]], 0.06, 0.035, driftM);
  chain(s, [[0.45, -0.12, 0.3], [0.62, 0.0, 0.5]], 0.045, 0.03, driftM);
  bury(s, driftM); s.endGroup();
  s.sphere(-1.07, 0.27, 0.085, 0.075, driftEnd);
});
P('driftwood2', 56, 30, 22, (s) => {
  // stump end of a trunk with a spray of roots
  s.push(mRotZ(2.5));
  s.group(0.05);
  chain(s, [[-0.9, 0, 0.14], [-0.2, 0.02, 0.17], [0.35, 0, 0.22]], 0.15, 0.17, driftM);
  const R = rng(5);
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU + R() * 0.4, l = 0.35 + R() * 0.3;
    const y = Math.cos(a), z = Math.sin(a);
    chain(s, [[0.35, y * 0.08, 0.22 + z * 0.08], [0.55 + R() * 0.1, y * l * 0.6, 0.22 + z * l * 0.6], [0.6 + R() * 0.25, y * l, 0.22 + z * l + 0.05]], 0.065, 0.025, driftM);
  }
  s.pop(); bury(s, driftM); s.endGroup();
  s.push(mRotZ(2.5)); s.sphere(-0.93, 0, 0.14, 0.11, driftEnd); s.pop();
});

// whale ribs
const bonePat = (_lx: number, _ly: number, _lz: number, wx: number, wy: number, wz: number) => {
  let b = (vn(wx * 5 + 2, wy * 5, wz * 3) - 0.5) * 1.0 - 0.3;
  const a = vn(wx * 3, wy * 3, 1);
  if (wz < 0.12 + a * 0.1) b -= 1.1;
  if (vn(wx * 2.1, wy * 2.1 + 7, wz * 4.5) > 0.74) b -= 0.9;
  return b;
};
const whaleM = mat('bone', { dither: 0.5, pat: bonePat });
const whaleFar = mat('bone', { dither: 0.5, bias: -0.9, pat: bonePat });
const whaleIn = mat('bone', { flat: 0 });
/** One rib: rises from the sand at lateral offset `side*W`, arcs up and inward. axis: 0 → cage runs along x, 1 → along y. */
function rib(s: Scene, axis: number, t: number, side: number, W: number, H: number, th1: number, r: number, lean: number, m: Mat) {
  const pts: V3[] = []; const N = 7;
  for (let i = 0; i <= N; i++) {
    const th = -0.12 + (th1 + 0.12) * i / N;
    const u = side * W * (Math.cos(th) * 0.92 + 0.08), z = H * Math.sin(th) + 0.02, a = t + lean * Math.sin(Math.max(0, th));
    pts.push(axis === 0 ? [a, u, z] : [u, a, z]);
  }
  chain(s, pts, r, r * 0.45, m);
}
P('ribs1', 100, 60, 40, (s) => {
  const spec: [number, number, number, number, number][] = [ // t, W, H, far th1, near th1
    [-1.45, 0.72, 1.45, 1.3, 0.55], [-0.78, 0.9, 1.85, 1.38, 1.36], [-0.1, 0.98, 2.05, 1.4, 1.4], [0.6, 0.94, 1.95, 0.8, 1.38], [1.3, 0.8, 1.6, 1.34, 1.3],
  ];
  s.group(0.03);
  for (const [t, W, H, a, b] of spec) { rib(s, 0, t, -1, W, H, a, 0.115, 0.12, whaleFar); rib(s, 0, t, 1, W, H, b, 0.115, 0.12, whaleM); }
  // a few half-buried vertebrae along the spine
  for (let i = 0; i < 6; i++) s.ellipsoid(-1.5 + i * 0.6, 0.02 * (i % 2 ? 1 : -1), 0.03, 0.2, 0.17, 0.13, whaleM);
  bury(s, whaleM); s.endGroup();
  // the snapped-off rib tip lying in the sand
  s.group(0.02); chain(s, [[0.4, 1.3, 0.06], [0.75, 1.5, 0.07], [1.05, 1.5, 0.05]], 0.07, 0.04, whaleM); s.endGroup();
});
P('ribs2', 100, 58, 40, (s) => {
  const spec: [number, number, number, number, number][] = [
    [-1.3, 0.8, 1.6, 1.36, 1.3], [-0.6, 0.95, 1.95, 1.4, 0.7], [0.1, 0.98, 2.0, 1.1, 1.4], [0.8, 0.86, 1.7, 1.36, 1.34], [1.4, 0.66, 1.2, 0.5, 1.2],
  ];
  s.group(0.03);
  for (const [t, W, H, a, b] of spec) { rib(s, 1, t, -1, W, H, a, 0.115, -0.15, whaleFar); rib(s, 1, t, 1, W, H, b, 0.115, -0.15, whaleM); }
  for (let i = 0; i < 7; i++) { s.ellipsoid(0.03 * (i % 2 ? 1 : -1), -1.5 + i * 0.5, 0.05, 0.19, 0.2, 0.16, whaleM); s.roundCone(0, -1.5 + i * 0.5, 0.1, 0, -1.6 + i * 0.5, 0.36, 0.06, 0.03, whaleM); }
  bury(s, whaleM); s.endGroup();
});
P('whale_skull', 84, 40, 30, (s) => {
  const R = rng(8);
  const M = mMul(mRotZ(-0.5), mRotY(-0.14));
  const b = new Body(0.1, M);
  b.ell(-0.6, 0, 0.36, 0.48, 0.56, 0.44);                  // cranium
  b.ell(-0.22, 0.44, 0.3, 0.3, 0.2, 0.22);                 // eye ridges
  b.ell(-0.22, -0.44, 0.3, 0.3, 0.2, 0.22);
  b.ell(0.5, 0.15, 0.3, 0.85, 0.2, 0.15, mRotZ(-0.09));    // the two long beak bones
  b.ell(0.5, -0.15, 0.3, 0.85, 0.2, 0.15, mRotZ(0.09));
  b.ell(0.1, 0, 0.22, 0.5, 0.36, 0.16);
  b.cEll(-0.1, 0.63, 0.26, 0.18, 0.14, 0.14, undefined, whaleIn);   // eye socket
  b.cEll(-0.12, 0, 0.62, 0.22, 0.1, 0.16, undefined, whaleIn);      // blowhole
  b.cEll(0.75, 0, 0.47, 0.6, 0.045, 0.1, undefined, whaleIn);       // split between the beak bones
  b.emit(s, whaleM);
  barnacles(s, b, R, 3, [-0.9, 0.3, -0.3, 0.6, 0.2, 0.8], 0.9, 4);
  // lower jaw bones splayed in the sand
  s.group(0.03);
  s.push(mRotZ(-0.5));
  chain(s, [[-0.5, 0.8, 0.07], [0.2, 0.98, 0.09], [0.9, 0.85, 0.08], [1.5, 0.45, 0.06]], 0.1, 0.05, whaleM);
  chain(s, [[-0.7, -0.75, 0.06], [0.1, -0.9, 0.08], [0.8, -0.72, 0.06]], 0.09, 0.05, whaleFar);
  s.pop(); bury(s, whaleM); s.endGroup();
});

// ───────────────────────────── PLANTS & CORAL ─────────────────────────────
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** rotation whose local x = d, with the local z (thin) axis turned toward the camera — keeps leaves face-on. */
function faceCam(d: V3, twist = 0): M34 {
  const k = CAM[0] * d[0] + CAM[1] * d[1] + CAM[2] * d[2];
  let n = norm([CAM[0] - d[0] * k, CAM[1] - d[1] * k, CAM[2] - d[2] * k]);
  let w = cross(n, d);
  if (twist) { const c = Math.cos(twist), sn = Math.sin(twist); const n2: V3 = [n[0] * c + w[0] * sn, n[1] * c + w[1] * sn, n[2] * c + w[2] * sn]; n = n2; w = cross(n, d); }
  return new Float64Array([d[0], w[0], n[0], 0, d[1], w[1], n[1], 0, d[2], w[2], n[2], 0]);
}
/** flat leaf starting at p, pointing along d */
function leaf(s: Scene, p: V3, d: V3, len: number, w: number, th: number, m: Mat, twist = 0) {
  s.ellipsoid(p[0] + d[0] * len / 2, p[1] + d[1] * len / 2, p[2] + d[2] * len / 2, len / 2, w, th, m, faceCam(d, twist));
}
interface BrOpt { spread: number; up: number; shrink: number; kids: (depth: number, R: () => number) => number; tipR?: number }
function branch(s: Scene, R: () => number, p: V3, d: V3, len: number, r: number, depth: number, m: Mat, tipM: Mat, o: BrOpt) {
  const e: V3 = [p[0] + d[0] * len, p[1] + d[1] * len, p[2] + d[2] * len];
  s.roundCone(p[0], p[1], p[2], e[0], e[1], e[2], r, r * 0.74, m);
  if (depth <= 0) { s.sphere(e[0], e[1], e[2], r * 0.74 + (o.tipR ?? 0.012), tipM); return; }
  const kids = o.kids(depth, R);
  let u = cross(d, [0, 0, 1]); if (Math.hypot(u[0], u[1], u[2]) < 0.1) u = [1, 0, 0]; u = norm(u); const v = cross(d, u);
  const a0 = R() * TAU;
  for (let i = 0; i < kids; i++) {
    const a = a0 + i * TAU / kids + (R() - 0.5) * 0.8, sp = o.spread * (0.6 + R() * 0.6), c = Math.cos(sp), sn = Math.sin(sp);
    const nd = norm([d[0] * c + (u[0] * Math.cos(a) + v[0] * Math.sin(a)) * sn, d[1] * c + (u[1] * Math.cos(a) + v[1] * Math.sin(a)) * sn, d[2] * c + (u[2] * Math.cos(a) + v[2] * Math.sin(a)) * sn + o.up]);
    branch(s, R, e, nd, len * (o.shrink + (R() - 0.5) * 0.2), r * 0.74, depth - 1, m, tipM, o);
  }
}
const pinkM = mat('coralPink', { bias: -0.2 }), pinkTip = mat('coralPink', { bias: 1.4 }), pinkD = mat('coralPink', { bias: -1 });
const purpM = mat('coralPurple'), purpTip = mat('coralPurple', { bias: 1.3 }), purpD = mat('coralPurple', { bias: -1 });
const orangeM = mat('coralOrange'), orangeTip = mat('coralOrange', { bias: 1.3 });
const coralBase = mat('stoneWarm', { dither: 0.6, bias: -0.6 });
function coralFoot(s: Scene, seed: number, r: number) {
  const b = boulder(seed, r * 2, r * 1.8, r * 0.5, { n: 3, k: 0.05, round: 0.05 }); b.emit(s, coralBase);
}
// A: staghorn
P('coral_a', 64, 36, 20, (s) => {
  const R = rng(14);
  coralFoot(s, 3, 0.3);
  s.group(0.035);
  const N = 5;
  for (let i = 0; i < N; i++) {
    const a = i / N * TAU + 0.4 + R() * 0.5, tilt = 0.55 + R() * 0.3;
    const d: V3 = norm([Math.cos(a) * tilt, Math.sin(a) * tilt, 1]);
    branch(s, R, [Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.05], d, 0.36 + R() * 0.1, 0.075, 2, pinkM, pinkTip, { spread: 0.6, up: 0.25, shrink: 0.78, kids: (dp, r) => (dp === 2 && r() < 0.5 ? 3 : 2) });
  }
  s.endGroup();
});
// B: sea fan
const fanMesh = mat('coralPurple', { dither: 2.4, bias: -1.5 });
P('coral_b', 60, 36, 14, (s) => {
  const R = rng(29);
  const az = -PI / 4 + 0.22; const e1: V3 = [Math.cos(az), Math.sin(az), 0];
  const P2 = (u: number, v: number): V3 => [e1[0] * u, e1[1] * u, v];
  const nrm: V3 = [-e1[1], e1[0], 0]; // faces the camera
  s.ellipsoid(-nrm[0] * 0.03, -nrm[1] * 0.03, 0.78, 0.6, 0.02, 0.52, fanMesh, mRotZ(az));
  s.ellipsoid(-nrm[0] * 0.03 + e1[0] * 0.2, -nrm[1] * 0.03 + e1[1] * 0.2, 0.5, 0.42, 0.02, 0.36, fanMesh, mRotZ(az));
  s.group(0.02);
  const rec = (u: number, v: number, ang: number, len: number, r: number, depth: number) => {
    const u2 = u + Math.sin(ang) * len, v2 = v + Math.cos(ang) * len;
    const a = P2(u, v), b = P2(u2, v2);
    s.roundCone(a[0], a[1], a[2], b[0], b[1], b[2], r, Math.max(0.02, r * 0.75), depth > 1 ? purpM : purpTip);
    if (depth <= 0) return;
    const k = depth >= 3 ? 3 : 2;
    for (let i = 0; i < k; i++) rec(u2, v2, ang * 0.8 + (i - (k - 1) / 2) * (0.62 + R() * 0.2) + (R() - 0.5) * 0.2, len * (0.72 + R() * 0.16), r * 0.75, depth - 1);
  };
  rec(0, 0, 0, 0.3, 0.06, 4);
  s.endGroup();
  coralFoot(s, 6, 0.2);
});
// C: brain coral
const brainM = mat('coralOrange', {
  dither: 0.4, pat: (_x, _y, _z, wx, wy, wz) => {
    const n = vn(wx * 3.3 + 1.7, wy * 3.3 + 4.2, wz * 3.3) + 0.35 * vn(wx * 8, wy * 8, wz * 8);
    return fr(n * 5.5) < 0.42 ? -1.5 : 0.5;
  },
});
P('coral_c', 52, 22, 20, (s) => {
  const b = new Body(0.06);
  b.ell(-0.08, -0.05, 0.05, 0.56, 0.52, 0.5);
  b.ell(0.48, 0.28, 0.0, 0.3, 0.3, 0.3);
  b.ell(-0.42, 0.42, 0.0, 0.2, 0.2, 0.2);
  b.emit(s, brainM);
  pebbles(s, 15, [[0.1, 0.62, 0.08, 0.07, 0.08, pebB], [-0.7, 0.05, 0.07, 0.06, 0.07, pebA]]);
});
// D: tube cluster with glowing mouths
const glimE = [0, 1, 2, 3, 4].map((f) => mat('glim', { emit: 1, flat: f }));
const bloomE = [0, 1, 2, 3, 4].map((f) => mat('bloom', { emit: 1, flat: f }));
const flameE = [0, 1, 2, 3, 4].map((f) => mat('flame', { emit: 1, flat: f }));
const tubePat = (lx: number, ly: number, lz: number) => (fr(Math.atan2(ly, lx) * 1.6) < 0.25 ? -0.8 : 0) + (fr(lz * 6) < 0.2 ? -0.6 : 0);
const tubeMs = [mat('coralPurple', { pat: tubePat }), mat('coralPink', { bias: -0.3, pat: tubePat }), mat('coralOrange', { bias: -0.2, pat: tubePat })];
const tubeRims = [purpTip, pinkTip, orangeTip];
function tube(s: Scene, x: number, y: number, az: number, lean: number, h: number, r: number, ci: number, glow: number) {
  s.push(mTrans(x, y, 0), mRotZ(az), mRotY(lean));
  s.cone(0, 0, -0.05, 0, 0, h, r * 0.7, r, tubeMs[ci]);
  s.torus(0, 0, h, r * 0.92, 0.035, tubeRims[ci]);
  s.ellipsoid(0, 0, h + 0.01, r * 0.72, r * 0.72, 0.03, glimE[glow]);
  s.pop();
}
P('coral_d', 52, 34, 16, (s) => {
  const T: [number, number, number, number, number, number, number, number][] = [
    [-0.1, -0.22, 2.2, 0.12, 1.0, 0.13, 0, 3], [0.2, -0.12, -0.6, 0.2, 0.78, 0.12, 1, 2], [-0.32, 0.0, 2.6, 0.3, 0.62, 0.11, 2, 3], [0.02, 0.06, 0.8, 0.1, 0.72, 0.14, 0, 4],
    [0.34, 0.18, 0.2, 0.34, 0.42, 0.1, 2, 3], [-0.2, 0.3, 1.9, 0.3, 0.36, 0.1, 1, 3], [0.1, 0.36, 1.0, 0.25, 0.26, 0.09, 0, 2],
  ];
  for (const t of T) tube(s, t[0], t[1], t[2], t[3], t[4], t[5], t[6], t[7]);
  coralFoot(s, 21, 0.34);
});
// E: tall candelabra coral, mixed colours
P('coral_e', 60, 44, 14, (s) => {
  const R = rng(63);
  coralFoot(s, 9, 0.26);
  s.group(0.04);
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * TAU + 0.9, d: V3 = norm([Math.cos(a) * 0.35, Math.sin(a) * 0.35, 1]);
    branch(s, R, [Math.cos(a) * 0.06, Math.sin(a) * 0.06, 0.05], d, 0.5 + R() * 0.12, 0.085, 3, purpM, i === 1 ? orangeTip : pinkTip, { spread: 0.75, up: 0.75, shrink: 0.74, kids: () => 2, tipR: 0.03 });
  }
  s.endGroup();
  for (let i = 0; i < 6; i++) { const a = R() * TAU, z = 0.2 + R() * 0.5; s.sphere(Math.cos(a) * 0.1, Math.sin(a) * 0.1, z, 0.04, orangeTip); }
});

// kelp
const kStalk = mat('kelp', { bias: 0.3 }), kBladeA = mat('kelp', { bias: 0.5, dither: 0.6 }), kBladeB = mat('kelp', { bias: -0.3, dither: 0.6 }), kBladeC = mat('seagrass', { bias: -0.7, dither: 0.6 }), kBulb = mat('rope', { bias: 0.4, spec: 1.6 });
function kelpStalk(s: Scene, seed: number, bx: number, by: number, H: number, t: number, amp = 0.32) {
  const R = rng(seed); const ph = R() * TAU, lean = (R() - 0.5) * 0.8, wig = R() * TAU;
  const pos = (z: number): V3 => {
    const u = z / H, d = amp * Math.pow(u, 1.3) * Math.sin(TAU * t + ph - u * 2.4) + lean * u * u + 0.2 * Math.sin(wig + u * 5.5) * Math.sqrt(u);
    const e = 0.07 * Math.sin(wig * 2 + u * 4) * u;
    return [bx + SCR[0] * d + e, by + SCR[1] * d + e, z];
  };
  const N = Math.max(4, Math.round(H / 0.3)); const pts: V3[] = [];
  for (let i = 0; i <= N; i++) pts.push(pos(H * i / N));
  s.group(0.02);
  chain(s, pts, 0.065, 0.04, kStalk);
  for (let i = 0; i < 4; i++) { const a = i * 1.7 + wig; s.roundCone(bx, by, 0.08, bx + Math.cos(a) * 0.16, by + Math.sin(a) * 0.16, 0, 0.05, 0.035, kStalk); } // holdfast
  s.endGroup();
  const nb = Math.max(3, Math.floor(H / 0.5));
  for (let i = 0; i < nb; i++) {
    const u = 0.22 + 0.74 * (i + R() * 0.6) / nb, p = pos(u * H), side = (i + (seed & 1)) % 2 ? 1 : -1;
    const sw = Math.sin(TAU * t + ph - u * 2.4 + 0.9);
    const len = 0.7 + R() * 0.5, jx = (R() - 0.5) * 0.8, lift = 0.1 + R() * 0.5;
    const d1 = norm([SCR[0] * side + CAM[0] * jx, SCR[1] * side + CAM[1] * jx, lift + 0.12 * sw * side]);
    const d2 = norm([SCR[0] * side * 0.45 + CAM[0] * jx + SCR[0] * 0.2 * sw, SCR[1] * side * 0.45 + CAM[1] * jx + SCR[1] * 0.2 * sw, -1.0]);
    const m = [kBladeA, kBladeB, kBladeA, kBladeC][Math.floor(R() * 4)];
    const q: V3 = [p[0] + d1[0] * 0.09, p[1] + d1[1] * 0.09, p[2] + d1[2] * 0.09];
    s.ellipsoid(q[0], q[1], q[2], 0.085, 0.07, 0.07, kBulb, faceCam(d1));
    const l1 = len * 0.42, l2 = len * 0.7;
    const k: V3 = [q[0] + d1[0] * (0.04 + l1 * 0.86), q[1] + d1[1] * (0.04 + l1 * 0.86), q[2] + d1[2] * (0.04 + l1 * 0.86)];
    leaf(s, [q[0] + d1[0] * 0.04, q[1] + d1[1] * 0.04, q[2] + d1[2] * 0.04], d1, l1, 0.08, 0.03, m);
    leaf(s, [k[0] - d2[0] * 0.08, k[1] - d2[1] * 0.08, k[2] - d2[2] * 0.08], d2, l2, 0.085, 0.03, m, (R() - 0.5) * 0.5);
  }
  // crown: two ribbons flopping over
  const top = pos(H), sw = Math.sin(TAU * t + ph - 2.4 + 0.5);
  for (let i = 0; i < 2; i++) {
    const sd = i ? 1 : -1, a = sd * (0.5 + 0.2 * i) + sw * 0.25;
    const d1 = norm([SCR[0] * Math.sin(a), SCR[1] * Math.sin(a), Math.cos(a)]);
    const k: V3 = [top[0] + d1[0] * 0.3, top[1] + d1[1] * 0.3, top[2] + d1[2] * 0.3];
    const d2 = norm([SCR[0] * (sd * 0.9 + sw * 0.3), SCR[1] * (sd * 0.9 + sw * 0.3), -0.55]);
    leaf(s, top, d1, 0.36, 0.075, 0.03, kBladeA);
    leaf(s, [k[0] - d2[0] * 0.06, k[1] - d2[1] * 0.06, k[2] - d2[2] * 0.06], d2, 0.5 - i * 0.12, 0.08, 0.03, i ? kBladeB : kBladeA);
  }
}
function kelpProp(name: string, cw: number, H: number, stalks: [number, number, number, number][]) {
  P(name, cw, Math.round(H * 20 + 22), 16, (s, f, n) => { for (const [seed, x, y, h] of stalks) kelpStalk(s, seed, x, y, h, f / n); }, { frames: 4, fps: 4 });
}
kelpProp('kelp1', 76, 3.0, [[11, -0.2, -0.15, 3.0], [12, 0.2, 0.0, 2.3], [13, -0.05, 0.25, 1.6]]);
kelpProp('kelp2', 76, 4.0, [[24, 0.1, -0.1, 4.0], [22, -0.18, 0.15, 3.1]]);
kelpProp('kelp3', 84, 2.5, [[31, -0.3, -0.25, 2.5], [32, 0.3, -0.1, 2.1], [33, -0.25, 0.3, 1.5], [34, 0.2, 0.32, 1.1]]);

// seagrass tufts
const sgA = mat('seagrass', { bias: 0.5 }), sgB = mat('seagrass', { bias: -0.4 }), sgC = mat('kelp', { bias: 1.2 });
function tuft(s: Scene, seed: number, t: number, n: number, h: number, spread: number, x0 = 0, y0 = 0) {
  const R = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = R() * TAU, l = h * (0.55 + R() * 0.55), ln = spread * (0.2 + R() * 0.8), sw = 0.07 * Math.sin(TAU * t + R() * 2.5);
    const bx = x0 + Math.cos(a) * 0.07, by = y0 + Math.sin(a) * 0.07;
    chain(s, [[bx, by, 0], [bx + Math.cos(a) * ln * 0.35 + SCR[0] * sw * 0.3, by + Math.sin(a) * ln * 0.35 + SCR[1] * sw * 0.3, l * 0.55], [bx + Math.cos(a) * ln + SCR[0] * sw, by + Math.sin(a) * ln + SCR[1] * sw, l]], 0.034, 0.014, [sgA, sgB, sgA, sgC][i % 4]);
  }
}
P('seagrass1', 30, 20, 10, (s, f, n) => tuft(s, 5, f / n, 11, 0.6, 0.34), { frames: 4, fps: 4 });
P('seagrass2', 38, 18, 12, (s, f, n) => { tuft(s, 8, f / n, 8, 0.5, 0.3, -0.18, -0.05); tuft(s, 9, f / n, 7, 0.4, 0.3, 0.2, 0.1); }, { frames: 4, fps: 4 });

// decorative anemones
function anemone(s: Scene, x: number, y: number, r: number, h: number, n: number, len: number, colM: Mat, tM: Mat, tipM: Mat, seed: number) {
  const R = rng(seed);
  s.group(0.03); s.cone(x, y, -0.02, x, y, h, r * 1.15, r, colM); s.ellipsoid(x, y, h, r * 1.02, r * 1.02, 0.05, colM); s.endGroup();
  for (let ring = 0; ring < 2; ring++) {
    const nn = ring ? Math.round(n * 0.55) : n, rr = ring ? r * 0.45 : r * 0.92;
    for (let i = 0; i < nn; i++) {
      const a = (i + ring * 0.5 + R() * 0.3) / nn * TAU, out = ring ? 0.3 : 0.95, l = len * (0.8 + R() * 0.4);
      const b: V3 = [x + Math.cos(a) * rr, y + Math.sin(a) * rr, h + 0.02];
      const t: V3 = [b[0] + Math.cos(a) * l * out, b[1] + Math.sin(a) * l * out, b[2] + l * (ring ? 1 : 0.55)];
      const m: V3 = [b[0] + Math.cos(a) * l * out * 0.3, b[1] + Math.sin(a) * l * out * 0.3, b[2] + l * (ring ? 0.55 : 0.45)];
      chain(s, [b, m, t], 0.04, 0.026, tM);
      s.sphere(t[0], t[1], t[2], 0.034, tipM);
    }
  }
}
const anemCol = mat('flesh', { bias: -0.6 }), anemT = mat('coralPink'), anemTip = mat('coralPink', { bias: 1.6 });
const anemCol2 = mat('coralPurple', { bias: -0.8 }), anemT2 = mat('coralOrange', { bias: -0.2 }), anemTip2 = mat('shellGold', { bias: 1.2 });
P('anemone_d1', 32, 20, 12, (s) => anemone(s, 0, 0, 0.17, 0.2, 11, 0.26, anemCol, anemT, anemTip, 3));
P('anemone_d2', 36, 16, 14, (s) => {
  anemone(s, -0.16, -0.08, 0.12, 0.14, 8, 0.17, anemCol2, anemT2, anemTip2, 4);
  anemone(s, 0.2, 0.02, 0.1, 0.1, 7, 0.14, anemCol2, anemT2, anemTip2, 5);
  anemone(s, -0.02, 0.24, 0.08, 0.07, 6, 0.12, anemCol2, anemT2, anemTip2, 6);
});

// glowcaps
const gcStalk = mat('bloomDeep', { bias: 0.6 }), gcCup = mat('bloom', { bias: -0.6 });
/** one bioluminescent bulb on a stalk. lv: 0 dim, 1 mid, 2 bright */
function glowBulb(s: Scene, x: number, y: number, h: number, r: number, lv: number, bend: number, az: number) {
  const tx = x + Math.cos(az) * bend, ty = y + Math.sin(az) * bend;
  if (h > 0.08) chain(s, [[x, y, 0], [x + Math.cos(az) * bend * 0.2, y + Math.sin(az) * bend * 0.2, h * 0.55], [tx, ty, h]], 0.04, 0.03, gcStalk);
  else s.ellipsoid(tx, ty, 0.02, r * 1.25, r * 1.25, 0.04, gcStalk);
  s.ellipsoid(tx, ty, h + r * 0.45, r * 1.04, r * 1.04, r * 0.6, gcCup);
  s.sphere(tx, ty, h + r * 0.85, r, glimE[[1, 2, 2][lv]]);
  const cr = r * [0.5, 0.62, 0.86][lv];
  const k = r * 1.03 - cr * 0.92;
  s.sphere(tx + CAM[0] * k - SCR[0] * r * 0.12, ty + CAM[1] * k - SCR[1] * r * 0.12, h + r * 0.85 + CAM[2] * k + r * 0.14, cr, glimE[[2, 3, 4][lv]]);
}
function glowcaps(s: Scene, f: number, list: [number, number, number, number, number, number, number][]) {
  list.forEach(([x, y, h, r, bend, az, ph], i) => { glowBulb(s, x, y, h, r, [1, 2, 1, 0][(f + ph) % 4], bend, az); });
}
P('glowcap1', 36, 26, 12, (s, f) => glowcaps(s, f, [
  [0, -0.05, 0.55, 0.12, 0.08, 2.4, 0], [-0.22, 0.05, 0.32, 0.09, 0.1, 3.0, 1], [0.2, 0.08, 0.38, 0.1, 0.1, 0.2, 3], [0.02, 0.22, 0.14, 0.075, 0.03, 1.2, 2], [-0.14, -0.2, 0.2, 0.06, 0.05, 4, 2], [0.3, -0.12, 0.1, 0.055, 0.02, 5.5, 0],
]), { frames: 4, fps: 3 });
P('glowcap2', 40, 18, 14, (s, f) => {
  glowcaps(s, f, [
    [-0.3, -0.1, 0.1, 0.085, 0.02, 3, 1], [-0.12, 0.12, 0.05, 0.07, 0, 0, 3], [0.12, -0.12, 0.26, 0.095, 0.06, 5.5, 0], [0.3, 0.1, 0.07, 0.075, 0.02, 0, 2],
    [0.05, 0.28, 0.03, 0.055, 0, 0, 0], [-0.32, 0.22, 0.03, 0.05, 0, 0, 2], [0.42, -0.14, 0.03, 0.045, 0, 0, 3], [-0.05, -0.3, 0.04, 0.05, 0, 0, 1],
  ]);
}, { frames: 4, fps: 3 });

// ───────────────────────────── WRECKS ─────────────────────────────
const LW = 0.05;                                   // ≈ 1 px line in world units
const tone = (i: number) => h1(i) - 0.5;
/** planks on a box: boards run along local x; stacked in z on the sides, side by side in y on top. */
const boxPlank = (pw: number, hz: number, amp = 0.9) => (lx: number, ly: number, lz: number) => {
  const top = Math.abs(lz) > hz - 0.03;
  const c = (top ? ly : lz) / pw + 0.5;
  let b = tone(Math.floor(c) + (top ? 40 : 0)) * amp + (vn(lx * 2, ly * 8, lz * 8) - 0.5) * 0.5;
  if (fr(c) * pw < LW) b -= 1.1;
  return b;
};
const rustPat = (_x: number, _y: number, _z: number, wx: number, wy: number, wz: number) => (vn(wx * 4.5 + 2, wy * 4.5, wz * 4.5) > 0.56 ? { ramp: R_rust, bias: 1.4 } : 0);
const ironM = mat('iron', { bias: -1.3, spec: 0.8 }), ironRust = mat('iron', { bias: -1.4, dither: 0.5, spec: 0.5, pat: rustPat }), rustM = mat('rust', { dither: 0.5 });
const brassM = mat('brass', { spec: 1.2 }), brassD = mat('brass', { bias: -0.8, spec: 0.6 });
const ropeM = mat('rope'), ropeD = mat('rope', { bias: -1 });
const woodM = mat('wood'), woodD = mat('wood', { bias: -1.3 }), woodL = mat('wood', { bias: 0.7 });
const inkM = mat('ink', { flat: 0 });

// ── crates ──
const crateM = mat('wood', { dither: 0.4, pat: boxPlank(0.165, 0.33) });
const crateM2 = mat('woodPale', { dither: 0.4, bias: -0.8, pat: boxPlank(0.15, 0.24) });
const crateIn = mat('woodWet', { bias: -1.2, pat: (lx, ly, lz) => (fr(lz / 0.165) * 0.165 < LW ? -1 : 0) });
function crateFrame(s: Scene, hx: number, hy: number, hz: number, m: Mat, corners: Mat | null) {
  const t = 0.045;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) s.box(sx * hx, sy * hy, hz, t, t, hz + 0.01, m, 0.01);
  for (const sy of [-1, 1]) { s.box(0, sy * hy, 2 * hz - t, hx, t * 0.7, t, m, 0.01); s.box(0, sy * hy, t, hx, t * 0.7, t, m, 0.01); }
  for (const sx of [-1, 1]) { s.box(sx * hx, 0, 2 * hz - t, t * 0.7, hy, t, m, 0.01); s.box(sx * hx, 0, t, t * 0.7, hy, t, m, 0.01); }
  if (corners) for (const sx of [-1, 1]) for (const sy of [-1, 1]) { s.box(sx * hx, sy * hy, 2 * hz - 0.05, 0.075, 0.075, 0.075, corners, 0.015); s.box(sx * hx, sy * hy, 0.06, 0.07, 0.07, 0.07, corners, 0.015); }
}
P('crate1', 36, 28, 16, (s) => {
  s.push(mRotZ(0.12));
  s.box(0, 0, 0.33, 0.33, 0.33, 0.33, crateM, 0.01);
  crateFrame(s, 0.33, 0.33, 0.33, woodL, ironM);
  s.box(0.04, 0, 0.335, 0.035, 0.36, 0.355, ropeM, 0.03);      // rope tied round both ways
  s.box(0, -0.05, 0.335, 0.36, 0.035, 0.355, ropeM, 0.03);
  s.sphere(0.04, -0.05, 0.7, 0.06, ropeD);
  s.pop();
});
P('crate2', 46, 28, 20, (s) => {
  // a long flat case, canted in the sand, one board stove in
  s.push(mTrans(0, 0, -0.06), mRotZ(-0.5), mRotY(0.14), mRotX(-0.1));
  s.group(0);
  s.box(0, 0, 0.26, 0.42, 0.29, 0.25, crateM2, 0.01);
  s.carveBox(0.1, 0.3, 0.38, 0.16, 0.1, 0.07, inkM, mRotY(0.2));
  s.pop(); bury(s, crateM2); s.endGroup();
  s.push(mTrans(0, 0, -0.06), mRotZ(-0.5), mRotY(0.14), mRotX(-0.1));
  s.group(0);
  for (const x of [-0.26, 0.26]) s.box(x, 0, 0.26, 0.04, 0.305, 0.265, ironRust, 0.01);   // iron straps
  s.box(0, 0.3, 0.26, 0.4, 0.015, 0.035, woodL, 0.01, mRotY(0.52));                         // diagonal brace
  s.pop(); bury(s, ironRust); s.endGroup();
  s.push(mTrans(0, 0, -0.06), mRotZ(-0.5), mRotY(0.14), mRotX(-0.1));
  chain(s, [[-0.3, 0.3, 0.5], [-0.1, 0.34, 0.52], [0.1, 0.4, 0.3], [0.16, 0.5, 0.1]], 0.03, 0.03, ropeM);
  s.pop();
});
P('crate_open', 48, 28, 20, (s) => {
  s.push(mRotZ(-0.1));
  const b = new Body(0, undefined, false);
  b.box(0, 0, 0.33, 0.33, 0.33, 0.33, 0.01);
  b.cBox(0, 0, 0.42, 0.28, 0.28, 0.34, undefined, crateIn);
  b.emit(s, crateM);
  crateFrame(s, 0.33, 0.33, 0.33, woodL, ironM);
  // the lid, leaning against the lit side
  s.box(-0.1, 0.56, 0.27, 0.34, 0.035, 0.34, crateM, 0.01, mRotX(0.5));
  s.box(-0.1, 0.59, 0.27, 0.34, 0.03, 0.04, woodL, 0.01, mRotX(0.5));
  s.pop();
});

// ── barrels ──
const staves = (n: number) => (lx: number, ly: number, lz: number) => {
  const a = (Math.atan2(ly, lx) / TAU + 0.5) * n;
  return tone(Math.floor(a)) * 0.8 + (fr(a) < 0.24 ? -1.0 : 0) + (vn(lx * 9, ly * 9, lz * 2) - 0.5) * 0.4;
};
const barrelM = mat('wood', { dither: 0.3, pat: staves(11) });
const lidPat = (lx: number, ly: number) => { const r = Math.hypot(lx, ly); return r > 0.2 ? 0.2 : (fr(ly / 0.11) * 0.11 < LW ? -2.2 : -1.2 + tone(Math.floor(ly / 0.11)) * 0.5); };
const barrelLid = mat('wood', { pat: lidPat });
const oilM = mat('wood', {
  dither: 0.3, bias: -0.5, pat: (lx, ly, lz, wx, wy, wz) => {
    const base = staves(11)(lx, ly, lz);
    const a = Math.atan2(ly, lx);
    if (lz > -0.04 && lz < 0.2) return { ramp: R_oilRed, bias: 0.6 + (fr((a / TAU + 0.5) * 11) < 0.24 ? -0.8 : 0) };
    // black seep running down from the bung
    const d = vn(a * 2.2 + 3, lz * 1.2 + 1, 4) + (lz < -0.04 ? 0.06 : -0.14);
    if (d > 0.62) return { ramp: R_ink, bias: 1.6 };
    return base;
  },
});
const oilLid = mat('wood', { pat: (lx, ly, lz, wx, wy) => (Math.hypot(lx - 0.07, ly + 0.05) < 0.11 ? { ramp: R_ink, bias: 1.5 } : lidPat(lx, ly) - 0.4) });
function barrel(s: Scene, body: Mat, lid: Mat, hoop: Mat, x = 0, y = 0) {
  const b = new Body(0, mTrans(x, y, 0));
  b.ell(0, 0, 0.42, 0.31, 0.31, 0.66);
  b.cBox(0, 0, 0.82 + 1, 1, 1, 1, undefined, lid);
  b.emit(s, body);
  for (const z of [0.1, 0.27, 0.57, 0.74]) { const r = 0.31 * Math.sqrt(1 - ((z - 0.42) / 0.66) ** 2); s.torus(x, y, z, r + 0.004, 0.03, hoop); }
  s.torus(x, y, 0.805, 0.245, 0.03, body);
}
P('barrel', 30, 28, 14, (s) => barrel(s, barrelM, barrelLid, ironM));
P('barrel_oil', 36, 28, 16, (s) => {
  s.ellipsoid(0.12, 0.2, 0, 0.34, 0.26, 0.02, mat('ink', { flat: 1 }));       // seep puddle
  barrel(s, oilM, oilLid, rustM);
  s.cyl(0.07, -0.05, 0.8, 0.07, -0.05, 0.86, 0.05, brassD);                   // bung
});

// ── chests ──
const chestM = mat('wood', { dither: 0.3, bias: -0.3, pat: boxPlank(0.14, 0.2, 0.7) });
const chestLid = mat('wood', { dither: 0.3, bias: -0.3, pat: (lx, ly, lz) => { const a = Math.atan2(ly, lx) / 0.5; return tone(Math.floor(a)) * 0.7 + (fr(a) < 0.2 ? -1.1 : 0); } });
const chestIn = mat('wood', { bias: -1.6 });
const lidGlow = mat('rust', { bias: 0.4, dither: 0.6 });
function chestBands(s: Scene, lidOnly: boolean, bodyOnly: boolean) {
  for (const x of [-0.24, 0.24]) {
    if (!lidOnly) s.box(x, 0, 0.19, 0.04, 0.255, 0.195, ironM, 0.01);
    if (!bodyOnly) s.cyl(x - 0.04, 0, 0.38, x + 0.04, 0, 0.38, 0.255, ironM);
  }
}
P('chest', 40, 26, 16, (s) => {
  s.push(mRotZ(0.1));
  s.box(0, 0, 0.19, 0.38, 0.24, 0.19, chestM, 0.01);
  s.cyl(-0.38, 0, 0.38, 0.38, 0, 0.38, 0.24, chestLid);
  chestBands(s, false, false);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) s.box(sx * 0.36, sy * 0.22, 0.05, 0.045, 0.045, 0.06, ironM, 0.01);
  s.box(0, 0, 0.375, 0.39, 0.25, 0.022, ironM, 0.01);                          // rim band
  s.box(0, 0.25, 0.34, 0.065, 0.02, 0.075, brassM, 0.015);                     // lock plate
  s.sphere(0, 0.275, 0.33, 0.022, inkM);
  s.torus(0.4, 0, 0.26, 0.06, 0.02, ironM, mRotX(PI / 2));                     // end handle
  s.pop();
});
P('chest_open', 44, 36, 16, (s, f) => {
  s.push(mRotZ(0.1));
  const b = new Body(0, undefined, false);
  b.box(0, 0, 0.19, 0.38, 0.24, 0.19, 0.01);
  b.cBox(0, 0, 0.3, 0.33, 0.19, 0.2, undefined, chestIn);
  b.emit(s, chestM);
  chestBands(s, false, true);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) s.box(sx * 0.36, sy * 0.22, 0.05, 0.045, 0.045, 0.06, ironM, 0.01);
  s.box(0, 0.25, 0.3, 0.065, 0.02, 0.06, brassM, 0.015);
  // treasure glow
  s.ellipsoid(0, 0, 0.3, 0.31, 0.175, 0.1, flameE[3]);
  s.ellipsoid(-0.08, -0.03, 0.35, 0.16, 0.1, 0.08, flameE[4]);
  s.sphere(0.17, 0.04, 0.37, 0.045, flameE[4]);
  s.sphere(-0.22, 0.08, 0.36, 0.03, flameE[4]);
  // lid thrown back on its hinge
  s.push(mTrans(0, -0.24, 0.38), mRotX(1.95));
  s.group(0);
  s.cyl(-0.38, 0.24, 0, 0.38, 0.24, 0, 0.24, chestLid);
  s.carveBox(0, 0.24, -0.5, 1, 1, 0.5, lidGlow);
  s.endGroup();
  s.group(0);
  for (const x of [-0.24, 0.24]) s.cyl(x - 0.04, 0.24, 0, x + 0.04, 0.24, 0, 0.255, ironM);
  s.carveBox(0, 0.24, -0.5, 1, 1, 0.5, ironM);
  s.endGroup();
  s.pop();
  s.pop();
});

// ── cannon ──
const carriageM = mat('wood', { dither: 0.4, bias: -0.4, pat: boxPlank(0.2, 9, 0.6) });
P('cannon', 64, 34, 24, (s) => {
  s.push(mRotZ(-0.22));
  // broken carriage: cheeks, axles, one wheel gone on the near side so it has slumped over
  s.push(mTrans(-0.2, 0, 0), mRotX(0.2));
  for (const sy of [-1, 1]) { s.box(0, sy * 0.2, 0.2, 0.5, 0.045, 0.13, carriageM, 0.01); s.box(-0.25, sy * 0.2, 0.36, 0.25, 0.045, 0.07, carriageM, 0.01); }
  s.box(-0.3, 0, 0.1, 0.07, 0.32, 0.06, carriageM, 0.01); s.box(0.3, 0, 0.1, 0.07, 0.32, 0.06, carriageM, 0.01);
  s.cyl(0.3, -0.3, 0.1, 0.3, -0.38, 0.1, 0.15, woodD); s.cyl(-0.3, -0.3, 0.1, -0.3, -0.38, 0.1, 0.15, woodD);
  s.cyl(-0.3, 0.3, 0.1, -0.3, 0.38, 0.1, 0.15, woodL);
  // barrel, muzzle dipping
  s.push(mTrans(0.05, 0, 0.42), mRotY(0.2));
  s.group(0.02);
  s.cone(-0.6, 0, 0, 0.85, 0, 0, 0.17, 0.115, ironRust);
  s.cyl(0.78, 0, 0, 0.9, 0, 0, 0.14, ironRust); s.cyl(-0.62, 0, 0, -0.52, 0, 0, 0.185, ironRust); s.cyl(0.05, 0, 0, 0.12, 0, 0, 0.165, ironRust);
  s.sphere(-0.72, 0, 0, 0.09, ironRust);
  s.endGroup();
  s.cyl(0.895, 0, 0, 0.91, 0, 0, 0.08, inkM);                                   // bore
  s.cyl(-0.05, -0.26, 0, -0.05, 0.26, 0, 0.06, ironM);                          // trunnions
  s.pop();
  s.pop();
  // the lost wheel, lying flat, and a ball
  s.cyl(0.25, 0.75, 0.0, 0.25, 0.75, 0.07, 0.2, woodD); s.cyl(0.25, 0.75, 0.04, 0.25, 0.75, 0.085, 0.15, woodL); s.cyl(0.25, 0.75, 0.06, 0.25, 0.75, 0.1, 0.055, ironM);
  s.sphere(0.85, 0.5, 0.08, 0.1, ironRust);
  s.pop();
});

// ── anchor ──
P('anchor_prop', 60, 44, 20, (s) => {
  s.push(mTrans(-0.35, 0.1, 0.12), mRotZ(-0.55), mRotY(0.62));
  s.group(0.03);
  s.cone(0, 0, 0, 0, 0, 1.6, 0.085, 0.06, ironRust);                             // shank
  const arm: V3[] = []; for (let i = -6; i <= 6; i++) { const a = i / 6 * 1.15; arm.push([Math.sin(a) * 0.62, 0, 0.62 - Math.cos(a) * 0.62 - 0.03]); }
  chain(s, arm.slice(0, 7), 0.05, 0.09, ironRust); chain(s, arm.slice(6), 0.09, 0.05, ironRust);
  for (const sd of [-1, 1]) s.ellipsoid(sd * 0.56, 0, 0.36, 0.16, 0.045, 0.2, ironRust, mRotY(sd * 0.5)); // flukes
  s.sphere(0, 0, -0.03, 0.11, ironRust);
  s.pop(); bury(s, ironRust); s.endGroup();
  s.push(mTrans(-0.35, 0.1, 0.12), mRotZ(-0.55), mRotY(0.62));
  s.group(0);
  s.box(0, 0, 1.42, 0.06, 0.52, 0.06, mat('woodWet', { bias: 0.4, pat: boxPlank(0.3, 9, 0.5) }), 0.03);   // wooden stock
  s.pop(); bury(s, woodD); s.endGroup();
  s.push(mTrans(-0.35, 0.1, 0.12), mRotZ(-0.55), mRotY(0.62));
  s.torus(0, 0, 1.72, 0.12, 0.035, ironRust, mRotX(PI / 2));
  for (const y of [-0.3, 0.3]) s.box(0, y, 1.42, 0.07, 0.03, 0.07, ironM, 0.01);
  s.pop();
  // chain slumped from the ring into the sand
  const top = mApply(mMul(mTrans(-0.35, 0.1, 0.12), mMul(mRotZ(-0.55), mRotY(0.62))), 0, 0, 1.84);
  const cp: V3[] = []; for (let i = 0; i <= 14; i++) { const t = i / 14; cp.push([top[0] + 0.04 + t * t * 0.55, top[1] + t * t * 0.5 + Math.sin(t * 7) * 0.04 * t, Math.max(0.04, top[2] * (1 - Math.min(1, t * 1.6)))]); }
  chain(s, cp, 0.03, 0.03, ironM);
  cp.forEach((q, i) => { if (i % 2) s.sphere(q[0], q[1], q[2], 0.045, ironRust); });
});

// ── ship's wheel ──
P('ship_wheel', 44, 38, 14, (s) => {
  const M = [mTrans(0, 0, 0.5), mRotZ(1.15), mRotY(PI / 2 - 0.5)];
  s.push(...M);
  s.group(0.015);
  s.torus(0, 0, 0, 0.5, 0.05, woodM);
  s.torus(0, 0, 0, 0.2, 0.035, woodM);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU + 0.2, c = Math.cos(a), sn = Math.sin(a);
    if (i === 6) { s.capsule(c * 0.08, sn * 0.08, 0, c * 0.36, sn * 0.36, 0, 0.03, woodM); continue; }  // snapped spoke
    s.capsule(c * 0.08, sn * 0.08, 0, c * 0.56, sn * 0.56, 0, 0.03, woodM);
    s.roundCone(c * 0.56, sn * 0.56, 0, c * 0.72, sn * 0.72, 0, 0.035, 0.05, woodL);
  }
  s.carveSphere(Math.cos(4.9) * 0.5, Math.sin(4.9) * 0.5, 0, 0.13, woodD);                                // broken rim
  s.pop(); bury(s, woodM); s.endGroup();
  s.push(...M);
  s.cyl(0, 0, -0.07, 0, 0, 0.07, 0.1, woodD); s.cyl(0, 0, 0.06, 0, 0, 0.1, 0.07, brassM);
  s.pop();
  // the pedestal stub it was mounted on
  s.box(-0.26, -0.5, 0.1, 0.09, 0.09, 0.16, mat('woodWet', { bias: 0.3 }), 0.02, mMul(mRotZ(0.4), mRotY(0.3)));
});

// ── net pile ──
const netM = mat('rope', {
  dither: 0.3, pat: (_x, _y, _z, wx, wy, wz) => {
    const sx = (wx - wy) * 16, sy = (wx + wy) * 8 - wz * 20;
    const fold = (vn(wx * 3.2 + 1, wy * 3.2, wz * 4) - 0.5) * 1.8;
    return ((fr((sx + sy * 1.3) / 4.6) < 0.24 || fr((sx - sy * 1.3) / 4.6) < 0.24) ? -1.5 : 0.4) + fold;
  },
});
const corkA = mat('coralOrange', { bias: -0.3 }), corkB = mat('bone', { bias: -0.5 });
P('net_pile', 60, 28, 26, (s) => {
  const b = new Body(0.14);
  b.ell(0, -0.05, 0.12, 0.5, 0.42, 0.4); b.ell(-0.4, 0.22, 0.03, 0.42, 0.3, 0.22); b.ell(0.45, 0.12, 0.0, 0.4, 0.32, 0.18); b.ell(0.1, -0.36, 0.08, 0.36, 0.3, 0.3); b.ell(-0.5, -0.18, 0, 0.34, 0.26, 0.14); b.ell(0.1, 0.45, 0, 0.42, 0.24, 0.1);
  b.emit(s, netM);
  // head rope with its cork floats spilling out along the front, a glass float, a boat-hook shaft
  const fp: V3[] = []; for (let i = 0; i <= 7; i++) { const t = i / 7; fp.push([-0.75 + t * 1.35, 0.42 + Math.sin(t * PI) * 0.32 + Math.sin(t * 9) * 0.04, 0.04]); }
  chain(s, fp, 0.022, 0.022, ropeD);
  fp.forEach((q, i) => { if (i > 0) s.ellipsoid(q[0], q[1], 0.055, 0.075, 0.07, 0.055, i % 3 === 0 ? corkB : corkA, mRotZ(i)); });
  s.sphere(0.36, 0.2, 0.26, 0.15, mat('glass', { spec: 2, bias: -0.5 }));
  s.torus(0.36, 0.2, 0.26, 0.15, 0.018, ropeD, mRotY(0.5)); s.torus(0.36, 0.2, 0.26, 0.15, 0.018, ropeD, mMul(mRotX(1.3), mRotY(0.3)));
  s.capsule(-0.15, -0.1, 0.3, -0.85, 0.15, 0.95, 0.03, mat('woodPale', { bias: -0.6 })); s.torus(-0.85, 0.15, 0.97, 0.06, 0.02, ironM, mRotX(PI / 2));
});

// ── lantern on a broken post ──
const postM = mat('wood', { dither: 0.4, bias: -0.5, pat: (lx, ly, lz) => (vn(Math.atan2(ly, lx) * 2, lz * 1.5, 1) - 0.5) * 1.4 });
P('lantern_wreck', 44, 44, 12, (s, f) => {
  const R = rng(3);
  s.push(mRotY(0.1), mRotX(0.08));
  s.cone(0, 0, -0.1, 0, 0, 1.55, 0.09, 0.07, postM);
  for (let i = 0; i < 3; i++) s.cone(Math.cos(i * 2.2) * 0.035, Math.sin(i * 2.2) * 0.035, 1.5, Math.cos(i * 2.2) * 0.04, Math.sin(i * 2.2) * 0.04, 1.62 + i * 0.07, 0.035, 0.005, postM);
  for (const z of [0.5, 0.56]) s.torus(0, 0, z, 0.085, 0.025, ropeM);
  // iron bracket to screen-left
  const ex = -SCR[0] * 0.36, ey = -SCR[1] * 0.36;
  s.capsule(0, 0, 1.36, ex, ey, 1.42, 0.025, ironM); s.capsule(0, 0, 1.12, ex * 0.7, ey * 0.7, 1.4, 0.02, ironM);
  s.pop();
  const tip = mApply(mMul(mRotY(0.1), mRotX(0.08)), ex, ey, 1.42);
  const lx = tip[0], ly = tip[1], lz = tip[2] - 0.4;
  s.torus(lx, ly, lz + 0.33, 0.04, 0.015, ironM, mRotX(PI / 2));
  s.cone(lx, ly, lz + 0.2, lx, ly, lz + 0.3, 0.11, 0.03, brassD);
  s.cyl(lx, ly, lz, lx, ly, lz + 0.21, 0.085, flameE[f ? 2 : 3]);
  const k = 0.07;
  s.sphere(lx + CAM[0] * k, ly + CAM[1] * k, lz + (f ? 0.09 : 0.11) + CAM[2] * k, f ? 0.045 : 0.06, flameE[4]);
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.4; s.capsule(lx + Math.cos(a) * 0.09, ly + Math.sin(a) * 0.09, lz, lx + Math.cos(a) * 0.09, ly + Math.sin(a) * 0.09, lz + 0.2, 0.014, brassD); }
  s.cyl(lx, ly, lz - 0.04, lx, ly, lz + 0.01, 0.1, brassD);
  pebbles(s, 2, [[0.2, 0.15, 0.09, 0.07, 0.1, pebA], [-0.15, 0.2, 0.07, 0.06, 0.07, pebC]]);
}, { frames: 2, fps: 5 });

// ── masts ──
const mastPat = (lx: number, ly: number, lz: number) => {
  const a = Math.atan2(ly, lx);
  if (fr(lz / 1.45 + 0.3) < 0.075) return { ramp: R_iron, bias: -1.2 };
  return (vn(a * 2, lz * 0.9, 2) - 0.5) * 1.5 + (fr(a * 1.6 + 0.1 * lz) < 0.12 ? -0.9 : 0);
};
const mastM = mat('wood', { dither: 0.5, pat: mastPat }), sparM = mat('woodPale', { dither: 0.4, bias: -0.8, pat: mastPat });
const sailM = mat('sail', { dither: 0.6, bias: -0.6, pat: (lx, _ly, lz, wx, wy, wz) => (fr(lx * 5.5 + Math.sin(lz * 4) * 0.25) < 0.2 ? -1.0 : 0) + (vn(wx * 2.5, wy * 2.5, wz * 2.5) - 0.5) * 1.3 });
const sailG = mat('sail', { dither: 0.6, bias: -0.9, pat: (_x, _y, _z, wx, wy, wz) => (fr((wx - wy) * 3.5 + vn(wx * 3, wy * 3, 1) * 1.2) < 0.22 ? -1.0 : 0) + (vn(wx * 2.5, wy * 2.5, wz * 2.5) - 0.5) * 1.2 });
P('mast_fallen', 132, 60, 56, (s) => {
  const R = rng(19);
  s.push(mRotZ(0.1));
  // mast: butt (far) → top (near), propped a little by the yard beneath its head
  s.cone(0, -3.0, 0.15, 0, 3.0, 0.36, 0.175, 0.12, mastM);
  for (let i = 0; i < 5; i++) { const a = i * 1.3; s.cone(Math.cos(a) * 0.08, -2.95, 0.15 + Math.sin(a) * 0.08, Math.cos(a) * 0.1, -3.2 - h1(i) * 0.3, 0.14 + Math.sin(a) * 0.1, 0.06, 0.008, mastM); }
  s.box(0, 2.55, 0.37, 0.42, 0.06, 0.05, sparM, 0.02); s.box(0, 2.9, 0.38, 0.17, 0.12, 0.15, woodD, 0.03);     // crosstree + cap
  // yard see-sawed across the mast
  const yz = (x: number) => 0.52 + (x / 1.25) * 0.5;
  s.cone(-1.35, 1.3, yz(-1.35), 2.3, 1.3, yz(2.3), 0.085, 0.06, sparM);
  s.box(0, 1.3, 0.42, 0.1, 0.12, 0.14, ropeM, 0.06);                                                             // lashing
  // torn sail hanging from the raised arm, in tatters
  const strips: [number, number, number, number][] = [[0.45, 0.0, 0.03, 0.1], [0.75, 0.0, -0.04, -0.08], [1.03, 0.22, 0.02, 0.05], [1.32, 0.0, -0.03, 0.12], [1.62, 0.45, 0.03, -0.1], [1.9, 0.1, 0, 0.06], [2.14, 0.9, 0.02, 0]];
  for (const [x, zb, dy, rz] of strips) { const zt = yz(x) - 0.04; s.box(x, 1.3 + dy, (zt + zb) / 2, 0.165, 0.02, (zt - zb) / 2, sailM, 0.02, mRotZ(rz)); }
  // sailcloth slumped over the mast and on the sand
  const cl = new Body(0.16, mRotZ(0.1));
  cl.ell(0.1, 0.3, 0.2, 0.55, 0.6, 0.24); cl.ell(0.6, 0.75, 0.05, 0.6, 0.45, 0.14); cl.ell(-0.45, 0.2, 0.05, 0.4, 0.5, 0.13); cl.ell(1.2, 1.0, 0.02, 0.5, 0.3, 0.1);
  s.pop();
  cl.emit(s, sailG);
  s.push(mRotZ(0.1));
  // rigging
  const rp: V3[] = []; for (let i = 0; i <= 8; i++) { const t = i / 8; rp.push([lerp(2.3, 0.1, t), lerp(1.3, 2.9, t), Math.max(0.03, lerp(yz(2.3), 0.5, t) - Math.sin(t * PI) * 1.25)]); }
  chain(s, rp, 0.024, 0.024, ropeM);
  chain(s, [[0.15, -1.2, 0.3], [0.45, -1.3, 0.04], [0.8, -1.0, 0.03], [0.7, -0.6, 0.03], [1.05, -0.5, 0.03]], 0.024, 0.024, ropeM);
  hang(s, R, 1.75, 1.33, yz(1.75) - 0.06, 0.5, kelpM); hang(s, R, -0.6, 1.3, yz(-0.6) - 0.05, 0.3, grassM);
  s.pop();
  const mb = new Body(0, mRotZ(0.1)); mb.box(0, -0.5, 0.2, 0.15, 2.4, 0.16, 0.14);
  barnacles(s, mb, R, 4, [-0.3, 0.3, -3, 0, 0.1, 0.4], 0.9, 4);
});
const nestM = mat('woodPale', { dither: 0.4, bias: -0.4, pat: (lx, ly) => tone(Math.floor(ly / 0.17)) * 0.8 + (fr(ly / 0.17) * 0.17 < LW ? -1.2 : 0) });
P('mast_stump', 76, 84, 26, (s) => {
  const R = rng(12);
  const M = mMul(mRotY(0.07), mRotX(-0.05));
  s.push(M);
  s.cone(0, 0, -0.1, 0, 0, 3.0, 0.2, 0.14, mastM);
  for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.4; s.cone(Math.cos(a) * 0.07, Math.sin(a) * 0.07, 2.95, Math.cos(a) * 0.09, Math.sin(a) * 0.09, 3.12 + h1(i + 3) * 0.45, 0.055, 0.008, mastM); }
  // crow's-nest fragment: the far side of the platform and its rail are gone
  s.group(0);
  s.cyl(0, 0, 2.02, 0, 0, 2.1, 0.72, nestM);
  s.carveBox(0.55, -1.0, 2.0, 0.9, 0.62, 0.3, woodD, mRotZ(0.35));
  s.carveSphere(-0.72, -0.2, 2.05, 0.25, woodD);
  s.endGroup();
  s.cyl(0, 0, 1.9, 0, 0, 2.02, 0.27, woodD);
  const A0 = 0.1, A1 = 2.9;
  for (let i = 0; i < 5; i++) {
    const a = lerp(A0, A1, i / 4), c = Math.cos(a), sn = Math.sin(a);
    if (i % 2 === 0) s.capsule(c * 0.19, sn * 0.19, 1.5, c * 0.56, sn * 0.56, 2.02, 0.035, woodD);        // brackets
    s.capsule(c * 0.67, sn * 0.67, 2.1, c * 0.7, sn * 0.7, i === 4 ? 2.4 : 2.62, 0.035, sparM);            // rail posts
  }
  const rail: V3[] = [], rail2: V3[] = [];
  for (let i = 0; i <= 10; i++) { const a = lerp(A0, A1 - 0.7, i / 10); rail.push([Math.cos(a) * 0.7, Math.sin(a) * 0.7, 2.62]); rail2.push([Math.cos(a) * 0.69, Math.sin(a) * 0.69, 2.36]); }
  chain(s, rail, 0.035, 0.035, sparM); chain(s, rail2.slice(0, 7), 0.025, 0.025, ropeM);
  s.pop();
  // a shroud still made fast to the seabed, and loose ends
  const e1 = mApply(M, Math.cos(1.5) * 0.7, Math.sin(1.5) * 0.7, 2.6);
  s.capsule(e1[0], e1[1], e1[2], 0.3, 1.5, 0.02, 0.02, ropeM);
  const e2 = mApply(M, Math.cos(0.1) * 0.72, Math.sin(0.1) * 0.72, 2.6);
  hang(s, R, e2[0], e2[1], e2[2], 1.1, ropeM, 0.024);
  const e3 = mApply(M, Math.cos(2.4) * 0.72, Math.sin(2.4) * 0.72, 2.02);
  hang(s, R, e3[0], e3[1], e3[2], 0.8, kelpM); hang(s, R, e3[0] + 0.25, e3[1] + 0.12, e3[2], 0.5, grassM);
  const mb = new Body(0, M); mb.box(0, 0, 0.7, 0.17, 0.17, 0.75, 0.16);
  barnacles(s, mb, R, 5, [-0.3, 0.3, -0.3, 0.3, 0.05, 1.0], 0.9, 4);
});

// ── figurehead ──
const figPat = (lx: number, ly: number, lz: number, wx: number, wy: number, wz: number) => {
  let b = (vn(lx * 7, ly * 7, lz * 1.6) - 0.5) * 0.7;
  if (vn(wx * 2.3 + 5, wy * 2.3, wz * 2.3 + 2) > 0.72) b -= 0.8;                        // weather-darkened patches
  if (wz < 0.14 + vn(wx * 3, wy * 3, 0) * 0.2) b -= 0.9;
  return b;
};
const figM = mat('woodPale', { dither: 0.3, bias: 0.1, pat: figPat });
const figGown = mat('woodPale', {
  dither: 0.4, bias: -0.7, pat: (lx, ly, lz, wx, wy, wz) => {
    const r = figPat(lx, ly, lz, wx, wy, wz) + (fr(Math.atan2(ly, lx) * 2.2 + lz * 0.6) < 0.22 ? -0.9 : 0);       // carved folds
    return vn(wx * 6 + 1, wy * 6, wz * 6) > 0.7 ? { ramp: RI('shellBlue'), bias: r + 0.6 } : r;                      // ghosts of old paint
  },
});
const figHair = mat('woodPale', { dither: 0.3, bias: -1.3, pat: (lx, ly, lz) => (fr(Math.atan2(ly, lx) * 2.6 + lz * 3) < 0.3 ? -0.9 : 0.3) });
const figEye = mat('woodPale', { flat: 0 });
P('figurehead', 52, 52, 18, (s) => {
  const R = rng(6); const S = 1.32;
  const M = mMul(mTrans(0.1, 0.1, -0.3), mMul(mRotZ(0.95), mMul(mRotY(-0.4), mRotX(0.14))));
  const b = new Body(0.05 * S, M, true);
  const e = (x: number, y: number, z: number, rx: number, ry: number, rz: number, m?: Mat, rot?: M34) => b.ell(x * S, y * S, z * S, rx * S, ry * S, rz * S, rot, m);
  e(0, 0, 0.12, 0.3, 0.33, 0.36, figGown);                           // skirts sinking into the sand
  e(0.02, 0, 0.62, 0.18, 0.21, 0.3, figGown);                        // waist
  e(0.03, 0, 0.93, 0.19, 0.28, 0.18);                                // shoulders
  e(0.14, 0.1, 0.89, 0.085, 0.09, 0.085, figGown); e(0.14, -0.1, 0.89, 0.085, 0.09, 0.085, figGown);
  e(0.01, 0, 1.13, 0.07, 0.07, 0.1);                                 // neck
  e(0.04, 0, 1.33, 0.145, 0.135, 0.165);                             // head, lifted to the sky
  e(-0.07, 0, 1.38, 0.17, 0.175, 0.155, figHair);                    // hair
  e(-0.17, 0, 1.08, 0.12, 0.2, 0.32, figHair);
  e(0.0, 0, 1.48, 0.15, 0.16, 0.08, figHair);
  e(0.05, 0.17, 1.12, 0.075, 0.06, 0.3, figHair); e(0.05, -0.17, 1.12, 0.075, 0.06, 0.3, figHair);    // locks falling over the shoulders
  e(0.03, 0.31, 0.8, 0.075, 0.075, 0.2); e(0.03, -0.31, 0.8, 0.075, 0.075, 0.2);                      // upper arms
  e(0.16, 0.16, 0.7, 0.062, 0.2, 0.062, undefined, mRotX(-0.5)); e(0.16, -0.16, 0.7, 0.062, 0.2, 0.062, undefined, mRotX(0.5));   // forearms: hands clasped at the breast
  e(0.21, 0, 0.8, 0.07, 0.085, 0.07);
  b.cEll(0.2 * S, 0.058 * S, 1.35 * S, 0.06, 0.04, 0.036, undefined, figEye);
  b.cEll(0.2 * S, -0.058 * S, 1.35 * S, 0.06, 0.04, 0.036, undefined, figEye);
  b.emit(s, figM);
  barnacles(s, b, R, 4, [-0.4, 0.5, -0.4, 0.5, 0.06, 0.7], 0.85, 4);
});

// ── rowboat ──
const R_teal = RI('oilTeal');
const boatOut = mat('woodPale', {
  dither: 0.5, bias: -0.5, pat: (lx, ly, lz, wx, wy, wz) => {
    const th = Math.atan2(-lz / 0.44, Math.abs(ly) / 0.52); const g = th / (PI / 2) * 5;
    let b = tone(Math.floor(g) * 3 + Math.floor(lx / 0.9 + 2)) * 0.8 + (vn(wx * 3, wy * 3, wz * 3) - 0.5) * 0.8;
    if (fr(g) < 0.2) b -= 1.1;
    if (g < 1) return { ramp: R_teal, bias: b - 0.6 };                                  // faded paint on the sheer strake
    return b;
  },
});
const boatIn = mat('woodPale', { dither: 0.4, bias: -1.5, pat: (lx, ly, lz) => (fr(lx / 0.3) * 0.3 < 0.06 ? 0.9 : 0) + (fr(Math.atan2(-lz, Math.abs(ly)) * 3) < 0.15 ? -0.6 : 0) });
const oarM = mat('woodPale', { bias: -0.2 });
P('rowboat', 84, 36, 36, (s) => {
  const M = mMul(mTrans(0, 0, -0.05), mMul(mRotZ(-0.42), mMul(mRotX(-0.24), mRotY(-0.04))));
  const b = new Body(0, M);
  b.ell(0, 0, 0.44, 1.32, 0.52, 0.44);
  b.cEll(0, 0, 0.44, 1.25, 0.45, 0.385, undefined, boatIn);
  b.cBox(0, 0, 0.47 + 2, 4, 4, 2, undefined, woodL);
  b.cBox(-1.05 - 2, 0, 0, 2, 2, 2, undefined, woodD);
  b.cEll(0.72, 0.5, 0.26, 0.2, 0.3, 0.16, mRotZ(0.3), woodD);              // stove-in plank
  b.emit(s, boatOut);
  s.push(M);
  s.group(0);
  s.box(-1.03, 0, 0.26, 0.03, 0.3, 0.19, mat('woodPale', { bias: -1, pat: boxPlank(0.14, 9, 0.5) }), 0.01);   // transom
  s.pop(); bury(s, woodD); s.endGroup();
  s.push(M);
  for (const x of [-0.45, 0.3]) s.box(x, 0, 0.33, 0.09, 0.42 * Math.sqrt(1 - (x / 1.25) ** 2) + 0.03, 0.025, oarM, 0.01);  // thwarts
  s.box(0.95, 0, 0.36, 0.12, 0.2, 0.02, oarM, 0.01);                       // bow seat
  // one oar still shipped across the gunwale
  s.capsule(-0.7, -0.2, 0.36, 0.5, 0.75, 0.62, 0.03, oarM);
  s.box(0.63, 0.86, 0.645, 0.2, 0.07, 0.016, oarM, 0.015, mMul(mRotZ(0.63), mRotY(-0.18)));
  s.pop();
  // the other lying in the sand
  s.capsule(-0.9, 0.95, 0.035, 0.55, 1.2, 0.035, 0.03, oarM);
  s.box(0.72, 1.23, 0.03, 0.2, 0.07, 0.016, oarM, 0.015, mRotZ(0.17));
  // painter rope trailing from the bow
  const bow = mApply(M, 1.28, 0, 0.44);
  chain(s, [bow, [bow[0] + 0.2, bow[1] + 0.12, 0.1], [bow[0] + 0.35, bow[1] + 0.4, 0.03], [bow[0] + 0.15, bow[1] + 0.62, 0.03]], 0.024, 0.024, ropeM);
});

// ── the diver ──
const canvasM = mat('rope', { dither: 0.6, bias: -0.7, pat: (_x, _y, _z, wx, wy, wz) => (vn(wx * 5, wy * 5, wz * 5) - 0.5) * 1.2 + (vn(wx * 2, wy * 2 + 3, wz * 2) > 0.66 ? -0.8 : 0) });
const helmM = mat('brass', { spec: 1.3, dither: 0.4, bias: -0.3, pat: (_x, _y, _z, wx, wy, wz) => (vn(wx * 7 + 3, wy * 7, wz * 7) > 0.66 ? { ramp: R_teal, bias: -0.3 } : 0) });
const bootM = mat('iron', { bias: -1.6, dither: 0.4 }), gloveM = mat('leather', { bias: 0.3 });
const polypM = mat('bloom', { bias: 0.3 }), polypD = mat('bloomDeep', { bias: 0.6 });
function polyps(s: Scene, R: () => number, x: number, y: number, z: number, n: number, dir: V3, len: number, spread: number) {
  for (let i = 0; i < n; i++) {
    const d = norm([dir[0] + (R() - 0.5) * spread, dir[1] + (R() - 0.5) * spread, dir[2] + (R() - 0.5) * spread + 0.25]);
    const l = len * (0.5 + R() * 0.7);
    const bx = x + (R() - 0.5) * 0.1, by = y + (R() - 0.5) * 0.1, bz = z + (R() - 0.5) * 0.06;
    const tip: V3 = [bx + d[0] * l, by + d[1] * l, bz + d[2] * l + l * 0.25];
    chain(s, [[bx, by, bz], [bx + d[0] * l * 0.6, by + d[1] * l * 0.6, bz + d[2] * l * 0.6], tip], 0.035, 0.022, i % 3 === 2 ? polypD : polypM);
    s.sphere(tip[0], tip[1], tip[2], 0.036, glimE[i % 2 ? 3 : 4]);
  }
}
P('divesuit', 64, 40, 22, (s) => {
  const R = rng(13);
  const F = mMul(mTrans(0.3, -0.25, 0), mRotZ(1.9));
  s.push(F);
  s.group(0.06);
  s.ellipsoid(0, 0, 0.19, 0.22, 0.25, 0.19, canvasM);                                   // seat
  s.roundCone(0, 0, 0.22, -0.1, 0.03, 0.72, 0.23, 0.25, canvasM);                       // torso, sagging back
  s.capsule(0.05, -0.14, 0.15, 0.6, -0.2, 0.14, 0.125, canvasM);                        // legs straight out in the sand
  s.capsule(0.6, -0.2, 0.14, 1.08, -0.3, 0.1, 0.105, canvasM);
  s.capsule(0.05, 0.14, 0.15, 0.5, 0.2, 0.36, 0.125, canvasM);                          // one knee drawn up
  s.capsule(0.5, 0.2, 0.36, 0.85, 0.22, 0.12, 0.105, canvasM);
  s.capsule(-0.1, -0.31, 0.68, 0.0, -0.42, 0.36, 0.09, canvasM);                        // arms hanging
  s.capsule(0.0, -0.42, 0.36, 0.25, -0.46, 0.1, 0.08, canvasM);
  s.capsule(-0.1, 0.31, 0.68, -0.05, 0.44, 0.38, 0.09, canvasM);
  s.capsule(-0.05, 0.44, 0.38, 0.16, 0.52, 0.14, 0.08, canvasM);
  s.endGroup();
  s.ellipsoid(1.16, -0.31, 0.17, 0.1, 0.09, 0.18, bootM); s.ellipsoid(0.97, 0.23, 0.11, 0.17, 0.09, 0.11, bootM);   // lead boots
  s.sphere(0.3, -0.47, 0.07, 0.085, gloveM);
  s.cyl(0.1, 0.5, 0.2, 0.16, 0.52, 0.14, 0.095, brassD);                                 // cuff ring, no hand in it
  // corselet + helmet, lolling to one side
  s.ellipsoid(-0.1, 0, 0.78, 0.27, 0.33, 0.13, helmM, mRotY(-0.15));
  s.torus(-0.08, 0, 0.87, 0.17, 0.04, brassD, mRotY(-0.1));
  const hc: V3 = [-0.04, 0.02, 1.07], fd: V3 = norm([0.68, -0.6, -0.22]);
  s.sphere(hc[0], hc[1], hc[2], 0.25, helmM);
  s.cyl(hc[0] + fd[0] * 0.17, hc[1] + fd[1] * 0.17, hc[2] + fd[2] * 0.17, hc[0] + fd[0] * 0.285, hc[1] + fd[1] * 0.285, hc[2] + fd[2] * 0.285, 0.135, brassD);
  s.cyl(hc[0] + fd[0] * 0.2, hc[1] + fd[1] * 0.2, hc[2] + fd[2] * 0.2, hc[0] + fd[0] * 0.295, hc[1] + fd[1] * 0.295, hc[2] + fd[2] * 0.295, 0.095, inkM);
  for (const sd of [-1, 1]) { const px = fd[1] * sd, py = -fd[0] * sd; s.cyl(hc[0] + px * 0.19, hc[1] + py * 0.19, hc[2] + 0.02, hc[0] + px * 0.28, hc[1] + py * 0.28, hc[2] + 0.02, 0.085, brassD); s.cyl(hc[0] + px * 0.2, hc[1] + py * 0.2, hc[2] + 0.02, hc[0] + px * 0.29, hc[1] + py * 0.29, hc[2] + 0.02, 0.055, inkM); }
  s.cyl(hc[0] - 0.05, hc[1], hc[2] + 0.2, hc[0] - 0.06, hc[1], hc[2] + 0.28, 0.06, brassD);
  chain(s, [[hc[0] - 0.2, -0.08, hc[2] + 0.05], [-0.45, -0.15, 0.9], [-0.6, -0.1, 0.4], [-0.7, 0.15, 0.05], [-0.95, 0.4, 0.04]], 0.04, 0.04, mat('leather', { bias: -0.3 }));   // severed air hose
  s.pop();
  // the Bloom: out of the collar and the empty sleeve
  const c1 = mApply(F, -0.02, 0.2, 0.9), c2 = mApply(F, 0.2, 0.55, 0.12), c3 = mApply(F, 0.1, -0.12, 0.88);
  polyps(s, R, c1[0], c1[1], c1[2], 6, [0.3, 0.5, 0.5], 0.32, 0.8);
  polyps(s, R, c3[0], c3[1], c3[2], 3, [0.5, 0.2, 0.5], 0.2, 0.6);
  polyps(s, R, c2[0], c2[1], c2[2], 7, [0.3, 0.7, 0.15], 0.32, 0.9);
});

// ── Bloom egg-pods ──
const podShell = mat('bloom', { spec: 1.8, dither: 0.6, bias: -0.9, pat: (lx, ly) => (fr(Math.atan2(ly, lx) * 1.4) < 0.14 ? -1.1 : 0) });
const podBase = mat('bloomDeep', { dither: 0.5, bias: 0.3 }), podNuc = mat('bloomDeep', { flat: 0 }), podHusk = mat('bloomDeep', { flat: 0 });
function pod(s: Scene, x: number, y: number, r: number, h: number, az: number, ln: number, lv: number, burst = false) {
  const cx = x + Math.cos(az) * ln, cy = y + Math.sin(az) * ln, cz = h + r * 1.2;
  s.group(0.05);
  s.roundCone(x, y, 0, cx, cy, h + r * 0.35, r * 0.6, r * 0.42, podBase);
  s.ellipsoid(x, y, 0, r * 1.5, r * 1.4, 0.06, podBase);
  s.endGroup();
  if (burst) {
    s.group(0); s.ellipsoid(cx, cy, cz, r, r, r * 1.3, podShell);
    s.carveSphere(cx + CAM[0] * r * 0.8, cy + CAM[1] * r * 0.8, cz + r * 1.0, r * 0.8, podHusk); s.carveSphere(cx + CAM[0] * r * 0.9 + SCR[0] * r * 0.4, cy + CAM[1] * r * 0.9 + SCR[1] * r * 0.4, cz + r * 0.2, r * 0.45, podHusk); s.endGroup();
    return;
  }
  s.ellipsoid(cx, cy, cz, r, r, r * 1.3, podShell);
  const rc = r * [0.52, 0.62, 0.74][lv], D = r * 1.065 - rc * 0.8;
  s.sphere(cx + CAM[0] * D, cy + CAM[1] * D, cz + CAM[2] * D - r * 0.1, rc, glimE[[2, 3, 3][lv]]);
  const r2 = rc * [0.5, 0.6, 0.7][lv], D2 = r * 1.09 - r2 * 0.8;
  s.sphere(cx + CAM[0] * D2, cy + CAM[1] * D2, cz + CAM[2] * D2 - r * 0.1, r2, glimE[[3, 4, 4][lv]]);
  if (r > 0.2) s.ellipsoid(cx + CAM[0] * (r * 1.1) + SCR[0] * r * 0.06, cy + CAM[1] * (r * 1.1) + SCR[1] * r * 0.06, cz + CAM[2] * r * 1.1 - r * 0.14, r * 0.13, r * 0.13, r * 0.2, podNuc);  // something curled inside
}
function podCluster(s: Scene, f: number, seed: number, list: [number, number, number, number, number, number, number, boolean?][], roots: number, reach: number) {
  const R = rng(seed);
  for (let i = 0; i < roots; i++) {
    const a = i / roots * TAU + R() * 0.5, l = reach * (0.7 + R() * 0.5), k = (R() - 0.5) * 0.8;
    chain(s, [[Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.03], [Math.cos(a + k * 0.5) * l * 0.6, Math.sin(a + k * 0.5) * l * 0.6, 0.04], [Math.cos(a + k) * l, Math.sin(a + k) * l, 0.01]], 0.055, 0.02, podBase);
    if (i % 2 === 0) s.sphere(Math.cos(a + k * 0.5) * l * 0.6, Math.sin(a + k * 0.5) * l * 0.6, 0.07, 0.03, glimE[2 + ((f + i) % 2)]);
  }
  for (const [x, y, r, h, az, ln, ph, burst] of list) pod(s, x, y, r, h, az, ln, [0, 1, 2, 1][(f + ph) % 4], burst);
}
P('bloom_pod1', 48, 30, 18, (s, f) => podCluster(s, f, 3, [
  [-0.05, -0.12, 0.2, 0.22, 2.5, 0.06, 0], [0.24, 0.02, 0.15, 0.1, 0, 0.06, 1], [-0.27, 0.1, 0.13, 0.05, 3, 0.05, 2], [0.02, 0.24, 0.11, 0.02, 1.4, 0.03, 3], [0.3, -0.25, 0.09, 0.02, 5.5, 0.02, 2],
], 6, 0.55), { frames: 4, fps: 3 });
P('bloom_pod2', 64, 40, 22, (s, f) => podCluster(s, f, 8, [
  [-0.1, -0.2, 0.3, 0.3, 2.4, 0.1, 0], [0.34, -0.1, 0.2, 0.18, 5.9, 0.1, 2], [-0.42, 0.08, 0.18, 0.1, 3.2, 0.08, 1], [0.12, 0.2, 0.2, 0.05, 1.0, 0.05, 3, true],
  [-0.2, 0.36, 0.12, 0.03, 2, 0.03, 2], [0.45, 0.25, 0.11, 0.03, 0.3, 0.03, 0], [0.55, -0.32, 0.09, 0.02, 0, 0.02, 1],
], 8, 0.8), { frames: 4, fps: 3 });

// ── vent ──
const R_gold = RI('shellGold');
const ventM = mat('slate', {
  dither: 0.9, bias: 1.0, pat: (_x, _y, _z, wx, wy, wz) => {
    const n = vn(wx * 3.5, wy * 3.5, wz * 5);
    let b = (n - 0.5) * 1.6; if (fr(wz * 4.2 + n * 1.6) < 0.25) b -= 1.0;
    if (wz < 0.12) b -= 0.8;
    const side = Math.hypot(wx - 0.56, wy - 0.3) < 0.24 && wz > 0.5 + n * 0.2;
    if ((wz > 1.22 + n * 0.25 || side) && vn(wx * 7, wy * 7, wz * 4) > 0.4) return { ramp: R_gold, bias: b - 1.2 };    // sulphur crust at the lips
    if (vn(wx * 2.2 + 4, wy * 2.2, wz * 1.6) > 0.7) return { ramp: R_rust, bias: b - 0.6 };                              // mineral stain
    return b;
  },
});
P('vent', 52, 44, 20, (s, f) => {
  const R = rng(31);
  const glow = flameE[[3, 4, 3, 2][f]];
  const b = new Body(0.14);
  b.box(0, 0, 0.18, 0.46, 0.42, 0.3, 0.12, rot3(R, 0.2)); b.box(-0.1, 0.12, 0.55, 0.3, 0.28, 0.3, 0.1, rot3(R, 0.25)); b.box(0.1, -0.05, 0.7, 0.24, 0.25, 0.3, 0.1, rot3(R, 0.25));
  b.box(0.06, -0.02, 1.05, 0.2, 0.19, 0.3, 0.09, rot3(R, 0.2)); b.ell(0.05, 0, 1.34, 0.2, 0.19, 0.2);
  b.box(0.54, 0.29, 0.2, 0.2, 0.2, 0.3, 0.09, rot3(R, 0.25)); b.ell(0.56, 0.3, 0.52, 0.16, 0.16, 0.2); b.box(-0.45, 0.32, 0.1, 0.24, 0.2, 0.18, 0.08, rot3(R, 0.3)); b.box(0.2, -0.5, 0.1, 0.2, 0.18, 0.16, 0.08, rot3(R, 0.3));
  b.cEll(0.05, 0, 1.52, 0.13, 0.125, 0.26, undefined, glow);
  b.cEll(0.56, 0.3, 0.74, 0.085, 0.085, 0.16, undefined, flameE[[2, 3, 4, 3][f]]);
  b.emit(s, ventM);
  // molten seams running down from the lip
  const R2 = rng(5);
  for (const h of surf(b, R2, 2, [0.0, 0.25, 0.0, 0.25, 1.2, 1.4])) drape(s, b, R2, h.p, 0.32, flameE[2], 0.018);
  // glow in the throat + embers
  s.ellipsoid(0.05, 0, 1.46, 0.1, 0.1, 0.07 + (f % 2) * 0.03, flameE[4]);
  for (let i = 0; i < 4; i++) {
    const t = fr(f / 4 + i * 0.27), a = i * 2.1;
    s.sphere(0.05 + Math.cos(a) * 0.08 * t + SCR[0] * 0.12 * t * t, Math.sin(a) * 0.08 * t + SCR[1] * 0.12 * t * t, 1.56 + t * 0.6, 0.035 * (1 - t * 0.6), flameE[t < 0.4 ? 4 : t < 0.75 ? 3 : 2]);
  }
  pebbles(s, 12, [[-0.1, 0.62, 0.1, 0.08, 0.1, pebC], [0.8, -0.1, 0.08, 0.07, 0.08, pebC]]);
}, { frames: 4, fps: 6 });

// ── bones ──
const bnM = mat('bone', { dither: 0.5, bias: -0.3, pat: (_x, _y, _z, wx, wy, wz) => (vn(wx * 5, wy * 5, wz * 5) - 0.5) * 1.0 + (wz < 0.05 ? -0.8 : 0) });
function longBone(s: Scene, a: V3, b: V3, r: number, m: Mat) {
  const d = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); let u = norm(cross(d, [0, 0, 1]));
  s.group(0.04);
  s.capsule(a[0], a[1], a[2], b[0], b[1], b[2], r, m);
  for (const e of [a, b]) for (const sd of [-1, 1]) s.sphere(e[0] + u[0] * r * 0.9 * sd, e[1] + u[1] * r * 0.9 * sd, e[2] + u[2] * r * 0.9 * sd, r * 1.35, m);
  bury(s, m); s.endGroup();
}
function ribFlat(s: Scene, x: number, y: number, az: number, R0: number, arc: number, r: number, m: Mat, rise = 0) {
  const pts: V3[] = []; const N = 6;
  for (let i = 0; i <= N; i++) { const a = az + arc * (i / N - 0.5); pts.push([x + Math.cos(a) * R0 - Math.cos(az) * R0, y + Math.sin(a) * R0 - Math.sin(az) * R0, r + rise * Math.sin(i / N * PI)]); }
  s.group(0.02); chain(s, pts, r, r * 0.5, m); bury(s, m); s.endGroup();
}
function vertebra(s: Scene, x: number, y: number, az: number, r: number, m: Mat) {
  s.group(0.03);
  s.cyl(x - Math.cos(az) * r * 0.5, y - Math.sin(az) * r * 0.5, r * 0.8, x + Math.cos(az) * r * 0.5, y + Math.sin(az) * r * 0.5, r * 0.8, r, m, 0.03);
  s.roundCone(x, y, r * 1.4, x, y, r * 2.5, r * 0.4, r * 0.2, m);
  for (const sd of [-1, 1]) s.roundCone(x, y, r * 0.9, x - Math.sin(az) * r * 1.9 * sd, y + Math.cos(az) * r * 1.9 * sd, r * 0.7, r * 0.4, r * 0.2, m);
  bury(s, m); s.endGroup();
}
P('bones1', 64, 22, 26, (s) => {
  longBone(s, [-0.75, -0.1, 0.09], [0.25, -0.45, 0.09], 0.075, bnM);
  longBone(s, [0.15, 0.55, 0.07], [0.85, 0.05, 0.16], 0.06, bnM);
  ribFlat(s, -0.5, 0.45, 2.0, 0.55, 1.9, 0.055, bnM);
  ribFlat(s, -0.15, 0.25, 1.9, 0.5, 1.7, 0.05, bnM, 0.12);
  ribFlat(s, 0.7, -0.5, 5.2, 0.45, 1.6, 0.05, bnM);
  vertebra(s, -0.1, -0.05, 0.4, 0.11, bnM); vertebra(s, 0.3, 0.12, 0.7, 0.1, bnM); vertebra(s, -0.85, 0.5, 2.0, 0.09, bnM);
});
P('bones2', 60, 34, 24, (s) => {
  // a small carcass: spine, a few ribs still standing, skull
  for (let i = 0; i < 5; i++) vertebra(s, -0.7 + i * 0.27, 0.02 * (i % 2 ? 1 : -1), 0.05, 0.095, bnM);
  s.group(0.025);
  const sp: [number, number, number, number, number][] = [[-0.6, 0.34, 0.6, 1.3, 1.3], [-0.3, 0.42, 0.85, 1.35, 0.7], [0.0, 0.44, 0.9, 0.9, 1.35], [0.3, 0.38, 0.7, 1.3, 1.2]];
  for (const [t, W, H, a, c] of sp) { rib(s, 0, t, -1, W, H, a, 0.06, 0.1, bnM); rib(s, 0, t, 1, W, H, c, 0.06, 0.1, bnM); }
  bury(s, bnM); s.endGroup();
  const b = new Body(0.06, mMul(mTrans(0.78, 0.05, 0), mRotZ(0.25)));
  b.ell(0, 0, 0.15, 0.21, 0.18, 0.17); b.ell(0.27, 0, 0.09, 0.22, 0.11, 0.09);
  b.cEll(0.08, 0.16, 0.18, 0.065, 0.06, 0.06, undefined, whaleIn);
  b.emit(s, bnM);
  longBone(s, [-0.5, 0.75, 0.07], [0.2, 0.62, 0.07], 0.055, bnM);
});

// ───────────────────────────── HULL SECTIONS ─────────────────────────────
// Ship space: +x = toward the bow, +y = starboard, +z = up, origin on the centreline at deck level.
// The hull is a hollowed ellipsoid (semi-axes A,B,C) cut into sections by carve boxes; ribs/keel are separate timbers.
const TH = 0.13;
const hullOutPat = (B: number, C: number, NS = 14) => (lx: number, ly: number, lz: number, wx: number, wy: number, wz: number) => {
  const g = (Math.atan2(-lz / C, ly / B) / PI) * NS + 60, si = Math.floor(g);
  const xo = lx / 1.9 + h1(si) * 9;
  let b = tone(si * 7 + Math.floor(xo)) * 1.1 + (vn(wx * 1.3, wy * 1.3, wz * 1.3) - 0.5) * 0.9;
  if (fr(g) < 0.15) b -= 1.2; else if (fr(xo) < 0.028) b -= 1.0;
  if (wz < 0.3 + vn(wx * 1.1 + 3, wy * 1.1, 2) * 0.9) return { ramp: R_woodWet, bias: b + 0.9 };          // soaked below
  if (vn(wx * 2.4 + 9, wy * 2.4, wz * 2.4) > 0.75) return { ramp: R_kelp, bias: b + 0.2 };                 // algae bloom
  return b;
};
const hullInPat = (B: number, C: number, NS = 12) => (lx: number, ly: number, lz: number, wx: number, wy: number, wz: number) => {
  const g = (Math.atan2(-lz / C, ly / B) / PI) * NS + 60;
  return tone(Math.floor(g)) * 0.7 + (fr(g) < 0.16 ? -1.0 : 0) + (vn(wx * 1.6, wy * 1.6, wz * 1.6) - 0.5) * 0.8;
};
const hullEdge = mat('wood', { bias: -1.4 });
const ribM = mat('woodPale', { dither: 0.4, bias: -1.0, pat: (lx, ly, lz) => (vn(lx * 9, ly * 9, lz * 1.3) - 0.5) * 1.1 });
const beamM = mat('wood', { dither: 0.4, bias: -0.6, pat: (lx, ly, lz) => (vn(lx * 9, ly * 9, lz * 1.3) - 0.5) * 1.1 });
const deckM = mat('woodPale', { dither: 0.5, bias: -1.2, pat: (lx, ly, _lz, wx, wy, wz) => { const c = ly / 0.2; return tone(Math.floor(c) * 5 + Math.floor(lx / 1.3 + h1(Math.floor(c)) * 5)) * 1.0 + (fr(c) * 0.2 < LW ? -1.2 : 0) + (vn(wx * 2, wy * 2, wz * 2) - 0.5) * 0.8; } });
interface RibSpec { x: number; f0: number; f1: number; up0?: number; up1?: number }
interface HullCfg { A: number; B: number; C: number; M: M34; out: Mat; inn: Mat; ribs: RibSpec[]; keel?: [number, number]; beams?: [number, number, number][]; cut: (sk: Body) => void }
function mkHull(A: number, B: number, C: number): { out: Mat; inn: Mat } {
  return { out: mat('wood', { dither: 0.7, pat: hullOutPat(B, C) }), inn: mat('woodWet', { dither: 0.6, bias: 0.2, pat: hullInPat(B, C) }) };
}
/** remove the half-space beyond x (sign −1: aft of x, +1: forward of x) with a slanted break */
function cutX(b: Body, x: number, sign: number, az = 0, ay = 0, m: Mat = hullEdge) {
  const r = mMul(mRotZ(az), mRotY(ay)); const c = mApply(r, sign * 12, 0, 0);
  b.cBox(x + c[0], c[1], c[2], 12, 12, 12, r, m);
}
function hullSkin(c: HullCfg): Body {
  const sk = new Body(0, c.M);
  sk.ell(0, 0, 0, c.A, c.B, c.C);
  sk.cEll(0, 0, 0, c.A - TH, c.B - TH, c.C - TH, undefined, c.inn);
  c.cut(sk);
  return sk;
}
function hullFrames(s: Scene, c: HullCfg) {
  const br = c.B - TH - 0.03, cr = c.C - TH - 0.03;
  s.push(c.M); s.group(0.03);
  for (const r of c.ribs) {
    const k = Math.sqrt(Math.max(0.02, 1 - (r.x / c.A) ** 2)); const pts: V3[] = [];
    if (r.up0) pts.push([r.x, br * k * 0.97, r.up0]);
    const n = Math.max(2, Math.round((r.f1 - r.f0) / 0.28));
    for (let i = 0; i <= n; i++) { const f = lerp(r.f0, r.f1, i / n); pts.push([r.x, br * k * Math.cos(f), -cr * k * Math.sin(f)]); }
    if (r.up1) pts.push([r.x, -br * k * 0.97, r.up1]);
    for (let i = 0; i < pts.length - 1; i++) s.capsule(pts[i][0], pts[i][1], pts[i][2], pts[i + 1][0], pts[i + 1][1], pts[i + 1][2], 0.085, ribM);
  }
  if (c.keel) {
    const pts: V3[] = []; for (let i = 0; i <= 8; i++) { const x = lerp(c.keel[0], c.keel[1], i / 8); pts.push([x, 0, -(c.C + 0.04) * Math.sqrt(Math.max(0.01, 1 - (x / c.A) ** 2))]); }
    chain(s, pts, 0.13, 0.13, beamM);
  }
  for (const [x, y0, y1] of c.beams ?? []) { const k = Math.sqrt(1 - (x / c.A) ** 2); s.box(x, (y0 + y1) / 2 * br * k, -0.14, 0.085, Math.abs(y1 - y0) / 2 * br * k, 0.085, beamM, 0.02); }
  s.pop(); bury(s, ribM); s.endGroup();
}
/** weed hanging from points given in ship space */
function hullWeed(s: Scene, R: () => number, M: M34, pts: [number, number, number, number][]) {
  for (const [x, y, z, len] of pts) { const p = mApply(M, x, y, z - 0.12); p[0] += CAM[0] * 0.1; p[1] += CAM[1] * 0.1; if (p[2] > 0.3) hang(s, R, p[0], p[1], p[2], Math.min(len, p[2] - 0.05), R() < 0.25 ? grassM : R() < 0.6 ? kelpD : kelpM, 0.045); }
}
const ribsEvery = (x0: number, x1: number, step: number, f: (x: number, i: number) => Omit<RibSpec, 'x'>): RibSpec[] => { const o: RibSpec[] = []; let i = 0; for (let x = x0; x <= x1 + 1e-6; x += step) o.push({ x, ...f(x, i++) }); return o; };

// ── mid section 1: lying on its side, open toward the viewer — you look into the ribbed hold ──
const HM1 = mkHull(6.2, 1.75, 2.05);
const hullMid1: HullCfg = {
  A: 6.2, B: 1.75, C: 2.05, ...HM1,
  M: mMul(mTrans(0.1, 0.2, 1.62), mMul(mRotZ(0.08), mRotX(-0.46))),
  cut: (sk) => {
    sk.cBox(0, 0, 12.02, 20, 20, 12, undefined, hullEdge);
    cutX(sk, -2.75, -1, 0.18, 0.12); cutX(sk, 2.85, 1, -0.22, -0.1);
    sk.cEll(-2.7, -1.5, -0.7, 0.5, 0.7, 0.55, undefined, hullEdge); sk.cEll(2.8, -1.3, -1.2, 0.55, 0.6, 0.5, undefined, hullEdge);
    sk.cBox(1.15, -2.0, -0.2, 0.95, 1.0, 0.62, mRotY(0.12), hullEdge);            // far side: planking gone up top, bare ribs
    sk.cEll(-1.2, -1.75, -0.95, 0.42, 0.6, 0.3, undefined, hullEdge);             // shot hole
    sk.cEll(0.5, 1.75, -0.1, 1.25, 0.8, 0.85, undefined, hullEdge);               // near side stove in: you see into the hold
    sk.cEll(-1.75, 1.7, -0.75, 0.3, 0.5, 0.26, undefined, hullEdge);
    sk.cEll(2.75, 1.6, -0.3, 0.5, 0.6, 0.7, undefined, hullEdge);
  },
  ribs: ribsEvery(-2.45, 2.6, 0.63, (x, i) => ({ f0: 0, f1: PI, up1: [0.25, 0, 0.5, 0, 0.3, 0.75, 0.6, 0.9, 0][i] || undefined, up0: [0, 0.3, 0, 0, 0.5, 0.2, 0, 0, 0.3][i] || undefined })),
  keel: [-2.9, 3.0],
  beams: [[-1.19, -1, 1], [1.33, -1, -0.1], [0.07, 0.35, 1]],
};
P('hull_mid1', 220, 110, 80, (s) => {
  const R = rng(51); const c = hullMid1; const sk = hullSkin(c);
  sk.emit(s, c.out);
  hullFrames(s, c);
  barnacles(s, sk, R, 18, [-3, 3, -1.5, 2.2, 0.1, 1.1], 1, 6);
  hullWeed(s, R, c.M, [[-2.2, -1.7, 0, 1.2], [-1.6, -1.7, 0, 0.8], [-0.4, -1.7, 0, 1.4], [0.2, -1.7, 0, 0.7], [0.72, -1.6, 0.45, 1.0], [1.98, -1.6, 0.7, 1.3], [2.5, -1.6, 0, 0.9], [1.33, -0.9, -0.2, 0.8], [-1.19, 0.3, -0.2, 0.7], [-2.3, 1.75, 0, 0.5], [1.9, 1.75, 0, 0.6]]);
});

// ── mid section 2: turned turtle — keel up, planking holed, the far end stripped to the ribs ──
const HM2 = mkHull(6.2, 1.75, 2.05);
const hullMid2: HullCfg = {
  A: 6.2, B: 1.75, C: 2.05, ...HM2,
  M: mMul(mTrans(-0.1, -0.5, 0.82), mMul(mRotZ(-0.32), mRotX(2.5))),
  cut: (sk) => {
    sk.cBox(0, 0, 12.15, 20, 20, 12, undefined, hullEdge);
    cutX(sk, -2.7, -1, -0.2, 0.15); cutX(sk, 2.95, 1, 0.15, 0.1);
    sk.cEll(-2.65, -0.9, -1.6, 0.5, 0.6, 0.6, undefined, hullEdge);
    sk.cBox(2.5, -0.6, -1.6, 0.62, 1.5, 1.2, mRotZ(0.12), hullEdge);              // stripped end
    sk.cEll(0.35, -0.75, -1.85, 0.62, 0.5, 0.5, mRotZ(0.3), hullEdge);            // holes in the bottom
    sk.cEll(-1.35, -1.45, -1.1, 0.4, 0.5, 0.45, undefined, hullEdge);
    sk.cEll(1.1, -1.7, -0.5, 0.3, 0.5, 0.3, undefined, hullEdge);
    sk.cEll(-0.6, 0.25, -2.0, 0.3, 0.26, 0.4, undefined, hullEdge);
  },
  ribs: ribsEvery(-2.4, 2.8, 0.65, () => ({ f0: 0, f1: PI })),
  keel: [-3.0, 3.1],
};
P('hull_mid2', 200, 100, 70, (s) => {
  const R = rng(77); const c = hullMid2; const sk = hullSkin(c);
  sk.emit(s, c.out);
  hullFrames(s, c);
  barnacles(s, sk, R, 22, [-3, 3, -2.2, 2.2, 0.1, 2.4], 1, 6);
  for (const h of surf(sk, R, 7, [-2.6, 2.6, -1.5, 1.5, 1.4, 2.8], (p, n) => n[2] > 0.2)) drape(s, sk, R, h.p, 0.7 + R() * 0.9, R() < 0.4 ? grassM : kelpM, 0.05);
});

// ── bow: stem and bowsprit stump in the air, the hold open to the sky ──
const HB = mkHull(6.4, 1.65, 1.95);
const hullBow: HullCfg = {
  A: 6.4, B: 1.65, C: 1.95, ...HB,
  M: mMul(mTrans(0, 0.2, 1.42), mMul(mRotZ(-0.72), mMul(mRotY(-0.1), mMul(mRotX(-0.5), mTrans(-3.9, 0, 0))))),
  cut: (sk) => {
    sk.cBox(0, 0, 12.3, 20, 20, 12, undefined, hullEdge);
    sk.cBox(1.0, 0, 6.02, 3.4, 6, 6, undefined, hullEdge);                         // waist lower than the forecastle
    cutX(sk, 1.25, -1, 0.22, -0.15);
    sk.cEll(1.3, -1.2, -0.9, 0.5, 0.7, 0.6, undefined, hullEdge); sk.cEll(1.3, 1.5, -0.4, 0.6, 0.6, 0.7, undefined, hullEdge);
    sk.cEll(2.5, 1.65, -0.1, 0.55, 0.8, 0.5, undefined, hullEdge);                // near side stove in
    sk.cBox(2.9, -1.9, -0.1, 0.8, 1.0, 0.5, mRotY(-0.1), hullEdge);               // far side bare
    sk.cEll(5.35, 0.85, -0.25, 0.16, 0.4, 0.16, undefined, hullEdge);             // hawse hole
    sk.cEll(4.3, 1.3, -1.0, 0.3, 0.5, 0.25, undefined, hullEdge);
  },
  ribs: ribsEvery(1.55, 5.5, 0.62, (x, i) => ({ f0: 0, f1: PI, up1: [0.4, 0, 0.65, 0.8, 0.3, 0, 0][i] || undefined, up0: [0, 0.35, 0.5, 0, 0, 0, 0][i] || undefined })),
  keel: [1.0, 5.6],
  beams: [[2.17, -1, 1], [3.41, -1, 0.1]],
};
P('hull_bow', 230, 120, 76, (s) => {
  const R = rng(91); const c = hullBow; const sk = hullSkin(c);
  sk.emit(s, c.out);
  hullFrames(s, c);
  // foredeck remnant
  const dk = new Body(0, c.M);
  dk.ell(0, 0, 0.18, 6.3, 1.56, 0.06); cutX(dk, 4.45, -1, 0.3, 0); dk.cEll(5.1, -0.5, 0.2, 0.3, 0.3, 0.3, undefined, hullEdge);
  dk.emit(s, deckM);
  // stem post + bowsprit stump
  s.push(c.M); s.group(0.04);
  const st: V3[] = []; for (let i = 0; i <= 7; i++) { const a = lerp(1.05, -0.02, i / 7); st.push([6.42 * Math.cos(a), 0, -1.97 * Math.sin(a)]); }
  st.push([6.45, 0, 0.75]);
  chain(s, st, 0.14, 0.12, beamM);
  s.pop(); bury(s, beamM); s.endGroup();
  s.push(c.M);
  s.cone(5.3, 0, 0.42, 7.35, 0, 1.12, 0.17, 0.13, mastM);
  for (let i = 0; i < 4; i++) { const a = i * 1.7; s.cone(7.3, Math.cos(a) * 0.06, 1.1 + Math.sin(a) * 0.06, 7.5 + h1(i) * 0.3, Math.cos(a) * 0.08, 1.17 + Math.sin(a) * 0.08 + h1(i) * 0.1, 0.05, 0.008, mastM); }
  s.torus(6.3, 0, 0.76, 0.19, 0.04, ropeM, mRotY(PI / 2 - 0.33)); s.torus(6.42, 0, 0.8, 0.19, 0.04, ropeM, mRotY(PI / 2 - 0.33));
  s.pop();
  barnacles(s, sk, R, 16, [-3, 3, -2, 2.4, 0.1, 1.2], 1, 6);
  hullWeed(s, R, c.M, [[1.55, -1.6, 0.4, 1.1], [2.8, -1.6, 0.6, 1.4], [3.4, -1.6, 0.8, 0.9], [4.6, -1.5, 0.3, 1.2], [5.4, -1.1, 0.3, 0.8], [6.9, 0, 0.85, 0.9], [7.2, 0, 0.95, 0.5], [2.17, 0.2, -0.2, 0.7], [4.0, 1.6, 0.3, 0.6]]);
});

// ── stern: transom with dead windows, rudder, a scrap of poop deck ──
const HS = mkHull(6.0, 1.75, 2.0);
const hullStern: HullCfg = {
  A: 6.0, B: 1.75, C: 2.0, ...HS,
  M: mMul(mTrans(0.2, 0.6, 1.5), mMul(mRotZ(-1.93), mMul(mRotY(0.1), mMul(mRotX(-0.38), mTrans(2.3, 0, 0))))),
  cut: (sk) => {
    sk.cBox(0, 0, 12.8, 20, 20, 12, undefined, hullEdge);
    sk.cBox(-2.15 + 6, 0, 6.0, 6, 6, 6, undefined, hullEdge);                      // waist forward of the poop
    cutX(sk, -4.42, -1, 0, 0);
    cutX(sk, 0.75, 1, 0.25, 0.2);
    sk.cEll(0.7, 1.4, -0.5, 0.6, 0.6, 0.7, undefined, hullEdge); sk.cEll(0.6, -1.2, -0.3, 0.5, 0.7, 0.6, undefined, hullEdge);
    for (const x of [-3.4, -2.5, -1.3, -0.3]) sk.cBox(x, 1.7, -0.42, 0.2, 0.6, 0.17, undefined, inkM);   // gunports
    sk.cEll(-1.0, 1.75, 0.0, 0.5, 0.6, 0.35, undefined, hullEdge);
  },
  ribs: ribsEvery(-1.9, 0.6, 0.62, (x, i) => ({ f0: 0, f1: PI, up1: [0.5, 0.3, 0, 0.6, 0.35][i] || undefined, up0: [0, 0.4, 0, 0.25, 0][i] || undefined })),
  keel: [-4.3, 0.9],
  beams: [[-1.28, -1, 1], [-0.04, -1, 0.2]],
};
const transomM = mat('wood', {
  dither: 0.5, pat: (lx, ly, lz, wx, wy, wz) => {
    let b = tone(Math.floor(lz / 0.26) + 9) * 0.9 + (fr(lz / 0.26) * 0.26 < LW ? -1.1 : 0) + (vn(wx * 2, wy * 2, wz * 2) - 0.5) * 0.7;
    for (const w0 of [-0.56, 0, 0.56]) {
      const dy = Math.abs(ly - w0), z0 = 0.2, z1 = 0.66;
      if (dy < 0.235 && lz > z0 - 0.055 && lz < z1 + 0.055) {
        if (dy > 0.18 || lz < z0 || lz > z1 || dy < 0.026 || Math.abs(lz - 0.43) < 0.026) return { ramp: RI('woodPale'), bias: -0.3 };  // frame + muntins
        return { ramp: R_ink, bias: Math.abs((ly - w0) + (lz - 0.43) * 0.6 - 0.05) < 0.03 ? 2.5 : 0.6 };                          // dead glass
      }
    }
    if (lz > 0.02 && lz < 0.1) return { ramp: R_brass, bias: -0.8 };                 // gilt band, mostly gone
    if (wz < 0.3 + vn(wx * 1.1 + 3, wy * 1.1, 2) * 0.6) return { ramp: R_woodWet, bias: b + 0.9 };
    return b;
  },
});
const rudderM = mat('woodWet', { dither: 0.5, bias: 0.7, pat: (lx, ly, lz) => tone(Math.floor(lx / 0.22)) * 0.8 + (fr(lx / 0.22) * 0.22 < LW ? -1 : 0) });
P('hull_stern', 200, 130, 70, (s) => {
  const R = rng(63); const c = hullStern; const sk = hullSkin(c);
  sk.emit(s, c.out);
  hullFrames(s, c);
  // transom
  const tr = new Body(0, c.M);
  tr.ell(-4.42, 0, 0, 0.13, 1.2, 1.4); tr.cBox(0, 0, 12.92, 20, 20, 12, undefined, woodL);
  tr.emit(s, transomM);
  // poop deck remnant
  const dk = new Body(0, c.M);
  dk.ell(0, 0, 0.32, 5.84, 1.62, 0.06); cutX(dk, -4.4, -1, 0, 0); cutX(dk, -2.2, 1, -0.2, 0); dk.cEll(-3.0, 0.7, 0.3, 0.5, 0.45, 0.3, undefined, hullEdge);
  dk.emit(s, deckM);
  // rudder + sternpost, taffrail lantern
  s.push(c.M); s.group(0);
  s.box(-4.52 - 0.34 * Math.cos(0.7), 0.34 * Math.sin(0.7), -0.85, 0.36, 0.06, 0.85, rudderM, 0.03, mRotZ(-0.7)); s.box(-4.52, 0, -1.0, 0.07, 0.09, 0.95, beamM, 0.02);
  s.pop(); bury(s, rudderM); s.endGroup();
  s.push(c.M); s.group(0);
  for (const z of [-0.35, -1.0]) s.box(-4.52 - 0.24 * Math.cos(0.7), 0.24 * Math.sin(0.7), z, 0.26, 0.075, 0.045, ironRust, 0.01, mRotZ(-0.7));
  s.pop(); bury(s, ironRust); s.endGroup();
  s.push(c.M);
  s.box(-4.42, 0, 0.94, 0.09, 1.0, 0.05, woodL, 0.02);                              // taffrail
  s.cyl(-4.5, 0, 0.98, -4.5, 0, 1.2, 0.03, ironM); s.cone(-4.5, 0, 1.2, -4.5, 0, 1.28, 0.11, 0.08, brassD);
  s.cyl(-4.5, 0, 1.28, -4.5, 0, 1.48, 0.08, mat('ink', { flat: 2, spec: 1 })); s.cone(-4.5, 0, 1.48, -4.5, 0, 1.6, 0.11, 0.02, brassD);
  s.pop();
  barnacles(s, sk, R, 14, [-3, 3, -2.5, 3, 0.1, 1.2], 1, 6);
  barnacles(s, tr, R, 4, [-1, 2, 1, 3.5, 0.1, 1.0], 1, 5);
  hullWeed(s, R, c.M, [[-4.45, -0.7, 0.9, 1.0], [-4.45, 0.9, 0.86, 0.7], [-3.5, -1.5, 0.8, 1.0], [-2.3, -1.6, 0.6, 1.2], [-1.28, -1.6, 0.5, 1.3], [-0.04, -1.5, 0.6, 0.8], [-2.25, 0.3, 0.3, 0.9], [-2.2, -0.8, 0.3, 0.6]]);
});

// ───────────────────────────── what the ebb leaves behind ─────────────────────────────
const digSandD = mat('rope', { bias: -1.1, dither: 0.6 }), digSandL = mat('rope', { bias: -0.2, dither: 0.5 }), digBrass = mat('brass', { spec: 1.6, bias: 0.8 });
P('dig_spot', 44, 16, 14, (s) => {
  s.group(0.06);
  s.ellipsoid(0, 0, 0.02, 0.36, 0.3, 0.1, digSandD);
  s.ellipsoid(0.08, -0.05, 0.06, 0.2, 0.17, 0.09, digSandL);
  s.endGroup();
  s.push(mRotZ(0.5), mRotY(-0.5)); s.box(0.03, 0.06, 0.15, 0.13, 0.09, 0.045, digBrass, 0.012); s.pop(); s.sphere(-0.12, -0.12, 0.1, 0.04, digBrass);
  s.sphere(-0.3, 0.16, 0.03, 0.045, pebA); s.sphere(0.27, 0.2, 0.025, 0.035, pebC);
});
const bottleM = mat('glass', { spec: 1.6, bias: 0.6 }), corkM = mat('woodPale', { bias: 0.5 });
P('bottle', 34, 22, 12, (s) => {
  s.ellipsoid(0, 0, 0.0, 0.24, 0.2, 0.045, digSandD);
  s.push(mRotZ(0.7), mRotY(0.75));
  s.group(0.03); s.ellipsoid(0, 0, 0.1, 0.09, 0.09, 0.17, bottleM); s.ellipsoid(0, 0, 0.31, 0.036, 0.036, 0.09, bottleM); s.endGroup();
  s.ellipsoid(0, 0, 0.41, 0.042, 0.042, 0.03, corkM);
  s.pop();
});
const boardM = mat('woodPale', { dither: 0.3, pat: (lx) => (fr(lx * 5) < 0.1 ? -1.2 : 0) }), boardInk = mat('ink', { flat: 0 });
P('nameboard', 56, 26, 16, (s) => {
  s.ellipsoid(0.05, 0.05, 0.0, 0.42, 0.22, 0.04, digSandD);
  s.push(mRotZ(-0.3), mRotX(0.45));
  s.box(0, 0, 0.17, 0.46, 0.03, 0.12, boardM, 0.01);
  for (let i = -3; i <= 3; i++) s.box(i * 0.11, 0.036, 0.17 + (i & 1) * 0.012, 0.03, 0.008, 0.055, boardInk);
  s.pop();
});

// ───────────────────────────── a ship under sail, seen from the flats at dusk ─────────────────────────────
const brigHull = mat('wood', { bias: -1.2, dither: 0.4 }), brigDeck = mat('woodPale', { bias: -0.4 }), brigSail = mat('sail', { bias: 0.3, dither: 0.3 }), brigSailD = mat('sail', { bias: -0.8, dither: 0.3 }), brigLamp = mat('flame', { emit: 1, flat: 3 });
P('brig', 150, 96, 30, (s) => {
  s.group(0.12);
  s.ellipsoid(0, 0, 0.32, 2.3, 0.6, 0.5, brigHull);
  s.box(1.75, 0, 0.72, 0.5, 0.42, 0.22, brigHull, 0.05);          // stern castle
  s.endGroup();
  s.box(0, 0, 0.74, 1.7, 0.4, 0.05, brigDeck, 0.02);
  s.cyl(-2.1, 0, 0.7, -3.1, 0, 1.05, 0.05, brigHull);              // bowsprit
  s.cyl(-0.75, 0, 0.6, -0.75, 0, 3.5, 0.06, brigHull); s.cyl(0.75, 0, 0.6, 0.75, 0, 3.1, 0.06, brigHull);
  s.box(-0.75, 0, 1.55, 0.05, 0.95, 0.5, brigSail, 0.03); s.box(-0.75, 0, 2.65, 0.05, 0.8, 0.45, brigSail, 0.03); s.box(-0.75, 0, 3.3, 0.04, 0.55, 0.16, brigSailD, 0.02);
  s.box(0.75, 0, 1.5, 0.05, 0.9, 0.48, brigSail, 0.03); s.box(0.75, 0, 2.5, 0.05, 0.72, 0.4, brigSailD, 0.03);
  s.box(-2.55, 0.02, 1.45, 0.4, 0.03, 0.42, brigSailD, 0.02);     // jib
  s.sphere(2.3, 0, 1.2, 0.1, brigLamp); s.sphere(-2.2, 0, 0.98, 0.08, brigLamp); s.sphere(0, 0.45, 1.0, 0.07, brigLamp);
});
