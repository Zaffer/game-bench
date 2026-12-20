// Journal-map colours (0xRRGGBB) per terrain id and per deco frame.
import { TILES } from '../content/tiles';

const BY_NAME: Record<string, number> = {
  void: 0x0b0a12, grass: 0x4f7a3a, meadow: 0x6a8f44, dirt: 0x7a5c3c, path: 0xb39a6a, cobble: 0x9a958c, mud: 0x5a4a3a, marsh: 0x4a6650,
  shallows: 0x4f8fa0, water: 0x2b5578, sand: 0xd8c690, moor: 0x7a6a8a, litter: 0x3c5230, rock: 0x77726c, planks: 0xa87c4a,
  flagstone: 0x8a8a9a, cinder: 0x4a4444, tilled: 0x6a4a2c, gloamrot: 0x6a3c8a, cave: 0x3a3640,
};
const TILE_COL: number[] = TILES.map(t => BY_NAME[t.name] ?? 0xff00ff);
export function tileColor(tileId: number): number { return TILE_COL[tileId] ?? 0xff00ff; }

/** colour of a deco dot on the map; 0 = do not draw (ground clutter) */
export function decoColor(frame: string): number {
  const f = frame.startsWith('prop/') ? frame.slice(5) : frame;
  if (/^(oak|birch|willow)/.test(f)) return 0x2c5a26;
  if (/^pine/.test(f)) return 0x1e4630;
  if (/^dead_tree/.test(f)) return 0x4a3c34;
  if (/^(cliff|rock_big|mine_wall|mine_support)/.test(f)) return 0x55504c;
  if (/^(house|inn|smithy|chandlery|chapel|beacon_tower|kiln|tent)/.test(f)) return 0xb0503c;
  if (/^(palisade|stonewall|fence|hedge)/.test(f)) return 0x6a4a30;
  if (/^bramble/.test(f)) return 0x3a4a2a;
  if (/^(gravestone|grave_cross|statue)/.test(f)) return 0xc8c8d0;
  if (/^(rock|boulder|crystal)/.test(f)) return 0x8a8680;
  return 0;
}
