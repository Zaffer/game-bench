// THE UNDERTOW (endgame roguelite) — generated 40x40 floors. Deterministic per (depth, seed).
//
// A floor is a chain of rooms on a 3x3 slot grid: entry -> 3..5 combat rooms -> exit stair, plus one reward room on a
// side branch (rare chest / moth shrine / ember altar). Every 4th depth is a single warden arena instead.
// Each combat room mixes at most three mob types, weighted by depth. The floor is flood-fill verified before it is returned.
import { type AreaBuild, type AreaObject, type SpawnZone } from '../types';
import { type Legend, compile, Sketch, hash2, setElev, verifyBuild, TALL, ELEV_SUNK } from './common';

export const UNDERTOW_SIZE = 40;
/** [def, first depth it appears at, weight] */
const BESTIARY: [string, number, number][] = [
  ['dimling', 1, 5], ['mourner', 1, 4], ['thornwolf', 1, 3], ['snuffer', 2, 3], ['lurker', 2, 3], ['wailer', 3, 3],
  ['poacher_blade', 3, 2], ['poacher_bow', 4, 2], ['tusker', 5, 2], ['pallbearer', 5, 3], ['husk', 6, 3],
];
/** wardens cycle through the story bosses (bossId = sprite set id) */
export const UNDERTOW_WARDENS = ['choirmaster', 'glimmerhart', 'hollow_maw', 'brannoch', 'maren'] as const;

const LEGEND: Legend = {
  '#': { ground: 'void' },
  '.': { ground: 'cave' },
  '%': { ground: 'gloamrot' },
  ',': { ground: 'cinder' },
  'P': { deco: { frame: ['prop/crystal_gloam', 'prop/rock_a', 'prop/rock_b'], solid: TALL } },
  'b': { deco: { frame: 'prop/bones', flip: true } },
  'o': { obj: { type: 'barrel_oil' } },
  'B': { obj: { type: 'brazier', id: 'undertow_brazier_#', lit: false } },
  'S': { obj: { type: 'brazier', id: 'undertow_entry_brazier', lit: true } },
  'i': { obj: { type: 'candles', lit: true } },
  '@': { arrival: 'entry' },
  '>': { obj: { type: 'door', id: 'undertow_exit', to: 'undertow', next: true, needsClear: true, label: 'Descend' } },
  '<': { obj: { type: 'door', id: 'undertow_climb', undertow: 'climb', label: 'Climb out' } },
  '$': { obj: { type: 'chest_rare', id: 'undertow_chest' } },
  'm': { obj: { type: 'shrine_moth', id: 'undertow_shrine', trick: 'random' } },
  'E': { obj: { type: 'trigger', id: 'ember_choice', triggerId: 'ember_choice', r: 1.8, once: true } },
  'T': { obj: { type: 'trigger', id: 'warden_arena', triggerId: 'warden_arena', r: 3, once: true } },
};

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const C = (s: number) => 7 + 13 * s;   // slot index 0..2 -> room centre tile

/** up to three mob types for one room, weighted by depth */
function pickMobs(depth: number, rnd: () => number): SpawnZone['mobs'] {
  const pool = BESTIARY.filter(b => b[1] <= depth).map(b => [b[0], b[2] + (depth - b[1] >= 3 ? 0 : 1)] as [string, number]);
  const types = Math.min(pool.length, depth < 2 ? 2 : 2 + (rnd() < 0.6 ? 1 : 0));
  const budget = Math.min(11, 3 + Math.round(depth * 0.7));
  const out: SpawnZone['mobs'] = [];
  for (let t = 0; t < types; t++) {
    let total = 0; for (const p of pool) total += p[1];
    let r = rnd() * total, k = 0;
    while (k < pool.length - 1 && (r -= pool[k][1]) > 0) k++;
    const [def] = pool.splice(k, 1)[0];
    const n = Math.max(1, Math.round(budget / types + (def === 'dimling' ? 1 : 0) - (def === 'pallbearer' || def === 'tusker' ? 1 : 0)));
    out.push({ def, n: [n, n + (rnd() < 0.5 ? 1 : 0)] });
  }
  return out;
}

/** random self-avoiding walk of `len` slots on the 3x3 grid (backtracking, so it always succeeds for len <= 7) */
function walk(len: number, rnd: () => number): number[] {
  const order = (a: number[]) => { for (let i = a.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const nb = (s: number) => { const x = s % 3, y = (s / 3) | 0, o: number[] = []; if (x > 0) o.push(s - 1); if (x < 2) o.push(s + 1); if (y > 0) o.push(s - 3); if (y < 2) o.push(s + 3); return o; };
  const path: number[] = [];
  const go = (s: number): boolean => {
    path.push(s);
    if (path.length === len) return true;
    for (const n of order(nb(s))) if (!path.includes(n) && go(n)) return true;
    path.pop(); return false;
  };
  for (const s of order([0, 1, 2, 3, 4, 5, 6, 7, 8])) if (go(s)) return path;
  throw new Error('[undertow] no walk');
}

/** One Undertow floor. `depth` starts at 1; the same (depth, seed) always gives the same floor. */
export function buildUndertowFloor(depth: number, seed: number): AreaBuild {
  depth = Math.max(1, depth | 0);
  const rnd = rng(hash2(seed | 0, depth, 911));
  const warden = depth % 4 === 0;
  const m = new Sketch(UNDERTOW_SIZE, UNDERTOW_SIZE);
  const spawns: SpawnZone[] = [], extra: AreaObject[] = [], sunk: [number, number, number, number][] = [];
  const danger = Math.min(5, 1 + (depth >> 1));

  if (warden) {
    m.rect(16, 32, 24, 37, '.').hall(20, 32, 20, 28, '.').disc(20, 18, 10, '.').disc(20, 18, 4, ',');
    m.hall(20, 8, 20, 5, '.').rect(16, 2, 24, 5, '.');
    m.dots('@', 20, 35).dots('S', 17, 33).dots('<', 23, 36).dots('B', 13, 11, 27, 11, 13, 25, 27, 25).dots('T', 20, 26);
    m.dots('>', 20, 2).dots('$', 17, 3).dots('E', 23, 3).dots('i', 24, 2).dots('b', 14, 18, 26, 20, 19, 10);
    const boss = UNDERTOW_WARDENS[((depth >> 2) - 1 + (hash2(seed | 0, 0, 5) % UNDERTOW_WARDENS.length)) % UNDERTOW_WARDENS.length];
    extra.push({ type: 'boss', id: 'undertow_warden', def: 'boss_' + boss, bossId: boss, warden: true, depth, x: 20.5, y: 16.5 });
  } else {
    const nCombat = 3 + Math.min(2, (rnd() * (1 + depth / 3)) | 0);
    const path = walk(nCombat + 2, rnd);
    const at = (s: number): [number, number] => [C(s % 3), C((s / 3) | 0)];
    // carve rooms + halls
    const round: boolean[] = [];
    path.forEach((s, k) => {
      const [cx, cy] = at(s), half = k === 0 || k === path.length - 1 ? 4 : 5;
      round[k] = k > 0 && k < path.length - 1 && rnd() < 0.45;
      if (round[k]) m.disc(cx, cy, 5.3, '.'); else m.rect(cx - half, cy - half, cx + half, cy + half, '.');
      if (k > 0) { const [px, py] = at(path[k - 1]); m.hall(px, py, cx, cy, '.'); }
    });
    // reward room on a side branch
    const free = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter(s => !path.includes(s));
    const adj = (a: number, b: number) => Math.abs((a % 3) - (b % 3)) + Math.abs(((a / 3) | 0) - ((b / 3) | 0)) === 1;
    let rs = -1, from = -1;
    for (let k = path.length - 2; k >= 0 && rs < 0; k--) for (const f of free) if (adj(f, path[k])) { rs = f; from = path[k]; break; }
    if (rs >= 0) {
      const [cx, cy] = at(rs), [px, py] = at(from);
      m.rect(cx - 3, cy - 3, cx + 3, cy + 3, ',').hall(px, py, cx, cy, '.');
      const roll = rnd();
      m.dots(roll < 0.4 ? '$' : roll < 0.7 ? 'm' : 'E', cx, cy).dots('i', cx - 3, cy - 3, cx + 3, cy - 3, cx - 3, cy + 3, cx + 3, cy + 3);
    }
    // dress the rooms
    const sinkAt = 1 + ((rnd() * nCombat) | 0);
    path.forEach((s, k) => {
      const [cx, cy] = at(s);
      if (k === 0) { m.dots('@', cx, cy).dots('S', cx - 3, cy - 3).dots('<', cx + 3, cy - 3); return; }
      if (k === path.length - 1) { m.dots('>', cx, cy).dots('i', cx - 3, cy - 3, cx + 3, cy - 3); if (rs < 0) m.dots('$', cx + 3, cy + 3); return; }
      const mobs = pickMobs(depth, rnd);
      spawns.push({ id: `undertow_room_${k}`, x: cx + 0.5, y: cy + 0.5, r: 4, danger, kind: rnd() < 0.3 ? 'ambush' : 'guard', mobs, respawn: 0, cap: mobs.reduce((n, q) => n + q.n[1], 0) });
      if (rnd() < 0.5) m.disc(cx + ((rnd() * 5) | 0) - 2, cy + ((rnd() * 5) | 0) - 2, 1.5, '%');   // rot first: objects paint over it
      // cover + brazier sit in the corners, barrels on the rim: the middle of the room stays open for dodging
      const d = round[k] ? 3 : 4, lit = (rnd() * 4) | 0;
      [[-d, -d], [d, d], [-d, d], [d, -d]].forEach(([dx, dy], c) => { if (c === lit) m.dots('B', cx + dx, cy + dy); else if (rnd() < 0.5) m.dots('P', cx + dx, cy + dy); });
      const spots = [[-2, -4], [2, 4], [-4, 2], [4, -2], [2, -4], [-2, 4]];
      for (let n = (rnd() * 3) | 0; n > 0; n--) { const [dx, dy] = spots.splice((rnd() * spots.length) | 0, 1)[0]; m.dots('o', cx + dx, cy + dy); }
      if (k === sinkAt) sunk.push([cx - 5, cy - 5, cx + 5, cy + 5]);
    });
  }

  const b = compile(m.rows(), LEGEND, {
    id: 'undertow', name: `The Undertow — Depth ${depth}`, ambient: 0x2a2640, music: warden ? 'boss' : 'undertow', floor: 'cave', walls: 'mine',
  });
  for (const r of sunk) setElev(b.area, r[0], r[1], r[2], r[3], ELEV_SUNK);
  b.spawns.push(...spawns); b.objects.push(...extra);
  const rep = verifyBuild(b);
  if (!rep.ok) throw new Error(`[undertow] depth ${depth} seed ${seed} is not solvable: ${rep.problems.join('; ')}`);
  return b;
}
