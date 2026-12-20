// NPC sprite sets, the two human bosses (boss_brannoch, boss_maren), Brannoch's hound and the dialogue portraits.
import type { BakeSource, Frame } from '../tools/bake/api';
import type { AnimMeta } from '../src/core/types';
import { bakeSet, quadruped, quadMobAnims, shade } from '../tools/bake/rig';
import { BOSSES, CAST, type NP, type NpcSpec } from './models/npcs/cast';
import { PORTRAIT_IDS, portraitFrames } from './portraits';

export const NPC_FRAME = { w: 64, h: 64, ax: 32, ay: 46 };
export const NPC_SETS: string[] = [...CAST.map(c => c.id), 'child_tam', ...BOSSES.map(c => c.id), 'hound'];
export { PORTRAIT_IDS };

const houndRig = quadruped({
  height: 0.52, length: 0.9, girth: 0.3, headSize: 0.95, snout: 1.3, carriage: 0.3, ears: 'round', tail: 'whip',
  mats: { body: shade('wood', 0.4), belly: 'sand', legs: shade('wood', 0), snout: shade('dirt', -0.3), tail: shade('wood', 0.4) },
});

function bakeSpec(s: NpcSpec, w = NPC_FRAME.w, h = NPC_FRAME.h): { frames: Frame[]; anims: Record<string, AnimMeta> } {
  return bakeSet<NP>(s.id, (pose, anim, i) => (s.altRig?.[anim] ?? s.rig).build({ ...pose, act: anim, k: i } as NP), s.anims, { w, h, ax: w / 2, ay: h - 18 });
}

let cache: { frames: Frame[]; anims: Record<string, Record<string, AnimMeta>> } | null = null;
function build(): { frames: Frame[]; anims: Record<string, Record<string, AnimMeta>> } {
  if (cache) return cache;
  const frames: Frame[] = [], anims: Record<string, Record<string, AnimMeta>> = {};
  for (const s of CAST) {
    const r = bakeSpec(s); frames.push(...r.frames); anims[s.id] = r.anims;
    if (s.id === 'npc_tam') { anims.child_tam = r.anims; for (const f of r.frames) frames.push({ ...f, name: f.name.replace('npc_tam/', 'child_tam/') }); }
  }
  for (const s of BOSSES) { const r = bakeSpec(s, 80, 80); frames.push(...r.frames); anims[s.id] = r.anims; }
  const hound = bakeSet('hound', p => houndRig.build(p), quadMobAnims({ attack: 'bite' }), { w: 64, h: 56, ax: 32, ay: 40 });
  frames.push(...hound.frames); anims.hound = hound.anims;
  frames.push(...portraitFrames());
  return (cache = { frames, anims });
}

export const source: BakeSource = { name: 'npcs', frames: () => build().frames, anims: () => build().anims };
