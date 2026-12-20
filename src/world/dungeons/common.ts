// Dungeon authoring kit: compiles a readable ASCII grid + a legend into an AreaBuild (pure data, deterministic).
//
// HOW TO TWEAK A DUNGEON
//   * Each dungeon file holds one MAP (array of strings, one char per tile; row = y, column = x) and one LEGEND.
//   * World +x runs screen down-right, +y screen down-left: the TOP-LEFT of the ASCII is the far (north) corner on screen.
//   * A glyph without `ground` (objects, mobs, markers) inherits the floor of its neighbours, so you can drop
//     a brazier on mud or flagstone with the same letter.
//   * Walls are never drawn by hand: every `#` (void) cell that has floor in FRONT of it (at +x / +y) gets a wall
//     piece automatically; pure front walls stay undrawn (cut-away view) but are just as solid.
//   * compile() throws with the row number if a row has the wrong width or an unknown glyph.
import { type Area, type Deco, SOLID_MOVE, SOLID_SIGHT, SOLID_SHOT, T_INDOOR } from '../../core/types';
import { TILES, TILE_ID } from '../../content/tiles';
import { type AreaBuild, type AreaObject, type SpawnZone, type Poi, makeArea } from '../types';

/** tall blockers: walls, pillars, trees */
export const TALL = SOLID_MOVE | SOLID_SIGHT | SOLID_SHOT;
/** waist-high blockers: pews, coffins, carts — you can see and shoot over them */
export const LOW = SOLID_MOVE;
/** elevation that is "always fogged unless lit" */
export const ELEV_SUNK = 6;
export const ELEV_LOW = 40;
export const ELEV_FLOOR = 128;

export type ObjSpec = { type: string; id?: string; lit?: boolean; [k: string]: unknown };
export interface DecoSpec {
  /** one frame, or several picked per-tile by a stable hash */
  frame: string | string[];
  solid?: number; fw?: number; fh?: number;
  sway?: boolean; fade?: boolean; tint?: number; z?: number;
  /** mirror some instances (stable per tile) for variety */
  flip?: boolean;
}
export interface Glyph {
  /** terrain name from content/tiles.ts; omitted = inherit from neighbours */
  ground?: string;
  elev?: number;
  /** extra collision flags for this cell (e.g. an invisible blocker) */
  solid?: number;
  deco?: string | DecoSpec;
  /** object(s) the sim instantiates here. '#' inside an id becomes a running number (row-major, from 1). */
  obj?: ObjSpec | ObjSpec[];
  /** spawn zone centred on this tile */
  zone?: Omit<SpawnZone, 'x' | 'y'>;
  /** named arrival point(s) on this tile */
  arrival?: string | string[];
  poi?: { id: string; name: string; desc?: string };
  /** adjacent run of this glyph = ONE object placed at the run's centre (with `w` = run length) */
  span?: boolean;
  /** an open drop (stairwell, shaft): void ground you cannot walk on but CAN see and shoot across; never dressed as wall */
  pit?: boolean;
}
export type Legend = Record<string, Glyph>;
export interface RegionSpec { id: string; name: string; music?: string; ambience?: string; danger: number; rects?: [number, number, number, number][] }
export interface CompileOpts {
  id: string; name: string; outdoor?: boolean;
  ambient?: number | null; music?: string;
  /** fallback floor terrain for glyphs that cannot inherit */
  floor: string;
  walls: 'dungeon' | 'mine' | 'none';
  /** also draw walls that stand in front of floor (they hide it; default false = cut-away) */
  frontWalls?: boolean;
  /** first entry is the default region; later entries claim their rects (x0,y0,x1,y1 inclusive) */
  regions?: RegionSpec[];
  /** name of the arrival used as AreaBuild.entry (default 'entry') */
  entry?: string;
}

/** stable 2D hash -> 0..2^32-1 */
export function hash2(x: number, y: number, salt = 0): number {
  let h = (Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(salt | 0, 0x9e3779b1)) >>> 0;
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297a2d39) >>> 0; h ^= h >>> 15;
  return h >>> 0;
}

function tileId(name: string): number {
  const id = TILE_ID[name];
  if (id === undefined) throw new Error(`[dungeons] unknown terrain '${name}'`);
  return id;
}

/** Set ground + default flags + variant for one cell (keeps T_INDOOR). */
export function setGround(area: Area, x: number, y: number, terrain: string | number, elev?: number): void {
  if (x < 0 || y < 0 || x >= area.w || y >= area.h) return;
  const id = typeof terrain === 'number' ? terrain : tileId(terrain);
  const i = y * area.w + x, def = TILES[id];
  area.ground[i] = id;
  area.variant[i] = hash2(x, y, 7) % Math.max(1, def.variants);
  area.flags[i] = def.flags | (area.outdoor || id === 0 ? 0 : T_INDOOR);
  if (elev !== undefined) area.elev[i] = elev;
}
/** floor of any kind (pits count: a wall never needs to face away from a drop, but floor beside a pit is not walled either) */
export function isOpen(area: Area, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= area.w || y >= area.h) return false;
  const i = y * area.w + x;
  return area.ground[i] !== 0 || (area.flags[i] & SOLID_SIGHT) === 0;
}
/** Sink a rectangle (inclusive) so the Gloam pools there. */
export function setElev(area: Area, x0: number, y0: number, x1: number, y1: number, elev: number): void {
  for (let y = Math.max(0, y0); y <= Math.min(area.h - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(area.w - 1, x1); x++) if (area.ground[y * area.w + x] !== 0) area.elev[y * area.w + x] = elev;
}

const WALL_FRAMES = {
  dungeon: { x: 'prop/dungeon_wall_x', y: 'prop/dungeon_wall_y', corner: 'prop/dungeon_pillar' },
  mine: { x: 'prop/mine_wall', y: 'prop/mine_wall', corner: 'prop/mine_wall' },
};
/** Dress void cells that border floor with wall pieces. Back walls always; front walls only if asked (they fade). */
export function autoWalls(area: Area, style: 'dungeon' | 'mine', frontWalls = false, skip?: Uint8Array): void {
  const F = WALL_FRAMES[style], w = area.w, h = area.h;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (area.ground[y * w + x] !== 0 || !(area.flags[y * w + x] & SOLID_SIGHT)) continue;
    if (skip && skip[y * w + x]) continue;
    const s = isOpen(area, x, y + 1), e = isOpen(area, x + 1, y), se = isOpen(area, x + 1, y + 1);
    const n = isOpen(area, x, y - 1), wv = isOpen(area, x - 1, y), nw = isOpen(area, x - 1, y - 1);
    const ne = isOpen(area, x + 1, y - 1), sw = isOpen(area, x - 1, y + 1);
    const back = s || e || se, front = n || wv || nw;
    if (!back && !front && !ne && !sw) continue;
    if (!back && !frontWalls) continue;
    let frame: string;
    if (back) frame = s && !e ? F.x : e && !s ? F.y : F.corner;
    else frame = n && !wv ? F.x : wv && !n ? F.y : F.corner;
    const d: Deco = { frame, x: x + 0.5, y: y + 0.5 };
    if (front || !back) d.fadeWhenBehind = true;
    area.decos.push(d);
  }
}

/** Compile an ASCII map. Deterministic: same input -> identical AreaBuild. */
export function compile(rows: readonly string[], legend: Legend, o: CompileOpts): AreaBuild {
  const h = rows.length, w = rows[0].length;
  for (let y = 0; y < h; y++) if (rows[y].length !== w) throw new Error(`[dungeons] ${o.id}: row ${y} is ${rows[y].length} wide, expected ${w}`);
  const area = makeArea(o.id, o.name, w, h, !!o.outdoor);
  if (o.ambient !== undefined) area.ambient = o.ambient;
  if (o.music) area.music = o.music;
  const objects: AreaObject[] = [], spawns: SpawnZone[] = [], pois: Poi[] = [];
  const arrivals: Record<string, { x: number; y: number }> = {};
  const glyphAt = (x: number, y: number): Glyph | null => (x < 0 || y < 0 || x >= w || y >= h ? null : legend[rows[y][x]] ?? null);

  // pass 1: explicit terrain
  const pending: number[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const g = legend[rows[y][x]];
    if (!g) throw new Error(`[dungeons] ${o.id}: unknown glyph '${rows[y][x]}' at ${x},${y}`);
    if (g.pit) { setGround(area, x, y, 'void', g.elev ?? 0); area.flags[y * w + x] = SOLID_MOVE; }
    else if (g.ground !== undefined) setGround(area, x, y, g.ground, g.elev ?? ELEV_FLOOR);
    else pending.push(y * w + x);
  }
  // pass 2: inherit terrain from explicit neighbours (majority of the 8 around; repeat so clusters resolve)
  const done = new Uint8Array(w * h).fill(1);
  for (const i of pending) done[i] = 0;
  for (let pass = 0; pass < 6 && pending.some(i => !done[i]); pass++) {
    const fixes: [number, number, number][] = [];
    for (const i of pending) {
      if (done[i]) continue;
      const x = i % w, y = (i / w) | 0;
      const votes = new Map<number, number>();
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const j = ny * w + nx;
        if (!done[j] || area.ground[j] === 0 || (area.flags[j] & SOLID_MOVE)) continue;
        const key = area.ground[j] * 256 + area.elev[j];
        votes.set(key, (votes.get(key) ?? 0) + (dx && dy ? 2 : 3));
      }
      let best = -1, bestN = 0;
      for (const [k, n] of votes) if (n > bestN || (n === bestN && k < best)) { best = k; bestN = n; }
      if (best >= 0) fixes.push([i, best >> 8, best & 255]);
    }
    if (!fixes.length) break;
    for (const [i, gid, el] of fixes) { setGround(area, i % w, (i / w) | 0, gid, el); done[i] = 1; }
  }
  for (const i of pending) if (!done[i]) setGround(area, i % w, (i / w) | 0, o.floor, ELEV_FLOOR);
  for (const i of pending) { const g = legend[rows[(i / w) | 0][i % w]]; if (g.elev !== undefined) area.elev[i] = g.elev; }

  // pass 3: decos, objects, markers
  const used = new Uint8Array(w * h);
  const counters: Record<string, number> = {};
  const noWall = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, ch = rows[y][x], g = legend[ch];
    if (g.solid) area.flags[i] |= g.solid;
    if (g.pit) noWall[i] = 1;
    if (used[i]) continue;
    let cx = x + 0.5, cy = y + 0.5, run = 1, runAxis: 'x' | 'y' = 'x';
    if (g.span) {
      let n = 1; while (x + n < w && rows[y][x + n] === ch) n++;
      if (n > 1) { for (let k = 0; k < n; k++) used[i + k] = 1; cx = x + n / 2; run = n; }
      else { n = 1; while (y + n < h && rows[y + n][x] === ch) n++; for (let k = 0; k < n; k++) used[i + k * w] = 1; cy = y + n / 2; run = n; runAxis = 'y'; }
    }
    if (g.deco) {
      const d: DecoSpec = typeof g.deco === 'string' ? { frame: g.deco } : g.deco;
      const fw = d.fw ?? 1, fh = d.fh ?? 1;
      for (let yy = y; yy < y + fh; yy++) for (let xx = x; xx < x + fw; xx++) {
        if (xx >= w || yy >= h) throw new Error(`[dungeons] ${o.id}: deco '${ch}' at ${x},${y} runs off the map`);
        used[yy * w + xx] = 1; noWall[yy * w + xx] = 1;
        if (d.solid) area.flags[yy * w + xx] |= d.solid;
      }
      const hsh = hash2(x, y, 31);
      const deco: Deco = { frame: Array.isArray(d.frame) ? d.frame[hsh % d.frame.length] : d.frame, x: x + fw - 0.5, y: y + fh - 0.5 };
      if (fw > 1 || fh > 1) { deco.fw = fw; deco.fh = fh; }
      if (d.sway) deco.sway = true;
      if (d.fade) deco.fadeWhenBehind = true;
      if (d.tint !== undefined) deco.tint = d.tint;
      if (d.z !== undefined) deco.z = d.z;
      if (d.flip && ((hsh >>> 8) & 1)) deco.flipX = true;
      area.decos.push(deco);
    }
    if (g.obj) {
      for (const spec of Array.isArray(g.obj) ? g.obj : [g.obj]) {
        const ob: AreaObject = { ...spec, x: cx, y: cy };
        if (typeof ob.id === 'string' && ob.id.includes('#')) {
          const n = (counters[ob.id] = (counters[ob.id] ?? 0) + 1);
          ob.id = ob.id.replace('#', String(n));
        }
        if ((ob.type === 'gate' || ob.type === 'door') && ob.axis === undefined) {
          // the axis the leaf spans = the wall line it sits in
          const solidAt = (xx: number, yy: number) => { const gg = glyphAt(xx, yy); return !gg || gg.ground === 'void' || rows[yy][xx] === ch; };
          ob.axis = run > 1 ? runAxis : solidAt(x - 1, y) && solidAt(x + 1, y) ? 'x' : solidAt(x, y - 1) && solidAt(x, y + 1) ? 'y' : 'x';
        }
        if (run > 1) ob.w = run;
        objects.push(ob);
      }
    }
    if (g.zone) spawns.push({ ...g.zone, mobs: g.zone.mobs.map(m => ({ ...m, n: [m.n[0], m.n[1]] as [number, number] })), x: cx, y: cy });
    if (g.arrival) for (const a of Array.isArray(g.arrival) ? g.arrival : [g.arrival]) arrivals[a] = { x: cx, y: cy };
    if (g.poi) pois.push({ ...g.poi, x: cx, y: cy, region: o.id });
  }

  // doors that lead elsewhere in the same area: resolve their named arrival to tx/ty
  for (const ob of objects) if (ob.type === 'door' && ob.to === o.id && typeof ob.arrival === 'string') {
    const a = arrivals[ob.arrival];
    if (!a) throw new Error(`[dungeons] ${o.id}: door ${ob.id ?? ''} wants unknown arrival '${ob.arrival}'`);
    ob.tx = a.x; ob.ty = a.y;
  }
  if (o.walls !== 'none') autoWalls(area, o.walls, !!o.frontWalls, noWall);

  const build: AreaBuild = { area, objects, spawns, pois, entry: arrivals[o.entry ?? 'entry'] ?? { x: w / 2, y: h / 2 }, arrivals };
  if (!arrivals[o.entry ?? 'entry']) throw new Error(`[dungeons] ${o.id}: no '${o.entry ?? 'entry'}' arrival glyph on the map`);
  if (o.regions && o.regions.length) {
    const rm = new Uint8Array(w * h);
    o.regions.forEach((r, ri) => { for (const [x0, y0, x1, y1] of r.rects ?? []) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x >= 0 && y >= 0 && x < w && y < h) rm[y * w + x] = ri; });
    build.regionMap = rm;
    build.regions = o.regions.map(r => ({ id: r.id, name: r.name, music: r.music, ambience: r.ambience, danger: r.danger }));
    for (const p of pois) p.region = build.regions[rm[(p.y | 0) * w + (p.x | 0)]].id;
  }
  return build;
}

// ---------------------------------------------------------------------------------------------------------
// Reachability (used by the generator's own solvability assert, the dump tool and the tests)
// ---------------------------------------------------------------------------------------------------------
/** object types that occupy their tile (the sim gives them a body) */
export const BLOCKING_OBJECTS = new Set(['waylamp', 'lamp_post', 'brazier', 'campfire', 'chest', 'chest_rare', 'barrel_oil', 'barrel', 'crate',
  'lore', 'sign', 'bell', 'shrine_moth', 'lever', 'card_table', 'noticeboard', 'cooking_pot', 'kiln', 'bed', 'candles']);

/** 1 = cannot stand here. Closed gates block unless their gateId is in `openGates` (or openGates === true). */
export function blockGrid(b: AreaBuild, openGates: true | readonly string[] = []): Uint8Array {
  const { w, h, flags } = b.area, g = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = flags[i] & SOLID_MOVE ? 1 : 0;
  for (const o of b.objects) {
    const i = (o.y | 0) * w + (o.x | 0);
    if (o.type === 'gate') { if (!o.open && openGates !== true && !openGates.includes(String(o.gateId))) g[i] = 1; }
    else if (BLOCKING_OBJECTS.has(o.type)) g[i] = 1;
  }
  return g;
}
/** 4-connected flood fill from a world point; returns 1 for every reachable cell. */
export function flood(b: AreaBuild, from: { x: number; y: number }, block: Uint8Array): Uint8Array {
  const { w, h } = b.area, seen = new Uint8Array(w * h), q = new Int32Array(w * h);
  let head = 0, tail = 0;
  const s = (from.y | 0) * w + (from.x | 0);
  if (block[s]) return seen;
  seen[s] = 1; q[tail++] = s;
  while (head < tail) {
    const i = q[head++], x = i % w, y = (i / w) | 0;
    if (x > 0 && !seen[i - 1] && !block[i - 1]) { seen[i - 1] = 1; q[tail++] = i - 1; }
    if (x < w - 1 && !seen[i + 1] && !block[i + 1]) { seen[i + 1] = 1; q[tail++] = i + 1; }
    if (y > 0 && !seen[i - w] && !block[i - w]) { seen[i - w] = 1; q[tail++] = i - w; }
    if (y < h - 1 && !seen[i + w] && !block[i + w]) { seen[i + w] = 1; q[tail++] = i + w; }
  }
  return seen;
}
/** true if the object's tile, or a tile beside it, was reached (interactables are used from an adjacent tile) */
export function touches(b: AreaBuild, seen: Uint8Array, x: number, y: number): boolean {
  const { w, h } = b.area, tx = x | 0, ty = y | 0;
  // spanned objects sit on a tile boundary: check both tiles
  const xs = Math.abs(x - Math.round(x)) < 1e-6 ? [tx - 1, tx] : [tx], ys = Math.abs(y - Math.round(y)) < 1e-6 ? [ty - 1, ty] : [ty];
  for (const cx of xs) for (const cy of ys) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (dx && dy) continue;
    const nx = cx + dx, ny = cy + dy;
    if (nx >= 0 && ny >= 0 && nx < w && ny < h && seen[ny * w + nx]) return true;
  }
  return false;
}
/** Side of the largest fully walkable square whose cells all lie within `r` tiles (Chebyshev) of the point. */
export function openSquare(b: AreaBuild, block: Uint8Array, x: number, y: number, r: number): number {
  const { w, h } = b.area, x0 = Math.max(0, (x | 0) - r), y0 = Math.max(0, (y | 0) - r), x1 = Math.min(w - 1, (x | 0) + r), y1 = Math.min(h - 1, (y | 0) + r);
  const cw = x1 - x0 + 1, dp = new Uint8Array(cw * (y1 - y0 + 1));
  let best = 0;
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
    const k = (yy - y0) * cw + (xx - x0);
    if (block[yy * w + xx]) { dp[k] = 0; continue; }
    const a = xx > x0 ? dp[k - 1] : 0, c = yy > y0 ? dp[k - cw] : 0, d = xx > x0 && yy > y0 ? dp[k - cw - 1] : 0;
    dp[k] = Math.min(a, c, d) + 1;
    if (dp[k] > best) best = dp[k];
  }
  return best;
}
/** flood from the entry, also stepping through doors/stairs that lead elsewhere in the SAME area (tx/ty) */
export function floodDoors(b: AreaBuild, block: Uint8Array): Uint8Array {
  const seen = flood(b, b.entry, block), w = b.area.w;
  for (let grown = true; grown;) {
    grown = false;
    for (const o of b.objects) {
      if (o.type !== 'door' || o.to !== b.area.id || typeof o.tx !== 'number' || typeof o.ty !== 'number') continue;
      if (!touches(b, seen, o.x, o.y) || seen[(o.ty | 0) * w + (o.tx | 0)]) continue;
      const more = flood(b, { x: o.tx, y: o.ty }, block);
      for (let i = 0; i < seen.length; i++) if (more[i] && !seen[i]) { seen[i] = 1; grown = true; }
    }
  }
  return seen;
}

// ---------------------------------------------------------------------------------------------------------
// Sketch: paint an ASCII map with rectangles / discs / stamps instead of typing 56 rows by hand.
// `bun tools/dungeondump.ts` renders every dungeon to tests/out/dungeon_<id>.png for review.
// ---------------------------------------------------------------------------------------------------------
export class Sketch {
  readonly g: string[][];
  constructor(readonly w: number, readonly h: number, fill = '#') { this.g = Array.from({ length: h }, () => Array<string>(w).fill(fill)); }
  /** one glyph; out-of-range is ignored */
  put(x: number, y: number, ch: string): this { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.g[y][x] = ch; return this; }
  get(x: number, y: number): string { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.g[y][x] : '#'; }
  /** many cells of one glyph: pts = [x,y, x,y, ...] */
  dots(ch: string, ...pts: number[]): this { for (let i = 0; i + 1 < pts.length; i += 2) this.put(pts[i], pts[i + 1], ch); return this; }
  /** filled rectangle, corners inclusive */
  rect(x0: number, y0: number, x1: number, y1: number, ch: string): this { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.put(x, y, ch); return this; }
  /** filled disc around tile (cx,cy) */
  disc(cx: number, cy: number, r: number, ch: string): this {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) this.put(x, y, ch);
    return this;
  }
  /** L-shaped corridor `wide` tiles thick between two tiles (x first, then y) */
  hall(x0: number, y0: number, x1: number, y1: number, ch: string, wide = 3): this {
    const a = -((wide - 1) >> 1), b = wide >> 1;
    this.rect(Math.min(x0, x1) + a, y0 + a, Math.max(x0, x1) + b, y0 + b, ch);
    return this.rect(x1 + a, Math.min(y0, y1) + a, x1 + b, Math.max(y0, y1) + b, ch);
  }
  /** write a literal row fragment (' ' = leave as is) */
  text(x: number, y: number, s: string): this { for (let i = 0; i < s.length; i++) if (s[i] !== ' ') this.put(x + i, y, s[i]); return this; }
  rows(): string[] { return this.g.map(r => r.join('')); }
}

export interface DungeonReport { ok: boolean; problems: string[]; notes: string[] }
/** Solvability check shared by tests and the generator: entry -> every lever (gates shut) -> every object (gates open). */
export function verifyBuild(b: AreaBuild): DungeonReport {
  const problems: string[] = [], notes: string[] = [];
  const shut = blockGrid(b, []), open = blockGrid(b, true);
  const seenShut = floodDoors(b, shut), seenOpen = floodDoors(b, open);
  if (shut[(b.entry.y | 0) * b.area.w + (b.entry.x | 0)]) problems.push('entry is blocked');
  // levers must be reachable through gates that earlier levers opened
  const opened: string[] = []; let grown = true, seen = seenShut;
  while (grown) {
    grown = false;
    for (const o of b.objects) if (o.type === 'lever' && !opened.includes(String(o.gateId)) && touches(b, seen, o.x, o.y)) { opened.push(String(o.gateId)); grown = true; }
    if (grown) seen = floodDoors(b, blockGrid(b, opened));
  }
  for (const o of b.objects) {
    if (o.type === 'gate' && !o.open && !opened.includes(String(o.gateId)) && !o.script) problems.push(`gate ${o.gateId} has no reachable lever`);
    if (!touches(b, seenOpen, o.x, o.y)) problems.push(`${o.type} ${o.id ?? ''} at ${o.x},${o.y} unreachable`);
    else if (!touches(b, seen, o.x, o.y)) problems.push(`${o.type} ${o.id ?? ''} at ${o.x},${o.y} is behind a gate no lever opens`);
  }
  for (const [k, a] of Object.entries(b.arrivals ?? {})) if (!seenOpen[(a.y | 0) * b.area.w + (a.x | 0)]) problems.push(`arrival ${k} unreachable`);
  for (const z of b.spawns) {
    if (!seenOpen[(z.y | 0) * b.area.w + (z.x | 0)]) problems.push(`spawn zone ${z.id} centre unreachable`);
    const sq = openSquare(b, open, z.x, z.y, Math.max(6, Math.ceil(z.r) + 2));
    notes.push(`zone ${z.id}: open square ${sq}x${sq}, types ${z.mobs.length}`);
    if (z.mobs.length > 3) problems.push(`zone ${z.id} mixes ${z.mobs.length} mob types (max 3)`);
  }
  for (const o of b.objects) if (o.type === 'boss') {
    const sq = openSquare(b, open, o.x, o.y, 10);
    notes.push(`boss ${o.def}: open square ${sq}x${sq}`);
  }
  let n = 0; for (let i = 0; i < seenOpen.length; i++) n += seenOpen[i];
  let total = 0; for (let i = 0; i < open.length; i++) total += open[i] ? 0 : 1;
  notes.push(`walkable ${n}/${total} reachable`);
  if (total - n > total * 0.02) problems.push(`${total - n} walkable cells are sealed off`);
  return { ok: problems.length === 0, problems, notes };
}
