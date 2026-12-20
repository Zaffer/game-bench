// Player controller — the game-feel core. Driven ONLY by InputFrames (ctl.input), one fixed step at a time.
// Rules it implements (docs/ARCHITECTURE.md "Combat feel spec v1"): act on press the same step, 150 ms buffer that fires on the first
// cancellable step, 60 ms to top speed / 80 ms to stop, i-frames from step 1 of a roll, per-entity hit-stop that never eats inputs.
import { G, angDiff, clamp, lerp } from '../core/game';
import {
  Btn, SIM_DT, T_WATER, SOLID_SHOT, TEAM_PLAYER, screenDirToWorld, wsx, wsy,
  type DamageInfo, type Vec2, type Entity, type ArtSlot,
} from '../core/types';
import type { Ent, PlayerCtl } from './types';
import { weaponDef, artDef, type MoveDef, type WeaponDef } from './defs';
import { S, TOP_SPEED, PLAYER_COLORS, PLAYER_NAMES } from './state';
import { makeEntity, query, los, flagsAt, tileAt, setAnim, tickAnim, phaseFrame, animMeta } from './world';
import { applyDamage, applyStatus, hasStatus, canHit, shapeHit, spawnProjectile } from './combat';
import { fireArt } from './arts';

const ACCEL = TOP_SPEED / 0.06, DECEL = TOP_SPEED / 0.08;
const BUFFER = 0.15;
export const DODGE_T = 0.33, DODGE_DIST = 3.1, DODGE_IF = 0.22, DODGE_COST = 20;
const DODGE_CHAIN = 0.26;            // attack / art may cancel the roll's tail from here
const BUFFERABLE = Btn.Attack | Btn.Heavy | Btn.Dodge | Btn.Art1 | Btn.Art2 | Btn.Art3 | Btn.Flask;
const TRAVEL_AFTER = 2.5, TRAVEL_MUL = 1.25;
const FLASK_T = 0.6, FLASK_HEAL = 0.45;
const V: Vec2 = { x: 0, y: 0 };
const INFO: DamageInfo = { amount: 0, type: 'phys', src: null, x: 0, y: 0, dirX: 0, dirY: 0 };

// ------------------------------------------------------------------ construction
export function makePlayer(slot: number, inputSlot: number, x: number, y: number): Ent {
  const e = makeEntity('player', 'player', x, y);
  e.team = TEAM_PLAYER; e.radius = 0.3; e.height = 1.45; e.shadow = 0.34;
  e.hp = e.maxHp = 100; e.maxPoise = e.poise = 10; e.mass = 1;
  e.accent = PLAYER_COLORS[slot & 3];
  const lantern = { radius: 5.6, color: 0xffc98a, intensity: 1, flicker: 0.08, z: 1 };
  e.light = lantern;
  e.player = {
    slot, name: PLAYER_NAMES[slot & 3], color: PLAYER_COLORS[slot & 3], local: inputSlot >= 0, inputSlot,
    stamina: 100, maxStamina: 100, flame: 1, maxFlame: 5, flask: 3, maxFlask: 3, wax: 0,
    downed: false, reviveT: 0, lanternOn: true, arts: [null, null, null], quick: null,
    weapon: '', weaponName: '', weaponIcon: '', statuses: [], streak: 0, kindled: 0, charge: 0, focusId: 0,
  };
  const c: PlayerCtl = {
    input: null as never, state: 'idle', t: 0, weapon: null as never, move: null, phase: 0, pt: 0, combo: 0, comboT: 9,
    hitIds: [], hitN: 0, swingHit: false, heavy: false, chargeT: 0, charge: 0, chargeFull: false, released: false, holding: false,
    buf: 0, bufT: 0, dodgeX: 0, dodgeY: 0, perfect: false, parryT: 9, stamDelay: 0, winded: false, flameHits: 0, critNext: false,
    combatT: 9, aim: e.facing, aimExplicit: false, mvx: 0, mvy: 0, mvMag: 0, lantern, focus: 0, holdT: 0, sparkUsed: false, downT: 0,
    stepAcc: 0, healRate: 0, art: null, artSlot: 0, artFired: false, slowT: 0, mercy: 0, atkMul: 1, defMul: 1,
  };
  e.ctl = c;
  equipWeapon(e, 'lamp_glaive');
  setArt(e, 0, 'flare'); setArt(e, 1, 'bolt');
  return e;
}

export function equipWeapon(e: Ent, id: string): boolean {
  const w = weaponDef(id), c = e.ctl, p = e.player;
  if (!w || !c || !p) return false;
  c.weapon = w; c.move = null; c.combo = 0; c.holding = false; p.charge = 0;
  if (c.state === 'attack' || c.state === 'draw') c.state = 'idle';
  p.weapon = w.id; p.weaponName = w.name; p.weaponIcon = w.icon;
  e.sprite = w.sprite || 'hero_' + w.family;
  e.anim = ''; setAnim(e, 'idle');
  G.events.emit('weaponChange', { player: e, weapon: id });
  return true;
}
export function setArt(e: Ent, slot: number, id: string | null): void {
  const p = e.player; if (!p || slot < 0 || slot > 2) return;
  const d = id ? artDef(id) : undefined;
  const s: ArtSlot | null = d ? { id: d.id, name: d.name, icon: d.icon, cd: 0, cdMax: d.cooldown, cost: d.cost } : null;
  p.arts[slot] = s;
}

// ------------------------------------------------------------------ resources
export function spendStamina(e: Ent, cost: number): void {
  const p = e.player!, c = e.ctl!;
  p.stamina -= cost;
  if (p.stamina <= 0) {
    p.stamina = 0; c.winded = true; c.stamDelay = 1.2;
    applyStatus(e, 'winded', 1.2);
  } else if (c.stamDelay < 0.55) c.stamDelay = 0.55;
}
export function addFlame(e: Ent, n: number): void {
  const p = e.player; if (!p) return;
  const before = p.flame;
  p.flame = clamp(p.flame + n, 0, p.maxFlame);
  if (p.flame > before) G.fx.burst('ember', e.x, e.y, 1.1, 5, { speed: 0.9, up: 1.8, color: 0xffc457 });
}
export function setLantern(e: Ent, on: boolean): void {
  const p = e.player!, c = e.ctl!;
  if (p.lanternOn === on) return;
  p.lanternOn = on;
  e.light = on ? c.lantern : null;
  G.audio.play(on ? 'shine' : 'snuff', { x: e.x, y: e.y });
  if (on) G.fx.burst('light', e.x, e.y, 1, 6, { speed: 1.2 });
  else G.fx.burst('smoke', e.x, e.y, 1, 3, { speed: 0.4, up: 1 });
}

/** Knock the player out of whatever they were doing (hit-stun). Clears the buffer so nobody death-rolls. */
export function playerFlinch(e: Ent, dur: number): void {
  const c = e.ctl!, p = e.player!;
  if (p.downed) return;
  c.state = 'hurt'; c.t = 0; c.move = null; c.holding = false; c.buf = 0; c.bufT = 0; c.art = null;
  p.charge = 0;
  e.stagger = Math.max(e.stagger, dur);
}

export function perfectDodge(e: Ent, src: Ent | null): void {
  const c = e.ctl!, p = e.player!;
  c.perfect = true; c.critNext = true;
  addFlame(e, 1);
  p.stamina = Math.min(p.maxStamina, p.stamina + DODGE_COST); c.stamDelay = 0; c.winded = false;
  if (G.players.length === 1) { S.slowT = 0.2; c.slowT = 0.2; }
  G.audio.play('perfect_dodge', { x: e.x, y: e.y });
  G.fx.burst('light', e.x, e.y, 0.8, 8, { speed: 2.2 });
  G.fx.burst('star', e.x, e.y, 1.2, 4, { speed: 1.4, up: 0.8 });
  if (p.local) G.fx.screenFlash(0xcfe0ff, 0.1, 0.22);
  if (p.local && p.inputSlot >= 0 && G.settings.rumble) G.input.rumble(p.inputSlot, 0.2, 0.7, 80);
  G.events.emit('perfectDodge', { player: e });
}

// ------------------------------------------------------------------ aim assist
function assistAngle(e: Ent, base: number, range: number, cone: number): number {
  const n = query(e.x, e.y, range, S.buf);
  let best = 9, ang = base;
  for (let i = 0; i < n; i++) {
    const t = S.buf[i];
    if (t === e || !canHit(e.team, t) || t.breakable) continue;
    const dx = t.x - e.x, dy = t.y - e.y, d = Math.hypot(dx, dy);
    if (d < 0.05) continue;
    const a = Math.atan2(dy, dx), ad = Math.abs(angDiff(base, a));
    if (ad > cone + Math.asin(Math.min(1, t.radius / d))) continue;
    const score = ad / cone + (d / range) * 0.6;
    if (score < best && los(e.x, e.y, t.x, t.y, SOLID_SHOT)) { best = score; ang = a; }
  }
  return ang;
}
/** Where an action started this step should point: explicit aim wins, else assisted move/facing direction. */
function actionFacing(e: Ent, c: PlayerCtl, range: number, cone: number): number {
  const f = c.input;
  if (f.hasAimPoint && c.aimExplicit) return c.aim;
  const base = c.aimExplicit || c.mvMag > 0 ? c.aim : e.facing;
  if (!G.settings.aimAssist) return base;
  return assistAngle(e, base, range, c.aimExplicit ? cone * 0.4 : cone);
}
function turnToward(e: Ent, target: number, maxStep: number): void {
  const d = angDiff(e.facing, target);
  e.facing += d > maxStep ? maxStep : d < -maxStep ? -maxStep : d;
}

// ------------------------------------------------------------------ action starts
function canStart(e: Ent, c: PlayerCtl, btn: number): boolean {
  const p = e.player!;
  const needsStam = btn === Btn.Dodge || btn === Btn.Attack || btn === Btn.Heavy;
  if (needsStam && p.stamina <= 0) return false;
  switch (c.state) {
    case 'idle': case 'block': return true;
    case 'attack': {
      const mv = c.move!;
      if (btn === Btn.Dodge) {
        if (c.holding) return true;                                   // let go of a held charge
        if (c.phase === 0) return !!mv.dodgeWindup;
        if (c.phase === 1) return c.swingHit;                         // hit-confirm: a blow that connected can be rolled out of at once
        return c.pt >= mv.cancelDodge;
      }
      if (btn === Btn.Flask) return false;
      // a swing that connected chains sooner: landing hits never leaves you stuck in the follow-through
      return c.phase === 2 && c.pt >= mv.recovery * mv.cancelChain * (c.swingHit ? 0.6 : 1);
    }
    case 'draw': return btn === Btn.Dodge;
    case 'dodge': return btn === Btn.Dodge ? c.t >= DODGE_T - SIM_DT : btn !== Btn.Flask && c.t >= DODGE_CHAIN;
    case 'flask': return btn === Btn.Dodge;
    default: return false;
  }
}
function startAction(e: Ent, c: PlayerCtl, btn: number): void {
  if (btn === Btn.Dodge) startDodge(e, c);
  else if (btn === Btn.Attack) { if (c.weapon.bow) startDraw(e, c, false); else startAttack(e, c, false); }
  else if (btn === Btn.Heavy) { if (c.weapon.bow) startDraw(e, c, true); else startAttack(e, c, true); }
  else if (btn === Btn.Flask) startFlask(e, c);
  else startArt(e, c, btn === Btn.Art1 ? 0 : btn === Btn.Art2 ? 1 : 2);
}

function startAttack(e: Ent, c: PlayerCtl, heavy: boolean): void {
  const w = c.weapon;
  if (!heavy && (c.comboT > 0.5 && c.state !== 'attack')) c.combo = 0;
  if (c.combo >= w.light.length) c.combo = 0;
  const mv = heavy ? w.heavy : w.light[c.combo];
  e.facing = actionFacing(e, c, Math.max(3.2, mv.range + 1.4), 0.96);
  c.state = 'attack'; c.t = 0; c.move = mv; c.phase = 0; c.pt = 0; c.hitN = 0; c.swingHit = false;
  c.heavy = heavy; c.chargeT = 0; c.charge = 0; c.chargeFull = false; c.released = false; c.holding = false;
  c.combatT = 0;
  spendStamina(e, mv.stamina);
  if (!heavy) G.audio.play(mv.sfx, { x: e.x, y: e.y, pitch: 1 + c.combo * 0.06 });
  setAnim(e, mv.anim); e.animFrame = 0;
}
function beginActive(e: Ent, c: PlayerCtl): void {
  const mv = c.move!, w = c.weapon, p = e.player!;
  c.phase = 1; c.pt = 0; c.hitN = 0; c.holding = false;
  if (c.heavy) {
    c.charge = c.chargeT < w.chargeMin ? 0 : clamp((c.chargeT - w.chargeMin) / (w.chargeFull - w.chargeMin), 0, 1);
    G.audio.play(mv.sfx, { x: e.x, y: e.y, pitch: 1 - c.charge * 0.12 });
  }
  p.charge = 0;
  const reach = mv.range * (1 + 0.12 * c.charge);
  const col = c.critNext ? 0xffe6a0 : mv.color ?? 0xe9e4d4;
  if (mv.shape === 'thrust') G.fx.slash(e.x, e.y, 0.8, e.facing, 0.22, reach, col, 0.14);
  else if (mv.shape === 'arc') G.fx.slash(e.x, e.y, 0.8, e.facing, mv.arc, reach, col, mv.heavy ? 0.22 : 0.15);
  else G.fx.slash(e.x, e.y, 0.5, e.facing, Math.PI * 2, reach, col, 0.2);
  if (mv.shock) {
    // the ground answers a maul: ring of force at the strike point
    const sx = e.x + Math.cos(e.facing) * mv.range * 0.7, sy = e.y + Math.sin(e.facing) * mv.range * 0.7;
    const r = mv.shock.radius * (1 + 0.25 * c.charge);
    G.fx.burst('dust', sx, sy, 0.1, 18, { speed: 3.4, up: 0.6 });
    G.fx.burst('shard', sx, sy, 0.2, 8, { speed: 3, up: 2 });
    G.fx.shake(0.45 / Math.sqrt(G.players.length || 1));
    G.audio.play('erupt', { x: sx, y: sy });
    const n = query(sx, sy, r, S.buf2);
    for (let i = 0; i < n; i++) {
      const t = S.buf2[i] as Ent;
      if (!canHit(e.team, t) || shapeHit(mv.shape, e.x, e.y, e.facing, mv.arc, reach, mv.width ?? 0.35, t)) continue;   // direct hit handles those
      const dx = t.x - sx, dy = t.y - sy, d = Math.hypot(dx, dy) || 1;
      fill(e, t, w.damage * mv.shock.dmg * c.atkMul * lerp(1, w.chargeMul, c.charge), dx / d, dy / d);
      INFO.poise = mv.shock.poise * (1 + c.charge); INFO.knock = 4; INFO.heavy = true; INFO.ranged = true;
      applyDamage(t, INFO);
    }
  }
}
function fill(e: Ent, t: Entity, amount: number, dx: number, dy: number): void {
  INFO.amount = amount; INFO.type = e.ctl!.weapon.dtype; INFO.src = e; INFO.x = t.x; INFO.y = t.y; INFO.dirX = dx; INFO.dirY = dy;
  INFO.crit = false; INFO.heavy = false; INFO.poise = undefined; INFO.knock = undefined; INFO.backstab = false;
  INFO.blocked = false; INFO.parried = false; INFO.killed = false; INFO.guardBreak = false; INFO.noParry = false;
  INFO.silent = false; INFO.ranged = false; INFO.status = undefined;
}
function critChance(e: Ent, w: WeaponDef): number {
  return w.critChance + (hasStatus(e, 'kindled') ? 0.3 : 0);
}
function scanHits(e: Ent, c: PlayerCtl): void {
  const mv = c.move!, w = c.weapon;
  const reach = mv.range * (1 + 0.12 * c.charge);
  const n = query(e.x, e.y, reach + 0.4, S.buf);
  for (let i = 0; i < n; i++) {
    const t = S.buf[i] as Ent;
    if (t === e || !canHit(e.team, t)) continue;
    let seen = false;
    for (let k = 0; k < c.hitN; k++) if (c.hitIds[k] === t.id) { seen = true; break; }
    if (seen) continue;
    if (!shapeHit(mv.shape, e.x, e.y, e.facing, mv.arc, reach, mv.width ?? 0.35, t)) continue;
    if (!los(e.x, e.y, t.x, t.y, SOLID_SHOT)) continue;
    c.hitIds[c.hitN++] = t.id;
    let dx = t.x - e.x, dy = t.y - e.y; const d = Math.hypot(dx, dy);
    if (d > 0.05) { dx /= d; dy /= d; } else { dx = Math.cos(e.facing); dy = Math.sin(e.facing); }
    // push mostly along the swing so knockback reads as "away from the blade"
    const fx = Math.cos(e.facing), fy = Math.sin(e.facing);
    dx = dx * 0.6 + fx * 0.4; dy = dy * 0.6 + fy * 0.4;
    const dm = Math.hypot(dx, dy) || 1; dx /= dm; dy /= dm;
    let amount = w.damage * mv.dmg * c.atkMul * (c.heavy ? lerp(1, w.chargeMul, c.charge) : 1);
    let crit = c.critNext || G.rng.chance(critChance(e, w)), back = false;
    const m = t.mob;
    if (m && !(m.def.flags && m.def.flags.dummy)) {
      // backstab: from behind something that is not fighting YOU
      const behind = Math.abs(angDiff(t.facing, Math.atan2(dy, dx))) < 1.05;
      if (behind && (m.targetId !== e.id || t.stagger > 0)) back = true;
    }
    if (back) { amount *= w.backstabMult; crit = true; }
    else if (crit) amount *= w.critMult;
    fill(e, t, amount, dx, dy);
    INFO.crit = crit; INFO.backstab = back; INFO.heavy = !!mv.heavy;
    INFO.poise = mv.poise * (1 + c.charge); INFO.knock = mv.knock * (1 + 0.5 * c.charge);
    INFO.guardBreak = c.heavy && c.charge >= 1;
    if (w.onHit && G.rng.chance(w.onHit.chance)) INFO.status = w.onHit;
    const landed = applyDamage(t, INFO);
    if (landed && c.critNext) c.critNext = false;
    if (landed && back) G.fx.floatText('backstab', t.x, t.y, t.height + 0.4, 0xffd27a);
  }
}

function startDraw(e: Ent, c: PlayerCtl, heavy: boolean): void {
  c.state = 'draw'; c.t = 0; c.heavy = heavy; c.chargeT = 0; c.charge = 0; c.chargeFull = false; c.released = false;
  c.move = heavy ? c.weapon.heavy : c.weapon.light[0]; c.combatT = 0;
  e.facing = actionFacing(e, c, 10, 0.3);
  G.audio.play('bow_draw', { x: e.x, y: e.y, pitch: heavy ? 0.85 : 1 });
  setAnim(e, 'draw'); e.animFrame = 0;
}
function loose(e: Ent, c: PlayerCtl): void {
  const w = c.weapon, b = w.bow!, mv = c.move!, p = e.player!;
  const L = c.charge;
  const f = c.input;
  let ang = e.facing;
  if (G.settings.aimAssist && !(f.hasAimPoint && c.aimExplicit)) ang = assistAngle(e, e.facing, 11, 0.21);
  e.facing = ang;
  let dmg = w.damage * mv.dmg * c.atkMul * (c.heavy ? lerp(0.7, w.chargeMul, L) : lerp(0.55, 1.15, L));
  const crit = c.critNext || G.rng.chance(critChance(e, w) + (L >= 1 ? 0.1 : 0));
  if (crit) c.critNext = false;
  const cs = Math.cos(ang), sn = Math.sin(ang);
  spawnProjectile(mv.proj || 'arrow', e, e.x + cs * 0.45, e.y + sn * 0.45, ang, dmg, {
    speed: lerp(b.speedMin, b.speedMax, L), crit, heavy: c.heavy, poise: mv.poise * (0.5 + L), knock: mv.knock * (0.5 + L),
    pierce: c.heavy ? (L >= 1 ? 4 : 2) : 0,
  });
  spendStamina(e, mv.stamina);
  G.audio.play('bow_release', { x: e.x, y: e.y, pitch: c.heavy ? 0.8 : 1 + L * 0.1 });
  e.kx -= cs * (c.heavy ? 2.2 : 0.8); e.ky -= sn * (c.heavy ? 2.2 : 0.8);
  if (c.heavy) G.fx.shake(0.14, -cs, -sn);
  p.charge = 0;
  c.state = 'attack'; c.phase = 2; c.pt = 0; c.t = 0; c.holding = false; c.combatT = 0;
  setAnim(e, mv.anim);
}

function startDodge(e: Ent, c: PlayerCtl): void {
  const p = e.player!;
  let dx: number, dy: number;
  if (c.mvMag > 0) { dx = c.mvx; dy = c.mvy; } else { dx = Math.cos(e.facing); dy = Math.sin(e.facing); }
  spendStamina(e, DODGE_COST);
  c.state = 'dodge'; c.t = 0; c.dodgeX = dx; c.dodgeY = dy; c.perfect = false; c.move = null; c.holding = false; p.charge = 0;
  e.iframes = Math.max(e.iframes, DODGE_IF);          // invulnerable from this very step
  e.facing = Math.atan2(dy, dx);
  G.audio.play('dodge', { x: e.x, y: e.y });
  G.fx.burst('dust', e.x, e.y, 0.05, 5, { speed: 1.4, dirX: -dx, dirY: -dy, spread: 1.2 });
  // stop, drop and roll
  const st = e.statuses;
  for (let i = 0; i < st.length; i++) if (st[i].id === 'burning') st[i].t -= 1.2;
  setAnim(e, 'dodge'); e.animFrame = 0;
}
function startFlask(e: Ent, c: PlayerCtl): void {
  const p = e.player!;
  if (p.flask <= 0 || e.hp >= e.maxHp) { if (p.local) G.audio.play('ui_error', { vol: 0.5 }); return; }
  p.flask--;
  c.state = 'flask'; c.t = 0; c.move = null;
  c.healRate = (e.maxHp * FLASK_HEAL) / FLASK_T;
  G.audio.play('flask', { x: e.x, y: e.y });
  setAnim(e, 'flask'); e.animFrame = 0;
}
function startArt(e: Ent, c: PlayerCtl, slot: number): void {
  const p = e.player!, s = p.arts[slot];
  if (!s) return;
  const d = artDef(s.id);
  if (!d || s.cd > 0 || p.flame < d.cost) { if (p.local) G.audio.play('ui_error', { vol: 0.5 }); return; }
  e.facing = actionFacing(e, c, d.params.range || 6, 0.7);
  c.state = 'cast'; c.t = 0; c.art = d; c.artSlot = slot; c.artFired = false; c.move = null; c.combatT = 0;
  setAnim(e, d.anim || 'cast'); e.animFrame = 0;
}

// ------------------------------------------------------------------ per-step update
export function updatePlayer(e: Ent, wdt: number): void {
  const p = e.player!, c = e.ctl!, f = c.input;
  // a player who earned the slow-motion beat keeps moving at full speed through it
  let dt = wdt;
  if (c.slowT > 0) { c.slowT -= SIM_DT; dt = SIM_DT; }

  // ---- sample + buffer input first: hit-stop must never eat a press
  const pr = f.pressed;
  if (pr & Btn.Block) c.parryT = 0; else c.parryT += dt;
  if (pr & BUFFERABLE) {
    c.buf = pr & Btn.Dodge ? Btn.Dodge : pr & Btn.Art1 ? Btn.Art1 : pr & Btn.Art2 ? Btn.Art2 : pr & Btn.Art3 ? Btn.Art3
      : pr & Btn.Heavy ? Btn.Heavy : pr & Btn.Attack ? Btn.Attack : Btn.Flask;
    c.bufT = BUFFER;
  } else if (c.bufT > 0 && e.freeze <= 0) { c.bufT -= SIM_DT; if (c.bufT <= 0) c.buf = 0; }   // the buffer does not run down during hit-stop

  e.age += dt;
  if (e.flash > 0) e.flash = Math.max(0, e.flash - dt * 9);
  if (e.shake > 0) e.shake = Math.max(0, e.shake - dt * 30);
  if (p.downed) { setAnim(e, 'down'); tickAnim(e, dt); e.vx = e.vy = 0; return; }
  if (pr & Btn.Lantern) setLantern(e, !p.lanternOn);
  if (c.mercy > 0) c.mercy -= dt;
  if (e.iframes > 0) e.iframes -= dt;
  for (let i = 0; i < 3; i++) { const a = p.arts[i]; if (a && a.cd > 0) a.cd = Math.max(0, a.cd - dt); }

  if (e.freeze > 0) { e.freeze -= SIM_DT; return; }

  c.combatT += dt; c.comboT += dt;
  // stamina
  if (c.stamDelay > 0) c.stamDelay -= dt;
  else if (p.stamina < p.maxStamina) {
    const rate = c.state === 'block' ? 16 : c.state === 'draw' || c.holding ? 0 : 40;
    p.stamina = Math.min(p.maxStamina, p.stamina + rate * dt);
    if (c.winded && p.stamina > 20) c.winded = false;
  }

  // ---- intent
  screenDirToWorld(f.moveX, f.moveY, V);
  let mag = Math.hypot(V.x, V.y);
  if (mag > 0.1) { c.mvx = V.x / mag; c.mvy = V.y / mag; if (mag > 1) mag = 1; } else mag = 0;
  c.mvMag = mag;
  c.aimExplicit = false;
  if (f.hasAimPoint) {
    const dx = f.aimWX - e.x, dy = f.aimWY - e.y;
    if (dx * dx + dy * dy > 0.04) { c.aim = Math.atan2(dy, dx); c.aimExplicit = true; }
  } else if (f.aimX * f.aimX + f.aimY * f.aimY > 0.09) {
    screenDirToWorld(f.aimX, f.aimY, V); c.aim = Math.atan2(V.y, V.x); c.aimExplicit = true;
  }
  if (!c.aimExplicit && mag > 0) c.aim = Math.atan2(c.mvy, c.mvx);
  const stickAim = c.aimExplicit && !f.hasAimPoint;

  // ---- hit-stun
  if (e.stagger > 0 && c.state !== 'hurt') playerFlinch(e, e.stagger);
  if (c.state === 'hurt') {
    e.stagger -= dt;
    if (e.stagger <= 0) { e.stagger = 0; c.state = 'idle'; c.t = 0; }
  }

  // ---- buffered action fires on the first step it is allowed
  if (c.buf && canStart(e, c, c.buf)) { const b = c.buf; c.buf = 0; c.bufT = 0; startAction(e, c, b); }
  if ((pr & Btn.Item) && (c.state === 'idle' || c.state === 'block')) G.events.emit('useItem', { player: e });
  if ((pr & Btn.PetCmd) && c.state !== 'hurt') G.events.emit('petCmd', { player: e });

  // ---- guard: held Block raises it whenever the body is free (recovery and roll tails included)
  if ((f.held & Btn.Block) && c.state !== 'block') {
    const free = c.state === 'idle' || c.state === 'draw' || (c.state === 'attack' && c.phase === 2) || (c.state === 'dodge' && c.t >= DODGE_CHAIN);
    if (free) { c.state = 'block'; c.t = 0; c.move = null; p.charge = 0; setAnim(e, 'block'); }
  }

  // ---- state machine → movement request
  let scale = 1, ovx = 0, ovy = 0, override = false;
  switch (c.state) {
    case 'idle': {
      const tp = c.combatT > TRAVEL_AFTER ? lerp(1, TRAVEL_MUL, Math.min(1, (c.combatT - TRAVEL_AFTER) / 0.4)) : 1;
      scale = tp * c.weapon.moveMul;
      if (stickAim) e.facing = c.aim; else if (mag > 0) e.facing = Math.atan2(c.mvy, c.mvx);
      setAnim(e, mag > 0 ? 'run' : 'idle');
      tickAnim(e, dt, mag > 0 ? Math.max(0.5, Math.hypot(e.vx, e.vy) / TOP_SPEED) : 1);
      break;
    }
    case 'block': {
      c.t += dt;
      if (!(f.held & Btn.Block)) { c.state = 'idle'; break; }
      scale = 0.4;
      if (c.aimExplicit || mag > 0) turnToward(e, c.aim, 16 * dt);
      setAnim(e, 'block'); tickAnim(e, dt);
      break;
    }
    case 'attack': {
      const mv = c.move!, w = c.weapon;
      c.t += dt; c.pt += dt;
      scale = 0;
      const lungeV = mv.lunge / Math.max(0.04, mv.windup * 0.5 + mv.active);
      if (c.phase === 0) {
        if (c.aimExplicit || mag > 0) turnToward(e, c.aim, (c.heavy ? 7 : 5) * dt);
        if (c.heavy) {
          c.chargeT += dt;
          if (!(f.held & Btn.Heavy)) c.released = true;
        }
        if (c.pt >= mv.windup) {
          if (c.heavy && !c.released && c.chargeT < w.chargeFull + 1.1) {
            // hold the pose and gather light
            if (!c.holding) { c.holding = true; G.audio.play('charge', { x: e.x, y: e.y }); }
            c.pt = mv.windup;
            c.charge = c.chargeT < w.chargeMin ? 0 : clamp((c.chargeT - w.chargeMin) / (w.chargeFull - w.chargeMin), 0, 1);
            p.charge = c.charge;
            if (c.charge >= 1 && !c.chargeFull) {
              c.chargeFull = true; e.flash = 0.9;
              G.audio.play('charge_full', { x: e.x, y: e.y });
              G.fx.burst('light', e.x, e.y, 1, 8, { speed: 1.6 });
            } else if ((G.time.step & 7) === 0) {
              G.fx.burst(c.chargeFull ? 'light' : 'ember', e.x + Math.cos(e.facing) * 0.4, e.y + Math.sin(e.facing) * 0.4, 1.1, 1, { speed: 0.5, up: 1 });
              if (c.chargeFull) e.flash = Math.max(e.flash, 0.25);
            }
            scale = 0.4;
          } else beginActive(e, c);
        } else if (c.pt >= mv.windup * 0.5) { override = true; ovx = Math.cos(e.facing) * lungeV; ovy = Math.sin(e.facing) * lungeV; }
      }
      if (c.phase === 1) {
        scanHits(e, c);
        override = true; ovx = Math.cos(e.facing) * lungeV; ovy = Math.sin(e.facing) * lungeV;
        if (c.pt >= mv.active) {
          c.phase = 2; c.pt -= mv.active; override = false;
          if (!c.heavy) c.combo = (c.combo + 1) % w.light.length; else c.combo = 0;
          c.comboT = 0;
        }
      } else if (c.phase === 2) {
        scale = c.pt >= mv.recovery * mv.cancelChain ? 0.55 : 0.2;
        c.comboT = 0;
        if (c.pt >= mv.recovery) { c.state = 'idle'; c.move = null; c.heavy = false; c.charge = 0; break; }
      }
      setAnim(e, mv.anim);
      phaseFrame(e, c.phase, c.pt, mv.windup, mv.active, mv.recovery);
      break;
    }
    case 'draw': {
      const w = c.weapon, b = w.bow!;
      c.t += dt; c.chargeT += dt;
      if (!(f.held & (c.heavy ? Btn.Heavy : Btn.Attack))) c.released = true;
      const full = c.heavy ? w.chargeFull : b.drawFull;
      c.charge = clamp(c.chargeT / full, 0, 1); p.charge = c.charge;
      if (c.charge >= 1 && !c.chargeFull) {
        c.chargeFull = true; e.flash = 0.6;
        G.audio.play(c.heavy ? 'charge_full' : 'tick', { x: e.x, y: e.y });
      }
      if (c.aimExplicit || mag > 0) turnToward(e, c.aim, 14 * dt);
      scale = b.drawMove * (c.heavy ? 0.7 : 1);
      setAnim(e, 'draw');
      const m = animMeta(e); e.animFrame = c.charge * ((m ? m.frames : 4) - 1);
      if (c.released && c.chargeT >= b.drawMin) loose(e, c);
      break;
    }
    case 'dodge': {
      c.t += dt;
      const u = c.t / DODGE_T;
      if (u >= 1) {
        c.state = 'idle'; e.vx = c.dodgeX * TOP_SPEED * 0.5; e.vy = c.dodgeY * TOP_SPEED * 0.5;
        // landing: a low skid of dust thrown forward along the roll (splash in water)
        const wetL = (flagsAt(G.area, e.x, e.y) & T_WATER) !== 0;
        G.fx.burst(wetL ? 'splash' : 'dust', e.x, e.y, 0.04, wetL ? 5 : 4, { speed: 1.5, dirX: c.dodgeX, dirY: c.dodgeY, spread: 1.4, up: wetL ? 1.4 : 0.3, life: 0.32 });
        break;
      }
      const sp = (DODGE_DIST / DODGE_T) * 1.5 * (1 - u * u);
      override = true; ovx = c.dodgeX * sp; ovy = c.dodgeY * sp;
      setAnim(e, 'dodge');
      const m = animMeta(e); e.animFrame = u * ((m ? m.frames : 6) - 0.01);
      break;
    }
    case 'flask': {
      c.t += dt;
      e.hp = Math.min(e.maxHp, e.hp + c.healRate * dt);
      scale = 0.45;
      if ((G.time.step & 15) === 0) G.fx.burst('heart', e.x, e.y, 1.2, 1, { speed: 0.4, up: 1.2 });
      if (mag > 0) e.facing = Math.atan2(c.mvy, c.mvx);
      setAnim(e, 'flask'); tickAnim(e, dt);
      if (c.t >= FLASK_T) c.state = 'idle';
      break;
    }
    case 'cast': {
      const d = c.art!;
      c.t += dt; scale = 0.15;
      if (!c.artFired && c.t >= d.cast) {
        c.artFired = true;
        const s = p.arts[c.artSlot];
        p.flame = Math.max(0, p.flame - d.cost);
        if (s) { s.cd = d.cooldown; s.cdMax = d.cooldown; }
        G.audio.play(d.sfx, { x: e.x, y: e.y });
        fireArt(e, d, e.facing);
      } else if (!c.artFired && (c.aimExplicit || mag > 0)) turnToward(e, c.aim, 6 * dt);
      setAnim(e, d.anim || 'cast');
      phaseFrame(e, c.artFired ? 2 : 0, c.artFired ? c.t - d.cast : c.t, d.cast, 0, d.recovery);
      if (c.t >= d.cast + d.recovery) { c.state = 'idle'; c.art = null; }
      break;
    }
    case 'hurt': {
      scale = 0;
      setAnim(e, 'hurt'); tickAnim(e, dt);
      break;
    }
  }

  // ---- movement: snappy approach to the requested velocity, or an authored burst (roll / lunge)
  const a = G.area;
  const tdef = G.tiles[tileAt(a, e.x, e.y)];
  const tileMul = tdef ? tdef.speed : 1;
  if (override) { e.vx = ovx; e.vy = ovy; }
  else {
    const sp = TOP_SPEED * scale * tileMul * e.speedMul * mag;
    const tx = c.mvx * sp, ty = c.mvy * sp;
    let dx = tx - e.vx, dy = ty - e.vy;
    const dl = Math.hypot(dx, dy);
    if (dl > 0) {
      // reversing uses the faster rate so 180° turns are instant-feeling
      const opposing = e.vx * tx + e.vy * ty < 0;
      const rate = (sp > 0 ? ACCEL : DECEL) * (opposing ? 2.2 : 1) * dt;
      if (dl <= rate) { e.vx = tx; e.vy = ty; } else { dx /= dl; dy /= dl; e.vx += dx * rate; e.vy += dy * rate; }
    }
  }
  // soft tether: never walk off the shared screen (movement toward the edge fades to nothing)
  if (S.tetherN > 1 && p.local) tether(e);
  e.x += (e.vx + e.kx) * dt; e.y += (e.vy + e.ky) * dt;
  const kd = Math.max(0, 1 - 9 * dt); e.kx *= kd; e.ky *= kd;

  // ---- footsteps + terrain
  const speed = Math.hypot(e.vx, e.vy);
  if (speed > 0.5 && c.state !== 'dodge') {
    c.stepAcc += speed * dt;
    if (c.stepAcc >= 1.25) {
      c.stepAcc = 0;
      const wet = (flagsAt(a, e.x, e.y) & T_WATER) !== 0;
      G.audio.play(tdef ? tdef.step : 'step_dirt', { x: e.x, y: e.y, vol: p.lanternOn ? 0.5 : 0.3 });
      if (wet) { G.fx.burst('splash', e.x, e.y, 0.05, 4, { speed: 1.2, up: 1.4 }); applyStatus(e, 'wet', 6); }
      else {
        // a puff per footfall, by terrain: leaves off grass, dust elsewhere (one particle; two at a sprint)
        const grass = !!tdef && tdef.step.indexOf('grass') >= 0;
        G.fx.burst(grass ? 'leaf' : 'dust', e.x - e.vx * 0.04, e.y - e.vy * 0.04, 0.03, speed > TOP_SPEED ? 2 : 1, { speed: grass ? 0.9 : 0.4, up: grass ? 0.9 : 0.2, life: 0.35 });
      }
    }
  }
}

function tether(e: Ent): void {
  const vw = G.renderer ? G.renderer.viewW || 480 : 480, vh = G.renderer ? G.renderer.viewH || 270 : 270;
  const lx = vw * 0.5 * 0.85, ly = vh * 0.5 * 0.82, band = 24;
  const dx = wsx(e.x, e.y) - S.cx, dy = wsy(e.x, e.y) - S.cy;
  let svx = (e.vx - e.vy) * 16, svy = (e.vx + e.vy) * 8;
  let changed = false;
  if (dx > lx - band && svx > 0) { svx *= clamp((lx - dx) / band, 0, 1); changed = true; }
  else if (dx < -lx + band && svx < 0) { svx *= clamp((lx + dx) / band, 0, 1); changed = true; }
  if (dy > ly - band && svy > 0) { svy *= clamp((ly - dy) / band, 0, 1); changed = true; }
  else if (dy < -ly + band && svy < 0) { svy *= clamp((ly + dy) / band, 0, 1); changed = true; }
  if (changed) { const a = svx / 16, b = svy / 8; e.vx = (a + b) * 0.5; e.vy = (b - a) * 0.5; }
}
