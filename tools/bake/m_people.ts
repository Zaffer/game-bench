// Players, townsfolk, Wearers (humanoid rig).
import { reg } from './registry';
import { humanoid, playerPose, PLAYER_ANIMS, type Look, type Weapon } from './humanoid';

const PLAYER_LOOK: Look = { coat: 'oilskin', pants: 'cloth', skin: 'skin', hair: 'hair', boots: 'leather', hat: 'souwester', skirt: 0.7 };
for (const w of ['gaff', 'cutlass', 'maul', 'gun', 'hatchet'] as Weapon[]) {
  reg({
    name: 'pl_' + w, anims: PLAYER_ANIMS, dirs: 8, opts: { cw: 96, ch: 88, ay: 62 }, shadow: 0.34,
    build: (s, anim, f, n, facing) => humanoid(s, PLAYER_LOOK, playerPose(anim, f, n, w), w, facing, w === 'hatchet' ? 'hatchet' : 'none'),
  });
}

// ---- Hale's Reeve: a head taller than anyone in Lowmark, and he knows it
const REEVE_LOOK: Look = { coat: 'cloth', pants: 'slate', skin: 'skinDark', hair: 'hair', boots: 'ink', hat: 'tricorn', hatMat: 'ink', skirt: 1.0, scarf: 'oilRed', beard: true, bulk: 1.25, height: 1.34 };
reg({ name: 'reeve', anims: PLAYER_ANIMS, dirs: 8, opts: { cw: 148, ch: 132, ay: 92 }, shadow: 0.46, build: (s, anim, f, n, facing) => humanoid(s, REEVE_LOOK, playerPose(anim, f, n, 'gaff'), 'gaff', facing) });

// ---- townsfolk
import { NPC_ANIMS, basePose, P } from './humanoid';
const NPCS: Record<string, { look: Look; w?: Weapon; down?: boolean }> = {
  npc_hale: { look: { coat: 'cloth', pants: 'slate', skin: 'skin', hair: 'hairGrey', boots: 'leather', hat: 'tricorn', hatMat: 'slate', skirt: 1.0, scarf: 'oilRed', hairLong: true, height: 1.06 } },
  npc_tally: { look: { coat: 'clothBrown', pants: 'cloth', skin: 'skin', hair: 'hair', boots: 'leather', hat: 'cap', hatMat: 'oilTeal', skirt: 0.5, apron: 'sail', belly: 1.15, bulk: 1.12 } },
  npc_brannock: { look: { coat: 'slate', pants: 'leather', skin: 'skinDark', hair: 'hair', boots: 'leather', hat: 'bare', beard: true, skirt: 0.3, apron: 'leather', bulk: 1.25, height: 1.06 }, w: 'hatchet' },
  npc_pip: { look: { coat: 'oilTeal', pants: 'cloth', skin: 'skin', hair: 'rust', boots: 'leather', hat: 'cap', hatMat: 'oilRed', skirt: 0.6, child: true } },
  npc_ansel: { look: { coat: 'slate', pants: 'cloth', skin: 'skin', hair: 'hairGrey', boots: 'leather', hat: 'keeper', hatMat: 'cloth', beard: true, skirt: 1.0, height: 0.98 }, w: 'lantern' },
  npc_cook: { look: { coat: 'sail', pants: 'cloth', skin: 'skin', hair: 'hair', boots: 'leather', hat: 'bandana', hatMat: 'oilRed', skirt: 0.4, apron: 'sail', belly: 1.2, bulk: 1.1 }, down: true },
  npc_ferry: { look: { coat: 'slate', pants: 'slate', skin: 'skinDark', hair: 'hair', boots: 'leather', hat: 'hood', hatMat: 'slate', skirt: 1.0 }, w: 'oar' },
  npc_town1: { look: { coat: 'oilskin', pants: 'cloth', skin: 'skin', hair: 'hair', boots: 'leather', hat: 'cap', hatMat: 'cloth', skirt: 0.5 } },
  npc_town2: { look: { coat: 'oilskin', pants: 'clothBrown', skin: 'skinDark', hair: 'hair', boots: 'leather', hat: 'souwester', skirt: 0.7, beard: true } },
  npc_town3: { look: { coat: 'cloth', pants: 'slate', skin: 'skin', hair: 'hair', boots: 'leather', hat: 'bare', hairLong: true, skirt: 0.9, scarf: 'sail' } },
};
for (const [name, d] of Object.entries(NPCS)) {
  reg({
    name, anims: d.down ? { ...NPC_ANIMS, down: PLAYER_ANIMS.down } : NPC_ANIMS, dirs: 8, opts: { cw: 96, ch: 88, ay: 62 }, shadow: 0.34,
    build: (s, anim, f, n, facing) => humanoid(s, d.look, playerPose(anim, f, n, d.w ?? 'none'), d.w ?? 'none', facing),
  });
}
// ---- Wearers (the Bloom in drowned sailors and diving suits)
const E_ANIMS = { idle: PLAYER_ANIMS.idle, run: { n: 8, fps: 11, loop: true }, a1: PLAYER_ANIMS.a1, a3: PLAYER_ANIMS.a3, hv: PLAYER_ANIMS.hv, cast: PLAYER_ANIMS.cast, hit: PLAYER_ANIMS.hit, die: PLAYER_ANIMS.down, block: PLAYER_ANIMS.block };
const WEARERS: Record<string, { look: Look; w: Weapon; cw?: number; ch?: number; ay?: number }> = {
  w_deck: { look: { coat: 'woodWet', pants: 'slate', skin: 'flesh', hair: 'kelp', boots: 'slate', hat: 'bandana', hatMat: 'slate', hairLong: true, skirt: 0.5, wearer: true }, w: 'cutlass' },
  w_brute: { look: { coat: 'rust', pants: 'slate', skin: 'flesh', hair: 'kelp', boots: 'slate', hat: 'helmet', skirt: 0.3, wearer: true, bulk: 1.4, height: 1.12, belly: 1.3 }, w: 'maul', cw: 120, ch: 104, ay: 72 },
  w_harp: { look: { coat: 'seagrass', pants: 'slate', skin: 'flesh', hair: 'kelp', boots: 'slate', hat: 'hood', hatMat: 'seagrass', skirt: 0.8, wearer: true }, w: 'gun' },
  w_lamp: { look: { coat: 'bloomDeep', pants: 'slate', skin: 'flesh', hair: 'kelp', boots: 'slate', hat: 'helmet', skirt: 1.0, wearer: true, pack: true }, w: 'lantern' },
  captain: { look: { coat: 'oilRed', pants: 'slate', skin: 'flesh', hair: 'kelp', boots: 'ink', hat: 'tricorn', hatMat: 'ink', skirt: 1.0, wearer: true, bulk: 1.42, height: 1.55, hairLong: true, scarf: 'bloom' }, w: 'cutlass', cw: 168, ch: 150, ay: 104 },
};
for (const [name, d] of Object.entries(WEARERS)) {
  reg({
    name, anims: E_ANIMS, dirs: 8, opts: { cw: d.cw ?? 96, ch: d.ch ?? 88, ay: d.ay ?? 62 }, shadow: name === 'w_brute' || name === 'captain' ? 0.5 : 0.34,
    build: (s, anim, f, n, facing) => {
      const a = anim === 'die' ? 'down' : anim === 'cast' && d.w === 'lantern' ? 'castR' : anim;
      let pose = a === 'castR' ? P({ ...basePose(), rArm: [0, [60, 120, 170, 170][f], 20], lArm: [0, 10, 30], wPitch: 90, lean: [-2, -6, -10, -10][f], rLeg: [10, 10], lLeg: [-10, 8] }) : playerPose(a, f, n, d.w);
      // hunched, shambling posture
      if (a === 'idle' || a === 'run') pose = { ...pose, lean: pose.lean + 12, headPitch: pose.headPitch + 10, side: a === 'run' ? 5 * Math.sin((f / n) * Math.PI * 2) : 3 };
      humanoid(s, d.look, pose, d.w, facing);
    },
  });
}

// ---- item icons (shown in the sea-bag): baked at 2x so they stay crisp when scaled down by half
import { prop } from './registry';
import { drawWeapon } from './humanoid';
import { mat, mRotX, mRotY, mRotZ, mTrans } from './sdf';
const D2 = Math.PI / 180;
for (const w of ['gaff', 'cutlass', 'maul', 'gun', 'hatchet'] as Weapon[]) prop('icon_' + w, 80, 80, (s) => { s.push(mTrans(0, 0, 0.9), mRotZ(-45 * D2), mRotY(-42 * D2), mRotX(90 * D2), mTrans(w === 'cutlass' ? -0.7 : -0.5, 0, 0)); s.push(mTrans(0, 0, 0)); (s as any).m; drawWeapon(s, w); s.pop(2); }, { ay: 62 });
{
  const oil = mat('oilskin'), oilD = mat('oilskin', { bias: -1 }), brass = mat('brass', { spec: 1 }), rope = mat('rope'), glass = mat('glass', { spec: 1 }), bone = mat('bone');
  prop('icon_coat', 80, 80, (s) => { s.push(mRotZ(40 * D2)); s.group(0.08); s.ellipsoid(0, 0, 0.72, 0.2, 0.3, 0.3, oil); s.cone(0, 0, 0.1, 0, 0, 0.62, 0.38, 0.22, oil); s.endGroup(); s.roundCone(0, 0.3, 0.9, 0.05, 0.52, 0.42, 0.12, 0.09, oilD); s.roundCone(0, -0.3, 0.9, 0.05, -0.52, 0.42, 0.12, 0.09, oilD); s.sphere(0.2, 0, 0.75, 0.035, brass); s.sphere(0.24, 0, 0.55, 0.035, brass); s.sphere(0.28, 0, 0.35, 0.035, brass); s.pop(); }, { ay: 62 });
  prop('icon_hat', 80, 80, (s) => { s.push(mRotZ(30 * D2), mTrans(0, 0, 0.3)); s.group(0.06); s.ellipsoid(0, 0, 0.3, 0.36, 0.36, 0.3, oil); s.ellipsoid(-0.16, 0, 0.12, 0.62, 0.52, 0.07, oil, mRotY(-10 * D2)); s.endGroup(); s.torus(0, 0, 0.2, 0.35, 0.035, oilD); s.pop(); }, { ay: 62 });
  prop('icon_charm', 80, 80, (s) => { s.push(mTrans(0, 0, 0.55), mRotZ(40 * D2)); s.torus(0, 0, 0.42, 0.2, 0.03, rope, mRotX(90 * D2)); s.sphere(0, 0, 0.1, 0.2, glass); s.torus(0, 0, 0.1, 0.2, 0.035, brass, mRotX(90 * D2)); s.sphere(0.12, 0, 0.2, 0.05, bone); s.pop(); }, { ay: 62 });
}

// ---- portraits for the dialogue strip: the same rigs, drawn close (head and shoulders, turned to the viewer)
{
  const PORT: Record<string, Look> = { port_pl: PLAYER_LOOK, port_reeve: REEVE_LOOK };
  for (const [name, d] of Object.entries(NPCS)) PORT['port_' + name.slice(4)] = d.look;
  for (const [name, look] of Object.entries(PORT)) {
    reg({
      name, anims: { idle: { n: 1, fps: 1, loop: true } }, dirs: 1, opts: { cw: 84, ch: 120, ay: 162, zoom: 3.2 }, shadow: 0,
      build: (s, anim, f, n) => { const p0 = playerPose('idle', 0, 4, 'none'); humanoid(s, look, { ...p0, headPitch: p0.headPitch - 40, lean: p0.lean - 7 }, 'none', Math.PI / 4 - 0.38); },
    });
  }
}
