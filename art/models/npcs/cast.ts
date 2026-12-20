// The village cast: one shared biped build, per-NPC proportions / materials / head / props.
// Every NPC has idle(4) walk(6) talk(2) + a signature `work`(4) where the bible gives one. Poses carry two extra
// fields the prop builders read: `act` (animation name) and `k` (frame index).
import type { Mat, Part } from '../../../tools/bake/api';
import { box, cyl, ell, limb, mmul, mvec, partMatrix, rod, slab, taper, v3, type Vec3 } from '../../../tools/bake/render';
import { biped, bipedMobAnims, glow, heldItem, poseSeq, shade, type AnimDef, type BipedJoints, type BipedPose, type BipedRig, type ItemKind } from '../../../tools/bake/rig';

export type NP = BipedPose & { act?: string; k?: number };
export interface NpcSpec {
  id: string;
  rig: BipedRig;
  /** rig used for specific anims (e.g. Brannoch's bow for `shoot`) */
  altRig?: Record<string, BipedRig>;
  base: NP;
  anims: Record<string, AnimDef<NP>>;
  /** portrait framing nudge in px (down +) */
  pdy?: number;
}

const H = (j: BipedJoints, q: Part): Part => ({ ...q, pos: j.headPt(q.pos), m: mmul(j.H, partMatrix(q)) });
const T = (j: BipedJoints, q: Part): Part => ({ ...q, pos: j.torso(q.pos), m: mmul(j.T, partMatrix(q)) });
const up = (p: Vec3, dz: number): Vec3 => [p[0], p[1], p[2] + dz];
const along = (p: Vec3, d: Vec3, k: number): Vec3 => v3.add(p, v3.mul(d, k));
const DETAIL = (ramp: Mat['ramp'], tone: number): Mat => ({ ramp, emissive: tone, detail: true } as Mat);

// ---------- animation builders ----------
function npcAnims(base: NP, work?: NP[], extra?: Record<string, AnimDef<NP>>, opts: { walk?: boolean; workFps?: number } = {}): Record<string, AnimDef<NP>> {
  const lib = bipedMobAnims({ base });
  const b: NP = { lean: 3, head: [0, 5], ...base };
  const left = base.handR !== undefined;
  const gesture: NP = left ? { handL: [0.27, 0.22, 0.3], head: [-8, -4] } : { handR: [0.27, -0.22, 0.3], head: [8, -4] };
  const out: Record<string, AnimDef<NP>> = {
    idle: { ...lib.idle, fps: 4 },
    ...(opts.walk === false ? {} : { walk: lib.walk }),
    talk: { frames: 2, fps: 4, loop: true, pose: poseSeq<NP>(b, [{ head: [0, 8] }, { ...gesture, root: [0, 0, -0.012] }]) },
  };
  if (work) out.work = { frames: work.length, fps: opts.workFps ?? 6, loop: true, pose: poseSeq<NP>(b, work) };
  return { ...out, ...(extra ?? {}) };
}
const KNEEL: AnimDef<NP> = {
  frames: 2, fps: 2, loop: true,
  pose: i => ({ root: [0, 0, -0.24 - i * 0.012], lean: 16 + i * 2, head: [0, 26 + i * 3], footR: [-0.24, -0.1, 0], footL: [0.12, 0.1, 0], handR: [0.16, -0.2, 0.06], handL: [0.2, 0.16, 0.04], lantern: 'out' }),
};
const dodge = (base: NP): AnimDef<NP> => ({
  frames: 6, fps: 14, loop: false,
  pose: poseSeq<NP>(base, [
    { root: [0, 0, -0.1], lean: 20 }, { root: [0.05, 0, -0.2], lean: 40, footR: [-0.15, -0.1, 0], footL: [0.18, 0.1, 0], sway: -0.6 },
    { root: [0.1, 0, -0.24], lean: 50, footL: [0.22, 0.1, 0], footR: [-0.2, -0.1, 0.05], sway: -1 }, { root: [0.08, 0, -0.2], lean: 40, footR: [0.1, -0.1, 0.06], footL: [0.2, 0.1, 0], sway: -0.8 },
    { root: [0.04, 0, -0.1], lean: 20, sway: -0.3 }, { root: [0, 0, -0.03], lean: 8 },
  ]),
});

// ---------- rigs ----------
const sabine = biped({
  height: 1.38, head: 'bun', coat: 'long', proportions: { width: 1.06 },
  mats: { skin: shade('skin', 0.2), body: shade('heather', -0.3), coat: shade('heather', -0.7), legs: 'dirt', boots: 'dirt', head: shade('stone', 0.9) },
  extras: (j, p) => {
    const o: Part[] = [T(j, box([0.125, 0, 0.12], [0.05, 0.27, 0.3], 'bone')), T(j, box([0.2, 0, -0.12], [0.05, 0.32, 0.24], 'bone'))];
    const a = j.headPt([0.19, 0.05, -0.09]), b = j.headPt([0.34, 0.07, -0.13]);
    o.push(rod(a, b, 0.02, 'wood'), ell(up(b, 0.02), [0.08, 0.08, 0.09], shade('wood', -0.6)));
    if ((p as NP).act === 'work') o.push(cyl(up(j.handL, 0.05), [0.14, 0.14, 0.17], 'metal'), ell(up(j.handR, 0.02), [0.15, 0.15, 0.1], shade('bone', 0.6)));
    return o;
  },
});
const odile = biped({
  height: 1.42, head: 'hair', coat: 'long', lantern: 1.35,
  mats: { skin: 'skin', body: shade('water', -0.5), coat: shade('water', -0.9), trim: 'brass', legs: 'slate', boots: shade('wood', -0.3), head: shade('slate', -0.4), belt: 'wood' },
  extras: j => [
    T(j, box([-0.05, -0.25, -0.02], [0.2, 0.1, 0.2], shade('wood', 0.4))),
    slab(j.torso([0.13, -0.2, 0.04]), j.torso([0.12, 0.17, 0.44]), 0.05, 0.03, shade('wood', 0.2)),
    T(j, ell([0.135, 0.05, 0.3], [0.05, 0.05, 0.05], DETAIL('brass', 4))), T(j, ell([0.14, 0.05, 0.17], [0.05, 0.05, 0.05], DETAIL('brass', 4))),
  ],
});
const brannochRig = (item: ItemKind, backBow: boolean): BipedRig => biped({
  height: 1.56, head: 'hair', item, proportions: { width: 1.24, limb: 1.22, torso: 1.05 },
  mats: { skin: shade('skin', -0.2), body: shade('rust', -0.9), legs: shade('dirt', 0.3), boots: shade('wood', -0.5), head: shade('wood', -0.6), belt: 'wood' },
  extras: (j, p) => {
    const fur: Mat = { ramp: 'bone', bias: -0.7, dither: true };
    const o: Part[] = [
      { ...ell(j.torso([-0.02, 0, 0.44]), [0.38, 0.64, 0.22], fur), m: j.T }, { ...ell(j.torso([-0.11, 0, 0.34]), [0.24, 0.52, 0.28], fur), m: j.T },
      H(j, ell([0.13, 0, -0.14], [0.17, 0.26, 0.2], shade('wood', -0.6))),
    ];
    if (backBow) o.push(...heldItem('bow', j.torso([-0.19, 0, 0.24]), v3.norm(mvec(j.T, [0, 0.45, 0.9])), mvec(j.T, [-1, 0, 0])));
    if ((p as NP).act === 'work') o.push(box(up(j.handL, 0.03), [0.17, 0.22, 0.04], 'blood'), box(up(j.handL, 0.055), [0.14, 0.19, 0.02], 'bone'), rod(j.handR, along(j.handR, [-0.3, 0, 1], 0.14), 0.014, 'bone'));
    return o;
  },
});
const brannoch = brannochRig('none', true), brannochSword = brannochRig('sword', true), brannochBow = brannochRig('bow', false);
const wren = biped({
  height: 1.4, head: 'hair', cape: true,
  mats: { skin: 'skin', body: 'forest', legs: 'dirt', boots: 'wood', head: shade('rust', 0.2), cape: shade('grass', -0.3), belt: 'wood' },
  extras: (j, p) => {
    const hair = shade('rust', 0.2), k = (p as NP).k ?? 0;
    const o: Part[] = [
      H(j, ell([-0.1, 0.15, 0.14], [0.2, 0.2, 0.24], hair)), H(j, ell([-0.12, -0.14, 0.12], [0.22, 0.2, 0.22], hair)), H(j, ell([-0.02, 0.02, 0.2], [0.2, 0.24, 0.16], hair)),
      taper(j.headPt([-0.1, 0.12, 0.12]), j.headPt([-0.3, 0.2, 0.42]), 0.045, 'salt'), taper(j.headPt([-0.12, 0.02, 0.14]), j.headPt([-0.34, 0.02, 0.36]), 0.04, 'blood'),
      T(j, box([-0.19, 0.09, 0.12], [0.04, 0.15, 0.13], 'marsh')),
    ];
    const m = j.torso([0, 0.24, 0.53]), w = k % 2 ? 0.05 : 0.14;
    o.push(ell(m, [0.1, 0.07, 0.07], 'bone'), ell(up(m, 0.05), [0.09, 0.05 + w, 0.03 + w * 0.6], glow('gloam', 4)));
    if ((p as NP).act === 'work') {
      o.push(ell(up(j.handL, -0.02), [0.14, 0.14, 0.16], 'sand'));
      if (k >= 2) for (let s = 0; s < 4; s++) o.push(ell(along(j.handR, mvec(j.B, [1, (s - 1.5) * 0.4, -0.5 * (k - 1) - s * 0.1]), 0.14 + s * 0.05), [0.04, 0.04, 0.04], DETAIL('flame', 4)));
    }
    return o;
  },
});
const marta = biped({
  height: 1.32, head: 'bun', coat: 'apron', proportions: { width: 1.32, limb: 1.22, legs: 0.9 },
  mats: { skin: shade('skin', -0.3), body: shade('stone', -0.7), legs: shade('dirt', -0.2), apron: shade('wood', 0.3), head: shade('rust', 0.3), boots: 'slate', belt: 'wood' },
  extras: (j, p) => {
    const o: Part[] = [H(j, cyl([0, 0, 0.1], [0.43, 0.43, 0.045], shade('wood', -0.4)))];
    for (const s of [-1, 1]) o.push(H(j, ell([0.17, s * 0.085, 0.1], [0.08, 0.11, 0.11], 'brass')), H(j, ell([0.2, s * 0.085, 0.1], [0.05, 0.07, 0.07], DETAIL('salt', 3))));
    if ((p as NP).act === 'work') {
      const d = j.itemDir, e = along(j.handR, d, 0.3);
      o.push(rod(j.handR, e, 0.022, 'wood'), box(e, [0.16, 0.1, 0.1], 'metal'));
      if ((p as NP).k === 2) o.push(ell(along(e, d, 0.08), [0.14, 0.14, 0.14], glow('flame', 4, false)));
    }
    return o;
  },
});
const finch = biped({
  height: 1.6, head: 'hat', coat: 'long', proportions: { width: 0.84, limb: 0.86, head: 0.95 },
  mats: { skin: shade('skin', 0.4), body: shade('heather', -0.1), coat: shade('heather', -0.5), trim: 'brass', legs: 'slate', boots: 'slate', head: shade('slate', -0.3) },
  extras: (j, p) => {
    const o: Part[] = [H(j, cyl([-0.01, 0, 0.36], [0.33, 0.33, 0.26], shade('slate', -0.3))), H(j, cyl([-0.01, 0, 0.25], [0.37, 0.37, 0.05], 'brass')), T(j, ell([0.13, 0, 0.43], [0.1, 0.17, 0.13], 'bone'))];
    if ((p as NP).act === 'work') for (let s = 0; s < 3; s++) { const c: Vec3 = [j.handL[0] + (s - 1) * 0.03, j.handL[1] + (s - 1) * 0.06, j.handL[2]]; o.push(rod(c, up(c, 0.22 + (s % 2) * 0.04), 0.022, shade('bone', 0.8))); }
    return o;
  },
});
const hob = biped({
  height: 1.72, head: 'bald', coat: 'apron', proportions: { width: 1.42, limb: 1.4, torso: 1.08, head: 0.95 },
  mats: { skin: 'skin', body: shade('skin', -0.4), legs: 'slate', apron: shade('wood', -0.2), boots: shade('wood', -0.7), belt: 'wood' },
  extras: (j, p) => {
    const o: Part[] = [H(j, ell([0.1, 0, -0.18], [0.24, 0.35, 0.34], shade('rust', -0.1))), H(j, ell([0.17, 0, -0.07], [0.1, 0.3, 0.08], shade('rust', -0.4)))];
    if ((p as NP).act === 'work') {
      const k = (p as NP).k ?? 0, c = v3.mid(j.handL, j.handR), yarn = shade('heather', 0.5), q = k % 2 ? 0.05 : -0.03;
      o.push(rod(j.handR, [c[0] + 0.06, c[1] + 0.16, c[2] + 0.17 + q], 0.014, 'bone'), rod(j.handL, [c[0] + 0.06, c[1] - 0.16, c[2] + 0.17 - q], 0.014, 'bone'));
      o.push(slab(up(c, 0.02), up(c, -0.2), 0.04, 0.2, yarn, [1, 0, 0]), ell([0.3, -0.34, 0.08], [0.16, 0.16, 0.16], yarn));
    }
    return o;
  },
});
const shaftTool = (j: BipedJoints, back: number, fore: number): [Vec3, Vec3, Vec3] => [along(j.handR, j.itemDir, -back), along(j.handR, j.itemDir, fore), j.itemDir];
const greaves = biped({
  height: 1.4, head: 'hat', coat: 'long', proportions: { width: 0.96 },
  mats: { skin: shade('skin', -0.3), body: shade('slate', 0.3), coat: shade('slate', -0.2), legs: 'dirt', boots: 'dirt', head: shade('slate', -0.7) },
  extras: (j, p) => {
    const [a, b, d] = shaftTool(j, 0.3, 0.46);
    const o: Part[] = [H(j, cyl([-0.03, 0.02, 0.34], [0.32, 0.32, 0.22], shade('slate', -0.7), [0, -8, 6])), rod(a, b, 0.024, 'wood'), slab(b, along(b, d, 0.2), 0.17, 0.035, 'metal'), ell(a, [0.1, 0.1, 0.06], 'wood')];
    if ((p as NP).act === 'work' && ((p as NP).k ?? 0) >= 2) o.push(ell(along(b, d, 0.12), [0.16, 0.16, 0.1], 'dirt'));
    return o;
  },
});
const marenRig = (armed: boolean): BipedRig => biped({
  height: 1.62, head: 'hair', coat: 'long', lantern: 1.4, item: armed ? 'pole' : 'none', proportions: { width: 0.95, legs: 1.05 },
  mats: { skin: shade('skin', 0.5), body: shade('slate', 0.7), coat: shade('slate', 0.2), trim: 'brass', legs: 'slate', boots: 'wood', head: shade('stone', 1), belt: 'wood' },
  extras: (j, p) => {
    const hair = shade('stone', 1);
    const o: Part[] = [{ ...ell(j.torso([-0.14, 0, 0.42]), [0.16, 0.36, 0.46], hair), m: j.T }, H(j, ell([-0.06, 0.16, -0.06], [0.2, 0.1, 0.3], hair)), H(j, ell([-0.06, -0.16, -0.06], [0.2, 0.1, 0.3], hair))];
    if (armed) {
      const k = (p as NP).k ?? 0, fog: Mat = { ramp: 'gloam', emissive: 2, outline: false, dither: true } as Mat;
      for (let n = 0; n < 5; n++) { const a = (n * 72 + k * 24) * Math.PI / 180; o.push(ell([j.pelvis[0] + Math.cos(a) * 0.27, j.pelvis[1] + Math.sin(a) * 0.27, 0.07 + 0.03 * Math.sin(a * 2 + k)], [0.26, 0.26, 0.12], n % 2 ? fog : { ...fog, emissive: 3 })); }
    }
    return o;
  },
});
const maren = marenRig(false), marenArmed = marenRig(true);
const villagerA = biped({
  height: 1.36, head: 'bun', coat: 'long',
  mats: { skin: 'skin', body: shade('marsh', -0.4), coat: shade('dirt', 0.3), legs: 'dirt', head: shade('wood', 0.2) },
  extras: j => [{ ...ell(j.torso([-0.02, 0, 0.4]), [0.34, 0.58, 0.26], 'heather'), m: j.T }, T(j, box([0.13, 0, 0.26], [0.05, 0.2, 0.2], shade('heather', -0.5)))],
});
const villagerB = biped({
  height: 1.46, head: 'hair',
  mats: { skin: shade('skin', -0.2), body: shade('wood', 0.5), legs: shade('slate', 0.4), boots: 'dirt', head: shade('dirt', 0.2), belt: 'wood' },
  extras: j => [H(j, ell([-0.01, 0, 0.14], [0.43, 0.43, 0.17], shade('marsh', -0.2))), H(j, ell([0.18, 0, 0.09], [0.2, 0.3, 0.05], shade('marsh', -0.8)))],
});
const villagerC = biped({
  height: 1.4, head: 'hair', coat: 'apron',
  mats: { skin: shade('skin', -0.4), body: shade('forest', 0.3), legs: 'dirt', apron: 'sand', head: shade('rust', -0.5) },
  extras: j => [cyl(up(j.handL, -0.1), [0.26, 0.26, 0.15], shade('wood', 0.8)), ell(up(j.handL, -0.03), [0.2, 0.2, 0.1], 'grass'), ell(up(j.handL, 0), [0.08, 0.08, 0.08], 'blood')],
});
const tam = biped({
  height: 0.98, head: 'hair', scarf: true, proportions: { head: 1.4, legs: 0.85, width: 1.05, limb: 1.15 },
  mats: { skin: shade('skin', 0.4), body: shade('water', 0.3), legs: 'dirt', boots: 'wood', head: shade('sand', 0.2), scarf: shade('blood', 0.7) },
  extras: j => [{ ...ell(j.torso([0.02, 0, 0.47]), [0.42, 0.48, 0.2], shade('blood', 0.7)), m: j.T }],
});
const fenwick = biped({
  height: 1.6, head: 'hat', proportions: { width: 0.84, limb: 0.84, legs: 1.06 },
  mats: { skin: shade('skin', -0.6), body: shade('marsh', -0.5), legs: shade('dirt', -0.3), boots: 'dirt', head: shade('sand', -0.2), belt: 'wood' },
  extras: j => {
    const [a, b, d] = shaftTool(j, 0.42, 0.5), f = v3.norm(mvec(j.T, [1, 0.25, 0]));
    const tip = v3.add(along(b, f, 0.42), v3.mul(d, -0.16));
    return [H(j, cyl([0, 0, 0.1], [0.64, 0.64, 0.04], shade('sand', -0.2))), rod(a, b, 0.022, 'wood'), taper(b, tip, 0.06, 'metal'), limb(b, along(b, f, 0.1), 0.03, 'metal')];
  },
});

// ---------- cast ----------
const SWORD: NP = { handR: [0.1, -0.28, 0.07], item: [0.72, -0.22, -0.5] };
const POLE: NP = { handR: [0.13, -0.25, 0.2], item: [0.1, 0.04, 1] };
const SHOVEL: NP = { lean: 20, head: [0, -12], handR: [0.2, -0.24, 0.2], item: [0.12, 0, -1] };
const SCYTHE: NP = { lean: 8, handR: [0.14, -0.27, 0.2], item: [0.05, 0, 1] };

function brannochBossAnims(): Record<string, AnimDef<NP>> {
  const sw = bipedMobAnims({ attack: 'swing', base: SWORD }), th = bipedMobAnims({ attack: 'thrust', base: SWORD });
  const aim: NP = { twist: -56, handL: [0.23, 0.53, 0.46], item2: [0.1, -0.3, 1], handR: [-0.08, 0.08, 0.46], elbowR: [-0.6, -0.5, 0.5], arrow: true, head: [52, 0], root: [-0.02, 0, -0.03] };
  return {
    idle: sw.idle, walk: sw.walk, windup: sw.windup, attack: sw.attack,
    attack2: { ...th.attack, frames: 5 },
    shoot: { frames: 5, fps: 10, loop: false, hitFrame: 3, recoverFrame: 4, pose: poseSeq<NP>({}, [
      { twist: -30, handL: [0.3, 0.32, 0.36], item2: [0.1, -0.2, 1], handR: [0.2, 0.2, 0.36], arrow: true, head: [25, 0] }, aim, { ...aim, root: [-0.03, 0, -0.04] },
      { ...aim, arrow: false, handR: [-0.16, 0.02, 0.46] }, { twist: -30, handL: [0.3, 0.32, 0.3], item2: [0.1, -0.2, 1], head: [25, 0] },
    ]) },
    dodge: dodge(SWORD),
    block: { frames: 2, fps: 6, loop: true, pose: i => ({ ...SWORD, handR: [0.28, -0.04, 0.36 + i * 0.01], item: [0, 0.75, 0.66], twist: 14, root: [-0.02, 0, -0.06 - i * 0.01], lean: 6 }) },
    hit: sw.hit,
    die: { frames: 5, fps: 8, loop: false, pose: poseSeq<NP>(SWORD, [
      { lean: -18, root: [-0.06, 0, 0], head: [0, -18], handR: [0.05, -0.38, 0.3], handL: [0.05, 0.38, 0.3] },
      { lean: 8, root: [-0.04, 0, -0.1], head: [0, 10] },
      { lean: 16, root: [0, 0, -0.2], footR: [-0.2, -0.1, 0], footL: [0.12, 0.1, 0], handR: [0.26, -0.2, 0.22], item: [0.15, 0, -1], head: [0, 20] },
      { lean: 22, root: [0, 0, -0.25], footR: [-0.24, -0.1, 0], footL: [0.12, 0.1, 0], handR: [0.28, -0.18, 0.2], item: [0.12, 0, -1], handL: [0.2, 0.16, 0.02], head: [0, 34] },
      { lean: 24, root: [0, 0, -0.26], footR: [-0.24, -0.1, 0], footL: [0.12, 0.1, 0], handR: [0.28, -0.18, 0.19], item: [0.12, 0, -1], handL: [0.2, 0.16, 0], head: [0, 40] },
    ]) },
  };
}
function marenBossAnims(): Record<string, AnimDef<NP>> {
  const sw = bipedMobAnims({ attack: 'swing', base: POLE }), th = bipedMobAnims({ attack: 'thrust', base: POLE }), ch = bipedMobAnims({ attack: 'chop', base: POLE });
  const map3 = [0, 1, 1, 2, 3, 4];
  return {
    idle: sw.idle, walk: sw.walk, windup: sw.windup, attack: sw.attack, attack2: th.attack,
    attack3: { frames: 6, fps: 10, loop: false, hitFrame: 3, recoverFrame: 4, pose: (i, n) => { const p = ch.attack.pose(map3[i], 5); return i === 2 ? { ...p, root: [-0.06, 0, 0.02], lean: (p.lean ?? 0) - 6 } : p; } },
    cast: { frames: 5, fps: 10, loop: false, hitFrame: 2, recoverFrame: 3, pose: poseSeq<NP>(POLE, [
      { lantern: 'hand', handL: [0.22, 0.2, 0.4], head: [0, -6] }, { lantern: 'hand', handL: [0.16, 0.2, 0.78], lean: -6, head: [0, -16], flare: 0.3 },
      { lantern: 'hand', handL: [0.16, 0.2, 0.86], lean: -8, head: [0, -20], flare: 1, root: [0, 0, 0.02] }, { lantern: 'hand', handL: [0.18, 0.2, 0.8], lean: -4, flare: 0.5 },
      { lantern: 'hand', handL: [0.22, 0.2, 0.36] },
    ]) },
    dodge: dodge(POLE), hit: sw.hit,
    kneel: { ...KNEEL, pose: i => ({ ...KNEEL.pose(i, 2), handR: [0.24, -0.2, 0.3], item: [0.05, 0, 1], lantern: 'hip' }) },
    die: sw.die,
  };
}

export const CAST: NpcSpec[] = [
  { id: 'npc_sabine', rig: sabine, base: {}, anims: npcAnims({}, [0, 1, 2, 3].map(i => ({ handL: [0.26, 0.09, 0.2], handR: [0.27, -0.02 + [0, 0.04, 0, -0.04][i], 0.27 + [0, 0.03, 0.06, 0.03][i]], head: [0, 18] }) as NP)) },
  { id: 'npc_odile', rig: odile, base: { lantern: 'out' }, anims: npcAnims({ lantern: 'out' }, [
    { lantern: 'hand', handL: [0.24, 0.16, 0.22], head: [-8, 14] }, { lantern: 'hand', handL: [0.28, 0.14, 0.36], head: [-12, 20] },
    { lantern: 'hand', handL: [0.28, 0.14, 0.37], handR: [0.3, 0.02, 0.3], head: [-12, 22] }, { lantern: 'hand', handL: [0.28, 0.14, 0.36], handR: [0.3, 0.03, 0.32], head: [-12, 20], flare: 0.4 },
  ], undefined, { workFps: 4 }) },
  { id: 'npc_brannoch', rig: brannoch, base: {}, anims: npcAnims({}, [0, 1, 2, 3].map(i => ({ handL: [0.26, 0.12, 0.2], handR: [0.27 + [0, 0.02, 0.04, 0.02][i], 0.04 - i * 0.02, 0.27], head: [4, 20] }) as NP)) },
  { id: 'npc_wren', rig: wren, base: {}, anims: npcAnims({}, [
    { handL: [0.2, 0.2, 0.16], handR: [0.12, -0.2, 0.18], twist: -14 }, { handL: [0.2, 0.2, 0.16], handR: [0.3, -0.32, 0.3], twist: -6 },
    { handL: [0.2, 0.2, 0.16], handR: [0.42, -0.1, 0.36], twist: 12, lean: 8 }, { handL: [0.2, 0.2, 0.16], handR: [0.32, 0.04, 0.24], twist: 16, lean: 6 },
  ]) },
  { id: 'npc_marta', rig: marta, base: {}, anims: npcAnims({}, [
    { handL: [0.3, 0.14, 0.14], handR: [0.1, -0.24, 0.6], item: [-0.3, 0, 1], lean: 2 }, { handL: [0.3, 0.14, 0.14], handR: [0.05, -0.22, 0.7], item: [-0.6, 0, 0.8], lean: -4 },
    { handL: [0.3, 0.14, 0.14], handR: [0.36, -0.16, 0.16], item: [0.9, 0, -0.3], lean: 22, root: [0.02, 0, -0.04] }, { handL: [0.3, 0.14, 0.14], handR: [0.3, -0.18, 0.26], item: [0.8, 0, 0.3], lean: 14 },
  ], undefined, { workFps: 8 }) },
  { id: 'npc_finch', rig: finch, base: {}, anims: npcAnims({}, [0, 1, 2, 3].map(i => ({ handL: [0.26, 0.14, 0.26], handR: [0.3, 0.1 - i * 0.04, 0.4 + (i % 2) * 0.05], head: [10, 14], lean: 8 }) as NP)), pdy: 5 },
  { id: 'npc_hob', rig: hob, base: {}, anims: npcAnims({}, [0, 1, 2, 3].map(i => ({ handR: [0.3, -0.08, 0.2 + (i % 2) * 0.03], handL: [0.3, 0.08, 0.23 - (i % 2) * 0.03], head: [0, 22], lean: 8 }) as NP)), pdy: -2 },
  { id: 'npc_greaves', rig: greaves, base: SHOVEL, anims: npcAnims(SHOVEL, [
    { lean: 28, handR: [0.3, -0.2, 0.24], item: [0.5, 0, -1], grip2: 0.3 }, { lean: 36, handR: [0.36, -0.2, 0.14], item: [0.5, 0, -1], grip2: 0.3, root: [0.02, 0, -0.05] },
    { lean: 20, handR: [0.3, -0.22, 0.3], item: [0.9, 0, -0.3], grip2: 0.3 }, { lean: 12, handR: [0.2, -0.3, 0.4], item: [0.6, -0.6, 0.2], grip2: 0.3, twist: -20 },
  ]), pdy: 3 },
  { id: 'npc_maren', rig: maren, base: { lantern: 'out' }, anims: npcAnims({ lantern: 'out' }, undefined, { kneel: KNEEL }) },
  { id: 'villager_a', rig: villagerA, base: {}, anims: npcAnims({}) },
  { id: 'villager_b', rig: villagerB, base: {}, anims: npcAnims({}) },
  { id: 'villager_c', rig: villagerC, base: { handL: [0.2, 0.27, 0.1] }, anims: npcAnims({ handL: [0.2, 0.27, 0.1] }) },
  { id: 'npc_tam', rig: tam, base: {}, anims: npcAnims({}, undefined, {
    pet: { frames: 4, fps: 6, loop: true, pose: i => ({ handR: [0.3, -0.12, 0.5 + [0, 0.04, 0.08, 0.04][i]], handL: [0.3, 0.12, 0.52 + [0.06, 0.02, 0, 0.04][i]], root: [0, 0, [0, 0.03, 0.06, 0.02][i]], head: [0, -24], lean: -4 }) },
  }) },
  { id: 'npc_fenwick', rig: fenwick, base: SCYTHE, anims: npcAnims(SCYTHE, [
    { twist: -35, handR: [0.2, -0.3, 0.2], item: [0.3, -0.9, -0.4], grip2: 0.25, lean: 16 }, { twist: -10, handR: [0.28, -0.2, 0.18], item: [0.8, -0.5, -0.45], grip2: 0.25, lean: 18 },
    { twist: 25, handR: [0.3, -0.05, 0.18], item: [0.8, 0.5, -0.45], grip2: 0.25, lean: 18 }, { twist: 35, handR: [0.26, 0, 0.2], item: [0.3, 0.9, -0.4], grip2: 0.25, lean: 14 },
  ]), pdy: 3 },
];
export const BOSSES: NpcSpec[] = [
  { id: 'boss_brannoch', rig: brannochSword, altRig: { shoot: brannochBow }, base: SWORD, anims: brannochBossAnims() },
  { id: 'boss_maren', rig: marenArmed, base: POLE, anims: marenBossAnims() },
];
/** portrait id -> cast set */
export const PORTRAITS: Record<string, string> = {
  sabine: 'npc_sabine', odile: 'npc_odile', brannoch: 'npc_brannoch', wren: 'npc_wren', marta: 'npc_marta', finch: 'npc_finch', hob: 'npc_hob',
  greaves: 'npc_greaves', maren: 'npc_maren', tam: 'npc_tam', fenwick: 'npc_fenwick', villager: 'villager_a',
};

/** Pip's bust, already at portrait scale (world units, head centre at the origin, facing +x). */
export function pipBust(): Part[] {
  const fluff: Mat = { ramp: 'bone', bias: 0.4, dither: true }, o: Part[] = [];
  for (const s of [-1, 1]) {
    o.push(ell([-0.35, s * 0.72, -0.25], [0.12, 0.85, 1.1], shade('gloam', 0.6), [0, 0, s * 18]), ell([-0.27, s * 0.8, -0.05], [0.08, 0.3, 0.34], glow('flame', 3)));
    o.push(taper([0.1, s * 0.2, 0.38], [0.2, s * 0.5, 0.9], 0.07, 'sand'), ell([0.2, s * 0.52, 0.92], [0.16, 0.16, 0.22], 'brass'));
    o.push(ell([0.36, s * 0.27, -0.04], [0.3, 0.3, 0.38], DETAIL('slate', 0)), ell([0.52, s * 0.27 + 0.05, 0.07], [0.1, 0.1, 0.1], DETAIL('salt', 4)));
    o.push(ell([0.4, s * 0.42, -0.24], [0.1, 0.16, 0.1], DETAIL('heather', 4)));
  }
  o.push(ell([0, 0, -0.78], [0.9, 1.0, 0.9], { ramp: 'bone', bias: -0.3, dither: true }), ell([0.08, 0, -0.44], [0.9, 1.12, 0.42], fluff), ell([0, 0, 0], [0.96, 1.06, 0.92], shade('bone', 0.3)));
  return o;
}
