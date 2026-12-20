// bun run tests/scratch/artmobs/sheet.ts [set ...] -> .cache/bake-artmobs/<set>.png (rows = anims dir 1, then a dirs row)
import { writeFileSync } from 'node:fs';
import { MOB_BAKERS, MOB_SETS } from '../../../art/mobs';
import { contactSheet } from '../../../tools/bake/png';
import type { Frame } from '../../../tools/bake/api';
const sets = process.argv.slice(2).length ? process.argv.slice(2) : MOB_SETS;
for (const set of sets) {
  const t = performance.now(); const r = MOB_BAKERS[set](); const by = new Map(r.frames.map(f => [f.name, f]));
  const names = Object.keys(r.anims), cols = 8; const cells: (Frame | null)[] = [];
  for (const a of names) for (let i = 0; i < cols; i++) cells.push(i < r.anims[a].frames ? by.get(`${set}/${a}/1/${i}`) ?? null : null);
  for (const a of ['idle', 'windup']) for (let d = 0; d < 8; d++) cells.push(by.get(`${set}/${a}/${d}/0`) ?? null);
  let l = 1, rr = 1, tp = 1, b = 1; let maxw = 0, maxh = 0;
  for (const f of r.frames) { l = Math.max(l, Math.ceil(f.ax)); rr = Math.max(rr, f.w - Math.floor(f.ax)); tp = Math.max(tp, Math.ceil(f.ay)); b = Math.max(b, f.h - Math.floor(f.ay)); maxw = Math.max(maxw, f.w); maxh = Math.max(maxh, f.h); }
  const w = l + rr, h = tp + b;
  const imgs = cells.map(f => { const data = new Uint8ClampedArray(w * h * 4); if (f) { const ox = l - Math.round(f.ax), oy = tp - Math.round(f.ay); for (let y = 0; y < f.h; y++) data.set(f.data.subarray(y * f.w * 4, (y + 1) * f.w * 4), ((oy + y) * w + ox) * 4); } return { w, h, data }; });
  writeFileSync(`.cache/bake-artmobs/${set}.png`, contactSheet(imgs, { cols, scale: 2 }));
  console.log(set, r.frames.length, 'frames', `max ${maxw}x${maxh}`, `cell ${w}x${h}`, Math.round(performance.now() - t) + 'ms', names.map(a => `${a}(${r.anims[a].frames})`).join(' '));
}
