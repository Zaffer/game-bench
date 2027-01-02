// Pickups on the ground and weapons falling out of dead hands.
import * as THREE from 'three/webgpu';
import { dist2, rnd, rndS, clamp } from '../core/util.js';
import { W } from './weapons.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
const COL = { med: '#8dffb0', plate: '#bfe3f0', ammo: '#6fb8ff', frag: '#d8f08a', intel: '#ffc56a', gun: '#7fe9ff' };
export class Drops {
  constructor(g) { this.g = g; this.items = []; this.guns = []; }
  clear() { this.items.length = 0; this.guns.length = 0; }
  add(type, x, z, o = {}) { const s = this.g.world.walkable(x, z) ? [x, z] : this.g.world.spot(x, z, 0.5, 2) ?? [x, z]; const it = { type, x: s[0], z: s[1], y: this.g.world.at(s[0], s[1]), t: rnd(6), life: o.life ?? 45, pop: 0, ...o }; this.items.push(it); const loose = this.items.filter((q) => !q.keep); if (loose.length > 7) loose[0].life = Math.min(loose[0].life, 1.5); return it; }
  // enemies always drop something the player is short of, on a pity timer
  roll(e) {
    const g = this.g, p = g.lead(e.x, e.z); if (!p) return; this.pity = (this.pity ?? 0) + (e.R.charge ?? 4) * 0.032; const need = []; if (p.hp < 60) need.push('med', 'med'); if (p.plates < p.maxPlates) need.push('plate', 'plate'); if (p.guns[1] && p.guns[1].res < p.guns[1].w.ammo * 0.5) need.push('ammo', 'ammo'); if (p.frags < p.maxFrags) need.push('frag'); if (!need.length) need.push('ammo'); if (Math.random() < this.pity * (p.hp < 40 ? 1.7 : 1) * (g.diff.drop ?? 1)) { this.pity = 0; this.add(need[(Math.random() * need.length) | 0], e.x, e.z); }
  }
  gun(arm, m, dx, dz) { m.decompose(P, Q, S); E.setFromQuaternion(Q, 'YXZ'); this.guns.push({ arm, x: P.x, y: P.y, z: P.z, vx: dx * 2.5 + rndS(1), vy: rnd(2, 4), vz: dz * 2.5 + rndS(1), ry: E.y, rx: E.x, rz: E.z, sp: rndS(9), t: 0 }); if (this.guns.length > 40) this.guns.shift(); }
  // Falling weapons, and the life of what lies about: the same on every screen in a room.
  show(dt) {
    const g = this.g; for (const q of this.guns) { q.t += dt; if (q.rest) continue; q.vy -= 18 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.rx += q.sp * dt; const gy = g.world.at(q.x, q.z) + 0.05; if (q.y < gy) { q.y = gy; if (Math.abs(q.vy) > 3) { q.vy *= -0.3; q.vx *= 0.5; q.vz *= 0.5; } else { q.rest = 1; q.rx = 0; q.rz = Math.PI / 2; } } } while (this.guns[0]?.t > 18) this.guns.shift();
    for (let i = this.items.length - 1; i >= 0; i--) { const it = this.items[i]; it.t += dt; it.pop = Math.min(1, it.pop + dt * 4); it.life -= dt; if (it.life < 0 && !it.keep) { if (!g.replica) this.items.splice(i, 1); continue; }
      const c = COL[it.type]; if (it.life > 5 || it.keep || Math.sin(it.t * 14) > 0) g.fx.marks.add(it.type === 'gun' ? 4 : 1, it.x, it.y, it.z, it.type === 'gun' ? 0.95 : 0.46, c, g.players.some((q) => dist2(q.x, q.z, it.x, it.z) < 64) ? 0.7 : 0.3, it.type === 'gun' ? 0 : 1, it.t); }
  }
  update(dt) {
    const g = this.g; for (let i = this.items.length - 1; i >= 0; i--) { const it = this.items[i];
      for (const p of g.players) { if (p.dead || p.down || p.vehicle) continue; const d = dist2(p.x, p.z, it.x, it.z); if (it.type === 'gun') { if (d < 2.6) { g.hud?.prompt('E', `TAKE ${W[it.id].name}`, p); if (p.usePress) { p.usePress = false; g.owned(p, () => { const old = p.guns[1]; p.give(it.id); g.audio.ui('pickup'); if (old && !it.rack && it.swap !== false) this.add('gun', it.x + rndS(0.8), it.z + rndS(0.8), { id: old.id, life: 40 }); if (!it.rack) this.items.splice(i, 1); g.hud?.callout(W[it.id].name, W[it.id].desc); }); break; } } continue; }
        if (d < 18 && this.can(p, it)) { const l = Math.sqrt(d) || 1; it.x += ((p.x - it.x) / l) * dt * 9; it.z += ((p.z - it.z) / l) * dt * 9; } if (d < 0.8 && this.can(p, it)) { g.owned(p, () => this.take(p, it)); this.items.splice(i, 1); break; } } }
  }
  can(p, it) { return { med: p.hp < p.maxHp, plate: p.plates < p.maxPlates, ammo: !!p.guns[1] && p.guns[1].res < p.guns[1].w.ammo, frag: p.frags < p.maxFrags, intel: true }[it.type]; }
  take(p, it) { const g = this.g; g.audio.ui('pickup'); const f = (t) => g.hud?.float(p.x, p.y + 3.1, p.z, t, COL[it.type], 0.9); if (it.type === 'med') { p.heal(50); f('+50 HEALTH'); } if (it.type === 'plate') { p.plates++; p.plateHp = 30; f('+1 PLATE'); } if (it.type === 'ammo') { const G = p.guns[1]; G.res = Math.min(Math.ceil(G.w.ammo * 1.2), G.res + Math.ceil(G.w.ammo * 0.5)); f('SPECIAL AMMO'); } if (it.type === 'frag') { p.frags++; f('+1 FRAG'); } if (it.type === 'intel') { f('INTEL'); g.onIntel?.(it); } }
  draw(cast) { for (const q of this.guns) cast.arm(q.arm, M.compose(P.set(q.x, q.y, q.z), Q.setFromEuler(E.set(q.rx, q.ry, q.rz, 'YXZ')), S.set(1, 1, 1))); for (const it of this.items) { const y = it.y + 0.15 + Math.sin(it.t * 2.6) * 0.07, s = it.pop * 1.15; if (it.type === 'gun') cast.arm(W[it.id].arm, M.compose(P.set(it.x, y + 0.7, it.z), Q.setFromEuler(E.set(-0.2, it.t * 1.2, 0, 'YXZ')), S.set(s * 1.2, s * 1.2, s * 1.2))); else cast.one('p_' + it.type, it.x, y, it.z, 0, it.t * 1.3, 0, s); } }
}
