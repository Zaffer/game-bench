// GLOAMWICK boss sprite sets: choirmaster, glimmerhart, brannoch, hollow_maw, maren, undertow.
// Every boss has one silhouette and one emissive focal point that brightens in its windup frames (the tell):
// choirmaster = censer ember, glimmerhart = antlers, hollow_maw = throat, undertow = eyes, brannoch/maren = raised steel/lantern.
import type { AnimMeta } from '../src/core/types';
import type { BakeSource, Frame, Part } from '../tools/bake/api';
import { alignZ, ell, limb, mvec, rod, taper, v3, xform, type Vec3 } from '../tools/bake/render';
import { bakeSet, biped, bipedMobAnims, glow, quadMobAnims, quadruped, shade, smearArc, type AnimDef, type BakeSetOpts, type BipedPose, type QuadPose } from '../tools/bake/rig';

const TAU = Math.PI * 2, RAD = Math.PI / 180;
function seq<P>(fps: number, keys: P[], loop = false, hitFrame?: number, recoverFrame?: number): AnimDef<P> {
  return { frames: keys.length, fps, loop, hitFrame, recoverFrame, pose: i => keys[Math.min(i, keys.length - 1)] };
}
interface SetDef<P> { set: string; build: (p: P) => Part[]; anims: Record<string, AnimDef<P>>; opts: BakeSetOpts }
const BIG: BakeSetOpts = { w: 128, h: 128, ax: 64, ay: 100 };

// ------------------------------------------------------------------ biped helpers
const TUCK: BipedPose = { root: [0, 0, -0.3], lean: 55, head: [0, 30], handR: [0.25, -0.15, 0.15], handL: [0.25, 0.15, 0.15], footR: [0.14, -0.1, 0.22], footL: [0.1, 0.1, 0.22], ground: true };
function rollAnim(S: BipedPose): AnimDef<BipedPose> {
  return seq<BipedPose>(16, [
    { ...S, lean: 48, root: [0.1, 0, -0.17], head: [0, 22] },
    { ...S, ...TUCK, body: [0, 105, 0] }, { ...S, ...TUCK, body: [0, 195, 0] }, { ...S, ...TUCK, body: [0, 285, 0] },
    { ...S, lean: 36, root: [0, 0, -0.2], footL: [0.12, 0.11, 0], footR: [-0.14, -0.11, 0] },
  ]);
}
function staggerAnim(S: BipedPose): AnimDef<BipedPose> {
  return seq<BipedPose>(4, [0, 1].map(i => ({ ...S, lean: 40 + i * 5, head: [0, 36] as [number, number], root: [0.02, 0, -0.2 - i * 0.03] as Vec3, tilt: i ? 5 : -4, handL: [0.24, 0.22, -0.02] as Vec3, footL: [0.14, 0.12, 0] as Vec3, footR: [-0.12, -0.12, 0] as Vec3, lantern: 'out' as const })), true);
}
const kneel = (S: BipedPose, i: number): BipedPose => ({ ...S, lean: 24 + i * 6, head: [0, 30 + i * 6], root: [0, 0, -0.36 - i * 0.02], footR: [-0.22, -0.1, 0], footL: [0.16, 0.1, 0], handL: [0.26, 0.2, -0.1], handR: [0.24, -0.24, 0.06], item: [0.25, 0, 1], grip2: null });

// ------------------------------------------------------------------ THE CHOIRMASTER
function choirmaster(): SetDef<BipedPose> {
  const robe = shade('marsh', -1);
  const rig = biped({
    height: 3.0, head: 'bald', coat: 'robe', item: 'none', proportions: { width: 1.25, arms: 1.12, head: 0.9 },
    mats: { skin: shade('salt', -1), body: robe, legs: shade('marsh', -2), coat: 'marsh', trim: 'salt', eye: glow('salt', 4), hands: 'bone' },
    extras: (j, p) => {
      const out: Part[] = [], d = v3.norm(j.itemDir), f = p.flare;
      // cracked mitre
      out.push(taper(j.headPt([0, 0, 0.06]), j.headPt([-0.03, 0, 0.36]), 0.105, 'bone'));
      out.push(rod(j.headPt([0, 0, 0.07]), j.headPt([0, 0, 0.11]), 0.112, 'brass'));
      out.push(limb(j.headPt([0.07, 0.03, 0.13]), j.headPt([0.03, -0.02, 0.27]), 0.012, { ramp: 'slate', emissive: 0, outline: false }));
      // salt crust + trailing weed
      for (const s of [j.shoulderL, j.shoulderR]) out.push(ell([s[0], s[1], s[2] + 0.03], [0.17, 0.17, 0.09], 'salt'));
      const weed: Vec3[] = [[j.shoulderL[0] - 0.05, j.shoulderL[1] + 0.04, j.shoulderL[2]], [j.shoulderR[0] - 0.06, j.shoulderR[1] - 0.03, j.shoulderR[2]], [j.chest[0] - 0.12, j.chest[1], j.chest[2]]];
      weed.forEach((w, k) => out.push(limb(w, [w[0] - 0.05 - p.sway * 0.03, w[1] + p.sway * 0.05, w[2] - 0.3 - k * 0.06], 0.022, k === 1 ? 'forest' : 'marsh')));
      // censer-bell on a long staff
      const butt = v3.add(j.handR, v3.mul(d, -0.36)), tip = v3.add(j.handR, v3.mul(d, 0.8));
      out.push(rod(butt, tip, 0.02, 'wood'), ell(tip, [0.07, 0.07, 0.07], 'brass'));
      const top: Vec3 = [tip[0] + 0.03, tip[1] + p.sway * 0.12, tip[2] - 0.2];
      out.push(limb(tip, top, 0.01, 'metal'));
      out.push(taper([top[0], top[1], top[2] - 0.17], [top[0], top[1], top[2] + 0.02], 0.1, 'brass'));
      const e = 0.09 + Math.max(0, f) * 0.1, ember: Vec3 = [top[0], top[1], top[2] - 0.19];
      out.push(ell(ember, [e, e, e], glow('flame', f <= 0 ? 1 : f > 0.5 ? 4 : 3, false)));
      if (f > 0.7) for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + f; out.push(taper(ember, [ember[0], ember[1] + Math.cos(a) * (0.16 + f * 0.08), ember[2] + Math.sin(a) * (0.16 + f * 0.08)], 0.025, glow('flame', 3, false))); }
      if (p.smear) out.push(...smearArc(j.handR, v3.norm(mvec(j.T, p.smear)), d, 0.85, 'flame'));
      if (p.squash < 0.7) out.push(ell([j.pelvis[0], j.pelvis[1], 0.03], [1.1, 1.1, 0.06], 'salt'), ell([j.pelvis[0] + 0.1, j.pelvis[1], 0.04], [0.7, 0.8, 0.07], shade('water', 1)));
      return out;
    },
  });
  const S: BipedPose = { handR: [0.2, -0.3, 0.18], item: [0.12, 0, 1], handL: [0.22, 0.26, 0.3], lean: 6, head: [0, 8], flare: 0.2 };
  const W: BipedPose = { ...S, twist: -38, lean: -6, handR: [-0.1, -0.42, 0.42], item: [-0.7, -0.6, 0.5], handL: [0.3, 0.2, 0.5], flare: 1, root: [-0.06, 0, -0.04] };
  const lib = bipedMobAnims({ gait: 'march', attack: 'swing', base: S });
  const stag: BipedPose = { ...S, lean: 46, head: [0, 40], root: [0, 0, -0.16], handR: [0.26, -0.24, 0.05], item: [0.3, 0, 1], handL: [0.2, 0.25, -0.05], flare: 0 };
  const anims: Record<string, AnimDef<BipedPose>> = {
    idle: seq<BipedPose>(4, [0, 1, 2, 3].map(i => ({ ...S, tilt: [-3, 0, 3, 0][i], sway: [-0.5, 0, 0.5, 0][i], root: [0, 0, [0, -0.02, 0, -0.02][i]] as Vec3, handL: [0.22, 0.26, 0.3 + [0, 0.05, 0.08, 0.03][i]] as Vec3 })), true),
    walk: lib.walk,
    windup: seq<BipedPose>(6, [W, { ...W, flare: 1.3, sway: 0.6, root: [-0.07, 0, -0.06] }], true),
    attack: seq<BipedPose>(12, [
      W, { ...W, twist: -48, lean: -10, flare: 1.3 },
      { ...S, twist: -10, handR: [0.2, -0.42, 0.35], item: [0.6, -0.9, 0.2], flare: 1 },
      { ...S, twist: 42, lean: 16, handR: [0.36, 0.05, 0.3], item: [0.9, 0.6, 0], smear: [0.3, -1, 0.2], root: [0.12, 0, -0.05], footR: [0.2, -0.1, 0], flare: 0.8, sway: -1 },
      { ...S, twist: 55, lean: 20, handR: [0.3, 0.15, 0.26], item: [0.6, 0.9, -0.05], root: [0.1, 0, -0.06], footR: [0.2, -0.1, 0], sway: -0.6 },
      { ...S, twist: 20, lean: 10 },
    ], false, 3, 4),
    slam: seq<BipedPose>(12, [
      { ...S, lean: -10, handR: [0, -0.22, 0.75], handL: [0.05, 0.18, 0.72], item: [-0.2, 0, 1], flare: 0.9 },
      { ...S, lean: -18, handR: [-0.08, -0.22, 0.8], handL: [-0.02, 0.18, 0.76], item: [-0.6, 0, 1], flare: 1.3, root: [-0.04, 0, 0.03] },
      { ...S, lean: 4, handR: [0.2, -0.2, 0.7], handL: [0.18, 0.16, 0.6], item: [0.5, 0, 1], flare: 1 },
      { ...S, lean: 38, handR: [0.4, -0.12, 0.12], handL: [0.38, 0.1, 0.14], item: [1, 0, -0.35], smear: [0.2, 0, 1], root: [0.14, 0, -0.1], footR: [0.2, -0.1, 0], flare: 0.8 },
      { ...S, lean: 42, handR: [0.4, -0.12, 0.1], handL: [0.38, 0.1, 0.12], item: [1, 0, -0.4], root: [0.14, 0, -0.12], footR: [0.2, -0.1, 0] },
      { ...S, lean: 18 },
    ], false, 3, 4),
    cast: seq<BipedPose>(10, [
      S, { ...S, handL: [0.1, 0.38, 0.7], handR: [0.1, -0.38, 0.68], item: [0, -0.3, 1], lean: -6, flare: 0.6 },
      { ...S, handL: [0.05, 0.4, 0.8], handR: [0.05, -0.4, 0.78], item: [0, -0.3, 1], lean: -10, flare: 1.1 },
      { ...S, handL: [0.38, 0.2, 0.5], handR: [0.36, -0.25, 0.5], item: [0.5, -0.2, 1], lean: 14, flare: 1.4 },
      { ...S, handL: [0.36, 0.22, 0.42], handR: [0.32, -0.26, 0.4], item: [0.4, -0.1, 1], lean: 10, flare: 0.6 }, S,
    ], false, 3, 4),
    toll: seq<BipedPose>(6, [0, 1, 2, 3].map(i => ({ ...S, handR: [0.3, -0.2, 0.55] as Vec3, item: [0.4, [-0.35, 0, 0.35, 0][i], 1] as Vec3, sway: [-1, 0, 1, 0][i], flare: [1, 0.4, 1, 0.4][i], handL: [0.2, 0.3, 0.42 + (i % 2) * 0.1] as Vec3, tilt: [-4, 0, 4, 0][i] })), true),
    hit: lib.hit,
    stagger: seq<BipedPose>(4, [stag, { ...stag, lean: 50, tilt: 4, root: [0, 0, -0.19] }], true),
    die: seq<BipedPose>(8, [0, 1, 2, 3, 4, 5, 6].map(i => { const t = i / 6; return i === 0 ? { ...S, lean: -22, head: [0, -20] as [number, number], root: [-0.08, 0, 0] as Vec3, flare: 0.6 } : { ...stag, lean: 46 + t * 30, root: [0, 0, -0.16 - t * 0.45] as Vec3, squash: 1 - 0.74 * t, item: [0.3 + t, -t, 1 - t * 0.9] as Vec3 }; })),
  };
  return { set: 'choirmaster', build: p => rig.build(p), anims, opts: BIG };
}

// ------------------------------------------------------------------ THE GLIMMERHART
function glimmerhart(): SetDef<QuadPose> {
  const rig = quadruped({
    height: 1.35, length: 1.9, girth: 0.3, headSize: 1.35, snout: 1.5, neck: 2.3, carriage: 0.9, legThick: 1.25, ears: 'point', tail: 'stub',
    mats: { body: 'bone', belly: 'salt', legs: shade('bone', -1), head: 'bone', snout: shade('bone', 1), tail: 'salt', eye: glow('salt', 4), paws: 'slate' },
    extras: (j, p) => {
      const out: Part[] = [], b = p.bristle, lit = b >= 1.4, dim = b < 0.7;
      const m = dim ? shade('slate', 1) : lit ? glow('flame', 4, false) : glow('brass', 3);
      const r = lit ? 0.062 : 0.045;
      for (const s of [1, -1]) {
        const base = j.headPt([-0.02, s * 0.1, 0.16]), mid = j.headPt([-0.26, s * 0.42, 0.62]), end = j.headPt([-0.12, s * 0.66, 1.08]);
        out.push(limb(base, mid, r, m), limb(mid, end, r * 0.9, m));
        out.push(limb(base, j.headPt([0.3, s * 0.24, 0.5]), r * 0.8, m), limb(mid, j.headPt([0.14, s * 0.56, 0.98]), r * 0.8, m), limb(end, j.headPt([0.2, s * 0.84, 1.36]), r * 0.75, m), limb(end, j.headPt([-0.36, s * 0.78, 1.34]), r * 0.75, m));
      }
      if (lit) { const c = j.headPt([0, 0, 0.9]), k = 0.3 + (b - 1.4) * 0.5; for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + b; out.push(taper(c, [c[0], c[1] + Math.cos(a) * k, c[2] + Math.sin(a) * k], 0.04, glow('flame', 3, false))); } out.push(ell(c, [0.24, 0.24, 0.24], glow('flame', 4, false))); }
      if (!dim) out.push(ell(j.bodyPt([0.62, 0, -0.04]), [0.2, 0.34, 0.3], glow('salt', lit ? 4 : 3, false)));
      return out;
    },
  });
  const lib = quadMobAnims({ attack: 'gore' }), run = quadMobAnims({ stride: 0.36 }).walk;
  const R: QuadPose = { bristle: 1 };
  const rear: QuadPose = { body: [0, -20, 0], root: [-0.1, 0, 0.14], head: [0, -26], fl: [0.16, 0, 0.5], fr: [0.26, 0, 0.36] };
  const down: QuadPose = { root: [0, 0, -0.34], body: [0, 8, 5], head: [0, 46], fl: [0.24, 0.12, 0], fr: [0.2, -0.14, 0], bl: [-0.12, 0.12, 0], br: [-0.16, -0.12, 0], bristle: 0.4 };
  const anims: Record<string, AnimDef<QuadPose>> = {
    ...lib,
    windup: { ...lib.windup, pose: (i, n) => ({ ...lib.windup.pose(i, n), bristle: 1.5 + i * 0.3 }) },
    charge: { ...run, fps: 14, pose: (i, n) => ({ ...run.pose(i, n), head: [0, 34], bristle: 1.6 }) },
    flare: seq<QuadPose>(10, [
      { ...R, head: [0, 30], root: [0, 0, -0.08], bristle: 1.2 }, { ...rear, body: [0, -10, 0], bristle: 1.5 }, { ...rear, bristle: 1.8 },
      { ...rear, body: [0, -24, 0], head: [0, -34], bristle: 2.4 }, { ...rear, body: [0, -12, 0], bristle: 1.7 }, { ...R, head: [0, 10], bristle: 1.2 },
    ], false, 3, 4),
    stagger: seq<QuadPose>(4, [down, { ...down, body: [0, 10, -4], head: [0, 52], root: [0, 0, -0.37] }], true),
  };
  return { set: 'glimmerhart', build: p => rig.build(p), anims, opts: { w: 128, h: 128, ax: 64, ay: 98 } };
}

// ------------------------------------------------------------------ BRANNOCH VANE (duelist) / KEEPER MAREN (your own kit)
function brannoch(): SetDef<BipedPose> {
  const rig = biped({
    height: 1.9, head: 'hat', coat: 'long', cape: true, item: 'sword', proportions: { width: 1.15 },
    mats: { skin: 'skin', body: shade('rust', -1), legs: 'dirt', boots: 'wood', head: 'wood', coat: 'rust', trim: 'brass', cape: 'forest', belt: 'brass', item: { metal: 'metal', fitting: 'brass' } },
  });
  const S: BipedPose = { handR: [0.24, -0.26, 0.16], item: [0.7, 0.1, 0.7], handL: [-0.04, 0.3, 0.06], twist: -14, footL: [0.1, 0.12, 0], footR: [-0.1, -0.12, 0], root: [0, 0, -0.04] };
  const sw = bipedMobAnims({ attack: 'swing', base: S }), th = bipedMobAnims({ attack: 'thrust', base: S });
  const anims: Record<string, AnimDef<BipedPose>> = {
    idle: sw.idle, walk: sw.walk, windup: sw.windup, attack: sw.attack, windup_lunge: th.windup, lunge: th.attack, hit: sw.hit, die: sw.die,
    parry: seq<BipedPose>(12, [
      { ...S, handR: [0.3, -0.05, 0.4], item: [0, 0.8, 0.7], twist: 6 },
      { ...S, handR: [0.34, 0.02, 0.46], item: [-0.1, 1, 0.5], twist: 16, lean: -6, smear: [0.6, 0.2, 0.7], root: [-0.05, 0, -0.05] },
      { ...S, handR: [0.3, -0.05, 0.4], item: [0.1, 0.8, 0.7], twist: 8 },
    ]),
    roll: rollAnim(S),
    whistle: seq<BipedPose>(8, [S, { ...S, handL: [0.2, 0.1, 0.62], head: [0, -10], lean: -6 }, { ...S, handL: [0.2, 0.08, 0.64], head: [0, -16], lean: -10 }, { ...S, handL: [0.16, 0.16, 0.5], head: [0, -6] }]),
    stagger: staggerAnim(S),
    yield: seq<BipedPose>(6, [{ ...S, lean: 20, root: [0, 0, -0.16] }, kneel(S, 0), kneel(S, 1)]),
  };
  return { set: 'brannoch', build: p => rig.build(p), anims, opts: { w: 96, h: 96, ax: 48, ay: 70 } };
}
function maren(): SetDef<BipedPose> {
  const rig = biped({
    height: 1.9, head: 'bun', coat: 'long', scarf: true, lantern: 1.6, item: 'pole', proportions: { width: 1.05 },
    mats: { skin: 'skin', body: 'slate', legs: shade('slate', -1), boots: 'wood', head: 'bone', coat: shade('water', -1), trim: 'salt', scarf: 'flame', belt: 'brass' },
  });
  const S: BipedPose = { handR: [0.2, -0.26, 0.2], item: [0.5, 0, 0.9], handL: [0.3, 0.14, 0.1], grip2: -0.26, footL: [0.1, 0.12, 0], footR: [-0.1, -0.12, 0], root: [0, 0, -0.03] };
  const sw = bipedMobAnims({ attack: 'swing', base: S }), th = bipedMobAnims({ attack: 'thrust', base: S });
  const C: BipedPose = { ...S, grip2: null, lantern: 'hand' };
  const anims: Record<string, AnimDef<BipedPose>> = {
    idle: sw.idle, walk: sw.walk, windup: sw.windup, attack: sw.attack, windup_thrust: th.windup, thrust: th.attack, hit: sw.hit, die: sw.die,
    cast: seq<BipedPose>(10, [
      { ...C, handL: [0.2, 0.26, 0.4], flare: 0.2 }, { ...C, handL: [0.05, 0.3, 0.78], lean: -8, flare: 0.7 }, { ...C, handL: [0, 0.3, 0.82], lean: -12, flare: 1.2 },
      { ...C, handL: [0.4, 0.12, 0.5], lean: 14, root: [0.08, 0, -0.06], flare: 1.6 }, { ...C, handL: [0.38, 0.14, 0.44], lean: 10, flare: 0.6 }, S,
    ], false, 3, 4),
    roll: rollAnim({ ...S, grip2: null }),
    stagger: staggerAnim({ ...S, grip2: null }),
    kneel: seq<BipedPose>(3, [kneel(S, 0), kneel(S, 1)], true),
  };
  return { set: 'maren', build: p => rig.build(p), anims, opts: { w: 96, h: 96, ax: 48, ay: 70 } };
}

// ------------------------------------------------------------------ THE HOLLOW MAW
interface MawPose { rise: number; lean: number; open: number; glow: number; wob: number; stretch: number; spit: number; churn: number; flat: number }
const MAW: MawPose = { rise: 1, lean: 28, open: 0.45, glow: 2, wob: 0, stretch: 1, spit: 0, churn: 0, flat: 1 };
function mawParts(p: MawPose): Part[] {
  const body: Part[] = [], out: Part[] = [];
  const N = 6, L = 2.6 * p.stretch, seg = L / N;
  let pos: Vec3 = [0, 0, -(1 - p.rise) * L], t: Vec3 = [0, 0, 1], a = 0, shown = 0;
  for (let k = 0; k < N; k++) {
    a = pos[2] < -0.05 ? 0 : p.lean * RAD * Math.pow((k + 0.6) / N, 1.25);
    t = [Math.sin(a), 0, Math.cos(a)];
    const c: Vec3 = [pos[0] + t[0] * seg / 2, Math.sin(k * 1.4 + p.wob) * 0.07 * (p.wob ? 1 : 0), pos[2] + t[2] * seg / 2];
    const r = (0.8 - 0.26 * k / (N - 1)) * (2 - p.stretch);
    pos = v3.add(pos, v3.mul(t, seg));
    if (c[2] < 0.02) continue;
    shown++;
    body.push({ ...ell(c, [r * 2, r * 2, seg * 1.5], shade('stone', -1)), m: alignZ(t, [0, 1, 0]) });
    body.push(rod(v3.add(c, v3.mul(t, -0.09)), v3.add(c, v3.mul(t, 0.09)), r * 1.05, k % 2 ? 'bone' : shade('bone', -1)));
    const back: Vec3 = [-Math.cos(a), 0, Math.sin(a)], front: Vec3 = [Math.cos(a), 0, -Math.sin(a)];
    body.push(taper(v3.add(c, v3.mul(back, r * 0.9)), v3.add(v3.add(c, v3.mul(back, r + 0.34)), v3.mul(t, 0.12)), 0.13, 'bone'));
    if (k === 1 || k === 2) {
      const fc = v3.add(c, v3.mul(front, r * 0.88));
      body.push(ell(fc, [0.4, 0.8 - k * 0.12, 0.42], glow('flame', Math.max(1, Math.min(4, Math.round(p.glow) - (k - 1))))));
      for (const y of [-0.16, 0.16]) body.push(rod(v3.add(v3.add(fc, v3.mul(front, 0.17)), [0, y, -0.2]), v3.add(v3.add(fc, v3.mul(front, 0.17)), [0, y, 0.2]), 0.04, 'slate'));
    }
  }
  if (shown >= 2) {
    const tip = pos, R = 0.3 + 0.22 * p.open, e1: Vec3 = [0, 1, 0], e2 = v3.cross(t, e1), g = Math.max(0, Math.min(4, Math.round(p.glow)));
    const at = (f: number, u = 0, w = 0): Vec3 => v3.add(v3.add(tip, v3.mul(t, f)), v3.add(v3.mul(e1, u), v3.mul(e2, w)));
    body.push({ ...ell(at(-0.05), [1.36, 1.36, 0.95], 'bone'), m: alignZ(t, [0, 1, 0]) });
    body.push(rod(at(0.3), at(0.42), R + 0.12, shade('stone', -2)), rod(at(0.4), at(0.45), R, glow('flame', Math.max(0, g - 1), false)), rod(at(0.44), at(0.47), R * 0.55, glow('flame', g, false)));
    for (let i = 0; i < 9; i++) {
      const th = i * TAU / 9, u = Math.cos(th), w = Math.sin(th), tipR = R * (0.5 + 0.5 * p.open);
      body.push(taper(at(0.38, u * (R + 0.08), w * (R + 0.08)), at(0.68 + 0.1 * p.open, u * tipR, w * tipR), 0.1, shade('bone', 1)));
    }
    if (g >= 2) body.push(limb(at(0.45, 0, R), v3.add(at(0.45, 0, R), [0, 0, -0.3 - 0.1 * g]), 0.04, glow('flame', 3, false)));
    if (g >= 4) for (let i = 0; i < 5; i++) { const th = i * TAU / 5 + 0.3; body.push(taper(at(0.5), at(0.95, Math.cos(th) * (R + 0.35), Math.sin(th) * (R + 0.35)), 0.05, glow('flame', 3, false))); }
    if (p.spit > 0) body.push(ell(at(0.6 + p.spit * 1.3), [0.44, 0.44, 0.44], glow('flame', 4)), ell(at(0.4 + p.spit * 0.9), [0.24, 0.24, 0.24], glow('flame', 3, false)));
  }
  out.push(...(p.flat === 1 ? body : xform(body, { scale: [1, 1, p.flat] })));
  // churned mound
  out.push(ell([0, 0, 0.05], [2.0, 2.0, 0.3], shade('dirt', -1)));
  for (let k = 0; k < 8; k++) {
    const an = k * TAU / 8 + p.churn * 0.4, rr = 0.9 + ((k * 37) % 3) * 0.07, h = 0.3 + (((k + Math.round(p.churn)) % 2) ? 0.16 : 0) + (p.rise < 0.3 ? 0.1 : 0);
    out.push(ell([Math.cos(an) * rr, Math.sin(an) * rr, 0.08], [0.66, 0.6, h], k % 3 ? 'dirt' : 'stone'));
  }
  if (p.rise < 0.3) out.push(ell([0, 0, 0.16], [1.2, 1.2, 0.4 + (Math.round(p.churn) % 2) * 0.14], 'dirt'), ell([0.2, 0.1, 0.34], [0.22, 0.22, 0.14], glow('flame', 2, false)));
  return out;
}
function hollowMaw(): SetDef<MawPose> {
  const W: MawPose = { ...MAW, lean: -24, open: 1, glow: 4, stretch: 1.06 };
  const belly: MawPose = { ...MAW, lean: -84, open: 0.7, glow: 0, stretch: 0.96 };
  const anims: Record<string, AnimDef<MawPose>> = {
    idle: seq<MawPose>(4, [0, 1, 2, 3].map(i => ({ ...MAW, lean: 28 + [0, 4, 0, -4][i], open: 0.4 + [0, 0.1, 0.2, 0.1][i], wob: 1 + i * 1.57 })), true),
    windup: seq<MawPose>(6, [W, { ...W, lean: -30, stretch: 1.1, wob: 2 }], true),
    attack: seq<MawPose>(12, [W, { ...W, lean: -32, stretch: 1.1 }, { ...MAW, lean: 30, open: 1, glow: 4, stretch: 1.1 }, { ...MAW, lean: 82, open: 0.9, glow: 4, stretch: 1.2 }, { ...MAW, lean: 78, open: 0.1, glow: 2, stretch: 1.14 }, { ...MAW, lean: 44, open: 0.3 }], false, 3, 4),
    spit: seq<MawPose>(12, [{ ...MAW, lean: 8, open: 0.2, glow: 3 }, { ...MAW, lean: -12, open: 0.1, glow: 4, stretch: 0.94 }, { ...MAW, lean: -18, open: 0.3, glow: 4, stretch: 0.92 }, { ...MAW, lean: 36, open: 1, glow: 4, stretch: 1.08, spit: 0.3 }, { ...MAW, lean: 32, open: 0.8, glow: 3, spit: 1 }, { ...MAW, lean: 28, glow: 2 }], false, 3, 4),
    burrow: seq<MawPose>(10, [1, 0.8, 0.55, 0.3, 0.05].map((rise, i) => ({ ...MAW, rise, lean: 28 - i * 6, open: 0.2, churn: i }))),
    erupt: seq<MawPose>(12, [{ ...MAW, rise: 0.05, churn: 1 }, { ...MAW, rise: 0.5, lean: 0, open: 1, glow: 4, churn: 2, stretch: 1.1 }, { ...MAW, rise: 1, lean: 4, open: 1, glow: 4, stretch: 1.18, churn: 3 }, { ...MAW, lean: 16, open: 0.8, glow: 3, stretch: 1.04 }, MAW]),
    dust: seq<MawPose>(6, [{ ...MAW, rise: 0, churn: 0 }, { ...MAW, rise: 0, churn: 1 }], true),
    stagger: seq<MawPose>(4, [belly, { ...belly, lean: -88, open: 0.55, wob: 2 }], true),
    hit: seq<MawPose>(8, [{ ...MAW, lean: -8, flat: 0.9, open: 0.8, glow: 3 }, { ...MAW, lean: 12, flat: 0.96 }]),
    die: seq<MawPose>(8, [
      { ...MAW, lean: -30, open: 1, glow: 4, stretch: 1.12 }, { ...MAW, lean: 40, open: 1, glow: 3, wob: 2 }, { ...MAW, lean: -50, open: 0.9, glow: 2, wob: 4 },
      { ...MAW, lean: 70, open: 0.7, glow: 1 }, { ...MAW, lean: 96, open: 0.5, glow: 1, flat: 0.9 }, { ...MAW, lean: 104, open: 0.4, glow: 0, flat: 0.75 }, { ...MAW, lean: 108, open: 0.3, glow: 0, flat: 0.6 },
    ]),
  };
  return { set: 'hollow_maw', build: mawParts, anims, opts: BIG };
}

// ------------------------------------------------------------------ THE UNDERTOW
interface TidePose { ph: number; lean: number; aR: Vec3; aL: Vec3; eyes: number; thin: number; up: number; h: number }
const TIDE: TidePose = { ph: 0, lean: 0.25, aR: [0.6, -1.3, 0.8], aL: [0.6, 1.3, 0.8], eyes: 1, thin: 0, up: 0, h: 1 };
const TIDE_R = [1.2, 1.02, 0.84, 0.76, 1.04, 0.8, 0.5];
function tideParts(p: TidePose): Part[] {
  const out: Part[] = [], fog = (b: number) => ({ ramp: 'gloam' as const, dither: true, bias: b });
  const pool = 3.1 * (1 - p.up * 0.7);
  out.push(ell([0, 0, 0.03], [pool, pool, 0.16], shade('gloam', -2)), ell([0.15, -0.1, 0.06], [pool * 0.6, pool * 0.55, 0.14], shade('water', -1)));
  const cs: Vec3[] = [], rs: number[] = [];
  for (let k = 0; k < 7; k++) {
    const f = k / 6, r = TIDE_R[k] * (1 - 0.45 * p.thin) * (1 - 0.86 * p.up);
    const c: Vec3 = [p.lean * Math.pow(f, 1.5) * 1.4 + 0.09 * Math.sin(p.ph + k * 0.9), 0.1 * Math.sin(p.ph + k * 1.7), (0.3 + k * 0.5) * p.h + p.up * (0.3 + k * 0.36)];
    cs.push(c); rs.push(r);
    if (p.thin > 0.75 && k % 2 === 1 && k < 6) continue;
    out.push(ell(c, [r * 2, r * 2, 0.95 * p.h * (1 - 0.5 * p.up)], fog(k === 6 ? 0 : k % 2 ? 0 : -1)));
  }
  // breaking-wave crest
  const hd = cs[6], cr = 1 - p.up;
  if (cr > 0.3) out.push(ell([hd[0] + 0.28, hd[1], hd[2] + 0.3 * p.h], [0.6 * cr, 0.6 * cr, 0.42], fog(1)), ell([hd[0] + 0.58, hd[1], hd[2] + 0.26 * p.h], [0.42 * cr, 0.44 * cr, 0.34], fog(1)), ell([hd[0] + 0.78, hd[1], hd[2] + 0.06 * p.h], [0.26 * cr, 0.3 * cr, 0.3], fog(2)));
  // lamp eyes drifting in the fog
  if (p.eyes > 0) {
    const s = 0.09 + 0.045 * p.eyes, tone = p.eyes >= 2 ? 4 : 3;
    for (let e = 0; e < 11; e++) {
      const k = 1 + (e * 3) % 5, th = (((e * 73) % 150) - 75 + 10 * Math.sin(p.ph + e * 2.1)) * RAD, r = rs[k] * 0.98;
      out.push(ell([cs[k][0] + Math.cos(th) * r, cs[k][1] + Math.sin(th) * r, cs[k][2] + (((e * 31) % 5) - 2) * 0.06], [s, s, s * (p.eyes < 1 ? 0.5 : 1.2)], { ramp: e % 3 === 0 ? 'flame' : 'salt', emissive: tone, outline: false, detail: true }));
    }
    for (const y of [-0.17, 0.17]) out.push(ell([hd[0] + rs[6] * 0.9, hd[1] + y, hd[2] + 0.02], [s * 1.5, s * 1.5, s * 1.8], { ramp: 'salt', emissive: 4, outline: false, detail: true }));
    if (p.eyes >= 4) for (let i = 0; i < 6; i++) { const a = i * TAU / 6, c: Vec3 = [hd[0] + rs[6], hd[1], hd[2]]; out.push(taper(c, [c[0] + 0.1, c[1] + Math.cos(a) * 0.6, c[2] + Math.sin(a) * 0.6], 0.045, glow('salt', 4, false))); }
  }
  // reaching arms
  if (p.up < 0.4) for (const [side, T] of [[-1, p.aR], [1, p.aL]] as [number, Vec3][]) {
    const S: Vec3 = [cs[4][0] + 0.1, cs[4][1] + side * rs[4] * 0.8, cs[4][2] + 0.1], C: Vec3 = [(S[0] + T[0]) / 2, (S[1] + T[1]) / 2 + side * 0.2, Math.max(S[2], T[2]) + 0.4];
    let prev = S; const n = 6;
    for (let i = 1; i <= n; i++) {
      const u = i / n, q: Vec3 = [0, 1, 2].map(d => (1 - u) * (1 - u) * S[d] + 2 * u * (1 - u) * C[d] + u * u * T[d]) as Vec3;
      out.push(limb(prev, q, (0.27 - 0.15 * u) * (1 - 0.4 * p.thin), fog(i % 2 ? 1 : 0))); prev = q;
    }
    const d = v3.norm(v3.sub(T, C));
    for (const sp of [-0.35, 0, 0.35]) out.push(taper(T, v3.add(T, v3.mul(v3.norm([d[0] - d[1] * sp, d[1] + d[0] * sp, d[2] - 0.1 + Math.abs(sp) * 0.3]), 0.46)), 0.075, fog(2)));
  }
  // unravelling motes
  if (p.up > 0 || p.thin > 0.5) for (let i = 0; i < 12; i++) {
    const a = i * 2.4 + p.up * 3, rr = 0.3 + ((i * 53) % 7) * 0.13, z = 0.5 + ((i * 29) % 9) * 0.3 + p.up * (1.2 + (i % 4) * 0.5);
    out.push(ell([Math.cos(a) * rr, Math.sin(a) * rr, z], [0.11, 0.11, 0.15], glow(i % 4 ? 'gloam' : 'salt', 4, false)));
  }
  return out;
}
function undertow(): SetDef<TidePose> {
  const W: TidePose = { ...TIDE, lean: -0.28, aR: [-0.9, -1.5, 2.9], aL: [-0.3, 1.5, 2.2], eyes: 3, h: 1.08 };
  const droop: TidePose = { ...TIDE, lean: 0.5, h: 0.76, eyes: 0, thin: 0.6, aR: [0.8, -1.2, 0.15], aL: [0.8, 1.2, 0.15] };
  const anims: Record<string, AnimDef<TidePose>> = {
    idle: seq<TidePose>(6, [0, 1, 2, 3, 4, 5].map(i => { const ph = i / 6 * TAU, b = Math.sin(ph) * 0.12; return { ...TIDE, ph, h: 1 + Math.cos(ph) * 0.03, aR: [0.6, -1.3, 0.8 + b] as Vec3, aL: [0.6, 1.3, 0.8 - b] as Vec3 }; }), true),
    windup: seq<TidePose>(6, [W, { ...W, ph: 2, eyes: 4, h: 1.12, aR: [-1, -1.5, 3.0] }], true),
    attack: seq<TidePose>(12, [
      W, { ...W, eyes: 4, aR: [-0.5, -2.3, 2.1], lean: -0.34 }, { ...TIDE, eyes: 3, lean: 0.2, aR: [1.3, -2.2, 1.0] },
      { ...TIDE, eyes: 2, lean: 0.6, aR: [2.4, 0.3, 0.45], aL: [-0.2, 1.5, 1.0] }, { ...TIDE, lean: 0.55, aR: [1.6, 1.7, 0.6], aL: [-0.2, 1.5, 1.0] }, { ...TIDE, lean: 0.35, aR: [1.0, -0.6, 0.7] },
    ], false, 3, 4),
    reach: seq<TidePose>(12, [
      { ...TIDE, lean: -0.2, eyes: 3, aR: [-0.6, -0.9, 2.2] }, { ...TIDE, lean: -0.3, eyes: 4, aR: [-0.9, -0.7, 2.0], h: 1.06 }, { ...TIDE, lean: 0.3, eyes: 3, aR: [1.5, -0.4, 1.2] },
      { ...TIDE, lean: 0.8, eyes: 2, aR: [3.0, 0, 0.35], h: 0.94 }, { ...TIDE, lean: 0.75, aR: [2.8, 0, 0.3], h: 0.94 }, { ...TIDE, lean: 0.4, aR: [1.4, -0.8, 0.6] },
    ], false, 3, 4),
    cast: seq<TidePose>(10, [1, 2, 3, 4, 2, 1].map((eyes, i) => ({ ...TIDE, eyes, ph: i, lean: [0.2, 0, -0.1, 0.1, 0.2, 0.25][i], h: [1, 1.05, 1.1, 1.14, 1.06, 1][i], aR: [0.1, -1.9 - (i === 3 ? 0.3 : 0), [1, 1.9, 2.6, 2.9, 2, 1][i]] as Vec3, aL: [0.1, 1.9 + (i === 3 ? 0.3 : 0), [1, 1.9, 2.6, 2.9, 2, 1][i]] as Vec3 })), false, 3, 4),
    pull: seq<TidePose>(8, [0, 1, 2, 3].map(i => { const c = Math.cos(i / 4 * TAU), s = Math.sin(i / 4 * TAU); return { ...TIDE, ph: i * 1.57, lean: 0.5, eyes: 2, aR: [2.1 - 0.5 * c, -0.7, 0.7 + 0.3 * s] as Vec3, aL: [2.1 + 0.5 * c, 0.7, 0.7 - 0.3 * s] as Vec3 }; }), true),
    hit: seq<TidePose>(8, [{ ...TIDE, lean: -0.4, h: 0.9, eyes: 0.5, thin: 0.2 }, { ...TIDE, lean: -0.1, h: 0.96 }]),
    stagger: seq<TidePose>(4, [droop, { ...droop, ph: 2, thin: 0.7, h: 0.72 }], true),
    die: seq<TidePose>(8, [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const t = i / 7; return { ...TIDE, ph: i, eyes: i < 2 ? 2 - i * 1.5 : 0, lean: 0.25 - t * 0.25, thin: Math.min(1, t * 1.3), up: Math.pow(t, 1.6), aR: [0.4, -1.4, 0.8 + t * 3] as Vec3, aL: [0.4, 1.4, 0.8 + t * 3] as Vec3 }; })),
  };
  return { set: 'undertow', build: tideParts, anims, opts: { w: 128, h: 128, ax: 64, ay: 98 } };
}

// ------------------------------------------------------------------ source
let defs: SetDef<any>[] | null = null; // eslint-disable-line @typescript-eslint/no-explicit-any
const DEFS = (): SetDef<any>[] => defs ??= [choirmaster(), glimmerhart(), brannoch(), hollowMaw(), maren(), undertow()]; // eslint-disable-line @typescript-eslint/no-explicit-any
export const BOSS_SETS = ['choirmaster', 'glimmerhart', 'brannoch', 'hollow_maw', 'maren', 'undertow'] as const;
export const source: BakeSource = {
  name: 'bosses',
  frames(): Frame[] {
    const out: Frame[] = [];
    for (const d of DEFS()) out.push(...bakeSet(d.set, d.build, d.anims, d.opts).frames);
    return out;
  },
  anims(): Record<string, Record<string, AnimMeta>> {
    const out: Record<string, Record<string, AnimMeta>> = {};
    for (const d of DEFS()) {
      const m: Record<string, AnimMeta> = out[d.set] = {};
      for (const [name, a] of Object.entries(d.anims as Record<string, AnimDef<unknown>>)) {
        m[name] = { frames: a.frames, fps: a.fps, loop: a.loop, dirs: a.dirs ?? 8 };
        if (a.hitFrame !== undefined) m[name].hitFrame = a.hitFrame;
        if (a.recoverFrame !== undefined) m[name].recoverFrame = a.recoverFrame;
      }
    }
    return out;
  },
};
