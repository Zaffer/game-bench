// Mutable sim-wide state shared between the sim's files (not part of the public contract).
import type { Entity } from '../core/types';

export const S = {
  /** world time scale (perfect-dodge slow-motion beat); players with ctl.slowT > 0 ignore it */
  timeScale: 1,
  slowT: 0,
  /** >0 while the party is guttered and waiting to wake at a waylamp */
  wipeT: 0,
  /** wax left where the party fell */
  lostWax: null as null | { area: string; x: number; y: number; n: number },
  /** where a new game starts / where to wake with no lamp kindled */
  start: { area: '', x: 0, y: 0 },
  /** difficulty multipliers (refreshed from G.settings each step) */
  dmgTaken: 1, mobSpeed: 1, mobTele: 1,
  /** in-game day counter */
  day: 1,
  /** tether centroid of local, living players in screen px (party.ts) */
  cx: 0, cy: 0, tetherN: 0,
  lastPhase: '' as string,
  /** scratch arrays reused by queries */
  buf: [] as Entity[], buf2: [] as Entity[],
  /** builds the world on newGame()/continueGame(); wave-2 content replaces it via setWorldBuilder() */
  worldBuilder: null as null | (() => { area: string; x: number; y: number }),
};

export const TOP_SPEED = 4.6;
export const PERFECT_T = 0.13;
export const PLAYER_COLORS = [0xe8a33d, 0x4fb3bf, 0xd4627a, 0x8fbf5a];
export const PLAYER_NAMES = ['Wick', 'Tamsin', 'Corbin', 'Isolde'];
