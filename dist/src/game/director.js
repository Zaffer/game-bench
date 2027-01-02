// Spawning, attack tokens and corpse/wreck bookkeeping.
import { rnd, rndS, pick, dist, dist2, clamp } from '../core/util.js';
import { Soldier, Drone, ROLES } from './enemies.js';
import { Technical, Apc, Tank, Basilisk, Gunship, Turret } from './armor.js';

export class Director {
  constructor(g) { this.g = g; this.tokens = new Map(); this.bodies = []; this.queue = []; }
  clear() { this.tokens.clear(); this.bodies.length = 0; this.queue.length = 0; }
  // Only a few enemies may be shooting at once, so a crowd is pressure rather than a coin toss.
  token(u) { if (this.g.over && this.g.win) return false; const now = this.g.time; for (const [k, t] of this.tokens) if (!k.alive || now > t) this.tokens.delete(k); if (this.tokens.has(u)) return true; if (!u.isBoss && !u.mounted && this.g.hud?.g === this.g && this.g.players.length && ((!this.g.net && this.g.hud.covered(u.x, u.z)) || !this.g.onScreen(u.x, u.z, -0.4))) return false; if (this.tokens.size >= this.g.diff.tokens + (this.g.tokenBonus ?? 0)) return false; this.tokens.set(u, now + 3.2); return true; }
  release(u) { this.tokens.delete(u); }
  make(type, x, z, o = {}) { const g = this.g; if (ROLES[type]) return new Soldier(g, type, x, z, o); return { kami: () => new Drone(g, 'kami', x, z, o), gun: () => new Drone(g, 'gun', x, z, o), technical: () => new Technical(g, x, z, o), apc: () => new Apc(g, x, z, o), tank: () => new Tank(g, x, z, o), basilisk: () => new Basilisk(g, x, z, o), gunship: () => new Gunship(g, x, z, o), turret: () => new Turret(g, x, z, o) }[type](); }
  // Spawn a group just out of sight around a point, arriving over time.
  wave(types, x, z, r = 20, o = {}) {
    const g = this.g; const a0 = o.angle ?? rnd(6.28); types.forEach((t, i) => this.queue.push({ t: (o.gap ?? 0.35) * i + (o.delay ?? 0), type: t, tag: o.tag, go: () => { const P = g.net ? g.players : [g.players.find((q) => !q.dead) ?? g.players[0]]; let s = null; for (let k = 0; k < 60 && !s; k++) { const a = o.angle !== undefined ? a0 + rndS(o.arc ?? 0.5) : a0 + ((i % 3) - 1) * 0.7 + rndS(0.4 + k * 0.05), d = r * rnd(0.85, 1.25), px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; if (!g.world.walkable(px, pz) || P.some((p) => dist(px, pz, p.x, p.z) < 8)) continue; if (!o.drop && g.onScreen(px, pz, 0) && k < 45) continue; if (g.world.flow[g.world.cell(px, pz)] > 1e8) continue; s = [px, pz]; } if (!s) s = g.world.spot(x, z, 10, 26); if (s) this.make(t, s[0], s[1], { tag: o.tag, drop: ROLES[t] ? o.drop : 0, ...(o.opt ?? {}) }); } }));
  }
  flare(u) { const g = this.g; g.fx.linger(1.2, 30, (f) => { const k = 1 - f.t / 1.2; g.fx.p.emit(4, 2, { x: u.x, y: u.y + 2 + k * 14, z: u.z, spread: 0.1, v0: 0, v1: 1, l0: 0.5, l1: 1.4, s0: 0.12, s1: 0.04, color: '#ff4a2a', em: 12 }); g.fx.lights.flash(u.x, u.y + 2 + k * 10, u.z, '#ff3a1a', 160, 30, 0.1, 2); }); g.audio.at('flare', u.x, u.z); this.wave(g.reinforce ?? ['rusher', 'grunt', 'grunt'], u.x, u.z, 17, { tag: u.tag, delay: 1.2 }); }
  corpse(u) { this.bodies.push(u); if (this.bodies.length > 38) { const b = this.bodies.shift(); const L = b.team ? this.g.enemies : this.g.friends, k = L.indexOf(b); if (k >= 0) L.splice(k, 1); } }
  wreck(v) { v.char = 1; v.flash = 0; v.recoil = 0; this.g.wrecks.push(v); v.ob = this.g.world.solid(v.x, v.z, v.r * 1.3, v.r * 2, v.face, 1.6, { mat: 'metal' }); v.ob.wreckOf = v; }
  // Something heavier has arrived, or is driving over it.
  clearWreck(v, quiet) { const g = this.g, k = g.wrecks.indexOf(v); if (k < 0) return; g.wrecks.splice(k, 1); if (v.ob?.alive) g.world._remove(v.ob); if (quiet) { g.fx.dust(v.x, v.z, 16, 2.2); return; } g.fx.explosion(v.x, v.y ?? 0, v.z, 3.4, { smoke: 0.5 }); g.fx.chunks.emit(30, { x: v.x, y: 1.2, z: v.z, spread: 1.4, dy: 0.9, cone: 0.7, v0: 3, v1: 10, l0: 9, l1: 18, s0: 0.12, s1: 0.6, color: '#25221f', g: 0 }); g.audio.at('metalbreak', v.x, v.z); }
  update(dt) { for (let i = this.queue.length - 1; i >= 0; i--) { const q = this.queue[i]; q.t -= dt; if (q.t <= 0 && this.g.aliveEnemies < this.g.maxAlive + 14) { this.queue.splice(i, 1); q.go(); } } }
}
