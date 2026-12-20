// AI module: mob defs + brains for the 11 shipping creatures, the stage manager, senses, noise, objectives and elite modifiers.
// initAI() is called once from src/game/boot.ts (after the sim exists). API is attached as G.ai.
import { G } from '../core/game';
import { TEAM_RIVAL, type Entity } from '../core/types';
import type { Ent } from '../sim/types';
import { spawnMob } from '../sim/mob';
import { registerMobs, MOB_IDS, MOB_TIER } from '../content/mobs';
import { registerBrains, poacherFell, packFell } from './brains';
import { BUF, noise, setObjective, resetStages, attackLoad, navStats, GRID_CAP, ATK_CAP } from './core';

export type EliteMod = 'kindled' | 'veiled' | 'bulwark' | 'splitting';
const ELITE: Record<EliteMod, { n: number; tint: number; prefix: string }> = {
  kindled: { n: 1, tint: 0xffb070, prefix: 'Kindled' }, veiled: { n: 2, tint: 0xb8a8ff, prefix: 'Veiled' },
  bulwark: { n: 3, tint: 0xc8d0e0, prefix: 'Bulwark' }, splitting: { n: 4, tint: 0xa8e0a8, prefix: 'Splitting' },
};
/** Turn a spawned mob into an elite (bounties / endgame). The def is cloned per mob; not restored from saves. */
export function makeElite(ent: Entity, mod: EliteMod): void {
  const e = ent as Ent, m = e.mob; if (!m) return;
  const x = ELITE[mod], d = { ...m.def, name: x.prefix + ' ' + m.def.name, flags: { ...(m.def.flags || {}), elite: true } };
  let hp = 1.6;
  if (mod === 'kindled') {
    d.speed *= 1.25; d.attacks = d.attacks.map(a => ({ ...a, status: a.status || { id: 'burning', dur: 3, chance: 0.6 } }));
    e.light = { radius: 2.4, color: 0xff9a4a, intensity: 0.7, flicker: 0.4, z: 0.6 };
  } else if (mod === 'bulwark') { hp = 2.4; d.poise *= 2.2; d.mass = (d.mass ?? 1) * 1.8; e.maxPoise = e.poise = d.poise; e.mass = d.mass; }
  m.def = d; m.mem.elite = x.n;
  e.maxHp = e.hp = Math.round(e.maxHp * hp);
  e.scale = (e.scale ?? 1) * 1.15; e.tint = x.tint; e.outline = x.tint;
}

export interface AiApi {
  /** tell idle mobs within r that something happened at x,y (also emits the `noise` event) */
  noise(x: number, y: number, r: number, kind: string): void;
  /** siege / raid: walk to a point, break structures in the way, fight players who come close */
  setObjective(mob: Entity, x: number, y: number): void;
  makeElite(mob: Entity, mod: EliteMod): void;
  /** attack weight currently granted against a player (budget = attackCap) */
  attackLoad(player: Entity): number;
  mobIds: readonly string[]; tier: Record<string, number>;
  gridCap: number; attackCap: number;
  stats: { builds: number };
}
declare module '../core/types' {
  interface Game { ai: AiApi }
}

let inited = false, lastHitNoise = -9;
export function initAI(): void {
  registerMobs();
  registerBrains();
  G.ai = { noise, setObjective, makeElite, attackLoad, mobIds: MOB_IDS, tier: MOB_TIER, gridCap: GRID_CAP, attackCap: ATK_CAP, stats: navStats };
  if (inited) return;
  inited = true;
  G.events.on('areaChange', () => resetStages());
  G.events.on('newGame', () => resetStages());
  G.events.on('hit', ({ target, info }) => {
    const t = target as Ent, m = t.mob, now = G.time.now;
    // a wailer's ward halves what its ally takes
    if (m && !info.killed && !info.silent && info.amount > 0 && m.mem.shT > now && m.mem.shT < now + 1) {
      t.hp = Math.min(t.maxHp, t.hp + info.amount * 0.5);
      G.fx.burst('gloam', t.x, t.y, t.height * 0.6, 5, { speed: 1.5, color: 0x9a7cff });
      G.fx.floatText('warded', t.x, t.y, t.height + 0.3, 0xb09cff);
    }
    if (!info.silent && (now - lastHitNoise > 0.5 || now < lastHitNoise)) { lastHitNoise = now; noise(t.x, t.y, 7, 'combat'); }
  });
  G.events.on('kill', ({ target }) => {
    const t = target as Ent, m = t.mob;
    if (!m) return;
    noise(t.x, t.y, 8, 'death');
    if (t.team === TEAM_RIVAL) poacherFell(t);
    packFell(t);
    if (m.mem.elite === 4 && !m.mem.split) {
      for (let k = 0; k < 2; k++) {
        const s = spawnMob(t.def, t.x + (k ? 0.4 : -0.4), t.y + (k ? 0.3 : -0.3));
        if (!s) continue;
        s.mob!.mem.split = 1; s.scale = (s.scale ?? 1) * 0.72; s.maxHp = s.hp = Math.max(8, Math.round(s.maxHp * 0.4));
        s.mob!.targetId = m.targetId; s.tint = 0xa8e0a8;
      }
    }
  });
  G.events.on('lampLit', ({ target, lit }) => {
    if (!lit) return;
    // dimlings scatter when a lamp is kindled near them
    const n = G.sim.query(target.x, target.y, 7, BUF);
    for (let i = 0; i < n; i++) { const o = BUF[i] as Ent; if (o.mob && o.def === 'dimling' && !o.dead) o.mob.fear = Math.max(o.mob.fear, 1.5); }
    noise(target.x, target.y, 6, 'lamp');
  });
}
