// Enemy definitions and AI. Perception, attack tokens, context steering, roles, light attraction.
import { Ent, K, AS, TEAM, PS } from './ent';
import type { World, Hit } from './world';
import { clamp, angDiff, TAU, turnToward, dist } from './util';
import { spawnProj, spawnArea, dropLoot } from './objs';
import { rollItem } from './items';
import { POI } from './map';

export interface Atk { range: number; wind: number; act: number; rec: number; cd: number; dmg: number; shape: 'arc' | 'circle' | 'line'; width: number; lunge: number; reach?: number; anim?: string; kb?: number; heavy?: boolean; sfx?: string; unblockable?: boolean; shock?: number; poison?: number; track?: number }
export interface EnemyDef {
  name: string; model: string; team: number; hp: number; r: number; h?: number; mass?: number; speed: number; poise: number; xp: number;
  flying?: boolean; boss?: boolean; pal?: number; sight: number; stag: number; hitSfx: string;
  armorFront?: number; lightDrawn?: boolean; aquatic?: boolean; flinch?: boolean; tokenW: number; ring: number;
  atks: Atk[]; brain: (w: World, e: Ent, dt: number) => void; init?: (w: World, e: Ent) => void;
  loot: { brass: [number, number]; mats: [string, number][]; gear: number };
  tier?: number; card?: string; walkAnim?: string;
  /** boss phase gates (fractions of max health): a blow cannot carry it past one; it shrugs, throws everyone back and changes its tune */
  gates?: number[]; onGate?: (w: World, e: Ent, n: number) => void;
}

// ------------------------------------------------------------------ shared helpers
const DIRS = 12;
const dcos: number[] = [], dsin: number[] = [];
for (let i = 0; i < DIRS; i++) { dcos.push(Math.cos((i / DIRS) * TAU)); dsin.push(Math.sin((i / DIRS) * TAU)); }
const interest = new Float32Array(DIRS), danger = new Float32Array(DIRS);

/** Context steering toward (tx,ty). Returns chosen unit direction in e.ai.dirX/dirY. */
export function steer(w: World, e: Ent, tx: number, ty: number, avoidWater = true, sepR = 1.1) {
  const ai = e.ai!; const dx = tx - e.x, dy = ty - e.y; const dl = Math.hypot(dx, dy) || 1; const ux = dx / dl, uy = dy / dl;
  for (let i = 0; i < DIRS; i++) {
    const d = dcos[i] * ux + dsin[i] * uy; interest[i] = Math.max(0, d * 0.5 + 0.5);
    danger[i] = 0;
    if (!e.flying) {
      const px = e.x + dcos[i] * (e.r + 0.7), py = e.y + dsin[i] * (e.r + 0.7);
      if (w.zone.solidAt(px, py)) danger[i] = 1;
      else if (w.zone.solidAt(e.x + dcos[i] * (e.r + 1.4), e.y + dsin[i] * (e.r + 1.4))) danger[i] = 0.45;
      else if (avoidWater && w.depthAt(px, py) > 0.55) danger[i] = 0.9;
    }
  }
  // separation from other bodies
  for (const o of w.near(e.x, e.y, sepR + e.r)) {
    if (o === e || !o.alive || o.flying !== e.flying || (o.k !== K.Enemy && o.k !== K.Player && o.k !== K.Npc)) continue;
    const ox = o.x - e.x, oy = o.y - e.y; const od = Math.hypot(ox, oy) || 0.01; const k = clamp(1 - (od - e.r - o.r) / sepR, 0, 1) * (o.k === K.Enemy ? 0.75 : 0.4);
    for (let i = 0; i < DIRS; i++) { const d = (dcos[i] * ox + dsin[i] * oy) / od; if (d > 0.3) danger[i] = Math.max(danger[i], d * k); }
  }
  // hazards (fire, poison) for anything that isn't mindless
  let lo = 2; for (let i = 0; i < DIRS; i++) if (danger[i] < lo) lo = danger[i];
  let best = -1, bs = -1;
  for (let i = 0; i < DIRS; i++) {
    if (danger[i] > lo + 0.25) continue;
    // inertia: prefer the previous direction slightly
    const s = interest[i] + 0.12 * (dcos[i] * ai.dirX + dsin[i] * ai.dirY) - danger[i] * 0.5;
    if (s > bs) { bs = s; best = i; }
  }
  if (best < 0) { ai.dirX = ux; ai.dirY = uy; return; }
  ai.dirX = dcos[best]; ai.dirY = dsin[best];
}

function go(w: World, e: Ent, speed: number, dt: number, faceMove = true) {
  const ai = e.ai!; const sp = speed * (e.slow > 0 ? 0.6 : 1) * (e.snare > 0 ? 0 : 1) * (ai.t3 > 0 ? 1.25 : 1) * (e.s === 'frenzied' ? 1.3 : 1) * (e.data.rushT > w.time ? 1.45 : 1);
  e.vx = ai.dirX * sp; e.vy = ai.dirY * sp;
  w.move(e, e.vx * dt, e.vy * dt);
  if (faceMove && sp > 0.1) e.face = turnToward(e.face, Math.atan2(ai.dirY, ai.dirX), 10 * dt);
}

// --- A* on the tile grid (used when the straight line is blocked)
const openX = new Int16Array(4096), openY = new Int16Array(4096), openF = new Float32Array(4096);
export function findPath(w: World, sx: number, sy: number, tx: number, ty: number, maxExp = 900, aquatic = false): number[] | null {
  const z = w.zone; const W = z.w;
  const blocked = (x: number, y: number) => {
    if (x < 1 || y < 1 || x >= z.w - 1 || y >= z.h - 1) return true;
    const s = z.solid; const o = (y * 2) * W * 2 + x * 2;
    if (s[o] || s[o + 1] || s[o + W * 2] || s[o + W * 2 + 1]) return true;
    if (!aquatic && !z.interior && w.tide - z.elev[y * W + x] > 0.55) return true;
    return false;
  };
  const sxi = sx | 0, syi = sy | 0; let txi = tx | 0, tyi = ty | 0;
  if (blocked(txi, tyi)) { // nearest free neighbour of the goal
    let found = false;
    for (let r = 1; r <= 3 && !found; r++) for (let oy = -r; oy <= r && !found; oy++) for (let ox = -r; ox <= r; ox++) if (!blocked(txi + ox, tyi + oy)) { txi += ox; tyi += oy; found = true; break; }
    if (!found) return null;
  }
  const g = new Map<number, number>(), came = new Map<number, number>();
  let n = 0; const push = (x: number, y: number, f: number) => { if (n >= 4096) return; openX[n] = x; openY[n] = y; openF[n] = f; n++; };
  const key = (x: number, y: number) => y * W + x;
  g.set(key(sxi, syi), 0); push(sxi, syi, 0);
  let exp = 0;
  while (n > 0 && exp++ < maxExp) {
    let bi = 0; for (let i = 1; i < n; i++) if (openF[i] < openF[bi]) bi = i;
    const cx = openX[bi], cy = openY[bi]; n--; openX[bi] = openX[n]; openY[bi] = openY[n]; openF[bi] = openF[n];
    if (cx === txi && cy === tyi) {
      const path: number[] = []; let k = key(cx, cy);
      while (k !== key(sxi, syi)) { path.push((k % W) + 0.5, Math.floor(k / W) + 0.5); const p = came.get(k); if (p === undefined) break; k = p; }
      // reverse pairs
      const out: number[] = []; for (let i = path.length - 2; i >= 0; i -= 2) out.push(path[i], path[i + 1]);
      return out;
    }
    const cg = g.get(key(cx, cy))!;
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      if (!ox && !oy) continue; const nx = cx + ox, ny = cy + oy;
      if (blocked(nx, ny)) continue;
      if (ox && oy && (blocked(cx + ox, cy) || blocked(cx, cy + oy))) continue;
      const ng = cg + (ox && oy ? 1.414 : 1); const k = key(nx, ny); const og = g.get(k);
      if (og !== undefined && og <= ng) continue;
      g.set(k, ng); came.set(k, key(cx, cy)); push(nx, ny, ng + Math.hypot(txi - nx, tyi - ny));
    }
  }
  return null;
}

/** Move toward a point, pathing around obstacles when the direct line is blocked. */
export function moveTo(w: World, e: Ent, tx: number, ty: number, speed: number, dt: number, faceMove = true, aquatic = false) {
  const ai = e.ai!;
  let gx = tx, gy = ty;
  if (!e.flying) {
    ai.pathT -= dt;
    const direct = w.los(e.x, e.y, tx, ty, false);
    if (direct) { ai.path = null; }
    else {
      if (!ai.path || ai.pathT <= 0) { ai.path = findPath(w, e.x, e.y, tx, ty, 700, aquatic); ai.pathI = 0; ai.pathT = 0.8 + (e.id % 7) * 0.05; }
      if (ai.path) {
        while (ai.pathI < ai.path.length - 2 && Math.hypot(ai.path[ai.pathI] - e.x, ai.path[ai.pathI + 1] - e.y) < 0.7) ai.pathI += 2;
        // skip ahead when a later node is directly reachable
        if (ai.pathI < ai.path.length - 2 && w.los(e.x, e.y, ai.path[ai.pathI + 2], ai.path[ai.pathI + 3], false)) ai.pathI += 2;
        if (ai.pathI < ai.path.length) { gx = ai.path[ai.pathI]; gy = ai.path[ai.pathI + 1]; }
      }
    }
  }
  steer(w, e, gx, gy, !aquatic);
  go(w, e, speed, dt, faceMove);
}

function canSee(w: World, e: Ent, t: Ent, range: number) {
  if (w.story.stage === 'wake') range *= 0.5; // nothing hunts you while you are still finding your feet
  if (w.fog > 0.05 && !w.zone.interior) range *= 1 - 0.45 * w.fog;
  const d = Math.hypot(t.x - e.x, t.y - e.y);
  if (d > range) return false;
  if (d < 2.2) return true;
  if (t.pl && t.pl.buffs.ink > 0) return false;
  const front = Math.abs(angDiff(e.face, Math.atan2(t.y - e.y, t.x - e.x))) < 1.9;
  if (!front && d > 3.5) return false;
  return w.los(e.x, e.y, t.x, t.y, true);
}

/** Choose a target: lures first for light-drawn things, else nearest visible hostile (players preferred). */
function acquire(w: World, e: Ent, def: EnemyDef, dt: number) {
  const ai = e.ai!;
  ai.think -= dt; if (ai.think > 0) return; ai.think = 0.2;
  // lures
  ai.lureId = 0;
  if (def.lightDrawn && !ai.boss) {
    let bd = 12;
    for (const a of w.ents) { if (a.k !== K.Area || !a.data?.lure || !a.alive) continue; const d = Math.hypot(a.x - e.x, a.y - e.y); if (d < bd) { bd = d; ai.lureId = a.id; } }
    if (ai.lureId) { e.dazzle = Math.max(e.dazzle, 0.4); if (ai.st === AS.Idle || ai.st === AS.Wander || ai.st === AS.Suspect) setSt(e, AS.Chase); return; }
  }
  const cur = w.get(ai.tgt);
  if (cur && (!cur.alive || (cur.pl && (cur.pl.ps === PS.Down || cur.pl.ps === PS.Washed)))) ai.tgt = 0;
  let best: Ent | null = null, bs = 1e9;
  const sightK = w.zone.id === 'deeps' ? 1.6 : 1; // nothing down there stands and watches you from across the cave
  const range = (ai.st === AS.Idle || ai.st === AS.Wander ? def.sight : def.sight * 1.5) * sightK;
  for (const p of w.players) {
    if (!p.alive || p.pl!.ps === PS.Down || p.pl!.ps === PS.Washed) continue;
    const sneak = p.pl!.walkT > 0 && (ai.st === AS.Idle || ai.st === AS.Wander) ? 0.55 : 1;
    if (!canSee(w, e, p, range * sneak)) continue;
    const d = Math.hypot(p.x - e.x, p.y - e.y) - (p.id === ai.tgt ? 2 : 0) - (p.id === ai.aggroBy ? 3 : 0);
    if (d < bs) { bs = d; best = p; }
  }
  // other factions and pets/turrets
  if (!ai.boss) for (const o of w.near(e.x, e.y, Math.min(range, 8))) {
    if (o === e || !o.alive || o.k === K.Player || !w.hostile(e, o) || (o.k !== K.Enemy && o.k !== K.Pet && o.k !== K.Turret && o.k !== K.Npc)) continue;
    if (o.ai && o.ai.st === AS.Hidden) continue;
    const d = Math.hypot(o.x - e.x, o.y - e.y) + (o.k === K.Enemy ? 3.5 : 1.5) - (o.id === ai.tgt ? 2 : 0);
    if (d < bs) { bs = d; best = o; }
  }
  if (best) {
    ai.seenX = best.x; ai.seenY = best.y; ai.seenT = 0;
    if (ai.st === AS.Idle || ai.st === AS.Wander || ai.st === AS.Suspect) {
      const d = Math.hypot(best.x - e.x, best.y - e.y);
      ai.alert += 0.2 * (2.2 - clamp(d / def.sight, 0, 1) * 1.6) * (best.k === K.Player ? 1 : 2);
      if (ai.alert >= 1) { ai.tgt = best.id; alertGroup(w, e, best); setSt(e, AS.Chase); w.emit({ t: 'alert', x: e.x, y: e.y, z: e.h + 0.4, id: e.id, s: def.model }); if (e.def.startsWith('w_') && best.k === K.Player && w.rng.chance(0.22) && (w.flags.wbarkT ?? 0) < w.time) { w.flags.wbarkT = w.time + 14; w.emit({ t: 'bark', id: e.id, s: w.rng.pick(WEARER_LINES[e.def] ?? WEARER_LINES.w_deck), x: e.x, y: e.y }); } w.sfx(def.team === TEAM.BLOOM ? 'wearer_moan' : e.def === 'gull' ? 'gull_cry' : e.def === 'eel' ? 'eel_hiss' : 'crab_click', e.x, e.y, 0.6); }
      else if (ai.st !== AS.Suspect && ai.alert > 0.25) { setSt(e, AS.Suspect); w.emit({ t: 'suspect', x: e.x, y: e.y, z: e.h + 0.4, id: e.id }); }
    } else ai.tgt = best.id;
  } else {
    ai.seenT += 0.2;
    if (ai.st === AS.Idle || ai.st === AS.Wander || ai.st === AS.Suspect) ai.alert = Math.max(0, ai.alert - 0.06);
  }
}
function alertGroup(w: World, e: Ent, tgt: Ent) {
  for (const o of w.near(e.x, e.y, w.zone.interior ? 11.5 : 8.5)) {
    if (o === e || o.k !== K.Enemy || !o.alive || o.team !== e.team || !o.ai) continue;
    if (o.ai.st === AS.Idle || o.ai.st === AS.Wander || o.ai.st === AS.Suspect) { o.ai.tgt = tgt.id; o.ai.alert = 1; o.ai.seenX = tgt.x; o.ai.seenY = tgt.y; o.ai.seenT = 0; setSt(o, AS.Chase); o.ai.stT = -0.15 - (o.id % 5) * 0.08; }
  }
}
export function setSt(e: Ent, st: AS) { const ai = e.ai!; ai.st = st; ai.stT = 0; }

function tokenCap(w: World) { let top = 1; for (const p of w.players) top = Math.max(top, p.pl!.char.level); return 2 + (w.players.length > 1 ? 1 : 0) + (w.players.length > 2 ? 1 : 0) + (top >= 7 ? 1 : 0); }
function takeToken(w: World, e: Ent, def: EnemyDef, tgtId: number) {
  const ai = e.ai!; if (ai.token) return true;
  const used = w.tokens.get(tgtId) ?? 0;
  if (used + def.tokenW > tokenCap(w) + 0.01) return false;
  w.tokens.set(tgtId, used + def.tokenW); ai.token = true; ai.flag = tgtId; return true;
}
export function releaseToken(w: World, e: Ent, def: EnemyDef) {
  const ai = e.ai!; if (!ai.token) return; ai.token = false;
  w.tokens.set(ai.flag, Math.max(0, (w.tokens.get(ai.flag) ?? 0) - def.tokenW));
}

function strike(w: World, e: Ent, def: EnemyDef, a: Atk, dirX: number, dirY: number) {
  const ai = e.ai!; const lvlMul = 1 + (ai.lvl - 1) * 0.13;
  const range = a.range;
  const cx = a.shape === 'circle' ? e.x + dirX * (a.reach ?? range) : e.x, cy = a.shape === 'circle' ? e.y + dirY * (a.reach ?? range) : e.y;
  for (const t of w.near(cx, cy, (a.shape === 'circle' ? a.width : range) + 0.4).slice()) {
    if (t === e || !t.alive || ai.hitIds.includes(t.id)) continue;
    if (!(w.hostile(e, t) || (t.k === K.Area))) continue;
    if (t.k === K.Area || t.k === K.Drop || t.k === K.Proj) continue;
    const tx = t.x - e.x, ty = t.y - e.y; const d = Math.hypot(tx, ty);
    let ok = false;
    if (a.shape === 'arc') ok = d <= range + t.r && (d < e.r + t.r + 0.2 || Math.abs(angDiff(Math.atan2(dirY, dirX), Math.atan2(ty, tx))) <= a.width);
    else if (a.shape === 'line') { const al = tx * dirX + ty * dirY, pp = Math.abs(tx * -dirY + ty * dirX); ok = al >= -0.2 && al <= range + t.r && pp <= a.width + t.r; }
    else ok = Math.hypot(t.x - cx, t.y - cy) <= a.width + t.r;
    if (!ok) continue;
    ai.hitIds.push(t.id);
    const h: Hit = { dmg: a.dmg * lvlMul * ([0.78, 1, 1.15][w.flags.diff ?? 1] ?? 1) * (ai.boss ? 1 : 1.18) * (e.data.steel > w.time && !ai.boss ? 1.2 : 1) * (ai.elite ? 1.3 : 1) * (ai.t3 > 0 ? 1.2 : 1) * (t.k === K.Enemy ? 2.5 : 1), kb: a.kb ?? 4, dx: dirX, dy: dirY, kind: a.shape === 'circle' ? 'slam' : 'melee', heavy: a.heavy, unblockable: a.unblockable, poise: 30 };
    if (a.shock && (t.wet > 0 || a.shock > 1)) h.shock = 1;
    if (a.poison) h.poison = a.poison;
    if (w.damage(e, t, h) > 0 && e.s === 'leeching') { e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.12); w.emit({ t: 'heal', x: e.x, y: e.y, a: 0, id: e.id }); }
  }
}

// ------------------------------------------------------------------ generic fighter brain
interface FighterOpts { weave?: boolean; block?: number; superArmor?: boolean; keepRange?: [number, number]; ranged?: boolean; onWind?: (w: World, e: Ent, a: Atk) => void; onStrike?: (w: World, e: Ent, a: Atk) => boolean | void; pickAtk?: (w: World, e: Ent, d: number) => number; idle?: (w: World, e: Ent, dt: number) => boolean }

function wander(w: World, e: Ent, def: EnemyDef, dt: number) {
  const ai = e.ai!;
  if (ai.st === AS.Idle) {
    e.anim = 'idle'; e.animT += dt; e.frame = -1; e.vx = e.vy = 0;
    if (ai.stT > 2.5 + (e.id % 5) * 0.7) { const an = w.rng.range(0, TAU), r = w.rng.range(1.5, 5); ai.wx = ai.homeX + Math.cos(an) * r; ai.wy = ai.homeY + Math.sin(an) * r; if (w.zone.free(ai.wx, ai.wy, e.r) && w.depthAt(ai.wx, ai.wy) < 0.4) setSt(e, AS.Wander); else ai.stT = 1; }
  } else {
    e.anim = def.walkAnim ?? 'move'; e.animT += dt * 0.6; e.frame = -1;
    steer(w, e, ai.wx, ai.wy); go(w, e, def.speed * 0.4, dt);
    if (Math.hypot(ai.wx - e.x, ai.wy - e.y) < 0.6 || ai.stT > 4) setSt(e, AS.Idle);
  }
}

function fighter(w: World, e: Ent, dt: number, def: EnemyDef, o: FighterOpts = {}) {
  const ai = e.ai!;
  ai.stT += dt; if (ai.atkCd > 0) ai.atkCd -= dt; if (ai.t3 > 0) ai.t3 -= dt;
  // poise regen
  if (e.poise < e.maxPoise && ai.st !== AS.Stagger) e.poise = Math.min(e.maxPoise, e.poise + e.maxPoise * 0.25 * dt);
  if (ai.st === AS.Stagger) {
    e.anim = def.model === 'scuttler' && ai.t2 > 0 ? 'flip' : 'hit'; e.animT += dt; e.frame = def.model === 'scuttler' && ai.t2 > 0 ? -1 : Math.min(1, Math.floor(ai.stT * 8)); e.vx = e.vy = 0;
    e.stagT -= dt; if (e.stagT <= 0) { e.poise = e.maxPoise; ai.t2 = 0; setSt(e, AS.Chase); ai.atkCd = Math.max(ai.atkCd, 0.4); e.data.steel = w.time + 3; /* comes up swinging: its next blow will not be knocked aside */ }
    return;
  }
  acquire(w, e, def, dt);
  const walk = def.walkAnim ?? 'move';
  if (ai.st === AS.Idle || ai.st === AS.Wander) {
    // the Bloom follows light: when the lighthouse beam passes over an idle Wearer it stops, and turns to look
    if (def.lightDrawn && w.zone.id === 'overworld' && w.flags.ending !== 3 && w.isNight()) {
      const lx = POI.candle[0], ly = POI.candle[1]; const dx = e.x - lx, dy = e.y - ly;
      if ((w.tick + e.id) % 6 === 0 && dx * dx + dy * dy < 110 * 110 && Math.abs(angDiff(Math.atan2(dy, dx), w.beamAngle())) < 0.11) { e.data.beamT = w.time + 2.4; if (!w.story.hints.scene_stare && w.nearestPlayer(e.x, e.y, 11)) w.story.say('stare', [['you', 'When the beam passes over them, they stop. Every one. They turn and look at it.'], ['you', 'Thirty years of that lamp. It is all they know how to want.']], undefined, true); }
      if (e.data.beamT > w.time) { e.vx = e.vy = 0; e.anim = 'idle'; e.animT += dt * 0.5; e.frame = -1; e.face = turnToward(e.face, Math.atan2(-dy, -dx), 3 * dt); return; }
    }
    if (o.idle && o.idle(w, e, dt)) return; wander(w, e, def, dt); return;
  }
  if (ai.st === AS.Suspect) {
    e.anim = 'idle'; e.animT += dt; e.frame = -1; e.face = turnToward(e.face, Math.atan2(ai.seenY - e.y, ai.seenX - e.x), 5 * dt);
    if (ai.stT > 1.2 && ai.alert < 0.25) setSt(e, AS.Idle);
    return;
  }
  // lure handling
  const lure = ai.lureId ? w.get(ai.lureId) : null;
  let tgt = lure ?? w.get(ai.tgt) ?? null;
  if (ai.st === AS.Return) {
    releaseToken(w, e, def);
    e.anim = walk; e.animT += dt; e.frame = -1; moveTo(w, e, ai.homeX, ai.homeY, def.speed * 0.9, dt);
    e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.15 * dt);
    if (Math.hypot(ai.homeX - e.x, ai.homeY - e.y) < 1.2 || ai.stT > 14) { setSt(e, AS.Idle); ai.alert = 0; }
    if (tgt && ai.stT > 1.5 && Math.hypot(tgt.x - e.x, tgt.y - e.y) < def.sight * 0.6) setSt(e, AS.Chase);
    return;
  }
  if (ai.st === AS.Flee) {
    releaseToken(w, e, def);
    e.anim = walk; e.animT += dt * 1.3; e.frame = -1;
    const fx = tgt ? e.x + (e.x - tgt.x) * 3 : ai.homeX, fy = tgt ? e.y + (e.y - tgt.y) * 3 : ai.homeY;
    steer(w, e, fx, fy); go(w, e, def.speed * 1.15, dt);
    if (ai.stT > 2.6) setSt(e, AS.Chase);
    return;
  }
  if (!tgt) {
    releaseToken(w, e, def);
    // search last known position, then give up
    if (ai.st === AS.Windup || ai.st === AS.Strike || ai.st === AS.Recover) { /* finish the swing */ } else {
      if (ai.seenT < 6 && Math.hypot(ai.seenX - e.x, ai.seenY - e.y) > 1) { e.anim = walk; e.animT += dt; e.frame = -1; moveTo(w, e, ai.seenX, ai.seenY, def.speed * 0.8, dt); }
      else if (ai.seenT < 6) { e.anim = 'idle'; e.animT += dt; e.frame = -1; e.face += dt * 2.5 * ai.strafe; }
      else setSt(e, AS.Return);
      return;
    }
  }
  const dx = tgt ? tgt.x - e.x : Math.cos(e.face), dy = tgt ? tgt.y - e.y : Math.sin(e.face); const d = Math.hypot(dx, dy) || 0.01;
  const reach = tgt ? d - tgt.r : d;
  // leash
  if (!ai.boss && !lure && Math.hypot(e.x - ai.homeX, e.y - ai.homeY) > 34 && !w.flags.surge) { setSt(e, AS.Return); return; }
  switch (ai.st) {
    case AS.Chase: case AS.Circle: {
      if (ai.stT < 0) { e.anim = 'idle'; e.animT += dt; e.frame = -1; e.face = turnToward(e.face, Math.atan2(dy, dx), 8 * dt); return; }
      const ai2 = ai; const a = def.atks[ai.atk % def.atks.length];
      e.anim = walk; e.animT += dt; e.frame = -1;
      if (o.keepRange) {
        // ranged kiter: hold a band, back off when pressed
        const [lo, hi] = o.keepRange;
        const los = tgt ? w.los(e.x, e.y, tgt.x, tgt.y, true) : false;
        if (reach < lo) { steer(w, e, e.x - dx, e.y - dy); go(w, e, def.speed, dt, false); e.face = turnToward(e.face, Math.atan2(dy, dx), 9 * dt); }
        else if (reach > hi || !los) moveTo(w, e, tgt!.x, tgt!.y, def.speed, dt);
        else { // strafe
          steer(w, e, e.x - dy * ai.strafe, e.y + dx * ai.strafe); go(w, e, def.speed * 0.5, dt, false); e.face = turnToward(e.face, Math.atan2(dy, dx), 9 * dt);
          if (w.rng.chance(dt * 0.3)) ai.strafe = -ai.strafe;
        }
        if (ai.atkCd <= 0 && reach <= hi + 1 && reach >= lo * 0.6 && los && tgt && takeToken(w, e, def, tgt.id)) { ai.hitIds.length = 0; setSt(e, AS.Windup); if (o.onWind) o.onWind(w, e, a); }
        return;
      }
      if (lure) { // mill around the light
        if (reach > 1.4) moveTo(w, e, tgt!.x, tgt!.y, def.speed * 0.9, dt); else { e.anim = 'idle'; e.vx = e.vy = 0; e.face = turnToward(e.face, Math.atan2(dy, dx), 6 * dt); }
        return;
      }
      const engage = a.range * 0.82 + (a.lunge > 0 ? a.lunge * 0.5 : 0);
      if (reach > def.ring + 2.5) { releaseToken(w, e, def); moveTo(w, e, tgt!.x, tgt!.y, def.speed, dt); return; }
      const has = ai.atkCd <= 0 && tgt && (tgt.k !== K.Player || e.data.rushT > w.time || takeToken(w, e, def, tgt.id)); // something shot from out of reach does not wait its turn
      if (has) {
        ai2.st = AS.Chase;
        // a turn it cannot use (blocked by a rock, a hull, its own pack) goes back to the pack after a few seconds
        if (reach > engage && tgt && tgt.k === K.Player) { e.data.tokHold = (e.data.tokHold ?? 0) + dt; if (e.data.tokHold > 3.2) { e.data.tokHold = 0; releaseToken(w, e, def); ai.atkCd = 1.2 + (e.id % 5) * 0.2; return; } } else e.data.tokHold = 0;
        if (reach > engage) {
          if (o.weave && reach > 2.2) { // crabs come in sideways
            const ang = Math.atan2(dy, dx) + ai.strafe * 0.9 * Math.sin(w.time * 2.4 + e.id); steer(w, e, e.x + Math.cos(ang) * 3, e.y + Math.sin(ang) * 3); go(w, e, def.speed, dt, false); e.face = turnToward(e.face, Math.atan2(dy, dx), 8 * dt);
          } else moveTo(w, e, tgt!.x, tgt!.y, def.speed, dt);
        } else {
          ai.atk = o.pickAtk ? o.pickAtk(w, e, reach) : ai.atk; ai.hitIds.length = 0; setSt(e, AS.Windup);
          const a2 = def.atks[ai.atk % def.atks.length]; if (o.onWind) o.onWind(w, e, a2);
          w.emit({ t: 'tell', x: e.x, y: e.y, z: e.h, id: e.id, a: a2.wind, s: a2.heavy ? 'heavy' : 'light' });
        }
      } else {
        // no token: circle on the ring at our slot, never beeline
        ai2.st = AS.Circle;
        const base = Math.atan2(-dy, -dx); ai.slot += ai.strafe * dt * 0.5;
        const sa = base + Math.sin(ai.slot) * 1.3 + ai.strafe * 0.5;
        const rx = tgt!.x + Math.cos(sa) * def.ring, ry = tgt!.y + Math.sin(sa) * def.ring;
        steer(w, e, rx, ry); go(w, e, def.speed * (reach < def.ring - 0.8 ? 0.9 : 0.6), dt, false);
        e.face = turnToward(e.face, Math.atan2(dy, dx), 8 * dt);
        if (w.rng.chance(dt * 0.25)) ai.strafe = -ai.strafe;
      }
      break;
    }
    case AS.Windup: {
      const a = def.atks[ai.atk % def.atks.length]; const wind = a.wind * (ai.elite ? 0.9 : 1) * (ai.boss ? (e.def === 'duelist' ? 1.25 : 1.08) : 1.12);
      e.anim = a.anim ?? 'atk'; e.frame = ai.stT < wind * 0.4 ? 0 : 1; e.vx = e.vy = 0;
      if (tgt && ai.stT < wind - (a.track ?? 0.15)) e.face = turnToward(e.face, Math.atan2(dy, dx), 7 * dt);
      if (ai.stT >= wind) { ai.dirX = Math.cos(e.face); ai.dirY = Math.sin(e.face); setSt(e, AS.Strike); w.sfx(a.sfx ?? 'swing_light', e.x, e.y, 0.7); if (o.onStrike && o.onStrike(w, e, a)) { /* custom strike handled */ } }
      break;
    }
    case AS.Strike: {
      const a = def.atks[ai.atk % def.atks.length];
      e.anim = a.anim ?? 'atk'; e.frame = 2 + Math.min(1, Math.floor(ai.stT / a.act * 2));
      if (a.lunge) { const v = a.lunge / a.act; w.move(e, ai.dirX * v * dt, ai.dirY * v * dt); }
      if (!o.ranged) strike(w, e, def, a, ai.dirX, ai.dirY);
      if (ai.stT >= a.act) { setSt(e, AS.Recover); if (a.shape === 'circle') w.emit({ t: 'slam', x: e.x + ai.dirX * (a.reach ?? a.range), y: e.y + ai.dirY * (a.reach ?? a.range), a: a.width }); }
      break;
    }
    case AS.Recover: {
      const a = def.atks[ai.atk % def.atks.length];
      e.anim = a.anim ?? 'atk'; e.frame = 4 + Math.min(1, Math.floor(ai.stT / a.rec * 2)); e.vx = e.vy = 0;
      if (ai.stT >= a.rec) { releaseToken(w, e, def); ai.atkCd = a.cd * (0.8 + w.rng.next() * 0.5) * (e.s === 'frenzied' ? 0.5 : 1); ai.atk++; setSt(e, AS.Chase); if (w.rng.chance(0.5)) ai.strafe = -ai.strafe; }
      break;
    }
  }
}

// ------------------------------------------------------------------ specific brains
function brainScuttler(w: World, e: Ent, dt: number) {
  const ai = e.ai!; const def = ENEMIES[e.def];
  if (ai.st === AS.Hidden) { // burrowed ambusher
    e.sink = 0.55; e.anim = 'idle'; e.frame = 0; ai.stT += dt;
    const p = w.nearestPlayer(e.x, e.y, 3.2);
    if (p || e.hp < e.maxHp) { setSt(e, AS.Chase); ai.stT = -0.45; ai.alert = 1; ai.tgt = p ? p.id : 0; w.emit({ t: 'burst', x: e.x, y: e.y, s: 'sand' }); w.sfx('crab_click', e.x, e.y); }
    return;
  }
  // pack trick: while its mates keep you busy, one dives under the sand and comes up behind you
  const d = e.data;
  if (d.tun) {
    const tg = w.get(ai.tgt); d.tun.t -= dt; e.sink = Math.min(0.74, e.sink + dt * 3); e.invuln = 0.15; e.vx = e.vy = 0; e.anim = 'idle'; e.frame = 0;
    if (tg && tg.alive) { d.tun.x = tg.x - Math.cos(tg.face) * 1.5; d.tun.y = tg.y - Math.sin(tg.face) * 1.5; }
    const dx = d.tun.x - e.x, dy = d.tun.y - e.y, dl = Math.hypot(dx, dy) || 1; const sp = 6.2; if (dl > 0.25) w.move(e, dx / dl * Math.min(sp * dt, dl), dy / dl * Math.min(sp * dt, dl));
    if ((w.tick + e.id) % 3 === 0) w.emit({ t: 'dust', x: e.x, y: e.y, a: 6 });
    if (d.tun.t <= 0 || dl < 0.3 || w.depthAt(e.x, e.y) > 0.08) { d.tun = null; e.sink = 0.5; w.emit({ t: 'burst', x: e.x, y: e.y, s: 'sand' }); w.sfx('crab_click', e.x, e.y); setSt(e, AS.Chase); ai.stT = -0.3; ai.atkCd = 0.25; if (tg) e.face = Math.atan2(tg.y - e.y, tg.x - e.x); }
    return;
  }
  if (e.sink > 0) e.sink = Math.max(0, e.sink - dt * 2);
  if ((ai.st === AS.Chase || ai.st === AS.Circle) && !ai.token && !ai.elite && (w.tick + e.id * 7) % 40 === 0 && !(d.tunCd > w.time) && !w.flags.surge) {
    const tg = w.get(ai.tgt); const dd = tg ? Math.hypot(tg.x - e.x, tg.y - e.y) : 0;
    if (tg && tg.k === K.Player && dd > 2.6 && dd < 9 && w.depthAt(e.x, e.y) <= 0.02 && w.rng.chance(0.45)) { let mates = 0; for (const o of w.near(tg.x, tg.y, 5)) if (o !== e && o.alive && o.def === 'scuttler' && o.ai && o.ai.tgt === tg.id && !o.data.tun) mates++; if (mates >= 1) { d.tun = { t: 2.2, x: tg.x, y: tg.y }; d.tunCd = w.time + w.rng.range(9, 14); releaseToken(w, e, def); w.emit({ t: 'burst', x: e.x, y: e.y, s: 'sand' }); w.sfx('crab_click', e.x, e.y, 0.7); } else d.tunCd = w.time + 2; }
  }
  fighter(w, e, dt, def, { weave: true });
}
function brainFighter(w: World, e: Ent, dt: number) { fighter(w, e, dt, ENEMIES[e.def]); }

function brainUrchin(w: World, e: Ent, dt: number) {
  const ai = e.ai!; const def = ENEMIES[e.def]; ai.stT += dt; if (ai.atkCd > 0) ai.atkCd -= dt;
  if (ai.st === AS.Stagger) { e.anim = 'hit'; e.frame = Math.min(1, Math.floor(ai.stT * 6)); e.stagT -= dt; if (e.stagT <= 0) { e.poise = e.maxPoise; setSt(e, AS.Chase); } return; }
  acquire(w, e, def, dt);
  if (ai.st === AS.Idle || ai.st === AS.Wander) { wander(w, e, def, dt); if (e.anim === 'move') e.anim = 'roll'; return; }
  if (ai.st === AS.Suspect) { e.anim = 'idle'; e.animT += dt; e.frame = -1; if (ai.stT > 1.2 && ai.alert < 0.25) setSt(e, AS.Idle); return; }
  const tgt = w.get(ai.tgt);
  if (!tgt) { if (ai.st !== AS.Strike) { if (ai.seenT > 5) { setSt(e, AS.Idle); ai.alert = 0; } e.anim = 'idle'; e.animT += dt; e.frame = -1; return; } }
  const dx = tgt ? tgt.x - e.x : ai.dirX, dy = tgt ? tgt.y - e.y : ai.dirY; const d = Math.hypot(dx, dy) || 1;
  if (ai.st === AS.Chase || ai.st === AS.Circle) {
    e.anim = 'roll'; e.animT += dt * 0.5; e.frame = -1;
    if (d > 8 || !w.los(e.x, e.y, tgt!.x, tgt!.y, true)) moveTo(w, e, tgt!.x, tgt!.y, def.speed, dt);
    else if (ai.atkCd <= 0 && takeToken(w, e, def, tgt!.id)) { setSt(e, AS.Windup); w.emit({ t: 'tell', x: e.x, y: e.y, z: e.h, id: e.id, a: 0.7, s: 'heavy' }); }
    else { steer(w, e, e.x - dy * ai.strafe, e.y + dx * ai.strafe); go(w, e, def.speed * 0.5, dt); }
  } else if (ai.st === AS.Windup) {
    e.anim = 'atk'; e.frame = Math.floor(ai.stT * 12) % 4; e.vx = e.vy = 0;
    if (ai.stT < 0.55) { ai.dirX = dx / d; ai.dirY = dy / d; }
    if (ai.stT >= 0.75) { setSt(e, AS.Strike); ai.hitIds.length = 0; w.sfx('dodge', e.x, e.y); }
  } else if (ai.st === AS.Strike) {
    e.anim = 'roll'; e.animT += dt * 2.2; e.frame = -1;
    const hitWall = w.move(e, ai.dirX * 11.5 * dt, ai.dirY * 11.5 * dt);
    if ((w.tick & 3) === 0) w.emit({ t: 'dust', x: e.x, y: e.y, a: 1 });
    for (const t of w.near(e.x, e.y, e.r + 0.25).slice()) {
      if (t === e || !t.alive || ai.hitIds.includes(t.id) || !w.hostile(e, t) || (t.k !== K.Player && t.k !== K.Enemy && t.k !== K.Pet)) continue;
      ai.hitIds.push(t.id); w.damage(e, t, { dmg: def.atks[0].dmg * (1 + (ai.lvl - 1) * 0.13) * (t.k === K.Enemy ? 2.5 : 1), kb: 7, dx: ai.dirX, dy: ai.dirY, kind: 'melee', heavy: true });
    }
    if (hitWall) { // crashed: stunned and exposed
      releaseToken(w, e, def); e.stagT = 1.6; setSt(e, AS.Stagger); ai.atkCd = 1; w.emit({ t: 'shake', a: 0.3 }); w.sfx('hit_shell', e.x, e.y); w.emit({ t: 'burst', x: e.x, y: e.y, s: 'spark' });
    } else if (ai.stT > 1.25) { releaseToken(w, e, def); setSt(e, AS.Recover); }
  } else if (ai.st === AS.Recover) {
    e.anim = 'idle'; e.animT += dt; e.frame = -1; if (ai.stT > 0.9) { ai.atkCd = 1.6; setSt(e, AS.Chase); }
  } else setSt(e, AS.Chase);
}

function brainGull(w: World, e: Ent, dt: number) {
  const ai = e.ai!; const def = ENEMIES[e.def]; ai.stT += dt; if (ai.atkCd > 0) ai.atkCd -= dt;
  if (ai.st === AS.Stagger) { e.anim = 'hit'; e.frame = 1; e.z = Math.max(0, e.z - dt * 6); e.stagT -= dt; if (e.stagT <= 0) { setSt(e, AS.Chase); } return; }
  acquire(w, e, def, dt);
  const carrying = ai.t2 > 0;
  if (ai.st === AS.Idle || ai.st === AS.Wander || ai.st === AS.Suspect) {
    // perched or lazily circling home
    if ((e.id & 1) && !carrying) { e.z = Math.max(0, e.z - dt * 2); e.anim = e.z > 0.05 ? 'fly' : 'idle'; e.animT += dt; e.frame = -1; if (ai.st === AS.Suspect && ai.stT > 1.5 && ai.alert < 0.25) setSt(e, AS.Idle); return; }
    e.z = Math.min(2.4, e.z + dt * 2); e.anim = 'fly'; e.animT += dt; e.frame = -1;
    const an = w.time * 0.5 + e.id; ai.dirX = -Math.sin(an); ai.dirY = Math.cos(an);
    const hx = ai.homeX + Math.cos(an) * 5 - e.x, hy = ai.homeY + Math.sin(an) * 5 - e.y; const hl = Math.hypot(hx, hy) || 1; ai.dirX = hx / hl; ai.dirY = hy / hl;
    go(w, e, def.speed * 0.5, dt);
    if (carrying && ai.stT > 20) { ai.t2 = 0; }
    return;
  }
  const tgt = w.get(ai.tgt);
  if (!tgt) { if (ai.seenT > 4) { setSt(e, AS.Idle); ai.alert = 0; } e.anim = 'fly'; e.animT += dt; e.frame = -1; return; }
  const dx = tgt.x - e.x, dy = tgt.y - e.y; const d = Math.hypot(dx, dy) || 1;
  if (ai.st === AS.Chase || ai.st === AS.Circle) {
    e.z = Math.min(2.4, e.z + dt * 3); e.anim = 'fly'; e.animT += dt; e.frame = -1;
    // thieving: go for loose loot first
    if (!carrying && ai.atkCd <= 0.5) {
      for (const dr of w.ents) { if (dr.k !== K.Drop || !dr.alive || dr.t < 1.2 || dr.s === 'xp') continue; const dd = Math.hypot(dr.x - e.x, dr.y - e.y); if (dd < 9) { ai.wx = dr.x; ai.wy = dr.y; ai.lureId = dr.id; setSt(e, AS.Special); return; } }
    }
    const an = Math.atan2(-dy, -dx) + ai.strafe * 0.9; const rx = tgt.x + Math.cos(an) * 5.2, ry = tgt.y + Math.sin(an) * 5.2;
    const ox = rx - e.x, oy = ry - e.y; const ol = Math.hypot(ox, oy) || 1; ai.dirX = ox / ol; ai.dirY = oy / ol; go(w, e, def.speed, dt);
    if (ai.atkCd <= 0 && d < 8 && d > 3 && takeToken(w, e, def, tgt.id)) { setSt(e, AS.Windup); w.sfx('gull_cry', e.x, e.y); w.emit({ t: 'tell', x: e.x, y: e.y, z: e.z + 0.6, id: e.id, a: 0.5, s: 'light' }); }
  } else if (ai.st === AS.Special) { // steal a drop
    e.anim = 'fly'; e.animT += dt; e.frame = -1;
    const dr = w.get(ai.lureId);
    if (!dr || !dr.alive) { setSt(e, AS.Chase); ai.lureId = 0; return; }
    const ox = dr.x - e.x, oy = dr.y - e.y; const ol = Math.hypot(ox, oy) || 1; ai.dirX = ox / ol; ai.dirY = oy / ol; go(w, e, def.speed * 1.2, dt);
    e.z = Math.max(0.3, e.z - dt * 3);
    if (ol < 0.6) { ai.t2 = 1; e.data.stolen = ({ stolen: { s: dr.s, n: dr.n, item: dr.item, owner: dr.owner } }).stolen; dr.remove = true; dr.alive = false; w.emit({ t: 'steal', x: e.x, y: e.y, id: e.id }); w.sfx('gull_cry', e.x, e.y, 1); ai.lureId = 0; setSt(e, AS.Flee); }
  } else if (ai.st === AS.Flee) { // fly off with the loot, circle at a distance
    e.z = Math.min(2.6, e.z + dt * 3); e.anim = 'fly'; e.animT += dt * 1.3; e.frame = -1;
    const an = Math.atan2(-dy, -dx); const rx = tgt.x + Math.cos(an + ai.strafe * 0.6) * 9, ry = tgt.y + Math.sin(an + ai.strafe * 0.6) * 9;
    const ox = rx - e.x, oy = ry - e.y; const ol = Math.hypot(ox, oy) || 1; ai.dirX = ox / ol; ai.dirY = oy / ol; go(w, e, def.speed * 0.9, dt);
    if (ai.stT > 14) { e.remove = true; }
  } else if (ai.st === AS.Windup) {
    e.anim = 'atk'; e.frame = Math.min(1, Math.floor(ai.stT * 6)); ai.dirX = dx / d; ai.dirY = dy / d; e.face = Math.atan2(dy, dx);
    if (ai.stT > 0.5) { setSt(e, AS.Strike); ai.hitIds.length = 0; ai.wx = tgt.x + ai.dirX * 3; ai.wy = tgt.y + ai.dirY * 3; }
  } else if (ai.st === AS.Strike) {
    e.anim = 'atk'; e.frame = 2 + (Math.floor(ai.stT * 10) & 1);
    e.z = Math.max(0.7, e.z - dt * 7); go(w, e, def.speed * 2.3, dt);
    for (const t of w.near(e.x, e.y, 0.7).slice()) { if (t === e || !t.alive || ai.hitIds.includes(t.id) || !w.hostile(e, t) || t.flying) continue; ai.hitIds.push(t.id); const dealt = w.damage(e, t, { dmg: def.atks[0].dmg * (1 + (ai.lvl - 1) * 0.13), kb: 3, dx: ai.dirX, dy: ai.dirY, kind: 'melee' });
      // a wreck-gull that lands its dive makes off with a beakful of your brass: bring it down to get it back
      if (dealt > 0 && t.pl && !carrying && !e.data.stolen && t.pl.char.brass >= 6 && w.story.stage !== 'wake' && w.rng.chance(0.6)) { const n = Math.min(t.pl.char.brass, 6 + Math.floor(t.pl.char.brass * 0.06)); t.pl.char.brass -= n; ai.t2 = 1; e.data.stolen = { s: 'brass', n: Math.round(n * 1.25), item: null, owner: 0 }; w.emit({ t: 'steal', x: e.x, y: e.y, id: e.id }); w.emit({ t: 'toast', s: `A gull has <span class="gold">${n}◈</span> of your brass! Bring it down.`, slot: t.pl.slot }); w.sfx('gull_cry', e.x, e.y, 1); releaseToken(w, e, def); setSt(e, AS.Flee); return; } }
    if (ai.stT > 0.75) { releaseToken(w, e, def); ai.atkCd = 3 + w.rng.next() * 2; setSt(e, AS.Chase); ai.strafe = -ai.strafe; }
  } else setSt(e, AS.Chase);
}

function brainSpitter(w: World, e: Ent, dt: number) {
  const ai = e.ai!; const def = ENEMIES[e.def]; ai.stT += dt; if (ai.atkCd > 0) ai.atkCd -= dt; e.vx = e.vy = 0;
  if (ai.st === AS.Stagger) { e.anim = 'hit'; e.frame = 1; e.stagT -= dt; if (e.stagT <= 0) { e.poise = e.maxPoise; setSt(e, AS.Chase); } return; }
  acquire(w, e, def, dt);
  const tgt = w.get(ai.tgt);
  // close up when anything hostile is adjacent
  let close = false;
  for (const o of w.near(e.x, e.y, 2.1)) if (o !== e && o.alive && w.hostile(e, o) && (o.k === K.Player || o.k === K.Pet || o.k === K.Enemy)) close = true;
  if (close && ai.st !== AS.Windup) { ai.t2 = 1.2; }
  if (ai.t2 > 0) { ai.t2 -= dt; e.anim = 'closed'; e.animT += dt; e.frame = -1; ai.flag = 1; if (ai.st === AS.Windup) setSt(e, AS.Chase); return; }
  ai.flag = 0;
  if (!tgt || ai.st === AS.Idle || ai.st === AS.Wander || ai.st === AS.Suspect) { e.anim = 'idle'; e.animT += dt; e.frame = -1; if (ai.st === AS.Suspect && ai.stT > 1.5 && ai.alert < 0.25) setSt(e, AS.Idle); if (!tgt && ai.st !== AS.Idle && ai.seenT > 5) { setSt(e, AS.Idle); ai.alert = 0; } return; }
  const d = Math.hypot(tgt.x - e.x, tgt.y - e.y);
  if (ai.st === AS.Windup) {
    e.anim = 'atk'; e.frame = Math.min(2, Math.floor(ai.stT / 0.7 * 3));
    if (ai.stT >= 0.7) {
      const lead = tgt.k === K.Player ? 0.35 : 0; const tx = tgt.x + tgt.vx * lead, ty = tgt.y + tgt.vy * lead;
      spawnProj(w, e, e.x, e.y, tx - e.x, ty - e.y, { lob: true, tx, ty, flight: 0.95, dmg: def.atks[0].dmg * (1 + (ai.lvl - 1) * 0.13), model: 'spit', aoe: 1.3, pool: 'acid' });
      w.sfx('spit', e.x, e.y); setSt(e, AS.Recover);
    }
  } else if (ai.st === AS.Recover) { e.anim = 'atk'; e.frame = 3 + Math.min(2, Math.floor(ai.stT / 0.5 * 3)); if (ai.stT > 0.5) { ai.atkCd = 2.2 + w.rng.next(); setSt(e, AS.Chase); } }
  else { e.anim = 'idle'; e.animT += dt; e.frame = -1; if (ai.atkCd <= 0 && d < 9.5 && w.los(e.x, e.y, tgt.x, tgt.y, true)) setSt(e, AS.Windup); if (ai.seenT > 6) { setSt(e, AS.Idle); ai.alert = 0; } }
}

function brainEel(w: World, e: Ent, dt: number) {
  const ai = e.ai!; const def = ENEMIES[e.def];
  const inWater = w.depthAt(e.x, e.y) > 0.03;
  if (ai.st === AS.Hidden) {
    ai.stT += dt; e.sink = 0.6; e.anim = 'idle'; e.animT += dt; e.frame = -1;
    if ((w.tick + e.id) % 50 === 0) w.emit({ t: 'ripple', x: e.x, y: e.y });
    let p: Ent | null = null;
    for (const o of w.near(e.x, e.y, 4.2)) if (o !== e && o.alive && w.hostile(e, o) && (o.k === K.Player || o.k === K.Pet || (o.k === K.Enemy && o.team === TEAM.BLOOM))) { p = o; break; }
    if (p || e.hp < e.maxHp) { ai.tgt = p ? p.id : ai.aggroBy; ai.alert = 1; ai.atk = 0; ai.hitIds.length = 0; setSt(e, AS.Windup); e.face = p ? Math.atan2(p.y - e.y, p.x - e.x) : e.face; w.sfx('eel_hiss', e.x, e.y); w.emit({ t: 'tell', x: e.x, y: e.y, z: 1, id: e.id, a: 0.5, s: 'heavy' }); w.emit({ t: 'burst', x: e.x, y: e.y, s: 'water' }); }
    return;
  }
  if (e.sink > 0) e.sink = Math.max(0, e.sink - dt * 3);
  // after a while out of combat, slip back under
  if ((ai.st === AS.Idle || ai.st === AS.Wander) && inWater && ai.stT > 2) { setSt(e, AS.Hidden); return; }
  fighter(w, e, dt, def, {});
}

function brainJelly(w: World, e: Ent, dt: number) {
  const ai = e.ai!; const def = ENEMIES[e.def]; ai.stT += dt;
  acquire(w, e, def, dt);
  e.anim = 'idle'; e.animT += dt; e.frame = -1;
  const kbSpeed = Math.hypot(e.kx, e.ky);
  // batted into something → burst
  if (kbSpeed > 3.5) for (const o of w.near(e.x, e.y, e.r + 0.2)) if (o !== e && o.alive && o.k === K.Enemy) { jellyBurst(w, e); return; }
  if (ai.st === AS.Windup) {
    e.anim = 'atk'; e.frame = Math.min(3, Math.floor(ai.stT / 0.9 * 4));
    if (ai.stT > 0.9) jellyBurst(w, e);
    return;
  }
  if (ai.st === AS.Idle || ai.st === AS.Wander || ai.st === AS.Suspect) { const an = w.time * 0.3 + e.id * 1.7; ai.dirX = Math.cos(an); ai.dirY = Math.sin(an); go(w, e, 0.4, dt, false); if (ai.st === AS.Suspect && ai.stT > 1.5 && ai.alert < 0.25) setSt(e, AS.Idle); return; }
  const lure = ai.lureId ? w.get(ai.lureId) : null;
  const tgt = lure ?? w.get(ai.tgt);
  if (!tgt) { if (ai.seenT > 5) { setSt(e, AS.Idle); ai.alert = 0; } return; }
  const d = Math.hypot(tgt.x - e.x, tgt.y - e.y);
  steer(w, e, tgt.x, tgt.y, false, 1.6); go(w, e, def.speed, dt, false);
  if (d < 1.5 + tgt.r && !lure) { setSt(e, AS.Windup); w.emit({ t: 'tell', x: e.x, y: e.y, z: 1.4, id: e.id, a: 0.9, s: 'heavy' }); w.sfx('lure_hum', e.x, e.y); }
}
export function jellyBurst(w: World, e: Ent) {
  if (!e.alive) return;
  const ai = e.ai!; const def = ENEMIES[e.def];
  e.alive = false; e.anim = 'die'; e.animT = 0; e.frame = -1; e.t = 0; releaseToken(w, e, def);
  w.sfx('jelly_pop', e.x, e.y); w.emit({ t: 'burst', x: e.x, y: e.y, s: 'poison' });
  for (const t of w.near(e.x, e.y, 2.3).slice()) { if (t === e || !t.alive || (t.k !== K.Player && t.k !== K.Enemy && t.k !== K.Pet)) continue; if (t.def === 'jelly') { if (t.ai && t.ai.st !== AS.Windup) { setSt(t, AS.Windup); t.ai.stT = 0.55; } continue; } w.damage(e, t, { dmg: def.atks[0].dmg * (1 + (ai.lvl - 1) * 0.13) * (t.k === K.Enemy ? 3 : 1), kb: 5, kind: 'poison', poison: 3, poise: 40 }); }
  spawnArea(w, 'acid', e.x, e.y, 2.0, 3.5, e);
}

function brainHarp(w: World, e: Ent, dt: number) {
  fighter(w, e, dt, ENEMIES[e.def], {
    keepRange: [4.5, 9], ranged: true,
    onWind: (w2, e2) => { const t = w2.get(e2.ai!.tgt); if (t) w2.emit({ t: 'aim', id: e2.id, a: 0.75, x: e2.x, y: e2.y, b: t.id }); },
    onStrike: (w2, e2, a) => { const ai = e2.ai!; spawnProj(w2, e2, e2.x + ai.dirX * 0.6, e2.y + ai.dirY * 0.6, ai.dirX, ai.dirY, { speed: 15, dmg: a.dmg * (1 + (ai.lvl - 1) * 0.13), kb: 3, model: 'bolt', range: 14 }); w2.sfx('gun_shot', e2.x, e2.y, 0.7); return true; },
  });
}
function brainLamp(w: World, e: Ent, dt: number) {
  const ai = e.ai!; const def = ENEMIES[e.def];
  // aura: embolden allies
  if ((w.tick + e.id) % 20 === 0 && e.alive && ai.st !== AS.Idle && ai.st !== AS.Wander) for (const o of w.near(e.x, e.y, 6.5)) if (o !== e && o.alive && o.k === K.Enemy && o.team === e.team && o.ai) o.ai.t3 = 0.6;
  fighter(w, e, dt, def, {
    keepRange: [4, 7], ranged: true,
    onWind: (w2, e2) => { w2.emit({ t: 'flashwarn', id: e2.id, x: e2.x, y: e2.y, a: 1.0 }); w2.sfx('lure_hum', e2.x, e2.y); },
    onStrike: (w2, e2) => {
      w2.emit({ t: 'flashbang', x: e2.x, y: e2.y }); w2.sfx('flare', e2.x, e2.y);
      for (const o of w2.near(e2.x, e2.y, 8)) if (o !== e2 && o.alive && o.k === K.Enemy && o.team === e2.team && o.ai && !o.ai.boss && (o.ai.st === AS.Chase || o.ai.st === AS.Circle)) { o.ai.atkCd = Math.min(o.ai.atkCd, 0.15); o.ai.t3 = 2.5; }
      for (const p of w2.players) { if (!p.alive || Math.hypot(p.x - e2.x, p.y - e2.y) > 7.5 || p.invuln > 0) continue;
        const facing = Math.abs(angDiff(p.face, Math.atan2(e2.y - p.y, e2.x - p.x))) < 1.4;
        if (p.pl!.ps === PS.Block || !facing) continue; // look away or raise your guard
        p.slow = 2.2; p.dazzle = 2.2; w2.emit({ t: 'dazzled', slot: p.pl!.slot }); }
      return true;
    },
  });
}
function brainDeck(w: World, e: Ent, dt: number) { fighter(w, e, dt, ENEMIES[e.def], { block: 0.35, pickAtk: (w2, e2) => (w2.rng.chance(0.35) ? 1 : 0) }); }
function brainBrute(w: World, e: Ent, dt: number) { fighter(w, e, dt, ENEMIES[e.def], { superArmor: true }); }

function brainAngler(w: World, e: Ent, dt: number) {
  const ai = e.ai!; const def = ENEMIES[e.def];
  if (ai.st === AS.Hidden) {
    e.anim = 'hide'; e.animT += dt; e.frame = -1; ai.stT += dt;
    const p = w.nearestPlayer(e.x, e.y, 2.6);
    if (e.hp < e.maxHp) { // found out: it erupts already reeling
      e.stagT = 1.8; setSt(e, AS.Stagger); ai.alert = 1; ai.tgt = ai.aggroBy; w.emit({ t: 'burst', x: e.x, y: e.y, s: 'sand' }); w.sfx('roar', e.x, e.y, 0.6); return;
    }
    if (p) { ai.tgt = p.id; ai.alert = 1; ai.atk = 0; ai.hitIds.length = 0; e.face = Math.atan2(p.y - e.y, p.x - e.x); setSt(e, AS.Windup); ai.stT = 0.15; w.emit({ t: 'burst', x: e.x, y: e.y, s: 'sand' }); w.sfx('roar', e.x, e.y, 0.7); w.emit({ t: 'tell', x: e.x, y: e.y, z: 1.6, id: e.id, a: 0.5, s: 'heavy' }); w.emit({ t: 'shake', a: 0.5 }); }
    return;
  }
  fighter(w, e, dt, def, {});
}
function brainHullback(w: World, e: Ent, dt: number) {
  const ai = e.ai!; const def = ENEMIES[e.def];
  if (ai.t2 > 0) { // hunkered in the hull
    ai.t2 -= dt; e.anim = 'shell'; e.animT += dt; e.frame = -1; e.vx = e.vy = 0;
    if (ai.t2 <= 0) { ai.atkCd = 0; }
    return;
  }
  fighter(w, e, dt, def, { superArmor: true });
}

// ------------------------------------------------------------------ damage hooks
export function onEnemyDamaged(w: World, e: Ent, src: Ent | null, h: Hit, nx: number, ny: number, dmg: number): number {
  const ai = e.ai!; const def = ENEMIES[e.def];
  if (def.boss && e.data?.immune) { w.emit({ t: 'clank', x: e.x, y: e.y, z: e.h * 0.5 }); return 0; }
  if (e.invuln > 0) return 0;
  const fromFront = Math.abs(angDiff(e.face, Math.atan2(-ny, -nx))) < 1.25;
  const stag = e.stagT > 0 || ai.st === AS.Stagger;
  let armored = false;
  if (h.kind === 'proj' && src && !ai.boss) { const sh = src.k === K.Player ? src : w.get(src.owner); if (sh && sh.k === K.Player && Math.hypot(sh.x - e.x, sh.y - e.y) > 4.5) e.data.rushT = w.time + 2.2; } // shot from out of reach: it comes for you
  if (h.kind === 'melee' || h.kind === 'proj' || h.kind === 'slam') {
    const af = def.armorFront ?? (e.data.affix === 'shelled' ? 0.4 : 0);
    if (af && fromFront && !stag && !h.flip && h.kind !== 'slam' && ai.st !== AS.Recover) { dmg *= af; armored = true; }
    if (e.def === 'spitter' && ai.flag === 1 && !stag) { dmg *= 0.25; armored = true; }
    if (e.def === 'hullback') {
      if (ai.t2 > 0) { dmg *= 0.15; armored = true; }
      else if (fromFront && !stag && ai.st !== AS.Recover && ai.st !== AS.Windup && ai.st !== AS.Strike && w.rng.chance(0.5)) { ai.t2 = 1.3; dmg *= 0.15; armored = true; }
    }
    if ((e.def === 'w_deck' || e.def === 'duelist') && fromFront && !stag && !h.heavy && (ai.st === AS.Chase || ai.st === AS.Circle) && w.rng.chance(0.3)) { dmg *= 0.2; armored = true; e.anim = 'block'; }
  }
  if (armored) { w.emit({ t: 'clank', x: e.x, y: e.y, z: e.h * 0.5, id: e.id }); w.sfx('hit_shell', e.x, e.y); }
  if (stag) dmg *= 1.5;
  // tandem: one of the crew opens it up, another cashes in
  if (stag && src && src.k === K.Player && e.data.stagBy && e.data.stagBy !== src.id && w.players.length > 1) {
    dmg *= 1.3; if (!e.data.tandem) { e.data.tandem = 1; const other = w.get(e.data.stagBy); w.emit({ t: 'tandem', x: e.x, y: e.y, z: e.h + 0.6 }); w.sfx('parry', e.x, e.y, 0.7); for (const q of [src, other]) if (q && q.pl && q.alive) { q.pl.stam = Math.min(q.pl.stats.stamMax, q.pl.stam + 15); for (let i = 0; i < 3; i++) if (q.pl.cds[i] > 0) q.pl.cds[i] = Math.max(0, q.pl.cds[i] - 1); } }
  }
  if (!armored && def.flinch) e.data.flinch = w.time + 0.13;
  // aggro
  if (src && src !== e && w.hostile(e, src)) {
    ai.aggroBy = src.id;
    if (ai.st === AS.Idle || ai.st === AS.Wander || ai.st === AS.Suspect || ai.st === AS.Return) { ai.tgt = src.id; ai.alert = 1; ai.seenX = src.x; ai.seenY = src.y; ai.seenT = 0; setSt(e, AS.Chase); alertGroup(w, e, src); }
  }
  // poise
  let pd = (h.poise ?? 0) * (armored && !h.heavy ? 0.4 : 1);
  // two of the crew on one foe: blows landed close together shake it far harder (and soon open a TANDEM)
  { const hitter = src ? (src.k === K.Player ? src.id : w.get(src.owner)?.k === K.Player ? src.owner : 0) : 0; if (hitter && w.players.length > 1) { if (e.data.hitBy && e.data.hitBy !== hitter && w.time - (e.data.hitAt ?? -9) < 1.1) { pd *= 1.8; if (!((w.flags.togT ?? 0) > w.time)) { w.flags.togT = w.time + 2.4; w.emit({ t: 'riposte', x: e.x, y: e.y, z: e.h + 0.7, s: 'TOGETHER!' }); w.sfx('parry', e.x, e.y, 0.45); } } e.data.hitBy = hitter; e.data.hitAt = w.time; } }
  if (!stag && pd > 0 && !ai.boss) {
    e.poise -= pd;
    if (e.poise <= 0 || (h.flip && def.armorFront)) {
      releaseToken(w, e, def);
      e.stagT = def.stag * (h.flip && def.armorFront ? 1.5 : 1) * (w.players.length > 1 ? 1.3 : 1); ai.t2 = h.flip && e.def === 'scuttler' ? 1 : 0; setSt(e, AS.Stagger); e.data.stagBy = src ? (src.k === K.Player ? src.id : w.get(src.owner)?.k === K.Player ? src.owner : 0) : 0; e.data.tandem = 0;
      w.emit({ t: 'stagger', x: e.x, y: e.y, z: e.h, id: e.id }); w.sfx('stagger', e.x, e.y);
    } else if (def.flinch && !ai.elite && ai.st === AS.Windup && !armored && !(e.data.steel > w.time)) { releaseToken(w, e, def); setSt(e, AS.Chase); ai.stT = -0.25; ai.atkCd = 0.5; e.data.steel = w.time + 4; /* knocked off its swing once; it grits and the next one comes through, so mashing alone gets you hit */ }
    else if (def.flinch && !ai.elite && ai.st === AS.Windup && !armored && e.data.steel > w.time && !(e.data.gritFx > w.time)) { e.data.gritFx = w.time + 0.5; w.emit({ t: 'clank', x: e.x, y: e.y }); w.emit({ t: 'bark', id: e.id, s: '!', x: e.x, y: e.y }); } // it took the blow and kept swinging: a spark and a start, so the player reads why
  } else if (ai.boss && pd > 0 && !stag) {
    e.poise -= pd;
    if (e.poise <= 0) { e.stagT = def.stag * (w.players.length > 1 ? 1.3 : 1); e.poise = e.maxPoise; setSt(e, AS.Stagger); e.data.stagBy = src ? (src.k === K.Player ? src.id : w.get(src.owner)?.k === K.Player ? src.owner : 0) : 0; e.data.tandem = 0; w.emit({ t: 'stagger', x: e.x, y: e.y, z: e.h, id: e.id }); w.sfx('stagger', e.x, e.y); w.emit({ t: 'shake', a: 0.5 }); }
  }
  // phase gates
  if (def.gates && dmg > 0) { const g = e.data.gate ?? 0; if (g < def.gates.length) { const thr = Math.round(e.maxHp * def.gates[g]); if (e.hp - dmg <= thr) { dmg = Math.max(0, e.hp - thr); e.data.gate = g + 1; bossGate(w, e, def, g + 1); } } }
  // morale: badly hurt small things run
  if (!ai.boss && !ai.elite && def.flinch && e.hp - dmg > 0 && e.hp - dmg < e.maxHp * 0.25 && ai.st !== AS.Flee && w.rng.chance(0.25) && !w.flags.surge) { releaseToken(w, e, def); setSt(e, AS.Flee); }
  return dmg;
}

export function enemyDie(w: World, e: Ent, src: Ent | null, nx: number, ny: number) {
  const ai = e.ai!; const def = ENEMIES[e.def];
  releaseToken(w, e, def);
  if (e.def === 'jelly' && ai.st === AS.Windup) { e.hp = 1; jellyBurst(w, e); }
  e.alive = false; e.anim = 'die'; e.animT = 0; e.frame = -1; e.t = 0; e.kx += nx * 3; e.ky += ny * 3; e.sink = 0;
  setSt(e, AS.Dead);
  const killer = src && src.k === K.Player ? src : src && src.owner ? w.get(src.owner) ?? null : null;
  if (e.s === 'volatile') { const a = spawnArea(w, 'tele', e.x, e.y, 2.5, 1.0, e); a.data = { dmg: 22 * (1 + (ai.lvl - 1) * 0.13), sfx: 'explode', then: (w2: World, ar: Ent) => { const f = spawnArea(w2, 'fire', ar.x, ar.y, 1.8, 3, null); f.dmg = 10; } }; w.emit({ t: 'telegraph', x: e.x, y: e.y, a: 2.5, b: 1.0, c: 0 }); }
  w.emit({ t: 'kill', x: e.x, y: e.y, z: e.h * 0.5, s: e.def, id: e.id, a: ai.elite ? 1 : 0, b: ai.boss ? 1 : 0, o: { nx, ny } });
  w.sfx(ai.boss ? 'roar' : 'kill', e.x, e.y);
  // gull drops what it stole
  if (e.data?.stolen) { const s = e.data.stolen; const d = dropLoot(w, s.s, e.x, e.y, s.n, s.item); d.owner = s.owner; }
  // rewards
  const xp = Math.round(def.xp * (1 + (ai.lvl - 1) * 0.11) * (ai.elite ? 3 : 1));
  const ours = !!(src && src.team === TEAM.PLAYER) || !!w.nearestPlayer(e.x, e.y, 14);
  if (ours) w.giveXp(xp, e.x, e.y);
  if (ours) dropLoot(w, 'brass', e.x, e.y, Math.round(w.rng.range(def.loot.brass[0], def.loot.brass[1]) * (ai.elite ? 3 : 1) * (killer?.pl ? killer.pl.stats.brass : 1)));
  if (ours) for (const [m, ch] of def.loot.mats) if (w.rng.chance(ch * (ai.elite ? 2 : 1) * (killer?.pl?.stats.flags.scav ? 1.4 : 1))) dropLoot(w, m, e.x + w.rng.range(-0.5, 0.5), e.y + w.rng.range(-0.5, 0.5), 1);
  const pity = (w.flags.pity ?? 0) + def.loot.gear * (ai.elite ? 6 : 1.1);
  if (!ours) { /* nature took its course; nothing for us */ } else if (w.rng.chance(def.loot.gear * (ai.elite ? 8 : 0.8)) || pity > 1.0) { w.flags.pity = 0; for (const p of w.players) { const c = p.pl!.char; const empty = (['coat', 'hat', 'charm'] as const).filter((sl) => !(sl === 'charm' ? c.gear.charm1 && c.gear.charm2 : c.gear[sl]) && !c.bag.some((b) => b.slot === sl)); const tier = w.story.lootTier(def.tier ?? 1); const it = rollItem(w.rng, tier, { slot: empty.length && w.rng.chance(0.75) ? w.rng.pick(empty) : undefined, minRar: ai.elite || ai.boss ? 2 : 0, luck: ai.elite ? 0.2 : 0 }); const d = dropLoot(w, 'gear', e.x + w.rng.range(-0.6, 0.6), e.y + w.rng.range(-0.6, 0.6), tier, it, ai.elite ? 2 : 0); d.owner = p.pl!.slot + 1; } }
  else w.flags.pity = pity;
  if (killer && killer.pl) {
    const pl = killer.pl; pl.stam = Math.min(pl.stats.stamMax, pl.stam + 12); pl.char.kills++; pl.killStreak = Math.min(10, pl.killStreak + 1); pl.streakT = 5;
    let heal = pl.stats.lok + (pl.stats.flags.brine ? 6 : 0); if (pl.stats.flags.brine) pl.buffs.brine = 4; if (pl.stats.flags.brineheart && killer.hp < killer.maxHp * 0.34) heal += 12;
    if (heal > 0) killer.hp = Math.min(killer.maxHp, killer.hp + heal);
    if (pl.stats.flags.bellfounder) { pl.buffs.bell = 6; pl.buffs.bellN = Math.min(5, (pl.buffs.bellN || 0) + 1); w.sfx('bell', killer.x, killer.y, 0.4); }
    if (pl.stats.flags.eye && w.rng.chance(0.25)) { for (let i = 0; i < 3; i++) if (pl.cds[i] > 0) { pl.cds[i] = 0; break; } }
    if (w.rng.chance(0.1) && pl.flask < pl.stats.flaskMax) { pl.flask++; w.emit({ t: 'flaskup', slot: pl.slot, x: killer.x, y: killer.y }); }
    if (def.card && !pl.char.seen[e.def]) { pl.char.seen[e.def] = 1; for (const p of w.players) { p.pl!.char.seen[e.def] = 1; if (!p.pl!.char.cards.includes(def.card)) p.pl!.char.cards.push(def.card); } w.emit({ t: 'card', s: def.card, s2: def.name }); }
  }
  // morale: a fallen leader shakes the pack
  if ((ai.elite || e.def === 'w_lamp') && w.near(e.x, e.y, 8).some((o) => o !== e && o.alive && o.k === K.Enemy && o.team === e.team && !!o.ai && !o.ai.boss && !o.ai.elite)) w.emit({ t: 'riposte', x: e.x, y: e.y, z: e.h + 0.9, s: e.def === 'w_lamp' ? 'LAMP OUT!' : 'THE PACK BREAKS!' });
  if (ai.elite || e.def === 'w_lamp') for (const o of w.near(e.x, e.y, 8)) if (o !== e && o.alive && o.k === K.Enemy && o.team === e.team && o.ai && !o.ai.boss && !o.ai.elite) { releaseToken(w, o, ENEMIES[o.def]); if (e.def === 'w_lamp') { o.stagT = 1.0; setSt(o, AS.Stagger); } else setSt(o, AS.Flee); }
  w.story.onKill(e, killer);
}

// What is left of the people inside: a few words, on a loop.
const WEARER_LINES: Record<string, string[]> = {
  w_deck: ['...all hands...', '...light, two points...', '...bail... keep bailing...', '...is that the pier?...', '...mind the Teeth...'],
  w_brute: ['...heave...', '...she is going over...', '...hold the line...'],
  w_harp: ['...there she blows...', '...steady... steady...', '...mark the light...'],
  w_lamp: ['...follow me in...', '...this way... this way...', '...keep it lit...'],
};
function bossGate(w: World, e: Ent, def: EnemyDef, n: number) {
  const ai = e.ai!; e.invuln = 2.2; e.data.roarT = 1.5; e.stagT = 0; e.poise = e.maxPoise; releaseToken(w, e, def); setSt(e, AS.Chase); ai.atkCd = Math.max(ai.atkCd, 1.2);
  w.sfx('roar', e.x, e.y); w.emit({ t: 'shake', a: 0.7 }); w.emit({ t: 'slam', x: e.x, y: e.y, a: 3.2 }); w.emit({ t: 'ring', x: e.x, y: e.y, a: 5 });
  for (const p of w.near(e.x, e.y, 4.6)) if ((p.k === K.Player || p.k === K.Pet) && p.alive) { const dx = p.x - e.x, dy = p.y - e.y, l = Math.hypot(dx, dy) || 1; for (let i = 0; i < 6; i++) w.move(p, dx / l * 0.5, dy / l * 0.5); }
  def.onGate?.(w, e, n);
  if (e.def !== 'duelist') w.flags['bossck_' + e.def] = n; else if (e.data.reeve) w.flags.bossck_reeve = 1;
}
/** One of Pip's strays, in the scrap ring: fights a single pet. Rears up before a big hit — whistle your pet's trick into that and it folds. */
function brainStray(w: World, e: Ent, dt: number) {
  const ai = e.ai!, d = e.data; const pet = w.get(d.spar); ai.alert = 1; if (ai.st === AS.Idle || ai.st === AS.Wander || ai.st === AS.Stagger) ai.st = AS.Chase;
  if (!pet || pet.remove || !w.get(pet.owner)) { e.remove = true; if (w.bossId === e.id) w.bossId = 0; return; }
  if (!pet.alive) { w.story.sparEnd(e, false); return; }
  // Lowmark likes a scrap: whoever is near calls it
  if ((w.tick % 170) === 60) { const crowd = w.near(e.x, e.y, 13).filter((o) => o.k === K.Npc && o.alive); if (crowd.length) { const n = w.rng.pick(crowd); const pn = w.get(pet.owner)?.pl?.char.pet?.name ?? 'the little one'; const line = w.rng.pick(n.def === 'pip' ? ['Go on, ' + pn + '!', 'Mind the pounce!', 'Bowl it over!', 'No biting. Well. Some biting.'] : ['A brass on ' + pn + '!', 'Ha! Did you see that?', 'My money is on the stray.', 'Go on, then!']); n.talk = line; n.talkT = 2.2; w.emit({ t: 'bark', id: n.id, s: line, x: n.x, y: n.y }); } }
  { const ow = w.get(pet.owner); if (ow && Math.hypot(ow.x - e.x, ow.y - e.y) > 15) { d.awayT = (d.awayT ?? 0) + dt; if (d.awayT > 2) { w.story.sparEnd(e, false); return; } } else d.awayT = 0; } // walk off and the scrap is forfeit
  if (d.cd === undefined) { d.cd = 1; d.bigCd = w.rng.range(3, 4.5); d.wind = 0; d.st = 0; d.hunk = 0; d.hunkCd = w.rng.range(5, 7); }
  d.cd -= dt; d.bigCd -= dt; d.hunkCd -= dt; e.animT += dt; e.vx = e.vy = 0;
  if (e.stagT > 0) { e.stagT -= dt; e.anim = 'sit'; e.frame = -1; d.wind = 0; d.hunk = 0; return; }
  // curls up: shrugs off nips and gets its wind back — unless your animal is sent in to bowl it over
  if (d.hunk > 0) { d.hunk -= dt; e.anim = 'sit'; e.frame = -1; e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.035 * dt); if ((w.tick % 24) === 0) w.emit({ t: 'ring', x: e.x, y: e.y, a: 1.1 }); if (d.hunk <= 0) d.cd = 0.5; return; }
  const dx = pet.x - e.x, dy = pet.y - e.y, dist = Math.hypot(dx, dy) || 1; e.face = Math.atan2(dy, dx);
  if (d.wind > 0) {
    d.wind -= dt; e.anim = 'idle'; e.frame = -1; e.z = Math.sin((0.85 - d.wind) / 0.85 * Math.PI) * 0.5;
    if (d.wind <= 0) {
      e.z = 0; e.anim = 'atk'; e.animT = 0; d.st = 0.35; d.cd = 1.1;
      if (dist < 1.9) { if (pet.data?.shell > w.time) { w.emit({ t: 'clank', x: pet.x, y: pet.y }); w.sfx('block', pet.x, pet.y); e.stagT = 2.2; w.damage(pet, e, { dmg: (6 + (w.get(pet.owner)?.pl?.char.pet?.lvl ?? 1) * 3.2) * 3.5, kind: 'melee' }); w.emit({ t: 'bark', id: pet.id, s: 'Clonk!', x: pet.x, y: pet.y }); } else { w.damage(e, pet, { dmg: d.dmg * 2.6, kb: 4, heavy: true, kind: 'melee' }); w.emit({ t: 'slam', x: pet.x, y: pet.y, a: 1 }); } }
    }
    return;
  }
  if (d.st > 0) { d.st -= dt; e.frame = -1; return; }
  if (dist > 1.05) { const sp = Math.min(d.speed, dist * 5); w.move(e, dx / dist * sp * dt, dy / dist * sp * dt); e.anim = 'move'; e.frame = -1; return; }
  if (d.hunkCd <= 0 && d.bigCd > 1.2) { d.hunkCd = w.rng.range(6.5, 9); d.hunk = 2.0; w.sfx('block', e.x, e.y, 0.7); w.emit({ t: 'bark', id: e.id, s: '...curls up', x: e.x, y: e.y }); return; }
  if (d.bigCd <= 0) { d.bigCd = w.rng.range(5, 7.5); d.wind = 0.85; w.emit({ t: 'tell', x: e.x, y: e.y, z: 0.8, id: e.id, a: 0.85, s: 'heavy' }); w.sfx('charge', e.x, e.y, 0.6); return; }
  if (d.cd <= 0) { d.cd = 1.15; e.anim = 'atk'; e.animT = 0; d.st = 0.3; w.damage(e, pet, { dmg: d.dmg, kb: 1.2, kind: 'melee' }); } else { e.anim = 'idle'; e.frame = -1; }
}
/** Shore life: baby crabs, puffins and otters. Harmless, untouchable, and shy. */
function brainCritter(w: World, e: Ent, dt: number) {
  const d = e.data; e.invuln = 1; e.ai!.alert = 0; e.vx = e.vy = 0;
  const p = w.nearestPlayer(e.x, e.y, 34); const dd = p ? Math.hypot(p.x - e.x, p.y - e.y) : 99;
  if (!p || w.flags.surge) { e.remove = true; return; }
  if (d.t === undefined) { d.t = w.rng.range(0.5, 3); d.mode = 0; d.dx = 0; d.dy = 0; }
  d.t -= dt; e.animT += dt; e.frame = -1;
  const depth = w.depthAt(e.x, e.y);
  if (e.def === 'c_otter') { // dozing on its back in the shallows; slips under when you come close
    e.anim = 'sleep'; e.sink = 0.16 + Math.sin(w.time * 1.7 + e.id) * 0.03;
    if (depth < 0.05) { e.remove = true; return; }
    if (dd < 3.4 || d.mode === 1) { if (d.mode !== 1) { d.mode = 1; d.t = 0.5; w.emit({ t: 'burst', x: e.x, y: e.y, s: 'water' }); w.sfx('splash', e.x, e.y, 0.5); } e.sink += (0.5 - d.t) * 2.2; if (d.t <= 0) e.remove = true; }
    return;
  }
  if (e.def === 'c_puffin') { // sits on the sand watching the sea; flies when crowded
    if (d.mode === 1) { e.anim = 'move'; e.z += dt * 3.2; w.move(e, d.dx * 6.5 * dt, d.dy * 6.5 * dt); e.face = Math.atan2(d.dy, d.dx); e.alpha = Math.max(0, Math.min(1, d.t / 0.6)); if (d.t <= 0) e.remove = true; return; }
    e.anim = d.t > 1 ? 'sit' : 'idle'; if (d.t <= 0) { d.t = w.rng.range(2, 6); e.face += w.rng.range(-1.2, 1.2); }
    if (dd < 3.3 || depth > 0.03) { d.mode = 1; d.t = 2.2; e.flying = true; const a = Math.atan2(e.y - p.y, e.x - p.x) + w.rng.range(-0.5, 0.5); d.dx = Math.cos(a); d.dy = Math.sin(a); w.sfx('gull_cry', e.x, e.y, 0.35); }
    return;
  }
  // baby crab: potters about, bolts sideways when you get near, digs in when the tide comes
  if (depth > 0.04) { w.emit({ t: 'burst', x: e.x, y: e.y, s: 'sand' }); e.remove = true; return; }
  if (dd < 2.7 && d.mode !== 2) { d.mode = 2; d.t = w.rng.range(0.7, 1.2); const a = Math.atan2(e.y - p.y, e.x - p.x) + w.rng.range(-0.7, 0.7); d.dx = Math.cos(a); d.dy = Math.sin(a); w.emit({ t: 'dust', x: e.x, y: e.y, a: 2 }); if (w.rng.chance(0.4)) w.sfx('crab_click', e.x, e.y, 0.4); }
  if (d.mode === 2) { e.anim = 'move'; w.move(e, d.dx * 5.6 * dt, d.dy * 5.6 * dt); e.face = Math.atan2(d.dy, d.dx) + 1.57; if (d.t <= 0) { d.mode = 0; d.t = w.rng.range(1, 3); } }
  else if (d.mode === 1) { e.anim = 'move'; w.move(e, d.dx * 1.6 * dt, d.dy * 1.6 * dt); e.face = Math.atan2(d.dy, d.dx) + 1.57; if (d.t <= 0) { d.mode = 0; d.t = w.rng.range(1, 4); } }
  else { e.anim = d.t > 2 ? 'sit' : 'idle'; if (d.t <= 0) { d.mode = 1; d.t = w.rng.range(0.5, 1.4); const a = w.rng.range(0, TAU); d.dx = Math.cos(a); d.dy = Math.sin(a); } }
}
/** The first Wearer you ever see: one of your own crew, standing on the flats, looking at the light on the shore. It walks to it. It will be at the gate with the others. */
function brainOmen(w: World, e: Ent, dt: number) {
  const d = e.data, f = w.flags, g = w.zone.markers.gate; e.invuln = 1; e.ai!.alert = 0; e.animT += dt * 0.5; e.frame = -1;
  const p = w.nearestPlayer(e.x, e.y, 30); const dd = p ? Math.hypot(p.x - e.x, p.y - e.y) : 99;
  if (!(w.story.stage === 'strand' || w.story.stage === 'wake' || (w.story.stage === 'surge' && !f.surge)) || f.surge1) { f.omen_done = 1; if (dd > 34) { e.remove = true; return; } d.omen = 0; e.invuln = 0; e.team = TEAM.BLOOM; e.ai!.alert = 1; if (p) e.ai!.tgt = p.id; e.ai!.homeX = 62; e.ai!.homeY = 128.5; setSt(e, AS.Chase); e.maxHp = e.hp = 150; d.nameTag = 'THE CARPENTER'; d.labelUntil = w.time + 14; return; }
  if (!d.mode) { e.anim = 'idle'; e.vx = e.vy = 0; e.face = Math.atan2(g.y - e.y, g.x - e.x); if (p && dd < 8 && w.los(e.x, e.y, p.x, p.y, false)) { d.mode = 1; d.t = 1.6; w.story.omenSeen(e); } return; }
  if (d.mode === 1) { e.anim = 'idle'; d.t -= dt; if (d.t <= 0) d.mode = 2; return; }
  if (Math.hypot(e.x - g.x, e.y - g.y) > 13) { moveTo(w, e, g.x + 8, g.y + 0.5, 2.5, dt, true, true); e.anim = 'run'; } else { e.vx = e.vy = 0; e.anim = 'idle'; e.face = Math.atan2(g.y - e.y, g.x - e.x); }
  if ((w.tick % 90) === 0) { f.omen_x = Math.round(e.x * 10) / 10; f.omen_y = Math.round(e.y * 10) / 10; }
}
/** Pip's father: harmless, untouchable, drawn to the nearest lantern-bearer. */
function brainMender(w: World, e: Ent, dt: number) {
  const d = e.data; e.invuln = 1; e.ai!.alert = 0;
  const p = w.nearestPlayer(e.x, e.y, d.met ? 26 : 10); const dd = p ? Math.hypot(p.x - e.x, p.y - e.y) : 99; // once he knows you he keeps you in sight
  if (!d.met) { e.anim = 'idle'; e.animT += dt * 0.5; e.frame = -1; e.vx = e.vy = 0; if (p && dd < 4.2 && w.los(e.x, e.y, p.x, p.y, false)) { d.met = 1; w.story.menderMet(e); } return; }
  if (p && dd > 2.3 && !w.flags.surge) { moveTo(w, e, p.x, p.y, dd > 5 ? 4.6 : 3.4, dt, true, true); e.anim = 'run'; e.animT += dt * 0.6; e.frame = -1; if ((w.tick + e.id) % 420 === 0) w.emit({ t: 'bark', id: e.id, s: w.rng.pick(['...mend...', '...the net...', '...Pip...']), x: e.x, y: e.y }); }
  else { e.vx = e.vy = 0; e.anim = 'idle'; e.animT += dt * 0.5; e.frame = -1; if (p) e.face = Math.atan2(p.y - e.y, p.x - e.x); }
  if ((w.tick % 90) === 0) { w.flags.mender_x = Math.round(e.x * 10) / 10; w.flags.mender_y = Math.round(e.y * 10) / 10; }
  const g = w.zone.markers.gate; if (g && Math.hypot(e.x - g.x, e.y - g.y) < 9) w.story.menderHome(e);
}
/** The old ones that lead a pack each carry one trait, named over their heads. */
export const ELITE_NAMES: Record<string, string> = { tarred: 'TAR-SOAKED', caller: 'BELL-RINGER', shelled: 'BARNACLED' };
function eliteTick(w: World, e: Ent, dt: number) {
  const ai = e.ai!, d = e.data; if (!e.alive || ai.alert < 1 || ai.st === AS.Idle || ai.st === AS.Wander || ai.st === AS.Hidden) return;
  if (!d.labelUntil) d.labelUntil = w.time + 7; else if (e.flash > 0) d.labelUntil = Math.max(d.labelUntil, w.time + 4);
  if (!w.story.hints.elite) { w.story.hints.elite = 1; w.emit({ t: 'hint', s: 'An old one leads this pack; its trait is written over it. <span class="gold">Tar-soaked</span> drips lamp-oil: light the trail. <span class="gold">Barnacled</span> is armoured in front: flank it or flip it with a heavy blow. <span class="gold">Bell-ringer</span> calls the next pack when it is hurt: finish it fast.' }); }
  if (d.affix === 'tarred') { d.tarT = (d.tarT ?? 1.2) - dt; if (d.tarT <= 0 && ai.st !== AS.Stagger) { d.tarT = 2.6; spawnArea(w, 'oil', e.x, e.y, 1.25, 7, e); } }
  else if (d.affix === 'caller' && !d.called && e.hp < e.maxHp * 0.6) {
    d.called = 1; d.labelUntil = w.time + 4; w.sfx('wearer_moan', e.x, e.y); w.emit({ t: 'bark', id: e.id, s: 'ALL HANDS!', x: e.x, y: e.y }); w.emit({ t: 'ring', x: e.x, y: e.y, a: 8 });
    const tgt = w.get(ai.tgt); for (const o of w.near(e.x, e.y, 17)) { if (o === e || o.k !== K.Enemy || !o.alive || o.team !== e.team || !o.ai || o.ai.boss) continue; o.ai.t3 = 6; if (tgt && (o.ai.st === AS.Idle || o.ai.st === AS.Wander || o.ai.st === AS.Suspect)) { o.ai.tgt = tgt.id; o.ai.alert = 1; o.ai.seenX = tgt.x; o.ai.seenY = tgt.y; o.ai.seenT = 0; setSt(o, AS.Chase); } }
  }
}
export function updateEnemy(w: World, e: Ent, dt: number) {
  if (!e.alive) { // corpse
    e.t += dt; e.animT += dt; e.vx = e.vy = 0;
    if (e.t > 3.2) e.alpha = Math.max(0, 1 - (e.t - 3.2) / 0.8);
    if (e.t > 4) e.remove = true;
    return;
  }
  // sleep when no player is near (cheap)
  if (!e.ai!.boss && (w.tick + e.id) % 30 === 0) { const p = w.nearestPlayer(e.x, e.y, 40); e.data = e.data ?? {}; e.data.asleep = !p && !w.flags.surge; }
  if (e.data?.asleep) return;
  if (e.data === null || e.data.asleep === undefined) { e.data = e.data ?? {}; e.data.asleep = !e.ai!.boss && !w.nearestPlayer(e.x, e.y, 40) && !w.flags.surge; if (e.data.asleep) return; }
  if (e.data.mender) { brainMender(w, e, dt); return; }
  if (e.data.omen) { brainOmen(w, e, dt); return; }
  if (e.data.roarT > 0) { e.data.roarT -= dt; e.vx = e.vy = 0; e.anim = ENEMIES[e.def].model === 'captain' || e.def === 'duelist' ? 'cast' : 'idle'; e.animT += dt; e.frame = -1; return; }
  if (e.stagT > 0 && e.ai!.st !== AS.Stagger) e.stagT -= dt;
  if (e.s === 'shocking' && e.ai!.tgt && (e.data.zapT = (e.data.zapT ?? 3) - dt) <= 0) { const t = w.get(e.ai!.tgt); if (t && Math.hypot(t.x - e.x, t.y - e.y) < 9) { e.data.zapT = 4.5; const a = spawnArea(w, 'tele', t.x, t.y, 1.5, 0.9, e); a.data = { dmg: 12 * (1 + (e.ai!.lvl - 1) * 0.13), shock: 1, sfx: 'zap' }; w.emit({ t: 'telegraph', x: t.x, y: t.y, a: 1.5, b: 0.9, c: 0 }); } else e.data.zapT = 1; }
  if (e.data.affix) eliteTick(w, e, dt);
  ENEMIES[e.def].brain(w, e, dt);
  if (e.flying && e.def === 'gull') { /* z handled in brain */ }
}

// ------------------------------------------------------------------ definitions
const A = (o: Partial<Atk>): Atk => ({ range: 1.4, wind: 0.45, act: 0.12, rec: 0.6, cd: 1.2, dmg: 10, shape: 'arc', width: 1.0, lunge: 0, ...o });
export const ENEMIES: Record<string, EnemyDef> = {
  scuttler: { name: 'Scuttler', model: 'scuttler', team: TEAM.WILD, hp: 34, r: 0.42, h: 0.6, speed: 3.6, poise: 22, xp: 9, sight: 8, stag: 1.6, hitSfx: 'hit_shell', armorFront: 0.45, flinch: true, tokenW: 1, ring: 3.2,
    atks: [A({ range: 1.35, wind: 0.42, rec: 0.65, dmg: 9, lunge: 0.9, width: 0.9, cd: 1.3, sfx: 'crab_click' })], brain: brainScuttler, loot: { brass: [1, 4], mats: [['chitin', 0.45], ['pearl', 0.03]], gear: 0.035 }, tier: 1, card: 'scuttler' },
  gull: { name: 'Wreck-gull', model: 'gull', team: TEAM.BIRD, hp: 16, r: 0.3, h: 0.5, speed: 5.2, poise: 6, xp: 7, sight: 11, stag: 1.2, hitSfx: 'hit_flesh', flying: true, flinch: true, tokenW: 0.5, ring: 5, mass: 0.5,
    atks: [A({ dmg: 6 })], brain: brainGull, init: (w, e) => { e.z = e.id & 1 ? 0 : 2.2; e.solid = false; }, loot: { brass: [0, 3], mats: [['feather', 0.6]], gear: 0.02 }, tier: 1, card: 'gull', walkAnim: 'fly' },
  spitter: { name: 'Spitter', model: 'spitter', team: TEAM.WILD, hp: 40, r: 0.4, h: 0.9, mass: 99, speed: 0, poise: 30, xp: 11, sight: 10, stag: 2.2, hitSfx: 'hit_flesh', tokenW: 0, ring: 0,
    atks: [A({ dmg: 9 })], brain: brainSpitter, loot: { brass: [2, 5], mats: [['glim', 0.3], ['pearl', 0.05]], gear: 0.04 }, tier: 1, card: 'spitter' },
  urchin: { name: 'Roller', model: 'urchin', team: TEAM.WILD, hp: 44, r: 0.42, h: 0.7, speed: 2.6, poise: 40, xp: 12, sight: 9, stag: 1.6, hitSfx: 'hit_shell', tokenW: 1, ring: 5, mass: 2,
    atks: [A({ dmg: 13 })], brain: brainUrchin, loot: { brass: [2, 5], mats: [['chitin', 0.4], ['pearl', 0.05]], gear: 0.04 }, tier: 2, card: 'urchin', walkAnim: 'roll' },
  eel: { name: 'Lash-eel', model: 'eel', team: TEAM.WILD, hp: 52, r: 0.4, h: 0.8, speed: 3.2, poise: 26, xp: 14, sight: 7, stag: 1.5, hitSfx: 'hit_flesh', aquatic: true, flinch: true, tokenW: 1, ring: 3,
    atks: [A({ range: 2.6, shape: 'line', width: 0.5, wind: 0.5, act: 0.14, rec: 1.2, dmg: 13, lunge: 1.6, cd: 1.6, shock: 1, sfx: 'eel_hiss', kb: 3 })], brain: brainEel,
    init: (w, e) => { if (w.depthAt(e.x, e.y) > 0.03) e.ai!.st = AS.Hidden; }, loot: { brass: [3, 6], mats: [['gland', 0.4], ['fish', 0.5]], gear: 0.05 }, tier: 2, card: 'eel' },
  stray: { name: 'Stray', model: 'crablet', team: TEAM.WILD, hp: 70, r: 0.28, h: 0.5, mass: 0.6, speed: 4.4, poise: 9999, xp: 0, sight: 0, stag: 1, hitSfx: 'hit_flesh', tokenW: 0, ring: 0, atks: [A({ dmg: 0 })], brain: brainStray, loot: { brass: [0, 0], mats: [], gear: 0 } },
  c_crab: { name: 'Crablet', model: 'crablet', team: TEAM.NONE, hp: 9999, r: 0.2, h: 0.4, mass: 0.1, speed: 3, poise: 9999, xp: 0, sight: 0, stag: 1, hitSfx: 'hit_shell', tokenW: 0, ring: 0, atks: [A({ dmg: 0 })], brain: brainCritter, init: (w, e) => { e.solid = false; }, loot: { brass: [0, 0], mats: [], gear: 0 } },
  c_puffin: { name: 'Puffin', model: 'puffin', team: TEAM.NONE, hp: 9999, r: 0.2, h: 0.5, mass: 0.1, speed: 3, poise: 9999, xp: 0, sight: 0, stag: 1, hitSfx: 'hit_flesh', tokenW: 0, ring: 0, atks: [A({ dmg: 0 })], brain: brainCritter, init: (w, e) => { e.solid = false; }, loot: { brass: [0, 0], mats: [], gear: 0 } },
  c_otter: { name: 'Sea otter', model: 'otter', team: TEAM.NONE, hp: 9999, r: 0.25, h: 0.4, mass: 0.1, speed: 3, poise: 9999, xp: 0, sight: 0, stag: 1, hitSfx: 'hit_flesh', aquatic: true, tokenW: 0, ring: 0, atks: [A({ dmg: 0 })], brain: brainCritter, init: (w, e) => { e.solid = false; }, loot: { brass: [0, 0], mats: [], gear: 0 } },
  jelly: { name: 'Drifter', model: 'jelly', team: TEAM.BLOOM, hp: 22, r: 0.4, h: 1.3, speed: 1.7, poise: 999, xp: 9, sight: 9, stag: 0.5, hitSfx: 'hit_flesh', lightDrawn: true, tokenW: 0, ring: 0, mass: 0.35, flying: false,
    atks: [A({ dmg: 14 })], brain: brainJelly, loot: { brass: [1, 3], mats: [['glim', 0.5]], gear: 0.02 }, tier: 2, card: 'jelly', walkAnim: 'idle' },
  w_deck: { name: 'Wearer', model: 'w_deck', team: TEAM.BLOOM, hp: 64, r: 0.34, h: 1.7, speed: 3.4, poise: 30, xp: 16, sight: 10, stag: 1.3, hitSfx: 'hit_metal', lightDrawn: true, flinch: true, tokenW: 1, ring: 3.4, walkAnim: 'run',
    atks: [A({ range: 1.7, wind: 0.42, act: 0.12, rec: 0.6, dmg: 12, width: 1.1, lunge: 0.7, cd: 1.1, anim: 'a1' }), A({ range: 2.3, shape: 'line', width: 0.5, wind: 0.55, act: 0.12, rec: 0.75, dmg: 16, lunge: 1.5, cd: 1.5, anim: 'a3' })],
    brain: brainDeck, loot: { brass: [4, 9], mats: [['iron', 0.3], ['glim', 0.2], ['timber', 0.2]], gear: 0.07 }, tier: 3, card: 'wearer' },
  w_brute: { name: 'Anchor-bearer', model: 'w_brute', team: TEAM.BLOOM, hp: 150, r: 0.46, h: 1.9, mass: 5, speed: 2.3, poise: 80, xp: 34, sight: 10, stag: 2.0, hitSfx: 'hit_metal', lightDrawn: true, tokenW: 2, ring: 3.6, walkAnim: 'run',
    atks: [A({ range: 1.6, reach: 1.5, shape: 'circle', width: 1.9, wind: 0.95, act: 0.14, rec: 1.2, dmg: 26, cd: 1.6, anim: 'a3', heavy: true, kb: 8, sfx: 'swing_heavy', track: 0.3 })],
    brain: brainBrute, loot: { brass: [8, 16], mats: [['iron', 0.6], ['glim', 0.4], ['pearl', 0.12]], gear: 0.16 }, tier: 4, card: 'brute' },
  w_harp: { name: 'Drowned Harpooner', model: 'w_harp', team: TEAM.BLOOM, hp: 46, r: 0.34, h: 1.7, speed: 3.3, poise: 22, xp: 18, sight: 12, stag: 1.3, hitSfx: 'hit_metal', lightDrawn: true, flinch: true, tokenW: 1, ring: 7, walkAnim: 'run',
    atks: [A({ range: 12, wind: 0.8, act: 0.1, rec: 0.7, dmg: 14, cd: 2.2, anim: 'a1', track: 0.2 })], brain: brainHarp, loot: { brass: [4, 9], mats: [['iron', 0.3], ['glim', 0.25]], gear: 0.07 }, tier: 3, card: 'harpooner' },
  w_lamp: { name: 'Lamp-bearer', model: 'w_lamp', team: TEAM.BLOOM, hp: 56, r: 0.34, h: 1.7, speed: 3.0, poise: 26, xp: 24, sight: 12, stag: 1.5, hitSfx: 'hit_metal', lightDrawn: false, flinch: true, tokenW: 0, ring: 6, walkAnim: 'run',
    atks: [A({ range: 8, wind: 1.0, act: 0.1, rec: 0.9, dmg: 0, cd: 6, anim: 'cast' })], brain: brainLamp, init: (w, e) => { e.lightR = 5; e.lightC = [0.3, 0.9, 0.8]; }, loot: { brass: [6, 12], mats: [['glim', 0.8], ['oil', 0.4]], gear: 0.1 }, tier: 3, card: 'lampbearer' },
  angler: { name: 'False Light', model: 'angler', team: TEAM.BLOOM, hp: 170, r: 0.6, h: 1.1, mass: 5, speed: 2.9, poise: 70, xp: 40, sight: 9, stag: 1.8, hitSfx: 'hit_flesh', tokenW: 2, ring: 3.4,
    atks: [A({ range: 2.2, wind: 0.6, act: 0.14, rec: 0.95, dmg: 26, width: 1.0, lunge: 1.4, cd: 1.4, heavy: true, kb: 6, sfx: 'swing_heavy' })], brain: brainAngler,
    init: (w, e) => { e.ai!.st = AS.Hidden; e.lightR = 2.6; e.lightC = [1.0, 0.7, 0.3]; e.data.hittableHidden = true; }, loot: { brass: [10, 20], mats: [['glim', 0.8], ['pearl', 0.3], ['fish', 0.6]], gear: 0.3 }, tier: 4, card: 'angler' },
  hullback: { name: 'Hullback', model: 'hullback', team: TEAM.WILD, hp: 300, r: 0.95, h: 1.6, mass: 12, speed: 2.0, poise: 120, xp: 70, sight: 9, stag: 2.4, hitSfx: 'hit_shell', tokenW: 2, ring: 4,
    atks: [A({ range: 1.9, reach: 1.9, shape: 'circle', width: 1.7, wind: 0.85, act: 0.14, rec: 1.5, dmg: 30, cd: 1.3, heavy: true, kb: 8, sfx: 'swing_heavy', track: 0.3 })], brain: brainHullback,
    loot: { brass: [20, 36], mats: [['chitin', 1], ['pearl', 0.6], ['timber', 0.8]], gear: 0.6 }, tier: 5, card: 'hullback' },
};
void dist;
export { fighter, strike, wander, acquire, go, A as mkAtk };
import { registerBosses } from './bosses';
registerBosses();
