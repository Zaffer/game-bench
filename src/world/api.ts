// World runtime contract (integrator-owned): how story, items, homestead, AI and UI talk to the loaded world.
// Implemented by src/world/runtime.ts (wave 2) and attached as G.world.
import type { Entity, Area } from '../core/types';
import type { AreaBuild, AreaObject, Poi } from './types';

export interface WorldObjectRef { obj: AreaObject; entity: Entity | null; area: string }
export interface WorldApi {
  /** build + register every area (vale, chapel, mine, beacon, pit); called from sim.newGame()/continueGame() */
  load(): void;
  build(areaId: string): AreaBuild | null;
  /** move the whole party to another area (fade, autosave). `arrival` = named arrival point or explicit coords. */
  travel(areaId: string, arrival?: string | { x: number; y: number }): Promise<void>;
  /** look up a placed object by its AreaObject.id (any loaded area) */
  object(id: string): WorldObjectRef | null;
  poi(id: string): Poi | null;
  pois(areaId?: string): Poi[];
  /** light / unlight a lamp, brazier, campfire, waylamp (updates frame, light, fog clearing, flag `lit:<id>`) */
  setLit(id: string, lit: boolean, by?: Entity | null): void;
  isLit(id: string): boolean;
  openGate(gateId: string, open?: boolean): void;
  /** spawn a mob near a point in the current area (validated walkable) */
  spawnMob(def: string, x: number, y: number, opts?: Record<string, unknown>): Entity | null;
  /** remove / hide / reveal a placed object's entity (story: npc leaves, boss appears) */
  setObjectActive(id: string, active: boolean): void;
  moveNpc(npcId: string, areaId: string, x: number, y: number): void;
  npc(npcId: string): Entity | null;
  /** region id + name at a world position of the current area ('' if none) */
  regionAt(x: number, y: number): { id: string; name: string; danger: number } | null;
  /** kindled waylamps (id, name, area, x, y) for fast travel / respawn */
  lamps(): { id: string; name: string; area: string; x: number; y: number; lit: boolean }[];
  /** explored-map bitmap of the current area (1 byte per tile, 0/1) for the journal map */
  explored(areaId?: string): Uint8Array | null;
  /** suspend / resume ambient spawn zones (sieges, cutscenes, boss fights) */
  setSpawningEnabled(on: boolean): void;
}
declare module '../core/types' {
  interface Game { world: WorldApi }
  interface GameEvents {
    /** a 'trigger' AreaObject was entered */
    trigger: { id: string; area: string; player: Entity };
    /** an interactable AreaObject was used (lever, lore, sign, shrine, bed, bell, card_table, noticeboard, npc...) */
    objectUse: { obj: AreaObject; entity: Entity; player: Entity };
    bossDead: { bossId: string; def: string };
    bossStart: { bossId: string; def: string };
    areaLoaded: { id: string };
    regionChange: { id: string; name: string; danger: number };
    lit: { id: string; lit: boolean; by: Entity | null };
  }
}
