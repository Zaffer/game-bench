// Monsters: definitions, generic AI, telegraphed attacks, elite affixes.
import { G } from './state.js';
import { Entity, query, nearest, addEntity } from './entity.js';
import { hit, areaHit, coneHit, lineHit, shoot, tickStatus, canAct, slowMult, isFoe, zone } from './combat.js';
import { telegraph, slash, ring, flashCircle, burst, particle, wordText, sparks, beam, embers } from './fx.js';
import { camera, ellipse, rect } from './gfx.js';
import { sfx } from './audio.js';
import { R, TAU, clamp, angDiff } from './util.js';
import { setTimeoutG } from './skills.js';

// attack: {range, windup, active, recover, cd, shape, r, width, len, mult, elem, kb, poise, count, spread, speed, look}
export const MOBS = {
  // --- Meadow / wildlife ---
  boar: { name: 'Bristleboar', kind: 'boar', hp: 34, dmg: 9, speed: 3.4, r: 0.38, xp: 6, poise: 25, ai: 'beast', tame: 1, elem: 'phys',
    attacks: [{ shape: 'charge', range: 5, windup: 0.6, active: 0.45, recover: 0.6, cd: 3, len: 5, w: 0.8, mult: 1.3, kb: 5, poise: 20 }] },
  foxling: { name: 'Foxling', kind: 'foxling', hp: 26, dmg: 7, speed: 4.4, r: 0.3, xp: 6, poise: 15, ai: 'beast', tame: 1, elem: 'fire', res: { fire: 0.5 },
    attacks: [{ shape: 'cone', range: 1.3, windup: 0.4, recover: 0.4, cd: 1.4, r: 1.4, width: 1.6, mult: 1, elem: 'fire' }] },
  mossback: { name: 'Mossback', kind: 'mossback', hp: 50, dmg: 7, speed: 2.2, r: 0.38, xp: 8, poise: 40, armor: 60, ai: 'beast', tame: 1, elem: 'phys',
    attacks: [{ shape: 'circle', range: 1.4, windup: 0.7, recover: 0.6, cd: 2.5, r: 1.6, mult: 1.2, kb: 4, poise: 25 }] },
  moth: { name: 'Glimmermoth', kind: 'moth', hp: 24, dmg: 7, speed: 3.6, r: 0.3, xp: 7, poise: 10, ai: 'beast', tame: 1, flying: 1, elem: 'storm',
    attacks: [{ shape: 'proj', range: 5, windup: 0.5, recover: 0.6, cd: 2, mult: 0.9, elem: 'storm', speed: 8, look: 'orb', col: '#c8a0ff', count: 1 }] },
  frostpup: { name: 'Frostpup', kind: 'frostpup', hp: 30, dmg: 8, speed: 4.2, r: 0.3, xp: 8, poise: 15, ai: 'beast', tame: 1, elem: 'frost', res: { frost: 0.5 },
    attacks: [{ shape: 'cone', range: 1.3, windup: 0.4, recover: 0.4, cd: 1.4, r: 1.4, width: 1.6, mult: 1, elem: 'frost' }] },
  // --- Whisperwood ---
  thornling: { name: 'Thornling', kind: 'thornling', hp: 28, dmg: 8, speed: 3.3, r: 0.28, xp: 5, poise: 12, ai: 'melee', card: 1,
    attacks: [{ shape: 'cone', range: 1.25, windup: 0.42, recover: 0.45, cd: 1.3, r: 1.35, width: 1.7, mult: 1 }] },
  wolf: { name: 'Gloam Wolf', kind: 'wolf', hp: 36, dmg: 10, speed: 4.6, r: 0.36, xp: 7, poise: 18, ai: 'charger', card: 1,
    attacks: [{ shape: 'charge', range: 5.5, windup: 0.55, active: 0.35, recover: 0.55, cd: 3.2, len: 5, w: 0.8, mult: 1.2, kb: 4, poise: 15 },
      { shape: 'cone', range: 1.3, windup: 0.35, recover: 0.35, cd: 1.1, r: 1.4, width: 1.5, mult: 0.9 }] },
  puffer: { name: 'Spore Puffer', kind: 'puffer', hp: 30, dmg: 8, speed: 2.2, r: 0.3, xp: 7, poise: 12, ai: 'ranged', keep: 4, card: 1,
    attacks: [{ shape: 'lob', range: 7, windup: 0.7, recover: 0.9, cd: 3.4, r: 1.3, mult: 0.7, elem: 'poison', look: 'spore', zone: 'poison' }] },
  brute: { name: 'Bramble Brute', kind: 'brute', hp: 110, dmg: 16, speed: 2.4, r: 0.55, xp: 22, poise: 70, armor: 40, ai: 'melee', card: 1, kbResist: 0.8,
    attacks: [{ shape: 'circle', range: 1.8, windup: 0.9, recover: 0.8, cd: 3, r: 2.2, mult: 1.6, kb: 6, poise: 30 },
      { shape: 'cone', range: 1.8, windup: 0.6, recover: 0.6, cd: 1.6, r: 2, width: 1.8, mult: 1.1, kb: 3 }] },
  // --- Fen ---
  slime: { name: 'Bog Slime', kind: 'slime', hp: 34, dmg: 8, speed: 2.4, r: 0.34, xp: 6, poise: 12, ai: 'melee', split: 1, card: 1, wetter: 1,
    attacks: [{ shape: 'leap', range: 3.5, windup: 0.55, active: 0.4, recover: 0.6, cd: 2, r: 1.2, mult: 1.1, status: { wet: 4 } }] },
  slime_s: { name: 'Slimelet', kind: 'slime_s', hp: 14, dmg: 5, speed: 3, r: 0.24, xp: 2, poise: 6, ai: 'melee', scale: 0.7,
    attacks: [{ shape: 'cone', range: 1, windup: 0.4, recover: 0.4, cd: 1.2, r: 1.1, width: 1.6, mult: 1, status: { wet: 3 } }] },
  drowned: { name: 'Drowned Archer', kind: 'drowned', hp: 30, dmg: 9, speed: 2.8, r: 0.28, xp: 8, poise: 15, ai: 'ranged', keep: 6, card: 1, res: { frost: 0.3 },
    attacks: [{ shape: 'proj', range: 8, windup: 0.7, recover: 0.5, cd: 1.8, mult: 1, speed: 11, look: 'arrow', col: '#7affd0', count: 1, status: { wet: 3 } }] },
  lurker: { name: 'Fen Lurker', kind: 'lurker', hp: 70, dmg: 14, speed: 3.2, r: 0.5, xp: 14, poise: 40, armor: 30, ai: 'ambush', card: 1,
    attacks: [{ shape: 'cone', range: 1.8, windup: 0.5, recover: 0.7, cd: 1.8, r: 2.0, width: 1.4, mult: 1.4, kb: 3 },
      { shape: 'charge', range: 5, windup: 0.6, active: 0.4, recover: 0.8, cd: 4, len: 4.5, w: 1, mult: 1.3, kb: 5 }] },
  wisp: { name: 'Will-o’-Wisp', kind: 'wisp', hp: 24, dmg: 9, speed: 3.4, r: 0.28, xp: 8, poise: 8, ai: 'ranged', keep: 5, flying: 1, card: 1, res: { storm: 0.6 }, glow: '#7af0ff',
    attacks: [{ shape: 'proj', range: 7, windup: 0.6, recover: 0.6, cd: 2.2, mult: 1, elem: 'storm', speed: 9, look: 'orb', col: '#7af0ff', count: 3, spread: 0.5 }] },
  // --- Cinder Peaks ---
  imp: { name: 'Ember Imp', kind: 'imp', hp: 28, dmg: 10, speed: 4, r: 0.28, xp: 8, poise: 10, ai: 'ranged', keep: 5, flying: 1, card: 1, res: { fire: 0.6 }, glow: '#ff8a3a',
    attacks: [{ shape: 'proj', range: 7, windup: 0.5, recover: 0.5, cd: 1.6, mult: 1, elem: 'fire', speed: 10, look: 'fireball', col: '#ffb03a', count: 1 }] },
  golem: { name: 'Magma Golem', kind: 'golem', hp: 130, dmg: 17, speed: 2.1, r: 0.55, xp: 24, poise: 80, armor: 60, ai: 'melee', card: 1, res: { fire: 0.7, frost: -0.3 }, kbResist: 0.9, deathBoom: 1, glow: '#ff7a2a', lavaImmune: 1,
    attacks: [{ shape: 'circle', range: 1.8, windup: 1.0, recover: 0.8, cd: 3, r: 2.3, mult: 1.6, kb: 6, poise: 30, elem: 'fire' },
      { shape: 'lob', range: 7, windup: 0.8, recover: 0.8, cd: 4, r: 1.5, mult: 1.2, elem: 'fire', look: 'rock', zone: 'fire' }] },
  harpy: { name: 'Ash Harpy', kind: 'harpy', hp: 32, dmg: 11, speed: 4.4, r: 0.32, xp: 9, poise: 12, ai: 'charger', flying: 1, card: 1,
    attacks: [{ shape: 'charge', range: 6, windup: 0.6, active: 0.4, recover: 0.7, cd: 2.6, len: 6, w: 0.9, mult: 1.2, kb: 3 },
      { shape: 'cone', range: 1.3, windup: 0.35, recover: 0.4, cd: 1.2, r: 1.4, width: 1.5, mult: 0.9 }] },
  cultist: { name: 'Cinder Cultist', kind: 'cultist', hp: 40, dmg: 10, speed: 2.8, r: 0.28, xp: 12, poise: 20, ai: 'caster', keep: 6, card: 1, res: { fire: 0.3 },
    attacks: [{ shape: 'circleAt', range: 8, windup: 1.0, recover: 0.6, cd: 3, r: 1.6, mult: 1.5, elem: 'fire', zone: 'fire' },
      { shape: 'ward', range: 8, windup: 0.6, recover: 0.5, cd: 7 }] },
  // --- Gloam ---
  shade: { name: 'Shade', kind: 'shade', hp: 34, dmg: 12, speed: 3.8, r: 0.3, xp: 10, poise: 10, ai: 'blinker', shroud: 1, card: 1, res: { gloam: 0.8 }, noBack: 1,
    attacks: [{ shape: 'cone', range: 1.3, windup: 0.45, recover: 0.4, cd: 1.4, r: 1.4, width: 1.6, mult: 1, elem: 'gloam' }] },
  sentinel: { name: 'Hollow Sentinel', kind: 'sentinel', hp: 90, dmg: 15, speed: 3, r: 0.32, xp: 20, poise: 60, armor: 50, ai: 'duelist', shroud: 1, card: 1, res: { gloam: 0.5 },
    attacks: [{ shape: 'cone', range: 1.5, windup: 0.55, recover: 0.5, cd: 1.2, r: 1.7, width: 1.8, mult: 1.1, combo: 2 },
      { shape: 'charge', range: 5, windup: 0.6, active: 0.3, recover: 0.6, cd: 4, len: 4.5, w: 0.8, mult: 1.4, kb: 4, elem: 'gloam' }] },
  bandit: { name: 'Gloam-Touched Bandit', kind: 'bandit', hp: 36, dmg: 9, speed: 3.6, r: 0.28, xp: 8, poise: 15, ai: 'melee', card: 1,
    attacks: [{ shape: 'cone', range: 1.25, windup: 0.35, recover: 0.35, cd: 0.9, r: 1.35, width: 1.5, mult: 0.8, combo: 2 }] },
};

export const AFFIXES = {
  swift: { n: 'Swift', col: '#9ad84a' }, molten: { n: 'Molten', col: '#ff8a3a' }, frozen: { n: 'Frostbound', col: '#8ad8ff' },
  shielded: { n: 'Shielded', col: '#a0f0ff' }, vampiric: { n: 'Vampiric', col: '#e04060' }, gloam: { n: 'Gloamtouched', col: '#b58ae0' },
  thorns: { n: 'Thorned', col: '#c8c080' }, blink: { n: 'Phasing', col: '#c8a0ff' },
};

// attack token budget per target (fairness: limits simultaneous melee attackers)
function attackersOn(t) { let n = 0; for (const e of G.entities) if (e.atkTarget === t && (e.state === 'windup' || e.state === 'active')) n++; return n; }

export class Mob extends Entity {
  constructor(id, x, y, lvl = 1, opts = {}) {
    super('mob', x, y);
    const d = this.def = MOBS[id];
    this.mobId = id; this.kind = d.kind; this.name = d.name; this.lvl = lvl;
    this.team = d.ai === 'beast' && !opts.hostile ? 2 : 1;
    this.hittable = true; this.r = d.r; this.moveR = Math.min(d.r, 0.32); this.speed = d.speed; this.flying = !!d.flying; this.moveMode = this.flying ? 'fly' : 'walk';
    const ps = G.partyScale || 1;
    const hpS = Math.pow(1.16, lvl - 1), dS = Math.pow(1.11, lvl - 1);
    const rank = opts.rank || 0; // 0 normal, 1 champion, 2 elite
    this.rank = rank; this.elite = rank > 0;
    this.maxHp = this.hp = Math.round(d.hp * hpS * (rank === 2 ? 3.2 : rank === 1 ? 1.9 : 1) * ps * (G.diffHp || 1));
    this.dmg = d.dmg * dS * (rank === 2 ? 1.35 : rank === 1 ? 1.15 : 1) * (G.diffDmg || 1);
    this.armor = (d.armor || 0) * (1 + lvl * 0.05); this.res = Object.assign({ fire: 0, frost: 0, storm: 0, gloam: 0 }, d.res || {});
    this.maxPoise = this.poise = Math.round((d.poise || 10) * (1 + lvl * 0.06) * (rank ? 1.6 : 1));
    this.xp = Math.round(d.xp * (1 + 0.22 * (lvl - 1)) * (rank === 2 ? 4 : rank === 1 ? 2.2 : 1));
    this.home = { x, y }; this.state = 'idle'; this.stateT = R() * 2; this.cds = d.attacks.map(() => R() * 1.2); this.atk = null;
    this.aggroR = opts.aggroR || (d.ai === 'beast' ? 0 : 6.5); this.leashR = opts.leashR || 20;
    this.kbResist = d.kbResist || 0; this.scale = d.scale || 1; this.lavaImmune = !!d.lavaImmune; this.noBack = !!d.noBack;
    this.affixes = opts.affixes || [];
    if (d.shroud || this.affixes.includes('gloam')) this.st.shroud = 1;
    if (this.affixes.includes('swift')) this.speed *= 1.4;
    if (this.affixes.includes('shielded')) { this.shieldMax = this.maxHp * 0.4; this.shield = this.shieldMax; this.shieldT = 0; }
    if (d.glow) { this.light = 34; this.lightCol = d.glow; }
    if (d.ai === 'ambush') { this.state = 'submerged'; this.pose = 'special'; }
    this.pack = opts.pack || null; this.tameable = !!d.tame; this.affixT = 0; this.wanderT = 0;
    this.fadeIn = opts.fadeIn ? 0 : undefined;
    this.shadowR = this.r * 16;
    this.rewards = opts.rewards !== false;
  }
  get displayName() { return (this.affixes.length ? this.affixes.map((a) => AFFIXES[a].n).join(' ') + ' ' : '') + this.name; }
  findTarget() {
    let best = null, bd = 1e9;
    for (const p of G.players) {
      if (p.dead || p.puppet && !p.netTargetable) continue;
      const d = Math.hypot(p.x - this.x, p.y - this.y);
      if (d < bd) { bd = d; best = p; }
    }
    // pets and siege targets are also valid
    if (G.targetables) for (const t of G.targetables) { if (t.dead) continue; const d = Math.hypot(t.x - this.x, t.y - this.y) * (t.priority || 1); if (d < bd) { bd = d; best = t; } }
    return [best, bd];
  }
  aggro(t) {
    if (this.team === 2) this.team = 1;
    if (this.state === 'idle' || this.state === 'wander' || this.state === 'return' || this.state === 'submerged') {
      if (this.state === 'submerged') { this.pose = 'idle'; burst(this.x, this.y, 2, 12, ['#a9d6cc', '#6aa0a0'], 4, 0.5); sfx('hitHeavy', this); }
      this.state = 'chase'; this.stateT = 0; this.target = t;
      if (this.pack) for (const m of this.pack) if (m !== this && !m.dead && Math.hypot(m.x - this.x, m.y - this.y) < 10) m.aggro(t);
    }
  }
  onHurt(dmg, h) {
    if (h.src && (h.src.isPlayer || h.src.isPet) && this.state !== 'windup' && this.state !== 'active') this.aggro(h.src.isPet ? h.src.owner || h.src : h.src);
    else if (h.src && this.team !== 0) this.aggro(h.src.isPet ? h.src.owner || h.src : h.src);
    if (this.affixes.includes('vampiric')) {}
    if (h.src && this.affixes.includes('thorns') && h.tag === 'basic' && h.src.isPlayer && Math.hypot(h.src.x - this.x, h.src.y - this.y) < 2.5) hit(h.src, { dmg: this.dmg * 0.3, elem: 'phys', src: this, tag: 'dot' });
  }
  update(dt) {
    if (this.fadeIn !== undefined && this.fadeIn < 1) this.fadeIn += dt * 2;
    tickStatus(this, dt);
    if (this.dead) { this.deathT += dt; if (this.deathT > 2) this.remove = true; return; }
    this.animT += dt * (this.st.chill ? 0.6 : 1);
    this.stateT += dt;
    // knockback
    if (this.kbx || this.kby) {
      G.level.move(this, this.kbx * dt, this.kby * dt, this.moveMode);
      const k = Math.max(0, 1 - 9 * dt); this.kbx *= k; this.kby *= k;
      if (Math.abs(this.kbx) + Math.abs(this.kby) < 0.05) this.kbx = this.kby = 0;
    }
    this.affixTick(dt);
    this.unstickT = (this.unstickT || 0) + dt;
    if (this.unstickT > 1) { this.unstickT = 0; if (G.level.blocked(this.x, this.y, this.moveR * 0.8, this.moveMode)) { const [fx, fy] = G.level.findFree(this.x, this.y, 4); this.x = fx; this.y = fy; } }
    if (!canAct(this)) {
      if (this.state === 'windup' || this.state === 'active') { this.state = 'recover'; this.stateT = 0; this.cancelTele(); this.z = 0; }
      this.pose = this.st.frozen ? this.pose : 'hurt';
      return;
    }
    for (let i = 0; i < this.cds.length; i++) if (this.cds[i] > 0) this.cds[i] -= dt * (this.st.chill ? 0.7 : 1);
    this.think(dt);
  }
  cancelTele() { if (this.tele) { this.tele.life = 0; this.tele = null; } }
  moveToward(tx, ty, dt, mult = 1) {
    const dx = tx - this.x, dy = ty - this.y, l = Math.hypot(dx, dy);
    if (l < 0.05) return 0;
    let mx = dx / l, my = dy / l;
    // separation from other mobs
    let sx = 0, sy = 0;
    query(this.x, this.y, this.r + 0.6, (e) => { if (e === this || e.type !== 'mob' || e.dead) return; const ex = this.x - e.x, ey = this.y - e.y, el = Math.hypot(ex, ey) || 0.01; sx += ex / el; sy += ey / el; });
    mx += sx * 0.6; my += sy * 0.6;
    const ml = Math.hypot(mx, my) || 1;
    const sp = this.speed * slowMult(this) * mult;
    const hitWall = G.level.move(this, mx / ml * sp * dt, my / ml * sp * dt, this.moveMode);
    if (hitWall) { this.stuckT = (this.stuckT || 0) + dt; } else this.stuckT = 0;
    if (this.stuckT > 0.5) { // try sliding perpendicular
      const s = (this.id % 2 ? 1 : -1);
      G.level.move(this, -my / ml * sp * dt * s, mx / ml * sp * dt * s, this.moveMode);
    }
    this.facing = Math.atan2(my, mx);
    return l;
  }
  think(dt) {
    const d = this.def;
    const [tgt, td] = this.findTarget();
    switch (this.state) {
      case 'submerged':
        this.pose = 'special';
        if (tgt && td < 3.2) this.aggro(tgt);
        return;
      case 'idle': case 'wander': {
        this.pose = this.state === 'wander' ? 'walk' : 'idle';
        if (this.team === 1 && tgt && td < this.aggroR && (G.level.los(this.x, this.y, tgt.x, tgt.y) || td < 3)) { this.aggro(tgt); return; }
        this.wanderT -= dt;
        if (this.wanderT <= 0) {
          this.wanderT = 1.5 + R() * 3;
          if (R() < 0.5) { this.state = 'wander'; const a = R() * TAU, r = R() * 3; this.wx = this.home.x + Math.cos(a) * r; this.wy = this.home.y + Math.sin(a) * r; }
          else this.state = 'idle';
        }
        if (this.state === 'wander') { if (this.moveToward(this.wx, this.wy, dt, 0.4) < 0.2) this.state = 'idle'; }
        return;
      }
      case 'return': {
        this.pose = 'walk';
        this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.3 * dt);
        if (this.moveToward(this.home.x, this.home.y, dt, 1.3) < 0.5) { this.state = 'idle'; if (d.ai === 'ambush') { this.state = 'submerged'; } if (d.ai === 'beast') this.team = 2; }
        return;
      }
      case 'chase': case 'strafe': {
        const t = this.target && !this.target.dead ? this.target : tgt;
        this.target = t;
        if (!t) { this.state = 'return'; return; }
        const dist = Math.hypot(t.x - this.x, t.y - this.y) - ((t.r || 0.3) > 0.5 ? t.r - 0.3 : 0);
        if (Math.hypot(this.x - this.home.x, this.y - this.home.y) > this.leashR && !G.siege && !G.rift) { this.state = 'return'; this.target = null; return; }
        if (t.isPlayer && t !== tgt && td < dist - 2) this.target = tgt;
        if (G.siege && tgt && tgt !== t && td < 2.2 && dist > 2.5) this.target = tgt;
        // choose attack
        for (let i = 0; i < d.attacks.length; i++) {
          const a = d.attacks[i];
          if (this.cds[i] > 0 || dist > a.range || (a.minRange && dist < a.minRange)) continue;
          if (a.shape !== 'proj' && a.shape !== 'lob' && a.shape !== 'circleAt' && a.shape !== 'ward' && t.isPlayer && attackersOn(t) >= (G.maxAttackers || 3)) continue;
          if ((a.shape === 'proj' || a.shape === 'charge') && !G.level.los(this.x, this.y, t.x, t.y)) continue;
          if (a.shape === 'ward' && !this.wardTarget()) { this.cds[i] = 2; continue; }
          this.startAttack(i, t);
          return;
        }
        this.pose = 'walk';
        const ai = d.ai;
        if (ai === 'ranged' || ai === 'caster') {
          const keep = d.keep || 5;
          if (dist < keep - 1.5) { const a = Math.atan2(this.y - t.y, this.x - t.x) + (this.id % 2 ? 0.5 : -0.5); this.moveToward(this.x + Math.cos(a) * 2, this.y + Math.sin(a) * 2, dt, 0.85); }
          else if (dist > keep + 1 || !G.level.los(this.x, this.y, t.x, t.y)) this.chaseMove(t, dt);
          else { const a = Math.atan2(this.y - t.y, this.x - t.x) + (this.id % 2 ? 1.3 : -1.3); this.moveToward(t.x + Math.cos(a) * keep, t.y + Math.sin(a) * keep, dt, 0.5); }
          this.facing = Math.atan2(t.y - this.y, t.x - this.x);
        } else if (ai === 'blinker' && dist > 4 && this.stateT > 1.5 && R() < dt * 0.8) {
          // teleport behind target
          const a = Math.atan2(t.y - this.y, t.x - this.x);
          const nx = t.x + Math.cos(a) * 1.2, ny = t.y + Math.sin(a) * 1.2;
          if (!G.level.blocked(nx, ny, this.r)) { burst(this.x, this.y, 10, 10, ['#2a1f38', '#9b7bd0'], 3, 0.4); this.x = nx; this.y = ny; burst(nx, ny, 10, 10, ['#2a1f38', '#9b7bd0'], 3, 0.4); this.stateT = 0; sfx('dodge', this); }
        } else {
          const crowded = t.isPlayer && attackersOn(t) >= (G.maxAttackers || 3);
          if (crowded && dist < 3.2) {
            // strafe around at a respectful distance
            const a = Math.atan2(this.y - t.y, this.x - t.x) + (this.id % 2 ? 1 : -1) * dt * 0.9;
            this.moveToward(t.x + Math.cos(a) * 2.8, t.y + Math.sin(a) * 2.8, dt, 0.6);
            this.facing = Math.atan2(t.y - this.y, t.x - this.x);
          } else if (dist > 0.9) this.chaseMove(t, dt);
        }
        return;
      }
      case 'windup': this.windupState(dt); return;
      case 'active': this.activeState(dt); return;
      case 'recover':
        this.pose = 'idle'; this.poseFrame = -1;
        if (this.stateT >= (this.atk ? this.atk.recover : 0.4)) { this.state = 'chase'; this.stateT = 0; this.atk = null; this.atkTarget = null; }
        return;
    }
  }
  chaseMove(t, dt) {
    // path around obstacles using the player flow field when blocked or out of sight
    if (t.isPlayer && !G.siege && (this.stuckT > 0.15 || !G.level.los(this.x, this.y, t.x, t.y))) {
      const d = G.level.pflowDir(this.x, this.y);
      if (d) { this.moveToward(this.x + d[0], this.y + d[1], dt); this.facing = Math.atan2(t.y - this.y, t.x - this.x); return; }
    }
    this.moveToward(t.x, t.y, dt);
  }
  wardTarget() {
    let best = null;
    query(this.x, this.y, 8, (e) => { if (e.type === 'mob' && e !== this && !e.dead && e.team === this.team && !(e.shield > 0)) best = e; });
    return best;
  }
  startAttack(i, t) {
    const a = this.atk = this.def.attacks[i];
    this.cds[i] = a.cd * (0.8 + R() * 0.4);
    this.state = 'windup'; this.stateT = 0; this.atkTarget = t; this.comboLeft = (a.combo || 1) - 1;
    this.facing = Math.atan2(t.y - this.y, t.x - this.x);
    this.pose = a.shape === 'proj' || a.shape === 'lob' || a.shape === 'circleAt' || a.shape === 'ward' ? (this.kind === 'cultist' || this.kind === 'imp' ? 'cast' : 'atk') : 'atk';
    this.poseFrame = 0;
    this.aimX = t.x; this.aimY = t.y;
    const wu = a.windup * (G.diffTele || 1);
    this.wu = wu;
    const col = a.elem === 'fire' ? '#ff6a2a' : a.elem === 'frost' ? '#6ac8ff' : a.elem === 'storm' ? '#c8a0ff' : a.elem === 'gloam' ? '#9b5bd0' : '#ff3a2a';
    switch (a.shape) {
      case 'cone': this.tele = telegraph({ type: 'cone', x: this.x, y: this.y, ang: this.facing, r: a.r, width: a.width }, wu, col, () => ({ x: this.x, y: this.y, ang: this.facing })); break;
      case 'circle': this.tele = telegraph({ type: 'circle', x: this.x, y: this.y, r: a.r }, wu, col, () => ({ x: this.x, y: this.y })); break;
      case 'charge': this.tele = telegraph({ type: 'line', x: this.x, y: this.y, ang: this.facing, len: a.len, w: a.w * 2 }, wu, col, () => ({ x: this.x, y: this.y, ang: this.facing })); break;
      case 'circleAt': case 'leap': this.tele = telegraph({ type: 'circle', x: t.x, y: t.y, r: a.r }, wu + (a.shape === 'leap' ? a.active : 0), col); break;
      case 'lob': break;
      case 'proj': { // glint
        const [sx] = [0]; particle(this.x, this.y, 18, 0, 0, 0, '#ffffff', 0.2, { float: true, size: 2 }); break;
      }
    }
  }
  windupState(dt) {
    const a = this.atk, t = this.atkTarget;
    this.poseFrame = 0;
    // track target during early windup
    if (t && !t.dead && this.stateT < this.wu * 0.6) {
      const want = Math.atan2(t.y - this.y, t.x - this.x);
      this.facing += clamp(angDiff(this.facing, want), -4 * dt, 4 * dt);
      if (a.shape !== 'circleAt' && a.shape !== 'leap') { this.aimX = t.x; this.aimY = t.y; }
    }
    if (this.stateT >= this.wu) { this.state = 'active'; this.stateT = 0; this.poseFrame = 1; this.execute(); }
  }
  execute() {
    const a = this.atk, t = this.atkTarget;
    const info = { dmg: this.dmg * a.mult, elem: a.elem || this.def.elem || 'phys', src: this, kb: a.kb || 1.5, poise: a.poise || 10, status: a.status };
    const col = info.elem === 'fire' ? '#ffb03a' : info.elem === 'frost' ? '#8ad8ff' : info.elem === 'storm' ? '#c8a0ff' : info.elem === 'gloam' ? '#9b7bd0' : '#e8e0d0';
    this.tele = null;
    switch (a.shape) {
      case 'cone': coneHit(this.x, this.y, this.facing, a.r, a.width, this, info); slash(this.x, this.y, this.facing, a.r * 0.8, a.width, col, 0.15); sfx('swing', this); break;
      case 'circle': areaHit(this.x, this.y, a.r, this, info); ring(this.x, this.y, a.r, col, 0.3); burst(this.x, this.y, 2, 12, ['#9b7b55', '#6b5a42'], 4, 0.5); camera.addShake(2); sfx('hitHeavy', this); break;
      case 'circleAt': areaHit(this.aimX, this.aimY, a.r, this, info); flashCircle(this.aimX, this.aimY, a.r, col, 0.25); burst(this.aimX, this.aimY, 4, 14, [col, '#ffffff'], 4, 0.5); if (a.zone) zone(this.aimX, this.aimY, a.r * 0.8, 3, this, { kind: a.zone, dps: this.dmg * 0.25, elem: info.elem, light: 30 }); sfx(info.elem === 'fire' ? 'fire' : 'boom', this); break;
      case 'proj': {
        const n = a.count || 1, sp = a.spread || 0;
        const base = Math.atan2(this.aimY - this.y, this.aimX - this.x);
        for (let i = 0; i < n; i++) shoot(this, this.x, this.y, base + (n > 1 ? -sp / 2 + sp * i / (n - 1) : 0), { speed: a.speed || 9, range: (a.range || 7) + 2, look: a.look || 'orb', col: a.col || col, hit: info, light: a.look === 'fireball' ? 30 : a.elem === 'storm' ? 20 : 0, lightCol: a.col });
        sfx(a.look === 'arrow' ? 'bow' : 'cast', this);
        break;
      }
      case 'lob': {
        const tx = this.aimX + (R() - 0.5), ty = this.aimY + (R() - 0.5);
        const tl = telegraph({ type: 'circle', x: tx, y: ty, r: a.r }, 0.9, col);
        shoot(this, this.x, this.y, 0, { lob: true, tx, ty, lobDur: 0.9, look: a.look || 'spore', trail: a.zone === 'poison' ? '#9ad84a' : '#ff7a2a', onEnd: () => {
          areaHit(tx, ty, a.r, this, info);
          burst(tx, ty, 3, 12, a.zone === 'poison' ? ['#9ad84a', '#5a8a2a'] : ['#ffb03a', '#4b4146'], 4, 0.5);
          if (a.zone) zone(tx, ty, a.r * 0.85, 2.5, this, { kind: a.zone, dps: this.dmg * 0.15, elem: info.elem === 'poison' ? 'poison' : info.elem, light: a.zone === 'fire' ? 30 : 0 });
          sfx('hit', { x: tx, y: ty });
        } });
        break;
      }
      case 'charge': this.chargeSet = new Set(); this.chargeInfo = info; sfx('swingHeavy', this); break;
      case 'leap': this.leapFrom = [this.x, this.y]; this.leapInfo = info; break;
      case 'ward': { const w = this.wardTarget(); if (w) { w.shield = w.maxHp * 0.5; w.shieldMax = w.shield; beam(this.x, this.y, w.x, w.y, '#ffb03a', 0.3, 12); wordText(w.x, w.y, 'WARDED', '#ffb03a'); } break; }
    }
    if (!a.active) { this.state = 'recover'; this.stateT = 0; this.poseFrame = 2; this.afterAttack(); }
  }
  afterAttack() {
    if (this.comboLeft > 0 && this.atkTarget && !this.atkTarget.dead) {
      this.comboLeft--;
      this.state = 'windup'; this.stateT = 0; this.wu = this.atk.windup * 0.7 * (G.diffTele || 1);
      this.facing = Math.atan2(this.atkTarget.y - this.y, this.atkTarget.x - this.x);
      this.tele = telegraph({ type: 'cone', x: this.x, y: this.y, ang: this.facing, r: this.atk.r, width: this.atk.width }, this.wu, '#ff3a2a', () => ({ x: this.x, y: this.y, ang: this.facing }));
    }
  }
  activeState(dt) {
    const a = this.atk;
    if (a.shape === 'charge') {
      const sp = a.len / a.active;
      const ox = this.x, oy = this.y;
      const hitWall = G.level.move(this, Math.cos(this.facing) * sp * dt, Math.sin(this.facing) * sp * dt, this.moveMode);
      lineHit(ox, oy, this.x, this.y, a.w, this, this.chargeInfo, this.chargeSet);
      if (R() < 0.5) particle(this.x, this.y, 2, 0, 0, 2, '#a89870', 0.3);
      this.pose = 'atk'; this.poseFrame = 1;
      if (hitWall && this.stateT > 0.1) { this.stateT = a.active; camera.addShake(1); }
    } else if (a.shape === 'leap') {
      const t = Math.min(1, this.stateT / a.active);
      this.x = this.leapFrom[0] + (this.aimX - this.leapFrom[0]) * t; this.y = this.leapFrom[1] + (this.aimY - this.leapFrom[1]) * t;
      if (G.level.blocked(this.x, this.y, this.r, this.moveMode)) { const [fx, fy] = G.level.findFree(this.x, this.y, 2); this.x = fx; this.y = fy; }
      this.z = Math.sin(t * Math.PI) * 18;
      if (t >= 1) { this.z = 0; areaHit(this.x, this.y, a.r, this, this.leapInfo); burst(this.x, this.y, 2, 12, ['#5aaa7a', '#3a7a5a', '#a9d6cc'], 4, 0.4); ring(this.x, this.y, a.r, '#5aaa7a'); sfx('hit', this); }
    }
    if (this.stateT >= (a.active || 0)) { this.state = 'recover'; this.stateT = 0; this.poseFrame = 2; this.afterAttack(); }
  }
  affixTick(dt) {
    if (!this.affixes.length || this.state === 'idle') return;
    this.affixT -= dt;
    if (this.shieldMax) { if (this.shield <= 0) { this.shieldT += dt; if (this.shieldT > 8) { this.shield = this.shieldMax; this.shieldT = 0; wordText(this.x, this.y, 'SHIELD', '#a0f0ff'); } } }
    if (this.affixT > 0) return;
    this.affixT = 3.5 + R() * 2;
    const t = this.target;
    if (!t || t.dead) return;
    if (this.affixes.includes('molten')) zone(this.x, this.y, 1.1, 4, this, { kind: 'fire', dps: this.dmg * 0.3, elem: 'fire', light: 24 });
    if (this.affixes.includes('frozen')) {
      for (let i = 0; i < 3; i++) {
        const x = t.x + (R() - 0.5) * 4, y = t.y + (R() - 0.5) * 4;
        telegraph({ type: 'circle', x, y, r: 1.3 }, 1.2, '#6ac8ff');
        setTimeoutG(1.2, () => { areaHit(x, y, 1.3, this, { dmg: this.dmg * 0.9, elem: 'frost', src: this, statusPower: 2 }); ring(x, y, 1.3, '#8ad8ff'); sfx('freeze', { x, y }); });
      }
    }
    if (this.affixes.includes('blink') && Math.hypot(t.x - this.x, t.y - this.y) > 3) {
      const a = R() * TAU; const nx = t.x + Math.cos(a) * 1.5, ny = t.y + Math.sin(a) * 1.5;
      if (!G.level.blocked(nx, ny, this.r)) { burst(this.x, this.y, 10, 8, ['#c8a0ff'], 3, 0.3); this.x = nx; this.y = ny; burst(nx, ny, 10, 8, ['#c8a0ff'], 3, 0.3); }
    }
  }
  onDeath(src) {
    this.cancelTele();
    sfx('mobdie', this);
    const d = this.def;
    burst(this.x, this.y, 8, 10, ['#5a4a5a', '#8a7a8a', d.glow || '#3a2a3a'], 3, 0.5);
    if (d.split && this.scale >= 1) {
      for (let i = 0; i < 2; i++) { const m = addEntity(new Mob('slime_s', this.x + (R() - 0.5) * 0.6, this.y + (R() - 0.5) * 0.6, this.lvl, { hostile: true, rewards: this.rewards })); m.aggro(src && src.isPlayer ? src : this.target); m.kbx = (R() - 0.5) * 6; m.kby = (R() - 0.5) * 6; if (G.rift) G.rift.alive && G.rift.alive.push(m); }
    }
    if (d.deathBoom) {
      telegraph({ type: 'circle', x: this.x, y: this.y, r: 2 }, 0.8, '#ff6a2a');
      const x = this.x, y = this.y;
      setTimeoutG(0.8, () => { areaHit(x, y, 2, this, { dmg: this.dmg * 1.2, elem: 'fire', src: this, kb: 5 }); flashCircle(x, y, 2, '#ff8a3a'); burst(x, y, 6, 20, ['#ffb03a', '#4b4146', '#ff6a2a'], 6, 0.6); sfx('boom', { x, y }); });
    }
    if (this.affixes.includes('molten')) zone(this.x, this.y, 1.6, 3, this, { kind: 'fire', dps: this.dmg * 0.4, elem: 'fire' });
    if (src && src.isPlayer && src.has && src.has('a_combust') && this.st.burn) { areaHit(this.x, this.y, 1.6, src, src.hit(0.6, 'fire', { tag: 'skill', noReact: true })); flashCircle(this.x, this.y, 1.6, '#ff8a3a'); }
    if (src && src.isPlayer && src.legend && src.legend('glacialheart') && this.st.frozen) { areaHit(this.x, this.y, 2, src, src.hit(1, 'frost', { statusPower: 3 })); ring(this.x, this.y, 2, '#8ad8ff'); }
  }
  render(ctx) {
    super.render(ctx);
    if (this.shield > 0) {
      const [sx, sy] = camera.toScreen(this.x, this.y, 12);
      ctx.globalAlpha = 0.35 + 0.1 * Math.sin(G.time * 5);
      ellipse(ctx, sx, sy, this.r * 22, this.r * 26, '#a0f0ff');
      ctx.globalAlpha = 1;
    }
  }
  overlay(ctx) {
    super.overlay(ctx);
    if (this.elite && !this.dead && this.hpBarT <= 0 && this.state !== 'idle') {}
  }
}

export function spawnMob(id, x, y, lvl, opts) { return addEntity(new Mob(id, x, y, lvl, opts)); }
