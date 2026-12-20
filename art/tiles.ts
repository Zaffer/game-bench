// Ground art: terrain tiles, border fringes and scatter details, painted procedurally (deterministic, palette-only).
//
// Frames produced (all terrains come from src/content/tiles.ts):
//   tile/<name>/<variant>        32x16 diamond, anchor (16,8). Variants of one terrain tile seamlessly in any mix.
//                                Animated terrains (shallows, water): the variants are 4 looping animation frames.
//   fringe/<name>/<edge>/<v>     32x16, anchor (16,8). edge 0..3 = NE, SE, SW, NW edge of the lower-priority tile
//                                it is drawn over; v = 0..1. Every terrain except void, water, shallows.
//   detail/<kind>/<i>            small ground overlays (<=16x12), see DETAIL_NAMES.
import type { BakeSource, Frame } from '../tools/bake/api';
import { TILES } from '../src/content/tiles';
import { Tile, hashStr } from './tilegen/core';
import { PAINTERS, fallbackPainter } from './tilegen/terrains';
import { FRINGE_STYLES, FALLBACK_FRINGE, paintFringe } from './tilegen/fringe';
import { detailFrames, DETAIL_NAMES } from './tilegen/details';

export { DETAIL_NAMES };
export const FRINGE_EDGES = 4, FRINGE_VARIANTS = 2;
/** Terrains that never bleed a fringe onto neighbours. */
export const NO_FRINGE: readonly string[] = ['void', 'water', 'shallows'];

/** Paint one variant (or animation frame) of a terrain. Exposed for preview tools. */
export function paintTile(name: string, variant: number, animated = false): Tile {
  const shared = hashStr('gloamwick/tile/' + name);
  // animated frames share ONE seed: the still layer must be identical in every frame
  const vseed = animated ? shared : hashStr(`gloamwick/tile/${name}#${variant}`);
  const t = new Tile(shared, vseed);
  (PAINTERS[name] ?? fallbackPainter)(t, variant);
  return t;
}

function build(): Frame[] {
  const out: Frame[] = [];
  for (const def of TILES) {
    const tiles: Tile[] = [];
    for (let v = 0; v < def.variants; v++) {
      const t = paintTile(def.name, v, !!def.animated);
      tiles.push(t); out.push(t.frame(`tile/${def.name}/${v}`));
    }
    if (NO_FRINGE.includes(def.name)) continue;
    const style = FRINGE_STYLES[def.name] ?? FALLBACK_FRINGE;
    for (let e = 0; e < FRINGE_EDGES; e++) for (let v = 0; v < FRINGE_VARIANTS; v++) {
      const src = tiles[(e + v * 2) % tiles.length];
      out.push(paintFringe(`fringe/${def.name}/${e}/${v}`, src, e, hashStr(`gloamwick/fringe/${def.name}/${e}/${v}`), style));
    }
  }
  out.push(...detailFrames());
  return out;
}

let cache: Frame[] | null = null;
export const source: BakeSource = {
  name: 'tiles',
  frames() { return (cache ??= build()); },
};
