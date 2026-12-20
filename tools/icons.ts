// Generates the PWA icons: a pixel-art lamplighter's lantern (amber flame, brass frame) with Pip the moth,
// on INK. Drawn procedurally on a 32x32 grid from art/palette.ts colours, then upscaled nearest-neighbour.
//   bun run tools/icons.ts            -> static/icons/{icon-192,icon-512,maskable-512,favicon}.png
import { mkdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { encodePNG, upscale } from './bake/png';
import { INK, RAMPS } from '../art/palette';

const N = 32;
export const ICON_FILES = ['icon-192.png', 'icon-512.png', 'maskable-512.png', 'favicon.png'] as const;

type Img = Uint8ClampedArray;
function put(img: Img, x: number, y: number, c: number): void {
  if (x < 0 || y < 0 || x >= N || y >= N) return;
  const i = (y * N + x) * 4; img[i] = (c >> 16) & 255; img[i + 1] = (c >> 8) & 255; img[i + 2] = c & 255; img[i + 3] = 255;
}
function get(img: Img, x: number, y: number): number {
  if (x < 0 || y < 0 || x >= N || y >= N) return INK;
  const i = (y * N + x) * 4; return (img[i] << 16) | (img[i + 1] << 8) | img[i + 2];
}
function rect(img: Img, x0: number, y0: number, x1: number, y1: number, c: number): void {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(img, x, y, c);
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** The 32x32 master drawing. */
export function drawLantern(): Img {
  const img = new Uint8ClampedArray(N * N * 4);
  const B = RAMPS.brass, F = RAMPS.flame, G = RAMPS.gloam, R = RAMPS.rust, BONE = RAMPS.bone, M = RAMPS.metal;
  rect(img, 0, 0, N - 1, N - 1, INK);

  // --- lamplight pushing back the gloam: banded, ordered-dithered halo centred on the flame ---
  const cx = 15.5, cy = 16.5;
  const bands = [INK, G[0], G[1], R[0], F[0]];                 // far -> near
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const d = Math.hypot((x - cx) * 0.94, (y - cy) * 0.86);
    const f = Math.max(0, Math.min(bands.length - 1, (1 - d / 18) * 5.2));   // warm core, violet rim
    const lo = Math.floor(f), t = f - lo;
    const idx = Math.min(bands.length - 1, lo + (t > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 ? 1 : 0));
    put(img, x, y, bands[idx]);
  }

  // --- carrying ring ---
  const ring: [number, number][] = [[14, 3], [15, 3], [16, 3], [17, 3], [13, 4], [18, 4], [13, 5], [18, 5], [13, 6], [18, 6]];
  for (const [x, y] of ring) put(img, x, y, x < 15 ? B[3] : B[2]);
  put(img, 14, 3, B[4]); put(img, 18, 6, B[1]);

  // --- cap (stepped roof), lit from the upper-left ---
  const cap: [number, number, number][] = [[14, 7, 17], [12, 8, 19], [10, 9, 21], [9, 10, 22]];
  for (const [x0, y, x1] of cap) for (let x = x0; x <= x1; x++) {
    const t = (x - x0) / (x1 - x0);
    put(img, x, y, t < 0.18 ? B[4] : t < 0.5 ? B[3] : t < 0.8 ? B[2] : B[1]);
  }
  for (let x = 9; x <= 22; x++) put(img, x, 10, x < 12 ? B[3] : x < 19 ? B[2] : B[1]);   // cap rim (darker underside)

  // --- glass chamber: x 11..20, y 11..22 ---
  for (let y = 11; y <= 22; y++) for (let x = 11; x <= 20; x++) {
    const d = Math.hypot(x - 15.5, (y - 17.5) * 0.8);
    put(img, x, y, d < 3.2 ? F[1] : d < 4.6 ? F[0] : R[0]);
  }
  // flame: teardrop, tip leaning a touch left
  const flame: [number, number, number, number][] = [   // y, x0, x1, tone
    [13, 15, 15, 2], [14, 15, 16, 2], [15, 14, 16, 2], [16, 14, 17, 2], [17, 13, 17, 2], [18, 13, 18, 2], [19, 13, 18, 2], [20, 14, 17, 2],
    [15, 15, 15, 3], [16, 15, 16, 3], [17, 14, 16, 3], [18, 14, 17, 3], [19, 14, 17, 3], [20, 15, 16, 3],
    [17, 15, 15, 4], [18, 15, 16, 4], [19, 15, 16, 4],
  ];
  for (const [y, x0, x1, tone] of flame) for (let x = x0; x <= x1; x++) put(img, x, y, F[tone]);
  put(img, 15, 12, F[1]);                                      // wisp above the tip
  rect(img, 15, 21, 16, 22, M[1]);                             // wick holder
  put(img, 15, 21, R[1]);
  // glass glints
  put(img, 12, 12, F[3]); put(img, 12, 13, F[2]); put(img, 19, 21, F[1]);

  // --- frame posts + cross bar ---
  for (let y = 11; y <= 22; y++) { put(img, 10, y, B[3]); put(img, 21, y, B[1]); }
  put(img, 10, 11, B[4]); put(img, 10, 12, B[4]);
  for (let y = 11; y <= 22; y++) { if (get(img, 9, y) !== INK) put(img, 9, y, get(img, 9, y)); }

  // --- base ---
  const base: [number, number, number][] = [[9, 23, 22], [8, 24, 23], [9, 25, 22], [11, 26, 20]];
  for (const [x0, y, x1] of base) for (let x = x0; x <= x1; x++) {
    const t = (x - x0) / (x1 - x0);
    const tone = y === 23 ? (t < 0.25 ? 4 : t < 0.6 ? 3 : 2) : y === 24 ? (t < 0.2 ? 3 : t < 0.7 ? 2 : 1) : y === 25 ? (t < 0.5 ? 2 : 1) : (t < 0.4 ? 1 : 0);
    put(img, x, y, B[tone]);
  }
  // warm pool of light on the ground under the lantern
  for (let x = 7; x <= 24; x++) if (((x + 1) & 1) === 0 || (x > 10 && x < 21)) put(img, x, 28, x > 11 && x < 20 ? R[1] : R[0]);
  for (let x = 10; x <= 21; x += 2) put(img, x, 29, R[0]);

  // --- selective INK outline around the brass so it reads against the glow ---
  const solid = (x: number, y: number) => {
    const c = get(img, x, y);
    return (B as readonly number[]).includes(c) && !(y >= 28);
  };
  const outline: [number, number][] = [];
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    if (solid(x, y)) continue;
    if (x >= 11 && x <= 20 && y >= 11 && y <= 22) continue;    // never outline over the glass
    if (x >= 14 && x <= 17 && y >= 4 && y <= 6) continue;      // ring interior stays glowing
    if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) outline.push([x, y]);
  }
  for (const [x, y] of outline) put(img, x, y, INK);

  // --- Pip the moth, fluttering in toward the light (upper right) ---
  const W = BONE[4], w = BONE[3], lit = F[4], body = RAMPS.wood[2];
  const moth: [number, number, number][] = [
    [23, 4, W], [24, 4, W], [28, 4, W], [29, 4, w],
    [23, 5, W], [24, 5, W], [25, 5, W], [27, 5, W], [28, 5, W], [29, 5, w],
    [24, 6, lit], [25, 6, W], [26, 6, body], [27, 6, w], [28, 6, w],
    [25, 7, lit], [26, 7, body], [27, 7, BONE[2]],
    [25, 3, BONE[2]], [27, 3, BONE[2]],                        // antennae
  ];
  for (const [x, y, c] of moth) put(img, x, y, c);
  put(img, 26, 5, body);
  // dust motes of light on its trail
  put(img, 24, 10, F[3]); put(img, 23, 12, F[2]); put(img, 5, 9, G[3]); put(img, 4, 21, G[2]); put(img, 27, 19, G[3]); put(img, 6, 14, G[2]);
  return img;
}

function centred(src: { w: number; h: number; data: Uint8ClampedArray }, size: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < size * size; i++) { out[i * 4] = (INK >> 16) & 255; out[i * 4 + 1] = (INK >> 8) & 255; out[i * 4 + 2] = INK & 255; out[i * 4 + 3] = 255; }
  const ox = (size - src.w) >> 1, oy = (size - src.h) >> 1;
  for (let y = 0; y < src.h; y++) out.set(src.data.subarray(y * src.w * 4, (y + 1) * src.w * 4), ((oy + y) * size + ox) * 4);
  return out;
}

/** Write all icon PNGs into `outDir` (default static/icons). Returns the file paths. */
export async function generateIcons(outDir = resolve(import.meta.dir, '../static/icons')): Promise<string[]> {
  mkdirSync(outDir, { recursive: true });
  const art = drawLantern();
  const files: [string, Uint8Array][] = [];
  const u6 = upscale(N, N, art, 6); files.push(['icon-192.png', encodePNG(u6.w, u6.h, u6.data)]);
  const u16 = upscale(N, N, art, 16); files.push(['icon-512.png', encodePNG(u16.w, u16.h, u16.data)]);
  // maskable: keep the whole drawing inside the central safe zone (80% circle) with INK bleed around it
  const u11 = upscale(N, N, art, 11); files.push(['maskable-512.png', encodePNG(512, 512, centred(u11, 512))]);
  const u2 = upscale(N, N, art, 2); files.push(['favicon.png', encodePNG(u2.w, u2.h, u2.data)]);
  const paths: string[] = [];
  for (const [name, bytes] of files) { const p = join(outDir, name); await Bun.write(p, bytes); paths.push(p); }
  return paths;
}

export function iconsMissing(dir = resolve(import.meta.dir, '../static/icons')): boolean {
  return ICON_FILES.some(f => !existsSync(join(dir, f)));
}

if (import.meta.main) {
  const paths = await generateIcons();
  for (const p of paths) console.log('[icons] wrote', p);
}
