// Active skills. Effects fire on the press (zero latency); the cast animation is cosmetic.
import { Ent, K, PS } from './ent';
import type { World } from './world';
import { angDiff } from './util';
import { SKILL } from './items';
import { spawnProj, spawnArea, spawnTurret } from './objs';
import { chainShock } from './player';

function targetPoint(w: World, e: Ent, maxD: number): [number, number] {
  const pl = e.pl!; const inp = pl.input;
  let d = inp.aiming && inp.ad > 0 ? Math.min(maxD, Math.max(1.5, inp.ad)) : Math.min(maxD, 5);
  let ax = pl.aimX, ay = pl.aimY;
  // snap to the best enemy in a cone when not precisely aiming with a cursor
  if (!(inp.aiming && inp.ad > 0)) {
    let best: Ent | null = null, bs = 1e9; const base = Math.atan2(ay, ax);
    for (const t of w.near(e.x, e.y, maxD)) { if (!t.alive || t.k !== K.Enemy || !w.hostile(e, t)) continue; const a = Math.abs(angDiff(base, Math.atan2(t.y - e.y, t.x - e.x))); if (a > 0.9) continue; const dd = Math.hypot(t.x - e.x, t.y - e.y); const s = dd + a * 4; if (s < bs) { bs = s; best = t; } }
    if (best) { const dd = Math.hypot(best.x - e.x, best.y - e.y) || 1; ax = (best.x - e.x) / dd; ay = (best.y - e.y) / dd; d = dd; pl.aimX = ax; pl.aimY = ay; }
  }
  return [e.x + ax * d, e.y + ay * d];
}

export function castSkill(w: World, e: Ent, idx: number): boolean {
  const pl = e.pl!, st = pl.stats; const id = pl.char.slots[idx];
  if (!id) return false;
  if (pl.cds[idx] > 0) { w.emit({ t: 'deny', slot: pl.slot }); return false; }
  if (pl.swim) return false;
  const def = SKILL[id]; const wd = st.dmg * st.dmgMul;
  const ax = pl.aimX, ay = pl.aimY;
  switch (id) {
    case 'flaskfire': { const [tx, ty] = targetPoint(w, e, 7.5); spawnProj(w, e, e.x, e.y, tx - e.x, ty - e.y, { lob: true, tx, ty, flight: 0.5, dmg: wd * 0.9 * (st.flags.oilwater ? 1.3 : 1), model: 'flask', aoe: 1.9, burn: 4.5 * (st.flags.oilwater ? 1.5 : 1) * (st.flags.lens ? 2 : 1) }); w.sfx('swing_light', e.x, e.y); break; }
    case 'flare': { const [tx, ty] = targetPoint(w, e, 9); spawnProj(w, e, e.x, e.y, tx - e.x, ty - e.y, { lob: true, tx, ty, flight: 0.55, dmg: wd * 0.5, model: 'flare', aoe: 4.5, lure: 5 * (st.flags.lampwise ? 1.5 : 1) * (st.flags.lens ? 2 : 1), burn: st.flags.lens ? 3 : 0 }); w.sfx('gun_shot', e.x, e.y, 0.6); break; }
    case 'ink': { const [tx, ty] = targetPoint(w, e, 7); spawnProj(w, e, e.x, e.y, tx - e.x, ty - e.y, { lob: true, tx, ty, flight: 0.45, dmg: 0, model: 'ink', aoe: 3 }); w.sfx('swing_light', e.x, e.y); break; }
    case 'shanty': {
      for (const p of w.players) { if (!p.alive || Math.hypot(p.x - e.x, p.y - e.y) > 14) continue; p.pl!.shanty = 8 * (st.flags.shantyman ? 1.5 : 1); if (st.flags.shantyman) p.hp = Math.min(p.maxHp, p.hp + 15); w.emit({ t: 'shanty', x: p.x, y: p.y, id: p.id }); }
      w.sfx('shanty', e.x, e.y); break;
    }
    case 'net': {
      targetPoint(w, e, 5.5); const base = Math.atan2(pl.aimY, pl.aimX);
      w.emit({ t: 'net', x: e.x, y: e.y, a: base, b: 5.2 }); w.sfx('net', e.x, e.y);
      for (const t of w.near(e.x, e.y, 5.2).slice()) { if (!t.alive || t.k !== K.Enemy || !w.hostile(e, t)) continue; if (Math.abs(angDiff(base, Math.atan2(t.y - e.y, t.x - e.x))) > 0.75) continue; w.damage(e, t, { dmg: wd * 0.3, kind: 'proj', snare: 3.5, poise: 10, skill: true }); if (t.flying) { t.z = 0; t.stagT = 2; } }
      break;
    }
    case 'ward': { spawnArea(w, 'ward', e.x + ax * 0.8, e.y + ay * 0.8, 0.4, 8 * (st.flags.lampwise ? 1.5 : 1), e); w.sfx('beacon_light', e.x, e.y, 0.6); break; }
    case 'coil': {
      targetPoint(w, e, 7.5); const base = Math.atan2(pl.aimY, pl.aimX);
      let best: Ent | null = null, bs = 1e9;
      for (const t of w.near(e.x, e.y, 7.5)) { if (!t.alive || t.k !== K.Enemy || !w.hostile(e, t)) continue; const a = Math.abs(angDiff(base, Math.atan2(t.y - e.y, t.x - e.x))); if (a > 0.8) continue; const s = Math.hypot(t.x - e.x, t.y - e.y) + a * 3; if (s < bs) { bs = s; best = t; } }
      w.sfx('zap', e.x, e.y);
      if (best) { w.emit({ t: 'bolt', x: e.x, y: e.y, a: best.x, b: best.y }); w.damage(e, best, { dmg: wd * 1.6, kind: 'shock', shock: 1.2, poise: 25, hitstop: 0.06, skill: true }); chainShock(w, e, best, wd * 0.9, 4); }
      else w.emit({ t: 'bolt', x: e.x, y: e.y, a: e.x + pl.aimX * 4, b: e.y + pl.aimY * 4 });
      break;
    }
    case 'whirl': { pl.buffs.whirl = 0.5; e.data.whirlHits = 0; e.data.whirlIds = []; w.sfx('swing_heavy', e.x, e.y); break; }
    case 'charge': { targetPoint(w, e, 6); pl.buffs.dash = 0.26; e.data.dashX = pl.aimX; e.data.dashY = pl.aimY; e.data.dashIds = []; e.invuln = Math.max(e.invuln, 0.3); e.face = Math.atan2(pl.aimY, pl.aimX); w.sfx('dodge', e.x, e.y); break; }
    case 'grapple': {
      // ray-march along aim to the first enemy or wall
      let gx = e.x, gy = e.y, hitEnt: Ent | null = null;
      for (let d = 0.6; d <= 10; d += 0.3) {
        const x = e.x + ax * d, y = e.y + ay * d;
        if (w.zone.solidAt(x, y) === 1) break;
        gx = x; gy = y;
        for (const t of w.near(x, y, 0.3)) if (t.alive && t.k === K.Enemy && w.hostile(e, t)) { hitEnt = t; break; }
        if (hitEnt) break;
      }
      w.emit({ t: 'rope', x: e.x, y: e.y, a: gx, b: gy, id: e.id }); w.sfx('gun_shot', e.x, e.y, 0.7);
      if (hitEnt && hitEnt.mass < 3) { // light foe: yank it to us
        w.damage(e, hitEnt, { dmg: wd * 0.6, kind: 'proj', pull: 4, poise: 30, skill: true });
      } else { const d = Math.hypot(gx - e.x, gy - e.y); if (d > 1.2) { pl.buffs.dash = d / 26; e.data.dashX = ax; e.data.dashY = ay; e.data.dashIds = []; e.data.dashSpeed = 26; e.invuln = Math.max(e.invuln, d / 26 + 0.1); } if (hitEnt) w.damage(e, hitEnt, { dmg: wd * 0.8, kind: 'proj', poise: 40, skill: true }); }
      break;
    }
    case 'ballista': { let n = 0; for (const o of w.ents) if (o.k === K.Turret && o.owner === e.id && o.ttl < 1e8) n++; if (n >= (st.flags.tinker ? 2 : 1)) for (const o of w.ents) if (o.k === K.Turret && o.owner === e.id && o.ttl < 1e8) { o.remove = true; break; } spawnTurret(w, e.x + ax * 1.1, e.y + ay * 1.1, e, 20 * (st.flags.tinker ? 1.5 : 1), wd * 1.1 * st.turret); w.sfx('build', e.x, e.y); break; }
    case 'barnacle': { pl.buffs.barnacle = 5; w.sfx('block', e.x, e.y); w.emit({ t: 'buff', x: e.x, y: e.y, id: e.id, s: 'barnacle' }); break; }
    case 'conch': {
      targetPoint(w, e, 6); const base = Math.atan2(pl.aimY, pl.aimX);
      w.emit({ t: 'wave', x: e.x, y: e.y, a: base, b: 6.5 }); w.sfx('tide_turn', e.x, e.y);
      for (const t of w.near(e.x, e.y, 6.5).slice()) { if (!t.alive || t.k !== K.Enemy || !w.hostile(e, t)) continue; if (Math.abs(angDiff(base, Math.atan2(t.y - e.y, t.x - e.x))) > 0.9) continue; w.damage(e, t, { dmg: wd * 0.8, kind: 'slam', kb: 14, wet: 8, poise: 40, skill: true }); }
      for (const a of w.ents) if (a.k === K.Area && a.def === 'fire' && Math.hypot(a.x - e.x, a.y - e.y) < 6.5) a.ttl = Math.min(a.ttl, 0.2);
      break;
    }
    default: return false;
  }
  pl.cds[idx] = def.cd; pl.combatT = 0;
  if (id !== 'whirl' && id !== 'charge' && id !== 'grapple') { pl.ps = PS.Cast; pl.psT = 0; pl.channelNeed = def.cast; if (def.aim) e.face = Math.atan2(pl.aimY, pl.aimX); }
  w.emit({ t: 'skill', s: id, slot: pl.slot, id: e.id, x: e.x, y: e.y });
  return true;
}

/** Ongoing skill motion (whirl, dash). Called every tick before the state machine moves the player. */
export function skillUpdate(w: World, e: Ent, dt: number) {
  const pl = e.pl!, st = pl.stats; const d = e.data;
  if (pl.buffs.whirl > 0) {
    const t = 0.5 - pl.buffs.whirl; e.face += dt * 26; e.anim = 'a3'; e.frame = 2 + (Math.floor(t * 20) & 1);
    const wave = t < 0.25 ? 0 : 1;
    if (d.whirlHits !== wave + 1) { d.whirlHits = wave + 1; d.whirlIds = []; w.emit({ t: 'swing', x: e.x, y: e.y, a: e.face, b: 2.5, c: 3.14, s: 'arc', id: e.id, o: { heavy: true } }); }
    for (const tg of w.near(e.x, e.y, 2.5 * st.range).slice()) { if (!tg.alive || tg === e || d.whirlIds.includes(tg.id)) continue; const br = tg.k === K.Obj && tg.maxHp > 0 && tg.data?.breakable; if (!(w.hostile(e, tg) || br)) continue; d.whirlIds.push(tg.id); const crit = w.rng.chance(st.crit); if (w.damage(e, tg, { dmg: st.dmg * st.dmgMul * 0.9 * (crit ? st.critMul : 1), crit, poise: 22 * st.poiseMul, kb: 5, kind: 'melee', hitstop: 0.05, heavy: true, skill: true }) > 0) w.emit({ t: 'shake', a: 0.25, slot: pl.slot }); }
  }
  if (pl.buffs.dash > 0) {
    const sp = d.dashSpeed ?? 22; w.move(e, d.dashX * sp * dt, d.dashY * sp * dt); e.anim = 'a3'; e.frame = 3;
    if ((w.tick & 1) === 0) w.emit({ t: 'dust', x: e.x, y: e.y, a: 1 });
    for (const tg of w.near(e.x, e.y, 1.0).slice()) { if (!tg.alive || tg === e || d.dashIds.includes(tg.id) || !(w.hostile(e, tg) || (tg.k === K.Obj && tg.data?.breakable))) continue; d.dashIds.push(tg.id); w.damage(e, tg, { dmg: st.dmg * st.dmgMul * 1.2, poise: 70 * st.poiseMul, kb: 8, dx: d.dashX, dy: d.dashY, kind: 'slam', hitstop: 0.06, heavy: true, skill: true }); w.emit({ t: 'shake', a: 0.3, slot: pl.slot }); }
    if (pl.buffs.dash - dt <= 0) d.dashSpeed = undefined;
  }
}
