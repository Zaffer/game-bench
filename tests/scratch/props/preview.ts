// Contact sheets for every prop:  bun tests/scratch/props/preview.ts [group ...]
// Writes tests/out/sheets/props_<group>_<n>.png (scale 3, ~20 per sheet) and props_tiling.png (rows of wall pieces).
import { PROP_GROUPS, PROP_DEFS, bakeProp } from '../../../art/props';
import { encodePNG, upscale } from '../../../tools/bake/png';
import type { Frame } from '../../../tools/bake/api';
import { writeFileSync, mkdirSync } from 'node:fs';

const want = process.argv.slice(2);
mkdirSync('tests/out/sheets', { recursive: true });
type Img = { w: number; h: number; data: Uint8ClampedArray };
function canvas(w: number, h: number, bg: number): Img {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { data[i * 4] = (bg >> 16) & 255; data[i * 4 + 1] = (bg >> 8) & 255; data[i * 4 + 2] = bg & 255; data[i * 4 + 3] = 255; }
  return { w, h, data };
}
function put(dst: Img, f: { w: number; h: number; data: Uint8ClampedArray }, ox: number, oy: number) {
  for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
    const si = (y * f.w + x) * 4; if (f.data[si + 3] < 8) continue;
    const dx = ox + x, dy = oy + y; if (dx < 0 || dy < 0 || dx >= dst.w || dy >= dst.h) continue;
    const di = (dy * dst.w + dx) * 4; dst.data[di] = f.data[si]; dst.data[di + 1] = f.data[si + 1]; dst.data[di + 2] = f.data[si + 2];
  }
}
/** shelf-pack frames (bottom-aligned per shelf) */
function sheet(frames: Frame[], maxW = 400, bg = 0x2f4a38): Img {
  const pad = 5; let x = pad, y = pad, rowH = 0; const pos: [number, number][] = []; const rows: number[] = [];
  for (const f of frames) {
    if (x + f.w + pad > maxW && x > pad) { y += rowH + pad; x = pad; rowH = 0; }
    pos.push([x, y]); rows.push(0); x += f.w + pad; rowH = Math.max(rowH, f.h);
  }
  const W = Math.max(maxW, ...frames.map(f => f.w + pad * 2)), H = y + rowH + pad, img = canvas(W, H, bg);
  // bottom-align within each shelf
  let i = 0;
  while (i < frames.length) {
    let j = i, h = 0; while (j < frames.length && pos[j][1] === pos[i][1]) { h = Math.max(h, frames[j].h); j++; }
    for (let k = i; k < j; k++) put(img, frames[k], pos[k][0], pos[k][1] + h - frames[k].h);
    i = j;
  }
  return img;
}
function save(name: string, img: Img, scale = 3) { const up = upscale(img.w, img.h, img.data, scale); writeFileSync(`tests/out/sheets/${name}.png`, encodePNG(up.w, up.h, up.data)); }

const t0 = performance.now();
const baked = new Map<string, Frame>();
const get = (id: string): Frame => { let f = baked.get(id); if (!f) { const d = PROP_DEFS.find(q => q.id === id); if (!d) throw new Error('no prop ' + id); f = bakeProp(d); baked.set(id, f); } return f; };
for (const [g, defs] of Object.entries(PROP_GROUPS)) {
  if (want.length && !want.includes(g)) continue;
  const frames = defs.map(d => get(d.id));
  for (let i = 0, n = 0; i < frames.length; i += 20, n++) {
    const chunk = frames.slice(i, i + 20);
    save(`props_${g}_${n}`, sheet(chunk));
    console.log(`props_${g}_${n}.png: ` + chunk.map(f => `${f.name.replace('prop/', '')}(${f.w}x${f.h})`).join(' '));
  }
}
// ---- tiling test: little scenes drawn back-to-front exactly like the game would ----
if (!want.length || want.includes('tiling') || want.includes('walls')) {
  const img = canvas(420, 300, 0x2f4a38);
  const scene = (ox: number, oy: number, items: [string, number, number][]) => {
    items.slice().sort((a, b) => (a[1] + a[2]) - (b[1] + b[2])).forEach(([id, x, y]) => {
      if (!PROP_DEFS.some(q => q.id === id)) return;
      const f = get(id); put(img, f, Math.round(ox + (x - y) * 16 - f.ax), Math.round(oy + (x + y) * 8 - f.ay));
    });
  };
  const row = (id: string, n: number, axis: 'x' | 'y', x0 = 0, y0 = 0): [string, number, number][] => Array.from({ length: n }, (_, i) => [id, x0 + (axis === 'x' ? i : 0), y0 + (axis === 'y' ? i : 0)] as [string, number, number]);
  scene(70, 60, [...row('prop/cliff_a', 2, 'x'), ['prop/cliff_b', 2, 0], ['prop/cliff_a', 3, 0], ['prop/cliff_corner', 4, 0], ...row('prop/cliff_b', 2, 'y', 4, 1), ['prop/cliff_a', 4, 3], ['prop/cliff_a', 3, 1], ['prop/cliff_b', 2, 1]]);
  scene(230, 40, [...row('prop/stonewall_x', 4, 'x'), ['prop/stonewall_post', 4, 0], ...row('prop/stonewall_y', 3, 'y', 4, 1)]);
  scene(330, 40, [...row('prop/palisade_x', 3, 'x'), ...row('prop/palisade_y', 3, 'y', 3, 0)]);
  scene(60, 190, [...row('prop/fence_x', 4, 'x'), ...row('prop/fence_y', 3, 'y', 4, 0)]);
  scene(200, 160, [...row('prop/hedge', 3, 'x'), ...row('prop/hedge', 2, 'y', 2, 1)]);
  scene(300, 150, [...row('prop/dungeon_wall_x', 3, 'x'), ['prop/dungeon_pillar', 3, 0], ...row('prop/dungeon_wall_y', 2, 'y', 3, 1)]);
  scene(120, 240, [...row('prop/mine_wall', 3, 'x'), ...row('prop/mine_wall', 2, 'y', 2, 1), ['prop/mine_support', 3.2, 1.6]]);
  scene(250, 250, [...row('prop/bridge_x', 3, 'x'), ...row('prop/rails_x', 3, 'x', 0, 2)]);
  scene(360, 230, [...row('prop/bridge_y', 3, 'y'), ...row('prop/rails_y', 3, 'y', 2, 0)]);
  scene(30, 270, [...row('prop/barricade_x', 2, 'x'), ...row('prop/barricade_y', 2, 'y', 3, -1)]);
  save('props_tiling', img);
}
console.log(`done in ${(performance.now() - t0 | 0)} ms`);
