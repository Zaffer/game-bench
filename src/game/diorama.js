// Title backdrop: a staged firefight on the real first level, seen from low and close.
import { Soldier } from './enemies.js';
import { rnd, rndS } from '../core/util.js';
export function diorama(g) {
  const cx = 0, cz = 56; let t = 0; g.pitch = 0.5; g.world.bounds; g.camOverride = (dt) => { t += dt; return [cx + 4 + Math.sin(t * 0.07) * 5, cz - 3 + Math.cos(t * 0.05) * 2, 23]; };
  const mk = (r, x, z, h) => { const s = new Soldier(g, r, x, z, { state: r === 'squad' ? 'fight' : 'fight' }); s.maxHp = s.hp = 1e6; if (h) s.hold = [x, z]; s.takeHit = () => {}; s.fixed = 1; return s; };
  g.director.token = () => true; const A = [[-7, 60.2], [-5.6, 60.4], [6.4, 59.5], [8.2, 59.4], [1.5, 63.6]].map(([x, z]) => mk('squad', x, z, 1)); void A; for (const s of A) { s.ally = function (dt) { const f = Math.PI + Math.sin(g.time * 0.4 + this.seed) * 0.35; this.turn(f, dt, 4); this.crouched = Math.sin(g.time * 0.7 + this.seed * 3) > 0.2 && Math.abs(this.x) > 3; this.fireT -= dt; if (!this.crouched && this.fireT < 0) { this.fireT = this.burst-- > 0 ? 0.1 : ((this.burst = 5), rnd(0.6, 1.8)); this.R.arm && this.fireOne({ x: this.x + Math.sin(this.face) * 14, z: this.z + Math.cos(this.face) * 14, vx: 0, vz: 0 }); } return null; }; s.target = () => null; }
  let bt = 1.5, tr = 0; g.tick = (dt) => { bt -= dt; tr -= dt; if (bt < 0) { bt = rnd(1.3, 3.2); const x = rndS(17), z = rnd(44, 53); g.combat.explode(x, z, { r: rnd(2.6, 4.2), dmg: 0, team: 2, src: 'demo' }); } if (tr < 0) { tr = rnd(0.05, 0.5); const x = rndS(20); g.combat.bullet({ x, y: 1.3 + g.world.at(x, 41), z: 41, a: rndS(0.35), speed: 26, range: 34, dmg: 0, team: 1, color: '#ff4a2e', w: 0.08 }); } if (g.decN === undefined) g.decN = 0; };
}
