// GLOAMWICK tier-2 mobs: snuffer, wailer, pallbearer, lurker, tusker, poacher_blade, poacher_bow, husk.
// (dimling / thornwolf / mourner live in art/characters.ts.) Every set: 8 directions, frames `${set}/${anim}/${dir}/${i}`,
// standard anims idle 4 / walk 6 / windup 2 / attack 5 (hitFrame 2, recoverFrame 3) / hit 2 / die 5, plus per-mob extras.
// Shape language: snuffer = cone, wailer = floating inverted triangle, pallbearer = rectangle, lurker = low mound + long arms.
import type { BakeSource, Frame, Mat, Part } from '../tools/bake/api';
import type { AnimMeta } from '../src/core/types';
import { box, cone, cyl, ell, limb, mvec, rod, taper, v3, type M3, type Vec3 } from '../tools/bake/render';
import { bakeSet, biped, bipedMobAnims, glow, ik2, mixPose, poseSeq, quadMobAnims, quadruped, shade, smearArc, BIPED_REST, type AnimDef, type BipedPose, type QuadPose } from '../tools/bake/rig';

type Baked = { frames: Frame[]; anims: Record<string, AnimMeta> };
/** biped pose + mob-specific flags read by the `extras` callbacks */
type MP = BipedPose & { rock?: boolean; orb?: number; streak?: boolean };
type Anims<P> = Record<string, AnimDef<P>>;
const EYE: Mat = { ...glow('salt', 4), detail: true };
const full = (p: MP): Required<BipedPose> => ({ ...BIPED_REST, ...p });
const mix = (a: MP, b: MP, t: number): MP => mixPose(full(a), full(b), t);
const up: Vec3 = [0, 0, 1];
const add = (a: Vec3, d: Vec3, t: number): Vec3 => [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t];

// ---------------------------------------------------------------------------------------------------------------------
// SNUFFER — squat shade under a huge brass candle-snuffer cone, carrying a snuffer pole.
// ---------------------------------------------------------------------------------------------------------------------
function bakeSnuffer(): Baked {
  const rig = biped({
    height: 1.15, head: 'bald', coat: 'robe', eyes: false, proportions: { legs: 0.6, width: 1.35, head: 1.2, arms: 1.1, limb: 1.2 },
    mats: { skin: shade('gloam', -1.4), body: 'gloam', legs: shade('gloam', -1), coat: shade('gloam', -0.4), hands: shade('gloam', 0.8), trim: shade('heather', -0.4) },
    extras: (j, p) => {
      const out: Part[] = [];
      out.push({ ...cone(j.headPt([0, 0, 0.24]), [0.64, 0.64, 0.74], 'brass'), m: j.H });
      out.push({ ...cyl(j.headPt([0, 0, -0.12]), [0.7, 0.7, 0.05], shade('brass', -0.7)), m: j.H });
      out.push(ell(j.headPt([0, 0, 0.63]), [0.12, 0.12, 0.12], shade('brass', 0.5)));
      for (const s of [1, -1]) out.push({ ...box(j.headPt([0.215, s * 0.09, -0.17]), [0.05, 0.07, 0.07], EYE), m: j.H });
      // the pole: wooden shaft, a small brass bell hanging mouth-down at the tip
      const d = j.itemDir, h = j.handR, tip = add(h, d, 0.74);
      out.push(rod(add(h, d, -0.3), tip, 0.03, 'wood'));
      out.push(taper([tip[0], tip[1], tip[2] - 0.13], [tip[0], tip[1], tip[2] + 0.13], 0.13, 'brass'));
      if (p.smear) out.push(...smearArc(h, v3.norm(mvec(j.T, p.smear)), d, 0.78, 'gloam'));
      return out;
    },
  });
  const base: MP = { handR: [0.2, -0.24, 0.14], item: [0.35, 0, 0.95], head: [0, -8] };
  const lib = bipedMobAnims({ attack: 'chop', gait: 'shamble', base });
  const anims: Anims<MP> = {
    ...lib,
    // dabbing the bell down over a flame in front of it
    snuff: { frames: 4, fps: 6, loop: true, pose: i => ({ ...base, lean: 18 + [0, 4, 6, 2][i], head: [0, 6], root: [0.02, 0, -0.04 - [0, 0.02, 0.04, 0.01][i]], handR: [0.3, -0.16, [0.3, 0.24, 0.18, 0.26][i]], item: [0.95, 0.05, [0.1, -0.05, -0.2, -0.02][i]] }) },
  };
  return bakeSet<MP>('snuffer', p => rig.build(p), anims, { w: 64, h: 64, ay: 46 });
}

// ---------------------------------------------------------------------------------------------------------------------
// WAILER — floating veiled shade, no legs: the robe tapers to a wisp, long sleeves trail from the hands.
// ---------------------------------------------------------------------------------------------------------------------
function bakeWailer(): Baked {
  const robe = shade('gloam', -0.2), veil = shade('gloam', 1.2);
  const rig = biped({
    height: 1.6, head: 'veil', coat: 'none', eyes: false, proportions: { legs: 1.3, width: 0.85, arms: 1.25, limb: 0.8 },
    mats: { skin: shade('gloam', -1.5), body: robe, legs: robe, head: veil, hands: shade('bone', 0.4) },
    extras: (j, p) => {
      const out: Part[] = [], sw = p.sway * 0.12;
      const tail = v3.add(j.pelvis, mvec(j.B, [-0.16 - p.lean * 0.004, sw, -0.5]));
      out.push(taper(j.torso([0, 0, 0.3]), tail, 0.27, robe));
      out.push(taper(j.torso([-0.05, 0.06, 0.1]), v3.add(tail, [-0.1, 0.08 + sw, 0.12]), 0.16, shade('gloam', -0.5)));
      for (const h of [j.handL, j.handR]) out.push(taper(v3.add(h, [0, 0, 0.04]), v3.add(h, [-0.1, sw, -0.46]), 0.1, veil));
      for (const s of [1, -1]) out.push({ ...box(j.headPt([0.205, s * 0.075, 0]), [0.05, 0.065, 0.11], EYE), m: j.H });
      const orb = (p as MP).orb ?? 0;
      if (orb > 0) {
        const c = v3.add(v3.mid(j.handL, j.handR), mvec(j.T, [0.08, 0, 0.04]));
        out.push(ell(c, [orb, orb, orb], glow('gloam', 4, false)), ell(c, [orb * 0.5, orb * 0.5, orb * 0.5], glow('salt', 4, false)));
      }
      return out;
    },
  });
  const base: MP = { handR: [0.14, -0.3, 0.1], handL: [0.14, 0.3, 0.1] };
  const lib = bipedMobAnims({ attack: 'claw', base }), cast = bipedMobAnims({ attack: 'cast', base });
  const bob = (a: AnimDef<BipedPose>, amp: number): AnimDef<MP> => ({ ...a, pose: (i, n) => { const q = a.pose(i, n); const r = q.root ?? [0, 0, 0]; return { ...q, root: [r[0], r[1], r[2] + amp * Math.sin((i / n) * Math.PI * 2)], sway: Math.cos((i / n) * Math.PI * 2) }; } });
  const anims: Anims<MP> = {
    ...lib, idle: bob(lib.idle, 0.05), walk: { ...bob(lib.walk, 0.04), pose: (i, n) => ({ ...bob(lib.walk, 0.04).pose(i, n), lean: 14 }) },
    windup: { ...lib.windup, pose: (i, n) => ({ ...lib.windup.pose(i, n), orb: 0.1 + i * 0.05, head: [0, -18] }) },
    cast: { ...cast.attack, fps: 10, pose: (i, n) => ({ ...cast.attack.pose(i, n), orb: [0.12, 0.2, 0.3, 0.12, 0][i] }) },
  };
  // drop the rig's legs (first 6 parts): it floats
  return bakeSet<MP>('wailer', p => rig.build(p).slice(6), anims, { w: 64, h: 72, ay: 54 });
}

// ---------------------------------------------------------------------------------------------------------------------
// PALLBEARER — big armoured gloam-knight: box helm, coffin-lid tower shield, mace. ~36 px tall.
// ---------------------------------------------------------------------------------------------------------------------
function bakePallbearer(): Baked {
  const plate = shade('metal', -0.9), dark = shade('slate', -0.4), lid = shade('wood', -0.4);
  const rig = biped({
    height: 1.8, head: 'bald', eyes: false, item: 'club', proportions: { width: 1.45, limb: 1.5, head: 0.9, torso: 1.08, legs: 0.95 },
    mats: { skin: dark, body: plate, legs: dark, boots: plate, hands: plate, belt: shade('gloam', 0.3), item: { shaft: 'slate' } },
    extras: (j) => {
      const out: Part[] = [];
      // helm with a glowing slit
      out.push({ ...box(j.headPt([0, 0, 0.03]), [0.4, 0.4, 0.44], plate), m: j.H });
      out.push({ ...box(j.headPt([0.2, 0, 0.02]), [0.04, 0.3, 0.06], { ...glow('gloam', 4), detail: true }), m: j.H });
      for (const s of [1, -1]) out.push({ ...box(j.torso([0, s * 0.31, 0.47]), [0.3, 0.22, 0.16], shade('metal', -0.3)), m: j.T });
      // mace head
      const mh = add(j.handR, j.itemDir, 0.62);
      out.push(ell(mh, [0.27, 0.27, 0.27], shade('metal', -0.2)), ell(mh, [0.31, 0.31, 0.09], glow('gloam', 2)));
      // coffin-lid shield: faces away from the chest, stands upright
      const hl = j.handL, c = j.chest;
      const n = v3.norm([hl[0] - c[0], hl[1] - c[1], 0]), y = v3.norm(v3.cross(up, n));
      const m: M3 = [n[0], y[0], 0, n[1], y[1], 0, 0, 0, 1];
      const sc = add(hl, n, 0.1);
      out.push({ ...box([sc[0], sc[1], sc[2] + 0.2], [0.08, 0.6, 0.5], lid), m });
      out.push({ ...box([sc[0], sc[1], sc[2] - 0.3], [0.08, 0.46, 0.56], lid), m });
      const f = add(sc, n, 0.05);
      out.push({ ...box([f[0], f[1], f[2] - 0.08], [0.03, 0.07, 0.9], 'brass'), m }, { ...box([f[0], f[1], f[2] + 0.22], [0.03, 0.4, 0.07], 'brass'), m });
      return out;
    },
  });
  const base: MP = { handL: [0.2, 0.3, 0.2], handR: [0.08, -0.3, 0.06], item: [0.4, -0.1, 0.9] };
  const anims: Anims<MP> = {
    ...bipedMobAnims({ attack: 'swing', base }),
    guard: { frames: 2, fps: 4, loop: true, pose: i => ({ ...base, handL: [0.38, 0.03, 0.22], lean: 10 + i * 2, twist: 12, root: [0, 0, -0.08 - i * 0.02], footL: [0.13, 0.1, 0], footR: [-0.1, -0.1, 0], head: [-10, 8] }) },
  };
  return bakeSet<MP>('pallbearer', p => rig.build(p), anims, { w: 88, h: 88, ay: 64 });
}

// ---------------------------------------------------------------------------------------------------------------------
// POACHERS — brigands in hides: falchion + round shield / hooded archer.
// ---------------------------------------------------------------------------------------------------------------------
function bakePoacherBlade(): Baked {
  const rig = biped({
    height: 1.45, head: 'hood', item: 'shield', proportions: { width: 1.08 },
    mats: { skin: 'skin', body: shade('dirt', 0.7), legs: shade('wood', -0.4), boots: 'dirt', head: shade('wood', 0.3), belt: 'wood', item: { shaft: 'wood', fitting: 'rust' } },
    extras: (j) => [{ ...ell(j.torso([-0.02, 0, 0.43]), [0.34, 0.58, 0.2], shade('sand', -0.8)), m: j.T }],
  });
  const base: MP = { handL: [0.16, 0.27, 0.16], item2: [0, 0, 1], handR: [0.1, -0.28, 0.07], item: [0.72, -0.22, -0.4] };
  const anims: Anims<MP> = {
    ...bipedMobAnims({ attack: 'swing', base }),
    block: { frames: 2, fps: 8, loop: false, pose: i => ({ ...base, handL: [0.36, 0.05, 0.3], lean: 8 + i * 3, twist: 14, root: [-0.01 * i, 0, -0.06 - i * 0.03], footL: [0.12, 0.1, 0], footR: [-0.1, -0.1, 0] }) },
  };
  return bakeSet<MP>('poacher_blade', p => rig.build(p), anims, { w: 64, h: 64, ay: 46 });
}

function bakePoacherBow(): Baked {
  const rig = biped({
    height: 1.42, head: 'hood', item: 'bow', cape: true, proportions: { width: 0.95 },
    mats: { skin: 'skin', body: shade('forest', -0.3), legs: shade('dirt', 0.2), boots: 'wood', head: shade('forest', -0.8), cape: shade('forest', -0.8), belt: 'wood' },
    extras: (j, p) => {
      const out: Part[] = [];
      out.push(rod(j.torso([-0.14, -0.1, 0.1]), j.torso([-0.16, 0.12, 0.56]), 0.05, 'wood')); // quiver
      if ((p as MP).streak) {
        const f: Vec3 = [j.B[0], j.B[3], j.B[6]], a = add(j.handL, f, 0.2);
        out.push(limb(a, add(a, f, 0.5), 0.03, glow('salt', 4, false)), limb(add(a, f, 0.5), add(a, f, 0.8), 0.02, glow('salt', 3, false)));
      }
      return out;
    },
  });
  const base: MP = { handL: [0.14, 0.28, 0.12], item2: [0.14, 0, 1] };
  const feet: MP = { footL: [0.08, 0.12, 0], footR: [-0.08, -0.12, 0] };
  const nock: MP = { ...base, ...feet, twist: -30, handL: [0.3, 0.32, 0.36], item2: [0.1, -0.2, 1], handR: [0.2, 0.2, 0.36], arrow: true, head: [25, 0] };
  const draw: MP = { ...base, ...feet, twist: -56, lean: -4, root: [-0.02, 0, -0.03], handL: [0.23, 0.53, 0.46], item2: [0, 0, 1], handR: [-0.08, 0.08, 0.46], elbowR: [-0.6, -0.5, 0.5], arrow: true, head: [52, 0] };
  const loose: MP = { ...draw, arrow: false, streak: true, handR: [-0.22, -0.04, 0.5], root: [-0.04, 0, -0.03] };
  const anims: Anims<MP> = {
    ...bipedMobAnims({ attack: 'swing', gait: 'prowl', base }),
    windup: { frames: 2, fps: 8, loop: true, pose: i => ({ ...draw, handR: [-0.08 - i * 0.03, 0.08, 0.46], lean: -4 - i * 2 }) },
    attack: { frames: 5, fps: 12, loop: false, hitFrame: 2, recoverFrame: 3, pose: poseSeq<MP>(base, [
      nock, draw, loose,
      { ...draw, arrow: false, twist: -50, handL: [0.24, 0.52, 0.44], item2: [0.3, 0, 1], handR: [-0.26, -0.12, 0.44], head: [48, 0] },
      { ...feet, twist: -28, handL: [0.26, 0.36, 0.3], item2: [0.15, -0.1, 1], handR: [0, -0.24, 0.2], head: [20, 0] },
    ]) },
  };
  return bakeSet<MP>('poacher_bow', p => rig.build(p), anims, { w: 64, h: 64, ay: 46 });
}

// ---------------------------------------------------------------------------------------------------------------------
// HUSK — gloam-taken miner: slumped, pick dragging, a dim lamp hanging off the helmet. Attack = overhand rock throw.
// ---------------------------------------------------------------------------------------------------------------------
function bakeHusk(): Baked {
  const rig = biped({
    height: 1.35, head: 'hat', item: 'pick', proportions: { width: 1.05, arms: 1.12 },
    mats: { skin: shade('gloam', 0.6), body: shade('dirt', 0.3), legs: shade('slate', -0.3), boots: 'dirt', head: shade('metal', -0.6), hands: shade('gloam', 0.9), belt: 'wood', eye: EYE },
    extras: (j, p) => {
      const out: Part[] = [];
      const l = j.headPt([0.27, 0, 0.0]);
      out.push(rod(j.headPt([0.2, 0, 0.12]), [l[0], l[1], l[2] + 0.06], 0.02, 'brass'));
      out.push(ell(l, [0.12, 0.12, 0.13], glow('flame', 2)), ell([l[0], l[1], l[2] + 0.07], [0.1, 0.1, 0.05], 'brass'));
      if ((p as MP).rock) out.push(ell(v3.add(j.handL, [0, 0, 0.08]), [0.2, 0.18, 0.17], 'stone'));
      return out;
    },
  });
  const base0: MP = { item: [0.9, 0, -0.42], head: [0, 8] };
  const lib = bipedMobAnims({ attack: 'claw', gait: 'shamble', base: base0 });
  const base: MP = lib.idle.pose(0, 4);
  const wind: MP = { ...base, lean: -4, twist: 28, head: [-10, 4], handL: [-0.14, 0.26, 0.74], elbowL: [-0.3, 0.8, 0.3], rock: true, root: [-0.05, 0, -0.03] };
  const strike: MP = { ...base, lean: 40, twist: -26, handL: [0.42, 0.08, 0.36], root: [0.12, 0, -0.08], footL: [0.17, 0.1, 0] };
  const after: MP = { ...strike, lean: 46, handL: [0.36, 0.12, 0.1], root: [0.13, 0, -0.1] };
  const anims: Anims<MP> = {
    ...lib,
    windup: { frames: 2, fps: 8, loop: true, pose: i => ({ ...wind, lean: -4 - i * 4, handL: [-0.14 - i * 0.03, 0.26, 0.74] }) },
    attack: { frames: 5, fps: 12, loop: false, hitFrame: 2, recoverFrame: 3, pose: poseSeq<MP>(base, [{ ...mix(base, wind, 0.7), rock: true }, wind, strike, after, mix(after, base, 0.7)]) },
  };
  return bakeSet<MP>('husk', p => rig.build(p), anims, { w: 64, h: 64, ay: 46 });
}

// ---------------------------------------------------------------------------------------------------------------------
// TUSKER — heavy boar, moss on its back.
// ---------------------------------------------------------------------------------------------------------------------
type TP = QuadPose & { stars?: number };
function bakeTusker(): Baked {
  const rig = quadruped({
    height: 0.6, length: 1.25, girth: 0.46, headSize: 1.3, snout: 1.35, legThick: 1.35, neck: 0.7, carriage: -0.35, hump: 0.35,
    ears: 'point', tail: 'stub', tusks: true, mane: { count: 6, size: 0.17 },
    mats: { body: shade('dirt', 0.3), belly: shade('dirt', -0.5), legs: shade('dirt', -0.8), head: shade('dirt', 0.1), snout: shade('skin', -1), mane: shade('wood', -0.8), horn: shade('bone', 1), eye: { ...glow('rust', 4), detail: true } },
    extras: (j, p) => {
      const out: Part[] = [];
      out.push({ ...ell(j.bodyPt([0.2, 0.04, 0.38]), [0.46, 0.44, 0.2], 'grass'), m: j.B });
      out.push({ ...ell(j.bodyPt([-0.2, -0.05, 0.25]), [0.4, 0.4, 0.16], 'forest'), m: j.B });
      out.push({ ...ell(j.bodyPt([0.0, 0.16, 0.3]), [0.2, 0.16, 0.12], shade('grass', 1)), m: j.B });
      const st = (p as TP).stars;
      if (st !== undefined) for (let k = 0; k < 3; k++) {
        const a = st * 1.05 + k * 2.094;
        out.push(ell(v3.add(j.head, [Math.cos(a) * 0.26, Math.sin(a) * 0.26, 0.34]), [0.08, 0.08, 0.08], { ...glow('brass', 4, false), detail: true }));
      }
      return out;
    },
  });
  const anims: Anims<TP> = {
    ...quadMobAnims({ attack: 'gore', stride: 0.14 }),
    charge: { frames: 4, fps: 12, loop: true, pose: (i, n) => {
      const ph = (i / n) * Math.PI * 2, c = Math.cos(ph), s = Math.sin(ph);
      const f: Vec3 = [0.26 * c, 0, Math.max(0, -s) * 0.14], b: Vec3 = [-0.24 * c, 0, Math.max(0, s) * 0.14];
      return { root: [0, 0, 0.05 * Math.abs(s)], body: [0, 6 + s * 7, 0], head: [0, 26], fl: f, fr: [f[0] + 0.05, 0, f[2]], bl: b, br: [b[0] - 0.05, 0, b[2]], bristle: 1.9, tail: [0, 70] };
    } },
    stunned: { frames: 2, fps: 4, loop: true, pose: i => ({ root: [0, 0, -0.08], body: [0, 6, i ? 5 : -5], head: [i ? 16 : -16, 28], jaw: 0.5, fl: [0.06, 0.07, 0], fr: [0.06, -0.07, 0], bl: [-0.04, 0.05, 0], br: [-0.04, -0.05, 0], tail: [i ? 20 : -20, -40], bristle: 0.4, stars: i }) },
  };
  return bakeSet<TP>('tusker', p => rig.build(p), anims, { w: 64, h: 56, ay: 38 });
}

// ---------------------------------------------------------------------------------------------------------------------
// LURKER — bog-reacher: a mostly-submerged mass of weed with two long arms (custom model, no rig).
// ---------------------------------------------------------------------------------------------------------------------
interface LP { rise: number; aL: Vec3; aR: Vec3; lean?: number; ripple?: number; eyes?: boolean }
function lurkerParts(p: LP): Part[] {
  const out: Part[] = [], r = Math.max(0, p.rise), ln = p.lean ?? 0, rp = (p.ripple ?? 0) % 1;
  // bog pool + one expanding ripple ring
  out.push(cyl([0, 0, 0.004], [1.25, 1.25, 0.008], glow('water', 0, false)));
  const rr = 0.62 + rp * 0.5;
  out.push(cyl([0, 0, 0.01], [rr, rr, 0.008], glow('water', rp < 0.5 ? 3 : 2, false)), cyl([0, 0, 0.016], [rr - 0.14, rr - 0.14, 0.008], glow('water', 0, false)));
  if (r >= 0.2) {
    const k = 0.6 + 0.4 * Math.min(1, r), top = 0.62 * r;
    out.push(ell([ln * 0.05, 0, 0.3 * r], [0.78 * k, 0.84 * k, 0.6 * r + 0.06], shade('marsh', -0.3)));
    out.push(ell([0.1 + ln * 0.16, 0, 0.5 * r], [0.46, 0.5, 0.42 * r + 0.04], shade('marsh', 0.4)));
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047 + 0.5, c = Math.cos(a), s = Math.sin(a);
      out.push(taper([c * 0.12 + ln * 0.14, s * 0.12, top + 0.03], [c * 0.44 * k, s * 0.46 * k, 0.06], 0.085, shade(i % 2 ? 'forest' : 'marsh', i % 2 ? 0 : -1)));
    }
    if (r >= 0.35) for (const s of [1, -1]) {
      const sh: Vec3 = [0.04 + ln * 0.08, s * 0.3, 0.4 * r], t = s > 0 ? p.aL : p.aR;
      const a = ik2(sh, t, 0.52, 0.52, [-0.3, s * 0.6, 0.9]);
      out.push(limb(sh, a.mid, 0.07, shade('marsh', -0.8)), limb(a.mid, a.end, 0.055, shade('marsh', -0.2)));
      const d = v3.norm(v3.sub(a.end, a.mid));
      out.push(ell(a.end, [0.15, 0.15, 0.15], shade('marsh', 0.6)));
      for (const o of [-1, 0, 1]) out.push(taper(a.end, v3.add(add(a.end, d, 0.2), [0, o * 0.09, o === 0 ? -0.03 : 0.02]), 0.035, shade('bone', -0.5)));
    }
  }
  if (p.eyes !== false) {
    const ez = r >= 0.2 ? 0.56 * r : 0.05, ex = r >= 0.2 ? 0.3 + ln * 0.16 : 0.1;
    for (const s of [1, -1]) out.push(box([ex, s * 0.11, ez], [0.06, 0.07, 0.07], EYE));
  }
  return out;
}
function bakeLurker(): Baked {
  const rest = (z = 0.06, x = 0.5): Pick<LP, 'aL' | 'aR'> => ({ aL: [x, 0.52, z], aR: [x, -0.52, z] });
  const upA: Pick<LP, 'aL' | 'aR'> = { aL: [-0.12, 0.5, 1.02], aR: [-0.12, -0.5, 1.02] };
  const slam: Pick<LP, 'aL' | 'aR'> = { aL: [0.96, 0.16, 0.08], aR: [0.96, -0.16, 0.08] };
  const seq = (ks: LP[]) => (i: number): LP => ks[Math.min(i, ks.length - 1)];
  const anims: Anims<LP> = {
    idle: { frames: 4, fps: 5, loop: true, pose: i => ({ rise: 1 - [0, 0.04, 0.08, 0.04][i], ...rest(0.06 + [0, 0.03, 0.06, 0.03][i]), ripple: i / 4 }) },
    walk: { frames: 6, fps: 10, loop: true, pose: (i, n) => { const ph = (i / n) * Math.PI * 2, c = Math.cos(ph), s = Math.sin(ph); return { rise: 0.62, lean: 0.6, aL: [0.55 + 0.22 * c, 0.42, 0.05 + Math.max(0, -s) * 0.2], aR: [0.55 - 0.22 * c, -0.42, 0.05 + Math.max(0, s) * 0.2], ripple: i / n }; } },
    windup: { frames: 2, fps: 8, loop: true, pose: i => ({ rise: 1.12 + i * 0.05, lean: -1, aL: [-0.12 - i * 0.04, 0.5, 1.02 + i * 0.04], aR: [-0.12 - i * 0.04, -0.5, 1.02 + i * 0.04], ripple: 0.2 + i * 0.4 }) },
    attack: { frames: 5, fps: 12, loop: false, hitFrame: 2, recoverFrame: 3, pose: seq([
      { rise: 1.05, lean: -0.6, aL: [0.1, 0.52, 0.8], aR: [0.1, -0.52, 0.8], ripple: 0.1 }, { rise: 1.15, lean: -1, ...upA, ripple: 0.3 },
      { rise: 0.85, lean: 1.4, ...slam, ripple: 0.5 }, { rise: 0.75, lean: 1.6, aL: [0.9, 0.2, 0.04], aR: [0.9, -0.2, 0.04], ripple: 0.8 },
      { rise: 0.9, lean: 0.5, ...rest(0.1, 0.65), ripple: 0.95 },
    ]) },
    hit: { frames: 2, fps: 8, loop: false, pose: seq([{ rise: 0.8, lean: -1.4, aL: [-0.1, 0.8, 0.5], aR: [-0.1, -0.8, 0.5], ripple: 0.3 }, { rise: 0.9, lean: -0.6, ...rest(0.2, 0.3), ripple: 0.6 }]) },
    die: { frames: 5, fps: 8, loop: false, pose: seq([
      { rise: 0.95, lean: -1.2, aL: [0, 0.7, 0.8], aR: [0, -0.7, 0.8], ripple: 0.1 }, { rise: 0.7, lean: -0.6, aL: [0.2, 0.7, 0.5], aR: [0.1, -0.7, 0.6], ripple: 0.3 },
      { rise: 0.42, aL: [0.3, 0.6, 0.2], aR: [0.2, -0.6, 0.3], ripple: 0.5, eyes: false }, { rise: 0.22, ...rest(), ripple: 0.7, eyes: false }, { rise: 0, ...rest(), ripple: 0.95, eyes: false },
    ]) },
    hidden: { frames: 2, fps: 2, loop: true, pose: i => ({ rise: 0, ...rest(), ripple: 0.15 + i * 0.45 }) },
    emerge: { frames: 4, fps: 10, loop: false, pose: seq([
      { rise: 0.25, ...rest(), ripple: 0.2 }, { rise: 0.55, ...rest(0.25, 0.4), ripple: 0.45 }, { rise: 0.95, aL: [0.3, 0.6, 0.7], aR: [0.3, -0.6, 0.7], ripple: 0.7 }, { rise: 1.08, aL: [0.4, 0.58, 0.4], aR: [0.4, -0.58, 0.4], ripple: 0.9 },
    ]) },
    grab: { frames: 4, fps: 8, loop: true, pose: i => { const t = [0, 0.6, 1, 0.4][i]; return { rise: 0.95 - t * 0.08, lean: 0.9 - t * 1.2, aL: [0.78 - t * 0.16, 0.13, 0.3 + t * 0.05], aR: [0.78 - t * 0.16, -0.13, 0.3 + t * 0.05], ripple: i / 4 }; } },
  };
  return bakeSet<LP>('lurker', p => lurkerParts(p), anims, { w: 72, h: 64, ay: 42 });
}

// ---------------------------------------------------------------------------------------------------------------------
/** per-set bakers (also used by review scripts to bake one creature at a time) */
export const MOB_BAKERS: Record<string, () => Baked> = {
  snuffer: bakeSnuffer, wailer: bakeWailer, pallbearer: bakePallbearer, lurker: bakeLurker,
  tusker: bakeTusker, poacher_blade: bakePoacherBlade, poacher_bow: bakePoacherBow, husk: bakeHusk,
};
export const MOB_SETS = Object.keys(MOB_BAKERS);
let cache: { frames: Frame[]; anims: Record<string, Record<string, AnimMeta>> } | null = null;
function bakeAll(): NonNullable<typeof cache> {
  if (!cache) {
    cache = { frames: [], anims: {} };
    for (const set of MOB_SETS) { const r = MOB_BAKERS[set](); cache.frames.push(...r.frames); cache.anims[set] = r.anims; }
  }
  return cache;
}
export const source: BakeSource = { name: 'mobs', frames: () => bakeAll().frames, anims: () => bakeAll().anims };
