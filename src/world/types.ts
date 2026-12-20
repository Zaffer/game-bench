// Shared world-building contract (integrator-owned). World builders produce pure data; the sim instantiates it.
import type { Area } from '../core/types';

/** A thing placed in an area that the sim turns into an entity/interactable. Keep params serialisable. */
export interface AreaObject {
  /** 'waylamp' | 'lamp_post' | 'brazier' | 'campfire' | 'candles' | 'chest' | 'chest_rare' | 'cache' (buried, Pip chirps) |
   *  'door' {to, tx, ty, label} | 'gate' {gateId, axis:'x'|'y', open?} | 'lever' {gateId} | 'lore' {textId} | 'sign' {text} |
   *  'npc' {npcId} | 'shrine_moth' {trick} | 'fishing_spot' | 'bell' | 'barrel_oil' | 'barrel' | 'crate' |
   *  'trigger' {triggerId, r, once} | 'boss' {def, bossId} | 'card_table' | 'bed' | 'noticeboard' | 'cooking_pot' | 'kiln' |
   *  'track' {trail: [x,y][], kind} | 'mob' {def} (hand-placed enemy) | 'critter' {def} | 'pickup' {item, n} | 'build_site' {w,h} */
  type: string;
  id?: string;
  x: number; y: number;
  lit?: boolean;
  [k: string]: unknown;
}
/** Region that keeps a population of mobs alive. The spawner picks entries valid for the time of day. */
export interface SpawnZone {
  id: string; x: number; y: number; r: number;
  danger: number;                       // 0..5 fixed regional danger
  kind: 'pack' | 'ambush' | 'guard' | 'wander' | 'patrol';
  mobs: { def: string; n: [number, number]; when?: 'day' | 'night' | 'any'; weight?: number }[];
  /** seconds before a cleared zone repopulates (0 = never) */
  respawn: number;
  /** max simultaneously alive from this zone */
  cap: number;
}
export interface Poi { id: string; name: string; x: number; y: number; region: string; desc?: string }
export interface AreaBuild {
  area: Area;
  objects: AreaObject[];
  spawns: SpawnZone[];
  pois: Poi[];
  /** default arrival point */
  entry: { x: number; y: number };
  /** named arrival points (e.g. 'from_chapel') */
  arrivals?: Record<string, { x: number; y: number }>;
  /** region id per cell for area names / music / ambience: index into `regions` */
  regionMap?: Uint8Array;
  regions?: { id: string; name: string; music?: string; ambience?: string; danger: number }[];
}
export function makeArea(id: string, name: string, w: number, h: number, outdoor: boolean): Area {
  return {
    id, name, w, h, outdoor,
    ground: new Uint8Array(w * h), variant: new Uint8Array(w * h), flags: new Uint8Array(w * h), elev: new Uint8Array(w * h).fill(128),
    fog: new Float32Array(w * h), decos: [], decoVersion: 1, tilesVersion: 1, entities: [], ambient: outdoor ? null : 0x6a6a8a,
  };
}
