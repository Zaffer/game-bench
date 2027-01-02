// Trains. A through service is a hazard for everyone on the rails; IRON MARE is the same idea with guns on it.
import { clamp, damp, lerp, dist, dist2, rnd, rndS } from '../core/util.js';
import { Turret } from './armor.js';
import { T, D } from './fx.js';

const GAP = 11.2, out = { x: 0, z: 0 };
// The painted warning along a track, long enough for everyone who has to read it.
const lane = (g, z, dir) => { const a = g.spanX(-1), b = g.spanX(1), R = 40 + (b - a) / 2; g.fx.marks.add(3, (a + b) / 2, 0.03, z, R, '#ff2a1a', 0.5 + 0.4 * Math.sin(g.time * 14), 1, dir > 0 ? Math.PI / 2 : -Math.PI / 2, 2.1 / R); };
// Shared motion: cars spaced along a straight east-west track, engine leading.
class Consist {
  constructor(g, z, dir, kinds, speed) { this.g = g; this.z = z; this.dir = dir; this.kinds = kinds; this.speed = speed; this.edge = Math.abs(g.world.bounds[0]) + 12; this.x = -dir * (this.edge + 8); this.hit = new Map(); }
  carX(i) { return this.x - this.dir * i * GAP; }
  get tail() { return this.carX(this.kinds.length - 1); }
  // anything standing on the line loses the argument
  sweep(dt, dmgFoe, dmgPal) { const g = this.g; for (const l of [g.enemies, g.friends]) for (const u of l) { if (!u.alive || u.air || u.rail || Math.abs(u.z - this.z) > 1.75 + u.r) continue; for (let i = 0; i < this.kinds.length; i++) { const cx = this.carX(i); if (Math.abs(u.x - cx) > 5.6 + u.r) continue; if ((this.hit.get(u) ?? 0) < g.time) { this.hit.set(u, g.time + 0.7); const s = Math.sign(u.z - this.z || 1); u.takeHit(l === g.enemies ? dmgFoe : dmgPal, { src: 'crush', x: cx, z: this.z, dx: this.dir * 0.8, dz: s * 0.6, knock: 17, team: l === g.enemies ? 0 : 1, owner: l === g.enemies ? g.players[0] : undefined }); g.shake(0.35, u.x, u.z); g.audio.at('metalbreak', u.x, u.z); } const s = Math.sign(u.z - this.z || 1); g.world.push(u.x, this.z + s * (1.85 + u.r), u.r, out); u.x = out.x; u.z = out.z; } } void dt; }
  dust() { const g = this.g; if (Math.random() < 0.6 && this.speed > 4) { const i = (Math.random() * this.kinds.length) | 0, x = this.carX(i) + rndS(5); if (Math.abs(x) < this.edge) { g.fx.p.emit(T.DUST, 2, { x, y: 0.4, z: this.z + rndS(1.6), dx: -this.dir, dz: rndS(0.6), dy: 0.3, cone: 0.4, v0: 1, v1: 5, l0: 0.6, l1: 1.5, s0: 0.4, s1: 1.9, color: g.fx.dustCol, g: 0 }); if (Math.random() < 0.3) g.fx.p.emit(T.SPARK, 4, { x, y: 0.25, z: this.z + (Math.random() < 0.5 ? 0.8 : -0.8), dx: -this.dir, dy: 0.4, cone: 0.4, v0: 3, v1: 9, l0: 0.2, l1: 0.5, s0: 0.03, s1: 0.012, color: '#ffc46b', em: 9, g: 0 }); } } }
  draw(cast) { this.kinds.forEach((k, i) => { const x = this.carX(i); if (this.g.drawAll || Math.abs(x - this.g.cam.x) < 42) cast.one('rc_' + k, x, 0.02 + Math.sin(this.g.time * 23 + i) * 0.012, this.z, 0, this.dir > 0 ? Math.PI / 2 : -Math.PI / 2, 0, 1, this.flash?.[i] ?? 0, this.char?.[i] ?? 0); }); }
}

// Timetabled hazard. Horn, a painted lane, then forty tonnes a wagon.
export class ThroughTrain {
  constructor(g, zs) { this.g = g; this.zs = zs; this.t = 9; this.c = null; }
  update(dt) {
    const g = this.g; if (this.stop && !this.c) return; if (!this.c) { this.t -= dt; if (this.t < 0) { const z = this.zs[(Math.random() * this.zs.length) | 0], dir = Math.random() < 0.5 ? 1 : -1; this.c = new Consist(g, z, dir, ['eng', 'box', 'flat', 'box', 'box'], 30); this.warn = 2.6; g.audio.ui('horn', 0.55); } return; }
    const c = this.c; if (this.warn > 0) { this.warn -= dt; lane(g, c.z, c.dir); if (this.warn <= 0) c.x = g.spanX(-c.dir) - c.dir * 44; return; }
    c.x += c.dir * c.speed * dt; c.sweep(dt, 900, 95); c.dust(); g.audio.loopAt('tank', clamp(g.cam.x, Math.min(c.x, c.tail), Math.max(c.x, c.tail)), c.z, 2.2); g.shake(0.035, g.cam.x, c.z); if ((c.tail - g.spanX(c.dir)) * c.dir > 46) { this.c = null; this.t = rnd(13, 20); }
  }
  draw(cast) { if (this.c && !(this.warn > 0)) this.c.draw(cast); }
}

class CarGun extends Turret { constructor(g, car, off) { super(g, 0, 0, { hp: 300, r: 0.9, R: { score: 900, charge: 14 }, armor: 0.8, boomR: 3 }); this.car = car; this.off = off; this.mounted = 1; this.rail = 1; } update(dt) { this.x = this.car.x + this.off; this.z = this.car.z; this.vx = this.car.vx; this.home = this.car.z > this.g.cam.z ? Math.PI : 0; if (!this.burst && this.fireT < 0.3 && this.car.b.cars.reduce((n, q) => n + q.guns.filter((u) => u.alive && u.burst > 0).length, 0) >= 3) this.fireT = 0.3 + Math.random() * 0.5; if (this.g.inSight(this.x, 30)) super.update(dt); this.y = this.car.kind === 'box' ? 3.74 : 3.05; } die(i) { if (!this.alive) return; this.alive = false; const g = this.g; g.director.release(this); g.enemies.splice(g.enemies.indexOf(this), 1); g.combat.explode(this.x, this.z, { r: 3, dmg: 30, team: 0, src: 'wreck', y: 2.4 }); g.onKill(this, i); this.car.hp -= this.car.maxHp * 0.12; } }
// One wagon of the boss: three hit circles stand in for its length.
class Car {
  constructor(b, i, kind, hp) { const g = b.g; Object.assign(this, { b, g, i, kind, team: 1, alive: true, state: 'fight', isVehicle: true, rail: 1, role: 'railcar', r: 1.9, h: 3, y: 0, x: 0, z: 0, vx: 0, vz: 0, flash: 0, char: 0, scale: 1, noTackle: 1, R: { score: kind === 'eng' ? 0 : 5000, charge: 45 } }); this.maxHp = this.hp = hp * g.diff.hp * g.big; g.enemies.push(this); this.parts = [-3.6, 3.6].map((o) => { const p = { g, team: 1, alive: true, state: 'fight', isVehicle: true, plate: 1, rail: 1, role: 'plate', r: 1.9, h: 3, y: 0, x: 0, z: 0, vx: 0, vz: 0, hp: 1, R: {}, scale: 1, alert() {}, update() {}, draw() {}, takeHit: (d, q) => this.takeHit(d, q) }; p.off = o; g.enemies.push(p); return p; }); this.guns = kind === 'gun' ? [new CarGun(g, this, -3.2), new CarGun(g, this, 3.2)] : []; }
  alert() {} update() {} draw() {}
  place(x, z, v) { this.x = x; this.z = z; this.vx = v; for (const p of this.parts) { p.x = x + p.off; p.z = z; p.vx = v; } this.flash = Math.max(0, this.flash - this.g.dt * 7); }
  takeHit(dmg, i) { if (!this.alive) return 'block'; const g = this.g; if (this.kind === 'eng' && !this.b.open) { if (i.src === 'bullet') g.fx.ping(i.x, 1.6, i.z, -i.dx, -i.dz); if ((this.tn = (this.tn ?? 0) + 1) % 30 === 4) g.hud?.tip(this.b.boxes ? 'ENGINE IS PROOF. BURN THE WAGONS' : 'ENGINE IS PROOF. BREAK THE GUN CARS', 1.6); return 'block'; } dmg *= i.src === 'bullet' ? 0.75 : i.blast ? 0.8 : 0.6; dmg = Math.min(dmg, this.maxHp * 0.2); this.hp -= dmg; this.flash = 0.3; if (i.src === 'bullet') g.fx.impact('metal', i.x, 1.6, i.z, -i.dx, -i.dz, 0.7); if (i.team === 0) g.onHit(this, dmg, i); if (this.hp <= 0) this.die(i); return 'block'; }
  die(i) { this.alive = false; this.char = 1; const g = this.g; for (const m of [...this.guns]) if (m.alive) m.die(i); for (const u of [this, ...this.parts]) { u.alive = false; const k = g.enemies.indexOf(u); if (k >= 0) g.enemies.splice(k, 1); } for (let n = 0; n < 4; n++) g.after(n * 0.14, () => g.combat.explode(this.x + rndS(4), this.z + rndS(1), { r: rnd(3, 4.6), dmg: 40, team: 0, src: 'wreck', y: 1.6, big: n === 0 })); g.hitstop(0.1); g.onKill(this, i); this.b.carDown(this); }
}
// Reinforcements by rail: brakes in the middle of the yard and unloads until its wagons burn. Then the engine leaves without them.
const LOAD = [['grunt', 'rusher', 'grunt', 'medic', 'grunt', 'rusher'], ['grunt', 'shield', 'grunt', 'grenadier', 'rusher', 'grunt'], ['rusher', 'grunt', 'heavy', 'grunt', 'rusher', 'grunt']];
export class TroopTrain {
  constructor(g, z, after) { this.g = g; this.z = z; this.after = after; this.stopAt = 20; this.c = new Consist(g, z, 1, ['eng', 'box', 'box', 'box'], 24); this.c.x = -58; this.warn = 1.6; this.cars = this.c.kinds.map((k, i) => new Car(this, i, k, k === 'eng' ? 9999 : 620)); this.t = [0.1, 0.2, 0.3]; this.n = [0, 0, 0]; { const q = this.cars[2]; q.guns = [new CarGun(g, q, 0)]; } g.audio.ui('horn', 0.8); }
  get boxes() { return this.cars.filter((q) => q.kind === 'box' && q.alive); }
  carDown() { const g = this.g, n = this.boxes.length; g.hud?.callout(n ? `${n} WAGON${n > 1 ? 'S' : ''} STILL UNLOADING` : 'NOBODY ELSE GETS OFF', n ? 'Burn it before they are all out' : 'The driver has seen enough'); if (!n) { const e = this.cars[0]; for (const u of [e, ...e.parts]) { u.alive = false; const k = g.enemies.indexOf(u); if (k >= 0) g.enemies.splice(k, 1); } } }
  update(dt) {
    const g = this.g, c = this.c; if (this.warn > 0) { this.warn -= dt; lane(g, c.z, 1); }
    const gone = !this.boxes.length, left = this.stopAt - c.x; c.speed = gone ? Math.min(30, c.speed + dt * 9) : Math.max(0, Math.min(24, left * 1.25)); c.x += c.speed * dt; if (c.speed > 1.5) { c.sweep(dt, 900, 70); c.dust(); g.audio.loopAt('tank', clamp(g.cam.x, c.tail, c.x), c.z, 2); g.shake(0.025, g.cam.x, c.z); }
    else for (const u of [...g.players, ...g.enemies]) if (u.alive !== false && !u.isVehicle && !u.air && Math.abs(u.z - c.z) < 1.6 + (u.r ?? 0.4) && u.x > c.tail - 5.4 && u.x < c.x + 5.4) u.z = c.z + (u.z >= c.z ? 1 : -1) * (1.62 + (u.r ?? 0.4));
    c.flash = this.cars.map((q) => q.flash); c.char = this.cars.map((q) => q.char); this.cars.forEach((q, i) => { q.place(c.carX(i), c.z, c.speed); if (q.alive && q.kind === 'box' && q.hp < q.maxHp * 0.7 && Math.random() < 1 - q.hp / q.maxHp) g.fx.p.emit(Math.random() < 0.6 ? T.FIRE : T.SMOKE, 1, { x: q.x + rndS(4.5), y: 1.4 + Math.random() * 2.4, z: q.z + 1.3, dy: 1, cone: 0.25, v0: 1, v1: 3, l0: 0.4, l1: 1.2, s0: 0.35, s1: 1.3, color: '#ff7a22', em: 3.2, g: 0 }); if (!q.alive && q.char && Math.random() < 0.5) g.fx.p.emit(Math.random() < 0.5 ? T.SMOKE : T.FIRE, 1, { x: q.x + rndS(4), y: 2.6, z: q.z + rndS(0.8), dy: 1, cone: 0.25, v0: 1, v1: 3, l0: 0.5, l1: 1.8, s0: 0.5, s1: 1.9, color: '#ff7a22', em: 3, g: 0 }); });
    if (c.speed < 0.6 && !gone) this.cars.forEach((q, i) => { if (q.kind !== 'box' || !q.alive) return; const k = i - 1; if ((this.t[k] -= dt) > 0 || this.n[k] >= LOAD[k].length || g.enemies.filter((e) => e.alive && !e.isVehicle).length > 20) return; this.t[k] = this.n[k] < 2 ? 0.5 : 2.7; const p = g.lead(q.x, c.z), side = p && p.z < c.z ? -1 : 1, s = g.world.spot(q.x + rndS(2), c.z + side * 3, 0, 1.6); if (s) { g.director.make(LOAD[k][this.n[k]++], s[0], s[1], { state: 'fight' }); g.fx.dust(s[0], s[1], 5, 0.8); g.audio.at('door', s[0], s[1], 0.6); } });
    if (gone && c.tail > Math.max(g.spanX(1) + 34, 40)) g.trains = this.after;
  }
  draw(cast) { this.c.draw(cast); }
}
export class IronMare {
  constructor(g, zs) {
    Object.assign(this, { g, zs, name: 'IRON MARE', title: 'ARMOURED TRAIN', isBoss: true, isVehicle: true, team: 1, alive: true, state: 'fight', role: 'mare', noTarget: true, r: 2, h: 3, y: 0, vx: 0, vz: 0, scale: 1, flash: 0, R: { score: 20000, charge: 100 }, pass: 0, wait: 1.2, introD: 30 }); this.c = new Consist(g, zs[0], 1, ['eng', 'gun', 'gun', 'gun'], 0); this.x = this.c.x; this.z = zs[0]; this.cars = this.c.kinds.map((k, i) => new Car(this, i, k, k === 'eng' ? 1700 : 950)); this.maxHp = this.cars.reduce((a, c) => a + c.maxHp, 0); g.enemies.push(this); this.setup();
  }
  get hp() { return this.cars.reduce((a, c) => a + Math.max(0, c.hp), 0); } set hp(_) { /* derived */ }
  get open() { return !this.cars.some((c) => c.kind === 'gun' && c.alive); }
  alert() {} takeHit() { return 'block'; }
  setup() { const c = this.c; this.pass++; c.dir = this.pass % 2 ? 1 : -1; c.z = this.zs[this.pass % this.zs.length]; c.x = this.g.spanX(-c.dir) - c.dir * 34; this.warn = this.pass === 1 ? 0.12 : 1.7; if (this.pass === 1) c.x = this.g.cam.x - c.dir * 9; if (this.pass > 1) { const g = this.g, p = g.players.find((q) => !q.dead) ?? g.players[0]; g.director.wave(this.pass % 2 ? ['rusher', 'rusher', 'grunt'] : ['grunt', 'grunt', 'medic', 'grenadier'], p.x, p.z, 17, { gap: 0.15 }); } this.sal = 2; this.g.audio.ui('horn', 0.7); }
  carDown(car) { const g = this.g, n = this.cars.filter((c) => c.kind === 'gun' && c.alive).length; if (car.kind === 'eng') { this.alive = false; const k = g.enemies.indexOf(this); if (k >= 0) g.enemies.splice(k, 1); g.shake(1, car.x, car.z); g.flashWhite(0.7); g.hitstop(0.5, 0.2); g.stats.score += 20000; g.fx.explosion(car.x, 1, car.z, 11, { big: 1 }); g.audio.at('explodeBig', car.x, car.z, 1.4); g.world.solid(car.x, car.z, 10.5, 2.8, 0, 2.6, { mat: 'metal' }); return; } if (n) { g.hud?.callout(`${n} GUN CAR${n > 1 ? 'S' : ''} LEFT`, 'It will come back faster'); { const p = g.players.find((q) => !q.dead); if (p) { const s = g.world.spot(p.x, p.z, 2, 5) ?? [p.x, p.z]; g.drops.add('med', s[0], s[1], { keep: 1 }); g.drops.add('plate', s[0] + 1, s[1], { keep: 1 }); if (p.guns[1]) g.drops.add('ammo', s[0] - 1, s[1], { keep: 1 }); g.runner?.setCp?.([p.x, p.z]); } } g.director.wave(['rusher', 'rusher', 'grunt', 'medic'], car.x, car.z + 12, 12); } else { g.hud?.callout('ENGINE EXPOSED', 'Boiler plates are off. Hit it as it passes.'); g.radio('OVERLORD', 'Nothing left to hide behind. Kill the engine.'); } }
  update(dt) {
    const g = this.g, c = this.c, p = g.lead((c.x + c.tail) / 2, c.z) ?? g.players[0]; const lost = this.cars.filter((q) => q.kind === 'gun' && !q.alive).length; this.x = clamp(p.x, Math.min(c.x, c.tail), Math.max(c.x, c.tail)); this.z = c.z;
    if (this.warn > 0) { this.warn -= dt; lane(g, c.z, c.dir); c.speed = 0; } else {
      // slows while its guns bear on you, hurries off once past
      const mid = (c.x + c.tail) / 2, rel = (mid - p.x) * c.dir, want = this.open ? 13 : rel > 20 ? 22 : rel < -26 ? 24 : rel < -11 ? 12 : lerp(4.2, 6.5, lost / 3); c.speed = damp(c.speed, want, 1.8, dt); c.x += c.dir * c.speed * dt; c.sweep(dt, 900, c.speed > 9 ? 90 : 55); c.dust(); g.audio.loopAt('tank', this.x, c.z, 1.8); g.shake(0.02, this.x, c.z);
      this.sal -= dt; if (this.sal < 0 && Math.abs(rel) < 22) { this.sal = 6.6 * g.diff.rest; const live = this.cars.filter((q) => q.alive); const src = live[(Math.random() * live.length) | 0]; if (src) { g.audio.at('lock', src.x, src.z); const n = 5 + lost * 2; for (let i = 0; i < n; i++) g.after(i * 0.13, () => { if (!src.alive) return; const s = (i / (n - 1)) * 2 - 1; g.support.incoming(p.x + p.vx * 0.6 + s * 7, p.z + p.vz * 0.6 + rndS(1.6), { r: 2.4, dmg: 36, t: 1.4, team: 1, fromX: src.x, fromZ: src.z }); g.fx.p.emit(T.FIRE, 7, { x: src.x, y: 3.6, z: src.z, dy: 1.5, cone: 0.2, v0: 8, v1: 18, l0: 0.2, l1: 0.5, s0: 0.2, s1: 0.8, color: '#ff9a3a', em: 5 }); g.audio.shot('rocket', src.x, src.z, 1, 0.5); }); } }
      if ((c.tail - g.spanX(c.dir)) * c.dir > 27) this.setup();
    }
    c.flash = this.cars.map((q) => q.flash); c.char = this.cars.map((q) => q.char); this.cars.forEach((q, i) => { q.place(c.carX(i), c.z, c.dir * c.speed); if (!q.alive && Math.random() < 0.5) g.fx.p.emit(Math.random() < 0.5 ? T.SMOKE : T.FIRE, 1, { x: q.x + rndS(4), y: 2.6, z: q.z + rndS(0.8), dy: 1, cone: 0.25, v0: 1, v1: 3, l0: 0.5, l1: 1.8, s0: 0.5, s1: 1.9, color: '#ff7a22', em: 3, g: 0 }); });
    if (this.open && this.cars[0].alive) { const e = this.cars[0]; if (Math.random() < 0.5) g.fx.p.emit(T.FIRE, 2, { x: e.x + rndS(2), y: 3.4, z: e.z, dy: 1, cone: 0.2, v0: 2, v1: 6, l0: 0.3, l1: 0.8, s0: 0.4, s1: 1.1, color: '#ff7a22', em: 5, g: 0 }); }
  }
  draw(cast) { if (!(this.warn > 0)) this.c.draw(cast); for (const c of this.cars) for (const m of c.guns) if (!m.alive && !(this.warn > 0)) { m.x = c.x + m.off; m.z = c.z; m.y = 2.8; m.char = 1; m.flash = 0; m.recoil = 0; cast.turret(m); } }
}
