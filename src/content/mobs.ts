// Mob data for the 11 shipping creatures (bible §7). Brains live in src/ai/brains.ts; registering here overrides the sim's stand-ins.
// Numbers are solo / Steady: the hero has 100 hp, lights deal ~12-18, heavies 30-55. Telegraphs: fodder 0.35-0.45 s, heavy 0.6-0.8 s.
import { TEAM_GLOAM, TEAM_BEAST, TEAM_RIVAL } from '../core/types';
import { registerMob, registerProjectile, registerStatus, type MobAttackDef, type MobDef } from '../sim/defs';

function atk(a: Partial<MobAttackDef> & { id: string; damage: number }): MobAttackDef {
  return { telegraph: 0.45, active: 0.1, recovery: 0.5, shape: 'arc', range: 1.2, arc: 1.7, dtype: 'phys', poise: 12, knock: 3, cooldown: 1.5, weight: 3, lockAt: 0.55, ...a };
}
const GLOAM = { light: 1.5, fire: 1.25 };

export const MOB_IDS = ['dimling', 'mourner', 'snuffer', 'wailer', 'pallbearer', 'lurker', 'thornwolf', 'tusker', 'poacher_blade', 'poacher_bow', 'husk'] as const;
/** fixed danger tier per mob (1 fodder … 4 brute) for spawn tables / journal */
export const MOB_TIER: Record<string, number> = { dimling: 1, snuffer: 1, thornwolf: 2, lurker: 2, poacher_bow: 2, husk: 2, poacher_blade: 2, wailer: 3, mourner: 3, tusker: 3, pallbearer: 4 };

export const MOB_DEFS: MobDef[] = [
  { // "Can you hold your ground in the light?"
    id: 'dimling', name: 'Dimling', hp: 26, speed: 3.4, radius: 0.3, height: 0.8, poise: 12, staggerTime: 0.6, team: TEAM_GLOAM, sprite: 'dimling',
    brain: 'dimling', sight: 9, prefRange: 3.4, weight: 2, drops: { wax: [3, 5] }, weak: GLOAM, flags: { fearsLight: true },
    attacks: [atk({ id: 'swipe', damage: 8, dtype: 'gloam', telegraph: 0.4, lunge: 1.1, cooldown: 1.4, sfx: 'swing_light' })],
  },
  { // "Did you bring light?"
    id: 'mourner', name: 'Mourner', hp: 95, speed: 2.0, radius: 0.4, height: 1.3, poise: 44, staggerTime: 0.7, team: TEAM_GLOAM, sprite: 'mourner',
    brain: 'mourner', sight: 9, prefRange: 1.7, weight: 8, mass: 2, turn: 5, drops: { wax: [8, 12] }, weak: { light: 1.3, fire: 1.2 }, flags: { fearsLight: true },
    attacks: [atk({ id: 'slam', damage: 20, dtype: 'gloam', telegraph: 0.75, active: 0.12, recovery: 0.8, range: 2.0, arc: 2.7, lunge: 0.4, poise: 30, knock: 6, cooldown: 2.4, heavy: true, weight: 6, sfx: 'swing_heavy' })],
  },
  { // "What are you protecting?"
    id: 'snuffer', name: 'Snuffer', hp: 40, speed: 3.9, radius: 0.3, height: 1.1, poise: 14, staggerTime: 0.7, team: TEAM_GLOAM, sprite: 'snuffer',
    brain: 'snuffer', sight: 10, weight: 2, drops: { wax: [5, 8] }, weak: GLOAM, flags: { fearsLight: true }, attacks: [],
  },
  { // "Who do you kill first?"
    id: 'wailer', name: 'Wailer', hp: 55, speed: 2.7, radius: 0.32, height: 1.3, poise: 16, staggerTime: 0.8, team: TEAM_GLOAM, sprite: 'wailer',
    brain: 'wailer', sight: 11, prefRange: 6.5, weight: 4, drops: { wax: [8, 12] }, weak: GLOAM, flags: { fearsLight: true, flying: true },
    attacks: [
      atk({ id: 'spit', damage: 10, dtype: 'gloam', shape: 'shot', proj: 'gloam_spit', range: 9, minRange: 2, maxRange: 9, telegraph: 0.6, recovery: 0.5, cooldown: 3.2, sfx: 'bow_release' }),
      atk({ id: 'summon', damage: 0, shape: 'line', range: 0.01, width: 0.01, windupAnim: 'cast', anim: 'cast', telegraph: 2.5, lockAt: 0.99, active: 0.1, recovery: 0.6, cooldown: 14, weight: 1, poise: 0, knock: 0 }),
    ],
  },
  { // "Can you get behind me?"
    id: 'pallbearer', name: 'Pallbearer', hp: 170, speed: 1.8, radius: 0.5, height: 1.5, poise: 70, staggerTime: 1.0, team: TEAM_GLOAM, sprite: 'pallbearer',
    brain: 'pallbearer', sight: 9, prefRange: 1.8, weight: 8, mass: 3.5, turn: 2.2, accel: 14, drops: { wax: [11, 14] }, weak: { light: 1.25 },
    attacks: [
      atk({ id: 'slam', damage: 24, dtype: 'gloam', telegraph: 0.8, lockAt: 0.4, active: 0.12, recovery: 0.9, range: 2.1, arc: 1.9, lunge: 0.5, poise: 34, knock: 7, cooldown: 2.8, heavy: true, weight: 6, sfx: 'swing_heavy' }),
      atk({ id: 'bash', damage: 12, telegraph: 0.35, active: 0.1, recovery: 0.55, range: 1.6, arc: 1.8, lunge: 0.5, poise: 30, knock: 8, cooldown: 3, weight: 3, sfx: 'block' }),
    ],
  },
  { // "Did you read the water?"
    id: 'lurker', name: 'Lurker', hp: 80, speed: 0, radius: 0.36, height: 0.7, poise: 30, staggerTime: 0.8, team: TEAM_GLOAM, sprite: 'lurker',
    brain: 'lurker', sight: 3, weight: 4, mass: 0, shadow: 0, drops: { wax: [7, 10] }, weak: GLOAM, flags: { fearsLight: true, noKnock: true },
    attacks: [atk({ id: 'grab', damage: 14, dtype: 'gloam', shape: 'circle', windupAnim: 'emerge', anim: 'grab', telegraph: 0.45, lockAt: 0.1, active: 0.14, recovery: 0.4, range: 1.55, poise: 20, knock: 0, cooldown: 2.5, weight: 5, sfx: 'splash' })],
  },
  { // "Are you watching your back?"
    id: 'thornwolf', name: 'Thornwolf', hp: 48, speed: 4.4, radius: 0.36, height: 0.8, poise: 18, staggerTime: 0.55, team: TEAM_BEAST, sprite: 'thornwolf',
    brain: 'thornwolf', sight: 10, prefRange: 3.5, accel: 34, weight: 4, drops: { wax: [5, 8] }, weak: { fire: 1.3 },
    attacks: [atk({ id: 'bite', damage: 12, telegraph: 0.42, active: 0.16, recovery: 0.55, shape: 'line', range: 1.1, width: 0.42, lunge: 2.2, poise: 14, knock: 4, cooldown: 1.9, sfx: 'growl', status: { id: 'bleeding', dur: 4, chance: 0.25 }, weight: 5 })],
  },
  { // "Where will you be standing?"
    id: 'tusker', name: 'Tusker', hp: 120, speed: 2.7, radius: 0.5, height: 1.1, poise: 50, staggerTime: 0.8, team: TEAM_BEAST, sprite: 'tusker',
    brain: 'tusker', sight: 10, prefRange: 5.5, weight: 8, mass: 3, turn: 3, drops: { wax: [9, 13] }, weak: { fire: 1.2 },
    attacks: [
      atk({ id: 'charge', damage: 26, anim: 'charge', telegraph: 0.7, lockAt: 0.45, active: 0.55, recovery: 0.5, shape: 'line', range: 1.0, width: 0.55, lunge: 7, poise: 40, knock: 9, cooldown: 3.4, heavy: true, guardBreak: true, weight: 6, minRange: 3, maxRange: 8, sfx: 'growl' }),
      atk({ id: 'gore', damage: 16, telegraph: 0.5, active: 0.12, recovery: 0.6, range: 1.6, arc: 1.9, lunge: 0.4, poise: 22, knock: 6, cooldown: 2.2, weight: 3, sfx: 'swing_heavy' }),
    ],
  },
  { // "Can you break the line?"
    id: 'poacher_blade', name: 'Poacher', hp: 70, speed: 3.3, radius: 0.32, height: 1.3, poise: 30, staggerTime: 0.6, team: TEAM_RIVAL, sprite: 'poacher_blade',
    brain: 'poacher_blade', sight: 10, prefRange: 2.0, weight: 4, drops: { wax: [7, 11] },
    attacks: [atk({ id: 'slash', damage: 14, telegraph: 0.45, range: 1.5, arc: 1.9, lunge: 0.8, poise: 16, knock: 4, cooldown: 1.7, sfx: 'swing_light' })],
  },
  {
    id: 'poacher_bow', name: 'Poacher Archer', hp: 50, speed: 3.2, radius: 0.32, height: 1.3, poise: 18, staggerTime: 0.6, team: TEAM_RIVAL, sprite: 'poacher_bow',
    brain: 'poacher_bow', sight: 12, prefRange: 7, weight: 4, drops: { wax: [6, 10] },
    attacks: [
      atk({ id: 'shot', damage: 12, shape: 'shot', proj: 'arrow', range: 10, minRange: 2, maxRange: 10, telegraph: 0.7, recovery: 0.5, cooldown: 2.6, sfx: 'bow_release' }),
      atk({ id: 'oil_pot', damage: 2, shape: 'shot', proj: 'thrown_oil', range: 8, minRange: 2.5, maxRange: 8, telegraph: 0.6, recovery: 0.5, cooldown: 12, sfx: 'swing_light' }),
      atk({ id: 'fire_arrow', damage: 9, dtype: 'fire', shape: 'shot', proj: 'cinder_bolt', range: 10, minRange: 2, maxRange: 10, telegraph: 0.75, recovery: 0.5, cooldown: 8, weight: 5, sfx: 'bow_release' }),
    ],
  },
  { // "Which lamp is real?"
    id: 'husk', name: 'Husk', hp: 75, speed: 2.4, radius: 0.34, height: 1.3, poise: 28, staggerTime: 0.7, team: TEAM_GLOAM, sprite: 'husk',
    brain: 'husk', sight: 10, prefRange: 5.5, weight: 4, drops: { wax: [7, 11] }, weak: { light: 1.3 },
    light: { radius: 3.2, color: 0x9adf9a, intensity: 0.75, flicker: 0.25, z: 1 },
    attacks: [
      atk({ id: 'pick', damage: 13, shape: 'shot', proj: 'husk_pick', range: 8, minRange: 2.2, maxRange: 8, telegraph: 0.65, recovery: 0.6, cooldown: 2.8, sfx: 'swing_heavy' }),
      atk({ id: 'swing', damage: 13, telegraph: 0.5, range: 1.5, arc: 2.0, lunge: 0.4, poise: 18, knock: 5, cooldown: 2, sfx: 'swing_heavy' }),
    ],
  },
];

export function registerMobs(): void {
  registerProjectile({ id: 'husk_pick', frames: ['proj/pick', 'proj/rock', 'proj/arrow', 'fx/arrow'], speed: 9.5, radius: 0.24, life: 1.1, pierce: 0, dtype: 'phys', hitSfx: 'arrow_hit', trail: 'dust' });
  registerStatus({ id: 'petrified', name: 'Salt-stone', icon: 'icon/st_staggered', good: false, dur: 1, tint: 0xd8dce8 });
  for (const d of MOB_DEFS) registerMob(d);
}
