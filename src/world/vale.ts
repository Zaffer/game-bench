// The Vale of Gloamwick — the 256x256 overworld. Fully deterministic (own seeded RNG + hashed noise), pure data.
import { SOLID_MOVE } from '../core/types';
import type { AreaBuild } from './types';
import { Gen, W, H, N, WALL } from './valegen/core';
import { paintBase, paintRivers, paintRoads, paintElevation } from './valegen/terrain';
import { buildPlaces } from './valegen/places';
import { scatter } from './valegen/scatter';

export const VALE_REGIONS: NonNullable<AreaBuild['regions']> = [
  { id: 'road', name: 'The Tallow Road', music: 'explore', ambience: 'none', danger: 1 },
  { id: 'village', name: 'Gloamwick', music: 'village', ambience: 'village', danger: 0 },
  { id: 'marsh', name: 'The Saltmarsh', music: 'explore', ambience: 'marsh', danger: 2 },
  { id: 'thornwood', name: 'The Thornwood', music: 'explore', ambience: 'forest', danger: 2 },
  { id: 'quarry', name: 'Cinder Quarry', music: 'explore', ambience: 'quarry', danger: 3 },
  { id: 'rise', name: "Keeper's Rise", music: 'explore', ambience: 'wind', danger: 4 },
  { id: 'homestead', name: 'Fallow Rise', music: 'calm', ambience: 'village', danger: 0 },
  { id: 'shore', name: 'The Shore', music: 'explore', ambience: 'wind', danger: 2 },
];
export const VALE_ENTRY = { x: 182.5, y: 168.5 };

export interface ValeReport { unreachable: string[]; lampViolations: string[]; reachableCells: number }
/** Flood fill from the road start; lists every POI / object / spawn zone that cannot be walked to, and spawn zones within
 *  14 tiles of a waylamp or lit lamp post. */
export function valeReport(b: AreaBuild): ValeReport {
  const a = b.area, seen = new Uint8Array(a.w * a.h), q = new Int32Array(a.w * a.h);
  let qh = 0, qt = 0;
  const s = (b.entry.y | 0) * a.w + (b.entry.x | 0); seen[s] = 1; q[qt++] = s;
  while (qh < qt) {
    const i = q[qh++], x = i % a.w, y = (i / a.w) | 0;
    for (let k = 0; k < 4; k++) {
      const xx = x + (k === 0 ? 1 : k === 1 ? -1 : 0), yy = y + (k === 2 ? 1 : k === 3 ? -1 : 0);
      if (xx < 0 || yy < 0 || xx >= a.w || yy >= a.h) continue; const j = yy * a.w + xx;
      if (seen[j] || (a.flags[j] & SOLID_MOVE)) continue; seen[j] = 1; q[qt++] = j;
    }
  }
  const near = (x: number, y: number, r: number): boolean => {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const xx = (x | 0) + dx, yy = (y | 0) + dy; if (xx >= 0 && yy >= 0 && xx < a.w && yy < a.h && seen[yy * a.w + xx]) return true; }
    return false;
  };
  const unreachable: string[] = [], lampViolations: string[] = [];
  for (const p of b.pois) if (p.id !== 'thornwood' && p.id !== 'saltmarsh' && !near(p.x, p.y, 1)) unreachable.push('poi:' + p.id);
  for (const o of b.objects) if (o.type !== 'build_site' && !near(o.x, o.y, 1)) unreachable.push(`${o.type}:${o.id ?? ''}@${o.x | 0},${o.y | 0}`);
  for (const z of b.spawns) {
    if (!near(z.x, z.y, 0)) unreachable.push('zone:' + z.id);
    for (const o of b.objects) if ((o.type === 'waylamp' || (o.type === 'lamp_post' && o.lit)) && Math.hypot(o.x - z.x, o.y - z.y) < 14) lampViolations.push(`${z.id}~${o.id}`);
  }
  return { unreachable, lampViolations, reachableCells: qt };
}

export function buildVale(): AreaBuild {
  const g = new Gen();
  paintBase(g); paintRivers(g); paintRoads(g); buildPlaces(g); scatter(g); paintElevation(g);
  for (let i = 0; i < N; i++) { const x = i % W, y = (i / W) | 0; if (x === 0 || y === 0 || x === W - 1 || y === H - 1) g.solid[i] |= WALL; }
  g.finish();
  const b: AreaBuild = {
    area: g.area, objects: g.objects, spawns: g.spawns, pois: g.pois, entry: { ...VALE_ENTRY },
    arrivals: { start: { ...VALE_ENTRY }, from_chapel: { x: 80.5, y: 212.5 }, from_beacon: { x: 90.5, y: 32.5 }, village: { x: 130.5, y: 133.5 },
      homestead: { x: 142.5, y: 112.5 }, kiln: { x: 62.5, y: 121.5 }, hollow: { x: 44.5, y: 115.5 } },
    regionMap: g.region, regions: VALE_REGIONS,
  };
  if ((globalThis as { GLOAMWICK_VALE_DEBUG?: boolean }).GLOAMWICK_VALE_DEBUG) {
    const r = valeReport(b); if (r.unreachable.length) throw new Error('vale: unreachable ' + r.unreachable.join(', '));
  }
  return b;
}
