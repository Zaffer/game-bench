// Fringe overlays: a ragged strip of a terrain drawn ON TOP of a lower-priority neighbour, hugging one edge of
// that neighbour's diamond, so borders read as growth / spill instead of a ruler-straight tile seam.
//
// Edge index = which edge of the tile being drawn over: 0 = NE, 1 = SE, 2 = SW, 3 = NW.
// The strip samples the terrain's own (lattice-periodic) tile texture at the same pixel positions, so it is a
// seamless continuation of the terrain tile on the other side of that edge. Depth is pinned at both ends of the
// edge, so fringes on consecutive tiles of a straight border meet without a step.
import { RAMPS as R } from '../palette';
import { TW, TH, AX, AY, Tile, hash, isoA, isoB, inDiamond, toFrame } from './core';
import type { Frame } from '../../tools/bake/api';

export interface FringeStyle {
  /** strip depth in iso units (2 units = one pixel line) at the two ends of the edge, and its range mid-edge */
  end: number; min: number; max: number;
  /** chance that a boundary pixel grows a one-pixel tooth (blades hang down on NE/NW, stand up on SE/SW) */
  teeth: number;
  /** tone under the lip on the two up-screen edges (NE/NW) where the higher terrain overhangs; -1 = none */
  rim: number;
  /** lit tips along the boundary on the two down-screen edges (SE/SW); -1 = none */
  tip: number;
  /** loose specks just beyond the strip */
  crumbs: number[];
  /** built surface: a crisp one-pixel lip with a dithered contact shadow instead of an organic strip */
  hard?: boolean;
}

const soft = (end: number, min: number, max: number, teeth: number, rim: number, tip: number, crumbs: number[] = []): FringeStyle =>
  ({ end, min, max, teeth, rim, tip, crumbs });

export const FRINGE_STYLES: Record<string, FringeStyle> = {
  grass:     soft(3, 4, 10, 0.38, R.grass[0], R.grass[2], [R.grass[1], R.grass[2]]),
  meadow:    soft(3, 4, 10, 0.4, R.grass[0], R.grass[2], [R.grass[1], R.grass[2]]),
  moor:      soft(3, 4, 10, 0.36, R.heather[0], R.heather[2], [R.heather[1], R.forest[1]]),
  litter:    soft(3, 4, 9, 0.3, R.dirt[0], R.wood[2], [R.rust[1], R.wood[2], R.dirt[2]]),
  marsh:     soft(3, 4, 10, 0.36, R.marsh[0], R.marsh[2], [R.marsh[1], R.marsh[2]]),
  gloamrot:  soft(3, 5, 11, 0.42, R.gloam[0], R.gloam[2], [R.gloam[1], R.gloam[2]]),
  dirt:      soft(2, 3, 8, 0.2, -1, -1, [R.dirt[1], R.dirt[0]]),
  path:      soft(2, 3, 7, 0.16, -1, -1, [R.dirt[2], R.dirt[1]]),
  mud:       soft(3, 4, 10, 0.24, R.dirt[0], -1, [R.dirt[0], R.dirt[1]]),
  sand:      soft(2, 3, 9, 0.2, -1, -1, [R.sand[1], R.dirt[3]]),
  tilled:    soft(2, 3, 6, 0.14, -1, -1, [R.dirt[1], R.dirt[0]]),
  cinder:    soft(2, 3, 9, 0.22, -1, -1, [R.slate[1], R.slate[0], R.stone[1]]),
  rock:      soft(2, 3, 8, 0.16, R.slate[0], R.stone[2], [R.stone[1], R.slate[1]]),
  cave:      soft(2, 3, 8, 0.18, R.slate[0], -1, [R.slate[1], R.slate[0]]),
  cobble:    soft(2, 3, 6, 0.1, R.slate[0], -1, [R.slate[2], R.slate[1]]),
  planks:    { end: 2, min: 2, max: 2, teeth: 0, rim: R.wood[0], tip: R.wood[2], crumbs: [], hard: true },
  flagstone: { end: 2, min: 2, max: 2, teeth: 0, rim: R.slate[0], tip: R.stone[2], crumbs: [R.slate[1]], hard: true },
};
/** Used for a registry terrain with no bespoke style. */
export const FALLBACK_FRINGE: FringeStyle = soft(2, 3, 8, 0.2, -1, -1, []);

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
function noise1(x: number, seed: number): number {
  const x0 = Math.floor(x), f = x - x0, s = f * f * (3 - 2 * f);
  return lerp(hash(x0, 17, seed), hash(x0 + 1, 17, seed), s);
}

export function paintFringe(name: string, src: Tile, edge: number, seed: number, st: FringeStyle): Frame {
  const out = new Int32Array(TW * TH).fill(-1);
  const depthOf = (a: number, b: number): number => (edge === 0 ? b : edge === 1 ? 31 - a : edge === 2 ? 31 - b : a);
  const alongOf = (a: number, b: number): number => ((edge & 1) ? b : a);
  const up = edge === 0 || edge === 3;      // the bleeding terrain lies up-screen of this tile
  const oy = up ? 1 : -1;                   // screen direction pointing away from the bleeding terrain

  // ragged depth profile along the edge, pinned to `end` at both corners
  const D = new Float32Array(32);
  for (let s = 0; s < 32; s++) {
    const taper = Math.pow(Math.sin(Math.PI * (s + 0.5) / 32), 0.6);
    const nz = noise1(s / 6.5, seed) * 0.6 + noise1(s / 2.6, seed + 91) * 0.4;
    D[s] = st.end + (st.min - st.end + (st.max - st.min) * nz) * taper;
  }

  const mask = new Uint8Array(TW * TH);
  const m = (x: number, y: number): boolean => x >= 0 && x < TW && y >= 0 && y < TH && mask[y * TW + x] > 0;
  const ok = (x: number, y: number): boolean => x >= 0 && x < TW && y >= 0 && y < TH && inDiamond(x, y);
  for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
    if (!inDiamond(x, y)) continue;
    const a = isoA(x, y), b = isoB(x, y);
    if (depthOf(a, b) < D[alongOf(a, b)]) mask[y * TW + x] = 1;
  }

  if (st.hard) {
    // crisp lip: the edge line itself, plus (up-screen edges) a broken contact shadow one line out
    for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
      if (!inDiamond(x, y)) continue;
      const a = isoA(x, y), b = isoB(x, y), d = depthOf(a, b), s = alongOf(a, b);
      if (d < 2) out[y * TW + x] = up ? st.rim : (hash(s >> 2, edge, seed) < 0.3 ? st.tip : src.px[y * TW + x]);
      else if (up && d < 4 && s > 1 && s < 30 && ((x + y) & 1) === 0) out[y * TW + x] = st.rim;
      else if (!up && d < 4 && st.crumbs.length && hash(x, y, seed) < 0.06) out[y * TW + x] = st.crumbs[0];
    }
    return toFrame(name, TW, TH, out, AX, AY);
  }

  // teeth: single pixels growing out of the boundary, in the screen-vertical so they read as blades / drips
  const grown: number[] = [];
  for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
    if (!m(x, y) || !ok(x, y + oy) || m(x, y + oy)) continue;
    const s = alongOf(isoA(x, y), isoB(x, y));
    if (s < 3 || s > 28) continue;                       // keep the corners tidy
    if (hash(x, y, seed + 5) < st.teeth) {
      grown.push((y + oy) * TW + x);
      if (hash(x, y, seed + 6) < st.teeth * 0.45 && ok(x, y + 2 * oy)) grown.push((y + 2 * oy) * TW + x);
    }
  }
  for (const i of grown) mask[i] = 2;

  for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
    const i = y * TW + x;
    if (!mask[i]) continue;
    let c = src.px[i];
    const outer = ok(x, y + oy) && !m(x, y + oy);        // boundary pixel facing away from the terrain
    if (outer && mask[i] === 1) {
      if (up && st.rim >= 0 && hash(x >> 1, y, seed + 7) < 0.62) c = st.rim;
      if (!up && st.tip >= 0 && hash(x >> 1, y, seed + 8) < 0.3) c = st.tip;
    } else if (mask[i] === 2 && !up && st.tip >= 0 && outer && hash(x, y, seed + 9) < 0.5) c = st.tip;
    out[i] = c;
  }

  // crumbs: a few loose specks one or two pixels beyond the strip
  if (st.crumbs.length) for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
    const i = y * TW + x;
    if (!inDiamond(x, y) || mask[i]) continue;
    const a = isoA(x, y), b = isoB(x, y), s = alongOf(a, b), over = depthOf(a, b) - D[s];
    if (over < 1.5 || over > 5.5 || s < 3 || s > 28) continue;
    if (m(x - 1, y) || m(x + 1, y) || m(x, y - 1) || m(x, y + 1)) continue;
    const h = hash(x, y, seed + 11);
    if (h < 0.075) out[i] = st.crumbs[(h * 1000 | 0) % st.crumbs.length];
  }
  return toFrame(name, TW, TH, out, AX, AY);
}
