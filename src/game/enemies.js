// Infantry (both sides) and drones. Vehicles live in armor.js.
import { SoldierAnim } from '../gfx/soldier.js';
import { clamp, lerp, damp, dampAngle, turnTo, wrapAngle, dist, dist2, rnd, rndS, pick } from '../core/util.js';
import { T, D } from './fx.js';

const out = { x: 0, z: 0, slow: 0 }, fd = { x: 0, z: 0 };
export const ROLES = {
  grunt: { hp: 42, speed: 3.9, near: 6, far: 13.5, arm: 'ak', skin: 'grunt', burst: [3, 5], rate: 0.115, rest: [1.1, 2.1], bs: 20, dmg: 8, spread: 0.075, cover: 0.8, nade: 0.22, score: 100, charge: 4 },
  rusher: { hunch: 0.5, scale: 0.94, hp: 36, speed: 5.7, near: 0, far: 6.5, arm: 'shotgun', skin: 'rusher', burst: [1, 1], rate: 0.5, rest: [0.9, 1.3], bs: 19, dmg: 8, spread: 0.2, pellets: 5, tell: 0.34, cover: 0, score: 130, charge: 4, zig: 1 },
  heavy: { hp: 290, speed: 2.1, near: 5, far: 13.5, arm: 'lmg', skin: 'heavy', burst: [20, 28], rate: 0.075, rest: [1.5, 2.2], bs: 21, dmg: 8, spread: 0.1, tell: 0.75, sweep: 1, cover: 0, score: 400, charge: 12, scale: 1.34, r: 0.6, knockRes: 0.25, hold: 'hip', noTackle: 1, turn: 2.0 },
  sniper: { hp: 44, speed: 3.3, near: 14, far: 30, arm: 'dmr', skin: 'sniper', burst: [1, 1], rate: 1, rest: [2.0, 3.0], bs: 62, dmg: 44, spread: 0, tell: 1.35, laser: 1, cover: 1, score: 250, charge: 7, crouchy: 1 },
  shield: { scale: 1.12, hp: 80, speed: 2.7, near: 2.5, far: 9, arm: 'shield', skin: 'shield', burst: [2, 3], rate: 0.28, rest: [1.2, 1.9], bs: 19, dmg: 9, spread: 0.06, shield: 1, cover: 0, score: 250, charge: 7, hold: 'pistol', turn: 3.0 },
  grenadier: { scale: 1.09, hp: 58, speed: 3.4, near: 7, far: 14, arm: 'launcher', skin: 'grenadier', burst: [2, 3], rate: 0.55, rest: [2.4, 3.4], lob: 1, dmg: 60, cover: 0.7, score: 220, charge: 7 },
  rpg: { hp: 50, speed: 3.4, near: 8, far: 16, arm: 'rocket', skin: 'rpg', burst: [1, 1], rate: 1, rest: [3.2, 4.2], bs: 17, dmg: 85, splash: 3.2, tell: 0.95, laser: 2, cover: 0.7, score: 260, charge: 8, hold: 'shoulder' },
  flamer: { hp: 190, speed: 3.0, near: 0, far: 6.2, arm: 'flamer', skin: 'flamer', burst: [26, 34], rate: 0.05, rest: [1.0, 1.6], flame: 1, dmg: 4, tell: 0.4, cover: 0, score: 380, charge: 11, scale: 1.2, r: 0.5, knockRes: 0.5, hold: 'hip', tanks: 1, turn: 2.6 },
  officer: { scale: 1.08, hp: 120, speed: 4.0, near: 9, far: 16, arm: 'pistol', skin: 'officer', burst: [3, 4], rate: 0.2, rest: [1.2, 1.8], bs: 22, dmg: 9, spread: 0.05, cover: 1, aura: 1, score: 500, charge: 15, hold: 'pistol' },
  medic: { hp: 60, speed: 4.6, near: 10, far: 20, arm: 'pistol', skin: 'medic', burst: [2, 3], rate: 0.2, rest: [1.6, 2.4], bs: 20, dmg: 6, spread: 0.08, cover: 1, medic: 1, score: 350, charge: 9, hold: 'pistol' },
  // friendly
  squad: { hp: 170, speed: 5.4, near: 5, far: 18, arm: 'carbine', skin: 'squad', burst: [3, 5], rate: 0.1, rest: [0.5, 1.1], bs: 62, dmg: 11, spread: 0.05, cover: 0.4, ally: 1 },
  hostage: { hp: 120, speed: 5.0, near: 0, far: 0, arm: null, skin: 'hostage', burst: [0, 0], rate: 1, rest: [9, 9], ally: 1, cover: 0 },
};

export class Soldier {
  constructor(game, role, x, z, opt = {}) {
    const R = (this.R = ROLES[role]); this.g = game; this.role = role; this.team = R.ally ? 0 : 1; this.x = x; this.z = z; this.y = game.world.at(x, z); this.vx = this.vz = 0; this.face = opt.face ?? rnd(6.28); this.r = R.r ?? 0.42; this.h = 1.8; this.scale = R.scale ?? 1;
    this.hp = this.maxHp = R.hp * (R.ally ? 1 : game.diff.hp); this.alive = true; this.flash = 0; this.anim = new SoldierAnim(this.scale * rnd(0.97, 1.04)); this.seed = rnd(9); this.canTackle = !R.noTackle; this.state = opt.state ?? 'fight'; this.guard = opt.guard; this.home = [x, z]; this.patrol = opt.patrol; this.pi = 0;
    this.think = rnd(0.4); this.path = null; this.pathI = 0; this.goal = null; this.cover = null; this.fireT = rnd(0.6, 1.6); this.burst = 0; this.tellT = -1; this.reactT = 0; this.stag = 0; this.burnT = 0; this.crouched = false; this.hide = 0; this.supp = 0; this.noLos = 0; this.nadeCd = rnd(3, 9); this.tag = opt.tag; this.strafe = Math.random() < 0.5 ? 1 : -1; this.stepD = 0; this.shieldUp = !!R.shield; this.reload = -1; this.lastSeen = [x, z]; this.dropIn = opt.drop ?? 0; this.drop0 = this.dropIn;
    if (this.team) game.enemies.push(this); else game.friends.push(this);
  }
  get noTarget() { return this.dropIn > 0.4; }
  target() { let b = null, bd = 1e9; for (const u of this.team ? this.g.friends : this.g.enemies) { if (!u.alive || u.down || u.noTarget || u.proof) continue; let d = dist2(u.x, u.z, this.x, this.z); if (this.team && !u.isPlayer) d *= 1.9; if (!this.team && u.air) d *= 0.8; if (d < bd) { bd = d; b = u; } } this.td = Math.sqrt(bd); return b; }
  alert(x, z, delay) { if (this.state === 'fight' || !this.alive) return; this.state = 'fight'; this.reactT = delay ?? rnd(0.25, 0.7); this.lastSeen = [x, z]; this.bark('!'); this.fireT = rnd(0.4, 1.0); }
  bark(t) { const said = (this.g.barks ??= {}), now = this.g.time; if (now - (said[t] ?? -9) < 2.4) return; said[t] = now; if (this.team && this.g.onScreen(this.x, this.z)) this.g.hud?.float(this.x, this.y + 2.4 * this.scale, this.z, t, '#ff5a44', 0.8, this); }

  update(dt) {
    const g = this.g, w = g.world, R = this.R; this.flash = Math.max(0, this.flash - dt * 7);
    if (!this.alive) { this.deadT += dt; this.anim.stepRag(dt, (x, z) => { const h = w.push(x, z, 0.2, out); return h && !h.low ? [out.x - x, out.z - z] : null; }); return; }
    if (this.dropIn > 0) { this.dropIn = Math.max(0, this.dropIn - dt * 6.5); this.y = w.at(this.x, this.z) + this.dropIn; g.fx.beams.add(this.x, this.y + 1.4, this.z, this.x, this.y + 14, this.z, 0.03, '#20241f', 0.4, 0); this.pose(dt); if (this.dropIn === 0) g.fx.dust(this.x, this.z, 5, 0.7); return; }
    if (this.floorT > 0) { // knocked flat but alive
      this.floorT -= dt; this.anim.stepRag(dt, (x, z) => { const h = w.push(x, z, 0.3, out); return h ? [out.x - x, out.z - z] : null; }); this.anim.gripInHand(); const c = this.anim.rag.p[0].p; w.push(c.x, c.z, this.r, out); this.x = out.x; this.z = out.z; this.y = w.at(this.x, this.z); this.vx = this.vz = this.kx = this.kz = 0; if (this.floorT <= 0) { this.anim.riseFrom(0.45); this.stag = 0.45; this.path = null; } return;
    }
    if (this.burnT > 0) { this.burnT -= dt; this.bt = (this.bt ?? 0) + dt; if (this.bt > 0.25) { this.bt = 0; this.takeHit(6, { src: 'fire', dx: 0, dz: 0, knock: 0, tick: 1, team: 0, owner: this.burnBy }); if (!this.alive) return; } if (Math.random() < 0.6) g.fx.p.emit(T.FIRE, 1, { x: this.x, y: this.y + 0.9, z: this.z, spread: 0.3, sy: 0.6, dy: 1, cone: 0.3, v0: 0.8, v1: 2.2, l0: 0.25, l1: 0.5, s0: 0.2, s1: 0.5, color: '#ff7a22', em: 4 }); }
    if (this.supp > 0) this.supp -= dt; this.nadeCd -= dt;
    let mx = 0, mz = 0, want = null, sp = R.speed * (this.buff > 0 ? 1.18 : 1); this.buff = Math.max(0, (this.buff ?? 0) - dt);
    if (this.stag > 0) { this.stag -= dt; this.tellT = -1; this.burst = 0; } else if (this.state === 'patrol' || this.state === 'idle') { want = this.idle(dt); sp *= 0.42; } else if (this.state === 'follow' || (R.ally && this.state === 'fight')) want = this.ally(dt); else want = this.fight(dt);
    if (want) { mx = want[0]; mz = want[1]; const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; } }
    if (this.burnT > 0 && this.scale < 1.1 && this.team) { const a = this.seed * 7 + g.time * 5; mx = Math.sin(a); mz = Math.cos(a); sp *= 1.2; this.tellT = -1; this.burst = 0; }
    if (this.crouched && l1(mx, mz) > 0.2) this.crouched = false; if (this.firing) sp *= 0.55;
    // separation
    for (const u of this.team ? g.enemies : g.friends) { if (u === this || !u.alive || u.air) continue; const dx = this.x - u.x, dz = this.z - u.z, rr = this.team && this.state === 'fight' && !u.isVehicle ? 2.5 : this.r + u.r + 0.35, d2 = dx * dx + dz * dz; if (d2 < rr * rr && d2 > 1e-5) { const d = Math.sqrt(d2), k = (rr - d) / rr; mx += (dx / d) * k * 1.5; mz += (dz / d) * k * 1.5; } }
    const k = 11; this.vx = damp(this.vx, mx * sp, k, dt); this.vz = damp(this.vz, mz * sp, k, dt);
    if (this.kx || this.kz) { this.x += this.kx * dt; this.z += this.kz * dt; this.kx = damp(this.kx, 0, 9, dt); this.kz = damp(this.kz, 0, 9, dt); if (Math.abs(this.kx) + Math.abs(this.kz) < 0.1) this.kx = this.kz = 0; }
    out.slow = 0; w.push(this.x + this.vx * dt * (this.slowed ? 0.5 : 1), this.z + this.vz * dt * (this.slowed ? 0.5 : 1), this.r * 0.9, out); this.slowed = out.slow; this.x = out.x; this.z = out.z; this.y = w.at(this.x, this.z);
    const s = Math.hypot(this.vx, this.vz); this.stepD += s * dt; if (this.stepD > 1.5) { this.stepD = 0; if (s > 2 && g.onScreen(this.x, this.z)) { g.fx.step(this.x, this.z, s * 0.6); w.decals.add(D.PRINT, this.x + rndS(0.12), this.z + rndS(0.12), 0.09, 0.17, Math.atan2(this.vx, this.vz), w.def.printCol ?? '#1d1610', w.def.printA ?? 0.3); } }
    this.pose(dt);
  }
  turn(a, dt, k) { this.face = this.R.turn ? turnTo(this.face, a, this.R.turn * dt * (k ?? 1)) : dampAngle(this.face, a, k ?? 9, dt); }
  idle(dt) {
    const g = this.g; const t = this.target(), S = g.hush ? 0.6 : 1; if (t && this.td < 24 * S && (this.td < 5 || (Math.abs(wrapAngle(Math.atan2(t.x - this.x, t.z - this.z) - this.face)) < 1.2 && this.td < 19 * S)) && g.world.los(this.x, this.z, t.x, t.z) && !g.support.smoked(this.x, this.z, t.x, t.z)) { this.seeT = (this.seeT ?? 0) + dt * (this.td < 10 ? 2.5 : 1); if (this.seeT > 0.45) { this.alert(t.x, t.z); g.alertNear(this.x, this.z, 13, t); } } else this.seeT = 0;
    if (!this.patrol) { this.think -= dt; if (this.think < 0) { this.think = rnd(1.5, 4); this.lookA = this.face + rndS(1.2); } if (this.lookA !== undefined) this.turn(this.lookA, dt, 3); return null; }
    const p = this.patrol[this.pi % this.patrol.length]; if (dist2(p[0], p[1], this.x, this.z) < 1) { this.pi++; this.path = null; } return this.goTo(p[0], p[1], dt, true);
  }
  goTo(x, z, dt, face) {
    if (!this.path || !this.goal || dist2(this.goal[0], this.goal[1], x, z) > 1.5) { if (!this.g.pathBudget()) return null; this.goal = [x, z]; this.path = this.g.world.path(this.x, this.z, x, z); this.pathI = 0; if (!this.path) { this.pathFail = (this.pathFail ?? 0) + 1; return null; } this.stuck = 0; }
    const p = this.path[this.pathI]; if (!p) return null; const dx = p[0] - this.x, dz = p[1] - this.z, d = Math.hypot(dx, dz); if (d < 0.45) { this.pathI++; return this.pathI >= this.path.length ? null : [dx, dz]; }
    this.stuck = Math.hypot(this.vx, this.vz) < 0.4 ? (this.stuck ?? 0) + dt : 0; if (this.stuck > 0.9) { this.path = null; this.stuck = 0; return [rndS(1), rndS(1)]; }
    if (face) this.turn(Math.atan2(dx, dz), dt, 8); return [dx / d, dz / d];
  }
  aimAt(t, dt, k) { this.turn(Math.atan2(t.x - this.x, t.z - this.z), dt, k); }
  // cover that blocks the line to the target, at a distance this role likes, not already claimed
  findCover(t, flank) {
    const g = this.g, R = this.R; let best = null, bs = -1e9; const ta = Math.atan2(this.x - t.x, this.z - t.z);
    for (const c of g.world.cover) { const d0 = dist2(c.x, c.z, this.x, this.z); if (d0 > 260 || (c.used && c.used !== this && c.used.alive)) continue; const d = dist(c.x, c.z, t.x, t.z); if (d < R.near || d > R.far + 2) continue; const ox = c.o.x - c.x, oz = c.o.z - c.z, l = Math.hypot(ox, oz) || 1, tx = (t.x - c.x) / d, tz = (t.z - c.z) / d, dot = (ox / l) * tx + (oz / l) * tz; if (c.o.c ? dot < 0.75 : dot < 0.35) continue; let s = dot * 4 - Math.sqrt(d0) * 0.35 - Math.abs(d - (R.near + R.far) / 2) * 0.12 + (c.low ? 1.6 : 0) + rnd(1.6); if (flank) s += Math.abs(wrapAngle(Math.atan2(c.x - t.x, c.z - t.z) - ta)) * 2.4; if (s > bs) { bs = s; best = c; } }
    return best;
  }
  fight(dt) {
    const g = this.g, w = g.world, R = this.R, t = this.target(); if (!t) { this.firing = false; return this.state === 'fight' && this.home ? this.goTo(this.home[0], this.home[1], dt, true) : null; }
    if (this.reactT > 0) { this.reactT -= dt; this.aimAt(t, dt, 6); return null; }
    const los = (this.losT = (this.losT ?? 0) - dt) <= 0 ? ((this.losT = 0.12 + rnd(0.06)), (this.seen = w.los(this.x, this.z, t.x, t.z) && !g.support.smoked(this.x, this.z, t.x, t.z))) : this.seen; if (los) { this.noLos = 0; this.lastSeen = [t.x, t.z]; } else this.noLos += dt;
    if (R.aura) { this.auraT = (this.auraT ?? 0) - dt; if (this.auraT <= 0) { this.auraT = 0.5; for (const e of g.enemies) if (e !== this && e.alive && e.R && dist2(e.x, e.z, this.x, this.z) < 100) e.buff = 0.8; } g.fx.marks.add(4, this.x, this.y, this.z, 1.5, '#c79bff', 0.6, 0); this.callT = (this.callT ?? rnd(5, 8)) - dt; if (this.callT < 0 && this.td < 26) { this.callT = 18; this.bark('CALLING REINFORCEMENTS'); g.director.flare(this); } }
    // nobody camps out of view: after a few seconds unseen, leave cover and push until the fight is on screen again
    const seenNow = los && g.onScreen(this.x, this.z, -0.6); this.offT = seenNow ? 0 : (this.offT ?? 0) + dt; if (this.offT > (R.laser === 1 ? 9 : 4)) { if (!this.press && this.cover) { this.cover.used = null; this.cover = null; } this.press = true; } else if (seenNow && this.td < R.far) this.press = false;
    // run from live grenades
    for (const n of g.combat.nades) if (n.team === 0 && n.src !== 'gl' && dist2(n.x, n.z, this.x, this.z) < (n.r + 0.6) ** 2 && n.bounces > 0 && !R.shield && this.scale < 1.1) { if (!this.fled) { this.fled = 1; if (Math.random() < 0.6) this.bark('GRENADE!'); } this.firing = false; this.burst = 0; this.tellT = -1; const a = Math.atan2(this.x - n.x, this.z - n.z); this.turn(a, dt, 12); return [Math.sin(a), Math.cos(a)]; } this.fled = 0;
    if (R.medic) { const m = this.tend(dt); if (m) return m === true ? null : m; }
    const shootOk = this.shoot(dt, t, los);
    if (shootOk === 'hold') return null;
    if (R.shield) this.aimAt(t, dt, 1);
    if (this.press) { const f = w.flowDir(this.x, this.z, fd); this.crouched = false; this.spot = null; if (f < 1e8 && (fd.x || fd.z)) { this.turn(Math.atan2(fd.x, fd.z), dt, 8); return [fd.x, fd.z]; } return this.goTo(t.x, t.z, dt, true); }
    // positioning
    this.think -= dt; let move = null;
    if (R.cover && this.cover && (this.cover.used !== this || !this.cover.o.alive)) this.cover = null;
    if (this.think <= 0) {
      this.think = rnd(0.35, 0.7);
      if (R.cover) {
        const bad = this.cover && (this.td < R.near * 0.6 || this.td > R.far + 5 || !coverHolds(this.cover, t)); const stale = this.cover && (this.coverT ?? 0) > rnd(5, 11);
        if (!this.cover || bad || stale) { if (Math.random() < R.cover || bad) { const fl = Math.random() < 0.45, c = this.findCover(t, fl); if (fl && c && Math.abs(wrapAngle(Math.atan2(c.x - t.x, c.z - t.z) - Math.atan2(this.x - t.x, this.z - t.z))) > 0.7 && this.g.time > (this.g.flankT ?? 0)) { this.g.flankT = this.g.time + 7; this.bark('FLANKING'); } if (this.cover) this.cover.used = null; this.cover = c; if (c) { c.used = this; this.path = null; this.coverT = 0; } } }
      }
      // stack up behind a shield carrier when there is one to walk behind
      const sh = !this.cover && this.role === 'grunt' ? g.enemies.find((e) => e.R?.shield && e.alive && e.shieldUp && e.state === 'fight' && dist2(e.x, e.z, this.x, this.z) < 110 && ((e.tail ??= new Set()).has(this) || [...e.tail].filter((q) => q.alive).length < 3)) : null;
      if (sh) { sh.tail.add(this); const n = [...sh.tail].indexOf(this), l = Math.max(1, dist(sh.x, sh.z, t.x, t.z)), bx = (sh.x - t.x) / l, bz = (sh.z - t.z) / l, off = (n % 3) - 1, x = sh.x + bx * 1.7 - bz * off * 1.0, z = sh.z + bz * 1.7 + bx * off * 1.0; if (w.walkable(x, z)) { this.spot = [x, z]; this.path = null; } } else
      if (!this.cover) { if (R.far < 8) this.spot = null; else if (!this.spot || dist2(this.spot[0], this.spot[1], this.x, this.z) < 2 || this.td < R.near || !los) { const a = Math.atan2(this.x - t.x, this.z - t.z) + rndS(0.9), d = lerp(R.near, R.far, rnd(0.25, 0.7)); const x = t.x + Math.sin(a) * d, z = t.z + Math.cos(a) * d; if (w.walkable(x, z) && w.los(x, z, t.x, t.z)) { this.spot = [x, z]; this.path = null; } } }
    }
    if (this.cover) {
      const c = this.cover, d = dist2(c.x, c.z, this.x, this.z); this.coverT = (this.coverT ?? 0) + dt; if (d > 0.35) { move = this.goTo(c.x, c.z, dt, this.td > 14 && !this.firing); if (!move && !this.path) { c.used = null; this.cover = null; } } else {
        this.crouched = c.low && (this.hide > 0 || this.supp > 0 || (this.burst <= 0 && this.tellT < 0 && this.fireT > 0.35)); if (this.hide > 0) this.hide -= dt;
        if (!c.low && !los && this.fireT < 0.2) { const a = Math.atan2(t.x - this.x, t.z - this.z) + 1.57 * this.strafe; move = [Math.sin(a) * 0.8, Math.cos(a) * 0.8]; if (this.noLos > 2.5) { this.strafe *= -1; this.noLos = 0; c.used = null; this.cover = null; } }
      }
    } else if (R.far < 8 || (this.noLos > 1.6 && !this.spot)) {
      if (this.td > (R.near || 1.1) + 0.2 || !los) { if (los && this.td < 9) { const a = Math.atan2(t.x - this.x, t.z - this.z) + (R.zig ? Math.sin(g.time * 3.4 + this.seed * 5) * 0.75 : 0); move = [Math.sin(a), Math.cos(a)]; } else { const f = w.flowDir(this.x, this.z, fd); if (f < 1e8 && (fd.x || fd.z)) { const off = R.zig ? Math.sin(g.time * 2.6 + this.seed * 5) * 0.5 : 0; move = [fd.x + fd.z * off, fd.z - fd.x * off]; } else move = this.goTo(t.x, t.z, dt); } }
    } else if (this.spot) { move = this.goTo(this.spot[0], this.spot[1], dt); if (!move && !this.path) this.spot = null; }
    if (!R.shield && !(this.path && this.cover && this.td > 14)) this.aimAt(t, dt, los ? 9 : 5); if (R.shield && this.stag <= 0 && !this.broken) this.shieldUp = true;
    return move;
  }
  // Medic: find the nearest man down, kneel by him, put him back in the fight. Once per casualty.
  tend(dt) {
    const g = this.g; if (!this.pat || this.pat.alive || this.pat.revived) { this.pat = null; let bd = 220; for (const b of g.enemies) { if (b.alive || !b.anim || b.revived || b.isVehicle || b.char || b.deadT < 0.8 || b.deadT > 22 || b.claimed) continue; const p = b.anim.rag?.p[0].p; if (!p) continue; const d = dist2(p.x, p.z, this.x, this.z); if (d < bd) { bd = d; this.pat = b; } } if (this.pat) { this.pat.claimed = this; this.heal = 0; this.path = null; } }
    const b = this.pat; if (!b) return null; const p = b.anim.rag.p[0].p; if (b.claimed !== this) { this.pat = null; return null; } if (dist2(p.x, p.z, this.x, this.z) > 1.7) return this.goTo(p.x, p.z, dt, true) ?? null; this.crouched = true; this.turn(Math.atan2(p.x - this.x, p.z - this.z), dt, 8); this.heal += dt / 2.4; g.fx.marks.add(4, p.x, this.y, p.z, 1.3, '#7dff9a', 0.9, this.heal); if (Math.random() < dt * 5) g.fx.p.emit(T.EMBER, 1, { x: p.x, y: this.y + 0.3, z: p.z, spread: 0.5, dy: 1, cone: 0.2, v0: 0.6, v1: 1.4, l0: 0.5, l1: 1, s0: 0.05, s1: 0.03, color: '#7dff9a', em: 6 });
    if (this.heal >= 1) { b.x = p.x; b.z = p.z; b.y = g.world.at(p.x, p.z); b.alive = true; b.revived = true; b.hp = b.maxHp * 0.6; b.char = undefined; b.floorT = 0; b.stag = 0.7; b.burnT = 0; b.path = null; b.cover = null; b.state = 'fight'; b.vx = b.vz = b.kx = b.kz = 0; b.anim.riseFrom(0.8); const k = g.director.bodies.indexOf(b); if (k >= 0) g.director.bodies.splice(k, 1); this.pat = null; b.bark('BACK UP'); g.audio.at('swap', b.x, b.z); } return true;
  }
  // Fire control: wait for a token, telegraph, burst. Returns 'hold' when the unit must stand still.
  shoot(dt, t, los) {
    const g = this.g, R = this.R, rate = this.buff > 0 ? 0.75 : 1; this.firing = false; if (this.crouched && this.hide > 0) return; const vis = g.onScreen(this.x, this.z, R.laser ? 5 : -2);
    if (this.burst > 0) {
      this.firing = true; this.shotT -= dt; if (R.sweep) this.turn(Math.atan2(t.x - this.x, t.z - this.z), dt, 0.55); else if (!R.shield) this.aimAt(t, dt, 5);
      if (this.shotT <= 0) { this.shotT += R.rate * rate; this.fireOne(t); if (--this.burst <= 0) { this.fireT = rnd(...R.rest) * rate * g.diff.rest; g.director.release(this); this.hide = this.cover?.low ? rnd(0.5, 1.3) : 0; if (Math.random() < 0.4) this.reload = 0; } } return R.sweep || R.flame ? undefined : R.zig ? undefined : 'hold';
    }
    if (this.tellT >= 0) {
      this.tellT += dt; this.firing = true; const a = Math.atan2(t.x - this.x, t.z - this.z), lock = R.tell - 0.28; if (this.tellT < lock || !R.laser) { this.turn(a, dt, R.laser ? 14 : undefined); this.lockA = this.face; }
      if (R.laser) { const m = this.anim.muzzle, L = 34, h = g.world.ray(this.x, this.z, this.x + Math.sin(this.face) * L, this.z + Math.cos(this.face) * L, (o) => o.low || o.def.passBullets || o.water, {}), k = h ? h.t * L : L, on = this.tellT > lock; g.fx.beams.add(m.x, m.y, m.z, this.x + Math.sin(this.face) * k, 1.15 + this.y, this.z + Math.cos(this.face) * k, on ? 0.075 : 0.028, '#ff2a1c', on ? 9 : 3.2, 0); if (!this.glint) { this.glint = 1; g.audio.at('lock', this.x, this.z, 0.7); } } else if (Math.random() < 0.5) g.fx.p.emit(T.GLOW, 1, { x: this.anim.muzzle.x, y: this.anim.muzzle.y, z: this.anim.muzzle.z, dy: 0, v0: 0, v1: 0, l0: 0.06, l1: 0.09, s0: 0.1, s1: 0.32, color: '#ff4a2a', em: 5 });
      if (this.tellT >= R.tell) { this.tellT = -1; this.glint = 0; this.burst = Math.round(rnd(...R.burst)); this.shotT = 0; } return 'hold';
    }
    this.fireT -= dt; if (this.fireT > 0 || !los || !vis || this.supp > 0.4) return; if (this.td > R.far + 4 && !R.laser) return; if (R.flame && this.td > 6.5) return;
    if (Math.abs(wrapAngle(Math.atan2(t.x - this.x, t.z - this.z) - this.face)) > 0.45) return;
    if (this.team && !g.director.token(this)) { this.fireT = rnd(0.15, 0.4); return; }
    if (g.mission.num === 1 && g.time < 16) this.nadeCd = Math.max(this.nadeCd, 1.5);
    if (R.nade && this.nadeCd <= 0 && this.td > 6 && this.td < 15 && Math.random() < R.nade * g.diff.nade) { this.nadeCd = rnd(9, 16); this.throwNade(t); this.fireT = rnd(1, 1.6); g.director.release(this); return; }
    this.crouched = false; if (R.tell) this.tellT = 0; else { this.burst = Math.round(rnd(...R.burst)); this.shotT = 0.14; }
  }
  throwNade(t) { const g = this.g, x = t.x + t.vx * 0.5 + rndS(1), z = t.z + t.vz * 0.5 + rndS(1); this.throwT = 0; g.combat.lob({ x: this.x, y: this.y + 1.7, z: this.z, team: 1, dmg: 70, r: 3.6, fuse: 1.75, owner: this }, x, z, 1.0); this.bark('FRAG OUT'); }
  fireOne(t) {
    const g = this.g, R = this.R, m = this.anim.muzzle; this.anim.recoil = Math.min(1.2, this.anim.recoil + (R.sweep ? 0.35 : 0.6)); const col = this.team ? '#ff4a2e' : '#ffe08a';
    if (R.lob) { const x = t.x + t.vx * rnd(0.3, 0.9) + rndS(1.3), z = t.z + t.vz * rnd(0.3, 0.9) + rndS(1.3), d = dist(this.x, this.z, x, z), tm = clamp(d / 12, 0.75, 1.4); g.combat.lob({ x: m.x, y: m.y, z: m.z, team: 1, dmg: R.dmg, r: 2.9, fuse: tm + 0.05, impact: 1, src: 'gl', owner: this }, x, z, tm); g.fx.muzzle(m.x, m.y, m.z, this.face, { color: '#ffb050' }); g.audio.shot('thump', this.x, this.z, 1, 0.6); return; }
    if (R.flame) { const a = this.face + rndS(0.12); g.combat.bullet({ x: m.x, y: m.y, z: m.z, a, speed: 14, range: 6.6, dmg: R.dmg, team: 1, kind: 'f', owner: this, knock: 0 }); if (this.burst % 2) g.fx.flame(m.x, m.y, m.z, a, 1); if (this.burst % 4 === 0) g.audio.at('flamepuff', this.x, this.z, 0.6); return; }
    const n = R.pellets ?? 1; const lead = this.team ? clamp(this.td / R.bs, 0, 0.9) * g.diff.lead : 0; const base = R.sweep || R.laser === 1 ? this.face : Math.atan2(t.x + t.vx * lead - m.x, t.z + t.vz * lead - m.z);
    let ox = m.x, oz = m.z; if (g.world.ray(this.x, this.z, m.x, m.z, (o) => o.low || o.def.passBullets || o.water, {})) { ox = this.x; oz = this.z; }
    for (let i = 0; i < n; i++) { const a = base + (n > 1 ? ((i / (n - 1)) * 2 - 1) * R.spread : rndS((R.spread ?? 0.02) * g.diff.spread)); const vy = !this.team && t.air ? clamp((t.y + (t.alt ?? 0) - m.y) / Math.max(0.15, this.td / R.bs), -30, 40) : 0; g.combat.bullet({ x: ox, y: m.y, z: oz, vy, a, speed: R.bs, range: R.laser ? 42 : R.far + 9, dmg: R.dmg, team: this.team, kind: R.splash ? 'r' : 'b', splash: R.splash ?? 0, owner: this, w: this.team ? 0.075 : 0.045, color: col, knock: R.laser === 1 ? 5 : 1.2, len: R.laser === 1 ? 3 : undefined }); }
    g.fx.muzzle(m.x, m.y, m.z, base, { color: this.team ? '#ff9a5a' : '#ffc56a', flash: n > 1 ? 1.4 : 0.85 }); if (!R.splash && Math.random() < 0.6) g.fx.casing(m.x - Math.sin(base) * 0.6, m.y, m.z - Math.cos(base) * 0.6, base, n > 1 ? 1.8 : 1); g.audio.shot(R.splash ? 'rocket' : { ak: 'ak', lmg: 'lmg', shotgun: 'shotgun', dmr: 'dmr', pistol: 'pistol', shield: 'pistol', carbine: 'carbine' }[R.arm] ?? 'ak', this.x, this.z, 1, 0.55);
  }
  ally(dt) {
    const g = this.g, R = this.R, L = g.players.find((p) => !p.dead) ?? g.players[0]; const t = R.arm ? this.target() : null; const los = t && this.td < 22 && g.world.los(this.x, this.z, t.x, t.z); let r;
    if (los) { this.reactT = 0; r = this.shoot(dt, t, true); this.aimAt(t, dt, 10); } else { this.firing = false; this.burst = 0; }
    const i = g.friends.indexOf(this), a = L.aim + Math.PI + (i % 2 ? 0.8 : -0.8) * (1 + (i >> 1) * 0.4), d = this.hold ? 0 : 2.6 + (i >> 1) * 0.9; const gx = this.hold ? this.hold[0] : L.x + Math.sin(a) * d, gz = this.hold ? this.hold[1] : L.z + Math.cos(a) * d; const far = dist(this.x, this.z, gx, gz);
    if (!this.hold && dist2(this.x, this.z, L.x, L.z) > 900) { const s = g.world.spot(L.x, L.z, 2, 5); if (s) { this.x = s[0]; this.z = s[1]; this.path = null; } }
    if (far < 1.6 || (los && far < 6)) return null; if (r === 'hold') return null; return this.goTo(gx, gz, dt, !los);
  }

  takeHit(dmg, i) {
    if (!this.alive) return; const g = this.g, R = this.R; if (this.team === 0 && i.team === 0) { return; } if (this.team === 0) dmg *= 0.5 * g.diff.dmg;
    const from = Math.atan2(-(i.dx ?? 0), -(i.dz ?? 0)), front = Math.abs(wrapAngle(from - this.face));
    if (R.shield && this.shieldUp && this.stag <= 0 && front < 1.05 && (i.src === 'bullet' || i.src === 'fire')) { g.fx.ping(i.x, 1.2 + this.y, i.z, -i.dx, -i.dz); g.audio.at('ricochet', this.x, this.z, 0.7); this.kx = (this.kx ?? 0) + i.dx * 0.7; this.kz = (this.kz ?? 0) + i.dz * 0.7; this.flash = 0.25; this.shieldHp = (this.shieldHp ?? 230) - dmg * (i.weapon === 'dmr' ? 1.6 : i.weapon === 'shotgun' ? 1.3 : 1); this.crack = 1 - this.shieldHp / 230; if (this.shieldHp <= 0) { this.broken = 1; this.shieldUp = false; this.stag = 1.6; g.fx.chunks.emit(16, { x: i.x, y: this.y + 1.1, z: i.z, dx: i.dx, dz: i.dz, dy: 0.8, cone: 0.5, v0: 2, v1: 7, s0: 0.08, s1: 0.4, color: '#2d3238', g: this.y }); g.audio.at('metalbreak', this.x, this.z); g.hud?.float(this.x, this.y + 2.4, this.z, 'SHIELD BROKEN', '#ffd23f', 1.1, this); return 'block'; } if (this.crack > 0.5 && !this.warned) { this.warned = 1; g.hud?.float(this.x, this.y + 2.4, this.z, 'SHIELD CRACKING', '#e9e0c6', 0.9, this); } if (i.weapon === 'shotgun' || i.weapon === 'dmr') { this.sh = (this.sh ?? 0) + (i.weapon === 'dmr' ? 5 : 1); if (this.sh > 6) { this.sh = 0; this.stag = 1.2; this.bark('!!'); } } return 'block'; }
    if (R.shield && (i.blast || i.src === 'tackle' || i.src === 'rail')) { this.stag = 1.5; this.shieldUp = false; }
    if (R.tanks && i.src === 'bullet' && front > 2.0) { dmg *= 2.4; }
    if (i.quiet && this.state !== 'fight') { dmg *= 2; g.hud?.float(this.x, this.y + 2.5, this.z, 'UNSEEN', '#bfe3f0', 0.8); } if (this.floorT > 0) dmg *= 1.5; this.hp -= dmg; if (!i.tick) this.flash = Math.min(1, 0.85 + dmg * 0.006); this.anim.flinch = Math.min(1, this.anim.flinch + 0.2 + dmg * 0.016); if (i.src === 'bullet' && (R.knockRes ?? 1) > 0.6) { this.vx *= 0.5; this.vz *= 0.5; this.anim.jolt = rndS(0.5); this.anim.joltP = 0.16; }
    const kr = R.knockRes ?? 1; if (i.knock) { this.kx = (this.kx ?? 0) + i.dx * i.knock * kr * 1.25; this.kz = (this.kz ?? 0) + i.dz * i.knock * kr * 1.25; }
    if (i.burn) { this.burnT = Math.max(this.burnT, 2.2); this.burnBy = i.owner; } if (g.perk('hot') && i.src === 'bullet' && i.team === 0) { this.hotN = (this.hotN ?? 0) + 1; if (this.hotN >= 5) { this.burnT = 2.2; this.burnBy = i.owner; } }
    if (i.weapon === 'shotgun' && i.d0 < 7.5 && !R.noTackle) { this.stag = Math.max(this.stag, 0.9); if (R.shield) this.shieldUp = false; } if (dmg > 30 && kr > 0.6 && !i.tick) this.stag = Math.max(this.stag, i.stagger ?? 0.28); if (i.stagger) this.stag = Math.max(this.stag, i.stagger * kr); if (this.cover) this.supp = Math.max(this.supp, 0.35);
    if (R.noTackle && !i.tick && this.alive) { this.poise = Math.max(0, (this.poise ?? 0) - (g.time - (this.poT ?? 0)) * 45) + dmg; this.poT = g.time; if (this.poise > 105 && g.time > (this.brk ?? 0)) { this.poise = 0; this.brk = g.time + 2.6; this.stag = Math.max(this.stag, 0.75); this.burst = 0; this.tellT = -1; this.fireT = Math.max(this.fireT, 0.9); this.anim.flinch = 1; this.anim.jolt = rndS(0.9); g.director.release(this); g.fx.chunks.emit(9, { x: this.x, y: this.y + 1.5, z: this.z, dx: i.dx, dz: i.dz, dy: 0.7, cone: 0.5, v0: 3, v1: 8, l0: 4, l1: 8, s0: 0.06, s1: 0.2, color: '#8f979b', g: this.y }); g.audio.at('metalbreak', this.x, this.z, 0.6); g.hud?.float(this.x, this.y + 2.7, this.z, 'STAGGERED', '#ffd23f', 0.7, this); } }
    if (this.state !== 'fight' && this.team) this.alert(i.owner?.x ?? this.x, i.owner?.z ?? this.z, 0.12);
    if (i.src === 'bullet' || i.src === 'rail') { g.fx.blood(i.x, this.y + 1.15, i.z, i.dx, i.dz, this.scale > 1.1 ? 0.6 : 1); g.fx.p.emit(T.DUST, 3, { x: this.x + i.dx * 0.3, y: this.y + 1.2, z: this.z + i.dz * 0.3, dx: i.dx, dz: i.dz, dy: 0.25, cone: 0.3, v0: 3, v1: 8, l0: 0.16, l1: 0.34, s0: 0.12, s1: 0.75, color: '#d8c8b4', g: this.y }); g.fx.p.emit(T.SPARK, 4, { x: i.x, y: this.y + 1.2, z: i.z, dx: -i.dx, dz: -i.dz, dy: 0.4, cone: 0.5, v0: 3, v1: 10, l0: 0.08, l1: 0.2, s0: 0.025, s1: 0.012, color: '#ffe0a8', em: 8, g: this.y }); if (R.scale > 1.1 && Math.random() < 0.5) g.fx.impact('metal', i.x, this.y + 1.2, i.z, -i.dx, -i.dz, 0.5); }
    if (this.team && i.team === 0) g.onHit(this, dmg, i); if (this.hp <= 0) this.die(i); else if (this.team && !i.tick && ((i.weapon === 'shotgun' && i.d0 < 7.5) || i.src === 'tackle' || (i.blast && dmg > 22))) this.floor(i, i.src === 'tackle' ? 1.0 : 1.25);
  }
  floor(i, t) { if (this.floorT > 0 || !this.alive || this.R.noTackle || this.dropIn > 0) return; const k = clamp((i.knock ?? 6) * 0.5, 2.5, 6.5); this.pose(0); this.anim.startRag((i.dx ?? 0) * k, i.lift ? 3.2 : 1.6, (i.dz ?? 0) * k, this.y, rndS(2)); this.floorT = t; this.burst = 0; this.tellT = -1; this.firing = false; this.shieldUp = false; if (this.cover) { this.cover.used = null; this.cover = null; } this.g.director.release(this); }
  die(i) {
    const g = this.g, R = this.R; this.alive = false; this.deadT = 0; this.claimed = null; if (this.pat) { this.pat.claimed = null; this.pat = null; } if (this.cover) this.cover.used = null; g.director.release(this); const sg = i.weapon === 'shotgun' && (i.d0 ?? 9) < 11, k = clamp((i.knock ?? 2) * 1.8, 5.4, 11) * (sg ? 2.1 : i.weapon === 'dmr' ? 1.9 : 1), up = i.lift ?? (i.src === 'tackle' ? 3 : sg ? 3.6 : i.weapon === 'dmr' ? 3.6 : 2.9); if (i.src === 'bullet' && !sg && this.team) { g.hitstop(0.024); g.fx.blood(this.x, this.y + 1.2, this.z, i.dx, i.dz, 2.4); g.fx.p.emit(T.GLOW, 1, { x: this.x, y: this.y + 1.2, z: this.z, dy: 0, v0: 0, v1: 0, l0: 0.06, l1: 0.08, s0: 0.5, s1: 1.1, color: '#ffe6c0', em: 2.4 }); g.shake(0.05, this.x, this.z); } if (sg) { g.hitstop(0.045); g.shake(0.16, this.x, this.z); g.fx.blood(this.x, this.y + 1.2, this.z, i.dx, i.dz, 3); g.fx.dust(this.x, this.z, 5, 0.9); } if (!(this.floorT > 0)) this.pose(0);
    this.anim.startRag((i.dx ?? 0) * k + this.vx * 0.5, up, (i.dz ?? 0) * k + this.vz * 0.5, this.y, rndS(k * 0.5)); if (i.src !== 'fire') g.after(0.7, () => { const p = this.anim.rag?.p[1].p; if (p) g.fx.pool(p.x, p.z); });
    this.char = i.src === 'fire' || i.blast ? 0.75 : 0; g.audio.at('death', this.x, this.z, 0.7);
    if (this.team) { g.director.corpse(this); if (R.arm) g.drops.gun(R.arm, this.anim.weapon, i.dx ?? 0, i.dz ?? 0); if (R.tanks) g.combat.queueBoom(this.x, this.z, { r: 4.2, dmg: 110, fire: 1, team: 0, src: 'barrel', owner: i.owner, delay: 0.25 }); g.onKill(this, i); } else { g.stats.lost = (g.stats.lost ?? 0) + 1; g.radio('OVERLORD', `We lost ${this.name ?? 'one of ours'}.`); g.director.corpse(this); }
  }
  pose(dt) { const R = this.R; if (this.reload >= 0) { this.reload += dt / 1.1; if (this.reload > 1) this.reload = -1; } if (this.throwT >= 0) { this.throwT += dt / 0.4; if (this.throwT > 1) this.throwT = -1; } this.anim.pose({ x: this.x, y: this.y, z: this.z, face: this.face, vx: this.vx, vz: this.vz, crouch: this.crouched ? 1.25 : R.hunch ? R.hunch : R.crouchy && this.tellT >= 0 ? 0.6 : 0, reload: this.reload, roll: -1, throwT: this.throwT ?? -1, low: this.state === 'patrol' || this.state === 'idle' || this.stag > 0.3 ? 1 : 0, hold: { type: R.hold ?? 'rifle', len: 0.9, fz: R.hold === 'pistol' ? 0.02 : 0.36 } }, dt); }
  draw(cast) { cast.soldier(this.R.skin, this.anim, this.flash, this.char ?? (this.burnT > 0 ? 0.35 : 0), this.seed, this.alive ? 0 : 0.92); if (this.alive && this.R.arm) cast.arm(this.broken ? 'pistol' : this.R.arm, this.anim.weapon, this.crack ? Math.max(this.flash * 0.5, this.crack * 0.16) : this.flash * 0.5); }
}
const l1 = (a, b) => Math.abs(a) + Math.abs(b);
const coverHolds = (c, t) => { const d = dist(c.x, c.z, t.x, t.z), ox = c.o.x - c.x, oz = c.o.z - c.z, l = Math.hypot(ox, oz) || 1; return ((ox / l) * (t.x - c.x) + (oz / l) * (t.z - c.z)) / d > (c.o.c ? 0.5 : 0.15); };

// FPV drones: 'kami' dives, 'gun' orbits and strafes.
export class Drone {
  constructor(game, kind, x, z, opt = {}) { this.g = game; this.kind = kind; this.role = kind; this.team = 1; this.x = x; this.z = z; this.y = 0; this.alt = opt.alt ?? 5; this.r = 0.5; this.h = 0.4; this.air = true; this.alive = true; this.hp = this.maxHp = (kind === 'kami' ? 20 : 46) * game.diff.hp; this.vx = this.vz = 0; this.face = 0; this.flash = 0; this.t = rnd(9); this.state = 'fight'; this.fireT = rnd(1, 2); this.burst = 0; this.dive = -1; this.orbit = Math.random() < 0.5 ? 1 : -1; this.R = { score: kind === 'kami' ? 90 : 160, charge: 3 }; this.scale = 1; this.tag = opt.tag; game.enemies.push(this); }
  alert() {}
  update(dt) {
    const g = this.g; this.flash = Math.max(0, this.flash - dt * 7); this.t += dt; if (!this.alive) return; let t = null, bd = 1e9; for (const u of g.friends) if (u.alive && !u.down) { const d = dist2(u.x, u.z, this.x, this.z) * (u.isPlayer ? 1 : 2); if (d < bd) { bd = d; t = u; } } if (!t) return; const d = Math.sqrt(bd), a = Math.atan2(t.x - this.x, t.z - this.z); const gy = g.world.at(this.x, this.z);
    g.audio.loopAt('drone', this.x, this.z, 1);
    if (this.kind === 'kami') {
      if (this.dive < 0) { const s = d > 9 ? 7.5 : 4; this.vx = damp(this.vx, Math.sin(a) * s + Math.sin(this.t * 3) * 2, 3, dt); this.vz = damp(this.vz, Math.cos(a) * s + Math.cos(this.t * 2.6) * 2, 3, dt); this.alt = damp(this.alt, 4.2 + Math.sin(this.t * 4) * 0.3, 3, dt); if (d < 9.5 && g.director.token(this)) { this.dive = 0; g.audio.at('beep', this.x, this.z); } } else {
        this.dive += dt; const tele = 0.55; if (this.dive < tele) { this.vx = damp(this.vx, 0, 6, dt); this.vz = damp(this.vz, 0, 6, dt); this.alt = damp(this.alt, 4.6, 5, dt); this.tx = t.x + t.vx * 0.3; this.tz = t.z + t.vz * 0.3; g.fx.marks.add(0, this.tx, g.world.at(this.tx, this.tz), this.tz, 2.3, '#ff2a1a', 0.9, this.dive / tele); g.fx.beams.add(this.x, gy + this.alt, this.z, this.tx, g.world.at(this.tx, this.tz) + 0.1, this.tz, 0.035, '#ff2a1c', 4, 0); this.dA = Math.atan2(this.tx - this.x, this.tz - this.z); this.dT = Math.max(0.2, dist(this.x, this.z, this.tx, this.tz) / 19); this.a0 = this.alt; } else { const k = (this.dive - tele) / this.dT; this.vx = Math.sin(this.dA) * 19; this.vz = Math.cos(this.dA) * 19; this.alt = lerp(this.a0, 0.3, k * k); g.fx.marks.add(0, this.tx, g.world.at(this.tx, this.tz), this.tz, 2.3, '#ff2a1a', 0.9, 1); if (k >= 1 || (dist2(this.x, this.z, t.x, t.z) < 0.7 && this.alt < 1.6 && !t.rolling)) { this.die({ dx: 0, dz: 0, self: 1 }); return; } }
      } this.face = dampAngle(this.face, a, 8, dt);
    } else {
      const want = 8.5, o = a + Math.PI + this.orbit * 0.7, gx = t.x + Math.sin(o) * want, gz = t.z + Math.cos(o) * want, m = Math.atan2(gx - this.x, gz - this.z), s = Math.min(6.5, dist(gx, gz, this.x, this.z) * 1.6); this.vx = damp(this.vx, Math.sin(m) * s, 2.6, dt); this.vz = damp(this.vz, Math.cos(m) * s, 2.6, dt); this.alt = damp(this.alt, 3.6 + Math.sin(this.t * 2) * 0.3, 2, dt); this.face = dampAngle(this.face, a, 6, dt); this.fireT -= dt; if (Math.random() < dt * 0.25) this.orbit *= -1;
      if (this.burst > 0) { this.sT -= dt; if (this.sT <= 0) { this.sT = 0.13; this.burst--; g.combat.bullet({ x: this.x + Math.sin(a) * 0.4, y: gy + this.alt - 0.1, z: this.z + Math.cos(a) * 0.4, vy: (1.1 - this.alt) / Math.max(0.2, d / 17), a: a + rndS(0.08), speed: 17, range: 17, dmg: 6, team: 1, owner: this, color: '#ff4a2e', w: 0.07 }); g.fx.muzzle(this.x, gy + this.alt - 0.1, this.z, a, { color: '#ff9a5a', flash: 0.6 }); g.audio.shot('smg', this.x, this.z, 1, 0.35); if (!this.burst) g.director.release(this); } } else if (this.fireT < 0 && d < 14 && g.director.token(this)) { this.fireT = rnd(1.8, 3); this.burst = 5; this.sT = 0.3; g.audio.at('beep', this.x, this.z, 0.5); }
    }
    this.x += this.vx * dt; this.z += this.vz * dt; this.y = gy; g.fx.marks.add(5, this.x, gy, this.z, 0.6, '#000000', 0.8);
  }
  takeHit(dmg, i) { if (!this.alive) return; this.hp -= dmg; this.flash = 1; this.vx += (i.dx ?? 0) * 2; this.vz += (i.dz ?? 0) * 2; this.g.fx.impact('metal', this.x, this.y + this.alt, this.z, 0, 0, 1); if (i.team === 0) this.g.onHit(this, dmg, i); if (this.hp <= 0) this.die(i); }
  die(i) { if (!this.alive) return; this.alive = false; const g = this.g; g.director.release(this); g.enemies.splice(g.enemies.indexOf(this), 1); if (this.kind === 'kami') g.combat.explode(this.x, this.z, { r: i.self ? 2.4 : 2.8, dmg: i.self ? 75 : 70, team: i.self ? 1 : 0, src: 'drone', y: i.self ? 0 : this.alt, owner: i.owner }); else g.fx.explosion(this.x, this.y + this.alt, this.z, 1.6, { ground: false, smoke: 0.5 }); g.fx.chunks.emit(8, { x: this.x, y: this.y + this.alt, z: this.z, dy: 0.4, cone: 1, v0: 2, v1: 7, s0: 0.06, s1: 0.22, color: '#24272a', g: this.y }); if (!i.self) { g.audio.at('explode', this.x, this.z, 0.5); g.onKill(this, i); } }
  draw(cast) { cast.drone(this); }
}
