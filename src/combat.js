// Damage pipeline, elemental statuses & reactions, poise, projectiles, zones.
import { G } from './state.js';
import { Entity, query, addEntity } from './entity.js';
import { camera, ellipse, line, rect, shade, px as dot } from './gfx.js';
import { dmgText, wordText, burst, sparks, ring, flashCircle, particle, addFx, beam } from './fx.js';
import { R, TAU, clamp } from './util.js';
import { sfx } from './audio.js';

export const hooks = { kill: null, playerHit: null, hitDealt: null };
export const ELEM_COL = { phys: '#ffffff', fire: '#ffb03a', frost: '#8ad8ff', storm: '#c8a0ff', gloam: '#b58ae0', light: '#fff2a0', poison: '#9ad84a' };

export function isFoe(a, b) { return a.team !== b.team && (a.team !== 2 && b.team !== 2 || a.team === 0) || (a.pvp && b.pvp && a !== b && a.pvpTeam !== b.pvpTeam); }

// apply a hit. returns damage dealt (0 if dodged)
export function hit(t, h) {
  if (!t || t.dead || t.invuln) return 0;
  const src = h.src;
  if (src && src.netGhost && !h.net) return 0; // remote puppets never deal damage locally
  if ((t.netMob || t.netPuppet) && !h.net) {
    if (t.iframes > 0) return 0;
    if (hooks.netHurt) hooks.netHurt(t, h);
    t.flashT = 0.1; t.hpBarT = 4;
    if (h.tag !== 'dot') { const a = src ? Math.atan2(t.y - src.y, t.x - src.x) : 0; sparks(t.x, t.y, 10, Math.cos(a), Math.sin(a), 4, ELEM_COL[h.elem] || '#fff'); if (src && src.isPlayer) { G.hitstop = Math.max(G.hitstop, 0.03); sfx('hit', t); } }
    return h.dmg;
  }
  // dodge i-frames
  if (t.iframes > 0) {
    if (t.isPlayer && t.dodgeT > 0 && t.perfectWindow > 0 && src && src.team !== t.team && !t.perfectUsed) t.onPerfectDodge?.(src);
    return 0;
  }
  if (t.blocking && t.blocking(h)) return 0;
  let dmg = h.dmg;
  let elem = h.elem || 'phys';
  let words = null, wcol = '#ffe08a';
  const st = t.st;
  // blind attacker misses
  if (src && src.st && src.st.blind && R() < 0.5 && h.tag !== 'dot') { wordText(t.x, t.y, 'miss', '#a8a8b8'); return 0; }
  // ---- reactions ----
  if (!h.noReact) {
    if (elem === 'fire' && st.frozen) { dmg *= 2; delete st.frozen; delete st.chill; words = 'MELT'; wcol = '#ffb03a'; }
    else if (elem === 'fire' && st.chill) { dmg *= 1.5; delete st.chill; words = 'MELT'; wcol = '#ffb03a'; }
    else if ((elem === 'storm' && st.burn) || (elem === 'fire' && st.shock)) {
      delete st.burn; delete st.shock; words = 'OVERLOAD'; wcol = '#ff8a5a';
      overload(t.x, t.y, dmg * 0.8 * (src && src.reactMult ? src.reactMult : 1), src);
    } else if (elem === 'storm' && st.wet) {
      words = 'CONDUCT'; wcol = '#a0f0ff'; st.stun = Math.max(st.stun || 0, 0.6);
      conduct(t, dmg * 0.6, src);
    } else if (elem === 'frost' && st.wet) { st.frozen = t.boss ? 0 : 2; if (t.boss) st.slow = 2; delete st.wet; words = 'FREEZE'; wcol = '#8ad8ff'; }
    else if (elem === 'frost' && st.burn) { delete st.burn; words = 'STEAM'; wcol = '#e0e8f0'; steam(t.x, t.y, src); }
    else if (h.heavy && st.frozen) { dmg *= 2.5 * (src && src.shatterMult ? src.shatterMult : 1); delete st.frozen; delete st.chill; words = 'SHATTER'; wcol = '#c8f0ff'; burst(t.x, t.y, 10, 16, ['#e8f8ff', '#8ad8ff', '#ffffff'], 5, 0.6); }
  }
  // ---- modifiers ----
  if (words && src && src.onReaction) src.onReaction(words, t);
  if (src && src.targetMult) dmg *= src.targetMult(t, h);
  if (st.marked) dmg *= 1.25;
  if (st.shock) dmg *= 1.2;
  if (t.staggerT > 0) dmg *= 1.5;
  if (st.shroud && !st.revealed && elem !== 'light') { dmg *= 0.3; }
  if (elem === 'phys') dmg *= 100 / (100 + Math.max(0, t.armor || 0));
  else if (t.res && t.res[elem]) dmg *= 1 - clamp(t.res[elem], -1, 0.8);
  if (t.dmgTakenMult) dmg *= t.dmgTakenMult;
  if (t.type === 'struct' && src && src.team === 1) dmg *= t.r > 1 ? 0.25 : 0.5;
  // crit
  let crit = h.crit;
  if (crit === undefined && src && src.stats) crit = R() < (src.stats.crit || 0) + (h.critBonus || 0);
  if (crit) dmg *= (src && src.stats ? src.stats.critMult : 1.5);
  if (src && src.forceCrit && h.tag !== 'dot') { if (!crit) { crit = true; dmg *= src.stats ? src.stats.critMult : 1.5; } src.forceCrit = false; }
  // shields
  if (t.shield > 0 && h.tag !== 'dot') {
    const absorbed = Math.min(t.shield, dmg * (elem === 'storm' ? 2 : 1));
    t.shield -= absorbed; dmg -= elem === 'storm' ? absorbed / 2 : absorbed;
    if (t.shield <= 0) { wordText(t.x, t.y, 'SHIELD BROKEN', '#a0f0ff'); sfx('shatter'); }
    if (dmg <= 0) { sparks(t.x, t.y, 12, 0, 0, 4, '#a0f0ff'); return 0; }
  }
  dmg = Math.max(1, dmg);
  t.hp -= dmg;
  if (h.tag !== 'dot') t.flashT = 0.08;
  t.hpBarT = 4;
  t.lastHitBy = src;
  // ---- status application ----
  if (!h.noStatus) applyElem(t, elem, dmg, h);
  if (h.status) for (const k in h.status) st[k] = Math.max(st[k] || 0, h.status[k]);
  // ---- poise ----
  if (t.maxPoise && h.poise && t.staggerT <= 0) {
    t.poise -= h.poise * (words ? 1.6 : 1) * (h.heavy ? 1.3 : 1);
    if (t.poise <= 0) {
      t.staggerT = t.boss ? 3.2 : 2.2; t.poise = t.maxPoise;
      wordText(t.x, t.y, 'STAGGERED', '#ffe04a', !!(t.elite || t.boss), 1.3);
      sfx('stagger'); G.hitstop = Math.max(G.hitstop, 0.1); camera.addShake(4);
      t.onStagger?.();
    }
  }
  // ---- knockback ----
  if (h.kb && !t.boss && !t.immovable) {
    let dx = h.dirx, dy = h.diry;
    if (dx === undefined && src) { dx = t.x - src.x; dy = t.y - src.y; }
    const l = Math.hypot(dx || 0, dy || 0) || 1;
    const k = h.kb * (t.kbResist ? 1 - t.kbResist : 1);
    t.kbx += (dx / l) * k; t.kby += (dy / l) * k;
  }
  // ---- feedback ----
  const col = crit ? '#ffe04a' : t.isPlayer ? '#ff5a5a' : ELEM_COL[elem] || '#ffffff';
  if ((h.tag !== 'dot' || dmg >= 2) && !t.noNumbers && (!G.settings || G.settings.numbers !== 0)) dmgText(t.x, t.y, dmg, col, crit || dmg > (t.maxHp * 0.25));
  if (words) { wordText(t.x, t.y - 0.3, words, wcol, true); sfx('reaction'); G.hitstop = Math.max(G.hitstop, 0.07); camera.addShake(3); }
  if (h.tag !== 'dot') {
    const a = src ? Math.atan2(t.y - src.y, t.x - src.x) : R() * TAU;
    sparks(t.x, t.y, 10, Math.cos(a), Math.sin(a), crit ? 8 : 4, ELEM_COL[elem]);
    if (src && src.isPlayer && !t.isPlayer) {
      G.hitstop = Math.max(G.hitstop, h.hitstop ?? (crit || h.heavy ? 0.055 : 0.03));
      if (h.heavy || crit) camera.addShake(2);
      sfx(h.heavy ? 'hitHeavy' : 'hit', t);
    } else if (t.isPlayer) sfx('hurt');
  }
  if (t.isPlayer && hooks.playerHit) hooks.playerHit(t, dmg, h);
  if (src && hooks.hitDealt) hooks.hitDealt(src, t, dmg, h);
  if (t.onHurt) t.onHurt(dmg, h);
  if (t.hp <= 0 && !t.dead) kill(t, src, h);
  return dmg;
}

export function kill(t, src, h) {
  if (t.preventDeath && t.preventDeath()) return;
  t.dead = true; t.hp = 0; t.deathT = 0; t.pose = 'dead'; t.poseFrame = -1;
  if (t.onDeath) t.onDeath(src, h);
  if (hooks.kill) hooks.kill(t, src, h);
}

export function applyElem(t, elem, dmg, h = {}) {
  const st = t.st;
  const pw = h.statusPower ?? 1;
  if (elem === 'fire') { st.burn = Math.max(st.burn || 0, 3); st.burnDps = Math.max(st.burnDps || 0, dmg * 0.22 * pw); st.burnSrc = h.src; }
  else if (elem === 'frost') {
    st.chill = 3; st.chillStacks = (st.chillStacks || 0) + (h.heavy ? 2 : 1) * pw;
    if (st.chillStacks >= 3) {
      st.chillStacks = 0;
      if (t.boss || t.isPlayer) { st.slow = Math.max(st.slow || 0, 1.5); if (!t.isPlayer && t.maxPoise) t.poise -= t.maxPoise * 0.15; }
      else { st.frozen = 1.6; wordText(t.x, t.y, 'FROZEN', '#8ad8ff'); sfx('freeze'); }
    }
  } else if (elem === 'storm') { st.shock = Math.max(st.shock || 0, 4); }
  else if (elem === 'light') { if (st.shroud) { st.revealed = 8; } st.blind = Math.max(st.blind || 0, 2); }
  else if (elem === 'poison') { st.poison = 4; st.poisonDps = Math.max(st.poisonDps || 0, dmg * 0.15); }
}

// per-frame status ticking (called from entity updates)
export function tickStatus(e, dt) {
  const st = e.st;
  for (const k of ['burn', 'chill', 'frozen', 'shock', 'wet', 'stun', 'slow', 'blind', 'revealed', 'poison', 'haste', 'regen', 'fortify', 'empower', 'marked']) {
    if (st[k] > 0) { st[k] -= dt; if (st[k] <= 0) { delete st[k]; if (k === 'chill') st.chillStacks = 0; if (k === 'burn') st.burnDps = 0; if (k === 'poison') st.poisonDps = 0; } }
  }
  e._dotT = (e._dotT || 0) + dt;
  if (e._dotT >= 0.5) {
    e._dotT -= 0.5;
    if (st.burn && st.burnDps) hit(e, { dmg: st.burnDps * 0.5, elem: 'fire', src: st.burnSrc, tag: 'dot', noReact: true, noStatus: true });
    if (st.poison && st.poisonDps) hit(e, { dmg: st.poisonDps * 0.5, elem: 'poison', src: null, tag: 'dot', noReact: true, noStatus: true });
  }
  if (e.staggerT > 0) e.staggerT -= dt;
  if (e.flashT > 0) e.flashT -= dt;
  if (e.hpBarT > 0) e.hpBarT -= dt;
  // water makes things wet
  if (G.level && !e.flying) {
    const g = G.level.g(Math.floor(e.x), Math.floor(e.y));
    if (g === 5) st.wet = 3;
    if (g === 12 && !e.lavaImmune) { e._lavaT = (e._lavaT || 0) + dt; if (e._lavaT > 0.4) { e._lavaT = 0; hit(e, { dmg: e.maxHp * 0.08, elem: 'fire', tag: 'dot', noReact: true }); } }
  }
  if (st.burn && st.wet) { delete st.burn; }
  // poise regen
  if (e.maxPoise && e.staggerT <= 0 && e.poise < e.maxPoise) e.poise = Math.min(e.maxPoise, e.poise + e.maxPoise * 0.12 * dt);
}

export function canAct(e) { return !e.st.frozen && !e.st.stun && !(e.staggerT > 0); }
export function slowMult(e) { return (e.st.chill ? 0.7 : 1) * (e.st.slow ? 0.5 : 1) * (e.st.haste ? 1.35 : 1); }

// hit all foes in a circle
export function areaHit(x, y, r, src, hinfo, opts = {}) {
  const hitSet = opts.set || new Set();
  let n = 0;
  query(x, y, r, (e) => {
    if (hitSet.has(e) || !e.hittable || !isFoe(src, e)) return;
    if (opts.filter && !opts.filter(e)) return;
    hitSet.add(e);
    const dx = e.x - x, dy = e.y - y;
    hit(e, Object.assign({ src, dirx: dx || 0.01, diry: dy }, hinfo));
    n++;
  });
  return n;
}
// cone hit
export function coneHit(x, y, ang, r, width, src, hinfo, set) {
  const hs = set || new Set();
  let n = 0;
  query(x, y, r, (e) => {
    if (hs.has(e) || !e.hittable || !isFoe(src, e)) return;
    const a = Math.atan2(e.y - y, e.x - x);
    let d = Math.abs(((a - ang + Math.PI * 3) % TAU) - Math.PI);
    const near = Math.hypot(e.x - x, e.y - y) < e.r + 0.45;
    if (d > width / 2 + 0.15 && !near) return;
    hs.add(e);
    hit(e, Object.assign({ src, dirx: Math.cos(ang), diry: Math.sin(ang) }, hinfo));
    n++;
  });
  return n;
}
// line hit (dash, beams)
export function lineHit(x0, y0, x1, y1, w, src, hinfo, set) {
  const hs = set || new Set();
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1;
  let n = 0;
  query((x0 + x1) / 2, (y0 + y1) / 2, L / 2 + w, (e) => {
    if (hs.has(e) || !e.hittable || !isFoe(src, e)) return;
    const t = clamp(((e.x - x0) * dx + (e.y - y0) * dy) / (L * L), 0, 1);
    const px = x0 + dx * t, py = y0 + dy * t;
    if (Math.hypot(e.x - px, e.y - py) > w + e.r) return;
    hs.add(e);
    hit(e, Object.assign({ src, dirx: dx / L, diry: dy / L }, hinfo));
    n++;
  });
  return n;
}

function overload(x, y, dmg, src) {
  flashCircle(x, y, 2.2, '#ff8a3a', 0.25);
  ring(x, y, 2.4, '#ffb03a', 0.35);
  burst(x, y, 8, 22, ['#ffb03a', '#ff6a2a', '#c8a0ff', '#fff0a0'], 6, 0.6);
  sfx('boom');
  if (!src) return;
  areaHit(x, y, 2.2, src, { dmg, elem: 'fire', noReact: true, kb: 5, poise: 20, tag: 'reaction' });
}
function conduct(t, dmg, src) {
  let n = 0;
  query(t.x, t.y, 5, (e) => {
    if (e === t || !e.hittable || !src || !isFoe(src, e) || !e.st.wet || n >= 6) return;
    n++;
    beam(t.x, t.y, e.x, e.y, '#a0f0ff', 0.25, 10, 6);
    hit(e, { dmg, elem: 'storm', src, noReact: true, tag: 'reaction' });
    e.st.stun = Math.max(e.st.stun || 0, 0.5);
  });
}
function steam(x, y, src) {
  zone(x, y, 2.2, 3, src, { tick: (e) => { e.st.blind = Math.max(e.st.blind || 0, 0.6); } , col: '#e0e8f0', kind: 'steam' });
}

// ---------- zones (lingering ground areas) ----------
export function zone(x, y, r, dur, src, opts) {
  const set = new Map();
  const z = addFx('ground', dur, (ctx, t, f) => {
    const [sx, sy] = camera.toScreen(x, y);
    const fade = Math.min(1, (1 - t) * 4, t * 8);
    const k = opts.kind;
    if (k === 'steam') {
      ctx.globalAlpha = 0.35 * fade;
      for (let i = 0; i < 6; i++) { const a = G.time * 0.6 + i; ellipse(ctx, sx + Math.cos(a) * r * 9, sy + Math.sin(a * 1.3) * r * 4 - 6, r * 7, r * 4, '#e8eef3'); }
    } else if (k === 'fire') {
      ctx.globalAlpha = 0.5 * fade;
      ellipse(ctx, sx, sy, r * 16, r * 8, '#8a2a1a');
      ctx.globalAlpha = 0.6 * fade;
      for (let i = 0; i < 10; i++) { const a = i * 0.63 + G.time; const rr = r * ((i * 37) % 10) / 10; rect(ctx, sx + Math.cos(a) * rr * 16, sy + Math.sin(a) * rr * 8 - (Math.floor(G.time * 10 + i) % 4), 1, 2, i % 2 ? '#ffb03a' : '#ff6a2a'); }
    } else if (k === 'frost') {
      ctx.globalAlpha = 0.4 * fade;
      ellipse(ctx, sx, sy, r * 16, r * 8, '#8ad8ff');
      ctx.globalAlpha = 0.8 * fade;
      for (let i = 0; i < 8; i++) { const a = i * 0.78; dot(ctx, sx + Math.cos(a) * r * 12, sy + Math.sin(a) * r * 6, '#e8f8ff'); }
    } else if (k === 'poison') {
      ctx.globalAlpha = 0.4 * fade;
      ellipse(ctx, sx, sy, r * 16, r * 8, '#5a8a2a');
      ctx.globalAlpha = 0.7 * fade;
      for (let i = 0; i < 6; i++) { const a = i + G.time * 0.5; ellipse(ctx, sx + Math.cos(a) * r * 10, sy + Math.sin(a) * r * 5, 2, 1, '#9ad84a'); }
    } else if (k === 'gloam') {
      ctx.globalAlpha = 0.45 * fade;
      ellipse(ctx, sx, sy, r * 16, r * 8, '#2a1a3a');
      ctx.globalAlpha = 0.8 * fade;
      for (let i = 0; i < 8; i++) { const a = i * 0.8 - G.time; dot(ctx, sx + Math.cos(a) * r * 14, sy + Math.sin(a) * r * 7, '#9b7bd0'); }
    } else if (k === 'light') {
      ctx.globalAlpha = 0.25 * fade;
      ellipse(ctx, sx, sy, r * 16, r * 8, '#fff2a0');
    }
    ctx.globalAlpha = 1;
  }, {
    x, y, light: opts.light, lightCol: opts.lightCol,
    tick: (dt) => {
      if (!opts.tick && !opts.dps) return;
      const every = opts.every || 0.5;
      query(x, y, r, (e) => {
        if (!e.hittable) return;
        if (opts.friendly ? (src && isFoe(src, e)) : (src ? !isFoe(src, e) : e.team === 0)) return;
        const last = set.get(e) || 0;
        if (G.time - last < every) return;
        set.set(e, G.time);
        if (opts.tick) opts.tick(e);
        if (opts.dps) hit(e, { dmg: opts.dps * every, elem: opts.elem || 'fire', src, tag: 'dot', noReact: opts.noReact ?? true, statusPower: 0.5 });
      });
    },
  });
  return z;
}

// ---------- projectiles ----------
export class Proj extends Entity {
  constructor(src, x, y, ang, o) {
    super('proj', x, y);
    this.src = src; this.team = src ? src.team : 1; this.pvp = src?.pvp; this.pvpTeam = src?.pvpTeam;
    this.ang = ang; this.speed = o.speed || 10; this.range = o.range || 10; this.traveled = 0;
    this.r = o.r || 0.18; this.z = o.z ?? 10; this.hinfo = o.hit; this.pierce = o.pierce || 0; this.hitSet = new Set();
    this.look = o.look || 'arrow'; this.col = o.col || '#ffffff'; this.homing = o.homing || 0; this.onEnd = o.onEnd; this.onHitFn = o.onHit;
    this.light = o.light; this.lightCol = o.lightCol || this.col; this.shadow = false; this.target = o.target; this.chain = o.chain || 0;
    this.trail = o.trail; this.gravity = o.lob ? true : false; this.lobT = 0; this.lobDur = o.lobDur || 0.8; this.tx = o.tx; this.ty = o.ty;
    this.reflectable = o.reflectable !== false; this.size = o.size || 1;
    if (this.gravity) { this.sx = x; this.sy = y; this.speed = 0; }
  }
  update(dt) {
    const L = G.level;
    if (this.gravity) {
      this.lobT += dt;
      const t = Math.min(1, this.lobT / this.lobDur);
      this.x = this.sx + (this.tx - this.sx) * t; this.y = this.sy + (this.ty - this.sy) * t;
      this.z = 6 + Math.sin(t * Math.PI) * 40;
      if (this.trail && R() < 0.6) particle(this.x, this.y, this.z, 0, 0, 0, this.trail, 0.3, { float: true });
      if (t >= 1) { this.remove = true; if (this.onEnd) this.onEnd(this); }
      return;
    }
    if (this.homing) {
      let tg = this.target;
      if (!tg || tg.dead) {
        let best = null, bd = 49;
        query(this.x, this.y, 7, (e) => { if (!e.hittable || !isFoe(this, e) || this.hitSet.has(e)) return; const d = (e.x - this.x) ** 2 + (e.y - this.y) ** 2; if (d < bd) { bd = d; best = e; } });
        tg = this.target = best;
      }
      if (tg) {
        const want = Math.atan2(tg.y - this.y, tg.x - this.x);
        let d = ((want - this.ang + Math.PI * 3) % TAU) - Math.PI;
        this.ang += clamp(d, -this.homing * dt, this.homing * dt);
      }
    }
    const step = this.speed * dt;
    const n = Math.max(1, Math.ceil(step / 0.25));
    for (let i = 0; i < n; i++) {
      this.x += Math.cos(this.ang) * step / n; this.y += Math.sin(this.ang) * step / n;
      this.traveled += step / n;
      if (L.projBlocked(this.x, this.y)) { this.end(); return; }
      let hitOne = null;
      query(this.x, this.y, this.r, (e) => {
        if (hitOne || !e.hittable || this.hitSet.has(e) || !isFoe(this, e) || (e.flying && this.z < 2)) return;
        hitOne = e;
      });
      if (hitOne) {
        this.hitSet.add(hitOne);
        if (hitOne.reflect && hitOne.reflect(this)) return;
        const dealt = hit(hitOne, Object.assign({ src: this.src, dirx: Math.cos(this.ang), diry: Math.sin(this.ang) }, this.hinfo));
        if (this.onHitFn) this.onHitFn(this, hitOne, dealt);
        if (this.chain > 0) {
          this.chain--;
          let best = null, bd = 25;
          query(this.x, this.y, 5, (e) => { if (!e.hittable || !isFoe(this, e) || this.hitSet.has(e)) return; const d = (e.x - this.x) ** 2 + (e.y - this.y) ** 2; if (d < bd) { bd = d; best = e; } });
          if (best) { this.ang = Math.atan2(best.y - this.y, best.x - this.x); this.target = best; this.traveled = Math.max(0, this.range - 6); continue; }
        }
        if (this.pierce-- <= 0) { this.end(); return; }
      }
    }
    if (this.trail && R() < 0.7) particle(this.x, this.y, this.z, 0, 0, 0, this.trail, 0.25, { float: true });
    if (this.traveled >= this.range) this.end();
  }
  end() { if (this.remove) return; this.remove = true; if (this.onEnd) this.onEnd(this); else sparks(this.x, this.y, this.z, -Math.cos(this.ang), -Math.sin(this.ang), 3, this.col); }
  render(ctx) {
    const [sx, sy] = camera.toScreen(this.x, this.y, this.z);
    const c = Math.cos(this.ang), s = Math.sin(this.ang);
    const dx = (c - s) * 16 / 2, dy = (c + s) * 8 / 2; // screen dir (unnormalized)
    const l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
    switch (this.look) {
      case 'arrow':
        line(ctx, sx - ux * 6, sy - uy * 6, sx + ux * 2, sy + uy * 2, '#8a5e36');
        rect(ctx, sx + ux * 2, sy + uy * 2, 2, 1, this.col === '#ffffff' ? '#d8dce8' : this.col);
        dot(ctx, sx - ux * 6, sy - uy * 6 - 1, '#e8e0c8');
        break;
      case 'orb': {
        const r = 2 * this.size;
        ellipse(ctx, sx, sy, r + 1, r + 1, shade(this.col, -0.3)); ellipse(ctx, sx, sy, r, r, this.col); dot(ctx, sx - 1, sy - 1, '#ffffff');
        break;
      }
      case 'bolt':
        line(ctx, sx - ux * 5, sy - uy * 5, sx + ux * 3, sy + uy * 3, this.col);
        line(ctx, sx - ux * 4, sy - uy * 4 - 1, sx + ux * 3, sy + uy * 3 - 1, '#ffffff');
        break;
      case 'spore':
        ellipse(ctx, sx, sy, 3, 3, '#7a4a8a'); ellipse(ctx, sx - 1, sy - 1, 1.5, 1.5, '#c89ad8');
        break;
      case 'rock':
        ellipse(ctx, sx, sy, 3, 3, '#4b4146'); dot(ctx, sx, sy, '#ff7a2a');
        break;
      case 'shard':
        line(ctx, sx - ux * 4, sy - uy * 4, sx + ux * 4, sy + uy * 4, this.col); line(ctx, sx - ux * 2, sy - uy * 2 - 1, sx + ux * 3, sy + uy * 3 - 1, '#ffffff');
        break;
      case 'fireball': {
        const r = 3 * this.size;
        ellipse(ctx, sx - ux * 2, sy - uy * 2, r, r, '#c8402a'); ellipse(ctx, sx, sy, r - 0.5, r - 0.5, '#ffb03a'); ellipse(ctx, sx + ux, sy + uy, r - 2, r - 2, '#fff0a0');
        break;
      }
    }
    // ground shadow for lobbed
    if (this.gravity) { const [gx, gy] = camera.toScreen(this.x, this.y, 0); ctx.globalAlpha = 0.3; ellipse(ctx, gx, gy, 3, 1.5, '#000'); ctx.globalAlpha = 1; }
  }
}
export function shoot(src, x, y, ang, o) { return addEntity(new Proj(src, x, y, ang, o)); }
