// Combat resolution: hit shapes, the damage pipeline (Sim.damage), statuses, projectiles, explosions.
import { G, angDiff, clamp } from '../core/game';
import {
  TEAM_PLAYER, TEAM_FOLK, TEAM_GLOAM, TEAM_BEAST, SOLID_SHOT, T_WATER,
  type DamageInfo, type Entity,
} from '../core/types';
import type { Ent, DamageType, StatusInst } from './types';
import { statusDef, projDef, type ProjDef } from './defs';
import { S, PERFECT_T } from './state';
import { makeEntity, addEntity, entityById, query, flagsAt, pickFrame, isChar } from './world';
import { perfectDodge, addFlame, spendStamina, playerFlinch } from './player';
import { goDown } from './party';
import { mobDie, mobOnHit } from './mob';
import { igniteTile } from './env';
import type { FxX } from '../render/fx';

declare module '../core/types' {
  interface DamageInfo {
    /** blocks only soak 40% and cost double stamina */
    guardBreak?: boolean;
    noParry?: boolean;
    /** damage-over-time tick / environmental: no hit-stop, shake, sfx or flinch */
    silent?: boolean;
    /** ranged / indirect: the source is not frozen by hit-stop */
    ranged?: boolean;
    /** status to apply if the hit lands */
    status?: { id: string; dur: number; chance?: number };
  }
  interface Entity {
    /** props that can be smashed by attacks (barrels, crates) */
    breakable?: boolean;
  }
}

// ------------------------------------------------------------------ teams
export function hostileTeams(ta: number, tb: number): boolean {
  if (ta === tb || ta === 0 || tb === 0) return false;
  if ((ta === TEAM_PLAYER && tb === TEAM_FOLK) || (ta === TEAM_FOLK && tb === TEAM_PLAYER)) return false;
  return true;
}
export function hostile(a: Entity, b: Entity): boolean { return hostileTeams(a.team, b.team); }
/** Can an attack from `team` land on `t`? (enemies, training dummies, breakable props) */
export function canHit(team: number, t: Entity): boolean {
  if (t.dead || t.remove) return false;
  if (t.breakable) return true;
  if (!isChar(t)) return false;
  if (t.mob && t.mob.def.flags && t.mob.def.flags.dummy) return team === TEAM_PLAYER;
  if (t.player && t.player.downed) return false;
  return hostileTeams(team, t.team);
}

// ------------------------------------------------------------------ hit shapes
/** Does an attack shape anchored at (ax, ay) facing `ang` overlap the target's hurt circle? */
export function shapeHit(shape: string, ax: number, ay: number, ang: number, arc: number, range: number, width: number, t: Entity): boolean {
  const dx = t.x - ax, dy = t.y - ay, r = t.radius;
  const d2 = dx * dx + dy * dy;
  if (shape === 'circle') { const m = range + r; return d2 <= m * m; }
  if (shape === 'arc') {
    const m = range + r;
    if (d2 > m * m) return false;
    const d = Math.sqrt(d2);
    if (d <= r + 0.25) return true;
    const slack = Math.asin(Math.min(1, r / d));
    return Math.abs(angDiff(ang, Math.atan2(dy, dx))) <= arc * 0.5 + slack;
  }
  // thrust / line / shot: capsule along the facing
  const c = Math.cos(ang), s = Math.sin(ang);
  const along = dx * c + dy * s, perp = Math.abs(dy * c - dx * s);
  return along >= -r && along <= range + r && perp <= width + r;
}

// ------------------------------------------------------------------ statuses
export function hasStatus(e: Ent, id: string): boolean {
  const st = e.statuses;
  for (let i = 0; i < st.length; i++) if (st[i].id === id) return true;
  return false;
}
export function removeStatus(e: Ent, id: string): void {
  const st = e.statuses;
  for (let i = 0; i < st.length; i++) {
    if (st[i].id !== id) continue;
    endStatus(e, st[i]); st.splice(i, 1);
    return;
  }
}
function endStatus(e: Ent, inst: StatusInst): void {
  const d = statusDef(inst.id);
  if (d) {
    if (d.light && e.light === d.light) e.light = null;
    if (d.tint !== undefined && e.tint === d.tint) e.tint = 0xffffff;
  }
  G.events.emit('status', { target: e, id: inst.id, on: false });
}
/** Apply (or refresh) a status. Returns false if the target is immune / it was cancelled out. */
export function applyStatus(e: Ent, id: string, dur?: number, src?: Ent | null, noChain = false): boolean {
  const d = statusDef(id);
  if (!d || e.dead || e.remove) return false;
  if (e.mob && e.mob.def.weak && d.dtype && e.mob.def.weak[d.dtype] === 0) return false;
  if (d.blockedBy) for (let i = 0; i < d.blockedBy.length; i++) {
    if (!hasStatus(e, d.blockedBy[i])) continue;
    // fire meets water: both fizzle a little
    if (id === 'burning') G.fx.burst('smoke', e.x, e.y, 0.8, 4, { speed: 0.6, up: 1 });
    return false;
  }
  if (d.cancels) for (let i = 0; i < d.cancels.length; i++) removeStatus(e, d.cancels[i]);
  const t = dur ?? d.dur;
  const st = e.statuses;
  let inst: StatusInst | null = null;
  for (let i = 0; i < st.length; i++) if (st[i].id === id) { inst = st[i]; break; }
  const fresh = !inst;
  if (inst) { if (t > inst.t) inst.t = t; if (src) inst.src = src.id; }
  else { inst = { id, t, tick: 0, src: src ? src.id : 0 }; st.push(inst); }
  if (fresh) {
    if (d.light && !e.light) e.light = d.light;
    if (d.tint !== undefined && e.tint === 0xffffff) e.tint = d.tint;
    G.events.emit('status', { target: e, id, on: true });
    // --- interplay (simulationist: oil + fire, water + lightning)
    if (id === 'burning') {
      if (hasStatus(e, 'oiled')) {
        removeStatus(e, 'oiled');
        explode(e.x, e.y, 1.9, 16, 'fire', src || null, 0, e);
      } else G.audio.play('fire_start', { x: e.x, y: e.y, vol: 0.6 });
    } else if (id === 'shocked') {
      G.audio.play('shock', { x: e.x, y: e.y });
      G.fx.burst('spark', e.x, e.y, 0.8, 8, { speed: 3, color: 0xbfe8ff });
      if (!e.player && !(e.mob && e.mob.def.flags && e.mob.def.flags.noStagger)) e.stagger = Math.max(e.stagger, 0.3);
      if (!noChain && hasStatus(e, 'wet')) {
        // conducts through the wet: jumps to soaked neighbours once
        const n = query(e.x, e.y, 2.6, S.buf2);
        for (let i = 0; i < n; i++) {
          const o = S.buf2[i] as Ent;
          if (o === e || !isChar(o) || !hasStatus(o, 'wet')) continue;
          applyStatus(o, 'shocked', t, src, true);
          applyDamage(o, { amount: 6, type: 'shock', src: src || null, x: o.x, y: o.y, dirX: 0, dirY: 0, silent: true, ranged: true });
        }
      }
    } else if (id === 'chilled') G.audio.play('freeze', { x: e.x, y: e.y, vol: 0.5 });
  }
  return true;
}

/** Tick statuses, recompute speedMul, mirror to the HUD list for players. */
export function updateStatuses(e: Ent, dt: number): void {
  const st = e.statuses;
  let speed = 1;
  for (let i = st.length - 1; i >= 0; i--) {
    const inst = st[i], d = statusDef(inst.id);
    inst.t -= dt;
    if (!d || inst.t <= 0) { endStatus(e, inst); st.splice(i, 1); continue; }
    if (d.speedMul !== undefined) speed *= d.speedMul;
    if (d.dps) {
      inst.tick += dt;
      const every = d.tick || 0.5;
      if (inst.tick >= every) {
        inst.tick -= every;
        applyDamage(e, { amount: d.dps * every, type: d.dtype || 'true', src: entityById(inst.src), x: e.x, y: e.y, dirX: 0, dirY: 0, silent: true, ranged: true });
        if (d.particle) G.fx.burst(d.particle as 'ember', e.x, e.y, e.height * 0.5, 3, { speed: 0.8, up: 1.6, spread: 3.2 });
        if (inst.id === 'burning') {
          const fl = flagsAt(G.area, e.x, e.y);
          if (fl & T_WATER) { inst.t = 0; G.fx.burst('smoke', e.x, e.y, 0.6, 5, { speed: 0.5, up: 1.2 }); }
          else if (G.rng.chance(0.22)) igniteTile(G.area, Math.floor(e.x), Math.floor(e.y));
        }
      }
    }
  }
  e.speedMul = speed;
  const p = e.player;
  if (p) {
    const hs = p.statuses;
    if (hs.length > st.length) hs.length = st.length;
    for (let i = 0; i < st.length; i++) {
      const inst = st[i];
      let h = hs[i];
      if (!h) { h = { id: '', icon: '', t: 0, good: false }; hs.push(h); }
      if (h.id !== inst.id) { const d = statusDef(inst.id)!; h.id = inst.id; h.icon = d.icon; h.good = d.good; }
      h.t = inst.t;
    }
  }
}

// ------------------------------------------------------------------ stagger
export function staggerEnt(t: Ent, dur: number, by: Ent | null): void {
  if (t.dead) return;
  const m = t.mob;
  if (m) {
    const fl = m.def.flags;
    if (fl && fl.noStagger) dur *= 0.35;
    m.atk = null; m.engaging = false; m.gcd = Math.max(m.gcd, 0.35);
    m.moveX = 0; m.moveY = 0;
  }
  t.stagger = Math.max(t.stagger, dur);
  t.poise = t.maxPoise; t.poiseT = 0;
  applyStatus(t, 'staggered', dur, by);
  G.audio.play('stagger', { x: t.x, y: t.y });
  G.fx.burst('star', t.x, t.y, t.height + 0.2, 5, { speed: 1.2, up: 0.6 });
  G.events.emit('stagger', { target: t, by });
}

// ------------------------------------------------------------------ the damage pipeline
const HIT = { target: null as unknown as Entity, info: null as unknown as DamageInfo };
const KILL = { target: null as unknown as Entity, by: null as Entity | null };

function rumble(e: Entity | null, strong: number, weak: number, ms: number): void {
  if (!e || !e.player || !e.player.local || e.player.inputSlot < 0 || !G.settings.rumble) return;
  G.input.rumble(e.player.inputSlot, strong, weak, ms);
}
function shakeScale(): number { return 1 / Math.sqrt(Math.max(1, G.players.length)); }

/** Returns true if the hit landed (false: dodged / parried / immune). Sets info.blocked / parried / crit / killed. */
export function applyDamage(t: Ent, info: DamageInfo): boolean {
  if (t.dead || t.remove) return false;
  const src = info.src as Ent | null;
  const pc = t.ctl, ps = t.player, mob = t.mob;
  const isTrue = info.type === 'true';
  if (ps && ps.downed) return false;
  if (!isTrue || !info.silent) {
    if (t.iframes > 0) {
      if (pc && pc.state === 'dodge' && pc.t <= PERFECT_T && !pc.perfect && src && src !== t && !info.silent) perfectDodge(t, src);
      return false;
    }
    if (pc && pc.mercy > 0 && !info.silent) return false;
  }
  let amount = info.amount;
  let knock = info.knock === undefined ? (info.silent ? 0 : 2) : info.knock;
  let poiseDmg = info.poise === undefined ? amount * 0.5 : info.poise;

  // ---- guard: block / parry (players)
  if (pc && ps && pc.state === 'block' && !info.silent && !isTrue) {
    const w = pc.weapon;
    let ang: number;
    if (info.dirX !== 0 || info.dirY !== 0) ang = Math.atan2(-info.dirY, -info.dirX);
    else if (src) ang = Math.atan2(src.y - t.y, src.x - t.x);
    else ang = t.facing;
    if (Math.abs(angDiff(t.facing, ang)) <= w.blockArc * 0.5) {
      if (pc.parryT <= w.parryWindow && !info.noParry) {
        info.parried = true;
        t.freeze = Math.max(t.freeze, 0.11);
        pc.mercy = Math.max(pc.mercy, 0.3);
        ps.stamina = Math.min(ps.maxStamina, ps.stamina + 18); pc.stamDelay = 0; pc.winded = false;
        addFlame(t, 1);
        if (src && !info.ranged) { src.freeze = Math.max(src.freeze, 0.11); staggerEnt(src, 1.5, t); src.flash = 1; src.shake = 5; src.kx -= info.dirX * 2.5; src.ky -= info.dirY * 2.5; }
        const mx = src && !info.ranged ? (t.x + src.x) * 0.5 : t.x + Math.cos(t.facing) * 0.5, my = src && !info.ranged ? (t.y + src.y) * 0.5 : t.y + Math.sin(t.facing) * 0.5;
        G.fx.burst('spark', mx, my, 0.9, 14, { speed: 4.5, color: 0xffe9a8 });
        G.fx.burst('light', mx, my, 0.9, 6, { speed: 1.5 });
        G.fx.burst('star', mx, my, 1.0, 8, { speed: 3.2, up: 1.2 });
        (G.fx as FxX).impact(mx, my, 0.9, 0xffe08a, 9);
        t.flash = Math.max(t.flash, 0.7);
        G.fx.screenFlash(0xfff0c8, 0.24, 0.16);
        G.fx.shake(0.34 * shakeScale(), -info.dirX, -info.dirY);
        G.fx.floatText('PARRY', t.x, t.y, t.height + 0.35, 0xffe08a, { big: true, life: 0.7 });
        G.audio.play('parry', { x: t.x, y: t.y });
        G.audio.play('hit_weight', { x: t.x, y: t.y, pitch: 1.2 });
        rumble(t, 0.5, 0.9, 110);
        G.events.emit('parry', { player: t, attacker: src });
        HIT.target = t; HIT.info = info; G.events.emit('hit', HIT);
        return false;
      }
      info.blocked = true;
      const gb = !!info.guardBreak;
      const cost = Math.max(6, amount * w.blockStamina) * (gb ? 2 : 1);
      const had = ps.stamina;
      spendStamina(t, cost);
      amount *= 1 - (gb ? w.blockReduce * 0.5 : w.blockReduce);
      knock *= 0.35; poiseDmg = 0;
      G.audio.play('block', { x: t.x, y: t.y });
      G.fx.burst('spark', t.x + Math.cos(ang) * 0.4, t.y + Math.sin(ang) * 0.4, 0.9, 8, { speed: 3.4, dirX: Math.cos(ang), dirY: Math.sin(ang), spread: 2.2, color: 0xcfe4ff });
      (G.fx as FxX).impact(t.x + Math.cos(ang) * 0.4, t.y + Math.sin(ang) * 0.4, 0.9, 0xcfe4ff, 5);
      if (had - cost <= 0) {
        // guard crushed
        G.audio.play('guard_break', { x: t.x, y: t.y });
        playerFlinch(t, 0.7);
        G.fx.shake(0.3 * shakeScale());
      }
    }
  }

  // ---- multipliers
  if (mob) {
    const wk = mob.def.weak;
    if (wk) { const m = wk[info.type]; if (m !== undefined) amount *= m; }
    if (t.stagger > 0 && !info.silent) { amount *= 1.5; info.crit = true; }
  }
  const st = t.statuses;
  for (let i = 0; i < st.length; i++) {
    const d = statusDef(st[i].id);
    if (d && d.taken) { const m = d.taken[info.type]; if (m !== undefined) amount *= m; }
  }
  if (ps && pc) amount *= S.dmgTaken * pc.defMul;
  if (amount <= 0 && !info.blocked) { if (!info.silent) G.fx.floatText('immune', t.x, t.y, t.height + 0.3, 0x9aa0b8); return false; }
  info.amount = amount;

  // ---- apply
  t.hp -= amount;
  const fl = mob ? mob.def.flags : undefined;
  if (fl && fl.immortal && t.hp < 1) t.hp = 1;
  const killed = t.hp <= 0;
  if (killed) { t.hp = 0; info.killed = true; }

  // knockback
  if (knock > 0 && t.mass > 0 && !(fl && fl.noKnock)) {
    const k = (mob ? knock * 1.45 : knock) / t.mass;
    t.kx += info.dirX * k; t.ky += info.dirY * k;
  }

  if (!info.silent) {
    // per-entity hit-stop — never the world
    // light 42 ms, heavy 75 ms, +17 crit, +42 on the killing blow (cap 125 ms); big bodies hold a touch longer
    let stop = info.heavy ? 0.075 : 0.042;
    if (info.crit) stop += 0.017;
    if (t.mass >= 2 || t.mass <= 0) stop += 0.008;
    if (killed) stop += 0.042;
    if (info.ranged) stop *= 0.6;
    if (info.blocked) stop = 0.05;
    if (ps) stop = Math.max(stop, 0.058);
    if (stop > 0.125) stop = 0.125;
    t.freeze = Math.max(t.freeze, stop);
    if (src && !info.ranged && !src.dead) src.freeze = Math.max(src.freeze, stop);
    t.flash = 1; t.shake = killed ? 5 : info.heavy || info.crit ? 4 : 2.5;

    // particles + sound by what was struck
    const hz = t.height * 0.55;
    const team = t.team;
    const armored = !!mob && (mob.def.hitSfx === 'hit_armor' || (!!mob.def.weak && mob.def.weak.phys !== undefined && mob.def.weak.phys < 1));
    const FXX = G.fx as FxX;
    if (info.blocked) { /* sparks already thrown */ }
    else if (t.breakable || (fl && fl.dummy)) { G.fx.burst('dust', t.x, t.y, hz, 5, { speed: 2, dirX: info.dirX, dirY: info.dirY, spread: 1.2 }); G.fx.burst('shard', t.x, t.y, hz, 3, { speed: 2.5, dirX: info.dirX, dirY: info.dirY, spread: 1 }); }
    else if (team === TEAM_GLOAM) G.fx.burst('gloam', t.x, t.y, hz, info.heavy ? 12 : 7, { speed: 3, dirX: info.dirX, dirY: info.dirY, spread: 1.1 });
    else G.fx.burst('blood', t.x, t.y, hz, info.heavy ? 10 : 6, { speed: 3, dirX: info.dirX, dirY: info.dirY, spread: 0.9 });
    if (!info.blocked) {
      G.fx.burst('spark', t.x, t.y, hz, armored ? 9 : info.crit ? 8 : 3, { speed: armored ? 5 : 4, dirX: info.dirX, dirY: info.dirY, spread: 1.4, color: armored ? 0xdfe8f5 : undefined });
      if (armored) G.fx.burst('shard', t.x, t.y, hz, 3, { speed: 3, dirX: info.dirX, dirY: info.dirY, spread: 1.2 });
      // the contact point sits between the two bodies, on the victim's near side
      FXX.impact(t.x - info.dirX * t.radius * 0.6, t.y - info.dirY * t.radius * 0.6, hz,
        ps ? 0xff7a7a : armored ? 0xdfe8f5 : info.crit ? 0xffd27a : team === TEAM_GLOAM ? 0xd9c4ff : 0xfff0c8, killed || info.heavy || info.crit ? 8 : 5);
    }
    if (!info.blocked) {
      let sfx = info.crit ? 'hit_crit' : mob && mob.def.hitSfx ? mob.def.hitSfx : t.breakable ? 'hit_wood' : team === TEAM_GLOAM ? 'hit_gloam' : 'hit_flesh';
      if (ps) sfx = 'hurt';
      G.audio.play(sfx, { x: t.x, y: t.y, pitch: info.heavy ? 0.85 : 1 });
      if ((info.heavy || info.crit) && !killed && !ps) G.audio.play('hit_weight', { x: t.x, y: t.y, pitch: info.crit ? 1.1 : 0.9 });
    }
    const sc = shakeScale();
    if (ps) {
      G.fx.shake((info.heavy ? 0.45 : 0.3) * sc, info.dirX, info.dirY);
      if (ps.local) {
        // pain reads at the screen edge; the centre (the fight) stays clear
        if (!info.blocked) { FXX.edge(0xc7283e, info.heavy ? 0.85 : 0.65, info.heavy ? 0.5 : 0.38); G.fx.screenFlash(0x9c2338, 0.07, 0.12); }
        else FXX.edge(0x8fb4e8, 0.3, 0.2);
      }
      rumble(t, info.blocked ? 0.4 : 1, info.blocked ? 0.3 : 0.6, info.blocked ? 70 : 150);
    } else {
      G.fx.shake((killed ? 0.38 : info.heavy ? 0.36 : info.crit ? 0.27 : 0.17) * sc, info.dirX, info.dirY);
      if (info.heavy) rumble(src, 0.7, 0.4, 90); else rumble(src, 0, 0.4, 40);
    }
    if (G.settings.damageNumbers && amount >= 0.5) {
      G.fx.floatText(String(Math.round(amount)), t.x, t.y, t.height + 0.25, info.crit ? 0xffd27a : ps ? 0xff7a7a : 0xf0ead8, info.crit ? { big: true } : undefined);
    }
  } else if (amount > 0) {
    t.flash = Math.max(t.flash, 0.45);
  }

  // ---- reactions
  if (!killed) {
    if (mob) {
      mobOnHit(t, info);
      if (!info.silent && t.stagger <= 0) {
        t.poise -= poiseDmg; t.poiseT = 2.5;
        if (t.poise <= 0) staggerEnt(t, mob.def.staggerTime ?? 0.55, src);
      }
    } else if (pc && !info.silent && !info.blocked) {
      const armor = pc.state === 'attack' && pc.move && pc.move.armor && pc.phase < 2 ? pc.move.armor : 0;
      if (poiseDmg > armor) playerFlinch(t, info.heavy ? 0.34 : 0.2);
      pc.mercy = Math.max(pc.mercy, 0.4);
      pc.combatT = 0;
    }
    if (info.status && (info.status.chance === undefined || G.rng.chance(info.status.chance))) applyStatus(t, info.status.id, info.status.dur, src);
    if (info.type === 'fire' && !info.silent && !info.blocked) applyStatus(t, 'burning', undefined, src);
    else if (info.type === 'shock' && !info.silent && !info.blocked) applyStatus(t, 'shocked', undefined, src);
    else if (info.type === 'frost' && !info.silent && !info.blocked) applyStatus(t, 'chilled', undefined, src);
  }

  // attacker rewards
  if (src && src.ctl && src.player && !info.silent && src !== t && (mob || t.player)) {
    const sc2 = src.ctl;
    sc2.combatT = 0; sc2.swingHit = true;
    if (++sc2.flameHits >= 4) { sc2.flameHits = 0; addFlame(src, 1); }
  }

  HIT.target = t; HIT.info = info; G.events.emit('hit', HIT);
  if (killed) {
    if (ps) goDown(t);
    else if (mob) mobDie(t, src, info);
    else { t.dead = true; t.remove = true; G.fx.burst('shard', t.x, t.y, 0.5, 10, { speed: 3 }); G.audio.play('hit_wood', { x: t.x, y: t.y, pitch: 0.7 }); }
    KILL.target = t; KILL.by = src; G.events.emit('kill', KILL);
  }
  return true;
}

// ------------------------------------------------------------------ explosions
const EXP: DamageInfo = { amount: 0, type: 'fire', src: null, x: 0, y: 0, dirX: 0, dirY: 0 };
/** Radial blast. team 0 = hurts everyone (oil, barrels); otherwise only what `team` may hit. */
export function explode(x: number, y: number, radius: number, dmg: number, type: DamageType, src: Ent | null, team: number, skip?: Ent): void {
  G.audio.play('explode', { x, y });
  G.fx.burst('ember', x, y, 0.5, 26, { speed: 5, up: 2.5 });
  G.fx.burst('smoke', x, y, 0.6, 10, { speed: 1.5, up: 1.5 });
  G.fx.burst('light', x, y, 0.8, 8, { speed: 2 });
  G.fx.shake(0.6 * shakeScale());
  const buf: Entity[] = [];
  const n = query(x, y, radius, buf);
  for (let i = 0; i < n; i++) {
    const t = buf[i] as Ent;
    if (t === skip) continue;
    if (team === 0 ? !(isChar(t) || t.breakable) : !canHit(team, t)) continue;
    const dx = t.x - x, dy = t.y - y, d = Math.hypot(dx, dy) || 1;
    const fall = 1 - 0.5 * clamp(d / radius, 0, 1);
    EXP.amount = dmg * fall; EXP.type = type; EXP.src = src; EXP.x = t.x; EXP.y = t.y; EXP.dirX = dx / d; EXP.dirY = dy / d;
    EXP.heavy = true; EXP.ranged = true; EXP.poise = 30 * fall; EXP.knock = 6 * fall;
    EXP.crit = false; EXP.blocked = false; EXP.parried = false; EXP.killed = false; EXP.noParry = true;
    applyDamage(t, EXP);
  }
  if (type === 'fire') {
    const tx = Math.floor(x), ty = Math.floor(y);
    igniteTile(G.area, tx, ty); igniteTile(G.area, tx + 1, ty); igniteTile(G.area, tx, ty + 1); igniteTile(G.area, tx - 1, ty); igniteTile(G.area, tx, ty - 1);
  }
}

// ------------------------------------------------------------------ projectiles
export interface ShotOpts { speed?: number; pierce?: number; crit?: boolean; heavy?: boolean; poise?: number; knock?: number; dtype?: DamageType; life?: number }
export function spawnProjectile(defId: string, owner: Ent, x: number, y: number, angle: number, dmg: number, o?: ShotOpts): Ent | null {
  const d = projDef(defId);
  if (!d) return null;
  const e = makeEntity('proj', defId, x, y);
  const sp = (o && o.speed) || d.speed;
  e.vx = Math.cos(angle) * sp; e.vy = Math.sin(angle) * sp; e.facing = angle;
  e.z = d.z ?? 0.85; e.radius = d.radius; e.team = owner.team;
  e.frame = pickFrame(d.frames); e.light = d.light || null; e.emissive = !!d.light; e.shadow = 0.12;
  e.proj = {
    def: d, owner: owner.id, team: owner.team, dmg, dtype: (o && o.dtype) || d.dtype,
    poise: (o && o.poise) ?? dmg * 0.5, knock: (o && o.knock) ?? 2.5,
    pierce: (o && o.pierce) ?? d.pierce, life: (o && o.life) || d.life, crit: !!(o && o.crit), heavy: !!(o && o.heavy),
    hitIds: [], hitN: 0,
  };
  return addEntity(e);
}

const PINFO: DamageInfo = { amount: 0, type: 'phys', src: null, x: 0, y: 0, dirX: 0, dirY: 0 };
function projImpact(e: Ent, d: ProjDef, wall: boolean): void {
  const p = e.proj!;
  e.remove = true;
  G.audio.play(d.hitSfx, { x: e.x, y: e.y, vol: wall ? 0.6 : 1 });
  G.fx.burst(d.ignite ? 'ember' : 'spark', e.x, e.y, e.z, wall ? 5 : 3, { speed: 2.5, dirX: -e.vx, dirY: -e.vy, spread: 1.6 });
  if (d.explode) explode(e.x, e.y, d.explode.radius, d.explode.dmg, p.dtype, entityById(p.owner), p.team);
  if (d.ignite) igniteTile(G.area, Math.floor(e.x), Math.floor(e.y));
}
export function updateProjectile(e: Ent, dt: number): void {
  const p = e.proj!, d = p.def;
  p.life -= dt; e.age += dt;
  if (p.life <= 0) { e.remove = true; G.fx.burst('dust', e.x, e.y, e.z * 0.5, 2, { speed: 0.6 }); return; }
  const px = e.x, py = e.y;
  e.x += e.vx * dt; e.y += e.vy * dt;
  if (flagsAt(G.area, e.x, e.y) & SOLID_SHOT) { e.x = px; e.y = py; projImpact(e, d, true); return; }
  if (d.trail && ((G.time.step + e.id) & 3) === 0) G.fx.burst(d.trail as 'ember', e.x, e.y, e.z, 1, { speed: 0.3, color: d.trailColor, life: 0.25 });
  const sp = Math.hypot(e.vx, e.vy) || 1, ux = e.vx / sp, uy = e.vy / sp;
  const n = query(e.x, e.y, d.radius, S.buf);
  for (let i = 0; i < n; i++) {
    const t = S.buf[i] as Ent;
    if (t.id === p.owner || !canHit(p.team, t)) continue;
    let seen = false;
    for (let k = 0; k < p.hitN; k++) if (p.hitIds[k] === t.id) { seen = true; break; }
    if (seen) continue;
    PINFO.amount = p.dmg * (p.crit ? 1.6 : 1); PINFO.type = p.dtype; PINFO.src = entityById(p.owner);
    PINFO.x = e.x; PINFO.y = e.y; PINFO.dirX = ux; PINFO.dirY = uy;
    PINFO.crit = p.crit; PINFO.heavy = p.heavy; PINFO.poise = p.poise; PINFO.knock = p.knock;
    PINFO.ranged = true; PINFO.blocked = false; PINFO.parried = false; PINFO.killed = false; PINFO.backstab = false;
    PINFO.status = d.status;
    const landed = applyDamage(t, PINFO);
    if (PINFO.parried) {
      // batted straight back at whoever loosed it
      e.vx = -e.vx * 1.25; e.vy = -e.vy * 1.25; e.facing += Math.PI;
      p.team = t.team; p.owner = t.id; p.hitN = 0; p.dmg *= 1.5; p.life = Math.max(p.life, 1.2);
      return;
    }
    if (!landed) continue;      // rolled through it
    p.hitIds[p.hitN++] = t.id;
    if (p.pierce-- <= 0) { projImpact(e, d, false); return; }
  }
}
