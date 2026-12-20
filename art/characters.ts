// BakeSource 'characters': the hero (5 weapon sets), Pip, and the tier-1 creatures owned by the baker.
//   hero_pole | hero_blade | hero_bow | hero_maul | hero_knives   (art/models/hero.ts)
//   pip | dimling | thornwolf | mourner | dummy                   (art/models/creatures.ts)
// Frames are named `${set}/${anim}/${dir}/${i}`.
import type { BakeSource, Frame } from '../tools/bake/api';
import type { AnimMeta } from '../src/core/types';
import { bakeHero } from './models/hero';
import { bakeDimling, bakeDummy, bakeMourner, bakePip, bakeThornwolf } from './models/creatures';

let baked: { frames: Frame[]; anims: Record<string, Record<string, AnimMeta>> } | null = null;
function all(): { frames: Frame[]; anims: Record<string, Record<string, AnimMeta>> } {
  if (baked) return baked;
  const frames: Frame[] = []; const anims: Record<string, Record<string, AnimMeta>> = {};
  for (const fn of [bakeHero, bakePip, bakeDimling, bakeThornwolf, bakeMourner, bakeDummy]) {
    const r = fn(); frames.push(...r.frames); Object.assign(anims, r.anims);
  }
  return (baked = { frames, anims });
}
export const source: BakeSource = { name: 'characters', frames: () => all().frames, anims: () => all().anims };
