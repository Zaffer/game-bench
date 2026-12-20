// Terrain registry — shared by sim (rules), renderer (draw order) and art (tile frames). Integrator-owned.
// Atlas frames: `tile/<name>/<variant>` (32x16 diamond, anchor 16,8) and `fringe/<name>/<edge 0..3>/<variant 0..1>`.
import { type TileDef, SOLID_MOVE, SOLID_SIGHT, SOLID_SHOT, T_WATER, T_DEEP, T_FLAMMABLE } from '../core/types';

export const TILES: TileDef[] = [
  { id: 0,  name: 'void',      variants: 1, priority: 0,  flags: SOLID_MOVE | SOLID_SIGHT | SOLID_SHOT, speed: 1, step: 'step_stone' },
  { id: 1,  name: 'grass',     variants: 4, priority: 50, flags: T_FLAMMABLE, speed: 1, step: 'step_grass' },
  { id: 2,  name: 'meadow',    variants: 4, priority: 52, flags: T_FLAMMABLE, speed: 1, step: 'step_grass' },   // grass with wildflowers
  { id: 3,  name: 'dirt',      variants: 4, priority: 30, flags: 0, speed: 1, step: 'step_dirt' },
  { id: 4,  name: 'path',      variants: 4, priority: 28, flags: 0, speed: 1.08, step: 'step_dirt' },           // packed-earth road
  { id: 5,  name: 'cobble',    variants: 4, priority: 26, flags: 0, speed: 1.08, step: 'step_stone' },          // village streets
  { id: 6,  name: 'mud',       variants: 4, priority: 34, flags: 0, speed: 0.8, step: 'step_mud' },
  { id: 7,  name: 'marsh',     variants: 4, priority: 48, flags: 0, speed: 0.92, step: 'step_mud' },            // sodden reed-grass
  { id: 8,  name: 'shallows',  variants: 4, priority: 12, flags: T_WATER, speed: 0.72, step: 'step_water', animated: true },
  { id: 9,  name: 'water',     variants: 4, priority: 10, flags: T_WATER | T_DEEP | SOLID_MOVE, speed: 0.5, step: 'step_water', animated: true },
  { id: 10, name: 'sand',      variants: 4, priority: 20, flags: 0, speed: 0.95, step: 'step_dirt' },
  { id: 11, name: 'moor',      variants: 4, priority: 54, flags: T_FLAMMABLE, speed: 1, step: 'step_grass' },   // heather
  { id: 12, name: 'litter',    variants: 4, priority: 56, flags: T_FLAMMABLE, speed: 1, step: 'step_grass' },   // forest-floor leaf litter
  { id: 13, name: 'rock',      variants: 4, priority: 40, flags: 0, speed: 1, step: 'step_stone' },             // quarry / mountain floor
  { id: 14, name: 'planks',    variants: 4, priority: 60, flags: T_FLAMMABLE, speed: 1.05, step: 'step_wood' }, // boardwalks, floors
  { id: 15, name: 'flagstone', variants: 4, priority: 58, flags: 0, speed: 1.05, step: 'step_stone' },          // chapel / dungeon floors
  { id: 16, name: 'cinder',    variants: 4, priority: 36, flags: 0, speed: 1, step: 'step_dirt' },              // ash & slag
  { id: 17, name: 'tilled',    variants: 4, priority: 32, flags: 0, speed: 0.95, step: 'step_dirt' },           // farmland
  { id: 18, name: 'gloamrot',  variants: 4, priority: 62, flags: 0, speed: 0.9, step: 'step_mud' },             // fog-blighted ground, violet
  { id: 19, name: 'cave',      variants: 4, priority: 38, flags: 0, speed: 1, step: 'step_stone' },             // cave / mine floor
];
export const TILE_ID: Record<string, number> = Object.fromEntries(TILES.map(t => [t.name, t.id]));
