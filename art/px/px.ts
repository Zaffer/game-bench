// GLOAMWICK pixel-painting toolkit (build-time only). Hard-edged RGBA canvas, palette-only colours,
// ASCII-art sprites with a ramp legend, ordered dither, 1px outlines. No anti-aliasing anywhere.
import { INK, RAMPS, type RampName } from '../palette';
import type { Frame } from '../../tools/bake/api';

export { INK, RAMPS };
export type { RampName };
/** 0xRRGGBB */
export type Rgb = number;

/** Palette lookup, tone clamped to 0..4 (0 = darkest). */
export function tone(ramp: RampName, i: number): Rgb { return RAMPS[ramp][i < 0 ? 0 : i > 4 ? 4 : i | 0]; }

// ---------- dither + deterministic randomness ----------
const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Bayer 4x4 threshold in (0,1) for a pixel. */
export function bayer(x: number, y: number): number { return (BAYER4[((y & 3) << 2) | (x & 3)] + 0.5) / 16; }
/** Ordered-dither coverage test: true where coverage `v` (0..1) beats the threshold at (x,y). */
export function dith(x: number, y: number, v: number): boolean { return v > bayer(x, y); }
/** Small seeded PRNG (mulberry32) so bakes are reproducible. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const TAU = Math.PI * 2;

// ---------- canvas ----------
export class Px {
  readonly data: Uint8ClampedArray;
  constructor(readonly w: number, readonly h: number) { this.data = new Uint8ClampedArray(w * h * 4); }

  inb(x: number, y: number): boolean { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  /** Write one pixel (ignored out of bounds). */
  set(x: number, y: number, c: Rgb, a = 255): this {
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return this;
    const i = (y * this.w + x) * 4, d = this.data;
    d[i] = (c >> 16) & 255; d[i + 1] = (c >> 8) & 255; d[i + 2] = c & 255; d[i + 3] = a;
    return this;
  }
  /** Write only where the canvas is still empty. */
  under(x: number, y: number, c: Rgb, a = 255): this { if (!this.has(x, y)) this.set(x, y, c, a); return this; }
  /** Write only where something is already painted (recolour inside a silhouette). */
  over(x: number, y: number, c: Rgb, a = 255): this { if (this.has(x, y)) this.set(x, y, c, a); return this; }
  clear(x: number, y: number): this {
    x = Math.floor(x); y = Math.floor(y);
    if (this.inb(x, y)) this.data[(y * this.w + x) * 4 + 3] = 0;
    return this;
  }
  alpha(x: number, y: number): number { x = Math.floor(x); y = Math.floor(y); return this.inb(x, y) ? this.data[(y * this.w + x) * 4 + 3] : 0; }
  has(x: number, y: number): boolean { return this.alpha(x, y) > 0; }
  /** RGB of a pixel, or -1 when empty. */
  rgb(x: number, y: number): number {
    x = Math.floor(x); y = Math.floor(y);
    if (!this.inb(x, y)) return -1;
    const i = (y * this.w + x) * 4, d = this.data;
    return d[i + 3] ? (d[i] << 16) | (d[i + 1] << 8) | d[i + 2] : -1;
  }

  // ----- shapes -----
  rect(x: number, y: number, w: number, h: number, c: Rgb, a = 255): this {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c, a);
    return this;
  }
  hline(x0: number, x1: number, y: number, c: Rgb, a = 255): this {
    if (x1 < x0) { const t = x0; x0 = x1; x1 = t; }
    for (let x = Math.round(x0); x <= Math.round(x1); x++) this.set(x, y, c, a);
    return this;
  }
  /** Bresenham line (integer endpoints are rounded). */
  line(x0: number, y0: number, x1: number, y1: number, c: Rgb, a = 255): this {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(x0, y0, c, a);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
    return this;
  }
  /** Filled ellipse. (cx,cy) in continuous pixel space (pixel centres sit at +0.5). */
  ellipse(cx: number, cy: number, rx: number, ry: number, c: Rgb, a = 255): this {
    if (rx <= 0 || ry <= 0) return this;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry;
      if (u * u + v * v <= 1) this.set(x, y, c, a);
    }
    return this;
  }
  disc(cx: number, cy: number, r: number, c: Rgb, a = 255): this { return this.ellipse(cx, cy, r, r, c, a); }
  /** Thin (8-connected, 1px) ellipse outline; `keep(x,y,angle)` can punch gaps (dashes, fades). */
  ring(cx: number, cy: number, rx: number, ry: number, c: Rgb, a = 255, keep?: (x: number, y: number, ang: number) => boolean): this {
    if (rx <= 0 || ry <= 0) return this;
    const inside = (x: number, y: number) => { const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry; return u * u + v * v <= 1; };
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      if (!inside(x, y)) continue;
      if (inside(x - 1, y) && inside(x + 1, y) && inside(x, y - 1) && inside(x, y + 1)) continue;
      if (keep && !keep(x, y, Math.atan2((y + 0.5 - cy) / ry, (x + 0.5 - cx) / rx))) continue;
      this.set(x, y, c, a);
    }
    return this;
  }
  /** Per-pixel painter: return a colour, or -1 to leave the pixel alone. */
  paint(fn: (x: number, y: number) => number, a = 255): this {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const c = fn(x, y); if (c >= 0) this.set(x, y, c, a); }
    return this;
  }
  /** Erase pixels where fn is true. */
  cut(fn: (x: number, y: number) => boolean): this {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.has(x, y) && fn(x, y)) this.clear(x, y);
    return this;
  }
  /** Replace one colour with another. */
  swap(from: Rgb, to: Rgb): this {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.rgb(x, y) === from) this.set(x, y, to, this.alpha(x, y));
    return this;
  }

  // ----- compositing / transforms -----
  /** Copy the painted pixels of `src` with its (0,0) at (dx,dy). */
  blit(src: Px, dx = 0, dy = 0): this {
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
      const a = src.alpha(x, y); if (!a) continue;
      this.set(dx + x, dy + y, src.rgb(x, y), a);
    }
    return this;
  }
  clone(): Px { const p = new Px(this.w, this.h); p.data.set(this.data); return p; }
  private map(w: number, h: number, f: (x: number, y: number) => [number, number]): Px {
    const p = new Px(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [sx, sy] = f(x, y); const a = this.alpha(sx, sy); if (a) p.set(x, y, this.rgb(sx, sy), a); }
    return p;
  }
  flipX(): Px { return this.map(this.w, this.h, (x, y) => [this.w - 1 - x, y]); }
  flipY(): Px { return this.map(this.w, this.h, (x, y) => [x, this.h - 1 - y]); }
  /** Quarter turn clockwise. */
  rot90(): Px { return this.map(this.h, this.w, (x, y) => [y, this.h - 1 - x]); }

  /** 1px outline on every empty pixel that 4-touches paint (corners stay open: the classic sprite outline). */
  outline(c: Rgb = INK, a = 255): this {
    const hit: number[] = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.has(x, y)) continue;
      if (this.has(x - 1, y) || this.has(x + 1, y) || this.has(x, y - 1) || this.has(x, y + 1)) hit.push(x, y);
    }
    for (let i = 0; i < hit.length; i += 2) this.set(hit[i], hit[i + 1], c, a);
    return this;
  }
  /** Count of painted pixels (handy for sanity checks). */
  count(): number { let n = 0; for (let i = 3; i < this.data.length; i += 4) if (this.data[i]) n++; return n; }

  frame(name: string, ax: number, ay: number, meta?: Record<string, unknown>): Frame {
    const f: Frame = { name, w: this.w, h: this.h, data: this.data, ax, ay };
    if (meta) f.meta = meta;
    return f;
  }
}

// ---------- ASCII sprites ----------
// One character per pixel. Up to six ramps per sprite; each ramp owns five characters, dark -> light:
//   ramp 1 `12345`  ramp 2 `abcde`  ramp 3 `ABCDE`  ramp 4 `pqrst`  ramp 5 `PQRST`  ramp 6 `vwxyz`
// Fixed marks: `#` INK, `*` cool glint (salt 4), `+` warm glint (flame 4), `.`/space = empty.
const SLOTS = ['12345', 'abcde', 'ABCDE', 'pqrst', 'PQRST', 'vwxyz'];
const FIXED: Record<string, Rgb> = { '#': INK, '*': RAMPS.salt[4], '+': RAMPS.flame[4] };

export function legend(ramps: string | RampName[]): Record<string, Rgb> {
  const list = (typeof ramps === 'string' ? ramps.trim().split(/\s+/).filter(Boolean) : ramps) as RampName[];
  if (list.length > SLOTS.length) throw new Error(`ascii: at most ${SLOTS.length} ramps per sprite`);
  const out: Record<string, Rgb> = { ...FIXED };
  list.forEach((name, s) => {
    const r = RAMPS[name];
    if (!r) throw new Error(`ascii: unknown ramp "${name}"`);
    for (let i = 0; i < 5; i++) out[SLOTS[s][i]] = r[i];
  });
  return out;
}
export function rowsOf(art: string): string[] {
  const rows = art.split('\n').map(r => r.replace(/\s+$/, ''));
  while (rows.length && rows[0].trim() === '') rows.shift();
  while (rows.length && rows[rows.length - 1].trim() === '') rows.pop();
  const indent = Math.min(...rows.filter(r => r.trim()).map(r => r.length - r.trimStart().length));
  return rows.map(r => r.slice(indent));
}
/** Paint ASCII art onto `dst` at (dx,dy). Unknown characters throw, so typos never bake silently. */
export function stamp(dst: Px, art: string, ramps: string | RampName[], dx = 0, dy = 0, alpha = 255): Px {
  const lg = legend(ramps), rows = rowsOf(art);
  for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[y].length; x++) {
    const ch = rows[y][x];
    if (ch === '.' || ch === ' ') continue;
    const c = lg[ch];
    if (c === undefined) throw new Error(`ascii: character "${ch}" has no colour (row ${y}, col ${x}) in\n${art}`);
    dst.set(dx + x, dy + y, c, alpha);
  }
  return dst;
}
/** New canvas from ASCII art. Size defaults to the art's bounding box. */
export function ascii(art: string, ramps: string | RampName[], w?: number, h?: number): Px {
  const rows = rowsOf(art);
  const aw = Math.max(0, ...rows.map(r => r.length));
  if ((w !== undefined && aw > w) || (h !== undefined && rows.length > h)) throw new Error(`ascii: art is ${aw}x${rows.length}, larger than ${w}x${h}\n${art}`);
  return stamp(new Px(w ?? aw, h ?? rows.length), art, ramps);
}

// ---------- small shared painters ----------
/** Soft iso ellipse: solid core, ordered-dither falloff to the rim. `core` = fraction of the radius that is solid. */
export function softEllipse(p: Px, cx: number, cy: number, rx: number, ry: number, c: Rgb, a = 255, core = 0.55, gain = 1): Px {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry, d = Math.sqrt(u * u + v * v);
    if (d > 1) continue;
    const cov = d <= core ? 1 : (1 - (d - core) / (1 - core)) * gain;
    if (cov >= 1 || dith(x, y, cov)) p.set(x, y, c, a);
  }
  return p;
}
/** Teardrop half-width profile, t = 0 (base) .. 1 (tip): rounded foot, belly at ~1/3, pointed tip. */
export function teardrop(t: number): number {
  if (t < 0 || t > 1) return 0;
  const foot = 0.62 + 0.38 * Math.sin(Math.min(1, t / 0.34) * Math.PI / 2);
  const taper = t < 0.34 ? 1 : Math.pow(1 - (t - 0.34) / 0.66, 0.85);
  return foot * taper;
}
