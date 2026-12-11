// Companions: the active pet that fights beside you, summoned allies, taming and training.
import { G } from './state.js';
import { PETS, PET_ABILITY, MON, hpStd, ITEMS } from './data.js';
import { damage, heal, addStatus, updateStatuses, foesOf, spawnProj, spawnZone, addFx, burst, floater, part, moveEnt, applyKnockback, canAct, speedMult, statusParticles, statusPips, nearestFoe } from './combat.js';
import { rand, chance, clamp, dist, angDiff, pick } from './util.js';
import { sfx, sfxAt } from './snd.js';
import { spr, tinted, addGlow, hpBar, text as drawText } from './render.js';
import { chainFrom } from './player.js';

export const petMaxHp = (pet) => Math.round(PETS[pet.sp].hp * (1 + 0.14 * (pet.lvl - 1)) + (pet.tr.hp || 0) * 8);
export const petAtk = (pet) => PETS[pet.sp].atk * (1 + 0.13 * (pet.lvl - 1)) + (pet.tr.atk || 0) * 1.2;
export const petSpd = (pet) => PETS[pet.sp].spd + (pet.tr.spd || 0);
export const petXpNext = (lvl) => Math.round(50 * Math.pow(1.2, lvl - 1));
export function newPet(sp, lvl = 1) { return { sp, name: PETS[sp].name, lvl, xp: 0, tr: { hp: 0, atk: 0, spd: 0 }, bond: 0 }; }
export function activePet() { const p = G.player; return p && p.activePet >= 0 ? p.pets[p.activePet] : null; }

export function addPet(sp, lvl = 1, quiet) {
  const p = G.player;
  if (p.pets.length >= 8) { G.toast && G.toast('Your stable is full (8). Release a companion at the Beastkeeper.', 'warn'); return null; }
  const pet = newPet(sp, lvl);
  p.pets.push(pet);
  if (p.activePet < 0) { p.activePet = p.pets.length - 1; spawnPetEntity(); }
  if (!quiet) { G.toast && G.toast(`${pet.name} joined you!`, 'quest', 'pet'); sfx('tame'); }
  if (G.onPet) G.onPet(pet);
  return pet;
}
export function setActivePet(i) {
  const p = G.player;
  p.activePet = i;
  spawnPetEntity();
}
export function petGainXp(n) {
  const pet = activePet(); if (!pet) return;
  const cap = Math.max(1, G.player.level);
  if (pet.lvl >= cap && pet.xp >= petXpNext(pet.lvl)) return;
  pet.xp += n;
  while (pet.xp >= petXpNext(pet.lvl) && pet.lvl < cap) {
    pet.xp -= petXpNext(pet.lvl); pet.lvl++;
    const def = PETS[pet.sp];
    if (G.pet) { G.pet.syncStats(); G.pet.hp = G.pet.maxHp; floater(G.pet.x, G.pet.y, 'PET LV ' + pet.lvl, '#6cc56a', { z: 26 }); burst(G.pet.x, G.pet.y, 10, ['#6cc56a', '#fdeeb0'], 14, 3); }
    if (def.evo && pet.lvl >= def.evoAt) {
      const old = pet.name === def.name;
      pet.sp = def.evo; if (old) pet.name = PETS[pet.sp].name;
      G.toast && G.toast(`Your companion evolved into ${PETS[pet.sp].name}!`, 'quest', 'pet');
      sfx('levelup'); spawnPetEntity();
      if (G.pet) { addFx({ kind: 'beam', x: G.pet.x, y: G.pet.y, col: '#6cc56a', life: 1, w: 7, h: 110 }); }
    }
  }
}
// feed a treat/food: +1 to a stat, capped by level
export function feedPet(pet, matId) {
  const it = ITEMS[matId];
  const p = G.player;
  if (!it || !(p.mats[matId] > 0)) return false;
  const stat = it.treat || (matId === 'treat' ? pick(['hp', 'atk', 'spd']) : null);
  if (!stat) return false;
  const total = pet.tr.hp + pet.tr.atk + pet.tr.spd;
  if (total >= pet.lvl * 2) { G.toast && G.toast(`${pet.name} is full. Level up to train more.`, 'warn'); sfx('uiError'); return false; }
  p.mats[matId]--; pet.tr[stat]++; pet.bond = Math.min(100, (pet.bond || 0) + 4);
  if (G.pet && activePet() === pet) { G.pet.syncStats(); burst(G.pet.x, G.pet.y, 10, ['#e58fb0', '#fdeeb0'], 8, 2); floater(G.pet.x, G.pet.y, '+1 ' + stat.toUpperCase(), '#e58fb0', { z: 24 }); }
  sfx('heal', { vol: 0.5 });
  return stat;
}

// ---- ally entity ------------------------------------------------------------------------------------------
const ALLY = {
  syncStats() {
    if (!this.pet) return;
    const m = G.player.stats.petMult || 1;
    const old = this.maxHp || 0;
    this.maxHp = Math.round(petMaxHp(this.pet) * m * (1 + G.player.level * 0.06));
    if (old) this.hp = Math.min(this.maxHp, this.hp + Math.max(0, this.maxHp - old)); else this.hp = this.maxHp;
    this.atk = petAtk(this.pet) * m;
    this.spd = 3.6 + petSpd(this.pet) * 0.12;
  },
  update(dt) {
    this.animT += dt;
    if (this.flash > 0) this.flash -= dt;
    const p = G.player;
    if (this.life !== undefined) { this.life -= dt; if (this.life <= 0) { this.dead = true; this.gone = true; burst(this.x, this.y, 8, ['#fdeeb0', '#ffffff'], 10, 2); return; } }
    if (this.dead) { // downed pet revives after a while
      if (this.pet) { this.reviveT -= dt; if (this.reviveT <= 0 && !p.dead) { this.dead = false; this.hp = this.maxHp * 0.5; this.x = p.x; this.y = p.y; this.st = {}; floater(this.x, this.y, this.pet.name.toUpperCase() + ' RETURNS', '#6cc56a'); } }
      return;
    }
    updateStatuses(this, dt); if (this.dead) return;
    statusParticles(this);
    applyKnockback(this, dt);
    if (this.rage > 0) this.rage -= dt;
    if (this.kind === 'decoy') return;
    if (!canAct(this)) return;
    const dp = dist(this.x, this.y, p.x, p.y);
    if (dp > 15 || (dp > 9 && !G.map.los(this.x, this.y, p.x, p.y))) { const f = G.map.nearestFree(p.x + rand(-1, 1), p.y + rand(-1, 1), 3); this.x = f[0]; this.y = f[1]; return; }
    // regen out of combat
    if (this.pet && G.time - (p.combatT || -99) > 6) this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.05 * dt);
    // pick a target: the player's target, else nearest foe near the player
    let t = p.target && !p.target.dead && p.target.team === 1 && dist(p.x, p.y, p.target.x, p.target.y) < 10 ? p.target : null;
    if (!t) t = nearestFoe(this, 0, 7.5, (e) => dist(e.x, e.y, p.x, p.y) < 9 && e.aggro);
    this.cd -= dt; this.abCd -= dt;
    const sp = this.spd * speedMult(this) * (this.rage > 0 ? 1.25 : 1);
    if (t) {
      const d = dist(this.x, this.y, t.x, t.y) - t.r;
      const ang = Math.atan2(t.y - this.y, t.x - this.x);
      this.faceR = t.x - t.y > this.x - this.y;
      const reach = this.mode === 'ranged' ? 5.5 : 0.9;
      if (d > reach || (this.mode === 'ranged' && !G.map.los(this.x, this.y, t.x, t.y))) this.steer(t.x, t.y, sp, dt);
      else if (this.mode === 'ranged' && d < 2.5) this.steer(this.x - Math.cos(ang) * 2, this.y - Math.sin(ang) * 2, sp * 0.7, dt);
      else this.moving = false;
      if (d <= reach + 0.3 && this.cd <= 0) { this.cd = this.mode === 'ranged' ? 1.5 : 1.05; this.strike(t, ang); }
      if (this.ability && this.abCd <= 0 && d < 6) this.useAbility(t, ang);
    } else {
      // follow at heel
      const hx = p.x - Math.cos(p.facing) * 1.3 + this.heelX, hy = p.y - Math.sin(p.facing) * 1.3 + this.heelY;
      const dh = dist(this.x, this.y, hx, hy);
      if (dh > 1.2) { this.steer(hx, hy, sp * (dh > 4 ? 1.5 : 1), dt); this.faceR = hx - hy > this.x - this.y; } else this.moving = false;
      if (this.ability === 'mend' && this.abCd <= 0 && p.hp < p.maxHp * 0.6) this.useAbility(null, 0);
    }
  },
  steer(tx, ty, sp, dt) {
    this.moving = true;
    this.repath = (this.repath || 0) - dt;
    let nx = tx, ny = ty;
    if (!this.fly && !G.map.los(this.x, this.y, tx, ty)) {
      if (this.repath <= 0 || !this.path) { this.repath = 0.5; this.path = G.map.path(this.x, this.y, tx, ty, 800); this.pi = 0; }
      if (this.path && this.path.length) { let n = this.path[this.pi]; while (n && dist(this.x, this.y, n[0], n[1]) < 0.4) n = this.path[++this.pi]; if (n) { nx = n[0]; ny = n[1]; } }
    } else this.path = null;
    const dx = nx - this.x, dy = ny - this.y, l = Math.hypot(dx, dy) || 1;
    moveEnt(this, (dx / l) * sp * dt, (dy / l) * sp * dt);
  },
  dmgOut(mult = 1) {
    const p = G.player;
    let d;
    if (this.pet) d = this.atk * (1 + p.level * 0.08) * rand(0.85, 1.15) * mult;
    else d = rand(p.stats.wmin, p.stats.wmax) * p.stats.dmgMult * (this.dmgMult || 0.5) * mult;
    if (this.rage > 0) d *= this.rageMult || 1.5;
    if (p.hasBuff('howl')) d *= 1.2;
    return d;
  },
  strike(t, ang) {
    this.atkT = 0.25;
    const elem = this.elem || 'phys';
    if (this.mode === 'ranged') {
      spawnProj({ x: this.x, y: this.y, z: 8, ang, spd: 12, team: 0, src: this, dmg: this.dmgOut(), elem, kind: elem === 'phys' ? 'spirit' : elem, life: 0.8, homing: t, turn: 4, kb: 1 });
      sfxAt('petAttack', this.x, this.y, { vol: 0.4, pitch: 1.3 });
    } else {
      this.kx += Math.cos(ang) * 3; this.ky += Math.sin(ang) * 3;
      damage(t, this.dmgOut(), { src: this, elem, kb: 1.5, quiet: true });
      sfxAt('petAttack', this.x, this.y, { vol: 0.5 });
    }
  },
  useAbility(t, ang) {
    const p = G.player, ab = this.ability;
    this.abCd = PET_ABILITY[ab].cd * (this.rage > 0 ? 0.6 : 1);
    const say = () => floater(this.x, this.y, PET_ABILITY[ab].name, '#6cc56a', { z: 24, life: 0.9 });
    switch (ab) {
      case 'firebreath': say(); spawnZone({ shape: 'cone', x: this.x, y: this.y, ang, arc: 1.2, r: 3.6, delay: 0.2, dmg: this.dmgOut(1.8), elem: 'fire', team: 0, src: this, status: ['burn', 4, this.dmgOut(0.5)], noSlash: true, onTrigger: (z) => { for (let i = 0; i < 18; i++) { const a = z.ang + rand(-0.55, 0.55), d = rand(0.5, 3.4); part(z.x + Math.cos(a) * d, z.y + Math.sin(a) * d, 5, Math.cos(a) * 4, Math.sin(a) * 4, rand(10, 40), 0.5, chance(0.5) ? '#f29a4a' : '#f8c96a', 2, 20); } sfxAt('fire', z.x, z.y); } }); break;
      case 'mend': say(); heal(p, p.maxHp * 0.12); heal(this, this.maxHp * 0.2, false); addFx({ kind: 'ring', x: p.x, y: p.y, r0: 0.3, r: 1.6, col: '#94c55c', life: 0.5, fill: true }); for (let i = 0; i < 12; i++) part(p.x + rand(-0.6, 0.6), p.y + rand(-0.6, 0.6), rand(4, 16), 0, 0, rand(10, 30), 0.7, '#94c55c', 1, -10); sfx('heal'); break;
      case 'bubble': if (p.bubble) { this.abCd = 1; return; } say(); p.bubble = 1; p.onBubblePop = null; sfx('buff', { vol: 0.6 }); break;
      case 'howl': say(); p.addBuff({ id: 'howl', name: 'Pack Howl', dur: 6, dmgPct: 20 }); addFx({ kind: 'ring', x: this.x, y: this.y, r0: 0.3, r: 3, col: '#f8e08a', life: 0.5 }); sfxAt('bossRoar', this.x, this.y, { pitch: 2, vol: 0.5 }); break;
      case 'chillbite': if (!t) return; say(); damage(t, this.dmgOut(2), { src: this, elem: 'frost', kb: 2, status: ['chill', 4, 0] }); addStatus(t, 'chill', 4, 0, this); break;
      case 'charge': if (!t) return; say(); this.kx += Math.cos(ang) * 16; this.ky += Math.sin(ang) * 16; spawnZone({ shape: 'line', x: this.x, y: this.y, ang, len: 4, w: 1.3, delay: 0.12, dmg: this.dmgOut(1.8), team: 0, src: this, status: ['stun', 1.2, 0], kb: 5, heavy: true }); break;
      case 'leech': if (!t) return; say(); { const d = damage(t, this.dmgOut(1.6), { src: this, elem: 'gloam' }); heal(p, d * 0.8); addFx({ kind: 'bolt', x: t.x, y: t.y, x2: p.x, y2: p.y, col: '#e0524a', life: 0.25 }); } break;
      case 'web': if (!t) return; say(); spawnProj({ x: this.x, y: this.y, ang, spd: 13, team: 0, src: this, dmg: this.dmgOut(0.8), kind: 'web', life: 0.8, homing: t, turn: 5, status: ['root', 2.5, 0] }); break;
      case 'taunt': say(); this.tauntT = 4; this.dmgTakenMult = 0.5; for (const e of foesOf(0)) if (dist(e.x, e.y, this.x, this.y) < 6 && !e.boss) e.tauntBy = this, e.tauntT = 4; addFx({ kind: 'ring', x: this.x, y: this.y, r0: 0.3, r: 4, col: '#f8e08a', life: 0.5 }); setTimeout(() => { this.dmgTakenMult = 1; }, 4000); break;
      case 'zap': if (!t) return; say(); addFx({ kind: 'bolt', x: this.x, y: this.y, x2: t.x, y2: t.y, life: 0.2 }); damage(t, this.dmgOut(1.5), { src: this, elem: 'storm', status: ['shock', 4, 0] }); chainFrom(this, t, this.dmgOut(1.1), 3, 'storm'); sfxAt('spark', this.x, this.y); break;
      case 'pop': if (!t) return; say(); spawnZone({ shape: 'circle', x: this.x, y: this.y, r: 2.4, delay: 0.25, dmg: this.dmgOut(3.2), elem: 'fire', team: 0, src: this, boom: true, kb: 5 }); break;
    }
  },
  onDeath() {
    if (this.pet) { this.reviveT = 22; floater(this.x, this.y, this.pet.name.toUpperCase() + ' IS DOWN', '#e0524a'); sfxAt('enemyDie', this.x, this.y); G.toast && G.toast(`${this.pet.name} is down — it will return soon.`, 'warn'); }
    else this.gone = true;
    burst(this.x, this.y, 8, ['#ffffff', '#d2cfd9'], 12, 3);
  },
  render(ctx, sx, sy) {
    if (this.dead) return;
    const S = G.S;
    if (this.kind === 'decoy') {
      const set = S.human[G.player.sprKey].fr; ctx.globalAlpha = 0.55 + 0.15 * Math.sin(this.animT * 12);
      spr(tinted(set.idle[0], '#8a52c4'), sx, sy); ctx.globalAlpha = 1; return;
    }
    const set = S.mon[this.sprKey];
    const fr = set[this.faceR ? 'r' : 'l'].move;
    let s = fr[this.moving || set.fly ? Math.floor(this.animT * 9) % fr.length : Math.floor(this.animT * 2.5) % 2 * 2 % fr.length];
    const fz = set.fly || 0;
    if (this.kind === 'spirit') { ctx.globalAlpha = 0.7; spr(tinted(s, '#c2e6f5'), sx, sy - fz); ctx.globalAlpha = 1; addGlow(this.x, this.y, 8, 0.8, '#86c9ea', 0.25); return; }
    if (this.flash > 0) s = tinted(s, '#ffffff');
    spr(s, sx, sy - fz);
    if (this.rage > 0) addGlow(this.x, this.y, 8, 0.9, '#e0524a', 0.3);
    if (set.glow) addGlow(this.x, this.y, 10, 0.8, set.glow, 0.35);
  },
  overhead(ctx, sx, sy) {
    if (this.dead || !this.pet) return;
    const h = (G.S.mon[this.sprKey].r.move[0].h || 16) + (G.S.mon[this.sprKey].fly || 0);
    if (this.hp < this.maxHp) hpBar(ctx, sx, sy - h - 3, 14, this.hp / this.maxHp, '#6cc56a');
    statusPips(ctx, this, sx, sy - h - 9);
  },
};

export function spawnAlly(o) {
  if (G.duel) return null; // duels are strictly one against one
  const e = { team: 0, isAlly: true, x: o.x, y: o.y, z: 0, r: 0.28, kx: 0, ky: 0, st: {}, flash: 0, stagger: 0, animT: rand(3), cd: 0.3, abCd: 3, facing: 0, faceR: true, heelX: rand(-0.8, 0.8), heelY: rand(-0.8, 0.8), hp: 50, maxHp: 50, mode: 'melee', spd: 5, ...o };
  Object.assign(e, ALLY);
  if (o.kind === 'spirit') { e.sprKey = 'wolf'; e.hp = e.maxHp = 9999; e.untarget = true; e.spd = 6.2; e.noShadow = false; }
  else if (o.kind === 'decoy') { e.maxHp = e.hp = o.hp || 100; for (const m of foesOf(0)) if (dist(m.x, m.y, e.x, e.y) < (o.taunt || 6) && !m.boss) { m.tauntBy = e; m.tauntT = o.life; } }
  else if (o.kind === 'wisp') { e.sprKey = 'wisp'; e.mode = 'ranged'; e.elem = 'storm'; e.hp = e.maxHp = 9999; e.untarget = true; e.fly = true; e.light = 2; e.lightCol = '#52b3a0'; }
  G.ents.push(e);
  return e;
}
// (re)create the entity for the active pet on the current map
export function spawnPetEntity() {
  if (G.pet) { G.pet.gone = true; G.pet = null; }
  const pet = activePet(), p = G.player;
  if (!pet || !p || !G.map || G.duel) return;
  const def = PETS[pet.sp];
  const f = G.map.nearestFree(p.x + 0.8, p.y + 0.8, 3);
  const e = spawnAlly({ kind: 'pet', pet, x: f[0], y: f[1], sprKey: def.spr, mode: def.mode, ability: def.ability, fly: !!def.fly, elem: { ember: 'fire', verdant: 'verdant', tide: 'frost', storm: 'storm', gloam: 'gloam', beast: 'phys' }[def.elem], name: pet.name });
  e.r = 0.26;
  e.syncStats(); e.hp = e.maxHp;
  G.pet = e;
  return e;
}

// ---- taming -----------------------------------------------------------------------------------------------------
export function tameTarget() {
  const p = G.player;
  let best = null, bd = 4.5;
  for (const e of G.ents) { if (e.team !== 1 || e.dead || !e.def || !e.def.tame || e.elite || e.boss) continue; const d = dist(p.x, p.y, e.x, e.y); if (d < bd && e.hp / e.maxHp <= 0.35) { bd = d; best = e; } }
  return best;
}
export function tryTame() {
  const p = G.player;
  const t = tameTarget();
  if (!t) return false;
  if (!(p.mats.charm > 0)) { floater(p.x, p.y, 'NEED A KINSHIP CHARM', '#e0524a'); sfx('uiError'); return true; }
  if (p.pets.length >= 8) { floater(p.x, p.y, 'STABLE FULL', '#e0524a'); sfx('uiError'); return true; }
  p.mats.charm--;
  const ch = clamp(0.45 + (0.35 - t.hp / t.maxHp) * 1.6, 0.3, 0.95);
  addFx({ kind: 'bolt', x: p.x, y: p.y, x2: t.x, y2: t.y, col: '#e58fb0', life: 0.3 });
  if (chance(ch)) {
    burst(t.x, t.y, 10, ['#e58fb0', '#fdeeb0', '#ffffff'], 24, 4, { up: 50 });
    addFx({ kind: 'ring', x: t.x, y: t.y, r0: 0.2, r: 2, col: '#e58fb0', life: 0.5, fill: true });
    floater(t.x, t.y, 'BEFRIENDED!', '#e58fb0', { scale: 2, life: 1.4 });
    t.dead = true; t.gone = true; t.tamed = true;
    if (G.onKill) G.onKill(t, { tamed: true });
    addPet(t.def.tame, Math.max(1, Math.min(p.level, t.level)));
  } else {
    floater(t.x, t.y, 'IT BROKE FREE', '#e0524a'); sfx('tameFail');
    t.enrage = 6;
  }
  return true;
}
export function restPets() { if (G.pet) { G.pet.dead = false; G.pet.hp = G.pet.maxHp; G.pet.st = {}; } }
export { PETS, PET_ABILITY, MON, hpStd, drawText };
