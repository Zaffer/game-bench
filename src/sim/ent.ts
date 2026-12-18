// Core entity + shared types for the simulation.
import type { Item, Char, Stats } from './items';

export const enum K { Player = 1, Enemy, Npc, Proj, Drop, Obj, Area, Pet, Turret }
export const TEAM = { NONE: 0, PLAYER: 1, BLOOM: 2, WILD: 3, BIRD: 4 } as const;

export const BTN = { ATK: 1, HEAVY: 2, DODGE: 4, BLOCK: 8, USE: 16, S1: 32, S2: 64, S3: 128, FLASK: 256, PET: 512, MAP: 1024, MENU: 2048 } as const;

export interface Input {
  mx: number; my: number;   // movement in WORLD space, magnitude 0..1
  ax: number; ay: number;   // aim direction in world space (unit) — valid if aiming
  aiming: boolean;          // explicit aim (mouse / right stick)
  ad: number;               // aim distance in world units (0 = unknown)
  held: number; pressed: number; released: number;
}
export function emptyInput(): Input { return { mx: 0, my: 0, ax: 1, ay: 0, aiming: false, ad: 0, held: 0, pressed: 0, released: 0 }; }

export const enum PS { Free, Attack, Charge, Dodge, Block, Stun, Down, Cast, Channel, Fish, Washed, Sit }

export interface PlayerState {
  slot: number; char: Char; input: Input; stats: Stats;
  ps: PS; psT: number;
  stam: number; stamDelay: number;
  combo: number; comboT: number; move: any; phase: number; hitIds: number[]; atkDirX: number; atkDirY: number; didHit: boolean;
  charge: number; heavyHeld: boolean;
  bufBtn: number; bufT: number;
  aimX: number; aimY: number;
  flask: number; cds: [number, number, number]; castSkill: string; castDone: boolean;
  parryT: number; riposteT: number;
  petCd: number; useTarget: number; channelT: number; channelNeed: number; prompt: string; promptId: number;
  downT: number; reviveT: number;
  swim: boolean; depth: number;
  lastSafeX: number; lastSafeY: number; respawn: string;
  buffs: Record<string, number>;
  ammo: number; reloadT: number;
  combatT: number;         // time since last combat action / damage
  stepT: number;
  fish: any; menuOpen: boolean;
  online: boolean;         // remote-owned (client-authoritative)
  shanty: number;
  killStreak: number; streakT: number;
  walkT: number;
}

export const enum AS { Idle, Wander, Suspect, Chase, Circle, Windup, Strike, Recover, Flee, Stagger, Hidden, Special, Return, Dead, Stunned }

export interface AIState {
  st: AS; stT: number; think: number;
  tgt: number;             // target entity id (0 none)
  homeX: number; homeY: number;
  seenX: number; seenY: number; seenT: number; alert: number;
  token: boolean; atkCd: number; atk: number; strafe: number; slot: number;
  wx: number; wy: number;  // wander / move goal
  path: number[] | null; pathT: number; pathI: number;
  dirX: number; dirY: number;
  flag: number; t2: number; t3: number; hitIds: number[];
  lureId: number; spawnTag: string; boss: boolean; elite: boolean; lvl: number; aggroBy: number;
}

export class Ent {
  id = 0; k: K = K.Enemy; def = ''; alive = true; remove = false;
  x = 0; y = 0; z = 0; px = 0; py = 0; pz = 0; vx = 0; vy = 0; vz = 0;
  r = 0.3; face = 0; h = 1.6;
  hp = 1; maxHp = 1; team = 0;
  model = ''; anim = 'idle'; animT = 0; frame = -1; pal = 0; flash = 0; alpha = 1; sink = 0;
  poise = 0; maxPoise = 0; stagT = 0; invuln = 0; hitstop = 0;
  kx = 0; ky = 0;          // knockback velocity
  // statuses (seconds remaining)
  wet = 0; burn = 0; shock = 0; poison = 0; snare = 0; dazzle = 0; oil = 0; slow = 0;
  burnBy = 0;
  solid = true; flying = false; mass = 1;
  pl: PlayerState | null = null;
  ai: AIState | null = null;
  // generic payload
  owner = 0; ttl = 0; dmg = 0; t = 0; n = 0; s = ''; item: Item | null = null; data: any = null;
  lightR = 0; lightC: [number, number, number] | null = null;
  talk = ''; talkT = 0;
}

/** Presentation event (drained by renderer / audio / UI / net each frame). */
export interface Ev { t: string; x?: number; y?: number; z?: number; a?: number; b?: number; c?: number; s?: string; s2?: string; id?: number; slot?: number; o?: any }
