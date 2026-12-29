export const GAME_ID = 'iron-spearhead';
export const GAME_TITLE = 'IRON SPEARHEAD';
export const GAME_TAGLINE = 'Tactical 3D Military Twin-Stick Assault';
export const GAME_VERSION = '1.0.0';

export const STORAGE_PREFIX = `${GAME_ID}:`;
export const STORAGE_MAX_BYTES = 480 * 1024; // Hard safety margin under 500 kB

export const PHYSICS_HZ = 60;
export const PHYSICS_DT = 1 / PHYSICS_HZ;
export const MAX_FRAME_DT = 0.05;

export type DifficultyId = 'recruit' | 'veteran' | 'specops' | 'ironman';

export interface DifficultyConfig {
  id: DifficultyId;
  name: string;
  subtitle: string;
  enemyHpMult: number;
  enemyDamageMult: number;
  enemySpeedMult: number;
  spawnCountMult: number;
  scoreMult: number;
  creditMult: number;
  playerHpMult: number;
}

export const DIFFICULTIES: Record<DifficultyId, DifficultyConfig> = {
  recruit: {
    id: 'recruit',
    name: 'RECRUIT',
    subtitle: 'Tactical briefing pace — forgiving armor & ammo',
    enemyHpMult: 0.92,
    enemyDamageMult: 0.72,
    enemySpeedMult: 0.92,
    spawnCountMult: 0.95,
    scoreMult: 0.8,
    creditMult: 0.42,
    playerHpMult: 1.25,
  },
  veteran: {
    id: 'veteran',
    name: 'VETERAN',
    subtitle: 'Standard frontline combat — balanced military challenge',
    enemyHpMult: 1.0,
    enemyDamageMult: 1.0,
    enemySpeedMult: 1.0,
    spawnCountMult: 1.0,
    scoreMult: 1.0,
    creditMult: 1.0,
    playerHpMult: 1.0,
  },
  specops: {
    id: 'specops',
    name: 'SPEC-OPS',
    subtitle: 'Hostile combined arms — lethal flanks & heavy armor',
    enemyHpMult: 1.28,
    enemyDamageMult: 1.32,
    enemySpeedMult: 1.12,
    spawnCountMult: 1.2,
    scoreMult: 1.45,
    creditMult: 1.35,
    playerHpMult: 0.95,
  },
  ironman: {
    id: 'ironman',
    name: 'IRONMAN',
    subtitle: 'Zero margin for error — maximum requisition payout',
    enemyHpMult: 1.52,
    enemyDamageMult: 1.65,
    enemySpeedMult: 1.18,
    spawnCountMult: 1.35,
    scoreMult: 2.0,
    creditMult: 1.75,
    playerHpMult: 0.85,
  },
};

export const COLLISION_GROUPS = {
  GROUND: 1 << 0,
  WALL: 1 << 1,
  COVER: 1 << 2,
  PLAYER: 1 << 3,
  ENEMY: 1 << 4,
  DEBRIS: 1 << 5,
  GRENADE: 1 << 6,
  BARREL: 1 << 7,
} as const;

export function makeCollisionGroups(membership: number, filter: number): number {
  return ((membership & 0xffff) << 16) | (filter & 0xffff);
}
