// Player controller: movement, combo attacks, charge, dodge, block/parry, stamina, down/revive.
import { Ent, K, PS, BTN, TEAM, AS, emptyInput } from './ent';
import type { World, Hit } from './world';
import { clamp, angDiff, TAU, approach } from './util';
import { type Char, type Move, WEAPONS, computeStats, xpFor, MAX_LEVEL, draftKnacks, KNACK } from './items';
import { spawnProj, interact, findInteract, spawnArea } from './objs';
import { castSkill, skillUpdate } from './skills';
import { fishTick, fishStop } from './actions';

const RUN = 5.6;
const BUF = 0.17;

export function initPlayer(w: World, e: Ent, slot: number, char: Char) {
  const stats = computeStats(char);
  e.pl = {
    slot, char, input: emptyInput(), stats, ps: PS.Free, psT: 0, stam: stats.stamMax, stamDelay: 0, combo: 0, comboT: 9, move: null, phase: 0, hitIds: [], atkDirX: 1, atkDirY: 0, didHit: false,
    charge: 0, heavyHeld: false, bufBtn: 0, bufT: 0, aimX: 1, aimY: 0, flask: stats.flaskMax, cds: [0, 0, 0], castSkill: '', castDone: false, parryT: 9, riposteT: 0,
    useTarget: 0, channelT: 0, channelNeed: 0, prompt: '', promptId: 0, downT: 0, reviveT: 0, swim: false, depth: 0, lastSafeX: e.x, lastSafeY: e.y, respawn: 'start', buffs: {},
    ammo: 4, reloadT: 0, combatT: 9, stepT: 0, petCd: 0, fish: null, menuOpen: false, online: false, shanty: 0, killStreak: 0, streakT: 0, walkT: 0,
  };
  e.data = {}; e.maxHp = stats.maxHp; e.hp = e.maxHp; e.pal = char.look; e.model = 'pl_' + char.gear.weapon.wc; e.anim = 'idle';
  void w;
}

export function grantXp(w: World, p: Ent, n: number) {
  const c = p.pl!.char; if (c.level >= MAX_LEVEL) return;
  c.xp += n;
  while (c.level < MAX_LEVEL && c.xp >= xpFor(c.level)) {
    c.xp -= xpFor(c.level); c.level++; if (c.level % 2 === 0) c.pendingKnacks++; // a knack every second level: fewer, weightier choices
    w.recalc(p); if (p.pl!.ps !== PS.Down && p.pl!.ps !== PS.Washed) p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.5); p.pl!.flask = p.pl!.stats.flaskMax;
    w.emit({ t: 'levelup', x: p.x, y: p.y, a: c.level, slot: p.pl!.slot, id: p.id });
  }
  if (c.pendingKnacks > 0 && !c.offer) c.offer = draftKnacks(w.rng, c);
}
export function chooseKnack(w: World, p: Ent, idx: number) {
  const c = p.pl!.char; if (!c.offer || !c.offer[idx]) return false;
  const id = c.offer[idx]; c.knacks.push(id); c.pendingKnacks--; c.offer = c.pendingKnacks > 0 ? draftKnacks(w.rng, c) : null;
  w.recalc(p); w.emit({ t: 'knack', s: KNACK[id].name, slot: p.pl!.slot, id: p.id, x: p.x, y: p.y });
  return true;
}

function setPS(e: Ent, ps: PS) { const pl = e.pl!; pl.ps = ps; pl.psT = 0; }

function aimAssist(w: World, e: Ent, range: number): boolean {
  const pl = e.pl!;
  // snap toward the best hostile in front
  let best: Ent | null = null, bs = 1e9;
  const base = Math.atan2(pl.aimY, pl.aimX);
  const cone = pl.input.aiming ? 0.35 : 1.25;
  for (const t of w.near(e.x, e.y, range + 1.2)) {
    if (!t.alive || t === e || !(w.hostile(e, t) || (t.k === K.Obj && t.maxHp > 0 && t.team === 0 && t.data?.breakable))) continue;
    if (t.ai && t.ai.st === AS.Hidden) continue;
    const d = Math.hypot(t.x - e.x, t.y - e.y) - t.r; const a = Math.abs(angDiff(base, Math.atan2(t.y - e.y, t.x - e.x)));
    if (a > cone) continue;
    const score = d + a * 2.2 + (t.k === K.Obj ? 1.5 : 0);
    if (score < bs) { bs = score; best = t; }
  }
  if (best) { const d = Math.hypot(best.x - e.x, best.y - e.y) || 1; pl.aimX = (best.x - e.x) / d; pl.aimY = (best.y - e.y) / d; return true; }
  return false;
}

function startAttack(w: World, e: Ent, m: Move, chargeMul: number, heavy: boolean) {
  const pl = e.pl!, st = pl.stats;
  if (m.stam > 0) { if (pl.stam <= 0) return false; pl.stam = Math.max(-10, pl.stam - m.stam); pl.stamDelay = heavy ? 0.95 : 0.42; }
  if (m.shape === 'shot') {
    if (pl.reloadT > 0) return false;
    pl.ammo -= heavy ? 2 : 1; if (pl.ammo <= 0) { pl.ammo = 0; pl.reloadT = (WEAPONS.gun.reload ?? 1) * (st.flags.hands ? 0.7 : 1) / st.aspd; }
  }
  aimAssist(w, e, m.shape === 'shot' || m.shape === 'throw' ? 9 : m.range * st.range + 1.6);
  pl.move = m; pl.phase = 0; pl.buffs.ripOnce = 0; pl.buffs.clapOnce = 0; pl.hitIds.length = 0; pl.atkDirX = pl.aimX; pl.atkDirY = pl.aimY; pl.didHit = false;
  pl.charge = chargeMul; pl.heavyHeld = heavy;
  e.face = Math.atan2(pl.aimY, pl.aimX);
  setPS(e, PS.Attack); pl.combatT = 0;
  return true;
}

function meleeHit(w: World, e: Ent, m: Move) {
  const pl = e.pl!, st = pl.stats; const dx = pl.atkDirX, dy = pl.atkDirY;
  const range = m.range * (m.shape === 'circle' ? 1 : st.range);
  const cx = m.shape === 'circle' ? e.x + dx * range : e.x, cy = m.shape === 'circle' ? e.y + dy * range : e.y;
  const qr = m.shape === 'circle' ? m.width : range;
  let nearCount = 0;
  if (st.flags.close) for (const t of w.near(e.x, e.y, 3)) if (t.alive && t.k === K.Enemy && w.hostile(e, t)) nearCount++;
  const cands = w.near(cx, cy, qr + 0.5).slice();
  for (const t of cands) {
    if (t === e || !t.alive || pl.hitIds.includes(t.id)) continue;
    const breakable = t.k === K.Obj && t.maxHp > 0 && t.data?.breakable;
    if (!(w.hostile(e, t) || breakable || (t.k === K.Player && w.flags.duel && t !== e))) continue;
    if (t.ai && t.ai.st === AS.Hidden && !t.data?.hittableHidden) continue;
    if (t.flying && t.z > 1.6) continue;
    const tx = t.x - e.x, ty = t.y - e.y; const d = Math.hypot(tx, ty);
    let ok = false;
    if (m.shape === 'arc') { ok = d <= range + t.r && (d < e.r + t.r + 0.35 ? tx * dx + ty * dy > -0.2 : Math.abs(angDiff(Math.atan2(dy, dx), Math.atan2(ty, tx))) <= m.width); }
    else if (m.shape === 'line') { const al = tx * dx + ty * dy, pp = Math.abs(tx * -dy + ty * dx); ok = al >= -0.3 && al <= range + t.r && pp <= m.width + t.r; }
    else { ok = Math.hypot(t.x - cx, t.y - cy) <= m.width + t.r; }
    if (!ok) continue;
    pl.hitIds.push(t.id);
    let dmg = st.dmg * m.dmg * st.dmgMul * pl.charge;
    let crit = w.rng.chance(st.crit); let counter = false;
    // backstab / unaware
    if (t.k === K.Enemy && t.ai) {
      const behind = Math.abs(angDiff(t.face, Math.atan2(dy, dx))) < 1.0;
      if (behind) dmg *= 1 + st.back;
      if (t.ai.st === AS.Idle || t.ai.st === AS.Wander) { dmg *= 1.8; crit = true; }
      if (t.wet > 0) dmg *= 1 + st.wet;
      if (st.flags.salt && (t.burn > 0 || t.poison > 0 || t.shock > 0)) dmg *= 1.2;
      if (st.flags.lampwise && t.dazzle > 0) dmg *= 1.25;
      if (st.flags.breaker && t.stagT > 0) dmg *= 1.25;
    }
    if (pl.riposteT > 0) { crit = true; dmg *= 1.5; pl.riposteT = 0; pl.buffs.counter = 0; w.emit({ t: 'riposte', x: t.x, y: t.y, z: (t.h ?? 1.6) + 0.5 }); }
    else if (pl.buffs.counter > 0) { dmg *= t.ai?.boss ? 1.6 : 2; crit = true; counter = true; pl.buffs.counter = 0; w.emit({ t: 'riposte', x: t.x, y: t.y, z: (t.h ?? 1.6) + 0.5, s: 'COUNTER!' }); }
    if (pl.buffs.slip > 0) { dmg *= 1.5; pl.buffs.slip = 0; }
    if (pl.buffs.ink > 0) { dmg *= 1.6; crit = true; pl.buffs.ink = 0; }
    const finisher = !pl.heavyHeld && pl.combo === WEAPONS[pl.char.gear.weapon.wc!].light.length - 1;
    if (st.flags.riptide && finisher) dmg *= 1.45;
    if (pl.buffs.brine > 0) dmg *= 1.2;
    if (st.flags.close) dmg *= 1 + 0.12 * Math.min(3, nearCount);
    if (st.flags.tidereader && pl.depth > 0.05) dmg *= 1.2;
    if (st.flags.momentum) dmg *= 1 + 0.03 * pl.killStreak;
    if (st.flags.lamplighter && d < 5.5) dmg *= 1.15;
    if (st.flags.brineheart && e.hp < e.maxHp * 0.34) dmg *= 1.4;
    if (pl.buffs.bell > 0) dmg *= 1 + 0.1 * Math.min(5, pl.buffs.bellN || 0);
    if (pl.shanty > 0) dmg *= 1.25;
    if (crit) dmg *= st.critMul;
    const hit: Hit = { dmg, poise: m.poise * st.poiseMul * (pl.charge > 1.2 ? 1.5 : 1) * (counter ? 3 : 1), kb: m.kb, dx, dy, crit, kind: m.shape === 'circle' ? 'slam' : 'melee', hitstop: m.hitstop * (crit ? 1.6 : 1), flip: m.flip, pull: m.pull, heavy: pl.heavyHeld };
    if (st.burn > 0 && w.rng.chance(st.burn)) hit.burn = 3 * (st.flags.lens ? 2 : 1);
    if ((st.shock > 0 && w.rng.chance(st.shock)) || (st.flags.storm && t.wet > 0 && !(t.data?.stormCd > w.time))) { hit.shock = 1.0; if (t.data) t.data.stormCd = w.time + 2; }
    if (st.flags.widow && m.pull) { hit.snare = 2; }
    const dealt = w.damage(e, t, hit);
    if (dealt > 0) {
      pl.didHit = true; pl.combatT = 0;
      e.hitstop = Math.max(e.hitstop, hit.hitstop! * 0.8);
      if (!pl.heavyHeld) for (let i = 0; i < 3; i++) pl.cds[i] = Math.max(0, pl.cds[i] - 0.18);
      if (crit && st.flags.deadeye) for (let i = 0; i < 3; i++) pl.cds[i] = Math.max(0, pl.cds[i] - 0.5);
      if (hit.shock && t.alive) chainShock(w, e, t, dmg * 0.4);
      // Riptide: the finisher drags the pack together; Thunderclap: a full heavy bursts outward
      if (st.flags.riptide && finisher && !pl.buffs.ripOnce) { pl.buffs.ripOnce = 1; for (const o of w.near(t.x, t.y, 3.4)) if (o !== t && o.alive && o.k === K.Enemy && w.hostile(e, o) && !(o.ai && o.ai.boss)) { const ox = t.x - o.x, oy = t.y - o.y, ol = Math.hypot(ox, oy) || 1; for (let i = 0; i < 3; i++) w.move(o, ox / ol * Math.min(0.45, ol / 4), oy / ol * Math.min(0.45, ol / 4)); } w.emit({ t: 'ring', x: t.x, y: t.y, a: 3.2 }); }
      if (st.flags.hitter && pl.heavyHeld && pl.charge >= 1 && !pl.buffs.clapOnce) { pl.buffs.clapOnce = 1; w.emit({ t: 'slam', x: t.x, y: t.y, a: 2.4 }); w.sfx('explode', t.x, t.y, 0.5); for (const o of w.near(t.x, t.y, 2.6).slice()) if (o !== t && o.alive && o.k === K.Enemy && w.hostile(e, o)) w.damage(e, o, { dmg: st.dmg * st.dmgMul * 0.45, poise: 34 * st.poiseMul, kb: 4, kind: 'slam', noCrit: true }); }
      w.emit({ t: 'shake', a: m.shake * (crit ? 1.5 : 1), x: dx, y: dy, slot: pl.slot });
    }
  }
}

export function chainShock(w: World, src: Ent, from: Ent, dmg: number, jumps = 2) {
  const hitIds = [from.id]; let cur = from;
  for (let j = 0; j < jumps; j++) {
    let best: Ent | null = null, bd = 1e9;
    for (const t of w.near(cur.x, cur.y, cur.wet > 0 ? 5.5 : 3)) {
      if (!t.alive || hitIds.includes(t.id) || !w.hostile(src, t)) continue;
      const d = Math.hypot(t.x - cur.x, t.y - cur.y); if (d < bd) { bd = d; best = t; }
    }
    if (!best) break;
    w.emit({ t: 'bolt', x: cur.x, y: cur.y, a: best.x, b: best.y });
    hitIds.push(best.id); w.damage(src, best, { dmg, kind: 'shock', shock: 0.8, poise: 8, hitstop: 0.03 }); cur = best;
  }
}

function startDodge(w: World, e: Ent) {
  const pl = e.pl!, st = pl.stats, inp = pl.input;
  if (pl.stam <= 0 || pl.buffs.winded > 0) { if (!(pl.buffs.windedMsg > 0)) { pl.buffs.windedMsg = 0.6; w.emit({ t: 'deny', slot: pl.slot }); } return false; }
  pl.stam = Math.max(-10, pl.stam - 22 * st.rollCost); pl.stamDelay = 0.5;
  if (pl.stam <= 0) { pl.buffs.winded = 0.7; pl.stamDelay = 0.8; } // spent: no second roll until you have caught a breath
  let dx = inp.mx, dy = inp.my; const l = Math.hypot(dx, dy);
  if (l < 0.2) { dx = -Math.cos(e.face); dy = -Math.sin(e.face); } else { dx /= l; dy /= l; }
  pl.atkDirX = dx; pl.atkDirY = dy; if (l >= 0.2) e.face = Math.atan2(dy, dx);
  setPS(e, PS.Dodge); pl.move = null; pl.hitIds.length = 0;
  if (!(pl.buffs.pdCd > 0)) for (const o of w.near(e.x, e.y, 6.5)) { if (o.k !== K.Enemy || !o.alive || !o.ai || o.ai.tgt !== e.id || (o.ai.st !== AS.Windup && o.ai.st !== AS.Strike) || Math.hypot(o.x - e.x, o.y - e.y) - o.r > (o.ai.boss ? 6.5 : 4.8)) continue; pl.buffs.pdCd = 0.6; pl.buffs.counter = 1.8; pl.stam = Math.min(pl.stats.stamMax, pl.stam + 14); e.hitstop = Math.max(e.hitstop, 0.05); w.emit({ t: 'dodged', x: e.x, y: e.y, slot: pl.slot }); w.sfx('parry', e.x, e.y, 0.45); break; }
  e.invuln = Math.max(e.invuln, 0.25 * st.iframes);
  w.sfx('dodge', e.x, e.y); w.emit({ t: 'dust', x: e.x, y: e.y, a: 4 });
  if (st.flags.ghost) spawnArea(w, 'decoy', e.x, e.y, 0.6, 1.6, e);
  if (st.flags.reach && !(pl.buffs.slickCd > 0)) { pl.buffs.slickCd = 2.5; const a = spawnArea(w, 'oil', e.x, e.y, 1.5, 5, e); a.dmg = st.dmg * 0.35; }
  return true;
}

export function goDown(w: World, e: Ent) {
  const pl = e.pl!;
  pl.move = null; pl.charge = 0; e.kx = e.ky = 0;
  const others = w.players.filter((p) => p !== e && p.alive && p.pl!.ps !== PS.Down && p.pl!.ps !== PS.Washed);
  w.emit({ t: 'down', x: e.x, y: e.y, slot: pl.slot, id: e.id });
  if (others.length === 0) {
    if (pl.stats.flags.lifeline && !pl.buffs.lifelineUsed) {
      pl.buffs.lifelineUsed = 1; e.hp = Math.round(e.maxHp * 0.3); e.invuln = 2; setPS(e, PS.Free); w.emit({ t: 'revive', x: e.x, y: e.y, id: e.id }); return;
    }
    // party wipe: everyone washes out
    for (const p of w.players) { setPS(p, PS.Washed); p.pl!.downT = 0; p.anim = 'down'; p.frame = 4; p.hp = 0; }
    w.story.onWipe();
    w.emit({ t: 'wipe' });
  } else { setPS(e, PS.Down); pl.downT = 30; pl.reviveT = 0; }
  pl.char.deaths++;
}

export function revive(w: World, e: Ent, frac: number) {
  const pl = e.pl!; setPS(e, PS.Free); e.hp = Math.round(e.maxHp * frac); e.invuln = 1.5; pl.stam = pl.stats.stamMax;
  w.emit({ t: 'revive', x: e.x, y: e.y, id: e.id, slot: pl.slot }); w.sfx('revive', e.x, e.y);
}

export function respawn(w: World, e: Ent, free = false) {
  const pl = e.pl!;
  // drop the haul where they fell
  // the sea takes its cut: carried salvage and a quarter of your brass stay where you fell (gone for good if you fall again first)
  const early = w.story.stage === 'wake' || w.story.stage === 'strand' || w.story.stage === 'surge';
  const lost = early || free ? 0 : Math.floor(pl.char.brass * 0.25);
  if (!free && (pl.char.haul.length || lost > 0)) {
    for (const o of w.ents) if (o.k === K.Area && o.def === 'haulmark' && o.owner === e.id) o.remove = true;
    const o = spawnArea(w, 'haulmark', e.x, e.y, 0.5, 1e9, e); o.data = { haul: pl.char.haul.slice(), zone: w.zone.id, brass: lost }; (pl.char as any).lost = { x: +e.x.toFixed(1), y: +e.y.toFixed(1), zone: w.zone.id, brass: lost, haul: pl.char.haul.slice() }; pl.char.haul = []; pl.char.brass -= lost;
    if (lost > 0) w.emit({ t: 'toast', s: `<span class="red">${lost}◈ left where you fell</span> — go back for it`, slot: pl.slot });
    w.flags.lostHaul = 1;
  }
  setPS(e, PS.Free); e.hp = e.maxHp; pl.stam = pl.stats.stamMax; pl.flask = pl.stats.flaskMax; e.invuln = 2; e.burn = e.poison = e.shock = e.snare = 0;
  e.anim = 'idle'; e.frame = -1; e.kx = e.ky = 0;
}

export function onPlayerDamaged(w: World, e: Ent, src: Ent | null, h: Hit, nx: number, ny: number): number {
  const pl = e.pl!, st = pl.stats;
  if (pl.ps === PS.Down || pl.ps === PS.Washed || !e.alive) return 0;
  if (w.flags.god) return 0;
  if (e.invuln > 0) { if (pl.ps === PS.Dodge && src && !(pl.buffs.pdCd > 0)) { pl.buffs.pdCd = 0.5; pl.buffs.counter = 1.6; w.emit({ t: 'dodged', x: e.x, y: e.y, slot: pl.slot }); if (st.flags.wind) pl.stam = Math.min(st.stamMax, pl.stam + 40); if (st.flags.stormglass && src.k === K.Enemy) w.damage(e, src, { dmg: st.dmg * 0.8, kind: 'shock', shock: 1.2, poise: 20 }); } return 0; }
  let dmg = h.dmg;
  if (h.kind === 'fire' || h.kind === 'poison') { dmg *= 1 - st.armor * 0.5; pl.combatT = 0; return Math.max(1, dmg); }
  if (pl.ps === PS.Block && !h.unblockable && src) {
    const toSrc = Math.atan2(-ny, -nx);
    if (Math.abs(angDiff(e.face, toSrc)) < 1.9) {
      if (pl.parryT <= 0.27 * st.parry) {
        w.emit({ t: 'parry', x: e.x, y: e.y, slot: pl.slot, id: e.id }); w.sfx('parry', e.x, e.y);
        pl.stam = Math.min(st.stamMax, pl.stam + 30); pl.riposteT = 1.8; e.invuln = 0.3; e.hitstop = 0.1;
        if (st.flags.counter) e.hp = Math.min(e.maxHp, e.hp + 8);
        if (st.flags.scav && h.kind === 'proj') { const sl = Math.hypot(src.x - e.x, src.y - e.y) || 1; spawnProj(w, e, e.x, e.y, (src.x - e.x) / sl, (src.y - e.y) / sl, { speed: 22, dmg: Math.max(h.dmg * 2, st.dmg * st.dmgMul), poise: 30, kb: 4, pierce: 1, model: 'bolt', range: 16, crit: st.crit, critMul: st.critMul, heavy: true }); }
        if (src.k === K.Enemy && h.kind !== 'proj') { src.hitstop = 0.14; w.damage(e, src, { dmg: st.dmg * 0.3, poise: 999, kb: 3, kind: 'melee', hitstop: 0.14 }); }
        if (st.flags.bell) for (const t of w.near(e.x, e.y, 4).slice()) if (t.alive && w.hostile(e, t) && t !== src) w.damage(e, t, { dmg: st.dmg * 0.3, poise: 999, kb: 4, kind: 'slam' });
        return 0;
      }
      pl.stam = Math.max(-10, pl.stam - (8 + dmg * 0.8)); pl.stamDelay = 0.8; dmg *= 0.2;
      w.sfx('block', e.x, e.y); w.emit({ t: 'blocked', x: e.x, y: e.y, slot: pl.slot });
      e.kx += nx * 2; e.ky += ny * 2;
      if (pl.stam <= 0) { setPS(e, PS.Stun); pl.psT = -0.35; w.sfx('stagger', e.x, e.y); }
      if (dmg < 1) return 0;
    }
  }
  dmg *= 1 - st.armor;
  dmg *= [0.6, 1, 1.35][w.flags.diff ?? 1] ?? 1;
  if (pl.buffs.barnacle > 0) dmg *= 0.5;
  if (pl.ps === PS.Charge && st.flags.unbowed) dmg *= 0.75;
  dmg = Math.max(1, dmg);
  // poise: a charging or heavy swing shrugs off light blows; light hits only flinch you when they bite deep
  const committed = pl.ps === PS.Charge || (pl.ps === PS.Attack && pl.heavyHeld);
  const armored = pl.buffs.barnacle > 0 || (st.flags.unbowed && committed) || (committed && !h.heavy);
  if (!armored && pl.ps !== PS.Dodge && (dmg > e.maxHp * 0.13 || h.heavy)) { setPS(e, PS.Stun); pl.move = null; pl.charge = 0; }
  pl.combatT = 0; e.invuln = Math.max(e.invuln, 0.35);
  w.emit({ t: 'hurt', x: e.x, y: e.y, a: dmg / e.maxHp, slot: pl.slot, id: e.id });
  if (st.thorns > 0 && src && src.k === K.Enemy && h.kind === 'melee') w.damage(e, src, { dmg: st.thorns, kind: 'env', silent: false });
  return dmg;
}

export function updatePlayer(w: World, e: Ent, dt: number) {
  const pl = e.pl!, inp = pl.input, st = pl.stats;
  pl.psT += dt; pl.comboT += dt; pl.combatT += dt; pl.parryT += dt;
  if (pl.riposteT > 0) pl.riposteT -= dt;
  if (pl.shanty > 0) pl.shanty -= dt;
  for (const k in pl.buffs) if (pl.buffs[k] > 0 && k !== 'lifelineUsed' && k !== 'bellN') pl.buffs[k] -= dt;
  for (let i = 0; i < 3; i++) if (pl.cds[i] > 0) pl.cds[i] -= dt * (1 / (1 - st.cdr));
  if (pl.reloadT > 0) { pl.reloadT -= dt; if (pl.reloadT <= 0) { pl.ammo = WEAPONS.gun.clip!; w.sfx('gun_reload', e.x, e.y); } }
  if (pl.streakT > 0) { pl.streakT -= dt; if (pl.streakT <= 0) pl.killStreak = 0; }
  if (pl.char.mealT > 0) { pl.char.mealT -= dt; if (pl.char.mealT <= 0) { pl.char.meal = ''; w.recalc(e); } }
  // input buffer
  const bufMask = BTN.ATK | BTN.HEAVY | BTN.DODGE | BTN.S1 | BTN.S2 | BTN.S3 | BTN.FLASK;
  if (inp.pressed & bufMask) { pl.bufBtn = inp.pressed & bufMask; pl.bufT = BUF; } else if (pl.bufT > 0 && !(pl.ps === PS.Attack && pl.phase < 2 && (pl.bufBtn & (BTN.ATK | BTN.HEAVY | BTN.DODGE)))) { pl.bufT -= dt; if (pl.bufT <= 0) pl.bufBtn = 0; }
  const take = (b: number) => { if (pl.bufBtn & b) { pl.bufBtn = 0; pl.bufT = 0; return true; } return false; };
  // a held strike button keeps the chain going at the weapon's own cadence (a timed press still links a touch sooner)
  const pa = pl as any; pa.atkH = (inp.held & BTN.ATK) ? (pa.atkH || 0) + dt : 0; const holdAtk = pa.atkH > 0.26 && !(inp.held & BTN.USE);
  // aim
  const ml = Math.hypot(inp.mx, inp.my);
  if (inp.aiming) { pl.aimX = inp.ax; pl.aimY = inp.ay; } else if (ml > 0.25) { pl.aimX = inp.mx / ml; pl.aimY = inp.my / ml; }
  // environment
  const depth = w.depthAt(e.x, e.y); pl.depth = depth;
  const wadeFree = st.flags.drowned || st.flags.tidereader;
  pl.swim = depth > 0.66;
  e.sink = pl.swim ? 0.7 : Math.min(depth, 0.5) * 0.9;
  // death check
  if (e.hp <= 0 && pl.ps !== PS.Down && pl.ps !== PS.Washed) goDown(w, e);
  // stamina
  if (pl.stamDelay > 0) pl.stamDelay -= dt; else if (pl.ps !== PS.Dodge && !(pl.swim)) pl.stam = Math.min(st.stamMax, pl.stam + 38 * st.stamRegen * dt * (pl.ps === PS.Block ? 0.3 : 1) * (pl.buffs.ward > 0 ? 1.6 : 1));
  // out-of-combat regeneration (gentle; keeps the pace up between fights)
  if (pl.combatT > 6 && e.hp > 0 && e.hp < e.maxHp && pl.ps !== PS.Down) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.02 * dt);
  // interact prompt
  if ((w.tick + pl.slot * 3) % 6 === 0) findInteract(w, e);
  skillUpdate(w, e, dt);

  let speedMul = st.speed * (e.slow > 0 ? 0.6 : 1) * (e.snare > 0 ? 0.15 : 1) * (pl.shanty > 0 ? 1.15 : 1) * (1 + (st.flags.momentum ? 0.03 * pl.killStreak : 0));
  if (st.flags.drowned && e.wet > 0) speedMul *= 1.15;
  if (pl.reloadT > 0) speedMul *= 0.62; // both hands on the windlass
  if (pl.swim) speedMul *= 0.5; else if (depth > 0.22 && !wadeFree) speedMul *= 1 - 0.42 * clamp((depth - 0.22) / 0.44, 0, 1);
  let wantVX = 0, wantVY = 0, accel = 90;

  switch (pl.ps) {
    case PS.Free: {
      wantVX = inp.mx * RUN * speedMul; wantVY = inp.my * RUN * speedMul;
      if (inp.aiming && (inp.held & (BTN.ATK | BTN.HEAVY | BTN.BLOCK))) e.face = Math.atan2(pl.aimY, pl.aimX);
      else if (ml > 0.2) e.face = Math.atan2(inp.my, inp.mx);
      else if (inp.aiming) e.face = Math.atan2(pl.aimY, pl.aimX);
      if (pl.swim) {
        e.anim = 'swim'; e.animT += dt; e.frame = -1;
        pl.stam -= 9 * dt * (st.flags.drowned ? 0.5 : 1); pl.stamDelay = 0.3;
        if (pl.stam <= -5) { // swept away by the tide
          w.emit({ t: 'swept', x: e.x, y: e.y, slot: pl.slot });
          setPS(e, PS.Washed); pl.downT = 0; w.story.onSwept(e);
        }
        if (take(BTN.DODGE)) { /* no roll while swimming */ }
        break;
      }
      if (ml > 0.1) { e.anim = 'run'; e.animT += dt * (0.5 + 0.5 * Math.min(1, ml)) * speedMul; pl.walkT = ml < 0.55 ? 1 : 0; } else { e.anim = 'idle'; e.animT += dt; }
      e.frame = -1;
      // footsteps
      if (ml > 0.1) { pl.stepT -= dt * speedMul * ml; if (pl.stepT <= 0) { pl.stepT = 0.3; w.emit({ t: 'step', x: e.x, y: e.y, a: depth, id: e.id, b: w.isWoodFloor(e.x, e.y) ? 1 : 0 }); } }
      // actions
      if (take(BTN.DODGE)) { if (startDodge(w, e)) break; }
      if ((inp.pressed & BTN.USE) && pl.prompt) { interact(w, e); break; }
      if (take(BTN.ATK) || holdAtk) {
        const wd = WEAPONS[pl.char.gear.weapon.wc!];
        if (pl.comboT > 0.5) pl.combo = 0;
        const m = wd.light[pl.combo % wd.light.length];
        if (startAttack(w, e, m, 1, false)) break;
      }
      if (take(BTN.HEAVY)) { setPS(e, PS.Charge); pl.charge = 0; w.sfx('charge', e.x, e.y); break; }
      if (inp.held & BTN.BLOCK) { setPS(e, PS.Block); pl.parryT = 0; break; }
      for (let i = 0; i < 3; i++) if (pl.bufBtn & (BTN.S1 << i)) { pl.bufBtn = 0; if (castSkill(w, e, i)) break; }
      if (pl.ps !== PS.Free) break;
      if (take(BTN.FLASK)) { // buffered: a tap mid-swing drinks as soon as your hands are free
        if (pl.flask > 0 && e.hp < e.maxHp) {
          pl.flask--; const heal = st.flaskHeal; e.hp = Math.min(e.maxHp, e.hp + heal);
          if (st.flags.draught) { e.burn = e.poison = e.shock = 0; }
          w.sfx('flask', e.x, e.y); w.emit({ t: 'heal', x: e.x, y: e.y, a: heal, id: e.id });
        } else w.emit({ t: 'deny', slot: pl.slot });
      }
      if (inp.pressed & BTN.USE) interact(w, e);
      break;
    }
    case PS.Attack: {
      const m = pl.move as Move; if (!m) { setPS(e, PS.Free); break; } const sp = st.aspd * (pl.shanty > 0 ? 1.1 : 1);
      const t = pl.psT * sp; const total = m.wind + m.act + m.rec;
      const hv = pl.heavyHeld;
      e.anim = m.anim;
      if (t < m.wind) {
        pl.phase = 0; e.frame = hv ? 3 : t < m.wind * 0.5 ? 0 : 1;
        const lv = m.lunge / (m.wind + m.act) * sp; wantVX = pl.atkDirX * lv; wantVY = pl.atkDirY * lv; accel = 400;
      } else if (t < m.wind + m.act) {
        if (pl.phase === 0) {
          pl.phase = 1;
          w.emit({ t: 'swing', x: e.x, y: e.y, a: Math.atan2(pl.atkDirY, pl.atkDirX), b: m.shape === 'circle' ? m.width : m.range * st.range, c: m.width, s: m.shape, id: e.id, o: { heavy: hv, combo: pl.combo, anim: m.anim } });
          w.sfx(m.sfx, e.x, e.y);
          if (m.shape === 'shot') {
            const tier = pl.char.gear.weapon;
            spawnProj(w, e, e.x + pl.atkDirX * 0.7, e.y + pl.atkDirY * 0.7, pl.atkDirX, pl.atkDirY, { speed: 26, dmg: st.dmg * m.dmg * st.dmgMul * pl.charge, poise: m.poise * st.poiseMul, kb: m.kb, pierce: m.pierce ?? 0, model: 'bolt', range: m.range, crit: st.crit, critMul: st.critMul, ricochet: st.flags.sealawyer ? 2 : 0, heavy: hv });
            void tier;
            // point-blank: the muzzle blast throws back whatever is crowding the gun
            for (const t of w.near(e.x, e.y, 2.9).slice()) { if (t.k !== K.Enemy || !t.alive || !w.hostile(e, t) || (t.ai && t.ai.st === AS.Hidden)) continue; const tx = t.x - e.x, ty = t.y - e.y, d = Math.hypot(tx, ty) || 1; if (d > 2.2 + t.r || (tx * pl.atkDirX + ty * pl.atkDirY) / d < 0.35) continue; w.damage(e, t, { dmg: st.dmg * st.dmgMul * 0.3 * pl.charge, poise: (hv ? 55 : 22) * st.poiseMul, kb: hv ? 8.5 : 5.5, dx: tx / d, dy: ty / d, crit: false, kind: 'slam', hitstop: 0.04 }); }
          }
          if (m.shape === 'throw') spawnProj(w, e, e.x + pl.atkDirX * 0.6, e.y + pl.atkDirY * 0.6, pl.atkDirX, pl.atkDirY, { speed: 19, dmg: st.dmg * m.dmg * st.dmgMul * pl.charge, poise: m.poise * st.poiseMul, kb: m.kb, pierce: m.pierce ?? 0, model: 'axe', range: m.range, crit: st.crit, critMul: st.critMul, ricochet: st.flags.mutineer ? 2 : 0, heavy: true });
          if (m.shape === 'circle') { w.emit({ t: 'slam', x: e.x + pl.atkDirX * m.range, y: e.y + pl.atkDirY * m.range, a: m.width }); }
          if (st.flags.captain && pl.combo === 2 && !hv && m.shape !== 'shot' && m.shape !== 'throw') spawnProj(w, e, e.x + pl.atkDirX, e.y + pl.atkDirY, pl.atkDirX, pl.atkDirY, { speed: 16, dmg: st.dmg * st.dmgMul * 1.2, poise: 20, kb: 3, pierce: 5, model: 'ghostslash', range: 9, crit: st.crit, critMul: st.critMul });
        }
        e.frame = hv ? 4 + Math.min(1, Math.floor((t - m.wind) / m.act * 2)) : 2 + Math.min(1, Math.floor((t - m.wind) / m.act * 2));
        if (m.shape !== 'shot' && m.shape !== 'throw') meleeHit(w, e, m);
        const lv = m.lunge / (m.wind + m.act) * sp; wantVX = pl.atkDirX * lv; wantVY = pl.atkDirY * lv; accel = 400;
      } else {
        pl.phase = 2;
        const rt = (t - m.wind - m.act) / m.rec;
        e.frame = hv ? 6 + Math.min(1, Math.floor(rt * 2)) : 4 + Math.min(1, Math.floor(rt * 2));
        wantVX = inp.mx * RUN * speedMul * 0.3; wantVY = inp.my * RUN * speedMul * 0.3;
        if (rt >= m.cancel) {
          if ((pl.bufBtn & BTN.ATK) || (holdAtk && rt >= Math.max(m.cancel, 0.86))) {
            pl.bufBtn &= ~BTN.ATK; const wd = WEAPONS[pl.char.gear.weapon.wc!];
            pl.combo = hv ? 0 : (pl.combo + 1) % wd.light.length;
            if (startAttack(w, e, wd.light[pl.combo], 1, false)) break;
          }
          if (take(BTN.HEAVY)) { setPS(e, PS.Charge); pl.charge = 0; pl.combo = 0; break; }
          for (let i = 0; i < 3; i++) if (pl.bufBtn & (BTN.S1 << i)) { pl.bufBtn = 0; if (castSkill(w, e, i)) break; }
          if (pl.ps !== PS.Attack) break;
          if (rt > 0.7 && ml > 0.3 && !holdAtk) { pl.combo = hv ? 0 : (pl.combo + 1) % WEAPONS[pl.char.gear.weapon.wc!].light.length; pl.comboT = 0; setPS(e, PS.Free); break; }
        }
        if (t >= total) { pl.combo = hv ? 0 : (pl.combo + 1) % WEAPONS[pl.char.gear.weapon.wc!].light.length; pl.comboT = 0; setPS(e, PS.Free); break; }
      }
      // dodge cancels anything (attack mid-dash forfeits i-frames elsewhere)
      if (pl.phase !== 1 && take(BTN.DODGE)) { if (startDodge(w, e)) break; }
      if (pl.phase === 2 && (inp.held & BTN.BLOCK) && !pl.bufBtn) { setPS(e, PS.Block); pl.parryT = 0; }
      break;
    }
    case PS.Charge: {
      const wd = WEAPONS[pl.char.gear.weapon.wc!];
      const ct = wd.chargeT * (st.flags.hitter ? 0.8 : 1) / st.aspd;
      const before = pl.charge; pl.charge = Math.min(1, pl.charge + dt / ct);
      if (before < 1 && pl.charge >= 1) { w.emit({ t: 'charged', x: e.x, y: e.y, id: e.id, slot: pl.slot }); }
      e.anim = 'hv'; e.frame = Math.min(2, Math.floor(pl.charge * 3));
      if (inp.aiming || ml > 0.2) e.face = Math.atan2(pl.aimY, pl.aimX);
      wantVX = inp.mx * RUN * speedMul * 0.35; wantVY = inp.my * RUN * speedMul * 0.35;
      if (take(BTN.DODGE)) { if (startDodge(w, e)) break; }
      if (!(inp.held & BTN.HEAVY)) {
        const mul = 1 + (wd.chargeMul - 1) * (pl.charge >= 1 ? 1 : pl.charge * 0.6);
        if (!startAttack(w, e, wd.heavy, mul, true)) setPS(e, PS.Free);
      }
      break;
    }
    case PS.Dodge: {
      const dur = 0.3; const t = pl.psT / dur;
      const wading = depth > 0.25 && !wadeFree;
      const distance = (wading ? 2.1 : 3.5) * (st.flags.gullfeather ? 1.25 : 1);
      const v = distance / dur * (t < 0.7 ? 1.25 : 0.42);
      wantVX = pl.atkDirX * v; wantVY = pl.atkDirY * v; accel = 1000;
      e.anim = 'roll'; e.frame = Math.min(4, Math.floor(t * 5));
      if (pl.psT >= dur) {
        setPS(e, PS.Free); if (st.flags.slip) pl.buffs.slip = 1.0;
        // buffered attack out of a roll comes out instantly
      }
      break;
    }
    case PS.Block: {
      e.anim = 'block'; e.frame = pl.psT < 0.06 ? 0 : 1;
      if (inp.aiming || ml > 0.2) e.face = Math.atan2(pl.aimY, pl.aimX);
      wantVX = inp.mx * RUN * speedMul * 0.35; wantVY = inp.my * RUN * speedMul * 0.35;
      if (take(BTN.DODGE)) { if (startDodge(w, e)) break; }
      if (take(BTN.ATK)) { const wd = WEAPONS[pl.char.gear.weapon.wc!]; pl.combo = 0; if (startAttack(w, e, wd.light[0], 1, false)) break; }
      if (!(inp.held & BTN.BLOCK) && pl.psT > 0.12) setPS(e, PS.Free);
      break;
    }
    case PS.Stun: {
      e.anim = 'hit'; e.frame = pl.psT < 0.1 ? 0 : 1;
      if (pl.psT >= 0.24) setPS(e, PS.Free);
      break;
    }
    case PS.Down: {
      e.anim = 'down'; e.frame = Math.min(4, Math.floor(pl.psT * 10));
      pl.downT -= dt;
      wantVX = inp.mx * 0.8; wantVY = inp.my * 0.8; // crawl
      if (pl.downT <= 0) revive(w, e, 0.25);
      break;
    }
    case PS.Washed: {
      e.anim = 'down'; e.frame = 4; e.invuln = 1;
      e.alpha = clamp(1 - (pl.psT - 0.8) / 1.2, 0, 1);
      if (pl.psT > 2.4) { e.alpha = 1; w.story.respawnAll(); }
      break;
    }
    case PS.Cast: {
      e.anim = 'cast'; e.frame = Math.min(3, Math.floor(pl.psT / Math.max(0.05, pl.channelNeed) * 3));
      wantVX = inp.mx * RUN * speedMul * 0.4; wantVY = inp.my * RUN * speedMul * 0.4;
      if (take(BTN.DODGE)) { if (startDodge(w, e)) break; }
      if (pl.psT >= pl.channelNeed + 0.12) setPS(e, PS.Free);
      break;
    }
    case PS.Channel: {
      e.anim = 'cast'; e.frame = 1 + (Math.floor(pl.psT * 6) % 2);
      const tgt = w.get(pl.useTarget);
      if (!(inp.held & BTN.USE) || !tgt || Math.hypot(tgt.x - e.x, tgt.y - e.y) > 3.3) { setPS(e, PS.Free); pl.channelT = 0; break; }
      pl.channelT += dt * (tgt.k === K.Player && st.flags.lifeline ? 2 : 1);
      if (tgt.k === K.Obj && tgt.data) { tgt.data.prog = pl.channelT; tgt.data.progT = w.time + 8; }
      if (pl.channelT >= pl.channelNeed) { pl.channelT = 0; if (tgt.k === K.Obj && tgt.data) tgt.data.prog = 0; setPS(e, PS.Free); interact(w, e, tgt, true); }
      break;
    }
    case PS.Fish: {
      e.anim = 'cast'; e.frame = pl.fish?.st === 'bite' || (pl.fish?.st === 'reel' && pl.fish.run) ? 2 : 1;
      const press = !!(inp.pressed & (BTN.USE | BTN.ATK)) || !!(pl as any).fishPress; (pl as any).fishPress = false;
      const r = fishTick(w, e, dt, press, !!(inp.held & (BTN.USE | BTN.ATK)) || !!(pl as any).fishHold); if (r) w.emit({ t: 'fish', s: r, slot: pl.slot, id: e.id });
      if ((inp.pressed & BTN.DODGE) || ml > 0.5) { fishStop(e); w.emit({ t: 'fish', s: 'stop', slot: pl.slot, id: e.id }); }
      break;
    }
    case PS.Sit: { e.anim = 'idle'; e.animT += dt; e.frame = -1; break; }
  }
  // velocity → movement
  if (pl.ps !== PS.Washed) {
    e.vx = approach(e.vx, wantVX, accel * dt); e.vy = approach(e.vy, wantVY, accel * dt);
    if (e.vx !== 0 || e.vy !== 0) {
      const bx = e.x, by = e.y; const assist = pl.ps === PS.Free && ml > 0.5; let vx = e.vx, vy = e.vy;
      // corner assist: pushing into the pocket of a hull or the corner of a rock goes nowhere, so after a moment slip along the one side that gives way (a flat wall, where both sides give, is left alone)
      if (assist && pa.slipT > 0) { pa.slipT -= dt; const c = Math.cos(pa.slipA), s = Math.sin(pa.slipA); vx = e.vx * c - e.vy * s; vy = e.vx * s + e.vy * c; }
      w.move(e, vx * dt, vy * dt);
      if (assist) {
        const want = Math.hypot(e.vx, e.vy) * dt, got = Math.hypot(e.x - bx, e.y - by);
        if (got < want * 0.25) { pa.stuckT = (pa.stuckT || 0) + dt; pa.slipT = 0; } else pa.stuckT = 0;
        if (pa.stuckT > 0.14 && want > 0) {
          const probe = (ang: number) => { const c = Math.cos(ang), s = Math.sin(ang); const px = e.x, py = e.y; w.move(e, (e.vx * c - e.vy * s) * dt, (e.vx * s + e.vy * c) * dt); const d = Math.hypot(e.x - px, e.y - py); e.x = px; e.y = py; return d > want * 0.55; };
          for (const a of [0.8, 1.35, 1.9]) { const l = probe(a), r = probe(-a); if (l !== r || (l && r && a > 1.6)) { pa.slipA = l && r ? (pa.slipA > 0 ? a : -a) : l ? a : -a; pa.slipT = 0.34; pa.stuckT = 0; break; } if (l && r) break; }
        }
      } else { pa.stuckT = 0; pa.slipT = 0; }
    }
  }
  // couch co-op leash is applied by the presenter via w.leash
  if (w.leash && pl.ps !== PS.Washed) {
    const L = w.leash; const sx = (e.x - e.y) * 16, sy = (e.x + e.y) * 8;
    const nx = clamp(sx, L.x0, L.x1), ny = clamp(sy, L.y0, L.y1);
    if (nx !== sx || ny !== sy) { const X = (nx / 16 + ny / 8) / 2, Y = (ny / 8 - nx / 16) / 2; w.move(e, X - e.x, Y - e.y); }
  }
  void TAU; void TEAM;
}
