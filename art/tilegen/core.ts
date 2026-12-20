// Tile painting core: the 32x16 iso diamond lattice, deterministic noise and a tiny wrapped canvas.
//
// Geometry. A ground tile frame is 32x16 with anchor (16,8). The diamond is the exact pixel-centre
// rasterisation of the 2:1 rhombus: row widths 2,6,10,...,30,30,...,10,6,2 (256 px). Translating it by
// the tile lattice (+16,+8) / (-16,+8) covers the plane with no gaps and no overlaps.
//
// Every diamond pixel has integer "iso coordinates" (A,B), each 0..31:
//   A = px + 2*py - 15   (grows along world +x: toward screen down-right)
//   B = 2*py - px + 16   (grows along world +y: toward screen down-left)
// Lines of constant A or B are clean 2:1 pixel lines, so iso-aligned shapes (boards, slabs, furrows)
// are drawn in (A,B) space. u=(A+.5)/32, v=(B+.5)/32 are the tile-local world coords.
import type { Frame } from '../../tools/bake/api';

export const TW = 32, TH = 16, AX = 16, AY = 8;
export type Rand = () => number;

export const isoA = (px: number, py: number): number => px + 2 * py - 15;
export const isoB = (px: number, py: number): number => 2 * py - px + 16;
export function inDiamond(px: number, py: number): boolean {
  const a = isoA(px, py), b = isoB(px, py);
  return a >= 0 && a < 32 && b >= 0 && b < 32;
}
/** Index into a 32x16 buffer of the lattice-equivalent pixel inside the canonical diamond. */
export function wrapIndex(px: number, py: number): number {
  const i = Math.floor(isoA(px, py) / 32), j = Math.floor(isoB(px, py) / 32);
  return (py - (i + j) * 8) * TW + (px - (i - j) * 16);
}

export function hash(x: number, y: number, s: number): number {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(s | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function hashStr(s: string): number {
  let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function rand(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0; let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const mod = (n: number, m: number): number => ((n % m) + m) % m;
const smooth = (t: number): number => t * t * (3 - 2 * t);
/** Value noise over tile coords, periodic with period 1 in u and v (fu / fv lattice cells per tile). */
export function pnoise(u: number, v: number, fu: number, fv: number, seed: number): number {
  const x = u * fu, y = v * fv, x0 = Math.floor(x), y0 = Math.floor(y);
  const sx = smooth(x - x0), sy = smooth(y - y0);
  const a = hash(mod(x0, fu), mod(y0, fv), seed), b = hash(mod(x0 + 1, fu), mod(y0, fv), seed);
  const c = hash(mod(x0, fu), mod(y0 + 1, fv), seed), d = hash(mod(x0 + 1, fu), mod(y0 + 1, fv), seed);
  return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
}
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** 4x4 ordered-dither threshold in 0..1, anchored to screen pixels (periodic over the tile lattice). */
export const bayer = (x: number, y: number): number => (B4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
/** Signed dither offset of total width `amp`. */
export const dith = (x: number, y: number, amp: number): number => (bayer(x, y) - 0.5) * amp;
// Border agreement: inside EDGE0 of a tile edge every variant uses the SHARED field, beyond EDGE1 its own.
const EDGE0 = 0.045, EDGE1 = 0.17;

/**
 * One 32x16 diamond being painted. Colours are 0xRRGGBB, -1 = transparent.
 * `shared` seeds everything that touches the tile border (identical in all variants of a terrain, and
 * periodic over the lattice), `vseed` seeds the interior. That makes any mix of variants seamless.
 */
export class Tile {
  readonly px = new Int32Array(TW * TH).fill(-1);
  private probing = false;
  private crossed = false;
  constructor(readonly shared: number, readonly vseed: number) {}

  /** Set a pixel; positions outside the diamond wrap to the lattice-equivalent pixel inside it. */
  put(x: number, y: number, c: number): void {
    if (!inDiamond(x, y)) this.crossed = true;
    if (!this.probing) this.px[wrapIndex(x, y)] = c;
  }
  get(x: number, y: number): number { return this.px[wrapIndex(x, y)]; }
  u(x: number, y: number): number { return (mod(isoA(x, y), 32) + 0.5) / 32; }
  v(x: number, y: number): number { return (mod(isoB(x, y), 32) + 0.5) / 32; }
  /** distance to the nearest tile edge in tile units (0..0.5) */
  edge(x: number, y: number): number { const u = this.u(x, y), v = this.v(x, y); return Math.min(u, 1 - u, v, 1 - v); }

  /** Shared-only periodic noise (same in every variant). */
  s(x: number, y: number, f: number, salt: number, fv = f): number {
    return pnoise(this.u(x, y), this.v(x, y), f, fv, this.shared + salt * 7919);
  }
  /** Noise that equals the shared field at the border and the variant's own field in the interior. */
  n(x: number, y: number, f: number, salt: number, fv = f): number {
    const u = this.u(x, y), v = this.v(x, y), e = Math.min(u, 1 - u, v, 1 - v);
    const sh = pnoise(u, v, f, fv, this.shared + salt * 7919);
    if (e <= EDGE0) return sh;
    const own = pnoise(u, v, f, fv, this.vseed + salt * 104729);
    if (e >= EDGE1) return own;
    const w = smooth((e - EDGE0) / (EDGE1 - EDGE0));
    return sh + (own - sh) * w;
  }
  /** Paint every diamond pixel. */
  fill(fn: (x: number, y: number, a: number, b: number) => number): void {
    for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) if (inDiamond(x, y)) this.px[y * TW + x] = fn(x, y, isoA(x, y), isoB(x, y));
  }
  /**
   * Scatter ~n small features uniformly. Each candidate is dry-run first: a feature that spills over a tile edge
   * is taken from the SHARED stream (so every variant draws the identical feature on both sides of that edge),
   * one that stays inside from the variant's own stream. Each feature gets a private rng.
   */
  scatter(n: number, salt: number, fn: (x: number, y: number, r: Rand, shared: boolean) => void): void {
    for (let pass = 0; pass < 2; pass++) {
      const sh = pass === 0;
      const r = rand(((sh ? this.shared : this.vseed) ^ Math.imul(salt + 1, 0x9e3779b1)) >>> 0);
      for (let i = 0; i < n; i++) {
        const u = r(), v = r(), sub = (r() * 4294967296) >>> 0;
        const x = Math.floor((u - v) * 16 + 16), y = Math.floor((u + v) * 8);
        this.probing = true; this.crossed = false;
        fn(x, y, rand(sub), sh);
        this.probing = false;
        if (this.crossed === sh) fn(x, y, rand(sub), sh);
      }
    }
  }
  frame(name: string): Frame { return toFrame(name, TW, TH, this.px, AX, AY); }
}

/** Pack a 0xRRGGBB / -1 buffer into an RGBA frame. */
export function toFrame(name: string, w: number, h: number, px: Int32Array | number[], ax: number, ay: number): Frame {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const c = px[i]; if (c < 0) continue;
    data[i * 4] = (c >> 16) & 255; data[i * 4 + 1] = (c >> 8) & 255; data[i * 4 + 2] = c & 255; data[i * 4 + 3] = 255;
  }
  return { name, w, h, data, ax, ay };
}
