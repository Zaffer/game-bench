// bun run tools/mapdump.ts  ->  tests/out/vale_map.png (3 px per tile) + tests/out/vale_elev.png, plus a reachability report.
import { writeFileSync, mkdirSync } from 'node:fs';
import { encodePNG } from './bake/png';
import { buildVale, valeReport } from '../src/world/vale';
import { tileColor, decoColor } from '../src/world/mapcolors';
import { SOLID_MOVE } from '../src/core/types';

const t0 = performance.now(); buildVale(); const t1 = performance.now(); const b = buildVale(); const t2 = performance.now();
const a = b.area, S = 3, PW = a.w * S, PH = a.h * S, px = new Uint8Array(PW * PH * 4);
const dot = (x: number, y: number, c: number) => { if (x < 0 || y < 0 || x >= PW || y >= PH) return; const i = (y * PW + x) * 4; px[i] = c >> 16; px[i + 1] = (c >> 8) & 255; px[i + 2] = c & 255; px[i + 3] = 255; };
for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
  const c = tileColor(a.ground[y * a.w + x]);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) dot(x * S + i, y * S + j, c);
}
for (const d of a.decos) { const c = decoColor(d.frame); if (!c) continue; const fx = Math.floor(d.x * S), fy = Math.floor(d.y * S); dot(fx, fy, c); if (d.fw && d.fw > 1) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) dot(fx + i, fy + j, c); }
const OBJ: Record<string, number> = { waylamp: 0xffe060, lamp_post: 0xffb040, brazier: 0xff7020, chest: 0xffffff, chest_rare: 0x60ffff, cache: 0xc0c0c0, npc: 0x40ff40,
  door: 0xff00ff, boss: 0xff0000, shrine_moth: 0xc080ff, lore: 0x80a0ff, sign: 0xe0e0a0, barrel_oil: 0xff4000, barricade_spot: 0x00ffa0 };
for (const o of b.objects) { const c = OBJ[o.type]; if (!c) continue; const fx = Math.floor(o.x * S), fy = Math.floor(o.y * S); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) dot(fx + i, fy + j, c); }
for (const z of b.spawns) for (let k = 0; k < 64; k++) dot(Math.floor((z.x + Math.cos(k / 64 * 6.2832) * z.r) * S), Math.floor((z.y + Math.sin(k / 64 * 6.2832) * z.r) * S), 0xff2020);
for (const p of b.pois) for (let k = -3; k <= 3; k++) { dot(Math.floor(p.x * S) + k, Math.floor(p.y * S), 0xff40ff); dot(Math.floor(p.x * S), Math.floor(p.y * S) + k, 0xff40ff); }
mkdirSync('tests/out', { recursive: true });
writeFileSync('tests/out/vale_map.png', encodePNG(PW, PH, px));
const ev = new Uint8Array(a.w * a.h * 4);
for (let i = 0; i < a.w * a.h; i++) { const v = a.elev[i], s = a.flags[i] & SOLID_MOVE ? 0.8 : 1; ev[i * 4] = v * s; ev[i * 4 + 1] = v * s; ev[i * 4 + 2] = v; ev[i * 4 + 3] = 255; }
writeFileSync('tests/out/vale_elev.png', encodePNG(a.w, a.h, ev));
const r = valeReport(b);
const cnt: Record<string, number> = {}; for (const o of b.objects) cnt[o.type] = (cnt[o.type] ?? 0) + 1;
console.log(`build ${(t1 - t0).toFixed(0)}ms / ${(t2 - t1).toFixed(0)}ms  decos ${a.decos.length}  objects ${b.objects.length}  zones ${b.spawns.length}  pois ${b.pois.length}  reachable ${r.reachableCells}`);
console.log(JSON.stringify(cnt));
console.log('unreachable:', r.unreachable.length ? r.unreachable.join(' | ') : 'none');
console.log('lamp violations:', r.lampViolations.length ? r.lampViolations.join(' | ') : 'none');
