// =====================================================================================
// GLOAMWICK sprite baker — software ray-caster for primitive models (build-time only).
//
//   renderParts(parts, opts)  -> { w, h, data, ax, ay }   (untrimmed RGBA8 frame)
//   renderFrame(name, parts, opts) -> Frame                (rendered + trimmed, ready for the packer)
//   trimFrame(frame)                                        crop to opaque bbox, anchor adjusted
//
// Projection (the game's fixed dimetric view):  sx = (x - y) * 16,  sy = (x + y) * 8 - z * 20.
// The view direction is therefore (1,1,0.8): one ray per output pixel CENTRE, nearest hit wins, no AA.
// The model origin lands on the continuous pixel coordinate (opts.ax, opts.ay)  (pixel corners are integers).
//
// Shading: banded N.L from a key light at the screen's upper-left, slightly toward the viewer:
//   top faces -> tone 3, left (+y) faces -> tone 2, right (+x) faces -> tone 1, undersides -> tone 0, hot spots -> 4.
//   Mat.bias shifts the tone, Mat.emissive pins it, Mat.dither adds a 4x4 Bayer threshold between bands.
// Outline: 1 px OUTER outline (INK on the shadow side, the neighbour material's darkest tone on the lit side),
//   darker INNER lines where one part occludes another across a depth gap, orphan pixels removed.
// Alpha: opaque pixels 255, accent materials 254 (the renderer recolours those per player).
//
// Model-building helpers for art modules (all pure, all return new Part[]):
//   box/ell/cyl/cone/cap(pos, size, mat, rot?)      primitive constructors
//   limb(a, b, radius, mat)                          capsule between two points
//   rod(a, b, radius, mat) / taper(a, b, radius, mat)  cylinder / cone between two points (cone apex at b)
//   xform(parts, { pos, rot, scale })                rigid group transform (rot = [yaw, pitch, roll] degrees)
//   mirror(parts, 'y')                               reflect across a plane through the origin
//   recolor(parts, mat | (mat) => mat)               material swap (e.g. petrified variants)
//
// Extensions to the api.ts contract (declaration merging, all optional):
//   Mat.detail     keep 1-px features (eyes, buckles) through the orphan filter
//   Mat.outline    false = this material casts no outer outline (smears, wisps of fog, glows)
//   Mat.noLine     false-y default; true = never darkened by inner lines
//   Part.m         explicit 3x3 rotation matrix (row-major) overriding `rot` (xform/mirror/limb write this)
//   RenderOpts.inner   depth gap (world units) that draws an inner line; false = off (default 0.13)
//   RenderOpts.ao      darken pixels touching the ground (default false)
//   RenderOpts.orphans false = skip the orphan filter
// =====================================================================================
import type { Frame, Mat, Part, RenderOpts, RenderPartsFn } from './api';
import { INK, RAMPS, type RampName } from '../../art/palette';

declare module './api' {
  interface Mat {
    /** keep single-pixel features of this material (eyes, studs) through the orphan filter */
    detail?: boolean;
    /** false = no outer outline around this material (smears, fog wisps, glows) */
    outline?: boolean;
    /** true = inner depth lines never darken this material */
    noLine?: boolean;
  }
  interface Part {
    /** explicit 3x3 rotation (row-major, local -> model). Overrides `rot`. Written by xform/mirror/limb. */
    m?: number[];
  }
  interface RenderOpts {
    /** depth gap in world units that produces an inner line between two parts; false disables (default 0.13) */
    inner?: number | false;
    /** darken pixels in contact with the ground plane */
    ao?: boolean;
    /** false = keep orphan pixels */
    orphans?: boolean;
  }
}

export type Vec3 = [number, number, number];
export type M3 = number[];

// ---------- small vector / matrix kit ----------
const RAD = Math.PI / 180;
export const M_ID: M3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
export function mmul(a: M3, b: M3): M3 {
  return [
    a[0] * b[0] + a[1] * b[3] + a[2] * b[6], a[0] * b[1] + a[1] * b[4] + a[2] * b[7], a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
    a[3] * b[0] + a[4] * b[3] + a[5] * b[6], a[3] * b[1] + a[4] * b[4] + a[5] * b[7], a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
    a[6] * b[0] + a[7] * b[3] + a[8] * b[6], a[6] * b[1] + a[7] * b[4] + a[8] * b[7], a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
  ];
}
export function mvec(m: M3, v: Vec3): Vec3 {
  return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
}
/** R = Rz(yaw) * Ry(pitch) * Rx(roll), degrees. Positive pitch tips local +z toward +x (forward). */
export function euler(yaw = 0, pitch = 0, roll = 0): M3 {
  const cy = Math.cos(yaw * RAD), sy = Math.sin(yaw * RAD), cp = Math.cos(pitch * RAD), sp = Math.sin(pitch * RAD), cr = Math.cos(roll * RAD), sr = Math.sin(roll * RAD);
  return [
    cy * cp, cy * sp * sr - sy * cr, cy * sp * cr + sy * sr,
    sy * cp, sy * sp * sr + cy * cr, sy * sp * cr - cy * sr,
    -sp, cp * sr, cp * cr,
  ];
}
export function partMatrix(p: Part): M3 { return p.m ?? (p.rot ? euler(p.rot[0], p.rot[1], p.rot[2]) : M_ID); }
export const v3 = {
  add: (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a: Vec3): number => Math.hypot(a[0], a[1], a[2]),
  norm: (a: Vec3): Vec3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  mid: (a: Vec3, b: Vec3): Vec3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
};
/** Rotation whose local +z axis points along `dir` (used for limbs / rods). `up` hints where local +x should lean. */
export function alignZ(dir: Vec3, hint: Vec3 = [1, 0, 0]): M3 {
  const z = v3.norm(dir);
  let x = v3.sub(hint, v3.mul(z, v3.dot(hint, z)));
  if (v3.len(x) < 1e-4) { const h2: Vec3 = Math.abs(z[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1]; x = v3.sub(h2, v3.mul(z, v3.dot(h2, z))); }
  x = v3.norm(x);
  const y = v3.cross(z, x);
  return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
}

// ---------- part constructors & group transforms ----------
type MatLike = Mat | RampName;
export function mat(m: MatLike): Mat { return typeof m === 'string' ? { ramp: m } : m; }
export const box = (pos: Vec3, size: Vec3, m: MatLike, rot?: Vec3): Part => ({ shape: 'box', pos, size, mat: m, rot });
export const ell = (pos: Vec3, size: Vec3, m: MatLike, rot?: Vec3): Part => ({ shape: 'ellipsoid', pos, size, mat: m, rot });
export const cyl = (pos: Vec3, size: Vec3, m: MatLike, rot?: Vec3): Part => ({ shape: 'cylinder', pos, size, mat: m, rot });
export const cone = (pos: Vec3, size: Vec3, m: MatLike, rot?: Vec3): Part => ({ shape: 'cone', pos, size, mat: m, rot });
export const cap = (pos: Vec3, size: Vec3, m: MatLike, rot?: Vec3): Part => ({ shape: 'capsule', pos, size, mat: m, rot });
function between(shape: Part['shape'], a: Vec3, b: Vec3, r: number, m: MatLike, extend: number, r2 = r): Part {
  const d = v3.sub(b, a), len = v3.len(d);
  return { shape, pos: v3.mid(a, b), size: [r * 2, r2 * 2, len + extend], mat: m, m: len < 1e-6 ? M_ID : alignZ(d) };
}
/** Capsule from point a to point b (rounded ends extend `radius` past both points). */
export const limb = (a: Vec3, b: Vec3, radius: number, m: MatLike): Part => between('capsule', a, b, radius, m, radius * 2);
/** Flat-ended cylinder from a to b. */
export const rod = (a: Vec3, b: Vec3, radius: number, m: MatLike): Part => between('cylinder', a, b, radius, m, 0);
/** Cone with its base (radius) at a and its apex at b. */
export const taper = (a: Vec3, b: Vec3, radius: number, m: MatLike): Part => between('cone', a, b, radius, m, 0);
/** Box whose local z runs from a to b with cross-section sx by sy (blades, planks). `hint` = where the local x (width) leans. */
export function slab(a: Vec3, b: Vec3, sx: number, sy: number, m: MatLike, hint: Vec3 = [0, 0, 1]): Part {
  const d = v3.sub(b, a);
  return { shape: 'box', pos: v3.mid(a, b), size: [sx, sy, v3.len(d)], mat: m, m: alignZ(d, hint) };
}

export interface Xf { pos?: Vec3; rot?: Vec3; scale?: number | Vec3; m?: M3 }
/** Rigid transform of a group about the origin: scale, then rotate ([yaw,pitch,roll] deg or matrix `m`), then translate. */
export function xform(parts: Part[], t: Xf): Part[] {
  const R = t.m ?? (t.rot ? euler(t.rot[0], t.rot[1], t.rot[2]) : M_ID);
  const s: Vec3 = t.scale === undefined ? [1, 1, 1] : typeof t.scale === 'number' ? [t.scale, t.scale, t.scale] : t.scale;
  const uniform = s[0] === s[1] && s[1] === s[2];
  const p = t.pos ?? [0, 0, 0];
  const out: Part[] = new Array(parts.length);
  for (let i = 0; i < parts.length; i++) {
    const q = parts[i];
    const lp = mvec(R, [q.pos[0] * s[0], q.pos[1] * s[1], q.pos[2] * s[2]]);
    // non-uniform scale is only exact for axis-aligned parts; good enough for squash & stretch
    const size: Vec3 = uniform ? [q.size[0] * s[0], q.size[1] * s[0], q.size[2] * s[0]] : scaleSize(q, s);
    out[i] = { shape: q.shape, pos: [lp[0] + p[0], lp[1] + p[1], lp[2] + p[2]], size, mat: q.mat, m: mmul(R, partMatrix(q)) };
  }
  return out;
}
function scaleSize(q: Part, s: Vec3): Vec3 {
  const m = partMatrix(q); const out: Vec3 = [0, 0, 0];
  for (let k = 0; k < 3; k++) { // local axis k expressed in model space, stretched by s
    const ax = m[k], ay = m[3 + k], az = m[6 + k];
    out[k] = q.size[k] * Math.hypot(ax * s[0], ay * s[1], az * s[2]);
  }
  return out;
}
/** Reflect a group across the plane through the origin perpendicular to `axis` (default 'y' = left/right swap). */
export function mirror(parts: Part[], axis: 'x' | 'y' | 'z' = 'y'): Part[] {
  const k = axis === 'x' ? 0 : axis === 'y' ? 1 : 2;
  const S: M3 = [1, 0, 0, 0, 1, 0, 0, 0, 1]; S[k * 4] = -1;
  return parts.map(q => {
    const pos: Vec3 = [q.pos[0], q.pos[1], q.pos[2]]; pos[k] = -pos[k];
    // every primitive is symmetric under a flip of any local axis, so S*M*S is an equivalent proper rotation
    return { shape: q.shape, pos, size: q.size, mat: q.mat, m: mmul(mmul(S, partMatrix(q)), S) };
  });
}
/** Swap materials on a group: pass a Mat/ramp to paint everything, or a function to remap. */
export function recolor(parts: Part[], to: MatLike | ((m: Mat) => MatLike)): Part[] {
  return parts.map(q => ({ ...q, mat: typeof to === 'function' ? to(mat(q.mat)) : to }));
}

// ---------- the ray-caster ----------
const DLEN = Math.hypot(1, 1, 0.8);
/** unit vector pointing from the scene toward the camera */
const VIEW: Vec3 = [1 / DLEN, 1 / DLEN, 0.8 / DLEN];
/** unit vector pointing toward the key light: screen upper-left, a little toward the viewer */
export const LIGHT: Vec3 = v3.norm([-0.147, 0.701, 0.971]);
const BANDS = [-0.45, 0.1, 0.62, 0.93];
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const FAR = 64;
const hit = { t: 0, nx: 0, ny: 0, nz: 0 };

function toneOf(nl: number): number {
  // piecewise-linear continuous tone 0..5 through the band thresholds
  if (nl < BANDS[0]) return Math.max(0, 1 + (nl - BANDS[0]) / (BANDS[0] + 1));
  for (let k = 1; k < 4; k++) if (nl < BANDS[k]) return k + (nl - BANDS[k - 1]) / (BANDS[k] - BANDS[k - 1]);
  return 4 + Math.min(0.99, (nl - BANDS[3]) / (1 - BANDS[3]));
}

/** Ray/primitive intersection in the part's local frame. Returns true and fills `hit` (t, local-space gradient normal). */
function intersect(shape: Part['shape'], ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, hx: number, hy: number, hz: number): boolean {
  switch (shape) {
    case 'box': {
      let t0 = -Infinity, t1 = Infinity, ax = 0, sg = 0;
      if (Math.abs(dx) < 1e-9) { if (Math.abs(ox) > hx) return false; } else {
        let a = (-hx - ox) / dx, b = (hx - ox) / dx, s = -1; if (a > b) { const c = a; a = b; b = c; s = 1; }
        if (a > t0) { t0 = a; ax = 0; sg = s; } if (b < t1) t1 = b;
      }
      if (Math.abs(dy) < 1e-9) { if (Math.abs(oy) > hy) return false; } else {
        let a = (-hy - oy) / dy, b = (hy - oy) / dy, s = -1; if (a > b) { const c = a; a = b; b = c; s = 1; }
        if (a > t0) { t0 = a; ax = 1; sg = s; } if (b < t1) t1 = b;
      }
      if (Math.abs(dz) < 1e-9) { if (Math.abs(oz) > hz) return false; } else {
        let a = (-hz - oz) / dz, b = (hz - oz) / dz, s = -1; if (a > b) { const c = a; a = b; b = c; s = 1; }
        if (a > t0) { t0 = a; ax = 2; sg = s; } if (b < t1) t1 = b;
      }
      if (t0 > t1 || t0 < 0) return false;
      hit.t = t0; hit.nx = ax === 0 ? sg : 0; hit.ny = ax === 1 ? sg : 0; hit.nz = ax === 2 ? sg : 0; return true;
    }
    case 'ellipsoid': {
      const px = ox / hx, py = oy / hy, pz = oz / hz, qx = dx / hx, qy = dy / hy, qz = dz / hz;
      const a = qx * qx + qy * qy + qz * qz, b = px * qx + py * qy + pz * qz, c = px * px + py * py + pz * pz - 1;
      const disc = b * b - a * c; if (disc < 0) return false;
      const t = (-b - Math.sqrt(disc)) / a; if (t < 0) return false;
      hit.t = t; hit.nx = (px + t * qx) / hx; hit.ny = (py + t * qy) / hy; hit.nz = (pz + t * qz) / hz; return true;
    }
    case 'cylinder': {
      const px = ox / hx, py = oy / hy, qx = dx / hx, qy = dy / hy;
      const a = qx * qx + qy * qy, b = px * qx + py * qy, c = px * px + py * py - 1;
      let s0 = -Infinity, s1 = Infinity;
      if (a < 1e-12) { if (c > 0) return false; } else {
        const disc = b * b - a * c; if (disc < 0) return false;
        const r = Math.sqrt(disc); s0 = (-b - r) / a; s1 = (-b + r) / a;
      }
      let z0 = -Infinity, z1 = Infinity, zs = 0;
      if (Math.abs(dz) < 1e-9) { if (Math.abs(oz) > hz) return false; } else {
        z0 = (-hz - oz) / dz; z1 = (hz - oz) / dz; zs = -1; if (z0 > z1) { const t = z0; z0 = z1; z1 = t; zs = 1; }
      }
      const te = Math.max(s0, z0), tx = Math.min(s1, z1);
      if (te > tx || te < 0) return false;
      hit.t = te;
      if (s0 >= z0) { hit.nx = (px + te * qx) / hx; hit.ny = (py + te * qy) / hy; hit.nz = 0; } else { hit.nx = 0; hit.ny = 0; hit.nz = zs; }
      return true;
    }
    case 'cone': {
      // scaled space: base radius 1 at z=-1, apex at z=+1 ; radius(z) = (1-z)/2
      const px = ox / hx, py = oy / hy, pz = oz / hz, qx = dx / hx, qy = dy / hy, qz = dz / hz;
      const w0 = 1 - pz, k2 = 0.25;
      const A = qx * qx + qy * qy - k2 * qz * qz, B = px * qx + py * qy + k2 * w0 * qz, C = px * px + py * py - k2 * w0 * w0;
      let best = Infinity, side = true;
      if (Math.abs(A) < 1e-12) { if (Math.abs(B) > 1e-12) { const t = -C / (2 * B); const z = pz + t * qz; if (t >= 0 && z >= -1 && z <= 1) best = t; } } else {
        const disc = B * B - A * C;
        if (disc >= 0) {
          const r = Math.sqrt(disc);
          let t = (-B - r) / A, z = pz + t * qz; if (t >= 0 && z >= -1 && z <= 1 && t < best) best = t;
          t = (-B + r) / A; z = pz + t * qz; if (t >= 0 && z >= -1 && z <= 1 && t < best) best = t;
        }
      }
      if (Math.abs(qz) > 1e-12) {
        const t = (-1 - pz) / qz;
        if (t >= 0 && t < best) { const x = px + t * qx, y = py + t * qy; if (x * x + y * y <= 1) { best = t; side = false; } }
      }
      if (best === Infinity) return false;
      hit.t = best;
      if (side) { const x = px + best * qx, y = py + best * qy, w = 1 - (pz + best * qz); hit.nx = x / hx; hit.ny = y / hy; hit.nz = k2 * w / hz; } else { hit.nx = 0; hit.ny = 0; hit.nz = -1; }
      return true;
    }
    case 'capsule': {
      const rz = Math.min(hx, hy, hz), L = Math.max(0, hz / rz - 1);
      const px = ox / hx, py = oy / hy, pz = oz / rz, qx = dx / hx, qy = dy / hy, qz = dz / rz;
      const a = qx * qx + qy * qy, b = px * qx + py * qy, c = px * px + py * py - 1;
      let cz = 0;
      if (a > 1e-12) {
        const disc = b * b - a * c; if (disc < 0) return false;
        const t = (-b - Math.sqrt(disc)) / a, z = pz + t * qz;
        if (Math.abs(z) <= L) { if (t < 0) return false; hit.t = t; hit.nx = (px + t * qx) / hx; hit.ny = (py + t * qy) / hy; hit.nz = 0; return true; }
        cz = z > 0 ? L : -L;
      } else { if (c > 0) return false; cz = qz < 0 ? L : -L; }
      const sz = pz - cz, a2 = a + qz * qz, b2 = b + sz * qz, c2 = c + sz * sz;
      const disc = b2 * b2 - a2 * c2; if (disc < 0) return false;
      const t = (-b2 - Math.sqrt(disc)) / a2; if (t < 0) return false;
      hit.t = t; hit.nx = (px + t * qx) / hx; hit.ny = (py + t * qy) / hy; hit.nz = (sz + t * qz) / rz; return true;
    }
  }
  return false;
}

interface Prepped { shape: Part['shape']; m: M3; px: number; py: number; pz: number; hx: number; hy: number; hz: number; mat: Mat; ramp: readonly number[]; br: number }

function prep(parts: Part[], yaw: number): Prepped[] {
  const Y = euler(yaw, 0, 0); const out: Prepped[] = [];
  for (const p of parts) {
    const hx = Math.abs(p.size[0]) / 2, hy = Math.abs(p.size[1]) / 2, hz = Math.abs(p.size[2]) / 2;
    if (hx < 1e-5 || hy < 1e-5 || hz < 1e-5) continue;
    const m = mmul(Y, partMatrix(p)), pos = mvec(Y, p.pos), mt = mat(p.mat);
    const ramp = RAMPS[mt.ramp]; if (!ramp) throw new Error(`[bake] unknown ramp "${mt.ramp}"`);
    out.push({ shape: p.shape, m, px: pos[0], py: pos[1], pz: pos[2], hx, hy, hz, mat: mt, ramp, br: Math.hypot(hx, hy, hz) });
  }
  return out;
}

export const renderParts: RenderPartsFn = (parts, opts) => {
  const W = opts.w | 0, H = opts.h | 0, ax = opts.ax, ay = opts.ay, N = W * H;
  const P = prep(parts, opts.yaw ?? 0);
  const depth = new Float32Array(N).fill(Infinity);
  const pid = new Int16Array(N).fill(-1);
  const tone = new Int8Array(N);
  const zbuf = new Float32Array(N);
  const [vx, vy, vz] = VIEW;

  for (let i = 0; i < P.length; i++) {
    const p = P[i], m = p.m;
    const cx = (p.px - p.py) * 16 + ax, cy = (p.px + p.py) * 8 - p.pz * 20 + ay, rad = p.br * 23.2 + 1.5;
    const x0 = Math.max(0, Math.floor(cx - rad)), x1 = Math.min(W - 1, Math.ceil(cx + rad));
    const y0 = Math.max(0, Math.floor(cy - rad)), y1 = Math.min(H - 1, Math.ceil(cy + rad));
    if (x0 > x1 || y0 > y1) continue;
    // ray direction (toward the scene) in local space = M^T * (-VIEW)
    const dx = -(m[0] * vx + m[3] * vy + m[6] * vz), dy = -(m[1] * vx + m[4] * vy + m[7] * vz), dz = -(m[2] * vx + m[5] * vy + m[8] * vz);
    const emis = p.mat.emissive, bias = p.mat.bias ?? 0, dith = !!p.mat.dither;
    for (let y = y0; y <= y1; y++) {
      const v = y + 0.5 - ay;
      for (let x = x0; x <= x1; x++) {
        const u = x + 0.5 - ax;
        // point on the ground plane seen through this pixel, pushed FAR toward the camera
        const gx = (u / 16 + v / 8) / 2, gy = (v / 8 - u / 16) / 2;
        const wx = gx + vx * FAR - p.px, wy = gy + vy * FAR - p.py, wz = vz * FAR - p.pz;
        const ox = m[0] * wx + m[3] * wy + m[6] * wz, oy = m[1] * wx + m[4] * wy + m[7] * wz, oz = m[2] * wx + m[5] * wy + m[8] * wz;
        if (!intersect(p.shape, ox, oy, oz, dx, dy, dz, p.hx, p.hy, p.hz)) continue;
        // camera-space depth (smaller = nearer), comparable between neighbouring pixels
        const d = hit.t - FAR - (gx * vx + gy * vy);
        const idx = y * W + x;
        if (d >= depth[idx]) continue;
        depth[idx] = d; pid[idx] = i;
        const hzWorld = vz * FAR - hit.t * vz;
        zbuf[idx] = hzWorld;
        if (emis !== undefined) { tone[idx] = emis; continue; }
        let nx = m[0] * hit.nx + m[1] * hit.ny + m[2] * hit.nz, ny = m[3] * hit.nx + m[4] * hit.ny + m[5] * hit.nz, nz = m[6] * hit.nx + m[7] * hit.ny + m[8] * hit.nz;
        const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
        let tf = toneOf(nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) + bias;
        if (opts.ao && hzWorld < 0.075 && nz < 0.6) tf -= 0.9;
        if (dith) tf += (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16 - 0.5;
        const ti = Math.floor(tf);
        tone[idx] = ti < 0 ? 0 : ti > 4 ? 4 : ti;
      }
    }
  }

  const keep = (i: number) => { const mt = P[pid[i]].mat; return mt.emissive !== undefined || !!mt.detail; };
  // ---- orphan filter ----
  if (opts.orphans !== false) {
    // 1) lone silhouette pixels
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (pid[i] < 0 || keep(i)) continue;
      const n = (x > 0 && pid[i - 1] >= 0 ? 1 : 0) + (x < W - 1 && pid[i + 1] >= 0 ? 1 : 0) + (y > 0 && pid[i - W] >= 0 ? 1 : 0) + (y < H - 1 && pid[i + W] >= 0 ? 1 : 0);
      if (n === 0) pid[i] = -1;
    }
    // 2) lone pixels of a material / tone inside a body -> adopt the nearest-depth neighbour
    const pid2 = pid.slice(), tone2 = tone.slice();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (pid2[i] < 0 || keep(i)) continue;
      const ramp = P[pid2[i]].ramp, t = tone2[i];
      let same = 0, bestJ = -1, bestD = Infinity, filled = 0;
      for (let k = 0; k < 4; k++) {
        const j = k === 0 ? (x > 0 ? i - 1 : -1) : k === 1 ? (x < W - 1 ? i + 1 : -1) : k === 2 ? (y > 0 ? i - W : -1) : (y < H - 1 ? i + W : -1);
        if (j < 0 || pid2[j] < 0) continue;
        filled++;
        if (P[pid2[j]].ramp === ramp && tone2[j] === t) { same++; break; }
        const dd = Math.abs(depth[j] - depth[i]); if (dd < bestD && !keep(j)) { bestD = dd; bestJ = j; }
      }
      if (same === 0 && filled >= 2 && bestJ >= 0) {
        // also look at diagonals: a pixel that continues a diagonal line is not an orphan
        let diag = false;
        for (let k = 0; k < 4 && !diag; k++) {
          const xx = x + (k & 1 ? 1 : -1), yy = y + (k & 2 ? 1 : -1);
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const j = yy * W + xx; if (pid2[j] >= 0 && P[pid2[j]].ramp === ramp && tone2[j] === t) diag = true;
        }
        if (!diag) { pid[i] = pid2[bestJ]; tone[i] = tone2[bestJ]; }
      }
    }
  }

  // ---- inner lines: the FARTHER pixel across a depth gap between two parts is darkened ----
  const out = new Uint8ClampedArray(N * 4);
  const lineThr = opts.inner === false ? Infinity : (opts.inner ?? 0.13);
  const outline = opts.outline !== false;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, id = pid[i]; if (id < 0) continue;
    const mt = P[id].mat; let t = tone[i];
    if (outline && lineThr < Infinity && mt.emissive === undefined && !mt.noLine && !mt.detail) {
      const d = depth[i];
      let line = false;
      if (x > 0) { const j = i - 1; if (pid[j] >= 0 && pid[j] !== id && d - depth[j] > lineThr && P[pid[j]].mat.outline !== false) line = true; }
      if (!line && x < W - 1) { const j = i + 1; if (pid[j] >= 0 && pid[j] !== id && d - depth[j] > lineThr && P[pid[j]].mat.outline !== false) line = true; }
      if (!line && y > 0) { const j = i - W; if (pid[j] >= 0 && pid[j] !== id && d - depth[j] > lineThr && P[pid[j]].mat.outline !== false) line = true; }
      if (!line && y < H - 1) { const j = i + W; if (pid[j] >= 0 && pid[j] !== id && d - depth[j] > lineThr && P[pid[j]].mat.outline !== false) line = true; }
      if (line) t = t >= 3 ? 1 : 0;
    }
    const c = P[id].ramp[t], o = i * 4;
    out[o] = (c >> 16) & 255; out[o + 1] = (c >> 8) & 255; out[o + 2] = c & 255; out[o + 3] = mt.accent ? 254 : 255;
  }

  // ---- ground shadow (props): any-hit toward the light from the ground point under each empty pixel ----
  if (opts.shadow) {
    const sh = new Uint8Array(N);
    const L = v3.norm([LIGHT[0], LIGHT[1], LIGHT[2] * 1.25]);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (pid[i] >= 0) continue;
      const u = x + 0.5 - ax, v = y + 0.5 - ay, gx = (u / 16 + v / 8) / 2, gy = (v / 8 - u / 16) / 2;
      for (let k = 0; k < P.length; k++) {
        const p = P[k], m = p.m; if (p.mat.outline === false) continue;
        const wx = gx - p.px, wy = gy - p.py, wz = 0.01 - p.pz;
        if (intersect(p.shape, m[0] * wx + m[3] * wy + m[6] * wz, m[1] * wx + m[4] * wy + m[7] * wz, m[2] * wx + m[5] * wy + m[8] * wz,
          m[0] * L[0] + m[3] * L[1] + m[6] * L[2], m[1] * L[0] + m[4] * L[1] + m[7] * L[2], m[2] * L[0] + m[5] * L[1] + m[8] * L[2], p.hx, p.hy, p.hz)) { sh[i] = 1; break; }
      }
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (!sh[i]) continue;
      const core = (x > 0 && (sh[i - 1] || pid[i - 1] >= 0)) && (x < W - 1 && (sh[i + 1] || pid[i + 1] >= 0)) && (y > 0 && (sh[i - W] || pid[i - W] >= 0)) && (y < H - 1 && (sh[i + W] || pid[i + W] >= 0));
      const on = core ? ((x + y) & 1) === 0 : ((x & 1) === 0 && (y & 1) === 0);
      if (on) { const o = i * 4; out[o] = (INK >> 16) & 255; out[o + 1] = (INK >> 8) & 255; out[o + 2] = INK & 255; out[o + 3] = 255; }
      else sh[i] = 2; // shadowed but left transparent: still blocks the outline pass below
    }
    for (let i = 0; i < N; i++) if (sh[i] === 1 && out[i * 4 + 3] === 0) sh[i] = 2;
    // mark dithered shadow pixels so the outline pass does not treat them as body
    if (outline) outlinePass(out, pid, P, W, H, sh);
  } else if (outline) outlinePass(out, pid, P, W, H, null);

  return { w: W, h: H, data: out, ax, ay };
};

/** 1 px outer outline: INK on the shadow side (below / right of the body), the material's darkest tone on the lit side. */
function outlinePass(out: Uint8ClampedArray, pid: Int16Array, P: Prepped[], W: number, H: number, sh: Uint8Array | null): void {
  const solid = (j: number) => pid[j] >= 0 && P[pid[j]].mat.outline !== false;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (pid[i] >= 0) continue;
    // lit side first: the body is below or to the right of this pixel
    let c = -1;
    if (y < H - 1 && solid(i + W)) c = litEdge(P[pid[i + W]]);
    else if (x < W - 1 && solid(i + 1)) c = litEdge(P[pid[i + 1]]);
    else if ((y > 0 && solid(i - W)) || (x > 0 && solid(i - 1))) c = INK;
    if (c < 0) continue;
    const o = i * 4; out[o] = (c >> 16) & 255; out[o + 1] = (c >> 8) & 255; out[o + 2] = c & 255; out[o + 3] = 255;
  }
}
function litEdge(p: Prepped): number { return p.mat.accent ? INK : p.ramp[0]; }

// ---------- frames ----------
/** Crop a frame to its non-transparent bounding box; the anchor moves with it. Empty frames become 1x1 transparent. */
export function trimFrame<T extends { w: number; h: number; data: Uint8ClampedArray; ax: number; ay: number }>(f: T): T {
  const { w, h, data } = f;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] !== 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return { ...f, w: 1, h: 1, data: new Uint8ClampedArray(4), ax: 0, ay: 0 };
  const nw = x1 - x0 + 1, nh = y1 - y0 + 1, nd = new Uint8ClampedArray(nw * nh * 4);
  for (let y = 0; y < nh; y++) nd.set(data.subarray(((y + y0) * w + x0) * 4, ((y + y0) * w + x0 + nw) * 4), y * nw * 4);
  return { ...f, w: nw, h: nh, data: nd, ax: f.ax - x0, ay: f.ay - y0 };
}
/** Render + trim + name: the one call most art modules need. */
export function renderFrame(name: string, parts: Part[], opts: RenderOpts, meta?: Record<string, unknown>): Frame {
  const r = renderParts(parts, opts);
  const f = trimFrame({ name, w: r.w, h: r.h, data: r.data, ax: r.ax, ay: r.ay } as Frame);
  if (meta) f.meta = meta;
  return f;
}
/** Paste `src` onto `dst` (both RGBA8) with its top-left at (x, y); transparent source pixels are skipped. */
export function blit(dst: { w: number; h: number; data: Uint8ClampedArray }, src: { w: number; h: number; data: Uint8ClampedArray | Uint8Array }, x: number, y: number): void {
  for (let sy = 0; sy < src.h; sy++) {
    const dy = y + sy; if (dy < 0 || dy >= dst.h) continue;
    for (let sx = 0; sx < src.w; sx++) {
      const dx = x + sx; if (dx < 0 || dx >= dst.w) continue;
      const si = (sy * src.w + sx) * 4; if (src.data[si + 3] === 0) continue;
      const di = (dy * dst.w + dx) * 4;
      dst.data[di] = src.data[si]; dst.data[di + 1] = src.data[si + 1]; dst.data[di + 2] = src.data[si + 2]; dst.data[di + 3] = src.data[si + 3];
    }
  }
}
/** The 8 facing yaws in sprite-direction order (dir d faces world angle d*45 deg). */
export const DIR_YAWS = [0, 45, 90, 135, 180, 225, 270, 315] as const;
