// Dungeon registry: hand-authored story dungeons + the Undertow floor generator.
import type { AreaBuild } from '../types';
import { buildChapel } from './chapel';
import { buildBeacon } from './beacon';
import { buildUndertowFloor, UNDERTOW_WARDENS, UNDERTOW_SIZE } from './undertow';

export const DUNGEON_BUILDERS: Record<string, () => AreaBuild> = { chapel: buildChapel, beacon: buildBeacon };
export { buildChapel, buildBeacon, buildUndertowFloor, UNDERTOW_WARDENS, UNDERTOW_SIZE };
export { verifyBuild, type DungeonReport } from './common';
