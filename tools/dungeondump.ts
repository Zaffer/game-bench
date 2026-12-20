// Dungeon preview + solvability check:  bun tools/dungeondump.ts [id ...]
// Writes tests/out/dungeon_<id>.png (6 px per tile) and prints verifyBuild() for each; exits 1 on any problem.
// Marks: terrain colour (sunk cells darker), blocked cells hatched dark, decos = grey dot, spawn zones = red ring,
// arrivals = white cross, objects = coloured square (see OBJ below, in legend order).
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePNG } from './bake/png';
import { TILES } from '../src/content/tiles';
import { SOLID_MOVE } from '../src/core/types';
import type { AreaBuild } from '../src/world/types';
import { DUNGEON_BUILDERS, buildUndertowFloor, verifyBuild } from '../src/world/dungeons/index';

const S = 6;
const TERRAIN: Record<string, number> = { void: 0x0c0a14, flagstone: 0x6a6878, mud: 0x5a4a3a, shallows: 0x3a6a8a, water: 0x1a3058, planks: 0x8a6a44, cave: 0x54506a,
  cinder: 0x443c40, gloamrot: 0x5a3a78, rock: 0x70707a, dirt: 0x6a5238 };
const OBJ: [string, number][] = [['brazier', 0xff9a2a], ['waylamp', 0xffe060], ['candles', 0xffd0a0], ['door', 0x40ff60], ['gate', 0xff40ff], ['lever', 0xc040ff],
  ['lore', 0x60e0ff], ['chest', 0xe8c040], ['chest_rare', 0xfff080], ['mob', 0xff5050], ['boss', 0xff0000], ['trigger', 0x00ffc0], ['npc', 0x4080ff],
  ['barrel_oil', 0xa05a10], ['bell', 0xd0d0ff], ['shrine_moth', 0xc0a0ff], ['crate', 0x907050]];

export function renderBuild(b: AreaBuild): Uint8Array {
  const { w, h } = b.area, W = w * S, H = h * S, px = new Uint8Array(W * H * 4);
  const set = (x: number, y: number, c: number) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 4; px[i] = c >> 16; px[i + 1] = (c >> 8) & 255; px[i + 2] = c & 255; px[i + 3] = 255; };
  const box = (x: number, y: number, r: number, c: number) => { for (let dy = -r; dy < r; dy++) for (let dx = -r; dx < r; dx++) set(Math.round(x * S) + dx, Math.round(y * S) + dy, c); };
  const dim = (c: number, f: number) => (((c >> 16) * f) << 16) | ((((c >> 8) & 255) * f) << 8) | ((c & 255) * f);
  for (let ty = 0; ty < h; ty++) for (let tx = 0; tx < w; tx++) {
    const i = ty * w + tx, name = TILES[b.area.ground[i]].name;
    let c = TERRAIN[name] ?? 0x808080;
    if (b.area.ground[i] !== 0 && b.area.elev[i] < 64) c = dim(c, 0.7);
    const solid = (b.area.flags[i] & SOLID_MOVE) !== 0 && b.area.ground[i] !== 0;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) set(tx * S + x, ty * S + y, solid && (x + y) % 3 === 0 ? 0x101018 : x === 0 || y === 0 ? dim(c, 0.9) : c);
  }
  for (const d of b.area.decos) box(d.x, d.y, 1, d.frame.includes('wall') || d.frame.includes('pillar') ? 0x303040 : 0xb0b0b0);
  for (const z of b.spawns) for (let a = 0; a < 360; a += 3) set(Math.round((z.x + Math.cos(a * Math.PI / 180) * z.r) * S), Math.round((z.y + Math.sin(a * Math.PI / 180) * z.r) * S), 0xff3030);
  for (const a of Object.values(b.arrivals ?? {})) for (let k = -3; k <= 3; k++) { set(Math.round(a.x * S) + k, Math.round(a.y * S), 0xffffff); set(Math.round(a.x * S), Math.round(a.y * S) + k, 0xffffff); }
  for (const o of b.objects) box(o.x, o.y, o.type === 'boss' ? 4 : 2, OBJ.find(e => e[0] === o.type)?.[1] ?? 0xffffff);
  return encodePNG(W, H, px);
}

if (import.meta.main) {
  const want = process.argv.slice(2);
  const builds: [string, () => AreaBuild][] = [...Object.entries(DUNGEON_BUILDERS),
    ['undertow_d1', () => buildUndertowFloor(1, 7)], ['undertow_d3', () => buildUndertowFloor(3, 7)], ['undertow_d4', () => buildUndertowFloor(4, 7)], ['undertow_d7', () => buildUndertowFloor(7, 99)]];
  mkdirSync('tests/out', { recursive: true });
  let bad = 0;
  for (const [id, fn] of builds) {
    if (want.length && !want.includes(id)) continue;
    const b = fn(), rep = verifyBuild(b);
    writeFileSync(`tests/out/dungeon_${id}.png`, renderBuild(b));
    console.log(`${rep.ok ? 'OK  ' : 'FAIL'} ${id} ${b.area.w}x${b.area.h} objects ${b.objects.length} zones ${b.spawns.length} decos ${b.area.decos.length}`);
    for (const p of rep.problems) { bad++; console.log('   ! ' + p); }
    for (const n of rep.notes) console.log('     ' + n);
  }
  if (!want.length) {
    // 40 generated floors across depths must all be solvable (buildUndertowFloor throws otherwise)
    let n = 0; for (let depth = 1; depth <= 20; depth++) for (const seed of [1, 12345]) { try { buildUndertowFloor(depth, seed); n++; } catch (e) { bad++; console.log('   ! ' + (e as Error).message); } }
    console.log(`undertow: ${n}/40 generated floors solvable`);
  }
  if (bad) process.exit(1);
}
