// Data registries: weapons, lantern arts, mobs, statuses, projectiles. Plain data, added to by content modules:
//   import { registerMob } from '../sim/defs';  registerMob({ id: 'bogwight', ... });
// Lookups are also reachable as G.defs.weapons / .arts / .mobs / .statuses / .projectiles (declaration-merged onto Game).
import { G } from '../core/game';
import type { LightSpec, DamageInfo } from '../core/types';

type DamageType = DamageInfo['type'];
export type WeaponFamily = 'pole' | 'blade' | 'bow' | 'maul' | 'knives';

/** One attack of a weapon. All times in SECONDS (the sim maps them onto AnimMeta.hitFrame / recoverFrame). */
export interface MoveDef {
  /** anim name inside the hero sprite set, e.g. 'attack1' | 'attack2' | 'attack3' | 'heavy' | 'shoot' */
  anim: string;
  windup: number; active: number; recovery: number;
  shape: 'arc' | 'thrust' | 'circle' | 'shot';
  /** total arc in radians (arc), reach in tiles from the attacker's centre, half-width for thrusts */
  arc: number; range: number; width?: number;
  /** multiplier on WeaponDef.damage */
  dmg: number;
  poise: number; knock: number;
  /** tiles travelled forward across windup+active */
  lunge: number;
  stamina: number;
  sfx: string;
  heavy?: boolean;
  /** seconds into RECOVERY from which a dodge may cancel (0 = first recovery frame) */
  cancelDodge: number;
  /** fraction of recovery after which the next attack / art may start */
  cancelChain: number;
  /** dodge may cancel the windup too (lights: true, heavies: false) */
  dodgeWindup?: boolean;
  /** passes through enemies while lunging (knife dash) */
  dash?: boolean;
  /** extra circular shockwave at the strike point when the active window opens */
  shock?: { radius: number; dmg: number; poise: number };
  /** projectile id for shape 'shot' */
  proj?: string;
  /** slash-trail colour */
  color?: number;
  /** poise the wielder has while winding up / striking (hyper armour) */
  armor?: number;
}
export interface WeaponDef {
  id: string; name: string; icon: string;
  family: WeaponFamily;
  /** hero sprite set; defaults to 'hero_' + family */
  sprite?: string;
  damage: number; dtype: DamageType;
  critChance: number; critMult: number; backstabMult: number;
  /** seconds before impact in which a Block press parries */
  parryWindow: number;
  blockArc: number; blockReduce: number;
  /** stamina lost per point of blocked damage */
  blockStamina: number;
  /** movement multiplier while wielding */
  moveMul: number;
  light: MoveDef[];
  heavy: MoveDef;
  /** heavy charge: hold >= chargeMin to start charging, full at chargeFull; chargeMul = damage multiplier at full charge */
  chargeMin: number; chargeFull: number; chargeMul: number;
  /** bows: Attack is held to draw (drawMin..drawFull), movement slowed by drawMove */
  bow?: { drawMin: number; drawFull: number; drawMove: number; speedMin: number; speedMax: number };
  /** status applied on hit, e.g. { id: 'bleeding', dur: 4, chance: .25 } */
  onHit?: { id: string; dur: number; chance: number };
}

export interface ArtDef {
  id: string; name: string; icon: string;
  /** flame pips */
  cost: number; cooldown: number;
  /** seconds before the effect fires / after it */
  cast: number; recovery: number;
  /** id registered with registerArtEffect */
  effect: string;
  sfx: string; anim?: string;
  /** numeric parameters for the effect fn (damage, range, arc, poise …) */
  params: Record<string, number>;
  desc?: string;
}

export interface MobAttackDef {
  id: string;
  /** anim played during windup (default 'windup') and during strike+recovery (default 'attack') */
  windupAnim?: string; anim?: string;
  /** telegraph (windup) seconds — never below 0.25 */
  telegraph: number; active: number; recovery: number;
  shape: 'arc' | 'circle' | 'line' | 'shot';
  range: number; arc?: number; width?: number;
  damage: number; dtype: DamageType;
  poise: number; knock: number;
  /** tiles lunged forward during the active window */
  lunge?: number;
  cooldown: number;
  /** brains use these to pick an attack */
  minRange?: number; maxRange?: number;
  /** fraction of the windup after which the direction is locked and the ground decal appears (default .45) */
  lockAt?: number;
  sfx?: string;
  proj?: string;
  status?: { id: string; dur: number; chance?: number };
  heavy?: boolean;
  /** cannot be blocked (still dodgeable / parryable unless noParry) */
  guardBreak?: boolean; noParry?: boolean;
  /** stage-manager budget weight (light 3, lunge 5, heavy 6) */
  weight?: number;
}
export interface MobDef {
  id: string; name: string;
  hp: number; speed: number; radius: number; height?: number;
  /** poise pool; when hits drain it the mob staggers for staggerTime */
  poise: number; staggerTime?: number;
  team: number;
  sprite: string; shadow?: number; scale?: number; tint?: number;
  mass?: number; accel?: number; turn?: number;
  attacks: MobAttackDef[];
  brain: string;
  /** sight range in tiles (halved vs shuttered lanterns at night) and preferred fighting distance */
  sight?: number; prefRange?: number;
  drops?: { wax?: [number, number]; items?: { id: string; chance: number; n?: number }[] };
  /** damage multiplier per type: >1 weak, <1 resistant, 0 immune */
  weak?: Partial<Record<DamageType, number>>;
  flags?: { fearsLight?: boolean; flying?: boolean; dummy?: boolean; regen?: boolean; immortal?: boolean; noKnock?: boolean; noStagger?: boolean; boss?: boolean; elite?: boolean };
  light?: LightSpec;
  hitSfx?: string; dieSfx?: string;
  /** stage-manager grid weight (fodder 2, soldier 4, brute 8) */
  weight?: number;
}

export interface StatusDef {
  id: string; name: string; icon: string; good: boolean;
  dur: number;
  /** damage over time */
  dps?: number; dtype?: DamageType; tick?: number;
  speedMul?: number;
  light?: LightSpec; tint?: number;
  /** statuses removed when this one is applied / that prevent it */
  cancels?: string[]; blockedBy?: string[];
  /** multiplier on incoming damage by type while active */
  taken?: Partial<Record<DamageType, number>>;
  /** bonus crit chance for the bearer's attacks */
  crit?: number;
  particle?: string;
}

export interface ProjDef {
  id: string;
  /** static atlas frame candidates (first existing wins) or '' for particle-only */
  frames: string[];
  speed: number; radius: number; life: number; pierce: number;
  dtype: DamageType;
  light?: LightSpec; trail?: string; trailColor?: number;
  hitSfx: string;
  status?: { id: string; dur: number; chance?: number };
  /** sets flammable tiles alight on impact */
  ignite?: boolean;
  explode?: { radius: number; dmg: number };
  z?: number;
}

export interface Defs {
  weapons: Record<string, WeaponDef>;
  arts: Record<string, ArtDef>;
  mobs: Record<string, MobDef>;
  statuses: Record<string, StatusDef>;
  projectiles: Record<string, ProjDef>;
}

export const DEFS: Defs = { weapons: {}, arts: {}, mobs: {}, statuses: {}, projectiles: {} };

export function registerWeapon(d: WeaponDef): WeaponDef { DEFS.weapons[d.id] = d; return d; }
export function registerArt(d: ArtDef): ArtDef { DEFS.arts[d.id] = d; return d; }
export function registerMob(d: MobDef): MobDef { DEFS.mobs[d.id] = d; return d; }
export function registerStatus(d: StatusDef): StatusDef { DEFS.statuses[d.id] = d; return d; }
export function registerProjectile(d: ProjDef): ProjDef { DEFS.projectiles[d.id] = d; return d; }

export function weaponDef(id: string): WeaponDef | undefined { return DEFS.weapons[id]; }
export function artDef(id: string): ArtDef | undefined { return DEFS.arts[id]; }
export function mobDef(id: string): MobDef | undefined { return DEFS.mobs[id]; }
export function statusDef(id: string): StatusDef | undefined { return DEFS.statuses[id]; }
export function projDef(id: string): ProjDef | undefined { return DEFS.projectiles[id]; }

/** called from sim.init() */
export function attachDefs(): void { G.defs = DEFS; }
