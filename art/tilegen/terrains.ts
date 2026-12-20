// Ground painters, one per terrain in src/content/tiles.ts. Colours come from art/palette.ts only.
// House look: a flat-ish base tone, soft dither-edged hue patches of near-equal value, then small clustered
// marks (never per-pixel static). The two brightest ramp tones appear only as the odd accent pixel, so
// characters and lamplight stay on top.
import { RAMPS as R, INK } from '../palette';
import { Tile, dith, hash, rand, isoB, type Rand } from './core';

/** `frame` is the variant index; for animated terrains it is the animation frame (0..3). */
export type Painter = (t: Tile, frame: number) => void;

const dash = (t: Tile, x: number, y: number, len: number, c: number): void => { for (let i = 0; i < len; i++) t.put(x + i, y, c); };
function rand2(seed: number, salt: number): Rand { return rand((seed ^ Math.imul(salt, 0x9e3779b1)) >>> 0); }
/** Put the diamond pixel with iso coords (a,b), if one exists there (a+b must be 1 mod 4). */
function putAB(t: Tile, a: number, b: number, c: number): void {
  if (((a + b) & 3) === 1) t.put((a - b + 31) >> 1, (a + b - 1) >> 2, c);
}
/**
 * Meandering 1px line that prefers the two iso axes (2:1 steps). Variant-owned walks stop short of the tile
 * border; shared ones wrap straight across it (they are identical in every variant).
 */
function walk(t: Tile, x: number, y: number, r: Rand, shared: boolean, len: number, c: number, turn = 0.22): [number, number] {
  let sx = r() < 0.5 ? 1 : -1, sy = r() < 0.5 ? 1 : -1, k = 0;
  for (let i = 0; i < len; i++) {
    if (!shared && t.edge(x, y) < 0.07) break;
    t.put(x, y, c);
    if (r() < turn) { if (r() < 0.5) sx = -sx; else sy = -sy; k = 0; }
    x += sx; if ((++k & 1) === 0) y += sy;
  }
  return [x, y];
}

// ------------------------------------------------------------------ organic greens

const grass: Painter = (t) => {
  const base = R.grass[1], teal = R.forest[1], olive = R.marsh[1], lt = R.grass[2], dk = R.grass[0], hi = R.grass[3];
  t.fill((x, y) => {
    const d = dith(x, y, 0.1);
    if (t.n(x, y, 3, 1) * 0.6 + t.n(x, y, 6, 2) * 0.4 + d < 0.4) return teal;
    if (t.n(x, y, 4, 3) + d > 0.78) return olive;
    return base;
  });
  t.scatter(5, 4, (x, y) => { t.put(x, y, dk); t.put(x + 1, y, dk); });
  t.scatter(11, 5, (x, y, r) => {
    const k = r();
    t.put(x, y, lt); t.put(x, y - 1, lt);
    if (k < 0.4) t.put(x + 1, y, lt); else if (k < 0.65) t.put(x - 1, y - 1, lt);
    if (k > 0.55) t.put(x + 1, y + 1, dk);
  });
  t.scatter(2, 6, (x, y, r) => { if (r() < 0.7) { t.put(x, y, lt); t.put(x, y - 1, hi); } });
};

const meadow: Painter = (t) => {
  const base = R.grass[1], lush = R.grass[2], olive = R.marsh[1], dk = R.forest[1], seed = R.marsh[2];
  t.fill((x, y) => {
    const d = dith(x, y, 0.12);
    const n = t.n(x, y, 3, 1) * 0.55 + t.n(x, y, 7, 2) * 0.45 + d;
    if (n > 0.63) return lush;
    if (n < 0.31) return dk;
    return t.n(x, y, 4, 3) + d > 0.7 ? olive : base;
  });
  // seeding grass heads over the darker ground
  t.scatter(9, 4, (x, y, r) => { if (t.get(x, y) !== lush) { t.put(x, y, lush); t.put(x, y - 1, r() < 0.35 ? seed : lush); } });
  t.scatter(5, 5, (x, y) => { t.put(x, y, R.grass[0]); t.put(x + 1, y, R.grass[0]); });
  // wildflowers: a bright head or two on a short stem, a couple per tile at most
  const heads = [R.heather[3], R.bone[3], R.brass[3], R.heather[3], R.bone[3]];
  t.scatter(2, 6, (x, y, r) => {
    if (r() > 0.75) return;
    const c = heads[(r() * heads.length) | 0];
    t.put(x, y, R.grass[3]); t.put(x, y - 1, c);
    if (r() < 0.4) t.put(x + 1, y - 1, c === R.heather[3] ? R.heather[2] : c === R.bone[3] ? R.bone[2] : R.brass[2]);
  });
};

const moor: Painter = (t) => {
  const peat = R.forest[1], sedge = R.grass[1], h1 = R.heather[1], h2 = R.heather[2], h3 = R.heather[3], dk = R.grass[0];
  t.fill((x, y) => {
    const d = dith(x, y, 0.1);
    // heather grows in cushions: small rounded clumps, not a net
    if (t.n(x, y, 4, 1) * 0.65 + t.n(x, y, 7, 2) * 0.35 + d < 0.37) return h1;
    const g = t.n(x, y, 3, 3) + d;
    return g > 0.62 ? sedge : g < 0.26 ? dk : peat;
  });
  // bloom on the cushions; wiry sedge elsewhere
  t.scatter(16, 4, (x, y, r) => {
    if (t.get(x, y) === h1) { t.put(x, y, h2); if (r() < 0.6) t.put(x + (r() < 0.5 ? 1 : -1), y - 1, h2); }
    else if (r() < 0.45) { t.put(x, y, sedge); t.put(x, y - 1, R.grass[2]); }
  });
  t.scatter(2, 5, (x, y, r) => { if (r() < 0.6 && t.get(x, y) === h2) t.put(x, y, h3); });
  t.scatter(4, 6, (x, y) => { if (t.get(x, y) !== h2) { t.put(x, y, R.heather[0]); t.put(x + 1, y, R.heather[0]); } });
};

const litter: Painter = (t) => {
  const soil = R.dirt[1], loam = R.wood[1], gap = R.dirt[0];
  t.fill((x, y) => {
    const d = dith(x, y, 0.12);
    if (t.n(x, y, 4, 1) * 0.6 + t.n(x, y, 7, 2) * 0.4 + d < 0.3) return gap;
    return t.n(x, y, 3, 3) + d > 0.52 ? loam : soil;
  });
  // fallen leaves: 2-3px flakes in muted browns and olive, the odd rusty one
  const leaf = [R.wood[2], R.dirt[2], R.dirt[2], R.marsh[1], R.dirt[2], R.wood[2], R.rust[1], R.marsh[1], R.bone[0]];
  t.scatter(19, 4, (x, y, r) => {
    const c = leaf[(r() * leaf.length) | 0], k = r();
    t.put(x, y, c); t.put(x + 1, y, c);
    if (k < 0.35) t.put(x + 1, y - 1, c); else if (k < 0.6) t.put(x, y + 1, c); else if (k < 0.75) t.put(x + 2, y, c);
    if (k > 0.5) t.put(x + 1, y + 1, gap);
  });
  t.scatter(1, 5, (x, y, r) => { if (r() < 0.7) { t.put(x, y, R.rust[2]); t.put(x + 1, y, R.rust[1]); } });
  // twigs
  t.scatter(2, 6, (x, y, r) => { const s = r() < 0.5 ? 1 : -1; t.put(x, y, R.dirt[3]); t.put(x + s, y, R.dirt[2]); t.put(x + 2 * s, y + 1, R.dirt[2]); });
};

const marsh: Painter = (t) => {
  const sod = R.marsh[1], wet = R.marsh[0], moss = R.grass[1], reed = R.marsh[2], pool = R.forest[0];
  t.fill((x, y) => {
    const d = dith(x, y, 0.1);
    const n = t.n(x, y, 3, 1) * 0.6 + t.n(x, y, 6, 2) * 0.4 + d;
    if (n < 0.27) return pool;
    if (n < 0.37) return wet;
    return t.n(x, y, 4, 3) + d > 0.56 ? moss : sod;
  });
  // standing water catches a little sky
  t.scatter(6, 4, (x, y) => { if (t.get(x, y) === pool && t.get(x + 1, y) === pool) { t.put(x, y, R.water[1]); t.put(x + 1, y, R.forest[1]); } });
  t.scatter(10, 5, (x, y, r) => {
    if (t.get(x, y) === pool) return;
    t.put(x, y, reed); t.put(x, y - 1, reed);
    if (r() < 0.4) t.put(x + 1, y, wet);
    if (r() < 0.3) t.put(x - 1, y - 1, reed);
  });
  t.scatter(2, 6, (x, y, r) => { if (r() < 0.6 && t.get(x, y) !== pool) { t.put(x, y, reed); t.put(x, y - 1, R.marsh[3]); } });
};

// ------------------------------------------------------------------ earth

const dirt: Painter = (t) => {
  const base = R.dirt[1], lt = R.dirt[2], warm = R.wood[1], dk = R.dirt[0];
  t.fill((x, y) => {
    const d = dith(x, y, 0.12);
    if (t.n(x, y, 3, 1) * 0.6 + t.n(x, y, 6, 2) * 0.4 + d > 0.66) return lt;
    return t.n(x, y, 4, 3) + d > 0.56 ? warm : base;
  });
  // pits, crumbs, the odd stone
  t.scatter(7, 4, (x, y, r) => { t.put(x, y, dk); t.put(x + 1, y, dk); if (r() < 0.35) t.put(x + 1, y + 1, dk); });
  t.scatter(5, 5, (x, y, r) => { t.put(x, y, lt); if (r() < 0.6) t.put(x + 1, y, lt); });
  t.scatter(1, 6, (x, y) => { t.put(x, y, R.dirt[3]); t.put(x + 1, y, lt); t.put(x + 1, y + 1, dk); t.put(x, y + 1, dk); });
};

const path: Painter = (t) => {
  const base = R.dirt[2], worn = R.dirt[3], dk = R.dirt[1], cool = R.bone[0];
  t.fill((x, y) => {
    const d = dith(x, y, 0.12);
    const n = t.n(x, y, 3, 1) * 0.6 + t.n(x, y, 6, 2) * 0.4;
    if (n + d < 0.27) return dk;
    if (n + dith(x, y, 0.3) > 0.8) return worn;
    return t.n(x, y, 4, 3) + d > 0.68 ? cool : base;
  });
  // trodden pits and the odd bedded stone
  t.scatter(6, 4, (x, y, r) => { t.put(x, y, dk); t.put(x + 1, y, dk); if (r() < 0.4) t.put(x + 2, y, dk); });
  t.scatter(2, 5, (x, y, r) => { if (r() < 0.7) { t.put(x, y, worn); t.put(x + 1, y, worn); t.put(x, y + 1, dk); t.put(x + 1, y + 1, dk); } });
  t.scatter(1, 6, (x, y) => { t.put(x, y, R.sand[1]); });
};

const mud: Painter = (t) => {
  const base = R.dirt[1], wet = R.dirt[0], ridge = R.wood[1], sheen = R.slate[2];
  t.fill((x, y) => {
    const d = dith(x, y, 0.1);
    const n = t.n(x, y, 3, 1) * 0.65 + t.n(x, y, 5, 2) * 0.35 + d;
    if (n < 0.39) return wet;
    if (n > 0.66) return ridge;
    return base;
  });
  // wet sheen: short flat glints sitting in the dark hollows
  t.scatter(5, 4, (x, y, r) => {
    if (t.get(x, y) !== wet || t.get(x + 1, y) !== wet) return;
    t.put(x, y, sheen); t.put(x + 1, y, r() < 0.5 ? sheen : R.slate[1]);
  });
  t.scatter(5, 5, (x, y) => { if (t.get(x, y) !== wet && t.get(x, y) !== sheen) { t.put(x, y, R.dirt[2]); t.put(x + 1, y + 1, wet); } });
  t.scatter(3, 6, (x, y) => { t.put(x, y, wet); t.put(x + 1, y, wet); t.put(x, y + 1, wet); });
};

const sand: Painter = (t) => {
  const base = R.sand[1], warm = R.dirt[3], damp = R.dirt[2], grain = R.sand[2];
  t.fill((x, y) => {
    if (t.n(x, y, 3, 1) * 0.6 + t.n(x, y, 6, 2) * 0.4 + dith(x, y, 0.14) < 0.27) return damp;
    return t.n(x, y, 4, 3) + dith(x, y, 0.2) > 0.56 ? warm : base;
  });
  // wind ripples: short low arcs, and a few pale grains
  t.scatter(6, 4, (x, y, r) => { t.put(x, y, damp); t.put(x + 1, y, damp); t.put(x + 2, y + (r() < 0.5 ? 1 : 0), damp); });
  t.scatter(2, 5, (x, y) => { t.put(x, y, grain); });
  t.scatter(2, 6, (x, y) => { t.put(x, y, R.sand[0]); t.put(x + 1, y, damp); });
};

// Courses / boards / furrows run along world x. Their seams (B positions) are fixed so they carry on across tiles.
const COURSE = [0, 11, 21, 32];
const courseOf = (b: number): number => (b >= 21 ? 2 : b >= 11 ? 1 : 0);

const tilled: Painter = (t) => {
  // three furrows per tile: dark trough, rising soil, a broken lit ridge, then the shaded fall
  const trough = R.dirt[0], soil = R.dirt[1], ridge = R.dirt[2], warm = R.wood[1];
  t.fill((x, y, a, b) => {
    const lb = b - COURSE[courseOf(b)], clod = t.n(x, y, 7, 1, 3), d = dith(x, y, 0.16);
    if (lb < 2) return clod + d > 0.8 ? soil : trough;
    if (lb >= 4 && lb < 7) return clod + d > 0.44 ? ridge : warm;
    if (lb >= 7) return t.n(x, y, 5, 2) + d > 0.6 ? warm : soil;
    return soil;
  });
  t.scatter(2, 4, (x, y) => { t.put(x, y, R.dirt[3]); t.put(x + 1, y + 1, trough); });
  t.scatter(1, 5, (x, y, r) => { if (r() < 0.5) { t.put(x, y, R.grass[1]); t.put(x, y - 1, R.grass[2]); } });
};

// ------------------------------------------------------------------ stone

const rock: Painter = (t) => {
  // layered strata: screen-horizontal ledges on an 8 px period (seamless across the iso grid), each with a lit top
  // lip, a mid band and a darker foot; only a low wobble and a little dither, so it never reads as a tile checker
  const base = R.stone[1], cool = R.slate[2], low = R.slate[1], crack = R.slate[0], lip = R.stone[2];
  t.fill((x, y) => {
    const wob = (t.n(x, y, 2, 1) - 0.5) * 3.2;
    const v = (((y + wob) % 8) + 8) % 8, d = dith(x, y, 0.9);
    if (v < 1) return t.n(x, y, 5, 2) > 0.38 ? lip : cool;
    if (v < 3.6 + d) return cool;
    if (v < 6.4 + d) return base;
    return low;
  });
  // sparse cracks running down the face, and the odd chip of scree
  t.scatter(1, 4, (x, y, r, sh) => { walk(t, x, y, r, sh, 3 + ((r() * 3) | 0), crack, 0.1); });
  t.scatter(1, 5, (x, y, r) => { if (r() < 0.5) { t.put(x, y, lip); t.put(x, y + 1, low); } });
};

const cave: Painter = (t) => {
  const base = R.slate[1], hollow = R.slate[0], earth = R.dirt[1], damp = R.water[0];
  t.fill((x, y) => {
    const d = dith(x, y, 0.1);
    if (t.n(x, y, 3, 1) * 0.6 + t.n(x, y, 6, 2) * 0.4 + d < 0.33) return hollow;
    const h = t.n(x, y, 4, 3) + d;
    return h > 0.64 ? earth : h < 0.27 ? damp : base;
  });
  t.scatter(5, 4, (x, y, r) => { t.put(x, y, R.slate[2]); if (r() < 0.6) t.put(x + 1, y, R.slate[2]); t.put(x + 1, y + 1, hollow); });
  t.scatter(3, 5, (x, y, r, sh) => { walk(t, x, y, r, sh, 4 + ((r() * 4) | 0), hollow); });
  t.scatter(1, 6, (x, y, r) => { if (r() < 0.6) t.put(x, y, R.stone[2]); });
};

const cinder: Painter = (t) => {
  const base = R.slate[1], ash = R.stone[1], slag = R.slate[0], char = R.dirt[1];
  t.fill((x, y) => {
    const n = t.n(x, y, 3, 1) * 0.55 + t.n(x, y, 7, 2) * 0.45;
    if (n + dith(x, y, 0.2) > 0.63) return ash;
    if (n + dith(x, y, 0.1) < 0.31) return slag;
    return t.n(x, y, 4, 3) + dith(x, y, 0.1) > 0.66 ? char : base;
  });
  // clinker lumps
  t.scatter(5, 4, (x, y, r) => { t.put(x, y, slag); t.put(x + 1, y, slag); t.put(x, y - 1, r() < 0.5 ? char : R.slate[2]); if (r() < 0.5) t.put(x + 1, y + 1, slag); });
  // embers: one hot pixel in a dull red halo, rare enough to feel found
  t.scatter(1, 5, (x, y, r) => {
    if (r() > 0.55) return;
    t.put(x, y, R.flame[2]); t.put(x + 1, y, R.rust[1]); t.put(x, y + 1, R.flame[0]);
    if (r() < 0.5) t.put(x - 1, y, R.rust[1]);
  });
  t.scatter(2, 6, (x, y, r) => { if (r() < 0.6) t.put(x, y, R.rust[1]); });
};

const gloamrot: Painter = (t) => {
  const base = R.gloam[0], bruise = R.gloam[1], sick = R.heather[0], vein = R.gloam[2];
  t.fill((x, y) => {
    const d = dith(x, y, 0.12);
    if (t.n(x, y, 3, 1) * 0.6 + t.n(x, y, 6, 2) * 0.4 + d > 0.58) return bruise;
    return t.n(x, y, 4, 3) + d > 0.6 ? sick : base;
  });
  // pale veins: branching threads with a brighter node where they knot
  t.scatter(4, 4, (x, y, r, sh) => {
    const [ex, ey] = walk(t, x, y, r, sh, 5 + ((r() * 6) | 0), vein, 0.28);
    if (r() < 0.6) walk(t, x, y, r, sh, 3 + ((r() * 3) | 0), vein, 0.3);
    if (r() < 0.5) t.put(x, y, R.gloam[3]);
    else if (r() < 0.4 && (sh || t.edge(ex, ey) >= 0.07)) t.put(ex, ey, R.gloam[3]);
  });
  // spore pits, and very occasionally a pale fruiting tip
  t.scatter(4, 5, (x, y) => { t.put(x, y, INK); t.put(x + 1, y, INK); });
  t.scatter(1, 6, (x, y, r) => { if (r() < 0.5) { t.put(x, y, R.gloam[3]); t.put(x, y - 1, R.gloam[4]); } });
};

// ------------------------------------------------------------------ built surfaces (iso-aligned shapes)

const planks: Painter = (t) => {
  const seam = R.wood[0], board = R.wood[1], grainLt = R.wood[2], grainDk = R.dirt[1];
  const r = rand2(t.vseed, 77);
  // butt joints: one or two boards per variant are cut somewhere in the middle of the tile
  const joint = [-1, -1, -1];
  const first = (r() * 3) | 0; joint[first] = 6 + ((r() * 19) | 0);
  if (r() < 0.6) joint[(first + 1 + ((r() * 2) | 0)) % 3] = 6 + ((r() * 19) | 0);
  t.fill((x, y, a, b) => {
    const k = courseOf(b), lb = b - COURSE[k];
    if (lb < 2) return seam;
    if (joint[k] >= 0 && (a === joint[k] || a === joint[k] + 1)) return seam;
    // long grain streaks: stretched along the board, a pixel thick across it
    const g = t.n(x, y, 3, 10 + k, 16) * 0.7 + t.n(x, y, 6, 20 + k, 16) * 0.3 + dith(x, y, 0.1);
    if (lb < 4) return g > 0.48 ? grainLt : board;      // the lit arris of each board, broken up
    if (g > 0.72) return grainLt;
    if (g < 0.27) return grainDk;
    return board;
  });
  // nail heads either side of each joint (exactly one q lands on a pixel)
  for (let k = 0; k < 3; k++) if (joint[k] >= 0) {
    for (const da of [-4, 5]) for (let q = 0; q < 4; q++) putAB(t, joint[k] + da, COURSE[k] + 5 + q, seam);
  }
  // a knot
  t.scatter(1, 5, (x, y) => { const b = ((isoB(x, y) % 32) + 32) % 32; if (b - COURSE[courseOf(b)] >= 5) { t.put(x, y, seam); t.put(x + 1, y, grainDk); } });
};

const cobble: Painter = (t) => {
  const mortar = R.slate[0], tones = [R.slate[2], R.stone[1], R.slate[2], R.stone[1], R.slate[1]];
  // per course: three stones, staggered. Joints near the tile edge are shared; the rest drift per variant.
  const rv = rand2(t.vseed, 31), rs = rand2(t.shared, 31);
  const joints: number[][] = [];
  for (let k = 0; k < 3; k++) {
    const off = [5, 0, 8][k] + ((rs() * 3) | 0);
    const js = [off % 32, (off + 10 + ((rs() * 3) | 0)) % 32, (off + 21 + ((rs() * 2) | 0)) % 32].sort((p, q) => p - q);
    joints.push(js.map(j => (j >= 6 && j <= 25 ? Math.max(6, Math.min(25, j + ((rv() * 5) | 0) - 2)) : j)));
  }
  t.fill((x, y, a, b) => {
    const k = courseOf(b), lb = b - COURSE[k], wb = COURSE[k + 1] - COURSE[k] - 2, js = joints[k];
    if (lb < 2) return mortar;
    // which stone: the segment starting at the last joint <= a (the last stone wraps over the tile edge)
    let si = 2, start = js[2] - 32;
    for (let i = 0; i < 3; i++) if (js[i] <= a) { si = i; start = js[i]; }
    const end = start < 0 ? js[0] : si === 2 ? js[0] + 32 : js[si + 1];
    const la = a - start - 2, wa = end - start - 2, ib = lb - 2;
    if (la < 0) return mortar;
    const crosses = start < 0 || end > 31;
    // rounded corners
    if (la + ib < 2 || (wa - 1 - la) + (wb - 1 - ib) < 2 || (wa - 1 - la) + ib < 3 || la + (wb - 1 - ib) < 3) return mortar;
    const hsh = hash(si, k, crosses ? t.shared : t.vseed);
    let c = tones[(hsh * tones.length) | 0];
    const wear = t.n(x, y, 6, 5) + dith(x, y, 0.12);
    if (la + ib < 6 && hsh > 0.45 && c !== R.slate[1]) { if (wear > 0.4) c = R.stone[2]; }      // crown catches the light
    else if ((wa - la) + (wb - ib) < 6) c = R.slate[1];                                         // underside falls away
    else if (wear < 0.22) c = R.slate[1];
    return c;
  });
  // moss in the joints
  t.scatter(4, 6, (x, y) => { if (t.get(x, y) === mortar) { t.put(x, y, R.forest[1]); if (t.get(x + 1, y) === mortar) t.put(x + 1, y, R.grass[1]); } });
};

const flagstone: Painter = (t) => {
  const seam = R.slate[0], tones = [R.slate[2], R.stone[1]];
  const rv = rand2(t.vseed, 53);
  // two courses of big slabs, half-bond. Layout is shared; variants add a split, cracks and wear.
  const J = [[5, 21], [13, 29]];
  const splitK = (rv() * 2) | 0, splitI = (rv() * 2) | 0, doSplit = rv() < 0.5;
  t.fill((x, y, a, b) => {
    const k = b >= 16 ? 1 : 0, lb = b - k * 16, js = J[k];
    if (lb < 2) return seam;
    let si = 1, start = js[1] - 32;
    for (let i = 0; i < 2; i++) if (js[i] <= a) { si = i; start = js[i]; }
    const la = a - start - 2, ib = lb - 2;
    if (la < 0) return seam;
    const crosses = start < 0 || start + 16 > 31;
    if (doSplit && !crosses && k === splitK && si === splitI && (lb === 8 || lb === 9)) return seam;   // slab cut lengthways
    if (la + ib < 1 || (13 - la) + (13 - ib) < 1) return seam;
    const hsh = hash(si, k, crosses ? t.shared : t.vseed);
    let c = tones[(si + k + (hsh > 0.8 ? 1 : 0)) & 1];
    const wear = t.n(x, y, 5, 5) * 0.6 + t.n(x, y, 9, 6) * 0.4 + dith(x, y, 0.14);
    if (wear < 0.3) c = R.slate[1];
    else if ((ib < 2 || la < 2) && wear > 0.56) c = R.stone[2];     // chamfer on the two up-screen edges
    return c;
  });
  t.scatter(2, 7, (x, y, r, sh) => { if (!sh) walk(t, x, y, r, sh, 4 + ((r() * 5) | 0), seam, 0.15); });
  t.scatter(3, 8, (x, y) => { if (t.get(x, y) === seam) t.put(x, y, R.forest[1]); });
};

// ------------------------------------------------------------------ water (animated: 4 looping frames)

// The still layer is identical in all four frames; only ripples that stay inside the tile animate, so frames
// also tile with each other should the renderer ever offset the phase per cell.
function ripples(t: Tile, f: number, n: number, salt: number, body: number, crest: number, glint: number, brightP: number): void {
  t.scatter(n, salt, (x, y, r, sh) => {
    if (sh) return;
    const age = (f + ((r() * 4) | 0)) & 3, len = 2 + ((r() * 3) | 0), bright = r() < brightP, drift = r() < 0.5 ? 1 : -1;
    // touch the whole lifetime's extent (rewriting pixels with themselves) so the scatter's dry run keeps or
    // drops this ripple identically in all four frames
    for (let k = 0; k < 4; k++) { const xa = x + drift * (k - 1) - 1, xb = xa + len; t.put(xa, y, t.get(xa, y)); t.put(xb, y, t.get(xb, y)); }
    const x0 = x + drift * (age - 1);
    if (age === 0) dash(t, x0, y, 2, body);
    else if (age === 1) dash(t, x0 - 1, y, len, bright ? crest : body);
    else if (age === 2) { dash(t, x0 - 1, y, len + 1, bright ? crest : body); if (bright) t.put(x0 + (len >> 1), y, glint); }
    else dash(t, x0, y, 2, body);
  });
}

const water: Painter = (t, f) => {
  const base = R.water[0], depth = R.slate[0], swell = R.water[1], violet = R.gloam[0];
  t.fill((x, y) => {
    const n = t.s(x, y, 2, 1) * 0.6 + t.s(x, y, 4, 2) * 0.4;
    if (n + dith(x, y, 0.1) < 0.34) return depth;
    if (n + dith(x, y, 0.12) > 0.74) return swell;
    return t.s(x, y, 3, 3) + dith(x, y, 0.1) > 0.64 ? violet : base;
  });
  t.scatter(3, 4, (x, y) => { dash(t, x, y, 2, swell); });          // a few still flecks, border included
  ripples(t, f, 6, 5, swell, R.water[2], R.water[3], 0.3);
};

const shallows: Painter = (t, f) => {
  const base = R.water[1], teal = R.forest[1], deep = R.water[0], bed = R.slate[2];
  t.fill((x, y) => {
    const d = dith(x, y, 0.1);
    if (t.s(x, y, 3, 1) * 0.6 + t.s(x, y, 5, 2) * 0.4 + d < 0.25) return deep;
    return t.s(x, y, 4, 3) * 0.6 + t.s(x, y, 2, 4) * 0.4 + d > 0.55 ? teal : base;
  });
  t.scatter(3, 4, (x, y) => { t.put(x, y, bed); t.put(x + 1, y, R.forest[2]); });   // bed stones showing through
  ripples(t, f, 9, 5, R.forest[2], R.water[2], R.water[3], 0.3);
};

const voidTile: Painter = (t) => { t.fill(() => INK); };

/** Fallback for a terrain added to the registry without a bespoke painter: plain earth. */
export const fallbackPainter: Painter = dirt;

export const PAINTERS: Record<string, Painter> = {
  void: voidTile, grass, meadow, dirt, path, cobble, mud, marsh, shallows, water, sand, moor, litter, rock,
  planks, flagstone, cinder, tilled, gloamrot, cave,
};
