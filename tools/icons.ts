// Bake PWA icons from the lighthouse + player sprites (run by tools/build.ts).
import { encodePNG } from './bake/png';
import { basePalette } from '../src/shared/palette';
import { inflateSync } from 'node:zlib';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const ROOT = join(import.meta.dir, '..');
function decodePNG(buf: Uint8Array) { // RGBA8, filter 0 only (our own encoder)
  const dv = new DataView(buf.buffer, buf.byteOffset); const w = dv.getUint32(16), h = dv.getUint32(20); let o = 8; const parts: Uint8Array[] = [];
  while (o < buf.length) { const len = dv.getUint32(o); const type = String.fromCharCode(...buf.subarray(o + 4, o + 8)); if (type === 'IDAT') parts.push(buf.subarray(o + 8, o + 8 + len)); o += 12 + len; }
  const raw = inflateSync(Buffer.concat(parts)); const out = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) out.set(raw.subarray(y * (w * 4 + 1) + 1, (y + 1) * (w * 4 + 1)), y * w * 4); return { w, h, data: out };
}
export function makeIcons() {
  const out192 = join(ROOT, 'dist/icon-192.png'); const meta = JSON.parse(readFileSync(join(ROOT, 'src/gen/atlas.json'), 'utf8')); const pal = basePalette();
  const pages = new Map<number, ReturnType<typeof decodePNG>>(); const page = (i: number) => { if (!pages.has(i)) pages.set(i, decodePNG(new Uint8Array(readFileSync(join(ROOT, `dist/atlas${i}.png`))))); return pages.get(i)!; };
  const S = 64; const img = new Uint8Array(S * S * 4);
  // night sea background with a beam
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const o = (y * S + x) * 4; const beam = Math.abs((y - 14) - (x - 30) * 0.42) < 5 + (x - 30) * 0.1 && x > 30; const sea = y > 46; const c = sea ? [22, 60, 92] : beam ? [70, 74, 92] : [11, 18, 32]; if (sea && ((x + y * 3) % 7 === 0)) { c[0] = 52; c[1] = 150; c[2] = 150; } img[o] = c[0]; img[o + 1] = c[1]; img[o + 2] = c[2]; img[o + 3] = 255; }
  const blit = (model: string, anim: string, dir: number, frame: number, cx: number, by: number, crop = 999) => {
    const m = meta.models[model]; if (!m) return; const a = m.anims[anim]; const o = ((m.dirs === 1 ? 0 : dir) * a.n + frame) * 7; const [sx, sy, w, h, , , pg] = a.f.slice(o, o + 7); const P = page(pg);
    const hh = Math.min(h, crop); for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) { const si = ((sy + y) * P.w + sx + x) * 4; const idx = P.data[si]; if (!P.data[si + 3] || !idx) continue; const X = cx - (w >> 1) + x, Y = by - hh + y; if (X < 0 || Y < 0 || X >= S || Y >= S) continue; const d = (Y * S + X) * 4; img[d] = pal[idx * 3]; img[d + 1] = pal[idx * 3 + 1]; img[d + 2] = pal[idx * 3 + 2]; }
  };
  blit('lighthouse', 'idle', 0, 0, 26, 58, 62); blit('pl_gaff', 'idle', 1, 0, 46, 60);
  const scale = (n: number, pad = 0) => { const out = new Uint8Array(n * n * 4); const inner = n - pad * 2; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = (y * n + x) * 4; const ix = Math.floor(((x - pad) / inner) * S), iy = Math.floor(((y - pad) / inner) * S); if (ix < 0 || iy < 0 || ix >= S || iy >= S) { out[o] = 11; out[o + 1] = 18; out[o + 2] = 32; out[o + 3] = 255; continue; } const i = (iy * S + ix) * 4; out[o] = img[i]; out[o + 1] = img[i + 1]; out[o + 2] = img[i + 2]; out[o + 3] = 255; } return encodePNG(n, n, out); };
  writeFileSync(out192, scale(192)); writeFileSync(join(ROOT, 'dist/icon-512.png'), scale(512)); writeFileSync(join(ROOT, 'dist/icon-maskable.png'), scale(512, 64));
  void existsSync;
}
if (import.meta.main) makeIcons();
