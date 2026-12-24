// BAD PENNY — enemy definitions and AI. Two factions with distinct shape language and telegraph colours:
// Gleaners (feral salvage drones, green) and the Meridian Combine (repo fleet, magenta). Plus Echo.
import RAPIER from '@dimforge/rapier2d-compat';
import { fx, COL } from '../gfx/fx.js';
import { gfx } from '../gfx/renderer.js';
import { SHAPE } from '../gfx/sprites.js';
import { audio } from '../core/audio.js';
import { buildModel } from '../gfx/models.js';
import { angDiff, rnd, TEAM, arc } from './world.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export const ENEMIES = {
  // ── Gleaners ──
  mite:      { r: 0.55, hp: 15, mass: 0.5, speed: 20, accel: 70, faction: 'gleaner', scrap: 2, ram: 7 },
  welder:    { r: 0.8, hp: 40, mass: 1.1, speed: 16.5, accel: 46, faction: 'gleaner', scrap: 5 },
  hauler:    { r: 1.5, hp: 85, mass: 3, speed: 11, accel: 24, faction: 'gleaner', scrap: 14, heal: 0.25 },
  matriarch: { r: 5, hp: 2500, mass: 80, speed: 4.6, accel: 8, faction: 'gleaner', scrap: 160, boss: true, boom: 7, ram: 22, damping: 1.2, name: 'THE MATRIARCH' },
  // ── Combine ──
  bailiff:   { r: 1.1, hp: 58, mass: 1.6, speed: 15, accel: 38, faction: 'combine', scrap: 8 },
  notary:    { r: 1.0, hp: 46, mass: 1.2, speed: 13.5, accel: 30, faction: 'combine', scrap: 12, heal: 0.2 },
  auditor:   { r: 1.2, hp: 40, mass: 1.4, speed: 13, accel: 30, faction: 'combine', scrap: 12 },
  lien:      { r: 0.6, hp: 13, mass: 0.5, speed: 24, accel: 30, faction: 'combine', scrap: 2, contactBoom: true, boom: 2 },
  frigate:   { r: 9, capsule: [6.2, 3.0], hp: 5200, mass: 900, speed: 3.2, accel: 3, faction: 'combine', scrap: 300, boss: true, boom: 10, damping: 1.5, name: 'M.C.V. FINE PRINT', tetherable: true },
  turret:    { r: 0.9, hp: 85, mass: 1, speed: 0, faction: 'combine', scrap: 8, sensor: true, tetherable: false, attached: true },
  shieldgen: { r: 1.2, hp: 250, mass: 1, speed: 0, faction: 'combine', scrap: 20, sensor: true, tetherable: false, attached: true, boom: 3 },
  // ── Echo ──
  echo:      { r: 1.3, hp: 3000, mass: 2.2, speed: 25, accel: 95, faction: 'echo', scrap: 500, boss: true, boom: 8, model: 'echo', name: 'ECHO', tetherable: false },
  echoling:  { r: 1.0, hp: 80, mass: 1.4, speed: 17, accel: 44, faction: 'echo', scrap: 10, model: 'runt' },
};

function pickTarget(e, W) {
  if (e.targetProp && !e.targetProp.dead) return e.targetProp;
  let best = null, bd = 1e9;
  for (const p of W.players) { if (!p || p.down || p.team === TEAM.ENEMY) continue; const d = (p.x - e.x) ** 2 + (p.y - e.y) ** 2; if (d < bd) { bd = d; best = p; } }
  return best || W.players[0];
}
function think(e, W) {
  e.target = pickTarget(e, W);
  let ax = 0, ay = 0; const R = e.r + 3.5;
  W.query(e.x, e.y, R, (o) => {
    if (o === e || o.type === 'pip' || o.type === 'player' || o === e.grab || (o.parent && o.parent === e) || o === e.parent) return;
    if (o.type !== 'rock' && o.type !== 'enemy' && !(o.type === 'prop' && o.fixed)) return;
    const dx = e.x - o.x, dy = e.y - o.y, d = Math.hypot(dx, dy) || 0.01, push = clamp(1 - (d - o.r - e.r) / 3.5, 0, 1.5) * (o.type === 'enemy' ? 5 : 13);
    ax += (dx / d) * push; ay += (dy / d) * push;
  });
  e.avx = ax; e.avy = ay;
}
function steer(e, tx, ty, speed, dt, accelMul = 1) {
  const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy) || 1;
  let vx = (dx / d) * speed, vy = (dy / d) * speed;
  if (d < 2.5) { vx *= d / 2.5; vy *= d / 2.5; }
  vx += e.avx || 0; vy += e.avy || 0;
  const ddx = vx - e.vx, ddy = vy - e.vy, dl = Math.hypot(ddx, ddy) || 1, md = e.def.accel * accelMul * dt;
  const k = dl > md ? md / dl : 1;
  e.body.setLinvel({ x: e.vx + ddx * k, y: e.vy + ddy * k }, true);
}
function face(e, ang, rate, dt) { e.rot += clamp(angDiff(ang, e.rot), -rate * dt, rate * dt); }
function lead(e, tg, speed, f = 0.85) { const d = Math.hypot(tg.x - e.x, tg.y - e.y), t = (d / speed) * f; return Math.atan2(tg.y + (tg.vy || 0) * t - e.y, tg.x + (tg.vx || 0) * t - e.x); }
function eshoot(W, e, ang, speed, dmg, o = {}) {
  const c = Math.cos(ang), s = Math.sin(ang), off = o.off ?? e.r + 0.3;
  W.shoot(e.x + c * off, e.y + s * off, ang, speed, dmg, TEAM.ENEMY, { life: o.life || 3.2, color: o.color || (e.def.faction === 'gleaner' ? 'green' : e.def.faction === 'echo' ? 'violet' : 'magenta'), r: o.r || 0.3, size: o.size || 1, owner: 0 });
  if (!o.quiet) { fx.muzzle(e.x + c * off, e.y + s * off, ang, COL[o.color] || (e.def.faction === 'gleaner' ? COL.green : COL.magenta), 0.7); audio.sfx('enemy_shoot', { vol: 0.35, pitch: o.pitch || 1 }); }
}
const distTo = (e, t) => Math.hypot(t.x - e.x, t.y - e.y);

export function enemyInit(e, W) {
  const k = e.kind;
  e.avx = e.avy = 0; e.dir = Math.random() < 0.5 ? 1 : -1; e.roll = 0;
  if (k === 'mite') { e.diveAt = rnd(1.5, 4.5); e.state = 'swarm'; }
  if (k === 'frigate') {
    const ud = e.mesh.userData; e.parts = []; e.rot = 0; e.body.setRotation(0, true);
    const part = (kind, o) => { const t = W.spawnEnemy(kind, e.x + o.x, e.y + o.y, { parent: e, off: o, quiet: true, z: 1.2 }); if (t) e.parts.push(t); };
    for (const hp of ud.hardpoints || []) part('turret', hp);
    for (const sg of ud.shieldgens || []) part('shieldgen', sg);
    e.phase = 1; e.immune = true; e.salvoT = 6; e.lienT = 8; e.ringT = 3; e.tractorT = 10;
  }
  if (k === 'echo') { e.phase = 1; e.shieldMax = 220; e.shield = 220; e.dashCd = 1; e.burstT = 1; e.burstN = 0; e.misT = 5; e.slingT = 6; e.novaT = 0; e.novaCd = 3; e.sT = 0; e.strafe = 1; e.strafeT = 2; }
  if (k === 'matriarch') { e.spitT = 2; e.broodT = 4; e.lungeT = 8; e.rot = Math.PI; }
  if (k === 'auditor') { e.state = 'move'; e.st = rnd(0.5, 1.5); }
  if (k === 'hauler') { e.state = 'seek'; e.st = rnd(0, 1); }
  if (k === 'lien') { e.beep = 0; }
}

export function enemyAI(e, dt, W) {
  const def = e.def, k = e.kind;
  e.t += dt; e.st += dt; e.fireT -= dt; e.thinkT -= dt;
  if (e.hurtT > 0) e.hurtT -= dt; if (e.linkT > 0) e.linkT -= dt;
  if (e.thinkT <= 0) { e.thinkT = 0.12 + Math.random() * 0.06; think(e, W); }
  if (def.attached) return attachedAI(e, dt, W);
  if (e.stun > 0) { e.stun -= dt; e.rot += dt * 2 * e.dir; if (e.latch) e.latch = null; if (Math.random() < 0.2) fx.sparks(e.x, e.y, 1, COL.cyan, 4); if (!def.boss) return; }
  if (e.held > 0) { e.held -= dt; e.rot += dt * 5 * e.dir; if (k === 'lien') e.beep += dt;
    if (k === 'notary') { if (!(e.linkCut > 0) && e.links && e.links.length) { for (const o of e.links) if (!o.dead) { o.linkT = 0; o.shield = 0; fx.sparks(o.x, o.y, 6, COL.magenta, 10); } if (W.pop) W.pop(e.x, e.y + 1.5, 'LINK CUT', 'teal'); audio.sfx('shield_down', { vol: 0.6 }); } e.linkCut = 2.6; e.links = null; }
    return; }
  const tg = e.target; if (!tg) return;
  const d = distTo(e, tg), toT = Math.atan2(tg.y - e.y, tg.x - e.x);
  // off-field enemies hurry back in
  if (Math.hypot(e.x, e.y) > W.bound + 12 && !def.boss) { steer(e, 0, 0, def.speed * 1.5, dt, 2); return; }
  AI[k](e, dt, W, tg, d, toT);
}

const AI = {
  mite(e, dt, W, tg, d, toT) {
    const def = e.def;
    if (e.state === 'swarm') {
      e.slot += dt * 0.8 * e.dir;
      // they have learned what a glowing ship does next: the swarm widens when you run hot and waits for you to vent
      const hotF = tg.type === 'player' && tg.st ? tg.heat / tg.st.heatCap : 0;
      const R = 9 + Math.sin(e.t * 1.3 + e.id) * 2.5;
      let gx = tg.x + Math.cos(e.slot) * R, gy = tg.y + Math.sin(e.slot) * R;
      // juke out of the player's line of fire — they feel alive when they refuse to sit in your crosshair
      if (tg.type === 'player' && tg.inp && (tg.inp.fire || tg.bot) && d < 32) { const off = angDiff(Math.atan2(e.y - tg.y, e.x - tg.x), tg.aim); if (Math.abs(off) < 0.16) { const s = off >= 0 ? 1 : -1; gx += -Math.sin(tg.aim) * s * 7; gy += Math.cos(tg.aim) * s * 7; } }
      steer(e, gx, gy, def.speed, dt);
      face(e, Math.atan2(e.vy, e.vx), 10, dt);
      if (e.st > e.diveAt && d < 20 && hotF < 0.93 && (W._divers || 0) < (W._maxDivers || 3)) { /* they hold a dive only when you are about to blow */ e.state = 'wind'; e.st = 0; W._divers = (W._divers || 0) + 1; }
    } else if (e.state === 'wind') {
      steer(e, e.x, e.y, 0, dt, 2); face(e, toT, 12, dt);
      if (e.st > 0.38) { e.state = 'dive'; e.st = 0; const a = lead(e, tg, 34, 0.6); e.dvx = Math.cos(a) * 34; e.dvy = Math.sin(a) * 34; e.ramT = 0.8; audio.sfx('dash', { vol: 0.25, pitch: 1.7 }); if (Math.random() < 0.5) eshoot(W, e, a, 26, 5, { size: 0.8 }); }
    } else if (e.state === 'dive') {
      e.body.setLinvel({ x: e.dvx, y: e.dvy }, true); e.ramT -= dt; face(e, Math.atan2(e.dvy, e.dvx), 20, dt);
      if (e.st > 0.75) { e.state = 'swarm'; e.st = 0; e.diveAt = rnd(2, 5); e.ramT = 0; W._divers = Math.max(0, (W._divers || 1) - 1); e.slot = Math.atan2(e.y - tg.y, e.x - tg.x); }
    }
  },
  welder(e, dt, W, tg, d, toT) {
    if (e.latch && (e.latch.dead || e.latch.down)) e.latch = null;
    if (e.latch) {
      const p = e.latch, a = e.latchA + p.rot;
      const gx = p.x + Math.cos(a) * (p.r + e.r), gy = p.y + Math.sin(a) * (p.r + e.r);
      e.body.setLinvel({ x: p.vx + (gx - e.x) * 14, y: p.vy + (gy - e.y) * 14 }, true);
      face(e, Math.atan2(p.y - e.y, p.x - e.x), 14, dt);
      p.latched = 1; W.damage(p, 8.5 * dt, { src: e, ang: Math.atan2(e.y - p.y, e.x - p.x) });
      if (Math.random() < 0.5) fx.sparks((e.x + p.x) / 2, (e.y + p.y) / 2, 1, COL.green, 9);
      if (!e._lat) { e._lat = true; if (W.hooks.latched) W.hooks.latched(p, e); }
      return;
    }
    e._lat = false;
    const wob = Math.sin(e.t * 3 + e.id) * 0.5;
    steer(e, tg.x + Math.cos(toT + Math.PI / 2) * wob * 5, tg.y + Math.sin(toT + Math.PI / 2) * wob * 5, e.def.speed * (d > 14 ? 1.25 : 1), dt);
    face(e, toT, 8, dt);
    if (tg.type === 'player' && d < tg.r + e.r + 0.5 && tg.kicking <= 0 && tg.iframes <= 0) { e.latch = tg; e.latchA = angDiff(Math.atan2(e.y - tg.y, e.x - tg.x), tg.rot); audio.sfx('tether_latch', { vol: 0.5, pitch: 0.7 }); }
    else if (tg.type === 'prop' && d < tg.r + e.r + 1) { W.damage(tg, 9 * dt, { team: TEAM.ENEMY }); if (Math.random() < 0.4) fx.sparks(e.x, e.y, 1, COL.green, 8, toT, 0.6); }
  },
  hauler(e, dt, W, tg, d, toT) {
    const def = e.def;
    if (e.state === 'seek') {
      if (!e.grab || e.grab.dead || e.grab.tetheredBy) { e.grab = null; let bd = 50; for (const r of W.rocks) { if (r.r < 0.9 || r.r > 2.8 || r.hostile > 0 || r.tetheredBy || (r.claimed && !r.claimed.dead && r.claimed !== e)) continue; const dd = distTo(e, r) + distTo(r, tg) * 0.3; if (dd < bd) { bd = dd; e.grab = r; } } if (e.grab) e.grab.claimed = e; }
      if (!e.grab) { // no ammo: plink
        steer(e, tg.x - Math.cos(toT) * 20, tg.y - Math.sin(toT) * 20, def.speed, dt); face(e, toT, 4, dt);
        if (e.fireT <= 0 && d < 34) { e.fireT = 2.2; eshoot(W, e, lead(e, tg, 26), 26, 8, { size: 1.2 }); }
        return;
      }
      const r = e.grab, dr = distTo(e, r);
      steer(e, r.x, r.y, def.speed * 1.4, dt); face(e, Math.atan2(r.y - e.y, r.x - e.x), 5, dt);
      if (dr < e.r + r.r + 2.2) { e.cable = { target: r, joint: W.world.createImpulseJoint(RAPIER.JointData.rope(e.r + r.r + 1.5, { x: 0, y: 0 }, { x: 0, y: 0 }), e.body, r.body, true) }; e.state = 'wind'; e.st = 0; audio.sfx('tether_latch', { vol: 0.4, pitch: 0.6 }); }
    } else if (e.state === 'wind') {
      const r = e.grab; if (!r || r.dead || !e.cable) { e.state = 'seek'; e.grab = null; return; }
      // back off to throwing range, rock glowing as the telegraph
      const want = 21; steer(e, tg.x - Math.cos(toT) * want, tg.y - Math.sin(toT) * want, def.speed, dt); face(e, toT, 4, dt);
      r.hostile = 0.3; r.hostileDmg = 0;
      if (e.st > 1.6 && d < 34 && W.los(e.x, e.y, tg.x, tg.y)) {
        W.world.removeImpulseJoint(e.cable.joint, true); e.cable = null; r.claimed = null;
        const a = lead(r, tg, 36, 0.9); r.body.setLinvel({ x: Math.cos(a) * 36, y: Math.sin(a) * 36 }, true); r.hostile = 3.5; r.hostileDmg = 20; r.thrownT = 0;
        audio.sfx('tether_release', { vol: 0.7, pitch: 0.6 }); fx.sparks(r.x, r.y, 8, COL.green, 14, a, 0.5);
        e.state = 'cool'; e.st = 0; e.grab = null;
      } else if (e.st > 6) { W.world.removeImpulseJoint(e.cable.joint, true); e.cable = null; r.claimed = null; e.state = 'cool'; e.st = 0; e.grab = null; }
    } else { steer(e, tg.x - Math.cos(toT + e.dir) * 22, tg.y - Math.sin(toT + e.dir) * 22, def.speed, dt); face(e, toT, 4, dt); if (e.st > 2.2) { e.state = 'seek'; e.st = 0; } }
  },
  matriarch(e, dt, W, tg, d, toT) {
    const def = e.def, enr = e.hp < e.maxHp * 0.5;
    if (e.stun > 0) { e.body.setLinvel({ x: e.vx * 0.95, y: e.vy * 0.95 }, true); return; }
    if (e.state === 'lungeWind') { face(e, toT, 2.2, dt); e.body.setLinvel({ x: -Math.cos(e.rot) * 3, y: -Math.sin(e.rot) * 3 }, true); if (e.st > 0.9) { e.state = 'lunge'; e.st = 0; e.ramT = 1; audio.sfx('dash', { pitch: 0.5 }); } return; }
    if (e.state === 'lunge') { e.body.setLinvel({ x: Math.cos(e.rot) * 34, y: Math.sin(e.rot) * 34 }, true); if (Math.random() < 0.6) fx.puff(e.x, e.y, 1, [0.2, 0.3, 0.2], 3, 3, 0.6, 0.4); if (e.st > 0.7) { e.state = 'idle'; e.st = 0; e.ramT = 0; e.lungeT = rnd(6, 9); e.tired = 2.6; } return; }
    e.tired = Math.max(0, (e.tired || 0) - dt);
    face(e, toT, e.tired > 0 ? 0.3 : enr ? 1.15 : 0.85, dt); // winded after a lunge: kick past her and the rear is yours
    steer(e, tg.x, tg.y, d > 12 ? def.speed : 0, dt);
    const front = Math.abs(angDiff(toT, e.rot)) < 0.9;
    e.spitT -= dt; e.broodT -= dt; e.lungeT -= dt; e.sporeT = (e.sporeT ?? 5) - dt;
    // spore ring: punishes camping on her tail — move through the gaps
    if (e.sporeT <= 0 && d < 34) { e.sporeT = enr ? 4.2 : 6; const n = 18, o = rnd(TAU); for (let i = 0; i < n; i++) { if (i % 6 === 0) continue; eshoot(W, e, o + (i / n) * TAU, 13, 8, { size: 1.2, quiet: true, off: e.r * 0.9, life: 4 }); } fx.ring(e.x, e.y, 12, COL.green, 0.4, 0.06, 0.7); audio.sfx('shoot_scatter', { vol: 0.5, pitch: 0.5 }); }
    if (e.spitT <= 0 && front && d < 46) { e.spitT = enr ? 1.7 : 2.5; const n = enr ? 11 : 8; for (let i = 0; i < n; i++) eshoot(W, e, e.rot + (i - (n - 1) / 2) * 0.16, 19 + (i % 2) * 5, 9, { size: 1.3, quiet: i > 0, off: e.r }); audio.sfx('shoot_scatter', { vol: 0.5, pitch: 0.6 }); }
    if (e.broodT <= 0) { e.broodT = enr ? 5 : 7.5; let n = 0; for (const o of W.enemies) if (o.kind === 'mite') n++; const make = Math.min(4, (enr ? 11 : 8) - n); for (let i = 0; i < make; i++) W.spawnEnemy('mite', e.x - Math.cos(e.rot) * (e.r + 1) + rnd(-1, 1), e.y - Math.sin(e.rot) * (e.r + 1) + rnd(-1, 1), { quiet: true }); if (make > 0) { fx.puff(e.x - Math.cos(e.rot) * e.r, e.y - Math.sin(e.rot) * e.r, 4, [0.2, 0.5, 0.2], 3, 2, 0.8, 0.5); audio.sfx('warp', { vol: 0.3, pitch: 1.6 }); } }
    if (e.lungeT <= 0 && front && d < 40 && d > 10) { e.state = 'lungeWind'; e.st = 0; audio.sfx('sniper_charge', { vol: 0.6, pitch: 0.6 }); }
  },
  bailiff(e, dt, W, tg, d, toT) {
    const def = e.def;
    const push = tg.type === 'player' && (tg.lock > 0 || tg.heat > tg.st.heatCap * 0.85);
    if (push && !e._push && W.hooks.pushed) W.hooks.pushed(e); e._push = push;
    let R = push ? 9 : 17;
    if (e.hp < e.maxHp * 0.35 && !e.fled) { // fall back toward a notary if one is alive
      let n = null; for (const o of W.enemies) if (o.kind === 'notary' && !o.dead) { n = o; break; }
      if (n) { steer(e, n.x, n.y, def.speed * 1.2, dt); face(e, toT, 6, dt); if (distTo(e, n) < 8) e.fled = true; return; } e.fled = true;
    }
    if (e.st > (e.strafeT || 0)) { e.st = 0; e.strafeT = rnd(1.5, 3.5); if (Math.random() < 0.5) e.dir *= -1; }
    const a = Math.atan2(e.y - tg.y, e.x - tg.x) + e.dir * 0.55;
    steer(e, tg.x + Math.cos(a) * R, tg.y + Math.sin(a) * R, def.speed * (push ? 1.25 : 1), dt);
    face(e, toT, 7, dt); e.roll += (-e.dir * 0.35 - e.roll) * dt * 3;
    if (e.burst > 0) { e.burstT -= dt; if (e.burstT <= 0) { e.burst--; e.burstT = 0.13; eshoot(W, e, lead(e, tg, 34, 0.75) + rnd(-0.06, 0.06), 34, 6); } }
    else if (e.fireT <= 0 && d < 30 && Math.abs(angDiff(toT, e.rot)) < 0.4) { if (W.los(e.x, e.y, tg.x, tg.y)) { e.burst = 3; e.burstT = 0; e.fireT = push ? 1.2 : rnd(1.9, 2.6); e.rot = lead(e, tg, 33, 0.7); } else { e.fireT = 0.4; e.dir *= -1; } }
  },
  echoling(e, dt, W, tg, d, toT) { AI.bailiff(e, dt, W, tg, d, toT); },
  notary(e, dt, W, tg, d, toT) {
    const def = e.def;
    // hide behind the pack, away from the player
    let cx = 0, cy = 0, n = 0; for (const o of W.enemies) { if (o === e || o.kind === 'notary' || o.def.attached) continue; cx += o.x; cy += o.y; n++; }
    const away = Math.atan2(e.y - tg.y, e.x - tg.x);
    let gx = tg.x + Math.cos(away + e.dir * 0.2) * 27, gy = tg.y + Math.sin(away + e.dir * 0.2) * 27;
    if (n) { gx = gx * 0.5 + (cx / n + Math.cos(away) * 9) * 0.5; gy = gy * 0.5 + (cy / n + Math.sin(away) * 9) * 0.5; }
    steer(e, gx, gy, d < 14 ? def.speed * 1.3 : def.speed, dt); face(e, e.t * 0.8, 3, dt);
    if (e.linkCut > 0) { e.linkCut -= dt; e.links = null; }
    else if (e.thinkT > 0.1) { // just thought: refresh links
      e.links = []; const c = [];
      for (const o of W.enemies) { if (o === e || o.kind === 'notary' || o.dead || o.def.attached || o.kind === 'lien') continue; const dd = distTo(e, o); if (dd < 16) c.push([dd, o]); }
      c.sort((a, b) => a[0] - b[0]); for (let i = 0; i < Math.min(3, c.length); i++) e.links.push(c[i][1]);
    }
    if (e.links) for (const o of e.links) { if (o.dead) continue; const cap = o.def.boss ? 120 : o.kind === 'mite' ? 12 : 28; if (o.shield < cap) o.shield = Math.min(cap, o.shield + 6 * dt); o.linkT = 0.3; o.linkBy = e; }
  },
  auditor(e, dt, W, tg, d, toT) {
    const def = e.def;
    if (e.state === 'move') {
      if (!e.goal || e.st > 3) { const a = Math.atan2(e.y - tg.y, e.x - tg.x) + rnd(-0.9, 0.9); e.goal = { x: tg.x + Math.cos(a) * rnd(30, 38), y: tg.y + Math.sin(a) * rnd(30, 38) }; if (e.st > 3) e.st = 1.2; }
      steer(e, e.goal.x, e.goal.y, def.speed * (d < 18 ? 1.4 : 1), dt); face(e, toT, 4, dt);
      if (e.st > 1.2 && distTo(e, e.goal) < 5 || e.st > 2.6) { if (d > 14 && d < 60 && W.los(e.x, e.y, tg.x, tg.y)) { e.state = 'aim'; e.st = 0; audio.sfx('sniper_charge', { vol: 0.55 }); } else { e.goal = null; e.st = 1; } }
    } else if (e.state === 'aim') {
      steer(e, e.x, e.y, 0, dt, 2);
      if (e.st < 1.05) face(e, toT, 3.2, dt); // tracking; then locks
      if (e.st >= 1.4) {
        const dx = Math.cos(e.rot), dy = Math.sin(e.rot);
        const hit = W.raycast(e.x + dx * (e.r + 0.2), e.y + dy * (e.r + 0.2), dx, dy, 90, (o) => o !== e && (o.type === 'rock' || o.type === 'player' && !o.down && o.iframes <= 0 || (o.type === 'prop' && (o.fixed || o.hp !== Infinity))));
        const t = hit ? hit.t : 90, ex = e.x + dx * (t + e.r), ey = e.y + dy * (t + e.r);
        W.beams.push({ x1: e.x, y1: e.y, x2: ex, y2: ey, w: 0.9, col: COL.white, life: 0.2, max: 0.2 }, { x1: e.x, y1: e.y, x2: ex, y2: ey, w: 2.2, col: COL.red, life: 0.35, max: 0.35 });
        fx.hit(ex, ey, e.rot + Math.PI, COL.red, true); gfx.light(ex, ey, 0xff4060, 40, 0.2); audio.sfx('sniper_fire', { vol: 0.8 });
        if (hit) { if (hit.e.type === 'player') W.damage(hit.e, Math.max(27, (hit.e.shield || 0) / (W.dmgScale || 1) + 12), { src: e, ang: e.rot + Math.PI }); /* an Auditor's lance goes through any shield: break the line */ else if (hit.e.type === 'prop') W.damage(hit.e, 30, { team: TEAM.ENEMY }); else { if (hit.e.body && !hit.e.fixed) hit.e.body.applyImpulse({ x: dx * 8, y: dy * 8 }, true); if (tg.type === 'player' && distTo(hit.e, tg) < 9) W.say('sniper_dodged', 0.6); } }
        else if (tg.type === 'player') W.say('sniper_dodged', 0.25);
        e.state = 'move'; e.st = 0; e.goal = null;
      }
    }
  },
  lien(e, dt, W, tg, d, toT) {
    const sp = Math.min(e.def.speed, 9 + e.t * 7);
    steer(e, tg.x, tg.y, sp, dt); face(e, toT, 10, dt);
    e.beep += dt * (d < 10 ? 3 : 1);
    if (tg.type === 'prop' && d < tg.r + 1.5) { W.killEnemy(e, {}); return; }
    if (d < tg.r + e.r + 0.9 && !(tg.iframes > 0)) W.killEnemy(e, {});
  },
  frigate(e, dt, W, tg, d, toT) {
    const def = e.def;
    const gens = e.parts.filter((p) => !p.dead && p.kind === 'shieldgen').length;
    if (e.phase === 1 && gens === 0) { e.phase = 2; e.immune = false; fx.ring(e.x, e.y, 26, COL.magenta, 0.8, 0.1); gfx.addShake(0.8); audio.sfx('boss_phase'); if (W.hooks.bossPhase) W.hooks.bossPhase(e, 2); }
    if (e.phase === 2 && e.hp < e.maxHp * 0.42) { e.phase = 3; audio.sfx('boss_phase'); gfx.addShake(0.8); if (W.hooks.bossPhase) W.hooks.bossPhase(e, 3); }
    // backup generators: once, when the hull is properly hurt
    if (e.phase === 2 && !e.rearmed && e.hp < e.maxHp * 0.62) { e.rearmed = true; e.phase = 1; for (const sg of e.mesh.userData.shieldgens || []) { const t = W.spawnEnemy('shieldgen', e.x, e.y, { parent: e, off: sg, quiet: true, hpMul: 0.75 }); if (t) e.parts.push(t); } fx.ring(e.x, e.y, 26, COL.magenta, 0.8, 0.1); audio.sfx('shield_up'); audio.sfx('boss_phase', { vol: 0.6, pitch: 1.3 }); if (W.hooks.bossPhase) W.hooks.bossPhase(e, 1); }
    e.immune = e.phase === 1;
    // lumber broadside to the player, orbiting the arena centre
    const oa = Math.atan2(e.y, e.x) + 0.35, R = 26;
    // nobody idles against the Fine Print: run and she comes after you, launching as she burns
    e.farT = d > 46 ? (e.farT || 0) + dt : 0;
    if (e.farT > 3) { steer(e, tg.x, tg.y, 15, dt, 6); if (e.farT > 5) { e.farT = 3; for (let i = 0; i < 5; i++) { const a = toT + rnd(-0.6, 0.6); W.missiles.push(W._add({ type: 'missile', kind: 'missile', x: e.x + rnd(-4, 4), y: e.y + rnd(-3, 3), vx: Math.cos(a) * 18, vy: Math.sin(a) * 18, rot: a, r: 0.35, team: TEAM.ENEMY, owner: e, dmg: 14, blastR: 3.4, speed: 30, turn: 2.8, life: 7, delay: 0.2 + i * 0.1, target: null, col: COL.magenta, mesh: buildModel('missile') })); } audio.sfx('shoot_missile', { pitch: 0.7 }); if (W.hooks.bossChase) W.hooks.bossChase(e); } }
    else steer(e, Math.cos(oa) * R, Math.sin(oa) * R, def.speed * (e.phase === 3 ? 1.6 : 1), dt);
    face(e, toT + Math.PI / 2, 0.22, dt); e.body.setRotation(e.rot, true);
    if (e.phase >= 2) {
      e.salvoT -= dt; e.lienT -= dt; e.tractorT -= dt;
      if (e.salvoT <= 0) { e.salvoT = e.phase === 3 ? 4.0 : 5.2; const n = e.phase === 3 ? 7 : 5; for (let i = 0; i < n; i++) { const a = e.rot + Math.PI / 2 * (i % 2 ? 1 : -1) + rnd(-0.5, 0.5); W.missiles.push(W._add({ type: 'missile', kind: 'missile', x: e.x + rnd(-5, 5), y: e.y + rnd(-3, 3), vx: Math.cos(a) * 14, vy: Math.sin(a) * 14, rot: a, r: 0.35, team: TEAM.ENEMY, owner: e, dmg: 14, blastR: 3.4, speed: 21, turn: 2.1, life: 5.5, delay: 0.3 + i * 0.12, target: null, col: COL.magenta, mesh: buildModel('missile') })); } audio.sfx('shoot_missile', { pitch: 0.7 }); }
      if (e.lienT <= 0) { e.lienT = e.phase === 3 ? 8 : 11; for (let i = 0; i < 3; i++) W.spawnEnemy('lien', e.x + rnd(-6, 6), e.y + rnd(-4, 4), { quiet: true }); audio.sfx('warp', { vol: 0.4 }); }
      // repossession beam: drags the player in unless they break line of sight or kick out
      if (e.tractor) {
        const p = e.tractor; e.tractor.t -= dt; const pl = p.p;
        if (p.t <= 0 || pl.dead || !pl.body || pl.down || pl.kicking > 0 || !W.los(e.x, e.y, pl.x, pl.y) && Math.hypot(pl.x - e.x, pl.y - e.y) > e.r + 3) { e.tractor = null; e.tractorT = e.phase === 3 ? 9 : 13; if (pl.kicking > 0 && W.hooks.tractorBroken) W.hooks.tractorBroken(); }
        else { const dx = e.x - pl.x, dy = e.y - pl.y, dd = Math.hypot(dx, dy) || 1; if (dd > e.r + 5) pl.body.applyImpulse({ x: (dx / dd) * 26 * pl.mass * dt, y: (dy / dd) * 26 * pl.mass * dt }, true); pl.latched = 1; }
      } else if (e.tractorT <= 0 && tg.type === 'player' && d < 50 && W.los(e.x, e.y, tg.x, tg.y)) { e.tractor = { p: tg, t: 3.2 }; audio.sfx('sniper_charge', { pitch: 0.5 }); if (W.hooks.tractor) W.hooks.tractor(); }
    }
    if (e.phase === 3) { e.ringT -= dt; if (e.ringT <= 0) { e.ringT = 2.6; const n = 26, o = rnd(TAU), gap = (Math.random() * n) | 0; for (let i = 0; i < n; i++) { if ((i + gap) % n < 4) continue; eshoot(W, e, o + (i / n) * TAU, 15, 9, { size: 1.3, quiet: true, off: e.r * 0.8, life: 5 }); } audio.sfx('shoot_scatter', { vol: 0.6, pitch: 0.5 }); fx.ring(e.x, e.y, 20, COL.magenta, 0.4, 0.05, 0.6); } }
  },
  echo(e, dt, W, tg, d, toT) {
    const def = e.def, ph = e.phase;
    if (e.stun > 0 && e.stun < 100) { e.body.setLinvel({ x: e.vx * 0.94, y: e.vy * 0.94 }, true); return; }
    if (ph === 1 && e.hp < e.maxHp * 0.66) { e.phase = 2; audio.sfx('boss_phase'); if (W.hooks.bossPhase) W.hooks.bossPhase(e, 2); }
    if (ph === 2 && e.hp < e.maxHp * 0.33) { e.phase = 3; audio.sfx('boss_phase'); if (W.hooks.bossPhase) W.hooks.bossPhase(e, 3); }
    const fast = ph === 3 ? 1.25 : 1;
    // shield regen (Mirrorfield)
    e.sT -= dt; if (e.sT <= 0 && e.shield < e.shieldMax) e.shield = Math.min(e.shieldMax, e.shield + (W.diff.hp < 0.8 ? 10 : 30) * dt);
    e.dashCd -= dt; e.novaCd -= dt; e.misT -= dt; e.slingT -= dt; e.strafeT -= dt;
    if (e.dashT > 0) { e.dashT -= dt; e.body.setLinvel({ x: e.dvx, y: e.dvy }, true); fx.p(e.x, e.y, { life: 0.3, s0: e.r * 2.4, s1: e.r, col: COL.violet, a: 0.4, drag: 0, z: 0.1 }); return; }
    // dodge incoming fire with a kick — the same move you use
    if (e.dashCd <= 0 && e.thinkT > 0.1) {
      const B = W.B; let threat = false;
      for (let i = 0; i < B.n; i++) { if (B.team[i] !== TEAM.PLAYER) continue; const rx = e.x - B.x[i], ry = e.y - B.y[i], dd = rx * rx + ry * ry; if (dd > 80) continue; const sp = Math.hypot(B.vx[i], B.vy[i]) || 1; const pr = (rx * B.vx[i] + ry * B.vy[i]) / sp; if (pr > 0 && Math.abs(rx * B.vy[i] - ry * B.vx[i]) / sp < e.r + 0.8) { threat = true; break; } }
      // it also reads a charging rail or a locked beam: the same tell you'd watch for
      if (!threat && tg.type === 'player' && (tg.charge > 0.5 || tg._beamOn) && Math.abs(angDiff(Math.atan2(e.y - tg.y, e.x - tg.x), tg.aim)) < 0.14) threat = true;
      if (threat && Math.random() < (ph === 3 ? 0.85 : 0.55)) { const s = Math.random() < 0.5 ? 1 : -1; const a = toT + s * Math.PI / 2 + rnd(-0.3, 0.3); e.dvx = Math.cos(a) * 50; e.dvy = Math.sin(a) * 50; e.dashT = 0.16; e.dashCd = (ph === 3 ? 1.0 : 1.7); audio.sfx('dash', { vol: 0.5, pitch: 0.8 }); fx.ring(e.x, e.y, 2.5, COL.violet, 0.25, 0.1); return; }
    }
    // nova when crowded
    if (e.novaT > 0) { e.novaT -= dt; steer(e, e.x, e.y, 0, dt, 2); if (e.novaT <= 0) { fx.nova(e.x, e.y, 10, COL.violet, 1.3); audio.sfx('vent', { pitch: 0.8 }); for (const p of W.players) { if (!p || p.down) continue; const dd = distTo(e, p); if (dd < 10 + p.r) { W.damage(p, 30 * clamp(1.2 - dd / 12, 0.4, 1), { src: e, ang: Math.atan2(e.y - p.y, e.x - p.x) }); p.body.applyImpulse({ x: ((p.x - e.x) / dd) * 30 * p.mass, y: ((p.y - e.y) / dd) * 30 * p.mass }, true); } } W.blast(e.x, e.y, 10, 0, TEAM.ENEMY, { push: 20, src: e }); } return; }
    if (d < 7.5 && e.novaCd <= 0) { e.novaT = 0.55; e.novaCd = 5.5 / fast; audio.sfx('sniper_charge', { pitch: 1.4, vol: 0.6 }); return; }
    // sling a rock with the Ouroboros cable
    if (e.cable) {
      const r = e.cable.target; e.cable.t -= dt; steer(e, tg.x - Math.cos(toT + e.strafe) * 18, tg.y - Math.sin(toT + e.strafe) * 18, def.speed, dt); face(e, toT, 12, dt);
      if (r.dead) { e.cable = null; } else { r.hostile = 0.3; r.hostileDmg = 0; if (e.cable.t <= 0) { W.world.removeImpulseJoint(e.cable.joint, true); e.cable = null; const a = lead(r, tg, 44, 0.9); r.body.setLinvel({ x: Math.cos(a) * 44, y: Math.sin(a) * 44 }, true); r.hostile = 3.5; r.hostileDmg = 24; audio.sfx('tether_release', { pitch: 0.7 }); } }
      return;
    }
    if (e.slingT <= 0) { e.slingT = 7 / fast; let best = null, bd = 26; for (const r of W.rocks) { if (r.r < 0.9 || r.r > 3.2 || r.tetheredBy || r.hostile > 0) continue; const dd = distTo(e, r); if (dd < bd) { bd = dd; best = r; } } if (best) { e.cable = { target: best, t: 0.8, joint: W.world.createImpulseJoint(RAPIER.JointData.rope(Math.max(bd, 4), { x: 0, y: 0 }, { x: 0, y: 0 }), e.body, best.body, true) }; audio.sfx('tether_fire', { pitch: 0.7 }); audio.sfx('tether_latch', { pitch: 0.7 }); } }
    // strafe at mid range
    if (e.strafeT <= 0) { e.strafeT = rnd(1.2, 2.8); e.strafe = (Math.random() < 0.5 ? 1 : -1) * rnd(0.5, 0.9); }
    const R = ph === 3 ? 13 : 17, a = Math.atan2(e.y - tg.y, e.x - tg.x) + e.strafe * 0.6;
    steer(e, tg.x + Math.cos(a) * R, tg.y + Math.sin(a) * R, def.speed * fast, dt);
    const la = lead(e, tg, 60, 0.85); face(e, la, 14, dt); e.roll += (-e.strafe * 0.5 - e.roll) * dt * 4;
    // Echo fires what you fire: the same family of primary you launched with
    e.burstT -= dt;
    const mir = e.mirror || (e.mirror = (() => { const pw = W.players[0] && W.players[0].st.primary; return !pw ? 'bullet' : pw.kind === 'rail' || pw.kind === 'beam' ? 'lance' : pw.id === 'scatter' ? 'scatter' : 'bullet'; })());
    if (mir === 'lance') {
      // telegraphed lance: a line that locks, then a hitscan bolt — break line of sight or kick
      if (e.lanceT > 0) { e.lanceT -= dt; if (e.lanceT > 0.22) e.lanceA = lead(e, tg, 200, 1); if (e.lanceT <= 0) { const dx = Math.cos(e.lanceA), dy = Math.sin(e.lanceA); const hit = W.raycast(e.x + dx * (e.r + 0.3), e.y + dy * (e.r + 0.3), dx, dy, 80, (o) => o !== e && (o.type === 'rock' || (o.type === 'player' && !o.down && o.iframes <= 0) || (o.type === 'prop' && o.fixed))); const t = hit ? hit.t : 80, ex = e.x + dx * (t + e.r), ey = e.y + dy * (t + e.r); W.beams.push({ x1: e.x, y1: e.y, x2: ex, y2: ey, w: 1.0, col: COL.white, life: 0.2, max: 0.2 }, { x1: e.x, y1: e.y, x2: ex, y2: ey, w: 2.4, col: COL.violet, life: 0.38, max: 0.38 }); fx.hit(ex, ey, e.lanceA + Math.PI, COL.violet, true); audio.sfx('sniper_fire', { vol: 0.7, pitch: 0.8 }); if (hit && hit.e.type === 'player') W.damage(hit.e, 22, { src: e, ang: e.lanceA + Math.PI }); e.burstT = ph === 3 ? 1.0 : 1.7; } }
      else if (e.burstT <= 0 && d < 60 && W.los(e.x, e.y, tg.x, tg.y)) { e.lanceT = ph === 3 ? 0.55 : 0.75; e.lanceA = toT; audio.sfx('sniper_charge', { vol: 0.4, pitch: 1.5 }); }
    } else if (mir === 'scatter') {
      if (e.burstT <= 0 && d < 30 && W.los(e.x, e.y, tg.x, tg.y)) { e.burstT = (ph === 3 ? 0.85 : 1.25); for (let i = -3; i <= 3; i++) eshoot(W, e, e.rot + i * 0.11 + rnd(-0.03, 0.03), 36 + Math.abs(i) * 2, 5, { quiet: i !== 0, size: 1.05, life: 1.1 }); audio.sfx('shoot_scatter', { vol: 0.5, pitch: 1.2 }); }
    } else {
    if (e.burstN > 0) { if (e.burstT <= 0) { e.burstT = 0.115 / fast; e.burstN--; for (let i = -1; i <= 1; i++) eshoot(W, e, e.rot + i * 0.16 + rnd(-0.03, 0.03), 42, 5.5, { quiet: i !== 0, size: 1.1, pitch: 1.3 }); } }
    else if (e.burstT <= 0 && d < 40 && W.los(e.x, e.y, tg.x, tg.y)) { e.burstN = ph === 3 ? 9 : 6; e.burstT = 0; e._rest = true; }
    else if (e._rest) { e._rest = false; e.burstT = ph === 3 ? 0.8 : 1.3; }
    }
    if (e.misT <= 0 && ph >= 2) { e.misT = 8 / fast; for (let i = 0; i < 6; i++) { const ma = e.rot + (i % 2 ? 1 : -1) * (0.6 + i * 0.15); W.missiles.push(W._add({ type: 'missile', kind: 'missile', x: e.x, y: e.y, vx: Math.cos(ma) * 18, vy: Math.sin(ma) * 18, rot: ma, r: 0.3, team: TEAM.ENEMY, owner: e, dmg: 12, blastR: 3, speed: 25, turn: 2.6, life: 4.5, delay: 0.15 + i * 0.05, target: null, col: COL.violet, mesh: buildModel('missile') })); } audio.sfx('shoot_missile', { pitch: 1.2 }); }
  },
};

function attachedAI(e, dt, W) {
  const p = e.parent; if (!p || p.dead) { W.killEnemy(e, {}); return; }
  const c = Math.cos(p.rot), s = Math.sin(p.rot);
  const x = p.x + e.off.x * c - e.off.y * s, y = p.y + e.off.x * s + e.off.y * c;
  e.body.setTranslation({ x, y }, true); e.body.setLinvel({ x: p.vx, y: p.vy }, true);
  e.z = 1.2;
  if (e.stun > 0) { e.stun -= dt; return; }
  if (e.kind === 'turret') {
    const tg = e.target; if (!tg) return; const d = distTo(e, tg);
    face(e, lead(e, tg, 34, 0.8), 3.2, dt);
    const fast = p.phase === 3 ? 0.6 : 1;
    if (e.burst > 0) { e.burstT -= dt; if (e.burstT <= 0) { e.burst--; e.burstT = 0.16; eshoot(W, e, e.rot + rnd(-0.05, 0.05), 31, 6.5, { off: 1.2 }); } }
    else if (e.fireT <= 0 && d < 42 && Math.abs(angDiff(Math.atan2(tg.y - e.y, tg.x - e.x), e.rot)) < 0.5) { e.burst = 3; e.burstT = 0; e.fireT = rnd(2.2, 3.2) * fast; }
  } else e.rot += dt;
}

/** Returns the damage that actually lands (armour, immunity, dodge). */
export function enemyDamageFilter(e, amount, info, W) {
  const k = e.kind;
  if (k === 'frigate' && e.immune) { if (!info.beam || Math.random() < 0.1) { fx.shieldHit(e.x, e.y, e.r * 1.25, info.ang ?? 0, COL.magenta); audio.sfx('hit_shield', { vol: 0.3 }); } if (W.hooks.immuneHit) W.hooks.immuneHit(e); return 0; }
  // Notary link: while the beam holds, gunfire barely scratches the linked ship. Kill the Notary, drag it away, vent, or slam.
  if (e.linkT > 0 && e.linkBy && !e.linkBy.dead && !info.slam && !info.vent && !info.sling) {
    fx.shieldHit(e.x, e.y, e.r, info.ang ?? 0, COL.magenta);
    if (W.pop && W.time - (W._linkPop || 0) > 2.6) { W._linkPop = W.time; W.pop(e.x, e.y + 1.5, 'LINKED — KILL THE NOTARY'); audio.sfx('hit_shield', { vol: 0.4 }); }
    if (W.hooks.linkHit) W.hooks.linkHit(e);
    return amount * 0.12;
  }
  if (k === 'echo') { if (e.dashT > 0) return 0; e.sT = 4; }
  if (k === 'matriarch' && e.stun > 0 && !info.slam) return amount * 2; // stunned: the armour is open
  if (k === 'matriarch' && !info.slam && e.stun <= 0 && info.ang !== undefined) {
    const front = Math.abs(angDiff(info.ang, e.rot)) < 1.75;
    if (front && !info.vent) { if (Math.random() < 0.4) fx.sparks(e.x + Math.cos(info.ang) * e.r, e.y + Math.sin(info.ang) * e.r, 2, COL.white, 14, info.ang, 0.5); if (W.hooks.armorHit) W.hooks.armorHit(e); if (W.pop && W.time - (W._armPop || 0) > 3) { W._armPop = W.time; W.pop(e.x + Math.cos(info.ang) * e.r, e.y + Math.sin(info.ang) * e.r, 'ARMOURED'); audio.sfx('hit_rock', { vol: 0.5, pitch: 1.6 }); } return 0; }
    return amount * 1.5;
  }
  if (e.def.attached && e.parent && e.kind === 'turret' && e.parent.immune) return amount * 0.6;
  return amount;
}
ENEMIES.matriarch.onSlam = (e, dmg, W) => { if (dmg > 12) { e.stun = 5.5; e.state = 'idle'; e.hp -= e.maxHp * 0.07; if (W.pop) W.pop(e.x, e.y + 6, 'ARMOUR CRACKED  −7%', 'big'); fx.ring(e.x, e.y, 12, COL.white, 0.5, 0.08); audio.sfx('boss_phase', { vol: 0.6, pitch: 1.4 }); if (W.hooks.bossStunned) W.hooks.bossStunned(e); } };

// even Echo staggers when you put a rock through it: shield gone, a beat of helplessness
ENEMIES.echo.onSlam = (e, dmg, W) => { if (dmg > 14) { e.stun = 1.7; e.shield = 0; e.sT = 5; if (e.cable) { W.world.removeImpulseJoint(e.cable.joint, true); e.cable = null; } fx.ring(e.x, e.y, 7, COL.white, 0.4, 0.1); audio.sfx('boss_phase', { vol: 0.5, pitch: 1.6 }); if (W.pop) W.pop(e.x, e.y + 3, 'STAGGERED', 'big'); } };
export function enemyDeath(e, info, W) {
  const k = e.kind;
  if (k === 'mite' && (e.state === 'wind' || e.state === 'dive')) W._divers = Math.max(0, (W._divers || 1) - 1);
  if (k === 'lien') {
    // goes off whether it reached you or you shot it: pop it among its friends
    const x = e.x, y = e.y, sling = info.sling || e.boomSling;
    setTimeout(() => {}, 0);
    W.query(x, y, 5.2, (o) => { if (o === e || o.dead) return; const dd = Math.hypot(o.x - x, o.y - y), kf = clamp(1.2 - dd / 5.2, 0.3, 1); if (o.type === 'player') W.damage(o, 22 * kf, { src: e, ang: Math.atan2(y - o.y, x - o.x) }); else if (o.type === 'enemy') { W._later.push(() => W.damage(o, 45 * kf, { src: e.thrownBy || info.src, sling, ang: Math.atan2(y - o.y, x - o.x) })); } else if (o.type === 'prop' && o.hp !== Infinity) W.damage(o, 11, { team: TEAM.ENEMY }); });
    if (sling) W.say('lien_returned', 0.8);
  }
  if (k === 'shieldgen') { gfx.addShake(0.6); gfx.chroma(0.6); }
  if (e.def.boss) { W.slowT = 2.2; gfx.flash(0xffffff, 0.8); for (let i = 0; i < 6; i++) setTimeout(() => { fx.explosion(e.x + rnd(-e.r, e.r), e.y + rnd(-e.r, e.r), 3 + Math.random() * 3, i % 2 ? COL.fire : COL.white); }, i * 180); W.B.n = 0; for (const o of W.enemies) if (o !== e && !o.def.boss) W._later.push(() => W.killEnemy(o, {})); }
}

export function enemyDraw(e, A, alpha, T, W) {
  const x = e.px + (e.x - e.px) * alpha, y = e.py + (e.y - e.py) * alpha, k = e.kind;
  if (e.shield > 0.5) A.add(x, y, 0.6, (e.r + 0.7) * 2, ...COL.magenta, 0.25 + 0.35 * Math.min(1, e.shield / 34), 0, 1, SHAPE.RING, 0.07);
  if (e.linkT > 0) { A.add(x, y, 0.6, (e.r + 1.0) * 2, ...COL.magenta, 0.85, T * 2, 1, SHAPE.RING, 0.12); A.add(x, y, 0.6, (e.r + 1.0) * 2.5, 3.5, 3.5, 3.5, 0.25 + 0.2 * Math.sin(T * 12), 0, 1, SHAPE.RING, 0.04); }
  if (!e.def.boss && e.hp < e.maxHp && e.hurtT > 0) { const w = e.r * 2.2, f = clamp(e.hp / e.maxHp, 0, 1); A.line(x - w / 2, y + e.r + 0.9, x - w / 2 + w * f, y + e.r + 0.9, 0.7, 0.16, 3, 0.6, 0.4, 0.9); }
  if (e.tetheredBy || e.thrownT > 0) A.add(x, y, 0.6, e.r * 2.6, ...COL.teal, 0.4, 0, 1, SHAPE.RING, 0.05);
  if (k === 'mite') { if (e.state === 'wind') A.add(x, y, 0.7, 1.6 + e.st * 4, ...COL.red, 0.9); }
  else if (k === 'lien') { if (Math.floor(e.beep * 4) % 2 === 0) A.add(x, y, 0.8, 1.5, ...COL.red, 0.9); }
  else if (k === 'welder' && e.latch) A.add(x, y, 0.8, 1.2 + Math.random(), ...COL.green, 1, T * 9, 1, SHAPE.FLARE, 0);
  else if (k === 'hauler' || k === 'echo') { if (e.cable && e.cable.target && !e.cable.target.dead) { const r = e.cable.target, c = k === 'echo' ? COL.violet : COL.green; A.line(x, y, r.x, r.y, 0.3, 0.2, c[0], c[1], c[2], 0.9); } }
  if (k === 'notary') { A.add(x, y, 0.4, 4.2, ...COL.magenta, 0.25 + 0.1 * Math.sin(T * 5), T, 1, SHAPE.RING, 0.04); if (e.links && !(e.held > 0) && !(e.stun > 0)) for (const o of e.links) if (!o.dead) { A.line(x, y, o.x, o.y, 0.3, 0.14 + 0.05 * Math.sin(T * 20), ...COL.magenta, 0.7); } }
  else if (k === 'auditor' && e.state === 'aim') {
    const lock = e.st >= 1.05, c = lock ? COL.white : COL.red, dx = Math.cos(e.rot), dy = Math.sin(e.rot);
    const hit = W.raycast(e.x, e.y, dx, dy, 90, (o) => o !== e && (o.type === 'rock' || (o.type === 'prop' && o.fixed)));
    const t = hit ? hit.t : 90;
    A.line(x, y, x + dx * t, y + dy * t, 0.3, lock ? 0.22 : 0.08 + e.st * 0.06, c[0], c[1], c[2], lock ? 1 : 0.35 + e.st * 0.3);
    A.add(x + dx * e.r, y + dy * e.r, 0.8, 0.6 + e.st * 1.2, ...COL.red, 1, T * 5, 1, SHAPE.FLARE, 0);
  } else if (k === 'matriarch') {
    const wk = e.mesh.userData.weak, c = Math.cos(e.rot), s = Math.sin(e.rot); const wx = wk ? x + wk.x * c - wk.y * s : x - c * e.r * 0.8, wy = wk ? y + wk.x * s + wk.y * c : y - s * e.r * 0.8;
    A.add(wx, wy, 1.5, 3.2 + Math.sin(T * 6) * 0.6, ...COL.green, 0.6);
    if (e.stun > 0) { for (let i = 0; i < 3; i++) A.add(x + Math.cos(T * 4 + i * 2.1) * e.r, y + Math.sin(T * 4 + i * 2.1) * e.r, 1.5, 0.9, ...COL.white, 1, T, 1, SHAPE.FLARE, 0); }
    else arc(A, x, y, e.r + 1.2, e.rot - 1.5, 3.0, 0.14, [1.2, 1.2, 1.4], 0.35);
    if (e.state === 'lungeWind') { A.line(x, y, x + c * 40, y + s * 40, 0.3, e.r * 1.6, 3.2, 0.3, 0.3, 0.12 + e.st * 0.25); }
  } else if (k === 'frigate') {
    if (e.immune) { A.add(x, y, 1.6, e.r * 2.7, ...COL.magenta, 0.28 + 0.08 * Math.sin(T * 3), 0, 1, SHAPE.RING, 0.03); for (const p of e.parts) if (!p.dead && p.kind === 'shieldgen') A.line(p.x, p.y, x, y, 1.4, 0.3, ...COL.magenta, 0.5 + 0.3 * Math.sin(T * 14)); }
    if (e.tractor) { const p = e.tractor.p; for (let i = 0; i < 3; i++) A.line(x, y, p.x + Math.sin(T * 9 + i) * 0.6, p.y + Math.cos(T * 7 + i) * 0.6, 0.8, 0.5, ...COL.amber, 0.45); A.add(p.x, p.y, 0.8, 4, ...COL.amber, 0.6, -T * 3, 1, SHAPE.RING, 0.08); }
  } else if (k === 'shieldgen') A.add(x, y, 1.8, 2.6 + Math.sin(T * 8) * 0.4, ...COL.magenta, 0.8);
  else if (k === 'echo') {
    if (e.novaT > 0) A.add(x, y, 0.6, 20 * (e.novaT / 0.55) + 2, ...COL.violet, 0.9, 0, 1, SHAPE.RING, 0.06);
    if (e.lanceT > 0) { const lock = e.lanceT <= 0.22, c = lock ? COL.white : COL.violet; A.line(x, y, x + Math.cos(e.lanceA) * 80, y + Math.sin(e.lanceA) * 80, 0.3, lock ? 0.24 : 0.1, c[0], c[1], c[2], lock ? 1 : 0.55); }
    A.add(x - Math.cos(e.rot) * 1.2, y - Math.sin(e.rot) * 1.2, 0.2, 1.6, ...COL.violet, 0.7);
  }
}
