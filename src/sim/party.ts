// Party: join/leave, shared-screen tether, downed → revive → guttered (wipe) → wake at the last waylamp, gloamwax pickups.
import { G, clamp } from '../core/game';
import { Btn, SIM_DT, wsx, wsy } from '../core/types';
import type { Ent } from './types';
import { S } from './state';
import { makeEntity, addEntity, walkable, pickFrame, setAnim, entityById } from './world';
import { makePlayer, setLantern } from './player';
import { removeStatus } from './combat';

export const REVIVE_HOLD = 2.0, REVIVE_RANGE = 1.5, SPARK_TIME = 12, WIPE_DELAY = 1.5;

// ------------------------------------------------------------------ join / leave
function freeSpot(x: number, y: number, r: number): { x: number; y: number } {
  for (let ring = 0; ring < 6; ring++) {
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + ring * 0.4, d = ring === 0 ? 0 : 0.7 + ring * 0.5;
      const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
      if (walkable(px, py, r)) return { x: px, y: py };
      if (ring === 0) break;
    }
  }
  return { x, y };
}
export function addPlayer(inputSlot: number): Ent {
  // already bound? (same device pressing join twice)
  for (let i = 0; i < G.players.length; i++) { const q = G.players[i]; if (inputSlot >= 0 && q.player!.inputSlot === inputSlot) return q as Ent; }
  let slot = 0;
  for (; slot < 4; slot++) { let used = false; for (let i = 0; i < G.players.length; i++) if (G.players[i].player!.slot === slot) used = true; if (!used) break; }
  if (slot >= 4) return G.players[0] as Ent;
  const lead = G.players[0];
  const at = lead ? freeSpot(lead.x + 0.8, lead.y + 0.3, 0.3) : freeSpot(S.start.x, S.start.y, 0.3);
  const e = makePlayer(slot, inputSlot, at.x, at.y);
  if (lead) { e.player!.wax = lead.player!.wax; e.player!.kindled = lead.player!.kindled; e.facing = lead.facing; }
  addEntity(e);
  G.players.push(e);
  G.players.sort((a, b) => a.player!.slot - b.player!.slot);
  if (lead) { G.fx.burst('light', e.x, e.y, 0.8, 14, { speed: 2 }); G.audio.play('kindle', { x: e.x, y: e.y, vol: 0.6 }); }
  G.events.emit('playerJoin', { player: e });
  return e;
}
export function removePlayer(slot: number): void {
  for (let i = 0; i < G.players.length; i++) {
    const e = G.players[i];
    if (e.player!.slot !== slot) continue;
    if (G.players.length <= 1) return;           // somebody has to carry the lantern
    e.remove = true;
    G.players.splice(i, 1);
    G.fx.burst('smoke', e.x, e.y, 0.8, 8, { speed: 0.8, up: 1 });
    G.events.emit('playerLeave', { slot });
    return;
  }
}

/** Centroid (screen px) of local, standing players — the tether anchor. */
export function updateTether(): void {
  let n = 0, cx = 0, cy = 0;
  for (let i = 0; i < G.players.length; i++) {
    const e = G.players[i], p = e.player!;
    if (!p.local) continue;
    cx += wsx(e.x, e.y); cy += wsy(e.x, e.y); n++;
  }
  S.tetherN = n;
  if (n) { S.cx = cx / n; S.cy = cy / n; }
}

// ------------------------------------------------------------------ downed / revive / wipe
export function goDown(e: Ent): void {
  const p = e.player!, c = e.ctl!;
  if (p.downed) return;
  p.downed = true; p.reviveT = 0; p.charge = 0; p.streak = 0;
  e.hp = 0; e.vx = e.vy = 0; e.stagger = 0;
  c.state = 'downed'; c.downT = 0; c.holdT = 0; c.move = null; c.holding = false; c.buf = 0; c.art = null;
  e.statuses.length = 0; p.statuses.length = 0; e.tint = 0xffffff;
  // the lantern gutters to a coal
  e.light = { radius: 1.6, color: 0xff8a4a, intensity: 0.5, flicker: 0.5, z: 0.3 };
  setAnim(e, 'down'); e.animFrame = 0;
  G.audio.play('down', { x: e.x, y: e.y });
  G.fx.burst('smoke', e.x, e.y, 0.8, 8, { speed: 0.7, up: 1.2 });
  G.fx.shake(0.4);
  G.events.emit('playerDown', { player: e });
  // anyone still standing?
  let standing = 0;
  for (let i = 0; i < G.players.length; i++) if (!G.players[i].player!.downed) standing++;
  if (standing === 0) {
    const solo = G.players.length === 1;
    if (!(solo && !c.sparkUsed)) wipe();
  }
}
export function revive(e: Ent, frac: number, by: Ent | null): void {
  const p = e.player!, c = e.ctl!;
  if (!p.downed) return;
  p.downed = false; p.reviveT = 0;
  e.hp = Math.max(1, e.maxHp * frac); e.dead = false;
  c.state = 'idle'; c.t = 0; c.downT = 0; c.mercy = 1.5; e.iframes = 1.0;
  p.stamina = p.maxStamina; c.winded = false; c.stamDelay = 0;
  e.light = p.lanternOn ? c.lantern : null;
  setAnim(e, 'idle');
  G.audio.play('revive', { x: e.x, y: e.y });
  G.fx.burst('light', e.x, e.y, 0.8, 18, { speed: 2.6 });
  G.fx.burst('ember', e.x, e.y, 0.6, 10, { speed: 1.4, up: 2 });
  G.events.emit('playerRevived', { player: e });
  void by;
}
function wipe(): void {
  if (S.wipeT > 0) return;
  S.wipeT = WIPE_DELAY;
  // wax spills where the party fell (the richest purse; everyone carries the same share)
  let n = 0, fx = 0, fy = 0;
  for (let i = 0; i < G.players.length; i++) {
    const e = G.players[i], p = e.player!;
    if (p.wax > n) n = p.wax;
    fx += e.x; fy += e.y; p.wax = 0;
  }
  fx /= G.players.length; fy /= G.players.length;
  // an older spill is lost for good
  const es = G.area.entities;
  for (let i = 0; i < es.length; i++) if (es[i].pickup && es[i].pickup!.item === 'wax_lost') es[i].remove = true;
  S.lostWax = n > 0 ? { area: G.area.id, x: fx, y: fy, n } : null;
  if (S.lostWax) spawnLostWax();
  G.audio.play('lamp_out');
  G.events.emit('partyWipe', {});
}
export function spawnLostWax(): void {
  const l = S.lostWax;
  if (!l || l.area !== G.area.id) return;
  const e = spawnPickup('wax_lost', l.n, l.x, l.y);
  e.pickup!.magnet = false; e.pickup!.delay = 2.5; e.vx = e.vy = 0;
  e.light = { radius: 2.2, color: 0xffd27a, intensity: 0.7, flicker: 0.25, z: 0.4 };
}
/** Where the party wakes: the last kindled waylamp, else the start point. */
export function wakePoint(): { area: string; x: number; y: number } {
  const v = G.flags['lamp:last'];
  if (typeof v === 'string') {
    const s = v.split('|');
    if (s.length >= 3 && G.areas[s[0]]) return { area: s[0], x: parseFloat(s[1]), y: parseFloat(s[2]) };
  }
  return S.start;
}
function respawn(): void {
  const w = wakePoint();
  for (let i = 0; i < G.players.length; i++) {
    const e = G.players[i] as Ent, p = e.player!, c = e.ctl!;
    revive(e, 1, null);
    e.hp = e.maxHp; p.flask = p.maxFlask; p.flame = Math.min(p.flame, 1); c.sparkUsed = false;
    e.kx = e.ky = 0; e.freeze = 0;
    if (!p.lanternOn) setLantern(e, true);
  }
  // the world settles: living mobs forget the fight and go home
  const es = G.area.entities as Ent[];
  for (let i = 0; i < es.length; i++) {
    const m = es[i].mob; if (!m || es[i].dead) continue;
    m.targetId = 0; m.alert = 0; m.atk = null; m.engaging = false; es[i].hp = es[i].maxHp;
    if (es[i].mass > 0) { es[i].x = m.homeX; es[i].y = m.homeY; }
  }
  G.sim.setArea(w.area, w.x, w.y);
  G.events.emit('respawn', { area: w.area, x: w.x, y: w.y });
}

/** Per-step party bookkeeping: revive holds, Pip's spark, the wipe timer. */
export function updateParty(dt: number): void {
  if (S.wipeT > 0) {
    S.wipeT -= SIM_DT;
    if (S.wipeT <= 0) { S.wipeT = 0; respawn(); }
    return;
  }
  const solo = G.players.length === 1;
  for (let i = 0; i < G.players.length; i++) {
    const e = G.players[i] as Ent, p = e.player!, c = e.ctl!;
    if (!p.downed) continue;
    c.downT += dt;
    // an ally kneeling beside you with Interact held
    let helper: Ent | null = null;
    for (let k = 0; k < G.players.length; k++) {
      const o = G.players[k] as Ent;
      if (o === e || o.player!.downed) continue;
      const dx = o.x - e.x, dy = o.y - e.y;
      if (dx * dx + dy * dy > REVIVE_RANGE * REVIVE_RANGE) continue;
      const st = o.ctl!.state;
      if ((o.ctl!.input.held & Btn.Interact) && (st === 'idle' || st === 'block')) { helper = o; break; }
    }
    if (helper) {
      c.holdT += dt;
      p.reviveT = clamp(c.holdT / REVIVE_HOLD, 0, 1);
      if ((G.time.step & 15) === 0) G.fx.burst('ember', e.x, e.y, 0.4, 1, { speed: 0.5, up: 1.6 });
      if (c.holdT >= REVIVE_HOLD) { revive(e, 0.4, helper); c.holdT = 0; }
    } else if (solo && !c.sparkUsed) {
      // Pip's spark: the mothling rekindles you — once per rest. Holding Interact hurries her along.
      c.holdT += dt * ((c.input.held & Btn.Interact) ? 4 : 1);
      p.reviveT = clamp(c.holdT / SPARK_TIME, 0, 1);
      if ((G.time.step & 31) === 0) G.fx.burst('light', e.x, e.y, 0.9, 1, { speed: 0.6, up: 0.8 });
      if (c.holdT >= SPARK_TIME) { c.sparkUsed = true; c.holdT = 0; revive(e, 0.3, null); G.audio.play('chirp_happy', { x: e.x, y: e.y }); }
    } else {
      if (c.holdT > 0) c.holdT = Math.max(0, c.holdT - dt * 0.5);
      p.reviveT = clamp(c.holdT / REVIVE_HOLD, 0, 1);
    }
  }
}

// ------------------------------------------------------------------ pickups
const WAX_FRAMES = ['pickup/wax', 'item/wax', 'icon/wax', 'fx/wax'];
export function spawnPickup(item: string, count: number, x: number, y: number): Ent {
  const e = makeEntity('pickup', item, x, y);
  const wax = item === 'wax' || item === 'wax_lost';
  e.radius = 0.25; e.shadow = 0.15; e.emissive = wax; e.mass = 0;
  e.frame = wax ? pickFrame(WAX_FRAMES) : pickFrame(['pickup/' + item, 'item/' + item, 'icon/' + item]);
  if (wax) e.light = { radius: 1.1, color: 0xffd27a, intensity: 0.45, flicker: 0.2, z: 0.3 };
  // pops out and hops
  const a = G.rng.range(0, Math.PI * 2), sp = G.rng.range(1.2, 2.8);
  e.vx = Math.cos(a) * sp; e.vy = Math.sin(a) * sp; e.vz = G.rng.range(3, 4.5); e.z = 0.3;
  e.pickup = { item, count, magnet: wax, delay: 0.45 };
  return addEntity(e);
}
/** Scatter `total` wax as a handful of motes. */
export function spawnWax(x: number, y: number, total: number): void {
  const motes = Math.min(6, total);
  let left = total;
  for (let i = 0; i < motes; i++) {
    const n = i === motes - 1 ? left : Math.max(1, Math.floor(total / motes));
    left -= n;
    if (n > 0) spawnPickup('wax', n, x, y);
  }
}
export function updatePickup(e: Ent, dt: number): void {
  const pk = e.pickup!;
  e.age += dt;
  if (pk.delay > 0) pk.delay -= dt;
  // hop physics
  if (e.z > 0 || e.vz > 0) {
    e.vz -= 22 * dt; e.z += e.vz * dt;
    if (e.z <= 0) { e.z = 0; if (e.vz < -3) { e.vz = -e.vz * 0.35; e.z = 0.01; } else e.vz = 0; e.vx *= 0.5; e.vy *= 0.5; }
  } else { e.vx *= Math.max(0, 1 - 8 * dt); e.vy *= Math.max(0, 1 - 8 * dt); }
  let best: Ent | null = null, bd = 1e9;
  for (let i = 0; i < G.players.length; i++) {
    const p = G.players[i] as Ent;
    if (p.player!.downed) continue;
    const d = Math.hypot(p.x - e.x, p.y - e.y);
    if (d < bd) { bd = d; best = p; }
  }
  if (best && pk.delay <= 0) {
    if (bd < 0.6) { collect(e, best); return; }
    if (pk.magnet && bd < 3.4) {
      const pull = 26 * (1 - bd / 3.4) + 6;
      e.vx += ((best.x - e.x) / bd) * pull * dt; e.vy += ((best.y - e.y) / bd) * pull * dt;
      const v = Math.hypot(e.vx, e.vy), max = 11;
      if (v > max) { e.vx *= max / v; e.vy *= max / v; }
    }
  }
  const nx = e.x + e.vx * dt, ny = e.y + e.vy * dt;
  if (walkable(nx, ny, 0.1) || (pk.magnet && bd < 3.4)) { e.x = nx; e.y = ny; } else { e.vx = -e.vx * 0.4; e.vy = -e.vy * 0.4; }
  if (!e.frame && (G.time.step + e.id) % 24 === 0) G.fx.burst('wax', e.x, e.y, e.z + 0.2, 1, { speed: 0.2, up: 0.5 });
}
function collect(e: Ent, by: Ent): void {
  const pk = e.pickup!;
  e.remove = true;
  if (pk.item === 'wax' || pk.item === 'wax_lost') {
    // wax is shared: every lamplighter gets the full amount
    for (let i = 0; i < G.players.length; i++) G.players[i].player!.wax += pk.count;
    G.audio.play('pickup_wax', { x: e.x, y: e.y, pitch: 1 + G.rng.range(-0.06, 0.1) });
    G.fx.burst('wax', by.x, by.y, 0.9, pk.item === 'wax_lost' ? 16 : 3, { speed: 1.2, up: 1.4 });
    if (pk.item === 'wax_lost') { S.lostWax = null; G.fx.floatText('+' + pk.count + ' wax', by.x, by.y, by.height + 0.3, 0xffd27a, { big: true }); G.audio.play('pickup_rare', { x: e.x, y: e.y }); }
    G.events.emit('pickup', { player: by, item: 'wax', count: pk.count });
  } else {
    G.audio.play('pickup', { x: e.x, y: e.y });
    G.fx.burst('light', e.x, e.y, 0.5, 4, { speed: 1 });
    G.events.emit('pickup', { player: by, item: pk.item, count: pk.count });
  }
}
// keep bundlers from flagging unused helpers that other sim files import lazily
void removeStatus; void entityById;
