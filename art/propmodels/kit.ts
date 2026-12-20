// Prop modelling kit: terse builders for the primitive-model DSL (tools/bake/api.ts).
// Model space = world units, z up, origin = ground-contact anchor (centre of the footprint).
// Screen: +x goes down-right, +y goes down-left; the camera sees the +x face (right), the +y face (left) and the top.
import type { Part, Mat } from '../../tools/bake/api';
import type { RampName } from '../palette';
import { mmul, partMatrix } from '../../tools/bake/render';

export type M = Mat | RampName;
export type V3 = [number, number, number];

export interface PropDef {
  id: string;
  parts: Part[];
  /** tiles covered [along x, along y]; omitted = 1x1 */
  footprint?: [number, number];
  shadow?: boolean;
  /** seamless tiling piece: which axes it joins along (outline is removed on those joints) */
  tile?: 'x' | 'y' | 'xy';
  yaw?: number;
  /** model-space position of the main light source (for runtime light placement) */
  glow?: V3;
  /** lies flat on the ground (bridges, rails): draw below actors */
  flat?: boolean;
}

// ---------- materials ----------
export const m = (ramp: RampName, bias = 0, dither = false): Mat => (dither ? { ramp, bias, dither } : { ramp, bias });
/** unlit, always this ramp index (glowing things) */
export const lit = (ramp: RampName, idx = 3): Mat => ({ ramp, emissive: idx });

// ---------- primitives (z0 = bottom of the part unless noted) ----------
export function box(x: number, y: number, z0: number, sx: number, sy: number, sz: number, mat: M, rot?: V3): Part {
  return { shape: 'box', pos: [x, y, z0 + sz / 2], size: [sx, sy, sz], rot, mat };
}
export function cyl(x: number, y: number, z0: number, d: number, h: number, mat: M, rot?: V3): Part {
  return { shape: 'cylinder', pos: [x, y, z0 + h / 2], size: [d, d, h], rot, mat };
}
export function cone(x: number, y: number, z0: number, d: number, h: number, mat: M, rot?: V3): Part {
  return { shape: 'cone', pos: [x, y, z0 + h / 2], size: [d, d, h], rot, mat };
}
/** ellipsoid by CENTRE */
export function ell(x: number, y: number, zc: number, sx: number, sy: number, sz: number, mat: M, rot?: V3): Part {
  return { shape: 'ellipsoid', pos: [x, y, zc], size: [sx, sy, sz], rot, mat };
}
export function cap(x: number, y: number, z0: number, d: number, h: number, mat: M, rot?: V3): Part {
  return { shape: 'capsule', pos: [x, y, z0 + h / 2], size: [d, d, h], rot, mat };
}

// Rotation convention (api.ts): R = Rz(yaw) * Ry(pitch) * Rx(roll), right-handed, degrees.
// If the renderer's handedness differs, flip these two signs and everything follows.
export const PITCH_SIGN = 1;
export const ROLL_SIGN = 1;
const DEG = 180 / Math.PI;

/** A part whose local z axis runs from a to b (logs, branches, poles, rails). */
export function beam(a: V3, b: V3, d: number, mat: M, shape: Part['shape'] = 'cylinder', d2 = d): Part {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz) || 1e-6;
  const horiz = Math.hypot(dx, dy);
  const yaw = horiz < 1e-6 ? 0 : Math.atan2(dy, dx) * DEG;
  const pitch = Math.acos(Math.max(-1, Math.min(1, dz / len))) * DEG * PITCH_SIGN;
  return { shape, pos: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], size: [d, d2, len], rot: [yaw, pitch, 0], mat };
}
/** A plank: box whose long local x axis runs from a to b; `w` = width (local y, horizontal), `t` = thickness. */
export function plank(a: V3, b: V3, w: number, t: number, mat: M): Part {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz) || 1e-6;
  const yaw = Math.atan2(dy, dx) * DEG;
  const pitch = -Math.asin(Math.max(-1, Math.min(1, dz / len))) * DEG * PITCH_SIGN;
  return { shape: 'box', pos: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], size: [len, w, t], rot: [yaw, pitch, 0], mat };
}

// ---------- transforms ----------
export function move(ps: Part[], dx: number, dy: number, dz = 0): Part[] {
  return ps.map(p => ({ ...p, pos: [p.pos[0] + dx, p.pos[1] + dy, p.pos[2] + dz] as V3 }));
}
/** rotate a whole model about the z axis through the origin */
export function spin(ps: Part[], deg: number): Part[] {
  const c = Math.cos(deg / DEG), s = Math.sin(deg / DEG);
  return ps.map(p => {
    const r = p.rot ?? [0, 0, 0];
    return { ...p, pos: [p.pos[0] * c - p.pos[1] * s, p.pos[0] * s + p.pos[1] * c, p.pos[2]] as V3, rot: [r[0] + deg, r[1], r[2]] as V3 };
  });
}
/** mirror across the x=y plane: turns an "_x" model into its "_y" twin with the detailed face still toward the camera */
export function flipXY(ps: Part[]): Part[] {
  const S = [0, 1, 0, 1, 0, 0, 0, 0, 1];
  return ps.map(p => {
    const plain = !p.m && (!p.rot || (p.rot[0] === 0 && p.rot[1] === 0 && p.rot[2] === 0));
    const out: Part = { shape: p.shape, pos: [p.pos[1], p.pos[0], p.pos[2]], size: [p.size[1], p.size[0], p.size[2]], mat: p.mat };
    if (!plain) out.m = mmul(mmul(S, partMatrix(p)), S);
    return out;
  });
}
export function scaleAll(ps: Part[], s: number): Part[] {
  return ps.map(p => ({ ...p, pos: [p.pos[0] * s, p.pos[1] * s, p.pos[2] * s] as V3, size: [p.size[0] * s, p.size[1] * s, p.size[2] * s] as V3 }));
}

// ---------- deterministic scatter ----------
export function rnd(seed: number): (a?: number, b?: number) => number {
  let s = (seed * 2654435761) >>> 0 || 1;
  return (a = 0, b = 1) => {
    s = (s + 0x6d2b79f5) >>> 0; let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return a + (b - a) * (((t ^ (t >>> 14)) >>> 0) / 4294967296);
  };
}

// ---------- shared set-pieces ----------
/** a layered fire: dark outer tongues, orange body, white-hot heart pressed toward the camera. `s` = base diameter. */
export function fire(x: number, y: number, z: number, s: number): Part[] {
  const F = (i: number) => lit('flame', i);
  return [
    ell(x, y, z + s * 0.3, s, s, s * 0.7, F(1)), cone(x - s * 0.06, y - s * 0.06, z + s * 0.3, s * 0.8, s * 1.5, F(1)),
    cone(x - s * 0.34, y + s * 0.2, z + s * 0.1, s * 0.34, s * 0.9, F(1)), cone(x + s * 0.3, y - s * 0.3, z + s * 0.1, s * 0.3, s * 0.75, F(1)),
    ell(x + s * 0.16, y + s * 0.16, z + s * 0.28, s * 0.74, s * 0.74, s * 0.56, F(2)), cone(x + s * 0.12, y + s * 0.12, z + s * 0.3, s * 0.52, s * 1.05, F(2)),
    ell(x + s * 0.28, y + s * 0.28, z + s * 0.22, s * 0.46, s * 0.46, s * 0.4, F(3)), cone(x + s * 0.27, y + s * 0.27, z + s * 0.26, s * 0.28, s * 0.62, F(3)),
    ell(x + s * 0.36, y + s * 0.36, z + s * 0.17, s * 0.22, s * 0.22, s * 0.2, F(4)),
  ];
}
/** candle: wax stub + flame. h = wax height. */
export function candle(x: number, y: number, z: number, h: number, on = true, d = 0.07): Part[] {
  const p: Part[] = [cyl(x, y, z, d, h, m('bone', 0))];
  if (on) p.push(ell(x, y, z + h + 0.05, d * 0.9, d * 0.9, 0.12, lit('flame', 3)), ell(x, y, z + h + 0.04, d * 0.5, d * 0.5, 0.06, lit('flame', 4)));
  else p.push(cyl(x, y, z + h, 0.02, 0.03, m('slate', -1)));
  return p;
}
/**
 * A wall-mounted rectangle on a camera-facing wall. face 'y' = wall plane y=at (normal +y, screen left), u = x centre;
 * face 'x' = wall plane x=at (normal +x, screen right), u = y centre. `out` = how far it stands proud.
 */
export function onWall(face: 'x' | 'y', u: number, at: number, z0: number, w: number, h: number, out: number, mat: M): Part {
  return face === 'y' ? box(u, at + out / 2, z0, w, out, h, mat) : box(at + out / 2, u, z0, out, w, h, mat);
}
/** glazed window with timber frame + mullions. glowing = lamplit amber, else dark glass. */
export function win(face: 'x' | 'y', u: number, at: number, z0: number, w: number, h: number, glowing = true): Part[] {
  const fr = m('wood', -1);
  const p: Part[] = [
    onWall(face, u, at, z0 - 0.05, w + 0.1, h + 0.1, 0.03, fr),
    onWall(face, u, at, z0, w, h, 0.045, glowing ? lit('flame', 3) : m('slate', -1)),
  ];
  if (glowing) {
    p.push(onWall(face, u, at, z0, w * 0.55, h * 0.5, 0.05, lit('flame', 4)));
    p.push(onWall(face, u, at, z0 + h * 0.8, w, h * 0.2, 0.05, lit('flame', 2)));
  }
  p.push(onWall(face, u, at, z0, 0.045, h, 0.06, fr));
  p.push(onWall(face, u, at, z0 + h * 0.5, w, 0.045, 0.06, fr));
  p.push(onWall(face, u, at, z0 - 0.09, w + 0.16, 0.05, 0.08, m('wood', 0)));   // sill
  return p;
}
/** plank door with iron bands and a brass ring */
export function door(face: 'x' | 'y', u: number, at: number, z0: number, w: number, h: number, wood: M = m('wood', 0)): Part[] {
  return [
    onWall(face, u, at, z0, w + 0.14, h + 0.08, 0.03, m('wood', -2)),
    onWall(face, u, at, z0, w, h, 0.05, wood),
    onWall(face, u, at, z0 + h * 0.22, w, 0.05, 0.065, m('metal', -1)),
    onWall(face, u, at, z0 + h * 0.7, w, 0.05, 0.065, m('metal', -1)),
    onWall(face, u + w * 0.26, at, z0 + h * 0.44, 0.06, 0.07, 0.08, m('brass', 1)),
  ];
}

export interface RoofOpts { roof?: M; over?: number; overEnd?: number; thick?: number; trim?: M; gable?: M; courses?: number }
/**
 * Steep gable roof with its ridge along x. Covers x in [-L/2, L/2], y in [-S/2, S/2]; eaves at z0, ridge at z0 + rise.
 * Includes the stepped attic wall under the slabs (so the gable ends are closed).
 */
export function gable(L: number, S: number, z0: number, rise: number, o: RoofOpts = {}): Part[] {
  const roof = o.roof ?? m('slate', -2), over = o.over ?? 0.16, overEnd = o.overEnd ?? 0.14, t = o.thick ?? 0.09;
  const p: Part[] = [];
  const half = S / 2, ang = Math.atan2(rise, half), sl = Math.hypot(half, rise) + over;
  // attic infill
  const n = Math.max(3, Math.ceil(rise / 0.07));
  for (let i = 0; i < n; i++) {
    const wy = S * (1 - (i + 1) / n);
    if (wy <= 0.02) break;
    p.push(box(0, 0, z0 + (i * rise) / n, L, wy, rise / n, o.gable ?? m('bone', -1)));
  }
  // slabs: local y runs down the slope
  const c = Math.cos(ang), s = Math.sin(ang);
  const mid = (sl / 2) - over;              // distance from the eave line up to the slab centre... measured from eave toward ridge
  for (const side of [1, -1]) {
    const cy = side * (half - mid * c), cz = z0 + mid * s + t * 0.5 * c;
    p.push({ shape: 'box', pos: [0, cy + side * t * 0.5 * s, cz], size: [L + overEnd * 2, sl, t], rot: [0, 0, -side * ang * DEG * ROLL_SIGN], mat: roof });
  }
  // slate courses: thin dark battens down the slope
  const rm = typeof roof === 'string' ? { ramp: roof } as Mat : roof, batten: Mat = { ramp: rm.ramp, bias: (rm.bias ?? 0) - 1 };
  const nc = o.courses ?? Math.max(1, Math.round((sl - over) / 0.3) - 1);
  for (const side of [1, -1]) for (let k = 1; k <= nc; k++) {
    const dUp = ((sl - over) * k) / (nc + 1);           // distance up-slope from the eave line
    p.push({ shape: 'box', pos: [0, side * (half - dUp * c) + side * (t + 0.012) * s, z0 + dUp * s + (t + 0.012) * c], size: [L + overEnd * 2, 0.04, 0.03], rot: [0, 0, -side * ang * DEG * ROLL_SIGN], mat: batten });
  }
  // ridge cap + barge boards read as a dark trim line
  p.push(box(0, 0, z0 + rise + t * 0.3, L + overEnd * 2 + 0.04, 0.12, 0.09, o.trim ?? m('slate', -2)));
  return p;
}

export interface HouseOpts extends RoofOpts {
  L: number; S: number; wallH: number; rise: number;
  wall?: M; timber?: M; plinth?: number; frame?: boolean;
}
/** Timber-framed house shell, ridge along x, centred on the origin. Features go on face 'y' (at S/2) and gable face 'x' (at L/2). */
export function house(o: HouseOpts): Part[] {
  const { L, S, wallH, rise } = o;
  const wall = o.wall ?? m('bone', -1, true), tim = o.timber ?? m('wood', -1), pl = o.plinth ?? 0.28;
  const p: Part[] = [];
  p.push(box(0, 0, 0, L + 0.08, S + 0.08, pl, m('stone', -1)));
  p.push(box(0, 0, pl, L, S, wallH - pl, wall));
  if (o.frame !== false) {
    const e = 0.03, w = 0.1;
    // corner posts
    for (const [x, y] of [[L / 2, S / 2], [-L / 2, S / 2], [L / 2, -S / 2]] as const) p.push(box(x - Math.sign(x) * (w / 2 - e), y - Math.sign(y) * (w / 2 - e), pl, w, w, wallH - pl, tim));
    // wall plates + mid rails on the two visible faces
    p.push(onWall('y', 0, S / 2, wallH - 0.1, L, 0.1, e, tim), onWall('x', 0, L / 2, wallH - 0.1, S, 0.1, e, tim));
    p.push(onWall('y', 0, S / 2, pl, L, 0.07, e, tim), onWall('x', 0, L / 2, pl, S, 0.07, e, tim));
    // king post + collar on the gable
    p.push(onWall('x', 0, L / 2, wallH, 0.09, rise * 0.82, e, tim));
    p.push(onWall('x', 0, L / 2, wallH + rise * 0.42, S * 0.5, 0.07, e, tim));
  }
  p.push(...gable(L, S, wallH, rise, { ...o, gable: o.gable ?? wall }));
  return p;
}
/** brick/stone chimney with a dark pot; z0..z1 */
export function chimney(x: number, y: number, z0: number, z1: number, w = 0.3, smokeGlow = false): Part[] {
  const p = [box(x, y, z0, w, w, z1 - z0, m('stone', -1)), box(x, y, z1, w + 0.08, w + 0.08, 0.07, m('stone', 0)), box(x, y, z1 + 0.07, w * 0.6, w * 0.6, 0.08, m('slate', -2))];
  if (smokeGlow) p.push(box(x, y, z1 + 0.15, w * 0.4, w * 0.4, 0.02, lit('flame', 1)));
  return p;
}
/** ring of n things */
export function ring<T>(n: number, r: number, f: (x: number, y: number, i: number, a: number) => T | T[], a0 = 0): T[] {
  const out: T[] = [];
  for (let i = 0; i < n; i++) { const a = a0 + (i / n) * Math.PI * 2; const v = f(Math.cos(a) * r, Math.sin(a) * r, i, a); if (Array.isArray(v)) out.push(...v); else out.push(v); }
  return out;
}
