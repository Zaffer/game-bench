// Registry of all art sources packed into dist/assets/atlas.png by `bun run bake`. Integrator-owned.
import type { BakeSource } from '../tools/bake/api';
import { source as characters } from './characters';
import { source as tiles } from './tiles';
import { source as props } from './props';
import { source as fx } from './fx';
import { source as icons } from './icons';
import { source as mobs } from './mobs';
import { source as npcs } from './npcs';
import { source as bosses } from './bosses';
export const SOURCES: BakeSource[] = [tiles, props, characters, mobs, npcs, bosses, fx, icons];
