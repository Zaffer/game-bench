// =====================================================================================
// GLOAMWICK reusable creature rigs (build-time). Built on Part[] + tools/bake/render.ts.
//
// QUICK START (a new humanoid in ~15 lines):
//
//   import { biped, bipedMobAnims, bakeSet } from '../tools/bake/rig';
//   const rig = biped({ height: 1.5, head: 'hat', coat: 'long', item: 'pick',
//                       mats: { skin: 'skin', body: 'rust', legs: 'dirt', head: 'wood' } });
//   const { frames, anims } = bakeSet('quarryman', p => rig.build(p), bipedMobAnims({ attack: 'chop' }), { w: 48, h: 56 });
//   // frames are named `quarryman/<anim>/<dir>/<i>`; put `anims` under anims()['quarryman'].
//
// RIGS
//   biped(opts)      -> { build(pose): Part[], joints(pose): BipedJoints, opts }      humans, ghouls, robed things
//   quadruped(opts)  -> { build(pose): Part[], joints(pose): QuadJoints, opts }       wolves, boars, deer, hounds
// Both rigs are posed by TARGETS, not joint angles: you say where the hands / feet go and a 2-bone IK solver bends
// elbows and knees. All pose numbers are in RIG UNITS for a 1.45-unit-tall adult (the rig scales to `height`), in the
// model frame: +x = forward (the way the creature faces), +y = its LEFT, +z = up.
//   * hand targets + item directions are in TORSO space (origin = pelvis; they follow lean / twist / tilt)
//       shoulders sit at (0, +-0.20, 0.42), arm reach is 0.42, the head centre is at (0.02, 0, 0.70)
//   * foot targets are in MODEL space (ground = z 0) so planted feet stay planted while the pelvis moves,
//       unless pose.feetBody is set (then they are relative to the pelvis and tumble with pose.body: rolls, falls)
//   * pose.ground = true drops/lifts the finished figure so its lowest point rests on z = 0 (rolls, corpses)
//
// ANIMATION
//   AnimDef<P> = { frames, fps, loop, hitFrame?, recoverFrame?, pose(i, n) }  — author pose-to-pose: hold keys,
//   one anticipation frame, the strike frame carries a `smear` arc, overshoot on the frame after.
//   poseSeq(base, [k0, k1, ...]) turns a list of partial key poses into a pose(i) function.
//   bakeSet(set, build, anims, { w, h, ax?, ay? }) renders every anim x 8 directions and returns frames + AnimMeta.
//   Ready-made libraries: bipedMobAnims({ attack, gait }), quadMobAnims({ attack }) — idle/walk/windup/attack/hit/die
//   with the tier-1 mob timings (attack 5f: hitFrame 2, recoverFrame 3).
//
// OPTIONS (biped): proportions (legs/torso/arms/head/width/limb multipliers), per-part materials, head style
//   ('hood' | 'hat' | 'hair' | 'bun' | 'bald' | 'veil'), coat ('none' | 'long' | 'robe' | 'apron'), cape, scarf,
//   held item ('pole' | 'sword' | 'bow' | 'maul' | 'knives' | 'shield' | 'pick' | 'staff' | 'club' | 'none'),
//   hip lantern (brass + emissive flame), and `extras(joints, pose)` to bolt on anything else at named joints.
// =====================================================================================
import type { AnimMeta } from '../../src/core/types';
import type { RampName } from '../../art/palette';
import type { Frame, Mat, Part, RenderOpts } from './api';
import { DIR_YAWS, alignZ, box, cone, cyl, ell, euler, limb, mat, mmul, mvec, partMatrix, renderFrame, rod, slab, taper, v3, xform, type M3, type Vec3 } from './render';

export type MatLike = Mat | RampName;
/** Shift a material's tone (dark cloth, bleached bone...). */
export function shade(m: MatLike, bias: number): Mat { const b = mat(m); return { ...b, bias: (b.bias ?? 0) + bias }; }
export function glow(ramp: RampName, tone = 4, outline = true): Mat { return { ramp, emissive: tone, outline }; }

// ---------- animation plumbing ----------
export interface AnimDef<P> { frames: number; fps: number; loop: boolean; hitFrame?: number; recoverFrame?: number; dirs?: 1 | 8; pose: (i: number, n: number) => P }
export interface BakeSetOpts {
  /** frame size before trimming; the model origin (feet) lands at (ax, ay). Defaults: ax = w/2, ay = h - 10. */
  w: number; h: number; ax?: number; ay?: number;
  dirs?: 1 | 8;
  render?: Partial<RenderOpts>;
}
/** Render every animation of a set in every direction. Frames are named `${set}/${anim}/${dir}/${i}` and trimmed. */
export function bakeSet<P>(set: string, build: (pose: P, anim: string, i: number) => Part[], anims: Record<string, AnimDef<P>>, o: BakeSetOpts): { frames: Frame[]; anims: Record<string, AnimMeta> } {
  const frames: Frame[] = []; const meta: Record<string, AnimMeta> = {};
  const ax = o.ax ?? o.w / 2, ay = o.ay ?? o.h - 10;
  for (const name of Object.keys(anims)) {
    const a = anims[name], dirs = a.dirs ?? o.dirs ?? 8;
    const m: AnimMeta = { frames: a.frames, fps: a.fps, loop: a.loop, dirs };
    if (a.hitFrame !== undefined) m.hitFrame = a.hitFrame;
    if (a.recoverFrame !== undefined) m.recoverFrame = a.recoverFrame;
    meta[name] = m;
    for (let i = 0; i < a.frames; i++) {
      const parts = build(a.pose(i, a.frames), name, i);
      for (let d = 0; d < dirs; d++) frames.push(renderFrame(`${set}/${name}/${d}/${i}`, parts, { w: o.w, h: o.h, ax, ay, yaw: dirs === 1 ? 45 : DIR_YAWS[d], ...o.render }));
    }
  }
  return { frames, anims: meta };
}
/** Key-pose list -> pose(i). Each key is merged over `base` (vector fields are replaced whole). */
export function poseSeq<P extends object>(base: P, keys: Partial<P>[]): (i: number) => P {
  return (i: number) => ({ ...base, ...keys[Math.min(i, keys.length - 1)] });
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Blend two poses field by field (numbers and number arrays); other fields come from `b` when t >= 0.5. */
export function mixPose<P extends object>(a: P, b: P, t: number): P {
  const out = { ...(t < 0.5 ? a : b) } as Record<string, unknown>;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = (a as Record<string, unknown>)[k], y = (b as Record<string, unknown>)[k];
    if (typeof x === 'number' && typeof y === 'number') out[k] = lerp(x, y, t);
    else if (Array.isArray(x) && Array.isArray(y) && x.length === y.length && typeof x[0] === 'number') out[k] = x.map((v: number, i: number) => lerp(v, y[i] as number, t));
  }
  return out as P;
}
/** Lowest z reached by a set of parts (exact for boxes/ellipsoids, conservative for the rest). */
export function lowestZ(parts: Part[]): number {
  let lo = Infinity;
  for (const p of parts) {
    const m = partMatrix(p), hx = p.size[0] / 2, hy = p.size[1] / 2, hz = p.size[2] / 2;
    const ext = p.shape === 'box' ? Math.abs(m[6]) * hx + Math.abs(m[7]) * hy + Math.abs(m[8]) * hz : Math.hypot(m[6] * hx, m[7] * hy, m[8] * hz);
    lo = Math.min(lo, p.pos[2] - ext);
  }
  return lo === Infinity ? 0 : lo;
}
/** 2-bone IK: joint `a` reaches for `t` with bone lengths l1,l2; `hint` = the way the middle joint should bulge. */
export function ik2(a: Vec3, t: Vec3, l1: number, l2: number, hint: Vec3): { mid: Vec3; end: Vec3 } {
  const d = v3.sub(t, a), dist = v3.len(d);
  const dir: Vec3 = dist < 1e-6 ? [0, 0, -1] : v3.mul(d, 1 / dist);
  const dd = Math.min(Math.max(dist, Math.abs(l1 - l2) + 0.01), (l1 + l2) * 0.999);
  const x = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  let perp = v3.sub(hint, v3.mul(dir, v3.dot(hint, dir)));
  if (v3.len(perp) < 1e-4) perp = v3.sub([0, 1, 0], v3.mul(dir, dir[1]));
  perp = v3.norm(perp);
  return { mid: v3.add(v3.add(a, v3.mul(dir, x)), v3.mul(perp, h)), end: v3.add(a, v3.mul(dir, dd)) };
}

// =====================================================================================
// HELD ITEMS
// =====================================================================================
export type ItemKind = 'pole' | 'sword' | 'bow' | 'maul' | 'knives' | 'shield' | 'pick' | 'staff' | 'club' | 'none';
type OneItem = 'pole' | 'sword' | 'bow' | 'maul' | 'knife' | 'shield' | 'pick' | 'staff' | 'club';
export interface ItemMats { shaft: MatLike; metal: MatLike; fitting: MatLike; head: MatLike; glow: RampName }
const ITEM_MATS: ItemMats = { shaft: 'wood', metal: 'metal', fitting: 'brass', head: 'stone', glow: 'flame' };
/** distance from the grip to the business end, per item (rig units) — used for smear arcs */
const ITEM_REACH: Record<OneItem, number> = { pole: 1.0, sword: 0.7, bow: 0.42, maul: 0.86, knife: 0.36, shield: 0.2, pick: 0.62, staff: 0.8, club: 0.6 };
/**
 * Build one held item. `hand` = grip point, `dir` = unit vector toward the business end, `side` = unit hint for the
 * item's "flat" (blade edge / hook / bow belly / shield face). `drawn` (bow only) = the string hand position.
 */
export function heldItem(kind: OneItem, hand: Vec3, dir: Vec3, side: Vec3, im: ItemMats = ITEM_MATS, drawn?: Vec3 | null): Part[] {
  const at = (t: number, s = 0): Vec3 => [hand[0] + dir[0] * t + side[0] * s, hand[1] + dir[1] * t + side[1] * s, hand[2] + dir[2] * t + side[2] * s];
  switch (kind) {
    case 'pole': return [
      rod(at(-0.4), at(0.86), 0.036, im.shaft),
      limb(at(0.84), at(0.98), 0.046, im.fitting),
      limb(at(0.96), at(1.0, 0.11), 0.034, im.fitting), limb(at(1.0, 0.11), at(0.9, 0.13), 0.03, im.fitting),
      ell(at(1.07), [0.1, 0.1, 0.12], glow(im.glow, 4)),
    ];
    case 'sword': return [
      limb(at(-0.07), at(0.05), 0.03, im.shaft),
      slab(at(0.06), at(0.1), 0.2, 0.06, im.fitting, side),
      slab(at(0.1), at(0.62), 0.1, 0.05, im.metal, side),
      taper(at(0.62), at(0.74), 0.05, im.metal),
    ];
    case 'knife': return [
      limb(at(-0.05), at(0.04), 0.028, im.shaft),
      slab(at(0.05), at(0.28), 0.085, 0.045, im.metal, side),
      taper(at(0.28), at(0.38), 0.042, im.metal),
    ];
    case 'maul': return [
      rod(at(-0.28), at(0.78), 0.04, im.shaft),
      { shape: 'box', pos: at(0.84), size: [0.4, 0.24, 0.24], mat: im.head, m: alignZ(dir, side) },
      { shape: 'box', pos: at(0.84, 0.2), size: [0.05, 0.27, 0.27], mat: im.fitting, m: alignZ(dir, side) },
      { shape: 'box', pos: at(0.84, -0.2), size: [0.05, 0.27, 0.27], mat: im.fitting, m: alignZ(dir, side) },
    ];
    case 'pick': return [
      rod(at(-0.2), at(0.6), 0.036, im.shaft),
      taper(at(0.58), at(0.5, 0.3), 0.055, im.metal), taper(at(0.58), at(0.5, -0.26), 0.055, im.metal),
      ell(at(0.58), [0.12, 0.12, 0.12], im.metal),
    ];
    case 'staff': return [
      rod(at(-0.5), at(0.74), 0.038, im.shaft),
      limb(at(0.7), at(0.78), 0.05, im.fitting),
      ell(at(0.88), [0.15, 0.15, 0.17], glow(im.glow, 3)),
    ];
    case 'club': return [taper(at(0.62), at(-0.3), 0.09, im.shaft), ell(at(0.62), [0.18, 0.18, 0.14], im.shaft)];
    case 'shield': {
      const c = at(0, 0.07);
      return [
        { shape: 'cylinder', pos: c, size: [0.46, 0.46, 0.07], mat: im.shaft, m: alignZ(side, dir) },
        { shape: 'cylinder', pos: v3.add(c, v3.mul(side, 0.02)), size: [0.5, 0.5, 0.035], mat: im.metal, m: alignZ(side, dir) },
        ell(v3.add(c, v3.mul(side, 0.05)), [0.15, 0.15, 0.15], im.fitting),
      ];
    }
    case 'bow': {
      // `side` = the way the arrow flies; the limbs sweep back toward the archer at the tips
      const pt = (k: number): Vec3 => at(k * 0.2, -k * k * 0.032);
      const out: Part[] = [];
      for (let k = -2; k < 2; k++) out.push(limb(pt(k), pt(k + 1), 0.03, k === -1 || k === 0 ? im.fitting : im.shaft));
      const str: Mat = { ramp: 'bone', emissive: 3, detail: true, outline: false };
      if (drawn) { out.push(rod(pt(-2), drawn, 0.014, str), rod(pt(2), drawn, 0.014, str)); }
      return out;
    }
  }
}

// =====================================================================================
// BIPED
// =====================================================================================
export type HeadStyle = 'hood' | 'hat' | 'hair' | 'bun' | 'bald' | 'veil';
export interface BipedMats {
  skin: MatLike;
  /** torso + sleeves */
  body: MatLike;
  legs: MatLike;
  boots?: MatLike; hands?: MatLike;
  /** hood / hat / hair / veil colour */
  head?: MatLike;
  /** skirt of the coat / robe (default: body) */
  coat?: MatLike;
  /** hem + front trim of the coat (use { ramp:'accent', accent:true } for player colours) */
  trim?: MatLike;
  scarf?: MatLike; cape?: MatLike; belt?: MatLike; apron?: MatLike;
  eye?: MatLike;
  item?: Partial<ItemMats>;
}
export interface BipedOpts {
  /** standing height in world units (default 1.45 = 29 px) */
  height?: number;
  /** multipliers on the adult proportions */
  proportions?: { legs?: number; torso?: number; arms?: number; head?: number; width?: number; limb?: number };
  mats: BipedMats;
  head?: HeadStyle;
  coat?: 'none' | 'long' | 'robe' | 'apron';
  cape?: boolean; scarf?: boolean;
  /** draw eye pixels (default true except veil) */
  eyes?: boolean;
  item?: ItemKind;
  /** hip lantern: true or a size multiplier */
  lantern?: boolean | number;
  /** extra parts bolted on at named joints. Coordinates are rig units (pre-scale). */
  extras?: (j: BipedJoints, pose: Required<BipedPose>) => Part[];
}
export interface BipedPose {
  /** pelvis offset from rest [forward, left, up] */
  root?: Vec3;
  /** whole-body rotation [yaw, pitch, roll] in degrees about the pelvis (pitch + = topple forward) */
  body?: Vec3;
  /** torso: lean = bend forward, twist = turn left, tilt = lean to its right side */
  lean?: number; twist?: number; tilt?: number;
  /** head [yaw (left +), pitch (nod down +)] */
  head?: [number, number];
  /** hand targets, torso space */
  handR?: Vec3; handL?: Vec3;
  /** elbow bulge hints, torso space */
  elbowR?: Vec3; elbowL?: Vec3;
  /** foot targets (ankles end up just above). Model space, or pelvis space when feetBody. */
  footR?: Vec3; footL?: Vec3; feetBody?: boolean;
  /** direction the main-hand item points / the off-hand item points (torso space, any length) */
  item?: Vec3; item2?: Vec3;
  /** the off hand grips the main-hand item this far along it (two-handed weapons); null = free hand */
  grip2?: number | null;
  /** strike smear: the item direction the swing came FROM (torso space). Draws a bright arc at the tip. */
  smear?: Vec3 | null; smear2?: Vec3 | null;
  /** bow: nocked arrow + string pulled to the right hand */
  arrow?: boolean;
  /** lantern: on the hip, raised in the left ('hand') or right ('handR') hand, or out (guttered, on the hip) */
  lantern?: 'hip' | 'hand' | 'handR' | 'out';
  /** 0..1.. sparkle rays around the lantern flame (casting) */
  flare?: number;
  /** -1..1 lag of cloth: scarf tail, cape, lantern swing (negative = trailing left) */
  sway?: number;
  /** rest the finished figure on z = 0 */
  ground?: boolean;
  /** uniform squash (z) / stretch factor, 1 = none */
  squash?: number;
}
export interface BipedJoints {
  pelvis: Vec3; chest: Vec3; neck: Vec3; head: Vec3;
  shoulderL: Vec3; shoulderR: Vec3; elbowL: Vec3; elbowR: Vec3; handL: Vec3; handR: Vec3;
  hipL: Vec3; hipR: Vec3; kneeL: Vec3; kneeR: Vec3; footL: Vec3; footR: Vec3;
  /** rotation frames (row-major 3x3): whole body, torso, head */
  B: M3; T: M3; H: M3;
  /** main-hand item direction in model space, lantern hang point */
  itemDir: Vec3; lantern: Vec3;
  /** helpers: torso-space / head-space point -> model space (rig units) */
  torso: (p: Vec3) => Vec3; headPt: (p: Vec3) => Vec3;
}
export const BIPED_REST: Required<BipedPose> = {
  root: [0, 0, 0], body: [0, 0, 0], lean: 0, twist: 0, tilt: 0, head: [0, 0],
  handR: [0.05, -0.27, 0.03], handL: [0.05, 0.27, 0.03], elbowR: [-0.7, -0.5, -0.3], elbowL: [-0.7, 0.5, -0.3],
  footR: [0, -0.1, 0], footL: [0, 0.1, 0], feetBody: false,
  item: [0.15, 0, 1], item2: [0.15, 0, 1], grip2: null, smear: null, smear2: null, arrow: false,
  lantern: 'hip', flare: 0, sway: 0, ground: false, squash: 1,
};
export interface BipedRig { opts: BipedOpts; build(pose?: BipedPose): Part[]; joints(pose?: BipedPose): BipedJoints; scale: number }

export function biped(opts: BipedOpts): BipedRig {
  const pr = opts.proportions ?? {};
  const kL = pr.legs ?? 1, kT = pr.torso ?? 1, kA = pr.arms ?? 1, kH = pr.head ?? 1, kW = pr.width ?? 1, kR = pr.limb ?? 1;
  const HIP = 0.47 * kL, THIGH = 0.25 * kL, SHIN = 0.25 * kL;
  const SH_Z = 0.42 * kT, SH_W = 0.2 * kW, NECK_Z = 0.5 * kT, HEAD_Z = NECK_Z + 0.2 * kH, HEAD_R = 0.2 * kH;
  const UPPER = 0.21 * kA, FORE = 0.21 * kA, ARM_R = 0.055 * kR, LEG_R = 0.066 * kR, HIP_W = 0.095 * kW;
  const natural = HIP + HEAD_Z + HEAD_R * 1.08;
  const S = (opts.height ?? 1.45) / natural;
  const M = opts.mats, head = opts.head ?? 'bald', coat = opts.coat ?? 'none';
  const hands = M.hands ?? M.skin, boots = M.boots ?? M.legs, headMat = M.head ?? M.body, coatMat = M.coat ?? M.body;
  const im: ItemMats = { ...ITEM_MATS, ...(M.item ?? {}) };
  const kind = opts.item ?? 'none';
  const mainItem: OneItem | null = kind === 'none' || kind === 'bow' ? null : kind === 'knives' ? 'knife' : kind === 'shield' ? 'sword' : kind;
  const offItem: OneItem | null = kind === 'bow' ? 'bow' : kind === 'knives' ? 'knife' : kind === 'shield' ? 'shield' : null;
  const lanternK = opts.lantern === true ? 1.3 : typeof opts.lantern === 'number' ? opts.lantern : 0;
  const eyeMat: Mat = { ...mat(M.eye ?? 'slate'), detail: true, ...(M.eye ? {} : { emissive: 0 }) };

  function solve(pose?: BipedPose): { j: BipedJoints; p: Required<BipedPose> } {
    const p: Required<BipedPose> = { ...BIPED_REST, ...(pose ?? {}) };
    const B = euler(p.body[0], p.body[1], p.body[2]);
    const T = mmul(B, euler(p.twist, p.lean, p.tilt));
    const H = mmul(T, euler(p.head[0], p.head[1], 0));
    const pelvis: Vec3 = [p.root[0], p.root[1], HIP + p.root[2]];
    const torso = (v: Vec3) => v3.add(pelvis, mvec(T, v));
    const bodyPt = (v: Vec3) => v3.add(pelvis, mvec(B, v));
    const headC = torso([0.02, 0, HEAD_Z]);
    const headPt = (v: Vec3) => v3.add(headC, mvec(H, v));
    const shoulderR = torso([0, -SH_W, SH_Z]), shoulderL = torso([0, SH_W, SH_Z]);
    const itemDir = v3.norm(mvec(T, p.item));
    const aR = ik2(shoulderR, torso(p.handR), UPPER, FORE, mvec(T, p.elbowR));
    let targetL = torso(p.handL);
    if (p.grip2 !== null && mainItem) targetL = v3.add(aR.end, v3.mul(itemDir, p.grip2));
    const aL = ik2(shoulderL, targetL, UPPER, FORE, mvec(T, p.elbowL));
    const hipR = bodyPt([0, -HIP_W, 0]), hipL = bodyPt([0, HIP_W, 0]);
    const ankle = (f: Vec3): Vec3 => p.feetBody ? bodyPt([f[0], f[1], f[2] + 0.05 - HIP]) : [f[0], f[1], f[2] + 0.05];
    const knee: Vec3 = mvec(B, [1, 0, 0.25]);
    const lR = ik2(hipR, ankle(p.footR), THIGH, SHIN, knee), lL = ik2(hipL, ankle(p.footL), THIGH, SHIN, knee);
    const j: BipedJoints = {
      pelvis, chest: torso([0, 0, SH_Z * 0.6]), neck: torso([0, 0, NECK_Z]), head: headC,
      shoulderL, shoulderR, elbowL: aL.mid, elbowR: aR.mid, handL: aL.end, handR: aR.end,
      hipL, hipR, kneeL: lL.mid, kneeR: lR.mid, footL: lL.end, footR: lR.end,
      B, T, H, itemDir, lantern: bodyPt([0.03 - p.sway * 0.03, HIP_W + 0.13 + Math.abs(p.sway) * 0.02, 0.0]),
      torso, headPt,
    };
    return { j, p };
  }

  function build(pose?: BipedPose): Part[] {
    const { j, p } = solve(pose);
    const { T, B, H } = j;
    const out: Part[] = [];
    const tpart = (q: Part): Part => ({ ...q, pos: j.torso(q.pos), m: mmul(T, partMatrix(q)) });
    const hpart = (q: Part): Part => ({ ...q, pos: j.headPt(q.pos), m: mmul(H, partMatrix(q)) });
    const bpart = (q: Part): Part => ({ ...q, pos: v3.add(j.pelvis, mvec(B, q.pos)), m: mmul(B, partMatrix(q)) });
    const fwd = mvec(B, [1, 0, 0]);

    // ---- legs ----
    for (const side of [0, 1]) {
      const hip = side ? j.hipL : j.hipR, kn = side ? j.kneeL : j.kneeR, ft = side ? j.footL : j.footR;
      out.push(limb(hip, kn, LEG_R, M.legs), limb(kn, ft, LEG_R * 0.95, coat === 'robe' ? M.legs : boots));
      out.push(ell([ft[0] + fwd[0] * 0.045, ft[1] + fwd[1] * 0.045, ft[2] + fwd[2] * 0.045 - 0.012], [0.2, 0.125, 0.1], boots, undefined));
      out[out.length - 1].m = B;
    }
    // ---- torso ----
    out.push(tpart(ell([0, 0, 0.2 * kT], [0.25 * kW, 0.37 * kW, 0.5 * kT], M.body)));
    out.push(tpart(ell([0, 0, SH_Z - 0.04], [0.25 * kW, 0.47 * kW, 0.2], M.body)));
    out.push(bpart(ell([0, 0, 0.0], [0.24 * kW, 0.33 * kW, 0.2], coat === 'none' ? M.legs : coatMat)));
    if (M.belt) out.push(tpart(cyl([0, 0, 0.05], [0.285 * kW, 0.385 * kW, 0.05], M.belt)));
    // ---- coat skirt / robe / apron (hangs from the pelvis, takes a third of the torso lean) ----
    if (coat === 'long' || coat === 'robe') {
      const C = mmul(B, euler(p.twist * 0.5, p.lean * 0.3, p.tilt * 0.3));
      const hem = coat === 'robe' ? -(HIP + p.root[2]) + 0.03 : -0.25 * kL;
      const top = 0.42 * kT, hgt = top - hem, w = (coat === 'robe' ? 0.6 : 0.5) * kW, d = (coat === 'robe' ? 0.54 : 0.44) * kW;
      const cpart = (q: Part): Part => ({ ...q, pos: v3.add(j.pelvis, mvec(C, q.pos)), m: mmul(C, partMatrix(q)) });
      out.push(cpart(cone([-0.01, 0, hem + hgt / 2], [d, w, hgt], coatMat)));
      if (M.trim) {
        out.push(cpart(cyl([-0.01, 0, hem + 0.03], [d * 0.985, w * 0.985, 0.055], M.trim)));
        // front placket: a strip down the opening of the coat
        const f0 = 1 - 0.26 / hgt;
        out.push(cpart(slab([d / 2 * f0 + 0.012, 0, hem + 0.26], [d / 2 * 0.98 + 0.012, 0, hem + 0.05], 0.05, 0.03, M.trim, [0, 1, 0])));
      }
    }
    if (coat === 'apron' && M.apron) {
      out.push(tpart(box([0.115 * kW, 0, 0.06], [0.05, 0.26 * kW, 0.34], M.apron)));
      out.push(bpart(box([0.125 * kW, 0, -0.14], [0.05, 0.3 * kW, 0.22], M.apron)));
    }
    if (opts.cape && M.cape) {
      const sw = p.sway * 0.1;
      out.push(tpart(slab([-0.13, 0, SH_Z + 0.02], [-0.2 - Math.abs(sw) - p.lean * 0.002, sw, -0.2], 0.46 * kW, 0.06, M.cape, [0, 1, 0])));
    }
    // ---- scarf ----
    if (opts.scarf && M.scarf) {
      out.push(tpart(cyl([0.01, 0, NECK_Z - 0.035], [0.3, 0.34, 0.1], M.scarf)));
      const a = j.torso([-0.1, 0.1, NECK_Z - 0.04]), b = j.torso([-0.17 - Math.abs(p.sway) * 0.06, 0.12 - p.sway * 0.14, NECK_Z - 0.3 + Math.abs(p.sway) * 0.08]);
      out.push(limb(a, b, 0.045, M.scarf));
    }
    // ---- head ----
    const hr = HEAD_R * 2;
    if (head === 'hood') {
      out.push(hpart(ell([-0.025, 0, 0.015], [hr * 1.16, hr * 1.12, hr * 1.14], headMat)));
      out.push(hpart(ell([0.075, 0, -0.035], [hr * 0.78, hr * 0.74, hr * 0.8], shade(M.skin, -0.6))));
      out.push(hpart(taper([-0.1, 0, 0.13], [-0.27, 0, 0.2], 0.1, headMat)));
    } else {
      out.push(hpart(ell([0, 0, 0], [hr, hr * 0.96, hr * 1.04], M.skin)));
      if (head === 'hair' || head === 'bun') out.push(hpart(ell([-0.035, 0, 0.035], [hr * 1.04, hr * 1.06, hr * 1.02], headMat)));
      if (head === 'bun') out.push(hpart(ell([-0.17, 0, 0.15], [0.17, 0.17, 0.17], headMat)));
      if (head === 'hat') {
        out.push(hpart(cyl([0, 0, 0.1], [hr * 1.75, hr * 1.75, 0.05], headMat)));
        out.push(hpart(cyl([-0.01, 0, 0.19], [hr * 0.95, hr * 0.95, 0.16], headMat)));
      }
      if (head === 'veil') {
        out.push(hpart(ell([-0.03, 0, 0.03], [hr * 1.14, hr * 1.14, hr * 1.1], headMat)));
        out.push(hpart(cone([-0.05, 0, -0.1], [hr * 1.5, hr * 1.5, 0.5], headMat)));
      }
    }
    if (opts.eyes ?? head !== 'veil') {
      const ex = head === 'hood' ? 0.075 + hr * 0.39 - 0.02 : HEAD_R - 0.02;
      out.push(hpart(box([ex, 0.075 * kH, -0.02], [0.05, 0.055, 0.075], eyeMat)), hpart(box([ex, -0.075 * kH, -0.02], [0.05, 0.055, 0.075], eyeMat)));
    }
    // ---- arms ----
    out.push(limb(j.shoulderR, j.elbowR, ARM_R, M.body), limb(j.elbowR, j.handR, ARM_R * 0.92, M.body), ell(j.handR, [0.125, 0.125, 0.125], hands));
    out.push(limb(j.shoulderL, j.elbowL, ARM_R, M.body), limb(j.elbowL, j.handL, ARM_R * 0.92, M.body), ell(j.handL, [0.125, 0.125, 0.125], hands));
    // ---- held items ----
    const sideOf = (d: Vec3): Vec3 => { const s = v3.cross(d, mvec(T, [0, 1, 0])); return v3.len(s) < 0.05 ? mvec(T, [1, 0, 0]) : v3.norm(s); };
    if (mainItem) {
      const d = j.itemDir;
      // blades show their flat to the swing plane; hooks & hammer heads lie across it
      const side = mainItem === 'sword' ? v3.norm(v3.cross(sideOf(d), d)) : sideOf(d);
      out.push(...heldItem(mainItem, j.handR, d, side, im));
      if (p.smear) out.push(...smearArc(j.handR, v3.norm(mvec(T, p.smear)), d, ITEM_REACH[mainItem]));
    }
    if (offItem) {
      const d2 = v3.norm(mvec(T, p.item2));
      if (offItem === 'bow') {
        // the arrow flies where the BODY faces (archers stand side-on: the torso twist must not turn the shot)
        const aim = v3.norm(v3.sub(fwd, v3.mul(d2, v3.dot(fwd, d2))));
        out.push(...heldItem('bow', j.handL, d2, aim, im, p.arrow ? j.handR : null));
        if (p.arrow) { const tip = v3.add(j.handL, v3.mul(aim, 0.16)); out.push(rod(j.handR, tip, 0.022, im.shaft), taper(tip, v3.add(tip, v3.mul(aim, 0.1)), 0.04, im.metal)); }
      } else if (offItem === 'shield') {
        out.push(...heldItem('shield', v3.mid(j.elbowL, j.handL), d2, v3.norm(mvec(T, [0.75, 0.66, 0])), im));
      } else {
        out.push(...heldItem(offItem, j.handL, d2, v3.norm(v3.cross(sideOf(d2), d2)), im));
        if (p.smear2) out.push(...smearArc(j.handL, v3.norm(mvec(T, p.smear2)), d2, ITEM_REACH[offItem]));
      }
    }
    // ---- lantern ----
    if (lanternK) {
      const lit = p.lantern !== 'out', k = lanternK;
      const lh = p.lantern === 'hand' ? j.handL : p.lantern === 'handR' ? j.handR : null;
      const top: Vec3 = lh ? [lh[0], lh[1], lh[2] - 0.05] : j.lantern;
      const c: Vec3 = [top[0], top[1], top[2] - 0.085 * k];
      out.push(cyl([c[0], c[1], c[2] + 0.06 * k], [0.1 * k, 0.1 * k, 0.035 * k], 'brass'));
      out.push(ell([c[0], c[1], c[2] + 0.09 * k], [0.05 * k, 0.05 * k, 0.05 * k], 'brass'));
      out.push(box(c, [0.085 * k, 0.085 * k, 0.1 * k], lit ? glow('flame', 4) : shade('slate', 0), [45, 0, 0]));
      out.push(cyl([c[0], c[1], c[2] - 0.062 * k], [0.105 * k, 0.105 * k, 0.03 * k], 'brass'));
      if (lit && p.flare > 0) {
        const r = 0.1 + p.flare * 0.12, g: Mat = { ramp: 'flame', emissive: 3, outline: false };
        for (const d of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.7, 0.7, 0], [0.7, -0.7, 0]] as Vec3[]) {
          out.push(limb(v3.add(c, v3.mul(d, 0.09)), v3.add(c, v3.mul(d, 0.09 + r)), 0.022, g), limb(v3.sub(c, v3.mul(d, 0.09)), v3.sub(c, v3.mul(d, 0.09 + r)), 0.022, g));
        }
        out.push(ell(c, [0.17 * k, 0.17 * k, 0.17 * k], glow('flame', 4, false)));
      }
    }
    if (opts.extras) out.push(...opts.extras(j, p));
    let all = out;
    if (p.squash !== 1) all = xform(all, { scale: [1 / Math.sqrt(p.squash), 1 / Math.sqrt(p.squash), p.squash] });
    all = xform(all, { scale: S });
    if (p.ground) { const lo = lowestZ(all); all = xform(all, { pos: [0, 0, -lo] }); }
    return all;
  }
  return { opts, build, joints: (pose) => solve(pose).j, scale: S };
}

/** Bright crescent between where the item tip WAS (`from`) and where it is (`to`); fades toward the tail. */
export function smearArc(hand: Vec3, from: Vec3, to: Vec3, reach: number, ramp: RampName = 'salt'): Part[] {
  const out: Part[] = [], N = 6;
  let prev: Vec3 | null = null;
  for (let k = 0; k <= N; k++) {
    const t = k / N, d = v3.norm(v3.lerp(from, to, t));
    const pt = v3.add(hand, v3.mul(d, reach * (0.94 + 0.06 * t)));
    if (prev) out.push(limb(prev, pt, 0.018 + 0.034 * t, { ramp, emissive: t > 0.66 ? 4 : t > 0.33 ? 3 : 2, outline: false }));
    prev = pt;
  }
  return out;
}

// =====================================================================================
// QUADRUPED
// =====================================================================================
export interface QuadMats { body: MatLike; belly?: MatLike; legs?: MatLike; head?: MatLike; snout?: MatLike; mane?: MatLike; tail?: MatLike; eye?: MatLike; horn?: MatLike; paws?: MatLike }
export interface QuadOpts {
  /** shoulder height and nose-to-rump body length in world units */
  height?: number; length?: number;
  /** body thickness (fraction of length), head size, snout length, leg thickness, neck length multipliers */
  girth?: number; headSize?: number; snout?: number; legThick?: number; neck?: number;
  /** how high the head is carried at rest, -1 (grazing) .. 1 (proud) */
  carriage?: number;
  mats: QuadMats;
  ears?: 'point' | 'round' | 'none';
  tail?: 'none' | 'brush' | 'stub' | 'whip';
  /** row of spikes / bristles along neck and back */
  mane?: { count: number; size: number; spread?: number };
  tusks?: boolean; horns?: boolean;
  /** hump over the shoulders (boars, bison): extra height fraction */
  hump?: number;
  extras?: (j: QuadJoints, pose: Required<QuadPose>) => Part[];
}
export interface QuadPose {
  root?: Vec3;
  /** body rotation [yaw, pitch (nose down +), roll] */
  body?: Vec3;
  /** head [yaw (left +), pitch (down +)] and an extra offset of the head (body space) */
  head?: [number, number]; headOff?: Vec3;
  /** jaw 0..1 open */
  jaw?: number;
  /** foot offsets from rest [forward, left, up] for front-left, front-right, back-left, back-right */
  fl?: Vec3; fr?: Vec3; bl?: Vec3; br?: Vec3;
  /** feet tumble with the body (falls) */
  feetBody?: boolean;
  /** tail [yaw, pitch up +] */
  tail?: [number, number];
  /** mane bristle 0..2 (1 = rest) */
  bristle?: number;
  ground?: boolean; squash?: number;
}
export interface QuadJoints { body: Vec3; shoulder: Vec3; rump: Vec3; head: Vec3; nose: Vec3; feet: Vec3[]; B: M3; H: M3; bodyPt: (p: Vec3) => Vec3; headPt: (p: Vec3) => Vec3 }
export const QUAD_REST: Required<QuadPose> = { root: [0, 0, 0], body: [0, 0, 0], head: [0, 0], headOff: [0, 0, 0], jaw: 0, fl: [0, 0, 0], fr: [0, 0, 0], bl: [0, 0, 0], br: [0, 0, 0], feetBody: false, tail: [0, 0], bristle: 1, ground: false, squash: 1 };
export interface QuadRig { opts: QuadOpts; build(pose?: QuadPose): Part[]; joints(pose?: QuadPose): QuadJoints }

export function quadruped(opts: QuadOpts): QuadRig {
  const Ht = opts.height ?? 0.7, Ln = opts.length ?? 1.1, G = (opts.girth ?? 0.34) * Ln, hs = (opts.headSize ?? 1) * 0.3, sn = (opts.snout ?? 1) * 0.2;
  const lt = (opts.legThick ?? 1) * 0.055, nk = (opts.neck ?? 1) * 0.2, car = opts.carriage ?? 0.2;
  const M = opts.mats, legs = M.legs ?? M.body, headM = M.head ?? M.body, snoutM = M.snout ?? headM, tailM = M.tail ?? M.body;
  const hx = Ln * 0.3, wy = G * 0.36, legLen = Ht - G * 0.25, seg = legLen * 0.53;
  const eyeMat: Mat = M.eye ? { ...mat(M.eye), detail: true } : { ramp: 'slate', emissive: 0, detail: true };

  function solve(pose?: QuadPose): { j: QuadJoints; p: Required<QuadPose> } {
    const p: Required<QuadPose> = { ...QUAD_REST, ...(pose ?? {}) };
    const B = euler(p.body[0], p.body[1], p.body[2]);
    const c: Vec3 = [p.root[0], p.root[1], Ht + p.root[2]];
    const bodyPt = (v: Vec3) => v3.add(c, mvec(B, v));
    const H = mmul(B, euler(p.head[0], p.head[1] - car * 25, 0));
    const neckBase = bodyPt([hx + 0.02, 0, G * 0.18 + (opts.hump ?? 0) * G * 0.3]);
    const head = v3.add(v3.add(neckBase, mvec(B, p.headOff)), mvec(mmul(B, euler(p.head[0] * 0.5, p.head[1] * 0.6, 0)), [nk * 0.9 + hs * 0.25, 0, nk * (0.35 + car * 0.9)]));
    const headPt = (v: Vec3) => v3.add(head, mvec(H, v));
    const rest: Vec3[] = [[hx, wy, 0], [hx, -wy, 0], [-hx, wy, 0], [-hx, -wy, 0]];
    const offs = [p.fl, p.fr, p.bl, p.br];
    const feet = rest.map((r, i): Vec3 => p.feetBody ? bodyPt([r[0] + offs[i][0], r[1] + offs[i][1], offs[i][2] - Ht + 0.04]) : [r[0] + offs[i][0], r[1] + offs[i][1], offs[i][2] + 0.04]);
    return { j: { body: c, shoulder: bodyPt([hx, 0, 0]), rump: bodyPt([-hx, 0, 0]), head, nose: headPt([hs * 0.5 + sn, 0, -hs * 0.1]), feet, B, H, bodyPt, headPt }, p };
  }

  function build(pose?: QuadPose): Part[] {
    const { j, p } = solve(pose); const { B, H } = j; const out: Part[] = [];
    const bpart = (q: Part): Part => ({ ...q, pos: j.bodyPt(q.pos), m: mmul(B, partMatrix(q)) });
    const hpart = (q: Part): Part => ({ ...q, pos: j.headPt(q.pos), m: mmul(H, partMatrix(q)) });
    // ---- trunk: chest, barrel, haunch ----
    const hump = (opts.hump ?? 0) * G;
    out.push(bpart(ell([hx * 0.75, 0, 0.02 + hump * 0.3], [Ln * 0.46, G * 0.98, G * 1.04 + hump], M.body)));
    out.push(bpart(ell([0, 0, 0], [Ln * 0.62, G * 0.86, G * 0.88], M.belly ?? M.body)));
    out.push(bpart(ell([-hx * 0.8, 0, 0.01], [Ln * 0.42, G * 0.92, G * 0.96], M.body)));
    // ---- legs ----
    for (let i = 0; i < 4; i++) {
      const front = i < 2, left = i % 2 === 0;
      const top = j.bodyPt([front ? hx : -hx, (left ? 1 : -1) * wy, -G * 0.2]);
      const k = ik2(top, j.feet[i], seg, seg, mvec(B, front ? [-0.6, 0, -0.2] : [-1, 0, 0.3]));
      out.push(limb(top, k.mid, lt * 1.25, legs), limb(k.mid, k.end, lt, legs));
      const paw = ell([k.end[0] + 0.03, k.end[1], k.end[2] - 0.01], [lt * 3.2, lt * 2.4, lt * 1.8], M.paws ?? legs); paw.m = B; out.push(paw);
    }
    // ---- neck + head ----
    const nb = j.bodyPt([hx + 0.02, 0, G * 0.16 + hump * 0.3]);
    out.push(limb(nb, j.head, G * 0.3, M.body));
    out.push(hpart(ell([0, 0, 0], [hs * 1.1, hs * 0.95, hs * 0.9], headM)));
    out.push(hpart(ell([hs * 0.42 + sn * 0.45, 0, -hs * 0.1 + p.jaw * 0.02], [sn * 1.5 + hs * 0.3, hs * 0.55, hs * 0.42], snoutM)));
    out.push(hpart(ell([hs * 0.38 + sn * 0.4, 0, -hs * 0.3 - p.jaw * hs * 0.4], [sn * 1.3 + hs * 0.2, hs * 0.42, hs * 0.2], shade(snoutM, -1))));
    if (p.jaw > 0.3) out.push(hpart(ell([hs * 0.4 + sn * 0.5, 0, -hs * 0.22 - p.jaw * hs * 0.14], [sn * 1.1, hs * 0.3, p.jaw * hs * 0.3], glow('blood', 2))));
    out.push(hpart(ell([hs * 0.5 + sn * 1.15, 0, -hs * 0.04], [0.07, 0.08, 0.07], { ramp: 'slate', emissive: 0, detail: true })));
    out.push(hpart(box([hs * 0.36, hs * 0.36, hs * 0.14], [0.05, 0.05, 0.06], eyeMat)), hpart(box([hs * 0.36, -hs * 0.36, hs * 0.14], [0.05, 0.05, 0.06], eyeMat)));
    if (opts.ears === 'point') out.push(hpart(taper([-hs * 0.15, hs * 0.3, hs * 0.3], [-hs * 0.3, hs * 0.42, hs * 0.95], hs * 0.24, headM)), hpart(taper([-hs * 0.15, -hs * 0.3, hs * 0.3], [-hs * 0.3, -hs * 0.42, hs * 0.95], hs * 0.24, headM)));
    if (opts.ears === 'round') out.push(hpart(ell([-hs * 0.2, hs * 0.42, hs * 0.38], [hs * 0.2, hs * 0.4, hs * 0.44], headM)), hpart(ell([-hs * 0.2, -hs * 0.42, hs * 0.38], [hs * 0.2, hs * 0.4, hs * 0.44], headM)));
    if (opts.tusks) for (const s of [1, -1]) out.push(hpart(taper([hs * 0.5 + sn * 0.5, s * hs * 0.26, -hs * 0.22], [hs * 0.6 + sn * 0.9, s * hs * 0.44, hs * 0.2], 0.035, M.horn ?? 'bone')));
    if (opts.horns) for (const s of [1, -1]) out.push(hpart(taper([-hs * 0.05, s * hs * 0.3, hs * 0.35], [hs * 0.25, s * hs * 0.7, hs * 1.1], 0.045, M.horn ?? 'bone')));
    // ---- mane: bristles from the poll down the spine ----
    if (opts.mane) {
      const mm = M.mane ?? M.body, n = opts.mane.count, sz = opts.mane.size * (0.75 + 0.25 * p.bristle), spread = opts.mane.spread ?? 0.6;
      for (let k = 0; k < n; k++) {
        const t = n === 1 ? 0 : k / (n - 1);
        const base = t < 0.3 ? v3.lerp(j.head, nb, t / 0.3) : j.bodyPt([lerp(hx, -hx * (spread * 2 - 1), (t - 0.3) / 0.7), 0, G * 0.36 + hump * 0.8 * (1 - (t - 0.3) / 0.7)]);
        const up = mvec(B, [-0.35 - 0.3 * t, (k % 2 ? 0.35 : -0.35), 0.9]);
        const b0 = v3.add(base, [0, 0, t < 0.3 ? G * 0.2 : 0]);
        out.push(taper(b0, v3.add(b0, v3.mul(v3.norm(up), sz * (1 - 0.35 * t))), sz * 0.3, mm));
      }
    }
    // ---- tail ----
    if (opts.tail && opts.tail !== 'none') {
      const tb = j.bodyPt([-hx - Ln * 0.17, 0, G * 0.16]);
      const TM = mmul(B, euler(p.tail[0], -(110 - p.tail[1]), 0));
      const len = opts.tail === 'stub' ? Ln * 0.12 : opts.tail === 'whip' ? Ln * 0.42 : Ln * 0.36;
      const tip = v3.add(tb, mvec(TM, [0, 0, len]));
      if (opts.tail === 'brush') { out.push(limb(tb, v3.lerp(tb, tip, 0.5), G * 0.14, tailM), ell(v3.lerp(tb, tip, 0.72), [G * 0.4, G * 0.4, len * 0.7], tailM)); out[out.length - 1].m = TM; }
      else out.push(limb(tb, tip, opts.tail === 'stub' ? G * 0.12 : G * 0.08, tailM));
    }
    if (opts.extras) out.push(...opts.extras(j, p));
    let all = out;
    if (p.squash !== 1) all = xform(all, { scale: [1 / Math.sqrt(p.squash), 1 / Math.sqrt(p.squash), p.squash] });
    if (p.ground) { const lo = lowestZ(all); all = xform(all, { pos: [0, 0, -lo] }); }
    return all;
  }
  return { opts, build, joints: (pose) => solve(pose).j };
}

// =====================================================================================
// READY-MADE MOB ANIMATION LIBRARIES (tier-1 timings)
//   idle 4f loop 5fps · walk 6f loop 10fps · windup 2f loop 8fps · attack 5f (hit 2, recover 3) · hit 2f · die 5f
// =====================================================================================
export interface BipedMobAnimOpts {
  /** swing = one-handed sideways, chop = overhead two-handed, thrust = lunge, claw = both hands rake, cast = raise & release */
  attack?: 'swing' | 'chop' | 'thrust' | 'claw' | 'cast';
  /** march = upright; shamble = bowed, dragging; prowl = crouched */
  gait?: 'march' | 'shamble' | 'prowl';
  /** stance the animations are layered on (item grip etc.) */
  base?: BipedPose;
}
export function bipedMobAnims(o: BipedMobAnimOpts = {}): Record<string, AnimDef<BipedPose>> {
  const gait = o.gait ?? 'march', atk = o.attack ?? 'swing';
  const stoop = gait === 'shamble' ? 16 : gait === 'prowl' ? 24 : 3, sink = gait === 'prowl' ? -0.1 : gait === 'shamble' ? -0.03 : 0;
  const nod = gait === 'shamble' ? 28 : 5;
  const hang: BipedPose = gait === 'shamble' ? { handR: [0.2, -0.2, 0.04], handL: [0.24, 0.2, 0.08] } : gait === 'prowl' ? { handR: [0.2, -0.26, 0.12], handL: [0.2, 0.26, 0.12] } : {};
  const base: BipedPose = { lean: stoop, root: [0, 0, sink], head: [0, nod], ...hang, ...(o.base ?? {}) };
  const hR = base.handR ?? BIPED_REST.handR, hL = base.handL ?? BIPED_REST.handL;
  const two = atk === 'chop';
  const walk = (i: number, n: number): BipedPose => {
    const ph = (i / n) * Math.PI * 2, c = Math.cos(ph), s = Math.sin(ph), st = gait === 'shamble' ? 0.13 : 0.19;
    return {
      ...base, root: [0, 0, sink - 0.035 * c * c], tilt: gait === 'shamble' ? s * 5 : 0, twist: c * 6, sway: -s * 0.6,
      footL: [st * c, 0.1, Math.max(0, -s) * 0.11], footR: [-st * c, -0.1, Math.max(0, s) * 0.11],
      handR: [hR[0] + 0.1 * c, hR[1], hR[2] + 0.01], handL: [hL[0] - 0.1 * c, hL[1], hL[2] + 0.01],
    };
  };
  const wind: BipedPose = atk === 'chop' ? { ...base, lean: stoop - 14, handR: [-0.02, -0.16, 0.72], item: [-0.55, 0, 0.85], grip2: 0.16, root: [-0.04, 0, sink] }
    : atk === 'thrust' ? { ...base, twist: -30, handR: [-0.12, -0.26, 0.3], item: [1, 0, 0.05], root: [-0.06, 0, sink - 0.03] }
    : atk === 'claw' ? { ...base, lean: stoop - 12, handR: [0.02, -0.34, 0.6], handL: [0.02, 0.34, 0.6], root: [-0.05, 0, sink] }
    : atk === 'cast' ? { ...base, lean: stoop - 8, handR: [0.1, -0.2, 0.78], handL: [0.1, 0.2, 0.78], item: [0, 0, 1] }
    : { ...base, twist: -34, lean: stoop - 4, handR: [-0.14, -0.3, 0.5], item: [-0.6, -0.4, 0.7], root: [-0.04, 0, sink] };
  const strike: BipedPose = atk === 'chop' ? { ...base, lean: stoop + 30, handR: [0.38, -0.1, 0.16], item: [0.9, 0, -0.35], grip2: 0.16, smear: [0.1, 0, 1], root: [0.12, 0, sink - 0.07], footR: [0.16, -0.1, 0] }
    : atk === 'thrust' ? { ...base, twist: 24, lean: stoop + 16, handR: [0.42, -0.12, 0.3], item: [1, 0, 0], root: [0.16, 0, sink - 0.05], footR: [0.2, -0.1, 0] }
    : atk === 'claw' ? { ...base, lean: stoop + 26, handR: [0.4, -0.08, 0.2], handL: [0.4, 0.08, 0.2], root: [0.14, 0, sink - 0.05], footL: [0.16, 0.1, 0] }
    : atk === 'cast' ? { ...base, lean: stoop + 12, handR: [0.38, -0.14, 0.4], handL: [0.38, 0.14, 0.4], item: [0.9, 0, 0.4], root: [0.05, 0, sink] }
    : { ...base, twist: 34, lean: stoop + 14, handR: [0.38, 0.02, 0.3], item: [0.85, 0.5, -0.1], smear: [0.2, -0.8, 0.5], root: [0.12, 0, sink - 0.03], footR: [0.17, -0.1, 0] };
  const after: BipedPose = { ...mixPose({ ...BIPED_REST, ...strike }, { ...BIPED_REST, ...base }, 0.25), smear: null, lean: ((strike.lean ?? 0) + 8), twist: (strike.twist ?? 0) * 1.25 };
  return {
    idle: { frames: 4, fps: 5, loop: true, pose: i => ({ ...base, root: [0, 0, sink + [0, -0.02, -0.045, -0.02][i]], lean: stoop + [0, 1, 2, 1][i], sway: [0, 0.2, 0.3, 0.1][i] }) },
    walk: { frames: 6, fps: gait === 'shamble' ? 7 : 10, loop: true, pose: walk },
    windup: { frames: 2, fps: 8, loop: true, pose: i => ({ ...wind, root: [(wind.root?.[0] ?? 0) - i * 0.015, 0, (wind.root?.[2] ?? 0) - i * 0.02] }) },
    attack: { frames: 5, fps: 12, loop: false, hitFrame: 2, recoverFrame: 3, pose: poseSeq<BipedPose>(base, [mixPose({ ...BIPED_REST, ...base }, { ...BIPED_REST, ...wind }, 0.7), wind, strike, after, mixPose({ ...BIPED_REST, ...after }, { ...BIPED_REST, ...base }, 0.7)]) },
    hit: { frames: 2, fps: 8, loop: false, pose: poseSeq<BipedPose>(base, [{ lean: stoop - 24, root: [-0.08, 0, sink - 0.02], head: [0, -15], handR: [0.1, -0.36, 0.3], handL: [0.1, 0.36, 0.3] }, { lean: stoop - 10, root: [-0.05, 0, sink] }]) },
    die: { frames: 5, fps: 8, loop: false, pose: poseSeq<BipedPose>(base, [
      { lean: stoop - 26, root: [-0.06, 0, sink], head: [0, -20], handR: [0.05, -0.38, 0.34], handL: [0.05, 0.38, 0.34] },
      { lean: -10, root: [-0.1, 0, -0.16], head: [0, 10], footR: [0.1, -0.12, 0], footL: [0.06, 0.12, 0] },
      { body: [0, -55, 0], lean: 10, root: [-0.16, 0, 0], feetBody: true, ground: true, footR: [0.12, -0.1, 0.08], footL: [0.02, 0.12, 0.04], handR: [-0.05, -0.36, 0.3], handL: [-0.05, 0.36, 0.2], head: [0, 0] },
      { body: [0, -90, 0], lean: 0, root: [-0.22, 0, 0], feetBody: true, ground: true, footR: [0.04, -0.12, 0.03], footL: [0, 0.12, 0.03], handR: [0, -0.4, 0.3], handL: [0.02, 0.38, 0.14], head: [20, 0] },
      { body: [0, -90, 0], lean: 0, root: [-0.22, 0, 0], feetBody: true, ground: true, squash: 0.85, footR: [0.04, -0.14, 0.03], footL: [0, 0.14, 0.03], handR: [0, -0.42, 0.26], handL: [0.02, 0.4, 0.1], head: [25, 0] },
    ]) },
  };
}

export interface QuadMobAnimOpts { attack?: 'bite' | 'pounce' | 'gore'; base?: QuadPose; stride?: number }
export function quadMobAnims(o: QuadMobAnimOpts = {}): Record<string, AnimDef<QuadPose>> {
  const base: QuadPose = o.base ?? {}, atk = o.attack ?? 'bite', st = o.stride ?? 0.16;
  const gaitPose = (i: number, n: number, stride: number, bounce: number): QuadPose => {
    const ph = (i / n) * Math.PI * 2, c = Math.cos(ph), s = Math.sin(ph);
    const a: Vec3 = [stride * c, 0, Math.max(0, -s) * 0.1], b: Vec3 = [-stride * c, 0, Math.max(0, s) * 0.1];
    return { ...base, root: [0, 0, -bounce * c * c], body: [0, s * 2.5, 0], fl: a, br: a, fr: b, bl: b, head: [0, 4 + c * 3], tail: [s * 16, 6] };
  };
  const wind: QuadPose = atk === 'gore' ? { ...base, root: [-0.1, 0, -0.06], body: [0, 12, 0], head: [0, 34], fl: [0.04, 0, 0], fr: [-0.04, 0, 0], bristle: 1.8, tail: [0, 50] }
    : { ...base, root: [-0.13, 0, -0.1], body: [0, -9, 0], head: [0, 12], jaw: 0.5, fl: [0.06, 0, 0], fr: [0.06, 0, 0], bl: [0.05, 0, 0], br: [0.05, 0, 0], bristle: 2, tail: [0, 40] };
  const strike: QuadPose = atk === 'pounce' ? { ...base, root: [0.3, 0, 0.14], body: [0, -14, 0], head: [0, 8], jaw: 1, fl: [0.42, 0, 0.26], fr: [0.46, 0, 0.3], bl: [0.04, 0, 0], br: [0.06, 0, 0.02], tail: [0, -20], squash: 0.94 }
    : atk === 'gore' ? { ...base, root: [0.26, 0, 0.02], body: [0, -8, 0], head: [0, -26], headOff: [0.05, 0, 0.04], fl: [0.3, 0, 0.06], fr: [0.34, 0, 0.1], bl: [0.06, 0, 0], br: [0.02, 0, 0], bristle: 1.6, tail: [0, 30] }
    : { ...base, root: [0.24, 0, -0.03], body: [0, 7, 0], head: [0, -6], headOff: [0.1, 0, 0], jaw: 1, fl: [0.3, 0, 0], fr: [0.26, 0, 0.05], bl: [0.03, 0, 0], br: [0.05, 0, 0], tail: [0, -10], bristle: 1.6 };
  const after: QuadPose = { ...strike, root: [(strike.root?.[0] ?? 0) * 0.8, 0, -0.05], jaw: 0.1, body: [0, 6, 0], head: [0, 14], headOff: [0, 0, 0], fl: [0.2, 0, 0], fr: [0.16, 0, 0], squash: 1 };
  return {
    idle: { frames: 4, fps: 5, loop: true, pose: i => ({ ...base, root: [0, 0, [0, -0.015, -0.03, -0.015][i]], head: [[0, 0, 8, 8][i], [2, 4, 5, 3][i]], tail: [[-8, 0, 8, 0][i], 0] }) },
    walk: { frames: 6, fps: 10, loop: true, pose: (i, n) => gaitPose(i, n, st, 0.03) },
    windup: { frames: 2, fps: 8, loop: true, pose: i => ({ ...wind, root: [(wind.root?.[0] ?? 0) - i * 0.02, 0, (wind.root?.[2] ?? 0) - i * 0.015] }) },
    attack: { frames: 5, fps: 12, loop: false, hitFrame: 2, recoverFrame: 3, pose: poseSeq<QuadPose>(base, [{ ...wind, root: [-0.07, 0, -0.06] }, wind, strike, after, { ...base, root: [0.06, 0, -0.02], head: [0, 8] }]) },
    hit: { frames: 2, fps: 8, loop: false, pose: poseSeq<QuadPose>(base, [{ root: [-0.1, 0, 0.03], body: [0, -10, 8], head: [20, -14], jaw: 0.6, fl: [0.04, 0, 0.08], tail: [20, -30] }, { root: [-0.06, 0, -0.03], body: [0, 3, 3], head: [8, 6] }]) },
    die: { frames: 5, fps: 8, loop: false, pose: poseSeq<QuadPose>(base, [
      { root: [-0.08, 0, 0.04], body: [0, -12, 10], head: [20, -20], jaw: 1, fl: [0.02, 0, 0.1], tail: [10, -30] },
      { root: [-0.06, 0, -0.14], body: [0, 6, 28], head: [10, 20], jaw: 0.6, fl: [0.1, 0.06, 0], fr: [0.12, 0, 0], bl: [-0.08, 0.05, 0], br: [-0.06, 0, 0] },
      { body: [0, 4, 62], head: [0, 26], jaw: 0.4, feetBody: true, ground: true, fl: [0.1, 0, 0.3], fr: [0.14, 0, 0.36], bl: [-0.1, 0, 0.3], br: [-0.06, 0, 0.36], tail: [0, -50] },
      { body: [0, 0, 86], head: [0, 30], jaw: 0.3, feetBody: true, ground: true, fl: [0.16, 0, 0.32], fr: [0.2, 0, 0.4], bl: [-0.14, 0, 0.32], br: [-0.1, 0, 0.4], tail: [0, -70] },
      { body: [0, 0, 90], head: [0, 34], jaw: 0.2, feetBody: true, ground: true, squash: 0.88, fl: [0.18, 0, 0.34], fr: [0.22, 0, 0.42], bl: [-0.16, 0, 0.34], br: [-0.12, 0, 0.42], tail: [0, -80] },
    ]) },
  };
}
