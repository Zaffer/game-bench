// Guns that live on roofs, and THE MINISTRY: a boss that is a building. Kill the guns on a wing and the wing comes down.
import { clamp, dist, dist2, rnd, rndS, turnTo } from '../core/util.js';
import { Turret, ration } from './armor.js';
import { T } from './fx.js';

const PROOF = 'TOO HIGH. DROP THE BUILDING';
// Anchored just outside the wall it overlooks, so sight and fire work in plan; drawn up on the parapet.
export class RoofGun extends Turret {
  constructor(g, x, z, h, o = {}) { super(g, x, z, { arc: 7, R: { score: 900, charge: 14 }, boomR: 3, ...o }); this.roof = h; this.y = h; }
  draw(cast) { const x = this.x, z = this.z, h = this.house; if (h) { const dx = h.x - x, dz = h.z - z, d = Math.hypot(dx, dz) || 1; this.x += (dx / d) * 2.1; this.z += (dz / d) * 2.1; } else this.z -= 1.9; super.draw(cast); this.x = x; this.z = z; } // stands on the roof, fires from its edge
  update(dt) { super.update(dt); this.y = this.roof; if (this.house && !this.house.alive) this.die({ src: 'blast', blast: 1, team: 0, owner: this.g.players[0], x: this.x, z: this.z, dx: 0, dz: 0 }); }
  shot(sp, dmg, color, t) {
    const g = this.g, a = this.tface + rndS(0.07), x = this.x + Math.sin(a) * 1.1, z = this.z + Math.cos(a) * 1.1, y = this.y + 1; this.recoil = 0.5; const fly = Math.max(0.12, dist(x, z, t.x, t.z) / sp);
    g.combat.bullet({ x, y, z, vy: clamp((1.1 - y) / fly, -40, 0), a, speed: sp, range: 24, dmg, team: 1, owner: this, color, w: 0.045, weapon: 'sentry' }); g.fx.muzzle(x, y, z, a, { color: '#ffc56a', flash: 1.4 }); g.audio.shot('smg', this.x, this.z, 1, 0.5);
  }
  die(i) {
    if (!this.alive) return; this.alive = false; const g = this.g; g.director.release(this); g.enemies.splice(g.enemies.indexOf(this), 1); g.combat.explode(this.x, this.z, { r: 3, dmg: 30, team: 0, src: 'wreck', y: this.y });
    g.fx.chunks.emit(18, { x: this.x, y: this.y + 0.6, z: this.z, dy: 1.2, cone: 0.6, v0: 4, v1: 12, s0: 0.1, s1: 0.45, color: '#3d423a', em: 2, g: 0 }); g.onKill(this, i); g.hitstop(0.06);
  }
  get proof() { return !!this.house; }
  takeHit(dmg, i) {
    if (!this.house) return super.takeHit(dmg, i); const g = this.g; if (i.src === 'bullet') g.fx.ping(i.x, this.y + 0.6, i.z, -i.dx, -i.dz);
    if (g.time > (this.proofT ?? 0)) { this.proofT = g.time + 1.1; g.hud?.float(this.x, this.y + 1.6, this.z, PROOF, '#e8dcbc', 0.6); } return 'block';
  }
}

export class Ministry {
  // o: { front, centre, wings: [house, house], doorW }
  constructor(g, o) {
    Object.assign(this, { g, ...o, x: 0, z: o.front + 1.1, y: g.world.at(0, o.front + 1), team: 1, r: 2.5, h: 4, face: 0, vx: 0, vz: 0, alive: true, isBoss: true, isVehicle: true, state: 'fight', role: 'ministry', kind: 'ministry', name: 'THE MINISTRY', title: 'OF DEFENCE, TECHNICALLY', R: { score: 30000, charge: 100 }, flash: 0, scale: 1, mode: 'idle', mt: 0, k: 0, pat: 0, open: 0, wantOpen: 0, introD: 47, introZ: 1, introY: 3 });
    this.maxHp = this.hp = 5600 * g.diff.hp * g.big; g.enemies.push(this);
    this.mounts = []; o.wings.forEach((w, s) => { for (const lx of [-3.4, 3.4]) { const m = new RoofGun(g, w.x + lx, w.z + w.hd + 0.9, w.tall, { hp: 420, r: 1, name: 'mount', armor: 0.8 }); m.wing = s; m.mounted = 1; const die = m.die.bind(m); m.die = (i) => { if (!m.alive) return; die(i); this.lost(s, i); }; this.mounts.push(m); } });
  }
  alert() {}
  lost(s, i) {
    if (!this.alive) return; const g = this.g, w = this.wings[s], up = this.mounts.filter((m) => m.alive && m.wing === s).length; this.hp -= this.maxHp * 0.1; if (up) return; g.hitstop(0.12); g.shake(0.9, w.x, w.z);
    for (let n = 0; n < 5; n++) g.after(0.15 + n * 0.16, () => g.combat.explode(w.x + rndS(w.hw), w.z + w.hd + 0.4, { r: 3, dmg: 0, team: 0, src: 'wreck', y: rnd(1, 5) })); g.after(0.8, () => w.alive && g.world.destroy(w, 0, 1, true)); void i;
    if (this.mounts.some((m) => m.alive)) { g.hud?.callout('ONE WING DOWN', 'That was Procurement.'); g.radio('OVERLORD', 'West or east, I do not mind which. One more.'); if (!g.noSortie) g.director.wave(['rusher', 'rusher', 'shield', 'grunt'], 0, this.z + 14, 12); }
    else { g.hud?.callout('BLAST DOORS', 'They have to open them to shoot.'); g.audio.ui('alarm', 0.6); g.radio('OVERLORD', 'Only the middle is left. It fires through those doors. So can you.'); this.go('salvo'); }
  }
  get proof() { return !this.bare || this.open < 0.5; }
  get bare() { return !this.mounts.some((m) => m.alive); }
  go(m) { this.mode = m; this.mt = 0; this.k = 0; }
  update(dt) {
    const g = this.g, w = g.world; this.flash = Math.max(0, this.flash - dt * 7); this.mt += dt; const v = 2.2 * dt; this.open += clamp(this.wantOpen - this.open, -v, v);
    let t = null, bd = 1e9; for (const p of g.friends) if (p.alive && !p.down && p.isPlayer) { const d = dist2(p.x, p.z, this.x, this.z); if (d < bd) { bd = d; t = p; } } if (!t) return; const rage = this.hp < this.maxHp * 0.45;
    this.wantOpen = this.bare && ['sweep', 'sortie', 'gap'].includes(this.mode) ? 1 : 0;
    if (this.mode === 'idle' && this.mt > (this.bare ? 1.2 : 5)) this.go(this.bare ? ['sweep', 'salvo', 'sortie', 'gap'][this.pat++ % 4] : 'salvo');
    // Fire walks down the square in rows; every row leaves one lane open, and the lane moves.
    if (this.mode === 'salvo') { const rows = this.bare ? 6 : 4; if (this.k < rows && this.mt > this.k * 0.62) { const n = this.k++, gap = Math.round(Math.sin(this.pat * 2.1 + n * 1.1) * 3), z0 = this.z + 5 + n * 4.2; this.pat += n === rows - 1 ? 0 : 0; for (let i = -5; i <= 5; i++) if (Math.abs(i - gap) > 1) g.support.incoming(i * 3.7, z0, { r: 2.05, dmg: 42, t: 1.7, team: 1, fromX: i * 1.2, fromZ: this.z - 6 }); if (n === 0) g.audio.at('lock', t.x, t.z); g.fx.muzzle(rndS(5), this.y + 9, this.z - 4, 0, { flash: 4, color: '#ffa050' }); g.audio.shot('rocket', this.x, this.z, 1, 0.6); } if (this.mt > rows * 0.62 + 2) this.go('idle'); }
    // Two lanes of fire scissor across the square from the open doors.
    if (this.mode === 'sweep') { const D = rage ? 5.2 : 4.6, u = clamp((this.mt - 1.2) / D), s = Math.sin(u * Math.PI * (rage ? 2 : 1.35)) * 1.05; this.ang = [s, -s * 0.72]; for (const a of rage ? this.ang : [this.ang[0]]) { const L = 30, x = this.x + Math.sin(a) * 1.4, z = this.z + 0.8, h = w.ray(x, z, x + Math.sin(a) * L, z + Math.cos(a) * L, (q) => q.low || q.def.passBullets || q.water, {}), q = h ? h.t * L : L; g.fx.beams.add(x, this.y + 1.5, z, x + Math.sin(a) * q, w.at(x, z) + 1.1, z + Math.cos(a) * q, this.mt < 1.2 ? 0.03 + this.mt * 0.05 : 0.05, '#ff2a1c', this.mt < 1.2 ? 1.5 : 0.8); if (this.mt > 1.2 && u < 1) { this.ft = (this.ft ?? 0) - dt; if (this.ft < 0) { this.ft = rage ? 0.045 : 0.06; g.combat.bullet({ x, y: this.y + 1.5, z, a: a + rndS(0.03), speed: 24, range: 30, dmg: 9, team: 1, owner: this, color: '#ff4a2e', w: 0.07, weapon: 'sentry' }); g.fx.muzzle(x, this.y + 1.5, z, a, { flash: 1.2 }); g.audio.shot('lmg', this.x, this.z, 1, 0.5); } } } if (!this.k) { this.k = 1; g.audio.at('lock', this.x, this.z); } if (this.mt > 1.2 + D + 0.9) this.go('idle'); }
    if (this.mode === 'sortie') { if (!this.k && this.open > 0.9) { this.k = 1; const L = g.noSortie ? ['kami', 'kami', 'kami'] : rage ? ['shield', 'heavy', 'rusher', 'rusher', 'flamer'] : ['shield', 'grunt', 'grunt', 'rusher', 'rusher']; L.forEach((id, i) => g.after(i * 0.45, () => { if (!this.alive) return; const s = w.spot(this.x + rndS(2), this.z + 3.6, 0, 2.5); if (s) g.director.make(id, s[0], s[1], { state: 'fight', tag: 'sortie' }); })); g.audio.at('door', this.x, this.z, 1.3); } if (this.mt > 5.2) this.go('idle'); }
    // Doors stay open to vent the guns: the free window.
    if (this.mode === 'gap') { if (!this.k) { this.k = 1; g.hud?.tip('GUNS COOLING. NOW', 1.6); } if (Math.random() < 0.5) g.fx.p.emit(T.SMOKE, 1, { x: this.x + rndS(2), y: this.y + 2.6, z: this.z, dy: 1, dz: 0.5, cone: 0.4, v0: 1, v1: 4, l0: 0.8, l1: 1.8, s0: 0.5, s1: 1.8, color: '#d8d0c4' }); if (this.mt > 4) this.go('idle'); }
    if (this.open > 0.4 && Math.random() < 0.35) g.fx.lights.flash(this.x, this.y + 1.8, this.z + 1.4, '#ff7a3a', 70, 12, 0.16, 1); if (this.hp < this.maxHp * 0.5 && Math.random() < 0.25) g.fx.p.emit(T.FIRE, 1, { x: rndS(7), y: this.y + rnd(2, 8), z: this.z - 0.9, dy: 1, cone: 0.3, v0: 1, v1: 3, l0: 0.4, l1: 0.9, s0: 0.4, s1: 1.2, color: '#ff7a22', em: 4 });
  }
  takeHit(dmg, i) {
    if (!this.alive) return; const g = this.g, no = !this.bare ? 'KILL THE ROOF GUNS' : this.open < 0.5 ? 'DOORS SHUT' : null;
    if (no) { if (i.src === 'bullet') { g.fx.ping(i.x, this.y + 1.5, i.z, -i.dx, -i.dz); g.audio.at('plate', this.x, this.z, 0.5); } if (g.time > (this.proofT ?? 0)) { this.proofT = g.time + 0.8; g.hud?.float(this.x, this.y + 3.6, this.z, no, '#cfc8b4', 0.6); } if (!this.bare) return 'block'; dmg *= 0.12; }
    dmg = Math.min(dmg * (i.src === 'bullet' ? 0.85 : 0.8), this.maxHp * 0.06); dmg = ration(this, dmg); this.hp -= dmg; this.flash = Math.min(0.6, 0.2 + dmg * 0.003); if (i.src === 'bullet') g.fx.impact('metal', i.x, this.y + 1.4, i.z, -i.dx, -i.dz, 0.8); if (i.team === 0) g.onHit(this, dmg, i); if (this.hp <= 0) this.die(i); return 'block';
  }
  die(i) {
    if (!this.alive) return; this.alive = false; const g = this.g, c = this.centre, k = g.enemies.indexOf(this); if (k >= 0) g.enemies.splice(k, 1); for (const m of this.mounts) if (m.alive) m.die(i); g.hitstop(0.5, 0.18); g.onKill(this, i);
    for (const e of g.enemies.slice()) if (e.alive) g.after(rnd(0.3, 2), () => e.alive && e.takeHit(9999, { src: 'blast', blast: 1, x: this.x, z: this.z, dx: 0, dz: 1, knock: 5, team: 0 }));
    for (let n = 0; n < 9; n++) g.after(0.1 + n * 0.18, () => g.combat.explode(c.x + rndS(c.hw), c.z + c.hd + 0.5, { r: rnd(3, 4.6), dmg: 0, team: 0, src: 'wreck', y: rnd(1, 7) })); g.after(1.9, () => { g.fx.explosion(c.x, 2, c.z + c.hd, 13, { big: 1 }); g.audio.at('explodeBig', c.x, c.z, 1.4); g.shake(1, c.x, c.z); if (c.alive) g.world.destroy(c, 0, 1, true); this.gone = 1; });
  }
  draw(cast) { if (!this.gone) cast.doors(this); }
}
