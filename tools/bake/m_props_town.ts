// Lowmark — town buildings, defences, interior walls, street furniture and farm plots.
// World: +x right-down, +y left-down, +z up. Visible faces: +x (shaded), +y (lit), top.
import { Scene, mat, mTrans, mRotX, mRotY, mRotZ, type Mat, type MatOpts } from './sdf';
import { reg, prop } from './registry';
import { RAMP } from '../../src/shared/palette';

const PI = Math.PI, TAU = PI * 2, DEG = PI / 180;
const fr = (v: number) => v - Math.floor(v);
type Pat = NonNullable<MatOpts['pat']>;

// ---------------------------------------------------------------- deterministic randomness
function h1(n: number): number {
  let x = (n | 0) + 0x7ed55d16;
  x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d); x = Math.imul(x ^ (x >>> 12), 0x297a2d39); x ^= x >>> 15;
  return (x >>> 0) / 4294967296;
}
function h2(a: number, b: number): number { return h1(Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663)); }
function rng(seed: number) { let i = 0; return () => h1(seed * 7919 + (i++) * 131 + 17); }

// ---------------------------------------------------------------- material cache (plain mats)
const MC = new Map<string, Mat>();
function M(ramp: string, o: MatOpts = {}): Mat {
  const k = `${ramp}|${o.dither ?? ''},${o.spec ?? ''},${o.emit ?? ''},${o.bias ?? ''},${o.flat ?? ''}`;
  let m = MC.get(k); if (!m) MC.set(k, (m = mat(ramp, o))); return m;
}

// ---------------------------------------------------------------- patterns
/** Horizontal clapboards (rows in world z), butt joints along the wall, per-board weathering. */
function plankH(seed: number, o: { pitch?: number; len?: number; alt?: string; altP?: number; damp?: number } = {}): Pat {
  const pitch = o.pitch ?? 0.2, len = o.len ?? 1.3, alt = o.alt ? RAMP[o.alt] : -1, altP = o.altP ?? 0.07, damp = o.damp ?? 0.5;
  return (_lx, _ly, _lz, wx, wy, wz) => {
    const q = wz / pitch + 0.02, r = Math.floor(q), f = q - r;
    if (f < 0.27) return -1;
    const u = (wx - wy) / len + h2(r, seed) * 3 + 50, j = Math.floor(u);
    if (u - j < 0.066 / len) return -1;
    const t = h2(r * 37 + j, seed + 11);
    let b = t < 0.22 ? -0.6 : t > 0.8 ? 0.55 : 0;
    if (wz < damp) b -= 0.5;
    if (alt >= 0 && t > 1 - altP) return { ramp: alt, bias: b };
    return b;
  };
}
/** Vertical boards (board-and-batten), keyed on distance along the wall. */
function plankV(seed: number, o: { pitch?: number; alt?: string; altP?: number; damp?: number } = {}): Pat {
  const pitch = o.pitch ?? 0.25, alt = o.alt ? RAMP[o.alt] : -1, altP = o.altP ?? 0.08, damp = o.damp ?? 0.5;
  return (_lx, _ly, _lz, wx, wy, wz) => {
    const q = (wx - wy) / pitch + 50.03, j = Math.floor(q), f = q - j;
    if (f < 0.066 / pitch) return -1;
    const t = h2(j, seed);
    let b = t < 0.25 ? -0.6 : t > 0.78 ? 0.55 : 0;
    if (wz < damp + t * 0.3) b -= 0.5;
    if (alt >= 0 && t > 1 - altP) return { ramp: alt, bias: b };
    return b;
  };
}
/** Coursed stone blocks (rows in world z). */
function blocks(seed: number, o: { rowH?: number; len?: number; alt?: string; altP?: number; hi?: number } = {}): Pat {
  const rowH = o.rowH ?? 0.25, len = o.len ?? 0.45, alt = o.alt ? RAMP[o.alt] : -1, altP = o.altP ?? 0.1, hi = o.hi ?? 0.3;
  return (_lx, _ly, _lz, wx, wy, wz) => {
    const q = wz / rowH + 0.02, r = Math.floor(q), f = q - r;
    if (f < 0.053 / rowH) return -1;
    const u = (wx - wy) / len + (r & 1) * 0.5 + h2(r, seed) * 0.35 + 50, j = Math.floor(u);
    if (u - j < 0.066 / len) return -1;
    const t = h2(r * 41 + j, seed + 7);
    let b = t < 0.24 ? -0.6 : t > 0.78 ? 0.55 : 0;
    if (f > 0.74) b += hi;
    if (alt >= 0 && t > 1 - altP) return { ramp: alt, bias: b };
    return b;
  };
}
/** Shingle / slate rows on a roof slab (slab-local: +x downslope, y along the ridge). */
function shingles(seed: number, o: { pitch?: number; len?: number; alt?: string; altP?: number; alt2?: string } = {}): Pat {
  const pitch = o.pitch ?? 0.22, len = o.len ?? 0.3, alt = o.alt ? RAMP[o.alt] : -1, altP = o.altP ?? 0.06, alt2 = o.alt2 ? RAMP[o.alt2] : -1;
  return (lx, ly) => {
    const q = lx / pitch + 100, r = Math.floor(q), f = q - r;
    if (f > 1 - 0.056 / pitch) return -1;
    const u = ly / len + (r & 1) * 0.5 + h2(r, seed) * 0.3 + 100, j = Math.floor(u);
    const t = h2(r * 29 + j, seed + 3);
    let b = t < 0.26 ? -0.6 : t > 0.8 ? 0.6 : 0;
    if (f < 0.3) b += 0.3;
    if (alt >= 0 && t > 1 - altP) return { ramp: alt, bias: b };
    if (alt2 >= 0 && t < altP * 0.6) return { ramp: alt2, bias: b };
    return b;
  };
}
/** Vertical planks in prim-local x (doors, shutters, face-attached boards). */
function plankVL(seed: number, pitch = 0.2, ledges = 0): Pat {
  return (lx, _ly, lz) => {
    const q = lx / pitch + 20.5, j = Math.floor(q), f = q - j;
    if (ledges && Math.abs(Math.abs(lz) - ledges) < 0.04) return -1.2;
    if (f < 0.066 / pitch) return -1;
    const t = h2(j, seed);
    return t < 0.3 ? -0.5 : t > 0.75 ? 0.5 : 0;
  };
}

// ---------------------------------------------------------------- shared materials
const anvilM = M('iron', { bias: -1.9, spec: 0.8 }), ironM = M('iron', { spec: 1 }), ironD = M('iron', { bias: -1.6 }), ironK = M('iron', { bias: -2.4 });
const brassM = M('brass', { spec: 1 }), ropeM = M('rope'), ropeD = M('rope', { bias: -1 });
const woodM = M('wood'), woodD = M('wood', { bias: -1 }), woodPaleM = M('woodPale'), woodWetM = M('woodWet'), woodWetD = M('woodWet', { bias: -1 });
const stoneM = M('stone', { dither: 0.5 }), stoneD = M('stone', { bias: -1 }), stoneWarmM = M('stoneWarm', { dither: 0.5 });
const sootM = M('ink', { flat: 0 }), darkM = M('ink', { flat: 1 }), paneDark = M('slate', { flat: 1 }), paneDim = M('glass', { flat: 0 });
const glowR = M('flame', { emit: 1, flat: 1 }), glowA = M('flame', { emit: 1, flat: 2 }), glowB = M('flame', { emit: 1, flat: 3 }), glowC = M('flame', { emit: 1, flat: 4 });
const emberM = M('flame', { emit: 1, flat: 0 });
const glimA = M('glim', { emit: 1, flat: 2 }), glimB = M('glim', { emit: 1, flat: 3 }), glimC = M('glim', { emit: 1, flat: 4 });
const sailM = M('sail'), sailD = M('sail', { bias: -1 });
const buoyMats = [M('oilRed'), M('oilskin'), M('oilTeal'), M('oilWhite'), M('shellBlue')];

const footStone = mat('stone', { pat: blocks(3, { rowH: 0.17, len: 0.4, alt: 'stoneWarm', altP: 0.2 }) });
const footWarm = mat('stoneWarm', { pat: blocks(5, { rowH: 0.17, len: 0.4, alt: 'stone', altP: 0.25 }) });
const brickM = mat('rust', { bias: -0.3, pat: blocks(9, { rowH: 0.15, len: 0.3, alt: 'leather', altP: 0.2, hi: 0 }) });
const chimStone = mat('stone', { pat: blocks(12, { rowH: 0.2, len: 0.33, alt: 'stoneWarm', altP: 0.2 }) });
const doorWood = mat('wood', { bias: -0.4, pat: plankVL(4, 0.2, 0.5) });
const doorPale = mat('woodPale', { bias: -0.5, pat: plankVL(6, 0.2, 0.5) });
const doorWet = mat('woodWet', { pat: plankVL(8, 0.2, 0.5) });
const doorRed = mat('oilRed', { bias: -1, pat: plankVL(2, 0.2, 0.5) });
const doorTeal = mat('oilTeal', { bias: -0.6, pat: plankVL(7, 0.2, 0.5) });
const shutTeal = mat('oilTeal', { bias: -0.5, pat: plankVL(3, 0.13) });
const shutRed = mat('oilRed', { bias: -1, pat: plankVL(5, 0.13) });
const shutWet = mat('woodWet', { pat: plankVL(9, 0.13) });
const shutPale = mat('woodPale', { bias: -0.5, pat: plankVL(10, 0.13) });

// ---------------------------------------------------------------- building helpers
type Face = 'x' | 'y';
/** Run fn in a wall-face frame: local +x = viewer's right along the wall, +y = out of the wall, +z = up.
 *  f='y': wall plane y=plane, c = world x of local origin. f='x': wall plane x=plane, c = world y. */
function onFace(s: Scene, f: Face, plane: number, c: number, z: number, fn: () => void) {
  if (f === 'y') s.push(mTrans(c, plane, z)); else s.push(mTrans(plane, c, z), mRotZ(-PI / 2));
  fn(); s.pop();
}
/** Window centred on the face-frame origin. */
function win(s: Scene, w: number, h: number, o: { lit?: boolean | number; shut?: Mat; frame?: Mat; sill?: Mat; bars?: number } = {}) {
  const hw = w / 2, hh = h / 2, fm = o.frame ?? woodWetD, lit = o.lit ?? true;
  s.box(0, 0, 0, hw + 0.065, 0.05, hh + 0.055, fm, 0);
  s.box(0, 0.03, 0, hw, 0.045, hh, lit === 2 ? glowR : lit ? glowA : paneDark, 0);
  if (lit === true) s.box(0, 0.04, -hh * 0.25, hw * 0.8, 0.045, hh * 0.6, glowB, 0);
  if ((o.bars ?? 2) >= 1) s.box(0, 0.05, 0, 0.032, 0.045, hh, fm, 0);
  if ((o.bars ?? 2) >= 2) s.box(0, 0.05, 0.02, hw, 0.045, 0.026, fm, 0);
  s.box(0, 0.06, -hh - 0.08, hw + 0.11, 0.075, 0.03, o.sill ?? woodPaleM, 0);
  if (o.shut) {
    const sw = Math.max(0.1, hw * 0.55);
    s.box(-(hw + 0.07 + sw), 0.03, 0, sw, 0.035, hh + 0.03, o.shut, 0, mRotY(2 * DEG));
    s.box(hw + 0.07 + sw, 0.03, -0.02, sw, 0.035, hh + 0.03, o.shut, 0, mRotY(-3 * DEG));
  }
}
/** Door standing on the face-frame origin (bottom centre). */
function door(s: Scene, w: number, h: number, m: Mat, o: { frame?: Mat; step?: Mat | null; knob?: boolean; lintel?: Mat; base?: number } = {}) {
  const fm = o.frame ?? woodWetD, base = o.base ?? 0.16;
  s.box(0, 0, h / 2 + 0.03, w / 2 + 0.085, 0.055, h / 2 + 0.07, fm, 0);
  s.box(0, 0.04, h / 2, w / 2, 0.05, h / 2, m, 0);
  if (o.knob !== false) s.sphere(w / 2 - 0.13, 0.11, h * 0.48, 0.045, brassM);
  if (o.lintel) s.box(0, 0.05, h + 0.14, w / 2 + 0.18, 0.08, 0.06, o.lintel, 0);
  if (o.step !== null) s.box(0, 0.2, -base / 2, w / 2 + 0.14, 0.2, base / 2, o.step ?? stoneM, 0.02);
}
/** Hanging lantern; (x,y,z) is the hang point at the top. */
function lantern(s: Scene, x: number, y: number, z: number, k = 1, glow: Mat = glowB) {
  s.cyl(x, y, z - 0.06 * k, x, y, z, 0.025 * k, ironD);
  s.cone(x, y, z - 0.14 * k, x, y, z - 0.05 * k, 0.11 * k, 0.03 * k, ironD);
  s.cyl(x, y, z - 0.34 * k, x, y, z - 0.14 * k, 0.078 * k, glow, 0);
  s.cyl(x, y, z - 0.39 * k, x, y, z - 0.33 * k, 0.098 * k, ironD, 0.01);
}
/** Wall lantern on a bracket (face frame). */
function wallLamp(s: Scene, x: number, z: number, k = 1) {
  s.box(x, 0.12, z + 0.02, 0.03, 0.14, 0.03, ironD, 0);
  lantern(s, x, 0.24, z, k);
}
/** Gable roof of two overhanging slabs (+ optional wall-material gable wedge). axis = ridge direction.
 *  hw = half-width across the ridge, hl = half-length along it. */
function gableRoof(s: Scene, cx: number, cy: number, z0: number, hw: number, hl: number, rise: number, axis: Face, roofM: Mat, wallM: Mat | null,
  o: { oe?: number; og?: number; th?: number; barge?: Mat; cap?: Mat; ends?: [number, number] } = {}) {
  const oe = o.oe ?? 0.22, og = o.og ?? 0.16, th = o.th ?? 0.1;
  const a = Math.atan2(rise, hw), L = (hw + oe) / Math.cos(a), base = axis === 'y' ? 0 : PI / 2;
  if (wallM) s.wedge(cx, cy, z0, hw, hl, rise, wallM, axis === 'y' ? undefined : mRotZ(PI / 2));
  for (const t0 of [base, base + PI]) {
    s.push(mTrans(cx, cy, z0 + rise), mRotZ(t0), mRotY(a));
    s.box(L / 2 - 0.03, 0, th / 2, L / 2 + 0.03, hl + og, th / 2, roofM, 0);
    if (o.barge) for (const e of o.ends ?? [-1, 1]) s.box(L / 2 - 0.03, e * (hl + og), th / 2 - 0.03, L / 2 + 0.04, 0.04, th / 2 + 0.04, o.barge, 0);
    s.pop();
  }
  const zr = z0 + rise + th * 0.95, rl = hl + og + 0.02, cm = o.cap ?? ironK;
  if (axis === 'y') s.cyl(cx, cy - rl, zr, cx, cy + rl, zr, 0.07, cm, 0); else s.cyl(cx - rl, cy, zr, cx + rl, cy, zr, 0.07, cm, 0);
}
/** Mono-pitch slab roof: high edge at -dir side. dir = downslope direction angle (0:+x, PI/2:+y). (cx,cy,zHigh) = centre of the HIGH edge. */
function leanRoof(s: Scene, cx: number, cy: number, zHigh: number, run: number, hl: number, drop: number, dir: number, roofM: Mat, o: { th?: number; barge?: Mat } = {}) {
  const th = o.th ?? 0.09, a = Math.atan2(drop, run), L = Math.hypot(run, drop);
  s.push(mTrans(cx, cy, zHigh), mRotZ(dir), mRotY(a));
  s.box(L / 2, 0, th / 2, L / 2, hl, th / 2, roofM, 0);
  if (o.barge) for (const e of [-1, 1]) s.box(L / 2, e * hl, th / 2 - 0.02, L / 2 + 0.03, 0.035, th / 2 + 0.035, o.barge, 0);
  s.pop();
}
function chimney(s: Scene, x: number, y: number, z0: number, z1: number, hw: number, m: Mat, o: { pots?: number; tilt?: number; cap?: Mat } = {}) {
  s.push(mTrans(x, y, z0), mRotY((o.tilt ?? 0) * DEG));
  const h = z1 - z0;
  s.box(0, 0, h / 2, hw, hw, h / 2, m, 0);
  s.box(0, 0, h + 0.04, hw + 0.055, hw + 0.055, 0.055, o.cap ?? stoneD, 0.01);
  const n = o.pots ?? 1;
  for (let i = 0; i < n; i++) {
    const py = n === 1 ? 0 : (i - (n - 1) / 2) * hw * 1.1;
    s.cyl(0, py, h + 0.08, 0, py, h + 0.3, Math.min(0.1, hw * 0.55), M('rust', { bias: -0.5 }), 0.01);
    s.cyl(0, py, h + 0.29, 0, py, h + 0.31, Math.min(0.065, hw * 0.36), sootM, 0);
  }
  s.pop();
}
const barrelMats = new Map<string, Mat>();
function barrelMat(hh: number, ramp = 'wood'): Mat {
  const k = ramp + hh.toFixed(3); let m = barrelMats.get(k);
  if (!m) barrelMats.set(k, (m = mat(ramp, {
    pat: (lx, ly, lz) => {
      const a = Math.abs(lz) / hh;
      if (a > 0.42 && a < 0.62) return { ramp: RAMP.iron, bias: -1.2 };
      if (a > 0.93) return -0.6;
      const q = Math.atan2(ly, lx) / TAU * 12 + 20; return q - Math.floor(q) < 0.22 ? -0.8 : 0;
    },
  })));
  return m;
}
/** Upright barrel standing at (x,y,z). */
function barrel(s: Scene, x: number, y: number, z: number, r = 0.22, h = 0.6, ramp = 'wood') {
  s.group(0.04);
  s.cyl(x, y, z, x, y, z + h, r * 0.9, barrelMat(h / 2, ramp), 0.03);
  s.ellipsoid(x, y, z + h / 2, r * 1.04, r * 1.04, h * 0.42, barrelMat(h / 2, ramp));
  s.endGroup();
  s.cyl(x, y, z + h - 0.02, x, y, z + h + 0.012, r * 0.72, M(ramp, { bias: -0.6 }), 0);
}
const crateMats = new Map<string, Mat>();
function crateMat(hx: number, hy: number, hz: number, ramp: string, seed: number): Mat {
  const k = `${ramp}${hx.toFixed(2)},${hy.toFixed(2)},${hz.toFixed(2)},${seed}`; let m = crateMats.get(k);
  if (!m) crateMats.set(k, (m = mat(ramp, {
    pat: (lx, ly, lz) => {
      const dx = hx - Math.abs(lx), dy = hy - Math.abs(ly), dz = hz - Math.abs(lz);
      // face coords: (u,v) distances to the face's edges, w = slat coordinate
      let du: number, dv: number, w: number;
      if (dz <= dx && dz <= dy) { du = dx; dv = dy; w = ly; } else if (dx <= dy) { du = dy; dv = dz; w = lz; } else { du = dx; dv = dz; w = lz; }
      const e = Math.min(du, dv);
      if (e < 0.07) return 0.5;                      // frame boards
      if (e < 0.125) return -1.1;                    // shadow line inside the frame
      const q = w / 0.17 + 10.5 + seed * 0.37; if (q - Math.floor(q) < 0.3) return -0.9;
      return h2(Math.floor(q), seed) < 0.35 ? -0.4 : 0;
    },
  })));
  return m;
}
function crate(s: Scene, x: number, y: number, z: number, hx: number, hy: number, hz: number, o: { ramp?: string; rot?: number; seed?: number } = {}) {
  s.box(x, y, z + hz, hx, hy, hz, crateMat(hx, hy, hz, o.ramp ?? 'woodPale', o.seed ?? 1), 0.01, mRotZ((o.rot ?? 0) * DEG));
}
/** Sagging rope between two points (world or current frame). */
function festoon(s: Scene, ax: number, ay: number, az: number, bx: number, by: number, bz: number, sag: number, m: Mat = ropeM, n = 4, r = 0.022) {
  let px = ax, py = ay, pz = az;
  for (let i = 1; i <= n; i++) {
    const t = i / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = az + (bz - az) * t - sag * 4 * t * (1 - t);
    s.capsule(px, py, pz, x, y, z, r, m); px = x; py = y; pz = z;
  }
}
/** A net swag with coloured floats hung on a wall (face frame), from (x0,z) to (x1,z). */
const netPat: Pat = (lx, _ly, lz) => {
  const a = fr((lx + lz) / 0.16 + 9), b = fr((lx - lz) / 0.16 + 9);
  return a < 0.34 || b < 0.34 ? 0.4 : -1.4;
};
const netM = mat('rope', { bias: -0.6, pat: netPat });
const netWet = mat('seagrass', { bias: -0.8, pat: netPat });
function netSwag(s: Scene, x0: number, x1: number, z: number, drop: number, seed: number, o: { floats?: number; net?: Mat } = {}) {
  const R = rng(seed), n = 5, w = x1 - x0;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, d = drop * (0.55 + 0.45 * Math.sin(t * PI)) * (0.85 + R() * 0.3);
    s.box(x0 + w * t, 0.035, z - d / 2, w / n / 2 + 0.01, 0.03, d / 2, o.net ?? netM, 0.02);
  }
  s.capsule(x0 - 0.03, 0.05, z, x1 + 0.03, 0.05, z, 0.028, ropeM);
  const nf = o.floats ?? 3;
  for (let i = 0; i < nf; i++) {
    const t = (i + 0.5 + (R() - 0.5) * 0.5) / nf;
    s.sphere(x0 + w * t, 0.1, z - drop * (0.6 + 0.4 * Math.sin(t * PI)) - 0.03, 0.085 + R() * 0.03, buoyMats[Math.floor(R() * buoyMats.length)]);
  }
}
const ringPat: Pat = (lx, ly) => { const q = Math.atan2(ly, lx) / TAU * 4 + 4.12; return q - Math.floor(q) < 0.26 ? { ramp: RAMP.oilRed, bias: 0 } : 0; };
const lifeRingM = mat('oilWhite', { pat: ringPat });
function lifeRing(s: Scene, x: number, z: number, R = 0.2) { s.torus(x, 0.07, z, R, R * 0.32, lifeRingM, mRotX(PI / 2)); }

/** Flickering flame cluster. Brighter cores are pushed toward the camera so they layer inside the silhouette. */
function flame(s: Scene, x: number, y: number, z: number, r: number, h: number, t: number, seed = 0, glim = false) {
  const R = rng(seed + 77), c0 = glim ? glimA : glowA, c1 = glim ? glimB : glowB, c2 = glim ? glimC : glowC;
  const ph = t * TAU;
  const tongues = [[0, 0, 1, 0], [-0.55, 0.3, 0.66, 2.1], [0.5, -0.35, 0.72, 4.0], [0.1, 0.55, 0.5, 5.3]];
  for (const [ox, oy, hk, p] of tongues) {
    const sw = Math.sin(ph + p + R() * 0.4) * r * 0.5, hh = h * hk * (0.86 + 0.2 * Math.sin(ph * 1 + p * 1.7 + 1));
    const bx = x + ox * r * 0.7, by = y + oy * r * 0.7;
    s.roundCone(bx, by, z + r * 0.35, bx + sw, by - sw, z + hh, r * (0.55 + 0.25 * hk), 0.025, glowR === c0 ? glowR : c0);
  }
  const kx = 0.5 * r, kz = 0.3 * r;
  const sw1 = Math.sin(ph + 0.6) * r * 0.35, h1v = h * (0.56 + 0.1 * Math.sin(ph + 2));
  s.roundCone(x + kx, y + kx, z + r * 0.4 + kz, x + kx + sw1, y + kx - sw1, z + h1v, r * 0.6, 0.02, c1);
  const sw2 = Math.sin(ph + 1.9) * r * 0.2;
  s.roundCone(x + kx * 1.7, y + kx * 1.7, z + r * 0.4 + kz * 1.6, x + kx * 1.7 + sw2, y + kx * 1.7 - sw2, z + h * (0.3 + 0.06 * Math.sin(ph + 4)), r * 0.34, 0.02, c2);
  // a loose spark
  const st = fr(t + h1(seed + 5)), sa = seed * 2.4;
  s.sphere(x + Math.cos(sa) * r * 0.5, y + Math.sin(sa) * r * 0.5, z + h * (0.9 + st * 0.5), 0.03, c1);
}

// ================================================================ BUILDINGS
const wallBrown = mat('wood', { pat: plankH(1, { alt: 'woodWet', altP: 0.08 }) });
const wallPale = mat('woodPale', { bias: -0.3, pat: plankV(2, { alt: 'wood', altP: 0.06 }) });
const wallLime = mat('sail', { bias: -0.35, pat: plankH(3, { pitch: 0.25, len: 2.2, alt: 'stoneWarm', altP: 0.12, damp: 0.7 }) });
const wallWet = mat('woodWet', { bias: 0.3, pat: plankV(4, { alt: 'wood', altP: 0.1 }) });
const wallTar = mat('woodWet', { bias: -0.3, pat: plankH(5, { alt: 'slate', altP: 0.1 }) });
const wallRed = mat('rust', { bias: -0.4, pat: plankH(6, { alt: 'wood', altP: 0.12 }) });
/** Roof materials: `lit` = the visible slope faces +y (very bright) so pull it down to keep the row lines. */
function roofMat(ramp: string, seed: number, lit: boolean, bias: number, o: Parameters<typeof shingles>[1] = {}): Mat {
  return mat(ramp, { bias: bias + (lit ? -1.25 : 0), pat: shingles(seed, o) });
}
const slateO = { alt: 'stone', altP: 0.05, alt2: 'woodWet' }, rustO = { pitch: 0.2, len: 0.26, alt: 'leather', altP: 0.1, alt2: 'coralOrange' };
const wetO = { pitch: 0.24, len: 0.22, alt: 'kelp', altP: 0.07, alt2: 'wood' };
const roofSlate = roofMat('slate', 1, true, 0.6, slateO), roofSlateS = roofMat('slate', 1, false, 0.9, slateO);
const roofRust = roofMat('rust', 2, false, 0, rustO), roofRustL = roofMat('rust', 2, true, 0, rustO);
const roofWet = roofMat('woodWet', 3, true, 0.3, wetO), roofWetS = roofMat('woodWet', 3, false, 0.5, wetO);
const roofTar = roofMat('woodWet', 4, true, -0.4, { pitch: 0.26, len: 0.4, alt: 'rust', altP: 0.05, alt2: 'kelp' });
const roofTarS = roofMat('woodWet', 4, false, -0.2, { pitch: 0.26, len: 0.4, alt: 'rust', altP: 0.05, alt2: 'kelp' });

const roofSheet = mat('rust', { bias: -0.2, dither: 0.5, pat: (_lx, ly) => { const q = ly / 0.42 + 30.2, j = Math.floor(q); if (q - j < 0.12) return -1; const t = h2(j, 8); return t < 0.3 ? { ramp: RAMP.leather, bias: 0 } : t > 0.8 ? 0.6 : 0; } });
/** Woodpile against a wall (face frame), logs seen end-on. */
function woodpile(s: Scene, x0: number, n: number, rows: number, seed: number) {
  const R = rng(seed);
  for (let r = 0; r < rows; r++) for (let i = 0; i < n - r; i++) {
    const x = x0 + (i + r * 0.5) * 0.2, z = 0.1 + r * 0.17;
    s.cyl(x, 0.02, z, x, 0.3 + R() * 0.06, z, 0.095, R() < 0.5 ? woodM : woodPaleM, 0.01);
  }
}

prop('house1', 176, 176, (s) => {
  const hx = 1.8, hy = 1.3, wh = 2.1;
  s.box(0, 0, 0.17, hx + 0.09, hy + 0.09, 0.17, footStone, 0.03);
  s.box(0, 0, 0.3 + (wh - 0.3) / 2, hx, hy, (wh - 0.3) / 2, wallBrown, 0);
  for (const [cx, cy] of [[hx, hy], [hx, -hy], [-hx, hy]]) s.box(cx, cy, 0.3 + (wh - 0.3) / 2, 0.07, 0.07, (wh - 0.3) / 2, woodPaleM, 0);
  gableRoof(s, 0, 0, wh, hy, hx, 1.5, 'x', roofSlate, wallBrown, { barge: woodPaleM, ends: [-1] });
  chimney(s, -1.0, -0.45, 2.4, 4.15, 0.24, chimStone, { tilt: -2 });
  // +y face (lit): door left, window right, lamp
  onFace(s, 'y', hy, -0.85, 0.16, () => { door(s, 0.8, 1.7, doorTeal, { lintel: woodPaleM }); wallLamp(s, 0.7, 1.6); });
  onFace(s, 'y', hy, 0.75, 1.25, () => win(s, 0.56, 0.62, { shut: shutTeal }));
  // +x face (gable end): window, attic light, net with floats
  onFace(s, 'x', hx, 0.45, 1.3, () => win(s, 0.5, 0.6, { shut: shutTeal }));
  onFace(s, 'x', hx, 0, 2.75, () => win(s, 0.34, 0.36, { bars: 1, lit: 2 }));
  onFace(s, 'x', hx, -0.55, 0, () => { netSwag(s, -0.55, 0.45, 1.75, 0.75, 11); });
  barrel(s, 0.15, hy + 0.32, 0, 0.21, 0.58);
  s.box(1.25, hy + 0.3, 0.2, 0.38, 0.16, 0.035, woodPaleM, 0.01); // bench
  s.box(0.95, hy + 0.3, 0.1, 0.04, 0.13, 0.1, woodD, 0); s.box(1.55, hy + 0.3, 0.1, 0.04, 0.13, 0.1, woodD, 0);
}, { ay: 132 });

prop('house2', 176, 176, (s) => {
  const hx = 1.8, hy = 1.3, wh = 2.0;
  s.box(0, 0, 0.17, hx + 0.09, hy + 0.09, 0.17, footWarm, 0.03);
  s.box(0, 0, 0.3 + (wh - 0.3) / 2, hx, hy, (wh - 0.3) / 2, wallPale, 0);
  for (const [cx, cy] of [[hx, hy], [hx, -hy], [-hx, hy]]) s.box(cx, cy, 0.3 + (wh - 0.3) / 2, 0.07, 0.07, (wh - 0.3) / 2, woodWetM, 0);
  gableRoof(s, 0, 0, wh, hx, hy, 1.45, 'y', roofRust, wallPale, { barge: woodWetM, ends: [1], cap: M('rust', { bias: -2 }) });
  // external brick stack on the +x wall
  s.box(hx + 0.12, -0.45, 0.9, 0.2, 0.36, 0.9, brickM, 0);
  chimney(s, hx + 0.1, -0.45, 1.7, 3.5, 0.21, brickM, { tilt: 1.5, cap: M('rust', { bias: -1.5 }) });
  // +y gable face: door with porch hood, window, attic light
  onFace(s, 'y', hy, -0.7, 0.16, () => {
    door(s, 0.82, 1.7, doorRed, { lintel: woodWetM });
    s.box(-0.54, 0.22, 1.9, 0.04, 0.22, 0.04, woodWetM, 0); s.box(0.54, 0.22, 1.9, 0.04, 0.22, 0.04, woodWetM, 0);
  });
  leanRoof(s, -0.7, hy, 2.36, 0.6, 0.74, 0.3, PI / 2, roofRustL, { barge: woodWetM });
  onFace(s, 'y', hy, 0.85, 1.25, () => win(s, 0.56, 0.6, { shut: shutRed, frame: woodWetM }));
  onFace(s, 'y', hy, 0.25, 2.7, () => win(s, 0.36, 0.4, { bars: 1, frame: woodWetM }));
  // +x eave wall: window + woodpile
  onFace(s, 'x', hx, 0.55, 1.2, () => win(s, 0.5, 0.56, { frame: woodWetM, shut: shutRed }));
  onFace(s, 'x', hx, 0.1, 0, () => woodpile(s, 0.2, 5, 3, 4));
  onFace(s, 'y', hy, 1.25, 0.3, () => { s.box(0, 0.16, 0.13, 0.3, 0.14, 0.13, crateMat(0.3, 0.14, 0.13, 'woodPale', 2), 0.01); for (let i = 0; i < 4; i++) s.sphere(-0.2 + i * 0.13, 0.16, 0.3, 0.07, M(i & 1 ? 'kelp' : 'seagrass')); });
}, { ay: 132 });

prop('house3', 176, 176, (s) => {
  const hx = 1.8, wh = 1.95, y0 = -1.3, y1 = 0.6, cy = (y0 + y1) / 2, hy = (y1 - y0) / 2;
  s.box(0, cy, 0.17, hx + 0.09, hy + 0.09, 0.17, footStone, 0.03);
  s.box(0, cy, 0.3 + (wh - 0.3) / 2, hx, hy, (wh - 0.3) / 2, wallLime, 0);
  // wing toward +y
  const wx = -0.85, whx = 0.85, wy1 = 1.35;
  s.box(wx, 0.7, 0.17, whx + 0.09, 0.74, 0.17, footStone, 0.03);
  s.box(wx, 0.7, 0.3 + (wh - 0.3) / 2, whx, wy1 - 0.7, (wh - 0.3) / 2, wallLime, 0);
  // dark timber frame
  const tm = woodWetD;
  for (const [px, py] of [[hx, y1], [hx, y0], [wx + whx, wy1], [wx - whx, wy1], [0.9, y1]]) s.box(px, py, 0.3 + (wh - 0.3) / 2, 0.065, 0.065, (wh - 0.3) / 2, tm, 0);
  s.box(0.9, y1 + 0.01, wh - 0.07, 0.9, 0.05, 0.07, tm, 0); s.box(hx + 0.01, cy, wh - 0.07, 0.05, hy, 0.07, tm, 0);
  s.box(wx, wy1 + 0.01, wh - 0.07, whx, 0.05, 0.07, tm, 0);
  gableRoof(s, 0, cy, wh, hy, hx, 1.4, 'x', roofWet, wallLime, { barge: tm, ends: [-1], cap: woodWetD });
  gableRoof(s, wx, 0.45, wh, whx, 0.9, 1.05, 'y', roofWetS, wallLime, { barge: tm, ends: [1], cap: woodWetD, oe: 0.16 });
  chimney(s, 1.05, cy - 0.1, 2.6, 3.95, 0.23, chimStone, { tilt: 2, pots: 2 });
  // wing gable (+y): door + round attic light
  onFace(s, 'y', wy1, wx, 0.16, () => { door(s, 0.78, 1.66, doorWood, { frame: tm }); wallLamp(s, -0.64, 1.6, 0.9); });
  onFace(s, 'y', wy1, wx, 2.42, () => win(s, 0.28, 0.28, { bars: 1, frame: tm }));
  // main +y wall right of the wing: window
  onFace(s, 'y', y1, 0.95, 1.2, () => win(s, 0.6, 0.6, { frame: tm, shut: shutWet }));
  // +x gable end: window, attic slit, life ring
  onFace(s, 'x', hx, cy - 0.4, 1.2, () => win(s, 0.5, 0.6, { frame: tm }));
  onFace(s, 'x', hx, cy, 2.6, () => win(s, 0.3, 0.34, { bars: 1, frame: tm, lit: 2 }));
  onFace(s, 'x', hx, cy + 0.5, 1.3, () => lifeRing(s, 0, 0, 0.21));
  // wing +x wall: small window
  onFace(s, 'x', wx + whx, 1.0, 1.25, () => win(s, 0.3, 0.44, { frame: tm, bars: 1 }));
  // crab pots by the wall
  barrel(s, 1.35, y1 + 0.33, 0, 0.2, 0.5, 'woodWet');
  s.cyl(0.6, y1 + 0.3, 0.02, 0.6, y1 + 0.3, 0.3, 0.2, netM, 0.05);
}, { ay: 132 });

// ---------------------------------------------------------------- tavern
const tavStone = mat('stoneWarm', { pat: blocks(21, { rowH: 0.25, len: 0.5, alt: 'stone', altP: 0.18 }) });
const signTeal = M('oilTeal', { bias: 1.2 }), signBone = M('bone', { bias: 1.5 });
prop('tavern', 248, 236, (s) => {
  const hx = 2.75, hy = 2.25, g = 1.85, u1 = 3.3, jx = hx + 0.12, jy = hy + 0.12;
  s.box(0, 0, g / 2, hx, hy, g / 2, tavStone, 0);
  s.box(0, 0, 0.12, hx + 0.08, hy + 0.08, 0.12, footStone, 0.03);
  s.box(0, 0, g + 0.02, jx + 0.03, jy + 0.03, 0.09, woodWetD, 0);          // jetty beam
  s.box(0, 0, (g + u1) / 2 + 0.05, jx, jy, (u1 - g) / 2 - 0.05, wallRed, 0);
  for (const [cx, cy] of [[jx, jy], [jx, -jy], [-jx, jy]]) s.box(cx, cy, (g + u1) / 2 + 0.05, 0.07, 0.07, (u1 - g) / 2 - 0.05, woodWetD, 0);
  for (let i = -2; i <= 2; i++) s.box(i * 1.1, jy - 0.02, g - 0.14, 0.07, 0.1, 0.08, woodWetD, 0); // joist ends
  for (let i = -2; i <= 2; i++) s.box(jx - 0.02, i * 0.9, g - 0.14, 0.1, 0.07, 0.08, woodWetD, 0);
  gableRoof(s, 0, 0, u1, jy, jx, 1.75, 'x', roofSlate, wallRed, { barge: woodWetD, ends: [-1], oe: 0.26 });
  // dormers on the lit slope
  for (const dx of [-1.45, 0.75]) {
    s.box(dx, 1.5, 3.8, 0.38, 0.45, 0.5, wallRed, 0);
    gableRoof(s, dx, 1.42, 4.3, 0.38, 0.62, 0.34, 'y', roofSlateS, wallRed, { oe: 0.12, og: 0.1, th: 0.07, barge: woodWetD, ends: [1] });
    onFace(s, 'y', 1.95, dx, 4.0, () => win(s, 0.38, 0.36, { bars: 1 }));
  }
  // great chimney breast on the +x gable
  s.box(hx + 0.2, -0.2, 1.1, 0.26, 0.62, 1.1, chimStone, 0);
  s.box(jx + 0.1, -0.2, 3.3, 0.24, 0.42, 1.2, chimStone, 0);
  chimney(s, jx + 0.02, -0.2, 4.4, 5.75, 0.3, chimStone, { pots: 2, tilt: 1 });
  chimney(s, -1.7, -0.7, 4.0, 5.3, 0.22, brickM, { tilt: -2, cap: M('rust', { bias: -1.5 }) });
  // +y face: door, windows, lamp, sign
  onFace(s, 'y', hy, -1.7, 0.12, () => {
    door(s, 1.0, 1.72, doorWood, { frame: woodWetD, step: stoneM, base: 0.12 });
    s.box(0, 0.1, 1.3, 0.16, 0.03, 0.14, glowA, 0); // door light
    wallLamp(s, 0.85, 1.66, 1.1);
  });
  onFace(s, 'y', hy, 1.4, 1.08, () => win(s, 0.9, 0.68, { shut: shutTeal, bars: 2 }));
  for (const a of [-1.9, -0.55, 0.8, 2.05]) onFace(s, 'y', jy, a, 2.62, () => win(s, 0.46, 0.56, { bars: a === 0.8 ? 1 : 2, lit: a === 2.05 ? false : true, shut: shutTeal }));
  // hanging sign with its bell (perpendicular to the wall, over the door)
  {
    const sx = 0.42, y0 = jy, y1 = jy + 1.0;
    s.box(sx, (y0 + y1) / 2, 2.2, 0.035, 0.5, 0.035, ironD, 0);
    s.capsule(sx, y0, 2.55, sx, y1 - 0.25, 2.22, 0.022, ironD);
    s.capsule(sx, y0 + 0.3, 2.18, sx, y0 + 0.3, 2.05, 0.02, ironD); s.capsule(sx, y1 - 0.12, 2.18, sx, y1 - 0.12, 2.05, 0.02, ironD);
    s.box(sx, y0 + 0.55, 1.75, 0.045, 0.37, 0.3, woodWetD, 0.01);
    s.box(sx + 0.03, y0 + 0.55, 1.75, 0.04, 0.31, 0.24, signTeal, 0);
    // painted bell glyph
    s.box(sx + 0.05, y0 + 0.55, 1.78, 0.035, 0.1, 0.1, M('brass', { bias: 1.5 }), 0.02);
    s.box(sx + 0.05, y0 + 0.55, 1.67, 0.035, 0.16, 0.035, M('brass', { bias: 1.5 }), 0);
    s.box(sx + 0.05, y0 + 0.55, 1.88, 0.035, 0.04, 0.03, signBone, 0);
    // the bell itself, hung from the bracket end
    s.capsule(sx, y1, 2.2, sx, y1, 2.08, 0.02, ironD);
    s.cone(sx, y1, 1.86, sx, y1, 2.08, 0.13, 0.05, brassM);
    s.cyl(sx, y1, 1.84, sx, y1, 1.88, 0.145, brassM, 0.01);
    s.sphere(sx, y1, 1.8, 0.04, ironD);
    s.capsule(sx, y1, 1.8, sx, y1 + 0.02, 1.45, 0.018, ropeM);
  }
  // +x face: windows either side of the chimney breast
  onFace(s, 'x', hx, 1.2, 1.08, () => win(s, 0.7, 0.68, { shut: shutTeal }));
  onFace(s, 'x', hx, -1.45, 1.08, () => win(s, 0.6, 0.68, {}));
  onFace(s, 'x', jx, 1.25, 2.62, () => win(s, 0.46, 0.56, { shut: shutTeal }));
  onFace(s, 'x', jx, -1.45, 2.62, () => win(s, 0.46, 0.56, { lit: 2 }));
  onFace(s, 'x', jx, 0.75, 4.0, () => win(s, 0.3, 0.34, { bars: 1 }));
  // clutter: barrels, crate, bench
  barrel(s, 2.4, hy + 0.34, 0, 0.25, 0.66); barrel(s, -0.75, hy + 0.3, 0, 0.21, 0.56, 'woodWet');
  s.box(1.2, hy + 0.3, 0.22, 0.5, 0.15, 0.035, woodPaleM, 0.01);
  s.box(0.8, hy + 0.3, 0.1, 0.04, 0.12, 0.1, woodD, 0); s.box(1.6, hy + 0.3, 0.1, 0.04, 0.12, 0.1, woodD, 0);
  crate(s, hx + 0.36, 1.6, 0, 0.26, 0.26, 0.2, { seed: 3 }); crate(s, hx + 0.34, 1.05, 0, 0.2, 0.22, 0.15, { seed: 5, rot: 12, ramp: 'wood' });
}, { ay: 178 });

// ---------------------------------------------------------------- smithy
const smithIn = mat('woodWet', { bias: -1.2, pat: plankH(31) });
prop('smithy', 184, 190, (s) => {
  const hx = 1.85, hy = 1.85, wh = 2.2;
  s.group(0);
  s.box(0, 0, wh / 2, hx, hy, wh / 2, wallTar, 0);
  s.carveBox(-0.15, 0.65, 0.98, 1.45, 1.55, 1.0, smithIn);
  s.endGroup();
  s.box(0, 0, 0.14, hx + 0.08, hy + 0.08, 0.14, footStone, 0.03);
  s.box(-0.15, 0.4, 0.05, 1.45, 1.45, 0.05, M('slate', { bias: 0.4, dither: 0.6 }), 0); // flag floor
  // front posts + lintel
  s.box(-1.68, hy + 0.02, wh / 2, 0.1, 0.1, wh / 2, woodWetD, 0); s.box(1.38, hy + 0.02, wh / 2, 0.1, 0.1, wh / 2, woodWetD, 0);
  s.box(0, hy + 0.04, 2.08, hx + 0.02, 0.1, 0.11, woodWetD, 0); s.box(hx, hy, wh / 2, 0.07, 0.07, wh / 2, woodWetD, 0);
  gableRoof(s, 0, 0, wh, hx, hy, 1.3, 'y', roofTarS, wallTar, { barge: woodWetD, ends: [1], cap: ironK });
  chimney(s, -0.95, -0.2, 2.6, 4.5, 0.34, chimStone, { tilt: -1 });
  // forge (inside, front-left) with glowing coals
  s.box(-1.0, 0.85, 0.4, 0.46, 0.46, 0.4, chimStone, 0.02);
  s.box(-1.0, 0.85, 0.82, 0.36, 0.36, 0.05, emberM, 0);
  s.box(-0.97, 0.88, 0.85, 0.28, 0.28, 0.05, glowA, 0.03);
  s.box(-0.9, 0.95, 0.88, 0.16, 0.16, 0.045, glowB, 0.03);
  s.sphere(-0.84, 1.0, 0.92, 0.07, glowC);
  s.box(-0.2, 0.5, 0.07, 0.5, 0.5, 0.025, emberM, 0); // light spill on the flags
  // anvil on a stump under the lintel
  anvilAt(s, 0.3, 1.35, 0, 1.25);
  // quench trough + tools
  barrel(s, 1.62, hy + 0.36, 0, 0.23, 0.55, 'woodWet');
  s.cyl(1.62, hy + 0.36, 0.5, 1.62, hy + 0.36, 0.56, 0.16, M('glass', { flat: 1 }), 0);
  onFace(s, 'y', hy, 0, 2.62, () => { s.torus(0, 0.06, 0, 0.16, 0.045, ironM, mRotX(PI / 2)); s.box(0, 0.06, -0.19, 0.1, 0.06, 0.1, wallTar, 0); });
  onFace(s, 'x', hx, 0.1, 1.25, () => win(s, 0.56, 0.56, { lit: 2 }));
  onFace(s, 'x', hx, -0.9, 0, () => { s.capsule(-0.25, 0.2, 0, -0.2, 0.06, 1.5, 0.03, ironD); s.capsule(0, 0.22, 0, -0.02, 0.06, 1.3, 0.03, woodM); s.box(-0.02, 0.08, 1.38, 0.1, 0.04, 0.1, ironD, 0.01); });
  // wheel rims leaning by the right post
  s.torus(hx + 0.12, 0.9, 0.42, 0.4, 0.045, ironD, mRotY(PI / 2 - 0.25));
}, { ay: 140 });

// ---------------------------------------------------------------- shacks
/** Walls of a mono-pitch shed: box sliced along the roof plane. dir = downslope angle. */
function leanWalls(s: Scene, cx: number, cy: number, hx: number, hy: number, zLow: number, zHigh: number, dir: number, m: Mat) {
  const alongX = Math.abs(Math.cos(dir)) > 0.5, run = 2 * (alongX ? hx : hy), a = Math.atan2(zHigh - zLow, run);
  s.group(0);
  s.box(cx, cy, zHigh / 2, hx, hy, zHigh / 2, m, 0);
  s.push(mTrans(cx - Math.cos(dir) * run / 2, cy - Math.sin(dir) * run / 2, zHigh), mRotZ(dir), mRotY(a));
  s.carveBox(run / 2, 0, 1.0, run, 4, 1.0, m);
  s.pop();
  s.endGroup();
}
prop('shack1', 120, 120, (s) => {
  const hx = 1.2, hy = 0.95;
  s.box(0, 0, 0.08, hx + 0.06, hy + 0.06, 0.08, footStone, 0.03);
  leanWalls(s, 0, 0, hx, hy, 1.45, 2.05, 0, wallWet);
  leanRoof(s, -hx - 0.2, 0, 2.05 + 0.05, 2 * hx + 0.42, hy + 0.16, 0.6 + 0.1, 0, roofTarS, { barge: woodWetD });
  for (const [cx, cy, h] of [[hx, hy, 1.45], [-hx, hy, 2.05]]) s.box(cx, cy, h / 2, 0.06, 0.06, h / 2, woodWetD, 0);
  onFace(s, 'y', hy, -0.62, 0.1, () => door(s, 0.72, 1.66, doorPale, { frame: woodWetD, step: null }));
  onFace(s, 'y', hy, 0.5, 1.0, () => win(s, 0.36, 0.36, { bars: 1 }));
  onFace(s, 'x', hx, 0, 0, () => { netSwag(s, -0.6, 0.5, 1.2, 0.6, 23, { floats: 2, net: netWet }); });
  // stovepipe
  s.cyl(0.5, -0.3, 1.7, 0.5, -0.3, 2.45, 0.07, ironD); s.cone(0.5, -0.3, 2.42, 0.5, -0.3, 2.55, 0.13, 0.03, ironD);
  // oars leaning on the front
  s.capsule(0.95, hy + 0.25, 0, 0.9, hy + 0.04, 1.7, 0.028, woodPaleM); s.box(0.9, hy + 0.05, 1.75, 0.07, 0.02, 0.18, woodPaleM, 0.02);
  s.cyl(0.35, hy + 0.28, 0.02, 0.35, hy + 0.28, 0.26, 0.18, netM, 0.05);
}, { ay: 92 });
prop('shack2', 120, 120, (s) => {
  const hx = 1.2, hy = 0.95;
  s.box(0, 0, 0.08, hx + 0.06, hy + 0.06, 0.08, footWarm, 0.03);
  leanWalls(s, 0, 0, hx, hy, 1.5, 2.0, -PI / 2, wallBrown);
  leanRoof(s, 0, hy + 0.2, 2.0 + 0.06, 2 * hy + 0.4, hx + 0.16, 0.5 + 0.1, -PI / 2, roofSheet, { barge: woodD });
  for (const [cx, cy] of [[hx, hy], [-hx, hy]]) s.box(cx, cy, 1.0, 0.06, 0.06, 1.0, woodD, 0);
  onFace(s, 'y', hy, 0.45, 0.1, () => door(s, 0.74, 1.68, doorWet, { frame: woodD, step: null }));
  onFace(s, 'y', hy, -0.55, 1.1, () => win(s, 0.4, 0.44, { bars: 1, shut: shutPale, frame: woodD }));
  onFace(s, 'x', hx, 0.1, 0.95, () => win(s, 0.34, 0.34, { lit: false, bars: 1, frame: woodD }));
  onFace(s, 'x', hx, -0.35, 0, () => woodpile(s, -0.3, 4, 2, 9));
  barrel(s, -0.95, hy + 0.26, 0, 0.19, 0.5);
  onFace(s, 'x', hx, 0.55, 1.2, () => lifeRing(s, 0, 0, 0.17));
}, { ay: 92 });

// ---------------------------------------------------------------- boathouse
const bigDoor = mat('woodPale', {
  bias: -0.4, pat: (lx, _ly, lz) => {
    const q = lx / 0.2 + 20.5, f = q - Math.floor(q);
    if (Math.abs(Math.abs(lz) - 0.62) < 0.05) return { ramp: RAMP.iron, bias: -1.5 };
    const half = lx < 0 ? lx + 0.5 : lx - 0.5; // brace per leaf
    if (Math.abs(lz - half * 2.2 * (lx < 0 ? 1 : -1)) < 0.06) return -0.9;
    if (Math.abs(lx) < 0.035) return -2;
    if (f < 0.3) return -0.8;
    return h2(Math.floor(q), 3) < 0.3 ? -0.5 : 0;
  },
});
const slipM = mat('woodWet', { pat: plankVL(3, 0.22) });
prop('boathouse', 208, 176, (s) => {
  const hx = 2.35, hy = 1.4, wh = 1.95;
  s.box(0, 0, 0.12, hx + 0.08, hy + 0.08, 0.12, footStone, 0.03);
  s.box(0, 0, wh / 2 + 0.1, hx, hy, wh / 2 - 0.1, wallWet, 0);
  for (const [cx, cy] of [[hx, hy], [hx, -hy], [-hx, hy]]) s.box(cx, cy, wh / 2 + 0.1, 0.07, 0.07, wh / 2 - 0.1, woodWetD, 0);
  gableRoof(s, 0, 0, wh, hy, hx, 1.3, 'x', roofTar, wallWet, { barge: woodWetD, ends: [-1] });
  // double doors on +x gable
  onFace(s, 'x', hx, 0, 0.12, () => {
    s.box(0, 0, 0.93, 1.1, 0.055, 0.98, woodWetD, 0);
    s.box(0, 0.045, 0.9, 1.0, 0.05, 0.9, bigDoor, 0);
    s.torus(-0.14, 0.12, 0.85, 0.07, 0.022, ironD, mRotX(PI / 2)); s.torus(0.14, 0.12, 0.85, 0.07, 0.022, ironD, mRotX(PI / 2));
    wallLamp(s, 1.22, 1.6, 1.0);
  });
  // hoist beam + block at the gable peak
  s.box(hx + 0.35, 0, 2.95, 0.5, 0.06, 0.07, woodWetD, 0);
  s.capsule(hx + 0.72, 0, 2.9, hx + 0.72, 0, 2.5, 0.02, ropeM); s.box(hx + 0.72, 0, 2.42, 0.06, 0.05, 0.09, woodM, 0.02);
  s.capsule(hx + 0.72, 0, 2.34, hx + 0.72, 0, 2.2, 0.03, ironD);
  // slip planks
  s.box(hx + 0.42, 0, 0.05, 0.4, 1.0, 0.05, slipM, 0);
  // +y wall: windows, oars, net, ring, pots
  onFace(s, 'y', hy, -1.5, 1.25, () => win(s, 0.44, 0.44, { bars: 1 }));
  onFace(s, 'y', hy, 1.55, 1.25, () => win(s, 0.44, 0.44, { bars: 1, lit: false }));
  onFace(s, 'y', hy, 0, 0, () => {
    netSwag(s, -0.85, 0.75, 1.6, 0.8, 31, { floats: 4 });
    lifeRing(s, -1.52, 0.55, 0.17);
    s.capsule(1.05, 0.3, 0, 1.0, 0.05, 1.75, 0.028, woodPaleM); s.box(1.0, 0.06, 1.8, 0.075, 0.02, 0.2, woodPaleM, 0.02);
    s.capsule(1.3, 0.32, 0, 1.2, 0.05, 1.6, 0.028, woodPaleM); s.box(1.2, 0.06, 1.66, 0.075, 0.02, 0.2, M('oilRed'), 0.02);
  });
  s.cyl(-0.2, hy + 0.3, 0.02, -0.2, hy + 0.3, 0.3, 0.2, netM, 0.05); s.cyl(-0.65, hy + 0.34, 0.02, -0.65, hy + 0.34, 0.26, 0.18, netM, 0.05);
  s.torus(2.0, hy + 0.3, 0.06, 0.16, 0.055, ropeM); s.torus(2.0, hy + 0.3, 0.14, 0.13, 0.05, ropeM);
}, { ay: 130 });

// ---------------------------------------------------------------- chapel
const chapStone = mat('stone', { bias: 0.2, pat: blocks(41, { rowH: 0.24, len: 0.42, alt: 'stoneWarm', altP: 0.16 }) });
const chapTrim = M('stone', { bias: 0.9 });
function lancet(s: Scene, w: number, h: number, glow: Mat) {
  s.box(0, 0, 0, w / 2 + 0.06, 0.05, h / 2 + 0.03, stoneD, 0); s.wedge(0, 0, h / 2, w / 2 + 0.06, 0.05, w + 0.1, stoneD);
  s.box(0, 0.03, 0.1, w / 2, 0.045, h / 2 - 0.1, glowR, 0); s.wedge(0, 0.03, h / 2 - 0.01, w / 2, 0.045, w, emberM);
  s.box(0, 0.035, -h / 4, w / 2, 0.045, h / 4, glow, 0);
  s.box(0, 0.05, 0, 0.03, 0.045, h / 2, stoneD, 0); s.box(0, 0.05, 0.05, w / 2, 0.045, 0.026, stoneD, 0);
  s.box(0, 0.06, -h / 2 - 0.06, w / 2 + 0.1, 0.06, 0.03, chapTrim, 0);
}
prop('chapel', 176, 204, (s) => {
  const hx = 1.8, hy = 1.25, wh = 2.2;
  s.box(0, 0, 0.14, hx + 0.1, hy + 0.1, 0.14, footStone, 0.03);
  s.box(0, 0, wh / 2, hx, hy, wh / 2, chapStone, 0);
  gableRoof(s, 0, 0, wh, hy, hx - 0.1, 1.75, 'x', roofSlate, chapStone, { og: 0.02, oe: 0.16 });
  // raised stone gable (coped) at the +x end carrying the bell-cote
  s.wedge(hx - 0.1, 0, wh, hy + 0.12, 0.14, 1.75 + 0.16, chapStone, mRotZ(PI / 2));
  // bell-cote
  s.group(0);
  s.box(hx - 0.1, 0, 4.45, 0.16, 0.36, 0.55, chapStone, 0);
  s.carveBox(hx - 0.1, 0, 4.4, 0.3, 0.17, 0.3, stoneD);
  s.endGroup();
  s.wedge(hx - 0.1, 0, 5.0, 0.46, 0.22, 0.34, roofSlateS, mRotZ(PI / 2));
  s.cone(hx - 0.1, 0, 4.22, hx - 0.1, 0, 4.48, 0.15, 0.06, brassM); s.sphere(hx - 0.1, 0, 4.2, 0.045, ironD);
  s.capsule(hx - 0.1, 0, 4.5, hx - 0.1, 0, 4.66, 0.025, ironD);
  s.capsule(hx - 0.1, 0, 5.3, hx - 0.1, 0, 5.62, 0.028, ironD); s.capsule(hx - 0.1, -0.11, 5.5, hx - 0.1, 0.11, 5.5, 0.028, ironD);
  // buttresses on the +y wall
  for (const bx of [-1.62, 0.02, 1.62]) { s.box(bx, hy + 0.14, 0.8, 0.16, 0.16, 0.8, chapStone, 0); s.wedge(bx, hy + 0.02, 1.6, 0.3, 0.16, 0.34, chapTrim); }
  onFace(s, 'y', hy, -0.8, 1.2, () => lancet(s, 0.34, 0.8, glowA));
  onFace(s, 'y', hy, 0.82, 1.2, () => lancet(s, 0.34, 0.8, glowA));
  // +x gable: arched door, round window
  onFace(s, 'x', hx + 0.04, 0, 0.14, () => {
    s.box(0, 0, 0.75, 0.5, 0.05, 0.75, chapTrim, 0); s.wedge(0, 0, 1.5, 0.5, 0.05, 0.5, chapTrim);
    s.box(0, 0.035, 0.72, 0.38, 0.05, 0.72, doorWet, 0); s.wedge(0, 0.035, 1.44, 0.38, 0.05, 0.38, doorWet);
    s.sphere(0.2, 0.1, 0.75, 0.045, ironM);
    s.box(0, 0.22, -0.04, 0.6, 0.22, 0.07, stoneM, 0.02);
    s.cyl(0, -0.02, 2.55, 0, 0.06, 2.55, 0.3, chapTrim, 0); s.cyl(0, 0, 2.55, 0, 0.08, 2.55, 0.21, glowA, 0);
    s.box(0, 0.08, 2.55, 0.03, 0.04, 0.21, stoneD, 0); s.box(0, 0.08, 2.55, 0.21, 0.04, 0.028, stoneD, 0);
  });
}, { ay: 158 });

// ---------------------------------------------------------------- lighthouse
const lhPat: Pat = (_lx, _ly, _lz, wx, wy, wz) => {
  const ang = Math.atan2(wy, wx);
  const q = wz / 0.3, r = Math.floor(q), f = q - r;
  const u = ang / TAU * 22 + (r & 1) * 0.5 + h2(r, 5) * 0.3 + 40, j = Math.floor(u);
  const t = h2(r * 41 + j, 9), col = h2(Math.floor(ang / TAU * 46 + 60), 2);
  const mort = f < 0.17 || u - j < 0.08;
  if (wz > 4.05 && wz < 5.6) return { ramp: RAMP.rust, bias: 0.5 + (mort ? -0.8 : 0) + (t < 0.3 ? -0.5 : t > 0.8 ? 0.5 : 0) };
  let b = mort ? -0.5 : 0;
  if (wz < 0.95 + col * 0.9) return { ramp: wz < 1.0 + col * 0.25 && t < 0.5 ? RAMP.kelp : RAMP.stone, bias: b * 2 + (t < 0.3 ? -0.5 : 0.3) };
  if (wz < 4.05 && wz > 4.05 - col * col * 1.6 && col > 0.55) return { ramp: RAMP.stoneWarm, bias: b - 0.6 }; // rust weeping under the band
  if (wz > 7.9 - col * 0.9 && col > 0.4) b -= 0.6;                                                       // damp under the gallery
  if (t < 0.12) b -= 0.5;
  if (t > 0.9) return { ramp: RAMP.sail, bias: b };
  return b;
};
const lhWhite = mat('oilWhite', { bias: 0.9, pat: lhPat });
const lhBase = mat('stone', { pat: blocks(51, { rowH: 0.25, len: 0.5, alt: 'kelp', altP: 0.18 }) });
prop('lighthouse', 180, 320, (s) => {
  s.cyl(0, 0, 0, 0, 0, 0.45, 1.8, lhBase, 0.04);
  s.cyl(0, 0, 0.4, 0, 0, 0.8, 1.62, lhBase, 0.04);
  s.cone(0, 0, 0.8, 0, 0, 8.0, 1.48, 0.95, lhWhite);
  // corbelled gallery
  s.cone(0, 0, 7.6, 0, 0, 8.0, 0.98, 1.36, M('stone', { bias: 0.3 }));
  s.cyl(0, 0, 8.0, 0, 0, 8.14, 1.42, ironD, 0.01);
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + 0.1; s.capsule(Math.cos(a) * 1.36, Math.sin(a) * 1.36, 8.14, Math.cos(a) * 1.36, Math.sin(a) * 1.36, 8.62, 0.022, ironK); }
  s.torus(0, 0, 8.63, 1.36, 0.03, ironD); s.torus(0, 0, 8.38, 1.36, 0.02, ironK);
  // lamp room
  s.cyl(0, 0, 8.14, 0, 0, 8.5, 0.86, M('oilWhite', { bias: -0.3 }), 0.01);
  s.cyl(0, 0, 8.5, 0, 0, 9.55, 0.76, glowA, 0);
  s.cyl(0, 0, 8.72, 0, 0, 9.36, 0.775, glowB, 0);
  s.cyl(0, 0, 8.9, 0, 0, 9.2, 0.79, glowC, 0);
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + 0.5; s.capsule(Math.cos(a) * 0.8, Math.sin(a) * 0.8, 8.5, Math.cos(a) * 0.8, Math.sin(a) * 0.8, 9.55, 0.028, ironK); }
  s.torus(0, 0, 9.03, 0.8, 0.022, ironK);
  // cap
  s.cyl(0, 0, 9.52, 0, 0, 9.64, 0.98, ironK, 0.02);
  s.cone(0, 0, 9.62, 0, 0, 10.3, 0.93, 0.16, M('iron', { bias: -1.9 }));
  s.sphere(0, 0, 10.38, 0.15, ironD); s.capsule(0, 0, 10.4, 0, 0, 10.95, 0.022, ironK);
  s.box(0.12, 0, 10.78, 0.14, 0.02, 0.06, ironK, 0);
  // door porch on +y
  s.box(0, 1.36, 1.62, 0.62, 0.24, 0.88, lhBase, 0); s.wedge(0, 1.36, 2.5, 0.7, 0.3, 0.3, roofSlateS);
  onFace(s, 'y', 1.6, 0, 0.8, () => { door(s, 0.76, 1.62, doorRed, { frame: stoneD, step: null }); wallLamp(s, 0.58, 1.75, 1.0); });
  s.box(0, 1.85, 0.62, 0.6, 0.2, 0.18, lhBase, 0.02); s.box(0, 2.12, 0.28, 0.62, 0.2, 0.28, lhBase, 0.02); s.box(0, 2.4, 0.1, 0.62, 0.16, 0.1, lhBase, 0.02);
  // windows up the shaft
  const wAt = (ang: number, z: number, lit: boolean | number) => { const r = 1.48 - (z - 0.8) / 7.2 * 0.53; s.push(mRotZ(ang * DEG - PI / 2), mTrans(0, r - 0.03, z)); win(s, 0.26, 0.44, { bars: 1, lit, frame: stoneD, sill: M('oilWhite') }); s.pop(); };
  wAt(20, 3.2, false); wAt(62, 6.6, true); wAt(15, 6.9, false); wAt(75, 3.0, 2);
}, { ay: 292, dq: 8 });

/** Anvil (horn toward +x), optionally on a stump. */
function anvilAt(s: Scene, x: number, y: number, z: number, k = 1, stump = true) {
  let b = z;
  if (stump) { s.cyl(x, y, z, x, y, z + 0.38 * k, 0.25 * k, barrelMat(9, 'wood'), 0.02); s.cyl(x, y, z + 0.37 * k, x, y, z + 0.39 * k, 0.2 * k, woodPaleM, 0); b = z + 0.38 * k; }
  s.box(x, y, b + 0.06 * k, 0.18 * k, 0.14 * k, 0.06 * k, ironD, 0.02);
  s.box(x, y, b + 0.17 * k, 0.09 * k, 0.085 * k, 0.07 * k, ironD, 0.02);
  s.box(x - 0.03 * k, y, b + 0.3 * k, 0.23 * k, 0.125 * k, 0.07 * k, anvilM, 0.02);
  s.cone(x + 0.18 * k, y, b + 0.31 * k, x + 0.47 * k, y, b + 0.34 * k, 0.075 * k, 0.015 * k, anvilM);
}

// ================================================================ DEFENCES & WALLS
/** prop() with the cell computed from visual half-extents (ex, ey) and height h (world units). */
function P(name: string, ex: number, ey: number, h: number, build: (s: Scene, frame: number, n: number) => void, o: { frames?: number; fps?: number; shadow?: number; dq?: number } = {}) {
  const r = ex + ey;
  let cw = Math.ceil(r * 32 + 8); cw += cw & 1;
  const top = Math.ceil(r * 8 + h * 20 + 5), ch = top + Math.ceil(r * 8 + 5);
  prop(name, cw, ch, build, { ay: top, ...o });
}
/** Build a segment that runs along local x. For the y-variant the frame is rotated; `front` is the local-y sign of the camera-facing side. */
function along(s: Scene, axis: Face, fn: (front: number) => void) {
  if (axis === 'x') fn(1); else { s.push(mRotZ(PI / 2)); fn(-1); s.pop(); }
}
/** A tiling wall segment baked as a 16 px wide vertical strip (1 u along either ground axis = 16 px of screen x).
 *  The builder must emit geometry that is periodic every 1 u and extends well past ±0.5 u (use SEG half-length):
 *  the cell clips it, so there are no end caps and no outline on the cut sides — neighbours butt together seamlessly. */
const SEG = 1.5;
function strip(name: string, th: number, h: number, build: (s: Scene) => void) {
  const top = Math.ceil((0.5 + 2 * th) * 8 + h * 20 + 4), ch = top + Math.ceil((0.5 + 2 * th) * 8 + 4);
  prop(name, 16, ch, build, { ax: 8, ay: top });
}
/** Coursed blocks in segment-local coords — periodic every 1 u along local x so segments tile. */
function blocksL(seed: number, o: { rowH?: number; weeds?: boolean; alt?: string; hi?: number; endAt?: number } = {}): Pat {
  const rowH = o.rowH ?? 0.25, alt = RAMP[o.alt ?? 'stoneWarm'], endAt = o.endAt ?? 1e9;
  return (lx, ly, _lz, _wx, _wy, wz) => {
    const q = wz / rowH + 0.02, r = Math.floor(q), f = q - r;
    const a = Math.abs(lx) > endAt ? ly * 0.9 + 0.3 : lx;
    const u = a * 2 + (r & 1) * 0.5 + Math.floor(h2(r, seed) * 4) * 0.25 + 40, j = Math.floor(u);
    const mort = f < 0.053 / rowH || u - j < 0.132;
    const t = h2(r * 7 + (j & 1), seed + 3);
    let b = mort ? -1 : (t < 0.3 ? -0.6 : t > 0.75 ? 0.55 : 0) + (f > 0.74 ? (o.hi ?? 0.3) : 0);
    if (o.weeds) {
      const wl = 0.24 + 0.1 * Math.sin(a * TAU) + 0.06 * Math.sin(a * TAU * 3 + 1.3) + 0.05 * Math.sin(a * TAU * 5 + 0.5);
      if (wz < wl) return { ramp: t < 0.6 ? RAMP.kelp : RAMP.seagrass, bias: b * 0.6 - 0.9 };
      if (wz < wl + 0.3) b -= 0.7;
    }
    if (!mort && t > 0.86) return { ramp: alt, bias: b };
    return b;
  };
}
const seaStone = mat('stone', { pat: blocksL(61, { weeds: true }) });
const copeM = mat('stone', { bias: 0.7, pat: (lx) => { const q = lx * 2 + 20.5; return q - Math.floor(q) < 0.13 ? -1.2 : 0; } });
function seawall(s: Scene, axis: Face) {
  along(s, axis, () => {
    s.box(0, 0, 0.66, SEG, 0.26, 0.66, seaStone, 0);
    s.box(0, 0, 0.13, SEG, 0.31, 0.13, seaStone, 0);
    s.box(0, 0, 1.41, SEG, 0.32, 0.09, copeM, 0);
  });
}
strip('seawall_x', 0.32, 1.5, (s) => seawall(s, 'x'));
strip('seawall_y', 0.32, 1.5, (s) => seawall(s, 'y'));
const postStone = mat('stone', { pat: blocksL(67, { weeds: true, endAt: 0.497 }) });
P('seawall_post', 0.56, 0.56, 2.95, (s) => {
  s.box(0, 0, 0.9, 0.5, 0.5, 0.9, postStone, 0);
  s.box(0, 0, 0.13, 0.55, 0.55, 0.13, postStone, 0.02);
  s.box(0, 0, 1.9, 0.56, 0.56, 0.1, copeM, 0.02);
  for (const [cx, cy] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) s.box(cx, cy, 2.08, 0.14, 0.14, 0.09, M('stone', { bias: 0.4 }), 0.02);
  // iron watch-lantern on a plinth
  s.box(0, 0, 2.08, 0.2, 0.2, 0.1, M('stone', { bias: 0.2 }), 0.02);
  s.cyl(0, 0, 2.16, 0, 0, 2.24, 0.2, ironD, 0.02);
  s.cyl(0, 0, 2.24, 0, 0, 2.62, 0.16, glowA, 0); s.cyl(0, 0, 2.3, 0, 0, 2.56, 0.165, glowB, 0); s.sphere(0.08, 0.08, 2.44, 0.1, glowC);
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; s.capsule(Math.cos(a) * 0.17, Math.sin(a) * 0.17, 2.24, Math.cos(a) * 0.17, Math.sin(a) * 0.17, 2.62, 0.025, ironK); }
  s.cone(0, 0, 2.6, 0, 0, 2.8, 0.25, 0.05, ironK); s.torus(0, 0, 2.86, 0.05, 0.02, ironK, mRotX(PI / 2));
});

// ---- gate
const gateWood = mat('wood', {
  bias: -0.3, pat: (_lx, ly, lz) => {
    if (Math.abs(Math.abs(lz) - 0.55) < 0.075) { const q = ly / 0.2 + 20.25; return { ramp: RAMP.iron, bias: Math.abs(q - Math.floor(q) - 0.5) < 0.18 ? 0.6 : -1.4 }; }
    const q = ly / 0.2 + 20.5, j = Math.floor(q);
    if (q - j < 0.3) return -1;
    return h2(j, 4) < 0.3 ? -0.5 : h2(j, 4) > 0.8 ? 0.4 : 0;
  },
});
const gateStone = mat('stone', { pat: blocks(71, { rowH: 0.25, len: 0.4, alt: 'stoneWarm', altP: 0.15 }) });
function gatePosts(s: Scene) {
  for (const e of [-1, 1]) {
    s.box(0, e * 1.25, 1.05, 0.36, 0.25, 1.05, gateStone, 0);
    s.box(0, e * 1.25, 0.12, 0.42, 0.3, 0.12, gateStone, 0.02);
    s.box(0, e * 1.25, 2.16, 0.42, 0.3, 0.08, M('stone', { bias: 0.7 }), 0.02);
    s.wedge(0, e * 1.25, 2.24, 0.3, 0.2, 0.16, M('stone', { bias: 0.4 }));
    s.push(mTrans(0.36, e * 1.25, 1.55), mRotZ(-PI / 2)); wallLamp(s, 0, 0.1, 1.0); s.pop();
  }
}
P('gate_closed', 0.6, 1.55, 2.5, (s) => {
  gatePosts(s);
  for (const e of [-1, 1]) {
    s.box(0, e * 0.5, 0.99, 0.07, 0.495, 0.95, gateWood, 0);
    s.torus(0.1, e * 0.16, 0.95, 0.075, 0.022, ironD, mRotY(PI / 2));
  }
  s.box(0.08, 0, 1.25, 0.04, 0.62, 0.07, woodWetD, 0.01);            // drop bar
  for (const e of [-1, 1]) s.box(0.09, e * 0.52, 1.25, 0.05, 0.035, 0.11, ironD, 0);
  s.box(0, 0, 0.99, 0.085, 0.02, 0.95, sootM, 0);
});
P('gate_open', 1.05, 1.55, 2.5, (s) => {
  gatePosts(s);
  for (const e of [-1, 1]) {
    s.push(mTrans(0.3, e * 1.06, 0), mRotZ(e * 4 * DEG));
    s.box(0.5, 0, 0.99, 0.07, 0.495, 0.95, gateWood, 0, mRotZ(PI / 2));
    s.torus(0.84, -e * 0.1, 0.95, 0.075, 0.022, ironD, mRotX(PI / 2));
    s.pop();
  }
});

// ---- palisade
const logM = mat('wood', { bias: -0.2, pat: (lx, ly, lz) => { const q = Math.atan2(ly, lx) / TAU * 9 + 20; const t = h2(Math.floor(q), 3); return (q - Math.floor(q) < 0.25 ? -0.8 : t < 0.3 ? -0.4 : 0) + (lz < -0.35 ? -0.6 : 0); } });
const logTip = M('woodPale', { bias: 0.3 });
const lashM = mat('rope', { pat: (lx) => { const q = lx * 4 + 20.5; return q - Math.floor(q) < 0.3 ? 0 : { ramp: RAMP.wood, bias: -1 }; } });
function palisade(s: Scene, axis: Face) {
  along(s, axis, (f) => {
    const hs = [1.12, 1.0, 1.08, 0.96], rs = [0.125, 0.12, 0.13, 0.12];
    for (let k = -6; k < 6; k++) {
      const i = ((k % 4) + 4) % 4, x = 0.125 + k * 0.25, yo = (i & 1 ? 0.02 : -0.02);
      s.cyl(x, yo, 0, x, yo, hs[i], rs[i], logM, 0.01);
      s.cone(x, yo, hs[i], x, yo, hs[i] + 0.24, rs[i], 0.02, logTip);
    }
    s.box(0, f * 0.14, 0.78, SEG, 0.035, 0.055, woodD, 0);
    s.box(0, f * 0.15, 0.78, SEG, 0.03, 0.03, lashM, 0);
  });
}
strip('palisade_x', 0.2, 1.35, (s) => palisade(s, 'x'));
strip('palisade_y', 0.2, 1.35, (s) => palisade(s, 'y'));

// ---- fence
const railM = mat('woodPale', { bias: -0.4, pat: (lx) => { const q = lx * 3 + 20.3; return h2(Math.floor(q) % 3, 6) < 0.4 ? -0.5 : 0; } });
function fence(s: Scene, axis: Face) {
  along(s, axis, (f) => {
    for (const x of [-1, 0, 1]) { s.box(x, 0, 0.4, 0.06, 0.06, 0.4, woodM, 0.01); s.wedge(x, 0, 0.8, 0.06, 0.06, 0.07, woodM); }
    s.box(0, f * 0.085, 0.6, SEG, 0.025, 0.05, railM, 0);
    s.box(0, f * 0.085, 0.3, SEG, 0.025, 0.05, railM, 0);
  });
}
strip('fence_x', 0.12, 0.9, (s) => fence(s, 'x'));
strip('fence_y', 0.12, 0.9, (s) => fence(s, 'y'));

// ---- barricade (cheval-de-frise, runs along x)
P('barricade', 0.85, 0.55, 1.0, (s) => {
  s.cyl(-0.8, 0, 0.42, 0.8, 0, 0.42, 0.085, logM, 0.02);
  const R = rng(5);
  for (let i = 0; i < 6; i++) {
    const x = -0.66 + i * 0.265, e = i & 1 ? 1 : -1, l = 0.5 + R() * 0.06;
    s.capsule(x, -e * l * 0.95, 0.02, x, e * l * 0.8, 0.86, 0.04, woodM);
    s.cone(x, e * l * 0.8, 0.86, x, e * l * 1.02, 1.0 + R() * 0.03, 0.045, 0.008, logTip);
  }
  for (const x of [-0.5, 0.05, 0.56]) s.torus(x, 0, 0.42, 0.095, 0.028, ropeM, mRotY(PI / 2));
}, { shadow: 0.5 });

// ---- harpoon ballista (8 dirs)
reg({
  name: 'ballista', dirs: 8, shadow: 0.55,
  anims: { idle: { n: 1, fps: 1, loop: true }, atk: { n: 3, fps: 14, loop: false } },
  opts: { cw: 96, ch: 88, ay: 56 },
  build: (s, anim, f, _n, facing) => {
    const k = 1.3;
    s.push(mRotZ(facing));
    for (const a of [PI, PI / 3, -PI / 3]) s.capsule(0, 0, 0.6 * k, Math.cos(a) * 0.5 * k, Math.sin(a) * 0.5 * k, 0.03, 0.055, woodM);
    s.cyl(0, 0, 0.45 * k, 0, 0, 0.7 * k, 0.085, ironD, 0.01);
    const fired = anim === 'atk';
    const rec = fired ? [0.16, 0.07, 0][f] : 0, kick = fired ? [14, 6, 0][f] : 0;
    const strX = (fired ? [0.36, 0.22, 0.27][f] : -0.3) * k, tipX = (fired ? [0.38, 0.22, 0.27][f] : 0.08) * k, tipY = (fired ? [0.64, 0.6, 0.6][f] : 0.56) * k;
    s.push(mTrans(-rec, 0, 0.74 * k), mRotY(-(6 + kick) * DEG));
    s.box(0.05 * k, 0, 0, 0.56 * k, 0.085, 0.065, woodM, 0.01);                   // stock
    s.box(0.1 * k, 0, 0.07, 0.48 * k, 0.03, 0.014, woodD, 0);                     // groove
    s.box(0.5 * k, 0, 0.0, 0.07, 0.15, 0.09, ironD, 0.01);                        // prod mount
    for (const e of [-1, 1]) {
      s.capsule(0.5 * k, e * 0.1, 0.03, 0.4 * k, e * 0.34 * k, 0.03, 0.055, woodPaleM);
      s.capsule(0.4 * k, e * 0.34 * k, 0.03, tipX, e * tipY, 0.03, 0.042, woodPaleM);
      s.sphere(tipX, e * tipY, 0.03, 0.05, ironD);
      s.capsule(tipX, e * tipY, 0.03, strX, 0, 0.09, 0.022, ropeM);               // string
    }
    s.cyl(-0.45 * k, -0.16, 0.03, -0.45 * k, 0.16, 0.03, 0.075, ironD, 0.01);     // windlass
    s.capsule(-0.45 * k, 0.17, 0.03, -0.45 * k, 0.26, 0.17, 0.026, ironD); s.capsule(-0.45 * k, -0.17, 0.03, -0.45 * k, -0.26, -0.1, 0.026, ironD);
    if (!fired) {
      s.capsule(-0.3 * k, 0, 0.11, 0.7 * k, 0, 0.11, 0.03, woodPaleM);            // harpoon
      s.cone(0.68 * k, 0, 0.11, 0.95 * k, 0, 0.11, 0.07, 0.008, ironM);
      s.capsule(0.74 * k, 0, 0.11, 0.62 * k, 0.1, 0.11, 0.022, ironM); s.capsule(0.74 * k, 0, 0.11, 0.62 * k, -0.1, 0.11, 0.022, ironM);
    }
    s.anchor('tip', 0.95 * k, 0, 0.11);
    s.pop();
    s.pop();
  },
});

// ---- oil trap
const oilM = mat('ink', { spec: 1.2, bias: -0.5, pat: (lx, ly) => { const v = Math.sin(lx * 9 + ly * 5) + Math.sin(ly * 13 - lx * 3); return v > 1.35 ? { ramp: RAMP.bloomDeep, bias: 2 } : v < -1.5 ? { ramp: RAMP.slate, bias: 1.5 } : 0; } });
const trayM = mat('iron', { bias: -1.6, pat: (lx, ly, lz) => { if (lz < 0.02) return 0; const a = Math.abs(lx) > 0.72 ? ly : lx; const q = a / 0.2 + 20.5; return Math.abs(q - Math.floor(q) - 0.5) < 0.16 ? 1.4 : 0; } });
function oilTray(s: Scene) {
  s.group(0);
  s.box(0, 0, 0.09, 0.8, 0.5, 0.09, trayM, 0.03);
  s.carveBox(0, 0, 0.16, 0.72, 0.42, 0.09, ironK);
  s.endGroup();
  s.box(0, 0, 0.1, 0.72, 0.42, 0.03, oilM, 0);
  for (const e of [-1, 1]) s.torus(e * 0.84, 0, 0.1, 0.07, 0.022, ironD, mRotX(PI / 2));
}
P('oil_trap', 0.92, 0.52, 0.25, (s) => oilTray(s));
P('oil_trap_lit', 0.92, 0.6, 1.25, (s, f, n) => {
  oilTray(s);
  s.box(0, 0, 0.12, 0.68, 0.38, 0.03, emberM, 0); s.box(0.03, 0.03, 0.13, 0.55, 0.28, 0.03, glowA, 0.05);
  const t = f / n;
  flame(s, -0.45, 0.05, 0.1, 0.2, 0.75, t, 1); flame(s, 0.05, -0.05, 0.1, 0.24, 1.0, fr(t + 0.37), 2); flame(s, 0.5, 0.08, 0.1, 0.19, 0.7, fr(t + 0.71), 3);
}, { frames: 4, fps: 8 });

// ---- lamp-lure
P('lure_lamp', 0.42, 0.42, 2.55, (s, f) => {
  for (const a of [0.5, 2.6, 4.7]) s.capsule(0, 0, 0.5, Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0.02, 0.035, ironD);
  s.cyl(0, 0, 0.3, 0, 0, 1.72, 0.04, ironD, 0.01);
  s.torus(0, 0, 0.9, 0.055, 0.025, brassM); s.torus(0, 0, 1.4, 0.055, 0.025, brassM);
  s.cone(0, 0, 1.66, 0, 0, 1.82, 0.05, 0.17, brassM);
  // the great lens
  const zc = 2.06, big = f === 1;
  s.sphere(0, 0, zc, big ? 0.3 : 0.28, big ? glimB : glimA);
  s.sphere(0.09, 0.09, zc + 0.05, big ? 0.24 : 0.19, big ? glimC : glimB);
  if (!big) s.sphere(0.16, 0.16, zc + 0.1, 0.09, glimC);
  s.torus(0, 0, zc, big ? 0.305 : 0.29, 0.026, brassM);
  s.torus(0, 0, zc, big ? 0.305 : 0.29, 0.026, brassM, mRotY(PI / 2));
  s.torus(0, 0, zc, big ? 0.305 : 0.29, 0.026, brassM, mRotX(PI / 2));
  s.cone(0, 0, zc + 0.26, 0, 0, zc + 0.42, 0.16, 0.03, brassM); s.torus(0, 0, zc + 0.46, 0.045, 0.018, ironD, mRotX(PI / 2));
  if (big) for (const [dx, dz] of [[-1, 0], [1, 0], [0, 1], [0, -1]]) s.capsule(dx * 0.36 * 0.7, -dx * 0.36 * 0.7, zc + dz * 0.4, dx * 0.5 * 0.7, -dx * 0.5 * 0.7, zc + dz * 0.52, 0.02, glimB);
}, { frames: 2, fps: 3, shadow: 0.3 });

// ================================================================ INTERIOR WALLS (cut-away rooms)
const inPlank = mat('wood', {
  bias: 0.2, pat: (lx, _ly, _lz, _wx, _wy, wz) => {
    if (wz < 0.2) return -1.2; if (wz > 2.1) return -0.6;
    const q = wz / 0.25 + 0.02, r = Math.floor(q), f = q - r;
    if (f < 0.22) return -1;
    const u = lx + h2(r, 3) + 20; if (u - Math.floor(u) < 0.066) return -1;
    const t = h2(r, 9); return t < 0.3 ? -0.5 : t > 0.75 ? 0.5 : 0;
  },
});
const inStone = mat('stoneWarm', { bias: 0.1, pat: blocksL(81, { rowH: 0.275, alt: 'stoneWarm' }) });
const inTop = M('wood', { bias: -1.4 }), inTopS = M('stone', { bias: -1.2 });
function wallPlank(s: Scene, axis: Face) { along(s, axis, () => { s.box(0, 0, 1.1, SEG, 0.075, 1.1, inPlank, 0); s.box(0, 0, 2.2, SEG, 0.085, 0.03, inTop, 0); }); }
function wallStone(s: Scene, axis: Face) { along(s, axis, () => { s.box(0, 0, 1.1, SEG, 0.075, 1.1, inStone, 0); s.box(0, 0, 2.2, SEG, 0.085, 0.03, inTopS, 0); }); }
strip('wallp_x', 0.09, 2.25, (s) => wallPlank(s, 'x')); strip('wallp_y', 0.09, 2.25, (s) => wallPlank(s, 'y'));
strip('walls_x', 0.09, 2.25, (s) => wallStone(s, 'x')); strip('walls_y', 0.09, 2.25, (s) => wallStone(s, 'y'));
// ship-hull interior: strakes leaning out as they rise, one curved rib per segment
const hullM = mat('woodWet', { bias: 0.3, pat: (lx, _ly, lz) => { const q = lz / 0.24 + 20.1, r = Math.floor(q); if (q - r < 0.22) return -1; const u = lx + h2(r, 13) + 20; if (u - Math.floor(u) < 0.066) return -1; const t = h2(r, 17); return t < 0.3 ? -0.5 : t > 0.8 ? 0.5 : 0; } });
const ribM = mat('wood', { bias: -0.5, pat: (_lx, _ly, lz) => { const q = lz / 0.5 + 20; return q - Math.floor(q) < 0.1 ? -1 : 0; } });
function wallHull(s: Scene, axis: Face) {
  along(s, axis, (f) => {
    const prof: [number, number][] = [[0.42, 0], [0.2, 0.72], [0.09, 1.46], [0.05, 2.2]];
    for (let i = 0; i < 3; i++) {
      const [y0, z0] = prof[i], [y1, z1] = prof[i + 1];
      const dy = (y1 - y0) * f, dz = z1 - z0, L = Math.hypot(dy, dz), a = Math.atan2(-dy, dz);
      const my = (y0 + y1) / 2 * f, mz = (z0 + z1) / 2;
      s.push(mTrans(0, my, mz), mRotX(a));
      s.box(0, -f * 0.06, 0, SEG, 0.06, L / 2 + 0.03, hullM, 0);
      for (const x of [-1, 0, 1]) s.box(x, f * 0.035, 0, 0.085, 0.075, L / 2 + 0.03, ribM, 0);
      s.pop();
    }
    s.box(0, f * 0.07, 2.12, SEG, 0.07, 0.08, M('wood', { bias: -1 }), 0);     // beam shelf
    s.box(0, 0, 2.2, SEG, 0.1, 0.03, inTop, 0);
  });
}
strip('wallh_x', 0.5, 2.25, (s) => wallHull(s, 'x')); strip('wallh_y', 0.5, 2.25, (s) => wallHull(s, 'y'));
function wallDoor(s: Scene, axis: Face) {
  along(s, axis, () => {
    s.group(0);
    s.box(0, 0, 1.1, SEG, 0.075, 1.1, inPlank, 0);
    s.carveBox(0, 0, 0.9, 0.37, 0.3, 0.92, inTop);
    s.endGroup();
    s.box(0, 0, 2.2, SEG, 0.085, 0.03, inTop, 0);
    for (const e of [-1, 1]) s.box(e * 0.405, 0, 0.93, 0.04, 0.085, 0.93, woodPaleM, 0);
    s.box(0, 0, 1.88, 0.44, 0.085, 0.06, woodPaleM, 0);
    s.box(0, 0, 0.02, 0.37, 0.08, 0.02, woodD, 0);
  });
}
strip('door_x', 0.12, 2.25, (s) => wallDoor(s, 'x')); strip('door_y', 0.12, 2.25, (s) => wallDoor(s, 'y'));

// ================================================================ STREET FURNITURE
function lampHead(s: Scene, x: number, y: number, z: number, k: number, f: number) {
  s.cyl(x, y, z - 0.06 * k, x, y, z, 0.025 * k, ironD);
  s.cone(x, y, z - 0.15 * k, x, y, z - 0.05 * k, 0.13 * k, 0.03 * k, ironK);
  s.cyl(x, y, z - 0.38 * k, x, y, z - 0.15 * k, 0.085 * k, f ? glowA : glowB, 0);
  s.sphere(x + 0.03 * k, y + 0.03 * k, z - 0.28 * k, (f ? 0.05 : 0.065) * k, f ? glowB : glowC);
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.2; s.capsule(x + Math.cos(a) * 0.09 * k, y + Math.sin(a) * 0.09 * k, z - 0.38 * k, x + Math.cos(a) * 0.09 * k, y + Math.sin(a) * 0.09 * k, z - 0.15 * k, 0.018, ironK); }
  s.cyl(x, y, z - 0.44 * k, x, y, z - 0.37 * k, 0.105 * k, ironK, 0.01);
}
P('lamp_post', 0.55, 0.3, 2.25, (s, f) => {
  s.box(0, 0, 0.1, 0.17, 0.17, 0.1, stoneM, 0.03);
  s.cyl(0, 0, 0.15, 0, 0, 0.4, 0.07, ironD, 0.02);
  s.cyl(0, 0, 0.35, 0, 0, 2.0, 0.045, ironD, 0.01);
  s.torus(0, 0, 1.2, 0.055, 0.022, ironK);
  // crook arm toward +x
  s.capsule(0, 0, 2.0, 0.12, 0, 2.14, 0.035, ironD); s.capsule(0.12, 0, 2.14, 0.32, 0, 2.14, 0.035, ironD); s.capsule(0.32, 0, 2.14, 0.42, 0, 2.02, 0.03, ironD);
  s.capsule(0, 0, 1.7, 0.2, 0, 2.1, 0.02, ironK);
  lampHead(s, 0.42, 0, 2.0, 1.35, f);
}, { frames: 2, fps: 4, shadow: 0.25 });

// ---- beacon
const cairnM = mat('stone', { dither: 0.5, pat: (lx, ly, lz) => (h2(Math.floor(lx * 9 + 30), Math.floor(lz * 7 + ly * 5 + 30)) < 0.2 ? -0.6 : 0) });
function beaconBase(s: Scene) {
  const R = rng(3);
  s.group(0.06);
  s.cone(0, 0, 0, 0, 0, 0.5, 0.5, 0.3, cairnM);
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + R() * 0.3, r = 0.5 + R() * 0.06; s.ellipsoid(Math.cos(a) * r, Math.sin(a) * r, 0.1, 0.15 + R() * 0.05, 0.13 + R() * 0.04, 0.12 + R() * 0.04, i % 3 === 0 ? stoneWarmM : stoneM); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.4 + R() * 0.3; s.ellipsoid(Math.cos(a) * 0.33, Math.sin(a) * 0.33, 0.36, 0.14, 0.12, 0.11, i % 2 ? stoneM : cairnM); }
  s.endGroup();
  // iron fire-basket
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.6; s.capsule(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.4, Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0.86, 0.03, ironK); }
  s.cone(0, 0, 0.8, 0, 0, 1.12, 0.2, 0.36, ironK);
  s.torus(0, 0, 1.12, 0.36, 0.035, ironD); s.torus(0, 0, 0.95, 0.28, 0.025, ironD);
}
P('beacon_off', 0.68, 0.68, 1.4, (s) => {
  beaconBase(s);
  const R = rng(8);
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, r = i === 0 ? 0 : 0.18; s.sphere(Math.cos(a) * r, Math.sin(a) * r, 1.14 + R() * 0.06 + (i === 0 ? 0.06 : 0), 0.11, i % 3 === 0 ? M('slate', { bias: -0.5 }) : M('ink', { bias: 1 })); }
  s.capsule(0.1, -0.1, 1.15, 0.3, 0.2, 1.32, 0.04, M('wood', { bias: -1.5 }));
});
P('beacon_on', 0.68, 0.68, 2.75, (s, f, n) => {
  beaconBase(s);
  const R = rng(8);
  for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, r = i === 0 ? 0 : 0.18; s.sphere(Math.cos(a) * r, Math.sin(a) * r, 1.14 + R() * 0.06, 0.11, (i + f) % 3 === 0 ? glowA : glowR); }
  flame(s, 0, 0, 1.1, 0.32, 1.45, f / n, 4);
  flame(s, -0.12, 0.1, 1.1, 0.2, 0.9, fr(f / n + 0.45), 6);
}, { frames: 4, fps: 8 });

// ---- campfire
P('campfire', 0.5, 0.5, 1.15, (s, f, n) => {
  const R = rng(12);
  s.group(0.03);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + R() * 0.3; s.ellipsoid(Math.cos(a) * 0.38, Math.sin(a) * 0.38, 0.07, 0.12 + R() * 0.04, 0.1 + R() * 0.03, 0.08 + R() * 0.04, i % 3 === 1 ? stoneWarmM : stoneM); }
  s.endGroup();
  s.cyl(0, 0, 0.0, 0, 0, 0.04, 0.3, M('ink', { bias: 0.5 }), 0);
  const logD = M('wood', { bias: -1.3 });
  for (let i = 0; i < 4; i++) { const a = i / 4 * PI + 0.3; s.capsule(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.06, -Math.cos(a) * 0.22, -Math.sin(a) * 0.22, 0.2, 0.06, logD); }
  s.sphere(0.05, 0.05, 0.12, 0.13, glowR); s.sphere(0.12, 0.12, 0.14, 0.08, (f & 1) ? glowA : glowB);
  flame(s, 0, 0, 0.12, 0.19, 0.8, f / n, 9);
}, { frames: 4, fps: 8 });

// ---- bedroll, bed, tent
const blanketM = mat('oilRed', { bias: -0.8, pat: (lx) => { const q = lx / 0.22 + 20; return q - Math.floor(q) < 0.25 ? { ramp: RAMP.sail, bias: -0.5 } : 0; } });
const woolM = mat('cloth', { bias: 0.3, pat: (lx, ly) => { const q = lx / 0.3 + 20.3; return q - Math.floor(q) < 0.2 ? { ramp: RAMP.oilTeal, bias: -0.3 } : (Math.abs(ly) > 0.38 ? -0.5 : 0); } });
P('bedroll', 0.75, 0.5, 0.5, (s) => {
  s.box(0.05, 0, 0.04, 0.68, 0.3, 0.04, M('clothBrown', { bias: -0.3 }), 0.03);
  s.box(0.2, 0, 0.1, 0.5, 0.28, 0.05, blanketM, 0.04);
  s.cyl(-0.55, -0.27, 0.16, -0.55, 0.27, 0.16, 0.13, M('sail', { bias: -0.6 }), 0.05);  // rolled pillow end
  s.torus(-0.55, -0.12, 0.16, 0.135, 0.02, ropeD, mRotX(PI / 2)); s.torus(-0.55, 0.12, 0.16, 0.135, 0.02, ropeD, mRotX(PI / 2));
  // pack
  s.group(0.05);
  s.box(-0.3, 0.42, 0.17, 0.17, 0.13, 0.17, M('leather'), 0.06); s.ellipsoid(-0.3, 0.42, 0.33, 0.18, 0.14, 0.08, M('leather', { bias: 0.5 }));
  s.endGroup();
  s.box(-0.3, 0.55, 0.2, 0.05, 0.02, 0.04, brassM, 0.01);
}, { shadow: 0 });
const headM = mat('wood', { pat: plankVL(3, 0.2) });
P('bed', 1.05, 0.55, 1.0, (s) => {
  const fm = M('wood', { bias: -0.4 });
  for (const [x, y, h] of [[-0.95, -0.45, 0.95], [-0.95, 0.45, 0.95], [0.95, -0.45, 0.55], [0.95, 0.45, 0.55]]) s.box(x, y, h / 2, 0.055, 0.055, h / 2, fm, 0.01);
  s.box(-0.95, 0, 0.66, 0.45, 0.04, 0.22, headM, 0, mRotZ(PI / 2));
  s.box(0.95, 0, 0.38, 0.04, 0.45, 0.12, fm, 0);
  s.box(0, 0, 0.3, 0.95, 0.47, 0.05, fm, 0);
  s.box(0, 0, 0.41, 0.9, 0.43, 0.07, M('sail', { bias: -0.4 }), 0.04);                 // mattress
  s.box(0.22, 0, 0.47, 0.68, 0.45, 0.06, woolM, 0.05);                                 // wool blanket
  s.box(-0.42, 0, 0.5, 0.06, 0.45, 0.045, M('sail', { bias: 0.3 }), 0.03);             // turned-down sheet
  s.ellipsoid(-0.68, 0, 0.52, 0.17, 0.3, 0.08, M('sail', { bias: 0.5 }));              // pillow
});
const tentM = mat('sail', { bias: -0.9, pat: (lx, ly, lz) => { const q = ly / 0.5 + 20.5; if (q - Math.floor(q) < 0.07) return -0.8; if (lz < 0.2) return -0.7; return h2(Math.floor(q), Math.floor(lz * 3)) < 0.25 ? -0.5 : 0; } });
P('tent', 1.2, 1.05, 1.5, (s) => {
  s.wedge(0, 0, 0, 0.82, 1.0, 1.25, tentM, mRotZ(PI / 2));
  // dark opening + flaps on the +x end
  s.wedge(1.0, 0, 0, 0.42, 0.02, 0.95, sootM, mRotZ(PI / 2));
  s.box(1.02, 0.36, 0.42, 0.02, 0.2, 0.5, M('sail', { bias: -0.2 }), 0, mRotX(0.5)); s.box(1.02, -0.34, 0.42, 0.02, 0.17, 0.5, M('sail', { bias: -1 }), 0, mRotX(-0.48));
  s.cyl(-1.12, 0, 1.24, 1.14, 0, 1.24, 0.035, woodM, 0.01);
  s.capsule(1.08, 0, 0, 1.08, 0, 1.3, 0.035, woodM);
  for (const e of [-1, 1]) for (const x of [-0.8, 0.8]) { s.capsule(x, e * 0.5, 0.5, x, e * 1.02, 0.03, 0.018, ropeM); s.capsule(x, e * 1.0, 0, x, e * 1.05, 0.14, 0.03, woodD); }
  s.box(0.2, 0.84, 0.08, 0.2, 0.12, 0.08, M('leather'), 0.05);
});

// ---- market stall
const awningM = mat('oilRed', { bias: -0.2, pat: (_lx, ly) => { const q = ly / 0.36 + 20.25; return q - Math.floor(q) < 0.5 ? { ramp: RAMP.sail, bias: -0.3 } : 0; } });
const counterM = mat('woodPale', { bias: -0.5, pat: plankV(7, { pitch: 0.2, damp: 0.2 }) });
P('stall', 1.05, 0.75, 2.2, (s) => {
  const hx = 0.9, hy = 0.42;
  for (const [x, y, h] of [[-hx, -hy, 2.05], [hx, -hy, 2.05], [-hx, hy, 1.72], [hx, hy, 1.72]]) s.box(x, y, h / 2, 0.05, 0.05, h / 2, woodM, 0.01);
  s.box(0, 0.05, 0.4, hx, hy - 0.05, 0.4, counterM, 0);
  s.box(0, 0.08, 0.82, hx + 0.06, hy + 0.04, 0.035, woodPaleM, 0.01);
  leanRoof(s, 0, -hy - 0.12, 2.12, 2 * hy + 0.5, hx + 0.14, 0.48, PI / 2, awningM, { th: 0.05 });
  // valance
  s.box(0, hy + 0.37, 1.56, 0.02, hx + 0.14, 0.07, awningM, 0, mRotZ(PI / 2));
  // goods: fish tray, crate of greens, jars
  s.box(-0.45, 0.1, 0.9, 0.3, 0.24, 0.04, M('woodWet'), 0.01);
  for (let i = 0; i < 4; i++) s.ellipsoid(-0.62 + i * 0.12, 0.1 + (i & 1) * 0.06, 0.96, 0.05, 0.16, 0.04, M(i === 2 ? 'coralOrange' : 'iron', { spec: 1 }), mRotZ(0.3));
  crate(s, 0.2, 0.05, 0.855, 0.17, 0.17, 0.09, { seed: 4, ramp: 'wood' });
  for (let i = 0; i < 5; i++) s.sphere(0.1 + (i % 3) * 0.1, -0.02 + (i & 1) * 0.12, 1.06, 0.07, M(i % 2 ? 'kelp' : 'seagrass', { bias: 0.5 }));
  s.cyl(0.6, 0.2, 0.855, 0.6, 0.2, 1.05, 0.07, M('glass', { spec: 1 }), 0.02); s.cyl(0.76, 0.05, 0.855, 0.76, 0.05, 1.0, 0.06, M('brass', { spec: 1 }), 0.02);
  s.cyl(0.6, 0.2, 1.05, 0.6, 0.2, 1.09, 0.05, M('leather'), 0.01);
  lantern(s, -0.7, hy + 0.2, 1.62, 0.9);
  // hanging dried fish
  for (let i = 0; i < 3; i++) s.ellipsoid(0.25 + i * 0.2, hy + 0.3, 1.38, 0.04, 0.03, 0.13, M('rope', { bias: -0.4 }));
  barrel(s, hx + 0.22, 0.1, 0, 0.19, 0.5);
});

// ---- notice board
const boardM = mat('woodWet', { bias: 0.2, pat: (_lx, _ly, lz) => { const q = lz / 0.2 + 20.5; return q - Math.floor(q) < 0.25 ? -1 : 0; } });
P('board', 0.8, 0.3, 2.0, (s) => {
  for (const x of [-0.62, 0.62]) s.box(x, 0, 0.9, 0.055, 0.055, 0.9, woodM, 0.01);
  s.box(0, 0.02, 1.2, 0.7, 0.035, 0.42, boardM, 0);
  leanRoof(s, 0, -0.14, 1.9, 0.36, 0.8, 0.16, PI / 2, roofSlate, { th: 0.06 });
  const papers: [number, number, number, number, number, string, number][] = [[-0.42, 1.36, 0.16, 0.2, 4, 'bone', 0], [-0.08, 1.28, 0.2, 0.26, -3, 'sail', 0.3], [0.36, 1.38, 0.17, 0.17, 6, 'bone', -0.4], [-0.38, 1.0, 0.2, 0.13, -5, 'sail', -0.3], [0.33, 1.02, 0.2, 0.17, 2, 'bone', 0.4], [0.02, 0.93, 0.1, 0.1, 10, 'rope', 0]];
  for (const [x, z, hw, hh, r, ramp, b] of papers) {
    s.box(x, 0.07, z, hw, 0.02, hh, M(ramp, { bias: b }), 0, mRotY(r * DEG));
    s.sphere(x, 0.1, z + hh - 0.04, 0.028, M('oilRed'));
  }
  s.box(-0.08, 0.095, 1.3, 0.13, 0.012, 0.03, M('ink', { flat: 2 }), 0, mRotY(-3 * DEG)); s.box(-0.08, 0.095, 1.2, 0.1, 0.012, 0.025, M('ink', { flat: 3 }), 0, mRotY(-3 * DEG));
  s.box(0.33, 0.095, 1.04, 0.12, 0.012, 0.026, M('ink', { flat: 3 }), 0);
  s.sphere(-0.08, 0.1, 1.1, 0.045, M('oilRed', { bias: -0.5 }));   // wax seal
}, { shadow: 0.3 });

// ---- tide bell tower
const bellM = mat('brass', { spec: 1, pat: (_lx, _ly, lz) => (Math.abs(lz - 0.12) < 0.03 || Math.abs(lz - 0.45) < 0.03 ? -1 : lz < 0.05 ? 0.6 : 0) });
P('bell_tower', 1.0, 0.9, 3.35, (s) => {
  const tw = M('wood', { bias: -0.5 });
  for (const x of [-0.72, 0.72]) {
    for (const e of [-1, 1]) { s.box(x, e * 0.72, 0.08, 0.14, 0.14, 0.08, stoneM, 0.03); s.capsule(x, e * 0.7, 0.1, x, e * 0.05, 2.85, 0.065, tw); }
    s.capsule(x, -0.42, 1.2, x, 0.42, 1.2, 0.05, tw);
  }
  s.box(0, 0, 2.86, 0.92, 0.085, 0.085, M('wood', { bias: -0.9 }), 0.01);
  s.capsule(-0.72, 0.5, 0.9, 0.72, 0.28, 1.75, 0.04, tw);   // long brace
  s.box(0, 0, 2.97, 1.0, 0.13, 0.03, woodWetD, 0);
  // the bell
  s.box(0, 0, 2.7, 0.16, 0.06, 0.09, M('wood', { bias: -1.2 }), 0.02);
  s.cone(0, 0, 1.92, 0, 0, 2.62, 0.4, 0.2, bellM);
  s.sphere(0, 0, 2.6, 0.2, bellM);
  s.cyl(0, 0, 1.88, 0, 0, 1.96, 0.43, bellM, 0.02);
  s.sphere(0, 0, 1.82, 0.08, ironD);
  festoon(s, 0.02, 0.02, 1.8, 0.25, 0.3, 0.75, -0.15, ropeM, 4, 0.022);
}, { shadow: 0.7 });

// ---- a ship's bell on a driftwood frame (the bell room under the Candle), and the same frame with nothing on it
for (const bare of [false, true]) P(bare ? 'bell_hook' : 'ship_bell', 0.5, 0.3, 1.5, (s) => {
  const tw = M('wood', { bias: -0.8 });
  s.capsule(-0.34, 0, 0, -0.3, 0, 1.32, 0.05, tw); s.capsule(0.34, 0, 0, 0.3, 0, 1.32, 0.05, tw);
  s.box(0, 0, 1.34, 0.42, 0.06, 0.05, tw, 0.01);
  s.capsule(0, 0, 1.3, 0, 0, 1.16, 0.025, ironD);
  if (bare) return;
  s.cone(0, 0, 0.7, 0, 0, 1.12, 0.25, 0.11, bellM);
  s.sphere(0, 0, 1.1, 0.11, bellM);
  s.cyl(0, 0, 0.67, 0, 0, 0.73, 0.27, bellM, 0.015);
  s.sphere(0, 0, 0.62, 0.05, ironD);
}, { shadow: 0.5 });

// ---- well
const wellM = mat('stone', { pat: (lx, ly, lz) => { const q = lz / 0.2 + 20.5, r = Math.floor(q); if (q - r < 0.26) return -1; const u = Math.atan2(ly, lx) / TAU * 9 + (r & 1) * 0.5 + 20, j = Math.floor(u); if (u - j < 0.12) return -1; const t = h2(r * 5 + j, 2); return t < 0.3 ? -0.6 : t > 0.75 ? 0.5 : 0; } });
P('well', 0.78, 0.78, 2.15, (s) => {
  s.group(0);
  s.cyl(0, 0, 0, 0, 0, 0.62, 0.56, wellM, 0.02);
  s.carveEllipsoid(0, 0, 0.66, 0.4, 0.4, 0.36, sootM);
  s.endGroup();
  s.torus(0, 0, 0.62, 0.49, 0.07, M('stone', { bias: 0.6 }));
  s.cyl(0, 0, 0.3, 0, 0, 0.4, 0.38, M('glass', { flat: 0 }), 0);
  for (const e of [-1, 1]) s.box(e * 0.6, 0, 0.9, 0.055, 0.055, 0.9, woodM, 0.01);
  s.cyl(-0.6, 0, 1.3, 0.62, 0, 1.3, 0.07, M('wood', { bias: -0.6 }), 0.01);
  s.torus(0, 0, 1.3, 0.085, 0.03, ropeM, mRotY(PI / 2)); s.torus(0.1, 0, 1.3, 0.085, 0.03, ropeM, mRotY(PI / 2));
  s.capsule(0.68, 0, 1.3, 0.8, 0, 1.3, 0.025, ironD); s.capsule(0.8, 0, 1.3, 0.8, 0, 1.08, 0.025, ironD);
  s.capsule(0.05, 0, 1.25, 0.05, 0, 0.98, 0.02, ropeM);
  s.cone(0.05, 0, 0.74, 0.05, 0, 0.98, 0.1, 0.13, barrelMat(0.12, 'wood'));
  gableRoof(s, 0, 0, 1.8, 0.42, 0.74, 0.32, 'x', roofWet, null, { oe: 0.1, og: 0.08, th: 0.07, cap: woodWetD });
}, { shadow: 0.6 });

// ---- net rack, fish rack
P('net_rack', 1.1, 0.5, 1.75, (s) => {
  for (const x of [-0.9, 0.9]) { s.capsule(x, -0.32, 0, x, 0, 1.6, 0.04, woodM); s.capsule(x, 0.32, 0, x, 0, 1.6, 0.04, woodM); }
  s.cyl(-1.02, 0, 1.56, 1.02, 0, 1.56, 0.04, woodPaleM, 0.01);
  const R = rng(4);
  for (let i = 0; i < 7; i++) {
    const x = -0.72 + i * 0.24, d = 0.95 + Math.sin(i * 1.3) * 0.22 + R() * 0.1;
    s.box(x, 0.05, 1.56 - d / 2, 0.125, 0.025, d / 2, i % 3 === 2 ? netWet : netM, 0.02, mRotX(-0.1));
    s.box(x, -0.07, 1.56 - d * 0.3, 0.125, 0.02, d * 0.3, netM, 0.02, mRotX(0.12));
  }
  for (let i = 0; i < 4; i++) s.sphere(-0.6 + i * 0.42 + R() * 0.1, 0.17, 0.5 + R() * 0.25, 0.09, buoyMats[i % buoyMats.length]);
  s.ellipsoid(0.3, 0.3, 0.06, 0.4, 0.16, 0.06, netM);
}, { shadow: 0.5 });
P('fish_rack', 1.05, 0.5, 1.6, (s) => {
  for (const x of [-0.85, 0.85]) { s.capsule(x, -0.34, 0, x, 0, 1.45, 0.04, woodM); s.capsule(x, 0.34, 0, x, 0, 1.45, 0.04, woodM); s.capsule(x, -0.2, 0.62, x, 0.2, 0.62, 0.03, woodM); }
  s.cyl(-0.98, 0, 1.42, 0.98, 0, 1.42, 0.035, woodPaleM, 0.01);
  s.cyl(-0.92, 0.14, 0.86, 0.92, 0.14, 0.86, 0.03, woodPaleM, 0.01);
  const fishA = M('iron', { spec: 1, bias: 0.2 }), fishB = M('rope', { bias: -0.3 }), fishC = M('coralOrange', { bias: -0.8 });
  const R = rng(6);
  for (let i = 0; i < 8; i++) {
    const x = -0.7 + i * 0.2, m = [fishA, fishB, fishA, fishC][i % 4];
    s.ellipsoid(x, 0, 1.2 + R() * 0.03, 0.055, 0.03, 0.17, m); s.cone(x, 0, 1.0, x, 0, 1.06, 0.05, 0.01, m);
  }
  for (let i = 0; i < 7; i++) {
    const x = -0.62 + i * 0.21, m = [fishB, fishA, fishC][i % 3];
    s.ellipsoid(x, 0.14, 0.66 + R() * 0.03, 0.05, 0.03, 0.15, m); s.cone(x, 0.14, 0.48, x, 0.14, 0.54, 0.045, 0.01, m);
  }
}, { shadow: 0.5 });

// ---- the ferryman's skiff (bow toward +x)
const hullPat: Pat = (lx, ly, lz, _wx, _wy, wz) => {
  if (wz > 0.5) return 0.9;                       // gunwale
  const q = wz / 0.13 + 20.2; if (q - Math.floor(q) < 0.3) return -1;
  return h2(Math.floor(q), 5) < 0.3 ? -0.5 : 0;
};
const skiffHull = mat('woodWet', { bias: 0.2, pat: hullPat }), skiffIn = mat('wood', { bias: -0.6, pat: (lx) => { const q = lx / 0.3 + 20; return q - Math.floor(q) < 0.14 ? -1 : 0; } });
P('skiff', 1.75, 0.62, 2.0, (s) => {
  s.group(0.02);
  s.ellipsoid(0.1, 0, 0.42, 1.55, 0.56, 0.42, skiffHull);
  s.carveBox(0, 0, 1.08, 2, 1, 0.5, skiffHull);
  s.carveEllipsoid(0.1, 0, 0.5, 1.42, 0.46, 0.36, skiffIn);
  s.carveBox(-1.75, 0, 0.5, 0.5, 1, 1, skiffHull);
  s.endGroup();
  s.box(-1.2, 0, 0.36, 0.05, 0.34, 0.2, skiffHull, 0);                          // transom
  for (const x of [-0.55, 0.35]) s.box(x, 0, 0.42, 0.1, 0.48, 0.025, woodPaleM, 0);
  s.box(1.15, 0, 0.44, 0.14, 0.26, 0.025, woodPaleM, 0);
  // oars shipped inside
  s.capsule(-1.0, 0.18, 0.5, 0.75, 0.3, 0.5, 0.026, woodPaleM); s.box(-1.12, 0.17, 0.5, 0.17, 0.06, 0.015, woodPaleM, 0.01);
  s.capsule(-1.0, -0.2, 0.5, 0.75, -0.3, 0.5, 0.026, woodPaleM);
  s.torus(-0.1, 0, 0.2, 0.15, 0.05, ropeM); s.torus(-0.1, 0, 0.27, 0.11, 0.045, ropeM);
  // bow pole + lantern
  s.capsule(1.3, 0, 0.3, 1.36, 0, 1.75, 0.032, woodM);
  s.capsule(1.36, 0, 1.75, 1.56, 0, 1.82, 0.028, ironD);
  lampHead(s, 1.56, 0, 1.8, 1.25, 0);
  s.capsule(1.62, 0, 0.42, 1.95, 0.0, 0.1, 0.022, ropeM);                        // painter
}, { shadow: 0 });

// ---- finger post
const fingerM = mat('woodPale', { bias: -0.2, pat: (lx, _ly, lz) => (Math.abs(lz) < 0.035 && Math.abs(lx) < 0.3 && fr(lx / 0.09 + 9) < 0.6 ? { ramp: RAMP.ink, bias: 2 } : 0) });
P('sign_post', 0.7, 0.7, 2.0, (s) => {
  s.box(0, 0, 0.9, 0.06, 0.06, 0.9, woodM, 0.01, mRotY(2 * DEG));
  s.cone(0.03, 0, 1.78, 0.04, 0, 1.92, 0.085, 0.02, woodM);
  s.box(0.36, 0.07, 1.58, 0.42, 0.025, 0.09, fingerM, 0); s.wedge(0.78, 0.07, 1.58, 0.09, 0.025, 0.13, fingerM, mRotY(PI / 2));
  s.push(mRotZ(PI / 2)); s.box(0.34, 0.07, 1.3, 0.4, 0.025, 0.085, fingerM, 0, mRotY(-4 * DEG)); s.pop();
  s.push(mRotZ(PI)); s.box(0.3, 0.07, 1.05, 0.34, 0.025, 0.08, fingerM, 0, mRotY(5 * DEG)); s.pop();
  s.ellipsoid(0.1, 0.1, 0.05, 0.18, 0.14, 0.07, stoneM); s.ellipsoid(-0.12, 0.05, 0.04, 0.12, 0.12, 0.06, stoneWarmM);
}, { shadow: 0.25 });

// ---- table, stool, card table
const tableTop = mat('wood', { bias: 0.2, pat: (_lx, ly) => { const q = ly / 0.2 + 20.5; return q - Math.floor(q) < 0.25 ? -1 : h2(Math.floor(q), 3) < 0.3 ? -0.5 : 0; } });
P('table', 0.72, 0.5, 1.0, (s) => {
  for (const [x, y] of [[-0.58, -0.34], [0.58, -0.34], [-0.58, 0.34], [0.58, 0.34]]) s.box(x, y, 0.36, 0.05, 0.05, 0.36, woodD, 0.01);
  s.box(0, 0, 0.6, 0.6, 0.36, 0.035, woodD, 0);
  s.box(0, 0, 0.75, 0.68, 0.42, 0.04, tableTop, 0.01);
  // tankard, plate, loaf
  s.cyl(0.3, 0.12, 0.79, 0.3, 0.12, 0.95, 0.07, M('iron', { spec: 1, bias: -0.4 }), 0.01); s.torus(0.3, 0.2, 0.87, 0.045, 0.016, ironD, mRotY(PI / 2));
  s.cyl(-0.25, -0.05, 0.79, -0.25, -0.05, 0.81, 0.15, M('bone'), 0.005); s.ellipsoid(-0.25, -0.05, 0.85, 0.1, 0.07, 0.05, M('rope', { bias: -0.4 }));
}, { shadow: 0.6 });
P('stool', 0.26, 0.26, 0.5, (s) => {
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; s.capsule(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.02, Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.4, 0.035, woodD); }
  s.cyl(0, 0, 0.38, 0, 0, 0.46, 0.21, M('wood', { bias: 0.2 }), 0.02);
}, { shadow: 0.25 });
P('card_table', 0.5, 0.5, 1.2, (s) => {
  s.cyl(0, 0, 0, 0, 0, 0.06, 0.26, woodD, 0.02); s.cyl(0, 0, 0.05, 0, 0, 0.66, 0.07, woodD, 0.01);
  s.cyl(0, 0, 0.66, 0, 0, 0.74, 0.46, M('wood', { bias: 0.1 }), 0.02);
  s.cyl(0, 0, 0.735, 0, 0, 0.75, 0.38, M('oilTeal', { bias: -1.2 }), 0);           // worn baize
  const R = rng(21);
  for (let i = 0; i < 7; i++) { const a = R() * TAU, r = 0.1 + R() * 0.22; s.box(Math.cos(a) * r, Math.sin(a) * r, 0.76, 0.055, 0.04, 0.008, M(i === 3 ? 'oilRed' : 'bone', { bias: i === 3 ? 0 : 0.5 }), 0, mRotZ(R() * 3)); }
  for (let i = 0; i < 3; i++) s.cyl(0.24 + i * 0.03, -0.2 + i * 0.05, 0.75, 0.24 + i * 0.03, -0.2 + i * 0.05, 0.775, 0.03, brassM, 0);
  // candle in a dish
  s.cyl(-0.2, 0.2, 0.75, -0.2, 0.2, 0.775, 0.09, brassM, 0.005);
  s.cyl(-0.2, 0.2, 0.77, -0.2, 0.2, 0.95, 0.035, M('bone', { bias: 0.5 }), 0.01);
  s.roundCone(-0.2, 0.2, 0.98, -0.2, 0.2, 1.1, 0.045, 0.012, glowB); s.sphere(-0.18, 0.22, 1.0, 0.03, glowC);
}, { shadow: 0.45 });

// ---- anvil, forge, cooking pot
P('anvil', 0.55, 0.4, 1.0, (s) => {
  anvilAt(s, -0.05, 0, 0, 1.25);
  s.capsule(-0.3, 0.12, 0.5, 0.05, 0.2, 0.95, 0.025, woodM); s.box(0.07, 0.21, 0.97, 0.05, 0.05, 0.09, ironD, 0.01, mRotY(0.6));   // hammer resting
}, { shadow: 0.35 });
const forgeStone = mat('stone', { pat: blocks(91, { rowH: 0.2, len: 0.36, alt: 'stoneWarm', altP: 0.18 }) });
P('forge', 0.8, 0.75, 2.1, (s, f, n) => {
  s.group(0);
  s.box(0, 0.08, 0.4, 0.62, 0.5, 0.4, forgeStone, 0.02);
  s.carveBox(0.03, 0.14, 0.8, 0.44, 0.34, 0.12, sootM);
  s.endGroup();
  // back stack + hood
  s.box(0, -0.42, 1.0, 0.62, 0.16, 1.0, forgeStone, 0);
  s.box(0, -0.3, 1.5, 0.5, 0.2, 0.08, forgeStone, 0, mRotX(-0.5));
  s.box(0, -0.42, 2.03, 0.68, 0.2, 0.05, stoneD, 0.01);
  // coals (pulse)
  s.box(0.03, 0.14, 0.7, 0.42, 0.32, 0.03, emberM, 0);
  const R = rng(30);
  for (let i = 0; i < 9; i++) { const x = -0.28 + (i % 3) * 0.28 + R() * 0.08, y = -0.08 + Math.floor(i / 3) * 0.2 + R() * 0.06; s.sphere(x, y, 0.73, 0.1, [glowR, glowA, glowB, glowA][(i + f + Math.floor(R() * 4)) % 4]); }
  s.sphere(0.12, 0.2, 0.76, 0.09, f & 1 ? glowC : glowB);
  flame(s, 0.02, 0.1, 0.72, 0.13, 0.42, f / n, 14);
  // bellows + tongs
  s.group(0.04); s.ellipsoid(-0.82, 0.1, 0.6, 0.2, 0.16, 0.1, M('leather')); s.cone(-0.66, 0.1, 0.6, -0.56, 0.1, 0.62, 0.05, 0.025, ironD); s.endGroup();
  s.box(-0.85, 0.1, 0.71, 0.2, 0.15, 0.02, woodM, 0.01, mRotY(0.12)); s.box(-0.85, 0.1, 0.42, 0.04, 0.04, 0.42, woodD, 0);
  s.capsule(0.66, 0.5, 0.0, 0.6, 0.42, 0.85, 0.022, ironD); s.capsule(0.7, 0.4, 0.0, 0.6, 0.42, 0.85, 0.022, ironD);
}, { frames: 4, fps: 6, shadow: 0.7 });
P('pot', 0.66, 0.42, 1.3, (s, f, n) => {
  const R = rng(15);
  s.group(0.03);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + R() * 0.3; s.ellipsoid(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.06, 0.1, 0.09, 0.07, i % 2 ? stoneM : stoneWarmM); }
  s.endGroup();
  for (const e of [-1, 1]) {                                            // forked uprights
    s.capsule(e * 0.52, 0, 0, e * 0.52, 0, 0.96, 0.038, woodD);
    s.capsule(e * 0.52, 0, 0.94, e * 0.52, 0.08, 1.1, 0.028, woodD); s.capsule(e * 0.52, 0, 0.94, e * 0.52, -0.08, 1.1, 0.028, woodD);
  }
  s.cyl(-0.62, 0, 1.0, 0.62, 0, 1.0, 0.03, ironD, 0.01);
  flame(s, 0, 0, 0.05, 0.15, 0.36, f / n, 19);
  s.torus(0, 0, 0.74, 0.21, 0.022, ironK, mRotX(PI / 2));                // bail
  s.capsule(0, 0, 1.0, 0, 0, 0.94, 0.03, ironK);
  s.group(0);
  s.sphere(0, 0, 0.5, 0.27, M('iron', { bias: -1.8, spec: 0.7 }));
  s.carveBox(0, 0, 0.84, 0.4, 0.4, 0.2, M('coralOrange', { bias: -1.2 }));
  s.endGroup();
  s.torus(0, 0, 0.64, 0.235, 0.032, ironD);
  s.sphere([0.08, -0.06, 0.02, -0.1][f], [0.02, 0.08, -0.08, 0][f], 0.64, 0.045, M('rope', { bias: 0.4 }));
  s.sphere([-0.07, 0.09, -0.02, 0.05][f], [-0.06, -0.03, 0.09, 0.1][f], 0.64, 0.035, M('seagrass'));
  const st = f / n, puff = M('feather', { flat: 3 });
  s.sphere(0.03 + Math.sin(st * TAU) * 0.05, 0, 0.84 + st * 0.3, 0.05 - st * 0.02, puff);
  s.sphere(-0.05 - Math.sin(st * TAU) * 0.04, 0.03, 0.98 + fr(st + 0.5) * 0.28, 0.045 - fr(st + 0.5) * 0.02, puff);
}, { frames: 4, fps: 6, shadow: 0.4 });

// ---- stacks
P('crate_stack', 0.75, 0.6, 1.15, (s) => {
  crate(s, -0.25, -0.1, 0, 0.32, 0.3, 0.27, { seed: 1, ramp: 'wood' });
  crate(s, 0.4, 0.12, 0, 0.26, 0.26, 0.22, { seed: 2, rot: 14, ramp: 'woodWet' });
  crate(s, -0.2, -0.06, 0.54, 0.25, 0.24, 0.2, { seed: 3, rot: -9, ramp: 'woodPale' });
  // lashing rope + coil
  s.box(-0.25, -0.1, 0.27, 0.335, 0.035, 0.285, ropeM, 0.01); s.box(-0.2, -0.06, 0.74, 0.035, 0.255, 0.215, ropeM, 0.01, mRotZ(-9 * DEG));
  s.torus(0.4, 0.12, 0.47, 0.13, 0.04, ropeM); s.torus(0.4, 0.12, 0.53, 0.1, 0.035, ropeD);
}, { shadow: 0.6 });
function barrelSide(s: Scene, x: number, y: number, z: number, r: number, h: number, ang: number, ramp = 'wood') {
  s.push(mTrans(x, y, z + r), mRotZ(ang), mRotY(PI / 2)); barrel(s, 0, 0, -h / 2, r, h, ramp); s.pop();
}
P('barrel_stack', 0.72, 0.62, 1.3, (s) => {
  barrel(s, -0.28, -0.18, 0, 0.25, 0.66);
  barrel(s, 0.26, -0.22, 0, 0.24, 0.62, 'woodWet');
  barrel(s, -0.02, -0.2, 0.64, 0.2, 0.5);
  barrelSide(s, 0.1, 0.34, 0, 0.22, 0.56, 0.25);
}, { shadow: 0.6 });

// ---- the tavern's trophy wall of ship name-boards (runs along x, faces +y)
interface NB { x: number; z: number; hw: number; hh: number; rot: number; out: number; m: Mat; nail: boolean }
const NAMEBOARDS: NB[] = (() => {
  const R = rng(1847), out: NB[] = [];
  const cols: [string, number, string, number][] = [
    ['oilRed', -0.9, 'bone', 2], ['oilTeal', -0.7, 'bone', 2], ['shellBlue', -0.5, 'brass', 2], ['oilWhite', -0.5, 'ink', 1], ['oilskin', -1.2, 'ink', 1], ['woodPale', -0.2, 'ink', 1],
    ['cloth', 0.3, 'brass', 2], ['bone', -0.6, 'oilRed', 0], ['rust', -0.3, 'bone', 2], ['slate', 0.9, 'bone', 2], ['seagrass', -0.6, 'bone', 2], ['coralPurple', -0.9, 'brass', 2], ['wood', -0.2, 'bone', 2],
  ];
  let ci = 0;
  for (let row = 0; row < 7; row++) {
    const z = 2.16 - row * 0.262;
    let x = -1.42 + R() * 0.12;
    while (x < 1.15) {
      let w = 0.55 + R() * 0.8; if (x + w > 1.44) w = 1.44 - x; if (w < 0.32) break;
      const hh = 0.085 + R() * 0.035, hw = w / 2, seed = Math.floor(R() * 1000);
      const [ramp, bias, ink, ib] = cols[(ci * 5 + Math.floor(R() * 2)) % cols.length]; ci++;
      const inkR = RAMP[ink], broken = R() < 0.18;
      const m = mat(ramp, {
        bias, pat: (lx, _ly, lz) => {
          const ax = Math.abs(lx), az = Math.abs(lz);
          if (broken && lx > hw - 0.12 - (fr(lz * 9 + seed) < 0.5 ? 0.07 : 0)) return { ramp: RAMP.woodPale, bias: 0.5 };   // splintered end
          if (az > hh - 0.03) return -0.9;
          if (ax > hw - 0.07) return ax > hw - 0.035 ? -0.9 : 0;
          if (ax < hw - 0.13 && az < hh * 0.56) { const q = lx / 0.125 + 40.25, j = Math.floor(q); if (q - j < 0.56 && h2(j, seed) > 0.2) return { ramp: inkR, bias: ib }; }
          return h2(Math.floor(lx / 0.25 + 20), seed) < 0.3 ? -0.45 : 0;
        },
      });
      out.push({ x: x + hw, z: z + (R() - 0.5) * 0.04, hw, hh, rot: (R() - 0.5) * 7, out: 0.075 + R() * 0.04, m, nail: R() < 0.8 });
      x += w + 0.03 + R() * 0.07;
    }
  }
  return out;
})();
const hoardM = mat('woodWet', { bias: -0.5, pat: (lx, _ly, lz) => { const q = lx / 0.25 + 20.5; return q - Math.floor(q) < 0.26 ? -1 : h2(Math.floor(q), 3) < 0.3 ? -0.5 : 0; } });
P('nameboards', 1.62, 0.45, 2.75, (s) => {
  for (const x of [-1.5, 0, 1.5]) { s.box(x, -0.07, 1.22, 0.07, 0.07, 1.22, woodWetD, 0.01); s.capsule(x, -0.1, 1.3, x, -0.62, 0.02, 0.04, woodWetD); }
  s.box(0, 0, 1.36, 1.5, 0.035, 1.0, hoardM, 0);
  leanRoof(s, 0, -0.2, 2.62, 0.48, 1.66, 0.2, PI / 2, roofSlate, { th: 0.07 });
  for (const b of NAMEBOARDS) {
    s.box(b.x, b.out - 0.02, b.z, b.hw, 0.03, b.hh, b.m, 0, mRotY(b.rot * DEG));
    if (b.nail) { s.sphere(b.x - b.hw + 0.05, b.out + 0.015, b.z, 0.022, ironK); s.sphere(b.x + b.hw - 0.05, b.out + 0.015, b.z, 0.022, ironK); }
  }
  // lantern on a bracket, a board not yet nailed up, and candle stubs on the foot-shelf
  s.box(-1.62, 0.12, 2.42, 0.03, 0.2, 0.03, ironD, 0); lantern(s, -1.62, 0.3, 2.4, 1.15);
  s.box(0.1, 0.16, 0.36, 1.3, 0.13, 0.03, woodWetM, 0); for (const x of [-1.1, 0.1, 1.3]) s.box(x, 0.16, 0.17, 0.04, 0.1, 0.17, woodWetD, 0);
  s.box(0.95, 0.3, 0.2, 0.42, 0.025, 0.09, NAMEBOARDS[1].m, 0, mRotX(-0.5));
  const cand: [number, number][] = [[-0.9, 0.15], [-0.72, 0.1], [-0.2, 0.17], [0.3, 0.09]];
  for (const [x, h] of cand) { s.cyl(x, 0.18, 0.39, x, 0.18, 0.39 + h, 0.035, M('bone', { bias: 0.3 }), 0.01); s.roundCone(x, 0.18, 0.42 + h, x, 0.18, 0.52 + h, 0.04, 0.012, glowB); }
}, { shadow: 0 });

// ---- graves, bollard, pier post
const graveWood = mat('woodWet', { bias: 0.4, pat: (lx, _ly, lz) => (h2(Math.floor(lx * 14 + 40), Math.floor(lz * 5 + 40)) < 0.3 ? -0.6 : 0) });
P('grave1', 0.6, 0.45, 1.5, (s) => {
  s.ellipsoid(0.3, 0, 0.02, 0.5, 0.28, 0.11, M('leather', { bias: 0.3, dither: 0.6 }));
  for (const [x, y, r] of [[-0.2, 0.26, 0.09], [0.15, 0.3, 0.08], [0.55, 0.2, 0.07], [0.75, -0.02, 0.08]]) s.ellipsoid(x, y, 0.06, r * 1.2, r, r * 0.8, stoneM);
  s.push(mTrans(-0.22, 0, 0), mRotX(-5 * DEG), mRotY(4 * DEG));
  s.box(0, 0, 0.66, 0.07, 0.06, 0.66, graveWood, 0.01);
  s.box(0, 0.02, 0.92, 0.4, 0.05, 0.075, graveWood, 0.01);
  s.box(0, 0.07, 0.92, 0.09, 0.02, 0.09, ropeM, 0.02);                              // rope lashing at the crossing
  // drowned sailor's cap hung on the head of the cross
  s.push(mTrans(0, 0, 1.3), mRotY(-14 * DEG));
  s.cyl(0, 0, 0, 0, 0, 0.12, 0.16, M('cloth', { bias: 0.5 }), 0.04); s.cyl(0, 0, -0.03, 0, 0, 0.02, 0.135, M('cloth', { bias: -1 }), 0.01);
  s.box(0.1, 0.1, -0.02, 0.08, 0.08, 0.015, M('ink', { flat: 2 }), 0.01, mRotZ(PI / 4));
  s.sphere(0, 0, 0.13, 0.04, M('oilRed'));
  s.pop();
  s.pop();
}, { shadow: 0 });
const graveStoneM = mat('stone', { bias: 0.2, dither: 0.5, pat: (lx, _ly, lz, _wx, _wy, wz) => { if (wz < 0.2 + 0.08 * Math.sin(lx * 20)) return { ramp: RAMP.kelp, bias: -0.3 }; if (Math.abs(lx) < 0.17 && wz > 0.42 && wz < 0.66 && fr(wz / 0.1) < 0.4) return -1; return h2(Math.floor(lx * 8 + 9), Math.floor(wz * 6)) < 0.2 ? -0.6 : 0; } });
P('grave2', 0.45, 0.4, 1.0, (s) => {
  s.ellipsoid(0.2, 0.05, 0.02, 0.5, 0.3, 0.1, M('leather', { bias: 0.3, dither: 0.6 }));
  s.push(mTrans(-0.15, 0, 0), mRotY(-3 * DEG), mRotX(3 * DEG));
  s.box(0, 0, 0.36, 0.26, 0.075, 0.36, graveStoneM, 0.02);
  s.cyl(0, -0.075, 0.72, 0, 0.075, 0.72, 0.26, graveStoneM, 0.02);
  s.torus(0.02, 0.1, 0.7, 0.17, 0.035, ropeM, mRotX(PI / 2 - 0.15));              // rope wreath
  s.capsule(0.12, 0.13, 0.56, 0.16, 0.15, 0.36, 0.025, ropeM);
  s.pop();
  s.ellipsoid(0.32, 0.25, 0.06, 0.1, 0.08, 0.06, stoneWarmM);
  s.cyl(0.1, 0.22, 0.03, 0.1, 0.22, 0.14, 0.03, M('bone', { bias: 0.3 }), 0.01); s.roundCone(0.1, 0.22, 0.17, 0.1, 0.22, 0.25, 0.035, 0.01, glowB);
}, { shadow: 0 });
const pileM = mat('woodWet', {
  bias: 0.2, pat: (lx, ly, _lz, _wx, _wy, wz) => {
    const ang = Math.atan2(ly, lx) / TAU, q = ang * 10 + 20, j = Math.floor(q), t = h2(j, 4);
    if (wz < 0.55 + t * 0.4) return { ramp: t < 0.5 ? RAMP.kelp : RAMP.seagrass, bias: q - j < 0.25 ? -1.2 : -0.5 };
    if (wz < 1.05 && h2(Math.floor(ang * 26 + 50), Math.floor(wz * 14)) < 0.16) return { ramp: RAMP.bone, bias: 0.5 };    // barnacles
    return q - j < 0.22 ? -0.9 : t < 0.3 ? -0.4 : 0;
  },
});
P('pier_post', 0.25, 0.25, 1.75, (s) => {
  s.cyl(0, 0, 0, 0, 0, 1.6, 0.17, pileM, 0.02);
  s.cyl(0, 0, 1.59, 0, 0, 1.62, 0.13, M('woodPale', { bias: -0.6 }), 0);
  s.torus(0, 0, 1.4, 0.175, 0.03, ironK);
  s.torus(0, 0, 1.12, 0.18, 0.032, ropeM, mRotX(0.12)); s.torus(0, 0, 1.2, 0.18, 0.032, ropeD, mRotX(-0.08));
}, { shadow: 0.25 });
const bollardM = mat('woodWet', { bias: 0.3, pat: (lx, ly) => { const q = Math.atan2(ly, lx) / TAU * 9 + 20; return q - Math.floor(q) < 0.24 ? -0.9 : 0; } });
P('bollard', 0.42, 0.36, 0.95, (s) => {
  s.cyl(0, 0, 0, 0, 0, 0.72, 0.16, bollardM, 0.02);
  s.cyl(0, 0, 0.7, 0, 0, 0.8, 0.2, ironD, 0.03); s.sphere(0, 0, 0.8, 0.08, ironD);
  for (let i = 0; i < 3; i++) s.torus(0, 0, 0.36 + i * 0.075, 0.175, 0.038, i === 1 ? ropeD : ropeM, mRotX((i - 1) * 0.1));
  festoon(s, 0.12, 0.13, 0.36, 0.36, 0.2, 0.05, 0.1, ropeM, 3, 0.03);
  s.torus(0.4, 0.14, 0.04, 0.12, 0.04, ropeM); s.torus(0.4, 0.14, 0.1, 0.09, 0.035, ropeD);
}, { shadow: 0.3 });

// ================================================================ FARM
const soilM = mat('leather', { bias: -0.5, dither: 0.5, pat: (lx, ly) => { const q = ly / 0.4 + 20.5, f = q - Math.floor(q); const t = h2(Math.floor(lx * 9 + 40), Math.floor(q)); return (f < 0.22 ? -1 : f > 0.5 && f < 0.75 ? 0.5 : 0) + (t < 0.1 ? -0.5 : 0); } });
const edgeM = mat('woodWet', { bias: 0.5, pat: (lx, ly) => { const a = Math.abs(lx) > Math.abs(ly) ? ly : lx; const q = a / 0.7 + 20.5; return q - Math.floor(q) < 0.05 ? -1 : 0; } });
P('plot_empty', 0.74, 0.74, 0.25, (s) => {
  s.box(0, 0, 0.08, 0.66, 0.66, 0.085, soilM, 0.04);
  for (const e of [-1, 1]) { s.box(0, e * 0.68, 0.1, 0.72, 0.035, 0.1, edgeM, 0); s.box(e * 0.68, 0, 0.1, 0.035, 0.72, 0.1, edgeM, 0); }
  for (const [x, y] of [[-0.69, -0.69], [0.69, -0.69], [-0.69, 0.69], [0.69, 0.69]]) s.box(x, y, 0.13, 0.05, 0.05, 0.13, woodD, 0.01);
  s.ellipsoid(0.3, -0.22, 0.16, 0.05, 0.04, 0.03, stoneM); s.ellipsoid(-0.4, 0.3, 0.16, 0.04, 0.04, 0.03, stoneWarmM);
}, { shadow: 0 });
/** 3×3 planting positions (rows along x on the furrow ridges), deterministic jitter. z = soil top. */
function plants(seed: number, fn: (x: number, y: number, R: () => number, i: number) => void) {
  const R = rng(seed);
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) fn(-0.4 + i * 0.4 + (R() - 0.5) * 0.08, -0.4 + j * 0.4 + (R() - 0.5) * 0.04, R, j * 3 + i);
}
const SZ = 0.16;
const kaleA = M('seagrass', { bias: 0.4 }), kaleB = M('oilTeal', { bias: -0.2 }), kaleC = M('seagrass', { bias: -0.6 }), flowerM = M('bone', { bias: 1 }), flowerY = M('sail', { bias: 0.6 });
function kale(s: Scene, stage: number) {
  plants(100 + stage, (x, y, R, i) => {
    if (stage === 1) { s.ellipsoid(x - 0.035, y, SZ + 0.06, 0.045, 0.025, 0.06, kaleA, mRotY(-0.5)); s.ellipsoid(x + 0.035, y, SZ + 0.06, 0.045, 0.025, 0.06, kaleA, mRotY(0.5)); return; }
    const n = stage === 2 ? 5 : 7, r = stage === 2 ? 0.12 : 0.16, a0 = R() * TAU;
    s.group(0.03);
    for (let k = 0; k < n; k++) {
      const a = a0 + k / n * TAU, m = [kaleA, kaleB, kaleC][(k + i) % 3];
      s.ellipsoid(x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75, SZ + 0.07 + (k & 1) * 0.03, r * 0.72, r * 0.42, 0.045, m, mRotZ(a));
    }
    s.sphere(x, y, SZ + 0.09, r * 0.5, kaleA);
    s.endGroup();
    if (stage === 3) {
      s.capsule(x, y, SZ + 0.1, x + 0.02, y, SZ + 0.36, 0.02, kaleC);
      for (let k = 0; k < 4; k++) { const a = k * 1.7 + i; s.sphere(x + 0.02 + Math.cos(a) * 0.055, y + Math.sin(a) * 0.055, SZ + 0.37 + (k & 1) * 0.04, 0.045, k === 2 ? flowerY : flowerM); }
    }
  });
}
const potA = M('kelp', { bias: 0.6 }), potB = M('kelp', { bias: -0.2 }), potC = M('seagrass', { bias: 0 }), tuberM = M('bone', { bias: 0.4 }), tuberD = M('rope', { bias: 0.6 }), potY = M('oilskin', { bias: -0.6 });
function potato(s: Scene, stage: number) {
  plants(200 + stage, (x, y, R, i) => {
    if (stage === 1) { s.capsule(x, y, SZ, x, y, SZ + 0.1, 0.018, potB); s.sphere(x, y, SZ + 0.12, 0.045, potA); return; }
    const r = stage === 2 ? 0.13 : 0.15, hgt = stage === 2 ? 0.2 : 0.26;
    s.group(0.04);
    s.sphere(x, y, SZ + hgt * 0.6, r * 0.8, potB);
    for (let k = 0; k < 4; k++) { const a = R() * TAU + k * 1.6; s.sphere(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, SZ + hgt * (0.5 + R() * 0.5), r * 0.55, [potA, potC, potB, stage === 3 && (i + k) % 3 === 0 ? potY : potA][k]); }
    s.endGroup();
    if (stage === 3) {
      s.ellipsoid(x, y, SZ - 0.01, 0.17, 0.15, 0.05, M('leather', { bias: 0.2 }));     // earthed-up mound
      for (let k = 0; k < 3; k++) { const a = -0.1 + k * 0.85 + R() * 0.3; s.ellipsoid(x + Math.cos(a) * 0.2, y + Math.sin(a) * 0.2, SZ + 0.03, 0.075, 0.055, 0.05, k === 1 ? tuberD : tuberM, mRotZ(a)); }
    }
  });
}
const lbStem = M('clothBrown', { bias: -0.5 }), lbLeaf = M('eel', { bias: 1 }), lbLeafD = M('eel', { bias: 0 }), lbLeafL = M('bloom', { bias: -0.6 });
function lanternBerry(s: Scene, stage: number) {
  plants(300 + stage, (x, y, R, i) => {
    if (stage === 1) { s.capsule(x, y, SZ, x + 0.02, y, SZ + 0.13, 0.018, lbStem); s.ellipsoid(x + 0.05, y, SZ + 0.14, 0.045, 0.025, 0.03, lbLeaf); s.ellipsoid(x - 0.02, y + 0.02, SZ + 0.1, 0.035, 0.025, 0.025, lbLeafL); return; }
    const hgt = stage === 2 ? 0.3 : 0.4;
    s.capsule(x, y, SZ, x, y, SZ + hgt * 0.7, 0.022, lbStem);
    const tips: [number, number, number][] = [];
    for (let k = 0; k < 4; k++) { const a = R() * TAU + k * 1.57, l = 0.1 + R() * 0.06, tx = x + Math.cos(a) * l, ty = y + Math.sin(a) * l, tz = SZ + hgt * (0.55 + R() * 0.45); s.capsule(x, y, SZ + hgt * 0.4, tx, ty, tz, 0.016, lbStem); tips.push([tx, ty, tz]); }
    s.group(0.03);
    for (let k = 0; k < 4; k++) s.ellipsoid(tips[k][0], tips[k][1], tips[k][2] + 0.02, 0.085, 0.07, 0.055, [lbLeaf, lbLeafD, lbLeafL, lbLeaf][(k + i) % 4]);
    s.sphere(x, y, SZ + hgt * 0.8, 0.08, lbLeafD);
    s.endGroup();
    if (stage === 3) for (let k = 0; k < 4; k++) { const t = tips[k]; s.sphere(t[0] + 0.03, t[1] + 0.03, t[2] - 0.07, 0.045, (k + i) % 3 === 0 ? glimC : glimB); if (k < 2) s.sphere(t[0] - 0.05, t[1] + 0.05, t[2] - 0.02, 0.035, glimA); }
  });
}
for (let st = 1; st <= 3; st++) {
  P('crop_a_' + st, 0.62, 0.62, 0.7, (s) => kale(s, st), { shadow: 0 });
  P('crop_b_' + st, 0.62, 0.62, 0.7, (s) => potato(s, st), { shadow: 0 });
  P('crop_c_' + st, 0.62, 0.62, 0.8, (s) => lanternBerry(s, st), { shadow: 0 });
}
