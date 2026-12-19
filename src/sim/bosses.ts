// Boss brains: the Captain, the Matron, Old Glim, the Undertow.
import { Ent, K, AS, TEAM, PS } from './ent';
import type { World } from './world';
import { TAU, turnToward } from './util';
import { ENEMIES, fighter, mkAtk as A, setSt, jellyBurst, type EnemyDef } from './enemies';
import { spawnProj, spawnArea } from './objs';

const lvlMul = (e: Ent) => 1 + (e.ai!.lvl - 1) * 0.13;
function tele(w: World, src: Ent, x: number, y: number, r: number, t: number, dmg: number, extra: any = {}) { const a = spawnArea(w, 'tele', x, y, r, t, src); a.data = { dmg, ...extra }; w.emit({ t: 'telegraph', x, y, a: r, b: t, c: 0 }); return a; }
function wake(w: World, e: Ent, name: string, sub: string) { w.emit({ t: 'boss', s: name, s2: sub, id: e.id }); w.sfx('roar', e.x, e.y); w.emit({ t: 'shake', a: 0.8 }); e.ai!.alert = 1; w.story.beat(e, 1.8); if (e.data?.ck) w.emit({ t: 'bossmsg', s: 'It still carries the wounds you gave it.' }); }

// ---------------------------------------------------------------- the Captain
function brainCaptain(w: World, e: Ent, dt: number) {
  const ai = e.ai!, def = ENEMIES.captain; const d = e.data; if (d.phase === undefined) Object.assign(d, { phase: 1 + (d.ck ?? 0), woke: false, sum: 0 });
  if (!d.woke) { e.anim = 'idle'; e.animT += dt; e.frame = -1; const p = w.nearestPlayer(e.x, e.y, 9); if (p || e.hp < e.maxHp) { d.woke = true; ai.tgt = p ? p.id : 0; setSt(e, AS.Chase); ai.stT = -1.2; wake(w, e, 'THE CAPTAIN', 'of the Marigold'); w.emit({ t: 'bark', id: e.id, s: '...steering... for it...', x: e.x, y: e.y }); } return; }
  // last third: the deck lamps come down around her, and the oil burns where it lands (it burns the Bloom too)
  if (d.woke && d.phase >= 3 && e.alive) { d.fireCd = (d.fireCd ?? 1.5) - dt; if (d.fireCd <= 0) { d.fireCd = 5.5; const ps = w.players.filter((q) => q.alive && q.pl!.ps !== PS.Down); if (ps.length) { const p = w.rng.pick(ps); tele(w, e, p.x + p.vx * 0.4, p.y + p.vy * 0.4, 1.5, 1.15, 9 * lvlMul(e), { then: (w2: World, a: Ent) => { const fa = spawnArea(w2, 'fire', a.x, a.y, 1.35, 7, e); fa.dmg = 5 * lvlMul(e); w2.sfx('fire_whoosh', a.x, a.y); w2.emit({ t: 'burst', x: a.x, y: a.y, s: 'fire' }); } }); w.sfx('break_wood', e.x, e.y, 0.5); } } }
  // "Hard over": she lowers the blade and runs the length of the deck. Step aside and she buries it in the timbers.
  if (d.dashCd === undefined) { d.dashCd = 6; d.dash = 0; }
  d.dashCd -= dt;
  if (d.dash === 1) { d.dashT -= dt; e.anim = 'hv'; e.frame = 0; e.vx = e.vy = 0; e.face = Math.atan2(d.dy, d.dx); if (d.dashT <= 0) { d.dash = 2; d.dashT = 0.5; d.hit = []; w.sfx('swing_heavy', e.x, e.y); } return; }
  if (d.dash === 2) {
    d.dashT -= dt; const sp = 21; const bx = e.x, by = e.y; w.move(e, d.dx * sp * dt, d.dy * sp * dt); const moved = Math.hypot(e.x - bx, e.y - by);
    e.anim = 'a3'; e.frame = 2; if (w.tick % 2 === 0) w.emit({ t: 'dust', x: e.x, y: e.y, a: 3 });
    for (const p of w.near(e.x, e.y, 1.25)) if ((p.k === K.Player || p.k === K.Pet) && p.alive && !d.hit.includes(p.id)) { d.hit.push(p.id); w.damage(e, p, { dmg: 33 * lvlMul(e), kb: 10, dx: d.dx, dy: d.dy, heavy: true, kind: 'melee' }); }
    if (moved < sp * dt * 0.35) { d.dash = 0; e.stagT = 2.4; e.poise = 0; setSt(e, AS.Stagger); w.emit({ t: 'shake', a: 0.7 }); w.emit({ t: 'slam', x: e.x, y: e.y, a: 1.6 }); w.sfx('break_wood', e.x, e.y); w.sfx('stagger', e.x, e.y); w.emit({ t: 'bossmsg', s: 'Her blade is stuck fast — strike!' }); return; }
    if (d.dashT <= 0) { d.dash = 0; ai.atk = 2; setSt(e, AS.Recover); }
    return;
  }
  { const t = w.get(ai.tgt); if (t && t.alive && d.dashCd <= 0 && (ai.st === AS.Chase || ai.st === AS.Circle)) { const dx = t.x - e.x, dy = t.y - e.y; const dl = Math.hypot(dx, dy); if (dl > 3 && dl < 12) { d.dash = 1; d.dashT = 0.9; d.dashCd = d.phase >= 3 ? 4.2 : d.phase === 2 ? 6.5 : 9; d.dx = dx / dl; d.dy = dy / dl; for (let i = 1; i <= 9; i++) { const tx = e.x + d.dx * i * 1.15, ty = e.y + d.dy * i * 1.15; if (!w.zone.free(tx, ty, 0.3)) break; w.emit({ t: 'telegraph', x: tx, y: ty, a: 0.75, b: 0.9 + i * 0.04, c: 0 }); } w.emit({ t: 'tell', x: e.x, y: e.y, z: 1.8, id: e.id, a: 0.9, s: 'heavy' }); w.sfx('charge', e.x, e.y); return; } } }
  fighter(w, e, dt, def, {
    superArmor: true,
    pickAtk: (w2, e2, reach) => (reach > 3.2 ? (w2.rng.chance(0.6) ? 2 : 1) : w2.rng.chance(d.phase >= 2 ? 0.35 : 0.2) ? 2 : w2.rng.chance(0.5) ? 0 : 1),
    onStrike: (w2, e2, a) => { if (a.anim === 'hv') { const n = d.phase >= 3 ? 5 : d.phase === 2 ? 3 : 1; for (let i = 0; i < n; i++) { const an = Math.atan2(ai.dirY, ai.dirX) + (i - (n - 1) / 2) * 0.35; spawnProj(w2, e2, e2.x + Math.cos(an), e2.y + Math.sin(an), Math.cos(an), Math.sin(an), { speed: 11, dmg: 16 * lvlMul(e2), kb: 4, pierce: 3, model: 'ghostslash', range: 11 }); } w2.sfx('swing_heavy', e2.x, e2.y); } },
  });
}
// ---------------------------------------------------------------- the Matron
function brainMatron(w: World, e: Ent, dt: number) {
  const ai = e.ai!, def = ENEMIES.matron; const d = e.data; if (d.castCd === undefined) Object.assign(d, { cast: 0, castCd: 9, adds: 0 });
  if (ai.st === AS.Hidden) { e.sink = 1.6; e.anim = 'idle'; e.frame = 0; if ((w.tick + e.id) % 40 === 0) w.emit({ t: 'ripple', x: e.x + w.rng.range(-2, 2), y: e.y + w.rng.range(-2, 2) }); const hearts = (w.flags.heart0 ? 1 : 0) + (w.flags.heart1 ? 1 : 0) + (w.flags.heart2 ? 1 : 0); const p = hearts >= 3 ? w.nearestPlayer(e.x, e.y, 30) : null; if (p) { ai.tgt = p.id; setSt(e, AS.Chase); ai.stT = -1.4; wake(w, e, 'THE MATRON', 'mother of eels'); w.emit({ t: 'burst', x: e.x, y: e.y, s: 'water' }); } return; }
  if (e.sink > 0) { e.sink = Math.max(0, e.sink - dt * 2); }
  d.castCd -= dt;
  if (d.cast > 0) { // charging the water: get to dry ground
    d.cast -= dt; e.anim = 'cast'; e.frame = d.cast > 1.6 ? 0 : d.cast > 1.3 ? 1 : 2 + (Math.floor(d.cast * 8) % 3); e.vx = e.vy = 0;
    if (d.cast <= 0) {
      w.emit({ t: 'poolflash', x: e.x, y: e.y }); w.sfx('zap', e.x, e.y, 1.2); w.emit({ t: 'shake', a: 0.7 });
      for (const p of w.players) if (p.alive && w.depthAt(p.x, p.y) > 0.03 && p.invuln <= 0) w.damage(e, p, { dmg: 38 * lvlMul(e), kind: 'shock', shock: 1, unblockable: true, heavy: true });
      for (const o of w.ents) if (o.k === K.Pet && o.alive && w.depthAt(o.x, o.y) > 0.03) w.damage(e, o, { dmg: 30, kind: 'shock' });
      e.stagT = 0; setSt(e, AS.Recover); ai.atk = 0; ai.stT = -0.8;
    }
    return;
  }
  if (d.castCd <= 0 && (ai.st === AS.Chase || ai.st === AS.Circle) && e.hp < e.maxHp * 0.85) { d.castCd = e.hp < e.maxHp * 0.4 ? 9 : 13; d.cast = 2.4; w.emit({ t: 'poolwarn', x: e.x, y: e.y, a: 2.4 }); w.sfx('charge', e.x, e.y); w.emit({ t: 'bossmsg', s: 'The water hums — get to dry rock!' }); return; }
  if (e.hp < e.maxHp * 0.45 && (ai.st === AS.Chase || ai.st === AS.Circle)) { d.lashCd = (d.lashCd ?? 3) - dt; const t = w.get(ai.tgt); if (d.lashCd <= 0 && t && t.alive) { d.lashCd = 7.5; const dx = t.x - e.x, dy = t.y - e.y, l = Math.hypot(dx, dy) || 1; w.sfx('eel_hiss', e.x, e.y); w.emit({ t: 'bossmsg', s: 'She lashes the water — step out of the line!' }); for (let i = 1; i <= 6; i++) { const x = e.x + dx / l * i * 1.7, y = e.y + dy / l * i * 1.7; w.story.after(i * 0.16, () => { if (e.alive) tele(w, e, x, y, 1.05, 0.75, 20 * lvlMul(e)); }); } } }
  const want = e.hp < e.maxHp * 0.33 ? 2 : e.hp < e.maxHp * 0.66 ? 1 : 0;
  if (d.adds < want) { d.adds++; for (let i = 0; i < 2; i++) { const an = w.rng.range(0, TAU); const x = e.x + Math.cos(an) * 5, y = e.y + Math.sin(an) * 5; const s = w.spawnEnemy('eel', x, y, { lvl: Math.max(1, ai.lvl - 1), tag: 'add' }); s.ai!.st = AS.Chase; s.ai!.alert = 1; s.ai!.tgt = ai.tgt; } w.sfx('eel_hiss', e.x, e.y); }
  fighter(w, e, dt, def, { superArmor: true, pickAtk: (w2, e2, reach) => (reach < 2.2 ? 1 : 0) });
}
// ---------------------------------------------------------------- Old Glim (cave)
function brainGlim(w: World, e: Ent, dt: number) {
  const ai = e.ai!, def = ENEMIES.oldglim; const d = e.data; if (d.hides === undefined) Object.assign(d, { hittableHidden: true, woke: false, hides: 0, hpAtHide: 1e9 });
  if (ai.st === AS.Hidden) {
    e.anim = 'hide'; e.animT += dt; e.frame = -1;
    if (d.hpAtHide > e.maxHp) d.hpAtHide = e.hp;
    const p = w.nearestPlayer(e.x, e.y, d.woke ? 2.2 : 4.6);
    if (e.hp < d.hpAtHide) { if (!d.woke) { d.woke = true; wake(w, e, 'OLD GLIM', 'the false light'); } e.stagT = 2.6; setSt(e, AS.Stagger); w.emit({ t: 'burst', x: e.x, y: e.y, s: 'sand' }); w.emit({ t: 'bossmsg', s: 'Found it!' }); for (const o of w.ents) if (o.def === 'jelly' && o.ai?.spawnTag === 'decoy' && o.alive) o.remove = true; return; }
    if (p) { if (!d.woke) { d.woke = true; wake(w, e, 'OLD GLIM', 'the false light'); } ai.tgt = p.id; ai.atk = 0; ai.hitIds.length = 0; e.face = Math.atan2(p.y - e.y, p.x - e.x); setSt(e, AS.Windup); w.emit({ t: 'burst', x: e.x, y: e.y, s: 'sand' }); w.emit({ t: 'tell', x: e.x, y: e.y, z: 1.6, id: e.id, a: 0.6, s: 'heavy' }); for (const o of w.ents) if (o.def === 'jelly' && o.ai?.spawnTag === 'decoy' && o.alive) jellyBurst(w, o); }
    return;
  }
  d.hpAtHide = e.hp;
  if (e.hp < e.maxHp * 0.36 && (ai.st === AS.Chase || ai.st === AS.Circle || ai.st === AS.Recover)) { d.sporeCd = (d.sporeCd ?? 2.5) - dt; if (d.sporeCd <= 0) { d.sporeCd = 6.5; w.sfx('lure_hum', e.x, e.y); for (let i = 0; i < 7; i++) { const an = i / 7 * TAU + w.time; tele(w, e, e.x + Math.cos(an) * 2.6, e.y + Math.sin(an) * 2.6, 1.1, 0.9, 18 * lvlMul(e)); } } }
  const want = e.hp < e.maxHp * 0.35 ? 2 : e.hp < e.maxHp * 0.7 ? 1 : 0;
  if (d.hides < want && (ai.st === AS.Chase || ai.st === AS.Circle)) { // lights out: three lures, one is real
    d.hides++; d.hpAtHide = e.hp; w.emit({ t: 'burst', x: e.x, y: e.y, s: 'sand' }); w.sfx('lure_hum', e.x, e.y); w.emit({ t: 'bossmsg', s: 'Three lights. One is real.' });
    const hx = ai.homeX, hy = ai.homeY; const k = w.rng.int(0, 2);
    for (let i = 0; i < 3; i++) { const an = i * TAU / 3 + w.time; const x = hx + Math.cos(an) * 4.5, y = hy + Math.sin(an) * 4.5; if (i === k) { e.x = x; e.y = y; } else { const j = w.spawnEnemy('jelly', x, y, { lvl: ai.lvl, tag: 'decoy' }); j.model = 'oldglim'; j.anim = 'hide'; j.data = { decoy: true }; j.ai!.st = AS.Special; j.lightR = 2.6; j.lightC = [1, 0.7, 0.3]; } }
    setSt(e, AS.Hidden); return;
  }
  fighter(w, e, dt, def, { superArmor: true });
}
// ---------------------------------------------------------------- the Undertow
function lampPos(w: World): [number, number] {
  const f = w.flags;
  if (f.lampAt) { const o = w.ents.find((x) => x.k === K.Obj && x.s === (f.lampAt as any)); if (o) return [o.x, o.y]; }
  const p = w.players.find((q) => q.alive && q.pl!.ps !== PS.Down) ?? w.players[0]; return p ? [p.x, p.y] : [30, 24];
}
function brainArm(w: World, e: Ent, dt: number) {
  const ai = e.ai!; ai.stT += dt; const d = e.data;
  const boss = w.get(w.bossId);
  if (!boss || !boss.alive) { e.hp = 0; e.alive = false; e.anim = 'die'; e.animT = 0; e.t = 0; setSt(e, AS.Dead); return; }
  switch (ai.st) {
    case AS.Idle: case AS.Wander: case AS.Suspect: setSt(e, AS.Special); break;
    case AS.Special: e.anim = 'rise'; e.frame = Math.min(3, Math.floor(ai.stT * 8)); if (ai.stT > 0.5) { setSt(e, AS.Chase); ai.atkCd = 0.6 + (e.id % 4) * 0.7; } break;
    case AS.Chase: {
      e.anim = 'idle'; e.animT += dt; e.frame = -1; ai.atkCd -= dt;
      const [lx, ly] = lampPos(w); e.face = turnToward(e.face, Math.atan2(ly - e.y, lx - e.x), 3 * dt);
      if (ai.atkCd <= 0 && Math.hypot(lx - e.x, ly - e.y) < 5.2) { setSt(e, AS.Windup); ai.dirX = Math.cos(e.face); ai.dirY = Math.sin(e.face); d.lamp = w.flags.lampAt ? 1 : 0; for (let i = 1; i <= 3; i++) w.emit({ t: 'telegraph', x: e.x + ai.dirX * i * 1.15, y: e.y + ai.dirY * i * 1.15, a: 0.8, b: 0.95, c: 0 }); w.emit({ t: 'tell', x: e.x, y: e.y, z: 3, id: e.id, a: 0.95, s: 'heavy' }); }
      else if (ai.atkCd <= -3) { ai.atkCd = 1; } // nothing in reach: sway
      break;
    }
    case AS.Windup: e.anim = 'atk'; e.frame = Math.min(3, Math.floor(ai.stT / 0.95 * 4)); if (ai.stT >= 0.95) { setSt(e, AS.Strike); ai.hitIds.length = 0; w.sfx('swing_heavy', e.x, e.y); } break;
    case AS.Strike: {
      e.anim = 'atk'; e.frame = 4 + Math.min(1, Math.floor(ai.stT * 12));
      if (ai.stT < 0.1) for (const t of w.near(e.x + ai.dirX * 1.9, e.y + ai.dirY * 1.9, 2.4).slice()) { if (!t.alive || ai.hitIds.includes(t.id) || (t.k !== K.Player && t.k !== K.Pet && t.k !== K.Turret)) continue; const tx = t.x - e.x, ty = t.y - e.y; const al = tx * ai.dirX + ty * ai.dirY, pp = Math.abs(tx * -ai.dirY + ty * ai.dirX); if (al < -0.2 || al > 3.9 || pp > 0.85 + t.r) continue; ai.hitIds.push(t.id); w.damage(e, t, { dmg: 26 * lvlMul(e), kb: 7, dx: ai.dirX, dy: ai.dirY, kind: 'slam', heavy: true }); }
      if (ai.stT > 0.16) { setSt(e, AS.Recover); w.emit({ t: 'slam', x: e.x + ai.dirX * 2.4, y: e.y + ai.dirY * 2.4, a: 1.2 }); w.emit({ t: 'shake', a: 0.5 }); w.sfx('explode', e.x, e.y, 0.5); }
      break;
    }
    case AS.Recover: { // lies flat: the opening. Longer if it struck at a hung lamp
      e.anim = 'atk'; e.frame = 5; const lie = d.lamp ? 3.4 : 1.6;
      if (ai.stT > lie) { e.frame = 6 + Math.min(1, Math.floor((ai.stT - lie) * 6)); if (ai.stT > lie + 0.35) { setSt(e, AS.Chase); ai.atkCd = 1.6 + w.rng.next() * 1.5; } }
      break;
    }
    case AS.Stagger: e.anim = 'hit'; e.frame = 1; e.stagT -= dt; if (e.stagT <= 0) { e.poise = e.maxPoise; setSt(e, AS.Chase); } break;
  }
}
function brainUndertow(w: World, e: Ent, dt: number) {
  const ai = e.ai!; ai.stT += dt; const d = e.data; if (d.phase === undefined) Object.assign(d, { phase: 0, immune: true, woke: false, t: 0, glob: 3, stun: 0, flood: 0 });
  e.vx = e.vy = 0;
  if (!d.woke) { e.anim = 'stun'; e.animT += dt * 0.4; e.frame = -1; const p = w.nearestPlayer(e.x, e.y, 13); if (p) { d.woke = true; wake(w, e, 'THE UNDERTOW', 'thirty years fed'); w.emit({ t: 'bossmsg', s: 'Its arms guard the maw. Cut them down, then strike. It grasps at the lamp: hang it, or carry it.' }); d.t = 2.5; d.immune = true; d.spawn = true; } return; }
  const arms = w.ents.filter((o) => o.def === 'ut_arm' && o.alive);
  d.title = d.stun > 0 ? 'THE UNDERTOW · MAW OPEN' : d.spawn ? 'THE UNDERTOW' : arms.length ? `THE UNDERTOW · ${arms.length} ARM${arms.length > 1 ? 'S' : ''} LEFT` : 'THE UNDERTOW';
  if (d.stun > 0) { // all arms down: the maw sags open
    d.stun -= dt; d.immune = false; e.anim = 'stun'; e.animT += dt; e.frame = -1; e.stagT = 0.2;
    if (d.stun <= 0 || e.hp < e.maxHp * (1 - (d.phase) / 3) - 1) { if (d.stun > 0 && d.phase < 3) w.flags.bossck_undertow = d.phase; d.stun = 0; d.immune = true; d.spawn = true; d.t = 2.2; e.anim = 'atk'; e.animT = 0; w.sfx('roar', e.x, e.y); w.emit({ t: 'shake', a: 1 }); for (const p of w.players) if (p.alive && Math.hypot(p.x - e.x, p.y - e.y) < 9) { const l = Math.hypot(p.x - e.x, p.y - e.y) || 1; p.kx += (p.x - e.x) / l * 14; p.ky += (p.y - e.y) / l * 14; } w.flags.lampAt = 0; }
    return;
  }
  d.immune = true; d.t -= dt;
  if (d.spawn) { e.anim = 'atk'; e.animT += dt; e.frame = Math.min(5, Math.floor((2.2 - d.t) * 3)); if (d.t <= 0) { d.spawn = false; d.phase = Math.min(3, d.phase + 1); const n = 2 + d.phase + (w.players.length > 2 ? 1 : 0); for (let i = 0; i < n; i++) { const an = Math.PI * (0.15 + 0.7 * (i + 0.5) / n); const r = 6.5 + (i % 2) * 2.6; const a = w.spawnEnemy('ut_arm', e.x + Math.cos(an) * r * 1.25, e.y + Math.sin(an) * r, { lvl: ai.lvl, tag: 'arm' }); a.face = Math.PI / 2; } w.sfx('wearer_moan', e.x, e.y); if (d.phase === 3) { d.flood = 1; w.emit({ t: 'bossmsg', s: 'The sea is coming back!' }); w.sfx('tide_turn'); } } return; }
  e.anim = 'idle'; e.animT += dt; e.frame = -1;
  if (arms.length === 0) { d.stun = 9; for (const o of w.ents) if (o.def === 'tendril' && o.alive && o.ai) o.ai.stT = Math.max(o.ai.stT, 8.6); /* the roots wither with the arms */ w.emit({ t: 'stagger', x: e.x, y: e.y, z: 3, id: e.id }); w.sfx('stagger', e.x, e.y); w.emit({ t: 'bossmsg', s: 'It sags — strike the maw!' }); w.emit({ t: 'shake', a: 0.6 }); return; }
  // bile globs at players
  d.glob -= dt;
  if (d.glob <= 0) { d.glob = Math.max(1.6, 4.2 - d.phase * 0.7); e.anim = 'atk'; e.animT = 0.4; for (const p of w.players) { if (!p.alive || p.pl!.ps === PS.Down) continue; const tx = p.x + p.vx * 0.5, ty = p.y + p.vy * 0.5; spawnProj(w, e, e.x, e.y + 1.5, tx - e.x, ty - e.y, { lob: true, tx, ty, flight: 1.15, dmg: 16 * lvlMul(e), model: 'spit', aoe: 1.5, pool: 'acid' }); } w.sfx('spit', e.x, e.y); if (d.phase >= 2 && w.ents.filter((o) => o.def === 'tendril' && o.alive).length < 2 + w.players.length) { const p = w.rng.pick(w.players); if (p.alive) { const t = tele(w, e, p.x, p.y, 1.3, 1.0, 14 * lvlMul(e), { then: (w2: World, a: Ent) => { const s = w2.spawnEnemy('tendril', a.x, a.y, { lvl: ai.lvl, tag: 'add' }); s.ai!.alert = 1; } }); void t; } } }
  // phase 3: rising water, soft enrage
  if (d.flood) { d.flood += dt; if (d.flood > 150 && (w.tick % 60) === 0) for (const p of w.players) if (p.alive) w.damage(e, p, { dmg: 8, kind: 'env', unblockable: true }); }
}
function brainTendril(w: World, e: Ent, dt: number) {
  const ai = e.ai!; ai.stT += dt; e.t += dt;
  if (ai.st !== AS.Special) { setSt(e, AS.Special); e.anim = 'rise'; }
  if (ai.stT < 0.35) { e.anim = 'rise'; e.frame = Math.min(3, Math.floor(ai.stT * 12)); return; }
  e.anim = 'idle'; e.animT += dt; e.frame = -1;
  if ((w.tick + e.id) % 30 === 0) for (const t of w.near(e.x, e.y, 1.1)) if (t.alive && t.k === K.Player && t.invuln <= 0) { w.damage(e, t, { dmg: 6 * lvlMul(e), kind: 'melee', kb: 0 }); t.slow = 1; }
  if (ai.stT > 9) { e.hp = 0; e.alive = false; e.anim = 'die'; e.animT = 0; e.t = 0; setSt(e, AS.Dead); }
}

// ---------------------------------------------------------------- the Ring: a human duellist who rolls, blocks and punishes
function brainDuelist(w: World, e: Ent, dt: number) {
  const ai = e.ai!, def = ENEMIES.duelist; const d = e.data; if (d.roll === undefined) { d.roll = 0; d.rollCd = 1; d.rx = 0; d.ry = 0; }
  d.rollCd -= dt;
  if (d.roll > 0) { d.roll -= dt; e.anim = 'roll'; e.frame = Math.min(4, Math.floor((0.3 - d.roll) / 0.3 * 5)); w.move(e, d.rx * 11 * dt, d.ry * 11 * dt); e.invuln = 0.05; return; }
  const t = w.get(ai.tgt);
  if (t && t.pl && d.rollCd <= 0 && ai.st !== AS.Stagger && ai.st !== AS.Strike) {
    const dx = e.x - t.x, dy = e.y - t.y; const dist = Math.hypot(dx, dy) || 1;
    const danger = (t.pl.ps === PS.Charge && dist < 3.6) || (t.pl.ps === PS.Attack && t.pl.phase === 0 && t.pl.heavyHeld && dist < 3.4) || (ai.st === AS.Recover && ai.stT > 0.25 && dist < 2.4 && w.rng.chance(0.04 + ai.lvl * 0.004));
    if (danger) { const side = w.rng.chance(0.5) ? 1 : -1; const back = t.pl.ps === PS.Charge ? 1 : 0.3; d.rx = (dx / dist) * back - (dy / dist) * side * (1 - back); d.ry = (dy / dist) * back + (dx / dist) * side * (1 - back); const l = Math.hypot(d.rx, d.ry) || 1; d.rx /= l; d.ry /= l; d.roll = 0.3; d.rollCd = 1.6 - Math.min(0.9, ai.lvl * 0.06); if (ai.st === AS.Windup || ai.st === AS.Recover) { setSt(e, AS.Chase); } w.sfx('dodge', e.x, e.y); w.emit({ t: 'dust', x: e.x, y: e.y, a: 4 }); return; }
  }
  if (d.fury && ai.atkCd > 0) ai.atkCd -= dt * 0.9;
  fighter(w, e, dt, def, { superArmor: !!d.reeve || !!d.fury, pickAtk: (w2, e2, reach) => (reach > 2.4 ? 1 : w2.rng.chance(0.25) ? 2 : w2.rng.chance(0.4) ? 1 : 0) });
  if (!w.livingPlayers().length) { /* the bout ends in story.respawnAll */ }
}
export function registerBosses() {
const B: Record<string, EnemyDef> = {
  captain: { name: 'The Captain', model: 'captain', team: TEAM.BLOOM, hp: 2050, r: 0.55, h: 2.5,
    gates: [0.66, 0.33], onGate: (w, e, n) => { const d = e.data; d.phase = n + 1; d.dashCd = 1.2; w.sfx('wearer_moan', e.x, e.y); w.emit({ t: 'bossmsg', s: n === 1 ? 'The Bloom spills out of her coat.' : 'She gives the wheel to the Bloom. The lamps come down!' }); for (let i = 0; i < 2 + (w.players.length > 1 ? 1 : 0); i++) { const an = i * 2.1 + n; const j = w.spawnEnemy('jelly', e.x + Math.cos(an) * 3, e.y + Math.sin(an) * 3, { lvl: e.ai!.lvl, tag: 'add' }); j.ai!.alert = 1; setSt(j, AS.Chase); } }, mass: 60, speed: 3.3, poise: 150, xp: 220, sight: 14, stag: 2.4, hitSfx: 'hit_metal', boss: true, tokenW: 0, ring: 3.5, walkAnim: 'run',
    atks: [A({ range: 2.1, wind: 0.5, act: 0.12, rec: 0.6, dmg: 15, width: 1.2, lunge: 1.0, cd: 0.8, anim: 'a1', kb: 5 }), A({ range: 3.2, shape: 'line', width: 0.6, wind: 0.68, act: 0.14, rec: 0.95, dmg: 21, lunge: 2.6, cd: 1.1, anim: 'a3', kb: 6, heavy: true }), A({ range: 2.2, wind: 0.95, act: 0.14, rec: 1.3, dmg: 26, width: 1.0, lunge: 0.5, cd: 1.3, anim: 'hv', heavy: true, kb: 7, sfx: 'swing_heavy' })],
    brain: brainCaptain, loot: { brass: [80, 120], mats: [['pearl', 1], ['glim', 1], ['iron', 1]], gear: 1 }, tier: 4, card: 'captain' },
  matron: { name: 'The Matron', model: 'matron', team: TEAM.WILD, hp: 2200, gates: [0.66, 0.33], onGate: (w, e) => { e.data.castCd = 0.4; }, r: 0.9, h: 2.2, mass: 80, speed: 3.0, poise: 170, xp: 260, sight: 16, stag: 2.6, hitSfx: 'hit_flesh', boss: true, aquatic: true, tokenW: 0, ring: 4,
    atks: [A({ range: 3.6, shape: 'line', width: 0.75, wind: 0.65, act: 0.16, rec: 1.25, dmg: 29, lunge: 1.8, cd: 1.0, kb: 6, heavy: true, sfx: 'eel_hiss', shock: 1 }), A({ range: 3.0, shape: 'arc', width: 3.2, wind: 0.75, act: 0.2, rec: 1.0, dmg: 25, cd: 1.2, anim: 'atk2', kb: 9, heavy: true, sfx: 'swing_heavy' })],
    brain: brainMatron, init: (w, e) => { e.ai!.st = AS.Hidden; }, loot: { brass: [90, 130], mats: [['gland', 1], ['pearl', 1], ['glim', 1]], gear: 1 }, tier: 4, card: 'matron' },
  oldglim: { name: 'Old Glim', model: 'oldglim', team: TEAM.BLOOM, hp: 1800, gates: [0.69, 0.34], r: 1.05, h: 1.9, mass: 60, speed: 3.2, poise: 130, xp: 180, sight: 12, stag: 2.4, hitSfx: 'hit_flesh', boss: true, tokenW: 0, ring: 3.5, pal: 4,
    atks: [A({ range: 3.0, wind: 0.6, act: 0.14, rec: 1.0, dmg: 31, width: 1.5, lunge: 1.8, cd: 0.9, heavy: true, kb: 7, sfx: 'swing_heavy' })], brain: brainGlim,
    init: (w, e) => { e.ai!.st = AS.Hidden; e.lightR = 3; e.lightC = [1, 0.7, 0.3]; Object.assign(e.data, { hittableHidden: true, woke: false, hides: 0, hpAtHide: 1e9 }); }, loot: { brass: [60, 90], mats: [['glim', 1], ['pearl', 1]], gear: 1 }, tier: 4, card: 'angler' },
  undertow: { name: 'The Undertow', model: 'ut_maw', team: TEAM.BLOOM, hp: 1150, r: 2.3, h: 3.4, mass: 999, speed: 0, poise: 9999, xp: 600, sight: 30, stag: 1, hitSfx: 'hit_flesh', boss: true, tokenW: 0, ring: 0,
    atks: [A({})], brain: brainUndertow, loot: { brass: [200, 260], mats: [['glim', 1], ['pearl', 1]], gear: 1 }, tier: 6, card: 'undertow' },
  ut_arm: { name: 'Grasping arm', model: 'ut_arm', team: TEAM.BLOOM, hp: 105, r: 0.75, h: 2.8, mass: 999, speed: 0, poise: 9999, xp: 12, sight: 30, stag: 1, hitSfx: 'hit_flesh', tokenW: 0, ring: 0,
    atks: [A({})], brain: brainArm, loot: { brass: [0, 0], mats: [['glim', 0.3]], gear: 0 }, tier: 5 },
  duelist: { name: 'Duellist', model: 'pl_cutlass', team: TEAM.WILD, hp: 520, gates: [0.5], onGate: (w, e) => { e.data.fury = 1; e.data.rollCd = 0; w.emit({ t: 'bark', id: e.id, s: e.data.reeve ? 'Hale\'s law!' : 'Not done yet!', x: e.x, y: e.y }); w.emit({ t: 'bossmsg', s: e.data.reeve ? 'The Reeve stops holding back.' : 'They stop holding back.' }); }, r: 0.34, h: 1.7, mass: 4, speed: 4.6, poise: 70, xp: 60, sight: 30, stag: 1.6, hitSfx: 'hit_flesh', boss: true, tokenW: 0, ring: 3, walkAnim: 'run', pal: 8,
    atks: [A({ range: 1.9, wind: 0.36, act: 0.1, rec: 0.42, dmg: 11, width: 1.15, lunge: 0.8, cd: 0.35, anim: 'a1', kb: 3 }), A({ range: 2.6, shape: 'line', width: 0.6, wind: 0.46, act: 0.12, rec: 0.6, dmg: 15, lunge: 2.0, cd: 0.6, anim: 'a3', kb: 5 }), A({ range: 2.1, wind: 0.7, act: 0.12, rec: 0.8, dmg: 22, width: 1.0, lunge: 0.9, cd: 0.8, anim: 'hv', heavy: true, kb: 6, sfx: 'swing_heavy' })],
    brain: brainDuelist, loot: { brass: [30, 50], mats: [], gear: 0 }, tier: 3 },
  tendril: { name: 'Bloom tendrils', model: 'bloom_tendril', team: TEAM.BLOOM, hp: 30, r: 0.5, h: 1, mass: 999, speed: 0, poise: 999, xp: 2, sight: 5, stag: 1, hitSfx: 'hit_flesh', tokenW: 0, ring: 0,
    atks: [A({})], brain: brainTendril, loot: { brass: [0, 0], mats: [], gear: 0 }, tier: 5 },
};
Object.assign(ENEMIES, B);
}
