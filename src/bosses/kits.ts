// The six boss kits: mob defs (melee the body telegraphs itself) + brains that add hazards, specials and the
// "thinking" answers (braziers, oil, barrels, bait-into-wall, look-away, parry).
import { G, angDiff, clamp } from '../core/game';
import { TEAM_GLOAM, TEAM_BEAST, TEAM_RIVAL, type Entity } from '../core/types';
import type { Ent } from '../sim/types';
import type { MobAttackDef, MobDef } from './deps';
import { registerMob, registerStatus, DEFS, staggerEnt, applyStatus, hasStatus, explode, spawnProjectile, mobAttack, mobReady, walkable, entityById, isLit, setLit } from './deps';
import { registerKit, hazard, special, gate, summon, liveAdds, braziers, bark, addTicker, now, pickTarget, KITS, type BossState, type Kit } from './core';

const atk = (a: Partial<MobAttackDef> & { id: string; damage: number }): MobAttackDef =>
  ({ telegraph: 0.7, active: 0.12, recovery: 0.7, shape: 'arc', range: 1.6, arc: 1.8, dtype: 'phys', poise: 20, knock: 4, cooldown: 2, weight: 5, ...a });
/** a posed channel with no hit of its own — the kit schedules hazards when it starts */
const cast = (id: string, anim: string, telegraph: number, recovery: number, cooldown: number): MobAttackDef =>
  ({ id, windupAnim: anim, anim, telegraph, active: 0.05, recovery, shape: 'shot', proj: '__none', range: 0, damage: 0, dtype: 'phys', poise: 0, knock: 0, cooldown });
const use = (e: Ent, i: number, angle?: number): boolean => mobReady(e, i) && mobAttack(e, i, angle);
function boss(kit: Kit, d: Omit<MobDef, 'id' | 'name' | 'brain'>): void {
  const def = registerMob({ ...d, id: 'boss_' + kit.id, name: kit.name, brain: 'boss_' + kit.id, sight: 14, flags: { boss: true, ...(d.flags || {}) } });
  registerKit(kit, def);
}
/** close to `want` tiles while circling */
function approach(e: Ent, b: BossState, t: Ent, dist: number, want: number, strafe: number): void {
  const m = e.mob!, ux = (t.x - e.x) / dist, uy = (t.y - e.y) / dist;
  if (!b.v.sign || G.rng.chance(0.03)) b.v.sign = G.rng.chance(0.5) ? 1 : -1;
  const err = clamp((dist - want) / 1.5, -1, 1), s = b.v.sign * strafe;
  m.moveX = ux * err - uy * s; m.moveY = uy * err + ux * s;
}
function snuffLine(e: Ent, p: Ent, t: number, dmg: number): void {
  const dx = p.x - e.x, dy = p.y - e.y;
  hazard({ shape: 'line', x: e.x, y: e.y, angle: Math.atan2(dy, dx), len: Math.hypot(dx, dy), width: 0.9, t, dmg, src: e, color: 0x8a6ad8, fire: () => { if (isLit(p)) setLit(p, false, null); } });
}
const farthestLit = (e: Ent, tags: string[]): Ent | null => {
  let best: Ent | null = null, bd = -1;
  for (const p of braziers(tags)) { if (!isLit(p)) continue; const d = Math.hypot(p.x - e.x, p.y - e.y); if (d > bd) { bd = d; best = p; } }
  return best;
};

// ------------------------------------------------------------------ oil pools (Hollow Maw spit, Brannoch's pot)
interface Pool { x: number; y: number; r: number; life: number; show: number }
const POOLS: Pool[] = []; const PB: Entity[] = []; let poolT = 0;
export function addPool(x: number, y: number, r = 1.5, life = 14): void {
  if (POOLS.length >= 6) POOLS.shift();
  POOLS.push({ x, y, r, life, show: 0 }); G.audio.play('splash', { x, y });
}
addTicker((dt) => {
  if (!POOLS.length) return;
  poolT -= dt; if (poolT > 0) return; poolT = 0.1;
  for (let i = POOLS.length - 1; i >= 0; i--) {
    const p = POOLS[i]; p.life -= 0.1; p.show -= 0.1;
    if (p.life <= 0) { POOLS.splice(i, 1); continue; }
    if (p.show <= 0) { p.show = 1; G.fx.telegraph('circle', p.x, p.y, { r: p.r, color: 0x2a2418 }, 1); G.fx.burst('bubble', p.x, p.y, 0.1, 2, { speed: 0.4, up: 0.6, color: 0x4a4030 }); }
    const n = G.sim.query(p.x, p.y, p.r, PB); let lit = false;
    for (let k = 0; k < n; k++) {
      const o = PB[k] as Ent;
      if (o.proj) { if (o.proj.dtype === 'fire') { lit = true; o.remove = true; } }
      else if (o.kind === 'fxobj' && o.def === 'fire') lit = true;
      else if ((o.player || o.mob) && o.statuses) { if (hasStatus(o, 'burning')) lit = true; else applyStatus(o, 'oiled', 2.5); }
    }
    if (lit) { POOLS.splice(i, 1); explode(p.x, p.y, p.r + 0.8, 24, 'fire', null, 0); }
  }
}, () => { POOLS.length = 0; });

// ------------------------------------------------------------------ duelists read your swings (Brannoch, Maren)
function duelReact(e: Ent, b: BossState, chance: number, canParry: boolean): void {
  const m = e.mob!, v = b.v, t = entityById(m.targetId), tc = t ? t.ctl : undefined;
  if (!t || !tc || tc.state !== 'attack') { v.seen = 0; return; }
  if (!v.seen) { v.seen = 1; v.rollAt = G.rng.chance(chance) ? now() + 0.23 : -1; return; }       // ~230 ms to read it
  if (v.rollAt <= 0 || now() < v.rollAt || m.atk || b.sp || e.stagger > 0) return;
  v.rollAt = -1;
  const dx = t.x - e.x, dy = t.y - e.y, d = Math.hypot(dx, dy) || 1;
  if (d > 3.2) return;
  if (canParry && tc.combo >= 2 && G.rng.chance(0.6)) {
    // greedy third hit: turned aside, then a (telegraphed) riposte
    G.audio.play('block', { x: e.x, y: e.y }); G.fx.burst('spark', e.x + dx / d * 0.5, e.y + dy / d * 0.5, 0.9, 8, { speed: 3 });
    special(e, b, { kind: 'parry', dur: 0.45, anim: 'parry', iframes: true, end: (e2) => { const m2 = e2.mob!; m2.cd[0] = 0; m2.gcd = 0; mobAttack(e2, 0); } });
    return;
  }
  let s = G.rng.chance(0.5) ? 1 : -1;
  if (!walkable(e.x - dy / d * s * 2, e.y + dx / d * s * 2, e.radius)) s = -s;
  G.audio.play('dodge', { x: e.x, y: e.y });
  special(e, b, { kind: 'roll', dur: 0.34, anim: 'roll', iframes: true, vx: -dy / d * s * 7.5, vy: dx / d * s * 7.5 });
}

// =================================================================== THE CHOIRMASTER
const CH_B = ['crypt_brazier_1', 'crypt_brazier_2', 'crypt_brazier_3', 'crypt_brazier_4'];     // the four on the crypt rim (chapel_brazier_* are the transept's)
function tollRings(e: Ent, b: BossState): void {
  // alternate bands are safe; in phase 2 the gaps burn a beat later
  for (let k = 0; k < 3; k++) hazard({ shape: 'ring', x: e.x, y: e.y, r2: 1.4 + k * 3.2, r: 3.0 + k * 3.2, t: 1.0, dmg: 14, src: e, color: 0xb48cff });
  if (b.phase === 2) for (let k = 0; k < 3; k++) hazard({ shape: 'ring', x: e.x, y: e.y, r2: 3.0 + k * 3.2, r: 4.6 + k * 3.2, wait: 1.0, t: 0.9, dmg: 14, src: e, color: 0xb48cff });
}
boss({
  id: 'choirmaster', name: 'The Choirmaster', epithet: 'Vespers, without end', p2: 0.4, phaseAnim: 'cast', braziers: CH_B, wake: 9,
  // phase 2: one burning brazier anywhere in the crypt strips the shroud
  shrouded: (_e, b, lit) => b.phase === 2 && lit.length === 0,
  shroudHint: 'Shrouded in Gloam: light a brazier',
  think(e, b, t, dist) {
    approach(e, b, t, dist, 2.0, 0.2);
    if (b.shroud) {
      // wrapped in the dark he only drifts after you: the run to a brazier is yours to make
      const m = e.mob!; m.moveX *= 0.45; m.moveY *= 0.45;
      if (dist < 2.6) use(e, 0);
      return;
    }
    const far = b.phase === 2 && now() > (b.v.snuffOk || 0) && mobReady(e, 3) ? farthestLit(e, CH_B) : null;
    if (far && use(e, 3, Math.atan2(far.y - e.y, far.x - e.x))) {
      snuffLine(e, far, 1.2, 14); b.v.snuffOk = now() + 18;
      if (!b.v.snuffSaid) { b.v.snuffSaid = 1; bark('He reaches for the flame to snuff it. When the dark closes round him, light another brazier.'); }
    }
    else if (dist < 11 && use(e, 2)) tollRings(e, b);
    else if (dist < 2.3 && use(e, 1)) return;
    else if (dist < 2.9) use(e, 0);
  },
  onPhase(e, b) {
    // the crypt answers the first time: the nearest brazier catches, and shows what the shroud fears
    let best: Ent | null = null, bd = 1e9;
    for (const p of braziers(CH_B)) { const d = Math.hypot(p.x - e.x, p.y - e.y); if (!isLit(p) && d < bd) { bd = d; best = p; } }
    if (best && !braziers(CH_B).some(isLit)) { setLit(best, true, null); G.fx.burst('light', best.x, best.y, 1, 18, { speed: 3, up: 2 }); bark('A brazier catches by itself and the Choirmaster flinches. While one burns, he can be hurt.'); }
    b.v.snuffOk = now() + 12;
  },
  tick(e, b) {
    // a freshly lit brazier is safe for a while: time to make the light count
    if (b.phase === 2) { if (b.shroud) b.v.wasSh = 1; else if (b.v.wasSh) { b.v.wasSh = 0; b.v.snuffOk = Math.max(b.v.snuffOk || 0, now() + 14); staggerEnt(e, 1.4, null); } }
    if (gate(e, b, 0.66, 1) || gate(e, b, 0.33, 2)) { summon(e, b, 'mourner', 2, 4); G.audio.play('wail', { x: e.x, y: e.y }); }
  },
}, {
  hp: 1550, speed: 2.3, radius: 0.6, height: 2, poise: 60, staggerTime: 1.6, team: TEAM_GLOAM, sprite: 'choirmaster', mass: 6, turn: 5,
  weak: { light: 1.4 }, flags: { noKnock: true }, drops: { wax: [60, 80] }, dieSfx: 'boss_roar',
  attacks: [
    atk({ id: 'censer', damage: 18, dtype: 'gloam', range: 2.7, arc: 2.6, telegraph: 0.8, recovery: 0.8, cooldown: 2.2, sfx: 'chain' }),
    atk({ id: 'slam', anim: 'slam', shape: 'circle', range: 2.5, damage: 26, dtype: 'gloam', telegraph: 1.0, recovery: 1.4, cooldown: 6, heavy: true, poise: 40, knock: 6, sfx: 'bell' }),
    cast('toll', 'toll', 0.9, 0.9, 7), cast('snuff', 'cast', 1.2, 0.8, 6),
  ],
});

// =================================================================== THE GLIMMERHART
registerStatus({ id: 'dazzled', name: 'Dazzled', icon: 'icon/st_shocked', good: false, dur: 1.5, speedMul: 0.55, tint: 0xfff6d8 });
boss({
  id: 'glimmerhart', name: 'The Glimmerhart', epithet: 'The light the valley kept', p2: 0.5, phaseAnim: 'stagger', wake: 7,
  // it never fights a Wick whose lantern is shuttered and who has not struck it
  canTarget: (_e, b, p) => !!p.player!.lanternOn || !!b.struck[p.id],
  think(e, b, t, dist) {
    approach(e, b, t, dist, 3.4, 0.55);
    const m = e.mob!;
    if (dist > 3.2 && dist < 9 && use(e, 1)) {
      if (b.phase === 2) for (const off of [-1.3, 1.3]) {     // afterimages: pale lines that never land — the real one is under the hart
        const a = Math.atan2(e.y - t.y, e.x - t.x) + off;
        G.fx.telegraph('line', t.x + Math.cos(a) * dist, t.y + Math.sin(a) * dist, { len: 8.5, width: 1.2, angle: a + Math.PI, color: 0x9fd8ff }, 0.9);
      }
    } else if (dist < 6 && use(e, 2)) {
      const a = m.atkAngle;
      hazard({ shape: 'cone', x: e.x, y: e.y, r: 6.5, angle: a, arc: 1.7, t: 1.0, dmg: 14, dtype: 'light', src: e, color: 0xfff2c0, knock: 1, status: { id: 'dazzled', dur: 1.5 },
        // look away, or shutter the lantern, and the flare washes past
        filter: p => !!p.player!.lanternOn && Math.abs(angDiff(p.facing, Math.atan2(e.y - p.y, e.x - p.x))) < 1.3,
        fire: (_h, hits) => { G.fx.burst('light', e.x, e.y, 1.4, 20, { speed: 5 }); G.audio.play('shine', { x: e.x, y: e.y }); if (hits) G.fx.screenFlash(0xffffff, 0.7, 0.7); } });
    } else if (dist < 2.3) use(e, 0);
  },
  onAttackEnd(e, b, a) {
    if (a.id === 'gore' && G.rng.chance(b.phase === 2 ? 0.85 : 0.7)) {
      // it never stands and trades: a bound away, then the charge. Sidestep it and the recovery is yours.
      const t = entityById(e.mob!.targetId); if (!t) return;
      const dx = e.x - t.x, dy = e.y - t.y, d = Math.hypot(dx, dy) || 1;
      special(e, b, { kind: 'bound', dur: 0.42, anim: 'charge', vx: dx / d * 9.5, vy: dy / d * 9.5, end: (e2) => { const m2 = e2.mob!; m2.cd[1] = 0; m2.gcd = 0.1; } });
      return;
    }
    if (a.id !== 'charge') return;
    const c = Math.cos(e.facing), s = Math.sin(e.facing);
    if (!walkable(e.x + c * 0.9, e.y + s * 0.9, e.radius)) {      // baited into a tree / rock
      staggerEnt(e, 2.6, null); G.fx.shake(0.5, c, s); G.fx.burst('leaf', e.x + c, e.y + s, 1, 14, { speed: 3, up: 2 }); G.audio.play('hit_wood', { x: e.x, y: e.y, pitch: 0.7 });
    }
  },
  onPhase(e, b) {
    const m = e.mob!, dx = m.homeX - e.x, dy = m.homeY - e.y;
    special(e, b, { kind: 'bound', dur: 0.8, anim: 'charge', iframes: true, vx: dx / 0.8, vy: dy / 0.8, end: (e2, b2) => { G.audio.play('howl', { x: e2.x, y: e2.y }); summon(e2, b2, 'thornwolf', 2, 4); } });
  },
}, {
  hp: 1500, speed: 4.6, radius: 0.55, height: 1.7, poise: 50, staggerTime: 1.4, team: TEAM_BEAST, sprite: 'glimmerhart', mass: 4, accel: 30,
  drops: { wax: [50, 70] }, dieSfx: 'die_beast', light: { radius: 5, color: 0xcfe8ff, intensity: 0.8, flicker: 0.1, z: 1.4 },
  attacks: [
    atk({ id: 'gore', damage: 30, range: 1.9, arc: 1.9, telegraph: 0.6, lunge: 0.8, recovery: 0.7, cooldown: 1.8, sfx: 'swing_heavy' }),
    atk({ id: 'charge', windupAnim: 'windup', anim: 'charge', shape: 'line', range: 1.5, width: 0.6, lunge: 7, telegraph: 0.9, active: 0.45, recovery: 1.3, damage: 60, heavy: true, poise: 36, knock: 7, cooldown: 2.8, lockAt: 0.3, sfx: 'growl' }),
    cast('flare', 'flare', 1.0, 0.9, 8),
  ],
});
export function hartCalm(e?: Entity): boolean {
  const h = (e || G.bosses.entity('glimmerhart')) as Ent | null;
  return !!h && !!h.boss && !h.dead && !pickTarget(h, h.boss, KITS.glimmerhart);
}

// =================================================================== BRANNOCH VANE (the duel)
boss({
  id: 'brannoch', name: 'Brannoch Vane', epithet: 'Somebody has to be the hunter', p2: 0.5, phaseAnim: 'whistle', yieldAt: 0.05, yieldAnim: 'yield', wake: 7,
  think(e, b, t, dist) {
    approach(e, b, t, dist, b.phase === 2 ? 2.2 : 2.9, 0.6);
    if (dist > 5 && dist < 12 && G.sim.los(e.x, e.y, t.x, t.y) && use(e, 2, Math.atan2(t.y + t.vy * 0.2 - e.y, t.x + t.vx * 0.2 - e.x))) return;
    if (dist > 2 && dist < 7.5 && use(e, 3)) {
      const px = t.x, py = t.y, mul = b.dmgMul;
      hazard({ shape: 'circle', x: px, y: py, r: 1.7, t: 0.9, dmg: 0, src: e, color: 0x6a5a30, fire: () => addPool(px, py, 1.7, 5) });
      // ...then the lit arrow. Stand him in it instead of you.
      hazard({ shape: 'circle', x: px, y: py, r: 2.2, wait: 1.0, t: 1.0, dmg: 0, src: e, heavy: true, fire: () => { for (let i = POOLS.length - 1; i >= 0; i--) if (POOLS[i].x === px && POOLS[i].y === py) POOLS.splice(i, 1); explode(px, py, 2.2, 20 * mul, 'fire', null, 0); } });
    } else if (dist > 2.2 && dist < 4.4 && use(e, 1)) return;
    else if (dist < 2.1) use(e, 0);
  },
  tick(e, b) { duelReact(e, b, 0.55, true); },
  onHit(e, b, info) {
    if (info.type === 'fire' && now() > (b.v.fireCd || 0)) { b.v.fireCd = now() + 8; staggerEnt(e, 2.2, null); }     // set alight: an opening
  },
  onPhase(e, b) { G.audio.play('whistle', { x: e.x, y: e.y }); summon(e, b, 'thornwolf', 2, 4, TEAM_RIVAL, 'hound'); },
}, {
  hp: 1200, speed: 4.2, radius: 0.34, height: 1.5, poise: 40, staggerTime: 1.2, team: TEAM_RIVAL, sprite: 'brannoch', mass: 1.5, accel: 34,
  flags: { immortal: true }, drops: { wax: [40, 55] },
  attacks: [
    atk({ id: 'slash', damage: 16, range: 1.7, arc: 2.0, telegraph: 0.5, lunge: 0.6, recovery: 0.55, cooldown: 1.3, sfx: 'swing_light' }),
    atk({ id: 'lunge', windupAnim: 'windup_lunge', anim: 'lunge', shape: 'line', range: 1.4, width: 0.4, lunge: 3.4, telegraph: 0.75, active: 0.2, recovery: 1.2, damage: 24, heavy: true, poise: 30, knock: 5, cooldown: 4, sfx: 'swing_heavy' }),
    atk({ id: 'bow', shape: 'shot', proj: 'arrow', range: 12, telegraph: 0.8, active: 0.05, recovery: 0.6, damage: 15, cooldown: 3.5, lockAt: 0.6, sfx: 'bow_release' }),
    cast('oil', 'attack', 0.9, 0.7, 12),
  ],
});

// =================================================================== THE HOLLOW MAW
function burrow(e: Ent, b: BossState, n: number): void {
  G.audio.play('burrow', { x: e.x, y: e.y });
  special(e, b, { kind: 'burrow', dur: 0.5, anim: 'burrow', end: (e1, b1) => {
    const t = pickTarget(e1, b1, KITS.hollow_maw);
    const tx = t ? t.x : e1.x, ty = t ? t.y : e1.y;          // where you WERE: keep moving
    e1.hidden = true;
    hazard({ shape: 'circle', x: tx, y: ty, r: 1.9, t: 1.15, dmg: 14, dtype: 'phys', src: e1, heavy: true, knock: 6 });
    special(e1, b1, { kind: 'under', dur: 1.0, anim: 'burrow', iframes: true, end: (e2, b2) => {
      if (walkable(tx, ty, 0.4)) { e2.x = tx; e2.y = ty; }
      e2.hidden = false; G.audio.play('erupt', { x: e2.x, y: e2.y }); G.fx.shake(0.5); G.fx.burst('dust', e2.x, e2.y, 0.4, 22, { speed: 4, up: 3 });
      special(e2, b2, { kind: 'erupt', dur: 0.5, anim: 'erupt', end: (e3, b3) => {
        if (n > 1) burrow(e3, b3, n - 1);
        else { e3.mob!.gcd = 1.5; b3.v.burrow = now() + 8; b3.v.far = 0; }        // surfaced and winded: punish
      } });
    } });
  } });
}
boss({
  id: 'hollow_maw', name: 'The Hollow Maw', epithet: 'What the quarry dug up', p2: 0.5, phaseAnim: 'erupt', wake: 9,
  onStart(_e, b) { b.v.burrow = now() + 5; },
  think(e, b, t, dist, dt) {
    b.v.far = dist > 3.2 ? (b.v.far || 0) + dt : 0;
    if (now() > (b.v.burrow || 0) && (b.v.far > 1.2 || now() > b.v.burrow + 6)) { burrow(e, b, b.phase === 2 ? 2 : 1); return; }
    if (b.phase === 2 && use(e, 2)) {
      // cave-in: one stone for each of you, the rest at random
      for (let i = 0; i < G.players.length + 3; i++) {
        const p = G.players[i % G.players.length], on = i < G.players.length;
        hazard({ shape: 'circle', x: p.x + (on ? 0 : G.rng.range(-4, 4)), y: p.y + (on ? 0 : G.rng.range(-4, 4)), r: 1.4, wait: i * 0.15, t: 1.25, dmg: 10, dtype: 'phys', src: e, knock: 4, fire: h => G.fx.burst('dust', h.x, h.y, 0.3, 10, { speed: 3, up: 2 }) });
      }
    } else if (dist < 3.0 && use(e, 0)) return;
    else if (dist < 13 && use(e, 1)) {
      for (let i = 0; i < (b.phase === 2 ? 3 : 1); i++) {
        const gx = t.x + (i ? G.rng.range(-3, 3) : 0), gy = t.y + (i ? G.rng.range(-3, 3) : 0);
        hazard({ shape: 'circle', x: gx, y: gy, r: 1.5, wait: i * 0.25, t: 1.05, dmg: 8, src: e, color: 0x8a7a40, status: { id: 'oiled', dur: 6 }, fire: () => addPool(gx, gy) });
      }
    }
  },
  tick(e, b) {
    if (gate(e, b, 0.5, 1)) summon(e, b, 'husk', 2, 5);
    if (hasStatus(e, 'oiled') && e.tint === 0xffffff) e.tint = 0xa89878;
  },
  onHit(e, b, info) {
    // fire under it — lit oil, a barrel, a cinder bolt while it is slick — is the long opening
    if (info.type === 'fire' && (info.heavy || hasStatus(e, 'oiled')) && now() > (b.v.burnCd || 0)) {
      b.v.burnCd = now() + 7; staggerEnt(e, 3.5, null); G.fx.shake(0.5); G.audio.play('boss_roar', { x: e.x, y: e.y, pitch: 1.3 });
    }
  },
}, {
  hp: 1500, speed: 0, radius: 0.9, height: 2.2, poise: 80, staggerTime: 1.8, team: TEAM_GLOAM, sprite: 'hollow_maw', mass: 0, turn: 6,
  weak: { fire: 1.3, light: 1.2 }, flags: { noKnock: true }, drops: { wax: [70, 90] }, dieSfx: 'boss_roar',
  attacks: [
    atk({ id: 'bite', damage: 15, range: 2.7, arc: 1.7, telegraph: 0.75, recovery: 1.0, cooldown: 2.4, poise: 30, sfx: 'growl' }),
    cast('spit', 'spit', 1.0, 0.8, 6), cast('cavein', 'windup', 1.1, 1.2, 12),
  ],
});
// barrels in the Hollow (props tagged hollow_barrel_1..4): smash or burn one and it goes up
G.events.on('kill', ({ target }) => {
  if (target.tag && target.tag.indexOf('hollow_barrel') === 0) explode(target.x, target.y, 2.8, 34, 'fire', null, 0);
});

// =================================================================== KEEPER MAREN
const BE_B = ['beacon_brazier_1', 'beacon_brazier_2', 'beacon_brazier_3', 'beacon_brazier_4'];
boss({
  id: 'maren', name: 'Keeper Maren', epithet: 'Nineteen years, and one night', p2: 0.5, phaseAnim: 'cast', yieldAt: 0, yieldAnim: 'kneel', yieldFlag: 'kneel', braziers: BE_B, wake: 7,
  think(e, b, t, dist) {
    approach(e, b, t, dist, 2.0, 0.5);
    const m = e.mob!;
    if (b.phase === 2 && dist > 3 && now() > (b.v.blink || 0)) {
      // Wickstep: gone, then behind you — the thrust that follows is still telegraphed
      b.v.blink = now() + 9;
      G.audio.play('art_step', { x: e.x, y: e.y }); G.fx.burst('light', e.x, e.y, 1, 10, { speed: 2 });
      special(e, b, { kind: 'blink', dur: 0.3, anim: 'roll', iframes: true, end: (e2) => {
        const t2 = entityById(e2.mob!.targetId) || t, bx = t2.x - Math.cos(t2.facing) * 1.7, by = t2.y - Math.sin(t2.facing) * 1.7;
        if (walkable(bx, by, e2.radius)) { e2.x = bx; e2.y = by; }
        G.fx.burst('light', e2.x, e2.y, 1, 10, { speed: 2 });
        const m2 = e2.mob!; m2.cd[1] = 0; m2.gcd = 0; mobAttack(e2, 1, Math.atan2(t2.y - e2.y, t2.x - e2.x));
      } });
      return;
    }
    const far = b.phase === 2 && (b.v.snuffs || 0) < 2 && mobReady(e, 4) ? farthestLit(e, BE_B) : null;
    if (far && use(e, 4, Math.atan2(far.y - e.y, far.x - e.x))) { b.v.snuffs = (b.v.snuffs || 0) + 1; snuffLine(e, far, 1.0, 12); }
    else if (dist > 4.2 && dist < 11 && use(e, 3)) {
      // Cinder bolts in a fan — each can be parried back at her
      const n = b.phase === 2 ? 5 : 3, a0 = m.atkAngle, mul = b.dmgMul;
      for (let i = 0; i < n; i++) {
        const a = a0 + (i - (n - 1) / 2) * 0.3;
        hazard({ shape: 'line', x: e.x, y: e.y, angle: a, len: 9, width: 0.5, t: 0.8, dmg: 0, src: e, fire: () => { if (!e.dead && e.stagger <= 0) spawnProjectile('cinder_bolt', e, e.x + Math.cos(a) * 0.6, e.y + Math.sin(a) * 0.6, a, 14 * mul); } });
      }
    } else if (dist > 1.6 && dist < 4 && G.rng.chance(0.4) && use(e, 2)) {
      hazard({ shape: 'cone', x: e.x, y: e.y, r: 4.4, angle: m.atkAngle, arc: 1.9, t: 0.8, dmg: 14, dtype: 'light', src: e, color: 0xffd98a, knock: 5, fire: h => G.fx.burst('light', h.x, h.y, 1, 16, { speed: 5, dirX: Math.cos(h.angle!), dirY: Math.sin(h.angle!), spread: 1 }) });
    } else if (dist < 2.5 && use(e, 0)) b.v.combo = 0;
  },
  tick(e, b) { duelReact(e, b, 0.4, false); },
  onAttackEnd(e, b, a) {
    if (a.id !== 'sweep') return;
    // sweep, sweep, then the held thrust: the delayed third. Her recovery after it is yours.
    const m = e.mob!; b.v.combo = (b.v.combo || 0) + 1; m.gcd = 0;
    if (b.v.combo < 2) { m.cd[0] = 0; mobAttack(e, 0); } else { m.cd[1] = 0; mobAttack(e, 1); }
  },
}, {
  hp: 1600, speed: 4.4, radius: 0.34, height: 1.5, poise: 45, staggerTime: 1.2, team: TEAM_RIVAL, sprite: 'maren', mass: 1.5, accel: 34,
  flags: { immortal: true }, light: { radius: 4.5, color: 0xffc880, intensity: 0.9, flicker: 0.1, z: 1.2 },
  attacks: [
    atk({ id: 'sweep', damage: 15, range: 2.1, arc: 2.4, telegraph: 0.5, lunge: 0.4, recovery: 0.3, cooldown: 2.6, sfx: 'swing_pole' }),
    atk({ id: 'thrust', windupAnim: 'windup_thrust', anim: 'thrust', shape: 'line', range: 2.8, width: 0.35, lunge: 1.2, telegraph: 0.85, active: 0.14, recovery: 1.1, damage: 24, heavy: true, poise: 30, knock: 5, cooldown: 3, sfx: 'swing_pole' }),
    cast('flare', 'cast', 0.8, 0.7, 7), cast('bolts', 'cast', 0.8, 0.7, 6), cast('snuff', 'cast', 1.0, 0.7, 12),
  ],
});

// =================================================================== THE UNDERTOW
const flag = (k: string): boolean => { const v = G.flags[k]; return !!v && v !== '0'; };
boss({
  id: 'undertow', name: 'The Undertow', epithet: 'Everything the Beacon burned, come to ask why', p2: 0.35, phaseAnim: 'pull', music: 'finale', braziers: BE_B, wake: 10,
  // only fully hurtable while at least two of the four rim braziers burn
  shrouded: (_e, _b, lit) => lit.length < 2,
  shroudHint: 'Shrouded: light two rim braziers',
  onStart(_e, b) {
    b.v.pull = now() + 4; b.v.spawn = now() + 10; b.v.odile = now() + 12; b.v.marta = now() + 8;
    if (braziers(BE_B).filter(isLit).length < 2) bark('The dark drinks the lamp-room. Two rim braziers burning, and it can be hurt. More, and it has more to put out.');
  },
  think(e, b, t, dist) {
    const m = e.mob!;
    if (b.phase === 2 && now() > (b.v.pull || 0)) {
      // the Pull: dragged to the centre while the rings close from the rim. Run out between them, or ride it in and strike.
      b.v.pull = now() + 13; G.audio.play('wail', { x: e.x, y: e.y, pitch: 0.6 });
      for (let k = 0; k < 3; k++) hazard({ shape: 'ring', x: e.x, y: e.y, r: 9.5 - k * 2.6, r2: 8 - k * 2.6, wait: 0.3 + k * 0.75, t: 0.9, dmg: 24, src: e, color: 0x8a6ad8 });
      special(e, b, { kind: 'pull', dur: 2.9, anim: 'pull', step: (e2, _b2, _sp, dt) => {
        for (let i = 0; i < G.players.length; i++) {
          const p = G.players[i] as Ent, dx = e2.x - p.x, dy = e2.y - p.y, d = Math.hypot(dx, dy);
          if (d > 2.2 && d < 14 && !p.player!.downed) { p.kx += dx / d * 21 * dt; p.ky += dy / d * 21 * dt; }
        }
      }, end: (e2) => { e2.mob!.gcd = 1.8; } });
      return;
    }
    if (dist < 3.8 && use(e, 0)) return;
    if (mobReady(e, 1)) {
      // the Reach alternates: one for you, one for a flame (never the flame you only just lit)
      const odd = ((b.v.reachN || 0) & 1) === 1;
      const br = odd && now() > (b.v.snuffOk || 0) ? farthestLit(e, BE_B) : null, tx = br ? br.x : t.x, ty = br ? br.y : t.y;
      if (use(e, 1, Math.atan2(ty - e.y, tx - e.x))) {
        b.v.reachN = (b.v.reachN || 0) + 1;
        if (br) snuffLine(e, br, 1.3, 20);
        else hazard({ shape: 'line', x: e.x, y: e.y, angle: m.atkAngle, len: dist + 1.5, width: 1, t: 1.1, dmg: 20, src: e, color: 0x8a6ad8 });
        return;
      }
    }
    if (use(e, 2)) {
      for (let i = 0; i < G.players.length + 2; i++) {
        const p = G.players[i % G.players.length], on = i < G.players.length;
        hazard({ shape: 'circle', x: p.x + (on ? 0 : G.rng.range(-3.5, 3.5)), y: p.y + (on ? 0 : G.rng.range(-3.5, 3.5)), r: 1.6, wait: i * 0.15, t: 1.0, dmg: 20, src: e, color: 0x5a4c8a, status: { id: 'chilled', dur: 3 } });
      }
    }
  },
  onAttackEnd(e, _b, a) { if (a.id === 'reach' && G.flags.flame === 'ember') e.mob!.cd[1] = a.cooldown * 1.4; },     // the choir holds a note: the dark comes slower
  onPhase(e, b) {
    // the last third: it stops reaching and starts pulling
    b.v.pull = now() + 2.5; summon(e, b, 'dimling', 1, 6.5);
    bark('It has stopped reaching for the flames. Now it pulls. Run out between the closing rings, or ride it in and strike.');
  },
  tick(e, b) {
    const t = now(), v = b.v;
    if (t > (v.spawn || 0)) { v.spawn = t + 16; if (liveAdds(b) < 2) summon(e, b, 'dimling', b.phase === 2 ? 2 : 1, 6.5); }
    if (b.shroud) v.wasSh = 1; else if (v.wasSh) { v.wasSh = 0; v.snuffOk = t + 12; staggerEnt(e, 1.6, null); }      // the second flame lands like a blow
    // two thirds: the Tide. Rings roll out from the hearth (stand in a gap), then every flame but one gutters.
    if (!b.sp && !e.mob!.atk && e.stagger <= 0 && gate(e, b, 0.66, 1)) {
      G.audio.play('wail', { x: e.x, y: e.y, pitch: 0.75 }); G.fx.shake(0.5); G.fx.screenFlash(0x2a2148, 0.35, 0.8);
      bark('The Undertow draws itself up. The tide is coming over the rim.');
      for (let k = 0; k < 4; k++) hazard({ shape: 'ring', x: e.x, y: e.y, r2: 2.2 + k * 2.7, r: 3.9 + k * 2.7, wait: 0.5 + k * 0.5, t: 1.0, dmg: 16, src: e, color: 0x8a6ad8, heavy: k === 3 });
      special(e, b, { kind: 'tide', dur: 3.0, anim: 'pull', end: (e2, b2) => {
        const tg = pickTarget(e2, b2, KITS.undertow); let keep: Ent | null = null, kd = 1e9;
        const lit = braziers(BE_B).filter(isLit);
        for (const p of lit) { const d = tg ? Math.hypot(p.x - tg.x, p.y - tg.y) : 0; if (d < kd) { kd = d; keep = p; } }
        for (const p of lit) if (p !== keep) { setLit(p, false, null); G.fx.burst('gloam', p.x, p.y, 1, 14, { speed: 3, up: 2 }); }
        G.fx.shake(0.8); G.fx.screenFlash(0x2a2148, 0.5, 1.0); G.audio.play('boss_roar', { x: e2.x, y: e2.y, pitch: 0.7 });
        if (lit.length > 1) bark('The flames gutter. One still burns: light another.');
        summon(e2, b2, 'dimling', 2, 6.5); b2.v.snuffOk = now() + 16; e2.mob!.gcd = 1.5;
      } });
    }
    if (b.warden) return;
    if (flag('ally_odile') && t > (v.odile || 0)) {
      v.odile = t + 20;
      const out = braziers(BE_B).find(p => !isLit(p));
      if (out) { setLit(out, true, null); bark("Odile: Left brazier's lit! I can do this room blind, remember!"); }
    }
    if (flag('ally_marta') && t > (v.marta || 0) && !b.sp) {
      v.marta = t + 8;
      G.fx.burst('spark', e.x, e.y, 1.6, 14, { speed: 6, dirX: 1, dirY: -1, spread: 0.5, color: 0xffe2a6 }); G.audio.play('arrow_hit', { x: e.x, y: e.y, pitch: 0.7 });
      G.sim.damage(e, { amount: 14, type: 'true', src: null, x: e.x, y: e.y, dirX: 0, dirY: 0, silent: true, ranged: true });
      if (!v.martaSaid) { v.martaSaid = 1; bark('Marta: Gertrude says GOOD EVENING!'); }
    }
    if (flag('ally_hart') && !v.hart && e.hp <= e.maxHp * 0.5 && !b.sp && e.hp > 0) {
      v.hart = 1; G.fx.screenFlash(0xffffff, 0.8, 1.2); G.audio.play('shine', { x: e.x, y: e.y });
      staggerEnt(e, 6, null); bark('White light through the lamp-room glass. Far below, the hart has lifted its head.');
    }
  },
}, {
  hp: 1500, speed: 0, radius: 1.1, height: 2.6, poise: 100, staggerTime: 2.0, team: TEAM_GLOAM, sprite: 'undertow', mass: 0, turn: 5,
  weak: { light: 1.4 }, flags: { noKnock: true }, drops: { wax: [100, 120] }, dieSfx: 'boss_roar',
  attacks: [
    atk({ id: 'sweep', damage: 36, dtype: 'gloam', range: 3.6, arc: 2.8, telegraph: 0.9, recovery: 1.0, cooldown: 2.6, poise: 30, knock: 6, sfx: 'swing_heavy' }),
    cast('reach', 'reach', 1.1, 0.9, 13), cast('pools', 'cast', 1.0, 0.8, 8.5),
  ],
});

// the vale places these two by their bare ids
DEFS.mobs.glimmerhart = DEFS.mobs.boss_glimmerhart; DEFS.mobs.hollow_maw = DEFS.mobs.boss_hollow_maw;
