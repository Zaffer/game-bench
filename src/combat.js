// Combat core: damage, healing, statuses, projectiles, telegraphed zones, particles, floating text.
import { G } from './state.js';
import { R, toScreen, sprRot, spr, addGlow } from './render.js';
import { ELEMENTS } from './data.js';
import { rand, chance, clamp, TAU, angDiff, dist } from './util.js';
import { sfxAt, sfx } from './snd.js';
import { P } from './pixel.js';

// ---- particles & text -----------------------------------------------------------------------------
export function part(x, y, z, vx, vy, vz, life, c, s = 1, grav = 20, a) {
  if (G.parts.length > 500) return;
  G.parts.push({ x, y, z, vx, vy, vz, life, max: life, c, s, g: grav, a });
}
export function burst(x, y, z, c, n = 8, spd = 3, o = {}) {
  for (let i = 0; i < n; i++) {
    const a = rand(TAU), v = rand(0.3, 1) * spd;
    part(x, y, z + rand(o.zr || 4), Math.cos(a) * v, Math.sin(a) * v, rand(o.up ?? 20, (o.up ?? 20) * 2.5), rand(0.25, o.life || 0.6), Array.isArray(c) ? c[i % c.length] : c, o.s || (chance(0.3) ? 2 : 1), o.g ?? 90, o.a);
  }
}
export function floater(x, y, text, color = '#ffffff', o = {}) {
  if (G.floaters.length > 60) G.floaters.shift();
  G.floaters.push({ x: x + rand(-0.25, 0.25), y: y + rand(-0.25, 0.25), z: o.z ?? 22, text: String(text), color, t: 0, life: o.life || 0.8, scale: o.scale || 1, vz: o.vz ?? 26 });
}
export function shake(v) { R.shake = Math.max(R.shake, v); }

// transient sprite effects. kind: slash | ring | bolt | pop | beam | text
let fxLocal = false; // true while drawing effects that every duel client produces for itself
export function addFx(o) {
  o.life = o.life || 0.2; o.max = o.life; o.z = o.z || 0;
  if (G.duelFx && !fxLocal && !o.remote) G.duelFx(o);
  o.render = FX_RENDER[o.kind];
  G.fx.push(o);
  return o;
}
const FX_RENDER = {
  slash(ctx, sx, sy) {
    const k = 1 - this.life / this.max; // 0..1
    const [cx, cy] = toScreen(this.x, this.y, 9);
    // crescent swept through the arc, drawn as an iso ellipse wedge
    const a0 = this.ang - this.arc / 2, sweep = this.arc * Math.min(1, k * 1.8 + 0.25);
    const dir = this.rev ? -1 : 1;
    const start = this.rev ? this.ang + this.arc / 2 : a0;
    ctx.save();
    ctx.globalAlpha = clamp(1.25 - k * 1.25, 0, 1);
    const rad = this.r;
    const pt = (a, rr) => [cx + (Math.cos(a) - Math.sin(a)) * rr * 16, cy + (Math.cos(a) + Math.sin(a)) * rr * 8];
    ctx.beginPath();
    const n = 9;
    for (let i = 0; i <= n; i++) { const a = start + dir * sweep * (i / n); const p = pt(a, rad); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }
    for (let i = n; i >= 0; i--) { const a = start + dir * sweep * (i / n); const p = pt(a, rad * (0.62 + 0.3 * (i / n))); ctx.lineTo(p[0], p[1]); }
    ctx.closePath();
    ctx.fillStyle = this.col || '#ffffff'; ctx.fill();
    ctx.restore();
  },
  ring(ctx) {
    const k = 1 - this.life / this.max;
    const [cx, cy] = toScreen(this.x, this.y, this.z);
    const r = this.r0 + (this.r - this.r0) * k;
    ctx.globalAlpha = clamp(1 - k, 0, 1) * (this.alpha || 0.9);
    ctx.strokeStyle = this.col || '#ffffff'; ctx.lineWidth = this.lw || 2;
    ctx.beginPath(); ctx.ellipse(cx, cy, r * 22.6, r * 11.3, 0, 0, TAU); ctx.stroke();
    if (this.fill) { ctx.globalAlpha *= 0.35; ctx.fillStyle = this.col; ctx.fill(); }
    ctx.globalAlpha = 1;
  },
  bolt(ctx) { // jagged lightning between two points
    const [ax, ay] = toScreen(this.x, this.y, this.z || 10), [bx, by] = toScreen(this.x2, this.y2, this.z2 || 10);
    ctx.globalAlpha = clamp(this.life / this.max * 1.5, 0, 1);
    ctx.strokeStyle = this.col || '#f8e08a'; ctx.lineWidth = this.lw || 1;
    for (let pass = 0; pass < 2; pass++) {
      ctx.beginPath(); ctx.moveTo(ax, ay);
      const n = Math.max(2, Math.floor(Math.hypot(bx - ax, by - ay) / 7));
      for (let i = 1; i < n; i++) { const t = i / n; ctx.lineTo(ax + (bx - ax) * t + rand(-3, 3), ay + (by - ay) * t + rand(-3, 3)); }
      ctx.lineTo(bx, by); ctx.stroke();
      ctx.strokeStyle = '#ffffff';
    }
    ctx.globalAlpha = 1;
  },
  beam(ctx) { // vertical pillar of light (loot beam, level-up, meteor trail)
    const [cx, cy] = toScreen(this.x, this.y, 0);
    const k = this.life / this.max;
    ctx.globalAlpha = (this.alpha || 0.6) * clamp(k * 2, 0, 1);
    ctx.fillStyle = this.col || '#f8c96a';
    const w = this.w || 3;
    ctx.fillRect(cx - w / 2, cy - (this.h || 60), w, this.h || 60);
    ctx.globalAlpha = 1;
  },
  sprite(ctx, sx, sy) {
    const s = this.frames ? this.frames[Math.min(this.frames.length - 1, Math.floor((1 - this.life / this.max) * this.frames.length))] : this.spr;
    if (this.alphaFade) ctx.globalAlpha = clamp(this.life / this.max * 2, 0, 1);
    if (this.rot !== undefined) sprRot(s, sx, sy, this.rot); else spr(s, sx, sy);
    ctx.globalAlpha = 1;
  },
  meteor(ctx) {
    const k = 1 - this.life / this.max;
    const [cx, cy] = toScreen(this.x, this.y, 0);
    const h = (1 - k) * 150;
    ctx.fillStyle = '#f8c96a'; ctx.fillRect(cx - 3 + h * 0.3, cy - h - 6, 6, 6);
    ctx.fillStyle = '#e56b3f'; ctx.fillRect(cx - 4 + h * 0.3, cy - h - 12, 8, 6); ctx.fillRect(cx - 2 + h * 0.33, cy - h - 20, 4, 8);
    ctx.fillStyle = '#fdeeb0'; ctx.fillRect(cx - 1 + h * 0.3, cy - h - 5, 3, 3);
  },
};

// ---- queries ----------------------------------------------------------------------------------------
export function foesOf(team) {
  if (team === 0) return G.ents.filter((e) => e.team === 1 && !e.dead && !e.untarget);
  const out = [];
  if (G.player && !G.player.dead) out.push(G.player);
  for (const e of G.ents) if (e.team === 0 && !e.dead && !e.untarget) out.push(e);
  return out;
}
export function nearestFoe(src, team, maxD = 99, filter) {
  let best = null, bd = maxD;
  for (const e of foesOf(team)) { if (filter && !filter(e)) continue; const d = dist(src.x, src.y, e.x, e.y) - e.r; if (d < bd) { bd = d; best = e; } }
  return best;
}
export function inZone(z, e) {
  const dx = e.x - z.x, dy = e.y - z.y, d = Math.hypot(dx, dy), er = e.r * 0.6;
  if (z.shape === 'circle') return d < z.r + er;
  if (z.shape === 'ring') return d < z.r + er && d > z.r - z.w - er;
  if (z.shape === 'cone') return d < z.r + er && (d < 0.4 || Math.abs(angDiff(z.ang, Math.atan2(dy, dx))) < z.arc / 2 + 0.12);
  if (z.shape === 'line') { const c = Math.cos(z.ang), s = Math.sin(z.ang); const along = dx * c + dy * s, across = Math.abs(-dx * s + dy * c); return along > -er && along < z.len + er && across < z.w / 2 + er; }
  return false;
}

// ---- statuses ---------------------------------------------------------------------------------------
export const STATUS = {
  burn: { col: '#f29a4a', dot: 'fire' }, poison: { col: '#94c55c', dot: 'verdant' }, bleed: { col: '#c4423a', dot: 'phys' },
  chill: { col: '#86c9ea' }, freeze: { col: '#c2e6f5' }, shock: { col: '#f8e08a' }, stun: { col: '#f8e08a' }, root: { col: '#a8744a' }, wither: { col: '#b783e6' },
};
export function addStatus(t, type, dur, power = 0, src, force) {
  if (!t || t.dead || !t.st) return;
  if (t.puppet) { t.netStatus(type, dur, power); return; } // a duel opponent: their own game applies it
  if (t.isPlayer && src && src.puppet && (type === 'freeze' || type === 'stun' || type === 'root')) { // duels: shorter hard control, then a breather
    if ((t.ccImmune || 0) > G.time) return;
    dur *= 0.55; t.ccImmune = G.time + dur + 3;
  }
  if (t.boss && !force && (type === 'freeze' || type === 'stun' || type === 'root')) { if (type === 'freeze') type = 'chill'; else dur *= 0.35; }
  if (t.isPlayer && t.stats) dur *= 1 - Math.min(0.6, (t.stats.res || 0) / 200);
  if (t.unstoppable && !force && (type === 'stun' || type === 'root')) return;
  const cur = t.st[type];
  if (type === 'chill' && !t.boss) { // repeated chill builds toward a freeze
    t.frost = (t.frost || 0) + 1;
    if (t.frost >= 3 && !t.st.freeze && !(t.freezeImmune > G.time)) { t.frost = 0; t.freezeImmune = G.time + 5; addStatus(t, 'freeze', t.isPlayer ? 1.0 : 1.6, 0, src); return; }
  }
  if (cur) { cur.t = Math.max(cur.t, dur); cur.p = Math.max(cur.p, power); cur.src = src || cur.src; if (type === 'poison') cur.stacks = Math.min(3, (cur.stacks || 1) + 1); }
  else {
    t.st[type] = { t: dur, p: power, src, tick: 0.5, stacks: 1 };
    if (type === 'freeze') { sfxAt('frost', t.x, t.y); burst(t.x, t.y, 8, ['#c2e6f5', '#86c9ea'], 8, 2); }
    if (type === 'stun') sfxAt('stun', t.x, t.y, { vol: 0.6 });
  }
}
export function clearStatuses(t) { t.st = {}; t.frost = 0; }
export function updateStatuses(t, dt) {
  const st = t.st;
  for (const k in st) {
    const s = st[k];
    s.t -= dt;
    const def = STATUS[k];
    if (def && def.dot) {
      s.tick -= dt;
      if (s.tick <= 0) { s.tick += 0.5; damage(t, s.p * 0.5 * (s.stacks || 1), { elem: def.dot, dot: true, src: s.src }); if (t.dead) return; }
    }
    if (s.t <= 0) delete st[k];
  }
}
export const canAct = (e) => !(e.st.stun || e.st.freeze) && !(e.stagger > 0);
export const speedMult = (e) => (e.st.freeze || e.st.root || e.st.stun ? 0 : 1) * (e.st.chill ? 0.62 : 1) * (e.st.haste ? 1.25 : 1);

// ---- damage -------------------------------------------------------------------------------------------
// o: { src, elem, crit, kb, dir:[dx,dy], dot, status:[type,dur,power,chance], heavy, skill, noStagger, unavoidable, breakGuard }
export function damage(t, amt, o = {}) {
  if (!t || t.dead || t.hp === undefined) return 0;
  if (t.puppet) return t.netDamage(amt, o);
  const src = o.src;
  if (t.iframes > 0 && !o.unavoidable && !o.dot) { if (t.isPlayer && !t._dodgedFlash) { t._dodgedFlash = 1; floater(t.x, t.y, 'DODGE', '#c2e6f5'); t.perfectDodge = G.time; } return 0; }
  if (t.invuln > 0 || t.immune) { if (!o.dot && (t.lastImmuneMsg || 0) < G.time - 0.6) { t.lastImmuneMsg = G.time; floater(t.x, t.y, t.immuneMsg || 'IMMUNE', '#fdeeb0'); sfxAt('block', t.x, t.y, { vol: 0.5 }); } return 0; }
  const elem = o.elem || 'phys';
  let mult = 1, weak = false;
  if (t.weak && t.weak.includes(elem)) { mult *= t.boss ? 1.3 : 1.5; weak = true; }
  if (t.resist && t.resist.includes(elem)) mult *= 0.5;
  if (t.st.shock) mult *= 1.2;
  if (t.st.freeze && o.shatter) mult *= 1.4;
  if (src && src.st && src.st.wither) mult *= 0.75;
  if (t.dmgTakenMult) mult *= t.dmgTakenMult;
  let blocked = false;
  if (t.guard && !o.dot && !o.breakGuard && src && t.guardUp) { // frontal shield
    const a = Math.atan2(src.y - t.y, src.x - t.x);
    if (Math.abs(angDiff(t.facing, a)) < 1.15) { mult *= t.guard; blocked = true; }
  }
  if (t.isPlayer) mult *= t.mitigate(elem, o);
  if (t.bubble && !o.dot) { t.bubble = 0; floater(t.x, t.y, 'WARDED', '#86c9ea'); sfxAt('block', t.x, t.y); burst(t.x, t.y, 10, '#86c9ea', 10, 3); if (t.onBubblePop) t.onBubblePop(src); return 0; }
  const dmg = Math.max(1, Math.round(amt * mult));
  t.hp -= dmg;
  if (!o.dot) { t.flash = 0.12; t.lastHit = G.time; }
  if (src && src.hp !== undefined) t.lastHurtBy = src;
  // knockback & stagger
  if (!o.dot && !t.rooted) {
    let dx = 0, dy = 0;
    if (o.dir) { dx = o.dir[0]; dy = o.dir[1]; } else if (src) { dx = t.x - src.x; dy = t.y - src.y; }
    const l = Math.hypot(dx, dy) || 1;
    const kb = (o.kb || 0) * (t.kbResist ?? 1) * (blocked ? 0.3 : 1);
    if (kb) { t.kx += (dx / l) * kb; t.ky += (dy / l) * kb; }
    if (!o.noStagger && !t.unstoppable && !blocked && t.isMon && (t.staggerImmune || 0) < G.time) {
      t.stagger = o.heavy ? 0.34 : 0.17; t.staggerImmune = G.time + t.stagger + (t.elite ? 1.1 : 0.55);
      if (t.onStagger) t.onStagger();
    }
  }
  // feedback
  const col = t.isPlayer ? '#ff6a5a' : o.crit ? '#f8c96a' : (ELEMENTS[elem] || ELEMENTS.phys).col;
  if (G.settings.showDmg && (!o.dot || dmg >= 1)) {
    floater(t.x, t.y, (o.crit ? dmg + '!' : dmg), col, { scale: o.crit ? 2 : 1, z: 18 + (t.h || 0) + (o.dot ? 6 : 0), life: o.dot ? 0.5 : 0.8 });
    if (weak && !o.dot && (t.lastWeakMsg || 0) < G.time - 1.2) { t.lastWeakMsg = G.time; if (src && src.isPlayer && G.hint) G.hint('weak'); floater(t.x, t.y, 'WEAK', '#f8c96a', { z: 30 + (t.h || 0), life: 0.9 }); }
    if (blocked && (t.lastBlockMsg || 0) < G.time - 0.8) { t.lastBlockMsg = G.time; floater(t.x, t.y, 'GUARD', '#a9a6b3', { z: 30 }); }
  }
  if (!o.dot) {
    const pc = t.isPlayer ? ['#ff6a5a', '#c4423a'] : blocked ? ['#d2cfd9', '#807d8c'] : [(ELEMENTS[elem] || ELEMENTS.phys).col, '#ffffff'];
    burst(t.x, t.y, 10 + (t.h || 0) / 2, pc, o.crit ? 9 : 5, o.heavy ? 4.5 : 3);
    if (t.isPlayer) { if (!t.isP2) R.hurt = Math.min(1, R.hurt + 0.35 + dmg / t.maxHp); shake(3 + Math.min(5, (dmg / t.maxHp) * 20)); sfx('hurt', t.isP2 ? { pitch: 1.2, vol: 0.7 } : undefined); G.hitstop = Math.max(G.hitstop, t.isP2 ? 0.03 : 0.05); }
    else {
      sfxAt(blocked ? 'block' : o.crit ? 'crit' : o.heavy ? 'hitHeavy' : elem === 'fire' ? 'fire' : elem === 'frost' ? 'frost' : elem === 'storm' ? 'spark' : 'hit', t.x, t.y, { vol: o.quiet ? 0.4 : 0.9 });
      if (src && src.isPlayer) { G.hitstop = Math.max(G.hitstop, o.crit ? 0.075 : o.heavy ? 0.06 : 0.035); shake(o.crit ? 3 : o.heavy ? 3.5 : 1.2); }
    }
  }
  // status application
  if (o.status && !t.dead && t.hp > 0) {
    const [type, dur, power, ch] = o.status;
    if (ch === undefined || chance(ch)) addStatus(t, type, dur, power ?? dmg * 0.25, src);
  }
  if (src && src.onDealt) src.onDealt(t, dmg, o);
  if (t.onHurt) t.onHurt(dmg, o);
  if (t.hp <= 0) {
    t.hp = 0;
    if (t.cheatDeath && t.cheatDeath(o)) return dmg;
    t.dead = true; t.deadT = 0;
    if (t.onDeath) t.onDeath(o);
    if (G.onKill) G.onKill(t, o);
  }
  return dmg;
}
export function heal(t, amt, show = true) {
  if (!t || t.dead) return 0;
  if (t.st && t.st.poison) amt *= 0.6;
  const h = Math.min(t.maxHp - t.hp, Math.round(amt));
  if (h <= 0) return 0;
  t.hp += h;
  if (show && h >= 1) floater(t.x, t.y, '+' + h, '#6cc56a', { z: 26 });
  return h;
}

// ---- projectiles --------------------------------------------------------------------------------------
// o: {x,y,z,ang|vx,vy,spd,team,src,dmg,elem,r,life,pierce,kind,homing,turn,aoe,status,kb,crit,onHit,lob:{tx,ty,t}}
const PROJ_LOOK = {
  arrow: { col: '#e3c98f', len: 7, trail: null },
  dart: { col: '#b783e6', len: 4 },
  bolt: { col: '#b783e6', ball: 2, trail: '#8a52c4', light: 1.4 },
  fire: { col: '#f8c96a', ball: 3, trail: '#e56b3f', light: 2.2, lightCol: '#f29a4a' },
  frost: { col: '#c2e6f5', ball: 2, trail: '#86c9ea', light: 1.6, lightCol: '#86c9ea' },
  storm: { col: '#fdeeb0', ball: 2, trail: '#f8e08a', light: 1.6, lightCol: '#f8e08a' },
  gloamorb: { col: '#dcbcf5', ball: 3, trail: '#8a52c4', light: 1.6, lightCol: '#8a52c4' },
  verdant: { col: '#c4de7c', ball: 2, trail: '#63a04a', light: 1.0, lightCol: '#94c55c' },
  thorn: { col: '#94c55c', len: 5 },
  web: { col: '#f6f9fd', ball: 3, trail: '#d2cfd9' },
  rock: { col: '#a9a6b3', ball: 4 },
  ice: { col: '#c2e6f5', len: 6, light: 1.2, lightCol: '#86c9ea' },
  bubble: { col: '#86c9ea', ball: 4, trail: '#c2e6f5' },
  spirit: { col: '#fdeeb0', ball: 2, trail: '#f8c96a', light: 1.4 },
};
function projRender(ctx, sx, sy) {
  const L = PROJ_LOOK[this.kind] || PROJ_LOOK.bolt;
  if (L.len) {
    // elongated: draw along screen-space velocity
    const dx = (this.vx - this.vy) * 16, dy = (this.vx + this.vy) * 8, l = Math.hypot(dx, dy) || 1;
    ctx.strokeStyle = P.ink; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - (dx / l) * L.len, sy - (dy / l) * L.len); ctx.stroke();
    ctx.strokeStyle = L.col; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - (dx / l) * L.len, sy - (dy / l) * L.len); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(sx - 1, sy - 1, 2, 2);
  } else {
    const b = (L.ball || 2) * (this.scale || 1);
    ctx.fillStyle = P.ink; ctx.fillRect(sx - b - 1, sy - b, b * 2 + 2, b * 2); ctx.fillRect(sx - b, sy - b - 1, b * 2, b * 2 + 2);
    ctx.fillStyle = L.trail || L.col; ctx.fillRect(sx - b, sy - b, b * 2, b * 2);
    ctx.fillStyle = L.col; ctx.fillRect(sx - b + 1, sy - b + 1, Math.max(1, b * 2 - 2), Math.max(1, b * 2 - 2));
    ctx.fillStyle = '#ffffff'; ctx.fillRect(sx - 1, sy - 1, 1, 1);
  }
}
export function spawnProj(o) {
  const L = PROJ_LOOK[o.kind] || PROJ_LOOK.bolt;
  const p = { z: 9, r: 0.25, life: 1.6, pierce: 0, team: 1, elem: 'phys', hit: null, ...o };
  if (p.ang !== undefined) { p.vx = Math.cos(p.ang) * p.spd; p.vy = Math.sin(p.ang) * p.spd; }
  p.light = L.light; p.lightCol = L.lightCol;
  p.render = projRender;
  p.trailC = L.trail;
  if (p.lob) { p.lob.t0 = p.lob.t; p.sx0 = p.x; p.sy0 = p.y; }
  if (G.duelRep && p.team === 0 && !p.noRep) G.duelRep('pj', p);
  G.projs.push(p);
  return p;
}
function projHit(p, t) {
  const dir = [p.vx, p.vy];
  const d = damage(t, p.dmg, { src: p.src, elem: p.elem, crit: p.crit, kb: p.kb ?? 1.5, dir, status: p.status, skill: p.skill, heavy: p.heavy, breakGuard: p.breakGuard, rep: p.rep });
  if (p.onHit) p.onHit(t, d, p);
  return d;
}
function projExplode(p) {
  if (p.aoe) {
    spawnZone({ shape: 'circle', x: p.x, y: p.y, r: p.aoe.r, delay: 0, dmg: p.aoe.dmg ?? p.dmg, elem: p.elem, team: p.team, src: p.src, status: p.aoe.status || p.status, kb: 3, crit: p.crit, skill: p.skill, fx: p.aoe.fx || p.elem, dur: p.aoe.dur, tick: p.aoe.tick, tickDmg: p.aoe.tickDmg, gcol: p.aoe.gcol, rep: p.rep, noRep: p.rep });
  }
  const col = (ELEMENTS[p.elem] || ELEMENTS.phys).col;
  burst(p.x, p.y, p.z, [col, '#ffffff'], 5, 2.5);
  if (p.onEnd) p.onEnd(p);
}

// ---- zones ----------------------------------------------------------------------------------------------
// o: {shape,x,y,r,ang,arc,len,w, delay, dmg, elem, team(the ATTACKER's team), src, status, kb, dur, tick, tickDmg, follow, onTrigger, onTick, cancelIf, fx, spin, grow}
export function spawnZone(o) {
  const z = { delay: 0, dur: 0, tick: 0.5, elem: 'phys', team: 1, ...o };
  z.t = z.delay; z.age = 0; z.tk = 0;
  if (z.team === 0 && z.delay > 0 && !z.col) { z.col = 'rgba(120,190,255,0.12)'; z.edge = 'rgba(150,210,255,0.6)'; z.col2 = 'rgba(150,210,255,0.22)'; }
  if (G.duelRep && z.team === 0 && !z.noRep) G.duelRep('zn', z);
  G.zones.push(z);
  if (z.delay <= 0) triggerZone(z);
  return z;
}
function zoneFx(z) { fxLocal = true; try { zoneFxDraw(z); } finally { fxLocal = false; } }
function zoneFxDraw(z) {
  const fx = z.fx;
  if (fx === false) return;
  const col = fx && ELEMENTS[fx] ? ELEMENTS[fx].col : (ELEMENTS[z.elem] || ELEMENTS.phys).col;
  if (z.shape === 'circle' || z.shape === 'ring') {
    addFx({ kind: 'ring', x: z.x, y: z.y, r0: z.r * 0.3, r: z.r, col, life: 0.28, lw: 2, fill: true });
    const n = Math.min(26, Math.round(z.r * 9));
    for (let i = 0; i < n; i++) { const a = rand(TAU), d = rand(z.r); part(z.x + Math.cos(a) * d, z.y + Math.sin(a) * d, 2, Math.cos(a) * 2, Math.sin(a) * 2, rand(30, 80), rand(0.3, 0.7), chance(0.5) ? col : '#ffffff', chance(0.3) ? 2 : 1, 120); }
    if (z.r >= 1.6 && (z.elem === 'fire' || z.fx === 'fire' || z.boom)) { sfxAt('explode', z.x, z.y); shake(z.r * 1.6); addFx({ kind: 'ring', x: z.x, y: z.y, r0: 0, r: z.r * 0.6, col: '#fdeeb0', life: 0.18, fill: true, light: z.r * 2, lightCol: '#f29a4a' }); }
  } else if (z.shape === 'cone') {
    if (!z.noSlash) addFx({ kind: 'slash', x: z.x, y: z.y, ang: z.ang, arc: z.arc, r: z.r, col: z.team === 0 ? '#ffffff' : '#ffb0a0', life: 0.16 });
  } else if (z.shape === 'line') {
    const c = Math.cos(z.ang), s = Math.sin(z.ang);
    for (let d = 0.3; d < z.len; d += 0.45) burst(z.x + c * d, z.y + s * d, 3, [col, '#ffffff'], 2, 2, { up: 40 });
  }
}
function triggerZone(z) {
  if (z.cancelIf && z.cancelIf()) { z.dead = true; return; }
  if (z.follow) { z.x = z.follow.x; z.y = z.follow.y; }
  zoneFx(z);
  if (z.dmg || z.onHit || z.status) {
    for (const e of foesOf(z.team)) {
      if (!inZone(z, e)) continue;
      if (z.dmg) damage(e, z.dmg, { src: z.src, elem: z.elem, kb: z.kb ?? 2, dir: z.shape === 'line' ? [Math.cos(z.ang), Math.sin(z.ang)] : z.pull ? [z.x - e.x, z.y - e.y] : [e.x - z.x, e.y - z.y], status: z.status, crit: z.crit, heavy: z.heavy, skill: z.skill, shatter: z.shatter, breakGuard: z.breakGuard, unavoidable: z.unavoidable, rep: z.rep });
      else if (z.status && !(z.rep && e.puppet)) addStatus(e, z.status[0], z.status[1], z.status[2], z.src);
      if (z.onHit) z.onHit(e, z);
    }
    // friendly fire among monsters for explosions flagged ff (cinder ticks)
    if (z.ff) for (const e of G.ents) if (e.team === z.team && !e.dead && e !== z.src && inZone(z, e)) damage(e, z.dmg * z.ff, { elem: z.elem, kb: 3, dir: [e.x - z.x, e.y - z.y] });
  }
  if (z.onTrigger) z.onTrigger(z);
  if (!(z.dur > 0)) z.dead = true;
}

// ---- per-frame update --------------------------------------------------------------------------------------
export function updateCombat(dt) {
  const map = G.map;
  // projectiles
  for (const p of G.projs) {
    p.life -= dt;
    if (p.lob) { // arcing shot toward a fixed point
      p.lob.t -= dt;
      const k = 1 - p.lob.t / p.lob.t0;
      p.x = p.sx0 + (p.lob.tx - p.sx0) * k; p.y = p.sy0 + (p.lob.ty - p.sy0) * k;
      p.z = 9 + Math.sin(k * Math.PI) * (p.lob.h || 40);
      if (p.lob.t <= 0) { p.dead = true; projExplode(p); }
      continue;
    }
    if (p.homing && !p.homing.dead) {
      const want = Math.atan2(p.homing.y - p.y, p.homing.x - p.x), cur = Math.atan2(p.vy, p.vx);
      const na = cur + clamp(angDiff(cur, want), -(p.turn || 3) * dt, (p.turn || 3) * dt);
      const sp = Math.hypot(p.vx, p.vy); p.vx = Math.cos(na) * sp; p.vy = Math.sin(na) * sp;
    }
    if (p.accel) { p.vx *= 1 + p.accel * dt; p.vy *= 1 + p.accel * dt; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.trailC && R.frame % 2 === 0) part(p.x, p.y, p.z, rand(-0.4, 0.4), rand(-0.4, 0.4), rand(-4, 8), 0.3, p.trailC, 1, 0, 0.9);
    if (p.life <= 0) { p.dead = true; projExplode(p); continue; }
    if (map.blocksSight(Math.floor(p.x), Math.floor(p.y)) && !p.ghost) { p.dead = true; projExplode(p); sfxAt('arrowHit', p.x, p.y, { vol: 0.3 }); continue; }
    for (const e of foesOf(p.team)) {
      if (p.hit && p.hit.has(e)) continue;
      const rr = p.r + e.r;
      if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 < rr * rr) {
        projHit(p, e);
        if (p.pierce > 0) { p.pierce--; (p.hit || (p.hit = new Set())).add(e); }
        else { p.dead = true; projExplode(p); break; }
      }
    }
  }
  if (G.projs.some((p) => p.dead)) G.projs = G.projs.filter((p) => !p.dead);
  // zones
  for (const z of G.zones) {
    if (z.follow) { if (z.follow.dead) { z.dead = true; continue; } z.x = z.follow.x; z.y = z.follow.y; if (z.followAng) z.ang = z.follow.facing; }
    if (z.spin) z.ang += z.spin * dt;
    if (z.t > 0) {
      z.t -= dt;
      if (z.cancelIf && z.cancelIf()) { z.dead = true; continue; }
      if (z.t <= 0) triggerZone(z);
    } else if (z.dur > 0) {
      z.age += dt; z.tk -= dt;
      if (z.grow) { z.r += z.grow * dt; }
      if (z.tk <= 0) {
        z.tk += z.tick;
        if (z.cancelIf && z.cancelIf()) { z.dead = true; continue; }
        for (const e of foesOf(z.team)) if (inZone(z, e)) {
          if (z.once) { if (z.once.has(e)) continue; z.once.add(e); }
          if (z.tickDmg) damage(e, z.tickDmg, { src: z.src, elem: z.elem, dot: !z.tickHit, status: z.tickStatus || null, kb: z.tickKb || 0, skill: z.skill, dir: [e.x - z.x, e.y - z.y], rep: z.rep });
          else if (z.tickStatus && !(z.rep && e.puppet)) addStatus(e, z.tickStatus[0], z.tickStatus[1], z.tickStatus[2], z.src);
          if (z.onTick) z.onTick(e, z);
        }
        if (z.partC && chance(0.9)) { const a = rand(TAU), d = rand(z.r || 1); part(z.x + Math.cos(a) * d, z.y + Math.sin(a) * d, 1, 0, 0, rand(10, 30), 0.6, z.partC, 1, 0, 0.9); }
      }
      if (z.age >= z.dur) z.dead = true;
    }
  }
  if (G.zones.some((z) => z.dead)) G.zones = G.zones.filter((z) => !z.dead);
  // particles
  const ps = G.parts;
  for (let i = ps.length - 1; i >= 0; i--) {
    const p = ps[i];
    p.life -= dt;
    if (p.life <= 0) { ps[i] = ps[ps.length - 1]; ps.pop(); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= p.g * dt;
    if (p.z < 0) { p.z = 0; p.vz *= -0.35; p.vx *= 0.5; p.vy *= 0.5; }
  }
  for (const f of G.floaters) { f.t += dt; f.z += f.vz * dt; f.vz *= 1 - 2.2 * dt; }
  if (G.floaters.length && G.floaters[0].t >= G.floaters[0].life) G.floaters = G.floaters.filter((f) => f.t < f.life);
  for (const f of G.fx) f.life -= dt;
  if (G.fx.some((f) => f.life <= 0)) G.fx = G.fx.filter((f) => f.life > 0);
}

// ---- movement with collision ---------------------------------------------------------------------------------
export function moveEnt(e, dx, dy) {
  const map = G.map, r = e.cr ?? Math.min(0.3, e.r * 0.8);
  let hit = false;
  const free = e.fly ? (x, y) => !flyBlocked(map, x, y, r) : (x, y) => map.free(x, y, r);
  if (dx) { if (free(e.x + dx, e.y)) e.x += dx; else hit = true; }
  if (dy) { if (free(e.x, e.y + dy)) e.y += dy; else hit = true; }
  return hit;
}
function flyBlocked(map, x, y, r) {
  return map.blocksSight(Math.floor(x - r), Math.floor(y - r)) || map.blocksSight(Math.floor(x + r), Math.floor(y - r)) || map.blocksSight(Math.floor(x - r), Math.floor(y + r)) || map.blocksSight(Math.floor(x + r), Math.floor(y + r));
}
export function applyKnockback(e, dt) {
  if (e.kx || e.ky) {
    moveEnt(e, e.kx * dt, e.ky * dt);
    const f = Math.pow(0.0008, dt);
    e.kx *= f; e.ky *= f;
    if (Math.abs(e.kx) < 0.05) e.kx = 0; if (Math.abs(e.ky) < 0.05) e.ky = 0;
  }
}
export function statusPips(ctx, e, sx, sy) {
  let i = 0;
  for (const k in e.st) { const d = STATUS[k]; if (!d) continue; ctx.fillStyle = P.ink; ctx.fillRect(sx - 6 + i * 4, sy, 4, 4); ctx.fillStyle = d.col; ctx.fillRect(sx - 5 + i * 4, sy + 1, 2, 2); i++; if (i > 3) break; }
}
export function statusParticles(e) {
  if (R.frame % 6) return;
  const s = e.st;
  if (s.burn) part(e.x + rand(-0.2, 0.2), e.y + rand(-0.2, 0.2), rand(4, 14), 0, 0, rand(15, 30), 0.4, chance(0.5) ? '#f29a4a' : '#f8c96a', 1, -10);
  if (s.poison) part(e.x + rand(-0.2, 0.2), e.y + rand(-0.2, 0.2), rand(4, 14), 0, 0, rand(8, 16), 0.5, '#94c55c', 1, -5);
  if (s.chill || s.freeze) part(e.x + rand(-0.3, 0.3), e.y + rand(-0.3, 0.3), rand(2, 16), 0, 0, -6, 0.5, '#c2e6f5', 1, 0);
  if (s.shock && R.frame % 12 === 0) part(e.x + rand(-0.3, 0.3), e.y + rand(-0.3, 0.3), rand(4, 16), rand(-2, 2), rand(-2, 2), 0, 0.15, '#fdeeb0', 2, 0);
  if (s.wither) part(e.x + rand(-0.2, 0.2), e.y + rand(-0.2, 0.2), rand(4, 16), 0, 0, rand(6, 12), 0.5, '#8a52c4', 1, 0);
  if (s.bleed) part(e.x + rand(-0.1, 0.1), e.y + rand(-0.1, 0.1), rand(4, 10), 0, 0, 0, 0.4, '#c4423a', 1, 60);
}
export { addGlow };
