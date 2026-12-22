import { Rng, angOf, clamp, fbm, hash, hyp, lerp, sat, segDist, smooth, vnoise } from "../core/math";
import { STOOLS } from "./fish";

/** Terrain sample grid is 0.5 m. Heat grid is 1 m. Water level is y = 0 everywhere. */
export const HRES = 2;
export const G = { snowfield: 0, path: 1, rock: 2, mud: 4, floor: 8 } as const;

export interface Prop {
  t: string; x: number; z: number; r: number; s: number; seed: number;
  /** Collider: circle radius, or half extents of an oriented box. */
  cr?: number; bx?: number; bz?: number; y?: number; id?: string; low?: boolean;
}
export interface Hearth { id: string; name: string; x: number; z: number; r: number; lit: boolean; great?: boolean }
export interface Poi { id: string; name: string; x: number; z: number; r: number }
export interface Spawn { kind: string; x: number; z: number; n: number; r: number; squad: string; night?: boolean; when?: string; leash?: number; lvl?: number }

export class GameMap {
  hn: number; hgt: Float32Array;
  /** r path, g rock, b mud/wood floor, a grass density (bytes), at terrain resolution */
  splat: Uint8Array;
  block: Uint8Array;            // 0.5 m static walk blocking (cliff, edge)
  water: Uint8Array;            // 1 m: 1 where bed is below water level
  props: Prop[] = []; hearths: Hearth[] = []; pois: Poi[] = []; spawns: Spawn[] = [];
  start = { x: 0, z: 0 };
  indoor = false; ambientCold = 0.6;
  private buckets = new Map<number, Prop[]>();
  constructor(public id: string, public size: number, public seed: number) {
    this.hn = size * HRES + 1;
    this.hgt = new Float32Array(this.hn * this.hn);
    this.splat = new Uint8Array(this.hn * this.hn * 4);
    this.block = new Uint8Array(this.hn * this.hn);
    this.water = new Uint8Array(size * size);
  }
  /** Ground height without water surface. */
  bed(x: number, z: number) {
    const n = this.hn; const gx = clamp(x * HRES, 0, n - 1.001), gz = clamp(z * HRES, 0, n - 1.001);
    const xi = gx | 0, zi = gz | 0, xf = gx - xi, zf = gz - zi, i = zi * n + xi, h = this.hgt;
    return lerp(lerp(h[i]!, h[i + 1]!, xf), lerp(h[i + n]!, h[i + n + 1]!, xf), zf);
  }
  height(x: number, z: number) { const b = this.bed(x, z); return b < 0 && this.isWater(x, z) ? 0 : b; }
  isWater(x: number, z: number) { const xi = x | 0, zi = z | 0; return xi >= 0 && zi >= 0 && xi < this.size && zi < this.size && this.water[zi * this.size + xi] === 1; }
  blockedAt(x: number, z: number) {
    const xi = Math.round(x * HRES), zi = Math.round(z * HRES);
    return xi < 2 || zi < 2 || xi >= this.hn - 2 || zi >= this.hn - 2 || this.block[zi * this.hn + xi] === 1;
  }
  add(p: Omit<Prop, "seed" | "s" | "r"> & Partial<Prop>): Prop {
    const q = { r: 0, s: 1, seed: (hash(p.x * 97, p.z * 89, this.seed) * 1e6) | 0, ...p } as Prop;
    this.props.push(q); if (q.cr || q.bx) this.index(q); return q;
  }
  private index(p: Prop) {
    const e = Math.max(p.cr ?? 0, hyp(p.bx ?? 0, p.bz ?? 0)) * p.s + 0.1;
    for (let cz = (p.z - e) >> 2; cz <= (p.z + e) >> 2; cz++) for (let cx = (p.x - e) >> 2; cx <= (p.x + e) >> 2; cx++) {
      const k = cz * 4096 + cx; const b = this.buckets.get(k); if (b) b.push(p); else this.buckets.set(k, [p]);
    }
  }
  removeCollider(p: Prop) { for (const b of this.buckets.values()) { const i = b.indexOf(p); if (i >= 0) b.splice(i, 1); } }
  addCollider(p: Prop) { this.index(p); }
  near(x: number, z: number): readonly Prop[] { return this.buckets.get((z >> 2) * 4096 + (x >> 2)) ?? EMPTY; }
  /** Pushes a circle out of props and cliffs. Returns true if it touched something. */
  collide(o: { x: number; z: number }, r: number, ignoreLow = false): boolean {
    let hit = false;
    for (let it = 0; it < 2; it++) {
      const ps = new Set<Prop>();
      for (let dz = -1; dz <= 1; dz += 2) for (let dx = -1; dx <= 1; dx += 2) for (const p of this.near(o.x + dx * r, o.z + dz * r)) ps.add(p);
      for (const p of ps) {
        if (ignoreLow && p.low) continue;
        if (p.cr) {
          const R = p.cr * p.s + r, dx = o.x - p.x, dz = o.z - p.z, d2 = dx * dx + dz * dz;
          if (d2 < R * R) { const d = Math.sqrt(d2) || 1e-4; o.x = p.x + (dx / d) * R; o.z = p.z + (dz / d) * R; hit = true; }
        } else if (p.bx) {
          const c = Math.cos(p.r), s = Math.sin(p.r), dx = o.x - p.x, dz = o.z - p.z;
          const lx = dx * c - dz * s, lz = dx * s + dz * c, hx = p.bx * p.s, hz = p.bz! * p.s;
          const qx = clamp(lx, -hx, hx), qz = clamp(lz, -hz, hz); let ex = lx - qx, ez = lz - qz; const d2 = ex * ex + ez * ez;
          if (d2 < r * r) {
            let nx = lx, nz = lz;
            if (d2 > 1e-8) { const d = Math.sqrt(d2); nx = qx + (ex / d) * r; nz = qz + (ez / d) * r; }
            else if (hx - Math.abs(lx) < hz - Math.abs(lz)) nx = Math.sign(lx || 1) * (hx + r); else nz = Math.sign(lz || 1) * (hz + r);
            o.x = p.x + nx * c + nz * s; o.z = p.z - nx * s + nz * c; hit = true;
          }
        }
      }
      // Cliff cells: push away from blocked samples around the body.
      const n = this.hn, x0 = Math.floor((o.x - r) * HRES), x1 = Math.ceil((o.x + r) * HRES), z0 = Math.floor((o.z - r) * HRES), z1 = Math.ceil((o.z + r) * HRES);
      for (let zi = z0; zi <= z1; zi++) for (let xi = x0; xi <= x1; xi++) {
        const b = xi < 2 || zi < 2 || xi >= n - 2 || zi >= n - 2 || this.block[zi * n + xi] === 1; if (!b) continue;
        const cx = xi / HRES, cz = zi / HRES, dx = o.x - cx, dz = o.z - cz, d = hyp(dx, dz), R = r + 0.22;
        if (d < R) { const k = d > 1e-4 ? (R - d) / d : R; o.x += dx * k; o.z += dz * k; hit = true; }
      }
    }
    return hit;
  }
  /** Line of sight / projectile test against tall things. Returns hit fraction, or 1 when clear. */
  ray(ax: number, az: number, bx: number, bz: number, h = 0.8): number {
    const L = hyp(bx - ax, bz - az), n = Math.ceil(L / 0.35), y0 = this.height(ax, az) + h, y1 = this.height(bx, bz) + h;
    for (let i = 1; i < n; i++) {
      const t = i / n, x = lerp(ax, bx, t), z = lerp(az, bz, t);
      if (this.height(x, z) > lerp(y0, y1, t) + 0.3) return t;
      for (const p of this.near(x, z)) { if (p.low) continue; if (this.inside(p, x, z)) return t; }
    }
    return 1;
  }
  inside(p: Prop, x: number, z: number, pad = 0) {
    if (p.cr) return hyp(x - p.x, z - p.z) < p.cr * p.s + pad;
    const c = Math.cos(p.r), s = Math.sin(p.r), dx = x - p.x, dz = z - p.z;
    return Math.abs(dx * c - dz * s) < (p.bx ?? 0) * p.s + pad && Math.abs(dx * s + dz * c) < (p.bz ?? 0) * p.s + pad;
  }
  walkable(x: number, z: number, r = 0.35) {
    if (this.blockedAt(x, z)) return false; if (r > 0.2) { const q = r + 0.16, n = this.hn; for (let zi = Math.ceil((z - q) * HRES); zi <= (z + q) * HRES; zi++) for (let xi = Math.ceil((x - q) * HRES); xi <= (x + q) * HRES; xi++) if (this.block[zi * n + xi] === 1 && hyp(xi / HRES - x, zi / HRES - z) < q) return false; }
    for (const p of this.near(x, z)) if (this.inside(p, x, z, r)) return false;
    return true;
  }
  zoneAt(x: number, z: number): Poi | undefined { let best: Poi | undefined, bd = 1; for (const p of this.pois) { const d = hyp(x - p.x, z - p.z) / p.r; if (d < bd) { bd = d; best = p; } } return best; }
  /** A cliff you could step over is only a dark scribble on the snow: round those off, and keep the ones that mean it. */
  soften() {
    const n = this.hn, h = this.hgt, seen = new Uint8Array(n * n), steep = (i: number) => Math.max(Math.abs(h[i + 1]! - h[i - 1]!), Math.abs(h[i + n]! - h[i - n]!)) > 0.62;
    for (let z = 4; z < n - 4; z++) for (let x = 4; x < n - 4; x++) { const s = z * n + x; if (seen[s] || !steep(s)) continue; const Q = [s]; seen[s] = 1; let lo = 1e9, hi = -1e9; for (let k = 0; k < Q.length; k++) { const i = Q[k]!, X = i % n, Z = (i / n) | 0; lo = Math.min(lo, h[i]!); hi = Math.max(hi, h[i]!); if (X < 4 || Z < 4 || X > n - 5 || Z > n - 5) continue; for (const j of [i + 1, i - 1, i + n, i - n, i + n + 1, i - n - 1, i + n - 1, i - n + 1]) if (!seen[j] && steep(j)) { seen[j] = 1; Q.push(j); } }
      if (Q.length > 130 || lo < -0.1) continue; const A = new Set<number>(); for (const i of Q) for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) { const j = i + dz * n + dx; if (j > n * 2 && j < n * n - n * 2) A.add(j); } for (let k = 0; k < 14; k++) { const o: [number, number][] = []; for (const j of A) o.push([j, (h[j]! * 2 + h[j - 1]! + h[j + 1]! + h[j - n]! + h[j + n]!) / 6]); for (const [j, v] of o) h[j] = v; } }
  }
  finish() {
    const n = this.hn, h = this.hgt;
    for (let z = 0; z < this.size; z++) for (let x = 0; x < this.size; x++) this.water[z * this.size + x] = this.bed(x + 0.5, z + 0.5) < -0.12 ? 1 : 0;
    for (let z = 1; z < n - 1; z++) for (let x = 1; x < n - 1; x++) {
      const i = z * n + x, gx = Math.abs(h[i + 1]! - h[i - 1]!), gz = Math.abs(h[i + n]! - h[i - n]!); // rise over 1 m
      const under = h[i]! < -0.05 && h[i + 1]! < 0.2 && h[i - 1]! < 0.2 && h[i + n]! < 0.2 && h[i - n]! < 0.2;
      if (Math.max(gx, gz) > 1.05 && !under) this.block[i] = 1;
      if (Math.max(gx, gz) > 0.75) this.splat[i * 4 + 1] = 255;
    }
    // A bank lower than a person is something to scramble up, not a wall nobody can see.
    const seen = new Uint8Array(n * n); for (let s = 0; s < n * n; s++) { if (this.block[s] !== 1 || seen[s]) continue; const Q = [s]; seen[s] = 1; let lo = 1e9, hi = -1e9; for (let k = 0; k < Q.length; k++) { const i = Q[k]!; lo = Math.min(lo, h[i]!); hi = Math.max(hi, h[i]!); for (const j of [i + 1, i - 1, i + n, i - n, i + n + 1, i - n - 1, i + n - 1, i - n + 1]) if (this.block[j] === 1 && !seen[j]) { seen[j] = 1; Q.push(j); } } if (hi - lo < 2.6) for (const i of Q) this.block[i] = 0; }
  }
  /** Flood fill at 1 m from a point; used by tests and by spawn placement. */
  reach(sx: number, sz: number): Uint8Array {
    const S = this.size, seen = new Uint8Array(S * S), q = [(sz | 0) * S + (sx | 0)]; seen[q[0]!] = 1;
    while (q.length) { const c = q.pop()!, x = c % S, z = (c / S) | 0; for (const [dx, dz] of N4) { const nx = x + dx!, nz = z + dz!; if (nx < 1 || nz < 1 || nx >= S - 1 || nz >= S - 1) continue; const k = nz * S + nx; if (seen[k] || !this.walkable(nx + 0.5, nz + 0.5) || !this.walkable(x + 0.5 + dx! / 2, z + 0.5 + dz! / 2)) continue; seen[k] = 1; q.push(k); } }
    return seen;
  }
}
const EMPTY: Prop[] = [];
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/* ------------------------------------------------------------------ */
/* The vale                                                            */
/* ------------------------------------------------------------------ */

/** Road polylines. Terrain is smoothed under them, so they are always walkable. */
export const ROADS: { w: number; p: [number, number][] }[] = [
  { w: 2.2, p: [[128, 246], [126, 232], [134, 218], [130, 200], [122, 184], [128, 168], [128, 150]] },        // south pass to Hob
  { w: 1.8, p: [[128, 142], [146, 138], [162, 132], [178, 128], [194, 124], [206, 118]] },                      // Hob to orchard
  { w: 1.8, p: [[128, 142], [110, 140], [94, 132], [78, 126], [62, 118], [50, 112]] },                          // Hob to quarry
  { w: 1.5, p: [[122, 184], [108, 190], [96, 200], [84, 208], [70, 214]] },                                     // to marsh
  { w: 1.3, p: [[134, 218], [152, 214], [168, 206], [184, 200], [200, 202]] },                                  // to pines
  { w: 1.3, p: [[206, 118], [214, 102], [222, 84], [220, 62], [214, 44]] },                                     // orchard to north-east watch
  { w: 1.2, p: [[50, 112], [38, 96], [32, 78], [36, 58], [42, 44]] },                                           // quarry to baths
  { w: 1.3, p: [[200, 202], [212, 184], [214, 160], [206, 140], [204, 122]] },                                  // pines to orchard
  { w: 1.2, p: [[70, 214], [52, 196], [44, 172], [46, 146], [54, 118]] },                                       // marsh to quarry
  { w: 1.8, p: [[128, 142], [130, 126], [128, 112], [128, 104]] },                                              // Hob to the boathouse
];
const roadD = (x: number, z: number) => { let b = 1e9; for (const r of ROADS) for (let i = 0; i + 1 < r.p.length; i++) { const a = r.p[i]!, c = r.p[i + 1]!; const d = segDist(x, z, a[0], a[1], c[0], c[1]).d - r.w; if (d < b) b = d; } return b; };
const ell = (x: number, z: number, cx: number, cz: number, rx: number, rz: number) => hyp((x - cx) / rx, (z - cz) / rz);
export const DEN = { x: 220, z: 212, r: 11 };
export const MERE = { x: 128, z: 62, rx: 50, rz: 36 };

export function buildVale(seed = 7): GameMap {
  const m = new GameMap("vale", 256, seed), S = 256, n = m.hn, R = new Rng(seed);
  m.start = { x: 128, z: 240 };
  m.pois = [
    { id: "pass", name: "The South Pass", x: 130, z: 228, r: 30 }, { id: "hob", name: "Hob", x: 128, z: 142, r: 26 },
    { id: "mere", name: "The Mere", x: MERE.x, z: MERE.z, r: 46 }, { id: "orchard", name: "The Glass Orchard", x: 206, z: 116, r: 32 },
    { id: "seam", name: "The Deep Seam", x: 46, z: 110, r: 30 }, { id: "marsh", name: "The Drowned Bell", x: 66, z: 214, r: 34 },
    { id: "pines", name: "The Black Pines", x: 200, z: 200, r: 38 }, { id: "watch", name: "The North Watch", x: 216, z: 44, r: 26 },
    { id: "baths", name: "The Old Baths", x: 40, z: 42, r: 24 },
  ];
  const low = (x: number, z: number) => 2.4 + (fbm(x / 58, z / 58, seed, 3) - 0.5) * 7.5;
  for (let zi = 0; zi < n; zi++) for (let xi = 0; xi < n; xi++) {
    const x = xi / HRES, z = zi / HRES, i = zi * n + xi;
    let b = low(x, z);
    // Mountains at the rim.
    const e = Math.min(x, z, S - x, S - z), edge = smooth(20, 3, e + (fbm(x / 9, z / 9, 5, 3) - 0.5) * 12);
    b += edge * 13;
    // Flatten named places.
    const flat = (cx: number, cz: number, r0: number, r1: number, h: number) => { const k = smooth(r1, r0, hyp(x - cx, z - cz) + (vnoise(x / 6, z / 6, 9) - 0.5) * 4); b = lerp(b, h, k); };
    flat(128, 141, 17, 30, 1.7); flat(206, 116, 19, 34, 2.8); flat(200, 200, 11, 22, 3.2); flat(216, 44, 10, 20, 5.2); flat(40, 42, 11, 20, 4.4); flat(128, 236, 7, 15, 3.4);
    // Quarry: a bowl cut into a hill, open to the east.
    const qd = hyp(x - 44, z - 110), qo = smooth(0.2, 0.9, (x - 44) / (qd + 1)) ;
    b = lerp(b, lerp(9.5, b, qo), smooth(36, 24, qd) * smooth(12, 18, qd)); flat(46, 111, 14, 19 + qo * 8, 2.0);
    // Marsh: barely above the water, riddled with pools.
    const md = ell(x, z, 66, 214, 34, 28), mk = smooth(1.15, 0.8, md);
    b = lerp(b, 0.75 - smooth(0.5, 0.62, fbm(x / 9, z / 9, 31, 3)) * 2.4, mk);
    // The Mere.
    const ld = ell(x, z, MERE.x, MERE.z, MERE.rx, MERE.rz) + (fbm(x / 14, z / 14, 77, 3) - 0.5) * 0.16;
    b = lerp(b, 0.9, smooth(1.3, 1.08, ld)); b = lerp(b, -2.4, smooth(1.04, 0.94, ld));
    // The mill pond, in a dip east of the square.
    const pd = ell(x, z, 155.5, 145, 6.4, 4.8) + (vnoise(x / 3, z / 3, 19) - 0.5) * 0.22 + (vnoise(x / 1.9, z / 2.3, 23) - 0.45) * 0.5 * smooth(146.5, 148.6, z); if (pd < 2.4) b = lerp(b, lerp(0.35, 1.7, smooth(1.1, 2.1, pd)), smooth(2.4, 2, pd)); b = lerp(b, -1.1, smooth(1.06, 0.86, pd));
    // Nest island.
    const nd = hyp(x - 128, z - 52) + (vnoise(x / 3, z / 3, 8) - 0.5) * 2; b = lerp(b, 0.75, smooth(8.5, 5.5, nd));
    // Terraces: cliffs where the ground wants to climb, ramps where noise says so.
    const step = 1.9, t = b / step, f = Math.floor(t), fr = t - f;
    const rampy = smooth(0.52, 0.7, vnoise(x / 17, z / 17, 41));
    const w = lerp(0.035, 0.42, rampy), terr = (f + smooth(0.5 - w, 0.5 + w, fr)) * step;
    const wild = (pd < 2.5 ? 0 : 1) * smooth(0.9, 1.3, b) * (1 - mk) * smooth(1.12, 1.3, ld);
    let h = lerp(b, terr + (b - terr) * 0.12, wild);
    // Roads and squares are graded smooth.
    const rd = roadD(x, z) + (vnoise(x / 2.5, z / 2.5, 13) - 0.5) * 0.8;
    const grade = smooth(5.5, 0.6, rd); h = lerp(h, Math.max(b, mk > 0.3 || ld < 1.15 ? 0.5 : -9), grade);
    h += (fbm(x / 3.2, z / 3.2, 21, 2) - 0.5) * 0.22 * (1 - grade * 0.7);
    { const q = hyp(x - 133.6, (z - 161.4) * 0.92); if (q < 8) h = lerp(h, 1.92, smooth(7.6, 5, q)); }   // the ground Mags fights on
    if (h > -0.3 && h < 0.12) h = h > -0.05 ? 0.14 : -0.3;           // no ambiguous shoreline
    m.hgt[i] = h;
    const s = i * 4, forest = smooth(0.42, 0.6, fbm(x / 22, z / 22, 91, 3));
    m.splat[s] = sat(smooth(0.75, -1.15, roadD(x, z) + (vnoise(x / 3.5, z / 3.5, 13) - 0.5) * 0.7)) * 255;
    m.splat[s + 1] = sat(smooth(6, 9, h) * 0.6 + edge * 0.7) * 255;
    m.splat[s + 2] = sat(mk * 0.8 + smooth(1.2, 1.02, ld) * 0.4) * 255;
    m.splat[s + 3] = hyp(x - 36, (z - 38) * 1.25) < 8 ? 0 : sat((0.35 + forest * 0.6) * smooth(0, 1.6, rd) * (h > 0.1 ? 1 : 0) * lerp(0.12, 1, smooth(0.42, 0.72, vnoise(x / 6.5, z / 6.5, 55))) * smooth(DEN.r - 2, DEN.r + 3, hyp(x - DEN.x, z - DEN.z))) * 255;
  }
  // The southern rim stands between the camera and the road, so it climbs gently and is closed by a snowbank instead of a cliff.
  for (let xi = 0; xi < n; xi++) for (let zi = Math.round(214 * HRES); zi < n; zi++) { const i = zi * n + xi, k = smooth(214, 232, zi / HRES), cap = m.hgt[i - n]! + lerp(3, 0.62, k) / HRES; if (m.hgt[i]! > cap) m.hgt[i] = cap; }
  m.soften(); m.finish(); for (let xi = 0; xi < n; xi++) for (let zi = Math.round(240 * HRES); zi < n; zi++) if (zi / HRES > 245 + (vnoise(xi / 9, 3.3, 5) - 0.5) * 3) m.block[zi * n + xi] = 1;

  /* ---- structures ---- */
  const D = Math.PI / 4;
  const hearth = (id: string, name: string, x: number, z: number, r: number, great = false) => { m.hearths.push({ id, name, x, z, r, lit: great, great }); m.add({ t: great ? "greathearth" : "hearth", x, z, r: D, cr: great ? 1.7 : 0.75, id, low: !great }); };
  hearth("great", "The Great Hearth of Hob", 128, 141, 24, true);
  hearth("pass", "Pass Hearth", 125, 229, 13); hearth("orchard", "Orchard Hearth", 199, 125, 14); hearth("seam", "Pithead Hearth", 57, 117, 13);
  hearth("marsh", "Causeway Hearth", 79, 205, 13); hearth("pines", "Lodge Hearth", 200, 203, 13); hearth("watch", "Watch Hearth", 215, 47, 13);
  hearth("baths", "Bath Hearth", 42, 46, 14); hearth("shore", "Boathouse Hearth", 132, 108, 12);

  const house = (t: string, x: number, z: number, r: number, bx: number, bz: number, id?: string) => m.add({ t, x, z, r, bx, bz, id });
  house("house", 115, 133, D, 3.1, 2.4, "inn"); house("house2", 141, 132, -D, 2.6, 2.2, "smithy"); house("longhouse", 128, 126.5, 0, 4.2, 2.4, "reeve");
  house("cottage", 112, 146, -D, 2.1, 1.9); house("cottage", 145, 146, D, 2.1, 1.9); house("cottage", 118, 156, D, 2.1, 1.9); house("cottage", 139, 156.5, -D, 2.1, 1.9);
  house("cottage", 206, 104, D, 2.1, 1.9, "orrin"); house("lodge", 194, 196, D, 2.9, 2.2, "lodge"); house("boathouse", 121, 107, -D, 2.7, 2.2, "boathouse");
  house("minehead", 34, 108, D, 2.4, 1.8, "mine"); house("shed", 52, 102, -D, 1.7, 1.4); house("shed", 49, 122, D, 1.7, 1.4);
  house("belltower", 58, 216, D, 1.9, 1.9, "bell"); house("watchtower", 220, 40, D, 1.6, 1.6, "watch");
  const fence = (ax: number, az: number, bx: number, bz: number, t = "fence") => { const L = hyp(bx - ax, bz - az), k = Math.max(1, Math.round(L / 1.6)), r = Math.atan2(-(bz - az), bx - ax); for (let i = 0; i < k; i++) { const u = (i + 0.5) / k; m.add({ t, x: lerp(ax, bx, u), z: lerp(az, bz, u), r, bx: L / k / 2, bz: 0.14, low: true }); } };
  fence(104, 150, 113, 159); fence(143, 159, 152, 150); fence(100, 136, 107, 128, "palisade"); fence(149, 128, 156, 135, "palisade");
  for (const [x, z, t] of [[138.4, 149.2, "cart"], [133, 146.5, "barrels"], [120, 138.5, "barrels"], [136, 137, "woodpile"], [111, 137, "woodpile"], [131, 151, "well"], [124, 166, "sign"], [146, 135, "anvil"], [126, 234, "cart"], [130, 238, "crates"], [54, 113, "cart"], [42, 114, "crates"], [40, 105, "crates"], [48, 108, "orepile"], [38, 116, "orepile"], [43, 101, "orepile"], [202, 207, "woodpile"], [196, 206, "sled"], [126, 110, "rowboat"], [117, 104, "rowboat"], [137, 106, "rowboat"], [210, 48, "crates"]] as [number, number, string][]) m.add({ t, x, z, r: R.range(0, 6.28), cr: t === "sign" ? 0.2 : t === "orepile" ? 1.1 : 0.65, low: true });
  for (const [x, z] of [[122, 135], [134, 135], [121, 147], [135, 148], [128, 160], [128, 118], [60, 120], [200, 119], [212, 119]] as [number, number][]) m.add({ t: "lamppost", x, z, cr: 0.18, low: true });
  for (const s of STOOLS) m.add({ t: "stool", x: s.x, z: s.z, r: angOf(s.hx - s.x, s.hz - s.z), low: true, y: Math.max(0, m.bed(s.x, s.z)) } as never);
  // Things you can steer by.
  m.add({ t: "headframe", x: 31, z: 114.5, r: 0.4, bx: 2, bz: 1.6 }); m.add({ t: "spoil", x: 40, z: 97.5, r: 0, cr: 2.7 }); m.add({ t: "spoil", x: 53, z: 126.5, r: 2, cr: 2.7, s: 0.8 }); m.add({ t: "spoil", x: 63, z: 108, r: 4, cr: 2.2, s: 0.7 });
  m.add({ t: "dome", x: 36, z: 31.5, r: 0, bx: 3.6, bz: 1.2 }); m.add({ t: "oldglass", x: 215.5, z: 100, r: 1, cr: 0.8, s: 1 });
  for (const [x, z, r] of [[212, 41, 0.3], [223.5, 45, -0.3], [218, 50.5, 0.1], [210.5, 49.5, 0.5], [214, 66, 0.2]] as [number, number, number][]) m.add({ t: "banner", x, z, r, cr: 0.14, low: true }); fence(208, 38, 214, 35, "palisade"); fence(226, 40, 227, 46, "palisade"); m.add({ t: "watchtable", x: 210.6, z: 45.2, r: 0, bx: 1.95, bz: 0.5, low: true });
  for (let i = 0; i < 46; i++) { const a = R.range(0, 6.283), d = 9 + R.next() * 28, x = 200 + Math.cos(a) * d, z = 200 + Math.sin(a) * d; if (m.bed(x, z) > 0.3 && roadD(x, z) > 0.8) m.add({ t: "glowcaps", x, z, r: a, s: R.range(1, 1.7), low: true }); }
  // Orchard rows.
  for (let gz = 0; gz < 6; gz++) for (let gx = 0; gx < 8; gx++) { const x = 186 + gx * 5.6 + (gz % 2) * 2.2, z = 98 + gz * 6.4; if (hyp(x - 206, z - 114) < 7 || roadD(x, z) < 1.2 || hyp(x - 199, z - 125) < 4 || hyp(x - 206, z - 104) < 4.5 || hyp(x - 215.5, z - 100) < 6 || (z > 119 && z < 131 && Math.abs(x - 199) < 7)) continue; m.add({ t: "apple", x: x + R.range(-0.4, 0.4), z: z + R.range(-0.4, 0.4), r: R.range(0, 6.28), s: R.range(0.9, 1.15), cr: 0.32 }); }
  // Bath columns, watch stones, nest.
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; m.add({ t: i % 3 === 1 ? "columnbroken" : "column", x: 36 + Math.cos(a) * 6.5, z: 38 + Math.sin(a) * 5, cr: 0.42, r: a }); }
  for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283 + 0.3; m.add({ t: "standing", x: 128 + Math.cos(a) * 6.2, z: 52 + Math.sin(a) * 5.4, cr: 0.5, r: a, s: R.range(0.8, 1.3) }); }

  /* ---- scatter ---- */
  const clearOf = (x: number, z: number, d: number) => { for (const p of m.near(x, z)) if (m.inside(p, x, z, d)) return false; return true; };
  const inTown = (x: number, z: number) => hyp(x - 128, z - 142) < 25;
  for (let k = 0; k < 14000; k++) {
    const x = R.range(4, S - 4), z = R.range(4, S - 4), h = m.bed(x, z); if (h < 0.2 || roadD(x, z) < 1.3 || m.blockedAt(x, z)) continue;
    const md = ell(x, z, 66, 214, 34, 28), od = hyp(x - 206, z - 114), qd = hyp(x - 46, z - 111), pd = hyp(x - 200, z - 200);
    if (ell(x, z, 155.5, 145, 6.4, 4.8) < 1.7 || inTown(x, z) || od < 24 || qd < 16 || pd < 9 || hyp(x - 38, z - 42) < 11 || hyp(x - 216, z - 45) < 8 || hyp(x - 128, z - 52) < 10 || hyp(x - 126, z - 232) < 7) continue;
    let den = smooth(0.46, 0.62, fbm(x / 22, z / 22, 91, 3)) * 0.8 + 0.03; if (pd < 42) den = Math.max(den, 0.75); if (md < 1) den *= 0.12; if (ell(x, z, MERE.x, MERE.z, MERE.rx, MERE.rz) < 1.22) den *= 0.15;
    if (R.next() > den || !clearOf(x, z, 1.15)) continue;
    const dead = md < 1.1 ? 0.9 : 0.1, tr = { t: R.chance(dead) ? "deadtree" : R.chance(0.82) ? "pine" : "birch", x, z, r: R.range(0, 6.28), s: R.range(0.75, 1.35), cr: 0.34 }; if (hyp(x - DEN.x, z - DEN.z) > 12.5 && hyp(x - 133.6, (z - 165) * 0.9) > 5.4) m.add(tr);
  }
  for (let k = 0; k < 1750; k++) {
    const x = R.range(4, S - 4), z = R.range(4, S - 4), h = m.bed(x, z); if (h < 0.2 || roadD(x, z) < 0.9 || inTown(x, z) || ell(x, z, 155.5, 145, 6.4, 4.8) < 1.15 || !clearOf(x, z, 0.7)) continue;
    const q = R.next(); const md = ell(x, z, 66, 214, 34, 28);
    if (md < 1.05) { if (q < 0.75) m.add({ t: "reeds", x, z, r: R.range(0, 6.28), s: R.range(0.8, 1.3) }); continue; }
    if (hyp(x - 38, z - 40) < 12 || hyp(x - 206, z - 114) < 13 || hyp(x - 46, z - 111) < 15) continue;
    if (q < 0.2) m.add({ t: "boulder", x, z, r: R.range(0, 6.28), s: R.range(0.6, 1.5), cr: 0.62 }); else if (q < 0.42) m.add({ t: "rocks", x, z, r: R.range(0, 6.28), s: R.range(0.7, 1.4) });
    else if (q < 0.5) m.add({ t: "log", x, z, r: R.range(0, 6.28), bx: 1.1, bz: 0.3, low: true }); else if (q < 0.58) m.add({ t: "stump", x, z, r: R.range(0, 6.28), cr: 0.36, low: true }); else if (q < 0.86) m.add({ t: "bush", x, z, r: R.range(0, 6.28), s: R.range(0.7, 1.2) });
  }
  // Old Hunger's table: a clearing with a stone in it, bones, and trees that stay back.
  for (let i = m.props.length - 1; i >= 0; i--) { const p = m.props[i]!; if (hyp(p.x - DEN.x, p.z - DEN.z) < 11.5) m.removeCollider(p), m.props.splice(i, 1); }
  for (let i = 0; i < 7; i++) { const a = Math.PI + (i - 3) * 0.42; m.add({ t: "boulder", x: DEN.x + Math.sin(a) * 12.6, z: DEN.z + Math.cos(a) * 12.2, r: i * 1.7, s: 1.5 + (i % 3) * 0.35, cr: 0.62 }); }
  for (const [x, z, r] of [[-7, 5, 0.6], [8, -4, 2.2], [6.5, 7, 4.1]] as [number, number, number][]) m.add({ t: "log", x: DEN.x + x, z: DEN.z + z, r, bx: 1.1, bz: 0.3, low: true });
  /* ---- who lives where ---- */
  const sp = (kind: string, x: number, z: number, r: number, squad: string, o: Partial<Spawn> = {}) => m.spawns.push({ kind, x, z, n: 1, r, squad, ...o });
  sp("hollow", 132, 208, 0.5, "joss"); sp("nipper*3", 124, 187, 2, "road1", { leash: 18 }); sp("hollow*2+nipper*2", 137, 168, 2.5, "road2", { leash: 18 }); sp("nipper*4+hollow", 104, 208, 4, "road3", { leash: 18 });
  sp("hollow*3+nipper*2", 166, 124, 3, "eastroad", { leash: 20 }); sp("nipper*5+wolf", 180, 144, 5, "eastfield", { leash: 20 }); sp("hollow*3+picker+nipper*2", 189, 112, 3, "orch1"); sp("picker*2", 222, 108, 3, "orch2"); sp("hollow*2+picker*2+snuffer", 208, 94, 5, "orch3");
  sp("wolf*4", 178, 176, 7, "wolves1", { when: "!wolfpeace", leash: 34 }); sp("wolf*5", 176, 214, 8, "wolves2", { when: "!wolfpeace", leash: 34 }); sp("wolf*4", 222, 178, 7, "wolves3", { when: "!wolfpeace", leash: 34 });
  sp("shield+bow+ganger", 88, 128, 3, "sootroad"); sp("shield*2+bow+bomber", 64, 126, 3, "seam1", { when: "!sootpeace" }); sp("ganger+shield+bow*2", 52, 104, 3, "seam2", { when: "!sootpeace" }); sp("shield*2+bomber+bow", 38, 120, 3, "seam3", { when: "!sootpeace" });
  sp("heron*2+nipper*2", 88, 214, 6, "marsh1"); sp("nipper*4+hollow*2", 74, 200, 5, "marsh2"); sp("hollow*3+heron+snuffer", 46, 206, 5, "marsh3"); sp("heron*2+snuffer", 58, 232, 5, "marsh4");
  sp("ox+hollow*2", 160, 166, 5, "ox1", { leash: 20 }); sp("ox+nipper*3", 76, 160, 6, "ox2"); sp("ox*2", 186, 60, 7, "ox3"); sp("deer*3", 152, 192, 7, "deer1"); sp("deer*3", 96, 170, 8, "deer2"); sp("hare*3", 206, 172, 7, "hare1"); sp("hare*3", 183, 199, 5, "hare4"); sp("hare*3", 146, 158, 6, "hare2"); sp("deer*2+hare*2", 232, 140, 7, "deer3"); sp("hare*3", 106, 224, 7, "hare3");
  sp("warden+hollow*3+snuffer", 220, 74, 4, "north1", { lvl: 1 }); sp("picker*2+snuffer+hollow*2", 217, 52, 3, "watch1", { when: "!relief_done", lvl: 1 }); sp("snuffer+hollow*3", 34, 84, 4, "west1", { lvl: 1 }); sp("heron*2+picker*2", 40, 58, 5, "baths1", { lvl: 1 }); sp("wolf*4", 58, 78, 7, "west2", { when: "!wolfpeace", lvl: 1 });
  sp("hollow*4+nipper*2", 118, 98, 4, "shore1"); sp("heron*3", 106, 76, 6, "ice1", { when: "!ended" }); sp("snuffer+hollow*3+nipper*2", 152, 74, 5, "ice2", { when: "!ended" }); sp("hollow*4+picker*2", 150, 164, 4, "night1", { night: true }); sp("wolf*4", 100, 156, 6, "night2", { night: true, when: "!wolfpeace" }); sp("snuffer+hollow*4", 108, 118, 5, "night3", { night: true });
  /* Where a pack lives there is room to swing: its own clearing, thinning out towards the wood. */
  for (let i = m.props.length - 1; i >= 0; i--) { const p = m.props[i]!; if (p.t !== "pine" && p.t !== "birch" && p.t !== "deadtree") continue; let k = 0; for (const s of m.spawns) { const R = Math.min(6.5, 2.5 + s.r * 0.6), d = hyp(p.x - s.x, (p.z - s.z) * 0.85); if (d < R + 3) k = Math.max(k, d < R ? 1 : 0.55); } if (k > (p.seed % 97) / 97) { m.removeCollider(p); m.props.splice(i, 1); } }
  return m;
}
