import { buildVale } from '../../../src/world/vale';
import { DUNGEON_BUILDERS, buildUndertowFloor } from '../../../src/world/dungeons/index';
const bs = { vale: buildVale(), chapel: DUNGEON_BUILDERS.chapel(), beacon: DUNGEON_BUILDERS.beacon(), u1: buildUndertowFloor(1, 5), u4: buildUndertowFloor(4, 5) };
for (const [k, b] of Object.entries(bs)) {
  const t: Record<string, { n: number; keys: Set<string>; ex: any }> = {};
  for (const o of b.objects) { const r = (t[o.type] ||= { n: 0, keys: new Set(), ex: o }); r.n++; for (const q in o) r.keys.add(q); }
  console.log('==', k, b.area.w, b.area.h, 'entry', b.entry, 'arr', JSON.stringify(b.arrivals), 'regions', b.regions?.map(r => r.id + ':' + r.music + ':' + r.ambience).join(','), 'amb', b.area.ambient, b.area.music, 'zones', b.spawns.length);
  for (const [ty, r] of Object.entries(t)) console.log(' ', ty, r.n, [...r.keys].join(','), JSON.stringify(r.ex).slice(0, 200));
}
const v = bs.vale;
console.log(v.objects.filter(o => o.type === 'npc' || o.type === 'boss' || o.type === 'door' || o.type === 'gate' || o.type === 'lever' || o.type === 'kiln' || o.type === 'critter' || o.type==='marker').map(o => JSON.stringify(o)).join('\n'));
console.log(JSON.stringify(v.spawns.slice(0, 3)));
console.log([...new Set(v.spawns.flatMap(z => z.mobs.map(m => m.def)))].join(','));
