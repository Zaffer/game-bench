// Monsters: entity, AI archetypes, elite affixes, world spawner. (Bosses live in bosses.js.)
import { G } from './state.js';
import { MON, SPAWNS, ELITE_AFFIX, hpStd, dmgStd, xpStd, WEAPONS } from './data.js';
import { damage, heal, addStatus, updateStatuses, spawnProj, spawnZone, addFx, burst, floater, part, moveEnt, applyKnockback, canAct, speedMult, statusParticles, statusPips, shake } from './combat.js';
import { rand, randInt, chance, clamp, dist, angDiff, pick, rng, TAU, hash2 } from './util.js';
import { sfxAt } from './snd.js';
import { spr, sprRot, tinted, addGlow, hpBar, text as drawText, isNight, R, onScreen } from './render.js';
import { BIOMES } from './world.js';
import { BOSS_AI } from './bosses.js';

let nextId = 1;
export function monLevelFor(map, x, y) {
  const p = G.player, tier = G.worldTier || 0;
  if (map.fixedLevel) return map.fixedLevel + (tier ? Math.max(0, p.level - map.fixedLevel) + tier - 1 : 0);
  const b = map.biomeAt ? BIOMES[map.biomeAt(x, y)] : null;
  const [lo, hi] = b ? b.lvl : [1, 30];
  if (tier) return Math.max(lo, p.level + tier - 1 + randInt(-1, 0));
  return clamp(p.level + randInt(-1, 0), lo, hi);
}

export function spawnMonster(id, x, y, level, o = {}) {
  const def = MON[id];
  if (!def) { console.warn('unknown monster', id); return null; }
  const m = {
    isMon: true, team: 1, id: 'm' + (nextId++), def, mid: id, name: def.name, level,
    x, y, z: 0, r: def.r, kx: 0, ky: 0, facing: rand(TAU), faceR: chance(0.5),
    st: {}, flash: 0, stagger: 0, animT: rand(5), state: 'idle', stT: rand(1, 3), cd: rand(0.3, 1.2), cd2: rand(2, 5),
    aggro: false, home: o.home || [x, y], ai: def.ai, fly: !!def.fly, weak: def.weak, resist: def.resist, boss: !!def.boss,
    sprKey: def.spr, human: !!def.human, light: def.light, lightCol: def.lightCol, elite: null, group: o.group, spawnRef: o.spawnRef || null,
    alpha: 1, seed: rand(100), noLoot: o.noLoot, summoned: o.summoned,
  };
  Object.assign(m, MONSTER);
  const S = G.S;
  const fr = m.human ? S.human[def.spr].fr.idle[0] : def.obj ? S.obj[def.spr][0] : S.mon[def.spr].r.move[0];
  m.h = fr.h - 6 + (!m.human && !def.obj && S.mon[def.spr].fly ? S.mon[def.spr].fly : 0);
  m.scale = def.mini ? 1.6 : 1;
  if (m.scale > 1) { m.h *= m.scale; }
  let hpM = def.hp, dmgM = def.dmg;
  const rb = G.rift ? G.rift.mods : null;
  if (o.elite) {
    m.elite = Array.isArray(o.elite) ? o.elite : rng.shuffle(Object.keys(ELITE_AFFIX)).slice(0, level >= 12 || G.rift ? 2 : 1);
    hpM *= 3.0; dmgM *= 1.25; m.kbResist = 0.5;
    m.name = m.elite.map((a) => ELITE_AFFIX[a].name).join(' ') + ' ' + def.name;
  }
  if (def.big || def.boss) m.kbResist = def.boss ? 0.08 : 0.35;
  if (def.big || def.boss || def.ai === 'bomber') m.unstoppable = !!(def.big || def.boss);
  const tier = G.worldTier || 0;
  m.maxHp = Math.round(hpStd(level) * hpM * [0.85, 1, 1.2][G.settings.difficulty ?? 1] * (1 + tier * 0.12) * (rb && rb.hp ? rb.hp : 1) * (o.hpMult || 1) * (G.coop && G.coop.p2 ? (def.boss ? 1.8 : 1.55) : 1)); // tougher with two heroes
  m.hp = m.maxHp;
  m.dmg = dmgStd(level) * dmgM * (1 + tier * 0.08) * (rb && rb.dmg ? rb.dmg : 1);
  m.spd = def.spd * (m.elite && m.elite.includes('swift') ? 1.35 : 1) * (rb && rb.spd ? rb.spd : 1);
  m.cdMult = m.elite && m.elite.includes('swift') ? 0.72 : 1;
  m.xp = def.noXp ? 0 : Math.round(xpStd(level) * Math.min(3, 0.6 + 0.4 * def.hp) * (m.elite ? 4 : 1) * (def.boss ? (def.mini ? 10 : 22) : 1) / (def.boss ? def.hp / 9 : 1));
  if (def.ai === 'shield') { m.guard = 0.3; m.guardUp = true; }
  if (def.boss && !def.mini) m.guard = undefined;
  if (o.aggro) m.aggro = true;
  if (def.boss) { m.phase = 1; m.moveCd = 1.5; m.sight = 11; }
  G.ents.push(m);
  return m;
}

const tele = { light: { col: 'rgba(230,60,50,0.09)', edge: 'rgba(255,110,90,0.45)', col2: 'rgba(255,90,60,0.2)' } };

const MONSTER = {
  target() {
    if (this.tauntT > 0 && this.tauntBy && !this.tauntBy.dead && !this.tauntBy.gone) return this.tauntBy;
    const p = G.heroFor ? G.heroFor(this) : G.player; // couch co-op: whichever hero is closer
    const h = this.lastHurtBy;
    if (h && h.isAlly && !h.dead && !h.untarget && dist(this.x, this.y, h.x, h.y) < 3 && dist(this.x, this.y, p.x, p.y) > 2.5) return h;
    return p.dead ? null : p;
  },
  alert(silent) {
    if (this.aggro) return;
    this.aggro = true; this.state = 'chase'; this.stT = 0; this.alertT = 0.7;
    if (!silent) sfxAt('telegraph', this.x, this.y, { vol: 0.5, pitch: 1.4 });
    for (const e of G.ents) if (e.isMon && !e.aggro && !e.dead && (e.group !== undefined && e.group === this.group || dist(e.x, e.y, this.x, this.y) < 4.5)) e.alert(true);
    if (this.boss && G.onBossAggro) G.onBossAggro(this);
  },
  // steer toward a point, using a path when the straight line is blocked
  approach(tx, ty, sp, dt) {
    this.moving = true;
    let nx = tx, ny = ty;
    if (!this.fly) {
      this.repath = (this.repath || 0) - dt;
      const los = this._los = (this.repath <= 0 || this._los === undefined) ? G.map.los(this.x, this.y, tx, ty) : this._los;
      if (!los || this.blockedT > 0.25) {
        if (this.repath <= 0 || !this.path) { this.repath = 0.55 + rand(0.2); this.path = G.map.path(this.x, this.y, tx, ty, 1200); this.pi = 0; }
        if (this.path && this.path.length) { let n = this.path[this.pi]; while (n && dist(this.x, this.y, n[0], n[1]) < 0.4) n = this.path[++this.pi]; if (n) { nx = n[0]; ny = n[1]; } }
      } else { if (this.repath <= 0) this.repath = 0.3; this.path = null; }
    }
    const dx = nx - this.x, dy = ny - this.y, l = Math.hypot(dx, dy) || 1;
    const ox = this.x, oy = this.y;
    moveEnt(this, (dx / l) * sp * dt, (dy / l) * sp * dt);
    const moved = Math.hypot(this.x - ox, this.y - oy);
    this.blockedT = moved < sp * dt * 0.4 ? (this.blockedT || 0) + dt : Math.max(0, (this.blockedT || 0) - dt * 2);
    this.faceR = dx - dy > 0;
    if (!this.lockFace) this.facing = Math.atan2(dy, dx);
  },
  face(t) { this.facing = Math.atan2(t.y - this.y, t.x - this.x); this.faceR = t.x - t.y > this.x - this.y; },
  setState(s, t = 0) { this.state = s; this.stT = t; },
  cancelFn() { return () => this.dead || this.stagger > 0 || !canAct(this); },
  hitOpts() { const oh = this.def.onHit; const o = {}; if (oh) o.status = [oh[0], oh[1], this.dmg * 0.25]; else if (this.elite && this.elite.includes('gloamtouched')) o.status = ['wither', 4, 0]; return o; },
  onStagger() { if (!this.boss && (this.state === 'wind' || this.state === 'fuse' || this.state === 'chant')) { if (this.state === 'fuse') return; this.setState('recover', 0.35); } },
  onDealt(t, dmg) { if (this.elite && this.elite.includes('vampiric')) { heal(this, this.maxHp * 0.06, false); floater(this.x, this.y, 'LEECH', '#e0524a', { z: this.h + 12 }); } },
  onHurt(dmg, o) {
    if (!this.aggro) this.alert();
    if (this.elite && this.elite.includes('thorned') && o.src && o.src.isPlayer && !o.dot && !o.skill && dist(this.x, this.y, o.src.x, o.src.y) < 2.6 && (this._thornT || 0) < G.time) { this._thornT = G.time + 0.6; damage(o.src, this.dmg * 0.35, { src: this, noStagger: true }); }
    if (this.boss && BOSS_AI[this.ai] && BOSS_AI[this.ai].onHurt) BOSS_AI[this.ai].onHurt(this, dmg, o);
  },
  onDeath(o) {
    const col = this.def.lightCol || '#d2cfd9';
    burst(this.x, this.y, 8 + this.h / 2, [col, '#ffffff', '#2b2238'], this.boss ? 40 : 12, this.boss ? 6 : 3.5, { up: 40 });
    sfxAt(this.boss ? 'bossDie' : 'enemyDie', this.x, this.y);
    if (this.boss) { shake(10); G.hitstop = 0.25; addFx({ kind: 'ring', x: this.x, y: this.y, r0: 0.5, r: 8, col: '#fdeeb0', life: 0.9, lw: 3, light: 10 }); }
    if (this.def.ai === 'spore') spawnZone({ shape: 'circle', x: this.x, y: this.y, r: 1.8, dmg: 0, team: 1, src: null, dur: 2.5, tick: 0.5, tickDmg: this.dmg * 0.3, elem: this.def.elem, tickStatus: ['poison', 3, this.dmg * 0.15], gcol: 'rgba(148,197,92,0.25)', partC: '#94c55c', fx: false });
    if (this.def.ai === 'bomber' && this.state !== 'boom') { spawnZone({ shape: 'circle', x: this.x, y: this.y, r: 1.5, delay: 0.12, dmg: this.dmg * 1.2 * 6, elem: this.def.elem, team: 0, src: G.player, boom: true, skill: true }); }
    if (this.elite && this.elite.includes('molten')) spawnZone({ shape: 'circle', x: this.x, y: this.y, r: 2.6, delay: 1.1, dmg: this.dmg * 1.4, elem: 'fire', team: 1, src: null, boom: true });
    const split = (this.elite && this.elite.includes('splitting')) ? [this.mid, 3] : this.def.split ? [this.def.split, 2] : null;
    if (split && !this.summoned && !o.tamed) for (let i = 0; i < split[1]; i++) { const a = rand(TAU); const f = G.map.nearestFree(this.x + Math.cos(a) * 0.8, this.y + Math.sin(a) * 0.8, 2); const c = spawnMonster(split[0], f[0], f[1], this.level, { aggro: true, noLoot: true, summoned: true, hpMult: 0.4 }); if (c) { c.kx = Math.cos(a) * 5; c.ky = Math.sin(a) * 5; c.xp = Math.round(c.xp * 0.3); } }
  },
  update(dt) {
    this.animT += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.dead) { this.deadT += dt; if (this.deadT > 0.32) this.gone = true; return; }
    const p = G.player;
    const dp = dist(this.x, this.y, p.x, p.y);
    if (dp > Math.max(30, R.viewR + 4) && !this.boss) return; // asleep (never while it could be on screen)
    updateStatuses(this, dt); if (this.dead) return;
    statusParticles(this);
    applyKnockback(this, dt);
    if (this.alertT > 0) this.alertT -= dt;
    if (this.tauntT > 0) this.tauntT -= dt;
    if (this.buffT > 0) this.buffT -= dt;
    if (this.enrage > 0) this.enrage -= dt;
    if (this.stagger > 0) { this.stagger -= dt; return; }
    if (!canAct(this)) return;
    if (this.elite) this.eliteTick(dt);
    const t = this.target();
    this.moving = false;
    if (!this.aggro) {
      // idle wander & perception
      const sight = (this.sight || 7.2) + (G.map.outdoor && isNight() ? 1.5 : 0);
      const dT = t ? dist(this.x, this.y, t.x, t.y) : 99;
      if (t && dT < sight && (dT < 3 || G.map.los(this.x, this.y, t.x, t.y))) { this.alert(); }
      else if (this.def.spd > 0 && !this.boss) {
        this.stT -= dt;
        if (this.stT <= 0) { this.stT = rand(2, 5); const a = rand(TAU), rr = rand(0.5, 2.5); this.wx = this.home[0] + Math.cos(a) * rr; this.wy = this.home[1] + Math.sin(a) * rr; }
        if (this.wx !== undefined && dist(this.x, this.y, this.wx, this.wy) > 0.3 && this.stT > 1.5) { const dx = this.wx - this.x, dy = this.wy - this.y, l = Math.hypot(dx, dy); moveEnt(this, (dx / l) * this.spd * 0.3 * dt, (dy / l) * this.spd * 0.3 * dt); this.moving = true; this.faceR = dx - dy > 0; }
      }
      return;
    }
    if (!t) { this.aggro = false; return; }
    // leash (overworld only)
    if (G.map.outdoor && !this.boss && dist(this.x, this.y, this.home[0], this.home[1]) > 24 && dp > 9) { this.aggro = false; this.state = 'idle'; this.hp = this.maxHp; this.x = this.home[0]; this.y = this.home[1]; return; }
    const d = dist(this.x, this.y, t.x, t.y);
    const sp = this.spd * speedMult(this) * (this.enrage > 0 ? 1.3 : 1);
    const ai = AI[this.ai] || BOSS_AI[this.ai] || AI.melee;
    (ai.update || ai).call(this, this, dt, t, d, sp);
    // separation
    if ((G.frame + this.seed | 0) % 2 === 0 && !this.def.obj && this.def.spd > 0) for (const e of G.ents) {
      if (e === this || e.dead || !e.isMon || e.def.obj) continue;
      const dx = this.x - e.x, dy = this.y - e.y, rr = this.r + e.r;
      if (Math.abs(dx) > rr || Math.abs(dy) > rr) continue;
      const dd = Math.hypot(dx, dy);
      if (dd < rr && dd > 0.001) { const push = (rr - dd) * 0.5 * (e.boss ? 1 : 0.5); moveEnt(this, (dx / dd) * push, (dy / dd) * push); }
    }
  },
  eliteTick(dt) {
    const a = this.elite;
    this.eT = (this.eT || 0) + dt;
    if (a.includes('molten') && this.moving && this.aggro && (this._mt = (this._mt || 0) - dt) <= 0) { this._mt = 0.45; spawnZone({ shape: 'circle', x: this.x, y: this.y, r: 0.75, dmg: 0, team: 1, src: this, dur: 2.6, tick: 0.5, tickDmg: this.dmg * 0.3, elem: 'fire', gcol: 'rgba(240,120,50,0.35)', partC: '#f29a4a', fx: false }); }
    if (a.includes('frostbound') && this.aggro && (this._ft = (this._ft || 3) - dt) <= 0) { this._ft = 4; spawnZone({ shape: 'circle', x: this.x, y: this.y, r: 3, delay: 0.9, follow: this, dmg: this.dmg * 0.5, elem: 'frost', team: 1, src: this, status: ['chill', 3, 0], col: 'rgba(134,201,234,0.1)', edge: 'rgba(194,230,245,0.7)', col2: 'rgba(134,201,234,0.25)' }); }
    if (a.includes('warded')) { const ph = this.eT % 9; const was = this.immune; this.immune = this.aggro && ph > 6.2; if (this.immune && !was) { floater(this.x, this.y, 'WARDED', '#fdeeb0', { z: this.h + 12 }); sfxAt('buff', this.x, this.y, { vol: 0.5 }); } }
  },
  // generic telegraphed melee swing
  swing(t, o = {}) {
    this.face(t);
    const wind = (o.wind ?? this.def.wind ?? 0.45) * (this.cdMult || 1);
    const range = (o.range ?? this.def.range ?? 1.2) + 0.35 + this.r * 0.4;
    this.setState('wind', wind); this.lockFace = true;
    const heavy = o.heavy ?? this.def.heavy;
    spawnZone({ shape: 'cone', x: this.x, y: this.y, ang: this.facing, arc: o.arc ?? this.def.arc ?? 1.5, r: range, delay: wind, follow: this, dmg: this.dmg * (o.mult || 1) * (this.buffT > 0 ? 1.3 : 1), elem: this.def.elem === 'phys' || !this.def.onHit ? 'phys' : this.def.elem, team: 1, src: this, kb: heavy ? 6 : 2.5, heavy, cancelIf: this.cancelFn(), ...(heavy ? {} : tele.light), ...this.hitOpts(), ...(o.zone || {}) });
    if (heavy) sfxAt('telegraph', this.x, this.y, { vol: 0.5 });
    this.nextCd = (o.cd ?? this.def.cd ?? 1.2) * rand(0.85, 1.2) * (this.cdMult || 1);
  },
  windDone(dt) { // returns true when the wind-up finished this frame
    this.stT -= dt;
    if (this.stT <= 0) { this.lockFace = false; this.kx += Math.cos(this.facing) * 2.5; this.ky += Math.sin(this.facing) * 2.5; this.atkT = 0.2; this.setState('recover', this.nextCd || 1); return true; }
    return false;
  },
  render(ctx, sx, sy) {
    const S = G.S, def = this.def;
    let s;
    const t = this.animT;
    if (this.human) {
      const fx = Math.cos(this.facing), fy = Math.sin(this.facing);
      const dir = (fx + fy >= 0 ? 'f' : 'b') + (fx - fy >= 0 ? 'r' : 'l');
      const set = S.human[this.sprKey][dir];
      s = this.state === 'wind' ? set.atk[0] : this.atkT > 0 ? set.atk[1] : this.moving ? set.walk[Math.floor(t * 8) % 4] : set.idle[Math.floor(t * 2) % 2];
      this._dir = dir;
    } else if (def.obj) { const fr = S.obj[this.sprKey]; s = fr[Math.floor(t * 3) % fr.length]; }
    else {
      const set = S.mon[this.sprKey], fr = set[this.faceR ? 'r' : 'l'].move;
      const moving = this.moving || set.fly || this.state === 'wind' || this.state === 'charge' || this.state === 'fuse';
      s = fr[moving ? Math.floor(t * (this.state === 'charge' ? 16 : 8)) % fr.length : (Math.floor(t * 2.2) % 2) * 2 % fr.length];
      if (set.fly && !this.jumpZ) sy -= set.fly;
      if (set.glow) addGlow(this.x, this.y, 10, 0.8, set.glow, 0.35);
    }
    if (this.jumpZ) sy -= this.jumpZ;
    let a = this.alpha;
    if (this.dead) { a *= clamp(1 - this.deadT / 0.32, 0, 1); s = tinted(s, '#ffffff'); }
    else if (this.flash > 0) s = tinted(s, '#ffffff');
    else if (this.st.freeze) s = tinted(s, '#86c9ea');
    else if (this.state === 'fuse' && Math.floor(t * 14) % 2) s = tinted(s, '#fdeeb0');
    else if (this.state === 'wind' && this.def.heavy && Math.floor(t * 10) % 2) s = tinted(s, '#ffb0a0');
    if (a < 1) ctx.globalAlpha = a * (ctx.globalAlpha || 1);
    if (this.elite && !this.dead) { // coloured aura rim
      const col = ELITE_AFFIX[this.elite[0]].col;
      const g = tinted(s, col);
      ctx.drawImage(g.c, sx - g.ax - 1, sy - g.ay); ctx.drawImage(g.c, sx - g.ax + 1, sy - g.ay); ctx.drawImage(g.c, sx - g.ax, sy - g.ay - 1);
    }
    if (this.human && this._dir[0] === 'b') this.drawWeapon(ctx, sx, sy);
    if (this.scale > 1) { ctx.save(); ctx.translate(sx, sy); ctx.scale(this.scale, this.scale); ctx.drawImage(s.c, -s.ax, -s.ay); ctx.restore(); }
    else spr(s, sx, sy);
    if (this.human && this._dir[0] !== 'b') this.drawWeapon(ctx, sx, sy);
    if (a < 1) ctx.globalAlpha = 1;
    if (this.immune && !this.dead) { ctx.strokeStyle = 'rgba(253,238,176,0.9)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(sx, sy - this.h / 2, this.r * 22 + 4, this.h / 2 + 5, 0, 0, TAU); ctx.stroke(); }
    if (this.buffT > 0) addGlow(this.x, this.y, 8, 0.9, '#8a52c4', 0.35);
    if (this.guard && this.guardUp && !this.dead) { const gx = sx + Math.round((Math.cos(this.facing) - Math.sin(this.facing)) * 7), gy = sy - 8 + Math.round((Math.cos(this.facing) + Math.sin(this.facing)) * 3.5); ctx.fillStyle = 'rgba(210,207,217,0.85)'; ctx.fillRect(gx - 1, gy - 3, 3, 6); ctx.fillStyle = '#ffffff'; ctx.fillRect(gx - 1, gy - 3, 1, 2); }
  },
  drawWeapon(ctx, sx, sy) {
    const ws = G.S.weapon[WEAPONS[this.def.weapon] ? WEAPONS[this.def.weapon].spr : 'sword']; if (!ws) return;
    const right = this._dir[1] === 'r';
    const sdx = Math.cos(this.facing) - Math.sin(this.facing), sdy = (Math.cos(this.facing) + Math.sin(this.facing)) * 0.5;
    const phi = Math.atan2(sdy, sdx);
    let rot = right ? 0.5 : -0.5;
    if (this.def.weapon === 'bow') rot = this.state === 'wind' ? phi : right ? -0.3 : Math.PI + 0.3;
    else if (this.state === 'wind') rot = phi + Math.PI / 2 - 1.8;
    else if (this.atkT > 0) rot = phi + Math.PI / 2 + 1.2;
    sprRot(ws, sx + (right ? 5 : -5), sy - 10, rot);
  },
  overhead(ctx, sx, sy) {
    if (this.dead || this.alpha < 0.4) return;
    const top = sy - this.h - (this.jumpZ || 0) - 4;
    if (this.boss && !this.def.mini) return;
    if (this.hp < this.maxHp || this.elite || this.boss) hpBar(ctx, sx, top, this.elite || this.boss ? 22 : 14, this.hp / this.maxHp, this.elite ? '#f2a43c' : '#e0524a');
    if ((this.elite || this.boss) && this.aggro) drawText(this.name, sx, top - 2, this.elite ? ELITE_AFFIX[this.elite[0]].col : '#f2a43c');
    statusPips(ctx, this, sx, top - (this.elite ? 14 : 6));
    if (this.alertT > 0) drawText('!', sx, top - 6, '#f8c96a', 2);
    else if (!this.aggro && !this.elite && this.level >= G.player.level + 3 && dist(this.x, this.y, G.player.x, G.player.y) < 9) drawText('LV ' + this.level + ' !', sx, top - 2, '#ff6a5a');
    if (this.def.tame && !this.elite && this.hp / this.maxHp <= 0.35 && G.player.mats.charm > 0 && dist(this.x, this.y, G.player.x, G.player.y) < 5) drawText('TAME?', sx, top - 6, '#e58fb0');
  },
};

// ---- AI archetypes -------------------------------------------------------------------------------------------------
const AI = {
  melee(m, dt, t, d, sp) {
    if (m.atkT > 0) m.atkT -= dt;
    if (m.state === 'wind') { m.windDone(dt); return; }
    if (m.state === 'recover') { m.stT -= dt; if (m.stT <= 0) m.setState('chase'); else if (m.def.flank && d < 3) { const a = Math.atan2(m.y - t.y, m.x - t.x) + 0.9 * (m.seed > 50 ? 1 : -1); m.approach(t.x + Math.cos(a) * 2.4, t.y + Math.sin(a) * 2.4, sp * 0.7, dt); } return; }
    const range = (m.def.range || 1.2) + t.r;
    if (d > range * 0.85) {
      if (m.def.flank && d < 6 && d > 2.2) { const a = Math.atan2(m.y - t.y, m.x - t.x) + 0.7 * (m.seed > 50 ? 1 : -1); m.approach(t.x + Math.cos(a) * 1.2, t.y + Math.sin(a) * 1.2, sp, dt); }
      else m.approach(t.x, t.y, sp, dt);
    } else m.swing(t);
  },
  leaper(m, dt, t, d, sp) {
    if (m.state === 'wind') {
      m.stT -= dt;
      if (m.stT <= 0) { m.setState('jump', 0); m.jx0 = m.x; m.jy0 = m.y; sfxAt('dodge', m.x, m.y, { vol: 0.3, pitch: 0.7 }); }
      return;
    }
    if (m.state === 'jump') {
      m.stT += dt; const k = Math.min(1, m.stT / 0.42);
      const nx = m.jx0 + (m.jx - m.jx0) * k, ny = m.jy0 + (m.jy - m.jy0) * k;
      if (G.map.free(nx, ny, 0.2)) { m.x = nx; m.y = ny; }
      m.jumpZ = Math.sin(k * Math.PI) * 16;
      if (k >= 1) { m.jumpZ = 0; m.setState('recover', rand(0.8, 1.3) * m.cdMult); burst(m.x, m.y, 1, '#d2cfd9', 6, 2, { up: 10 }); }
      return;
    }
    if (m.state === 'recover') { m.stT -= dt; if (m.stT <= 0) m.setState('chase'); return; }
    if (d < 5.2 && (d < 2 || G.map.los(m.x, m.y, t.x, t.y))) {
      m.face(t);
      const lead = 0.25;
      let jx = t.x + (t.moving ? Math.cos(t.facing) * lead * 2 : 0), jy = t.y + (t.moving ? Math.sin(t.facing) * lead * 2 : 0);
      const dj = dist(m.x, m.y, jx, jy); if (dj > 4.4) { jx = m.x + ((jx - m.x) / dj) * 4.4; jy = m.y + ((jy - m.y) / dj) * 4.4; }
      m.jx = jx; m.jy = jy;
      m.setState('wind', 0.42);
      spawnZone({ shape: 'circle', x: jx, y: jy, r: 0.95 * (m.scale > 1 ? 1.6 : 1), delay: 0.42 + 0.42, dmg: m.dmg, elem: m.def.elem, team: 1, src: m, kb: 3, cancelIf: () => m.dead || m.state === 'recover' || m.state === 'chase', ...tele.light, ...m.hitOpts() });
    } else { // hop along
      m.hopT = (m.hopT || 0) + dt;
      if (m.hopT % 0.7 < 0.4) m.approach(t.x, t.y, sp * 1.5, dt);
    }
  },
  charger(m, dt, t, d, sp) {
    if (m.atkT > 0) m.atkT -= dt;
    if (m.state === 'wind') { if (m.gore) { if (m.windDone(dt)) m.gore = false; return; } m.stT -= dt; if (m.stT <= 0) { m.setState('charge', 0); m.chargeHit = false; m.cx0 = m.x; m.cy0 = m.y; sfxAt('swingHeavy', m.x, m.y); } return; }
    if (m.state === 'charge') {
      m.stT += dt; m.moving = true;
      const v = 12.5 * (m.cdMult < 1 ? 1.15 : 1);
      const hitWall = moveEnt(m, Math.cos(m.facing) * v * dt, Math.sin(m.facing) * v * dt);
      if (R_frame() % 3 === 0) part(m.x, m.y, 1, rand(-1, 1), rand(-1, 1), 16, 0.3, '#d2cfd9', 2, 0, 0.6);
      if (m.def.trail === 'fire' && (m._tt = (m._tt || 0) - dt) <= 0) { m._tt = 0.08; spawnZone({ shape: 'circle', x: m.x, y: m.y, r: 0.7, dmg: 0, team: 1, src: m, dur: 2.5, tick: 0.5, tickDmg: m.dmg * 0.3, elem: 'fire', gcol: 'rgba(240,120,50,0.35)', partC: '#f29a4a', fx: false }); }
      if (!m.chargeHit) for (const e of [G.player, G.pet, G.coop && G.coop.p2].filter((x) => x && !x.dead && !x.gone)) if (dist(m.x, m.y, e.x, e.y) < m.r + e.r + 0.25) { m.chargeHit = true; damage(e, m.dmg * 1.35, { src: m, kb: 9, heavy: true, dir: [Math.cos(m.facing), Math.sin(m.facing)], ...m.hitOpts() }); }
      if (hitWall && !m.chargeHit && m.stT > 0.12) { addStatus(m, 'stun', 1.6, 0, null, true); floater(m.x, m.y, 'STUNNED', '#f8e08a', { z: m.h + 8 }); shake(3); sfxAt('hitHeavy', m.x, m.y); m.setState('recover', 0.4); m.lockFace = false; return; }
      if (hitWall || m.stT > 0.62 || dist(m.x, m.y, m.cx0, m.cy0) > 7.5) { m.setState('recover', rand(1.0, 1.5) * m.cdMult); m.lockFace = false; }
      return;
    }
    if (m.state === 'recover') { m.stT -= dt; if (m.stT <= 0) m.setState('chase'); return; }
    m.cd -= dt;
    if (d < 1.5 + t.r) { m.gore = true; m.swing(t, { wind: 0.4, range: 1.2, arc: 1.4, cd: 1.1 }); }
    else if (d < 8 && d > 2.6 && m.cd <= 0 && G.map.los(m.x, m.y, t.x, t.y)) {
      m.face(t); m.lockFace = true; m.gore = false; m.cd = rand(2.5, 4) * m.cdMult;
      m.setState('wind', 0.72);
      spawnZone({ shape: 'line', x: m.x, y: m.y, ang: m.facing, len: 7.5, w: 1.15, delay: 0.72, dmg: 0, team: 1, src: m, fx: false, cancelIf: () => m.dead || m.state !== 'wind' });
      sfxAt('telegraph', m.x, m.y, { vol: 0.6 });
    } else m.approach(t.x, t.y, sp, dt);
  },
  ranged(m, dt, t, d, sp) {
    if (m.atkT > 0) m.atkT -= dt;
    const def = m.def;
    if (m.state === 'wind') {
      m.stT -= dt; m.face(t);
      if (m.stT <= 0) {
        const lead = d / (def.proj === 'arrow' ? 14 : 10) * 0.5;
        const ax = t.x + (t.moving ? Math.cos(t.facing) * lead * 4 : 0), ay = t.y + (t.moving ? Math.sin(t.facing) * lead * 4 : 0);
        const ang = Math.atan2(ay - m.y, ax - m.x);
        const kind = def.proj || 'dart';
        spawnProj({ x: m.x + Math.cos(ang) * 0.4, y: m.y + Math.sin(ang) * 0.4, ang, spd: kind === 'arrow' ? 14 : kind === 'gloamorb' ? 7.5 : 10.5, team: 1, src: m, dmg: m.dmg * (m.buffT > 0 ? 1.3 : 1), elem: kind === 'arrow' ? 'phys' : def.elem, kind, life: 1.4, kb: 2, ...m.hitOpts() });
        sfxAt(kind === 'arrow' ? 'bow' : 'swing', m.x, m.y, { vol: 0.5 });
        m.atkT = 0.2; m.setState('chase'); m.cd = (def.cd || 2) * rand(0.85, 1.2) * m.cdMult;
      }
      return;
    }
    m.cd -= dt;
    const los = d < (def.range || 7) && G.map.los(m.x, m.y, t.x, t.y);
    const keep = def.keep || 4.5;
    if (d < keep - 1.3) { const a = Math.atan2(m.y - t.y, m.x - t.x); m.approach(m.x + Math.cos(a) * 2, m.y + Math.sin(a) * 2, sp * 0.85, dt); m.face(t); }
    else if (!los || d > (def.range || 7) * 0.9) m.approach(t.x, t.y, sp, dt);
    else { const a = Math.atan2(m.y - t.y, m.x - t.x) + (m.seed > 50 ? 1.57 : -1.57); m.approach(m.x + Math.cos(a), m.y + Math.sin(a), sp * 0.35, dt); m.face(t); }
    if (m.cd <= 0 && los) { m.setState('wind', (def.wind || 0.5) * m.cdMult); m.face(t); }
  },
  shaman(m, dt, t, d, sp) {
    if (m.state === 'chant') {
      m.stT -= dt;
      if (R_frame() % 4 === 0) part(m.x + rand(-0.3, 0.3), m.y + rand(-0.3, 0.3), 14, 0, 0, 25, 0.5, '#b783e6', 1, 0);
      if (m.stT <= 0) {
        addFx({ kind: 'ring', x: m.x, y: m.y, r0: 0.5, r: 6, col: '#b783e6', life: 0.5 }); sfxAt('gloam', m.x, m.y);
        for (const e of G.ents) if (e.isMon && !e.dead && e !== m && dist(e.x, e.y, m.x, m.y) < 6.5) { heal(e, e.maxHp * 0.2, true); e.buffT = 6; }
        m.setState('chase'); m.cd2 = 9;
      }
      return;
    }
    m.cd2 -= dt;
    if (m.cd2 <= 0 && G.ents.some((e) => e.isMon && !e.dead && e !== m && e.aggro && dist(e.x, e.y, m.x, m.y) < 6.5)) { m.setState('chant', 1.1); floater(m.x, m.y, 'CHANTING', '#b783e6', { z: m.h + 10 }); sfxAt('telegraph', m.x, m.y); return; }
    AI.ranged(m, dt, t, d, sp);
  },
  swoop(m, dt, t, d, sp) {
    if (m.state === 'wind') { m.stT -= dt; if (m.stT <= 0) { m.setState('dive', 0); m.chargeHit = false; } return; }
    if (m.state === 'dive') {
      m.stT += dt; m.moving = true;
      moveEnt(m, Math.cos(m.facing) * 11 * dt, Math.sin(m.facing) * 11 * dt);
      if (!m.chargeHit && dist(m.x, m.y, t.x, t.y) < m.r + t.r + 0.2) { m.chargeHit = true; damage(t, m.dmg, { src: m, kb: 3, dir: [Math.cos(m.facing), Math.sin(m.facing)], ...m.hitOpts() }); }
      if (m.stT > 0.55) { m.setState('chase'); m.cd = rand(1.8, 3) * m.cdMult; m.orb = Math.atan2(m.y - t.y, m.x - t.x); }
      return;
    }
    m.cd -= dt;
    m.orb = (m.orb ?? rand(TAU)) + dt * 1.6 * (m.seed > 50 ? 1 : -1);
    m.approach(t.x + Math.cos(m.orb) * 3.4, t.y + Math.sin(m.orb) * 3.4, sp, dt);
    if (m.cd <= 0 && d < 5.5) {
      m.face(t); m.setState('wind', 0.38);
      spawnZone({ shape: 'line', x: m.x, y: m.y, ang: m.facing, len: 6, w: 0.7, delay: 0.38, dmg: 0, team: 1, src: m, fx: false, ...tele.light, cancelIf: () => m.dead || m.state === 'chase' });
    }
  },
  webber(m, dt, t, d, sp) {
    m.cd2 -= dt;
    if (m.state === 'chase' && d > 3 && d < 7.5 && m.cd2 <= 0 && G.map.los(m.x, m.y, t.x, t.y)) {
      m.cd2 = rand(5, 7.5); m.face(t);
      spawnProj({ x: m.x, y: m.y, ang: m.facing, spd: 11.5, team: 1, src: m, dmg: m.dmg * 0.5, kind: 'web', life: 0.9, status: ['root', 1.3, 0], kb: 0 });
      sfxAt('swing', m.x, m.y, { pitch: 1.6, vol: 0.5 });
      if (m.def.summons && G.ents.filter((e) => e.summoned && !e.dead).length < 4) { const f = G.map.nearestFree(m.x + rand(-2, 2), m.y + rand(-2, 2), 2); spawnMonster(m.def.summons, f[0], f[1], m.level, { aggro: true, noLoot: true, summoned: true, hpMult: 0.6 }); sfxAt('summon', m.x, m.y); }
    }
    AI.melee(m, dt, t, d, sp * (d > 3 ? 1.15 : 1));
  },
  spore(m, dt, t, d, sp) {
    if (m.state === 'wind') {
      m.stT -= dt;
      if (m.stT <= 0) {
        spawnZone({ shape: 'circle', x: m.x, y: m.y, r: 2.4, dmg: m.dmg * 0.6, elem: m.def.elem, team: 1, src: m, dur: 4, tick: 0.5, tickDmg: m.dmg * 0.35, tickStatus: ['poison', 3, m.dmg * 0.15], gcol: m.def.elem === 'gloam' ? 'rgba(138,82,196,0.25)' : 'rgba(148,197,92,0.25)', partC: m.def.elem === 'gloam' ? '#b783e6' : '#94c55c' });
        sfxAt('poison', m.x, m.y); m.setState('recover', 1.2); m.cd = 6.5 * m.cdMult;
      }
      return;
    }
    if (m.state === 'recover') { m.stT -= dt; if (m.stT <= 0) m.setState('chase'); return; }
    m.cd -= dt;
    if (d > 2) m.approach(t.x, t.y, sp, dt);
    if (d < 2.8 && m.cd <= 0) { m.setState('wind', 0.7); spawnZone({ shape: 'circle', x: m.x, y: m.y, r: 2.4, delay: 0.7, dmg: 0, team: 1, src: m, fx: false, cancelIf: m.cancelFn() }); }
  },
  shield(m, dt, t, d, sp) {
    if (m.atkT > 0) m.atkT -= dt;
    m.guardUp = m.state === 'chase';
    if (m.state === 'wind') { m.windDone(dt); return; }
    if (m.state === 'recover') { m.stT -= dt; if (m.stT <= 0) m.setState('chase'); return; }
    // turn slowly: circling behind it works
    const want = Math.atan2(t.y - m.y, t.x - m.x);
    m.facing += clamp(angDiff(m.facing, want), -2.6 * dt, 2.6 * dt);
    m.lockFace = true;
    const range = (m.def.range || 1.2) + t.r;
    if (d > range * 0.85) m.approach(t.x, t.y, sp, dt);
    else if (Math.abs(angDiff(m.facing, want)) < 0.6) { m.lockFace = false; m.swing(t, { cd: (m.def.cd || 1.3) + 0.5 }); }
    m.faceR = Math.cos(m.facing) - Math.sin(m.facing) > 0;
  },
  caster(m, dt, t, d, sp) {
    if (m.atkT > 0) m.atkT -= dt;
    if (m.state === 'wind') {
      m.stT -= dt; m.face(t);
      if (m.stT <= 0) {
        const n = m.elite ? 3 : m.level >= 9 ? 2 : 1;
        for (let i = 0; i < n; i++) {
          const ox = i ? rand(-2.2, 2.2) : (t.moving ? Math.cos(t.facing) * 0.9 : 0), oy = i ? rand(-2.2, 2.2) : (t.moving ? Math.sin(t.facing) * 0.9 : 0);
          spawnZone({ shape: 'circle', x: t.x + ox, y: t.y + oy, r: 1.45, delay: 0.85 + i * 0.25, dmg: m.dmg * (m.buffT > 0 ? 1.3 : 1), elem: m.def.elem, team: 1, src: m, kb: 2, ...m.hitOpts() });
        }
        sfxAt('magic', m.x, m.y, { vol: 0.6 }); m.atkT = 0.3;
        m.setState('chase'); m.cd = rand(2.4, 3.4) * m.cdMult;
      }
      return;
    }
    m.cd -= dt; m.cd2 -= dt;
    if (d < 2.6 && m.cd2 <= 0) { // blink away
      m.cd2 = 6;
      for (let k = 0; k < 12; k++) { const a = rand(TAU), rr = rand(4.5, 6.5); const nx = t.x + Math.cos(a) * rr, ny = t.y + Math.sin(a) * rr; if (G.map.free(nx, ny, 0.3) && G.map.los(nx, ny, t.x, t.y)) { burst(m.x, m.y, 10, [m.def.lightCol || '#b783e6', '#ffffff'], 10, 3); m.x = nx; m.y = ny; burst(m.x, m.y, 10, [m.def.lightCol || '#b783e6', '#ffffff'], 10, 3); sfxAt('portal', m.x, m.y, { vol: 0.4, pitch: 1.6 }); break; } }
      return;
    }
    const los = G.map.los(m.x, m.y, t.x, t.y);
    if (d < 4) { const a = Math.atan2(m.y - t.y, m.x - t.x); m.approach(m.x + Math.cos(a) * 2, m.y + Math.sin(a) * 2, sp * 0.8, dt); }
    else if (d > 7.5 || !los) m.approach(t.x, t.y, sp, dt);
    else { const a = Math.atan2(m.y - t.y, m.x - t.x) + (m.seed > 50 ? 1.57 : -1.57); m.approach(m.x + Math.cos(a), m.y + Math.sin(a), sp * 0.4, dt); }
    m.face(t);
    if (m.cd <= 0 && d < 9 && los) m.setState('wind', 0.5);
  },
  slam(m, dt, t, d, sp) {
    if (m.state === 'wind') { m.stT -= dt; if (m.stT <= 0) { m.setState('recover', rand(1.4, 1.9) * m.cdMult); shake(5); } return; }
    if (m.state === 'recover') { m.stT -= dt; if (m.stT <= 0) m.setState('chase'); return; }
    m.cd2 -= dt;
    if (d < 2.3 + t.r) {
      m.setState('wind', 0.95);
      spawnZone({ shape: 'circle', x: m.x, y: m.y, r: 2.9, delay: 0.95, follow: m, dmg: m.dmg * 1.4, elem: m.def.elem, team: 1, src: m, kb: 7, heavy: true, boom: true, cancelIf: () => m.dead || !canAct(m), ...m.hitOpts() });
      sfxAt('telegraph', m.x, m.y);
    } else if (d > 4 && d < 10 && m.cd2 <= 0 && G.map.los(m.x, m.y, t.x, t.y)) {
      m.cd2 = rand(4.5, 6.5) * m.cdMult; m.face(t);
      if (m.def.roots) { // line of erupting roots toward the target
        const a = Math.atan2(t.y - m.y, t.x - m.x);
        for (let i = 1; i <= 5; i++) { const rr = i * (d + 1.5) / 5; spawnZone({ shape: 'circle', x: m.x + Math.cos(a) * rr, y: m.y + Math.sin(a) * rr, r: 1.05, delay: 0.5 + i * 0.16, dmg: m.dmg * 0.9, elem: m.def.elem, team: 1, src: m, kb: 3, status: ['root', 1.0, 0] }); }
      } else {
        const tx = t.x + (t.moving ? Math.cos(t.facing) * 1.2 : 0), ty = t.y + (t.moving ? Math.sin(t.facing) * 1.2 : 0);
        spawnProj({ x: m.x, y: m.y, team: 1, src: m, dmg: m.dmg * 1.1, elem: m.def.elem, kind: m.def.elem === 'frost' ? 'ice' : m.def.elem === 'fire' ? 'fire' : 'rock', vx: 0, vy: 0, lob: { tx, ty, t: 1.0, h: 46 }, aoe: { r: 1.5 }, scale: 1.4 });
        spawnZone({ shape: 'circle', x: tx, y: ty, r: 1.5, delay: 1.0, dmg: 0, team: 1, src: m, fx: false });
      }
      m.setState('recover', 0.8); sfxAt('swingHeavy', m.x, m.y);
    } else m.approach(t.x, t.y, sp, dt);
  },
  phaser(m, dt, t, d, sp) {
    if (m.atkT > 0) m.atkT -= dt;
    if (m.state === 'fade') {
      m.stT -= dt; m.alpha = Math.max(0.12, m.stT / 0.5); m.untarget = true; m.invuln = 1;
      if (m.stT <= 0) {
        const a = t.facing + Math.PI + rand(-0.6, 0.6);
        let nx = t.x + Math.cos(a) * 1.6, ny = t.y + Math.sin(a) * 1.6;
        if (!G.map.free(nx, ny, 0.3)) [nx, ny] = G.map.nearestFree(t.x, t.y, 3);
        m.x = nx; m.y = ny; m.setState('appear', 0.3);
      }
      return;
    }
    if (m.state === 'appear') { m.stT -= dt; m.alpha = 1 - Math.max(0, m.stT / 0.3) * 0.8; if (m.stT <= 0) { m.alpha = 1; m.untarget = false; m.invuln = 0; m.swing(t, { wind: 0.5, range: 1.5, arc: 2.2, cd: 0.6, mult: 1.2 }); sfxAt('gloam', m.x, m.y, { vol: 0.6 }); } return; }
    if (m.state === 'wind') { m.windDone(dt); return; }
    if (m.state === 'recover') { m.stT -= dt; if (m.stT <= 0) { m.setState('chase'); m.cd = rand(2.8, 4) * m.cdMult; } return; }
    m.cd -= dt; m.cd2 -= dt;
    if (m.cd <= 0 && d < 9) { m.setState('fade', 0.5); return; }
    if (d > 5) m.approach(t.x, t.y, sp, dt); else { const a = Math.atan2(m.y - t.y, m.x - t.x) + (m.seed > 50 ? 1.2 : -1.2); m.approach(t.x + Math.cos(a) * 4, t.y + Math.sin(a) * 4, sp * 0.6, dt); m.face(t); }
    if (m.cd2 <= 0 && d < 8 && G.map.los(m.x, m.y, t.x, t.y)) { m.cd2 = rand(2.2, 3.2); m.face(t); spawnProj({ x: m.x, y: m.y, ang: m.facing, spd: 8, team: 1, src: m, dmg: m.dmg * 0.7, elem: m.def.elem, kind: m.def.elem === 'frost' ? 'frost' : 'gloamorb', life: 1.3, ...m.hitOpts() }); }
  },
  bomber(m, dt, t, d, sp) {
    if (m.state === 'fuse') {
      m.stT -= dt; m.moving = true;
      if (m.stT <= 0) {
        m.state = 'boom';
        spawnZone({ shape: 'circle', x: m.x, y: m.y, r: 1.9, dmg: m.dmg, elem: m.def.elem, team: 1, src: m, kb: 6, boom: true, ff: 0.6, status: m.def.elem === 'fire' ? ['burn', 3, m.dmg * 0.2] : ['wither', 4, 0] });
        m.noLoot = true; m.xp = 0; m.hp = 0; m.dead = true; m.deadT = 0; m.onDeath({});
      }
      return;
    }
    if (d < 1.25 + t.r) { m.setState('fuse', 0.75); spawnZone({ shape: 'circle', x: m.x, y: m.y, r: 1.9, delay: 0.75, follow: m, dmg: 0, team: 1, src: m, fx: false, cancelIf: () => m.dead }); sfxAt('telegraph', m.x, m.y, { pitch: 1.8 }); }
    else m.approach(t.x, t.y, sp, dt);
  },
  turret(m, dt, t, d) {
    if (m.state === 'wind') { m.windDone(dt); return; }
    if (m.state === 'recover') { m.stT -= dt; if (m.stT <= 0) m.setState('chase'); return; }
    m.cd -= dt;
    if (d < 2.3) m.swing(t, { wind: 0.6, range: 1.9, arc: 1.3, cd: 1.6 });
    else if (d < 9 && m.cd <= 0 && G.map.los(m.x, m.y, t.x, t.y)) { m.cd = rand(2, 2.8); m.face(t); spawnProj({ x: m.x, y: m.y, z: 16, ang: m.facing, spd: 9, team: 1, src: m, dmg: m.dmg * 0.8, elem: 'verdant', kind: 'thorn', life: 1.3, status: ['poison', 3, m.dmg * 0.15] }); }
  },
};
const R_frame = () => G.frame | 0;

// ---- spawner ---------------------------------------------------------------------------------------------------------
// populate an overworld map with spawn points (packs) once
export function seedSpawns(map, rngSeed = 777) {
  const r = new (rng.constructor)(rngSeed);
  const N = map.w;
  let group = 1;
  for (let ty = 8; ty < N - 8; ty += 9) for (let tx = 8; tx < N - 8; tx += 9) {
    const x = tx + r.int(0, 8), y = ty + r.int(0, 8);
    const b = map.biomeAt(x, y);
    if (!SPAWNS[b] || b === 'village') continue;
    if (Math.hypot(x - N / 2, y - N / 2) < 24) continue;
    if (map.isSolid(x, y)) continue;
    let nearCamp = false;
    for (const it of map.inter) if ((it.kind === 'campfire' || it.kind === 'npc' || it.kind === 'entrance') && dist(it.x, it.y, x, y) < 7) nearCamp = true;
    if (nearCamp) continue;
    const [id, , lo, hi] = r.weighted(SPAWNS[b].map((e) => [e, e[1]]));
    const n = r.int(lo, hi);
    const elite = r.chance(0.08);
    for (let i = 0; i < n; i++) {
      const f = map.nearestFree(x + r.range(-2, 2), y + r.range(-2, 2), 3);
      map.spawns.push({ x: f[0], y: f[1], mon: id, group, elite: elite && i === 0 });
    }
    group++;
  }
}
let spT = 0, nightT = 20;
export function updateSpawner(dt) {
  const map = G.map, p = G.player;
  if (!map || !p) return;
  spT -= dt;
  if (spT > 0) return;
  spT = 0.5;
  // Ranges follow the view: on a wide or zoomed-out screen monsters wake further out and never appear inside the picture.
  const actR = map.outdoor ? Math.max(26, R.viewR + 7) : 60, goneR = Math.max(38, actR + 12);
  for (const s of map.spawns) {
    if (s.ent && (s.ent.gone || s.ent.dead)) { if (s.ent.dead && !s.ent.despawned) s.deadAt = G.time; s.ent = null; }
    const d = dist(p.x, p.y, s.x, s.y);
    if (!s.ent) {
      if (s.once && s.deadAt !== undefined) continue;
      if (s.cond && !s.cond()) continue;
      const far = map.outdoor && !s.tag ? d > 12.5 && !onScreen(s.x, s.y, 48) : true; // quest-tagged spawns may appear close by so objectives can never soft-lock
      if (d < actR && far && (s.deadAt === undefined || G.time - s.deadAt > (s.respawn || 170))) {
        const lvl = s.level || monLevelFor(map, s.x, s.y);
        s.ent = spawnMonster(s.mon, s.x, s.y, lvl + (s.plus || 0), { elite: s.elite || (map.outdoor && !s.boss && isNight() && chance(0.05)), group: s.group, spawnRef: s, home: [s.x, s.y] });
        if (s.ent && s.tag) s.ent.tag = s.tag;
        if (s.ent && s.onSpawn) s.onSpawn(s.ent);
      }
    } else if (map.outdoor && d > goneR && !s.ent.aggro) { s.ent.gone = true; s.ent.despawned = true; s.ent = null; }
  }
  // night prowlers on the overworld
  if (map.outdoor && isNight() && !p.dead) {
    nightT -= 0.5;
    if (nightT <= 0) {
      nightT = rand(26, 44);
      const b = map.biomeAt(p.x, p.y);
      if (b !== 'village' && !(map.atStead && map.atStead(p.x, p.y, 8)) && G.ents.filter((e) => e.isMon && e.night && !e.dead).length < 6) { // the village and the Hearthstead are safe from prowlers
        const a = rand(TAU); let rr = rand(13, 16);
        while (rr < R.viewR + 2 && onScreen(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr, 24)) rr += 1.5; // step out of the picture first
        const f = map.nearestFree(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr, 5);
        if (map.biomeAt(f[0], f[1]) !== 'village' && !map.isSolid(Math.floor(f[0]), Math.floor(f[1]))) {
          const [id, , lo, hi] = rng.weighted(SPAWNS.night.map((e) => [e, e[1]]));
          const lvl = monLevelFor(map, f[0], f[1]);
          const n = randInt(lo, hi);
          for (let i = 0; i < n; i++) { const g = map.nearestFree(f[0] + rand(-1.5, 1.5), f[1] + rand(-1.5, 1.5), 2); const m = spawnMonster(id, g[0], g[1], lvl, { aggro: true, elite: i === 0 && chance(0.2) }); if (m) { m.night = true; m.sight = 20; } }
        }
      }
    }
  } else if (map.outdoor) { for (const e of G.ents) if (e.night && !e.dead && !e.gone && dist(e.x, e.y, p.x, p.y) > 14) { e.gone = true; burst(e.x, e.y, 8, '#8a52c4', 8, 2); } }
}
export function resetSpawns(map) { for (const s of map.spawns) { if (!s.once) s.deadAt = undefined; } }
export function clearMonsters() { for (const e of G.ents) if (e.isMon) e.gone = true; for (const s of (G.map ? G.map.spawns : [])) s.ent = null; }
export { MON, SPAWNS, pick, hash2 };
