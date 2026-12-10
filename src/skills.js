// Active skill implementations.
import { G } from './state.js';
import { SKILLS, ELEMENTS } from './data.js';
import { damage, heal, addStatus, foesOf, spawnProj, spawnZone, addFx, burst, floater, part, canAct, shake, moveEnt } from './combat.js';
import { rand, chance, clamp, dist, TAU } from './util.js';
import { sfx } from './snd.js';
import { chainFrom } from './player.js';
import { spawnAlly } from './pets.js';

export function skillRank(p, id) {
  const r = p.skills[id] || 0;
  return r ? r + (p._powers && p._powers.kingscrown ? 1 : 0) : 0;
}
export function skillCost(p, id) { return Math.round(SKILLS[id].mp * (p._powers.sageleaf ? 0.7 : 1) * ((G.rift && G.rift.boons && G.rift.boons.costMult) || 1)); }
export function skillCd(p, id) { return SKILLS[id].cd * (1 - p.stats.cdr / 100) * ((G.rift && G.rift.boons && G.rift.boons.cdMult) || 1); }
// description with numbers filled in for a rank
export function skillDesc(id, r) {
  r = Math.max(1, r);
  return SKILLS[id].desc.replace(/\{([^}]+)\}/g, (_, ex) => { try { return Math.round(Function('r', 'return ' + ex.replace(/(\d)r/g, '$1*r'))(r)); } catch (e) { return ex; } });
}
export function passiveDesc(desc, r) {
  r = Math.max(1, r);
  return desc.replace(/\{([^}]+)\}/g, (_, ex) => { try { const v = Function('r', 'return ' + ex.replace(/(\d(?:\.\d+)?)r/g, '$1*r'))(r); return Math.round(v * 10) / 10; } catch (e) { return ex; } });
}

export function castSkill(p, slot) {
  const id = p.bar[slot]; if (!id) return false;
  const r = skillRank(p, id); if (!r) return false;
  if (p.roll || !canAct(p) || p.dead) return false;
  if ((p.cds[id] || 0) > 0) { if ((p._cdMsg || 0) < G.time - 0.8) { p._cdMsg = G.time; sfx('uiError', { vol: 0.3 }); } return false; }
  const cost = skillCost(p, id);
  if (p.mp < cost) { if ((p._mpMsg || 0) < G.time - 0.8) { p._mpMsg = G.time; floater(p.x, p.y, 'NO MANA', '#5aa9e6'); sfx('uiError', { vol: 0.4 }); } return false; }
  const aim = p.getAim(10);
  p.facing = aim.ang; p.updateDir();
  p.mp -= cost; p.cds[id] = skillCd(p, id);
  p.castT = 0.28; p.atk = null; p.combatT = G.time;
  IMPL[id](p, aim, r);
  const ag = p.pRank('afterglow'); if (ag) p.addBuff({ id: 'afterglow', name: 'Afterglow', dur: 4, dmgPct: ag * 6 });
  if (G.onSkill) G.onSkill(id);
  return true;
}

const sdmg = (p, pct, skill) => p.rollDamage(pct / 100, skill);

const IMPL = {
  whirl(p, aim, r) {
    const spin = (delay) => {
      const [d, crit] = sdmg(p, 160 + 20 * r);
      spawnZone({ shape: 'circle', x: p.x, y: p.y, r: 2.4, delay, follow: p, dmg: d, crit, team: 0, src: p, kb: 4, heavy: true, skill: true, breakGuard: true, fx: false,
        onTrigger: (z) => { addFx({ kind: 'slash', x: z.x, y: z.y, ang: p.facing, arc: TAU * 0.98, r: 2.4, life: 0.22, col: '#ffffff', bias: 0.5 }); addFx({ kind: 'ring', x: z.x, y: z.y, r0: 1, r: 2.6, col: '#f6f9fd', life: 0.2, lw: 1 }); sfx('swingHeavy'); shake(2.5); } });
    };
    if (r >= 3) for (const e of foesOf(0)) { const d = dist(p.x, p.y, e.x, e.y); if (d < 4.2 && d > 1 && !e.boss) { e.kx += ((p.x - e.x) / d) * 7; e.ky += ((p.y - e.y) / d) * 7; } }
    spin(r >= 3 ? 0.14 : 0.06);
    if (r >= 5) spin(0.45);
  },
  lunge(p, aim, r) {
    const dx = Math.cos(aim.ang), dy = Math.sin(aim.ang);
    const sx = p.x, sy = p.y;
    p.roll = { t: 0, dur: 0.2, dx, dy, spd: 27 }; p.iframes = 0.3; p._dodgedFlash = 0; p._lungeT = G.time;
    const [d, crit] = sdmg(p, 170 + 20 * r);
    spawnZone({ shape: 'line', x: sx, y: sy, ang: aim.ang, len: 5.8, w: 1.5, delay: 0.1, dmg: d, crit, team: 0, src: p, kb: 3, heavy: true, skill: true, breakGuard: true });
    if (r >= 5) spawnZone({ shape: 'line', x: sx, y: sy, ang: aim.ang, len: 5.6, w: 1.2, delay: 0.12, dmg: 0, team: 0, src: p, dur: 3, tick: 0.5, tickDmg: p.stats.wmax * 0.5 * p.stats.dmgMult, elem: 'fire', tickStatus: ['burn', 2, p.stats.wmax * 0.3], gcol: 'rgba(240,120,50,0.3)', partC: '#f29a4a', fx: false });
    sfx('dodge', { pitch: 0.8 }); sfx('swingHeavy');
  },
  warcry(p, aim, r) {
    spawnZone({ shape: 'circle', x: p.x, y: p.y, r: 4.2, dmg: sdmg(p, 30)[0], team: 0, src: p, status: ['stun', 1.2, 0], kb: 3, skill: true, fx: false });
    addFx({ kind: 'ring', x: p.x, y: p.y, r0: 0.5, r: 4.2, col: '#e0524a', life: 0.4, lw: 2, fill: true });
    const dur = r >= 5 ? 10 : 7;
    p.addBuff({ id: 'warcry', name: 'War Cry', dur, dmgPct: 24 + 4 * r });
    if (r >= 3) heal(p, p.maxHp * 0.15);
    if (r >= 5 && G.pet) G.pet.rage = dur;
    sfx('bossRoar', { pitch: 1.6, vol: 0.7 }); sfx('buff'); shake(3);
    floater(p.x, p.y, 'WAR CRY', '#e0524a', { z: 30 });
  },
  earthsplit(p, aim, r) {
    const angs = r >= 3 ? [-0.42, 0, 0.42] : [0];
    for (const off of angs) {
      const [d, crit] = sdmg(p, 240 + 30 * r);
      const ang = aim.ang + off;
      spawnZone({ shape: 'line', x: p.x, y: p.y, ang, len: 7.2, w: 1.4, delay: 0.22, dmg: d * (off ? 0.7 : 1), crit, team: 0, src: p, kb: 5, heavy: true, skill: true, breakGuard: true,
        onTrigger: (z) => {
          sfx('explode', { pitch: 0.8 }); shake(5);
          if (r >= 5) spawnZone({ shape: 'line', x: z.x, y: z.y, ang, len: 7.2, w: 1.2, dmg: 0, team: 0, src: p, dur: 3.5, tick: 0.5, tickDmg: p.stats.wmax * 0.5 * p.stats.dmgMult, elem: 'fire', tickStatus: ['burn', 2, p.stats.wmax * 0.3], gcol: 'rgba(240,120,50,0.3)', partC: '#f29a4a', fx: false });
        } });
    }
    sfx('swingHeavy');
  },
  firebolt(p, aim, r) {
    const n = r >= 5 ? [-0.2, 0, 0.2] : [0];
    for (const off of n) {
      const [d, crit] = sdmg(p, 150 + 18 * r, true);
      const dd = d * p.stats.elemMult * (off ? 0.7 : 1);
      spawnProj({ x: p.x + Math.cos(aim.ang) * 0.5, y: p.y + Math.sin(aim.ang) * 0.5, ang: aim.ang + off, spd: 15, team: 0, src: p, dmg: dd, crit, elem: 'fire', kind: 'fire', life: 0.75, skill: true, scale: 1.2, kb: 3, status: ['burn', 4, dd * 0.2], aoe: { r: r >= 3 ? 2.2 : 1.6, dmg: dd * 0.6 } });
    }
    sfx('fire');
  },
  frostnova(p, aim, r) {
    const [d, crit] = sdmg(p, 110 + 15 * r, true);
    spawnZone({ shape: 'circle', x: p.x, y: p.y, r: 3.4, delay: 0.1, dmg: d * p.stats.elemMult, crit, elem: 'frost', team: 0, src: p, status: ['freeze', 1.6, 0], kb: 2, skill: true, fx: false,
      onTrigger: (z) => {
        addFx({ kind: 'ring', x: z.x, y: z.y, r0: 0.4, r: 3.5, col: '#c2e6f5', life: 0.4, lw: 3, fill: true, light: 5, lightCol: '#86c9ea' });
        for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU; part(z.x + Math.cos(a) * 0.5, z.y + Math.sin(a) * 0.5, 4, Math.cos(a) * 9, Math.sin(a) * 9, rand(10, 40), 0.45, chance(0.5) ? '#c2e6f5' : '#ffffff', 2, 60); }
        sfx('frost'); sfx('shatter', { vol: 0.5 }); shake(3);
        if (r >= 5) spawnZone({ shape: 'circle', x: z.x, y: z.y, r: 3.2, dmg: 0, team: 0, src: p, dur: 5, tick: 0.6, tickDmg: d * 0.12, elem: 'frost', tickStatus: ['chill', 2, 0], gcol: 'rgba(134,201,234,0.22)', gedge: 'rgba(194,230,245,0.5)', partC: '#c2e6f5', fx: false });
      } });
  },
  chainspark(p, aim, r) {
    let t = aim.target;
    if (!t) { let bd = 3; for (const e of foesOf(0)) { const dd = dist(aim.tx, aim.ty, e.x, e.y); if (dd < bd && dist(p.x, p.y, e.x, e.y) < 9.5) { bd = dd; t = e; } } }
    const [d, crit] = sdmg(p, 105 + 15 * r, true);
    const dd = d * p.stats.elemMult;
    if (!t || dist(p.x, p.y, t.x, t.y) > 10) { // fizzle into the air
      addFx({ kind: 'bolt', x: p.x, y: p.y, x2: p.x + Math.cos(aim.ang) * 5, y2: p.y + Math.sin(aim.ang) * 5, life: 0.18, light: 2, lightCol: '#f8e08a' }); sfx('spark'); return;
    }
    addFx({ kind: 'bolt', x: p.x, y: p.y, x2: t.x, y2: t.y, life: 0.2, lw: 2, light: 3, lightCol: '#f8e08a' });
    damage(t, dd, { src: p, elem: 'storm', crit, status: ['shock', 4, 0], skill: true, kb: 1 });
    const jumps = 2 + (r >> 1) + (r >= 3 ? 2 : 0);
    chainFrom(p, t, dd * 0.85, jumps, 'storm');
    if (r >= 5) chainFrom(p, t, dd * 0.5, Math.ceil(jumps / 2), 'storm');
    sfx('spark'); sfx('thunder', { vol: 0.35 });
  },
  meteor(p, aim, r) {
    let tx = aim.tx, ty = aim.ty;
    const d0 = dist(p.x, p.y, tx, ty);
    if (d0 > 9.5) { tx = p.x + ((tx - p.x) / d0) * 9.5; ty = p.y + ((ty - p.y) / d0) * 9.5; }
    const [d, crit] = sdmg(p, 400 + 50 * r, true);
    const dd = d * p.stats.elemMult;
    addFx({ kind: 'meteor', x: tx, y: ty, life: 0.9, bias: 3 });
    spawnZone({ shape: 'circle', x: tx, y: ty, r: 2.8, delay: 0.9, dmg: dd, crit, elem: 'fire', team: 0, src: p, status: ['burn', 4, dd * 0.12], kb: 6, heavy: true, skill: true, boom: true, breakGuard: true,
      onTrigger: (z) => {
        shake(9); G.hitstop = Math.max(G.hitstop, 0.06);
        if (r >= 3) spawnZone({ shape: 'circle', x: z.x, y: z.y, r: 2.6, dmg: 0, team: 0, src: p, dur: 4, tick: 0.5, tickDmg: dd * 0.07, elem: 'fire', gcol: 'rgba(240,120,50,0.3)', partC: '#f29a4a', fx: false });
        if (r >= 5) for (let i = 0; i < 3; i++) { const a = rand(TAU), rr = rand(1.5, 3.5); addFx({ kind: 'meteor', x: z.x + Math.cos(a) * rr, y: z.y + Math.sin(a) * rr, life: 0.35 + i * 0.3, bias: 3 }); spawnZone({ shape: 'circle', x: z.x + Math.cos(a) * rr, y: z.y + Math.sin(a) * rr, r: 1.7, delay: 0.35 + i * 0.3, dmg: dd * 0.35, elem: 'fire', team: 0, src: p, boom: true, skill: true }); }
      } });
    sfx('magic'); sfx('fire', { pitch: 0.6 });
  },
  volley(p, aim, r) {
    const n = r >= 3 ? 7 : 5;
    for (let i = 0; i < n; i++) {
      const off = (i - (n - 1) / 2) * 0.13;
      const [d, crit] = sdmg(p, 80 + 10 * r);
      spawnProj({ x: p.x + Math.cos(aim.ang) * 0.4, y: p.y + Math.sin(aim.ang) * 0.4, ang: aim.ang + off, spd: 19, team: 0, src: p, dmg: d, crit, kind: 'arrow', life: 0.5, pierce: 2, kb: 2.5, skill: true, status: r >= 5 ? ['poison', 4, d * 0.25] : null, elem: 'phys' });
    }
    sfx('bow'); sfx('swing', { pitch: 1.5, vol: 0.5 });
  },
  shadowstep(p, aim, r) {
    const ox = p.x, oy = p.y, map = G.map;
    let tx, ty;
    const t = aim.target && dist(p.x, p.y, aim.target.x, aim.target.y) < 9 ? aim.target : null;
    if (t) { const a = Math.atan2(t.y - p.y, t.x - p.x); tx = t.x + Math.cos(a) * (t.r + 0.8); ty = t.y + Math.sin(a) * (t.r + 0.8); if (!map.free(tx, ty, 0.3)) { tx = t.x - Math.cos(a) * (t.r + 0.8); ty = t.y - Math.sin(a) * (t.r + 0.8); } }
    else { tx = p.x; ty = p.y; for (let d = 0.5; d <= 6; d += 0.5) { const nx = p.x + Math.cos(aim.ang) * d, ny = p.y + Math.sin(aim.ang) * d; if (map.blocksSight(Math.floor(nx), Math.floor(ny))) break; if (map.free(nx, ny, 0.3)) { tx = nx; ty = ny; } } }
    if (!map.free(tx, ty, 0.3)) [tx, ty] = map.nearestFree(tx, ty, 3);
    burst(ox, oy, 10, [ELEMENTS.gloam.col, '#3c2260'], 14, 3);
    p.x = tx; p.y = ty; p.iframes = Math.max(p.iframes, 0.3); p._dodgedFlash = 0;
    if (t) { p.facing = Math.atan2(t.y - p.y, t.x - p.x); p.updateDir(); p.target = t; }
    burst(tx, ty, 10, [ELEMENTS.gloam.col, '#ffffff'], 14, 3);
    p.critNext = G.time + 3; p.critNextBonus = 0.4 + 0.1 * r; p._stepT = G.time;
    if (r >= 3) spawnAlly({ kind: 'decoy', x: ox, y: oy, life: 2.6, hp: p.maxHp * 0.6, taunt: 6 });
    sfx('gloam', { pitch: 1.5, vol: 0.6 }); sfx('dodge');
  },
  snare(p, aim, r) {
    const pts = [];
    if (r >= 5) for (const off of [-0.5, 0, 0.5]) pts.push([p.x + Math.cos(aim.ang + off) * 2.6, p.y + Math.sin(aim.ang + off) * 2.6]);
    else { const d0 = Math.min(3, dist(p.x, p.y, aim.tx, aim.ty)); pts.push([p.x + Math.cos(aim.ang) * d0, p.y + Math.sin(aim.ang) * d0]); }
    for (let [x, y] of pts) {
      if (!G.map.free(x, y, 0.2)) { x = p.x; y = p.y; }
      const trap = spawnZone({ shape: 'circle', x, y, r: 0.85, dmg: 0, team: 0, src: p, dur: 30, tick: 0.12, gcol: 'rgba(168,116,74,0.5)', gedge: 'rgba(240,220,160,0.9)', fx: false, isTrap: true,
        onTick: () => {
          if (trap.sprung) return; trap.sprung = true; trap.dead = true;
          const [d, crit] = sdmg(p, 150 + 25 * r);
          spawnZone({ shape: 'circle', x, y, r: 2.1, dmg: d * (r >= 3 ? 1.3 : 1), crit, elem: r >= 3 ? 'fire' : 'phys', team: 0, src: p, status: ['root', 2.5, 0], kb: 0, skill: true, boom: r >= 3 });
          sfx('chest', { pitch: 1.6 });
        } });
    }
    const traps = G.zones.filter((z) => z.isTrap && !z.dead);
    const cap = r >= 5 ? 6 : 2;
    for (let i = 0; i < traps.length - cap; i++) traps[i].dead = true;
    sfx('equip');
  },
  bond(p, aim, r) {
    if (G.pet && !G.pet.dead) { G.pet.rage = 8; G.pet.rageMult = 1.5 + 0.1 * r; if (r >= 3) G.pet.hp = G.pet.maxHp; burst(G.pet.x, G.pet.y, 10, ['#e0524a', '#f8c96a'], 12, 3); }
    const n = r >= 5 ? 2 : 1;
    for (let i = 0; i < n; i++) spawnAlly({ kind: 'spirit', x: p.x + rand(-1, 1), y: p.y + rand(-1, 1), life: 10, dmgMult: 0.55 + 0.05 * r });
    sfx('summon'); sfx('tame', { vol: 0.5 });
    floater(p.x, p.y, 'BEAST BOND', '#6cc56a', { z: 30 });
  },
};
