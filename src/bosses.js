// Bosses: Thornmother, Grulmog the Bog King, Ashwing, Sera the Hollow Warden.
import { G } from './state.js';
import { Entity, addEntity, query } from './entity.js';
import { Mob } from './mobs.js';
import { hit, areaHit, coneHit, lineHit, shoot, tickStatus, isFoe, zone, kill } from './combat.js';
import { telegraph, ring, flashCircle, burst, particle, wordText, sparks, beam, embers, slash, addFx, drawShape } from './fx.js';
import { camera, ellipse, rect, line } from './gfx.js';
import { sfx, playMusic } from './audio.js';
import { ui } from './ui.js';
import { T } from './terrain.js';
import { R, TAU, clamp, angDiff, dist } from './util.js';
import { setTimeoutG } from './skills.js';

const DEFS = {
  thornmother: { name: 'The Thornmother', sub: 'Warden of the Wood-Heart', kind: 'thornmother', hp: 1050, dmg: 12, poise: 220, r: 1.3, res: { fire: -0.4, frost: 0.2 }, speed: 0, armor: 20 },
  bogking: { name: 'Grulmog', sub: 'The Bog King', kind: 'bogking', hp: 1250, dmg: 15, poise: 260, r: 1.4, res: { storm: -0.25, fire: 0.25 }, speed: 1.6, armor: 25 },
  ashwing: { name: 'Ashwing', sub: 'Who Waits in Fire', kind: 'ashwing', hp: 1250, dmg: 17, poise: 300, r: 1.5, res: { fire: 0.6, frost: -0.35 }, speed: 2.2, armor: 30 },
  sera: { name: 'Sera', sub: 'The Hollow Warden', kind: 'sera', hp: 1400, dmg: 19, poise: 190, r: 0.35, res: { gloam: 0.8 }, speed: 3.6, armor: 25 },
};

export function spawnBoss(id, x, y, lvl, run) {
  const b = addEntity(new Boss(id, x, y, lvl));
  b.run = run;
  G.bossFight = b;
  return b;
}

class Boss extends Entity {
  constructor(id, x, y, lvl) {
    super('mob', x, y);
    const d = this.def = DEFS[id];
    this.bossId = id; this.boss = true; this.name = d.name; this.subtitle = d.sub; this.kind = d.kind; this.lvl = lvl;
    this.team = 1; this.hittable = true; this.r = d.r; this.speed = d.speed;
    const ps = G.partyScale || 1;
    this.maxHp = this.hp = Math.round(d.hp * Math.pow(1.16, lvl - 1) * ps * (G.diffHp || 1));
    this.dmg = d.dmg * 1.15 * Math.pow(1.11, lvl - 1) * (G.diffDmg || 1);
    this.maxPoise = this.poise = Math.round(d.poise * (1 + lvl * 0.05));
    this.res = Object.assign({ fire: 0, frost: 0, storm: 0, gloam: 0 }, d.res); this.armor = d.armor * (1 + lvl * 0.05);
    this.phase = 1; this.cd = {}; this.queue = []; this.busy = false; this.nextT = 2.2; this.intro = 1.6; this.lavaImmune = true; this.immovable = true;
    this.shadowR = this.r * 16; this.fadeIn = 0; this.noBack = id !== 'sera';
    this.xp = Math.round(180 * Math.pow(1.18, lvl - 1));
    this.light = id === 'ashwing' ? 70 : id === 'sera' ? 50 : 40; this.lightCol = id === 'ashwing' ? '#ff8a3a' : id === 'sera' ? '#9b7bd0' : '#ffd36b';
    sfx('roar'); camera.addShake(6);
    ui.areaBanner(d.name, d.sub);
    playMusic('boss');
    G.bossCam = { x, y };
  }
  after(t, fn) { this.queue.push({ t: G.time + t, fn }); }
  clearQueue() { this.queue.length = 0; for (const tl of this.teles || []) tl.life = 0; this.teles = []; this.busy = false; }
  tele(shape, dur, col) { const t = telegraph(shape, dur * (G.diffTele || 1), col); (this.teles ||= []).push(t); return dur * (G.diffTele || 1); }
  get target() {
    let best = null, bd = 1e9;
    for (const p of G.players) { if (p.dead) continue; const d = Math.hypot(p.x - this.x, p.y - this.y); if (d < bd) { bd = d; best = p; } }
    return best;
  }
  info(mult, elem = 'phys', o = {}) { return Object.assign({ dmg: this.dmg * mult, elem, src: this, kb: 3, poise: 10 }, o); }
  onStagger() { this.clearQueue(); this.pose = 'hurt'; this.flying = false; this.z = 0; this.untargetable = false; this.hidden = false; }
  update(dt) {
    if (this.fadeIn < 1) this.fadeIn += dt * 1.5;
    tickStatus(this, dt);
    if (this.dead) { this.deathT += dt; if (this.deathT > 3) this.remove = true; if (R() < 0.5 && this.deathT < 1.5) burst(this.x + (R() - 0.5) * 2, this.y + (R() - 0.5) * 2, 10 + R() * 20, 3, ['#ffffff', '#ffe08a', this.lightCol], 3, 0.6); return; }
    this.animT += dt;
    G.bossCam = { x: this.x, y: this.y };
    if (this.intro > 0) { this.intro -= dt; this.pose = 'idle'; return; }
    // timeline
    for (let i = this.queue.length - 1; i >= 0; i--) if (G.time >= this.queue[i].t) { const q = this.queue.splice(i, 1)[0]; if (!this.dead && this.staggerT <= 0) q.fn(); }
    if (this.staggerT > 0 || this.st.frozen || this.st.stun) { this.pose = 'hurt'; return; }
    // phases
    const f = this.hp / this.maxHp;
    if (this.spared) { this.pose = 'hurt'; return; }
    if (this.phase === 1 && f < 0.5) { this.phase = 2; this.clearQueue(); this.onPhase2(); return; }
    if (this.phase === 2 && f < 0.2 && this.bossId === 'sera') { this.phase = 3; this.clearQueue(); this.onPhase3(); return; }
    for (const k in this.cd) if (this.cd[k] > 0) this.cd[k] -= dt;
    const t = this.target;
    if (!t) { this.pose = 'idle'; return; }
    if (!this.busy) {
      this.facing = Math.atan2(t.y - this.y, t.x - this.x);
      this.nextT -= dt;
      const d = Math.hypot(t.x - this.x, t.y - this.y);
      if (this.speed && d > this.keepDist()) {
        this.pose = 'walk';
        const mx = (t.x - this.x) / d, my = (t.y - this.y) / d;
        this.x += mx * this.speed * dt * (this.st.chill ? 0.7 : 1); this.y += my * this.speed * dt * (this.st.chill ? 0.7 : 1);
      } else this.pose = 'idle';
      if (this.nextT <= 0) { this.choose(t, d); }
    }
    this.think && this.think(dt, t);
    // keep inside the arena
    const c = G.level.center;
    if (c) { const dx = this.x - c[0], dy = this.y - c[1], d = Math.hypot(dx, dy), max = 9.2 - this.r * 0.5; if (d > max) { this.x = c[0] + dx / d * max; this.y = c[1] + dy / d * max; } }
  }
  keepDist() { return this.bossId === 'sera' ? 1.6 : 2.2; }
  pick(list, t, d) {
    const avail = list.filter((p) => !(this.cd[p.id] > 0) && (!p.ok || p.ok(d)));
    let tot = 0; for (const p of avail) tot += p.w;
    let x = R() * tot;
    for (const p of avail) { x -= p.w; if (x <= 0) { this.cd[p.id] = p.cd; return p.id; } }
    return null;
  }
  choose(t, d) {
    const id = this.pick(this.patterns(), t, d);
    if (!id) { this.nextT = 0.3; return; }
    this.busy = true;
    const dur = this['p_' + id](t, d) || 1;
    const speed = this.phase >= 2 ? 0.8 : 1;
    this.after(dur, () => { this.busy = false; this.nextT = (0.45 + R() * 0.5) * speed * ({ story: 1.5, normal: 1, hard: 0.75 }[(G.settings && G.settings.difficulty) || 'normal'] || 1); this.pose = 'idle'; this.poseFrame = -1; });
  }
  onPhase2() {}
  onPhase3() {}
  render(ctx) {
    if (this.hidden) return;
    super.render(ctx);
  }
  overlay() {}
  onDeath() {
    this.clearQueue();
    G.slowmo = 1.2; camera.addShake(8); sfx('boom');
    flashCircle(this.x, this.y, 4, '#ffffff', 0.6);
    G.bossFight = null;
    for (const e of G.entities) if (e.type === 'mob' && e !== this && !e.dead) kill(e, null, {});
  }

  // ====================== THORNMOTHER ======================
  // patterns table per boss
  patterns() {
    const P2 = this.phase >= 2;
    switch (this.bossId) {
      case 'thornmother': return [
        { id: 'volley', w: 3, cd: 5 }, { id: 'roots', w: 3, cd: 4 }, { id: 'sweep', w: 3, cd: 3, ok: (d) => d < 5.5 }, { id: 'spores', w: 2, cd: 7 },
        { id: 'summon', w: 2, cd: 18, ok: () => this.hp / this.maxHp < 0.8 }, ...(P2 ? [{ id: 'burrow', w: 2, cd: 9 }] : [])];
      case 'bogking': return [
        { id: 'flop', w: 3, cd: 5 }, { id: 'tongue', w: 3, cd: 3, ok: (d) => d < 8 }, { id: 'spit', w: 2, cd: 6 }, { id: 'croak', w: 2, cd: 14 },
        ...(P2 ? [{ id: 'crown', w: 3, cd: 6 }] : [])];
      case 'ashwing': return [
        { id: 'breath', w: 3, cd: 6 }, { id: 'claw', w: 3, cd: 2, ok: (d) => d < 4 }, { id: 'gust', w: 2, cd: 7, ok: (d) => d < 4.5 }, { id: 'dive', w: 2, cd: 10 },
        { id: 'meteors', w: P2 ? 3 : 1, cd: 8 }];
      case 'sera': return [
        { id: 'combo', w: 4, cd: 2.5, ok: (d) => d < 4 }, { id: 'dash', w: 3, cd: 4, ok: (d) => d > 2.5 }, { id: 'shroud', w: 3, cd: 16, ok: () => !this.st.shroud || this.st.revealed },
        { id: 'pools', w: 2, cd: 9 }, ...(P2 ? [{ id: 'beams', w: 2, cd: 12 }, { id: 'shades', w: 1, cd: 18 }, { id: 'blink', w: 2, cd: 5 }] : [])];
    }
    return [];
  }
  p_volley(t) {
    this.pose = 'atk'; this.poseFrame = 0;
    const n = this.phase >= 2 ? 16 : 12;
    sfx('cast', this);
    for (let w = 0; w < 3; w++) this.after(0.8 + w * 0.55, () => {
      this.poseFrame = 1;
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU + (w % 2) * (Math.PI / n);
        shoot(this, this.x, this.y, a, { speed: 6.5, range: 14, look: 'shard', col: '#c8c080', r: 0.22, hit: this.info(0.8, 'phys', { kb: 2 }) });
      }
      sfx('bow', this);
    });
    for (let i = 0; i < 6; i++) particle(this.x, this.y, 30, (R() - 0.5) * 2, (R() - 0.5) * 2, 6, '#c8c080', 0.6, { float: true });
    return 2.3;
  }
  p_roots(t) {
    const n = this.phase >= 2 ? 5 : 4;
    this.pose = 'atk'; this.poseFrame = 0;
    for (let i = 0; i < n; i++) this.after(i * 0.4, () => {
      const tg = this.target; if (!tg) return;
      const x = tg.x + (R() - 0.5) * 0.5, y = tg.y + (R() - 0.5) * 0.5;
      const dt = this.tele({ type: 'circle', x, y, r: 1.4 }, 0.85, '#7aaa52');
      this.after(dt, () => { areaHit(x, y, 1.4, this, this.info(1.1, 'phys', { kb: 4, status: { slow: 1.5 } })); burst(x, y, 2, 14, ['#3a6a2a', '#7aaa52', '#5e4027'], 5, 0.6); sfx('hitHeavy', { x, y }); camera.addShake(1.5); });
    });
    return n * 0.4 + 1.2;
  }
  p_sweep(t) {
    this.pose = 'atk'; this.poseFrame = 0;
    const ang = Math.atan2(t.y - this.y, t.x - this.x);
    const dt = this.tele({ type: 'cone', x: this.x, y: this.y, ang, r: 5.2, width: 2.6 }, 1.0, '#ff3a2a');
    this.after(dt, () => { this.poseFrame = 1; coneHit(this.x, this.y, ang, 5.2, 2.6, this, this.info(1.6, 'phys', { kb: 6, poise: 30 })); slash(this.x, this.y, ang, 4, 2.6, '#7aaa52', 0.25); sfx('swingHeavy', this); camera.addShake(3); });
    return dt + 0.6;
  }
  p_spores(t) {
    this.pose = 'cast';
    for (let i = 0; i < 3; i++) {
      const x = t.x + (R() - 0.5) * 5, y = t.y + (R() - 0.5) * 5;
      this.tele({ type: 'circle', x, y, r: 1.6 }, 1.0, '#9ad84a');
      shoot(this, this.x, this.y, 0, { lob: true, tx: x, ty: y, lobDur: 1.0, look: 'spore', trail: '#9ad84a', onEnd: () => { areaHit(x, y, 1.6, this, this.info(0.6, 'poison')); zone(x, y, 1.4, 5, this, { kind: 'poison', dps: this.dmg * 0.3, elem: 'poison' }); } });
    }
    return 1.4;
  }
  p_summon(t) {
    this.pose = 'atk'; sfx('roar');
    const n = 3 + this.phase;
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU;
      const [x, y] = G.level.findFree(this.x + Math.cos(a) * 4, this.y + Math.sin(a) * 4, 3);
      this.tele({ type: 'circle', x, y, r: 0.6 }, 0.8, '#7aaa52');
      this.after(0.8, () => { const m = addEntity(new Mob('thornling', x, y, this.lvl - 1, { hostile: true, fadeIn: true, aggroR: 99, leashR: 99, rewards: false })); m.aggro(this.target); });
    }
    return 1.2;
  }
  p_burrow(t) {
    this.untargetable = true;
    burst(this.x, this.y, 4, 24, ['#5e4027', '#3a6a2a', '#7aaa52'], 6, 0.6); sfx('boom', this);
    this.hidden = true; this.hittable = false;
    const [nx, ny] = G.level.findFree(t.x + (R() - 0.5) * 2, t.y + (R() - 0.5) * 2, 3);
    const dt = this.tele({ type: 'circle', x: nx, y: ny, r: 2.6 }, 1.2, '#ff3a2a');
    this.after(dt, () => {
      this.x = nx; this.y = ny; this.hidden = false; this.hittable = true; this.untargetable = false;
      areaHit(nx, ny, 2.6, this, this.info(1.8, 'phys', { kb: 7, poise: 30 }));
      burst(nx, ny, 4, 30, ['#5e4027', '#3a6a2a', '#7aaa52', '#c8c080'], 7, 0.8); camera.addShake(5); sfx('boom', this);
    });
    return dt + 0.8;
  }
  // ====================== BOG KING ======================
  p_flop(t) {
    this.pose = 'atk'; this.poseFrame = 0;
    const tx = t.x, ty = t.y;
    const [fx, fy] = G.level.findFree(tx, ty, 3);
    const dt = this.tele({ type: 'circle', x: fx, y: fy, r: 2.6 }, 1.1, '#ff3a2a');
    const sx = this.x, sy = this.y;
    const steps = 20;
    for (let i = 1; i <= steps; i++) this.after(0.25 + (dt - 0.25) * i / steps, () => { const k = i / steps; this.x = sx + (fx - sx) * k; this.y = sy + (fy - sy) * k; this.z = Math.sin(k * Math.PI) * 60; this.poseFrame = 1; });
    this.after(dt, () => {
      this.z = 0; this.poseFrame = 2;
      areaHit(fx, fy, 2.6, this, this.info(1.7, 'phys', { kb: 7, poise: 30, status: { wet: 5 } }));
      burst(fx, fy, 2, 30, ['#a9d6cc', '#3f7d78', '#5e8a36'], 7, 0.8); camera.addShake(6); sfx('boom', this);
      // expanding shockwave ring: must dodge through
      const rw = { r: 2.6 };
      const set = new Set();
      addFx('ground', 0.9, (ctx, k) => { const r = 2.6 + k * 4; drawShape(ctx, { type: 'ring', x: fx, y: fy, r0: r - 0.4, r1: r }, '#a9d6cc', 0.9, 1); }, { tick: (d, f) => {
        const k = 1 - f.life / f.max, r = 2.6 + k * 4;
        query(fx, fy, r + 0.5, (e) => { if (!e.isPlayer || set.has(e)) return; const dd = Math.hypot(e.x - fx, e.y - fy); if (dd > r - 0.6 && dd < r + 0.2) { set.add(e); hit(e, this.info(0.9, 'phys', { kb: 4, status: { wet: 4 } })); } });
      } });
    });
    return dt + 0.9;
  }
  p_tongue(t) {
    this.pose = 'atk'; this.poseFrame = 0;
    const ang = Math.atan2(t.y - this.y, t.x - this.x);
    const dt = this.tele({ type: 'line', x: this.x, y: this.y, ang, len: 8, w: 1.4 }, 0.75, '#ff3a2a');
    this.after(dt, () => {
      this.poseFrame = 1;
      const ex = this.x + Math.cos(ang) * 8, ey = this.y + Math.sin(ang) * 8;
      lineHit(this.x, this.y, ex, ey, 0.7, this, this.info(1.3, 'phys', { kb: -6, status: { wet: 3, stun: 0.3 } }));
      beam(this.x, this.y, ex, ey, '#e05070', 0.3, 14); sfx('swingHeavy', this);
    });
    return dt + 0.6;
  }
  p_spit(t) {
    this.pose = 'atk';
    const n = this.phase >= 2 ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const x = t.x + (R() - 0.5) * 6, y = t.y + (R() - 0.5) * 6;
      this.tele({ type: 'circle', x, y, r: 1.5 }, 1.0, '#5e8a36');
      shoot(this, this.x, this.y, 0, { lob: true, tx: x, ty: y, lobDur: 1.0, look: 'spore', trail: '#5e8a36', onEnd: () => { areaHit(x, y, 1.5, this, this.info(0.8, 'poison', { status: { wet: 5 } })); zone(x, y, 1.3, 6, this, { kind: 'poison', dps: this.dmg * 0.25, elem: 'poison', tick: (e) => { e.st.wet = 3; e.st.slow = 0.6; } }); } });
    }
    return 1.3;
  }
  p_croak(t) {
    this.pose = 'atk'; this.poseFrame = 1; sfx('roar');
    ring(this.x, this.y, 3.5, '#a9d6cc', 0.5);
    areaHit(this.x, this.y, 3.5, this, this.info(0.6, 'phys', { kb: 9 }));
    for (let i = 0; i < 3; i++) { const a = R() * TAU; const [x, y] = G.level.findFree(this.x + Math.cos(a) * 4.5, this.y + Math.sin(a) * 4.5, 3); this.after(0.6, () => { const m = addEntity(new Mob('slime', x, y, this.lvl - 1, { hostile: true, fadeIn: true, aggroR: 99, leashR: 99, rewards: false })); m.aggro(this.target); }); }
    return 1.4;
  }
  p_crown(t) {
    this.pose = 'cast'; sfx('zap');
    wordText(this.x, this.y, 'STORM CROWN', '#c8a0ff', true);
    for (let i = 0; i < 6; i++) this.after(i * 0.3, () => {
      const tg = G.players[i % G.players.length] || t;
      const x = tg.x + (R() - 0.5) * 3, y = tg.y + (R() - 0.5) * 3;
      const dt = this.tele({ type: 'circle', x, y, r: 1.3 }, 0.9, '#c8a0ff');
      this.after(dt, () => { beam(x, y - 0.01, x, y, '#c8a0ff', 0.25, 90, 8); areaHit(x, y, 1.3, this, this.info(1.1, 'storm')); flashCircle(x, y, 1.3, '#c8a0ff', 0.2); sfx('zap', { x, y }); });
    });
    return 3;
  }
  // ====================== ASHWING ======================
  p_breath(t) {
    this.pose = 'cast'; this.poseFrame = 0;
    let ang = Math.atan2(t.y - this.y, t.x - this.x);
    const dt = this.tele({ type: 'cone', x: this.x, y: this.y, ang, r: 6.5, width: 1.4 }, 0.9, '#ff6a2a');
    const dur = 1.4;
    for (let i = 0; i < 10; i++) this.after(dt + i * dur / 10, () => {
      const tg = this.target;
      if (tg) { const want = Math.atan2(tg.y - this.y, tg.x - this.x); ang += clamp(angDiff(ang, want), -0.12, 0.12); }
      this.facing = ang; this.poseFrame = 1;
      coneHit(this.x, this.y, ang, 6.5, 1.4, this, this.info(0.35, 'fire', { kb: 0.5, poise: 0 }), new Set());
      for (let k = 0; k < 8; k++) { const a = ang + (R() - 0.5) * 1.2, s = 6 + R() * 6; particle(this.x + Math.cos(ang) * 1.2, this.y + Math.sin(ang) * 1.2, 20, Math.cos(a) * s, Math.sin(a) * s, -4, R() < 0.5 ? '#ffb03a' : '#ff6a2a', 0.5, { drag: 1, float: true, size: 2 }); }
      if (i % 3 === 0) { const d = 2 + R() * 4; zone(this.x + Math.cos(ang) * d, this.y + Math.sin(ang) * d, 1, 3, this, { kind: 'fire', dps: this.dmg * 0.3, elem: 'fire', light: 30 }); }
      sfx('fire', this);
    });
    return dt + dur + 0.4;
  }
  p_claw(t) {
    this.pose = 'atk';
    let ang = Math.atan2(t.y - this.y, t.x - this.x);
    const d1 = this.tele({ type: 'cone', x: this.x, y: this.y, ang, r: 3, width: 2 }, 0.6, '#ff3a2a');
    this.after(d1, () => { coneHit(this.x, this.y, ang, 3, 2, this, this.info(1.1, 'phys', { kb: 3 })); slash(this.x, this.y, ang, 2.4, 2, '#e8d0b0', 0.2); sfx('swingHeavy', this); });
    this.after(d1 + 0.15, () => {
      const tg = this.target; if (tg) ang = Math.atan2(tg.y - this.y, tg.x - this.x);
      const d2 = this.tele({ type: 'cone', x: this.x, y: this.y, ang, r: 3, width: 2 }, 0.45, '#ff3a2a');
      this.after(d2, () => { coneHit(this.x, this.y, ang, 3, 2, this, this.info(1.2, 'phys', { kb: 4, poise: 20 })); slash(this.x, this.y, ang, 2.4, 2, '#e8d0b0', 0.2, 8, true); sfx('swingHeavy', this); });
    });
    return d1 + 1.1;
  }
  p_gust(t) {
    this.pose = 'idle';
    const dt = this.tele({ type: 'circle', x: this.x, y: this.y, r: 3.8 }, 0.8, '#ff8a3a');
    this.after(dt, () => { areaHit(this.x, this.y, 3.8, this, this.info(0.9, 'fire', { kb: 12 })); ring(this.x, this.y, 4, '#ffb03a', 0.5); embers(this.x, this.y, 30); camera.addShake(4); sfx('boom', this); });
    return dt + 0.6;
  }
  p_dive(t) {
    // take off, then dive through the target's position across the arena
    this.pose = 'walk'; this.untargetable = true; this.hittable = false;
    for (let i = 0; i < 10; i++) this.after(i * 0.05, () => { this.z = i * 8; });
    this.after(0.5, () => { this.hidden = true; });
    const tg = t;
    const ang = R() * TAU;
    const [cx, cy] = G.level.center || [this.x, this.y];
    const sx = tg.x - Math.cos(ang) * 9, sy = tg.y - Math.sin(ang) * 9, ex = tg.x + Math.cos(ang) * 9, ey = tg.y + Math.sin(ang) * 9;
    const dt = this.tele({ type: 'line', x: sx, y: sy, ang, len: 18, w: 2.2 }, 1.4, '#ff3a2a');
    this.after(0.5 + dt * 0.3, () => {});
    this.after(dt + 0.1, () => {
      this.hidden = false; this.x = sx; this.y = sy; this.facing = ang;
      const steps = 14;
      for (let i = 1; i <= steps; i++) this.after(i * 0.03, () => {
        const ox = this.x, oy = this.y;
        this.x = sx + (ex - sx) * i / steps; this.y = sy + (ey - sy) * i / steps; this.z = 20 * (1 - Math.sin(i / steps * Math.PI) * 0.6);
        lineHit(ox, oy, this.x, this.y, 1.1, this, this.info(1.5, 'fire', { kb: 6, poise: 30 }), this._diveSet ||= new Set());
        if (i % 2 === 0) zone(this.x, this.y, 0.9, 3.5, this, { kind: 'fire', dps: this.dmg * 0.3, elem: 'fire', light: 26 });
      });
      this.after(steps * 0.03 + 0.05, () => {
        this._diveSet = null;
        const [fx, fy] = G.level.findFree(this.x, this.y, 6);
        this.x = fx; this.y = fy; this.z = 0; this.untargetable = false; this.hittable = true; camera.addShake(4); sfx('boom', this);
      });
      sfx('roar');
    });
    return dt + 1.2;
  }
  p_meteors(t) {
    this.pose = 'cast';
    const n = this.phase >= 2 ? 9 : 6;
    for (let i = 0; i < n; i++) this.after(i * 0.25, () => {
      const tg = G.players[i % G.players.length] || t;
      const x = tg.x + (R() - 0.5) * 5, y = tg.y + (R() - 0.5) * 5;
      const dt = this.tele({ type: 'circle', x, y, r: 1.4 }, 1.0, '#ff6a2a');
      this.after(dt, () => { areaHit(x, y, 1.4, this, this.info(1.0, 'fire', { kb: 3 })); burst(x, y, 4, 14, ['#ffb03a', '#ff6a2a', '#4b4146'], 5, 0.6); flashCircle(x, y, 1.4, '#ff8a3a', 0.2); sfx('fire', { x, y }); });
    });
    return n * 0.25 + 1;
  }
  // ====================== SERA ======================
  p_combo(t) {
    this.pose = 'atk'; this.poseFrame = 0;
    const timings = this.phase >= 2 ? [0.4, 0.3, 0.5] : [0.5, 0.38, 0.62];
    let at = 0;
    timings.forEach((w, i) => {
      this.after(at, () => {
        const tg = this.target; if (!tg) return;
        const ang = Math.atan2(tg.y - this.y, tg.x - this.x); this.facing = ang; this.poseFrame = 0;
        // step in
        const d = Math.hypot(tg.x - this.x, tg.y - this.y);
        if (d > 1.8) G.level.move(this, Math.cos(ang) * Math.min(1.2, d - 1.5), Math.sin(ang) * Math.min(1.2, d - 1.5));
        const heavy = i === 2;
        const shape = heavy ? { type: 'circle', x: this.x + Math.cos(ang) * 1.4, y: this.y + Math.sin(ang) * 1.4, r: 1.9 } : { type: 'cone', x: this.x, y: this.y, ang, r: 2.4, width: 2.2 };
        const dt = this.tele(shape, w, heavy ? '#b05aff' : '#9b5bd0');
        this.after(dt, () => {
          this.poseFrame = 1;
          if (heavy) { areaHit(shape.x, shape.y, 1.9, this, this.info(1.6, 'gloam', { kb: 5, poise: 25 })); burst(shape.x, shape.y, 2, 16, ['#9b7bd0', '#2a1f38'], 5, 0.5); camera.addShake(3); }
          else coneHit(this.x, this.y, ang, 2.4, 2.2, this, this.info(1.0, 'gloam', { kb: 2 }));
          slash(this.x, this.y, ang, 2, 2.2, '#9b7bd0', 0.18, 8, i === 1);
          sfx(heavy ? 'swingHeavy' : 'swing', this);
          if (this.phase >= 2) this.echo(ang, heavy);
        });
      });
      at += w + 0.22;
    });
    return at + 0.5;
  }
  echo(ang, heavy) {
    // phase 2: a shadow echo repeats the strike a beat later
    const x = this.x, y = this.y;
    this.after(0.45, () => { coneHit(x, y, ang, 2.6, 2.4, this, this.info(0.6, 'gloam', { kb: 2 })); slash(x, y, ang, 2.2, 2.4, '#2a1f38', 0.22); });
  }
  p_dash(t) {
    this.pose = 'atk'; this.poseFrame = 0;
    const ang = Math.atan2(t.y - this.y, t.x - this.x);
    const len = Math.min(8, Math.hypot(t.x - this.x, t.y - this.y) + 2);
    const dt = this.tele({ type: 'line', x: this.x, y: this.y, ang, len, w: 1.2 }, 0.55, '#9b5bd0');
    this.after(dt, () => {
      const ox = this.x, oy = this.y;
      G.level.move(this, Math.cos(ang) * len, Math.sin(ang) * len);
      lineHit(ox, oy, this.x, this.y, 0.7, this, this.info(1.3, 'gloam', { kb: 4, poise: 20 }));
      beam(ox, oy, this.x, this.y, '#2a1f38', 0.3, 8); sfx('swingHeavy', this); this.poseFrame = 1;
      burst(this.x, this.y, 8, 10, ['#2a1f38', '#9b7bd0'], 4, 0.4);
    });
    return dt + 0.6;
  }
  p_shroud() {
    this.pose = 'cast';
    this.st.shroud = 1; delete this.st.revealed;
    burst(this.x, this.y, 10, 20, ['#2a1f38', '#9b7bd0', '#140c1c'], 4, 0.6);
    wordText(this.x, this.y, 'SHROUDED', '#b58ae0', true);
    if (!this.shroudHint) { this.shroudHint = 1; ui.hint(`Sera is <span class="purple">shrouded</span> — your blows barely touch her. Burn it away with <b>Lantern Flare</b> ${ui.key('flare')}!`, 7000); }
    sfx('cast');
    return 0.8;
  }
  p_pools(t) {
    this.pose = 'cast';
    for (let i = 0; i < 4; i++) {
      const a = R() * TAU, d = 1 + R() * 4;
      const x = t.x + Math.cos(a) * d, y = t.y + Math.sin(a) * d;
      const dt = this.tele({ type: 'circle', x, y, r: 1.6 }, 1.0, '#6a3a9a');
      this.after(dt, () => zone(x, y, 1.6, 6, this, { kind: 'gloam', dps: this.dmg * 0.35, elem: 'gloam' }));
    }
    return 1.2;
  }
  p_beams(t) {
    this.pose = 'cast';
    const base = R() * TAU, dir = R() < 0.5 ? 1 : -1, len = 9, dur = 3.6;
    const n = this.phase >= 3 ? 3 : 2;
    for (let k = 0; k < n; k++) this.tele({ type: 'line', x: this.x, y: this.y, ang: base + k * TAU / n, len, w: 0.9 }, 1.1, '#b05aff');
    const sets = [];
    this.after(1.1, () => {
      const x = this.x, y = this.y;
      addFx('air', dur, (ctx, kk) => {
        for (let k = 0; k < n; k++) {
          const a = base + k * TAU / n + dir * kk * Math.PI * 1.3;
          const [ax, ay] = camera.toScreen(x, y, 10), [bx, by] = camera.toScreen(x + Math.cos(a) * len, y + Math.sin(a) * len, 10);
          line(ctx, ax, ay, bx, by, '#b05aff'); line(ctx, ax, ay - 1, bx, by - 1, '#ffffff'); line(ctx, ax, ay + 1, bx, by + 1, '#6a3a9a');
        }
      }, { x, y, light: 60, lightCol: '#b05aff', tick: (dt2, f) => {
        const kk = 1 - f.life / f.max;
        for (let k = 0; k < n; k++) {
          const a = base + k * TAU / n + dir * kk * Math.PI * 1.3;
          sets[k] = sets[k] || new Map();
          for (const p of G.players) {
            if (p.dead) continue;
            const last = sets[k].get(p) || 0;
            if (G.time - last < 0.5) continue;
            const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len;
            const vx = ex - x, vy = ey - y, l2 = vx * vx + vy * vy;
            const tt = clamp(((p.x - x) * vx + (p.y - y) * vy) / l2, 0, 1);
            if (Math.hypot(p.x - (x + vx * tt), p.y - (y + vy * tt)) < 0.5 + p.r) { sets[k].set(p, G.time); hit(p, this.info(0.9, 'gloam', { kb: 3 })); }
          }
        }
      } });
      sfx('zap');
    });
    return 1.1 + dur;
  }
  p_shades(t) {
    this.pose = 'cast'; sfx('roar');
    for (let i = 0; i < 2 + (this.phase >= 3 ? 1 : 0); i++) { const a = R() * TAU; const [x, y] = G.level.findFree(this.x + Math.cos(a) * 3, this.y + Math.sin(a) * 3, 3); const m = addEntity(new Mob('shade', x, y, this.lvl - 2, { hostile: true, fadeIn: true, aggroR: 99, leashR: 99, rewards: false })); m.aggro(this.target); }
    return 0.9;
  }
  p_blink(t) {
    burst(this.x, this.y, 10, 14, ['#2a1f38', '#9b7bd0'], 4, 0.5);
    const a = R() * TAU;
    const [x, y] = G.level.findFree(t.x + Math.cos(a) * 2.2, t.y + Math.sin(a) * 2.2, 2);
    this.x = x; this.y = y; sfx('dodge', this);
    burst(x, y, 10, 14, ['#2a1f38', '#9b7bd0'], 4, 0.5);
    this.facing = Math.atan2(t.y - y, t.x - x);
    const shape = { type: 'circle', x: t.x, y: t.y, r: 1.5 };
    const dt = this.tele(shape, 0.55, '#b05aff');
    this.after(dt, () => { areaHit(shape.x, shape.y, 1.5, this, this.info(1.2, 'gloam', { kb: 4 })); slash(this.x, this.y, this.facing, 2, 2.4, '#9b7bd0', 0.2); sfx('swingHeavy', this); });
    return dt + 0.5;
  }
  onPhase2() {
    const id = this.bossId;
    camera.addShake(6); sfx('roar');
    this.busy = true;
    this.after(1.5, () => { this.busy = false; this.nextT = 0.3; });
    if (id === 'thornmother') { wordText(this.x, this.y, 'THE WOOD WAKES', '#7aaa52', true, 2); }
    if (id === 'bogking') {
      wordText(this.x, this.y, 'THE FEN RISES', '#4ab0d0', true, 2);
      const L = G.level;
      for (let i = 0; i < 70; i++) { const x = Math.floor(L.center[0] + (R() - 0.5) * 18), y = Math.floor(L.center[1] + (R() - 0.5) * 18); if (L.walkable(x, y)) L.setG(x, y, T.SHALLOW); }
      L.chunks.clear(); L.chunkOrder.length = 0;
    }
    if (id === 'ashwing') {
      wordText(this.x, this.y, 'THE PEAK ERUPTS', '#ff6a2a', true, 2);
      const L = G.level, [cx, cy] = L.center;
      for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) { const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); if (d > 8.5 && L.g(x, y) !== T.VOID && !L.block[y * L.w + x]) { L.setG(x, y, T.LAVA); L.recomputeSolid(x, y); } }
      L.chunks.clear(); L.chunkOrder.length = 0;
      for (const p of G.players) if (Math.hypot(p.x - cx, p.y - cy) > 8) { p.x = cx + (p.x - cx) * 0.6; p.y = cy + (p.y - cy) * 0.6; }
    }
    if (id === 'sera') {
      ui.dialog([{ who: 'Sera', text: 'You don’t understand! The dark isn’t cruel — it’s COLD. It only wanted to be warm!' }, { who: 'The Gloam (through Sera)', text: 'LITTLE LIGHT. YOU WILL GUTTER LIKE ALL THE OTHERS.' }], { onClose: () => {} });
      G.level.dark = 0.78;
      this.st.shroud = 1; delete this.st.revealed;
    }
  }
  onPhase3() {
    if (this.bossId !== 'sera') return;
    wordText(this.x, this.y, '...MOTHER?', '#d2b8ff', true, 2.5);
    this.busy = true; this.after(1.2, () => { this.busy = false; });
  }
  preventDeath() {
    if (this.bossId === 'sera' && !this.spared) {
      this.spared = true;
      this.hp = 1; this.clearQueue(); this.busy = true; this.invuln = true; this.pose = 'hurt';
      for (const e of G.entities) if (e.type === 'mob' && e !== this && !e.dead) kill(e, null, {});
      G.slowmo = 1.5; camera.addShake(6);
      this.staggerT = 0;
      setTimeoutG(1.2, () => { this.invuln = false; this.dead = true; this.hp = 0; this.pose = 'dead'; this.deathT = 0; G.bossFight = null; import('./game.js').then((m) => m.game.onKill(this, G.players[0], {})); });
      return true;
    }
    return false;
  }
}
