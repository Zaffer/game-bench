// The Wickbearer: stats, controls, basic attacks, dodge, flask, rendering.
import { G } from './state.js';
import { Input, consume, screenDirToWorld, kbMoveRecent } from './input.js';
import { WEAPONS, SKILLS, PASSIVES, ORIGINS, LEGENDS, xpToNext, MAX_LEVEL, ELEMENTS, RARITY } from './data.js';
import { damage, heal, addStatus, updateStatuses, foesOf, spawnProj, spawnZone, addFx, burst, floater, part, moveEnt, applyKnockback, canAct, speedMult, statusParticles, shake, clearStatuses } from './combat.js';
import { rand, chance, clamp, dist, angDiff, TAU, lerp } from './util.js';
import { sfx, stinger } from './snd.js';
import { spr, sprRot, tinted, addGlow, R } from './render.js';
import { TERRAIN } from './sprites_world.js';
import { makeItem, itemDmg, itemArmor, affVal } from './items.js';
import { castSkill, skillRank } from './skills.js';

const FIST = { name: 'Fists', spr: null, style: 'stab', dmg: [3, 5], spd: 2.4, range: 1.1, arc: 1.4, kb: 2 };

export function createPlayer(origin = 'blade', name = 'Wickbearer') {
  const o = ORIGINS[origin];
  const p = {
    isPlayer: true, team: 0, name, origin, sprKey: o.spr,
    x: 0, y: 0, z: 0, r: 0.32, kx: 0, ky: 0, facing: 0.8, dir: 'fr',
    level: 1, xp: 0, gold: 25,
    attr: { might: 2, grace: 2, wit: 2, vigor: 2 }, attrPts: 0, skillPts: 1,
    skills: {}, passives: {}, bar: [null, null, null, null], cds: {},
    eq: {}, inv: [], bagSize: 30, mats: {}, stash: [],
    cards: {}, deck: [], pets: [], activePet: -1,
    hp: 100, mp: 50, sta: 100, flask: 3, flaskMax: 3,
    buffs: [], st: {}, stats: {}, iframes: 0, invuln: 0, flash: 0, stagger: 0,
    atk: null, roll: null, castT: 0, combo: 0, lastAtkEnd: -9, shots: 0, strikes: 0,
    auto: null, target: null, animT: 0, moving: false, dead: false, lightR: 5.2,
    kills: 0, deaths: 0, playTime: 0, stepT: 0, flaskT: 0, staDelay: 0,
    tablets: 0, lastSafe: null,
  };
  for (const k in o.attr) p.attr[k] += o.attr[k];
  Object.assign(p, METHODS);
  const w = makeItem({ slot: 'weapon', base: o.weapon, ilvl: 1, rarity: 0, elem: 'fire' });
  w.name = { sword: 'Watchman\'s Sword', staff: 'Scribe\'s Ember Staff', bow: 'Marcher\'s Bow' }[o.weapon];
  p.eq.weapon = w;
  p.eq.armor = makeItem({ slot: 'armor', base: 0, ilvl: 1, rarity: 0 });
  p.skills[o.skill] = 1; p.bar[0] = o.skill; p.skillPts = 0;
  p.recalc(); p.hp = p.maxHp; p.mp = p.maxMp; p.sta = p.maxSta;
  return p;
}
export function restorePlayer(data) {
  const p = createPlayer(data.origin, data.name);
  const keep = ['level', 'xp', 'gold', 'attr', 'attrPts', 'skillPts', 'skills', 'passives', 'bar', 'eq', 'inv', 'bagSize', 'mats', 'stash', 'cards', 'deck', 'pets', 'activePet', 'flask', 'flaskMax', 'kills', 'deaths', 'playTime', 'tablets', 'buffs', 'goldEarned', 'pvp'];
  for (const k of keep) if (data[k] !== undefined) p[k] = data[k];
  p.recalc(); p.hp = data.hp > 0 ? Math.min(data.hp, p.maxHp) : p.maxHp; p.mp = p.maxMp; p.sta = p.maxSta;
  return p;
}
export function serializePlayer(p) {
  const out = {};
  for (const k of ['name', 'origin', 'level', 'xp', 'gold', 'attr', 'attrPts', 'skillPts', 'skills', 'passives', 'bar', 'eq', 'inv', 'bagSize', 'mats', 'stash', 'cards', 'deck', 'pets', 'activePet', 'flask', 'flaskMax', 'kills', 'deaths', 'playTime', 'tablets', 'hp', 'goldEarned', 'pvp']) out[k] = p[k];
  out.buffs = p.buffs.filter((b) => b.id === 'food');
  return out;
}

const METHODS = {
  weaponDef() { const w = this.eq.weapon; return w ? WEAPONS[w.base] : FIST; },
  hasPower(id) { return !!this._powers[id]; },
  pRank(id) { return this.passives[id] || 0; },
  recalc() {
    const s = { might: this.attr.might, grace: this.attr.grace, wit: this.attr.wit, vigor: this.attr.vigor, dmgPct: 0, crit: 5, critDmg: 150, atkSpd: 0, hp: 0, mp: 0, armor: 0, move: 0, loh: 0, mok: 0, fire: 0, frost: 0, storm: 0, gloam: 0, verdant: 0, cdr: 0, skill: 0, gf: 0, mf: 0, thorns: 0, regen: 0, res: 0, flask: 0, stam: 0, pet: 0, mpRegen: 0, xp: 0 };
    this._powers = {};
    for (const slot in this.eq) {
      const it = this.eq[slot]; if (!it) continue;
      if (it.armor) s.armor += itemArmor(it);
      if (it.innate) for (const k in it.innate) s[k] += it.innate[k];
      it.aff.forEach((a, i) => { s[a[0]] = (s[a[0]] || 0) + affVal(it, i); });
      if (it.power) this._powers[it.power] = true;
    }
    for (const b of this.buffs) for (const k in b) if (k in s && typeof b[k] === 'number') s[k] += b[k];
    const boon = (G.rift && G.rift.boons) || {};
    for (const k in boon) if (k in s) s[k] += boon[k];
    const w = this.eq.weapon, wd = this.weaponDef();
    s.wmin = w ? itemDmg(w)[0] : FIST.dmg[0] + this.level; s.wmax = w ? itemDmg(w)[1] : FIST.dmg[1] + this.level;
    s.crit += s.grace * 0.7 + (wd.crit || 0) + this.pRank('keeneye') * 4; s.crit = Math.min(75, s.crit);
    s.critDmg += this.pRank('keeneye') * 12;
    s.dmgMult = 1 + s.might * 0.02 + s.dmgPct / 100;
    s.skillMult = 1 + s.wit * 0.025 + s.skill / 100;
    s.atkSpdMult = 1 + s.grace * 0.006 + s.atkSpd / 100;
    s.res += s.vigor * 0.8;
    s.cdr = Math.min(50, s.cdr);
    s.moveSpd = 4.7 * (1 + (s.move + this.pRank('fleet') * 4) / 100);
    s.elemMult = 1 + this.pRank('elementalist') * 0.08;
    s.petMult = (1 + s.pet / 100 + this.pRank('beastmaster') * 0.15) * (this._powers.hollowlantern ? 2 : 1);
    s.dmgTaken = (1 - this.pRank('ironskin') * 0.06) * (boon.dmgTaken || 1);
    this.maxHp = Math.round((90 + 14 * this.level + s.vigor * 10 + s.hp) * (this._powers.gloamreaver ? 0.85 : 1) * (boon.hpMult || 1));
    this.maxMp = Math.round(50 + 3 * this.level + s.wit * 4 + s.mp + this.pRank('kindled') * 10);
    this.maxSta = 100 + s.grace + s.stam;
    s.mpRegenRate = (2.4 + s.wit * 0.06) * (1 + (s.mpRegen + this.pRank('kindled') * 12) / 100);
    s.hpRegen = 0.5 + s.regen;
    this.stats = s;
    this.hp = Math.min(this.hp, this.maxHp); this.mp = Math.min(this.mp, this.maxMp);
    this.flaskMax = 3 + (G.flags.beacons || 0) + (boon.flask || 0);
  },
  mitigate(elem, o) {
    const s = this.stats, pvp = o && o.src && o.src.puppet; // duels: armour and resistances count, difficulty and mercy do not (see duel.js)
    let m = s.dmgTaken * (pvp ? 1 : [0.6, 1, 1.35][G.settings.difficulty ?? 1]);
    const lv = G.map && G.map.dangerLevel ? G.map.dangerLevel : this.level;
    if (elem === 'phys') m *= 1 - s.armor / (s.armor + 50 + 15 * lv);
    else m *= (1 - Math.min(0.6, s.res / 100)) * (1 - 0.5 * s.armor / (s.armor + 50 + 15 * lv));
    if (pvp) return m;
    if (this.roll) m *= 0.6;
    if (G.time - (this._bigHitT || -9) < 0.4) m *= 0.45; // brief mercy after a heavy blow so overlapping hits can't delete you
    return m;
  },
  addBuff(b) { // {id, name, dur, ...stats}
    this.buffs = this.buffs.filter((x) => x.id !== b.id);
    this.buffs.push({ ...b, t: b.dur });
    this.recalc();
  },
  hasBuff(id) { return this.buffs.some((b) => b.id === id); },
  equip(it) {
    const i = this.inv.indexOf(it); if (i >= 0) this.inv.splice(i, 1);
    const old = this.eq[it.slot];
    this.eq[it.slot] = it; it.isNew = false;
    if (old) this.inv.push(old);
    this.recalc(); sfx('equip');
    if (G.onEquip) G.onEquip(it);
  },
  unequip(slot) { const it = this.eq[slot]; if (!it || this.inv.length >= this.bagSize) return; this.eq[slot] = null; this.inv.push(it); this.recalc(); sfx('equip'); },
  gainXp(n) {
    if (this.level >= MAX_LEVEL) return;
    n = Math.round(n * (1 + (this.stats.xp || 0) / 100));
    this.xp += n;
    while (this.level < MAX_LEVEL && this.xp >= xpToNext(this.level)) {
      this.xp -= xpToNext(this.level); this.level++;
      this.attrPts += 3; this.skillPts += 1;
      this.recalc(); this.hp = this.maxHp; this.mp = this.maxMp;
      sfx('levelup'); stinger('levelup');
      addFx({ kind: 'beam', x: this.x, y: this.y, col: '#f8c96a', life: 1.0, w: 9, h: 140, alpha: 0.5 });
      addFx({ kind: 'ring', x: this.x, y: this.y, r0: 0.2, r: 3.5, col: '#f8c96a', life: 0.6, lw: 2, light: 6 });
      burst(this.x, this.y, 12, ['#f8c96a', '#fdeeb0', '#ffffff'], 30, 5, { up: 60 });
      floater(this.x, this.y, 'LEVEL ' + this.level, '#f8c96a', { scale: 2, life: 1.8, z: 34 });
      if (G.onLevel) G.onLevel(this.level);
    }
  },
  spend(cost) { if (this.gold < cost) { sfx('uiError'); return false; } this.gold -= cost; return true; },

  // ---- aiming ------------------------------------------------------------------------------
  getAim(range = 9.5) {
    const I = Input;
    const a = this.auto;
    if (a && a.type === 'attack' && a.target && !a.target.dead) { const t = a.target; return { ang: Math.atan2(t.y - this.y, t.x - this.x), tx: t.x, ty: t.y, target: t }; }
    const foes = foesOf(0);
    if (I.aimStick) {
      const [wx, wy] = screenDirToWorld(I.aimStick[0], I.aimStick[1]);
      let ang = Math.atan2(wy, wx), best = null, bs = 0.5;
      for (const e of foes) { const d = dist(this.x, this.y, e.x, e.y); if (d > range) continue; const df = Math.abs(angDiff(ang, Math.atan2(e.y - this.y, e.x - this.x))); if (df < bs) { bs = df; best = e; } }
      if (best) ang = Math.atan2(best.y - this.y, best.x - this.x);
      return { ang, tx: best ? best.x : this.x + Math.cos(ang) * 5, ty: best ? best.y : this.y + Math.sin(ang) * 5, target: best };
    }
    if (I.device === 'mouse' && I.mouse.seen && !G.agentAim) {
      const mx = I.mouse.wx, my = I.mouse.wy;
      let best = null, bd = 1.3;
      for (const e of foes) { const d = dist(mx, my, e.x, e.y - (e.h || 0) / 32); if (d < bd + e.r) { bd = d - e.r; best = e; } }
      return { ang: Math.atan2(my - this.y, mx - this.x), tx: mx, ty: my, target: best };
    }
    // auto-aim: nearest foe, biased toward where we are facing
    let best = null, bs = 1e9;
    const lockT = this.target && !this.target.dead ? this.target : null;
    for (const e of foes) {
      const d = dist(this.x, this.y, e.x, e.y); if (d > range) continue;
      let s = d + Math.abs(angDiff(this.facing, Math.atan2(e.y - this.y, e.x - this.x))) * 1.2;
      if (e === lockT) s -= 2.5;
      if (s < bs && (d < 3 || G.map.los(this.x, this.y, e.x, e.y))) { bs = s; best = e; }
    }
    if (best) return { ang: Math.atan2(best.y - this.y, best.x - this.x), tx: best.x, ty: best.y, target: best };
    return { ang: this.facing, tx: this.x + Math.cos(this.facing) * 5, ty: this.y + Math.sin(this.facing) * 5, target: null };
  },

  // ---- attacks -------------------------------------------------------------------------------
  startAttack(aim) {
    const w = this.weaponDef();
    const haste = (this.hasBuff('warcry') ? 1.2 : 1) * (this.st.chill ? 0.8 : 1);
    const dur = 1 / (w.spd * this.stats.atkSpdMult * haste);
    this.combo = G.time - this.lastAtkEnd < 0.5 ? (this.combo + 1) % 3 : 0;
    this.atk = { t: 0, dur, hitAt: dur * (w.style === 'heavy' ? 0.42 : w.style === 'shoot' || w.style === 'cast' ? 0.34 : 0.3), hit: false, ang: aim.ang, w, combo: this.combo, target: aim.target, tx: aim.tx, ty: aim.ty };
    this.facing = aim.ang; this.target = aim.target || this.target;
    if (w.style === 'shoot') sfx('swing', { vol: 0.25, pitch: 1.4 }); else if (w.style !== 'cast') sfx(w.style === 'heavy' ? 'swingHeavy' : 'swing', { vol: 0.7 });
    if (w.style !== 'shoot' && w.style !== 'cast') { const step = aim.target && dist(this.x, this.y, aim.target.x, aim.target.y) < w.range * 0.7 ? 0.6 : 2.6; this.kx += Math.cos(aim.ang) * step; this.ky += Math.sin(aim.ang) * step; }
  },
  rollDamage(mult = 1, skill = false) {
    const s = this.stats;
    let d = rand(s.wmin, s.wmax) * (skill ? s.skillMult * (1 + s.might * 0.006) : s.dmgMult * (1 + this.pRank('heavyhands') * 0.08)) * mult;
    for (const b of this.buffs) if (b.dmgMult) d *= b.dmgMult;
    const boon = G.rift && G.rift.boons; if (boon && boon.dmgMult) d *= boon.dmgMult;
    let crit = chance(s.crit / 100);
    if (this.critNext > G.time) { crit = true; d *= 1 + (this.critNextBonus || 0.4); this.critNext = 0; }
    if (crit) d *= s.critDmg / 100;
    return [d, crit];
  },
  // best elemental rider from gear, applied as a small extra hit
  rider(t) {
    const s = this.stats;
    let best = null, bv = 0;
    for (const e of ['fire', 'frost', 'storm', 'gloam', 'verdant']) if (s[e] > bv) { bv = s[e]; best = e; }
    if (!best || !t || t.dead) return;
    const dur = 3 * (1 + this.pRank('elementalist') * 0.15);
    damage(t, bv * s.elemMult, { src: this, elem: best, noStagger: true, quiet: true, status: [ELEMENTS[best].status, dur, bv * 0.5, 0.3] });
  },
  doHit() {
    const a = this.atk, w = a.w, s = this.stats;
    const P = this._powers;
    const ang = a.ang;
    this.strikes++;
    if (G.onSwing) G.onSwing(this, ang); // timber from trees, fieldstone from rocks
    if (w.style === 'shoot') {
      this.shots++;
      const fan = P.moonpetal && this.shots % 4 === 0 ? [-0.18, 0, 0.18] : [0];
      for (const off of fan) {
        const [d, crit] = this.rollDamage();
        spawnProj({ x: this.x + Math.cos(ang) * 0.5, y: this.y + Math.sin(ang) * 0.5, ang: ang + off, spd: w.projSpd, team: 0, src: this, dmg: d, crit, kind: 'arrow', life: w.range / w.projSpd, pierce: P.moonpetal ? 4 : this.shots % 3 === 0 ? 2 : 0, kb: 2, onHit: (t) => this.rider(t) });
      }
      sfx('bow', { vol: 0.7 });
      return;
    }
    if (w.style === 'cast') {
      const [d, crit] = this.rollDamage();
      const el = (this.eq.weapon && this.eq.weapon.elem) || 'gloam';
      spawnProj({ x: this.x + Math.cos(ang) * 0.5, y: this.y + Math.sin(ang) * 0.5, ang, spd: w.projSpd, team: 0, src: this, dmg: d * s.elemMult, crit, elem: el, kind: el === 'gloam' ? 'bolt' : el, life: w.range / w.projSpd, homing: a.target, turn: 3.5, kb: 1.5, status: [ELEMENTS[el].status, 3, d * 0.25, 0.3],
        onHit: (t, dd, p) => { this.mp = Math.min(this.maxMp, this.mp + 3); this.rider(t); if (P.stormcaller) chainFrom(this, t, dd * 0.6, 2, el); } });
      sfx('magic', { vol: 0.6 });
      return;
    }
    // melee
    const finisher = a.combo === 2 && (w.style === 'slash' || w.style === 'stab');
    const range = w.range + (finisher ? 0.25 : 0), arc = w.arc * (finisher ? 1.45 : 1);
    const z = w.style === 'thrust' ? { shape: 'line', x: this.x, y: this.y, ang, len: range, w: 1.0 } : { shape: 'cone', x: this.x, y: this.y, ang, arc, r: range };
    addFx({ kind: 'slash', x: this.x, y: this.y, ang, arc: w.style === 'thrust' ? 0.5 : arc, r: range, rev: a.combo === 1, col: P.emberbrand ? '#f8c96a' : P.winterstooth ? '#c2e6f5' : P.gloamreaver ? '#b783e6' : '#ffffff', life: w.style === 'heavy' ? 0.2 : 0.14, bias: 0.4 });
    let hits = 0;
    for (const e of foesOf(0)) {
      const dx = e.x - this.x, dy = e.y - this.y, d = Math.hypot(dx, dy);
      const inside = z.shape === 'line' ? (() => { const c = Math.cos(ang), sn = Math.sin(ang); const al = dx * c + dy * sn, ac = Math.abs(-dx * sn + dy * c); return al > -0.3 && al < z.len + e.r && ac < z.w / 2 + e.r * 0.7; })() : d < range + e.r && (d < 0.7 || Math.abs(angDiff(ang, Math.atan2(dy, dx))) < arc / 2 + 0.15);
      if (!inside) continue;
      const [dmg, crit] = this.rollDamage(finisher ? 1.5 : 1);
      hits++;
      const heavy = w.style === 'heavy' || finisher;
      const status = w.bleed ? ['bleed', 4, dmg * (P.brinepincer ? 0.5 : 0.25), 0.5] : w.stun && chance(w.stun) ? ['stun', 1.0, 0] : null;
      damage(e, dmg, { src: this, crit, kb: (w.kb || 2) * (finisher ? 1.8 : 1) * (P.brinepincer ? -0.8 : 1), heavy, status, breakGuard: w.style === 'heavy' });
      this.rider(e);
    }
    if (hits) {
      this.mp = Math.min(this.maxMp, this.mp + 2 + hits);
      if (P.bellringer && (this._bellCd || 0) < G.time) { this._bellCd = G.time + 1.6; spawnZone({ shape: 'circle', x: this.x + Math.cos(ang) * 1.2, y: this.y + Math.sin(ang) * 1.2, r: 2.2, dmg: this.rollDamage(0.5)[0], team: 0, src: this, status: ['stun', 1.0, 0], boom: true, fx: 'storm' }); }
    }
    if (P.emberbrand && this.strikes % 3 === 0) {
      spawnZone({ shape: 'cone', x: this.x, y: this.y, ang, arc: 1.2, r: 5, dmg: this.rollDamage(1.1)[0], elem: 'fire', team: 0, src: this, status: ['burn', 3, this.stats.wmax * 0.4], noSlash: true });
      for (let i = 0; i < 16; i++) { const aa = ang + rand(-0.55, 0.55), dd = rand(0.8, 4.8); part(this.x + Math.cos(aa) * dd, this.y + Math.sin(aa) * dd, 2, Math.cos(aa) * 3, Math.sin(aa) * 3, rand(20, 60), rand(0.3, 0.6), chance(0.5) ? '#f29a4a' : '#f8c96a', 2, 30); }
      sfx('fire');
    }
  },
  startDodge() {
    const cost = 28 * (1 - this.pRank('fleet') * 0.08) * (this._powers.galeboots ? 0.7 : 1);
    if (this.roll || this.sta < cost || this.st.freeze || this.st.stun || this.st.root) { if (this.sta < cost) sfx('uiError', { vol: 0.3 }); return false; }
    let dx, dy;
    if (Math.hypot(Input.mx, Input.my) > 0.2) [dx, dy] = screenDirToWorld(Input.mx, Input.my);
    else if (this.auto && this.auto.type === 'move' && this.auto.path && this.auto.path[this.auto.i]) { const n = this.auto.path[this.auto.i]; const l = Math.hypot(n[0] - this.x, n[1] - this.y) || 1; dx = (n[0] - this.x) / l; dy = (n[1] - this.y) / l; }
    else { dx = Math.cos(this.facing); dy = Math.sin(this.facing); }
    if (this.dodgeDir) { [dx, dy] = this.dodgeDir; this.dodgeDir = null; }
    this.roll = { t: 0, dur: 0.36, dx, dy, spd: 9.6 };
    this.iframes = 0.3; this._dodgedFlash = 0; this.sta -= cost; this.staDelay = 0.7;
    this.atk = null; this.flaskT = 0; this.facing = Math.atan2(dy, dx);
    sfx('dodge');
    return true;
  },
  useFlask() {
    if (this.flask <= 0 || this.flaskT > 0 || this.hp >= this.maxHp || this.dead) { if (this.flask <= 0) { sfx('uiError'); floater(this.x, this.y, 'FLASK EMPTY', '#e0524a'); } return false; }
    this.flask--; this.flaskT = 0.9;
    this.flaskHeal = this.maxHp * 0.45 * (1 + this.stats.flask / 100);
    sfx('potion');
    if (this._powers.wickring) { this.mp = Math.min(this.maxMp, this.mp + this.maxMp * 0.4); this.addBuff({ id: 'wickring', name: 'Wickbound', dur: 5, dmgPct: 30 }); }
    burst(this.x, this.y, 14, ['#e0524a', '#f29a4a'], 8, 2, { up: 30 });
    if (G.onFlask) G.onFlask();
    return true;
  },
  cast(slot) { return castSkill(this, slot); },
  onDealt(t, dmg, o) {
    const s = this.stats, P = this._powers;
    if (!o.dot) {
      if (s.loh) this.hp = Math.min(this.maxHp, this.hp + s.loh);
      if (P.gloamreaver) this.hp = Math.min(this.maxHp, this.hp + dmg * 0.05);
      if (P.winterstooth && o.crit) addStatus(t, 'freeze', 1.4, 0, this);
      if (P.stariron && o.crit && (this._starCd || 0) < G.time) { this._starCd = G.time + 0.5; spawnZone({ shape: 'circle', x: t.x, y: t.y, r: 1.3, delay: 0.25, dmg: dmg * 0.7, elem: 'storm', team: 0, src: this, fx: 'storm' }); addFx({ kind: 'beam', x: t.x, y: t.y, col: '#fdeeb0', life: 0.35, w: 3, h: 150 }); }
      const boon = G.rift && G.rift.boons;
      if (boon) {
        if (boon.leech) this.hp = Math.min(this.maxHp, this.hp + dmg * boon.leech);
        if (boon.sparkOnHit && chance(0.25) && !o.fromBoon) chainFrom(this, t, dmg * 0.5, 3, 'storm', true);
        if (boon.burnOnHit && !o.fromBoon) addStatus(t, 'burn', 3, dmg * 0.3, this);
      }
    }
    this.combatT = G.time;
  },
  onHurt(dmg, o) {
    if (G.duelTook && o.src && o.src.puppet) G.duelTook(dmg, o);
    if (!o.dot && dmg > this.maxHp * 0.14 && G.time - (this._bigHitT || -9) > 0.4) this._bigHitT = G.time;
    if (G.tele) { G.tele.dmgTaken += dmg; const k = (o.src && o.src.name ? o.src.name : '?') + (o.dot ? ' (dot)' : ''); G.tele.src[k] = (G.tele.src[k] || 0) + dmg; }
    this.combatT = G.time; this.staDelay = Math.max(this.staDelay, 0.3);
    const s = this.stats;
    if (!o.dot && o.src && o.src.hp !== undefined) {
      if (s.thorns && !o.reflect && dist(this.x, this.y, o.src.x, o.src.y) < 2.5) damage(o.src, s.thorns, { src: this, noStagger: true, quiet: true, reflect: true });
      if (this._powers.thornheart && (this._thornCd || 0) < G.time) { this._thornCd = G.time + 4; spawnZone({ shape: 'circle', x: this.x, y: this.y, r: 2.6, dmg: s.wmax * 0.8, elem: 'verdant', team: 0, src: this, status: ['poison', 4, s.wmax * 0.3] }); sfx('poison'); }
    }
    if (this.auto && this.auto.type !== 'attack' && !G.agentMode) this.auto = null;
  },
  onDeath() {
    if (G.coopDown && !this.isP2 && G.coopDown(this)) return; // couch co-op: a standing partner can still pick us up
    this.die();
  },
  die() {
    this.deaths++; this.atk = null; this.roll = null; this.auto = null;
    clearStatuses(this);
    sfx('death'); stinger('death');
    burst(this.x, this.y, 12, ['#f8c96a', '#f29a4a', '#ffffff'], 30, 5, { up: 50 });
    if (G.onPlayerDeath) G.onPlayerDeath();
  },

  // ---- per-frame ----------------------------------------------------------------------------------
  update(dt) {
    this.animT += dt; this.playTime += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.dead) return;
    const s = this.stats, I = Input;
    updateStatuses(this, dt); if (this.dead) return;
    statusParticles(this);
    if (this.iframes > 0) this.iframes -= dt;
    if (this.invuln > 0) this.invuln -= dt;
    if (this.castT > 0) this.castT -= dt;
    // buffs
    let changed = false;
    for (const b of this.buffs) { b.t -= dt; if (b.t <= 0) changed = true; }
    if (changed) { this.buffs = this.buffs.filter((b) => b.t > 0); this.recalc(); }
    for (const k in this.cds) if (this.cds[k] > 0) this.cds[k] -= dt;
    // regen
    const inCombat = G.time - (this.combatT || -99) < 5;
    this.mp = Math.min(this.maxMp, this.mp + s.mpRegenRate * dt * (inCombat ? 1 : 2));
    this.hp = Math.min(this.maxHp, this.hp + (s.hpRegen + (inCombat ? 0 : this.maxHp * 0.012)) * dt);
    if (this.staDelay > 0) this.staDelay -= dt; else this.sta = Math.min(this.maxSta, this.sta + 34 * dt);
    if (this.flaskT > 0) { this.flaskT -= dt; this.hp = Math.min(this.maxHp, this.hp + (this.flaskHeal / 0.9) * dt); }
    if (this._powers.wardenplate && !this.bubble && (this._wardT = (this._wardT || 0) + dt) > 8) { this._wardT = 0; this.bubble = 1; this.onBubblePop = (src) => { if (src) addStatus(src, 'chill', 3, 0, this); }; }

    const act = canAct(this);
    // --- intents
    let wantAtk = false, aim = null;
    if (!I.uiActive && act && !G.cutscene && !G.building) { // build mode reads these buttons itself (stead.js)
      if (consume('dodge')) this.startDodge();
      if (consume('flask')) this.useFlask();
      for (let i = 0; i < 4; i++) if (consume('skill' + (i + 1)) || (I.held['skill' + (i + 1)] && this.heldCast)) this.cast(i);
      if (I.held.attack) wantAtk = true;
      // mouse: "action" (attack toward cursor) when WASD is in use, otherwise classic click-to-move / click-to-attack
      const mode = G.settings.mouseMode === 'auto' ? (kbMoveRecent() || I.device === 'pad' ? 'action' : 'classic') : G.settings.mouseMode;
      if (I.mouse.down && I.device === 'mouse') {
        if (mode === 'action' || I.mouse.shift) wantAtk = true;
        else this.clickAt(I.mouse.wx, I.mouse.wy, I.mouse.pressed);
      }
      if (I.tap) this.clickAt(I.tap.wx, I.tap.wy, true);
    }
    // --- movement input
    let mvx = 0, mvy = 0;
    const im = Math.hypot(I.mx, I.my);
    if (im > 0.15 && !G.cutscene && !G.building) { [mvx, mvy] = screenDirToWorld(I.mx, I.my); const k = Math.min(1, im); mvx *= k; mvy *= k; if (this.auto && !this.auto.sticky) this.auto = null; }
    else if (this.auto) [mvx, mvy, wantAtk] = this.runAuto(dt, wantAtk);

    // --- roll
    if (this.roll) {
      const r = this.roll; r.t += dt;
      const k = r.t / r.dur, sp = r.spd * (k < 0.7 ? 1 : 0.45);
      moveEnt(this, r.dx * sp * dt, r.dy * sp * dt);
      if (R.frame % 3 === 0) part(this.x, this.y, 1, rand(-0.5, 0.5), rand(-0.5, 0.5), 12, 0.3, '#d2cfd9', 2, 0, 0.6);
      if (this._powers.galeboots && R.frame % 4 === 0) spawnZone({ shape: 'circle', x: this.x, y: this.y, r: 0.8, dmg: 0, team: 0, src: this, dur: 1.6, tick: 0.4, tickDmg: s.wmax * 0.4, elem: 'storm', tickStatus: ['shock', 3, 0], gcol: 'rgba(248,224,138,0.3)', fx: false });
      if (r.t >= r.dur) { this.roll = null; if (this.perfectDodge && G.time - this.perfectDodge < 0.6) { this.sta = Math.min(this.maxSta, this.sta + 20); this.addBuff({ id: 'flow', name: 'Flow', dur: 3, dmgPct: 20 }); floater(this.x, this.y, 'FLOW', '#f8c96a'); this.perfectDodge = 0; } }
      applyKnockback(this, dt);
      this.moving = true;
      this.updateDir();
      return;
    }
    // --- attack state
    if (this.atk) {
      const a = this.atk; a.t += dt;
      if (!a.hit && a.t >= a.hitAt) { a.hit = true; if (act) this.doHit(); }
      if (a.t >= a.dur) { this.atk = null; this.lastAtkEnd = G.time; }
    }
    if (wantAtk && act && (!this.atk || (this.atk.hit && this.atk.t > this.atk.dur * 0.82))) {
      aim = this.getAim(this.weaponDef().range + 3);
      if (this.atk) this.lastAtkEnd = G.time;
      this.startAttack(aim);
    }
    // --- move
    let sp = s.moveSpd * speedMult(this);
    if (this.atk) sp *= this.atk.w.style === 'shoot' || this.atk.w.style === 'cast' ? 0.45 : 0.3;
    if (this.flaskT > 0) sp *= 0.6;
    if (this.castT > 0) sp *= 0.5;
    if (this.hasBuff('warcry')) sp *= 1.15;
    const ter = TERRAIN[G.map.terrain(Math.floor(this.x), Math.floor(this.y))];
    if (ter && ter.slow) sp *= 0.72;
    const mv = Math.hypot(mvx, mvy);
    this.moving = mv > 0.05 && sp > 0;
    if (this.moving) {
      moveEnt(this, mvx * sp * dt, mvy * sp * dt);
      if (!this.atk) this.facing = Math.atan2(mvy, mvx);
      this.stepT -= dt * (sp / 4.7);
      if (this.stepT <= 0) { this.stepT = 0.3; sfx('step', { vol: 0.25 }); if (ter && ter.slow) part(this.x, this.y, 1, 0, 0, 20, 0.3, '#5a8c7c', 2, 60); }
    }
    applyKnockback(this, dt);
    for (const e of G.ents) {
      if (!e.isMon || e.dead || e.fly || e.jumpZ) continue;
      const dx = this.x - e.x, dy = this.y - e.y, rr = (this.r + e.r) * 0.8;
      if (Math.abs(dx) > rr || Math.abs(dy) > rr) continue;
      const d = Math.hypot(dx, dy);
      if (d < rr) { const push = (rr - d) * (e.boss || e.def.big || e.def.obj ? 1 : 0.5); if (d > 0.01) moveEnt(this, (dx / d) * push, (dy / d) * push); else moveEnt(this, push, 0); }
    }
    this.updateDir();
  },
  updateDir() {
    const fx = Math.cos(this.facing), fy = Math.sin(this.facing);
    this.dir = (fx + fy >= -0.01 ? 'f' : 'b') + (fx - fy >= 0 ? 'r' : 'l');
  },
  // classic click: move / attack target / interact
  clickAt(wx, wy, fresh) {
    let best = null, bd = 1.1;
    for (const e of foesOf(0)) { const d = dist(wx, wy, e.x, e.y - (e.h || 0) / 40); if (d < bd + e.r) { bd = d - e.r; best = e; } }
    if (best) { this.auto = { type: 'attack', target: best, repath: 0 }; this.target = best; return; }
    if (fresh && G.findInteractAt) { const it = G.findInteractAt(wx, wy); if (it) { this.auto = { type: 'interact', target: it, repath: 0 }; return; } }
    if (this.auto && this.auto.type === 'attack' && !fresh) return;
    if (fresh || !this.auto || this.auto.type !== 'move' || dist(this.auto.tx, this.auto.ty, wx, wy) > 0.8) {
      const direct = G.map.free(wx, wy, 0.3) && G.map.walkLine(this.x, this.y, wx, wy);
      this.auto = { type: 'move', tx: wx, ty: wy, path: direct ? [[wx, wy]] : G.map.path(this.x, this.y, wx, wy, 2500), i: 0 };
      if (fresh) G.moveMarker = { x: wx, y: wy, t: 0.5 };
    }
  },
  goTo(x, y, sticky = true) { this.auto = { type: 'move', tx: x, ty: y, path: G.map.path(this.x, this.y, x, y, 30000), i: 0, sticky }; return !!(this.auto.path && this.auto.path.length); },
  runAuto(dt, wantAtk) {
    const a = this.auto;
    let tx, ty, stopAt = 0.15;
    if (a.type === 'attack') {
      const t = a.target;
      if (!t || t.dead) { this.auto = null; return [0, 0, wantAtk]; }
      const w = this.weaponDef();
      const d = dist(this.x, this.y, t.x, t.y) - t.r;
      const ranged = w.style === 'shoot' || w.style === 'cast';
      if (d < w.range * (ranged ? 0.85 : 0.8) && (!ranged || G.map.los(this.x, this.y, t.x, t.y))) return [0, 0, true];
      tx = t.x; ty = t.y;
    } else if (a.type === 'interact') {
      const t = a.target;
      if (!t || t.gone) { this.auto = null; return [0, 0, wantAtk]; }
      if (dist(this.x, this.y, t.x, t.y) < (t.reach || 1.9)) { this.auto = null; if (G.interactWith) G.interactWith(t); return [0, 0, wantAtk]; }
      tx = t.x; ty = t.y;
    } else { tx = a.tx; ty = a.ty; }
    // follow path, repathing for moving targets
    if (a.type !== 'move') {
      a.repath -= dt;
      if (a.repath <= 0 || !a.path) { a.repath = 0.4; a.path = G.map.walkLine(this.x, this.y, tx, ty, 1.2) ? [[tx, ty]] : G.map.path(this.x, this.y, tx, ty, 2500); a.i = 0; }
    }
    if (!a.path || !a.path.length) { if (a.type === 'move') { this.auto = null; return [0, 0, wantAtk]; } a.path = [[tx, ty]]; a.i = 0; }
    let n = a.path[a.i];
    while (n && dist(this.x, this.y, n[0], n[1]) < (a.i === a.path.length - 1 ? stopAt : 0.45)) { a.i++; n = a.path[a.i]; }
    if (!n) { if (a.type === 'move') this.auto = null; return [0, 0, wantAtk]; }
    // stuck detection
    a.lx = a.lx ?? this.x; a.ly = a.ly ?? this.y; a.st = (a.st || 0) + dt;
    if (a.st > 0.6) { if (dist(a.lx, a.ly, this.x, this.y) < 0.15) { a.path = G.map.path(this.x, this.y, tx, ty, 6000); a.i = 0; a.stuck = (a.stuck || 0) + 1; if (a.stuck > 4) { this.auto = null; return [0, 0, wantAtk]; } } a.st = 0; a.lx = this.x; a.ly = this.y; }
    const dx = n[0] - this.x, dy = n[1] - this.y, l = Math.hypot(dx, dy) || 1;
    return [dx / l, dy / l, wantAtk];
  },

  // ---- rendering ----------------------------------------------------------------------------------
  render(ctx, sx, sy, Rr, ghost) {
    const S = G.S, set = S.human[this.sprKey][this.dir];
    let s;
    const t = this.animT;
    if (this.dead) { const fr = set.idle[0]; ctx.save(); ctx.translate(sx, sy - 4); ctx.rotate(this.dir[1] === 'r' ? 1.5 : -1.5); ctx.globalAlpha *= 0.9; ctx.drawImage(fr.c, -fr.ax, -fr.ay + 6); ctx.restore(); return; }
    if (this.roll) {
      const fr = set.walk[1], k = this.roll.t / this.roll.dur;
      ctx.save(); ctx.translate(sx, sy - 9); ctx.rotate((this.dir[1] === 'r' ? 1 : -1) * k * TAU); ctx.scale(0.9, 0.9); ctx.drawImage(fr.c, -fr.ax, -fr.ay + 12); ctx.restore();
      return;
    }
    const a = this.atk;
    if (a) s = set.atk[a.t < a.hitAt ? 0 : 1];
    else if (this.castT > 0) s = set.cast[0];
    else if (this.moving) s = set.walk[Math.floor(t * 9) % 4];
    else s = set.idle[Math.floor(t * 2) % 2];
    const back = this.dir[0] === 'b';
    const wdraw = () => this.drawWeapon(ctx, sx, sy);
    if (back) wdraw();
    if (this.flash > 0 && !ghost) spr(tinted(s, '#ffffff'), sx, sy);
    else if (this.st.freeze && !ghost) spr(tinted(s, '#86c9ea'), sx, sy);
    else if (this.iframes > 0 && !ghost && Math.floor(t * 30) % 2) { ctx.globalAlpha *= 0.5; spr(s, sx, sy); ctx.globalAlpha /= 0.5; }
    else spr(s, sx, sy);
    if (!back) wdraw();
    if (ghost) return;
    if (this.bubble) { ctx.strokeStyle = 'rgba(134,201,234,0.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(sx, sy - 11, 11, 14, 0, 0, TAU); ctx.stroke(); }
    if (this.hasBuff('warcry')) addGlow(this.x, this.y, 10, 1.1, '#e0524a', 0.25);
    if (this.flaskT > 0) addGlow(this.x, this.y, 10, 1.0, '#6cc56a', 0.3);
    addGlow(this.x, this.y, 8, 0.55, '#f8c96a', 0.22 + 0.05 * Math.sin(t * 9));
  },
  drawWeapon(ctx, sx, sy) {
    const w = this.eq.weapon; if (!w) return;
    const def = WEAPONS[w.base];
    const ws = G.S.weapon[w.base === 'staff' ? ({ fire: 'staffFire', frost: 'staffFrost', storm: 'staffStorm' }[w.elem] || 'staff') : def.spr];
    if (!ws) return;
    const right = this.dir[1] === 'r';
    const hx = sx + (right ? 5 : -5), hy = sy - 10;
    const a = this.atk;
    // screen-space aim angle
    const fa = a ? a.ang : this.facing;
    const sdx = Math.cos(fa) - Math.sin(fa), sdy = (Math.cos(fa) + Math.sin(fa)) * 0.5;
    const phi = Math.atan2(sdy, sdx);
    let rot, ox = 0, oy = 0;
    if (def.style === 'shoot') { rot = a ? phi : right ? -0.3 : Math.PI + 0.3; if (a) { ox = Math.cos(phi) * 3; oy = Math.sin(phi) * 3; } }
    else if (def.style === 'cast') { rot = a ? phi + Math.PI / 2 + (a.t < a.hitAt ? -0.5 : 0.2) * (right ? 1 : -1) : this.castT > 0 ? (right ? 0.5 : -0.5) : right ? 0.15 : -0.15; }
    else if (a) {
      const k = clamp(a.t / (a.hitAt * 1.9), 0, 1);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      if (def.style === 'thrust' || def.style === 'stab') { rot = phi + Math.PI / 2; const ext = Math.sin(Math.min(1, k * 1.3) * Math.PI) * (def.style === 'thrust' ? 8 : 5); ox = Math.cos(phi) * ext; oy = Math.sin(phi) * ext; }
      else { const dirS = (a.combo === 1 ? -1 : 1); rot = phi + Math.PI / 2 + lerp(-1.7, 1.7, e) * dirS; ox = Math.cos(phi) * 3; oy = Math.sin(phi) * 2; }
    } else rot = right ? 0.55 : -0.55;
    sprRot(ws, hx + ox, hy + oy, rot);
  },
};

// chain lightning helper shared by gear/boons/skills
export function chainFrom(src, first, dmg, jumps, elem = 'storm', fromBoon) {
  let cur = first; const seen = new Set([first]);
  for (let i = 0; i < jumps; i++) {
    let best = null, bd = 5.5;
    for (const e of foesOf(src.team)) { if (seen.has(e)) continue; const d = dist(cur.x, cur.y, e.x, e.y); if (d < bd) { bd = d; best = e; } }
    if (!best) break;
    addFx({ kind: 'bolt', x: cur.x, y: cur.y, x2: best.x, y2: best.y, col: ELEMENTS[elem].col, life: 0.18, light: 2, lightCol: ELEMENTS[elem].col });
    damage(best, dmg, { src, elem, status: elem === 'storm' ? ['shock', 4, 0] : null, noStagger: true, skill: true, fromBoon });
    seen.add(best); cur = best;
  }
}
export { skillRank, LEGENDS, SKILLS, PASSIVES, RARITY };
