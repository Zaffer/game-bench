// Preview + self-checks for art/tiles.ts.  Run: bun run tests/scratch/tiles/preview.ts
// Writes PNGs (scale 3) to tests/out/sheets/: per-terrain 14x14 patches, review sheets, mixed maps with fringes,
// fringe + detail contact sheets, water filmstrip. Exits non-zero if a structural check fails.
import { mkdirSync, writeFileSync } from 'node:fs';
import { source, DETAIL_NAMES } from '../../../art/tiles';
import { TILES, TILE_ID } from '../../../src/content/tiles';
import { ALL_COLORS } from '../../../art/palette';
import { encodePNG, upscale, contactSheet } from '../../../tools/bake/png';
import type { Frame } from '../../../tools/bake/api';

const OUT = 'tests/out/sheets';
mkdirSync(OUT, { recursive: true });
const t0 = performance.now();
const frames = source.frames();
const bakeMs = performance.now() - t0;
const F = new Map<string, Frame>(frames.map(f => [f.name, f]));
let failed = 0;
const fail = (msg: string): void => { failed++; console.error('FAIL ' + msg); };

// ---------------------------------------------------------------- canvas
class Canvas {
  data: Uint8ClampedArray; cover: Uint16Array;
  constructor(public w: number, public h: number, bg = 0x0d0b14) {
    this.data = new Uint8ClampedArray(w * h * 4); this.cover = new Uint16Array(w * h);
    for (let i = 0; i < w * h; i++) { this.data[i * 4] = bg >> 16; this.data[i * 4 + 1] = (bg >> 8) & 255; this.data[i * 4 + 2] = bg & 255; this.data[i * 4 + 3] = 255; }
  }
  /** draw frame with its anchor at (sx, sy) */
  blit(f: Frame, sx: number, sy: number, count = false): void {
    const ox = sx - f.ax, oy = sy - f.ay;
    for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
      const si = (y * f.w + x) * 4; if (f.data[si + 3] < 8) continue;
      const dx = ox + x, dy = oy + y; if (dx < 0 || dy < 0 || dx >= this.w || dy >= this.h) continue;
      const di = (dy * this.w + dx) * 4;
      this.data[di] = f.data[si]; this.data[di + 1] = f.data[si + 1]; this.data[di + 2] = f.data[si + 2];
      if (count) this.cover[dy * this.w + dx]++;
    }
  }
  paste(c: Canvas, ox: number, oy: number): void {
    for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
      const si = (y * c.w + x) * 4, di = ((oy + y) * this.w + ox + x) * 4;
      this.data[di] = c.data[si]; this.data[di + 1] = c.data[si + 1]; this.data[di + 2] = c.data[si + 2];
    }
  }
  save(name: string, scale = 3): void { const u = upscale(this.w, this.h, this.data, scale); writeFileSync(`${OUT}/${name}.png`, encodePNG(u.w, u.h, u.data)); }
}
function rng(seed: number): () => number { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const need = (name: string): Frame => { const f = F.get(name); if (!f) throw new Error('missing frame ' + name); return f; };

/** n x n patch of one terrain with random variants; exactly how the renderer places tiles. */
function patch(name: string, n: number, seed: number, variantOf?: (x: number, y: number) => number): Canvas {
  const c = new Canvas(n * 32, n * 16 + 2), r = rng(seed), vars = TILES[TILE_ID[name]].variants;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const v = variantOf ? variantOf(x, y) : Math.floor(r() * vars);
    c.blit(need(`tile/${name}/${v}`), (x - y) * 16 + n * 16, (x + y) * 8 + 8 + 1, true);
  }
  return c;
}

// ---------------------------------------------------------------- structural checks
const palette = new Set(ALL_COLORS);
for (const f of frames) {
  const kind = f.name.split('/')[0];
  if (kind === 'tile' || kind === 'fringe') { if (f.w !== 32 || f.h !== 16 || f.ax !== 16 || f.ay !== 8) fail(`${f.name}: bad frame ${f.w}x${f.h} @${f.ax},${f.ay}`); }
  else if (f.w > 16 || f.h > 12) fail(`${f.name}: detail too big ${f.w}x${f.h}`);
  let solid = 0;
  for (let i = 0; i < f.w * f.h; i++) {
    const a = f.data[i * 4 + 3]; if (a === 0) continue;
    if (a !== 255) fail(`${f.name}: alpha ${a}`);
    solid++;
    const c = (f.data[i * 4] << 16) | (f.data[i * 4 + 1] << 8) | f.data[i * 4 + 2];
    if (!palette.has(c)) { fail(`${f.name}: off-palette #${c.toString(16)}`); break; }
  }
  if (kind === 'tile') {
    if (solid !== 256) fail(`${f.name}: ${solid} px, want 256`);
    for (let y = 0; y < 16; y++) { let w = 0; for (let x = 0; x < 32; x++) if (f.data[(y * 32 + x) * 4 + 3]) w++; const want = y < 8 ? 2 + 4 * y : 2 + 4 * (15 - y); if (w !== want) fail(`${f.name}: row ${y} width ${w} want ${want}`); }
  }
  if (kind === 'fringe' && (solid < 12 || solid > 120)) fail(`${f.name}: fringe covers ${solid} px`);
}
for (const t of TILES) {
  for (let v = 0; v < t.variants; v++) if (!F.has(`tile/${t.name}/${v}`)) fail(`missing tile/${t.name}/${v}`);
  const wantFringe = !['void', 'water', 'shallows'].includes(t.name);
  for (let e = 0; e < 4; e++) for (let v = 0; v < 2; v++) if (F.has(`fringe/${t.name}/${e}/${v}`) !== wantFringe) fail(`fringe/${t.name}/${e}/${v} presence`);
}
for (const d of DETAIL_NAMES) if (!F.has(d)) fail('missing ' + d);
if (new Set(frames.map(f => f.name)).size !== frames.length) fail('duplicate frame names');

// gap / overlap check: a 12x12 patch must cover every interior pixel exactly once
{
  const n = 12, c = patch('grass', n, 7);
  let gaps = 0, overlaps = 0;
  // interior = pixels inside the big diamond, shrunk by a tile so the ragged rim is ignored
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
    const X = x + 0.5 - n * 16, Y = y + 0.5 - 1 - n * 8;
    if (Math.abs(X) / (n * 16 - 34) + Math.abs(Y) / (n * 8 - 17) >= 1) continue;
    const k = c.cover[y * c.w + x]; if (k === 0) gaps++; else if (k > 1) overlaps++;
  }
  let total = 0; for (let i = 0; i < c.cover.length; i++) total += c.cover[i];
  if (gaps || overlaps || total !== n * n * 256) fail(`lattice: gaps=${gaps} overlaps=${overlaps} total=${total}/${n * n * 256}`);
  else console.log(`lattice ok: 12x12 patch, 0 gaps, 0 overlaps, ${total} px`);
}
// determinism: a second independent build must be byte-identical
{
  const again = (await import('../../../art/tiles?again' as string)).source.frames() as Frame[];
  let same = again.length === frames.length;
  for (let i = 0; same && i < frames.length; i++) { const a = frames[i].data, b = again[i].data; if (a.length !== b.length) same = false; else for (let k = 0; k < a.length; k++) if (a[k] !== b[k]) { same = false; break; } }
  if (!same) fail('bake is not deterministic');
}
// seam metric: mean colour step across tile borders vs. inside tiles (random variants). ~1 = borders invisible.
function lum(d: Uint8ClampedArray, i: number): number { return 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; }
function seamRatio(name: string): number {
  const n = 14, own = new Int32Array(n * 32 * (n * 16 + 2)).fill(-1), c = new Canvas(n * 32, n * 16 + 2), r = rng(99);
  const vars = TILES[TILE_ID[name]].variants;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const f = need(`tile/${name}/${Math.floor(r() * vars)}`), ox = (x - y) * 16 + n * 16 - 16, oy = (x + y) * 8 + 1;
    c.blit(f, ox + 16, oy + 8);
    for (let py = 0; py < 16; py++) for (let px = 0; px < 32; px++) if (f.data[(py * 32 + px) * 4 + 3]) own[(oy + py) * c.w + ox + px] = y * n + x;
  }
  let sIn = 0, nIn = 0, sX = 0, nX = 0;
  for (let y = 0; y < c.h - 1; y++) for (let x = 0; x < c.w - 1; x++) {
    const o = own[y * c.w + x]; if (o < 0) continue;
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const o2 = own[(y + dy) * c.w + x + dx]; if (o2 < 0) continue;
      const d = Math.abs(lum(c.data, (y * c.w + x) * 4) - lum(c.data, ((y + dy) * c.w + x + dx) * 4));
      if (o2 === o) { sIn += d; nIn++; } else { sX += d; nX++; }
    }
  }
  return (sX / nX) / Math.max(1e-6, sIn / nIn);
}

// ---------------------------------------------------------------- (a) per-terrain patches
const names = TILES.map(t => t.name);
for (const name of names) patch(name, 14, 1000 + TILE_ID[name]).save(`tiles_patch_${name}`);
// review sheets: six 8x8 patches each
const rev = names.filter(n => n !== 'void');
for (let s = 0; s * 6 < rev.length; s++) {
  const sheet = new Canvas(2 * 256 + 6, 3 * 130 + 8);
  rev.slice(s * 6, s * 6 + 6).forEach((name, i) => sheet.paste(patch(name, 8, 50 + i + s * 6), 2 + (i % 2) * 258, 2 + Math.floor(i / 2) * 132));
  sheet.save(`tiles_review_${s}`);
  console.log(`tiles_review_${s}: ` + rev.slice(s * 6, s * 6 + 6).join(', '));
}

// ---------------------------------------------------------------- (b) mixed maps with fringes by priority
const NB: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]];   // edge 0..3 = NE, SE, SW, NW neighbour
function mixed(file: string, n: number, seed: number, terrains: string[], blobs: number, useFringe = true): void {
  const r = rng(seed), map = new Uint8Array(n * n).fill(TILE_ID[terrains[0]]);
  for (let b = 0; b < blobs; b++) {
    const id = TILE_ID[terrains[1 + (b % (terrains.length - 1))]], cx = r() * n, cy = r() * n, rad = 1.6 + r() * 3.2, sq = r() * 0.8 + 0.6;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (Math.hypot((x - cx) * sq, (y - cy) / sq) + (r() - 0.5) * 0.9 < rad) map[y * n + x] = id;
  }
  // a road straight through, so long straight borders get tested too
  if (terrains.includes('path')) for (let x = 0; x < n; x++) { map[6 * n + x] = TILE_ID.path; map[7 * n + x] = TILE_ID.path; }
  const c = new Canvas(n * 32, n * 16 + 2);
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= n || y >= n ? -1 : map[y * n + x]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const t = TILES[map[y * n + x]];
    c.blit(need(`tile/${t.name}/${Math.floor(r() * t.variants)}`), (x - y) * 16 + n * 16, (x + y) * 8 + 9);
  }
  if (useFringe) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const me = TILES[map[y * n + x]], over: { p: number; f: string }[] = [];
    for (let e = 0; e < 4; e++) {
      const o = at(x + NB[e][0], y + NB[e][1]); if (o < 0) continue;
      const t = TILES[o]; if (t.priority <= me.priority) continue;
      const fr = `fringe/${t.name}/${e}/${(x * 7 + y * 13 + e) & 1}`; if (F.has(fr)) over.push({ p: t.priority, f: fr });
    }
    over.sort((a, b) => a.p - b.p);
    for (const o of over) c.blit(need(o.f), (x - y) * 16 + n * 16, (x + y) * 8 + 9);
  }
  c.save(file);
}
mixed('tiles_mixed_0', 16, 11, ['grass', 'path', 'dirt', 'meadow', 'water', 'shallows', 'mud', 'marsh'], 13);
mixed('tiles_mixed_0_nofringe', 16, 11, ['grass', 'path', 'dirt', 'meadow', 'water', 'shallows', 'mud', 'marsh'], 13, false);
mixed('tiles_mixed_1', 16, 23, ['cobble', 'planks', 'flagstone', 'grass', 'rock', 'cave', 'cinder', 'water', 'sand'], 14);
mixed('tiles_mixed_2', 16, 37, ['moor', 'litter', 'gloamrot', 'tilled', 'sand', 'water', 'grass', 'shallows', 'rock'], 14);

// ---------------------------------------------------------------- contact sheets
writeFileSync(`${OUT}/tiles_fringes.png`, contactSheet(frames.filter(f => f.name.startsWith('fringe/')), { cols: 16, scale: 3, bg: 0x3b3c52 }));
writeFileSync(`${OUT}/tiles_details.png`, contactSheet(frames.filter(f => f.name.startsWith('detail/')), { cols: 8, scale: 6, bg: 0x33242a }));
writeFileSync(`${OUT}/tiles_all.png`, contactSheet(frames.filter(f => f.name.startsWith('tile/')), { cols: 8, scale: 3, bg: 0x2a2a2a }));
// details shown on plausible ground
{
  const c = new Canvas(8 * 32, 8 * 16 + 2), bases = ['path', 'grass', 'rock', 'shallows'];
  const r = rng(5);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) c.blit(need(`tile/${bases[(x >> 1) & 3]}/${Math.floor(r() * 4)}`), (x - y) * 16 + 128, (x + y) * 8 + 9);
  const want: Record<string, string[]> = { path: ['pebbles/0', 'puddle/0', 'ruts/0', 'ruts/1', 'leaves/0', 'puddle/1', 'pebbles/1', 'tuft/0'], grass: ['flowers/0', 'flowers/1', 'tuft/0', 'leaves/0', 'bones/0', 'pebbles/0', 'flowers/0', 'tuft/0'], rock: ['cracks/0', 'cracks/1', 'pebbles/1', 'bones/0', 'pebbles/0', 'cracks/0', 'puddle/1', 'cracks/1'], shallows: ['lily/0', 'lily/1', 'reeds/0', 'reeds/0', 'lily/0', 'lily/1', 'reeds/0', 'lily/0'] };
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x += 1) {
    if ((x + y) & 1) continue;
    const list = want[bases[(x >> 1) & 3]]; c.blit(need('detail/' + list[(y + (x & 1) * 4) % list.length]), (x - y) * 16 + 128, (x + y) * 8 + 9);
  }
  c.save('tiles_details_in_situ', 4);
}
// water filmstrip: the four frames of a 4x4 patch (all tiles in phase), water above shallows
{
  const strip = new Canvas(4 * 130, 2 * 68);
  for (const [row, name] of [[0, 'water'], [1, 'shallows']] as [number, string][]) for (let f = 0; f < 4; f++) strip.paste(patch(name, 4, 1, () => f), f * 130, row * 68);
  strip.save('tiles_water_frames', 3);
}

// ---------------------------------------------------------------- report
console.log(`frames: ${frames.length} (${frames.filter(f => f.name.startsWith('tile/')).length} tiles, ${frames.filter(f => f.name.startsWith('fringe/')).length} fringes, ${frames.filter(f => f.name.startsWith('detail/')).length} details), bake ${bakeMs.toFixed(0)} ms`);
console.log('seam ratio (border step / interior step; ~1 is seamless):');
console.log('  ' + rev.map(n => `${n} ${seamRatio(n).toFixed(2)}`).join('  '));
// in-tile contrast: share of pixels in each terrain using a ramp's two brightest tones
if (process.argv.includes('--names')) console.log(frames.map(f => f.name).join('\n'));
if (failed) { console.error(`${failed} check(s) failed`); process.exit(1); }
console.log('all checks passed');
