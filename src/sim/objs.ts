// Projectiles, area effects, drops, interactable objects, NPCs, pets, turrets.
import { Ent, K, PS, TEAM, AS, BTN } from './ent';
import type { World } from './world';
import { clamp, angDiff, turnToward, TAU } from './util';
import { rollItem, type Item, MATS } from './items';
import { revive } from './player';
import { ENEMIES, jellyBurst } from './enemies';

export interface ProjOpts { speed?: number; dmg: number; poise?: number; kb?: number; pierce?: number; model: string; range?: number; crit?: number; critMul?: number; ricochet?: number; heavy?: boolean; lob?: boolean; tx?: number; ty?: number; flight?: number; aoe?: number; pool?: string; burn?: number; shock?: number; snare?: number; lure?: number }

export function spawnProj(w: World, owner: Ent, x: number, y: number, dx: number, dy: number, o: ProjOpts): Ent {
  const e = new Ent(); e.k = K.Proj; e.def = o.model; e.owner = owner.id; e.team = owner.team; e.x = x; e.y = y; e.z = 0.9; e.solid = false; e.r = 0.25;
  const l = Math.hypot(dx, dy) || 1; const sp = o.speed ?? 14;
  e.vx = (dx / l) * sp; e.vy = (dy / l) * sp; e.face = Math.atan2(dy, dx); e.dmg = o.dmg; e.ttl = (o.range ?? 12) / sp;
  e.data = { ...o, hitIds: [] as number[], sx: x, sy: y };
  if (o.lob) { e.ttl = o.flight ?? 0.9; e.vx = (o.tx! - x) / e.ttl; e.vy = (o.ty! - y) / e.ttl; e.z = 0.8; w.emit({ t: 'telegraph', x: o.tx, y: o.ty, a: o.aoe ?? 1.2, b: e.ttl, c: owner.team === TEAM.PLAYER ? 1 : 0 }); }
  return w.add(e);
}
export function spawnArea(w: World, def: string, x: number, y: number, r: number, ttl: number, owner: Ent | null): Ent {
  const e = new Ent(); e.k = K.Area; e.def = def; e.x = x; e.y = y; e.r = r; e.ttl = ttl; e.owner = owner ? owner.id : 0; e.team = owner ? owner.team : 0; e.solid = false; e.data = {};
  if (def === 'flare' || def === 'ward' || def === 'decoy' || def === 'lurelamp') e.data.lure = true;
  if (def === 'fire') { e.lightR = r * 2.4; e.lightC = [1, 0.6, 0.25]; }
  if (def === 'flare') { e.lightR = 9; e.lightC = [1, 0.5, 0.4]; }
  if (def === 'ward' || def === 'lurelamp') { e.lightR = 7; e.lightC = [0.3, 0.9, 0.8]; }
  return w.add(e);
}
export function dropLoot(w: World, kind: string, x: number, y: number, n: number, item: Item | null = null, minRar = 0): Ent {
  const e = new Ent(); e.k = K.Drop; e.def = 'drop'; e.s = kind; e.n = n; e.x = x; e.y = y; e.solid = false; e.r = 0.2; e.z = 0.3;
  const an = w.rng.range(0, TAU), sp = w.rng.range(1.5, 3.5); e.vx = Math.cos(an) * sp; e.vy = Math.sin(an) * sp; e.vz = 5;
  if (kind === 'gear') e.item = item ?? rollItem(w.rng, n, { minRar, luck: minRar ? 0.2 : 0 });
  else e.item = item;
  return w.add(e);
}
export function spawnObj(w: World, def: string, x: number, y: number, o: Partial<{ model: string; hp: number; r: number; use: string; hold: number; solid: boolean; data: any; tag: string; anim: string }> = {}): Ent {
  const e = new Ent(); e.k = K.Obj; e.def = def; e.x = x; e.y = y; e.model = o.model ?? ''; e.r = o.r ?? 0.4; e.solid = o.solid ?? false; e.mass = 99;
  e.maxHp = e.hp = o.hp ?? 0; e.data = { use: o.use ?? '', hold: o.hold ?? 0, ...(o.data ?? {}) }; e.s = o.tag ?? ''; e.anim = o.anim ?? 'idle';
  return w.add(e);
}
export function spawnNpc(w: World, id: string, model: string, x: number, y: number, name: string, face = 0.8): Ent {
  const e = new Ent(); e.k = K.Npc; e.def = id; e.model = model; e.x = x; e.y = y; e.r = 0.34; e.h = 1.7; e.face = face; e.team = TEAM.NONE; e.s = name; e.mass = 99; e.maxHp = 0;
  e.data = { homeX: x, homeY: y, face };
  return w.add(e);
}
export function spawnTurret(w: World, x: number, y: number, owner: Ent | null, ttl: number, dmg: number): Ent {
  const e = new Ent(); e.k = K.Turret; e.def = 'ballista'; e.model = 'ballista'; e.x = x; e.y = y; e.r = 0.45; e.team = TEAM.PLAYER; e.owner = owner ? owner.id : 0; e.ttl = ttl; e.dmg = dmg; e.maxHp = e.hp = 120; e.mass = 99; e.solid = true; e.t = 0.5;
  return w.add(e);
}
export function spawnPet(w: World, owner: Ent): Ent | null {
  const c = owner.pl!.char; if (!c.pet) return null;
  for (const o of w.ents) if (o.k === K.Pet && o.owner === owner.id) o.remove = true;
  const e = new Ent(); e.k = K.Pet; e.def = c.pet.type; e.model = c.pet.type; e.x = owner.x + 0.8; e.y = owner.y + 0.5; e.r = 0.25; e.h = 0.5; e.team = TEAM.PLAYER; e.owner = owner.id; e.mass = 0.6;
  e.maxHp = e.hp = Math.round((c.pet.type === 'crablet' ? 110 : 60) * (1 + c.pet.lvl * 0.18) * owner.pl!.stats.pet); e.data = { cd: 0, tgt: 0, st: 0 };
  return w.add(e);
}

function explode(w: World, x: number, y: number, r: number, dmg: number, owner: Ent | null, fire = true) {
  w.emit({ t: 'explode', x, y, a: r }); w.sfx('explode', x, y); w.emit({ t: 'shake', a: 0.9 });
  for (const t of w.near(x, y, r).slice()) {
    if (!t.alive || (t.k !== K.Enemy && t.k !== K.Player && t.k !== K.Obj && t.k !== K.Pet)) continue;
    if (t.k === K.Player && owner && owner.team === TEAM.PLAYER && !w.flags.duel) continue;
    w.damage(owner, t, { dmg: t.k === K.Player ? dmg * 0.4 : dmg, kb: 9, dx: t.x - x, dy: t.y - y, kind: 'fire', burn: fire ? 3 : 0, poise: 80, heavy: true });
  }
  if (fire) spawnArea(w, 'fire', x, y, r * 0.75, 4.5, owner);
}

function updateProj(w: World, e: Ent, dt: number) {
  const d = e.data; e.ttl -= dt; e.t += dt;
  e.x += e.vx * dt; e.y += e.vy * dt;
  if (d.lob) {
    const T = d.flight ?? 0.9; const k = 1 - e.ttl / T; e.z = 0.8 + Math.sin(k * Math.PI) * 3.2 - k * 0.8;
    if (e.ttl <= 0) { projLand(w, e); e.remove = true; }
    return;
  }
  if (w.zone.solidAt(e.x, e.y) === 1) { w.emit({ t: 'burst', x: e.x, y: e.y, s: 'spark' }); w.sfx('harpoon_hit', e.x, e.y, 0.5); e.remove = true; return; }
  const src = w.get(e.owner) ?? null;
  for (const t of w.near(e.x, e.y, 0.35).slice()) {
    if (!t.alive || t.id === e.owner || d.hitIds.includes(t.id)) continue;
    const breakable = t.k === K.Obj && t.maxHp > 0 && t.data?.breakable;
    const hostile = e.team !== t.team && t.team !== 0 && !(e.team === TEAM.BIRD && t.team === TEAM.BLOOM);
    if (!(hostile || breakable || (t.k === K.Player && w.flags.duel && t.id !== e.owner))) continue;
    if (t.k !== K.Enemy && t.k !== K.Player && t.k !== K.Pet && t.k !== K.Turret && !breakable) continue;
    if (t.ai && t.ai.st === AS.Hidden && !t.data?.hittableHidden) continue;
    d.hitIds.push(t.id);
    const crit = d.crit ? w.rng.chance(d.crit) : false;
    const dealt = w.damage(src, t, { dmg: e.dmg * (crit ? d.critMul ?? 1.6 : 1), poise: d.poise ?? 10, kb: d.kb ?? 3, dx: e.vx, dy: e.vy, kind: 'proj', crit, hitstop: 0.04, heavy: d.heavy, burn: d.burn, shock: d.shock, snare: d.snare });
    if (dealt > 0 && src && src.pl) { src.pl.combatT = 0; w.emit({ t: 'shake', a: 0.15, slot: src.pl.slot }); }
    w.sfx('harpoon_hit', e.x, e.y);
    if (d.ricochet > 0) {
      let best: Ent | null = null, bd = 49;
      for (const o of w.near(e.x, e.y, 7)) { if (!o.alive || o.k !== K.Enemy || d.hitIds.includes(o.id) || o.team === e.team) continue; const dd = (o.x - e.x) ** 2 + (o.y - e.y) ** 2; if (dd < bd) { bd = dd; best = o; } }
      if (best) { const sp = Math.hypot(e.vx, e.vy); const l = Math.sqrt(bd) || 1; e.vx = (best.x - e.x) / l * sp; e.vy = (best.y - e.y) / l * sp; e.face = Math.atan2(e.vy, e.vx); d.ricochet--; e.ttl = Math.max(e.ttl, 0.5); continue; }
    }
    if ((d.pierce ?? 0) <= 0) { e.remove = true; return; }
    d.pierce--;
  }
  if (e.ttl <= 0) e.remove = true;
}
function projLand(w: World, e: Ent) {
  const d = e.data; const src = w.get(e.owner) ?? null; const r = d.aoe ?? 1.2;
  if (d.model === 'flask') { w.sfx('fire_whoosh', e.x, e.y); w.emit({ t: 'burst', x: e.x, y: e.y, s: 'fire' }); const a = spawnArea(w, 'fire', e.x, e.y, r, d.burn ?? 4, src); a.dmg = e.dmg; for (const t of w.near(e.x, e.y, r).slice()) if (t.alive && src && w.hostile(src, t)) w.damage(src, t, { dmg: e.dmg, kind: 'fire', burn: 3, poise: 15 }); return; }
  if (d.model === 'flare') { w.sfx('flare', e.x, e.y); w.emit({ t: 'flashbang', x: e.x, y: e.y, a: 1 }); spawnArea(w, 'flare', e.x, e.y, 1, d.lure ?? 5, src); for (const t of w.near(e.x, e.y, 4.5).slice()) if (t.alive && t.k === K.Enemy && src && w.hostile(src, t)) { w.damage(src, t, { dmg: e.dmg, kind: 'fire', poise: 50, burn: d.burn ?? 0 }); t.dazzle = 4; } return; }
  if (d.model === 'ink') { w.sfx('splash', e.x, e.y); spawnArea(w, 'ink', e.x, e.y, 3, 4.5, src); return; }
  // enemy spit etc.
  w.sfx('splash', e.x, e.y); w.emit({ t: 'burst', x: e.x, y: e.y, s: 'poison' });
  for (const t of w.near(e.x, e.y, r).slice()) { if (!t.alive || !src || !w.hostile(src, t) || (t.k !== K.Player && t.k !== K.Enemy && t.k !== K.Pet)) continue; w.damage(src, t, { dmg: e.dmg, kind: 'proj', poison: 2, kb: 2, dx: t.x - e.x, dy: t.y - e.y }); }
  if (d.pool === 'acid') spawnArea(w, 'acid', e.x, e.y, r, 2.6, src);
}

function updateArea(w: World, e: Ent, dt: number) {
  e.ttl -= dt; e.t += dt;
  const src = w.get(e.owner) ?? null;
  const tick = Math.floor(e.t * 2) !== Math.floor((e.t - dt) * 2);
  switch (e.def) {
    case 'fire':
      if (w.depthAt(e.x, e.y) > 0.08) { e.ttl = Math.min(e.ttl, 0.3); }
      if (tick) for (const t of w.near(e.x, e.y, e.r).slice()) {
        if (!t.alive) continue;
        if (t.k === K.Enemy || t.k === K.Pet || (t.k === K.Player && (e.team !== TEAM.PLAYER || w.flags.duel))) { if (t.flying && t.z > 1) continue; t.burn = Math.max(t.burn, 2); t.burnBy = e.owner; w.damage(src, t, { dmg: t.k === K.Player ? 5 : Math.max(4, e.dmg * 0.35), kind: 'fire', poise: 4 }); }
        else if (t.k === K.Obj && t.def === 'barrel_oil') w.damage(src, t, { dmg: 99, kind: 'fire' });
      }
      if (tick) for (const o of w.ents) if (o.k === K.Area && o.def === 'oil' && o.alive && Math.hypot(o.x - e.x, o.y - e.y) < o.r + e.r) { o.def = 'fire'; o.ttl = 5; o.t = 0; o.owner = e.owner; o.team = e.team; o.dmg = e.dmg; o.lightR = o.r * 2.4; o.lightC = [1, 0.6, 0.25]; w.sfx('fire_whoosh', o.x, o.y); }
      break;
    case 'acid':
      if (tick) for (const t of w.near(e.x, e.y, e.r).slice()) { if (!t.alive || t.def === 'jelly' || t.def === 'spitter' || (t.flying && t.z > 1)) continue; if (t.k === K.Player || t.k === K.Pet || t.k === K.Enemy) { t.poison = Math.max(t.poison, 1.5); if (t.k !== K.Enemy) w.damage(src, t, { dmg: t.k === K.Player ? 4 : 6, kind: 'poison' }); } }
      break;
    case 'oil':
      if (tick) for (const t of w.near(e.x, e.y, e.r)) if (t.alive && (t.k === K.Enemy || t.k === K.Player)) { t.oil = 2; if (t.k === K.Enemy) t.slow = Math.max(t.slow, 1); if (t.burn > 0) { e.def = 'fire'; e.ttl = 5; e.t = 0; e.team = TEAM.PLAYER; e.dmg = e.dmg || 40; e.lightR = e.r * 2.4; e.lightC = [1, 0.6, 0.25]; w.sfx('fire_whoosh', e.x, e.y); break; } }
      break;
    case 'ward': case 'lurelamp':
      if (tick) for (const t of w.near(e.x, e.y, 5)) { if (!t.alive) continue; if (t.k === K.Enemy && t.team !== TEAM.PLAYER) t.slow = Math.max(t.slow, 0.8); else if (t.pl) t.pl.buffs.ward = 0.8; }
      break;
    case 'ink':
      if (tick) for (const t of w.near(e.x, e.y, e.r)) { if (!t.alive) continue; if (t.k === K.Enemy && t.ai && !t.ai.boss) { t.ai.tgt = 0; t.ai.alert = 0; t.ai.seenT = 99; t.slow = 1; if (t.ai.st === AS.Chase || t.ai.st === AS.Circle) t.ai.st = AS.Suspect; } else if (t.pl) t.pl.buffs.ink = 1.2; }
      break;
    case 'tele':
      if (e.ttl <= 0 && e.data.dmg) { w.emit({ t: 'slam', x: e.x, y: e.y, a: e.r }); w.sfx(e.data.sfx ?? 'explode', e.x, e.y, 0.7); w.emit({ t: 'shake', a: 0.5 }); for (const t of w.near(e.x, e.y, e.r).slice()) if (t.alive && src && w.hostile(src, t) && (t.k === K.Player || t.k === K.Pet) && !(t.flying)) w.damage(src, t, { dmg: e.data.dmg, kind: 'slam', kb: 6, dx: t.x - e.x, dy: t.y - e.y, heavy: true, shock: e.data.shock, unblockable: e.data.unblockable }); if (e.data.then) e.data.then(w, e); }
      break;
    case 'haulmark':
      if (w.zone.id !== e.data.zone) break;
      for (const p of w.players) if (p.alive && p.pl!.ps === PS.Free && Math.hypot(p.x - e.x, p.y - e.y) < 1.2 && (e.data.brass || p.pl!.char.haul.length < p.pl!.stats.haulMax)) { const c = p.pl!.char; if (e.data.brass) { c.brass += e.data.brass; w.emit({ t: 'toast', s: `<span class="gold">+${e.data.brass}◈</span> recovered`, slot: p.pl!.slot }); e.data.brass = 0; w.sfx('coin', e.x, e.y); } const had = e.data.haul.length; while (e.data.haul.length && c.haul.length < p.pl!.stats.haulMax) c.haul.push(e.data.haul.pop()); if (had) { w.sfx('pickup', e.x, e.y); w.emit({ t: 'toast', s: 'Haul recovered', slot: p.pl!.slot }); } { const ow = w.get(e.owner); const oc = ow?.pl?.char as any; if (oc && oc.lost) { if (!e.data.haul.length) oc.lost = null; else { oc.lost.brass = 0; oc.lost.haul = e.data.haul.slice(); } } } if (!e.data.haul.length) e.remove = true; }
      break;
  }
  if (e.ttl <= 0) e.remove = true;
}

function updateDrop(w: World, e: Ent, dt: number) {
  e.t += dt;
  if (e.z > 0 || e.vz > 0) { e.vz -= 22 * dt; e.z += e.vz * dt; e.x += e.vx * dt; e.y += e.vy * dt; if (w.zone.solidAt(e.x, e.y)) { e.x -= e.vx * dt; e.y -= e.vy * dt; e.vx = e.vy = 0; } if (e.z <= 0) { e.z = 0; e.vz = 0; e.vx = e.vy = 0; } return; }
  if (e.t < 0.35) return;
  let best: Ent | null = null, bd = e.s === 'gear' ? 1.3 : 2.6;
  for (const p of w.players) { if (!p.alive || p.pl!.ps === PS.Down || p.pl!.ps === PS.Washed) continue; if (e.owner && e.owner !== p.pl!.slot + 1) continue; const d = Math.hypot(p.x - e.x, p.y - e.y); if (d < bd) { bd = d; best = p; } }
  // otters fetch
  if (!best && e.s !== 'gear') for (const o of w.ents) if (o.k === K.Pet && o.def === 'otter' && o.alive && Math.hypot(o.x - e.x, o.y - e.y) < 0.8) { best = w.get(o.owner) ?? null; bd = 0; }
  if (!best) { if (e.t > 120 && e.s !== 'gear') e.remove = true; return; }
  if (bd > 0.55) { const k = Math.min(1, dt * 9); e.x += (best.x - e.x) * k; e.y += (best.y - e.y) * k; return; }
  const pl = best.pl!, c = pl.char;
  if (e.s === 'gear') {
    if (c.bag.length >= 30) { if ((w.tick % 120) === 0) w.emit({ t: 'toast', s: 'Bag full', slot: pl.slot }); return; }
    c.bag.push(e.item!); w.emit({ t: 'loot', x: e.x, y: e.y, s: e.item!.name, a: e.item!.rar, slot: pl.slot, o: e.item }); w.sfx(e.item!.rar >= 2 ? 'equip' : 'pickup', e.x, e.y);
  } else if (e.s === 'brass') { for (const p of w.players) p.pl!.char.brass += e.n; w.emit({ t: 'brass', x: e.x, y: e.y, a: e.n, slot: pl.slot }); w.sfx('coin', e.x, e.y, 0.6); }
  else { for (const p of w.players) p.pl!.char.mats[e.s] = (p.pl!.char.mats[e.s] ?? 0) + e.n; w.emit({ t: 'mat', x: e.x, y: e.y, s: MATS[e.s] ?? e.s, a: e.n, slot: pl.slot }); w.sfx('pickup', e.x, e.y, 0.6); }
  e.remove = true;
}

function updateTurret(w: World, e: Ent, dt: number) {
  if (!e.alive) { e.remove = true; w.emit({ t: 'break', x: e.x, y: e.y, s: 'box' }); return; }
  if (e.ttl > 0 && e.ttl < 1e8) { e.ttl -= dt; if (e.ttl <= 0) { e.remove = true; w.emit({ t: 'burst', x: e.x, y: e.y, s: 'sand' }); return; } }
  e.t -= dt;
  let best: Ent | null = null, bd = 10.5;
  for (const t of w.near(e.x, e.y, 10.5)) { if (!t.alive || t.k !== K.Enemy || t.team === TEAM.PLAYER) continue; if (t.ai && (t.ai.st === AS.Hidden)) continue; const d = Math.hypot(t.x - e.x, t.y - e.y); if (d < bd && w.los(e.x, e.y, t.x, t.y, true)) { bd = d; best = t; } }
  if (best) {
    e.face = turnToward(e.face, Math.atan2(best.y - e.y, best.x - e.x), 6 * dt);
    if (e.t <= 0 && Math.abs(angDiff(e.face, Math.atan2(best.y - e.y, best.x - e.x))) < 0.2) {
      e.t = 1.5; e.anim = 'atk'; e.animT = 0; const lead = bd / 24;
      spawnProj(w, e, e.x, e.y, best.x + best.vx * lead - e.x, best.y + best.vy * lead - e.y, { speed: 24, dmg: e.dmg, poise: 30, kb: 5, pierce: 1, model: 'bolt', range: 12 });
      w.sfx('ballista', e.x, e.y);
    }
  }
  if (e.anim === 'atk') { e.animT += dt; if (e.animT > 0.25) { e.anim = 'idle'; e.animT = 0; } }
}

function updatePet(w: World, e: Ent, dt: number) {
  const owner = w.get(e.owner);
  if (!owner || owner.remove) { e.remove = true; return; }
  const d = e.data; const c = owner.pl!.char; const pet = c.pet;
  if (!pet) { e.remove = true; return; }
  if (!e.alive) { // knocked out: recovers after a while
    e.anim = 'sleep' in ({ otter: 1 } as any) && e.def === 'otter' ? 'sleep' : 'sit'; e.animT += dt; e.frame = -1; e.t += dt; e.x = e.px; e.y = e.py;
    if (e.t > (owner.pl!.stats.flags.kennel ? 8 : 16)) { e.alive = true; e.hp = e.maxHp * 0.6; w.emit({ t: 'heal', x: e.x, y: e.y, a: 1, id: e.id }); }
    return;
  }
  d.cd -= dt;
  // the whistle: each animal has one trick it will do on command
  const opl = owner.pl!; if (opl.petCd > 0) opl.petCd -= dt;
  // in a scrap the strike button sends your animal in: it bowls over a rival that has curled up, and is wasted on one about to pounce
  { const rival = w.ents.find((o) => o.data?.spar === e.id && o.alive); if (rival) { d.goCd = (d.goCd ?? 0) - dt;
    if (opl.input && (opl.input.pressed & BTN.ATK) && d.goCd <= 0 && owner.alive && e.alive) {
      d.goCd = 3; const b2 = (6 + pet.lvl * 3.2) * opl.stats.pet; const a2 = Math.atan2(rival.y - e.y, rival.x - e.x); e.kx += Math.cos(a2) * 5; e.ky += Math.sin(a2) * 5; e.anim = 'atk'; e.animT = 0; w.sfx('swing_light', e.x, e.y);
      if (rival.data.hunk > 0) { rival.data.hunk = 0; rival.stagT = 2.6; w.damage(e, rival, { dmg: b2 * 3.2, kind: 'melee', heavy: true }); w.emit({ t: 'slam', x: rival.x, y: rival.y, a: 1 }); w.sfx('stagger', rival.x, rival.y); w.emit({ t: 'bark', id: e.id, s: 'Bowled it over!', x: e.x, y: e.y }); }
      else if (rival.data.wind > 0) w.emit({ t: 'bark', id: e.id, s: 'Too eager...', x: e.x, y: e.y });
      else w.damage(e, rival, { dmg: b2 * 1.1, kind: 'melee' });
    } } }
  if (opl.input && (opl.input.pressed & BTN.PET) && opl.petCd <= 0 && owner.alive) {
    let t2: Ent | undefined = w.get(d.tgt); if (!t2 || !t2.alive) { let bd = 9; for (const t of w.near(owner.x, owner.y, 9)) { if (!t.alive || t.k !== K.Enemy || !w.hostile(e, t)) continue; const dd = Math.hypot(t.x - owner.x, t.y - owner.y); if (dd < bd) { bd = dd; t2 = t; } } }
    const base = (6 + pet.lvl * 3.2) * opl.stats.pet; const spar = t2 && t2.data?.spar ? t2 : null; const caught = !!spar && spar.data.wind > 0;
    if (e.def === 'crablet') {
      opl.petCd = spar || w.ents.some((o) => o.data?.spar === e.id) ? 7 : 14; d.shell = w.time + (opl.petCd === 7 ? 1.6 : 5); e.data.shell = d.shell; w.sfx('block', e.x, e.y); w.emit({ t: 'ring', x: e.x, y: e.y, a: 6 }); w.emit({ t: 'bark', id: e.id, s: 'Shell up!', x: e.x, y: e.y });
      for (const t of w.near(e.x, e.y, 6)) if (t.alive && t.k === K.Enemy && t.ai && !t.ai.boss && w.hostile(e, t)) { t.ai.tgt = e.id; t.ai.alert = 1; }
    } else if (t2) {
      opl.petCd = spar ? 6 : 11; const a = Math.atan2(t2.y - e.y, t2.x - e.x);
      if (caught) { spar!.data.wind = 0; spar!.z = 0; spar!.stagT = 2.4; w.damage(e, spar!, { dmg: base * 3, kind: 'melee' }); w.emit({ t: 'stagger', x: spar!.x, y: spar!.y, id: spar!.id }); w.sfx('stagger', spar!.x, spar!.y); } w.emit({ t: 'dust', x: e.x, y: e.y, a: 5 });
      const nx = t2.x - Math.cos(a) * (t2.r + 0.5), ny = t2.y - Math.sin(a) * (t2.r + 0.5); if (w.zone.free(nx, ny, 0.25)) { e.x = nx; e.y = ny; }
      e.face = a; e.anim = 'atk'; e.animT = 0; d.st = 0.35; d.tgt = t2.id; d.cd = 0.8;
      if (e.def === 'otter') { w.damage(e, t2, { dmg: base * 2.4, poise: 26, kb: 2, kind: 'melee', snare: 2.2 }); w.emit({ t: 'bark', id: e.id, s: 'Snatch!', x: e.x, y: e.y }); }
      else { w.damage(e, t2, { dmg: base * 2.8, poise: t2.ai && t2.ai.boss ? 45 : 999, kb: 3, kind: 'melee', noCrit: true }); w.emit({ t: 'bark', id: e.id, s: 'Dive!', x: e.x, y: e.y }); }
      w.sfx('pet_happy', e.x, e.y);
    } else { w.emit({ t: 'bark', id: e.id, s: '?', x: e.x, y: e.y }); opl.petCd = 1; w.sfx('pet_happy', e.x, e.y, 0.5); }
  }
  const od = Math.hypot(owner.x - e.x, owner.y - e.y);
  if (od > 16) { e.x = owner.x + 0.6; e.y = owner.y + 0.6; }
  let tgt = w.get(d.tgt);
  if (!tgt || !tgt.alive || Math.hypot(tgt.x - owner.x, tgt.y - owner.y) > 9) {
    tgt = undefined; d.tgt = 0; let bd = 7.5;
    for (const t of w.near(owner.x, owner.y, 7.5)) { if (!t.alive || t.k !== K.Enemy || !w.hostile(e, t) || (t.ai && (t.ai.st === AS.Hidden || t.ai.st === AS.Idle || t.ai.st === AS.Wander))) continue; let dd = Math.hypot(t.x - e.x, t.y - e.y); if (e.def === 'puffin' && (t.flying || t.def === 'w_harp' || t.def === 'spitter')) dd -= 5; if (dd < bd) { bd = dd; tgt = t; } }
    if (tgt) d.tgt = tgt.id;
  }
  const speed = e.def === 'otter' ? 6.4 : e.def === 'puffin' ? 5.8 : 4.6;
  let gx = owner.x - Math.cos(owner.face) * 1.1 + 0.5, gy = owner.y - Math.sin(owner.face) * 1.1 + 0.5, want = od > 1.8;
  // otter fetches loot
  if (!tgt && e.def === 'otter') for (const dr of w.ents) if (dr.k === K.Drop && dr.alive && dr.s !== 'gear' && dr.z <= 0 && Math.hypot(dr.x - e.x, dr.y - e.y) < 9) { gx = dr.x; gy = dr.y; want = true; break; }
  if (tgt) {
    const td = Math.hypot(tgt.x - e.x, tgt.y - e.y) - tgt.r;
    if (td > 0.9) { gx = tgt.x; gy = tgt.y; want = true; }
    else {
      want = false; e.face = Math.atan2(tgt.y - e.y, tgt.x - e.x);
      if (d.cd <= 0) {
        d.cd = e.def === 'otter' ? 0.9 : 1.2; e.anim = 'atk'; e.animT = 0; d.st = 0.3;
        const dmg = (6 + pet.lvl * 3.2) * owner.pl!.stats.pet * (e.def === 'puffin' ? 1.3 : e.def === 'crablet' ? 0.8 : 1);
        w.damage(e, tgt, { dmg, poise: e.def === 'crablet' ? 14 : 6, kb: 1.5, kind: 'melee' });
        if (e.def === 'crablet' && tgt.ai && !tgt.ai.boss) tgt.ai.tgt = e.id; // taunt
        pet.xp += 1; if (pet.xp >= 30 + pet.lvl * 25 && pet.lvl < 10 && !w.ents.some((o) => o.data?.spar === e.id)) { pet.xp = 0; pet.lvl++; w.emit({ t: 'toast', s: pet.name + ' grew stronger', slot: owner.pl!.slot }); w.sfx('pet_happy', e.x, e.y); e.maxHp = Math.round(e.maxHp * 1.12); e.hp = e.maxHp; }
      }
    }
  }
  if (d.st > 0) { d.st -= dt; e.animT += dt; e.frame = -1; return; }
  if (want) {
    const dx = gx - e.x, dy = gy - e.y; const l = Math.hypot(dx, dy) || 1; const sp = Math.min(speed, l * 6);
    w.move(e, dx / l * sp * dt, dy / l * sp * dt); e.face = Math.atan2(dy, dx); e.anim = 'move'; e.animT += dt; e.frame = -1; e.t = 0;
  } else { e.t += dt; e.anim = e.t > 4 && !tgt ? 'sit' : 'idle'; e.animT += dt; e.frame = -1; }
  if (e.hp < e.maxHp && !tgt) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.05 * dt);
}

function updateNpc(w: World, e: Ent, dt: number) {
  const d = e.data; e.animT += dt;
  if (d.walk) { // scripted walk
    const dx = d.walk.x - e.x, dy = d.walk.y - e.y; const l = Math.hypot(dx, dy);
    d.walk.t = (d.walk.t ?? 0) + dt;
    if (l < 0.3 || (d.walk.max && d.walk.t > d.walk.max)) { d.homeX = e.x; d.homeY = e.y; if (d.walk.face !== undefined) d.face = d.walk.face; d.walk = null; e.anim = 'idle'; return; }
    const sp = d.walk.speed ?? 2.6; w.move(e, dx / l * sp * dt, dy / l * sp * dt); e.face = Math.atan2(dy, dx); e.anim = 'run'; e.frame = -1; return;
  }
  e.anim = d.pose ?? 'idle'; e.frame = d.poseFrame ?? -1;
  const p = w.nearestPlayer(e.x, e.y, 5);
  if (p && !d.pose) e.face = turnToward(e.face, Math.atan2(p.y - e.y, p.x - e.x), 4 * dt); else if (!d.pose) e.face = turnToward(e.face, d.face, 2 * dt);
}

function updateObj(w: World, e: Ent, dt: number) {
  e.animT += dt;
  if (!e.alive) {
    // broken
    if (e.def === 'barrel_oil') { if (e.data.lastKind === 'fire' || e.data.lastKind === 'shock') explode(w, e.x, e.y, 2.6, 60, w.get(e.owner) ?? null); else { const a = spawnArea(w, 'oil', e.x, e.y, 2.4, 14, w.get(e.owner) ?? null); a.dmg = 60; w.sfx('splash', e.x, e.y); w.sfx('break_wood', e.x, e.y); w.emit({ t: 'burst', x: e.x, y: e.y, s: 'ink' }); if (!w.story.hints.oil) { w.story.hints.oil = 1; w.emit({ t: 'hint', s: 'Spilled lamp-oil slows whatever wades through it — and one spark sets the whole slick alight.' }); } } }
    else if (e.def === 'barrel') { w.emit({ t: 'burst', x: e.x, y: e.y, s: 'water' }); w.sfx('splash', e.x, e.y); for (const t of w.near(e.x, e.y, 3)) if (t.alive) t.wet = Math.max(t.wet, 6); }
    else if (e.def === 'box') {
      w.sfx('break_wood', e.x, e.y); const r = w.rng.next();
      if (r < 0.5) dropLoot(w, 'brass', e.x, e.y, w.rng.int(2, 7)); else if (r < 0.75) dropLoot(w, w.rng.pick(['timber', 'iron', 'oil']), e.x, e.y, 1);
      if (e.data.loot) for (const l of e.data.loot) dropLoot(w, l[0], e.x, e.y, l[1]);
    } else if (e.def === 'lantern') { w.story.onLanternDown(); }
    w.story.onBreak(e);
    e.remove = true; return;
  }
  if (e.def === 'lantern' || e.def === 'lamp') { /* static */ }
}

export function updateMisc(w: World, e: Ent, dt: number) {
  switch (e.k) {
    case K.Proj: updateProj(w, e, dt); break;
    case K.Area: updateArea(w, e, dt); break;
    case K.Drop: updateDrop(w, e, dt); break;
    case K.Turret: updateTurret(w, e, dt); break;
    case K.Pet: updatePet(w, e, dt); break;
    case K.Npc: updateNpc(w, e, dt); break;
    case K.Obj: updateObj(w, e, dt); break;
  }
}

// ------------------------------------------------------------------ interaction
export function findInteract(w: World, e: Ent) {
  const pl = e.pl!; pl.prompt = ''; pl.promptId = 0;
  if (pl.ps !== PS.Free && pl.ps !== PS.Channel) return;
  let bd = 1e9;
  const consider = (id: number, d: number, text: string) => { if (d < bd) { bd = d; pl.promptId = id; pl.prompt = text; } };
  for (const p of w.players) if (p !== e && p.pl!.ps === PS.Down) { const d = Math.hypot(p.x - e.x, p.y - e.y); if (d < 2) consider(p.id, d - 3, 'Haul up ' + p.pl!.char.name); }
  for (const o of w.near(e.x, e.y, 3.4)) {
    if (!o.alive || o === e) continue;
    const d = Math.hypot(o.x - e.x, o.y - e.y) - o.r;
    if (o.k === K.Obj && o.data?.use) { if (d < (o.data.use === 'beacon' && o.data.hold ? 2.2 : 1.5)) { const t = w.story.promptFor(o, e); if (t) consider(o.id, d + (o.data.use === 'rest' ? 0.7 : o.data.use === 'cards' ? 0.6 : o.data.use === 'read' ? -0.6 : 0), (o.data.hold ?? 0) >= 0.5 ? 'Hold: ' + t : t); } }
    else if (o.k === K.Npc && d < 1.7) { const t = w.story.npcPrompt(o, e); if (t) consider(o.id, d + (o.def.startsWith('folk') ? 1.4 : 0.2), t); }
  }
  const z = w.zone;
  for (let i = 0; i < z.exits.length; i++) { const x = z.exits[i]; const d = Math.hypot(x.x - e.x, x.y - e.y); if (d < x.r + 0.6) { const ok = w.story.exitOpen(x); if (ok !== '') consider(-1 - i, d - 0.5, ok === true ? x.label : ok); } }
}

export function interact(w: World, e: Ent, tgt?: Ent, done = false) {
  const pl = e.pl!;
  if (!tgt) {
    if (pl.promptId < 0) { const x = w.zone.exits[-1 - pl.promptId]; if (w.wantZone) return; if (x && w.story.exitOpen(x) === true) { w.wantZone = { id: x.to, x: x.tx, y: x.ty }; w.zoneT = 0; w.emit({ t: 'fade', a: 0.35 }); w.sfx('door'); } else w.emit({ t: 'deny', slot: pl.slot }); return; }
    tgt = w.get(pl.promptId); if (!tgt) return;
  }
  if (tgt.k === K.Player) {
    if (tgt.pl!.ps !== PS.Down) return;
    if (!done) { pl.ps = PS.Channel; pl.psT = 0; pl.useTarget = tgt.id; pl.channelT = 0; pl.channelNeed = 1.6; return; }
    revive(w, tgt, pl.stats.flags.lifeline ? 1 : 0.4); return;
  }
  if (tgt.k === K.Npc) { w.story.talk(tgt, e); return; }
  if (tgt.k !== K.Obj) return;
  const hold = tgt.data.hold ?? 0;
  if (hold > 0 && !done) { pl.ps = PS.Channel; pl.psT = 0; pl.useTarget = tgt.id; pl.channelT = tgt.data.progT > w.time ? Math.min(hold * 0.9, tgt.data.prog ?? 0) : 0; pl.channelNeed = hold; return; } // a knocked hand picks up where it left off
  w.story.use(tgt, e);
  void BTN; void clamp; void ENEMIES; void jellyBurst;
}
