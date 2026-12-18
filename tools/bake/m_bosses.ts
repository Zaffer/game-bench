// Bosses (the Matron, the Undertow) + pets (otter, puffin, crablet) + Bloom tendril hazard.
import { Scene, mat, mTrans, mRotX, mRotY, mRotZ, type M34, type Mat } from './sdf';
import { reg } from './registry';
import { RAMP } from '../../src/shared/palette';

const D = Math.PI / 180, TAU = Math.PI * 2;
type V3 = [number, number, number];

// ---------------------------------------------------------------- helpers
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const sstep = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const vadd = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const vdot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const vcross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const vnorm = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
function rng(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** A point on a tube spine with a local frame: t = forward, s = right, d = dorsal. */
interface Fr { p: V3; t: V3; s: V3; d: V3; r: number; u: number; len: number }
/** Matrix whose local x/y/z = t/s/d of the frame, origin at p. */
function frM(f: Fr): M34 { return new Float64Array([f.t[0], f.s[0], f.d[0], f.p[0], f.t[1], f.s[1], f.d[1], f.p[1], f.t[2], f.s[2], f.d[2], f.p[2]]); }
/** Build parallel-transported frames along a polyline. d0 = initial dorsal, roll(u) = extra twist about the tangent. */
function frames(pts: V3[], rad: number[], d0: V3, roll?: (u: number) => number): Fr[] {
  const out: Fr[] = []; let d = d0; const n = pts.length - 1;
  for (let i = 0; i <= n; i++) {
    const a = pts[Math.min(i, n - 1)], b = pts[Math.min(i, n - 1) + 1];
    const t = vnorm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    d = vnorm(vadd(d, t, -vdot(d, t)));
    let dd = d; const u = i / n;
    if (roll) { const ro = roll(u), s0 = vcross(d, t); dd = vnorm(vadd([d[0] * Math.cos(ro), d[1] * Math.cos(ro), d[2] * Math.cos(ro)], s0, Math.sin(ro))); }
    const len = i < n ? Math.hypot(b[0] - pts[i][0], b[1] - pts[i][1], b[2] - pts[i][2]) : 0;
    out.push({ p: pts[i], t, s: vcross(dd, t), d: dd, r: rad[i], u, len });
  }
  return out;
}
/** Draw the tube as round cones (call inside a group for a smooth skin). In `m.pat`, lx = side, ly = dorsal, lz = along. */
function tube(s: Scene, fr: Fr[], m: Mat, i0 = 0, i1 = fr.length - 1) {
  for (let i = i0; i < i1; i++) { const f = fr[i]; if (f.len < 1e-4) continue; s.push(frM(f)); s.roundCone(0, 0, 0, f.len, 0, 0, f.r, fr[i + 1].r, m); s.pop(); }
}

// ---------------------------------------------------------------- shared materials
const glimHot = mat('glim', { emit: 1, flat: 4 }), glimLit = mat('glim', { emit: 1, flat: 3 }), glimLow = mat('glim', { emit: 1, flat: 2 }), glimDead = mat('glim', { flat: 1 });
const flameHot = mat('flame', { emit: 1, flat: 4 }), flameLit = mat('flame', { emit: 1, flat: 3 }), flameLow = mat('flame', { emit: 1, flat: 2 });
const inkM = mat('ink', { flat: 0 }), inkSoft = mat('ink', { flat: 1 });
const boneM = mat('bone'), boneHi = mat('bone', { bias: 1 });

// ================================================================ THE MATRON (queen eel)
const eelSkin = mat('eel', {
  spec: 0.7,
  pat: (lx, ly, lz) => {
    const q = ly / (Math.hypot(lx, ly) + 1e-6);
    if (q < -0.55) return { ramp: RAMP.bone, bias: (q > -0.72 ? -1 : 0) + (Math.sin(lz * 30) > 0.7 ? -1 : 0) }; // ventral scutes
    if (q > 0.25 && Math.sin(lz * 34) > 0.55) return -1; // dark saddle bands along the back
    return 0;
  },
});
const eelHead = mat('eel', { spec: 0.7 });
const eelJaw = mat('bone', { bias: -1 });
const finM = mat('coralPurple', { bias: -1 }), spineM = mat('coralPurple', { bias: 1, spec: 0.5 });
const gumM = mat('flesh', { bias: -1 }), tongueM = mat('coralPink');
const eyeEel = mat('flame', { emit: 1, flat: 3 });

const EEL_LEN = 5.0, EEL_N = 15;
interface EP extends Record<string, number> {
  tailDir: number; wavA: number; wavK: number; wavP: number; curl: number;
  neckU: number; p1: number; bendU: number; p2: number; headYaw: number;
  aU: number; aX: number; aY: number;
  jaw: number; headPitch: number; glow: number; roll: number; frill: number; fat: number; wob: number;
}
// neckU: where the body leaves the ground; p1: neck pitch (rad, >PI/2 leans back); bendU: where it bends toward p2 (pitch at the head)
const EEL_BASE: EP = { tailDir: 0, wavA: 0.85, wavK: 1.35, wavP: 0, curl: 0, neckU: 0.54, p1: 1.72, bendU: 0.77, p2: -0.25, headYaw: 0, aU: 0.56, aX: -0.2, aY: 0, jaw: 0.15, headPitch: 0, glow: 0, roll: 0, frill: 0.5, fat: 1, wob: 0 };
const ep = (o: Partial<EP>): EP => ({ ...EEL_BASE, ...o } as EP);

function eelRadius(u: number) {
  // tail tip → thick trunk → slimmer neck
  const body = 0.05 + 0.31 * sstep(0, 0.4, u);
  return body - 0.1 * sstep(0.6, 0.95, u);
}

function eelSpine(P: EP): Fr[] {
  const pts: V3[] = [], rad: number[] = [];
  const ds = EEL_LEN / EEL_N;
  let x = 0, y = 0, z = eelRadius(0) * 0.85 * P.fat;
  const pitch = (u: number) => lerp(P.p1 * sstep(P.neckU, P.neckU + 0.13, u), P.p2, sstep(P.bendU, 1, u)) + (u > P.neckU ? P.wob * Math.sin(TAU * 1.5 * (u - P.neckU) / (1 - P.neckU)) : 0);
  const hd = (u: number) => {
    const rear = P.tailDir + P.wavA * Math.sin(TAU * P.wavK * u + P.wavP) + P.curl * (1 - u / Math.max(0.2, P.neckU));
    return lerp(rear, P.headYaw, sstep(P.neckU - 0.22, P.neckU + 0.06, u));
  };
  pts.push([x, y, z]); rad.push(eelRadius(0) * P.fat);
  for (let i = 1; i <= EEL_N; i++) {
    const u = i / EEL_N, um = (i - 0.5) / EEL_N;
    const ph = pitch(um), h = hd(um), gz = eelRadius(u) * 0.85 * P.fat;
    x += ds * Math.cos(ph) * Math.cos(h); y += ds * Math.cos(ph) * Math.sin(h); z = Math.max(gz, z + ds * Math.sin(ph));
    pts.push([x, y, z]); rad.push(eelRadius(u) * P.fat);
  }
  // anchor: mean of the points around aU goes to (aX, aY)
  let cx = 0, cy = 0, cn = 0;
  for (let i = 0; i <= EEL_N; i++) { const u = i / EEL_N; if (Math.abs(u - P.aU) <= 0.06) { cx += pts[i][0]; cy += pts[i][1]; cn++; } }
  cx = cx / cn - P.aX; cy = cy / cn - P.aY;
  for (const p of pts) { p[0] -= cx; p[1] -= cy; }
  return frames(pts, rad, [0, 0, 1], P.roll ? (u) => P.roll * sstep(0.02, 0.3, u) : undefined);
}

function drawEel(s: Scene, P: EP, seed = 0, dead = false) {
  const fr = eelSpine(P);
  const N = fr.length - 1;
  // --- body skin
  s.group(0.05);
  tube(s, fr, eelSkin);
  s.endGroup();
  // --- dorsal sail + spines
  const finH = (u: number) => (0.1 + 0.34 * sstep(0.1, 0.55, u) + 0.2 * sstep(0.55, 0.9, u)) * (0.8 + 0.2 * P.frill) * sstep(0.02, 0.14, u);
  for (let i = 1; i < N; i++) {
    const f = fr[i], g = fr[i + 1], h = finH(f.u), h2 = finH(g.u);
    s.push(frM(f));
    s.ellipsoid(f.len * 0.45, 0, f.r * 0.55 + (h + h2) * 0.22, f.len * 0.66, 0.028, (h + h2) * 0.5 + 0.06, finM);
    if (i % 2 === 0 || f.u > 0.6) s.roundCone(0, 0, f.r * 0.7, -0.1, 0, f.r + h + 0.1, 0.05, 0.012, spineM);
    s.pop();
  }
  // --- tail fluke
  s.push(frM(fr[0]));
  s.ellipsoid(-0.16, 0, 0.02, 0.2, 0.02, 0.17, finM);
  for (const a of [-0.75, 0, 0.75]) s.roundCone(0, 0, 0, -0.42 * Math.cos(a), 0, 0.42 * Math.sin(a) + 0.03, 0.04, 0.01, spineM);
  s.pop();
  // --- flank lights
  const spot = dead ? glimDead : P.glow > 0.6 ? glimHot : P.glow > 0.2 ? glimLit : glimLit;
  const sr = dead ? 0.05 : 0.062 + 0.05 * P.glow;
  for (let i = 2; i < N; i++) {
    const f = fr[i];
    // one rod through the body = a light on each flank
    const q = sr * (0.75 + 0.25 * sstep(0.1, 0.4, f.u)), c = vadd(f.p, f.d, f.r * 0.22), o = f.r * 0.93;
    const a = vadd(c, f.s, o), b = vadd(c, f.s, -o);
    s.capsule(a[0], a[1], a[2], b[0], b[1], b[2], q, spot);
  }
  // --- electric crackle while charging
  if (P.glow > 0.5) {
    const R = rng(seed * 7919 + 13);
    for (let k = 0; k < 5; k++) {
      const f = fr[5 + Math.floor(R() * (N - 5))];
      const a = R() * TAU, b = a + (R() - 0.5) * 1.6;
      const o1 = f.r + 0.12, o2 = f.r + 0.4 + R() * 0.25, o3 = f.r + 0.7 + R() * 0.3;
      const p1 = vadd(vadd(f.p, f.s, Math.cos(a) * o1), f.d, Math.sin(a) * o1);
      const p2 = vadd(vadd(vadd(f.p, f.s, Math.cos(b) * o2), f.d, Math.sin(b) * o2), f.t, (R() - 0.5) * 0.5);
      const p3 = vadd(vadd(vadd(f.p, f.s, Math.cos(a) * o3), f.d, Math.sin(a) * o3), f.t, (R() - 0.5) * 0.7);
      s.capsule(p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], 0.022, glimHot);
      s.capsule(p2[0], p2[1], p2[2], p3[0], p3[1], p3[2], 0.02, glimHot);
    }
  }
  // --- head
  const hf = fr[N];
  s.push(frM(hf), mRotY(P.headPitch));
  const jaw = P.jaw;
  // upper skull + snout (lifts a little as the jaw opens)
  s.push(mRotY(-jaw * 0.35));
  s.group(0.09);
  s.ellipsoid(0.12, 0, 0.06, 0.44, 0.36, 0.29, eelHead);
  s.roundCone(0.3, 0, 0.08, 0.86, 0, 0.03, 0.25, 0.15, eelHead);
  s.ellipsoid(0.4, 0, 0.24, 0.1, 0.3, 0.1, eelHead); // brow ridge
  s.endGroup();
  // eyes
  for (const sd of [1, -1]) s.sphere(0.47, sd * 0.25, 0.17, 0.072, dead ? inkM : eyeEel);
  // upper fangs
  for (const sd of [1, -1]) {
    s.cone(0.84, sd * 0.08, -0.06, 0.86, sd * 0.08, -0.3, 0.05, 0.008, boneHi);
    s.cone(0.62, sd * 0.17, -0.08, 0.63, sd * 0.17, -0.25, 0.045, 0.008, boneHi);
  }
  // crest spines continuing onto the skull
  s.roundCone(0.0, 0, 0.3, -0.2, 0, 0.75 + 0.1 * P.frill, 0.06, 0.012, spineM);
  s.roundCone(0.22, 0, 0.3, 0.1, 0, 0.62, 0.05, 0.012, spineM);
  s.pop();
  // gill frills (flare with P.frill)
  for (const sd of [1, -1]) {
    const fl = (0.35 + 0.75 * P.frill) * sd;
    s.push(mTrans(-0.12, sd * 0.26, 0.02), mRotZ(Math.PI - fl * 1.0));
    s.ellipsoid(0.22, 0, 0.02, 0.24, 0.025, 0.24, finM);
    for (const a of [-0.8, 0, 0.8]) s.roundCone(0.05, 0, 0, 0.05 + Math.cos(a) * 0.6, 0, Math.sin(a) * 0.55 + 0.04, 0.045, 0.01, spineM);
    s.pop();
  }
  // lower jaw
  s.push(mTrans(-0.05, 0, -0.08), mRotY(jaw));
  s.group(0.06);
  s.roundCone(0, 0, -0.04, 0.76, 0, -0.02, 0.22, 0.1, eelJaw);
  s.endGroup();
  if (jaw > 0.25) s.ellipsoid(0.36, 0, 0.1, 0.34, 0.15, 0.05, tongueM);
  for (const sd of [1, -1]) {
    s.cone(0.76, sd * 0.07, 0.04, 0.77, sd * 0.07, 0.26, 0.045, 0.008, boneHi);
  }
  s.pop();
  // dark gullet between the jaws when open
  if (jaw > 0.25) s.ellipsoid(0.12, 0, -0.06, 0.26, 0.24, 0.12 + jaw * 0.1, gumM);
  s.anchor('head', 0.4, 0, 0);
  s.pop();
  s.anchor('tail', fr[0].p[0], fr[0].p[1], fr[0].p[2]);
}

function matronPose(anim: string, f: number, n: number): EP {
  const t = f / n, sw = Math.sin(TAU * t), cw = Math.cos(TAU * t);
  switch (anim) {
    case 'move':
      return ep({ wavA: 0.62, wavK: 1.55, wavP: TAU * t, neckU: 0.76, p1: 0.75, bendU: 0.86, p2: -0.1, aU: 0.5, aX: -0.1, jaw: 0.12, frill: 0.2, headYaw: 0.12 * sw });
    case 'atk': {
      const K: EP[] = [
        ep({ neckU: 0.48, p1: 2.0, bendU: 0.76, p2: 0.1, aX: -0.5, jaw: 0.5, frill: 1, wavA: 1.1 }),
        ep({ neckU: 0.46, p1: 2.25, bendU: 0.8, p2: 0.35, aX: -0.8, jaw: 0.85, frill: 1, wavA: 1.25 }),
        ep({ neckU: 0.74, p1: 0.3, bendU: 0.8, p2: -0.12, aU: 1, aX: 2.15, jaw: 0.8, frill: 1, wavA: 0.38, wavK: 1.1, wavP: 0.6 }),
        ep({ neckU: 0.74, p1: 0.22, bendU: 0.8, p2: -0.15, aU: 1, aX: 2.3, jaw: 0.0, frill: 0.8, wavA: 0.22, wavK: 1.1, wavP: 0.6 }),
        ep({ neckU: 0.64, p1: 1.0, bendU: 0.76, p2: -0.2, aU: 0.72, aX: 0.5, jaw: 0.1, frill: 0.5, wavA: 0.55 }),
        ep({ neckU: 0.58, p1: 1.5, bendU: 0.72, p2: -0.2, aX: -0.1, jaw: 0.12, frill: 0.5, wavA: 0.8 }),
      ];
      return K[f];
    }
    case 'atk2': {
      // tail sweep: front reared over the origin, rear half is the whip
      const b = { neckU: 0.52, aU: 0.54, aX: -0.1, wavK: 0.5, wavP: 0, frill: 0.9 };
      // tail lies toward angle α from the origin (tailDir = α + PI); sweeps right → front → left
      const K: EP[] = [
        ep({ ...b, tailDir: -0.52, curl: 1.7, wavA: 0.0, headYaw: 0.3, jaw: 0.3 }),
        ep({ ...b, tailDir: -0.1, curl: 3.3, wavA: 0.0, headYaw: 0.5, jaw: 0.45, p1: 1.9 }),
        ep({ ...b, tailDir: 4.19, curl: 0.7, wavA: 0.0, headYaw: 0.1, jaw: 0.7, neckU: 0.62, aU: 0.64, p1: 1.35 }),
        ep({ ...b, tailDir: 1.92, curl: 0.7, wavA: 0.0, headYaw: -0.4, jaw: 0.7, neckU: 0.62, aU: 0.64, p1: 1.35 }),
        ep({ ...b, tailDir: 0.52, curl: 0.5, wavA: 0.2, headYaw: -0.2, jaw: 0.3, neckU: 0.58, aU: 0.6 }),
        ep({ ...b, tailDir: 0.15, curl: 0.0, wavA: 0.7, wavK: 1.35, headYaw: -0.1, jaw: 0.15 }),
      ];
      return K[f];
    }
    case 'cast': {
      const up = { neckU: 0.36, bendU: 0.86, aU: 0.38, aX: 0, curl: 3.4, wavA: 0, tailDir: 0.4, frill: 1, wob: 0.3 };
      const K: EP[] = [
        ep({ ...up, p1: 1.35, p2: 0.2, jaw: 0.3, glow: 0.3, curl: 3.0, bendU: 0.7, wob: 0.15 }),
        ep({ ...up, p1: 1.5, p2: 0.7, jaw: 0.5, glow: 0.55 }),
        ep({ ...up, p1: 1.6, p2: 1.1, jaw: 0.8, glow: 1 }),
        ep({ ...up, p1: 1.62, p2: 1.2, jaw: 0.9, glow: 1, headYaw: 0.1, wob: 0.36 }),
        ep({ ...up, p1: 1.6, p2: 1.1, jaw: 0.8, glow: 1, headYaw: -0.1 }),
        ep({ ...up, p1: 1.4, p2: 0.1, jaw: 0.3, glow: 0.4, curl: 2.8, bendU: 0.7, wob: 0.15 }),
      ];
      return K[f];
    }
    case 'hit':
      return f === 0 ? ep({ p1: 2.3, p2: 0.9, jaw: 0.7, aX: -0.5, headYaw: 0.5, wavA: 1.15, frill: 1 }) : ep({ p1: 2.0, p2: 0.4, jaw: 0.4, aX: -0.4, headYaw: 0.25, frill: 0.8 });
    case 'die': {
      const K: EP[] = [
        ep({ p1: 1.9, p2: 1.2, bendU: 0.8, jaw: 1.0, aX: -0.4, frill: 1, glow: 0.4 }),
        ep({ p1: 1.5, p2: 0.2, jaw: 0.9, headYaw: 0.5, aX: -0.4, frill: 0.8, roll: 0.2 }),
        ep({ p1: 0.9, p2: -0.5, jaw: 0.7, headYaw: 0.75, aX: -0.3, frill: 0.5, roll: 0.5, wavA: 0.8 }),
        ep({ p1: 0.4, p2: -0.4, jaw: 0.5, headYaw: 0.8, aX: -0.3, frill: 0.3, roll: 0.9, wavA: 0.7 }),
        ep({ p1: 0.1, p2: -0.1, jaw: 0.6, headYaw: 0.8, aX: -0.3, frill: 0.1, roll: 1.25, wavA: 0.75, fat: 0.95 }),
        ep({ p1: 0.0, p2: 0.0, jaw: 0.7, headYaw: 0.8, aX: -0.3, frill: 0, roll: 1.45, wavA: 0.8, fat: 0.9 }),
      ];
      return K[f];
    }
    default: // idle
      return ep({ wavP: 0.25 * sw, p1: 1.75 + 0.05 * cw, headYaw: 0.16 * sw, aY: 0.05 * sw, jaw: 0.15 + 0.05 * cw, frill: 0.5 + 0.2 * cw });
  }
}

reg({
  name: 'matron', dirs: 8, shadow: 1.2,
  anims: {
    idle: { n: 4, fps: 5, loop: true }, move: { n: 6, fps: 10, loop: true }, atk: { n: 6, fps: 12, loop: false }, atk2: { n: 6, fps: 12, loop: false },
    cast: { n: 6, fps: 8, loop: false }, hit: { n: 2, fps: 10, loop: false }, die: { n: 6, fps: 8, loop: false },
  },
  opts: { cw: 160, ch: 144, ay: 98 },
  build: (s, anim, f, n, facing) => {
    s.push(mRotZ(facing));
    drawEel(s, matronPose(anim, f, n), f + 1, anim === 'die' && f >= 4);
    s.pop();
  },
});

// ================================================================ THE UNDERTOW — body / maw (final boss centre)
// Built in a frame turned 45° so that local +x points at the camera (screen-down), local +y = screen-left.
let MAW_R = 0.7, MAW_Z = 1.6, MAW_SQ = 1; // read by the skin pattern while rendering the current frame
const utSkin = mat('bloomDeep', {
  dither: 0.5,
  pat: (_lx, _ly, _lz, wx, wy, wz) => {
    const x = (wx + wy) * Math.SQRT1_2, y = (wy - wx) * Math.SQRT1_2;
    const n = Math.sin(x * 6.1 + Math.sin(wz * 5.3) * 1.3) + Math.sin(y * 5.7 + Math.sin(x * 4.1) * 1.7) + Math.sin(wz * 7.3 + y * 2.0);
    if (x > 0.2) {
      const mz = (wz - MAW_Z) / MAW_SQ, md = Math.hypot(y, mz * 0.95), ma = Math.atan2(mz, y);
      if (md < MAW_R + 0.34 + 0.06 * Math.sin(ma * 9)) return { ramp: RAMP.flesh, bias: md > MAW_R + 0.1 && Math.sin(ma * 16) > 0.35 ? -1 : 0 };
    }
    if (wz < (0.34 + 0.14 * Math.sin(y * 3.1) + 0.1 * Math.sin(x * 4.3)) * MAW_SQ) return { ramp: RAMP.flesh, bias: -1 };
    return n > 1.5 ? 0 : n < -1.6 ? -2 : -1;
  },
});
const utGum = mat('flesh', { bias: -2 }), utLip = mat('flesh', { spec: 0.6 }), utRoot = mat('bloomDeep', { bias: -1, dither: 0.4, pat: (_x, ly, lz) => (ly < -0.05 ? { ramp: RAMP.flesh, bias: Math.sin(lz * 26) > 0.3 ? 0 : -1 } : 0) });
const utLid = mat('bloomDeep', { bias: 1 });
const toothM = mat('bone', { bias: 1, spec: 0.6 }), toothIn = mat('bone', { bias: -1 });
const plankPat = (lx: number, ly: number) => (Math.abs(((ly * 4.2 + 100.5) % 1) - 0.5) > 0.42 ? -2 : Math.sin(lx * 9 + ly * 30) > 0.9 ? -1 : 0);
const wreckWood = mat('wood', { pat: plankPat }), wreckWet = mat('woodWet', { pat: plankPat });
const hullM = mat('wood', { dither: 0.3, pat: (_x, ly, lz) => (Math.abs(((lz * 4.4 + 100.5) % 1) - 0.5) > 0.4 ? -2 : Math.abs((((ly + (Math.floor(lz * 4.4 + 100.5) % 2) * 0.35) * 1.5 + 100) % 1) - 0.5) > 0.46 ? -1 : 0) });
const ribM = mat('woodWet', { bias: 1 });
const mastM = mat('woodPale', { pat: (_x, _y, lz) => (Math.abs(((lz * 2.2 + 100.2) % 1) - 0.5) > 0.4 ? -2 : 0) });
const sparM = mat('wood'), ropeM = mat('rope'), sailM = mat('sail', { bias: -1, dither: 0.5 });
const brassM = mat('brass', { spec: 1 }), ironM = mat('iron', { bias: -1 });
const throatDark = mat('ink', { flat: 1 }), throatRed = mat('flame', { emit: 1, flat: 0 }), throatDeep = mat('flame', { emit: 1, flat: 1 });

interface MawP extends Record<string, number> { sq: number; wide: number; maw: number; glow: number; eyes: number; tilt: number; dx: number; dy: number; breath: number }
const MAW_BASE: MawP = { sq: 1, wide: 1, maw: 0.7, glow: 0, eyes: 1, tilt: 0, dx: 0, dy: 0, breath: 0 };
const mp = (o: Partial<MawP>): MawP => ({ ...MAW_BASE, ...o } as MawP);

// mound lobes: centre, radii
const UT_ELL: [V3, V3][] = [
  [[0, 0, 1.3], [1.5, 2.15, 1.7]],          // 0 main
  [[-0.35, 0.35, 2.35], [1.1, 1.35, 1.15]], // 1 hump
  [[0.25, 1.75, 0.75], [1.0, 0.95, 0.85]],  // 2 left lobe
  [[0.2, -1.8, 0.65], [1.05, 0.85, 0.75]],  // 3 right lobe
  [[1.15, 0, 0.3], [0.8, 1.5, 0.4]],        // 4 front skirt
  [[-0.2, -1.15, 1.95], [0.95, 0.9, 0.9]],  // 5 right shoulder
  [[0.7, 1.3, 1.6], [0.55, 0.55, 0.5]],     // 6 left cheek tumour
];
// eyes: [lobe, azimuth°, elevation°, radius]
const UT_EYES: [number, number, number, number][] = [
  [0, 30, 56, 0.12], [0, -26, 58, 0.14], [0, -66, -4, 0.11], [0, 8, 68, 0.1],
  [1, 18, 38, 0.18], [1, -30, 44, 0.11], [1, 72, 18, 0.1],
  [2, 28, 38, 0.15], [2, 72, 16, 0.1], [2, -14, 22, 0.1],
  [3, -30, 36, 0.14], [3, -76, 20, 0.1], [3, 14, 26, 0.11],
  [5, -20, 30, 0.16], [5, -62, 8, 0.11], [6, 25, 28, 0.15], [6, 70, -10, 0.09],
];
const UT_BARN: [number, number, number, number][] = [
  [0, 78, 40, 0.17], [0, 88, 20, 0.12], [0, 70, 52, 0.1], [1, -15, 62, 0.15], [1, 40, 60, 0.11], [1, 5, 70, 0.09],
  [2, 50, 50, 0.15], [2, 95, 40, 0.11], [2, 62, 62, 0.09], [3, -55, 55, 0.15], [3, -5, 55, 0.1], [3, -38, 66, 0.09], [5, -45, 48, 0.13], [6, 50, 50, 0.1],
];

function drawMaw(s: Scene, P: MawP, frame: number, blink: boolean) {
  const sq = P.sq * (1 + P.breath * 0.035), wd = P.wide * (1 - P.breath * 0.012);
  const C = (c: V3): V3 => [c[0] * wd, c[1] * wd, c[2] * sq];
  const Rr = (r: V3): V3 => [r[0] * wd, r[1] * wd, r[2] * sq];
  /** point + outward normal on lobe i at azimuth/elevation (deg) */
  const on = (i: number, az: number, el: number): { p: V3; n: V3 } => {
    const c = C(UT_ELL[i][0]), r = Rr(UT_ELL[i][1]);
    const d: V3 = [Math.cos(az * D) * Math.cos(el * D), Math.sin(az * D) * Math.cos(el * D), Math.sin(el * D)];
    const p: V3 = [c[0] + d[0] * r[0], c[1] + d[1] * r[1], c[2] + d[2] * r[2]];
    return { p, n: vnorm([d[0] / r[0], d[1] / r[1], d[2] / r[2]]) };
  };
  const R = P.maw;
  const mc = on(0, 0, 11).p; mc[0] -= 0.12;
  MAW_R = R; MAW_Z = mc[2]; MAW_SQ = sq;
  const mawTilt = -0.36;

  s.push(mRotZ(45 * D), mTrans(P.dx, P.dy, 0), mRotX(P.tilt));
  // ---- mound
  s.group(0.32);
  for (const [c, r] of UT_ELL) { const cc = C(c), rr = Rr(r); s.ellipsoid(cc[0], cc[1], cc[2], rr[0], rr[1], rr[2], utSkin); }
  // roots sprawling on the sand
  const roots: [number, number, number, number, number][] = [[1.2, 1.5, 2.1, 2.5, 0.24], [1.6, 0.9, 2.3, 1.2, 0.2], [1.7, 0.2, 2.75, 0.45, 0.22], [1.65, -0.6, 2.35, -1.0, 0.2], [1.3, -1.4, 2.2, -2.3, 0.24], [0.3, 2.4, 0.2, 3.35, 0.24], [0.2, -2.4, -0.1, -3.2, 0.22]];
  roots.forEach(([ax, ay, bx, by, r], i) => {
    const w = Math.sin(frame * 1.05 + i * 2.1) * 0.14 * P.eyes;
    s.roundCone(ax * wd, ay * wd, 0.18, bx * wd - w * (by > 0 ? 1 : -1) * 0.6, by * wd + w, 0.12 + 0.06 * Math.abs(w) * 8 * 0.2, r, 0.06, utRoot);
  });
  s.push(mTrans(mc[0], mc[1], mc[2]), mRotY(mawTilt));
  s.carveSphere(0.12, 0, 0, R * 1.02, utGum);
  s.pop();
  s.endGroup();

  // ---- maw: lip, teeth, throat
  s.push(mTrans(mc[0], mc[1], mc[2]), mRotY(mawTilt));
  s.torus(0.1, 0, 0, R * 1.0, 0.13 + 0.05 * R, utLip, mRotY(90 * D));
  const open = sstep(0.3, 1.0, R);
  const nOut = 13, nIn = 9;
  for (let i = 0; i < nOut; i++) {
    const a = (i / nOut) * TAU + 0.12, ca = Math.cos(a), sa = Math.sin(a);
    const b = lerp(0.8, 0.42, open), L = 0.36 + 0.2 * open + (i % 2) * 0.08;
    const rb = R * 0.93, rt = Math.max(0.03, rb - L * Math.cos(b));
    s.cone(0.16, rb * ca, rb * sa, 0.16 + L * Math.sin(b), rt * ca, rt * sa, 0.1, 0.012, toothM);
  }
  if (R > 0.45) {
    for (let i = 0; i < nIn; i++) {
      const a = ((i + 0.5) / nIn) * TAU, ca = Math.cos(a), sa = Math.sin(a);
      const rb = R * 0.72, L = 0.3;
      s.cone(-0.3 * R, rb * ca, rb * sa, -0.3 * R + 0.12, (rb - L) * ca, (rb - L) * sa, 0.08, 0.012, toothIn);
    }
    // throat
    if (P.glow > 0.05) {
      s.sphere(-0.9 * R, 0, 0, R * 0.68, P.glow > 0.5 ? throatDeep : throatRed);
      s.sphere(-0.66 * R, 0, 0, R * 0.5 * (0.7 + 0.3 * P.glow), P.glow > 0.5 ? flameLow : throatDeep);
      if (P.glow > 0.35) s.sphere(-0.42 * R, 0, 0, R * 0.32 * P.glow, P.glow > 0.8 ? flameLit : flameLow);
      if (P.glow > 0.8) s.sphere(-0.27 * R, 0, 0, R * 0.19, flameHot);
    } else s.sphere(-0.6 * R, 0, 0, R * 0.7, throatDark);
  }
  s.anchor('maw', 0, 0, 0);
  s.pop();

  // ---- eyes
  const camL: V3 = [0.87, 0, 0.49];
  UT_EYES.forEach(([li, az, el, r], i) => {
    const { p, n } = on(li, az, el);
    // skip eyes swallowed by the open maw
    if (li === 0 && Math.hypot(p[1] - mc[1], p[2] - mc[2]) < R + 0.22) return;
    const shut = P.eyes <= 0.01 || (blink && (i * 5 + 2) % 9 === frame);
    const c = vadd(p, n, -r * 0.35);
    if (shut) { s.sphere(c[0], c[1], c[2], r * 0.95, utLid); return; }
    const dim = P.eyes < 0.7;
    s.sphere(c[0], c[1], c[2], r, dim ? glimLow : glimLit);
    if (r >= 0.135) { const q = vadd(c, camL, r * 0.9); s.ellipsoid(q[0], q[1], q[2], r * 0.3, r * 0.26, r * 0.85, inkM); }
    else if (!dim) { const q = vadd(c, camL, r * 0.62); s.sphere(q[0], q[1], q[2], r * 0.5, glimHot); }
    if (dim) { const l = vadd(c, [0, 0, 1], r * 0.55); s.sphere(l[0], l[1], l[2], r * 1.02, utLid); }
  });

  // ---- barnacles
  for (const [li, az, el, r] of UT_BARN) {
    const { p, n } = on(li, az, el);
    const a = vadd(p, n, -0.06), b = vadd(p, n, r * 1.0);
    s.cone(a[0], a[1], a[2], b[0], b[1], b[2], r, r * 0.5, boneM);
    const t = vadd(p, n, r * 1.0); s.sphere(t[0], t[1], t[2], r * 0.3, inkSoft);
  }

  // ---- wreckage riding on the mound
  const top = sq; // z scale for attachments
  const sink = 1 - P.sq; // 0 normal … grows as it slumps
  // broken mast (leans to screen-left)
  s.push(mTrans(-0.5 * wd, 0.95 * wd, 2.55 * top), mRotX(-(0.4 + sink * 1.4)), mRotY(-0.12));
  s.cyl(0, 0, -0.5, 0, 0, 2.1, 0.15, mastM);
  s.cone(0.06, 0.03, 2.08, 0.1, 0.02, 2.45, 0.07, 0.01, mastM);
  s.cone(-0.06, -0.05, 2.08, -0.09, -0.07, 2.3, 0.06, 0.01, mastM);
  s.torus(0, 0, 1.45, 0.16, 0.045, ropeM);
  s.cyl(0, -0.95, 1.66, 0, 0.75, 1.54, 0.06, sparM);
  s.box(0.03, -0.4, 1.2, 0.02, 0.46, 0.4, sailM, 0.02, mRotX(-0.05));
  s.box(0.03, -0.7, 0.66, 0.02, 0.15, 0.18, sailM, 0.02, mRotX(0.2));
  s.box(0.03, -0.2, 0.7, 0.02, 0.1, 0.12, sailM, 0.02, mRotX(-0.2));
  s.pop();
  // slab of hull worn on the right shoulder, ribs showing above the planking
  s.push(mTrans(-0.5 * wd, -1.15 * wd, 2.5 * top), mRotZ(0.35), mRotY(-0.3 - sink * 0.8), mRotX(-0.25));
  s.box(0, 0, 0, 0.05, 0.85, 0.58, hullM, 0.02);
  for (const y of [-0.62, -0.05, 0.55]) s.roundCone(-0.1, y, -0.5, -0.02, y + 0.03, 0.82 + 0.12 * Math.cos(y * 3), 0.075, 0.045, ribM);
  s.pop();
  // spar with the ship's lantern (screen-right)
  s.push(mTrans(0.25 * wd, -1.45 * wd, 1.9 * top), mRotX(0.95 + sink * 0.6));
  s.cyl(0, 0, -0.3, 0, 0, 1.75, 0.07, sparM);
  s.torus(0, 0, 1.6, 0.08, 0.03, ropeM);
  s.pop();
  {
    // lantern hangs straight down from the spar tip
    const a = 0.95 + sink * 0.6;
    const tip: V3 = [0.25 * wd, -1.45 * wd - Math.sin(a) * 1.6, 1.9 * top + Math.cos(a) * 1.6];
    const lz = Math.max(0.3, tip[2] - 0.2);
    s.capsule(tip[0], tip[1], tip[2], tip[0], tip[1], lz, 0.02, ironM);
    s.cyl(tip[0], tip[1], lz - 0.02, tip[0], tip[1], lz - 0.1, 0.1, brassM);
    s.cyl(tip[0], tip[1], lz - 0.1, tip[0], tip[1], lz - 0.34, 0.12, P.eyes > 0.01 ? flameLit : inkSoft);
    if (P.eyes > 0.01) s.sphere(tip[0] + 0.08, tip[1], lz - 0.22, 0.07, flameHot);
    s.cyl(tip[0], tip[1], lz - 0.34, tip[0], tip[1], lz - 0.42, 0.13, brassM);
    s.anchor('lantern', tip[0], tip[1], lz - 0.22);
  }
  // loose planks jammed into the crown and flank
  s.box(-0.6 * wd, 0.1 * wd, 3.42 * top, 0.7, 0.17, 0.045, wreckWood, 0.02, mMulRot(mRotZ(0.6), mRotY(-0.45 + sink)));
  s.box(0.5 * wd, 2.35 * wd, 1.2 * top, 0.62, 0.16, 0.045, wreckWet, 0.02, mMulRot(mRotZ(1.9), mRotY(-0.75 + sink * 0.6)));
  s.pop();
}
function mMulRot(a: M34, b: M34): M34 { const o = new Float64Array(12); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 4 + c] = a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c]; return o; }

function mawPose(anim: string, f: number, n: number): MawP {
  const t = f / n;
  switch (anim) {
    case 'atk': {
      const K: MawP[] = [
        mp({ maw: 0.85, glow: 0.2, sq: 0.97, wide: 1.01 }), mp({ maw: 1.05, glow: 0.45, sq: 1.0 }), mp({ maw: 1.22, glow: 0.7, sq: 1.04, wide: 0.99 }),
        mp({ maw: 1.32, glow: 1, sq: 1.07, wide: 0.98, dx: 0.12 }), mp({ maw: 1.3, glow: 1, sq: 1.06, wide: 0.98, dx: 0.16 }), mp({ maw: 0.95, glow: 0.4, sq: 1.0 }),
      ];
      return K[f];
    }
    case 'stun': return mp({ sq: 0.76 + 0.015 * Math.sin(TAU * t), wide: 1.07, maw: 0.3, eyes: 0.5, tilt: 0.04 * Math.sin(TAU * t) });
    case 'hurt': return f === 0 ? mp({ sq: 0.9, wide: 1.05, maw: 0.5, dx: -0.2, tilt: 0.05 }) : mp({ sq: 0.95, wide: 1.02, maw: 0.6, dx: -0.08, tilt: -0.03 });
    case 'die': {
      const K: MawP[] = [
        mp({ sq: 1.08, wide: 0.97, maw: 1.25, glow: 0.6, dx: -0.1 }), mp({ sq: 0.92, wide: 1.04, maw: 1.0, glow: 0.3, eyes: 0.5, tilt: 0.06 }), mp({ sq: 0.74, wide: 1.1, maw: 0.7, eyes: 0.5, tilt: -0.05 }),
        mp({ sq: 0.56, wide: 1.16, maw: 0.5, eyes: 0 }), mp({ sq: 0.44, wide: 1.2, maw: 0.36, eyes: 0 }), mp({ sq: 0.38, wide: 1.22, maw: 0.3, eyes: 0 }),
      ];
      return K[f];
    }
    default: return mp({ breath: Math.sin(TAU * t), maw: 0.7 + 0.05 * Math.sin(TAU * t - 0.8) });
  }
}

reg({
  name: 'ut_maw', dirs: 1, shadow: 2.4,
  anims: { idle: { n: 6, fps: 5, loop: true }, atk: { n: 6, fps: 8, loop: false }, stun: { n: 4, fps: 4, loop: true }, hurt: { n: 2, fps: 10, loop: false }, die: { n: 6, fps: 6, loop: false } },
  opts: { cw: 200, ch: 162, ay: 116 },
  build: (s, anim, f, n) => drawMaw(s, mawPose(anim, f, n), f, anim === 'idle'),
});

// ================================================================ THE UNDERTOW — arm (tentacle that slams toward +x)
const armSkin = mat('bloomDeep', {
  dither: 0.4,
  pat: (lx, ly, lz) => {
    const q = ly / (Math.hypot(lx, ly) + 1e-6);
    if (q < -0.38) return { ramp: RAMP.flesh, bias: q > -0.55 ? -1 : 0 };
    return Math.sin(lz * 21) > 0.75 ? -2 : -1; // leathery rings
  },
});
const armCollar = mat('flesh', { bias: -2 }), pebbleM = mat('stone'), slabM = mat('stoneWarm', { bias: -1 }), holeM = mat('ink', { flat: 0 });
const ARM_LEN = 3.75, ARM_N = 14;
interface ArmP extends Record<string, number> { b0: number; b1: number; curl: number; sway: number; swP: number; lat: number; vis: number; fat: number; len: number; flat: number; hot: number; wig: number }
const ARM_BASE: ArmP = { b0: -0.12, b1: 0.35, curl: 1.9, sway: 0.1, swP: 0, lat: 0, vis: 1, fat: 1, len: 1, flat: 0, hot: 0, wig: 0.22 };
const ap = (o: Partial<ArmP>): ArmP => ({ ...ARM_BASE, ...o } as ArmP);
const armRadius = (u: number) => 0.1 + 0.31 * Math.pow(1 - u, 0.7) + 0.08 * Math.exp(-(((u - 0.86) / 0.09) ** 2)); // muscular, with a club near the tip

function drawArm(s: Scene, P: ArmP, dead = false) {
  const u0 = 1 - P.vis, pts: V3[] = [[0, 0, 0]], rad: number[] = [armRadius(u0) * P.fat];
  const ds = (ARM_LEN * P.len * (1 - u0)) / ARM_N;
  let x = 0, y = 0, z = 0;
  for (let i = 1; i <= ARM_N; i++) {
    const u = u0 + ((1 - u0) * i) / ARM_N, um = u0 + ((1 - u0) * (i - 0.5)) / ARM_N;
    let th = P.b0 + P.b1 * um + P.curl * sstep(0.5, 1, um) * um + P.wig * Math.sin(um * 5.5 - P.swP) * sstep(0, 0.3, um);
    if (P.flat > 0) th = lerp(th, (Math.PI / 2) * sstep(-0.02, 0.17, um) + 0.1 * sstep(0.2, 0.5, um) - 0.5 * sstep(0.88, 1, um), P.flat);
    const la = P.lat * um + P.sway * Math.sin(P.swP + um * 4.5) * sstep(0, 0.4, um);
    const d = vnorm([Math.sin(th), Math.tan(la), Math.cos(th)]);
    x += d[0] * ds; y += d[1] * ds; z = Math.max(z + d[2] * ds, Math.min(armRadius(u) * P.fat * 0.9, i * ds));
    pts.push([x, y, z]); rad.push(armRadius(u) * P.fat);
  }
  const fr = frames(pts, rad, [-1, 0, 0]);
  // burrow: dark hole, torn collar of flesh, pebbles
  s.ellipsoid(0, 0, 0, 0.62, 0.62, 0.03, holeM);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.7, r = 0.54; s.ellipsoid(Math.cos(a) * r, Math.sin(a) * r, 0.03, 0.2, 0.2, 0.09, armCollar); }
  // slabs of seabed heaved up around the hole
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.2 + 0.25 * Math.sin(i * 3.3), r = 0.74 + 0.07 * Math.sin(i * 2.1), q = 0.14 + 0.04 * Math.sin(i * 1.7);
    s.box(Math.cos(a) * r, Math.sin(a) * r, 0.07, q, q * 1.25, 0.05, i % 2 ? pebbleM : slabM, 0.02, mMulRot(mRotZ(a), mRotY(-0.6 - 0.2 * Math.sin(i * 5.1))));
  }
  // skin
  s.group(0.05);
  tube(s, fr, armSkin);
  s.endGroup();
  // suckers (two rows on the underside)
  const suck = dead ? glimDead : P.hot > 0.5 ? glimHot : glimLit;
  for (let i = 1; i < ARM_N; i++) {
    const f = fr[i]; if (f.u < 0.06 || f.p[2] < 0.12) continue;
    for (const sd of [1, -1]) {
      const c = vadd(vadd(f.p, f.d, -f.r * 0.8), f.s, sd * f.r * 0.42);
      s.sphere(c[0], c[1], c[2], (0.035 + 0.13 * f.r) * (1 + 0.25 * P.hot), suck);
    }
  }
  // barnacles on the back
  for (const [i, off, q] of [[1, 0.4, 0.15], [2, -0.55, 0.13], [3, 0.1, 0.09], [4, 0.5, 0.12], [5, -0.4, 0.11], [7, 0.35, 0.1], [8, -0.3, 0.07], [9, 0.1, 0.08]]) {
    const f = fr[i]; if (f.u < u0 + 0.02 || f.p[2] < 0.25 || f.r < 0.12) continue;
    const n = vnorm(vadd(f.d, f.s, off)), a = vadd(f.p, n, f.r * 0.85), b = vadd(f.p, n, f.r + q * 0.9);
    s.cone(a[0], a[1], a[2], b[0], b[1], b[2], q, q * 0.5, boneM);
  }
  const tip = fr[ARM_N].p; s.anchor('tip', tip[0], tip[1], tip[2]);
}

function armPose(anim: string, f: number, n: number): ArmP {
  const t = f / n;
  switch (anim) {
    case 'rise': return [ap({ vis: 0.13, curl: 0.6, b1: 0.2 }), ap({ vis: 0.42, curl: 1.0, b0: 0.1, b1: 0.2 }), ap({ vis: 0.78, curl: 1.3, b0: -0.2, b1: 0.3, len: 1.04 }), ap({ vis: 1, curl: 1.7, b0: -0.18, len: 1.03 })][f];
    case 'atk': return [
      ap({ b0: -0.22, b1: 0.05, curl: 1.0, hot: 0.4 }), ap({ b0: -0.3, b1: -0.1, curl: 0.2, hot: 0.7, len: 1.04 }),
      ap({ b0: -0.36, b1: -0.12, curl: -0.6, hot: 1, len: 1.08, wig: 0.1 }), ap({ b0: -0.4, b1: -0.2, curl: -0.95, hot: 1, len: 1.1, wig: 0.1 }),
      ap({ flat: 1, len: 1.04, fat: 0.96, sway: 0.1, swP: 2, wig: 0, hot: 1 }), ap({ flat: 1, len: 1.0, sway: 0.14, swP: 3, wig: 0, hot: 0.3 }),
      ap({ b0: 0.75, b1: 0.3, curl: 0.4, sway: 0.05 }), ap({ b0: 0.2, b1: 0.4, curl: 1.3 }),
    ][f];
    case 'hit': return f === 0 ? ap({ b0: -0.45, b1: 0.1, curl: 0.6, lat: 0.45, fat: 0.94 }) : ap({ b0: -0.3, b1: 0.25, curl: 1.3, lat: 0.2 });
    case 'die': return [
      ap({ b0: -0.4, b1: -0.3, curl: 0.5, lat: 0.3, fat: 0.95 }), ap({ b0: -0.1, b1: 0.5, curl: 2.6, fat: 0.82, vis: 0.9, lat: -0.2 }),
      ap({ b0: 0.1, b1: 0.6, curl: 3.2, fat: 0.7, vis: 0.68 }), ap({ b0: 0.1, b1: 0.5, curl: 3.0, fat: 0.6, vis: 0.42 }), ap({ b0: 0, b1: 0.4, curl: 2.0, fat: 0.55, vis: 0.16 }),
    ][f];
    default: return ap({ swP: TAU * t, sway: 0.16, b0: -0.12 + 0.07 * Math.sin(TAU * t), curl: 1.9 + 0.25 * Math.cos(TAU * t) });
  }
}

reg({
  name: 'ut_arm', dirs: 8, shadow: 0.6,
  anims: { rise: { n: 4, fps: 10, loop: false }, idle: { n: 6, fps: 6, loop: true }, atk: { n: 8, fps: 12, loop: false }, hit: { n: 2, fps: 10, loop: false }, die: { n: 5, fps: 10, loop: false } },
  opts: { cw: 184, ch: 144, ay: 98 },
  build: (s, anim, f, n, facing) => { s.push(mRotZ(facing)); drawArm(s, armPose(anim, f, n), anim === 'die' && f >= 2); s.pop(); },
});

// ================================================================ PETS
const furM = mat('fur'), furD = mat('fur', { bias: -1 }), furPaleM = mat('furPale');
const petEye = mat('ink', { flat: 0 }), petNose = mat('ink', { flat: 1 }), tongueP = mat('coralPink');

// ---------------------------------------------------------------- otter
function otterHead(s: Scene, mouth = 0, asleep = false) {
  s.group(0.03);
  s.sphere(0.075, 0, 0.05, 0.168, furPaleM);                    // pale face
  s.ellipsoid(-0.005, 0, 0.105, 0.165, 0.172, 0.125, furM);     // brown cap over the crown and nape
  s.ellipsoid(0.19, 0, 0.0, 0.07, 0.09, 0.06, furPaleM);        // muzzle
  s.endGroup();
  for (const sd of [1, -1]) s.sphere(-0.01, sd * 0.14, 0.17, 0.045, furD); // ears
  s.sphere(0.262, 0, 0.005, 0.034, petNose);
  if (!asleep) for (const sd of [1, -1]) s.sphere(0.185, sd * 0.105, 0.115, 0.03, petEye);
  else for (const sd of [1, -1]) s.ellipsoid(0.19, sd * 0.105, 0.105, 0.014, 0.036, 0.012, furD);
  if (mouth > 0.1) s.sphere(0.215, 0, -0.055, 0.03 + 0.02 * mouth, tongueP);
}
interface OtP extends Record<string, number> { x: number; z: number; pitch: number; st: number; fl: number; hl: number; head: number; yaw: number; tUp: number; tSide: number; mouth: number }
const OT_BASE: OtP = { x: 0, z: 0, pitch: 0, st: 1, fl: 0, hl: 0, head: 0.25, yaw: 0, tUp: 0, tSide: 0, mouth: 0 };
const otp = (o: Partial<OtP>): OtP => ({ ...OT_BASE, ...o } as OtP);
function otterWalk(s: Scene, P: OtP) {
  const st = P.st;
  s.push(mTrans(P.x, 0, P.z), mTrans(-0.14, 0, 0.16), mRotY(P.pitch), mTrans(0.14, 0, -0.16));
  s.group(0.06);
  s.ellipsoid(-0.02, 0, 0.175, 0.215 * st, 0.13, 0.118, furM);
  s.ellipsoid(0.1 * st, 0, 0.13, 0.11, 0.105, 0.09, furPaleM);
  s.roundCone(-0.19 * st, 0, 0.16, -0.34 * st, P.tSide * 0.5, 0.1 + P.tUp * 0.5, 0.08, 0.06, furM);
  s.roundCone(-0.34 * st, P.tSide * 0.5, 0.1 + P.tUp * 0.5, -0.46 * st, P.tSide, 0.07 + P.tUp, 0.06, 0.035, furD);
  s.endGroup();
  for (const sd of [1, -1]) {
    // front legs
    let hx = 0.13 * st, a = P.fl * (1 + 0.15 * sd);
    s.capsule(hx, sd * 0.085, 0.13, hx + Math.sin(a) * 0.11, sd * 0.09, 0.13 - Math.cos(a) * 0.105, 0.042, furD);
    // hind legs
    hx = -0.15 * st; a = P.hl * (1 - 0.15 * sd);
    s.capsule(hx, sd * 0.095, 0.13, hx + Math.sin(a) * 0.11, sd * 0.1, 0.13 - Math.cos(a) * 0.105, 0.046, furD);
  }
  s.push(mTrans(0.17 * st, 0, 0.27), mRotZ(P.yaw), mRotY(-P.head));
  otterHead(s, P.mouth);
  s.pop();
  s.pop();
}
function otterSit(s: Scene, f: number) {
  const w = f === 0 ? 0 : 1;
  s.group(0.06);
  s.ellipsoid(-0.01, 0, 0.2, 0.13, 0.135, 0.2, furM);
  s.ellipsoid(0.045, 0, 0.2, 0.1, 0.1, 0.165, furPaleM);
  for (const sd of [1, -1]) s.sphere(-0.02, sd * 0.1, 0.085, 0.095, furM);
  s.roundCone(-0.1, 0, 0.06, -0.24, 0.1, 0.04, 0.075, 0.05, furM);
  s.roundCone(-0.24, 0.1, 0.04, -0.3, 0.24 + 0.04 * w, 0.035, 0.05, 0.03, furM);
  s.endGroup();
  for (const sd of [1, -1]) {
    s.ellipsoid(0.11, sd * 0.09, 0.03, 0.07, 0.04, 0.03, furD);                                  // hind feet
    s.capsule(0.07, sd * 0.1, 0.31, 0.165, sd * 0.03, 0.275 + 0.025 * w, 0.036, furD);           // arms, paws together
  }
  s.push(mTrans(0.015, 0, 0.43 + 0.01 * w), mRotY(-0.35 - 0.12 * w));
  otterHead(s);
  s.pop();
}
function otterSleep(s: Scene, f: number) {
  const b = f === 0 ? 1 : 1.07;
  s.group(0.07);
  s.ellipsoid(-0.02, -0.02, 0.095 * b, 0.2, 0.165, 0.1 * b, furM);
  s.sphere(-0.1, -0.06, 0.11 * b, 0.115, furM);
  s.roundCone(-0.2, 0.04, 0.06, -0.08, 0.2, 0.05, 0.065, 0.05, furM);
  s.roundCone(-0.08, 0.2, 0.05, 0.12, 0.2, 0.04, 0.05, 0.03, furM);
  s.endGroup();
  s.push(mTrans(0.1, 0.02, 0.1), mRotZ(0.75), mRotY(0.1));
  otterHead(s, 0, true);
  s.pop();
}
reg({
  name: 'otter', dirs: 8, shadow: 0.28,
  anims: { idle: { n: 4, fps: 5, loop: true }, move: { n: 6, fps: 14, loop: true }, atk: { n: 4, fps: 14, loop: false }, sit: { n: 2, fps: 3, loop: true }, sleep: { n: 2, fps: 2, loop: true } },
  opts: { cw: 44, ch: 36, ay: 26 },
  build: (s, anim, f, n, facing) => {
    const t = f / n, sw = Math.sin(TAU * t), cw = Math.cos(TAU * t);
    s.push(mRotZ(facing));
    if (anim === 'sit') otterSit(s, f);
    else if (anim === 'sleep') otterSleep(s, f);
    else if (anim === 'move') otterWalk(s, otp({ z: 0.03 + 0.05 * Math.max(0, sw), pitch: -0.22 * cw, st: 1 + 0.12 * sw, fl: 0.9 * cw, hl: -0.9 * cw, head: 0.2 + 0.15 * cw, tUp: 0.06 - 0.06 * cw }));
    else if (anim === 'atk') otterWalk(s, [
      otp({ x: -0.08, z: -0.02, pitch: -0.25, st: 0.9, fl: 0.3, hl: 0.5, head: 0.45, tUp: 0.12 }),
      otp({ x: 0.14, z: 0.14, pitch: -0.1, st: 1.18, fl: 1.2, hl: -1.0, head: 0.1, mouth: 1, tUp: 0.1 }),
      otp({ x: 0.26, z: 0.05, pitch: 0.25, st: 1.12, fl: 0.8, hl: -0.8, head: -0.1, mouth: 0.4, tUp: 0.16 }),
      otp({ x: 0.08, z: 0, pitch: 0.05, fl: 0.2, hl: -0.2, head: 0.25 }),
    ][f]);
    else otterWalk(s, otp({ head: 0.3 + 0.06 * sw, yaw: 0.25 * sw, tSide: 0.12 * cw, tUp: f === 2 ? 0.08 : 0.0, z: 0.004 * sw }));
    s.pop();
  },
});

// ---------------------------------------------------------------- puffin
const pufBlack = mat('ink', { bias: 1 }), pufWhite = mat('feather', { bias: 1 }), pufBeak = mat('coralOrange', { flat: 2 }), pufBeakTip = mat('shellRed', { flat: 2 }), pufFoot = mat('coralOrange'), pufBeakBase = mat('slate', { bias: 1 });
interface PuP extends Record<string, number> { x: number; z: number; pitch: number; roll: number; wing: number; head: number; headX: number; footL: number; footR: number; squat: number; yaw: number }
const PU_BASE: PuP = { x: 0, z: 0, pitch: 0, roll: 0, wing: 0, head: 0, headX: 0, footL: 0, footR: 0, squat: 0, yaw: 0 };
const pup = (o: Partial<PuP>): PuP => ({ ...PU_BASE, ...o } as PuP);
function drawPuffin(s: Scene, P: PuP) {
  const q = P.squat;
  // feet stay on the ground
  if (q < 0.9) for (const sd of [1, -1]) { const fo = sd > 0 ? P.footR : P.footL; s.ellipsoid(0.045 + fo * 0.07 + P.x * 0.5, sd * 0.065, 0.018 + Math.max(0, fo) * 0.02, 0.065, 0.042, 0.018, pufFoot); }
  s.push(mTrans(P.x, 0, P.z - q * 0.06), mRotX(P.roll), mTrans(0, 0, 0.06), mRotY(P.pitch), mTrans(0, 0, -0.06));
  s.group(0.04);
  s.ellipsoid(-0.015, 0, 0.2, 0.125, 0.12, 0.155, pufBlack);
  s.ellipsoid(0.04, 0, 0.185, 0.1, 0.098, 0.13, pufWhite);
  s.roundCone(-0.09, 0, 0.12, -0.19, 0, 0.09, 0.05, 0.015, pufBlack); // tail
  s.endGroup();
  for (const sd of [1, -1]) {
    s.push(mTrans(-0.02, sd * 0.115, 0.3), mRotX(-sd * (0.12 + P.wing)));
    s.ellipsoid(-0.02, 0, -0.1, 0.085, 0.028, 0.115, pufBlack);
    s.pop();
  }
  s.push(mTrans(0.035 + P.headX, 0, 0.385), mRotZ(P.yaw), mRotY(P.head));
  s.group(0.03);
  s.sphere(0, 0, 0.025, 0.105, pufBlack);
  for (const sd of [1, -1]) s.ellipsoid(0.05, sd * 0.055, 0.005, 0.06, 0.055, 0.065, pufWhite);
  s.endGroup();
  s.ellipsoid(0.1, 0, -0.005, 0.03, 0.045, 0.066, pufBeakBase);
  s.ellipsoid(0.15, 0, -0.008, 0.062, 0.04, 0.068, pufBeak);
  s.roundCone(0.19, 0, -0.01, 0.235, 0, -0.045, 0.04, 0.02, pufBeakTip);
  for (const sd of [1, -1]) s.sphere(0.092, sd * 0.07, 0.035, 0.022, petEye);
  s.pop();
  s.pop();
}
reg({
  name: 'puffin', dirs: 8, shadow: 0.22,
  anims: { idle: { n: 4, fps: 5, loop: true }, move: { n: 6, fps: 14, loop: true }, atk: { n: 4, fps: 14, loop: false }, sit: { n: 2, fps: 3, loop: true } },
  opts: { cw: 34, ch: 30, ay: 22 },
  build: (s, anim, f, n, facing) => {
    const t = f / n, sw = Math.sin(TAU * t), cw = Math.cos(TAU * t);
    s.push(mRotZ(facing));
    if (anim === 'move') drawPuffin(s, pup({ roll: 0.24 * sw, z: 0.02 * Math.abs(cw), wing: 0.55 + 0.45 * Math.cos(TAU * 2 * t), footR: sw, footL: -sw, pitch: 0.1, head: -0.08 }));
    else if (anim === 'atk') drawPuffin(s, [
      pup({ pitch: -0.3, head: -0.4, headX: -0.03, wing: 0.5 }), pup({ pitch: 0.22, head: 0.45, headX: 0.07, x: 0.07, wing: 0.7 }),
      pup({ pitch: 0.3, head: 0.75, headX: 0.1, x: 0.1, wing: 0.5 }), pup({ pitch: 0.12, head: 0.0, wing: 0.2 }),
    ][f]);
    else if (anim === 'sit') drawPuffin(s, pup({ squat: 1, z: -0.035 + 0.008 * f, pitch: -0.05, head: f === 0 ? 0 : -0.08, yaw: f === 0 ? 0 : 0.2 }));
    else drawPuffin(s, pup({ z: 0.006 * sw, yaw: f === 1 ? 0.45 : f === 3 ? -0.3 : 0, head: 0.05 * cw, wing: f === 2 ? 0.25 : 0 }));
    s.pop();
  },
});

// ---------------------------------------------------------------- crablet
const crabShell = mat('shellBlue', { spec: 0.8 }), crabLite = mat('shellBlue', { bias: 1, spec: 0.8 }), crabDark = mat('shellBlue', { bias: -2 }), crabBelly = mat('bone', { bias: -1 });
const eyeWhite = mat('feather', { flat: 4 }), crabTip = mat('shellBlue', { bias: 2, spec: 1 });
interface CrP extends Record<string, number> { z: number; tilt: number; legPh: number; legAmp: number; clawR: number; clawL: number; snapR: number; snapL: number; reachR: number; eye: number; tuck: number; roll: number }
const CR_BASE: CrP = { z: 0, tilt: 0, legPh: 0, legAmp: 0, clawR: 0, clawL: 0, snapR: 0.3, snapL: 0.3, reachR: 0, eye: 0, tuck: 0, roll: 0 };
const crp = (o: Partial<CrP>): CrP => ({ ...CR_BASE, ...o } as CrP);
function drawCrablet(s: Scene, P: CrP) {
  const zb = 0.115 + P.z - P.tuck * 0.04;
  // legs (3 per side), feet on the ground
  for (const sd of [1, -1]) for (let i = 0; i < 3; i++) {
    const ph = P.legPh + i * 2.1 + (sd > 0 ? 0 : Math.PI);
    const lift = Math.max(0, Math.sin(ph)) * P.legAmp * 0.05, sx = Math.cos(ph) * P.legAmp * 0.045;
    const bx = 0.01 - i * 0.08, reach = 0.25 - P.tuck * 0.07 - Math.abs(i - 1) * 0.012;
    s.capsule(bx, sd * 0.1, zb - 0.01, bx + sx * 0.4 - 0.01, sd * (reach - 0.04), zb + 0.0, 0.022, crabDark);
    s.capsule(bx + sx * 0.4 - 0.01, sd * (reach - 0.04), zb + 0.0, bx + sx - 0.02, sd * reach, 0.012 + lift, 0.02, crabDark);
  }
  s.push(mTrans(0, 0, zb), mRotY(P.tilt), mRotX(P.roll));
  s.group(0.03);
  s.ellipsoid(-0.01, 0, 0, 0.15, 0.16, 0.095, crabShell);
  s.ellipsoid(0.05, 0, -0.035, 0.1, 0.12, 0.06, crabBelly);
  s.endGroup();
  // big eyes on short stalks
  for (const sd of [1, -1]) {
    const ex = 0.085 + P.eye * 0.012, ey = sd * 0.072 + P.eye * 0.012, ez = 0.145 - P.tuck * 0.03;
    s.capsule(0.06, sd * 0.065, 0.05, ex - 0.015, ey, ez - 0.03, 0.024, crabShell);
    s.sphere(ex, ey, ez, 0.054, eyeWhite);
    s.sphere(ex - 0.036, ey, ez - 0.004, 0.046, crabShell);           // back of the eye
    s.sphere(ex + 0.036, ey + P.eye * 0.012, ez + 0.006, 0.031, petEye);
  }
  // claws: oversized, held up beside the face
  for (const sd of [1, -1]) {
    const up = sd > 0 ? P.clawR : P.clawL, snap = sd > 0 ? P.snapR : P.snapL, reach = sd > 0 ? P.reachR : 0;
    const cx = 0.15 + reach * 0.24, cy = sd * (0.27 - reach * 0.12 - P.tuck * 0.1), cz = 0.01 + up * 0.15 - reach * 0.0 - P.tuck * 0.03;
    s.capsule(0.04, sd * 0.13, -0.02, cx - 0.03, cy, cz - 0.03, 0.03, crabDark);
    s.push(mTrans(cx, cy, cz), mRotZ(-sd * (0.3 + P.tuck * 0.6)), mRotY(-0.45 - up * 0.5 + reach * 0.5 + P.tuck * 0.3));
    s.group(0.025);
    s.ellipsoid(0.02, 0, 0, 0.09, 0.068, 0.078, crabLite);
    s.roundCone(0.07, 0, -0.035, 0.165, 0, -0.03 - snap * 0.02, 0.038, 0.018, crabTip);
    s.endGroup();
    s.push(mTrans(0.05, 0, 0.025), mRotY(-snap * 0.9));
    s.roundCone(0, 0, 0, 0.12, 0, 0.005, 0.04, 0.018, crabTip);
    s.pop();
    s.pop();
  }
  s.pop();
}
reg({
  name: 'crablet', dirs: 8, shadow: 0.25,
  anims: { idle: { n: 4, fps: 6, loop: true }, move: { n: 6, fps: 14, loop: true }, atk: { n: 4, fps: 14, loop: false }, sit: { n: 2, fps: 3, loop: true } },
  opts: { cw: 38, ch: 30, ay: 20 },
  build: (s, anim, f, n, facing) => {
    const t = f / n, sw = Math.sin(TAU * t), cw = Math.cos(TAU * t);
    s.push(mRotZ(facing));
    if (anim === 'move') drawCrablet(s, crp({ legPh: TAU * t, legAmp: 1, z: 0.012 * Math.abs(sw), roll: 0.08 * sw, clawR: 0.2 + 0.1 * sw, clawL: 0.2 - 0.1 * sw }));
    else if (anim === 'atk') drawCrablet(s, [
      crp({ clawR: 0.9, snapR: 0.9, tilt: -0.2, reachR: -0.2, clawL: 0.3 }), crp({ clawR: 0.5, snapR: 1.0, tilt: 0.15, reachR: 0.8, clawL: 0.1 }),
      crp({ clawR: 0.4, snapR: 0.0, tilt: 0.2, reachR: 1.0, clawL: 0.1 }), crp({ clawR: 0.2, snapR: 0.2, tilt: 0.0, reachR: 0.3 }),
    ][f]);
    else if (anim === 'sit') drawCrablet(s, crp({ tuck: 1, clawR: 0.25, clawL: 0.25, snapR: 0.1, snapL: 0.1, eye: f === 0 ? 0 : 1, z: f * 0.004 }));
    else drawCrablet(s, crp({ z: 0.008 * sw, clawR: 0.25 + 0.15 * Math.max(0, sw), clawL: 0.25 + 0.15 * Math.max(0, -sw), snapR: f === 1 ? 0.6 : 0.2, snapL: f === 3 ? 0.6 : 0.2, eye: sw }));
    s.pop();
  },
});

// ================================================================ BLOOM TENDRILS (ground hazard / summon)
const tendrilSkin = mat('bloom', { pat: (_x, _y, lz) => (Math.sin(lz * 40) > 0.6 ? 1 : 0) }), tendrilBase = mat('bloomDeep', { bias: -1 }), tendrilFlesh = mat('flesh', { bias: -1 });
// [azimuth, lean, length, phase]
const TENDRILS: [number, number, number, number][] = [[0.5, 0.2, 1.1, 0], [2.4, 0.28, 0.95, 1.7], [4.0, 0.22, 1.2, 3.1], [5.5, 0.35, 0.8, 4.6]];
function drawTendrils(s: Scene, vis: number, ph: number, writhe: number) {
  // puckered base
  s.group(0.07);
  s.ellipsoid(0, 0, 0.02, 0.26, 0.26, 0.07, tendrilBase);
  for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.4; s.ellipsoid(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.03, 0.09, 0.09, 0.06, i % 2 ? tendrilFlesh : tendrilBase); }
  s.endGroup();
  TENDRILS.forEach(([az, lean, len, p0], k) => {
    const N = 6, u0 = 1 - vis, pts: V3[] = [], rad: number[] = [];
    const bx = Math.cos(az) * 0.09, by = Math.sin(az) * 0.09;
    let x = bx, y = by, z = 0.02; pts.push([x, y, z]); rad.push(0.03 + 0.045 * (1 - u0));
    const ds = (len * (1 - u0)) / N;
    for (let i = 1; i <= N; i++) {
      const u = u0 + ((1 - u0) * i) / N;
      const th = lean + 0.5 * u + writhe * 0.8 * Math.sin(ph + p0 + u * 4.2) * u;   // lean outward from vertical
      const sid = writhe * 0.5 * Math.cos(ph * 1 + p0 * 1.3 + u * 3.4) * u;          // sideways wobble
      const d = vnorm([Math.sin(th) * Math.cos(az) - Math.sin(az) * sid, Math.sin(th) * Math.sin(az) + Math.cos(az) * sid, Math.cos(th)]);
      x += d[0] * ds; y += d[1] * ds; z += d[2] * ds;
      pts.push([x, y, z]); rad.push(0.03 + 0.045 * (1 - u));
    }
    const fr = frames(pts, rad, [-Math.cos(az), -Math.sin(az), 0]);
    s.group(0.03); tube(s, fr, tendrilSkin); s.endGroup();
    const tip = pts[N];
    s.sphere(tip[0], tip[1], tip[2], 0.062, glimHot);
    if (vis > 0.5) { const m = pts[3]; s.sphere(m[0] + Math.cos(az) * 0.03, m[1] + Math.sin(az) * 0.03, m[2], 0.045, glimLit); }
    if (k === 0) s.anchor('tip', tip[0], tip[1], tip[2]);
  });
}
reg({
  name: 'bloom_tendril', dirs: 1, shadow: 0.3,
  anims: { rise: { n: 4, fps: 12, loop: false }, idle: { n: 6, fps: 8, loop: true }, die: { n: 4, fps: 12, loop: false } },
  opts: { cw: 46, ch: 48, ay: 38 },
  build: (s, anim, f, n) => {
    if (anim === 'rise') drawTendrils(s, [0.15, 0.45, 0.8, 1.05][f], f * 0.8, 0.5);
    else if (anim === 'die') drawTendrils(s, [0.85, 0.55, 0.3, 0.1][f], f * 1.1 + 2, 1.4);
    else drawTendrils(s, 1, (TAU * f) / n, 1);
  },
});
