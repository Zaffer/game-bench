// Seabed creatures: scuttler, gull, spitter, eel, jelly, urchin, angler, hullback.
import { Scene, mat, mTrans, mRotX, mRotY, mRotZ } from './sdf';
import { reg, MODELS } from './registry';
import { RAMP } from '../../src/shared/palette';

const D = Math.PI / 180, TAU = Math.PI * 2;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
type V3 = [number, number, number];
const v3lerp = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// ───────────────────────────────────────────────────────────── shared materials
const inkEye = mat('ink', { flat: 0 });

// ═════════════════════════════════════════════════════════════ 1. SCUTTLER
const BONE = RAMP.bone;
const crabShell = mat('shellRed', {
  spec: 0.6, bias: -1.4,
  // pale segmented underside (shows when it is flipped on its back)
  pat: (lx, ly, lz) => (lz < -0.05 ? { ramp: BONE, bias: Math.abs(((lx * 9 + 100.3) % 1) - 0.5) > 0.38 || Math.abs(ly) < 0.02 ? -0.6 : 1 } : 0),
});
const crabLeg = mat('shellRed', { bias: -2.1 });
const crabClaw = mat('shellRed', { spec: 1, bias: 0.5 });
const crabEyeW = mat('bone', { bias: 1 });
const crabBump = mat('shellRed', { bias: 0.4 });
const crabTip = mat('bone', { bias: -0.6 });

interface Claw { x: number; y: number; z: number; yaw: number; pitch: number; open: number }
interface CrabPose {
  x: number; z: number; pitch: number; roll: number;
  cl: Claw; cr: Claw;
  /** foot offset for leg i (0 front..2 back) on side sd (-1 left, +1 right): [dx, dOut, lift] */
  foot: (i: number, sd: number) => V3;
  curl: number;           // 0 = standing legs, 1 = legs curled toward the belly (on its back / dead)
  eye: number;            // eye stalk splay (deg)
}
const claw = (x: number, y: number, z: number, yaw: number, pitch: number, open: number): Claw => ({ x, y, z, yaw, pitch, open });
const clawLerp = (a: Claw, b: Claw, t: number): Claw => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t), yaw: lerp(a.yaw, b.yaw, t), pitch: lerp(a.pitch, b.pitch, t), open: lerp(a.open, b.open, t) });
// claw poses (hand position relative to the body centre; y = outward distance)
const CL_REST = claw(0.33, 0.26, -0.03, -30, 8, 34);
const CL_HIGH = claw(0.16, 0.5, 0.42, 30, 66, 55);
const CL_SNAP = claw(0.62, 0.11, 0.04, -6, 2, 4);
const CL_LIMP = claw(0.28, 0.34, 0.12, 22, 30, 30);

function scuttlerPose(anim: string, f: number, n: number): CrabPose {
  const t = f / n, w = Math.sin(t * TAU), c = Math.cos(t * TAU);
  const p: CrabPose = { x: 0, z: 0.2, pitch: 0, roll: 0, cl: { ...CL_REST }, cr: { ...CL_REST }, foot: () => [0, 0, 0], curl: 0, eye: 0 };
  switch (anim) {
    case 'idle':
      p.z += 0.012 * w;
      p.cl.open = 30 + 14 * w; p.cr.open = 30 - 14 * w;
      p.cl.z += 0.015 * w; p.cr.z -= 0.015 * w;
      p.eye = 6 * c;
      break;
    case 'move': {
      p.z += 0.015 * Math.sin(t * TAU * 2);
      p.roll = 4 * w;
      p.cl.z += 0.03 * w; p.cr.z -= 0.03 * w;
      p.cl.x += 0.02 * c; p.cr.x -= 0.02 * c;
      p.foot = (i, sd) => {
        const ph = t * TAU + ((i + (sd > 0 ? 1 : 0)) % 2) * Math.PI;
        return [0.11 * Math.cos(ph), 0.02 * Math.sin(ph), Math.max(0, Math.sin(ph)) * 0.1];
      };
      break;
    }
    case 'atk': {
      // 0-1 telegraph: claws high and wide; 2-3 snap forward; 4-5 recover
      const K: [number, number, number, number, number][] = [ // [high, snap, bodyX, bodyZ, pitch]
        [0.75, 0, -0.05, 0.02, -10], [1, 0, -0.08, 0.05, -16], [0, 1, 0.16, -0.04, 12], [0, 1.08, 0.2, -0.05, 14], [0, 0.45, 0.08, -0.02, 5], [0, 0.12, 0.02, 0, 1],
      ];
      const k = K[f];
      let cp = clawLerp(CL_REST, CL_HIGH, k[0]);
      cp = clawLerp(cp, CL_SNAP, k[1]);
      if (f === 2) cp.open = 38; // jaws still open as they shoot forward, shut on 3
      p.cl = cp; p.cr = { ...cp };
      p.x = k[2]; p.z += k[3]; p.pitch = k[4];
      p.eye = k[0] * 14;
      break;
    }
    case 'hit': {
      const k = f === 0 ? 1 : 0.45;
      p.x = -0.1 * k; p.pitch = -14 * k; p.z += 0.03 * k;
      p.cl = clawLerp(CL_REST, CL_LIMP, k); p.cr = { ...p.cl };
      p.foot = (i, sd) => [0.03 * k, 0.05 * k, 0];
      p.eye = 16 * k;
      break;
    }
    case 'die': {
      const R = [35, 105, 170, 186, 180][f], Z = [0.34, 0.5, 0.36, 0.2, 0.19][f];
      const k = [0.3, 0.7, 1, 1, 1][f];
      p.roll = R; p.z = Z; p.curl = k;
      p.cl = clawLerp(CL_REST, CL_LIMP, k); p.cr = { ...p.cl };
      if (f >= 3) { p.cl.open = 8; p.cr.open = 8; p.cl.z = 0.0; p.cr.z = 0.0; p.cl.x = 0.26; p.cr.x = 0.26; p.cl.pitch = 0; p.cr.pitch = 0; }
      p.foot = (i, sd) => [0, f === 3 ? 0.06 : 0, f === 3 ? 0.08 : 0];
      p.eye = 20 * k;
      break;
    }
    case 'flip': {
      p.roll = 180 + 7 * w; p.z = 0.19 + 0.01 * Math.abs(w); p.curl = 1;
      p.cl = clawLerp(CL_LIMP, CL_HIGH, 0.3 + 0.25 * w); p.cr = clawLerp(CL_LIMP, CL_HIGH, 0.3 - 0.25 * w);
      p.cl.open = 30 + 20 * c; p.cr.open = 30 - 20 * c;
      p.foot = (i, sd) => {
        const ph = t * TAU + i * 2.1 + (sd > 0 ? 1.3 : 0);
        return [0.07 * Math.cos(ph), 0.1 * Math.sin(ph), 0.07 * Math.sin(ph + 1)];
      };
      p.eye = 14;
      break;
    }
  }
  return p;
}

function drawScuttler(s: Scene, p: CrabPose) {
  s.push(mTrans(p.x, 0, p.z), mRotX(p.roll * D), mRotY(p.pitch * D));
  // carapace
  s.group(0.07);
  s.ellipsoid(-0.02, 0, 0.02, 0.29, 0.4, 0.17, crabShell);
  s.ellipsoid(0.16, 0, 0.0, 0.12, 0.3, 0.1, crabShell);
  s.endGroup();
  // armour studs down the back
  s.sphere(-0.2, 0, 0.14, 0.04, crabBump);
  s.sphere(-0.05, 0, 0.18, 0.035, crabBump);
  // eyes on stalks
  for (const sd of [-1, 1]) {
    const a = (p.eye + 8) * D * sd;
    const ex = 0.27, ey = sd * 0.11 + Math.sin(a) * 0.14, ez = 0.07 + Math.cos(a) * 0.14;
    s.capsule(0.22, sd * 0.11, 0.07, ex, ey, ez, 0.024, crabClaw);
    s.sphere(ex + 0.01, ey, ez + 0.015, 0.05, crabEyeW);
    s.sphere(ex + 0.045, ey + sd * 0.008, ez + 0.022, 0.026, inkEye);
  }
  // legs
  const SPL = [46, 0, -46], HX = [0.1, -0.03, -0.16];
  for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) {
    const a = SPL[i] * D, ox = Math.sin(a), oy = sd * Math.cos(a);
    const hx = HX[i], hy = sd * 0.26, hz = -0.05;
    const fo = p.foot(i, sd);
    // standing foot target
    let fx = hx + ox * 0.36 + fo[0], fy = hy + oy * (0.36 + fo[1]), fz = -p.z + 0.03 + fo[2];
    let kx = hx + ox * 0.26 + fo[0] * 0.3, ky = hy + oy * 0.26, kz = 0.0 + fo[2] * 0.6;
    if (p.curl > 0) {
      // curled: knees out and "down" (toward the sky when flipped), feet folding in over the belly
      const cfx = hx + ox * 0.14 + fo[0], cfy = hy + oy * (0.12 + fo[1]), cfz = -0.3 + fo[2];
      const ckx = hx + ox * 0.26 + fo[0] * 0.4, cky = hy + oy * 0.26, ckz = -0.2 + fo[2] * 0.4;
      fx = lerp(fx, cfx, p.curl); fy = lerp(fy, cfy, p.curl); fz = lerp(fz, cfz, p.curl);
      kx = lerp(kx, ckx, p.curl); ky = lerp(ky, cky, p.curl); kz = lerp(kz, ckz, p.curl);
    }
    s.group(0.03);
    s.capsule(hx, hy, hz, kx, ky, kz, 0.055, crabLeg);
    s.roundCone(kx, ky, kz, fx, fy, fz, 0.055, 0.03, crabLeg);
    s.endGroup();
  }
  // claws
  for (const sd of [-1, 1]) {
    const c = sd < 0 ? p.cl : p.cr;
    const sx = 0.17, sy = sd * 0.27, sz = -0.03;
    const hx = c.x, hy = sd * c.y, hz = c.z;
    const ex = (sx + hx) / 2 - 0.02, ey = (sy + hy) / 2 + sd * 0.1, ez = (sz + hz) / 2 + 0.05;
    s.capsule(sx, sy, sz, ex, ey, ez, 0.05, crabLeg);
    s.capsule(ex, ey, ez, hx, hy, hz, 0.055, crabLeg);
    s.push(mTrans(hx, hy, hz), mRotZ(-sd * c.yaw * D), mRotY(-c.pitch * D), mRotX(sd * 50 * D));
    s.group(0.04);
    s.ellipsoid(0.09, 0, 0, 0.19, 0.125, 0.15, crabClaw);
    s.roundCone(0.18, 0, -0.08, 0.27, 0, -0.078, 0.068, 0.056, crabClaw);
    s.endGroup();
    s.roundCone(0.27, 0, -0.078, 0.4, 0, -0.068, 0.056, 0.032, crabTip);
    s.push(mTrans(0.19, 0, 0.068), mRotY(-c.open * D));
    s.roundCone(0, 0, 0, 0.08, 0, 0, 0.062, 0.054, crabClaw);
    s.roundCone(0.08, 0, 0, 0.2, 0, -0.005, 0.052, 0.032, crabTip);
    s.pop();
    s.pop();
  }
  s.pop();
}

reg({
  name: 'scuttler', dirs: 8, shadow: 0.42,
  anims: {
    idle: { n: 4, fps: 6, loop: true }, move: { n: 6, fps: 14, loop: true }, atk: { n: 6, fps: 14, loop: false },
    hit: { n: 2, fps: 10, loop: false }, die: { n: 5, fps: 10, loop: false }, flip: { n: 4, fps: 8, loop: true },
  },
  opts: { cw: 66, ch: 54, ay: 33 },
  build: (s, anim, f, n, facing) => {
    s.push(mRotZ(facing));
    drawScuttler(s, scuttlerPose(anim, f, n));
    s.pop();
  },
});

// ═════════════════════════════════════════════════════════════ 2. GULL
const gullBody = mat('feather', { bias: 0.2 });
const gullWing = mat('feather', { bias: -1.6 });
const gullTip = mat('slate', { bias: -0.4 });
const gullBeak = mat('coralOrange', { bias: 1.2 });
const gullLeg = mat('coralOrange', { bias: 0.6 });

interface GullPose {
  x: number; z: number; pitch: number; roll: number; yaw: number;
  /** per wing [left, right]: flap (deg up), outer flap (deg rel.), sweep (deg back), outer sweep (deg back) */
  wl: [number, number, number, number]; wr: [number, number, number, number];
  fold: number;       // 1 = wings folded against the body (standing)
  legs: number;       // 1 = legs down to the ground
  head: number;       // head pitch (deg, + = down)
  headYaw: number;
  beak: number;       // beak gape (deg)
}
function gullPose(anim: string, f: number, n: number): GullPose {
  const t = f / n, w = Math.sin(t * TAU);
  const p: GullPose = { x: 0, z: 0.35, pitch: 0, roll: 0, yaw: 0, wl: [0, 0, 8, 10], wr: [0, 0, 8, 10], fold: 0, legs: 0, head: 0, headYaw: 0, beak: 0 };
  switch (anim) {
    case 'fly': {
      const a = 38 * Math.sin(t * TAU), b = 34 * Math.sin(t * TAU - 1.1);
      p.wl = [a, b, 6, 12]; p.wr = [a, b, 6, 12];
      p.z += -0.035 * Math.sin(t * TAU - 0.4);
      p.pitch = -4 + 3 * w;
      break;
    }
    case 'idle':
      p.fold = 1; p.legs = 1; p.pitch = -24; p.z = 0.33; p.head = f === 0 ? 0 : 6; p.headYaw = f === 0 ? 0 : 28;
      break;
    case 'atk': {
      // 0 rear up, wings high (telegraph) · 1-2 dive: wings swept back, beak forward · 3 flare out
      const K = [
        { x: -0.1, z: 0.42, pitch: -28, fl: 58, fo: 20, sw: -6, so: 0, head: 18, beak: 22 },
        { x: 0.12, z: 0.33, pitch: 32, fl: 22, fo: -50, sw: 50, so: 34, head: -22, beak: 26 },
        { x: 0.22, z: 0.27, pitch: 38, fl: 26, fo: -58, sw: 58, so: 38, head: -26, beak: 30 },
        { x: 0.08, z: 0.33, pitch: 6, fl: -18, fo: -12, sw: 6, so: 8, head: 0, beak: 6 },
      ][f];
      p.x = K.x; p.z = K.z; p.pitch = K.pitch; p.head = K.head; p.beak = K.beak;
      p.wl = [K.fl, K.fo, K.sw, K.so]; p.wr = [K.fl, K.fo, K.sw, K.so];
      break;
    }
    case 'hit': {
      const k = f === 0 ? 1 : 0.55;
      p.x = -0.12 * k; p.pitch = -34 * k; p.roll = 24 * k; p.z += 0.03 * k;
      p.wl = [50 * k, 30 * k, -14 * k, 0]; p.wr = [-10 * k, -40 * k, 20 * k, 20];
      p.head = 20 * k; p.beak = 24 * k;
      break;
    }
    case 'die': {
      const K = [
        { z: 0.37, pitch: -40, roll: 50, wl: [60, 40, -10, 0], wr: [-20, -50, 30, 30] },
        { z: 0.34, pitch: -80, roll: 150, wl: [40, -60, 30, 40], wr: [30, 60, 20, 20] },
        { z: 0.2, pitch: -30, roll: 200, wl: [50, 50, 40, 30], wr: [20, -40, 10, 40] },
        { z: 0.09, pitch: 4, roll: 172, wl: [-6, -4, 30, 34], wr: [-4, 8, -24, 12] },
      ][f];
      p.z = K.z; p.pitch = K.pitch; p.roll = K.roll;
      p.wl = K.wl as [number, number, number, number]; p.wr = K.wr as [number, number, number, number];
      p.head = 30; p.beak = f < 3 ? 26 : 12; p.headYaw = f === 3 ? 30 : 0;
      break;
    }
  }
  return p;
}

function drawGull(s: Scene, p: GullPose) {
  s.push(mTrans(p.x, 0, p.z), mRotZ(p.yaw * D), mRotY(p.pitch * D), mRotX(p.roll * D));
  // body + tail
  s.group(0.06);
  s.ellipsoid(0, 0, 0, 0.21, 0.105, 0.1, gullBody);
  s.ellipsoid(0.12, 0, 0.02, 0.1, 0.085, 0.085, gullBody);
  s.endGroup();
  s.box(-0.25, 0, 0.0, 0.08, 0.06, 0.014, gullTip, 0.012, mRotY(-6 * D));
  // head + beak
  s.push(mTrans(0.19, 0, 0.06), mRotZ(p.headYaw * D), mRotY(p.head * D));
  s.sphere(0.04, 0, 0.03, 0.078, gullBody);
  s.roundCone(0.1, 0, 0.03, 0.21, 0, 0.012, 0.03, 0.014, gullBeak);
  if (p.beak > 2) {
    const a = p.beak * D;
    s.roundCone(0.1, 0, 0.015, 0.1 + 0.1 * Math.cos(a), 0, 0.01 - 0.1 * Math.sin(a), 0.02, 0.01, gullBeak);
  }
  for (const sd of [-1, 1]) s.sphere(0.075, sd * 0.058, 0.05, 0.02, inkEye);
  s.pop();
  // wings
  for (const sd of [-1, 1]) {
    const wp = sd < 0 ? p.wl : p.wr;
    if (p.fold > 0.5) {
      // folded: a grey mantle along the flank, dark primaries crossing over the tail
      s.ellipsoid(-0.03, sd * 0.085, 0.035, 0.18, 0.045, 0.075, gullWing, mRotY(-8 * D));
      s.roundCone(-0.16, sd * 0.07, 0.035, -0.34, sd * 0.025, 0.075, 0.04, 0.016, gullTip);
      continue;
    }
    s.push(mTrans(0.04, sd * 0.07, 0.045), mRotZ(-sd * wp[2] * D), mRotX(sd * wp[0] * D));
    s.box(-0.01, sd * 0.15, 0, 0.105, 0.16, 0.016, gullWing, 0.016);
    s.push(mTrans(0, sd * 0.29, 0), mRotX(sd * wp[1] * D), mRotZ(-sd * wp[3] * D));
    s.box(-0.02, sd * 0.1, 0, 0.09, 0.115, 0.015, gullWing, 0.015);
    s.box(-0.035, sd * 0.235, 0, 0.065, 0.07, 0.014, gullTip, 0.014);
    s.roundCone(-0.04, sd * 0.28, 0, -0.06, sd * 0.35, 0, 0.04, 0.014, gullTip);
    s.pop();
    s.pop();
  }
  s.pop();
  // legs (standing only) — planted on the ground below the body
  if (p.legs > 0.5) {
    for (const sd of [-1, 1]) {
      s.capsule(p.x - 0.03, sd * 0.055, p.z - 0.07, p.x - 0.04, sd * 0.055, 0.012, 0.01, gullLeg);
      s.capsule(p.x - 0.04, sd * 0.055, 0.01, p.x + 0.03, sd * 0.055, 0.01, 0.012, gullLeg);
    }
  }
}

reg({
  name: 'gull', dirs: 8, shadow: 0.3,
  anims: {
    fly: { n: 6, fps: 12, loop: true }, idle: { n: 2, fps: 3, loop: true }, atk: { n: 4, fps: 12, loop: false },
    hit: { n: 2, fps: 10, loop: false }, die: { n: 4, fps: 10, loop: false },
  },
  opts: { cw: 42, ch: 46, ay: 31 },
  build: (s, anim, f, n, facing) => {
    s.push(mRotZ(facing));
    drawGull(s, gullPose(anim, f, n));
    s.pop();
  },
});

// ═════════════════════════════════════════════════════════════ 3. SPITTER (anemone turret)
const spitCol = mat('flesh', {
  bias: -0.5,
  // vertical muscle ribs
  pat: (lx, ly) => (Math.abs((((Math.atan2(ly, lx) / TAU) * 14 + 100) % 1) - 0.5) > 0.36 ? -1 : 0),
});
const spitFoot = mat('flesh', { bias: -1.3 });
const spitLip = mat('flesh', { bias: 0.3 });
const spitDisc = mat('coralPink', { bias: -2 });
const spitTentA = mat('coralPink', { bias: -0.3 });
const spitTentB = mat('coralPink', { bias: -1.1 });
const spitTip = mat('coralOrange', { bias: 0.8 });
const glimSpot = mat('glim', { emit: 1, flat: 3 });
const glimHot = mat('glim', { emit: 1, flat: 4 });
const spitMouth = mat('ink', { flat: 1 });

interface SpitPose {
  h: number; r: number; leanX: number; leanY: number; bulge: number;
  /** tentacle i of ring (0 outer, 1 inner) at azimuth a → [o1, o2 (deg from vertical, + = outward), twist (tangential, u), length scale] */
  tent: (i: number, ring: number, a: number) => [number, number, number, number];
  closed: number; glow: number;
}
function spitterPose(anim: string, f: number, n: number): SpitPose {
  const t = f / n;
  const p: SpitPose = { h: 0.46, r: 1, leanX: 0, leanY: 0, bulge: 0, tent: () => [22, 50, 0, 1], closed: 0, glow: 0 };
  const sway = (i: number, ring: number, amp: number): [number, number, number, number] => {
    const ph = t * TAU + i * 1.7 + ring * 2.4;
    return [(ring ? 6 : 24) + amp * Math.sin(ph), (ring ? 18 : 52) + amp * 1.6 * Math.sin(ph - 0.9), 0.05 * Math.sin(ph + 1.3), 1];
  };
  switch (anim) {
    case 'idle':
      p.tent = (i, ring) => sway(i, ring, 9);
      p.h = 0.46 + 0.012 * Math.sin(t * TAU); p.r = 1 - 0.02 * Math.sin(t * TAU);
      break;
    case 'atk': {
      // 0-2 swell, swell more, then squeeze tall with tentacles pinched shut · 3 flower wide open + spit · 4-5 recover
      const K = [
        { h: 0.42, r: 1.12, b: 0.5, o1: 14, o2: 20, len: 0.95, glow: 0 },
        { h: 0.4, r: 1.24, b: 1, o1: 12, o2: 6, len: 0.92, glow: 0.4 },
        { h: 0.33, r: 1.1, b: 0.3, o1: 16, o2: -34, len: 0.8, glow: 0.7 },
        { h: 0.4, r: 1.06, b: 0, o1: 62, o2: 96, len: 1.12, glow: 1 },
        { h: 0.47, r: 0.98, b: 0, o1: 44, o2: 70, len: 1.05, glow: 0.3 },
        { h: 0.46, r: 1, b: 0, o1: 30, o2: 58, len: 1, glow: 0 },
      ][f];
      p.h = K.h; p.r = K.r; p.bulge = K.b; p.glow = K.glow;
      p.tent = (i, ring) => [ring ? K.o1 * 0.4 : K.o1, ring ? K.o2 * 0.4 : K.o2, 0, K.len];
      break;
    }
    case 'closed':
      p.closed = 1; p.h = 0.3 + 0.012 * f; p.r = 1.14 - 0.02 * f;
      break;
    case 'hit': {
      const k = f === 0 ? 1 : 0.5;
      p.leanX = -0.16 * k; p.leanY = -0.16 * k; p.h = 0.46 - 0.08 * k; p.r = 1 + 0.1 * k;
      p.tent = (i, ring, a) => { const side = Math.cos(a - Math.PI * 1.25); return [(ring ? 6 : 24) + 26 * k * side, (ring ? 18 : 52) + 44 * k * side, 0, 1]; };
      break;
    }
    case 'die': {
      const k = [0.2, 0.45, 0.7, 0.9, 1][f];
      p.h = lerp(0.46, 0.1, k); p.r = lerp(1, 1.22, k); p.leanX = 0.1 * k;
      p.tent = (i, ring) => [lerp(ring ? 6 : 24, ring ? 70 : 92, k) + 8 * Math.sin(i * 2.3), lerp(ring ? 18 : 52, ring ? 100 : 112, k), 0.04 * Math.sin(i * 1.9) * k, lerp(1, 0.82, k)];
      break;
    }
  }
  return p;
}
function drawSpitter(s: Scene, p: SpitPose) {
  const r = p.r, tx = p.leanX, ty = p.leanY, h = p.h;
  s.group(0.09);
  s.ellipsoid(0, 0, 0.06, 0.34 * Math.sqrt(r), 0.34 * Math.sqrt(r), 0.08, spitFoot);
  s.roundCone(0, 0, 0.1, tx, ty, h, 0.26 * r, 0.22 * r, spitCol);
  if (p.bulge > 0) s.ellipsoid(tx * 0.5, ty * 0.5, h * 0.55, 0.3 * r, 0.3 * r, 0.17, spitCol);
  s.endGroup();
  // a few bioluminescent spots on the camera-facing flank
  const SP: [number, number, number][] = [[20, 0.5, 0.036], [62, 0.72, 0.03], [78, 0.34, 0.04], [118, 0.6, 0.032]];
  for (const [ad, hz, sr] of SP) {
    const k = hz, rr = lerp(0.26, 0.22, k) * r + (p.bulge > 0 ? 0.04 * p.bulge * Math.sin(k * Math.PI) : 0) - 0.005;
    s.sphere(tx * k + Math.cos(ad * D) * rr, ty * k + Math.sin(ad * D) * rr, lerp(0.1, h, k), sr, glimSpot);
  }
  if (p.closed > 0.5) {
    // retracted: a tight puckered dome with only the tentacle tips peeking out
    s.group(0.06);
    s.ellipsoid(tx, ty, h, 0.25 * r, 0.25 * r, 0.2, spitLip);
    s.torus(tx, ty, h + 0.16, 0.08, 0.05, spitLip);
    s.endGroup();
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; s.sphere(tx + Math.cos(a) * 0.075, ty + Math.sin(a) * 0.075, h + 0.225, 0.042, i & 1 ? spitTip : spitTentA); }
    s.sphere(tx, ty, h + 0.23, 0.04, spitDisc);
    s.anchor('mouth', tx, ty, h + 0.25);
    return;
  }
  s.torus(tx, ty, h, 0.2 * r, 0.07, spitLip);
  s.ellipsoid(tx, ty, h + 0.02, 0.2 * r, 0.2 * r, 0.05, spitDisc);
  if (p.glow > 0.2) s.sphere(tx, ty, h + 0.05, 0.05 + 0.05 * p.glow, p.glow > 0.6 ? glimHot : glimSpot);
  else s.sphere(tx, ty, h + 0.045, 0.05, spitMouth);
  s.anchor('mouth', tx, ty, h + 0.2);
  const ring = (cnt: number, rg: number, R0: number, l1: number, l2: number, r0: number, off: number) => {
    for (let i = 0; i < cnt; i++) {
      const a = (i / cnt) * TAU + off, ca = Math.cos(a), sa = Math.sin(a);
      const [o1, o2, tw, ls] = p.tent(i, rg, a);
      const bx = tx + ca * R0 * r, by = ty + sa * R0 * r, bz = h + 0.03;
      const m1 = l1 * ls, m2 = l2 * ls;
      const mx = bx + ca * Math.sin(o1 * D) * m1 - sa * tw * 0.5, my = by + sa * Math.sin(o1 * D) * m1 + ca * tw * 0.5, mz = Math.max(0.05, bz + Math.cos(o1 * D) * m1);
      const ex = mx + ca * Math.sin(o2 * D) * m2 - sa * tw, ey = my + sa * Math.sin(o2 * D) * m2 + ca * tw, ez = Math.max(0.04, mz + Math.cos(o2 * D) * m2);
      const m = (i + rg) & 1 ? spitTentA : spitTentB;
      s.group(0.03);
      s.roundCone(bx, by, bz, mx, my, mz, r0, r0 * 0.8, m);
      s.roundCone(mx, my, mz, ex, ey, ez, r0 * 0.8, r0 * 0.6, m);
      s.endGroup();
      s.sphere(ex, ey, ez, r0 * 0.75, spitTip);
    }
  };
  ring(5, 1, 0.09, 0.17, 0.17, 0.05, 0.5);
  ring(10, 0, 0.2, 0.2, 0.2, 0.055, 0);
}
reg({
  name: 'spitter', dirs: 1, shadow: 0.4,
  anims: {
    idle: { n: 6, fps: 6, loop: true }, atk: { n: 6, fps: 12, loop: false }, closed: { n: 2, fps: 4, loop: true },
    hit: { n: 2, fps: 10, loop: false }, die: { n: 5, fps: 10, loop: false },
  },
  opts: { cw: 42, ch: 42, ay: 29 },
  build: (s, anim, f, n) => drawSpitter(s, spitterPose(anim, f, n)),
});

// ═════════════════════════════════════════════════════════════ 5. JELLY (drifter)
const FLESH = RAMP.flesh;
const jellyPat = (lx: number, ly: number, lz: number) => {
  // four-lobed "organs" showing through the top of the bell + a pale band near the rim
  const rr = Math.hypot(lx, ly), a = Math.atan2(ly, lx);
  if (lz > 0 && rr < 0.25 * (0.5 + 0.5 * Math.abs(Math.cos(2 * a))) && rr > 0.05) return { ramp: FLESH, bias: 0.4 };
  return 0;
};
const jellyBell = mat('bloom', { dither: 0.9, bias: 0.3, spec: 0.8, pat: jellyPat });
const jellyBellHot = mat('bloom', { dither: 0.9, bias: 1.4, spec: 1.2, pat: jellyPat });
const jellyBellGlow = mat('glim', { emit: 1, flat: 3, pat: (lx, ly, lz) => (lz > 0 && Math.hypot(lx, ly) < 0.22 ? 1 : 0) });
const jellyIn = mat('bloom', { bias: -1.2 });
const jellyRim = mat('glim', { emit: 1, flat: 3 });
const jellyArm = mat('bloom', { bias: 1.2 });
const jellyThread = mat('glim', { emit: 1, flat: 2 });
const jellyDrop = mat('bloom', { bias: 1, spec: 1 });

interface JellyPose { z: number; R: number; H: number; tilt: number; lag: number; swing: number; lvl: number; spot: number; burst: number; t: number }
function jellyPose(anim: string, f: number, n: number): JellyPose {
  const t = f / n;
  const p: JellyPose = { z: 0.95, R: 0.45, H: 0.3, tilt: 0, lag: 0, swing: 0, lvl: 0, spot: 0.04, burst: 0, t };
  switch (anim) {
    case 'idle': {
      const c = Math.sin(t * TAU), c2 = Math.sin(t * TAU - 1.2);
      p.R = 0.44 - 0.055 * c; p.H = 0.3 + 0.05 * c; p.z = 0.95 + 0.035 * c2; p.lag = 0.5 + 0.5 * c2;
      break;
    }
    case 'atk': {
      const k = [0.25, 0.55, 0.85, 1][f];
      p.R = 0.45 * (1 + 0.3 * k); p.H = 0.3 * (1 + 0.5 * k); p.z = 0.95 + 0.04 * k; p.lvl = f < 1 ? 0 : f < 3 ? 1 : 2; p.spot = 0.04 + 0.035 * k;
      p.swing = (f & 1 ? 1 : -1) * 0.04 * k;
      break;
    }
    case 'hit': {
      const k = f === 0 ? 1 : 0.5;
      p.R = 0.45 + 0.07 * k; p.H = 0.3 - 0.09 * k; p.tilt = -24 * k; p.swing = 0.14 * k; p.z = 0.95 - 0.03 * k;
      break;
    }
    case 'die':
      p.burst = f + 1; p.lvl = 2;
      break;
  }
  return p;
}
function drawJelly(s: Scene, p: JellyPose) {
  if (p.burst > 0) {
    // burst: a ring of droplets flying out and falling; last frame = splats on the ground
    const k = p.burst;                              // 1..4
    const rad = [0.3, 0.52, 0.68, 0.74][k - 1], zc = [0.98, 0.82, 0.42, 0.04][k - 1], sz = [0.13, 0.1, 0.075, 0.07][k - 1];
    if (k === 1) {
      s.group(0.08);
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.4; s.ellipsoid(Math.cos(a) * 0.24, Math.sin(a) * 0.24, 0.98, 0.2, 0.2, 0.15, jellyBellGlow); }
      s.endGroup();
    }
    for (let i = 0; i < 11; i++) {
      const a = i / 11 * TAU + 0.2 + i * 0.37, rr = rad * (0.55 + 0.45 * ((i * 7) % 5) / 4), zz = k === 4 ? 0.035 : Math.max(0.05, zc + 0.16 * Math.sin(i * 2.1) + (k === 2 ? 0.1 : 0));
      const sr = sz * (0.6 + 0.4 * ((i * 3) % 4) / 3);
      const m = k <= 2 ? (i % 3 === 0 ? jellyRim : jellyBellHot) : i % 4 === 0 ? jellyRim : jellyDrop;
      if (k === 4) s.ellipsoid(Math.cos(a) * rr, Math.sin(a) * rr, zz, sr * 1.5, sr * 1.5, 0.03, m);
      else s.sphere(Math.cos(a) * rr, Math.sin(a) * rr, zz, sr, m);
    }
    if (k >= 3) for (let i = 0; i < 3; i++) { const a = i * 2.3 + 0.5; s.capsule(Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0.03, Math.cos(a) * 0.3, Math.sin(a) * 0.3, k === 3 ? 0.14 : 0.03, 0.02, jellyThread); }
    return;
  }
  const bell = p.lvl === 0 ? jellyBell : p.lvl === 1 ? jellyBellHot : jellyBellGlow;
  const cut = 0.1;                                  // the bell is cut flat this far below its centre
  const rimR = p.R * Math.sqrt(1 - (cut / p.H) * (cut / p.H));
  s.push(mTrans(0, 0, p.z), mRotY(p.tilt * D));
  s.group(0.02);
  s.ellipsoid(0, 0, 0, p.R, p.R, p.H, bell);
  s.carveBox(0, 0, -cut - 0.5, 1, 1, 0.5, jellyIn);
  s.endGroup();
  s.torus(0, 0, -cut + 0.01, rimR - 0.012, 0.035, jellyRim);
  // glow spots around the crown
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * TAU + 0.5, el = 0.62;
    s.sphere(Math.cos(a) * p.R * el, Math.sin(a) * p.R * el, p.H * Math.sqrt(1 - el * el) - 0.005, p.spot, p.lvl === 2 ? glimHot : jellyRim);
  }
  // frilly oral arms
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * TAU + 0.9, sw = p.swing + 0.03 * Math.sin(p.t * TAU + i * 2);
    const len = 0.36 - 0.08 * p.lag;
    s.group(0.04);
    s.roundCone(Math.cos(a) * 0.08, Math.sin(a) * 0.08, -cut, Math.cos(a) * 0.13 - sw, Math.sin(a) * 0.13 + sw, -cut - len * 0.55, 0.07, 0.055, jellyArm);
    s.roundCone(Math.cos(a) * 0.13 - sw, Math.sin(a) * 0.13 + sw, -cut - len * 0.55, Math.cos(a) * 0.1 - sw * 2.2, Math.sin(a) * 0.1 + sw * 2.2, -cut - len, 0.055, 0.03, jellyArm);
    s.endGroup();
  }
  s.pop();
  // trailing threads (world space so they hang straight even when the bell tilts)
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * TAU + 0.2, ca = Math.cos(a), sa = Math.sin(a);
    const top = p.z - cut, bot = 0.25 + 0.06 * ((i * 5) % 3) + 0.1 * (1 - p.lag) * 0.6;
    const r0 = rimR * 0.92, r1 = rimR * (0.74 + 0.16 * p.lag), r2 = rimR * (0.56 + 0.2 * p.lag);
    const wv = 0.035 * Math.sin(p.t * TAU + i * 1.9), sw = p.swing;
    const x0 = ca * r0, y0 = sa * r0, x1 = ca * r1 - sw + wv, y1 = sa * r1 + sw - wv, z1 = lerp(top, bot, 0.5);
    const x2 = ca * r2 - sw * 2.2 - wv, y2 = sa * r2 + sw * 2.2 + wv;
    s.capsule(x0, y0, top, x1, y1, z1, 0.016, jellyThread);
    s.capsule(x1, y1, z1, x2, y2, bot, 0.016, jellyThread);
    s.sphere(x2, y2, bot, 0.028, i % 2 ? jellyRim : jellyThread);
  }
}
reg({
  name: 'jelly', dirs: 1, shadow: 0.35,
  anims: {
    idle: { n: 6, fps: 8, loop: true }, atk: { n: 4, fps: 8, loop: false }, hit: { n: 2, fps: 10, loop: false }, die: { n: 4, fps: 12, loop: false },
  },
  opts: { cw: 48, ch: 50, ay: 37 },
  build: (s, anim, f, n) => drawJelly(s, jellyPose(anim, f, n)),
});

// ═════════════════════════════════════════════════════════════ 6. URCHIN
const PURPLE = RAMP.coralPurple;
const urchCore = mat('bloomDeep', { spec: 1, bias: -0.3 });
const urchSpike = mat('ink', { bias: 1.2, pat: (lx, ly, lz) => (lz > 0.19 ? { ramp: PURPLE, bias: lz > 0.3 ? 0.2 : -1.2 } : 0) });
const urchSpikeHot = mat('ink', { bias: 1.2, pat: (lx, ly, lz) => (lz > 0.15 ? { ramp: PURPLE, bias: lz > 0.26 ? 1.6 : -0.2 } : 0) });
const URCH_RINGS: [number, number, number][] = [[0, 1, 0], [38, 8, 0], [72, 8, 22.5], [104, 8, 0], [138, 8, 22.5], [180, 1, 0]]; // [angle from roll axis, count, phase]

interface UrchPose { z: number; len: number; spin: number; jit: number; squash: number; droop: number; hot: boolean; t: number; seed: number }
function urchinPose(anim: string, f: number, n: number): UrchPose {
  const t = f / n;
  const p: UrchPose = { z: 0.42, len: 0.6, spin: 0, jit: 0, squash: 1, droop: 0, hot: false, t, seed: 0 };
  switch (anim) {
    case 'idle': p.jit = 5; p.len = 0.6 + 0.02 * Math.sin(t * TAU); p.squash = 1 + 0.03 * Math.sin(t * TAU); break;
    case 'roll': p.spin = t * 45; p.z = 0.42 + 0.025 * Math.abs(Math.sin(t * TAU)); break;
    case 'atk': p.len = [0.47, 0.7, 0.66, 0.78][f]; p.squash = [0.86, 1.06, 1, 1.1][f]; p.hot = f >= 1; p.seed = f * 1.7; p.jit = f === 2 ? 9 : f === 3 ? 4 : 0; break;
    case 'hit': p.len = f === 0 ? 0.48 : 0.55; p.squash = f === 0 ? 0.8 : 0.92; p.jit = 10; p.seed = 3 + f; break;
    case 'die': p.droop = [0.3, 0.6, 0.85, 1][f]; p.jit = 8; p.seed = 5; break;
  }
  return p;
}
function drawUrchin(s: Scene, p: UrchPose) {
  const q = Math.SQRT1_2, dr = p.droop;
  const cz = lerp(p.z, 0.13, dr), cr = 0.32 * lerp(1, 0.86, dr);
  s.ellipsoid(0, 0, cz - cr * (1 - p.squash) * 0.5, cr * (2 - p.squash) ** 0.5, cr * (2 - p.squash) ** 0.5, cr * p.squash * lerp(1, 0.42, dr), urchCore);
  let idx = 0;
  for (const [th, cnt, ph] of URCH_RINGS) for (let i = 0; i < cnt; i++, idx++) {
    const j1 = Math.sin(p.t * TAU + idx * 2.4 + p.seed * idx) * p.jit, j2 = Math.cos(p.t * TAU + idx * 1.3 + p.seed * idx * 0.7) * p.jit;
    const T = (th + j1) * D, F = (ph + (i / cnt) * 360 + p.spin + j2) * D;
    // axis A = (q,q,0) toward the camera, U = up, V = (q,-q,0)
    const cu = Math.sin(T) * Math.cos(F), cv = Math.sin(T) * Math.sin(F), ca = Math.cos(T);
    let dx = ca * q + cv * q, dy = ca * q - cv * q, dz = cu;
    let L = p.len;
    if (dr > 0) {
      if ((idx * 7) % 10 < dr * 7) continue;        // spines drop off as it dies
      dz -= dr * 1.6; const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l; L = lerp(p.len, 0.5, dr);
    }
    // keep tips out of the ground
    const r0 = cr * 0.8;
    if (cz + dz * L < 0.015) { if (dz * r0 + cz < 0.03) continue; L = (0.015 - cz) / dz; }
    if (L < r0 + 0.06) continue;
    s.roundCone(dx * r0, dy * r0, cz + dz * r0, dx * L, dy * L, cz + dz * L, 0.05, 0.012, p.hot ? urchSpikeHot : urchSpike);
  }
  if (dr >= 0.6) {
    // shed spines lying on the sand
    for (let i = 0; i < 5; i++) { const a = i * 1.31 + 0.4, r1 = 0.3 + 0.05 * (i % 3), b = a + 0.9; s.roundCone(Math.cos(a) * r1, Math.sin(a) * r1, 0.03, Math.cos(a) * r1 + Math.cos(b) * 0.26, Math.sin(a) * r1 + Math.sin(b) * 0.26, 0.025, 0.04, 0.012, urchSpike); }
  }
}
reg({
  name: 'urchin', dirs: 1, shadow: 0.4,
  anims: {
    idle: { n: 4, fps: 5, loop: true }, roll: { n: 4, fps: 14, loop: true }, atk: { n: 4, fps: 10, loop: false },
    hit: { n: 2, fps: 10, loop: false }, die: { n: 4, fps: 10, loop: false },
  },
  opts: { cw: 44, ch: 42, ay: 31 },
  build: (s, anim, f, n) => drawUrchin(s, urchinPose(anim, f, n)),
});

// ═════════════════════════════════════════════════════════════ 4. EEL (lash-eel)
const PALE = RAMP.furPale;
const eelSpots = (lx: number, lz: number) => (Math.sin(lz * 30 + 1) * Math.sin(lx * 44) > 0.35 ? 1.2 : 0);
const eelSkin = mat('eel', { spec: 0.7, bias: -0.9, pat: (lx, ly, lz) => (ly < -0.025 ? { ramp: PALE, bias: 1.4 } : eelSpots(lx, lz)) });
const eelSkinUp = mat('eel', { spec: 0.7, bias: -0.9, pat: (lx, ly) => (ly > -0.01 ? { ramp: PALE, bias: 0.6 } : 0) }); // belly-up (dead)
const eelHead = mat('eel', { spec: 0.7, bias: -0.5 });
const eelJaw = mat('furPale', { bias: 0.4 });
const eelFin = mat('seagrass', { bias: 1.6 });
const eelMouth = mat('flesh', { bias: 0.4 });
const eelEye = mat('flame', { emit: 1, flat: 3 });
const eelTooth = mat('bone', { flat: 4 });

const EEL_N = 12;
function catmull(P: V3[], s: number): V3 {
  const i = Math.min(P.length - 2, Math.max(0, Math.floor(s))), t = s - i;
  const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
  const o: V3 = [0, 0, 0];
  for (let k = 0; k < 3; k++) o[k] = 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t);
  return o;
}
const eelRad = (u: number) => { const k = Math.min(1, u / 0.5), e = k * k * (3 - 2 * k); return lerp(0.03, 0.1, e) * (u > 0.82 ? lerp(1, 0.9, (u - 0.82) / 0.18) : 1); };
const ctlLerp = (A: V3[], B: V3[], t: number) => A.map((a, i) => v3lerp(a, B[i], t));
// control polylines, tail → neck (10 points each). The head is drawn beyond the last point.
function eelCoil(neck: V3[]): V3[] {
  const P: V3[] = [];
  const G: [number, number][] = [[0.02, -0.44], [-0.22, -0.37], [-0.37, -0.16], [-0.35, 0.09], [-0.19, 0.25], [0.0, 0.2]];
  for (let j = 0; j < 6; j++) P.push([G[j][0], G[j][1], 0.04 + 0.014 * j]);
  return P.concat(neck);
}
const EEL_IDLE = eelCoil([[0.08, 0.05, 0.3], [0.1, 0, 0.62], [0.26, 0, 0.86], [0.46, 0, 0.86]]);
const EEL_REAR = eelCoil([[0.02, 0.05, 0.34], [-0.16, 0, 0.68], [-0.08, 0, 1.0], [0.12, 0, 1.04]]);
const EEL_FLINCH = eelCoil([[0.02, 0.05, 0.28], [-0.16, 0.06, 0.5], [-0.3, 0.12, 0.74], [-0.28, 0.16, 0.98]]);
const EEL_LUNGE: V3[] = [[-0.8, -0.12, 0.04], [-0.62, 0.02, 0.05], [-0.42, 0.1, 0.07], [-0.2, 0.04, 0.09], [0.02, -0.05, 0.11], [0.26, -0.02, 0.15], [0.52, 0.02, 0.21], [0.8, 0, 0.27], [1.06, 0, 0.3], [1.3, 0, 0.28]];
const EEL_ARCH: V3[] = [[-0.7, -0.2, 0.04], [-0.5, 0.0, 0.05], [-0.3, 0.14, 0.08], [-0.1, 0.1, 0.2], [0.02, 0, 0.45], [0.1, -0.08, 0.72], [0.26, -0.1, 0.86], [0.44, 0, 0.74], [0.52, 0.1, 0.5], [0.5, 0.2, 0.3]];
const EEL_DEAD: V3[] = Array.from({ length: 10 }, (_, j) => [-0.95 + j * 0.2, 0.2 * Math.sin(j * 0.85 + 0.4), 0.11] as V3);

interface EelPose { ctl: V3[] | null; t: number; jaw: number; sway: number; bellyUp: boolean; headDrop: number }
function eelPose(anim: string, f: number, n: number): EelPose {
  const t = f / n;
  const p: EelPose = { ctl: EEL_IDLE, t, jaw: 8, sway: 0, bellyUp: false, headDrop: 0 };
  switch (anim) {
    case 'idle': p.sway = 1; p.jaw = 22 + 8 * Math.sin(t * TAU); break;
    case 'move': p.ctl = null; p.jaw = 6; break;
    case 'atk':
      p.ctl = [ctlLerp(EEL_IDLE, EEL_REAR, 0.65), EEL_REAR, ctlLerp(EEL_REAR, EEL_LUNGE, 0.93), EEL_LUNGE, ctlLerp(EEL_LUNGE, EEL_IDLE, 0.55), ctlLerp(EEL_LUNGE, EEL_IDLE, 0.9)][f];
      p.jaw = [24, 40, 58, 14, 10, 8][f]; p.headDrop = [-10, -24, 0, 8, 0, 0][f];
      break;
    case 'hit': p.ctl = ctlLerp(EEL_IDLE, EEL_FLINCH, f === 0 ? 1 : 0.5); p.jaw = f === 0 ? 40 : 22; p.headDrop = -20; break;
    case 'die':
      p.ctl = [EEL_FLINCH, ctlLerp(EEL_FLINCH, EEL_ARCH, 0.9), ctlLerp(EEL_ARCH, EEL_DEAD, 0.55), ctlLerp(EEL_ARCH, EEL_DEAD, 0.92), EEL_DEAD][f];
      p.jaw = [44, 50, 40, 30, 26][f]; p.bellyUp = f >= 3;
      break;
  }
  return p;
}
function drawEel(s: Scene, p: EelPose) {
  // sample the centreline
  const P: V3[] = [];
  for (let i = 0; i <= EEL_N; i++) {
    const u = i / EEL_N;
    if (!p.ctl) {
      // slither: travelling S-wave, flat on the sand
      const A = 0.3 * (1 - 0.6 * u);
      P.push([-0.98 + 1.86 * u, A * Math.sin(TAU * (1.4 * u - p.t)), eelRad(u) * 0.95]);
    } else {
      const q = catmull(p.ctl, u * (p.ctl.length - 1));
      if (p.sway) { const k = Math.max(0, (q[2] - 0.2) / 0.65); q[1] += 0.11 * k * Math.sin(p.t * TAU); q[0] += 0.05 * k * Math.cos(p.t * TAU); }
      q[2] = Math.max(q[2], eelRad(u) * 0.95);
      P.push(q);
    }
  }
  const skin = p.bellyUp ? eelSkinUp : eelSkin;
  s.group(0.05);
  for (let i = 0; i < EEL_N; i++) {
    const a = P[i], b = P[i + 1];
    s.roundCone(a[0], a[1], a[2], b[0], b[1], b[2], eelRad(i / EEL_N), eelRad((i + 1) / EEL_N), skin);
  }
  s.endGroup();
  // dorsal fin crest (parallel-transported "up" so it follows the reared neck)
  let up: V3 = [0, 0, 1];
  const ridge: V3[] = [];
  for (let i = 0; i <= EEL_N; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(EEL_N, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    const d = up[0] * tx + up[1] * ty + up[2] * tz;
    let ux = up[0] - d * tx, uy = up[1] - d * ty, uz = up[2] - d * tz; const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    up = [ux, uy, uz];
    const h = eelRad(i / EEL_N) + 0.012 + 0.03 * Math.sin(Math.min(1, i / EEL_N) * Math.PI * 0.85);
    ridge.push([P[i][0] + ux * h, P[i][1] + uy * h, P[i][2] + uz * h]);
  }
  if (!p.bellyUp) for (let i = 1; i < EEL_N; i++) s.capsule(ridge[i][0], ridge[i][1], ridge[i][2], ridge[i + 1][0], ridge[i + 1][1], ridge[i + 1][2], 0.016, eelFin);
  // head
  const a = P[EEL_N - 1], b = P[EEL_N];
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const yaw = Math.atan2(dy, dx), pitch = Math.atan2(dz, Math.hypot(dx, dy));
  s.push(mTrans(b[0], b[1], b[2]), mRotZ(yaw), mRotY(-pitch + p.headDrop * D), mRotX(p.bellyUp ? 150 * D : 0));
  const ju = p.jaw * 0.3 * D, jl = p.jaw * 0.7 * D;
  s.group(0.05);
  s.ellipsoid(0.07, 0, 0.02, 0.17, 0.135, 0.12, eelHead);
  s.roundCone(0.12, 0, 0.04, 0.12 + 0.22 * Math.cos(ju), 0, 0.04 + 0.22 * Math.sin(ju), 0.095, 0.055, eelHead);
  s.endGroup();
  s.roundCone(0.06, 0, -0.05, 0.08 + 0.24 * Math.cos(jl), 0, -0.05 - 0.24 * Math.sin(jl), 0.085, 0.05, eelJaw);
  if (p.jaw > 18) {
    s.sphere(0.14, 0, -0.005, 0.075, eelMouth);
    // fangs
    for (const sd of [-1, 1]) s.cone(0.12 + 0.21 * Math.cos(ju), sd * 0.035, 0.0 + 0.21 * Math.sin(ju), 0.12 + 0.21 * Math.cos(ju), sd * 0.035, -0.08 + 0.21 * Math.sin(ju), 0.02, 0.004, eelTooth);
  }
  for (const sd of [-1, 1]) s.sphere(0.16, sd * 0.095, 0.09, 0.032, eelEye);
  s.anchor('mouth', 0.33, 0, 0);
  s.pop();
}
reg({
  name: 'eel', dirs: 8, shadow: 0.4,
  anims: {
    idle: { n: 4, fps: 5, loop: true }, move: { n: 6, fps: 12, loop: true }, atk: { n: 6, fps: 14, loop: false },
    hit: { n: 2, fps: 10, loop: false }, die: { n: 5, fps: 10, loop: false },
  },
  opts: { cw: 88, ch: 60, ay: 38 },
  build: (s, anim, f, n, facing) => {
    s.push(mRotZ(facing));
    drawEel(s, eelPose(anim, f, n));
    s.pop();
  },
});

// ═════════════════════════════════════════════════════════════ 7. ANGLER
const angBody = mat('bloomDeep', { spec: 0.8, bias: -1.5, dither: 0.5 });
const angBelly = mat('bloomDeep', { bias: 0.2 });
const angFin = mat('ink', { bias: 1.2 });
const angJaw = mat('bloomDeep', { bias: -0.3 });
const angMouth = mat('shellRed', { bias: -2 });
const angTooth = mat('bone', { bias: 0.6 });
const angEye = mat('bone', { emit: 1, flat: 4 });
const angStalk = mat('bloomDeep', { bias: 0.6 });
const lureGlow = mat('flame', { emit: 1, flat: 3 });
const lureCore = mat('flame', { emit: 1, flat: 4 });
const lureHalo = mat('flame', { emit: 1, flat: 2 });
const lureDead = mat('rust', { bias: -0.5 });

interface AngPose {
  x: number; z: number; pitch: number; roll: number; yaw: number;
  jaw: number; finL: number; finR: number; tail: number;
  lureX: number; lureZ: number; lureY: number; squash: number; dead: boolean; hide: number;
}
function anglerPose(anim: string, f: number, n: number): AngPose {
  const t = f / n, w = Math.sin(t * TAU), c = Math.cos(t * TAU);
  const p: AngPose = { x: 0, z: 0, pitch: 0, roll: 0, yaw: 0, jaw: 6, finL: 0, finR: 0, tail: 0, lureX: 0, lureZ: 0, lureY: 0, squash: 1, dead: false, hide: 0 };
  switch (anim) {
    case 'idle': p.squash = 1 + 0.025 * w; p.jaw = 8 + 5 * w; p.lureZ = 0.03 * c; p.lureY = 0.04 * w; p.tail = 10 * w; break;
    case 'move':
      p.roll = 7 * w; p.yaw = 5 * c; p.z = 0.03 * Math.abs(c); p.finL = 0.13 * w; p.finR = -0.13 * w; p.tail = -16 * c; p.jaw = 8 + 3 * c;
      p.lureY = -0.07 * w; p.lureZ = -0.03 * Math.abs(w);
      break;
    case 'atk': {
      // 0-1 gape (rear back, jaw dropping wide) · 2-3 lunging bite · 4-5 recover
      const K = [
        { x: -0.08, z: 0.03, pitch: -10, jaw: 34, lx: -0.08, lz: 0.05 },
        { x: -0.16, z: 0.06, pitch: -18, jaw: 54, lx: -0.14, lz: 0.08 },
        { x: 0.3, z: 0.02, pitch: 6, jaw: 40, lx: -0.1, lz: -0.02 },
        { x: 0.46, z: 0, pitch: 10, jaw: -4, lx: 0.08, lz: -0.08 },
        { x: 0.26, z: 0, pitch: 4, jaw: 4, lx: 0.04, lz: -0.02 },
        { x: 0.08, z: 0, pitch: 0, jaw: 8, lx: 0, lz: 0 },
      ][f];
      p.x = K.x; p.z = K.z; p.pitch = K.pitch; p.jaw = K.jaw; p.lureX = K.lx; p.lureZ = K.lz;
      p.finL = K.x * 0.3; p.finR = K.x * 0.3;
      break;
    }
    case 'hit': {
      const k = f === 0 ? 1 : 0.5;
      p.x = -0.14 * k; p.pitch = -12 * k; p.roll = 8 * k; p.jaw = 26 * k; p.squash = 1 - 0.1 * k; p.lureX = -0.2 * k; p.lureZ = -0.04 * k;
      break;
    }
    case 'die': {
      const k = [0.25, 0.55, 0.85, 1, 1][f];
      p.roll = 86 * k; p.pitch = -6 * Math.sin(k * Math.PI); p.z = 0.1 * Math.sin(k * Math.PI) - 0.04 * k; p.jaw = [30, 44, 50, 40, 34][f];
      p.lureX = 0.08 * k; p.lureZ = -0.3 * k; p.dead = f >= 3; p.squash = f === 3 ? 0.94 : 1; p.tail = [10, -14, 8, 0, 0][f];
      break;
    }
    case 'hide': p.hide = 1; p.lureZ = f === 0 ? 0 : 0.035; p.lureY = f === 0 ? -0.015 : 0.02; break;
  }
  return p;
}
function drawLureBulb(s: Scene, x: number, y: number, z: number, dead: boolean) {
  s.anchor('lure', x, y, z);
  if (dead) { s.sphere(x, y, z, 0.075, lureDead); return; }
  s.sphere(x, y, z, 0.115, lureHalo);
  s.sphere(x + 0.03, y + 0.03, z + 0.025, 0.09, lureGlow);
  s.sphere(x + 0.07, y + 0.07, z + 0.06, 0.05, lureCore);
}
function drawAngler(s: Scene, p: AngPose) {
  if (p.hide) {
    // buried: only the lantern and a little stalk above the sand
    const bx = 0.06 + p.lureY, bz = 0.4 + p.lureZ;
    s.capsule(0, 0, 0.0, 0.02 + p.lureY * 0.5, 0, bz * 0.6, 0.028, angStalk);
    s.capsule(0.02 + p.lureY * 0.5, 0, bz * 0.6, bx, 0, bz, 0.024, angStalk);
    drawLureBulb(s, bx, 0, bz, false);
    return;
  }
  const q = p.squash;
  s.push(mTrans(p.x, 0, 0.5 + p.z), mRotZ(p.yaw * D), mRotX(p.roll * D), mRotY(p.pitch * D), mTrans(0, 0, -0.5));
  // body + tail
  s.group(0.12);
  s.ellipsoid(-0.05, 0, 0.5 * q + 0.02, 0.6, 0.46 / Math.sqrt(q), 0.45 * q, angBody);
  s.ellipsoid(0.2, 0, 0.62 * q, 0.4, 0.4, 0.33 * q, angBody);
  const ty = Math.sin(p.tail * D) * 0.3;
  s.roundCone(-0.45, 0, 0.44, -0.88, ty * 0.6, 0.4, 0.27, 0.1, angBody);
  // mouth cavity
  s.carveEllipsoid(0.62, 0, 0.4, 0.36, 0.36, 0.13 + Math.max(0, p.jaw) * 0.002, angMouth);
  s.endGroup();
  // belly patch
  s.ellipsoid(-0.1, 0, 0.3, 0.42, 0.36, 0.26, angBelly);
  // tail fin + dorsal spines
  s.ellipsoid(-1.0, ty, 0.42, 0.16, 0.035, 0.24, angFin, mRotZ(-p.tail * D * 0.8));
  for (let i = 0; i < 3; i++) s.roundCone(-0.1 - i * 0.22, 0, 0.9 * q - i * 0.05, -0.2 - i * 0.24, 0, 1.08 * q - i * 0.1, 0.05, 0.012, angFin);
  // stubby walking fins
  for (const sd of [-1, 1]) {
    const fo = sd < 0 ? p.finL : p.finR;
    s.group(0.05);
    s.capsule(0.05, sd * 0.3, 0.3, 0.14 + fo, sd * 0.46, 0.1 + Math.max(0, fo) * 0.4, 0.09, angJaw);
    s.ellipsoid(0.24 + fo, sd * 0.5, 0.06 + Math.max(0, fo) * 0.5, 0.17, 0.12, 0.055, angFin, mRotZ(sd * 28 * D));
    s.endGroup();
    s.ellipsoid(-0.5, sd * 0.3, 0.14, 0.14, 0.07, 0.05, angFin, mRotZ(-sd * 30 * D));
  }
  // eyes: small, milky, set high
  for (const sd of [-1, 1]) { s.sphere(0.42, sd * 0.27, 0.74 * q, 0.06, angFin); s.sphere(0.46, sd * 0.285, 0.755 * q, 0.036, angEye); }
  // upper teeth
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 26 * D, tx = 0.3 + 0.36 * Math.cos(a), tyy = 0.34 * Math.sin(a);
    s.cone(tx, tyy, 0.52, tx + 0.02, tyy, 0.4, 0.035, 0.006, angTooth);
  }
  // lower jaw: big underbite scoop with a fence of teeth
  s.push(mTrans(0.1, 0, 0.3), mRotY(p.jaw * D));
  s.group(0.04);
  s.ellipsoid(0.36, 0, -0.03, 0.42, 0.44, 0.17, angJaw);
  s.carveEllipsoid(0.36, 0, 0.1, 0.36, 0.38, 0.15, angMouth);
  s.endGroup();
  for (let i = 0; i < 7; i++) {
    const a = (i - 3) * 24 * D, tx = 0.36 + 0.385 * Math.cos(a), tyy = 0.405 * Math.sin(a), h = i === 3 ? 0.2 : i % 2 ? 0.22 : 0.16;
    s.cone(tx, tyy, 0.02, tx - 0.03 * Math.cos(a), tyy - 0.03 * Math.sin(a), 0.02 + h, 0.042, 0.006, angTooth);
  }
  s.pop();
  // lure stalk arcing forward over the head
  const L0: V3 = [0.24, 0, 0.9 * q], L1: V3 = [0.3 + p.lureX * 0.3, p.lureY * 0.3, 1.2 + p.lureZ * 0.3], L2: V3 = [0.58 + p.lureX * 0.7, p.lureY * 0.7, 1.34 + p.lureZ * 0.7], L3: V3 = [0.86 + p.lureX, p.lureY, 1.2 + p.lureZ];
  s.capsule(L0[0], L0[1], L0[2], L1[0], L1[1], L1[2], 0.035, angStalk);
  s.capsule(L1[0], L1[1], L1[2], L2[0], L2[1], L2[2], 0.028, angStalk);
  s.capsule(L2[0], L2[1], L2[2], L3[0], L3[1], L3[2], 0.024, angStalk);
  drawLureBulb(s, L3[0], L3[1], L3[2] - 0.05, p.dead);
  s.pop();
}
reg({
  name: 'angler', dirs: 8, shadow: 0.7,
  anims: {
    idle: { n: 4, fps: 5, loop: true }, move: { n: 6, fps: 10, loop: true }, atk: { n: 6, fps: 14, loop: false },
    hit: { n: 2, fps: 10, loop: false }, die: { n: 5, fps: 10, loop: false }, hide: { n: 2, fps: 3, loop: true },
  },
  opts: { cw: 82, ch: 66, ay: 44 },
  build: (s, anim, f, n, facing) => {
    s.push(mRotZ(facing));
    drawAngler(s, anglerPose(anim, f, n));
    s.pop();
  },
});

// ═════════════════════════════════════════════════════════════ 8. HULLBACK (hermit crab in a rowboat hull)
const INK = RAMP.ink;
const TEAL = RAMP.oilTeal;
/** Plank pattern in hull coordinates (x along the keel, z up from the gunwale plane). */
const hullPat = (hx: number, hy: number, hz: number) => {
  const a = Math.atan2(Math.abs(hy) / 0.56, hz / 0.62);             // 0 at the keel, π/2 at the gunwale
  // a stove-in plank on the starboard quarter
  if (hy > 0 && ((hx + 0.5) / 0.17) ** 2 + ((a - 0.8) / 0.2) ** 2 < 1) return { ramp: INK, bias: -1 };
  if (hz < 0.07) return -0.2;                                        // rubbing strake
  const k = Math.floor(a / 0.3), fr = a / 0.3 - k;
  if (fr < 0.13) return -2;                                          // plank seams
  const j = (hx + k * 0.43 + 4) / 0.8; if (j - Math.floor(j) < 0.04) return -2;   // butt joints
  // flaking paint on the sheer strake
  if (k === 4 && Math.sin(hx * 19 + 1) * Math.sin(hx * 7.3 + hy * 3) > -0.45) return { ramp: TEAL, bias: 0.4 };
  return k % 2 ? 0.5 : -0.1;
};
const hullWood = mat('wood', { dither: 0.3, bias: -0.9, pat: (lx, ly, lz) => hullPat(lx - 0.3, ly, lz) });      // stern half (prim centre at hull x = −0.3)
const hullWoodB = mat('wood', { dither: 0.3, bias: -0.9, pat: (lx, ly, lz) => hullPat(lx + 0.42, ly, lz) });    // bow half (prim centre at hull x = +0.42)
const hullTransom = mat('wood', { bias: -1.2, pat: (lx, ly, lz) => (Math.abs(((lz * 5 + 10) % 1) - 0.5) > 0.4 ? -1.5 : 0) });
const hullKeel = mat('wood', { bias: -2 });
const hullIn = mat('wood', { flat: 0 });
const hullBarn = mat('bone', { bias: -0.2 });
const hullBarnD = mat('bone', { bias: -1.6 });
const hbShell = mat('shellRed', { spec: 0.6, bias: -1.1 });
const hbLeg = mat('shellRed', { bias: -1.8 });
const hbClaw = mat('shellRed', { spec: 1, bias: -0.1 });
const hbTip = mat('bone', { bias: -0.4 });
const hbEyeW = mat('bone', { bias: 1 });
const hbGlint = mat('glim', { emit: 1, flat: 3 });

interface HbPose {
  x: number; hz: number; pitch: number; roll: number;   // hull: forward shift, base height, pitch (deg, − = bow up), roll
  cl: Claw; cr: Claw;                                   // left (small) / right (big crusher) claw
  foot: (i: number, sd: number) => V3;
  hide: number;                                         // 1 = fully withdrawn
  eye: number; eyeOut: number;                          // eye droop (deg), how far the stalks reach out (0..1)
  splay: number;                                        // legs splayed flat (dead)
  peek: boolean;
}
const HB_REST_L = claw(0.9, 0.44, 0.2, -30, 4, 22), HB_REST_R = claw(0.9, 0.52, 0.26, -32, 6, 26);
const HB_HIGH_R = claw(0.7, 0.52, 1.3, 6, 78, 46), HB_SLAM_R = claw(1.02, 0.12, 0.22, -4, -14, 10);
const HB_GUARD_L = claw(0.86, 0.3, 0.3, -56, 16, 10);
const HB_LIMP_L = claw(0.84, 0.66, 0.15, 34, -4, 34), HB_LIMP_R = claw(0.86, 0.76, 0.18, 30, -6, 40);
function hullbackPose(anim: string, f: number, n: number): HbPose {
  const t = f / n, w = Math.sin(t * TAU), c = Math.cos(t * TAU);
  const p: HbPose = { x: 0, hz: 0.3, pitch: -9, roll: 0, cl: { ...HB_REST_L }, cr: { ...HB_REST_R }, foot: () => [0, 0, 0], hide: 0, eye: 0, eyeOut: 1, splay: 0, peek: false };
  switch (anim) {
    case 'idle':
      p.hz += 0.015 * w; p.pitch += 1.2 * w; p.cl.open = 20 + 10 * w; p.cr.open = 26 - 12 * w; p.cr.z += 0.02 * c; p.eye = 8 * c;
      break;
    case 'move':
      p.roll = 4 * w; p.pitch += 2 * Math.sin(t * TAU * 2); p.hz += 0.02 * Math.cos(t * TAU * 2);
      p.cl.x += 0.04 * w; p.cr.x -= 0.04 * w; p.cl.z += 0.03 * c; p.cr.z -= 0.03 * c; p.eye = 6 * w;
      p.foot = (i, sd) => { const ph = t * TAU + ((i + (sd > 0 ? 1 : 0)) % 2) * Math.PI; return [0.16 * Math.cos(ph), 0.03 * Math.sin(ph), Math.max(0, Math.sin(ph)) * 0.14]; };
      break;
    case 'atk': {
      // 0-1 crusher claw hauled up high, hull rearing · 2-3 slams down in front · 4-5 recover
      const K = [
        { hi: 0.7, sl: 0, x: -0.06, hz: 0.34, pitch: -15 }, { hi: 1, sl: 0, x: -0.1, hz: 0.38, pitch: -20 },
        { hi: 0.25, sl: 0.75, x: 0.12, hz: 0.27, pitch: -4 }, { hi: 0, sl: 1, x: 0.17, hz: 0.24, pitch: -1 },
        { hi: 0, sl: 0.5, x: 0.1, hz: 0.28, pitch: -6 }, { hi: 0, sl: 0.12, x: 0.03, hz: 0.3, pitch: -9 },
      ][f];
      p.x = K.x; p.hz = K.hz; p.pitch = K.pitch;
      let cr = clawLerp(HB_REST_R, HB_HIGH_R, K.hi); cr = clawLerp(cr, HB_SLAM_R, K.sl);
      if (f === 2) { cr.z = 0.66; cr.x = 1.0; cr.pitch = 26; cr.open = 30; }
      p.cr = cr; p.cl = clawLerp(HB_REST_L, HB_GUARD_L, Math.max(K.hi, K.sl));
      p.eye = -10 * K.hi + 12 * K.sl;
      break;
    }
    case 'shell':
      p.hide = 1; p.hz = 0.0 + 0.012 * f; p.pitch = 0; p.peek = f === 1;
      break;
    case 'hit': {
      const k = f === 0 ? 1 : 0.5;
      p.x = -0.1 * k; p.pitch = -9 - 7 * k; p.roll = -7 * k; p.hz = 0.3 + 0.04 * k;
      p.cl = clawLerp(HB_REST_L, HB_GUARD_L, k); p.cr = clawLerp(HB_REST_R, claw(0.84, 0.34, 0.34, -56, 18, 8), k);
      p.eyeOut = 1 - 0.7 * k; p.eye = 20 * k;
      break;
    }
    case 'die': {
      const k = [0.3, 0.6, 0.9, 1, 1][f];
      p.hz = lerp(0.3, 0.07, k) + (f === 3 ? 0.02 : 0); p.roll = 15 * k + (f === 2 ? 3 : 0); p.pitch = lerp(-9, 5, k); p.splay = k;
      p.cl = clawLerp(HB_REST_L, HB_LIMP_L, k); p.cr = clawLerp(HB_REST_R, HB_LIMP_R, k);
      if (f === 0) { p.cr.z += 0.3; p.cl.z += 0.2; }
      p.eye = 70 * k; p.eyeOut = 1 - 0.25 * k;
      break;
    }
  }
  return p;
}
function hbClawDraw(s: Scene, sd: number, c: Claw, sc: number, shx: number) {
  const sx = shx, sy = sd * 0.26, sz = 0.2;
  const hx = c.x, hy = sd * c.y, hz = c.z;
  const ex = (sx + hx) / 2 - 0.06, ey = (sy + hy) / 2 + sd * 0.14, ez = (sz + hz) / 2 + 0.1;
  s.capsule(sx, sy, sz, ex, ey, ez, 0.085 * sc, hbLeg);
  s.capsule(ex, ey, ez, hx, hy, hz, 0.095 * sc, hbLeg);
  s.push(mTrans(hx, hy, hz), mRotZ(-sd * c.yaw * D), mRotY(-c.pitch * D), mRotX(sd * 40 * D));
  s.group(0.06 * sc);
  s.ellipsoid(0.12 * sc, 0, 0, 0.26 * sc, 0.17 * sc, 0.21 * sc, hbClaw);
  s.roundCone(0.26 * sc, 0, -0.11 * sc, 0.42 * sc, 0, -0.11 * sc, 0.09 * sc, 0.075 * sc, hbClaw);
  s.endGroup();
  s.roundCone(0.42 * sc, 0, -0.11 * sc, 0.58 * sc, 0, -0.09 * sc, 0.075 * sc, 0.04 * sc, hbTip);
  s.push(mTrans(0.27 * sc, 0, 0.09 * sc), mRotY(-c.open * D));
  s.roundCone(0, 0, 0, 0.13 * sc, 0, 0, 0.085 * sc, 0.07 * sc, hbClaw);
  s.roundCone(0.13 * sc, 0, 0, 0.3 * sc, 0, -0.01 * sc, 0.068 * sc, 0.04 * sc, hbTip);
  s.pop();
  s.pop();
}
function drawHullback(s: Scene, p: HbPose) {
  const HX = -0.18;                                   // hull centre (local) sits a little behind the model origin
  s.push(mTrans(p.x, 0, 0));
  s.anchor('claw', p.cr.x + 0.4, p.cr.y, p.hide ? 0.1 : p.cr.z);     // centre of the crusher claw (slam impact point on atk frame 3)
  if (!p.hide) {
    // crab: body tucked under the bow
    s.group(0.1);
    s.ellipsoid(0.62, 0, 0.26, 0.32, 0.32, 0.2, hbShell);
    s.ellipsoid(0.86, 0, 0.2, 0.16, 0.24, 0.13, hbShell);
    s.endGroup();
    // eyes on stalks peeking out from under the bow
    for (const sd of [-1, 1]) {
      const r = 0.34 * p.eyeOut, a = (58 - p.eye) * D;
      const bx = 0.92, by = sd * 0.1, bz = 0.26;
      const ex = bx + Math.cos(a) * r * 0.75 + 0.06, ey = by + sd * (0.03 + 0.05 * p.eyeOut), ez = Math.max(0.07, bz + Math.sin(a) * r);
      s.capsule(bx, by, bz, ex, ey, ez, 0.035, hbClaw);
      s.sphere(ex + 0.02, ey, ez + 0.02, 0.075, hbEyeW);
      s.sphere(ex + 0.075, ey + sd * 0.01, ez + 0.03, 0.036, inkEye);
    }
    // walking legs (two pairs)
    const LHX = [0.5, 0.0], SPL = [30, -22];
    for (const sd of [-1, 1]) for (let i = 0; i < 2; i++) {
      const a = SPL[i] * D, ox = Math.sin(a), oy = sd * Math.cos(a), fo = p.foot(i, sd);
      const hx = LHX[i], hy = sd * 0.3, hz = 0.24;
      const reach = 0.52 + 0.2 * p.splay + fo[1];
      const fx = hx + ox * reach + fo[0], fy = hy + oy * reach, fz = 0.03 + fo[2];
      const kx = hx + ox * 0.32 + fo[0] * 0.4, ky = hy + oy * 0.32, kz = lerp(0.36, 0.1, p.splay) + fo[2] * 0.5;
      s.group(0.04);
      s.capsule(hx, hy, hz, kx, ky, kz, 0.1, hbLeg);
      s.roundCone(kx, ky, kz, fx, fy, fz, 0.1, 0.04, hbLeg);
      s.endGroup();
    }
    hbClawDraw(s, -1, p.cl, 0.9, 0.64);
    hbClawDraw(s, 1, p.cr, 1.22, 0.64);
  } else if (p.peek) {
    // two eyes glinting in the dark gap under the bow
    for (const sd of [-1, 1]) s.sphere(0.98, sd * 0.08, 0.06, 0.03, hbGlint);
  }
  // the hull: an upturned rowboat, pivoting about its stern
  s.push(mTrans(HX - 0.9, 0, p.hz), mRotX(p.roll * D), mRotY(p.pitch * D), mTrans(0.9, 0, 0));
  s.group(0.2);
  s.ellipsoid(-0.3, 0, 0, 0.82, 0.6, 0.6, hullWood);
  s.ellipsoid(0.42, 0, 0, 0.72, 0.36, 0.5, hullWoodB);
  s.carveBox(0, 0, -0.5, 2, 2, 0.5, hullIn);
  s.carveBox(-1.5, 0, 0, 0.5, 2, 2, hullTransom);
  s.endGroup();
  // keel along the ridge
  let pk: V3 | null = null;
  for (let i = 0; i <= 6; i++) {
    const kx = lerp(-1.0, 1.1, i / 6);
    const kz = Math.max(0.6 * Math.sqrt(Math.max(0, 1 - ((kx + 0.3) / 0.82) ** 2)), 0.5 * Math.sqrt(Math.max(0, 1 - ((kx - 0.42) / 0.72) ** 2))) + (i === 0 ? 0.1 : i === 6 ? 0.06 : 0.035);
    if (pk) s.capsule(pk[0], 0, pk[2], kx, 0, kz, 0.04, hullKeel);
    pk = [kx, 0, kz];
  }
  // barnacle clusters
  const BARN: [number, number, number][] = [[0.45, 0.75, 0.07], [0.56, 0.95, 0.05], [0.36, 1.0, 0.045], [-0.3, -0.7, 0.07], [-0.42, -0.9, 0.05], [0.7, -0.5, 0.055], [-0.75, 0.5, 0.06], [-0.64, 0.72, 0.045], [0.05, 0.28, 0.05]];
  for (const [bx, ba, br] of BARN) {
    const kk = bx < 0.2 ? Math.sqrt(Math.max(0, 1 - ((bx + 0.3) / 0.82) ** 2)) : 0, k2 = bx >= 0.2 ? Math.sqrt(Math.max(0, 1 - ((bx - 0.42) / 0.72) ** 2)) : 0;
    const by = (0.6 * kk + 0.37 * k2) * Math.sin(ba), bz = (0.6 * kk + 0.5 * k2) * Math.cos(ba);
    s.sphere(bx, by, bz, br, hullBarn);
    s.sphere(bx + (by > 0 ? 0.01 : 0.02), by * 1.03, bz * 1.03 + br * 0.5, br * 0.45, hullBarnD);
  }
  s.pop();
  s.pop();
}
reg({
  name: 'hullback', dirs: 8, shadow: 1.0,
  anims: {
    idle: { n: 4, fps: 5, loop: true }, move: { n: 6, fps: 10, loop: true }, atk: { n: 6, fps: 12, loop: false },
    shell: { n: 2, fps: 3, loop: true }, hit: { n: 2, fps: 10, loop: false }, die: { n: 5, fps: 10, loop: false },
  },
  opts: { cw: 98, ch: 86, ay: 58 },
  build: (s, anim, f, n, facing) => {
    s.push(mRotZ(facing));
    drawHullback(s, hullbackPose(anim, f, n));
    s.pop();
  },
});

// Old Glim: the same fish, thirty years fatter
{ const a = MODELS.find((m) => m.name === 'angler')!; reg({ ...a, name: 'oldglim', shadow: 1.15, opts: { cw: 142, ch: 114, ay: 76, zoom: 1.7 } }); }
