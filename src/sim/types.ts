import type { Soak } from "./soak";
import type { Rng } from "../core/math";
import type { Line } from "./fish";

/** Buttons, as a bitmask. The same mask crosses the wire in online play. */
export const B = { strike: 1, heavy: 2, dash: 4, guard: 8, coal: 16, w1: 32, w2: 64, stoke: 128, use: 256, lean: 512, dog: 1024 } as const;
export type Btn = keyof typeof B;
export interface Cmd { mx: number; mz: number; ax: number; az: number; aim: boolean; ad: number; b: number; auto?: boolean }
export const noCmd = (): Cmd => ({ mx: 0, mz: 0, ax: 0, az: 1, aim: false, ad: 5, b: 0 });

export const enum Team { Players = 0, Cold = 1, Soot = 2, Wild = 3, Folk = 4 }
export interface Actor {
  id: number; kind: string; team: Team; x: number; z: number; vx: number; vz: number; kx: number; kz: number; face: number; r: number; alt: number; va: number;
  hp: number; max: number; poise: number; pmax: number; pdelay: number;
  act: string; mv: string; t: number; dur: number; stop: number; inv: number; flash: number; hits: number[];
  burn: number; wet: number; chill: number; frozen: number; crack: number; rime: number; panic: number;
  speed: number; phase: number; dead: boolean; gone: boolean; name?: string; look: number; say?: { s: string; t: number };
  carry?: string; lvl: number; pl?: PlayerData; ai?: Brain; squad?: Squad; npc?: string; boss?: BossData; owner?: number; lastHit: number; lastBy: number; y: number; sleep?: boolean; scale: number;
}
export interface PlayerData {
  slot: number; hero: string; name: string; cmd: Cmd; prev: number; buf: Record<string, number>; combo: number; comboT: number; charge: number; queued: string;
  coals: number; maxCoals: number; stir: number; dashes: number; maxDash: number; dashT: number; lid: number; lidT: number; guardT: number; guardAt: number; lastGuard: number; perfect: number;
  tool: string; tools: Record<string, number>; coat: string; coats: string[]; w: [string, string]; workings: string[]; tempers: string[]; fits: string[]; fitBag: string[]; mods: Record<string, number>; cd: [number, number];
  aimX: number; aimZ: number; tgt: number; use: Usable | null; downT: number; teeter: number; fx: number; fz: number; hugT: number; hugWith: number; grabbed: number; /** Tempers this one has been offered already, so the fire does not repeat itself. */ seen?: string[]; mash: number; safeX: number; safeZ: number; cold: number; ease: number; busy: boolean; revives: number; buffs: Record<string, number>; last: string; combatT: number; kills: number; downs: number; carryEgg: boolean; humT?: number; /** Down, and making a noise about it. */ bang?: number; fish?: Line; soak?: Soak; leanT: number; pick?: string[]; /** The page is open in front of them. */ choosing?: boolean; /** Why it is being asked, when it is not a fire asking. */ pickWhy?: string; stokeT: number; /** A shared use and heal button, held: seconds so far, or -1 once it means heal. */ both: number; away?: boolean; remote?: string; lag?: number;
}
export interface Usable { id: string; /** Named for a different button than the usual one. */ key?: string; kind: string; label: string; x: number; z: number; y: number; hold?: number; /** Said with a picture, because there is a fight on. */ small?: boolean }
export interface Brain {
  role: string; roleT: number; goal: { x: number; z: number }; cd: number; think: number; tx: number; tz: number; seen: number; mem: Record<string, number>; home: { x: number; z: number }; feint: number; token: number; path?: { x: number; z: number }[]; pathT: number; stuck: number; aware: number; mood: string; target: number;
}
export interface Squad { id: string; kind: string; members: Actor[]; state: "calm" | "alert" | "fight" | "search" | "flee" | "yield"; t: number; last: { x: number; z: number; t: number }; target: number; morale: number; leader: number; home: { x: number; z: number; r: number }; leash: number; tokT: number; bark: number; start: number; when?: string; night?: boolean; spawn?: unknown; cleared?: boolean }
export interface BossData { id: string; phase: number; t: number; next: string; seq: number; active: boolean; data: Record<string, number>; arena: { x: number; z: number; r: number }; nodes?: { x: number; z: number; r: number; hot: number }[] }
export interface Proj { id: number; kind: string; x: number; z: number; y: number; vx: number; vz: number; vy: number; team: Team; owner: number; t: number; life: number; dmg: number; r: number; rest?: boolean; pierce?: number; hits: number[]; heat: number; data?: number; last?: boolean; /** Thrown to somebody, not at them. */ to?: number }
export interface Zone { id: number; kind: string; x: number; z: number; r: number; t: number; dur: number; owner: number; team: Team; data?: number }
export interface Item { id: number; kind: string; x: number; z: number; y: number; vy: number; vx: number; vz: number; t: number; n: number; sub?: string; owner?: number }
/** Things that happened this step, for sound, particles, camera and remote players. */
export interface Ev { k: string; x: number; z: number; y?: number; a?: number; p?: number; s?: string; id?: number; q?: number }
export interface Ctx { rng: Rng }
export type Flags = Record<string, number>;
