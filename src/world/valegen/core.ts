// Vale generator — shared state + stamping helpers. Pure data, fully deterministic (own seeded RNG + hashed noise).
import { type Area, type Deco, SOLID_MOVE, SOLID_SIGHT, SOLID_SHOT } from '../../core/types';
import { TILES, TILE_ID } from '../../content/tiles';
import { makeArea, type AreaObject, type SpawnZone, type Poi } from '../types';

export const W = 256, H = 256, N = W * H;
/** tall scenery: trees, cliffs, buildings, palisades */
export const WALL = SOLID_MOVE | SOLID_SIGHT | SOLID_SHOT;
/** waist-high scenery: fences, graves, carts, brambles — blocks feet only */
export const LOW = SOLID_MOVE;

/** Where a multi-tile Deco's (x,y) sits inside its footprint. 'centre' matches art/props.ts ("anchored at the CENTRE of
 *  the footprint rectangle") and sim/world.ts; flip to 'front' if the renderer expects the front-most tile centre. */
export const DECO_ANCHOR: 'centre' | 'front' = 'centre';

const tid = (n: string): number => { const v = TILE_ID[n]; if (v === undefined) throw new Error('vale: unknown terrain ' + n); return v; };
export const T = {
  void: tid('void'), grass: tid('grass'), meadow: tid('meadow'), dirt: tid('dirt'), path: tid('path'), cobble: tid('cobble'),
  mud: tid('mud'), marsh: tid('marsh'), shallows: tid('shallows'), water: tid('water'), sand: tid('sand'), moor: tid('moor'),
  litter: tid('litter'), rock: tid('rock'), planks: tid('planks'), flagstone: tid('flagstone'), cinder: tid('cinder'),
  tilled: tid('tilled'), gloamrot: tid('gloamrot'), cave: tid('cave'),
} as const;

export const REGION = { road: 0, village: 1, marsh: 2, thornwood: 3, quarry: 4, rise: 5, homestead: 6, shore: 7 } as const;
/** dense-scenery masks: every masked cell is impassable and gets filled by the scatter pass */
export const M_NONE = 0, M_WOOD = 1, M_PINE = 2, M_CRAG = 3, M_BRAMBLE = 4;
/** keep levels: 1 = no blocking scatter (verges, clearings), 2 = no scatter at all (paths, floors, props) */
export const K_OPEN = 1, K_BARE = 2;

export type Pt = [number, number];

// ---------- deterministic noise ----------
export function hash2(x: number, y: number, s: number): number {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(s | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function vnoise(x: number, y: number, s: number): number {
  const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
/** fractal value noise, ~0..1 centred on 0.5 */
export function fbm(x: number, y: number, freq: number, oct: number, s: number): number {
  let v = 0, amp = 0.5, tot = 0, f = freq;
  for (let o = 0; o < oct; o++) { v += vnoise(x * f, y * f, s + o * 17) * amp; tot += amp; amp *= 0.5; f *= 2.03; }
  return v / tot;
}
export function clamp01(v: number): number { return v < 0 ? 0 : v > 1 ? 1 : v; }
export function smoothstep(a: number, b: number, v: number): number { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); }

/** Catmull-Rom resample of a polyline at ~`step` tile spacing. */
export function smoothLine(pts: Pt[], step = 0.5): Pt[] {
  const out: Pt[] = [];
  if (pts.length < 2) return pts.slice();
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const n = Math.max(1, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([
        0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
/** point at fraction f (0..1) of a dense polyline's arclength */
export function alongLine(line: Pt[], f: number): Pt {
  let total = 0; for (let i = 1; i < line.length; i++) total += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
  let want = total * clamp01(f);
  for (let i = 1; i < line.length; i++) {
    const d = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    if (want <= d) { const t = d > 0 ? want / d : 0; return [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t]; }
    want -= d;
  }
  return line[line.length - 1];
}

function xorshift(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

export class Gen {
  area: Area = makeArea('vale', 'The Vale of Gloamwick', W, H, true);
  g: Uint8Array = this.area.ground;
  region = new Uint8Array(N);
  /** SOLID_* bits contributed by scenery (terrain bits are OR-ed in at the end) */
  solid = new Uint8Array(N);
  mask = new Uint8Array(N);
  keep = new Uint8Array(N);
  elev = new Float32Array(N);
  /** distance (tiles) to the Tallow / the Mill Arm centre lines; 99 = far */
  tallowD = new Float32Array(N).fill(99);
  brookD = new Float32Array(N).fill(99);
  /** 0..1 progress up Keeper's Rise (only meaningful inside the rise region) */
  riseT = new Float32Array(N);
  objects: AreaObject[] = [];
  spawns: SpawnZone[] = [];
  pois: Poi[] = [];
  decos: Deco[] = this.area.decos;
  arrivals: Record<string, { x: number; y: number }> = {};
  private r = xorshift(0x610a3c1);

  rnd(): number { return this.r(); }
  range(a: number, b: number): number { return a + (b - a) * this.r(); }
  int(a: number, b: number): number { return Math.floor(a + (b - a + 1) * this.r()); }
  pick<X>(arr: readonly X[]): X { return arr[Math.floor(this.r() * arr.length)]; }
  chance(p: number): boolean { return this.r() < p; }

  inb(x: number, y: number): boolean { return x >= 0 && y >= 0 && x < W && y < H; }
  get(x: number, y: number): number { return this.g[y * W + x]; }
  isWater(x: number, y: number): boolean { const t = this.g[y * W + x]; return t === T.water || t === T.shallows; }

  /** set terrain on one cell and open it up (clears dense masks) */
  set(x: number, y: number, t: number, keep = K_BARE): void {
    if (!this.inb(x, y)) return; const i = y * W + x;
    this.g[i] = t; this.mask[i] = M_NONE; if (this.keep[i] < keep) this.keep[i] = keep;
  }
  rect(x0: number, y0: number, x1: number, y1: number, t: number, keep = K_BARE): void {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, t, keep);
  }
  /** noisy-edged disc. t = null keeps the ground (but swaps forest litter for `fallback`). */
  disc(cx: number, cy: number, r: number, t: number | null, o: { wob?: number; keep?: number; fallback?: number; skipWater?: boolean } = {}): void {
    const wob = o.wob ?? 0, keep = o.keep ?? K_OPEN, R = Math.ceil(r + wob + 1);
    for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
      if (!this.inb(x, y)) continue;
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) + (wob ? (fbm(x, y, 0.35, 2, 91) - 0.5) * 2 * wob : 0);
      if (d > r) continue;
      const i = y * W + x;
      if (o.skipWater && (this.g[i] === T.water || this.g[i] === T.shallows)) continue;
      if (t !== null) this.g[i] = t;
      else if (this.mask[i] !== M_NONE || this.g[i] === T.litter) this.g[i] = o.fallback ?? T.grass;
      this.mask[i] = M_NONE; if (this.keep[i] < keep) this.keep[i] = keep;
    }
  }
  /** paint a road/trail along a polyline. `verge` extra tiles around it are opened (forest/crag cleared). */
  trail(pts: Pt[], r: number, t: number, o: { verge?: number; overWater?: boolean; wob?: number; vergeTile?: number } = {}): Pt[] {
    const line = smoothLine(pts, 0.5), verge = o.verge ?? 1.2, wob = o.wob ?? 0.25, R = Math.ceil(r + verge + 1);
    for (let k = 0; k < line.length; k++) {
      const px = line[k][0], py = line[k][1];
      for (let y = Math.floor(py - R); y <= py + R; y++) for (let x = Math.floor(px - R); x <= px + R; x++) {
        if (!this.inb(x, y)) continue;
        const i = y * W + x, d = Math.hypot(x + 0.5 - px, y + 0.5 - py) + (wob ? (hash2(x, y, 7) - 0.5) * 2 * wob : 0);
        const wet = this.g[i] === T.water || this.g[i] === T.shallows;
        if (d <= r) {
          if (wet && !o.overWater) { if (this.g[i] === T.water) continue; if (this.keep[i] < K_BARE) this.keep[i] = K_BARE; continue; }
          this.g[i] = t; this.mask[i] = M_NONE; this.keep[i] = K_BARE;
        } else if (d <= r + verge) {
          if (this.mask[i] !== M_NONE) { this.mask[i] = M_NONE; if (!wet) this.g[i] = o.vergeTile ?? (this.g[i] === T.litter ? T.grass : this.g[i]); }
          if (this.keep[i] < K_OPEN) this.keep[i] = K_OPEN;
        }
      }
    }
    return line;
  }
  /** min-distance field to a dense polyline, written into `field` (only within maxR) */
  stampDist(field: Float32Array, line: Pt[], maxR: number): void {
    const R = Math.ceil(maxR);
    for (let k = 0; k < line.length; k++) {
      const px = line[k][0], py = line[k][1];
      for (let y = Math.floor(py - R); y <= py + R; y++) for (let x = Math.floor(px - R); x <= px + R; x++) {
        if (!this.inb(x, y)) continue; const i = y * W + x, d = Math.hypot(x + 0.5 - px, y + 0.5 - py);
        if (d < field[i]) field[i] = d;
      }
    }
  }

  // ---------- scenery ----------
  block(x: number, y: number, flags: number): void { if (this.inb(x, y)) { const i = y * W + x; this.solid[i] |= flags; this.keep[i] = K_BARE; this.mask[i] = M_NONE; } }
  /** raw deco at world coords (no collision) */
  deco(frame: string, x: number, y: number, o?: Partial<Deco>): Deco { const d: Deco = { frame, x, y, ...o }; this.decos.push(d); return d; }
  /** 1x1 prop centred on a tile */
  prop(frame: string, tx: number, ty: number, flags = LOW, o?: Partial<Deco>): Deco {
    if (flags) this.block(tx, ty, flags); else if (this.inb(tx, ty)) { this.keep[ty * W + tx] = K_BARE; this.mask[ty * W + tx] = M_NONE; }
    return this.deco('prop/' + frame, tx + 0.5, ty + 0.5, o);
  }
  /** multi-tile prop with footprint [x0..x0+fw) x [y0..y0+fh) */
  big(frame: string, x0: number, y0: number, fw: number, fh: number, flags = WALL, o?: Partial<Deco>): Deco {
    for (let y = y0; y < y0 + fh; y++) for (let x = x0; x < x0 + fw; x++) this.block(x, y, flags);
    const ax = DECO_ANCHOR === 'centre' ? x0 + fw / 2 : x0 + fw - 0.5, ay = DECO_ANCHOR === 'centre' ? y0 + fh / 2 : y0 + fh - 0.5;
    return this.deco('prop/' + frame, ax, ay, { fw, fh, fadeWhenBehind: true, ...o });
  }
  /** row of wall pieces along x at row y (inclusive), skipping `gaps` [from,to] ranges */
  wallX(frame: string, x0: number, x1: number, y: number, flags: number, gaps: Pt[] = [], o?: Partial<Deco>): void {
    for (let x = x0; x <= x1; x++) { if (gaps.some(gp => x >= gp[0] && x <= gp[1])) continue; this.prop(frame, x, y, flags, o); }
  }
  wallY(frame: string, x: number, y0: number, y1: number, flags: number, gaps: Pt[] = [], o?: Partial<Deco>): void {
    for (let y = y0; y <= y1; y++) { if (gaps.some(gp => y >= gp[0] && y <= gp[1])) continue; this.prop(frame, x, y, flags, o); }
  }
  /** an interactable for the sim to instantiate, centred on a tile */
  obj(type: string, tx: number, ty: number, extra: Record<string, unknown> = {}): AreaObject {
    const o: AreaObject = { type, x: tx + 0.5, y: ty + 0.5, ...extra };
    this.objects.push(o);
    if (this.inb(tx, ty) && type !== 'trigger' && type !== 'track' && type !== 'build_site') { this.keep[ty * W + tx] = K_BARE; this.mask[ty * W + tx] = M_NONE; }
    return o;
  }
  poi(id: string, name: string, x: number, y: number, region: string, desc?: string): void { this.pois.push({ id, name, x, y, region, desc }); }

  /** write final flags = terrain defaults | scenery, plus per-cell variants */
  finish(): void {
    const a = this.area;
    for (let i = 0; i < N; i++) {
      a.flags[i] = TILES[this.g[i]].flags | this.solid[i];
      a.variant[i] = Math.floor(hash2(i % W, (i / W) | 0, 3) * TILES[this.g[i]].variants);
      const e = this.elev[i]; a.elev[i] = e < 0 ? 0 : e > 255 ? 255 : Math.round(e);
    }
  }
}
