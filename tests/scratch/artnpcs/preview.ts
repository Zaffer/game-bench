// Review sheet: every NPC (idle dir 1, work/signature dir 1, idle dir 5) + portraits.
import { writeFileSync } from 'node:fs';
import { source, NPC_SETS, PORTRAIT_IDS } from '../../../art/npcs';
import { contactSheet } from '../../../tools/bake/png';
const fr = new Map(source.frames().map(f => [f.name, f]));
const an = source.anims!();
const pad = (f: any) => { const w = 56, h = 60, d = new Uint8ClampedArray(w * h * 4); if (f) { const ox = 28 - Math.round(f.ax), oy = 46 - Math.round(f.ay); for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) { const X = ox + x, Y = oy + y; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; d.set(f.data.subarray((y * f.w + x) * 4, (y * f.w + x) * 4 + 4), (Y * w + X) * 4); } } return { w, h, data: d }; };
const cells: any[] = [];
for (const s of NPC_SETS) { const sig = Object.keys(an[s]).find(a => !['idle', 'walk', 'talk'].includes(a)) ?? 'talk'; cells.push(pad(fr.get(`${s}/idle/1/0`)), pad(fr.get(`${s}/${sig}/1/${Math.min(2, an[s][sig].frames - 1)}`)), pad(fr.get(`${s}/walk/7/1`) ?? fr.get(`${s}/idle/7/0`)), pad(fr.get(`${s}/idle/5/0`))); }
writeFileSync('tests/out/sheets/npcs_cast.png', contactSheet(cells, { cols: 12, scale: 3 }));
writeFileSync('tests/out/sheets/npcs_portraits.png', contactSheet(PORTRAIT_IDS.map(id => fr.get(`portrait/${id}`)!), { cols: 7, scale: 5 }));
console.log(NPC_SETS.map(s => s + ': ' + Object.entries(an[s]).map(([a, m]) => a + m.frames).join(' ')).join('\n'));
