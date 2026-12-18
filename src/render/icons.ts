// Render baked atlas sprites to 2D canvases (item icons, card art, portraits).
import { ATLAS } from './view';
import { basePalette, variantPalettes } from '../shared/palette';

let pages: ImageData[] = [];
const cache = new Map<string, HTMLCanvasElement>();
export function setIconPages(bitmaps: ImageBitmap[]) {
  pages = bitmaps.map((b) => { const c = document.createElement('canvas'); c.width = b.width; c.height = b.height; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(b, 0, 0); return g.getImageData(0, 0, b.width, b.height); });
}
/** A canvas containing one sprite frame at 1:1 pixel scale (scale it with CSS + image-rendering: pixelated). */
export function spriteCanvas(model: string, anim = 'idle', dir = 1, frame = 0, variant = 0): HTMLCanvasElement {
  const key = `${model}|${anim}|${dir}|${frame}|${variant}`; const hit = cache.get(key); if (hit) return hit;
  const c = document.createElement('canvas'); c.width = c.height = 1;
  const m = ATLAS.models[model]; const a = m && (m.anims[anim] ?? m.anims.idle ?? m.anims[Object.keys(m.anims)[0]]);
  if (m && a && pages.length) {
    const d = m.dirs === 1 ? 0 : ((dir % m.dirs) + m.dirs) % m.dirs; const f = Math.min(a.n - 1, Math.max(0, frame)); const o = (d * a.n + f) * 7;
    const sx = a.f[o], sy = a.f[o + 1], w = a.f[o + 2], h = a.f[o + 3], pg = pages[a.f[o + 6]];
    c.width = w; c.height = h; const g = c.getContext('2d')!; const out = g.createImageData(w, h); const pal = variant ? variantPalettes() : null; const base = basePalette();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const si = ((sy + y) * pg.width + sx + x) * 4; const idx = pg.data[si]; if (!pg.data[si + 3] || !idx) continue; const di = (y * w + x) * 4;
      if (pal) { out.data[di] = pal[(variant * 256 + idx) * 4]; out.data[di + 1] = pal[(variant * 256 + idx) * 4 + 1]; out.data[di + 2] = pal[(variant * 256 + idx) * 4 + 2]; }
      else { out.data[di] = base[idx * 3]; out.data[di + 1] = base[idx * 3 + 1]; out.data[di + 2] = base[idx * 3 + 2]; }
      out.data[di + 3] = 255;
    }
    g.putImageData(out, 0, 0);
  }
  cache.set(key, c); return c;
}
/** A fresh <canvas> element showing the sprite, CSS-scaled by `scale` logical UI units. */
export function spriteEl(model: string, anim = 'idle', dir = 1, frame = 0, variant = 0, scale = 1): HTMLCanvasElement {
  const src = spriteCanvas(model, anim, dir, frame, variant); const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d')!.drawImage(src, 0, 0);
  c.style.cssText = `image-rendering:pixelated;width:calc(var(--u)*${src.width * scale});height:calc(var(--u)*${src.height * scale})`; return c;
}
