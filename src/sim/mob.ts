// =====================================================================================
// MOBS — generic body + pluggable brains.
//
// HOW TO WRITE A BRAIN (wave-2 AI engineer: this is your interface)
//   import { registerBrain, mobAttack, mobReady, mobTarget, type Brain } from '../sim/mob';
//   registerBrain('stalker', {
//     init(e) { e.mob!.mem.phase = 0; },              // once, at spawn. `mem` = numbers only (serialisable scratchpad)
//     think(e, dt) { ... },                            // ~8 Hz, staggered by entity id; also right after an attack ends / stagger wears off
//     steer(e, dt) { ... },                            // OPTIONAL, every step (120 Hz) — keep it trivial, no allocation
//     onHit(e, info) {}, onAttackEnd(e, atk, hit) {}, onStagger(e) {}, onDeath(e) {},   // all optional
//   });
// A brain never moves the entity itself. It WRITES INTENT on `e.mob`:
//   m.moveX, m.moveY   desired velocity as a fraction of MobDef.speed (0..1 normal, up to 1.6 for bursts)
//   m.face             desired facing in world radians, or NaN to face the direction of travel
//   m.targetId         entity id it is fighting (0 = none) — also read by backstab logic ("engaged elsewhere")
//   m.engaging         true while committing to an attack (cheap attack budget: see engagedCount())
//   m.mem              brain-private numbers
// and calls `mobAttack(e, i)` to start MobDef.attacks[i]. The body then owns the mob until the attack ends:
//   windup (telegraph seconds: pose + 'telegraph' sfx; direction tracks the target until lockAt, then the ground decal appears)
//   → active (hit shapes vs hurt circles, per-swing hit list, lunge) → recovery → cooldown → brain.onAttackEnd → think().
// The body also handles: acceleration toward the intent, tile + body collision, knockback, hit-stop (`e.freeze`), poise →
// stagger (`e.stagger` seconds; brains do not run while staggered), statuses, death, drops.
// Useful reads: e.stagger, e.hp/maxHp, m.fear (>0 = should flee light), m.alert, m.homeX/Y, G.area.lit[cell] (lamp-lit cells),
// G.area.fog[cell], G.players[i].player.lanternOn, G.sim.query / los / walkable.
// MobDef (src/sim/defs.ts) is plain data: registerMob({ id, hp, speed, attacks: [...], brain: 'stalker', ... }).
// =====================================================================================
import type { FxX } from '../render/fx';
import { G, angDiff, clamp } from '../core/game';
import { SIM_DT, TEAM_GLOAM, TEAM_BEAST, type DamageInfo, type Entity } from '../core/types';
import type { Ent, MobState } from './types';
import { mobDef, type MobAttackDef, type MobDef } from './defs';
import { S } from './state';
import { makeEntity, addEntity, entityById, query, los, walkable, tileAt, setAnim, tickAnim, phaseFrame } from './world';
import { applyDamage, canHit, shapeHit, spawnProjectile, hostile } from './combat';
import { spawnWax, spawnPickup } from './party';

export interface Brain {
  init?(e: Ent): void;
  think(e: Ent, dt: number): void;
  steer?(e: Ent, dt: number): void;
  onHit?(e: Ent, info: DamageInfo): void;
  onAttackEnd?(e: Ent, atk: MobAttackDef, hit: boolean): void;
  onStagger?(e: Ent): void;
  onDeath?(e: Ent): void;
  /** OPTIONAL (src/ai): override the idle/run anim while not attacking or staggered ('' = default) */
  anim?(e: Ent, moving: boolean): string;
}
const BRAINS: Record<string, Brain> = {};
export function registerBrain(id: string, b: Brain): void { BRAINS[id] = b; }
export function brain(id: string): Brain | undefined { return BRAINS[id]; }

const THINK_DT = 0.125;
const INFO: DamageInfo = { amount: 0, type: 'phys', src: null, x: 0, y: 0, dirX: 0, dirY: 0 };

// ------------------------------------------------------------------ spawning
export function spawnMob(defId: string, x: number, y: number, opts?: Record<string, unknown>): Ent | null {
  const d = mobDef(defId);
  if (!d) return null;
  const e = makeEntity('mob', defId, x, y);
  const fl = d.flags || {};
  e.team = d.team; e.radius = d.radius; e.height = d.height ?? 1; e.sprite = d.sprite;
  e.shadow = d.shadow ?? d.radius * 1.1; e.scale = d.scale ?? 1; e.tint = d.tint ?? 0xffffff;
  // co-op: more health, never more damage
  const hpScale = fl.dummy ? 1 : 1 + 0.5 * Math.max(0, G.players.length - 1);
  e.hp = e.maxHp = Math.round(d.hp * hpScale);
  e.poise = e.maxPoise = d.poise; e.mass = d.mass ?? 1; e.light = d.light || null;
  e.facing = typeof opts?.facing === 'number' ? opts.facing : G.rng.range(0, Math.PI * 2);
  const cd: number[] = [];
  for (let i = 0; i < d.attacks.length; i++) cd.push(0);
  const m: MobState = {
    def: d, brainId: d.brain, moveX: 0, moveY: 0, face: NaN,
    atk: null, atkI: 0, phase: 0, pt: 0, atkAngle: 0, locked: false, hitIds: [], hitN: 0, atkHit: false, fired: false,
    cd, gcd: 0, targetId: 0, alert: 0, fear: 0, engaging: false, homeX: x, homeY: y,
    thinkT: ((e.id * 37) % 16) / 128, deathT: 0, lastHitT: -99, mem: {}, zone: typeof opts?.zone === 'string' ? opts.zone : '',
  };
  e.mob = m;
  setAnim(e, 'idle'); e.animFrame = (e.id * 1.7) % 4;
  addEntity(e);
  const b = BRAINS[d.brain];
  if (b && b.init) b.init(e);
  G.events.emit('mobSpawn', { mob: e });
  return e;
}

// ------------------------------------------------------------------ helpers for brains
/** Attack i is off cooldown and the mob is free to start it. */
export function mobReady(e: Ent, i: number): boolean {
  const m = e.mob!;
  return !m.atk && e.stagger <= 0 && m.gcd <= 0 && i < m.cd.length && m.cd[i] <= 0;
}
/** Start a telegraphed attack. Returns false if busy / on cooldown. */
export function mobAttack(e: Ent, i: number, angle?: number): boolean {
  if (!mobReady(e, i)) return false;
  const m = e.mob!, atk = m.def.attacks[i];
  m.atk = atk; m.atkI = i; m.phase = 0; m.pt = 0; m.hitN = 0; m.atkHit = false; m.locked = false; m.fired = false;
  m.engaging = true;
  const t = entityById(m.targetId);
  m.atkAngle = angle !== undefined ? angle : t ? Math.atan2(t.y - e.y, t.x - e.x) : e.facing;
  setAnim(e, atk.windupAnim || 'windup'); e.animFrame = 0;
  G.audio.play('telegraph', { x: e.x, y: e.y, pitch: atk.heavy ? 0.7 : 1.15, vol: 0.7 });
  e.flash = Math.max(e.flash, 0.35);
  return true;
}
/** Current target entity (alive, not downed) or null. */
export function mobTarget(e: Ent): Ent | null {
  const t = entityById(e.mob!.targetId);
  if (!t || t.dead || (t.player && t.player.downed)) return null;
  return t;
}
/** How many mobs are currently committing to an attack on this target (cheap stand-in for the stage manager). */
export function engagedCount(targetId: number): number {
  const es = G.area.entities; let n = 0;
  for (let i = 0; i < es.length; i++) { const m = es[i].mob; if (m && m.engaging && m.targetId === targetId && !es[i].dead) n++; }
  return n;
}
/** Pick / keep a target: nearest hostile player in sight (shuttered lanterns are harder to see after dusk), or whoever hit us. */
export function acquireTarget(e: Ent): Ent | null {
  const m = e.mob!, d = m.def;
  const sight = d.sight ?? 8;
  let cur = mobTarget(e);
  if (cur) {
    const dist = Math.hypot(cur.x - e.x, cur.y - e.y);
    if (dist > sight * 1.7 && m.alert <= 0) { cur = null; m.targetId = 0; }
  } else m.targetId = 0;
  if (!cur) {
    let best = 1e9;
    const dark = G.env.tod > 0.8 || G.env.tod < 0.22;
    for (let i = 0; i < G.players.length; i++) {
      const p = G.players[i] as Ent;
      if (p.dead || p.remove || !p.player || p.player.downed || !hostile(e, p)) continue;
      const dist = Math.hypot(p.x - e.x, p.y - e.y);
      let range = sight;
      if (dark) range *= p.player.lanternOn ? 1.35 : 0.5;
      // things notice what is in front of them; a close ring catches the rest
      const front = Math.abs(angDiff(e.facing, Math.atan2(p.y - e.y, p.x - e.x))) < 1.1;
      if (!front && m.alert <= 0) range = Math.min(range, 2.6);
      if (dist > range || dist >= best) continue;
      if (!los(e.x, e.y, p.x, p.y)) continue;
      best = dist; cur = p;
    }
    if (cur) { m.targetId = cur.id; m.alert = 5; if (d.team === TEAM_BEAST) G.audio.play('growl', { x: e.x, y: e.y, vol: 0.6 }); }
  }
  if (cur && cur.ctl) cur.ctl.combatT = Math.min(cur.ctl.combatT, 1.2);
  return cur;
}

// ------------------------------------------------------------------ reactions (called by combat.ts)
export function mobOnHit(e: Ent, info: DamageInfo): void {
  const m = e.mob!;
  m.lastHitT = G.time.now;
  const src = info.src;
  if (src && src !== e && hostile(e, src) && (!m.targetId || G.rng.chance(0.35))) m.targetId = src.id;
  m.alert = 6;
  const b = BRAINS[m.brainId];
  if (b && b.onHit) b.onHit(e, info);
}
export function mobDie(e: Ent, by: Ent | null, info: DamageInfo): void {
  const m = e.mob!, d = m.def;
  e.dead = true; m.atk = null; m.engaging = false; m.deathT = 0;
  e.vx = e.vy = 0; e.light = null; e.outline = 0;
  setAnim(e, 'death'); e.animFrame = 0;
  G.audio.play(d.dieSfx || (d.team === TEAM_GLOAM ? 'die_gloam' : d.team === TEAM_BEAST ? 'die_beast' : 'die_folk'), { x: e.x, y: e.y });
  // the kill: the body is thrown along the blow, a bright pop, a spray downrange and a ring of debris
  const big = e.maxHp >= 60 || e.radius >= 0.5;
  const kdx = info.dirX, kdy = info.dirY, dirn = kdx !== 0 || kdy !== 0;
  if (dirn && e.mass > 0 && !(d.flags && d.flags.noKnock)) { e.kx += kdx * 5 / e.mass; e.ky += kdy * 5 / e.mass; }
  e.flash = 1; e.shake = 5;
  const kind = d.team === TEAM_GLOAM ? 'gloam' : 'blood';
  G.fx.burst(kind, e.x, e.y, e.height * 0.5, big ? 26 : 14, { speed: 3.2, up: 1.8 });
  if (dirn) G.fx.burst(kind, e.x, e.y, e.height * 0.55, big ? 16 : 10, { speed: 6, up: 2.2, dirX: kdx, dirY: kdy, spread: 0.8 });
  G.fx.burst('spark', e.x, e.y, e.height * 0.5, 8, { speed: 5, up: 2.5, color: d.team === TEAM_GLOAM ? 0xd9c4ff : 0xffe08a });
  G.fx.burst('dust', e.x, e.y, 0.05, big ? 12 : 7, { speed: 2.6, up: 0.3 });
  (G.fx as FxX).impact(e.x, e.y, e.height * 0.55, d.team === TEAM_GLOAM ? 0xb79ae0 : 0xffe08a, big ? 9 : 7);
  if (!info.silent) G.audio.play('kill_thump', { x: e.x, y: e.y, pitch: big ? 0.8 : 1.05, vol: big ? 1 : 0.8 });
  if (d.team === TEAM_GLOAM) G.fx.burst('smoke', e.x, e.y, e.height * 0.5, 6, { speed: 0.8, up: 1.2, color: 0x5a4c8a });
  const dr = d.drops;
  if (dr) {
    if (dr.wax) { const n = G.rng.int(dr.wax[0], dr.wax[1]); if (n > 0) spawnWax(e.x, e.y, n); }
    if (dr.items) for (let i = 0; i < dr.items.length; i++) {
      const it = dr.items[i];
      if (G.rng.chance(it.chance)) spawnPickup(it.id, it.n ?? 1, e.x, e.y);
    }
  }
  const b = BRAINS[m.brainId];
  if (b && b.onDeath) b.onDeath(e);
}

// ------------------------------------------------------------------ per-step update
export function updateMob(e: Ent, dt: number): void {
  const m = e.mob!, d = m.def, fl = d.flags;
  if (e.flash > 0) e.flash = Math.max(0, e.flash - dt * 9);
  if (e.shake > 0) e.shake = Math.max(0, e.shake - dt * 30);
  if (e.dead) {
    m.deathT += dt;
    tickAnim(e, dt);
    e.x += e.kx * dt; e.y += e.ky * dt; const kd0 = Math.max(0, 1 - 8 * dt); e.kx *= kd0; e.ky *= kd0;
    if (m.deathT > 0.55) e.alpha = Math.max(0, 1 - (m.deathT - 0.55) / 0.4);
    if (m.deathT > 0.95) e.remove = true;
    return;
  }
  if (e.freeze > 0) { e.freeze -= SIM_DT; return; }
  e.age += dt;
  if (e.iframes > 0) e.iframes -= dt;
  for (let i = 0; i < m.cd.length; i++) if (m.cd[i] > 0) m.cd[i] -= dt;
  if (m.gcd > 0) m.gcd -= dt;
  if (m.fear > 0) m.fear -= dt;
  if (m.alert > 0) m.alert -= dt;
  if (e.poiseT > 0) { e.poiseT -= dt; if (e.poiseT <= 0) e.poise = e.maxPoise; }
  if (fl && fl.regen && e.hp < e.maxHp && G.time.now - m.lastHitT > 1.5) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.8 * dt);

  const b = BRAINS[m.brainId];
  let moving = false;
  if (e.stagger > 0) {
    e.stagger -= dt;
    e.vx *= Math.max(0, 1 - 14 * dt); e.vy *= Math.max(0, 1 - 14 * dt);
    setAnim(e, 'hurt'); tickAnim(e, dt);
    if (e.stagger <= 0) { e.stagger = 0; m.thinkT = 0; if (b && b.onStagger) b.onStagger(e); }
  } else if (m.atk) {
    updateAttack(e, m, m.atk, dt);
  } else {
    m.thinkT -= dt;
    if (m.thinkT <= 0 && b) { m.thinkT += THINK_DT; if (m.thinkT < 0) m.thinkT = THINK_DT; b.think(e, THINK_DT); }
    if (b && b.steer) b.steer(e, dt);
    if (!m.atk) {
      const tdef = G.tiles[tileAt(G.area, e.x, e.y)];
      const sp = d.speed * e.speedMul * S.mobSpeed * (tdef && !(fl && fl.flying) ? tdef.speed : 1);
      let mx = m.moveX, my = m.moveY; const ml = Math.hypot(mx, my);
      if (ml > 1.6) { mx *= 1.6 / ml; my *= 1.6 / ml; }
      const tx = mx * sp, ty = my * sp;
      let dx = tx - e.vx, dy = ty - e.vy; const dl = Math.hypot(dx, dy);
      const rate = (d.accel ?? 28) * dt;
      if (dl <= rate) { e.vx = tx; e.vy = ty; } else { e.vx += (dx / dl) * rate; e.vy += (dy / dl) * rate; }
      const v = Math.hypot(e.vx, e.vy);
      moving = v > 0.25;
      const want = m.face === m.face ? m.face : moving ? Math.atan2(e.vy, e.vx) : e.facing;
      const turn = (d.turn ?? 9) * dt, da = angDiff(e.facing, want);
      e.facing += da > turn ? turn : da < -turn ? -turn : da;
      setAnim(e, (b && b.anim && b.anim(e, moving)) || (moving ? 'run' : 'idle'));
      tickAnim(e, dt, moving ? clamp(v / Math.max(0.1, d.speed), 0.5, 1.8) : 1);
    }
  }
  if (e.mass > 0) {
    e.x += (e.vx + e.kx) * dt; e.y += (e.vy + e.ky) * dt;
  }
  const kd = Math.max(0, 1 - 11 * dt); e.kx *= kd; e.ky *= kd;     // hard shove, quick stop: reads as a blow, not a slide
}

function updateAttack(e: Ent, m: MobState, atk: MobAttackDef, dt: number): void {
  m.pt += dt;
  const tele = Math.max(0.25, atk.telegraph * S.mobTele);
  if (m.phase === 0) {
    // ---- windup: pose first, then lock direction and paint the ground
    e.vx *= Math.max(0, 1 - 12 * dt); e.vy *= Math.max(0, 1 - 12 * dt);
    const lockAt = (atk.lockAt ?? 0.45) * tele;
    if (!m.locked) {
      const t = mobTarget(e);
      if (t) m.atkAngle = Math.atan2(t.y - e.y, t.x - e.x);
      const da = angDiff(e.facing, m.atkAngle), turn = 7 * dt;
      e.facing += da > turn ? turn : da < -turn ? -turn : da;
      if (m.pt >= lockAt) {
        m.locked = true; m.atkAngle = e.facing;
        const rest = tele - m.pt, col = atk.guardBreak ? 0xff4ad8 : atk.heavy ? 0xff5a4a : 0xe8a33d;   // magenta = cannot be blocked
        if (atk.shape === 'circle') G.fx.telegraph('circle', e.x, e.y, { r: atk.range, color: col }, rest, e);
        else if (atk.shape === 'arc') G.fx.telegraph('cone', e.x, e.y, { r: atk.range + (atk.lunge || 0), angle: e.facing, arc: atk.arc ?? 1.6, color: col }, rest, e);
        else G.fx.telegraph('line', e.x, e.y, { len: atk.shape === 'shot' ? Math.min(atk.range, 9) : atk.range + (atk.lunge || 0), width: (atk.width ?? 0.3) * 2, angle: e.facing, color: col }, rest, e);
        e.flash = Math.max(e.flash, 0.8);           // the glint: "now"
        (G.fx as FxX).impact(e.x, e.y, e.height * 0.75, col, atk.heavy || atk.guardBreak ? 7 : 5);
        G.audio.play('tick', { x: e.x, y: e.y, pitch: atk.heavy ? 0.8 : 1.3, vol: 0.6 });
      }
    }
    phaseFrame(e, 0, m.pt, tele, atk.active, atk.recovery);
    if (m.pt >= tele) {
      m.phase = 1; m.pt = 0; m.hitN = 0;
      setAnim(e, atk.anim || 'attack');
      if (atk.sfx) G.audio.play(atk.sfx, { x: e.x, y: e.y });
      e.facing = m.atkAngle;
    }
    return;
  }
  const cs = Math.cos(m.atkAngle), sn = Math.sin(m.atkAngle);
  if (m.phase === 1) {
    if (atk.shape === 'shot') {
      if (!m.fired) {
        m.fired = true;
        spawnProjectile(atk.proj || 'arrow', e, e.x + cs * (e.radius + 0.2), e.y + sn * (e.radius + 0.2), m.atkAngle, atk.damage, { poise: atk.poise, knock: atk.knock, heavy: atk.heavy, dtype: atk.dtype });
      }
    } else {
      const lv = atk.lunge ? atk.lunge / Math.max(0.03, atk.active) : 0;
      e.vx = cs * lv; e.vy = sn * lv;
      const n = query(e.x, e.y, atk.range + 0.5, S.buf);
      for (let i = 0; i < n; i++) {
        const t = S.buf[i] as Ent;
        if (t === e || !canHit(e.team, t)) continue;
        let seen = false;
        for (let k = 0; k < m.hitN; k++) if (m.hitIds[k] === t.id) { seen = true; break; }
        if (seen) continue;
        if (!shapeHit(atk.shape === 'line' ? 'thrust' : atk.shape, e.x, e.y, m.atkAngle, atk.arc ?? 1.6, atk.range, atk.width ?? 0.3, t)) continue;
        let dx = t.x - e.x, dy = t.y - e.y; const dl = Math.hypot(dx, dy);
        if (dl > 0.05) { dx /= dl; dy /= dl; } else { dx = cs; dy = sn; }
        INFO.amount = atk.damage; INFO.type = atk.dtype; INFO.src = e; INFO.x = t.x; INFO.y = t.y; INFO.dirX = dx; INFO.dirY = dy;
        INFO.poise = atk.poise; INFO.knock = atk.knock; INFO.heavy = !!atk.heavy; INFO.guardBreak = !!atk.guardBreak; INFO.noParry = !!atk.noParry;
        INFO.crit = false; INFO.blocked = false; INFO.parried = false; INFO.killed = false; INFO.backstab = false; INFO.ranged = false; INFO.silent = false;
        INFO.status = atk.status;
        const landed = applyDamage(t, INFO);
        if (INFO.parried) return;                       // we are staggered now; attack is over
        if (landed) { m.hitIds[m.hitN++] = t.id; m.atkHit = true; }
        if (!m.atk) return;
      }
    }
    phaseFrame(e, 1, m.pt, tele, atk.active, atk.recovery);
    if (m.pt >= atk.active) { m.phase = 2; m.pt = 0; e.vx = 0; e.vy = 0; }
    return;
  }
  // ---- recovery: the punish window
  e.vx *= Math.max(0, 1 - 12 * dt); e.vy *= Math.max(0, 1 - 12 * dt);
  phaseFrame(e, 2, m.pt, tele, atk.active, atk.recovery);
  if (m.pt >= atk.recovery) {
    const hit = m.atkHit;
    m.cd[m.atkI] = atk.cooldown; m.gcd = 0.35; m.atk = null; m.engaging = false; m.thinkT = 0;
    const b = BRAINS[m.brainId];
    if (b && b.onAttackEnd) b.onAttackEnd(e, atk, hit);
  }
}

// ------------------------------------------------------------------ sample brains
function wander(e: Ent, m: MobState, dt: number): void {
  // drift about the home point; stand and look around most of the time
  const mem = m.mem;
  mem.wt = (mem.wt || 0) - dt;
  const hx = m.homeX - e.x, hy = m.homeY - e.y, hd = Math.hypot(hx, hy);
  if (hd > 5) { m.moveX = (hx / hd) * 0.6; m.moveY = (hy / hd) * 0.6; m.face = NaN; return; }
  if (mem.wt <= 0) {
    mem.wt = G.rng.range(1.2, 3.5);
    if (G.rng.chance(0.45)) {
      const a = G.rng.range(0, Math.PI * 2);
      const nx = e.x + Math.cos(a) * 1.2, ny = e.y + Math.sin(a) * 1.2;
      if (walkable(nx, ny, e.radius) && Math.hypot(nx - m.homeX, ny - m.homeY) < 4) { m.moveX = Math.cos(a) * 0.35; m.moveY = Math.sin(a) * 0.35; mem.wt = G.rng.range(0.6, 1.4); }
      else { m.moveX = 0; m.moveY = 0; }
    } else { m.moveX = 0; m.moveY = 0; }
  }
  m.face = NaN;
}
function flee(e: Ent, m: MobState, t: Entity, mul: number): void {
  const dx = e.x - t.x, dy = e.y - t.y, d = Math.hypot(dx, dy) || 1;
  m.moveX = (dx / d) * mul; m.moveY = (dy / d) * mul; m.face = NaN; m.engaging = false;
}

/** Skirmisher: circles at a wary distance, darts in to strike when it has an opening, then backs off. Never beelines. */
registerBrain('skirmisher', {
  init(e) { const mem = e.mob!.mem; mem.ph = 0; mem.sign = (e.id & 1) ? 1 : -1; mem.t = 0.8 + ((e.id * 7) % 10) * 0.15; },
  think(e, dt) {
    const m = e.mob!, d = m.def, mem = m.mem;
    const t = acquireTarget(e);
    if (!t) { m.engaging = false; mem.ph = 0; wander(e, m, dt); return; }
    const dx = t.x - e.x, dy = t.y - e.y, dist = Math.hypot(dx, dy) || 0.001, ux = dx / dist, uy = dy / dist;
    if (m.fear > 0) { flee(e, m, t, 1.3); mem.ph = 0; return; }
    m.face = Math.atan2(dy, dx);
    mem.t -= dt;
    const atk = d.attacks[0];
    const ring = d.prefRange ?? 3.2;
    if (mem.ph === 1) {
      // dart in
      m.moveX = ux * 1.4; m.moveY = uy * 1.4; m.engaging = true;
      const reach = atk ? (atk.range + (atk.lunge || 0)) * 0.82 + t.radius : 1;
      if (atk && dist <= reach) { if (mobAttack(e, 0)) { mem.ph = 2; mem.t = G.rng.range(0.7, 1.2); } }
      else if (mem.t <= 0) { mem.ph = 0; mem.t = G.rng.range(0.8, 1.6); m.engaging = false; }
      return;
    }
    if (mem.ph === 2) {
      // back off, drifting sideways
      m.engaging = false;
      m.moveX = -ux * 1.05 + -uy * mem.sign * 0.4; m.moveY = -uy * 1.05 + ux * mem.sign * 0.4;
      if (mem.t <= 0 || dist > ring + 0.8) { mem.ph = 0; mem.t = G.rng.range(1.0, 2.4); if (G.rng.chance(0.4)) mem.sign = -mem.sign; }
      return;
    }
    // circle: hold the ring, orbit, wait for an opening
    m.engaging = false;
    const err = clamp(dist - ring, -1, 1);
    let tx = -uy * mem.sign, ty = ux * mem.sign;
    if (!walkable(e.x + tx * 0.9, e.y + ty * 0.9, e.radius)) { mem.sign = -mem.sign; tx = -tx; ty = -ty; }
    m.moveX = tx * 0.6 + ux * err * 0.9; m.moveY = ty * 0.6 + uy * err * 0.9;
    // openings: timer ran out, or the target is busy (mid-swing recovery, drinking, facing away)
    const tc = t.ctl;
    const busy = !!tc && (tc.state === 'flask' || (tc.state === 'attack' && tc.phase === 2));
    const behind = Math.abs(angDiff(t.facing, Math.atan2(-dy, -dx))) > 2;
    if ((mem.t <= 0 || ((busy || behind) && mem.t < 1.2)) && mobReady(e, 0) && engagedCount(t.id) < 2) {
      mem.ph = 1; mem.t = 1.8;
    }
  },
  onAttackEnd(e) { const mem = e.mob!.mem; mem.ph = 2; mem.t = G.rng.range(0.6, 1.1); },
  onHit(e) { const mem = e.mob!.mem; if (mem.ph === 0 && mem.t > 0.5) mem.t = 0.5; },
});

/** Archer: keeps its distance, strafes, shoots along a telegraphed line, gives ground when pressed. */
registerBrain('archer', {
  init(e) { const mem = e.mob!.mem; mem.sign = (e.id & 1) ? 1 : -1; mem.t = 1; },
  think(e, dt) {
    const m = e.mob!, d = m.def, mem = m.mem;
    const t = acquireTarget(e);
    if (!t) { wander(e, m, dt); return; }
    const dx = t.x - e.x, dy = t.y - e.y, dist = Math.hypot(dx, dy) || 0.001, ux = dx / dist, uy = dy / dist;
    if (m.fear > 0) { flee(e, m, t, 1.3); return; }
    m.face = Math.atan2(dy, dx);
    mem.t -= dt;
    if (mem.t <= 0) { mem.t = G.rng.range(1.2, 2.6); mem.sign = -mem.sign; }
    const want = d.prefRange ?? 6;
    let tx = -uy * mem.sign, ty = ux * mem.sign;
    if (!walkable(e.x + tx * 0.9, e.y + ty * 0.9, e.radius)) { mem.sign = -mem.sign; tx = -tx; ty = -ty; }
    let radial = 0;
    if (dist < want - 1.5) radial = -1.1; else if (dist > want + 1.5) radial = 0.9;
    // cornered: cannot back up → slip sideways hard instead
    if (radial < 0 && !walkable(e.x - ux * 0.9, e.y - uy * 0.9, e.radius)) { radial = 0; tx *= 1.6; ty *= 1.6; }
    m.moveX = tx * 0.55 + ux * radial; m.moveY = ty * 0.55 + uy * radial;
    const atk = d.attacks[0];
    if (atk && mobReady(e, 0) && dist <= (atk.maxRange ?? atk.range) && dist >= (atk.minRange ?? 0) && los(e.x, e.y, t.x, t.y)) {
      // lead the shot a little
      const lead = 0.25;
      mobAttack(e, 0, Math.atan2(t.y + t.vy * lead - e.y, t.x + t.vx * lead - e.x));
    }
  },
});
