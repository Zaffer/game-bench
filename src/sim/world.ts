// World: areas, entity factory, spatial hash, tile + circle collision, line of sight, animation helper.
import { G, clamp } from '../core/game';
import {
  SOLID_MOVE, SOLID_SIGHT, SOLID_SHOT, T_DEEP,
  type Area, type Entity, type EntityKind, type Deco, type AnimMeta,
} from '../core/types';
import type { Ent } from './types';

// ------------------------------------------------------------------ areas
function cellHash(x: number, y: number): number {
  let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663)) >>> 0;
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995) >>> 0; return (h ^ (h >>> 15)) >>> 0;
}

/** Create + register an empty area carpeted with `fill` (default grass). Paint terrain first, then add blocking decos. */
export function makeArea(id: string, name: string, w: number, h: number, outdoor: boolean, fill = 1): Area {
  const n = w * h;
  const a: Area = {
    id, name, w, h, outdoor,
    ground: new Uint8Array(n), variant: new Uint8Array(n), flags: new Uint8Array(n), elev: new Uint8Array(n).fill(128),
    fog: new Float32Array(n), decos: [], decoVersion: 1, tilesVersion: 1, entities: [],
    ambient: outdoor ? null : 0x6a6a8a, lit: new Uint8Array(n),
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) setTile(a, x, y, fill);
  G.areas[id] = a;
  return a;
}
/** Register an area somebody else built (world generator). Fills in sim-side buffers. */
export function adoptArea(a: Area): Area {
  if (!a.lit || a.lit.length !== a.w * a.h) a.lit = new Uint8Array(a.w * a.h);
  G.areas[a.id] = a;
  return a;
}
/** Set terrain for a cell: ground id, deterministic variant, flags reset to the terrain's defaults. */
export function setTile(a: Area, x: number, y: number, tile: number): void {
  if (x < 0 || y < 0 || x >= a.w || y >= a.h) return;
  const i = y * a.w + x, d = G.tiles[tile];
  a.ground[i] = tile;
  a.variant[i] = d ? cellHash(x, y) % Math.max(1, d.variants) : 0;
  a.flags[i] = d ? d.flags : 0;
}
/** OR extra flags (SOLID_*) into a cell. */
export function blockCell(a: Area, x: number, y: number, flags: number): void {
  if (x < 0 || y < 0 || x >= a.w || y >= a.h) return;
  a.flags[y * a.w + x] |= flags;
}
/** Add scenery. (x, y) = ground-contact anchor: the centre of its footprint. `solid` flags are OR-ed into the footprint cells. */
export function addDeco(a: Area, d: Deco, solid = 0): Deco {
  a.decos.push(d); a.decoVersion++;
  if (solid) {
    const fw = d.fw ?? 1, fh = d.fh ?? 1;
    const x0 = Math.floor(d.x - fw / 2 + 0.001), y0 = Math.floor(d.y - fh / 2 + 0.001);
    for (let y = y0; y < y0 + fh; y++) for (let x = x0; x < x0 + fw; x++) blockCell(a, x, y, solid);
  }
  return d;
}
export const BLOCK_ALL = SOLID_MOVE | SOLID_SIGHT | SOLID_SHOT;
export const BLOCK_LOW = SOLID_MOVE;                 // rocks, bushes: walk around, see + shoot over
export const BLOCK_TRUNK = SOLID_MOVE | SOLID_SHOT;  // trees: stop arrows, do not hide enemies

export function tileAt(a: Area, x: number, y: number): number {
  const tx = Math.floor(x), ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= a.w || ty >= a.h) return 0;
  return a.ground[ty * a.w + tx];
}
export function flagsAt(a: Area, x: number, y: number): number {
  const tx = Math.floor(x), ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= a.w || ty >= a.h) return SOLID_MOVE | SOLID_SIGHT | SOLID_SHOT;
  return a.flags[ty * a.w + tx];
}

// ------------------------------------------------------------------ entities
export const W = {
  nextId: 1,
  byId: new Map<number, Ent>(),
};

export function makeEntity(kind: EntityKind, def: string, x: number, y: number): Ent {
  const e: Ent = {
    id: W.nextId++, kind, def,
    x, y, z: 0, vx: 0, vy: 0, vz: 0,
    radius: 0.3, height: 1, facing: Math.PI / 4, team: 0,
    sprite: '', frame: null, anim: 'idle', animFrame: 0,
    flash: 0, tint: 0xffffff, alpha: 1, scale: 1, accent: 0, shadow: 0, shake: 0,
    light: null, emissive: false, outline: 0, hidden: false,
    hp: 1, maxHp: 1, dead: false, remove: false, freeze: 0,
    tag: '', kx: 0, ky: 0, iframes: 0, poise: 0, maxPoise: 0, poiseT: 0, stagger: 0,
    statuses: [], speedMul: 1, mass: 1, solid: false, age: 0,
  };
  return e;
}
/** Put an entity into an area (default: current). */
export function addEntity(e: Ent, area: Area = G.area): Ent {
  area.entities.push(e);
  W.byId.set(e.id, e);
  return e;
}
export function entityById(id: number): Ent | null {
  if (!id) return null;
  const e = W.byId.get(id);
  return e && !e.remove ? e : null;
}
/** Compact the entity list (end of step). */
export function sweep(a: Area): void {
  const es = a.entities; let w = 0;
  for (let i = 0; i < es.length; i++) {
    const e = es[i];
    if (e.remove) { W.byId.delete(e.id); continue; }
    if (w !== i) es[w] = e;
    w++;
  }
  es.length = w;
}
export function isChar(e: Entity): boolean { return e.kind === 'player' || e.kind === 'mob' || e.kind === 'npc' || e.kind === 'pet'; }

// ------------------------------------------------------------------ spatial hash (rebuilt every step)
const CELL_SHIFT = 1;   // 2-tile cells
const PAD = 1.6;        // largest entity radius we expect
const H = { gw: 0, gh: 0, n: 0, head: new Int32Array(0), next: new Int32Array(256), area: null as Area | null };

export function rebuildHash(a: Area): void {
  const gw = (a.w >> CELL_SHIFT) + 1, gh = (a.h >> CELL_SHIFT) + 1;
  if (H.head.length < gw * gh) H.head = new Int32Array(gw * gh);
  H.gw = gw; H.gh = gh; H.area = a;
  H.head.fill(-1, 0, gw * gh);
  const es = a.entities, n = es.length;
  if (H.next.length < n) H.next = new Int32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const e = es[i];
    if (e.remove) continue;
    const cx = clamp(e.x >> CELL_SHIFT, 0, gw - 1), cy = clamp(e.y >> CELL_SHIFT, 0, gh - 1), c = cy * gw + cx;
    H.next[i] = H.head[c]; H.head[c] = i;
  }
  H.n = n;
}

/** All live (not dead / removed) entities whose body touches the circle. Allocation-free. */
export function query(x: number, y: number, r: number, out: Entity[], filter?: (e: Entity) => boolean): number {
  const a = H.area; if (!a) return 0;
  const es = a.entities, gw = H.gw, gh = H.gh;
  const rr = r + PAD;
  const x0 = clamp((x - rr) >> CELL_SHIFT, 0, gw - 1), x1 = clamp((x + rr) >> CELL_SHIFT, 0, gw - 1);
  const y0 = clamp((y - rr) >> CELL_SHIFT, 0, gh - 1), y1 = clamp((y + rr) >> CELL_SHIFT, 0, gh - 1);
  let n = 0;
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      for (let i = H.head[cy * gw + cx]; i >= 0; i = H.next[i]) {
        const e = es[i];
        if (!e || e.remove || e.dead) continue;
        const dx = e.x - x, dy = e.y - y, m = r + e.radius;
        if (dx * dx + dy * dy > m * m) continue;
        if (filter && !filter(e)) continue;
        out[n++] = e;
      }
    }
  }
  return n;
}

// ------------------------------------------------------------------ tile collision
function blocked(a: Area, tx: number, ty: number, fly: boolean): boolean {
  if (tx < 0 || ty < 0 || tx >= a.w || ty >= a.h) return true;
  const f = a.flags[ty * a.w + tx];
  if (!(f & SOLID_MOVE)) return false;
  return !(fly && (f & T_DEEP));
}

/** Push a circle out of solid tiles (faces first, then corners, so walls slide cleanly). Returns true if it touched anything. */
export function resolveTiles(e: Ent, a: Area, fly = false): boolean {
  const r = e.radius; let touched = false;
  for (let pass = 0; pass < 3; pass++) {
    const corners = pass === 1;
    const x0 = Math.floor(e.x - r), x1 = Math.floor(e.x + r), y0 = Math.floor(e.y - r), y1 = Math.floor(e.y + r);
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (!blocked(a, tx, ty, fly)) continue;
        const nx = e.x < tx ? tx : e.x > tx + 1 ? tx + 1 : e.x;
        const ny = e.y < ty ? ty : e.y > ty + 1 ? ty + 1 : e.y;
        const dx = e.x - nx, dy = e.y - ny, d2 = dx * dx + dy * dy;
        if (d2 >= r * r) continue;
        const isCorner = dx !== 0 && dy !== 0;
        if (isCorner !== corners && pass < 2) continue;
        if (d2 > 1e-10) {
          const d = Math.sqrt(d2), push = (r - d) / d;
          e.x += dx * push; e.y += dy * push;
        } else {
          // centre inside the tile: leave through the nearest free face
          const l = e.x - tx, rt = tx + 1 - e.x, u = e.y - ty, dn = ty + 1 - e.y;
          let best = 9, bx = 0, by = 0;
          if (l < best && !blocked(a, tx - 1, ty, fly)) { best = l; bx = -1; by = 0; }
          if (rt < best && !blocked(a, tx + 1, ty, fly)) { best = rt; bx = 1; by = 0; }
          if (u < best && !blocked(a, tx, ty - 1, fly)) { best = u; bx = 0; by = -1; }
          if (dn < best && !blocked(a, tx, ty + 1, fly)) { best = dn; bx = 0; by = 1; }
          if (best < 9) { e.x += bx * (best + r); e.y += by * (best + r); }
        }
        touched = true;
      }
    }
  }
  return touched;
}

/** true if a circle of radius r at x,y overlaps no SOLID_MOVE tile (and is inside the area). */
export function walkable(x: number, y: number, r = 0.3, a: Area = G.area): boolean {
  const x0 = Math.floor(x - r), x1 = Math.floor(x + r), y0 = Math.floor(y - r), y1 = Math.floor(y + r);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (!blocked(a, tx, ty, false)) continue;
      const nx = x < tx ? tx : x > tx + 1 ? tx + 1 : x, ny = y < ty ? ty : y > ty + 1 ? ty + 1 : y;
      const dx = x - nx, dy = y - ny;
      if (dx * dx + dy * dy < r * r || (dx === 0 && dy === 0)) return false;
    }
  }
  return true;
}

/** Grid ray (Amanatides–Woo). Returns true if no cell with `mask` lies strictly between the two points' cells. */
export function los(x0: number, y0: number, x1: number, y1: number, mask = SOLID_SIGHT, a: Area = G.area): boolean {
  let tx = Math.floor(x0), ty = Math.floor(y0);
  const ex = Math.floor(x1), ey = Math.floor(y1);
  const dx = x1 - x0, dy = y1 - y0;
  const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
  const idx = dx !== 0 ? Math.abs(1 / dx) : Infinity, idy = dy !== 0 ? Math.abs(1 / dy) : Infinity;
  let tmx = dx !== 0 ? (dx > 0 ? tx + 1 - x0 : x0 - tx) * idx : Infinity;
  let tmy = dy !== 0 ? (dy > 0 ? ty + 1 - y0 : y0 - ty) * idy : Infinity;
  const w = a.w, h = a.h, fl = a.flags;
  for (let guard = 0; guard < 512; guard++) {
    if (tx === ex && ty === ey) return true;
    if (tmx < tmy) { tx += sx; tmx += idx; } else { ty += sy; tmy += idy; }
    if (tx < 0 || ty < 0 || tx >= w || ty >= h) return false;
    if (tx === ex && ty === ey) return true;
    if (fl[ty * w + tx] & mask) return false;
  }
  return false;
}

// ------------------------------------------------------------------ soft separation between characters
/** Characters push apart softly; static solids (lamps, chests, dummies) push characters out fully. */
export function separate(a: Area): void {
  const es = a.entities as Ent[], gw = H.gw, gh = H.gh, n = Math.min(H.n, es.length);
  for (let i = 0; i < n; i++) {
    const e = es[i];
    if (e.remove || e.dead || !isChar(e) || e.mass <= 0) continue;
    const ghost = ghosting(e);
    const cx0 = clamp((e.x - PAD) >> CELL_SHIFT, 0, gw - 1), cx1 = clamp((e.x + PAD) >> CELL_SHIFT, 0, gw - 1);
    const cy0 = clamp((e.y - PAD) >> CELL_SHIFT, 0, gh - 1), cy1 = clamp((e.y + PAD) >> CELL_SHIFT, 0, gh - 1);
    for (let cy = cy0; cy <= cy1; cy++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        for (let j = H.head[cy * gw + cx]; j >= 0; j = H.next[j]) {
          if (j === i) continue;
          const o = es[j];
          if (!o || o.remove || o.dead) continue;
          const oChar = isChar(o), oStatic = o.solid || (oChar && o.mass <= 0);
          if (!oChar && !o.solid) continue;
          if (!oStatic && j < i) continue;           // movable pairs handled once
          const dx = e.x - o.x, dy = e.y - o.y, min = e.radius + o.radius, d2 = dx * dx + dy * dy;
          if (d2 >= min * min) continue;
          if (oStatic) {
            if (d2 < 1e-8) { e.x += min; continue; }
            const d = Math.sqrt(d2), push = (min - d) / d;
            e.x += dx * push; e.y += dy * push;
            continue;
          }
          if (ghost || ghosting(o)) continue;
          let ux = 1, uy = 0, d = 0;
          if (d2 > 1e-8) { d = Math.sqrt(d2); ux = dx / d; uy = dy / d; }
          else { const ang = (e.id * 2.399963) % 6.283; ux = Math.cos(ang); uy = Math.sin(ang); }
          const overlap = (min - d) * 0.3, tm = e.mass + o.mass, we = o.mass / tm, wo = e.mass / tm;
          e.x += ux * overlap * we; e.y += uy * overlap * we;
          o.x -= ux * overlap * wo; o.y -= uy * overlap * wo;
        }
      }
    }
  }
}
function ghosting(e: Ent): boolean {
  const c = e.ctl;
  if (c) return c.state === 'dodge' || c.state === 'downed' || (c.state === 'attack' && !!c.move && !!c.move.dash && c.phase < 2);
  return false;
}

// ------------------------------------------------------------------ animation helper
const animCache = new Map<string, Map<string, string>>();
const FALLBACK: Record<string, string[]> = {
  attack2: ['attack1', 'attack'], attack3: ['attack1', 'attack'], attack1: ['attack'], attack: ['attack1'],
  heavy: ['attack3', 'attack1', 'attack'], shoot: ['attack1', 'attack'], draw: ['charge', 'windup', 'shoot', 'idle'],
  dodge: ['roll', 'dash', 'run'], block: ['guard', 'idle'], flask: ['drink', 'cast', 'idle'], cast: ['attack1', 'attack', 'idle'],
  hurt: ['hit', 'stagger', 'idle'], down: ['downed', 'death', 'die', 'hurt'], death: ['die', 'down', 'hurt'],
  windup: ['charge', 'attack', 'idle'], run: ['walk', 'idle'], walk: ['run', 'idle'], stagger: ['hurt', 'hit', 'idle'],
};
/** Map a wanted anim name onto what the atlas actually has for this sprite set (cached). */
export function resolveAnim(sprite: string, name: string): string {
  const sets = G.atlas ? G.atlas.anims : null;
  const set = sets ? sets[sprite] : null;
  if (!set || set[name]) return name;
  let m = animCache.get(sprite);
  if (!m) animCache.set(sprite, (m = new Map()));
  let r = m.get(name);
  if (r === undefined) {
    r = name;
    const alts = FALLBACK[name];
    if (alts) for (let i = 0; i < alts.length; i++) if (set[alts[i]]) { r = alts[i]; break; }
    m.set(name, r);
  }
  return r;
}
export function animMeta(e: Entity): AnimMeta | null {
  const sets = G.atlas ? G.atlas.anims : null;
  const set = sets ? sets[e.sprite] : null;
  return set ? set[e.anim] || null : null;
}
/** Switch anim (restarting the cursor when it changes). */
export function setAnim(e: Entity, name: string): void {
  const r = resolveAnim(e.sprite, name);
  if (e.anim !== r) { e.anim = r; e.animFrame = 0; }
}
/** Advance a looping / one-shot anim at its nominal fps × rate. */
export function tickAnim(e: Entity, dt: number, rate = 1): void {
  const m = animMeta(e);
  e.animFrame += (m ? m.fps : 8) * rate * dt;
  if (m && !m.loop && e.animFrame > m.frames - 0.01) e.animFrame = m.frames - 0.01;
  else if (e.animFrame > 1e6) e.animFrame = 0;
}
/** Map gameplay phase timing onto art frames: windup -> [0,hitFrame), active -> [hitFrame,recoverFrame), recovery -> [recoverFrame,frames). */
export function phaseFrame(e: Entity, phase: number, t: number, windup: number, active: number, recovery: number): void {
  const m = animMeta(e);
  const n = m ? m.frames : 6;
  const hf = m && m.hitFrame !== undefined ? m.hitFrame : Math.max(1, Math.floor(n * 0.34));
  const rf = m && m.recoverFrame !== undefined ? m.recoverFrame : Math.max(hf + 1, Math.floor(n * 0.6));
  let f: number;
  if (phase === 0) f = windup > 0 ? clamp(t / windup, 0, 0.999) * hf : hf - 0.01;
  else if (phase === 1) f = hf + (active > 0 ? clamp(t / active, 0, 0.999) : 0) * (rf - hf);
  else f = rf + (recovery > 0 ? clamp(t / recovery, 0, 0.999) : 0) * (n - rf);
  e.animFrame = f < 0 ? 0 : f > n - 0.01 ? n - 0.01 : f;
}

const frameCache = new Map<string, string | null>();
/** First frame name that exists in the atlas (falls back to the first candidate when no atlas is loaded). */
export function pickFrame(cands: string[]): string | null {
  if (!cands.length || !cands[0]) return null;
  const fr = G.atlas ? G.atlas.frames : null;
  if (!fr) return cands[0];
  const key = cands[0];
  let r = frameCache.get(key);
  if (r === undefined) {
    r = cands[0];
    for (let i = 0; i < cands.length; i++) if (fr[cands[i]]) { r = cands[i]; break; }
    frameCache.set(key, r);
  }
  return r;
}
