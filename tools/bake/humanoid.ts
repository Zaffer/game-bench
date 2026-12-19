// Parametric humanoid: players, townsfolk, Wearers.
import { Scene, mat, mTrans, mRotX, mRotY, mRotZ, type Mat } from './sdf';
import { RAMP } from '../../src/shared/palette';

const D = Math.PI / 180;

export interface Pose {
  rootX: number; rootY: number; rootZ: number;
  pitch: number;            // whole body pitch about the hips (roll / fall)
  lean: number; twist: number; side: number;
  headPitch: number; headYaw: number;
  rArm: [number, number, number]; // yaw, swing, elbow (deg)
  lArm: [number, number, number];
  rLeg: [number, number];         // swing, knee (deg)
  lLeg: [number, number];
  wPitch: number; wTwist: number; // weapon orientation relative to forearm (deg)
  spread: number;                 // arm abduction (deg)
}
export function basePose(): Pose {
  return { rootX: 0, rootY: 0, rootZ: 0, pitch: 0, lean: 0, twist: 0, side: 0, headPitch: 0, headYaw: 0, rArm: [0, 10, 20], lArm: [0, 10, 20], rLeg: [0, 0], lLeg: [0, 0], wPitch: 60, wTwist: 0, spread: 8 };
}
export function P(o: Partial<Pose>): Pose { return { ...basePose(), ...o }; }

export type Weapon = 'none' | 'gaff' | 'cutlass' | 'maul' | 'gun' | 'lantern' | 'oar' | 'hatchet' | 'rod';
export type Hat = 'souwester' | 'cap' | 'tricorn' | 'bare' | 'helmet' | 'hood' | 'bandana' | 'keeper';

export interface Look {
  coat: string; pants: string; skin: string; hair: string; boots: string;
  hat: Hat; hatMat?: string;
  beard?: boolean; bulk?: number; height?: number; skirt?: number; // skirt: coat length 0..1
  wearer?: boolean;         // barnacles + glow
  child?: boolean;
  apron?: string; scarf?: string; pack?: boolean; hairLong?: boolean; belly?: number;
}

const M: Record<string, Mat> = {};
function mm(name: string, o: Parameters<typeof mat>[1] = {}): Mat {
  const key = name + JSON.stringify(o, (k, v) => (typeof v === 'function' ? 'fn' : v));
  return (M[key] ??= mat(name, o));
}
const iron = mm('iron', { spec: 1 }), ironD = mm('iron', { bias: -1 });
const brass = mm('brass', { spec: 1 }), wood = mm('wood'), woodPale = mm('woodPale'), rope = mm('rope');
const glowM = mm('glim', { emit: 1, flat: 4 }), flameM = mm('flame', { emit: 1, flat: 4 }), flameM2 = mm('flame', { emit: 1, flat: 3 });
const eyeM = mm('ink', { flat: 0 });

export function drawWeapon(s: Scene, w: Weapon) {
  switch (w) {
    case 'gaff':
      s.cyl(-0.55, 0, 0, 0.95, 0, 0, 0.036, wood);
      s.capsule(0.95, 0, 0, 1.14, 0, 0, 0.042, iron);
      s.capsule(1.06, 0, 0, 1.0, 0, 0.19, 0.04, iron);
      s.capsule(1.0, 0, 0.19, 0.84, 0, 0.22, 0.034, iron);
      s.anchor('tip', 1.1, 0, 0);
      break;
    case 'oar':
      s.cyl(-0.4, 0, 0, 0.6, 0, 0, 0.038, woodPale);
      s.box(0.82, 0, 0, 0.26, 0.028, 0.11, woodPale, 0.03);
      s.anchor('tip', 1.0, 0, 0);
      break;
    case 'cutlass':
      s.cyl(-0.1, 0, 0, 0.06, 0, 0, 0.03, mm('leather'));
      s.box(0.08, 0, 0.0, 0.02, 0.035, 0.075, brass, 0.015);
      s.capsule(-0.06, 0, -0.02, 0.06, 0, -0.1, 0.018, brass);
      s.box(0.38, 0, 0.012, 0.29, 0.022, 0.072, iron, 0.014);
      s.box(0.74, 0, 0.055, 0.13, 0.022, 0.064, iron, 0.014, mRotY(-16 * D));
      s.anchor('tip', 0.82, 0, 0.06);
      break;
    case 'hatchet':
      s.cyl(-0.12, 0, 0, 0.38, 0, 0, 0.034, wood);
      s.box(0.36, 0, 0.085, 0.095, 0.024, 0.135, iron, 0.022);
      s.anchor('tip', 0.4, 0, 0.1);
      break;
    case 'maul': {
      s.cyl(-0.45, 0, 0, 0.8, 0, 0, 0.044, wood);
      // anchor head
      s.cyl(0.74, 0, 0, 1.0, 0, 0, 0.055, ironD);
      s.capsule(0.98, 0, 0, 0.8, 0, 0.3, 0.062, iron);
      s.capsule(0.98, 0, 0, 0.8, 0, -0.3, 0.062, iron);
      s.roundCone(0.8, 0, 0.3, 0.66, 0, 0.37, 0.07, 0.02, iron);
      s.roundCone(0.8, 0, -0.3, 0.66, 0, -0.37, 0.07, 0.02, iron);
      s.torus(-0.5, 0, 0, 0.05, 0.016, brass, mRotX(90 * D));
      s.anchor('tip', 0.95, 0, 0);
      break;
    }
    case 'gun':
      s.box(-0.1, 0, -0.045, 0.17, 0.045, 0.075, wood, 0.03);
      s.cyl(0.0, 0, 0.02, 0.55, 0, 0.02, 0.052, brass);
      s.cyl(0.55, 0, 0.02, 0.85, 0, 0.02, 0.026, iron);
      s.roundCone(0.82, 0, 0.02, 1.0, 0, 0.02, 0.058, 0.008, iron);
      s.torus(0.3, 0, 0.02, 0.045, 0.014, ironD, mRotY(90 * D));
      s.anchor('tip', 0.98, 0, 0.02);
      break;
    case 'lantern':
      s.cyl(0, 0, -0.06, 0, 0, -0.1, 0.05, brass);
      s.cyl(0, 0, -0.1, 0, 0, -0.26, 0.055, flameM);
      s.cyl(0, 0, -0.26, 0, 0, -0.3, 0.06, brass);
      s.torus(0, 0, -0.02, 0.04, 0.012, ironD, mRotX(90 * D));
      s.anchor('tip', 0, 0, -0.18);
      break;
    case 'rod':
      s.cyl(-0.2, 0, 0, 1.5, 0, 0, 0.016, woodPale);
      s.anchor('tip', 1.5, 0, 0);
      break;
  }
}

export function humanoid(s: Scene, look: Look, p: Pose, weapon: Weapon, facing: number, offhand: Weapon = 'none') {
  const sc = (look.height ?? 1) * (look.child ? 0.72 : 1);
  const bulk = look.bulk ?? 1;
  const coat = mm(look.coat), coatD = mm(look.coat, { bias: -1 }), pants = mm(look.pants), skin = mm(look.skin), hair = mm(look.hair), boots = mm(look.boots);
  const hipZ = 0.74 * sc, L1 = 0.36 * sc, L2 = 0.38 * sc;
  const headR = (look.child ? 0.25 : 0.235) * (look.child ? 1 : sc);
  s.push(mRotZ(facing), mTrans(p.rootX, p.rootY, 0));
  // whole-body pitch about a point near the centre of mass
  s.push(mTrans(0, 0, hipZ + p.rootZ), mRotY(p.pitch * D));
  // ---- legs
  for (const side of [1, -1]) {
    const leg = side === 1 ? p.rLeg : p.lLeg;
    s.push(mTrans(0, side * 0.1 * bulk, 0), mRotY(-leg[0] * D));
    s.group(0.04);
    s.roundCone(0, 0, 0, 0, 0, -L1, 0.105 * bulk, 0.085 * bulk, pants);
    s.push(mTrans(0, 0, -L1), mRotY(leg[1] * D));
    s.roundCone(0, 0, 0, 0, 0, -L2 + 0.06, 0.085 * bulk, 0.075 * bulk, boots);
    s.ellipsoid(0.05, 0, -L2 + 0.055, 0.12, 0.075, 0.06, boots);
    s.pop(); s.endGroup();
    s.pop();
  }
  // ---- torso
  s.push(mRotZ(p.twist * D), mRotY(p.lean * D), mRotX(p.side * D));
  const torsoH = 0.46 * sc;
  s.group(0.09);
  s.ellipsoid(0, 0, 0.04, 0.16 * bulk, 0.19 * bulk, 0.14, coat);
  s.ellipsoid(0.0, 0, torsoH * 0.55, 0.165 * bulk, 0.215 * bulk, 0.2 * sc, coat);
  if (look.belly) s.ellipsoid(0.08, 0, 0.14, 0.16 * look.belly, 0.19 * look.belly, 0.17, coat);
  const sk = look.skirt ?? 0.6;
  if (sk > 0) s.cone(0, 0, -0.34 * sk * sc, 0, 0, 0.1, (0.2 + 0.09 * sk) * bulk, 0.17 * bulk, coat);
  s.endGroup();
  if (look.apron) s.box(0.15 * bulk, 0, -0.02, 0.03, 0.12, 0.22, mm(look.apron), 0.02);
  // belt
  s.torus(0, 0, 0.02, 0.185 * bulk, 0.03, mm('leather'));
  if (look.pack) s.box(-0.2, 0, 0.26, 0.09, 0.14, 0.15, mm('leather'), 0.05);
  if (look.scarf) s.torus(0, 0, torsoH + 0.0, 0.11, 0.055, mm(look.scarf));
  if (look.wearer) {
    // barnacle growths and glowing seams
    s.sphere(0.12, 0.12, 0.3, 0.07, mm('bone'));
    s.sphere(-0.08, -0.16, 0.2, 0.08, mm('bone'));
    s.sphere(0.16, -0.06, 0.16, 0.045, glowM);
    s.sphere(-0.02, 0.2, 0.36, 0.05, mm('bloom'));
  }
  // ---- arms
  const shZ = torsoH - 0.04, A1 = 0.25 * sc, A2 = 0.23 * sc;
  for (const side of [1, -1]) {
    const arm = side === 1 ? p.rArm : p.lArm;
    s.push(mTrans(0, side * 0.24 * bulk, shZ), mRotZ(arm[0] * D), mRotX(side * p.spread * D), mRotY(-arm[1] * D));
    s.group(0.03);
    s.sphere(0, 0, 0, 0.095 * bulk, coat);
    s.roundCone(0, 0, 0, 0, 0, -A1, 0.085 * bulk, 0.07 * bulk, coat);
    s.push(mTrans(0, 0, -A1), mRotY(-arm[2] * D));
    s.roundCone(0, 0, 0, 0, 0, -A2 + 0.04, 0.072 * bulk, 0.062 * bulk, coatD);
    s.endGroup();
    s.sphere(0, 0, -A2, 0.068, look.wearer ? mm('bloom') : skin);
    const wp = side === 1 ? weapon : offhand;
    if (wp !== 'none') {
      s.push(mTrans(0, 0, -A2), mRotZ(p.wTwist * D), mRotY((90 - (side === 1 ? p.wPitch : 60)) * D));
      drawWeapon(s, wp);
      s.pop();
    }
    s.pop(2);
  }
  // ---- head
  s.push(mTrans(0.01, 0, torsoH + 0.2 * sc + (look.child ? 0.03 : 0)), mRotZ(p.headYaw * D), mRotY(p.headPitch * D));
  if (look.hat === 'helmet') {
    // diving helmet
    // verdigris: thirty years under the sea, and the Bloom has had the brass (also keeps them from reading as yellow sou'westers in a scrum)
    s.sphere(0, 0, 0, headR * 1.12, look.wearer ? mm('bloom', { bias: -1 }) : brass);
    s.cyl(headR * 0.75, 0, 0, headR * 1.15, 0, 0, headR * 0.52, mm('brass', { bias: -1 }));
    s.cyl(headR * 1.1, 0, 0, headR * 1.2, 0, 0, headR * 0.4, look.wearer ? glowM : mm('glass', { spec: 1 }));
    s.cyl(0, headR * 0.9, 0.02, 0, headR * 1.18, 0.02, headR * 0.3, mm('brass', { bias: -1 }));
    s.cyl(0, -headR * 0.9, 0.02, 0, -headR * 1.18, 0.02, headR * 0.3, mm('brass', { bias: -1 }));
    s.torus(0, 0, -headR * 0.85, headR * 0.8, 0.05, mm('brass', { bias: -1 }));
  } else {
    s.sphere(0, 0, 0, headR, skin);
    // eyes
    // the drowned keep their faces; the Bloom looks out through the eyes
    s.sphere(headR * 0.86, headR * 0.36, 0.0, look.wearer ? 0.052 : 0.04, look.wearer ? glowM : eyeM);
    s.sphere(headR * 0.86, -headR * 0.36, 0.0, look.wearer ? 0.052 : 0.04, look.wearer ? glowM : eyeM);
    if (look.beard) { s.group(0.04); s.ellipsoid(headR * 0.5, 0, -headR * 0.62, headR * 0.6, headR * 0.72, headR * 0.5, hair); s.endGroup(); }
    const hm = mm(look.hatMat ?? look.coat);
    switch (look.hat) {
      case 'souwester':
        s.group(0.05);
        s.ellipsoid(-0.01, 0, headR * 0.42, headR * 1.04, headR * 1.04, headR * 0.72, hm);
        s.ellipsoid(-headR * 0.42, 0, headR * 0.2, headR * 1.55, headR * 1.36, headR * 0.16, hm, mRotY(-14 * D));
        s.endGroup();
        break;
      case 'cap':
        s.ellipsoid(-0.02, 0, headR * 0.34, headR * 1.05, headR * 1.05, headR * 0.78, hm);
        s.torus(0, 0, headR * 0.2, headR * 0.98, 0.04, mm(look.hatMat ?? look.coat, { bias: -1 }));
        break;
      case 'tricorn':
        s.ellipsoid(0, 0, headR * 0.5, headR * 0.9, headR * 0.9, headR * 0.55, hm);
        s.cone(0, 0, headR * 0.3, 0, 0, headR * 0.62, headR * 1.62, headR * 1.3, hm);
        s.sphere(headR * 0.9, 0, headR * 0.5, 0.035, brass);
        break;
      case 'hood':
        s.group(0.06);
        s.ellipsoid(-0.05, 0, headR * 0.12, headR * 1.12, headR * 1.12, headR * 1.12, hm);
        s.carveSphere(headR * 0.62, 0, -headR * 0.05, headR * 0.82, hm);
        s.endGroup();
        break;
      case 'bandana':
        s.ellipsoid(-0.02, 0, headR * 0.36, headR * 1.04, headR * 1.04, headR * 0.7, hm);
        s.sphere(-headR * 1.0, headR * 0.2, headR * 0.1, 0.06, hm);
        break;
      case 'keeper':
        s.ellipsoid(-0.03, 0, headR * 0.3, headR * 1.05, headR * 1.06, headR * 0.8, hair);
        s.ellipsoid(0, 0, headR * 0.7, headR * 0.86, headR * 0.86, headR * 0.3, hm);
        s.ellipsoid(headR * 0.7, 0, headR * 0.56, headR * 0.5, headR * 0.6, headR * 0.08, mm('ink', { flat: 1 }));
        break;
      case 'bare':
        s.group(0.05);
        s.ellipsoid(-0.045, 0, headR * 0.26, headR * 1.02, headR * 1.05, headR * 0.86, hair);
        if (look.hairLong) { s.ellipsoid(-headR * 0.55, 0, -headR * 0.5, headR * 0.6, headR * 0.86, headR * 0.9, hair); }
        s.endGroup();
        break;
    }
    if (look.hat !== 'bare' && look.hat !== 'hood' && look.hat !== 'keeper') {
      // hair peeking at the back
      s.ellipsoid(-headR * 0.5, 0, -headR * 0.2, headR * 0.6, headR * 0.86, headR * 0.5, hair);
      if (look.hairLong) s.ellipsoid(-headR * 0.7, 0, -headR * 0.8, headR * 0.42, headR * 0.6, headR * 0.7, hair);
    }
  }
  s.anchor('head', 0, 0, headR * 1.5);
  s.pop();
  s.pop(); // torso
  s.pop(); // body pitch
  s.pop(); // root
}

// ---------------------------------------------------------------- animation
import type { AnimDef } from './registry';
export type { AnimDef };

export const PLAYER_ANIMS: Record<string, AnimDef> = {
  idle: { n: 4, fps: 5, loop: true },
  run: { n: 8, fps: 14, loop: true },
  roll: { n: 5, fps: 18, loop: false },
  block: { n: 2, fps: 12, loop: false },
  hit: { n: 2, fps: 10, loop: false },
  down: { n: 5, fps: 10, loop: false },
  swim: { n: 4, fps: 6, loop: true },
  a1: { n: 6, fps: 20, loop: false },
  a2: { n: 6, fps: 20, loop: false },
  a3: { n: 6, fps: 18, loop: false },
  hv: { n: 8, fps: 14, loop: false },
  cast: { n: 4, fps: 12, loop: false },
};
export const NPC_ANIMS: Record<string, AnimDef> = {
  idle: { n: 4, fps: 5, loop: true },
  run: { n: 8, fps: 12, loop: true },
};

const two = (w: Weapon) => w === 'gaff' || w === 'maul' || w === 'gun' || w === 'oar';

function idleHold(w: Weapon): Partial<Pose> {
  switch (w) {
    case 'gaff': case 'oar': return { rArm: [18, 34, 62], lArm: [-30, 58, 50], wPitch: 26, twist: 16, spread: 6 };
    case 'maul': return { rArm: [14, 26, 50], lArm: [-30, 50, 40], wPitch: 44, twist: 14, spread: 6 };
    case 'gun': return { rArm: [10, 40, 60], lArm: [-36, 62, 34], wPitch: 4, twist: 16, spread: 4 };
    case 'cutlass': case 'hatchet': return { rArm: [8, 22, 52], lArm: [0, 6, 22], wPitch: 52, spread: 10 };
    case 'lantern': return { rArm: [10, 40, 60], lArm: [0, 6, 22], wPitch: 90, spread: 12 };
    case 'rod': return { rArm: [0, 50, 40], lArm: [0, 30, 60], wPitch: 40 };
    default: return { rArm: [0, 6, 18], lArm: [0, 6, 18] };
  }
}

export function playerPose(anim: string, f: number, n: number, w: Weapon): Pose {
  const hold = idleHold(w);
  const t = f / n;
  const s2 = Math.sin(t * Math.PI * 2), c2 = Math.cos(t * Math.PI * 2);
  switch (anim) {
    case 'idle':
      return P({ ...hold, rootZ: -0.012 + 0.012 * c2, lean: 2 + 1.5 * s2, headPitch: -1.5 * s2, rLeg: [4, 4], lLeg: [-4, 4] });
    case 'run': {
      const sw = 46 * s2, sw2 = -46 * s2;
      const kneeR = 14 + 52 * Math.max(0, -c2), kneeL = 14 + 52 * Math.max(0, c2);
      const armSw = two(w) ? 6 : 30;
      const h = hold as Pose;
      return P({
        ...hold, rootZ: -0.03 + 0.04 * Math.abs(c2), lean: 14, twist: (hold.twist ?? 0) + 7 * s2,
        rLeg: [sw, kneeR], lLeg: [sw2, kneeL],
        rArm: w === 'none' ? [0, -armSw * s2, 50] : [h.rArm[0], h.rArm[1] - armSw * 0.5 * s2, h.rArm[2]],
        lArm: two(w) ? [h.lArm[0], h.lArm[1] + 5 * s2, h.lArm[2]] : [0, armSw * s2 + 6, 46],
        headPitch: -6,
      });
    }
    case 'roll': {
      const a = [40, 130, 220, 300, 350][f];
      return P({ pitch: a, rootZ: [-0.2, -0.36, -0.4, -0.36, -0.2][f], rootX: 0, lean: 30, rLeg: [80, 110], lLeg: [70, 100], rArm: [0, 60, 90], lArm: [0, 60, 90], headPitch: 30, wPitch: 10 });
    }
    case 'block':
      if (two(w)) return P({ rArm: [40, 70, 70], lArm: [-40, 80, 50], wPitch: 100, wTwist: 60, twist: 10, lean: 6, rootZ: -0.05, rLeg: [14, 20], lLeg: [-14, 12] });
      return P({ rArm: [-30, 70, 80], lArm: [0, 20, 60], wPitch: 110, wTwist: 50, twist: -12, lean: 6, rootZ: -0.05, rLeg: [14, 20], lLeg: [-14, 12] });
    case 'hit':
      return P({ ...hold, lean: f === 0 ? -22 : -10, rootX: f === 0 ? -0.08 : -0.03, headPitch: -20, rArm: [30, -10, 30], lArm: [-30, -10, 30], rLeg: [-10, 10], lLeg: [16, 20], spread: 30 });
    case 'down': {
      const k = [0.18, 0.45, 0.75, 1, 1][f];
      return P({ pitch: -90 * k, rootZ: -0.62 * k * k, rootX: -0.2 * k, rArm: [40 * k, -20, 20], lArm: [-40 * k, -30, 20], rLeg: [10, 20 * (1 - k) + 6], lLeg: [-6, 30 * (1 - k) + 10], headPitch: -10, spread: 20 + 30 * k, wPitch: 20 });
    }
    case 'swim':
      return P({ pitch: 62, rootZ: -0.5, rArm: [0, 150 + 40 * s2, 20], lArm: [0, 150 - 40 * s2, 20], rLeg: [20 * s2, 20], lLeg: [-20 * s2, 20], headPitch: -50, wPitch: 0 });
    case 'cast': {
      const k = [0, 1, 2, 3][f];
      const sw = [-40, 60, 110, 60][k];
      return P({ ...hold, lArm: [0, sw, [80, 50, 10, 30][k]], twist: [-18, 0, 16, 8][k], lean: [-4, 6, 12, 6][k], rLeg: [14, 14], lLeg: [-16, 10], rootZ: -0.03 });
    }
  }
  // attacks: frames 0-1 windup, 2-3 swing, 4-5 recover
  const stance = { rLeg: [-18, 12] as [number, number], lLeg: [26, 26] as [number, number], rootZ: -0.06 };
  if (w === 'gaff' || w === 'oar') {
    if (anim === 'a1' || anim === 'a2') {
      const lo = anim === 'a2' ? -10 : 0;
      const k = [[-0.16, 30, 100], [-0.2, 36, 110], [0.22, -8, 8], [0.26, -12, 4], [0.12, 0, 30], [0.02, 10, 50]][f];
      return P({ ...stance, rootX: k[0] * 0.6, twist: k[1], lean: 10 + (f >= 2 && f <= 3 ? 14 : 0) + lo * 0.4, rArm: [k[1] * 0.3, 74 + lo, k[2]], lArm: [-30, 70 + lo, Math.max(10, k[2] - 30)], wPitch: 2 + lo * 0.3, spread: 4 });
    }
    if (anim === 'a3') { // wide sweep
      const yaw = [70, 84, 20, -50, -70, -40][f];
      return P({ ...stance, twist: yaw * 0.6, lean: 10, rArm: [yaw * 0.5, 80, 14], lArm: [yaw * 0.5 - 30, 76, 30], wPitch: 4, spread: 4, rootX: f >= 2 && f <= 3 ? 0.1 : 0 });
    }
    // hv: hook pull — reach far then yank back
    const k = [[0, 20, 70, 0], [-0.04, 26, 80, 0], [-0.06, 30, 86, 0], [0.24, -10, 6, 0], [0.3, -14, 2, 0], [0.0, 10, 60, -0.1], [-0.14, 24, 100, -0.16], [-0.06, 16, 70, -0.06]][f];
    return P({ ...stance, rootX: k[0], twist: k[1], lean: f >= 3 && f <= 4 ? 26 : f >= 5 ? -8 : 6, rArm: [k[1] * 0.3, 76, k[2]], lArm: [-30, 70, Math.max(10, k[2] - 30)], wPitch: 4, wTwist: f >= 3 ? 90 : 0, spread: 4 });
  }
  if (w === 'maul') {
    if (anim === 'a1' || anim === 'a2') {
      const dir = anim === 'a1' ? 1 : -1;
      const yaw = [80, 96, 30, -60, -84, -50][f] * dir;
      return P({ ...stance, twist: yaw * 0.7, lean: 12, rArm: [yaw * 0.4, 72, 20], lArm: [yaw * 0.4 - 26, 70, 36], wPitch: 12, spread: 4, rootX: f >= 2 && f <= 3 ? 0.08 : -0.02 });
    }
    if (anim === 'a3') { // overhead slam
      const up = [150, 176, 110, 30, 22, 40][f];
      return P({ ...stance, lean: [-10, -16, 10, 34, 36, 20][f], rArm: [6, up, 10], lArm: [-16, up - 6, 24], wPitch: [30, 40, 20, 4, 0, 10][f], rootZ: [-0.02, 0.02, -0.06, -0.16, -0.18, -0.1][f], rootX: [0, -0.04, 0.06, 0.14, 0.14, 0.08][f], spread: 2 });
    }
    // hv: big overhead charge then slam
    const up = [120, 150, 172, 180, 100, 26, 20, 40][f];
    return P({ ...stance, lean: [-4, -10, -16, -20, 14, 38, 40, 22][f], rArm: [6, up, 10], lArm: [-16, up - 6, 24], wPitch: [40, 44, 48, 50, 16, 0, -4, 10][f], rootZ: [-0.04, -0.02, 0.0, 0.03, -0.08, -0.2, -0.22, -0.12][f], rootX: [0, -0.02, -0.04, -0.06, 0.1, 0.2, 0.2, 0.1][f], spread: 2 });
  }
  if (w === 'gun') {
    if (anim === 'hv') {
      const rec = [0, 0, 0, 0, 0.14, 0.1, 0.04, 0][f];
      return P({ ...stance, rootZ: -0.14, rLeg: [-30, 50], lLeg: [34, 40], rootX: -rec, twist: 18, lean: 8 - rec * 60, rArm: [16, 84, 30 + rec * 200], lArm: [-34, 80, 16], wPitch: 0 + rec * 60, headPitch: 4, spread: 2 });
    }
    const rec = [0, 0, 0.14, 0.1, 0.05, 0][f];
    return P({ ...stance, rootX: -rec * 0.7, twist: 18, lean: 6 - rec * 60, rArm: [16, 84, 30 + rec * 200], lArm: [-34, 80, 16], wPitch: 0 + rec * 70, spread: 2 });
  }
  // one-handed (cutlass / hatchet / none)
  if (anim === 'a1') { // right-to-left slash
    const yaw = [70, 96, 24, -64, -90, -50][f];
    return P({ ...stance, twist: yaw * 0.55, lean: 12, rArm: [yaw * 0.6, 84, [50, 60, 12, 6, 20, 40][f]], lArm: [-20, -10, 40], wPitch: [50, 60, 16, 10, 20, 36][f], wTwist: 90, spread: 6, rootX: f >= 2 && f <= 3 ? 0.12 : 0 });
  }
  if (anim === 'a2') { // left-to-right backhand
    const yaw = [-80, -100, -20, 60, 86, 50][f];
    return P({ ...stance, rLeg: [26, 26], lLeg: [-18, 12], twist: yaw * 0.55, lean: 12, rArm: [yaw * 0.6, 80, [60, 70, 14, 6, 20, 40][f]], lArm: [-20, -14, 40], wPitch: [50, 60, 14, 10, 20, 36][f], wTwist: -90, spread: 6, rootX: f >= 2 && f <= 3 ? 0.12 : 0 });
  }
  if (anim === 'a3') { // lunge thrust
    const k = [[-0.14, 110, 60], [-0.18, 120, 70], [0.26, 8, 6], [0.34, 2, 4], [0.2, 20, 30], [0.06, 40, 48]][f];
    return P({ ...stance, rLeg: [-30, 10], lLeg: [44, 44], rootX: k[0], rootZ: f >= 2 && f <= 4 ? -0.14 : -0.06, twist: f < 2 ? 30 : -16, lean: f >= 2 && f <= 3 ? 24 : 8, rArm: [f < 2 ? 30 : -8, 86, k[1]], lArm: [-30, -30, 30], wPitch: k[2], spread: 4 });
  }
  // hv one-handed: spinning overhead cleave
  const up = [100, 140, 166, 172, 96, 20, 12, 36][f];
  return P({ ...stance, twist: [30, 40, 46, 50, 0, -30, -36, -16][f], lean: [-4, -8, -12, -14, 14, 32, 34, 18][f], rArm: [10, up, 14], lArm: [-24, -20, 40], wPitch: [50, 60, 66, 70, 26, 4, 0, 16][f], rootZ: [-0.04, -0.02, 0, 0.02, -0.08, -0.18, -0.2, -0.1][f], rootX: [0, -0.02, -0.04, -0.05, 0.12, 0.22, 0.22, 0.1][f], spread: 6 });
}

void RAMP;
