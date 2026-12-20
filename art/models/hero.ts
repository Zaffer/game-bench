// The Wick — the lamplighter. One biped rig, five weapon sets (hero_pole / hero_blade / hero_bow / hero_maul / hero_knives).
// Hooded oilskin: slate coat, leather hood + mantle, scarf and coat trim in the ACCENT ramp (alpha 254: recoloured per
// player), a brass lantern glowing on the left hip.
import type { Frame, Mat, Part } from '../../tools/bake/api';
import type { AnimMeta } from '../../src/core/types';
import { ell, limb, v3, type Vec3 } from '../../tools/bake/render';
import { bakeSet, biped, mixPose, shade, BIPED_REST, type AnimDef, type BipedPose, type BipedRig, type ItemKind } from '../../tools/bake/rig';

export type HeroWeapon = 'pole' | 'blade' | 'bow' | 'maul' | 'knives';
export const HERO_WEAPONS: HeroWeapon[] = ['pole', 'blade', 'bow', 'maul', 'knives'];
/** frame box for every hero frame before trimming */
export const HERO_FRAME = { w: 64, h: 64, ax: 32, ay: 46 };

const ACCENT: Mat = { ramp: 'accent', accent: true };
type HeroPose = BipedPose & { streak?: boolean };
const ITEM: Record<HeroWeapon, ItemKind> = { pole: 'pole', blade: 'sword', bow: 'bow', maul: 'maul', knives: 'knives' };

function heroRig(w: HeroWeapon): BipedRig {
  return biped({
    height: 1.45, head: 'hood', coat: 'long', scarf: true, lantern: 1.45, item: ITEM[w],
    proportions: { head: 1.08, limb: 1.05 },
    mats: {
      skin: 'skin', body: shade('slate', 0.75), coat: shade('slate', 0.55), legs: shade('wood', -0.6), boots: shade('wood', 0.1),
      head: shade('wood', 0.35), hands: shade('skin', -0.2), trim: ACCENT, scarf: ACCENT, belt: shade('wood', 0.6),
      item: { head: 'stone', metal: 'metal' },
    },
    extras: (j, p) => {
      const out: Part[] = [];
      // leather mantle over the shoulders (the cowl of the hood)
      out.push({ ...ell(j.torso([-0.01, 0, 0.415]), [0.3, 0.5, 0.17], shade('wood', 0.1)), m: j.T });
      // loosed arrow: a bright streak leaving the bow
      if ((p as HeroPose).streak) {
        const f: Vec3 = [j.B[0], j.B[3], j.B[6]];
        const a = v3.add(j.handL, v3.mul(f, 0.2));
        out.push(limb(a, v3.add(a, v3.mul(f, 0.5)), 0.03, { ramp: 'salt', emissive: 4, outline: false }), limb(v3.add(a, v3.mul(f, 0.5)), v3.add(a, v3.mul(f, 0.8)), 0.02, { ramp: 'salt', emissive: 3, outline: false }));
      }
      return out;
    },
  });
}

// ---------- stances: how each weapon is carried at rest ----------
const STANCE: Record<HeroWeapon, HeroPose> = {
  pole: { handR: [0.13, -0.25, 0.2], item: [0.1, 0.04, 1] },
  blade: { handR: [0.1, -0.28, 0.07], item: [0.72, -0.22, -0.5] },
  bow: { handL: [0.14, 0.28, 0.12], item2: [0.14, 0, 1] },
  maul: { handR: [0.17, -0.15, 0.3], item: [-0.5, -0.16, 0.85], elbowR: [-0.2, -0.9, -0.4] },
  knives: { handR: [0.12, -0.28, 0.08], item: [0.8, -0.1, -0.45], handL: [0.12, 0.28, 0.08], item2: [0.8, 0.1, -0.45] },
};
/** combat-ready variant the attack frames blend back to */
const READY: Record<HeroWeapon, HeroPose> = {
  pole: { handR: [0.06, -0.22, 0.22], item: [0.9, 0.25, 0.4], grip2: 0.34, twist: -12, root: [0, 0, -0.03] },
  blade: { handR: [0.16, -0.24, 0.16], item: [0.8, 0.1, 0.4], twist: -10, root: [0, 0, -0.03] },
  bow: { handL: [0.2, 0.3, 0.26], item2: [0.1, -0.2, 1], twist: -20, root: [0, 0, -0.02] },
  maul: { handR: [0.1, -0.2, 0.2], item: [0.7, 0.2, 0.6], grip2: 0.3, twist: -12, root: [0, 0, -0.04] },
  knives: { handR: [0.2, -0.22, 0.22], item: [0.9, 0.2, 0.2], handL: [0.2, 0.22, 0.22], item2: [0.9, -0.2, 0.2], root: [0, 0, -0.04] },
};

const full = (p: HeroPose): Required<BipedPose> => ({ ...BIPED_REST, ...p });
const blend = (a: HeroPose, b: HeroPose, t: number): HeroPose => mixPose(full(a), full(b), t);
/** six-frame one-shot: keys 0..4 as given, key 5 eases back to the stance */
function swing(stance: HeroPose, ready: HeroPose, keys: HeroPose[]): (i: number) => HeroPose {
  const ks = keys.map(k => ({ ...ready, ...k }));
  return (i: number) => i < ks.length ? ks[i] : { ...blend(ks[ks.length - 1], stance, 0.6), smear: null, smear2: null, streak: false, grip2: stance.grip2 ?? null };
}
const oneShot = (frames: number, hit: number, rec: number, pose: (i: number) => HeroPose): AnimDef<HeroPose> => ({ frames, fps: 14, loop: false, hitFrame: hit, recoverFrame: rec, pose });

// ---------- melee key poses (torso space; right hand leads) ----------
/** diagonal cut: high right -> low left */
const CUT = (g: number | null, heavy = 1): HeroPose[] => [
  { twist: -24, lean: -4, handR: [-0.06, -0.28, 0.54], item: [-0.35, -0.4, 0.85], grip2: g, root: [-0.03, 0, -0.02] },
  { twist: -38, lean: -8, handR: [-0.13, -0.26, 0.58], item: [-0.7, -0.3, 0.62], grip2: g, root: [-0.05, 0, -0.03] },
  { twist: 30, lean: 14 * heavy, handR: [0.34, -0.04, 0.28], item: [0.9, 0.38, -0.12], grip2: g, smear: [0.25, -0.65, 0.75], root: [0.11, 0, -0.04], footR: [0.19, -0.1, 0] },
  { twist: 46, lean: 20 * heavy, handR: [0.24, 0.16, 0.12], item: [0.35, 0.8, -0.5], grip2: g, root: [0.13, 0, -0.06], footR: [0.19, -0.1, 0] },
  { twist: 22, lean: 10, handR: [0.18, 0.02, 0.16], item: [0.7, 0.45, -0.2], grip2: g, root: [0.07, 0, -0.03], footR: [0.1, -0.1, 0] },
];
/** backhand sweep: left -> right, level */
const BACK = (g: number | null): HeroPose[] => [
  { twist: 30, lean: 4, handR: [0.12, 0.16, 0.32], item: [-0.1, 0.95, 0.25], grip2: g, root: [-0.02, 0, -0.03] },
  { twist: 42, lean: 6, handR: [0.06, 0.2, 0.34], item: [-0.5, 0.82, 0.28], grip2: g, root: [-0.04, 0, -0.04] },
  { twist: -18, lean: 12, handR: [0.36, -0.14, 0.33], item: [0.88, -0.45, 0.04], grip2: g, smear: [0.45, 0.88, 0.15], root: [0.1, 0, -0.04], footL: [0.18, 0.1, 0] },
  { twist: -42, lean: 12, handR: [0.18, -0.34, 0.33], item: [0.15, -0.97, 0.16], grip2: g, root: [0.12, 0, -0.04], footL: [0.18, 0.1, 0] },
  { twist: -20, lean: 6, handR: [0.13, -0.28, 0.22], item: [0.6, -0.6, 0.3], grip2: g, root: [0.06, 0, -0.02], footL: [0.1, 0.1, 0] },
];
/** overhead chop */
const CHOP = (g: number | null, heavy = 1): HeroPose[] => [
  { lean: -8, handR: [-0.02, -0.18, 0.72], item: [-0.3, 0, 0.95], grip2: g, root: [-0.02, 0, 0.01] },
  { lean: -15, handR: [-0.1, -0.16, 0.76], item: [-0.78, 0, 0.6], grip2: g, root: [-0.04, 0, 0.03] },
  { lean: 28 * heavy, handR: [0.38, -0.1, 0.2], item: [0.86, 0, -0.5], grip2: g, smear: [0.3, 0, 0.95], root: [0.14, 0, -0.07], footR: [0.22, -0.1, 0] },
  { lean: 35 * heavy, handR: [0.34, -0.1, 0.05], item: [0.72, 0, -0.68], grip2: g, root: [0.16, 0, -0.11], footR: [0.22, -0.1, 0] },
  { lean: 16, handR: [0.24, -0.14, 0.14], item: [0.85, 0.1, -0.2], grip2: g, root: [0.08, 0, -0.05], footR: [0.12, -0.1, 0] },
];
/** lunging thrust */
const THRUST = (g: number | null): HeroPose[] => [
  { twist: -22, lean: 2, handR: [-0.08, -0.25, 0.3], item: [1, 0.04, 0.1], grip2: g, root: [-0.06, 0, -0.05] },
  { twist: -34, lean: 0, handR: [-0.15, -0.25, 0.3], item: [1, 0.04, 0.08], grip2: g, root: [-0.1, 0, -0.07] },
  { twist: 22, lean: 22, handR: [0.36, -0.12, 0.3], item: [1, 0, 0.02], grip2: g, smear: [0.98, -0.06, 0.22], root: [0.2, 0, -0.09], footR: [0.3, -0.1, 0], footL: [-0.14, 0.1, 0] },
  { twist: 28, lean: 26, handR: [0.39, -0.1, 0.29], item: [1, 0, -0.02], grip2: g, root: [0.22, 0, -0.1], footR: [0.3, -0.1, 0], footL: [-0.14, 0.1, 0] },
  { twist: 8, lean: 12, handR: [0.2, -0.2, 0.27], item: [0.95, 0.1, 0.22], grip2: g, root: [0.1, 0, -0.04], footR: [0.16, -0.1, 0] },
];
/** rising swing: low behind -> high in front */
const RISE = (g: number | null): HeroPose[] => [
  { twist: -26, lean: 12, handR: [-0.02, -0.28, 0.12], item: [-0.55, -0.3, -0.55], grip2: g, root: [-0.03, 0, -0.08] },
  { twist: -36, lean: 16, handR: [-0.08, -0.28, 0.1], item: [-0.8, -0.3, -0.4], grip2: g, root: [-0.05, 0, -0.11] },
  { twist: 20, lean: -6, handR: [0.3, -0.1, 0.42], item: [0.78, 0.05, 0.62], grip2: g, smear: [0.7, -0.25, -0.65], root: [0.1, 0, 0.02], footR: [0.18, -0.1, 0] },
  { twist: 30, lean: -14, handR: [0.16, -0.08, 0.7], item: [0.05, 0.1, 1], grip2: g, root: [0.11, 0, 0.05], footR: [0.18, -0.1, 0] },
  { twist: 12, lean: -2, handR: [0.14, -0.14, 0.46], item: [0.5, 0.2, 0.85], grip2: g, root: [0.06, 0, 0], footR: [0.1, -0.1, 0] },
];
/** swap left/right of a key list (for off-hand strikes with the knives) */
function flip(keys: HeroPose[]): HeroPose[] {
  const my = (v?: Vec3 | null): Vec3 | undefined => v ? [v[0], -v[1], v[2]] : undefined;
  return keys.map(k => {
    const o: HeroPose = { ...k, twist: -(k.twist ?? 0), handL: my(k.handR), item2: my(k.item), smear2: my(k.smear) ?? null, footL: my(k.footR), footR: my(k.footL) };
    delete o.handR; delete o.item; delete o.smear; if (!o.footL) delete o.footL; if (!o.footR) delete o.footR; if (!o.handL) delete o.handL; if (!o.item2) delete o.item2;
    return o;
  });
}

// ---------- bow ----------
function shot(o: { crouch?: number; lean?: number; rise?: number; cant?: number }): HeroPose[] {
  const dz = -(o.crouch ?? 0), ln = o.lean ?? 0, up = o.rise ?? 0, cant = o.cant ?? 0;
  const bowUp: Vec3 = [0, -cant, 1];
  const feet: HeroPose = o.crouch ? { footL: [0.16, 0.12, 0], footR: [-0.16, -0.12, 0] } : { footL: [0.08, 0.12, 0], footR: [-0.08, -0.12, 0] };
  return [
    { ...feet, twist: -30, lean: ln, root: [0, 0, dz - 0.02], handL: [0.3, 0.32, 0.36 + up * 0.5], item2: [0.1, -0.2 - cant, 1], handR: [0.2, 0.2, 0.36 + up * 0.4], arrow: true, head: [25, 0] },
    { ...feet, twist: -56, lean: ln - 4, root: [-0.02, 0, dz - 0.03], handL: [0.23, 0.53, 0.46 + up], item2: bowUp, handR: [-0.08, 0.08, 0.46 + up * 0.5], elbowR: [-0.6, -0.5, 0.5], arrow: true, head: [52, -up * 40] },
    { ...feet, twist: -56, lean: ln - 2, root: [-0.04, 0, dz - 0.03], handL: [0.25, 0.54, 0.46 + up], item2: bowUp, handR: [-0.22, -0.04, 0.5 + up * 0.5], elbowR: [-0.6, -0.5, 0.5], streak: true, head: [52, -up * 40] },
    { ...feet, twist: -50, lean: ln, root: [-0.04, 0, dz - 0.02], handL: [0.24, 0.52, 0.44 + up], item2: [0.3, -cant, 1], handR: [-0.26, -0.12, 0.44], head: [48, -up * 30] },
    { ...feet, twist: -28, lean: ln * 0.5, root: [-0.02, 0, dz * 0.5], handL: [0.26, 0.36, 0.3], item2: [0.15, -0.1, 1], handR: [0, -0.24, 0.2], head: [20, 0] },
  ];
}

// ---------- the full animation table for one weapon ----------
export function heroAnims(w: HeroWeapon): Record<string, AnimDef<HeroPose>> {
  const S = STANCE[w], R = READY[w];
  const two = w === 'pole' ? 0.34 : w === 'maul' ? 0.3 : null;
  const sR = S.handR ?? BIPED_REST.handR, sL = S.handL ?? BIPED_REST.handL;
  const idle: AnimDef<HeroPose> = { frames: 4, fps: 5, loop: true, pose: i => ({ ...S, root: [0, 0, [0, 0, -0.05, -0.05][i]], lean: [0, 1, 3, 2][i], sway: [0, 0.35, 0.6, 0.25][i] }) };
  const walk: AnimDef<HeroPose> = {
    frames: 8, fps: 12, loop: true, pose: (i, n) => {
      const ph = (i / n) * Math.PI * 2, c = Math.cos(ph), s = Math.sin(ph), st = 0.2;
      const armed = w !== 'bow', armedL = w === 'bow' || w === 'knives';
      return {
        ...S, root: [0, 0, -0.045 * c * c], lean: 6, twist: c * 7, sway: -s * 0.8,
        footL: [st * c, 0.1, Math.max(0, -s) * 0.13], footR: [-st * c, -0.1, Math.max(0, s) * 0.13],
        handR: [sR[0] + (armed ? 0.05 : 0.15) * c, sR[1], sR[2] + (armed ? 0 : 0.03 * Math.abs(c))],
        handL: [sL[0] - (armedL ? 0.05 : 0.15) * c, sL[1], sL[2] + (armedL ? 0 : 0.03 * Math.abs(c))],
      };
    },
  };
  // --- light combo + heavy, per weapon family ---
  let a1: HeroPose[], a2: HeroPose[], a3: HeroPose[], charge: HeroPose, heavy: HeroPose[];
  if (w === 'bow') {
    a1 = shot({}); a2 = shot({ crouch: 0.14, lean: 8, cant: 0.45 }); a3 = shot({ lean: -10, rise: 0.16 });
    const d = shot({ lean: -6, crouch: 0.04 });
    charge = { ...d[1], handR: [-0.13, 0.05, 0.46], lean: -10 };
    heavy = [d[1], charge, { ...charge, root: [-0.03, 0, -0.08], lean: -13 }, { ...d[2], root: [-0.1, 0, -0.06], lean: -14, handR: [-0.3, -0.1, 0.52] }, { ...d[3], root: [-0.12, 0, -0.05], lean: -8 }, { ...d[4], root: [-0.08, 0, -0.03] }, { ...d[4], root: [-0.03, 0, 0] }];
  } else if (w === 'knives') {
    a1 = THRUST(null).map(k => ({ ...k, handL: [0.02, 0.3, 0.24] as Vec3, item2: [0.6, 0.3, 0.7] as Vec3 }));
    a2 = flip(BACK(null)).map(k => ({ ...k, handR: [0.0, -0.3, 0.22] as Vec3, item: [0.7, -0.3, 0.6] as Vec3 }));
    const c = CUT(null), f = flip(CUT(null));
    a3 = c.map((k, i) => ({ ...k, twist: 0, handL: f[i].handL, item2: f[i].item2, smear2: f[i].smear2, lean: (k.lean ?? 0) + 6 }));
    charge = { ...R, root: [-0.04, 0, -0.12], lean: 16, handR: [-0.1, -0.3, 0.14], item: [1, 0, 0.1], handL: [-0.1, 0.3, 0.14], item2: [1, 0, 0.1] };
    const t = THRUST(null), tf = flip(THRUST(null));
    heavy = [charge, { ...charge, root: [-0.07, 0, -0.15] }, { ...charge, root: [0.06, 0, 0.04], lean: 24, footL: [-0.1, 0.1, 0.08], footR: [0.12, -0.1, 0.1] },
      { ...t[2], twist: 0, handL: tf[2].handL, item2: tf[2].item2, smear2: tf[2].smear2, root: [0.26, 0, -0.08], lean: 30 },
      { ...t[3], twist: 0, handL: tf[3].handL, item2: tf[3].item2, root: [0.28, 0, -0.1], lean: 32 }, { ...t[4], handL: tf[4].handL, item2: tf[4].item2 }, { ...blend(t[4], R, 0.6) }];
  } else if (w === 'maul') {
    a1 = CHOP(two, 1.1); a2 = CUT(two, 1.1).map(k => ({ ...k, handR: [k.handR![0] * 0.85, k.handR![1] * 0.6, k.handR![2]] as Vec3 })); a3 = RISE(two);
    charge = { ...R, lean: -16, handR: [-0.08, -0.14, 0.76], item: [-0.85, 0, 0.5], grip2: two, root: [-0.04, 0, -0.04] };
    const c = CHOP(two, 1.25);
    heavy = [charge, { ...charge, root: [-0.02, 0, 0.04], lean: -20 }, { ...c[1], root: [0.06, 0, 0.14], footL: [0, 0.1, 0.1], footR: [0.08, -0.1, 0.12] }, { ...c[2], root: [0.2, 0, -0.1] }, { ...c[3], root: [0.22, 0, -0.15] }, c[4], blend(c[4], R, 0.6)];
  } else if (w === 'pole') {
    const narrow = (ks: HeroPose[]) => ks.map(k => ({ ...k, handR: [k.handR![0] * 0.8, k.handR![1] * 0.7 - 0.03, k.handR![2]] as Vec3 }));
    a1 = narrow(CUT(two)).map(k => ({ ...k, item: [k.item![0], k.item![1], k.item![2] * 0.45 + 0.12] as Vec3, smear: k.smear ? [k.smear[0], k.smear[1], 0.3] as Vec3 : null }));
    a2 = narrow(BACK(two)); a3 = THRUST(two);
    charge = { ...R, twist: -34, lean: -6, handR: [-0.08, -0.2, 0.62], item: [-0.72, -0.3, 0.62], grip2: two, root: [-0.05, 0, -0.06] };
    const c = CHOP(two, 1.2);
    heavy = [charge, { ...c[0], root: [0, 0, 0.05] }, { ...c[1], root: [0.06, 0, 0.13], footL: [0, 0.1, 0.1], footR: [0.08, -0.1, 0.12] }, { ...c[2], root: [0.2, 0, -0.1] }, { ...c[3], root: [0.22, 0, -0.14] }, c[4], blend(c[4], R, 0.6)];
  } else {
    const off = (ks: HeroPose[]) => ks.map((k, i) => ({ ...k, handL: ([[-0.02, 0.32, 0.2], [0.04, 0.34, 0.26], [-0.14, 0.3, 0.3], [-0.18, 0.26, 0.26], [-0.04, 0.3, 0.14]] as Vec3[])[i] }));
    a1 = off(CUT(null)); a2 = off(BACK(null)); a3 = off(CHOP(null));
    charge = { ...R, twist: -40, lean: 8, handR: [-0.16, -0.27, 0.22], item: [1, 0.1, 0.06], handL: [0.26, 0.2, 0.3], root: [-0.06, 0, -0.1] };
    const t = THRUST(null);
    heavy = [charge, { ...charge, root: [-0.09, 0, -0.13] }, { ...t[1], root: [0.02, 0, -0.08] }, { ...t[2], root: [0.27, 0, -0.1], lean: 28 }, { ...t[3], root: [0.29, 0, -0.11], lean: 30 }, t[4], blend(t[4], R, 0.6)];
  }
  // --- shared actions ---
  const guard: HeroPose = w === 'bow' ? { handL: [0.3, 0.08, 0.38], item2: [0.1, -0.8, 0.6], handR: [0.2, -0.16, 0.3] }
    : w === 'knives' ? { handR: [0.27, -0.03, 0.42], item: [0.1, 0.6, 0.8], handL: [0.27, 0.03, 0.36], item2: [0.1, -0.6, 0.8] }
    : w === 'blade' ? { handR: [0.27, -0.06, 0.34], item: [0.1, 0.62, 0.78], handL: [0.24, 0.18, 0.44] }
    : { handR: [0.24, -0.16, 0.26], item: [0.08, 0.72, 0.7], grip2: (two ?? 0.3) + 0.12 };
  const planted: HeroPose = w === 'pole' || w === 'maul' ? { handR: [0.16, -0.27, 0.2], item: w === 'maul' ? [0.05, 0, -1] : [0.05, 0, 1], grip2: null }
    : w === 'bow' ? {} : { handR: sR, item: [0.3, -0.2, -0.9] };
  const lh = w === 'bow' ? 'handR' as const : 'hand' as const;
  const raise = (v: Vec3): HeroPose => w === 'bow' ? { handR: [v[0], -v[1], v[2]] } : { handL: v };
  const tuck: HeroPose = { ...S, grip2: null, feetBody: true, ground: true, lean: 58, head: [0, 40], footR: [0.2, -0.1, 0.3], footL: [0.16, 0.1, 0.36], handR: [0.22, -0.17, 0.12], handL: [0.22, 0.17, 0.12], item: w === 'pole' || w === 'maul' ? [0.2, -0.3, 0.9] : S.item ?? [0.8, 0, -0.3] };
  const kneel: HeroPose = {
    ...S, grip2: null, root: [0, 0, -0.25], lean: 33, head: [0, 34], footL: [0.17, 0.11, 0], footR: [-0.2, -0.11, 0], lantern: 'out',
    ...(w === 'bow' ? { handL: [0.26, 0.22, 0.02] as Vec3, item2: [0.2, 0, 1] as Vec3, handR: [0.2, -0.2, -0.12] as Vec3 } : { handR: [0.27, -0.2, 0.04] as Vec3, item: (w === 'pole' ? [-0.25, 0, 1] : w === 'maul' ? [0.3, 0, -1] : [0.5, -0.2, -0.85]) as Vec3, handL: [0.2, 0.2, -0.12] as Vec3 }),
  };
  const reach: HeroPose = w === 'pole' ? { handR: [0.2, -0.2, 0.36], item: [0.62, 0.1, 0.8], lean: 6 } : w === 'bow' ? { handR: [0.38, -0.12, 0.54], lean: 10 } : { handL: [0.38, 0.12, 0.54], lean: 10 };
  return {
    idle, walk,
    attack1: oneShot(6, 2, 4, swing(S, R, a1)),
    attack2: oneShot(6, 2, 4, swing(S, R, a2)),
    attack3: oneShot(6, 2, 4, swing(S, R, a3)),
    heavy_charge: { frames: 2, fps: 6, loop: true, pose: i => ({ ...charge, root: [(charge.root?.[0] ?? 0) - i * 0.012, 0, (charge.root?.[2] ?? 0) - i * 0.05], flare: 0.01 + i * 0.25 }) },
    heavy: { frames: 7, fps: 14, loop: false, hitFrame: 3, recoverFrame: 5, pose: i => ({ ...R, ...heavy[i], ...(i === 6 ? { smear: null, smear2: null, streak: false } : {}) }) },
    dodge: {
      frames: 6, fps: 16, loop: false, pose: i => [
        { ...S, grip2: null, lean: 52, root: [0.1, 0, -0.17] as Vec3, head: [0, 22] as [number, number], footL: [-0.2, 0.1, 0.06] as Vec3, footR: [0.04, -0.1, 0] as Vec3, handR: [0.3, -0.17, 0.16] as Vec3, handL: [0.3, 0.17, 0.16] as Vec3, sway: -1 },
        { ...tuck, body: [0, 105, 0] as Vec3, sway: -1 }, { ...tuck, body: [0, 195, 0] as Vec3, sway: 1 }, { ...tuck, body: [0, 285, 0] as Vec3, sway: 1 },
        { ...S, grip2: null, lean: 40, root: [0, 0, -0.22] as Vec3, head: [0, 10] as [number, number], footL: [0.12, 0.11, 0] as Vec3, footR: [-0.14, -0.11, 0] as Vec3, sway: 0.8 },
        { ...S, lean: 18, root: [0, 0, -0.1] as Vec3, footL: [0.07, 0.1, 0] as Vec3, footR: [-0.07, -0.1, 0] as Vec3, sway: 0.3 },
      ][i],
    },
    hit: { frames: 2, fps: 8, loop: false, pose: i => [
      { ...S, grip2: null, lean: -24, twist: 14, root: [-0.09, 0, -0.03] as Vec3, head: [0, -20] as [number, number], handL: w === 'bow' || w === 'knives' ? [0, 0.38, 0.3] as Vec3 : [-0.04, 0.4, 0.3] as Vec3, footR: [-0.12, -0.1, 0] as Vec3, sway: 1 },
      { ...S, grip2: null, lean: -10, twist: 6, root: [-0.05, 0, -0.01] as Vec3, head: [0, -8] as [number, number], footR: [-0.08, -0.1, 0] as Vec3, sway: 0.4 },
    ][i] },
    block: { frames: 2, fps: 8, loop: false, pose: i => ({ ...S, ...guard, lean: 6 + i * 3, twist: -8, root: [-0.01 * i, 0, -0.05 - i * 0.04], footL: [0.1, 0.11, 0], footR: [-0.1, -0.11, 0] }) },
    cast: { frames: 5, fps: 10, loop: false, hitFrame: 2, recoverFrame: 4, pose: i => [
      { ...S, ...planted, ...raise([0.08, 0.27, 0.06]), lean: 8 },
      { ...S, ...planted, ...raise([0.22, 0.24, 0.5]), lean: -2, lantern: lh },
      { ...S, ...planted, ...raise([0.16, 0.2, 0.86]), lean: -9, head: [0, -16] as [number, number], root: [0, 0, 0.02] as Vec3, lantern: lh, flare: 1 },
      { ...S, ...planted, ...raise([0.16, 0.2, 0.84]), lean: -7, head: [0, -12] as [number, number], lantern: lh, flare: 0.45 },
      { ...S, ...planted, ...raise([0.16, 0.26, 0.36]), lean: 0, lantern: lh },
    ][i] },
    down: { frames: 2, fps: 2, loop: true, pose: i => ({ ...kneel, lean: 33 + i * 4, head: [0, 34 + i * 4], root: [0, 0, -0.25 - i * 0.02] }) },
    interact: { frames: 4, fps: 8, loop: false, pose: i => [
      { ...S, ...blend({ ...S }, { ...S, ...reach }, 0.5), grip2: null },
      { ...S, ...reach }, { ...S, ...reach, flare: 0.5, root: [0.02, 0, 0] as Vec3 }, { ...S, ...blend({ ...S }, { ...S, ...reach }, 0.4), grip2: null },
    ][i] },
  };
}

export function bakeHero(): { frames: Frame[]; anims: Record<string, Record<string, AnimMeta>> } {
  const frames: Frame[] = []; const anims: Record<string, Record<string, AnimMeta>> = {};
  for (const w of HERO_WEAPONS) {
    const rig = heroRig(w);
    const r = bakeSet<HeroPose>(`hero_${w}`, p => rig.build(p), heroAnims(w), HERO_FRAME);
    frames.push(...r.frames); anims[`hero_${w}`] = r.anims;
  }
  return { frames, anims };
}
