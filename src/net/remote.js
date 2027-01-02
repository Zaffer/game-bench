// A soldier whose own machine is somewhere else. Where it stands, where it aims, what is in its magazine and how badly it is hurt
// are all decided over there; this is the copy the others see and the host's simulation shoots at. When the simulation hands it
// something (health, a plate, a gun) the copy changes at once and its owner is sent the difference.
import { Player } from '../game/player.js';
import { damp, dampAngle, dist2 } from '../core/util.js';
import { W } from '../game/weapons.js';
import { OP } from './tap.js';

const GIFTS = ['hp', 'plates', 'maxPlates', 'frags', 'charge'];
export class RemotePlayer extends Player {
  constructor(g, s, x, z) { super(g, s.seat, x, z); this.remote = true; this.name = s.name; this.seat = s; this.owed = []; this.sent = 0; this.ack = 0; this.tx = x; this.tz = z; this.aimMag = 0; }
  // What has been handed over since the owner last reported, on top of what the owner reported.
  _gift(k, d) { if (!this.post) return; this.owed.push({ n: this.sent + 1, k, d }); this.post([OP.ADDS, k, Math.round(d * 100) / 100]); }
  _due(k) { let s = 0; for (const o of this.owed) if (o.k === k) s += o.d; return s; }
  _gun(slot, id, mag) { let G = this.guns[slot]; if (G?.id === id) return G; const w = W[id], p = this; G = { id, w, mag: mag ?? w.mag, max: w.mag, _res: w.ammo ?? Infinity, get res() { return this._res; }, set res(v) { const d = v - this._res; this._res = v; if (d) p._gift('res', d); } }; this.guns[slot] = G; return G; }

  // A row from the owner. On the host it is the latest word; on a guest it has been smoothed already.
  take(s, direct) {
    this.owed = this.owed.filter((o) => o.n > this.ack); const fresh = this.ack >= (this.stood ?? 0); // not a report from before we moved it
    for (const k of GIFTS) this['_' + k] = s[k] + this._due(k); this.maxHp = s.maxHp; this.maxFrags = s.maxFrags; this.mult = s.mult; this.cur = s.cur; this._gun(0, s.g0).mag = s.m0; this.guns[0].max = Math.max(this.guns[0].w.mag, s.m0); if (s.g1) { const G = this._gun(1, s.g1); G.mag = s.m1; G._res = s.res + this._due('res'); } else if (!this._due('res')) this.guns[1] = null;
    this.vx = s.vx; this.vz = s.vz; this.toFace = s.face; this.toAim = s.aim; this.wantUse = s.use; this.holdSup = s.sup; this.holdNade = s.nade; this.firing = s.firing; this.burnT = s.burn ? 1 : 0; this.swapT = s.swaps ? 0.1 : 0; this.reloadT = s.reloadT; this.spin = s.spin; this.rollDir = s.rollDir; this.downT = s.downT; this.useT = s.useT; if (s.lit > (this.wasLit ?? 0)) this.flash = s.lit; this.wasLit = s.lit;
    if (s.rolls && this.rollT < 0) this.rollT = 0; if (!s.rolls) this.rollT = -1; if (s.throws && !this.wasThrow) this.throwT = 0; this.wasThrow = s.throws; if (s.call) { let i = this.supports.indexOf(s.call); if (i < 0) { this.supports = [...this.supports, s.call]; i = this.supports.length - 1; } this.sup = i; }
    this.fpv = s.fpv ? Object.assign(this.fpv ?? { kind: 'kami', flash: 0, t: 0 }, { vx: s.fpv.x - (this.fpv?.x ?? s.fpv.x), vz: s.fpv.z - (this.fpv?.z ?? s.fpv.z) }, s.fpv) : null;
    if (!fresh) return; this.tx = s.x; this.tz = s.z; this.age = 0; if (direct) { this.x = s.x; this.z = s.z; this.face = s.face; this.aim = s.aim; }
    if (s.down && !this.down && !s.dead) this.g.owned(this.g.players[0], () => this.g.hud?.banner(`${this.name} IS DOWN`.toUpperCase(), 'Hold use beside them to revive', 2.4)); this.down = s.down; if (s.dead && !this.dead && this.g.replica) this.drop(s.vx * 0.4, s.vz * 0.4); /* the host waits to be told outright: a death has a price */ if (!s.dead && this.dead) { this.dead = false; this.alive = true; this.anim.rag = null; }
  }
  drop(ix, iz) { this.dead = true; this.alive = false; this.down = false; this.rollT = -1; this.reloadT = -1; this.pose(0); this.anim.startRag(ix, 3, iz, this.y); }
  update(dt) {
    const g = this.g, host = !g.replica; this.usePress = host && !!this.pressed; this.pressed = false; this.flash = Math.max(0, this.flash - dt * 6); const go = () => {
      if (this.dead) { this.anim.stepRag(dt); return; } if (this.fpv) { this.fpv.y = g.world.at(this.fpv.x, this.fpv.z); this.fpv.t += dt; }
      if (this.vehicle) { const v = this.vehicle; if (host) this.drive(dt, v); this.x = v.x; this.z = v.z; this.y = v.y; this.aim = this.toAim ?? this.aim; this.aimX = this.x + Math.sin(this.aim) * 12; this.aimZ = this.z + Math.cos(this.aim) * 12; return; }
      // a step ahead of the last report by as long as it has been, then eased, so a late packet does not show
      if (host) { this.age = (this.age ?? 0) + dt; const k = Math.min(0.15, this.age), x = this.tx + this.vx * k, z = this.tz + this.vz * k; if (dist2(x, z, this.x, this.z) > 12) { this.x = x; this.z = z; } else { this.x = damp(this.x, x, 20, dt); this.z = damp(this.z, z, 20, dt); } this.face = dampAngle(this.face, this.toFace ?? this.face, 24, dt); this.aim = dampAngle(this.aim, this.toAim ?? this.aim, 24, dt); }
      this.y = g.world.at(this.x, this.z); this.aimX = this.x + Math.sin(this.aim) * 10; this.aimZ = this.z + Math.cos(this.aim) * 10; if (this.rollT >= 0) this.rollT = Math.min(1, this.rollT + dt / 0.46); this.rolling = this.rollT >= 0 && this.rollT < 0.74; if (this.throwT >= 0) { this.throwT += dt / 0.34; if (this.throwT >= 1) this.throwT = -1; }
      if (this.down) g.fx.marks.add(4, this.x, this.y, this.z, 1.6, '#ff5a3a', 1, this.useT); this.pose(dt);
    }; if (g.tap) g.tap.quiet(go); else go();
    // a second press that was already in the post when the hatch closed is not a wish to get out
    this.aboard = this.vehicle ? (this.aboard ?? 0) + dt : 0; if (host && this.vehicle && this.usePress && this.aboard > 0.5 && !this.vehicle.locked) { this.usePress = false; this.vehicle.leave(); }
  }
  // The driver's machine says where the hull is. The host keeps what wears it down.
  drive(dt, v) { const s = this.hull; v.damageFx(dt); v.trackT -= dt; v.jamT -= dt; if (v.repairT > 0) v.repairT -= dt; else if (v.hp < v.maxHp * 0.4) v.hp += 22 * dt; if (!s || s[5] !== v.nid) return; this.hullAge = (this.hullAge ?? 0) + dt; const k = Math.min(0.15, this.hullAge), x = s[0] + Math.sin(s[2]) * s[4] * k, z = s[1] + Math.cos(s[2]) * s[4] * k; v.x = damp(v.x, x, 16, dt); v.z = damp(v.z, z, 16, dt); v.y = damp(v.y, this.g.world.at(v.x, v.z), 14, dt); v.face = dampAngle(v.face, s[2], 18, dt); v.tface = dampAngle(v.tface, s[3], 18, dt); v.speed = s[4]; v.vx = Math.sin(v.face) * v.speed; v.vz = Math.cos(v.face) * v.speed; v.wheel += v.speed * dt * 2.3; }
  placed() { this.tx = this.x; this.tz = this.z; this.hull = null; if (!this.post) return; this.stood = this.sent + 1; this.post([OP.PLACE, Math.round(this.x * 100) / 100, Math.round(this.z * 100) / 100]); }

  // Rounds, blasts and fire are judged on the screen of whoever they land on. Being driven over is judged here.
  takeHit(dmg, i) { if (!this.post || this.dead || i.src !== 'crush') return; this.post([OP.HURT, Math.round(dmg), this.g.net.id(i.owner), ...[i.x, i.z, i.dx, i.dz, i.knock ?? 0].map((v) => Math.round((v ?? 0) * 100) / 100)]); }
  hurt() {}
  die() { this.post?.([OP.FALL]); }
  addCharge(n) { if (!this.post) return; this._charge = Math.min(100, (this._charge ?? 0) + n * 0.6); this.post([OP.CHARGE, Math.round(n * 100) / 100]); }
  give(id) { this._gun(W[id].cls === 'primary' ? 0 : 1, id); this.post?.([OP.GIVE, id]); }
  spawn(x, z) { const post = this.post; this.post = null; super.spawn(x, z); this.post = post; this.tx = x; this.tz = z; this.vehicle = null; if (post) { this.stood = this.sent + 1; post([OP.STAND, Math.round(x * 100) / 100, Math.round(z * 100) / 100]); } }
}
for (const k of GIFTS) Object.defineProperty(RemotePlayer.prototype, k, { get() { return this['_' + k]; }, set(v) { const o = this['_' + k]; this['_' + k] = v; if (typeof o === 'number' && v !== o) this._gift(k, v - o); } });
