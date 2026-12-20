// Sim-private types + the declaration-merged extensions the sim adds to the shared contract.
// Everything here is plain serialisable data except `mob.def` / `mob.brain` / `ctl.weapon` (looked up again from `entity.def` ids).
import type { Entity, InputFrame, DamageInfo, BtnName, LightSpec } from '../core/types';
import type { MobDef, MobAttackDef, WeaponDef, MoveDef, ArtDef, ProjDef, Defs } from './defs';

export type DamageType = DamageInfo['type'];

export interface StatusInst { id: string; t: number; tick: number; src: number }

/** Fields the sim guarantees on EVERY entity it creates (optional in the public `Entity` so other modules' literals still typecheck). */
export interface SimFields {
  /** persistent identity for props/lamps/chests ("<area>:<def>:<tx>,<ty>" unless given) */
  tag: string;
  /** knockback velocity (tiles/s) — decays quickly, added on top of vx/vy */
  kx: number; ky: number;
  /** seconds of invulnerability left */
  iframes: number;
  poise: number; maxPoise: number; poiseT: number;
  /** seconds of stagger left (no acting; crit window) */
  stagger: number;
  statuses: StatusInst[];
  /** movement multiplier from statuses (recomputed every step) */
  speedMul: number;
  /** 0 = immovable by pushes/knockback */
  mass: number;
  /** static circle obstacle for characters (lamps, chests, dummies) */
  solid: boolean;
  age: number;
}
export type Ent = Entity & SimFields;

export type MobPhase = 0 | 1 | 2;   // windup | active | recovery
export interface MobState {
  def: MobDef;
  brainId: string;
  /** desired velocity as a fraction of def.speed (|v| may exceed 1 for bursts, capped at 1.6). Written by the brain. */
  moveX: number; moveY: number;
  /** desired facing (world radians) or NaN = face travel direction. Written by the brain. */
  face: number;
  /** current attack (null = free to act) */
  atk: MobAttackDef | null; atkI: number; phase: MobPhase; pt: number;
  atkAngle: number; locked: boolean; hitIds: number[]; hitN: number; atkHit: boolean; fired: boolean;
  cd: number[];          // per-attack cooldown seconds
  gcd: number;           // global cooldown between any two attacks
  targetId: number;      // 0 = none
  /** seconds the mob stays alert after losing sight / being hit */
  alert: number;
  /** >0: flee from light/target (flare art, fearsLight) */
  fear: number;
  /** true while darting in / attacking — used for simple attack budgeting; the stage manager may own this instead */
  engaging: boolean;
  homeX: number; homeY: number;
  thinkT: number; deathT: number; lastHitT: number;
  /** brain scratchpad — numbers only so it serialises */
  mem: Record<string, number>;
  /** spawn-zone id or '' (owned by wave-2 spawner) */
  zone: string;
}

export interface ProjState {
  def: ProjDef;
  owner: number; team: number;
  dmg: number; dtype: DamageType; poise: number; knock: number;
  pierce: number; life: number; crit: boolean; heavy: boolean;
  hitIds: number[]; hitN: number;
}

export interface PickupState {
  item: string; count: number;
  /** flies to the nearest player when close */
  magnet: boolean;
  /** seconds before it can be collected */
  delay: number;
}

/** Generic interaction component. `kind` selects a handler registered with `registerInteraction`. */
export interface InteractComp {
  kind: string;
  prompt: string;
  range: number;
  /** seconds Interact must be held (0 = fires on press) */
  hold: number;
  enabled: boolean;
  btn: BtnName;
  /** free-form serialisable parameters (lamp id, loot table, weapon id, lit state …) */
  data: Record<string, number | string | boolean>;
}

export type PState = 'idle' | 'attack' | 'draw' | 'dodge' | 'block' | 'flask' | 'cast' | 'hurt' | 'downed';

/** Player-controller private state (HUD-visible bits live in `PlayerState`). */
export interface PlayerCtl {
  input: InputFrame;
  state: PState; t: number;
  weapon: WeaponDef;
  move: MoveDef | null; phase: MobPhase; pt: number;
  combo: number; comboT: number;
  hitIds: number[]; hitN: number; swingHit: boolean;
  heavy: boolean; chargeT: number; charge: number; chargeFull: boolean; released: boolean; holding: boolean;
  buf: number; bufT: number;
  dodgeX: number; dodgeY: number; perfect: boolean;
  /** seconds since Block was last pressed (parry timing) */
  parryT: number;
  stamDelay: number; winded: boolean;
  flameHits: number; critNext: boolean;
  /** seconds since the last combat action (travel pace) */
  combatT: number;
  aim: number; aimExplicit: boolean; mvx: number; mvy: number; mvMag: number;
  /** the lantern's light when unshuttered (content may tune radius/colour) */
  lantern: LightSpec;
  focus: number; holdT: number;
  sparkUsed: boolean; downT: number;
  stepAcc: number; healRate: number;
  art: ArtDef | null; artSlot: number; artFired: boolean;
  /** this player ignores the world slow-motion beat while > 0 */
  slowT: number;
  mercy: number;
  /** attack/defence multipliers content can raise (gear, kindling levels) */
  atkMul: number; defMul: number;
}

declare module '../core/types' {
  interface Entity {
    tag?: string; kx?: number; ky?: number; iframes?: number;
    poise?: number; maxPoise?: number; poiseT?: number; stagger?: number;
    statuses?: StatusInst[]; speedMul?: number; mass?: number; solid?: boolean; age?: number;
    mob?: MobState; proj?: ProjState; pickup?: PickupState; interact?: InteractComp; ctl?: PlayerCtl;
  }
  interface PlayerState {
    /** frame supplied by net code for remote players (inputSlot = -1) */
    remoteFrame?: InputFrame;
    /** 0..1 heavy / bow charge for the HUD + view glow */
    charge?: number;
    /** entity id the player would interact with right now (0 = none) */
    focusId?: number;
  }
  interface Area {
    /** 1 where a lit lamp/lantern currently reaches (rebuilt ~4x per second by the sim; AI may read) */
    lit?: Uint8Array;
  }
  interface Game {
    /** data registries (weapons, arts, mobs, statuses, projectiles) — see src/sim/defs.ts */
    defs: Defs;
  }
  interface GameEvents {
    /** fresh game started — other save sections should reset */
    newGame: {};
    /** rested at an already-kindled waylamp (heal, flask refill, mobs may repopulate) */
    rest: { lampId: string; player: Entity };
    /** party woke at a waylamp after a wipe */
    respawn: { area: string; x: number; y: number };
    parry: { player: Entity; attacker: Entity | null };
    perfectDodge: { player: Entity };
    stagger: { target: Entity; by: Entity | null };
    status: { target: Entity; id: string; on: boolean };
    /** Item / PetCmd pressed while the player is free to act — content decides what happens */
    useItem: { player: Entity };
    petCmd: { player: Entity };
    lampLit: { target: Entity; lit: boolean; by: Entity | null };
    weaponChange: { player: Entity; weapon: string };
    playerJoin: { player: Entity };
    playerLeave: { slot: number };
    mobSpawn: { mob: Entity };
  }
}
