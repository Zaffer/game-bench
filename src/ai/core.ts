// AI shared machinery: lamp awareness, flow-field navigation, the stage manager (slots + attack budget), senses + the
// idle → suspicious → combat → search → return state machine, and the two reusable combat routines (melee / ranged).
// Brains (src/ai/brains.ts) only write intent on e.mob — the sim's mob body moves, telegraphs and strikes.
import { G, angDiff, clamp } from '../core/game';
import { SOLID_MOVE, type Area, type Entity } from '../core/types';
import type { Ent } from '../sim/types';
import type { MobAttackDef } from '../sim/defs';
import { los, walkable, entityById } from '../sim/world';
import { hostile } from '../sim/combat';
import { mobTarget, mobReady, mobAttack } from '../sim/mob';

const TAU = Math.PI * 2;
export const BUF: Entity[] = [];
export const dist = (a: Entity, b: Entity): number => Math.hypot(a.x - b.x, a.y - b.y);
export const rnd = (a: number, b: number): number => G.rng.range(a, b);

// ------------------------------------------------------------------ emotes + noise
export function emote(e: Entity, s: string, color = 0xffe08a): void {
  G.fx.floatText(s, e.x, e.y, e.height + 0.45, color, { big: true, life: 0.9 });
}
/** A sound mobs can hear: idle mobs within r turn suspicious and investigate. Also emitted as the `noise` event. */
export function noise(x: number, y: number, r: number, kind: string): void {
  G.events.emit('noise', { x, y, r, kind });
  const n = G.sim.query(x, y, r, BUF);
  for (let i = 0; i < n; i++) {
    const e = BUF[i] as Ent, m = e.mob;
    if (!m || e.dead || m.targetId || !m.def.attacks.length || m.def.speed <= 0) continue;
    const mem = m.mem;
    if (mem.st === 0 && mem.ai === 1) { mem.st = 3; mem.lx = x; mem.ly = y; mem.rt = 3.5; m.alert = Math.max(m.alert, 4); emote(e, '?', 0xd8d8e8); }
  }
}

// ------------------------------------------------------------------ lamps (strong light)
const lamps: Ent[] = []; let lampT = -9, lampArea: Area | null = null;
/** Lit lamp-like props of the current area (refreshed twice a second). */
export function litLamps(): Ent[] {
  const now = G.time.now;
  if (G.area !== lampArea || now - lampT > 0.5 || now < lampT) {
    lampArea = G.area; lampT = now; lamps.length = 0;
    const es = G.area.entities;
    for (let i = 0; i < es.length; i++) {
      const e = es[i];
      if (e.kind === 'prop' && e.interact && e.interact.data.lit && e.light && !e.remove) lamps.push(e as Ent);
    }
  }
  return lamps;
}
/** The lit lamp whose strong light covers this point, or null. */
export function lampLightAt(x: number, y: number): Ent | null {
  const ls = litLamps();
  for (let i = 0; i < ls.length; i++) {
    const l = ls[i], r = (l.light ? l.light.radius : 5) * 0.72;
    const dx = l.x - x, dy = l.y - y;
    if (dx * dx + dy * dy < r * r && l.interact && l.interact.data.lit) return l;
  }
  return null;
}
export function isDark(): boolean { return G.env.tod > 0.8 || G.env.tod < 0.22 || !G.area.outdoor; }

// ------------------------------------------------------------------ navigation: cached BFS distance fields
const FR = 32, FW = FR * 2 + 1;
interface Field { key: number; area: Area | null; ox: number; oy: number; d: Int16Array; t: number }
const fields: Field[] = [];
const queue = new Int32Array(FW * FW);
let buildStep = -1, builds = 0;
export const navStats = { builds: 0 };
function buildField(f: Field, a: Area, gx: number, gy: number): void {
  f.area = a; f.key = gy * a.w + gx; f.ox = gx - FR; f.oy = gy - FR; f.t = G.time.now;
  const d = f.d, fl = a.flags, w = a.w, h = a.h;
  d.fill(-1);
  let qh = 0, qt = 0;
  d[FR * FW + FR] = 0; queue[qt++] = FR * FW + FR;
  while (qh < qt) {
    const c = queue[qh++], cx = c % FW, cy = (c - cx) / FW, nd = d[c] + 1;
    for (let k = 0; k < 4; k++) {
      const nx = cx + (k === 0 ? 1 : k === 1 ? -1 : 0), ny = cy + (k === 2 ? 1 : k === 3 ? -1 : 0);
      if (nx < 0 || ny < 0 || nx >= FW || ny >= FW) continue;
      const ni = ny * FW + nx;
      if (d[ni] >= 0) continue;
      const wx = nx + f.ox, wy = ny + f.oy;
      if (wx < 0 || wy < 0 || wx >= w || wy >= h || (fl[wy * w + wx] & SOLID_MOVE)) continue;
      d[ni] = nd; queue[qt++] = ni;
    }
  }
  navStats.builds++;
}
/** Distance field toward a goal tile (bounded window, cached, at most 2 rebuilds per sim step). */
function fieldFor(gx: number, gy: number): Field | null {
  const a = G.area, now = G.time.now;
  if (gx < 0 || gy < 0 || gx >= a.w || gy >= a.h) return null;
  const key = gy * a.w + gx;
  let stale: Field | null = null, oldest: Field | null = null;
  for (let i = 0; i < fields.length; i++) {
    const f = fields[i];
    if (f.area === a && f.key === key) { if (now - f.t < 4 && now >= f.t) return f; stale = f; }
    if (!oldest || f.t < oldest.t) oldest = f;
  }
  if (G.time.step !== buildStep) { buildStep = G.time.step; builds = 0; }
  if (builds >= 2) return stale;
  builds++;
  let f = stale;
  if (!f) {
    if (fields.length < 12) { f = { key: -1, area: null, ox: 0, oy: 0, d: new Int16Array(FW * FW), t: 0 }; fields.push(f); }
    else f = oldest!;
  }
  buildField(f, a, gx, gy);
  return f;
}
const DIR = { x: 0, y: 0 };
const NX = [1, -1, 0, 0, 1, 1, -1, -1], NY = [0, 0, 1, -1, 1, -1, 1, -1];
function fieldDir(f: Field, x: number, y: number): boolean {
  const cx = Math.floor(x) - f.ox, cy = Math.floor(y) - f.oy;
  if (cx < 1 || cy < 1 || cx >= FW - 1 || cy >= FW - 1) return false;
  const d = f.d, c = cy * FW + cx, cur = d[c];
  if (cur <= 0) return false;
  let best = cur, bx = 0, by = 0;
  for (let k = 0; k < 8; k++) {
    const nx = NX[k], ny = NY[k], v = d[c + ny * FW + nx];
    if (v < 0 || v >= best) continue;
    if (k >= 4 && (d[c + nx] < 0 || d[c + ny * FW] < 0)) continue;   // never cut a corner
    best = v; bx = nx; by = ny;
  }
  if (!bx && !by) return false;
  const tx = Math.floor(x) + bx + 0.5 - x, ty = Math.floor(y) + by + 0.5 - y, l = Math.hypot(tx, ty) || 1;
  DIR.x = tx / l; DIR.y = ty / l;
  return true;
}
/** True when (x,y) lies inside the field's window but cannot be walked to its goal. */
function fieldCut(f: Field, x: number, y: number): boolean {
  const cx = Math.floor(x) - f.ox, cy = Math.floor(y) - f.oy;
  if (cx < 1 || cy < 1 || cx >= FW - 1 || cy >= FW - 1) return false;
  return f.d[cy * FW + cx] < 0;
}
/** Can this body walk to the point (straight, or along the cached distance field)? Unknown counts as yes. */
export function reachable(e: Entity, tx: number, ty: number): boolean {
  if (clearPath(e.x, e.y, tx, ty, e.radius * 0.9)) return true;
  const f = fieldFor(Math.floor(tx), Math.floor(ty));
  return !f || !fieldCut(f, e.x, e.y);
}
/** No SOLID_MOVE tile between the two points for a body of radius r (two parallel rays). */
export function clearPath(x0: number, y0: number, x1: number, y1: number, r = 0.3): boolean {
  const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy);
  if (l < 0.01) return true;
  const px = (-dy / l) * r, py = (dx / l) * r;
  return los(x0 + px, y0 + py, x1 + px, y1 + py, SOLID_MOVE) && los(x0 - px, y0 - py, x1 - px, y1 - py, SOLID_MOVE);
}
/** Walk toward a point: straight when the way is clear, otherwise along a distance field (to `anchor`'s tile when given). */
export function moveTo(e: Ent, tx: number, ty: number, speed: number, anchor?: Entity | null): void {
  const m = e.mob!, dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy);
  m.face = NaN;
  if (d < 0.08) { m.moveX = 0; m.moveY = 0; return; }
  if (!(d < 14 && !(m.mem.stk > 0) && clearPath(e.x, e.y, tx, ty, e.radius * 0.9))) {
    const f = anchor ? fieldFor(Math.floor(anchor.x), Math.floor(anchor.y)) : fieldFor(Math.floor(tx), Math.floor(ty));
    if (f && fieldDir(f, e.x, e.y)) { m.moveX = DIR.x * speed; m.moveY = DIR.y * speed; return; }
    if (f && fieldCut(f, e.x, e.y)) { m.mem.nop = 1; if (m.mem.blk > 0.6) { m.moveX = 0; m.moveY = 0; m.face = Math.atan2(dy, dx); return; } }   // no walkable route at all (water, a chasm): tick() counts it
  }
  m.moveX = (dx / d) * speed; m.moveY = (dy / d) * speed;
}
const FLEE_OFF = [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.6, -2.6];
/** Run away from a point, sliding along whatever blocks the direct line. */
export function moveAway(e: Ent, fx: number, fy: number, speed: number): void {
  const m = e.mob!, base = Math.atan2(e.y - fy, e.x - fx);
  m.face = NaN; m.engaging = false;
  for (let i = 0; i < FLEE_OFF.length; i++) {
    const a = base + FLEE_OFF[i] * (m.mem.sign || 1), cx = Math.cos(a), cy = Math.sin(a);
    if (walkable(e.x + cx * 1.1, e.y + cy * 1.1, e.radius)) { m.moveX = cx * speed; m.moveY = cy * speed; return; }
  }
  m.moveX = Math.cos(base) * speed; m.moveY = Math.sin(base) * speed;
}
export function stop(e: Ent): void { const m = e.mob!; m.moveX = 0; m.moveY = 0; }
/** Circle the target at `ring` tiles (sign +1 = counter-clockwise), correcting the radius. */
export function orbit(e: Ent, t: Entity, ring: number, sign: number, speed: number): void {
  const m = e.mob!, dx = t.x - e.x, dy = t.y - e.y, d = Math.hypot(dx, dy) || 0.001, ux = dx / d, uy = dy / d;
  let tx = uy * sign, ty = -ux * sign;
  if (!walkable(e.x + tx * 0.9, e.y + ty * 0.9, e.radius)) { m.mem.sign = -(m.mem.sign || 1); tx = 0; ty = 0; }
  const err = clamp(d - ring, -1, 1);
  m.moveX = tx * speed + ux * err * 0.9; m.moveY = ty * speed + uy * err * 0.9;
  m.face = Math.atan2(dy, dx);
}

// ------------------------------------------------------------------ stage manager ("Belgian AI")
export const GRID_CAP = 12, ATK_CAP = 10, ATK_GAP = 0.4;
/** at most this many mobs hold an attack token on one player at a time (the rest circle and wait their turn) */
export const MAX_ATTACKERS = 2;
interface Token { id: number; w: number; until: number }
interface Stage { slot: Int32Array; slotT: Float64Array; tok: Token[]; last: number; typeCd: Record<string, number>; alpha: number; alphaT: number }
const stages = new Map<number, Stage>();
function stage(t: Entity): Stage {
  let s = stages.get(t.id);
  if (!s) { s = { slot: new Int32Array(8), slotT: new Float64Array(8), tok: [], last: -9, typeCd: {}, alpha: 0, alphaT: -9 }; stages.set(t.id, s); }
  return s;
}
export function resetStages(): void { stages.clear(); }
function gridWeight(e: Ent): number { return e.mob!.def.weight ?? 4; }
/** Claim / keep one of the 8 world-aligned slots around `t`. `pref` = preferred world angle (from the target). -1 = none free. */
export function requestSlot(e: Ent, t: Entity, pref: number): number {
  const s = stage(t), now = G.time.now;
  const own = Math.atan2(e.y - t.y, e.x - t.x);
  let mine = -1, used = 0;
  for (let k = 0; k < 8; k++) {
    const id = s.slot[k];
    if (!id) continue;
    if (id === e.id) { mine = k; s.slotT[k] = now; continue; }
    const o = entityById(id);
    if (!o || o.dead || now - s.slotT[k] > 0.6 || now < s.slotT[k]) { s.slot[k] = 0; continue; }
    used += gridWeight(o);
  }
  if (mine < 0 && used + gridWeight(e) > GRID_CAP) return -1;
  let best = -1, bc = 99;
  for (let k = 0; k < 8; k++) {
    if (s.slot[k] && k !== mine) continue;
    const a = k * (TAU / 8);
    const c = Math.abs(angDiff(a, pref)) + 0.35 * Math.abs(angDiff(a, own)) - (k === mine ? 0.8 : 0);
    if (c < bc) { bc = c; best = k; }
  }
  if (best < 0) return mine;
  if (best !== mine) { if (mine >= 0) s.slot[mine] = 0; s.slot[best] = e.id; s.slotT[best] = now; }
  return best;
}
function cleanTokens(s: Stage, now: number): number {
  let w = 0;
  for (let i = s.tok.length - 1; i >= 0; i--) {
    const k = s.tok[i], o = entityById(k.id);
    if (!o || o.dead || !o.mob || now > k.until || now < k.until - 20 || (!o.mob.atk && o.mob.mem.ph !== 1)) { s.tok[i] = s.tok[s.tok.length - 1]; s.tok.pop(); continue; }
    w += k.w;
  }
  return w;
}
/** Ask for the right to attack `t` now. Budget: ATK_CAP weight at once, ATK_GAP between grants, per-attack-type cooldown. */
export function requestAttack(e: Ent, t: Entity, atk: MobAttackDef): boolean {
  const s = stage(t), now = G.time.now;
  if (now < s.last) s.last = -9;
  for (let i = 0; i < s.tok.length; i++) if (s.tok[i].id === e.id) return true;
  const used = cleanTokens(s, now), w = atk.weight ?? 3;
  if (used + w > ATK_CAP || s.tok.length >= MAX_ATTACKERS || now - s.last < ATK_GAP) return false;
  if (!onScreen(e, t)) return false;
  const cd = s.typeCd[atk.id];
  if (cd !== undefined && cd > now && cd < now + 5) return false;
  s.tok.push({ id: e.id, w, until: now + 2.6 + atk.telegraph + atk.active + atk.recovery });
  s.last = now; s.typeCd[atk.id] = now + (atk.heavy ? 1.4 : atk.id === 'swipe' ? 1.6 : 0.5);
  return true;
}
/** Is the attacker inside the target's view (iso screen space, conservative box for 1280x720 at 3x)? */
export function onScreen(e: Entity, t: Entity): boolean {
  const dx = e.x - t.x, dy = e.y - t.y;
  return Math.abs(dx - dy) < 12 && Math.abs(dx + dy) < 13;
}
/** Was `id` the pack leader on any stage? (clears the claim) */
export function alphaFell(id: number): boolean {
  let was = false;
  stages.forEach(s => { if (s.alpha === id) { was = true; s.alpha = 0; } });
  return was;
}
export function releaseAttack(e: Ent): void {
  stages.forEach(s => { for (let i = s.tok.length - 1; i >= 0; i--) if (s.tok[i].id === e.id) { s.tok[i] = s.tok[s.tok.length - 1]; s.tok.pop(); } });
}
/** Total attack weight currently granted against `t` (tests / debug). */
export function attackLoad(t: Entity): number { return cleanTokens(stage(t), G.time.now); }
/** Pack blackboard: the first pack member to claim leads; the claim lapses when it stops thinking (dead / gone). */
export function isAlpha(e: Ent, t: Entity): boolean {
  const s = stage(t), now = G.time.now;
  const a = entityById(s.alpha);
  if (!a || a.dead || now - s.alphaT > 0.6 || now < s.alphaT) s.alpha = e.id;
  if (s.alpha === e.id) { s.alphaT = now; return true; }
  return false;
}

// ------------------------------------------------------------------ senses + state machine
// mem.st: 0 idle, 1 suspicious, 2 combat, 3 search, 4 return home
export function initMem(e: Ent): void {
  const mem = e.mob!.mem;
  mem.ai = 1; mem.st = 0; mem.ph = 0; mem.t = 0.4 + ((e.id * 7) % 10) * 0.12; mem.sign = (e.id & 1) ? 1 : -1;
  mem.lost = 0; mem.sus = 0; mem.rt = 0; mem.lx = e.x; mem.ly = e.y; mem.px = e.x; mem.py = e.y; mem.sk = 0; mem.stk = 0; mem.wt = 0; mem.blk = 0; mem.unr = 0; mem.nop = 0;
}
/** Per-think housekeeping: stuck detection (forces field-following + a sidestep), elite veil. */
export function tick(e: Ent, dt: number): void {
  const m = e.mob!, mem = m.mem;
  if (mem.ai !== 1) initMem(e);
  const moved = Math.hypot(e.x - mem.px, e.y - mem.py), want = Math.hypot(m.moveX, m.moveY);
  mem.px = e.x; mem.py = e.y;
  if (mem.stk > 0) mem.stk -= dt;
  if (mem.unr > 0) mem.unr -= dt;
  const stuck = want > 0.3 && moved < m.def.speed * want * dt * 0.2 && e.stagger <= 0;
  if (stuck) {
    mem.sk += dt;
    if (mem.sk > 0.45) { mem.sk = 0; mem.stk = 1.6; mem.sign = -mem.sign; }
  } else mem.sk = 0;
  // running in place (or no route at all) adds up; real progress bleeds it off. sense() gives up past 3 s.
  if (stuck || mem.nop) mem.blk = (mem.blk || 0) + dt * (mem.nop ? 1.5 : 1);
  else if (mem.blk > 0) mem.blk = Math.max(0, mem.blk - dt * (want > 0.3 ? 1.5 : 0.25));
  mem.nop = 0;
  // 1.5 s in: shove sideways along whatever blocks the way (the field-follow above handles real detours)
  if (stuck && mem.blk > 1.5 && !m.atk) {
    const a = Math.atan2(m.moveY, m.moveX) + 1.5 * mem.sign, sx = Math.cos(a), sy = Math.sin(a);
    if (walkable(e.x + sx * 0.9, e.y + sy * 0.9, e.radius)) { m.moveX = sx * 0.8; m.moveY = sy * 0.8; }
  }
  if (mem.elite === 2) {
    let seen = !!lampLightAt(e.x, e.y) || !!m.atk;
    for (let i = 0; i < G.players.length && !seen; i++) { const p = G.players[i]; if (p.player && p.player.lanternOn && dist(p, e) < 4.2) seen = true; }
    e.alpha = seen ? 1 : 0.16;
  }
}
function canSee(e: Ent, p: Entity, alerted: boolean): boolean {
  const m = e.mob!, d = Math.hypot(p.x - e.x, p.y - e.y), lamp = !!(p.player && p.player.lanternOn), dark = isDark();
  let range = m.def.sight ?? 8;
  if (lamp) { if (dark) range *= 1.3; } else range *= dark ? 0.35 : 0.75;
  if (alerted) range *= 1.5;
  else if (Math.abs(angDiff(e.facing, Math.atan2(p.y - e.y, p.x - e.x))) > 1.15) {
    if (!lamp) return d < 1.1;            // shuttered: never noticed from behind
    range = Math.min(range, 2.4);
  }
  return d <= range && los(e.x, e.y, p.x, p.y);
}
export function nearestPlayer(e: Entity, maxD = 1e9): Ent | null {
  let best: Ent | null = null, bd = maxD;
  for (let i = 0; i < G.players.length; i++) {
    const p = G.players[i] as Ent;
    if (p.dead || p.remove || !p.player || p.player.downed || !hostile(e, p)) continue;
    const d = Math.hypot(p.x - e.x, p.y - e.y);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}
function giveUp(e: Ent, st: number, rt: number): void {
  const m = e.mob!;
  m.targetId = 0; m.engaging = false; m.mem.st = st; m.mem.rt = rt; m.mem.ph = 0; m.mem.lost = 0;
  releaseAttack(e);
}
/** Perception + target upkeep. Returns the combat target, or null (then call idle()). */
export function sense(e: Ent, dt: number): Ent | null {
  const m = e.mob!, mem = m.mem, now = G.time.now;
  const hd = Math.hypot(e.x - m.homeX, e.y - m.homeY), leash = mem.leash || 26;
  if (mem.st === 4) {
    mem.rt -= dt;
    if (mem.rt > 0 && hd > 3 && now - m.lastHitT > 0.6) { m.targetId = 0; return null; }
    mem.st = 0;
  }
  let t = mobTarget(e);
  if (t && !hostile(e, t)) { t = null; }
  if (t) {
    if (mem.st !== 2) { mem.st = 2; mem.lost = 0; mem.ph = 0; emote(e, '!'); alertPack(e, t); }
    if (canSee(e, t, true)) { mem.lost = 0; mem.lx = t.x; mem.ly = t.y; } else mem.lost += dt;
    if (hd > leash && !mem.obj && now - m.lastHitT > 2) { giveUp(e, 4, 7); emote(e, '...', 0xb0b0c0); return null; }
    if (mem.blk > 3 && !mem.obj && !m.atk && now - m.lastHitT > 1 && Math.hypot(t.x - e.x, t.y - e.y) > 2.5) {
      // cannot get there: stop running in place, taunt, go home, and ignore them until there is a way across
      giveUp(e, 4, 6); mem.blk = 0; mem.unr = 8; stop(e); m.face = Math.atan2(t.y - e.y, t.x - e.x); emote(e, '...', 0xb0b0c0); return null;
    }
    if (mem.lost > 5) { giveUp(e, 3, 3.5); emote(e, '?', 0xd8d8e8); return null; }
    m.alert = Math.max(m.alert, 2);
    if (t.ctl) t.ctl.combatT = Math.min(t.ctl.combatT, 1.2);
    return t;
  }
  if (m.targetId) giveUp(e, mem.st === 2 ? 3 : mem.st, 3);
  // looking for trouble
  let p: Ent | null = null, bd = 1e9;
  const alerted = m.alert > 0 || mem.st === 1 || mem.st === 3;
  for (let i = 0; i < G.players.length; i++) {
    const q = G.players[i] as Ent;
    if (q.dead || q.remove || !q.player || q.player.downed || !hostile(e, q)) continue;
    const d = Math.hypot(q.x - e.x, q.y - e.y);
    if (d < bd && canSee(e, q, alerted)) {
      if (mem.unr > 0 && !reachable(e, q.x, q.y)) { mem.unr = 4; continue; }   // still across the water
      bd = d; p = q;
    }
  }
  if (p) {
    if (mem.st !== 1) { mem.st = 1; mem.sus = alerted ? 0.2 : 0.5; emote(e, '?', 0xd8d8e8); }
    mem.sus -= dt; mem.lx = p.x; mem.ly = p.y;
    m.face = Math.atan2(p.y - e.y, p.x - e.x); stop(e);
    if (mem.sus <= 0 || bd < 2.6) {
      m.targetId = p.id; m.alert = 6; mem.st = 2; mem.lost = 0; mem.ph = 0;
      emote(e, '!'); G.audio.play(m.def.team === 3 ? 'growl' : 'telegraph', { x: e.x, y: e.y, vol: 0.5, pitch: 0.8 });
      alertPack(e, p);
      return p;
    }
  } else if (mem.st === 1) { mem.st = 3; mem.rt = 3; }
  return null;
}
/** Allies close by hear the alarm and come looking. */
function alertPack(e: Ent, t: Entity): void {
  const n = G.sim.query(e.x, e.y, 6.5, BUF);
  for (let i = 0; i < n; i++) {
    const o = BUF[i] as Ent, om = o.mob;
    if (!om || o === e || o.dead || o.team !== e.team || om.targetId || om.mem.ai !== 1 || om.mem.st === 4) continue;
    om.alert = 6; om.mem.st = 3; om.mem.lx = t.x; om.mem.ly = t.y; om.mem.rt = 4;
  }
}
/** Send a mob toward a siege / raid objective; it fights players who come inside its senses. */
export function setObjective(e: Entity, x: number, y: number): void {
  const m = (e as Ent).mob; if (!m) return;
  m.mem.obj = 1; m.mem.ox = x; m.mem.oy = y; m.homeX = x; m.homeY = y;
}
/** Behaviour without a target: wander at home, stand suspicious, search the last sighting, walk home, or push an objective. */
export function idle(e: Ent, dt: number): void {
  const m = e.mob!, mem = m.mem;
  m.engaging = false;
  if (mem.st === 1) return;
  if (mem.st === 3) {
    mem.rt -= dt;
    const d = Math.hypot(mem.lx - e.x, mem.ly - e.y);
    if (d > 0.9) moveTo(e, mem.lx, mem.ly, 0.75);
    else { stop(e); m.face = e.facing + 1.6 * mem.sign; }
    if (mem.rt <= 0) { mem.st = mem.obj ? 0 : 4; mem.rt = 8; }
    return;
  }
  if (mem.st === 4) {
    if (Math.hypot(m.homeX - e.x, m.homeY - e.y) < 1.2 || mem.blk > 2) { mem.st = 0; mem.blk = 0; stop(e); return; }
    if (e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.12 * dt);
    moveTo(e, m.homeX, m.homeY, 0.85);
    return;
  }
  if (mem.obj) {
    const d = Math.hypot(mem.ox - e.x, mem.oy - e.y);
    // break whatever stands in the way (barricades, the kiln)
    if (m.def.attacks.length && mobReady(e, 0)) {
      const n = G.sim.query(e.x, e.y, 1.3 + e.radius, BUF);
      for (let i = 0; i < n; i++) {
        const o = BUF[i];
        if (o.breakable && o.kind === 'structure' && !o.dead) { stop(e); mobAttack(e, 0, Math.atan2(o.y - e.y, o.x - e.x)); return; }
      }
    }
    if (d > 1.4) moveTo(e, mem.ox, mem.oy, 0.9); else stop(e);
    return;
  }
  // wander about the home point; stand and look around most of the time
  mem.wt -= dt;
  const hx = m.homeX - e.x, hy = m.homeY - e.y, hd = Math.hypot(hx, hy);
  if (hd > 5 && !(mem.blk > 2)) { moveTo(e, m.homeX, m.homeY, 0.6); return; }
  if (mem.blk > 2) { m.homeX = e.x; m.homeY = e.y; mem.blk = 0; stop(e); }   // home is cut off: settle here
  if (mem.wt <= 0) {
    mem.wt = rnd(1.2, 3.5); stop(e);
    if (G.rng.chance(0.45)) {
      const a = rnd(0, TAU), nx = e.x + Math.cos(a) * 1.2, ny = e.y + Math.sin(a) * 1.2;
      if (walkable(nx, ny, e.radius) && Math.hypot(nx - m.homeX, ny - m.homeY) < 4) { m.moveX = Math.cos(a) * 0.35; m.moveY = Math.sin(a) * 0.35; mem.wt = rnd(0.6, 1.4); }
    }
  }
  m.face = NaN;
}

// ------------------------------------------------------------------ combat routines
export interface MeleeOpt { ring: number; behind?: boolean; front?: boolean; wait: [number, number]; burst: number; feint?: number; atk?: number; /** keep circling the ring at this speed while waiting */ circle?: number }
/** Take a slot on the ring, wait for a turn, dart in, strike, back off. mem.ph: 0 position, 1 commit, 2 back off. */
export function melee(e: Ent, t: Ent, dt: number, o: MeleeOpt): void {
  const m = e.mob!, mem = m.mem, ai = o.atk ?? 0, atk = m.def.attacks[ai];
  const dx = t.x - e.x, dy = t.y - e.y, d = Math.hypot(dx, dy) || 0.001, ux = dx / d, uy = dy / d;
  mem.t -= dt;
  m.face = Math.atan2(dy, dx);
  if (mem.ph === 1) {
    m.engaging = true;
    const reach = (atk.range + (atk.lunge || 0)) * 0.8 + t.radius;
    if (d <= reach) {
      if (mem.feint) { mem.feint = 0; mem.ph = 2; mem.t = rnd(0.5, 0.9); releaseAttack(e); return; }
      stop(e);
      mobAttack(e, ai);
      return;
    }
    if (mem.t <= 0) { mem.ph = 0; mem.t = rnd(o.wait[0], o.wait[1]); releaseAttack(e); m.engaging = false; return; }
    moveTo(e, t.x, t.y, o.burst, t); m.face = NaN;
    return;
  }
  m.engaging = false;
  if (mem.ph === 2) {
    m.moveX = -ux * 0.95 + uy * mem.sign * 0.45; m.moveY = -uy * 0.95 - ux * mem.sign * 0.45;
    if (!walkable(e.x + m.moveX, e.y + m.moveY, e.radius)) { m.moveX = uy * mem.sign; m.moveY = -ux * mem.sign; }
    if (mem.t <= 0 || d > o.ring + 0.8) { mem.ph = 0; mem.t = rnd(o.wait[0], o.wait[1]); if (G.rng.chance(0.4)) mem.sign = -mem.sign; }
    return;
  }
  const own = Math.atan2(-dy, -dx);
  const k = requestSlot(e, t, o.behind ? t.facing + Math.PI : o.front ? t.facing : own);
  if (k < 0) { if (d > o.ring + 6) moveTo(e, t.x, t.y, 1, t); else orbit(e, t, o.ring + 2.2, mem.sign, 0.5); return; }
  const sa = k * (TAU / 8), aerr = angDiff(own, sa);
  if (d > o.ring + 3 || mem.stk > 0 || !los(e.x, e.y, t.x, t.y, SOLID_MOVE)) { moveTo(e, t.x + Math.cos(sa) * o.ring, t.y + Math.sin(sa) * o.ring, 1, t); m.face = NaN; }
  else if (o.circle) orbit(e, t, o.ring, mem.sign, o.circle);
  else if (Math.abs(aerr) > 0.3) orbit(e, t, o.ring, aerr > 0 ? 1 : -1, 0.95);
  else { const err = clamp(d - o.ring, -1, 1); m.moveX = ux * err * 0.8; m.moveY = uy * err * 0.8; }
  const inPos = (o.circle ? true : Math.abs(aerr) < 0.7) && d < o.ring + 1.3;
  if ((inPos ? mem.t <= 0 : mem.t <= -2.5 && d < o.ring + 3) && mobReady(e, ai) && requestAttack(e, t, atk)) {
    mem.ph = 1; mem.t = 2.2; mem.feint = o.feint && G.rng.chance(o.feint) ? 1 : 0;
  }
}
export interface RangedOpt { want: number; atk?: number; strafe?: number }
/** Keep a distance with a clear line, strafe, give ground when pressed. Returns true if it started the shot. */
export function ranged(e: Ent, t: Ent, dt: number, o: RangedOpt): boolean {
  const m = e.mob!, mem = m.mem, ai = o.atk ?? 0, atk = m.def.attacks[ai];
  const dx = t.x - e.x, dy = t.y - e.y, d = Math.hypot(dx, dy) || 0.001, ux = dx / d, uy = dy / d;
  mem.t -= dt; m.engaging = false;
  if (mem.t <= 0) { mem.t = rnd(1.2, 2.6); mem.sign = -mem.sign; }
  const sight = los(e.x, e.y, t.x, t.y);
  if (!sight || d > o.want + 4) { moveTo(e, t.x, t.y, 1, t); return false; }
  m.face = Math.atan2(dy, dx);
  if (d < o.want - 2.5) moveAway(e, t.x, t.y, 1.1);
  else {
    let tx = -uy * mem.sign, ty = ux * mem.sign;
    if (!walkable(e.x + tx * 0.9, e.y + ty * 0.9, e.radius)) { mem.sign = -mem.sign; tx = -tx; ty = -ty; }
    const radial = d > o.want + 1.5 ? 0.9 : d < o.want - 1 ? -0.7 : 0, sp = o.strafe ?? 0.5;
    m.moveX = tx * sp + ux * radial; m.moveY = ty * sp + uy * radial;
  }
  m.face = Math.atan2(dy, dx);
  if (atk && mobReady(e, ai) && d <= (atk.maxRange ?? atk.range) && d >= (atk.minRange ?? 0) && requestAttack(e, t, atk)) {
    const lead = atk.shape === 'shot' ? 0.22 : 0;
    if (mobAttack(e, ai, Math.atan2(t.y + t.vy * lead - e.y, t.x + t.vx * lead - e.x))) return true;
    releaseAttack(e);
  }
  return false;
}

declare module '../core/types' {
  interface GameEvents {
    /** something audible happened (combat, kills, lamps, howls) — idle mobs within r investigate */
    noise: { x: number; y: number; r: number; kind: string };
  }
}
