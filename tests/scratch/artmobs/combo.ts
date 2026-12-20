// bun run tests/scratch/artmobs/combo.ts <out> <set...> : key frames of several sets on one sheet
import { writeFileSync } from 'node:fs';
import { MOB_BAKERS } from '../../../art/mobs';
import { contactSheet } from '../../../tools/bake/png';
import type { Frame } from '../../../tools/bake/api';
const [out, ...sets] = process.argv.slice(2); const cells: (Frame | null)[] = []; const W = 80, H = 72, AX = 40, AY = 54, cols = 12;
for (const set of sets) {
  const r = MOB_BAKERS[set](); const by = new Map(r.frames.map(f => [f.name, f])); const g = (a: string, d: number, i: number) => by.get(`${set}/${a}/${d}/${i}`) ?? null;
  const extra = Object.keys(r.anims).filter(a => !['idle', 'walk', 'windup', 'attack', 'hit', 'die'].includes(a));
  const row1 = [g('idle', 1, 0), g('walk', 1, 1), g('walk', 1, 3), g('windup', 1, 0), g('attack', 1, 2), g('attack', 1, 3), g('hit', 1, 0), g('die', 1, 2), g('die', 1, 4), ...extra.flatMap(a => [g(a, 1, 0), g(a, 1, r.anims[a].frames - 1)])];
  const row2 = [0, 2, 3, 5, 7].map(d => g('idle', d, 0)).concat([0, 2, 3, 5, 7].map(d => g('windup', d, 0)), [0, 3].map(d => g('attack', d, 2)));
  for (const row of [row1, row2]) for (let i = 0; i < cols; i++) cells.push(row[i] ?? null);
}
const imgs = cells.map(f => { const data = new Uint8ClampedArray(W * H * 4); if (f) { const ox = AX - Math.round(f.ax), oy = AY - Math.round(f.ay); for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) { const X = ox + x, Y = oy + y; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const s = (y * f.w + x) * 4, d = (Y * W + X) * 4; data[d] = f.data[s]; data[d + 1] = f.data[s + 1]; data[d + 2] = f.data[s + 2]; data[d + 3] = f.data[s + 3]; } } return { w: W, h: H, data }; });
writeFileSync(out, contactSheet(imgs, { cols, scale: 2, pad: 0 }));
