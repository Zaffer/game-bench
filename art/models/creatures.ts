// Pip (mothling companion), the dimling, the thornwolf, the mourner and the straw training dummy.
// pip / dimling / dummy are hand-built from primitives; thornwolf + mourner ride the shared rigs.
import type { Frame, Mat, Part } from '../../tools/bake/api';
import type { AnimMeta } from '../../src/core/types';
import { box, cyl, ell, limb, recolor, rod, taper, v3, xform, type Vec3 } from '../../tools/bake/render';
import { bakeSet, biped, bipedMobAnims, glow, quadMobAnims, quadruped, shade, type AnimDef, type BipedPose, type QuadPose } from '../../tools/bake/rig';

export interface BakedSet { frames: Frame[]; anims: Record<string, Record<string, AnimMeta>> }
const one = (set: string, r: { frames: Frame[]; anims: Record<string, AnimMeta> }): BakedSet => ({ frames: r.frames, anims: { [set]: r.anims } });
const DARK: Mat = { ramp: 'slate', emissive: 0, detail: true, outline: false };

// =====================================================================================
// PIP — a round, fluffy cream moth. Hovers ~8 px above its anchor in the flying anims; sits on the anchor otherwise.
// =====================================================================================
interface PipPose {
  /** hover height of the body's underside, forward offset */
  z: number; x?: number;
  /** wing angle in degrees above horizontal; fold = wings laid back along the body */
  flap: number; fold?: boolean;
  /** nose-down pitch, vertical squash, roll */
  pitch?: number; squash?: number; roll?: number;
  mood?: 'open' | 'happy' | 'sad';
  /** antenna lift (rig units), wing-tip glow tone 2..4, sparkle count */
  ant?: number; tip?: number; spark?: number;
}
function pipParts(p: PipPose, i: number): Part[] {
  const cream = shade('bone', 0.7), fluff = shade('bone', 0.1), wingM = shade('heather', 0.6), wing2 = shade('bone', -0.2);
  const tipM: Mat = { ramp: 'brass', emissive: p.tip ?? 4, outline: false, detail: true };
  const mood = p.mood ?? 'open', ant = p.ant ?? 0;
  const out: Part[] = [
    ell([-0.03, 0, 0.12], [0.34, 0.36, 0.22], fluff),               // ruff
    ell([0.01, 0, 0.2], [0.34, 0.34, 0.32], cream),                 // head + body: one round ball
    ell([0.13, 0, 0.13], [0.1, 0.16, 0.07], { ...shade('heather', 1), noLine: true }), // blush / snout
  ];
  for (const s of [1, -1]) {
    const eyeZ = mood === 'sad' ? 0.19 : 0.22;
    out.push(ell([0.145, s * 0.085, eyeZ], mood === 'happy' ? [0.07, 0.1, 0.045] : mood === 'sad' ? [0.07, 0.085, 0.07] : [0.08, 0.1, 0.12], DARK));
    // antennae
    const a: Vec3 = [0.06, s * 0.06, 0.33], b: Vec3 = [0.14 + (mood === 'sad' ? 0.06 : 0), s * 0.13, 0.46 + ant];
    out.push(rod(a, b, 0.016, { ...shade('wood', 0.4), detail: true }), ell(b, [0.06, 0.06, 0.06], { ...shade('heather', 0.8), detail: true }));
    // wings: flat discs hinged at the shoulder
    const ang = (p.fold ? -62 : p.flap) * Math.PI / 180, sweep = p.fold ? -0.75 : -0.22;
    const span = v3.norm([sweep, s * Math.cos(ang), Math.sin(ang)]);
    const fwd = v3.norm(v3.sub([1, 0, 0], v3.mul(span, span[0])));
    const n = v3.cross(fwd, span);
    const m = [fwd[0], span[0], n[0], fwd[1], span[1], n[1], fwd[2], span[2], n[2]];
    const root: Vec3 = [-0.06, s * 0.1, 0.24];
    out.push({ ...ell(v3.add(root, v3.mul(span, 0.15)), [0.24, 0.32, 0.04], wingM), m });
    out.push({ ...ell(v3.add(v3.add(root, [-0.08, 0, -0.07]), v3.mul(span, 0.1)), [0.17, 0.22, 0.04], wing2), m });
    out.push(ell(v3.add(root, v3.mul(span, 0.3)), [0.09, 0.09, 0.09], tipM));
  }
  for (let k = 0; k < (p.spark ?? 0); k++) {
    const a = (k / (p.spark ?? 1)) * Math.PI * 2 + i * 0.9, r = 0.3 + 0.05 * ((i + k) % 2);
    out.push(ell([0, Math.cos(a) * r, 0.24 + Math.sin(a) * r], [0.05, 0.05, 0.05], glow('flame', 4, false)));
  }
  return xform(xform(out, { scale: [1, 1, p.squash ?? 1] }), { rot: [0, p.pitch ?? 0, p.roll ?? 0], pos: [p.x ?? 0, 0, p.z] });
}
export function bakePip(): BakedSet {
  const H = 0.4;
  const sit = (i: number): PipPose => ({ z: 0, flap: 0, fold: true, squash: 1 - i * 0.06, tip: 3 - i });
  const anims: Record<string, AnimDef<PipPose>> = {
    idle: { frames: 4, fps: 6, loop: true, pose: i => ({ z: H + [0, 0.03, 0.05, 0.02][i], flap: [38, 4, -26, 8][i], tip: [4, 3, 3, 4][i] }) },
    fly: { frames: 4, fps: 10, loop: true, pose: i => ({ z: H + [0.02, 0.05, 0.01, -0.01][i], flap: [48, 6, -34, 10][i], pitch: 16, ant: -0.03 }) },
    attack: { frames: 5, fps: 12, loop: false, hitFrame: 2, recoverFrame: 3, pose: i => ([
      { z: H + 0.06, x: -0.12, flap: 55, pitch: -14, squash: 0.92 },
      { z: H + 0.09, x: -0.18, flap: 62, pitch: -22, squash: 0.86, spark: 2 },
      { z: H - 0.08, x: 0.3, flap: -40, pitch: 34, squash: 1.12, spark: 4, ant: -0.06 },
      { z: H - 0.04, x: 0.2, flap: 10, pitch: 16, squash: 0.94 },
      { z: H + 0.02, x: 0.06, flap: 40, pitch: 4 },
    ] as PipPose[])[i] },
    sit: { frames: 2, fps: 3, loop: true, pose: sit },
    perch: { frames: 2, fps: 3, loop: true, pose: sit },
    happy: { frames: 4, fps: 10, loop: true, pose: i => ({ z: H + [0, 0.12, 0.16, 0.06][i], flap: [50, -20, 50, -20][i], roll: [-14, 0, 14, 0][i], mood: 'happy', spark: 3, squash: [0.92, 1.06, 1, 0.96][i], ant: 0.03 }) },
    sad: { frames: 2, fps: 3, loop: true, pose: i => ({ z: 0, flap: -58 - i * 5, pitch: 6 + i * 3, mood: 'sad', ant: -0.1 - i * 0.02, tip: 2, squash: 0.94 }) },
  };
  return one('pip', bakeSet<PipPose>('pip', (p, _a, i) => pipParts(p, i), anims, { w: 40, h: 48, ax: 20, ay: 34 }));
}

// =====================================================================================
// DIMLING — a small hunched wisp of violet fog with two pale eyes.
// =====================================================================================
interface DimPose { bob?: number; lean?: number; reach?: number; armZ?: number; stretch?: number; gone?: number; eyes?: number; drift?: number; back?: number }
function dimParts(p: DimPose): Part[] {
  const bob = p.bob ?? 0, lean = p.lean ?? 0, reach = p.reach ?? 0, st = p.stretch ?? 1, gone = p.gone ?? 0, dr = p.drift ?? 0, back = p.back ?? 0;
  const body = shade('gloam', 0.45), dark = shade('gloam', -0.5), lite = shade('gloam', 1.5);   // lifted values: reads on dark ground by day
  const fog: Mat = { ramp: 'gloam', bias: -1.2, outline: false, dither: true };
  const k = 1 - gone * 0.85;
  let core: Part[] = [
    taper([-0.04, 0, 0.26], [-0.26 - lean * 0.3, 0.03, 0.0], 0.15, dark),                       // tail wisp trailing on the ground
    ell([0, 0, 0.3 + bob], [0.44, 0.46, 0.46 * st], body),
    ell([-0.12 - back, 0, 0.46 + bob], [0.36, 0.42, 0.34 * st], dark),                           // the hunch
    ell([0.13 + lean, 0, 0.5 + bob * 1.3], [0.34, 0.36, 0.3], lite),                             // head
    taper([-0.02 + lean, 0.07, 0.6 + bob], [-0.14 + lean, 0.1, 0.78 + bob * 1.5], 0.06, body),    // wisp horns
    taper([-0.02 + lean, -0.07, 0.6 + bob], [-0.16 + lean, -0.1, 0.74 + bob * 1.5], 0.06, body),
  ];
  for (const s of [1, -1]) {
    const sh: Vec3 = [0.06 + lean * 0.5, s * 0.2, 0.36 + bob], hand: Vec3 = [0.2 + lean + reach, s * (0.24 - reach * 0.25), 0.2 + bob + (p.armZ ?? 0)];
    core.push(limb(sh, hand, 0.055, dark), ell(hand, [0.11, 0.11, 0.1], body));
    if ((p.eyes ?? 4) >= 0) core.push(ell([0.265 + lean, s * 0.085, 0.52 + bob * 1.3], [0.08, 0.1, 0.1], { ramp: 'salt', emissive: p.eyes ?? 4, outline: false, detail: true }));
  }
  if (gone > 0) core = xform(core, { scale: [k + gone * 0.3, k + gone * 0.3, k], pos: [0, 0, gone * 0.12] });
  if (gone >= 1) core = [];
  const puffs: Part[] = [];
  const n = gone > 0 ? 7 : 3;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + dr * 0.7, r = (gone > 0 ? 0.12 + gone * 0.34 : 0.26) + 0.04 * (i % 2);
    const sz = gone > 0 ? 0.2 - gone * 0.07 + 0.03 * (i % 3) : 0.13;
    puffs.push(ell([Math.cos(a) * r - 0.06, Math.sin(a) * r, 0.05 + (gone > 0 ? gone * 0.3 * ((i % 3) / 2) : 0.02 * ((i + dr) % 2))], [sz, sz, sz * 0.8], i % 2 ? fog : { ...fog, bias: -0.4 }));
  }
  return [...core, ...puffs];
}
export function bakeDimling(): BakedSet {
  const anims: Record<string, AnimDef<DimPose>> = {
    idle: { frames: 4, fps: 5, loop: true, pose: i => ({ bob: [0, 0.02, 0.04, 0.02][i], stretch: [1, 1.03, 1.06, 1.03][i], drift: i }) },
    walk: { frames: 6, fps: 10, loop: true, pose: i => ({ bob: [0, 0.03, 0.05, 0.02, -0.01, 0.01][i], lean: [0.03, 0.06, 0.08, 0.05, 0.02, 0.02][i], reach: [0, 0.05, 0.08, 0.04, -0.03, -0.02][i], drift: i, stretch: [1, 1.04, 1.06, 1, 0.95, 0.97][i] }) },
    windup: { frames: 2, fps: 8, loop: true, pose: i => ({ bob: 0.08 + i * 0.02, lean: -0.08 - i * 0.02, reach: -0.14, armZ: 0.36 + i * 0.03, stretch: 1.14 + i * 0.03, back: 0.03, drift: i }) },
    attack: { frames: 5, fps: 12, loop: false, hitFrame: 2, recoverFrame: 3, pose: i => ([
      { bob: 0.05, lean: -0.05, reach: -0.1, armZ: 0.26, stretch: 1.1 },
      { bob: 0.1, lean: -0.1, reach: -0.16, armZ: 0.42, stretch: 1.18, back: 0.03 },
      { bob: -0.05, lean: 0.24, reach: 0.3, armZ: 0.02, stretch: 0.84, back: -0.08, drift: 1 },
      { bob: -0.03, lean: 0.18, reach: 0.2, armZ: -0.06, stretch: 0.9, drift: 2 },
      { bob: 0, lean: 0.06, reach: 0.05, drift: 3 },
    ] as DimPose[])[i] },
    hit: { frames: 2, fps: 8, loop: false, pose: i => ([{ lean: -0.16, bob: 0.03, reach: 0.06, armZ: 0.3, stretch: 0.86, back: 0.08, eyes: 2 }, { lean: -0.07, bob: 0, stretch: 0.95, eyes: 3 }] as DimPose[])[i] },
    die: { frames: 5, fps: 8, loop: false, pose: i => ([
      { lean: -0.14, bob: 0.06, armZ: 0.34, stretch: 1.12, eyes: 4 }, { gone: 0.3, eyes: 3, drift: 1 }, { gone: 0.6, eyes: 2, drift: 2 }, { gone: 0.85, eyes: -1, drift: 3 }, { gone: 1, eyes: -1, drift: 4 },
    ] as DimPose[])[i] },
  };
  return one('dimling', bakeSet<DimPose>('dimling', p => dimParts(p), anims, { w: 48, h: 48, ax: 24, ay: 34 }));
}

// =====================================================================================
// THORNWOLF — lean grey wolf with a mane of briars and ember eyes.
// =====================================================================================
export function bakeThornwolf(): BakedSet {
  const thorn = shade('forest', 0.4);
  const rig = quadruped({
    height: 0.56, length: 1.08, girth: 0.37, headSize: 1.12, snout: 1.2, legThick: 1.25, neck: 1.0, carriage: -0.1,
    ears: 'point', tail: 'brush', mane: { count: 7, size: 0.2, spread: 0.6 },
    mats: { body: shade('stone', -0.4), belly: shade('stone', 0.4), legs: shade('slate', 0.6), head: shade('stone', -0.1), snout: shade('slate', 0.3), mane: thorn, tail: shade('slate', 0.4), eye: glow('flame', 3, false), paws: shade('slate', -0.3) },
    extras: (j, p) => {
      // briar runners along the flanks + a rose-hip in the mane
      const out: Part[] = [];
      for (const s of [1, -1]) {
        const a = j.bodyPt([0.26, s * 0.13, 0.1]), b = j.bodyPt([-0.2, s * 0.15, 0.02]);
        out.push(rod(a, b, 0.022, shade('forest', -0.4)));
        out.push(taper(j.bodyPt([0.02, s * 0.15, 0.08]), j.bodyPt([-0.04, s * (0.24 + 0.03 * p.bristle), 0.17]), 0.03, thorn));
      }
      out.push(ell(j.bodyPt([0.2, 0, 0.2]), [0.07, 0.07, 0.07], { ramp: 'blood', emissive: 3, detail: true }));
      return out;
    },
  });
  return one('thornwolf', bakeSet<QuadPose>('thornwolf', p => rig.build(p), quadMobAnims({ attack: 'pounce', stride: 0.18 }), { w: 80, h: 64, ax: 40, ay: 46 }));
}

// =====================================================================================
// MOURNER — tall gaunt drowned parishioner: sodden robe, bowed hooded head, trailing weeds. `stone` = salt-petrified.
// =====================================================================================
export function bakeMourner(): BakedSet {
  const weed = shade('marsh', -0.3), weed2 = shade('forest', 0.2);
  const rig = biped({
    height: 1.78, head: 'hood', coat: 'robe', eyes: false, item: 'none',
    proportions: { legs: 1.06, torso: 1.04, arms: 1.14, head: 0.92, width: 0.84, limb: 0.78 },
    mats: { skin: shade('salt', -0.6), hands: shade('salt', 0.2), body: shade('water', -0.7), coat: shade('water', -1.1), legs: shade('slate', -0.5), boots: shade('slate', -1), head: shade('water', -0.3), trim: shade('marsh', -0.2), belt: weed },
    extras: (j, p) => {
      const out: Part[] = [], sw = p.sway * 0.08;
      // weeds draped over the shoulders, hanging from the wrists, dragging behind the hem
      out.push(limb(j.torso([-0.06, 0.19, 0.44]), j.torso([-0.14, 0.24 + sw, 0.1]), 0.028, weed), limb(j.torso([-0.04, -0.2, 0.44]), j.torso([-0.16, -0.22 + sw, 0.02]), 0.028, weed2));
      out.push(limb(j.handL, v3.add(j.handL, [-0.04, sw, -0.24]), 0.022, weed2), limb(j.handR, v3.add(j.handR, [-0.05, sw, -0.3]), 0.022, weed));
      out.push(taper([j.pelvis[0] - 0.1, 0.08, 0.1], [j.pelvis[0] - 0.42, 0.14 + sw, 0.02], 0.05, weed), taper([j.pelvis[0] - 0.1, -0.06, 0.08], [j.pelvis[0] - 0.36, -0.14 + sw, 0.02], 0.04, weed2));
      // two faint drowned eyes deep in the hood
      for (const s of [1, -1]) out.push(ell(j.headPt([0.125, s * 0.05, 0.0]), [0.035, 0.045, 0.04], { ramp: 'salt', emissive: 3, outline: false, detail: true }));
      return out;
    },
  });
  const lib = bipedMobAnims({ gait: 'shamble', attack: 'claw', base: { lean: 20, head: [0, 34] } });
  const anims: Record<string, AnimDef<BipedPose>> = { ...lib, stone: { frames: 1, fps: 1, loop: false, pose: () => ({ ...lib.windup.pose(0, 2), sway: 0 }) } };
  const toSalt = (m: Mat): Mat => ({ ramp: 'salt', bias: (m.bias ?? 0) * 0.5 - (m.emissive !== undefined ? 1.5 : 0.4), dither: true });
  return one('mourner', bakeSet<BipedPose>('mourner', (p, a) => a === 'stone' ? recolor(rig.build(p), toSalt) : rig.build(p), anims, { w: 88, h: 80, ax: 44, ay: 60 }));
}

// =====================================================================================
// DUMMY — straw training dummy on a post (1 direction).
// =====================================================================================
interface DummyPose { tilt: number; fall?: number }
function dummyParts(p: DummyPose): Part[] {
  const straw = shade('sand', 0.3), sack = shade('sand', 0.9), rope = shade('wood', 0.5);
  const base: Part[] = [box([0, 0, 0.035], [0.5, 0.1, 0.07], 'wood'), box([0, 0, 0.035], [0.1, 0.5, 0.07], 'wood')];
  const fall = p.fall ?? 0;
  const top: Part[] = [
    rod([0, -0.38, 0.76], [0, 0.38, 0.76], 0.04, 'wood'),
    ell([0, 0, 0.6], [0.34, 0.4, 0.5], straw),
    cyl([0, 0, 0.5], [0.37, 0.43, 0.05], rope), cyl([0, 0, 0.72], [0.33, 0.38, 0.04], rope),
    ell([0, -0.4, 0.74], [0.13, 0.16, 0.2], straw), ell([0, 0.4, 0.74], [0.13, 0.16, 0.2], straw),
    ell([0, 0, 0.99], [0.27, 0.27, 0.27], sack),
    ell([0.12, 0.06, 1.01], [0.05, 0.05, 0.06], DARK), ell([0.12, -0.06, 1.01], [0.05, 0.05, 0.06], DARK),
    taper([0, 0, 1.08], [-0.03, 0.02, 1.26], 0.07, straw),
    ell([0.17, 0, 0.62], [0.05, 0.16, 0.16], { ramp: 'blood', bias: 0.5 }),   // painted target
  ];
  if (fall <= 0) return [...base, ...xform([cyl([0, 0, 0.42], [0.1, 0.1, 0.84], 'wood'), ...top], { rot: [0, p.tilt, 0] })];
  // broken: a splintered stump stays, the stuffed top topples off it
  const stump: Part[] = [cyl([0, 0, 0.14], [0.1, 0.1, 0.28], 'wood'), taper([0.01, 0, 0.26], [0.03, 0.02, 0.4], 0.04, shade('wood', 0.6))];
  const moved = xform(xform(top, { pos: [0, 0, -0.34] }), { rot: [0, p.tilt, 0], pos: [-0.08 * fall, 0, 0.34 * (1 - fall) + 0.2 * fall] });
  return [...base, ...stump, ...moved];
}
export function bakeDummy(): BakedSet {
  const anims: Record<string, AnimDef<DummyPose>> = {
    idle: { frames: 1, fps: 1, loop: false, pose: () => ({ tilt: 0 }) },
    hit: { frames: 2, fps: 10, loop: false, pose: i => ({ tilt: [-13, 6][i] }) },
    die: { frames: 3, fps: 8, loop: false, pose: i => ({ tilt: [-24, -62, -90][i], fall: [0.3, 0.75, 1][i] }) },
  };
  return one('dummy', bakeSet<DummyPose>('dummy', p => dummyParts(p), anims, { w: 56, h: 64, ax: 28, ay: 48, dirs: 1 }));
}
