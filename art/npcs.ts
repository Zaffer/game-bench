// NPC sprite sets, the two human bosses (boss_brannoch, boss_maren), Brannoch's hound and the dialogue portraits.
import type { BakeSource, Frame, Part } from '../tools/bake/api';
import type { AnimMeta } from '../src/core/types';
import { renderParts, xform } from '../tools/bake/render';
import { bakeSet, quadruped, quadMobAnims, shade } from '../tools/bake/rig';
import { BOSSES, CAST, PORTRAITS, pipBust, type NP, type NpcSpec } from './models/npcs/cast';
import { Px, dith, tone, INK } from './px/px';

export const NPC_FRAME = { w: 64, h: 64, ax: 32, ay: 46 };
export const NPC_SETS: string[] = [...CAST.map(c => c.id), 'child_tam', ...BOSSES.map(c => c.id), 'hound'];
export const PORTRAIT_IDS: string[] = ['pip', ...Object.keys(PORTRAITS)];

const houndRig = quadruped({
  height: 0.52, length: 0.9, girth: 0.3, headSize: 0.95, snout: 1.3, carriage: 0.3, ears: 'round', tail: 'whip',
  mats: { body: shade('wood', 0.4), belly: 'sand', legs: shade('wood', 0), snout: shade('dirt', -0.3), tail: shade('wood', 0.4) },
});

function bakeSpec(s: NpcSpec, w = NPC_FRAME.w, h = NPC_FRAME.h): { frames: Frame[]; anims: Record<string, AnimMeta> } {
  return bakeSet<NP>(s.id, (pose, anim, i) => (s.altRig?.[anim] ?? s.rig).build({ ...pose, act: anim, k: i } as NP), s.anims, { w, h, ax: w / 2, ay: h - 18 });
}

const PW = 40;
function portrait(id: string, bust: Part[], dy = 0): Frame {
  const r = renderParts(bust, { w: PW, h: PW, ax: 20, ay: 17 + dy, yaw: id === 'pip' ? 62 : 54 });
  const p = new Px(PW, PW), c = 19.5;
  for (let y = 0; y < PW; y++) for (let x = 0; x < PW; x++) {
    const d = Math.hypot(x + 0.5 - 20, y + 0.5 - 20);
    if (d > c) continue;
    p.set(x, y, d > 18.4 ? INK : d > 13 && dith(x, y, (d - 13) / 6) ? tone('slate', 0) : tone('slate', 1));
    const i = (y * r.w + x) * 4;
    if (d <= 18.4 && x < r.w && y < r.h && r.data[i + 3] > 0) p.set(x, y, (r.data[i] << 16) | (r.data[i + 1] << 8) | r.data[i + 2], r.data[i + 3]);
  }
  return p.frame(`portrait/${id}`, 20, 20, { noTrim: true });
}
function castBust(s: NpcSpec): Part[] {
  const pose: NP = { ...s.base, lean: -8, head: [6, -34], act: 'portrait', k: 0 };
  const hd = s.rig.joints(pose).head, S = s.rig.scale, kH = s.rig.opts.proportions?.head ?? 1;
  const K = 2.6 / (S * (0.55 + 0.45 * kH));
  return xform(xform(s.rig.build(pose), { pos: [-hd[0] * S, -hd[1] * S, -hd[2] * S] }), { scale: K });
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
  frames.push(portrait('pip', pipBust(), 3));
  for (const [id, set] of Object.entries(PORTRAITS)) { const s = CAST.find(c => c.id === set)!; frames.push(portrait(id, castBust(s), s.pdy ?? 0)); }
  return (cache = { frames, anims });
}

export const source: BakeSource = { name: 'npcs', frames: () => build().frames, anims: () => build().anims };
