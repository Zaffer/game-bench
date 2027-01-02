// Projectiles, blasts, fire zones. Team 0 is the player's side, team 1 the enemy.
import { clamp, rnd, rndS, dist, dist2, wrapAngle, TAU } from '../core/util.js';
import { World } from './world.js';
import { T, D } from './fx.js';

const res = {};
export class Combat {
  constructor(game) { this.g = game; this.bullets = []; this.nades = []; this.booms = []; this.fires = []; this.pool = []; }
  clear() { this.bullets.length = this.nades.length = this.booms.length = this.fires.length = 0; }

  bullet(o) { const b = this.pool.pop() ?? {}; b.hits = null; b.pierce = 0; b.kind = 'b'; b.splash = 0; b.bounce = 0; b.owner = null; b.knock = 1; b.vy = 0; b.burn = 0; b.w = 0.05; b.weapon = null; b.near = null; b.supp = false; b.quiet = false; b.sid = 0; b.age = 0; b.trail = 0; b.lag = 0; Object.assign(b, o); b.vx = Math.sin(o.a) * o.speed; b.vz = Math.cos(o.a) * o.speed; b.life = o.range / o.speed; b.x0 = b.x; b.z0 = b.z; this.bullets.push(b); return b; }
  grenade(o) { this.nades.push({ x: o.x, y: o.y, z: o.z, vx: o.vx, vy: o.vy, vz: o.vz, t: o.fuse ?? 1.6, team: o.team, dmg: o.dmg, r: o.r, kind: o.kind ?? 'frag', owner: o.owner, impact: o.impact, spin: 0, src: o.src ?? 'grenade', bounces: 0, tx: o.tx, tz: o.tz, t0: o.fuse ?? 1.6 }); }
  // Lob to a point: solves for launch velocity given flight time.
  lob(o, tx, tz, time, peakG = 18) { const ty = this.g.world.at(tx, tz) + 0.1; const dx = tx - o.x, dz = tz - o.z; this.grenade({ ...o, vx: dx / time, vz: dz / time, vy: (ty - o.y + 0.5 * peakG * time * time) / time, tx, tz }); }

  queueBoom(x, z, o) { this.booms.push({ x, z, ...o, delay: o.delay ?? 0 }); }

  // Every wound this file deals goes through here: in a room, what a wound does is told to the others even while the blow itself is not.
  strike(u, dmg, i) { const t = this.g.tap; return t ? t.loud(() => u.takeHit(dmg, i)) : u.takeHit(dmg, i); }
  hostiles(team) { return team === 0 ? this.g.enemies : this.g.friends; }

  update(dt) {
    const g = this.g, w = g.world, fx = g.fx;
    for (let i = this.booms.length - 1; i >= 0; i--) { const b = this.booms[i]; b.delay -= dt; if (b.delay <= 0) { this.booms.splice(i, 1); this.explode(b.x, b.z, b); } }
    for (let i = this.fires.length - 1; i >= 0; i--) { const f = this.fires[i]; f.t -= dt; f.tick -= dt; if (f.tick <= 0) { f.tick = 0.25; for (const t of [0, 1]) { if (f.team === t && f.team === 0) continue; for (const u of t === 0 ? g.friends : g.enemies) if (!u.air && u.alive && dist2(u.x, u.z, f.x, f.z) < (f.r + u.r) ** 2) this.strike(u, t === 0 ? 5 : 9, { src: 'fire', x: f.x, z: f.z, dx: 0, dz: 0, knock: 0, burn: 1, team: f.team }); } } if (f.t <= 0) this.fires.splice(i, 1); }
    const list = this.bullets;
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i]; b.life -= dt; b.age += dt; const nx = b.x + b.vx * dt, nz = b.z + b.vz * dt, ny = b.y + b.vy * dt; let dead = b.life <= 0, hx = nx, hz = nz;
      const flame = b.kind === 'f';
      // obstacles
      const hit = w.ray(b.x, b.z, nx, nz, (o) => o.def.passBullets || o.water || o.nohit || (o.low && !this.lowBlocks(b, o)), res);
      let tEnd = hit ? hit.t : 1;
      // units
      let best = null, bt = tEnd; const dx = nx - b.x, dz = nz - b.z, dd = dx * dx + dz * dz || 1e-9;
      for (const u of this.hostiles(b.team)) {
        if (!u.alive || u.noTarget || (b.hits && b.hits.includes(u))) continue; const rr = u.r + (b.team === 0 ? 0.16 : 0.02) + (flame ? 0.35 : 0); const was = b.lag ? g.net.past(u, b.lag) : u, ox = was.x - b.x, oz = was.z - b.z; if (Math.abs(ox) > rr + Math.abs(dx) + 0.1 || Math.abs(oz) > rr + Math.abs(dz) + 0.1) { if (b.team === 1 && u.isPlayer && !b.near) this.whiz(b, u); continue; }
        let t = clamp((ox * dx + oz * dz) / dd); const ex = ox - dx * t, ez = oz - dz * t; if (ex * ex + ez * ez > rr * rr) { if (b.team === 1 && u.isPlayer && !b.near) this.whiz(b, u); continue; }
        if (u.rolling && b.team === 1) { if (b.near !== u) { b.near = u; g.onDodge?.(u); } continue; }
        const back = Math.sqrt(Math.max(0, rr * rr - ex * ex - ez * ez)) / Math.sqrt(dd); t = Math.max(0, t - back); if (t < bt) { bt = t; best = u; }
      }
      if (best) {
        hx = b.x + dx * bt; hz = b.z + dz * bt; const l = Math.sqrt(dd), ndx = dx / l, ndz = dz / l;
        if (b.splash) { this.explode(hx, hz, { r: b.splash, dmg: b.dmg, team: b.team, src: b.src ?? 'rocket', direct: best, owner: b.owner, weapon: b.weapon }); dead = true; } else {
          const stop = this.strike(best, b.dmg, { src: flame ? 'fire' : 'bullet', x: hx, z: hz, y: b.y, dx: ndx, dz: ndz, knock: b.knock, owner: b.owner, weapon: b.weapon, burn: b.burn || (flame ? 1 : 0), team: b.team, crit: b.crit, quiet: b.quiet, sid: b.sid, d0: Math.hypot(b.x0 - hx, b.z0 - hz) });
          if (flame) { (b.hits ??= []).push(best); if (b.hits.length > 3) dead = true; } else if (b.pierce > 0 && stop !== 'block') { b.pierce--; b.dmg *= 0.75; (b.hits ??= []).push(best); hx = nx; hz = nz; } else dead = true;
        }
      } else if (hit) {
        hx = hit.x; hz = hit.z; const o = hit.o; if (b.splash) { this.explode(hx + hit.nx * 0.3, hz + hit.nz * 0.3, { r: b.splash, dmg: b.dmg, team: b.team, src: b.src ?? 'rocket', owner: b.owner, ob: o, weapon: b.weapon }); dead = true; } else if (flame) { w.hit(o, b.dmg * 0.6, hx, 1, hz, b.vx, b.vz); dead = true; } else {
          fx.impact(o.mat, hx, b.y, hz, hit.nx, hit.nz); if (Math.random() < 0.5) g.audio.at(o.mat === 'metal' ? 'ricochet' : 'thud', hx, hz, 0.5); const l = Math.hypot(b.vx, b.vz); w.hit(o, b.dmg * (b.team ? 0.8 : 1), hx, b.y, hz, b.vx / l, b.vz / l);
          if (b.bounce > 0 && o.alive) { b.bounce--; const d = b.vx * hit.nx + b.vz * hit.nz; b.vx -= 2 * d * hit.nx; b.vz -= 2 * d * hit.nz; b.x = hx + hit.nx * 0.05; b.z = hz + hit.nz * 0.05; b.x0 = b.x; b.z0 = b.z; b.age = 0; b.hits = null; continue; } dead = true;
        }
      } else if (dead && b.splash) this.explode(nx, nz, { r: b.splash, dmg: b.dmg, team: b.team, src: b.src ?? 'rocket', owner: b.owner, weapon: b.weapon }); else if (dead && !flame && Math.random() < 0.4) fx.groundHit(nx, nz);
      b.x = dead ? hx : nx; b.z = dead ? hz : nz; b.y = Math.max(ny, 0.3);
      if (b.kind === 'r') { b.trail += dt; while (b.trail > 0.012) { b.trail -= 0.012; fx.trail(b.x - b.vx * 0.012, b.y, b.z - b.vz * 0.012, 1.2); } if (b.speedUp) { const k = 1 + dt * 1.6; b.vx *= k; b.vz *= k; } }
      if (!flame) { const sp = Math.hypot(b.vx, b.vz), L = Math.min(b.len ?? (b.team ? 0.9 : 3.4), sp * b.age + 0.05), ux = b.vx / sp, uz = b.vz / sp, y = b.y; if (b.kind === 'r') { fx.beams.add(b.x - ux * 0.8, y, b.z - uz * 0.8, b.x, y, b.z, 0.16, '#ffd9a0', 5); } else if (b.team) fx.beams.add(b.x - ux * L, y, b.z - uz * L, b.x + ux * 0.12, y, b.z + uz * 0.12, b.w * 1.85, g.settings.cb ? '#c45cff' : b.color, 9, 0.6); else { fx.beams.add(b.x - ux * L, y - b.vy * 0.02, b.z - uz * L, b.x, y, b.z, b.w * 4.6, b.color, 1.1); fx.beams.add(b.x - ux * L * 0.6, y - b.vy * 0.012, b.z - uz * L * 0.6, b.x, y, b.z, b.w * 2.1, b.color, 9); } }
      if (b.supp) for (const u of g.enemies) if (u.alive && u.cover && u.supp !== undefined && Math.abs(u.x - b.x) + Math.abs(u.z - b.z) < 3) u.supp = Math.max(u.supp, 0.9);
      if (dead) { list[i] = list[list.length - 1]; list.pop(); this.pool.push(b); }
    }
    for (let i = this.nades.length - 1; i >= 0; i--) {
      const n = this.nades[i]; n.t -= dt; n.vy -= 18 * dt; const nx = n.x + n.vx * dt, nz = n.z + n.vz * dt; let ny = n.y + n.vy * dt; const gy = w.at(nx, nz) + 0.1; let boom = n.t <= 0;
      const hit = w.ray(n.x, n.z, nx, nz, (o) => o.def.passBullets || o.water || o.h + w.at(o.x, o.z) < n.y, res);
      if (hit) { if (n.impact && n.team === 0 && hit.o.hp !== Infinity) boom = true; const d = n.vx * hit.nx + n.vz * hit.nz; n.vx = (n.vx - 2 * d * hit.nx) * 0.5; n.vz = (n.vz - 2 * d * hit.nz) * 0.5; n.x = hit.x + hit.nx * 0.12; n.z = hit.z + hit.nz * 0.12; g.audio.at('clink', n.x, n.z, 0.6); } else { n.x = nx; n.z = nz; }
      if (ny < gy) { ny = gy; if (n.impact && n.bounces >= (n.team ? 0 : 2)) boom = true; if (n.vy < -2) g.audio.at('clink', n.x, n.z, 0.5); n.vy = -n.vy * 0.34; n.vx *= 0.6; n.vz *= 0.6; n.bounces++; } n.y = ny; n.spin += dt * 14;
      if (n.impact || n.src === 'gl') for (const u of this.hostiles(n.team)) if (u.alive && !u.rolling && dist2(u.x, u.z, n.x, n.z) < (u.r + 0.25) ** 2 && Math.abs(n.y - (u.y ?? 0) - 0.9) < (u.air ? 9 : 1.4)) { boom = true; break; }
      fx.beams.add(n.x - n.vx * 0.03, n.y - n.vy * 0.03, n.z - n.vz * 0.03, n.x, n.y, n.z, 0.11, n.team ? '#ff4030' : '#ffd070', 3);
      if (n.team === 1) { const tx = n.tx ?? n.x, tz = n.tz ?? n.z; fx.marks.add(0, tx, w.at(tx, tz), tz, n.r, '#ff2a1a', 0.75, clamp(1 - n.t / n.t0)); }
      if (Math.random() < 0.5) fx.p.emit(T.SMOKE, 1, { x: n.x, y: n.y, z: n.z, dy: 0, v0: 0, v1: 0.3, l0: 0.3, l1: 0.6, s0: 0.05, s1: 0.2, color: '#9a948c' });
      if (boom) { this.nades.splice(i, 1); this.explode(n.x, n.z, { r: n.r, dmg: n.dmg, team: n.team, src: n.src, owner: n.owner, y: Math.max(0, n.y - gy) }); }
    }
  }
  // A low wall only stops rounds aimed at someone tucked in right behind it; the shooter's own cover never does.
  lowBlocks(b, o) {
    if (b.splash) return false; const d0 = Math.hypot(b.x0 - o.x, b.z0 - o.z) - o.rad; if (d0 < 1.4) return false;
    const list = b.team === 1 ? this.g.friends : this.g.enemies; const lim = b.team === 1 ? 1.7 : 1.0;
    for (const u of list) if (u.alive && (b.team === 1 || u.crouched) && Math.hypot(u.x - o.x, u.z - o.z) < o.rad + lim) { if (b.team === 1) return true; return b.cov ??= Math.random() < 0.45; } return false;
  }
  whiz(b, u) { if (dist2(b.x, b.z, u.x, u.z) < 2.2) { b.near = u; this.g.audio.at('whiz', b.x, b.z, 0.7); } }

  rail(x, z, a, o) {
    const g = this.g, w = g.world, dx = Math.sin(a), dz = Math.cos(a); let L = o.range; const h = w.ray(x, z, x + dx * L, z + dz * L, (q) => q.low || q.def.passBullets || q.water || q.hp !== Infinity, {}); if (h) L *= h.t;
    w.near(x + dx * L / 2, z + dz * L / 2, L / 2 + 2, (q) => { if (q.hp === Infinity) return; const t = (q.x - x) * dx + (q.z - z) * dz; if (t < 0 || t > L) return; const px = x + dx * t - q.x, pz = z + dz * t - q.z; if (px * px + pz * pz < (q.rad * 0.75) ** 2) { const X = q.x, Z = q.z; w.hit(q, o.dmg, X, 1, Z, dx, dz, true); } });
    for (const u of [...g.enemies]) { if (!u.alive) continue; const ox = u.x - x, oz = u.z - z, t = ox * dx + oz * dz; if (t < 0 || t > L) continue; const p = Math.abs(ox * dz - oz * dx); if (p < u.r + 0.3) this.strike(u, o.dmg, { src: 'rail', x: x + dx * t, z: z + dz * t, y: 1.2, dx, dz, knock: 14, owner: o.owner, weapon: o.weapon, team: 0, sid: o.sid }); }
    g.fx.linger(0.35, 60, (f) => { const k = f.t / 0.35; g.fx.beams.add(x, 1.25, z, x + dx * L, 1.25, z + dz * L, 0.14 * k + 0.02, '#7fe9ff', 10 * k, 0); }); for (let t = 0.5; t < L; t += 1.1) g.fx.p.emit(T.EMBER, 2, { x: x + dx * t, y: 1.25, z: z + dz * t, spread: 0.12, dy: 0.3, cone: 1, v0: 0.4, v1: 2, l0: 0.3, l1: 0.9, s0: 0.05, s1: 0.02, color: '#7fe9ff', em: 7 });
    g.fx.impact('metal', x + dx * L, 1.25, z + dz * L, -dx, -dz, 2); g.fx.lights.flash(x + dx * Math.min(6, L / 2), 2, z + dz * Math.min(6, L / 2), '#7fe9ff', 160, 20, 0.25, 3);
  }

  explode(x, z, o) {
    const g = this.g, w = g.world; const mul = o.team === 0 && g.perk('big') ? 1.3 : 1, r = o.r * mul, team = o.team ?? 2; const y = w.at(x, z);
    g.fx.explosion(x, y + (o.y ?? 0), z, r, { big: o.big || r > 6, fire: o.fire, color: o.color, smoke: o.src === 'support' ? 0.35 : 1, ground: (o.y ?? 0) < 2.5 }); g.audio.at(o.big || r > 6 ? 'explodeBig' : 'explode', x, z, clamp(r / 4, 0.6, 1.4)); g.shake(clamp(0.09 * r, 0.18, 0.9), x, z);
    if (o.fire) this.fires.push({ x, z, r: r * 0.42, t: 3.4, tick: 0.2, team: 2 });
    const hitU = (u, k, foe) => {
      const d = Math.max(0, dist(u.x, u.z, x, z) - u.r); if (d > r) return; if (u !== o.direct && d > 1.2) { const h = w.ray(x, z, u.x, u.z, (q) => q.low || q.def.passBullets || q.water || q === o.ob || q.rad < 0.5, {}); if (h && h.t < 0.92) k *= 0.3; }
      const f = 1 - (d / r) * 0.7, l = Math.max(0.3, dist(u.x, u.z, x, z)); const dmg = o.dmg * f * k; if (dmg > 0.5) this.strike(u, dmg, { src: o.src === 'support' ? 'support' : 'blast', kind: o.src, x, z, y: 0.4, dx: (u.x - x) / l, dz: (u.z - z) / l, knock: 11 * f, lift: 6.5 * f, owner: o.owner, weapon: o.weapon, team, blast: 1 }); void foe;
    };
    if (team !== 1) for (const u of [...g.enemies]) if (u.alive && !(u.air && u.alt > 5 && o.direct !== u && o.src !== 'support')) hitU(u, 1, true);
    if (team === 1) for (const u of [...g.enemies]) if (u.alive && !u.air) hitU(u, 0.25, true);
    for (const u of [...g.friends]) if (u.alive && !u.rolling) { const own = team === 0; if (own && u.isPlayer && g.perk('dc')) continue; hitU(u, own ? 0.16 : team === 2 ? 0.28 : g.diff.dmg * 0.42, false); }
    w.near(x, z, r, (q) => { if (q.hp === Infinity || !q.alive) return; const d = Math.max(0, dist(q.x, q.z, x, z) - q.rad); if (d < r) { const l = Math.max(0.3, dist(q.x, q.z, x, z)); setTimeoutSafe(g, d * 0.012, () => w.hit(q, o.dmg * (1 - (d / r) * 0.6), q.x, 0.5, q.z, (q.x - x) / l, (q.z - z) / l, true)); } });
    g.emit('explosion', { x, z, r, team });
  }
  treeCrush(o, L) { const dx = Math.sin(o.fallDir), dz = Math.cos(o.fallDir); for (const u of [...this.g.enemies]) { if (!u.alive || u.air) continue; const t = (u.x - o.x) * dx + (u.z - o.z) * dz; if (t > 0.5 && t < L && Math.abs((u.x - o.x) * dz - (u.z - o.z) * dx) < 1) this.strike(u, 120, { src: 'tree', x: u.x, z: u.z, dx, dz, knock: 3, team: 0 }); } }
}
function setTimeoutSafe(g, t, fn) { g.after(t, fn); }
