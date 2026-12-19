// SDF scene builder + orthographic isometric sphere-tracer → palette-indexed pixel sprites.
import { RAMP, SHADES } from '../../src/shared/palette';

export const U = 16;          // px per world unit along a world axis (tile = 32x16)
export const ZH = 20;         // px per world unit of height
const DC = [1, 1, 0.8];       // un-normalised direction toward the camera
const DCL = Math.hypot(1, 1, 0.8);
const DN = [DC[0] / DCL, DC[1] / DCL, DC[2] / DCL];
// light: from screen upper-left, slightly toward the camera
const Lraw = (() => {
  const r = [Math.SQRT1_2, -Math.SQRT1_2, 0], f = [Math.SQRT1_2, Math.SQRT1_2, 0];
  const v = [-0.62 * r[0] + 0.38 * f[0], -0.62 * r[1] + 0.38 * f[1], 0.82];
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
})();

export type M34 = Float64Array; // row-major 3x4

export function mIdent(): M34 { return new Float64Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]); }
export function mMul(a: M34, b: M34): M34 {
  const o = new Float64Array(12);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      o[r * 4 + c] = a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0);
    }
  }
  return o;
}
export function mTrans(x: number, y: number, z: number): M34 { const m = mIdent(); m[3] = x; m[7] = y; m[11] = z; return m; }
export function mRotX(a: number): M34 { const c = Math.cos(a), s = Math.sin(a); return new Float64Array([1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]); }
export function mRotY(a: number): M34 { const c = Math.cos(a), s = Math.sin(a); return new Float64Array([c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]); }
export function mRotZ(a: number): M34 { const c = Math.cos(a), s = Math.sin(a); return new Float64Array([c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]); }
export function mInvRigid(m: M34): M34 {
  // inverse of rotation+translation
  const o = new Float64Array(12);
  o[0] = m[0]; o[1] = m[4]; o[2] = m[8];
  o[4] = m[1]; o[5] = m[5]; o[6] = m[9];
  o[8] = m[2]; o[9] = m[6]; o[10] = m[10];
  o[3] = -(o[0] * m[3] + o[1] * m[7] + o[2] * m[11]);
  o[7] = -(o[4] * m[3] + o[5] * m[7] + o[6] * m[11]);
  o[11] = -(o[8] * m[3] + o[9] * m[7] + o[10] * m[11]);
  return o;
}
export function mApply(m: M34, x: number, y: number, z: number): [number, number, number] {
  return [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];
}
/** Matrix that maps local +z to direction (dx,dy,dz), origin at (ox,oy,oz). */
function mAlignZ(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number): M34 {
  const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
  let ux = 0, uy = 0, uz = 1;
  if (Math.abs(dz) > 0.99) { ux = 1; uz = 0; }
  // x axis = u × d
  let xx = uy * dz - uz * dy, xy = uz * dx - ux * dz, xz = ux * dy - uy * dx;
  const xl = Math.hypot(xx, xy, xz); xx /= xl; xy /= xl; xz /= xl;
  const yx = dy * xz - dz * xy, yy = dz * xx - dx * xz, yz = dx * xy - dy * xx;
  return new Float64Array([xx, yx, dx, ox, xy, yy, dy, oy, xz, yz, dz, oz]);
}

const T_SPHERE = 0, T_ELL = 1, T_BOX = 2, T_CAPS = 3, T_RCONE = 4, T_CYL = 5, T_TORUS = 6, T_CONE = 7, T_WEDGE = 8;

export interface MatOpts {
  /** dither strength 0..1 between shade bands */
  dither?: number;
  /** specular: adds a highlight band */
  spec?: number;
  /** emissive 0..1: unaffected by darkness at runtime, fixed bright shade */
  emit?: number;
  /** shade offset (-2..2) */
  bias?: number;
  /** pattern id */
  pat?: (lx: number, ly: number, lz: number, wx: number, wy: number, wz: number) => number | { ramp?: number; bias?: number };
  /** flat shading level 0..4 (ignores light) */
  flat?: number;
}
export interface Mat extends MatOpts { ramp: number }
export function mat(rampName: string, o: MatOpts = {}): Mat {
  if (RAMP[rampName] === undefined) throw new Error('unknown ramp ' + rampName);
  return { ramp: RAMP[rampName], ...o };
}

interface Prim {
  type: number; inv: M34; a: number; b: number; c: number; d: number;
  mat: number; group: number; carve: boolean; bx: number; by: number; bz: number; br: number;
}

export interface Anchor { name: string; x: number; y: number; z: number }

export class Scene {
  prims: Prim[] = [];
  mats: Mat[] = [];
  groupK: number[] = [0];
  anchors: Anchor[] = [];
  private stack: M34[] = [mIdent()];
  private curGroup = 0;
  private matIdx = new Map<Mat, number>();

  get m(): M34 { return this.stack[this.stack.length - 1]; }
  push(...ms: M34[]) { let m = this.m; for (const x of ms) m = mMul(m, x); this.stack.push(m); return this; }
  pop(n = 1) { for (let i = 0; i < n; i++) this.stack.pop(); return this; }
  /** Run fn with transforms pushed. */
  at(ms: M34[], fn: () => void) { this.push(...ms); fn(); this.pop(); }
  /** Start a smooth-union group. k=0 → hard union. Returns group id. */
  group(k: number) { this.groupK.push(k); this.curGroup = this.groupK.length - 1; return this.curGroup; }
  endGroup() { this.curGroup = 0; }
  /** Use this for hard-union prims outside any group: each gets its own group. */
  private nextGroup() { if (this.curGroup !== 0) return this.curGroup; this.groupK.push(0); return this.groupK.length - 1; }
  private matId(m: Mat) { let i = this.matIdx.get(m); if (i === undefined) { i = this.mats.length; this.mats.push(m); this.matIdx.set(m, i); } return i; }
  private add(type: number, local: M34 | null, a: number, b: number, c: number, d: number, m: Mat, br: number, carve = false) {
    const w = local ? mMul(this.m, local) : this.m;
    const ctr = mApply(w, 0, 0, type === T_CAPS || type === T_RCONE || type === T_CONE ? b / 2 : 0);
    if (type === T_CAPS) ctr.splice(0, 3, ...mApply(w, 0, 0, a / 2));
    this.prims.push({ type, inv: mInvRigid(w), a, b, c, d, mat: this.matId(m), group: carve ? this.curGroup : this.nextGroup(), carve, bx: ctr[0], by: ctr[1], bz: ctr[2], br });
  }
  anchor(name: string, x = 0, y = 0, z = 0) { const p = mApply(this.m, x, y, z); this.anchors.push({ name, x: p[0], y: p[1], z: p[2] }); }

  sphere(x: number, y: number, z: number, r: number, m: Mat) { this.add(T_SPHERE, mTrans(x, y, z), r, 0, 0, 0, m, r); }
  ellipsoid(x: number, y: number, z: number, rx: number, ry: number, rz: number, m: Mat, rot?: M34) {
    this.add(T_ELL, rot ? mMul(mTrans(x, y, z), rot) : mTrans(x, y, z), rx, ry, rz, 0, m, Math.max(rx, ry, rz));
  }
  /** Box centred at x,y,z with half extents and corner rounding. */
  box(x: number, y: number, z: number, hx: number, hy: number, hz: number, m: Mat, round = 0.02, rot?: M34) {
    this.add(T_BOX, rot ? mMul(mTrans(x, y, z), rot) : mTrans(x, y, z), hx, hy, hz, round, m, Math.hypot(hx, hy, hz));
  }
  capsule(ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number, m: Mat) {
    const h = Math.hypot(bx - ax, by - ay, bz - az);
    this.add(T_CAPS, mAlignZ(ax, ay, az, bx - ax, by - ay, bz - az), h, r, 0, 0, m, h / 2 + r);
  }
  roundCone(ax: number, ay: number, az: number, bx: number, by: number, bz: number, r1: number, r2: number, m: Mat) {
    const h = Math.hypot(bx - ax, by - ay, bz - az);
    this.add(T_RCONE, mAlignZ(ax, ay, az, bx - ax, by - ay, bz - az), r1, h, r2, 0, m, h / 2 + Math.max(r1, r2));
  }
  /** Cylinder from a to b. */
  cyl(ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number, m: Mat, round = 0.01) {
    const h = Math.hypot(bx - ax, by - ay, bz - az);
    const al = mAlignZ((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, bx - ax, by - ay, bz - az);
    this.add(T_CYL, al, r, h / 2, round, 0, m, Math.hypot(r, h / 2));
  }
  /** Capped cone from a (radius r1) to b (radius r2). */
  cone(ax: number, ay: number, az: number, bx: number, by: number, bz: number, r1: number, r2: number, m: Mat) {
    const h = Math.hypot(bx - ax, by - ay, bz - az);
    this.add(T_CONE, mAlignZ(ax, ay, az, bx - ax, by - ay, bz - az), r1, h, r2, 0, m, Math.hypot(Math.max(r1, r2), h / 2) + 0.01);
  }
  /** Torus centred at x,y,z in the local xy plane (use rot to orient). */
  torus(x: number, y: number, z: number, R: number, r: number, m: Mat, rot?: M34) {
    this.add(T_TORUS, rot ? mMul(mTrans(x, y, z), rot) : mTrans(x, y, z), R, r, 0, 0, m, R + r);
  }
  /** Gable wedge: ridge along local y, base half-width hx, half-length hy, height hz, base at z. */
  wedge(x: number, y: number, z: number, hx: number, hy: number, hz: number, m: Mat, rot?: M34) {
    this.add(T_WEDGE, rot ? mMul(mTrans(x, y, z), rot) : mTrans(x, y, z), hx, hy, hz, 0, m, Math.hypot(hx, hy, hz));
  }
  /** Carve a sphere/box out of the current group (must be inside a group). */
  carveSphere(x: number, y: number, z: number, r: number, m: Mat) { this.add(T_SPHERE, mTrans(x, y, z), r, 0, 0, 0, m, r, true); }
  carveBox(x: number, y: number, z: number, hx: number, hy: number, hz: number, m: Mat, rot?: M34) {
    this.add(T_BOX, rot ? mMul(mTrans(x, y, z), rot) : mTrans(x, y, z), hx, hy, hz, 0, m, Math.hypot(hx, hy, hz), true);
  }
  carveEllipsoid(x: number, y: number, z: number, rx: number, ry: number, rz: number, m: Mat, rot?: M34) {
    this.add(T_ELL, rot ? mMul(mTrans(x, y, z), rot) : mTrans(x, y, z), rx, ry, rz, 0, m, Math.max(rx, ry, rz), true);
  }
}

function primDist(p: Prim, x: number, y: number, z: number): number {
  const m = p.inv;
  const lx = m[0] * x + m[1] * y + m[2] * z + m[3];
  const ly = m[4] * x + m[5] * y + m[6] * z + m[7];
  const lz = m[8] * x + m[9] * y + m[10] * z + m[11];
  switch (p.type) {
    case T_SPHERE: return Math.sqrt(lx * lx + ly * ly + lz * lz) - p.a;
    case T_ELL: {
      const ax = lx / p.a, ay = ly / p.b, az = lz / p.c;
      const k0 = Math.sqrt(ax * ax + ay * ay + az * az);
      if (k0 < 1e-6) return -Math.min(p.a, p.b, p.c);
      const bx = ax / p.a, by = ay / p.b, bz = az / p.c;
      const k1 = Math.sqrt(bx * bx + by * by + bz * bz);
      return k0 * (k0 - 1) / k1;
    }
    case T_BOX: {
      const r = p.d;
      const qx = Math.abs(lx) - p.a + r, qy = Math.abs(ly) - p.b + r, qz = Math.abs(lz) - p.c + r;
      const ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0);
      return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, qy, qz), 0) - r;
    }
    case T_CAPS: {
      const h = p.a; const cz = lz - Math.min(Math.max(lz, 0), h);
      return Math.sqrt(lx * lx + ly * ly + cz * cz) - p.b;
    }
    case T_RCONE: {
      const r1 = p.a, h = p.b, r2 = p.c;
      const q = Math.sqrt(lx * lx + ly * ly);
      const b = (r1 - r2) / h; const a = Math.sqrt(Math.max(0, 1 - b * b));
      const k = q * -b + lz * a;
      if (k < 0) return Math.sqrt(q * q + lz * lz) - r1;
      if (k > a * h) return Math.sqrt(q * q + (lz - h) * (lz - h)) - r2;
      return q * a + lz * b - r1;
    }
    case T_CYL: {
      const dx = Math.sqrt(lx * lx + ly * ly) - p.a + p.c, dz = Math.abs(lz) - p.b + p.c;
      const ox = Math.max(dx, 0), oz = Math.max(dz, 0);
      return Math.min(Math.max(dx, dz), 0) + Math.sqrt(ox * ox + oz * oz) - p.c;
    }
    case T_TORUS: {
      const q = Math.sqrt(lx * lx + ly * ly) - p.a;
      return Math.sqrt(q * q + lz * lz) - p.b;
    }
    case T_CONE: {
      // capped cone along z from 0 (r1) to h (r2) — iq
      const r1 = p.a, h = p.b, r2 = p.c;
      const q = Math.sqrt(lx * lx + ly * ly);
      const hz = h / 2, pz = lz - hz;
      const k1x = r2, k1y = hz, k2x = r2 - r1, k2y = 2 * hz;
      const cax = q - Math.min(q, pz < 0 ? r1 : r2), cay = Math.abs(pz) - hz;
      const t = Math.min(Math.max(((k1x - q) * k2x + (k1y - pz) * k2y) / (k2x * k2x + k2y * k2y), 0), 1);
      const cbx = q - k1x + k2x * t, cby = pz - k1y + k2y * t;
      const s = cbx < 0 && cay < 0 ? -1 : 1;
      return s * Math.sqrt(Math.min(cax * cax + cay * cay, cbx * cbx + cby * cby));
    }
    case T_WEDGE: {
      const hx = p.a, hy = p.b, hz = p.c;
      const n = Math.hypot(hx, hz);
      const slope = (Math.abs(lx) * hz + lz * hx - hx * hz) / n;
      return Math.max(Math.abs(ly) - hy, -lz, slope);
    }
  }
  return 1e9;
}

let hitMat = 0; let hitPrim: Prim | null = null;
/** Scene distance. Sets hitMat to the material of the nearest prim. */
export function sceneSampler(sc: Scene): (x: number, y: number, z: number) => number {
  const byGroup = new Map<number, Prim[]>();
  for (const p of sc.prims) { let a = byGroup.get(p.group); if (!a) byGroup.set(p.group, (a = [])); a.push(p); }
  const order: Prim[][] = [];
  for (const [, ps] of byGroup) { ps.sort((a, b) => (a.carve ? 1 : 0) - (b.carve ? 1 : 0)); if (!ps[0].carve) order.push(ps); }
  return (x, y, z) => sceneDist(sc, order, x, y, z);
}
function sceneDist(sc: Scene, order: Prim[][], x: number, y: number, z: number): number {
  let best = 1e9, bestMat = 0; let bestP: Prim | null = null;
  for (let g = 0; g < order.length; g++) {
    const ps = order[g];
    if (ps.length === 0) continue;
    const k = sc.groupK[ps[0].group];
    let d = 1e9, dm = 0, raw = 1e9; let dp: Prim | null = null;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      // cheap bound: skip far prims (keeps smooth blends intact because of margin)
      const bx = x - p.bx, by = y - p.by, bz = z - p.bz;
      const bd = Math.sqrt(bx * bx + by * by + bz * bz) - p.br;
      if (bd > best + 0.5 && bd > d + 0.5 && !p.carve) { continue; }
      const pd = primDist(p, x, y, z);
      if (p.carve) { if (-pd > d) { d = -pd; dm = p.mat; dp = p; } continue; }
      if (pd < raw) { raw = pd; dm = p.mat; dp = p; }
      if (k > 0 && d < 1e8) {
        const h = Math.max(k - Math.abs(d - pd), 0) / k;
        d = Math.min(d, pd) - h * h * k * 0.25;
      } else d = Math.min(d, pd);
    }
    if (d < best) { best = d; bestMat = dm; bestP = dp; }
  }
  hitMat = bestMat; hitPrim = bestP;
  return best;
}

export interface BakedFrame {
  w: number; h: number;       // trimmed size
  ox: number; oy: number;     // anchor position inside trimmed rect (px)
  data: Uint8Array;           // RGBA: R=palette index, G=depth (128 + D*dq), A=255 opaque / 128 emissive
  anchors: Record<string, [number, number]>; // px relative to anchor
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

export interface RenderOpts {
  /** cell half-size hints (px) — the canvas the model is rendered into, centred on the anchor */
  cw?: number; ch?: number;
  /** anchor pixel inside the cell; defaults to (cw/2, ch*0.8) */
  ax?: number; ay?: number;
  outline?: boolean;
  /** render the same geometry larger (a giant of its kind) without rebuilding the model */
  zoom?: number;
  /** depth quantisation steps per world unit (default 16 → ±8 units). Use 8 for props deeper than 14 units. */
  dq?: number;
  shadows?: boolean;
  /** extra global light multiplier */
  light?: number;
}

export function render(sc: Scene, o: RenderOpts = {}): BakedFrame {
  const cw = o.cw ?? 64, ch = o.ch ?? 64;
  const dq = o.dq ?? 16; const zoom = o.zoom ?? 1;
  const ax = o.ax ?? Math.floor(cw / 2), ay = o.ay ?? Math.floor(ch * 0.8);
  // group ordering
  const byGroup = new Map<number, Prim[]>();
  for (const p of sc.prims) { let a = byGroup.get(p.group); if (!a) byGroup.set(p.group, (a = [])); a.push(p); }
  const order: Prim[][] = [];
  for (const [, ps] of byGroup) { ps.sort((a, b) => (a.carve ? 1 : 0) - (b.carve ? 1 : 0)); if (!ps[0].carve) order.push(ps); }
  // bounds
  let cx = 0, cy = 0, cz = 0, n = 0;
  for (const p of sc.prims) { if (p.carve) continue; cx += p.bx; cy += p.by; cz += p.bz; n++; }
  if (n === 0) return { w: 1, h: 1, ox: 0, oy: 0, data: new Uint8Array(4), anchors: {} };
  cx /= n; cy /= n; cz /= n;
  let R = 0;
  for (const p of sc.prims) { if (p.carve) continue; R = Math.max(R, Math.hypot(p.bx - cx, p.by - cy, p.bz - cz) + p.br); }
  R += 0.1;

  const idx = new Uint8Array(cw * ch), dep = new Float32Array(cw * ch), emi = new Uint8Array(cw * ch);
  const matOf = new Int16Array(cw * ch).fill(-1), shadeOf = new Int8Array(cw * ch);
  const EPS = 0.016;
  for (let py = 0; py < ch; py++) {
    for (let px = 0; px < cw; px++) {
      const u = (px + 0.5 - ax) / zoom, v = (py + 0.5 - ay) / zoom;
      const ox = (u / U + v / (U / 2)) / 2, oy = (v / (U / 2) - u / U) / 2;
      // quick reject using bounding sphere (distance from ray to centre)
      const rx = cx - ox, ry = cy - oy, rz = cz;
      const tc = rx * DN[0] + ry * DN[1] + rz * DN[2];
      const qx = rx - DN[0] * tc, qy = ry - DN[1] * tc, qz = rz - DN[2] * tc;
      if (qx * qx + qy * qy + qz * qz > R * R) continue;
      let t = tc + R; const tEnd = tc - R;
      let hit = false, x = 0, y = 0, z = 0;
      for (let i = 0; i < 96 && t > tEnd; i++) {
        x = ox + DN[0] * t; y = oy + DN[1] * t; z = DN[2] * t;
        const d = sceneDist(sc, order, x, y, z);
        if (d < EPS) { hit = true; break; }
        t -= Math.max(d * 0.9, 0.004);
      }
      if (!hit) continue;
      const mi = hitMat; const m = sc.mats[mi]; const hp = hitPrim!;
      // normal
      const e = 0.012;
      const d1 = sceneDist(sc, order, x + e, y - e, z - e), d2 = sceneDist(sc, order, x - e, y - e, z + e);
      const d3 = sceneDist(sc, order, x - e, y + e, z - e), d4 = sceneDist(sc, order, x + e, y + e, z + e);
      let nx = d1 - d2 - d3 + d4, ny = -d1 - d2 + d3 + d4, nz = -d1 + d2 - d3 + d4;
      const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      // ambient occlusion (2 taps)
      const a1 = sceneDist(sc, order, x + nx * 0.07, y + ny * 0.07, z + nz * 0.07);
      const a2 = sceneDist(sc, order, x + nx * 0.2, y + ny * 0.2, z + nz * 0.2);
      const ao = Math.min(1, Math.max(0, 0.5 * (a1 / 0.07) + 0.5 * (a2 / 0.2)));
      let diff = Math.max(0, nx * Lraw[0] + ny * Lraw[1] + nz * Lraw[2]);
      // cast shadow
      if (o.shadows !== false && diff > 0.05) {
        let st = 0.06, sh = 1;
        for (let i = 0; i < 20 && st < 1.4; i++) {
          const sd = sceneDist(sc, order, x + Lraw[0] * st, y + Lraw[1] * st, z + Lraw[2] * st);
          if (sd < 0.006) { sh = 0; break; }
          sh = Math.min(sh, 10 * sd / st);
          st += Math.max(sd, 0.03);
        }
        diff *= 0.35 + 0.65 * Math.max(0, sh);
      }
      let I = (0.30 + 0.62 * diff + 0.12 * Math.max(0, nz)) * (0.55 + 0.45 * ao) * (o.light ?? 1);
      // view-facing rim brightening for readability
      const nv = nx * DN[0] + ny * DN[1] + nz * DN[2];
      let ramp = m.ramp, bias = m.bias ?? 0;
      if (m.pat) {
        const inv = hp.inv;
        const lx = inv[0] * x + inv[1] * y + inv[2] * z + inv[3], ly = inv[4] * x + inv[5] * y + inv[6] * z + inv[7], lz = inv[8] * x + inv[9] * y + inv[10] * z + inv[11];
        const r = m.pat(lx, ly, lz, x, y, z);
        if (typeof r === 'number') bias += r; else { if (r.ramp !== undefined) ramp = r.ramp; if (r.bias) bias += r.bias; }
      }
      let lv = I * 5.2 - 0.55 + bias; // 0..4 → shades 1..5
      if (m.dither) lv += (BAYER[(px & 3) + (py & 3) * 4] - 0.5) * m.dither;
      let s = Math.round(lv);
      if (m.spec) {
        // blinn highlight toward light+view
        const hx = Lraw[0] + DN[0], hy = Lraw[1] + DN[1], hz = Lraw[2] + DN[2]; const hl = Math.hypot(hx, hy, hz);
        const nh = (nx * hx + ny * hy + nz * hz) / hl;
        if (nh > 1 - 0.06 * m.spec) s = 4; else if (nh > 1 - 0.16 * m.spec) s = Math.max(s, 3);
      }
      if (m.flat !== undefined) s = m.flat;
      s = Math.max(0, Math.min(4, s));
      if (nv < 0.05 && s > 0) s -= 1;
      const k = py * cw + px;
      idx[k] = 1 + ramp * SHADES + 1 + s;
      matOf[k] = ramp; shadeOf[k] = s;
      dep[k] = x + y + 0.8 * z;
      emi[k] = Math.round((m.emit ?? 0) * 255);
    }
  }
  // inner depth-discontinuity darkening
  const idx2 = idx.slice();
  for (let py = 1; py < ch - 1; py++) for (let px = 1; px < cw - 1; px++) {
    const k = py * cw + px; if (!idx[k] || emi[k]) continue;
    let edge = false;
    for (const nk of [k - 1, k + 1, k - cw, k + cw]) if (idx[nk] && dep[nk] - dep[k] > 0.2) edge = true;
    if (edge && shadeOf[k] > 0) idx2[k] = idx[k] - 1;
  }
  // outer outline
  if (o.outline !== false) {
    for (let py = 0; py < ch; py++) for (let px = 0; px < cw; px++) {
      const k = py * cw + px; if (idx[k]) continue;
      let best = -1, bd = -1e9;
      if (px > 0 && idx[k - 1] && dep[k - 1] > bd) { best = k - 1; bd = dep[k - 1]; }
      if (px < cw - 1 && idx[k + 1] && dep[k + 1] > bd) { best = k + 1; bd = dep[k + 1]; }
      if (py > 0 && idx[k - cw] && dep[k - cw] > bd) { best = k - cw; bd = dep[k - cw]; }
      if (py < ch - 1 && idx[k + cw] && dep[k + cw] > bd) { best = k + cw; bd = dep[k + cw]; }
      if (best >= 0 && !emi[best]) { idx2[k] = 1 + matOf[best] * SHADES; dep[k] = bd - 0.05; }
    }
  }
  // trim
  let x0 = cw, y0 = ch, x1 = -1, y1 = -1;
  for (let py = 0; py < ch; py++) for (let px = 0; px < cw; px++) if (idx2[py * cw + px]) { if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; }
  if (x1 < 0) return { w: 1, h: 1, ox: 0, oy: 0, data: new Uint8Array(4), anchors: {} };
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const data = new Uint8Array(w * h * 4);
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    const k = (py + y0) * cw + px + x0; if (!idx2[k]) continue;
    const o4 = (py * w + px) * 4;
    data[o4] = idx2[k];
    data[o4 + 1] = Math.max(1, Math.min(255, Math.round(128 + dep[k] * dq)));
    data[o4 + 2] = 0; data[o4 + 3] = emi[k] ? 128 : 255;
  }
  const anchors: Record<string, [number, number]> = {};
  for (const a of sc.anchors) anchors[a.name] = [Math.round((a.x - a.y) * U * zoom), Math.round(((a.x + a.y) * (U / 2) - a.z * ZH) * zoom)];
  return { w, h, ox: ax - x0, oy: ay - y0, data, anchors };
}
