import * as THREE from 'three/webgpu';
import { clamp, lerp, damp, dampAngle, wrapAngle, turnTo, dist, dist2, rnd, rndS, TAU } from '../core/util.js';
import { SoldierAnim } from '../gfx/soldier.js';
import { W } from './weapons.js';
import { SUPPORT, SUPPORT_ORDER } from './weapons.js';
import { T, D } from './fx.js';
import { TEAM } from './cast.js';

const out = { x: 0, z: 0, slow: 0 };
const makeGun = (id, k = 1) => ({ id, w: W[id], mag: Math.round(W[id].mag * k), max: Math.round(W[id].mag * k), res: W[id].ammo ?? Infinity });

export class Player {
  constructor(game, idx, x, z) {
    this.g = game; this.idx = idx; this.isPlayer = true; this.team = 0; this.r = 0.42; this.h = 1.8; this.anim = new SoldierAnim(1.08);
    const u = game.save.up; this.maxPlates = 2 + (u.plates ?? 0) + (game.perk('kev') ? 1 : 0); this.maxFrags = 3 + (u.frags ?? 0);
    const lo = game.loadout; this.guns = [makeGun(lo.primary), lo.special ? makeGun(lo.special) : null]; this.cur = 0; this.side = makeGun('pistol');
    this.charge = 0; this.sup = 0; this.supports = game.supports?.length ? game.supports : SUPPORT_ORDER.slice(0, 4); this.attach = lo.attach ?? null; if (this.attach === 'ext') { const G = this.guns[0]; G.max = Math.round(G.max * 1.35); G.mag = G.max; } this.mult = 1; this.multT = 0;
    this.spawn(x, z);
  }
  spawn(x, z) {
    Object.assign(this, { x, z, y: this.g.world.at(x, z), vx: 0, vz: 0, face: 0, aim: 0, aimX: x, aimZ: z + 5, hp: 100, maxHp: 100, plates: this.maxPlates - (this.g.mode === 'campaign' ? 0 : 0), frags: this.maxFrags, alive: true, dead: false, down: false, rolling: false, rollT: -1, rollCd: 0, rollDir: 0, cd: 0, reloadT: -1, reloadFail: false, hot: 0, bloom: 0, flash: 0, sinceHit: 9, spin: 0, chargeT: 0, holdNade: false, throwT: -1, holdSup: false, swapT: 0, stepD: 0, inv: 1.2, burnT: 0, vehicle: null, kick: 0, shots: 0, useT: 0 }); this.anim.rag = null;
    if (this.g.conds?.has('paper')) { this.maxPlates = this.plates = 0; this.maxHp = this.hp = 60; }
  }
  costOf(id) { return Math.round(SUPPORT[id].cost * (this.g.perk('cheap') ? 0.75 : 1)); }
  get gun() { return this.guns[this.cur] ?? this.side; }
  give(id) { const k = W[id].cls === 'primary' ? 0 : 1; this.guns[k] = makeGun(id, 1); this.cur = k; this.cancelReload(); this.swapT = 0.25; this.g.hud?.weapon(this); }

  update(dt, c) {
    const g = this.g, w = g.world, fx = g.fx; this.flash = Math.max(0, this.flash - dt * 6); this.inv = Math.max(0, this.inv - dt); this.sinceHit += dt; this.rollCd -= dt; this.cd -= dt; this.swapT -= dt; this.kick = damp(this.kick, 0, 14, dt);
    if (this.multT > 0) { this.multT -= dt; if (this.multT <= 0 && this.mult > 1) { this.mult = Math.max(1, this.mult - 1); this.multT = 1.1; } }
    if (this.dead) { this.anim.stepRag(dt); return; }
    if (this.down) return this.updateDown(dt);
    if (this.vehicle) return this.vehicle.drive(dt, c, this);
    if (this.fpv) return this.flyFpv(dt, c);
    // aim
    if (c.aim === 'mouse') { const p = g.mouseGround(this.y + 1.15); this.aimX = p.x; this.aimZ = p.z; if (dist2(p.x, p.z, this.x, this.z) > 0.2) this.aim = Math.atan2(p.x - this.x, p.z - this.z); } else {
      if (c.aim === 'stick') { let a = Math.atan2(c.ax, c.ay); a = this.assist(a); this.aim = dampAngle(this.aim, a, 26, dt); this.aimMag = Math.hypot(c.ax, c.ay); } else if (Math.hypot(c.mx, c.my) > 0.2 && !c.fire) this.aim = dampAngle(this.aim, Math.atan2(c.mx, c.my), 9, dt); else if (c.fire) this.aim = dampAngle(this.aim, this.assist(this.aim), 12, dt);
      const reach = this.holdNade || this.holdSup ? lerp(4, 15, clamp(this.aimMag ?? 0.5)) : 11; this.aimX = this.x + Math.sin(this.aim) * reach; this.aimZ = this.z + Math.cos(this.aim) * reach;
    }
    const up = g.save.up, G = this.gun, W_ = G.w;
    // roll
    if (c.roll && this.rollCd <= 0 && this.rollT < 0 && !this.lock) { const m = Math.hypot(c.mx, c.my); this.rollDir = m > 0.2 ? Math.atan2(c.mx, c.my) : this.aim; this.rollT = 0; this.rolling = true; this.rollHits = []; if (W_.id === 'smg') { G.mag = Math.min(G.max, G.mag + 12); this.cancelReload(); } g.stats.rolls = (g.stats.rolls ?? 0) + 1; this.holdNade = this.holdSup = false; g.audio.at('roll', this.x, this.z); fx.dust(this.x, this.z, 16, 1.3); if (g.perk('spring') && G.res > 0) { G.mag = Math.min(G.max, G.mag + Math.ceil(G.max * 0.25)); } }
    let tx, tz;
    if (this.rollT >= 0) {
      this.rollT += dt / 0.46; const s = lerp(13.2, 6.5, this.rollT); tx = Math.sin(this.rollDir) * s; tz = Math.cos(this.rollDir) * s; this.vx = tx; this.vz = tz; this.rolling = this.rollT < 0.74; if (Math.random() < 0.7) fx.dust(this.x, this.z, 2, 0.7);
      for (const e of g.enemies) if (e.alive && e.canTackle && !this.rollHits.includes(e) && dist2(e.x, e.z, this.x, this.z) < 1.3) { this.rollHits.push(e); e.takeHit(18, { src: 'tackle', x: this.x, z: this.z, dx: Math.sin(this.rollDir), dz: Math.cos(this.rollDir), knock: 9, team: 0, stagger: 1.1 }); g.shake(0.16, this.x, this.z); g.audio.at('tackle', e.x, e.z); g.hitstop(0.035); }
      if (this.rollT >= 1) { this.rollT = -1; this.rolling = false; this.winded = g.time - (this.rollEnd ?? -9) < 1.25 ? Math.min(3, (this.winded ?? 0) + 1) : 0; this.rollEnd = g.time; this.rollCd = (0.42 + 0.42 * this.winded) * (1 - 0.12 * (up.boots ?? 0)) * (g.perk('spring') ? 0.6 : 1); }
    } else {
      let sp = 6.1 * (1 + 0.06 * (up.boots ?? 0)) * (W_.move ?? 1); if (this.firing) sp *= 0.8; if (this.holdNade || this.holdSup) sp *= 0.75; if (this.slowed) sp *= 0.42; if (this.burnT > 0) sp *= 1.05; const k = 15; tx = c.mx * sp; tz = c.my * sp; this.vx = damp(this.vx, tx, k, dt); this.vz = damp(this.vz, tz, k, dt);
    }
    out.slow = 0; w.push(this.x + this.vx * dt, this.z + this.vz * dt, this.r, out); this.slowed = out.slow && this.rollT < 0; if (dt > 0) { const rx = (out.x - this.x) / dt, rz = (out.z - this.z) / dt; if (this.rollT < 0) { this.vx = rx; this.vz = rz; } } this.x = out.x; this.z = out.z; this.y = w.at(this.x, this.z);
    const spd = Math.hypot(this.vx, this.vz); this.stepD += spd * dt; if (this.stepD > 1.65 && this.rollT < 0) { this.stepD = 0; this.foot = -(this.foot ?? 1); g.audio.at('step', this.x, this.z, 0.5); fx.step(this.x, this.z, spd); const a = Math.atan2(this.vx, this.vz); w.decals.add(D.PRINT, this.x + Math.cos(a) * 0.13 * this.foot, this.z - Math.sin(a) * 0.13 * this.foot, 0.09, 0.17, a, w.def.printCol ?? '#1d1610', w.def.printA ?? 0.3); }
    this.still = spd < 0.6 && this.rollT < 0 ? (this.still ?? 0) + dt : 0; this.run = this.wasFiring ? Math.min(3, (this.run ?? 0) + dt) : Math.max(0, (this.run ?? 0) - dt * 3);
    if (this.gun.w.id === 'dmr' && this.still > 0.12 && this.swapT <= 0) { const m = this.anim.muzzle, L = 26, k = clamp(this.still / 0.5), h = w.ray(this.x, this.z, this.x + Math.sin(this.aim) * L, this.z + Math.cos(this.aim) * L, (o) => o.low || o.def.passBullets || o.water, {}), q = (h ? h.t : 1) * L; fx.beams.add(m.x, m.y, m.z, this.x + Math.sin(this.aim) * q, m.y, this.z + Math.cos(this.aim) * q, 0.02 + (k >= 1 ? 0.02 : 0), '#7fd8ff', k >= 1 ? 3 : 0.8 * k, 0); }
    this.face = this.rollT >= 0 ? this.face : dampAngle(this.face, this.aim, 30, dt);
    if (this.burnT > 0) { this.burnT -= dt; this.hurt(9 * dt, null, true); if (Math.random() < 0.5) fx.p.emit(T.FIRE, 1, { x: this.x, y: this.y + 1, z: this.z, spread: 0.3, dy: 1, cone: 0.3, v0: 1, v1: 2, l0: 0.2, l1: 0.4, s0: 0.15, s1: 0.4, color: '#ff7a22', em: 4 }); if (this.rolling) this.burnT = 0; }
    // health climbs back to half on its own; the rest takes a medkit
    if (this.sinceHit > 4 && this.hp < 50) this.hp = Math.min(50, this.hp + 14 * dt);

    // weapon handling
    if (c.swap || c.slot === 9) this.swap(); this.firing = false;
    if (this.reloadT >= 0) this.updateReload(dt, c.reload); else if (c.reload && G.mag < G.max && G.res > 0) this.startReload();
    const busy = this.rollT >= 0 || this.swapT > 0 || this.holdNade || this.throwT >= 0 || this.holdSup || this.lock;
    this.bloom = damp(this.bloom, 0, 7, dt);
    if (W_.spin) { this.spin = clamp(this.spin + (c.fire && !busy ? dt / W_.spin : -dt * 1.6)); g.audio.loop('spin' + this.idx, 'spin', this.spin, 0.5 + this.spin); }
    if (c.fire && !busy) { if (G.mag <= 0 || (this.reloadT >= 0 && W_.shells && G.mag < 1)) { if (this.reloadT < 0) { if (G.res > 0) this.startReload(); else { if (c.firePress) g.audio.at('dry', this.x, this.z); this.dryOut(); } } } else { if (this.reloadT >= 0) this.cancelReload(); if (!W_.spin || this.spin > 0.9) { if (W_.charge) { this.chargeT += dt; if (this.chargeT >= W_.charge && this.cd <= 0) { this.chargeT = 0; this.shoot(G); } } else { let n = 0; if (this.cd < -0.05) this.cd = 0; while (this.cd <= 0 && G.mag > 0 && n++ < 4) this.shoot(G); } } this.firing = true; } } else this.chargeT = 0; this.wasFiring = this.firing;
    g.audio.loop('flame' + this.idx, 'flameloop', this.firing && W_.kind === 'flame' ? 1 : 0);
    // grenade
    if (this.throwT >= 0) { this.throwT += dt / 0.34; if (this.throwT >= 1) this.throwT = -1; }
    const [ax, az] = this.reach(14.5);
    if (c.grenade && this.frags > 0 && this.rollT < 0 && this.throwT < 0) { this.holdNade = true; } else if (this.holdNade) { this.holdNade = false; if (this.rollT < 0) this.throwFrag(ax, az); }
    if (this.holdNade) { fx.marks.add(2, ax, w.at(ax, az), az, 4.2, '#ffd23f', 0.9); this.arc(ax, az); }
    this.supportInput(dt, c);
    this.pose(dt);
  }
  supportInput(dt, c) { if (this.g.conds?.has('silence')) { this.charge = 0; if (c.support && this.g.time > (this.noR ?? 0)) { this.noR = this.g.time + 2; this.g.hud?.tip('RADIO SILENCE', 1); } return; }
    const g = this.g, w = g.world, fx = g.fx;
    if (c.wheel) { this.sup = (this.sup + c.wheel + this.supports.length) % this.supports.length; g.audio.ui('tick'); } if (c.slot >= 0 && c.slot < this.supports.length) { this.sup = c.slot; g.audio.ui('tick'); }
    const S = SUPPORT[this.supports[this.sup]];
    if (c.support && this.rollT < 0) { if (!this.holdSup && !this.supDeny) { if (this.charge >= this.costOf(S.icon)) { this.holdSup = true; g.audio.ui('radio'); } else { this.supDeny = true; g.audio.ui('deny'); g.hud?.deny(); } } } else { this.supDeny = false; if (this.holdSup) { this.holdSup = false; this.charge -= this.costOf(S.icon); if (S.icon === 'fpv') this.launchFpv(); else g.support.call(this.supports[this.sup], ...this.reach(20), this.aim, this); } }
    if (this.holdSup) { const [sx, sz] = this.reach(20), y = w.at(sx, sz); if (S.self) fx.marks.add(2, this.x, this.y, this.z, 2.2, '#f3efe2', 1); else if (S.across) fx.marks.add(3, sx, y, sz, 1.4, '#f3efe2', 0.95, 1, this.aim, S.strip / 2.8); else if (S.strip) fx.marks.add(3, sx + Math.sin(this.aim) * 0, y, sz, S.strip / 2 + 2, '#f3efe2', 0.95, 1, this.aim, S.r / (S.strip / 2 + 2)); else fx.marks.add(2, sx, y, sz, S.r, '#f3efe2', 1); if (S.r > 3 && dist(sx, sz, this.x, this.z) < S.r + 1.5) g.hud?.tip('DANGER CLOSE', 0.2); }
  }
  reach(max) { const d = dist(this.x, this.z, this.aimX, this.aimZ), k = d > max ? max / d : 1; return [this.x + (this.aimX - this.x) * k, this.z + (this.aimZ - this.z) * k]; }
  launchFpv() { const g = this.g; this.fpv = { kind: 'kami', x: this.x, z: this.z, y: this.y, alt: 1.6, vx: 0, vz: 0, face: this.aim, t: 0, flash: 0, life: 8 }; this.cancelReload(); g.radio('WASP', 'Your sticks. Do not bring it back.'); g.audio.at('beep', this.x, this.z); g.hud?.tip('FIRE TO DETONATE', 2); }
  // The soldier kneels over the goggles while the drone chases the cursor; contact or the trigger sets it off.
  flyFpv(dt, c) {
    const g = this.g, q = this.fpv, w = g.world; q.t += dt; q.life -= dt; this.vx = damp(this.vx, 0, 12, dt); this.vz = damp(this.vz, 0, 12, dt); let a, m = 1; if (c.aim === 'mouse') { const p = g.mouseGround(q.y + 1); a = Math.atan2(p.x - q.x, p.z - q.z); m = clamp(dist(p.x, p.z, q.x, q.z) / 5, 0.15, 1); } else { const s = Math.hypot(c.ax, c.ay) > 0.15 ? [c.ax, c.ay] : [c.mx, c.my]; a = Math.atan2(s[0], s[1]); m = Math.min(1, Math.hypot(...s)); if (m < 0.1) { a = q.face; m = 0.35; } }
    if (c.aim === 'mouse' && Math.hypot(c.mx, c.my) > 0.2) { a = Math.atan2(c.mx, c.my); m = 1; }
    q.face = dampAngle(q.face, a, 7, dt); q.vx = damp(q.vx, Math.sin(q.face) * 17 * m, 4.5, dt); q.vz = damp(q.vz, Math.cos(q.face) * 17 * m, 4.5, dt); q.x += q.vx * dt; q.z += q.vz * dt; const b = w.bounds; q.x = clamp(q.x, b[0], b[2]); q.z = clamp(q.z, b[1], b[3]); q.y = w.at(q.x, q.z); q.alt = damp(q.alt, 2.0 + Math.sin(q.t * 6) * 0.1, 3, dt); g.audio.loopAt('drone', q.x, q.z, 1.4); g.fx.marks.add(2, q.x, q.y, q.z, 4.2, '#ffd23f', 0.8); g.fx.marks.add(5, q.x, q.y, q.z, 0.6, '#000000', 0.7); this.aim = dampAngle(this.aim, Math.atan2(q.x - this.x, q.z - this.z), 6, dt); this.face = this.aim; this.aimX = q.x; this.aimZ = q.z; w.push(this.x + this.vx * dt, this.z + this.vz * dt, this.r, out); this.x = out.x; this.z = out.z; this.y = w.at(this.x, this.z);
    const hitW = w.ray(q.x - q.vx * dt, q.z - q.vz * dt, q.x, q.z, (o) => o.h < 2.4 || o.def.passBullets || o.water || o.def.falls, {}); let near = false; for (const e of g.enemies) if (e.alive && dist2(e.x, e.z, q.x, q.z) < (e.r + 0.7) ** 2) near = true;
    if ((c.fire && q.t > 0.35) || near || hitW || q.life <= 0 || c.roll) { this.fpv = null; g.combat.explode(q.x, q.z, { r: 4.4, dmg: 280, team: 0, src: 'support', owner: this, y: 0.4 }); g.shake(0.4, null); this.cd = 0.3; } this.pose(dt);
  }
  // Soft magnetism for sticks: pulls the aim toward a target already near the line of fire.
  assist(a) { if (!this.g.settings.assist) return a; let best = 0.16, ba = a; for (const e of this.g.enemies) { if (!e.alive || e.noTarget || e.proof) continue; const d = dist(e.x, e.z, this.x, this.z); if (d > 20) continue; const q = Math.atan2(e.x - this.x, e.z - this.z), df = Math.abs(wrapAngle(q - a)) * (0.6 + d * 0.03); if (df < best && this.g.world.los(this.x, this.z, e.x, e.z)) { best = df; ba = q; } } return a + wrapAngle(ba - a) * 0.72; }
  arc(tx, tz) { const n = 14, t = 0.75, p = this.anim.muzzle, y0 = this.y + 1.6, vy = (this.g.world.at(tx, tz) - y0 + 9 * t * t) / t; let px = this.x, py = y0, pz = this.z; for (let i = 1; i <= n; i++) { const u = (i / n) * t, x = this.x + (tx - this.x) * (i / n), z = this.z + (tz - this.z) * (i / n), y = y0 + vy * u - 9 * u * u; if (i % 2) this.g.fx.beams.add(px, py, pz, x, y, z, 0.05, '#ffd23f', 2.4, 0); px = x; py = y; pz = z; } void p; }
  throwFrag(tx, tz) { const g = this.g; if (this.frags <= 0) return; this.frags--; this.throwT = 0; const t = clamp(dist(this.x, this.z, tx, tz) / 16, 0.35, 0.8); g.combat.lob({ x: this.x + Math.sin(this.aim) * 0.4, y: this.y + 1.6, z: this.z + Math.cos(this.aim) * 0.4, team: 0, dmg: 150, r: 4.4, fuse: t + 0.32, owner: this }, tx, tz, t); g.audio.at('throw', this.x, this.z); g.stats.frags++; if (g.perk('split')) for (let i = 0; i < 3; i++) g.after(t + 0.34, () => { const a = i * 2.09 + rnd(1); g.combat.lob({ x: tx, y: this.y + 0.6, z: tz, team: 0, dmg: 80, r: 3, fuse: 0.62, owner: this }, tx + Math.sin(a) * 3.4, tz + Math.cos(a) * 3.4, 0.5); }); }

  startReload() { const G = this.gun; if (this.reloadT >= 0 || G.mag >= G.max || G.res <= 0) return; this.reloadT = 0; this.reloadFail = false; this.g.audio.at('magout', this.x, this.z); }
  cancelReload() { this.reloadT = -1; }
  window() { const w = (0.13 + 0.03 * (this.g.save.up.hands ?? 0)) * (1 - Math.min(0.38, (this.streak ?? 0) * 0.055)); return [0.46, 0.46 + w]; }
  updateReload(dt, press) {
    const G = this.gun, g = this.g, t = G.w.reload * (1 - 0.12 * (g.save.up.hands ?? 0)) * (this.reloadFail ? 1.35 : 1); this.reloadT += dt / t; const [a, b] = this.window();
    if (G.w.shells) { if (this.reloadT >= 1) { const fast = press; G.mag++; this.hot = 0; g.audio.at('magin', this.x, this.z, 0.8); void fast; this.reloadT = G.mag < G.max ? 0 : -1; } return; }
    if (press && !this.reloadFail && this.reloadT > 0.08) { if (this.reloadT >= a && this.reloadT <= b) { this.reloadT = 1; this.hot = 1; this.g.stats.perfect++; this.streak = (this.streak ?? 0) + 1; if (g.time - (g.hitT ?? -9) < 3.5) g.feed(this, 'style'); g.audio.ui('perfect'); if (g.stats.perfect <= 3) g.hud?.float(this.x, this.y + 3.1, this.z, 'PERFECT', '#ffd23f', 1.1); g.fx.linger(0.3, 60, (f) => { const q = f.t / 0.3; g.fx.marks.add(1, this.x, this.y, this.z, 1.1 + q * 1.5, '#ffd23f', 1.2 * (1 - q), 1); }); this.flash = 0.35; } else { this.reloadFail = true; this.streak = 0; g.audio.ui('jam'); g.hud?.float(this.x, this.y + 3.1, this.z, 'FUMBLED', '#c9c2b2', 0.9); } } else if (this.reloadT >= 1) { this.hot = 0; this.streak = 0; }
    if (this.reloadT >= 1) { const n = Math.min(G.max - G.mag, G.res); G.mag += n; if (G.res !== Infinity) G.res -= n; this.reloadT = -1; g.audio.at('magin', this.x, this.z); }
  }
  swap() { if (!this.guns[1] && this.cur === 0) { this.g.hud?.tip('NO SPECIAL. TAKE ONE OFF THEM', 1); return; } this.cancelReload(); this.cur = this.cur ? 0 : 1; if (!this.guns[this.cur]) this.cur = 0; this.swapT = 0.22; this.swapped = this.g.time; this.chargeT = 0; this.spin = 0; this.hot = 0; this.g.audio.at('swap', this.x, this.z); this.g.hud?.weapon(this); }
  dryOut() { if (this.cur === 1) { this.swap(); this.g.hud?.tip('SPECIAL DRY', 0.6); } }

  shoot(G) {
    const g = this.g, w = G.w, fx = g.fx, m = this.anim.muzzle; let dmgK = 1; G.mag--; this.cd += 60 / (w.rpm * (g.perk('tempo') ? 1 + 0.03 * this.mult : 1)); this.shots++; const aimed = !['gl', 'rocket', 'flame'].includes(w.kind); if (aimed) g.stats.shots++; const sid = (g.sid = (g.sid ?? 0) + 1);
    const dmg = w.dmg * (1 + 0.08 * (g.save.up.load ?? 0)) * (this.hot ? (w.id === 'carbine' ? 1.45 : 1.2) : 1) * (this.still >= 0.5 && w.id === 'dmr' ? 2 : 1); if (g.perk('first') && G.mag === G.max - 1) dmgK = 4; const quiet = this.attach === 'supp' && this.cur === 0; const held = this.still >= 0.5 && w.id === 'dmr'; if (held) this.g.audio.at('crit', this.x, this.z, 0.5);
    // converge from the offset muzzle onto the aim point so rounds land where the cursor is
    const d = Math.max(3.5, dist(this.x, this.z, this.aimX, this.aimZ)), tx = this.x + Math.sin(this.aim) * d, tz = this.z + Math.cos(this.aim) * d; let a = Math.atan2(tx - m.x, tz - m.z); if (Math.abs(wrapAngle(a - this.aim)) > 0.3) a = this.aim;
    // a barrel poked through a wall fires from the body instead
    let ox = m.x, oz = m.z; const blk = g.world.ray(this.x, this.z, m.x, m.z, (o) => o.low || o.def.passBullets || o.water, {}); if (blk) { ox = this.x; oz = this.z; a = this.aim; }
    const cut = this.attach === 'comp' && this.cur === 0 ? 0.55 : 1; const spread = cut * (w.id === 'lmg' ? Math.max(0.018, 0.075 - (this.run ?? 0) * 0.022) : w.spread + this.bloom), y = m.y; const air = this.airTarget(a);
    if (w.kind === 'rail') { g.combat.rail(ox, oz, a, { range: w.range, dmg, owner: this, weapon: w.id, sid }); fx.muzzle(m.x, m.y, m.z, a, w); } else if (w.kind === 'flame') { const s = a + rndS(w.spread); g.combat.bullet({ x: ox, y, z: oz, a: s, speed: w.speed, range: w.range, dmg, team: 0, kind: 'f', owner: this, weapon: w.id, knock: 0.2 }); if (this.shots % 2) fx.flame(m.x, m.y, m.z, s); if (this.shots % 7 === 0) { const h = g.world.ray(this.x, this.z, this.x + Math.sin(a) * 9, this.z + Math.cos(a) * 9, (o) => o.low || o.def.passBullets || o.water, {}), d2 = (h ? h.t : 1) * 9 * rnd(0.55, 0.95), px = this.x + Math.sin(s) * d2, pz = this.z + Math.cos(s) * d2; g.combat.fires.push({ x: px, z: pz, r: 1.1, t: 3.2, tick: 0.1, team: 0 }); fx.fire(px, pz, 0.7, 3); g.world.decals.add(D.SCORCH, px, pz, 1.2, 1.2, rnd(6.28), '#14100c', 0.35); } } else if (w.kind === 'gl') { const [gx, gz] = this.reach(w.range), t = clamp(dist(ox, oz, gx, gz) / w.speed, 0.22, 1); g.combat.lob({ x: ox, y, z: oz, team: 0, dmg, r: w.splash, fuse: 2.2, impact: 1, src: 'gl', owner: this }, gx, gz, t); fx.muzzle(m.x, m.y, m.z, a, w); } else {
      const n = w.pellets ?? 1, dbl = g.perk('double') && this.shots % 4 === 0 ? 2 : 1;
      for (let i = 0; i < n * dbl; i++) { const s = a + (n > 1 ? ((i / (n * dbl - 1)) * 2 - 1) * w.spread + rndS(0.03) : rndS(spread)); const vy = air ? clamp((air.y + (air.alt ?? 0) - y) / Math.max(0.12, dist(ox, oz, air.x, air.z) / w.speed), -40, 60) : 0; g.combat.bullet({ x: ox, y, z: oz, vy, a: s, speed: w.speed * (n > 1 ? rnd(0.88, 1.08) : 1), range: w.range * (n > 1 ? rnd(0.85, 1.1) : 1), dmg: dmg * dmgK, quiet, sid: aimed ? sid : 0, team: 0, kind: w.kind === 'rocket' ? 'r' : 'b', splash: w.splash ?? 0, speedUp: w.kind === 'rocket', owner: this, weapon: w.id, knock: w.knock ?? 1, pierce: (w.pierce ?? 0) + (g.perk('pierce') ? 1 : 0), bounce: g.perk('rico') ? 1 : 0, w: (w.w ?? 0.05) * (this.hot ? 1.5 : 1), color: held ? '#9fe3ff' : this.hot ? '#8fe9ff' : w.color, crit: this.hot || held, supp: w.id === 'lmg' }); }
      fx.muzzle(m.x, m.y, m.z, a, w); if (w.kind !== 'rocket') fx.casing(m.x - Math.sin(a) * 0.7, m.y - 0.02, m.z - Math.cos(a) * 0.7, a, w.pellets ? 1.8 : w.dmg > 60 ? 1.5 : 1);
      if (w.kind === 'rocket') { const bx = this.x - Math.sin(a) * 1.1, bz = this.z - Math.cos(a) * 1.1; fx.p.emit(T.SMOKE, 14, { x: bx, y: this.y + 1.4, z: bz, dx: -Math.sin(a), dz: -Math.cos(a), dy: 0.1, cone: 0.3, v0: 3, v1: 11, l0: 0.5, l1: 1.4, s0: 0.3, s1: 1.5, color: '#b0aaa0' }); }
    }
    this.bloom = Math.min(0.12, this.bloom + (w.bloom ?? 0)); this.anim.recoil = Math.min(1.6, this.anim.recoil + w.kick); this.kick = Math.min(1, this.kick + w.kick * 0.4); this.vx -= Math.sin(a) * w.kick * 0.25; this.vz -= Math.cos(a) * w.kick * 0.25;
    g.shake(w.shake, null, null, a); g.audio.shot(quiet ? 'smg' : w.snd, this.x, this.z, G.mag / G.max, quiet ? 0.5 : 1); g.input.rumble(w.shake * 1.6, w.shake * 3, 40); g.alertNear(this.x, this.z, quiet ? 5 : g.hush ? 9 : 22);
    if (G.mag <= 0 && G.res <= 0) this.g.after(0.35, () => this.gun === G && this.dryOut());
  }
  airTarget(a) { let best = null, bd = 0.22; for (const e of this.g.enemies) if (e.alive && e.air) { const q = Math.abs(wrapAngle(Math.atan2(e.x - this.x, e.z - this.z) - a)); if (q < bd) { bd = q; best = e; } } return best; }

  takeHit(dmg, i) {
    if (!this.alive || this.dead || this.inv > 0 || (this.g.over && this.g.win)) return; if (this.rolling && i.src === 'bullet') return; if (this.vehicle) return this.vehicle.takeHit(dmg, i); if (this.down) return;
    if (i.team === 1 || i.team === 2) dmg *= i.src === 'bullet' ? this.g.diff.dmg : 1; if (i.burn && !this.rolling) this.burnT = Math.max(this.burnT, 1.1);
    this.vx += (i.dx ?? 0) * (i.knock ?? 0) * 0.5; this.vz += (i.dz ?? 0) * (i.knock ?? 0) * 0.5; this.hurt(dmg, i);
  }
  hurt(dmg, i, quiet) {
    const g = this.g; if (g.god) return; this.sinceHit = 0; if (!quiet && g.diffId !== 'veteran' && i?.src !== 'crush') { this.spike = Math.max(0, (this.spike ?? 0) - (g.time - (this.spikeT ?? 0)) * 30); this.spikeT = g.time; if (this.spike > 42) dmg *= 0.4; this.spike += dmg; } g.stats.taken += dmg; let d = dmg; if (this.plates > 0 && !quiet) { this.plateHp = (this.plateHp ?? 30) - d; d = 0; if (this.plateHp <= 0) { this.plates--; this.plateHp = 30; g.audio.ui('plate'); g.fx.ping(this.x, this.y + 1.2, this.z, i?.dx ?? 0, i?.dz ?? 0); g.hud?.float(this.x, this.y + 3.1, this.z, this.plates ? 'PLATE GONE' : 'NO PLATES', '#ff6a4a', 1); } } this.hp -= d;
    if (!quiet) { this.flash = 0.8; this.anim.flinch = Math.min(1, this.anim.flinch + dmg * 0.03); g.onPlayerHit(this, dmg, i); if (i && !this.plates) g.fx.blood(this.x, this.y + 1.2, this.z, i.dx, i.dz); }
    if (this.hp <= 0) { if (g.perk('ghost') && !this.usedGhost) { this.usedGhost = true; this.hp = 40; this.inv = 2; g.hud?.banner('SECOND WIND', '', 1.4); g.hitstop(0.3, 0.2); return; } this.die(i); }
  }
  die(i) {
    const g = this.g; this.fpv = null; this.hp = 0; this.cancelReload(); this.holdNade = this.holdSup = false; this.rolling = false; this.rollT = -1;
    if (g.coop && g.players.some((p) => p !== this && !p.dead && !p.down)) { this.down = true; this.downT = 14; this.useT = 0; this.vx = this.vz = 0; if (g.net) g.hud?.banner('YOU ARE DOWN', 'Someone has fourteen seconds to reach you', 2.4); else g.hud?.banner(`PLAYER ${this.idx + 1} DOWN`, 'Hold use beside them to revive', 2.4); return; }
    this.dead = true; this.alive = false; this.anim.startRag((i?.dx ?? 0) * 5, 3, (i?.dz ?? 0) * 5, this.y); g.fx.pool(this.x, this.z); g.audio.at('death', this.x, this.z); g.onPlayerDead(this);
  }
  updateDown(dt) { const g = this.g; this.downT -= dt; const o = g.players.find((p) => p !== this && !p.dead && !p.down && dist2(p.x, p.z, this.x, this.z) < 5); if (o?.wantUse) { this.useT += dt / 2.2; if (this.useT >= 1) { this.down = false; this.hp = 50; this.inv = 1.5; this.plates = 1; g.audio.ui('perfect'); } } else this.useT = Math.max(0, this.useT - dt); this.pose(dt); if (this.downT <= 0) { this.down = false; this.dead = true; this.alive = false; this.anim.startRag(0, 1, 0, this.y); g.onPlayerDead(this); return; } g.fx.marks.add(4, this.x, this.y, this.z, 1.6, '#ff5a3a', 1, this.useT); }

  pose(dt) { const w = this.gun.w; this.anim.pose({ x: this.x, y: this.y, z: this.z, face: this.face, vx: this.down ? 0 : this.vx, vz: this.down ? 0 : this.vz, crouch: this.down ? 1.6 : this.fpv ? 1.35 : this.holdSup ? 0.5 : 0, reload: this.reloadT, roll: this.rollT >= 0 ? Math.min(1, this.rollT) : -1, rollDir: this.rollDir, throwT: this.throwT, low: this.swapT > 0 ? 1 : 0, hold: { type: w.hold ?? 'rifle', len: w.len, fz: w.hold === 'pistol' ? 0.02 : 0.36 }, down: this.down ? 1 : 0 }, dt); }
  draw(cast) {
    if (this.fpv) cast.drone(this.fpv);
    if (this.vehicle) return; cast.soldier(this.idx ? 'player' + (this.idx + 1) : 'player', this.anim, this.flash * 0.22, 0, 0.3); if (!this.down) cast.arm(this.gun.w.arm, this.anim.weapon, 0, this.spin > 0 && this.gun.w.id === 'minigun' ? this.g.time * 40 * this.spin : 0);
    if (!this.dead && !(this.g.over && this.g.win)) { const c = TEAM[this.idx]; this.g.fx.marks.add(1, this.x, this.y, this.z, 0.95, c, 0.85, clamp(this.hp / this.maxHp), this.aim); }
  }
  addCharge(n) { n *= this.g.mode === 'endless' ? 0.6 : 0.63; this.charge = Math.min(100, this.charge + n * (1 + 0.15 * (this.g.save.up.radio ?? 0))); }
  heal(n) { this.hp = Math.min(this.maxHp, this.hp + n); }
}
