// One brain per creature; each asks its ONE question (bible §7). Shared machinery is in ./core.
import { G, angDiff, clamp } from '../core/game';
import { TEAM_RIVAL, type DamageInfo, type Entity } from '../core/types';
import type { Ent } from '../sim/types';
import { registerBrain, mobAttack, mobReady, spawnMob, type Brain } from '../sim/mob';
import { applyDamage, applyStatus, hasStatus, staggerEnt } from '../sim/combat';
import { entityById, walkable, los } from '../sim/world';
import { setLit } from '../sim/interact';
import { setLantern } from '../sim/player';
import { isBurning } from '../sim/env';
import {
  BUF, dist, rnd, emote, noise, litLamps, isDark, lampLightAt, clearPath, moveTo, moveAway, stop, orbit, requestAttack, releaseAttack, isAlpha,
  initMem, tick, sense, idle, melee, ranged, nearestPlayer, alphaFell,
} from './core';

const EXTRA: DamageInfo = { amount: 0, type: 'true', src: null, x: 0, y: 0, dirX: 0, dirY: 0 };
function trueDamage(t: Ent, amount: number, src: Entity | null, type: DamageInfo['type'] = 'true', silent = true): void {
  EXTRA.amount = amount; EXTRA.type = type; EXTRA.src = src; EXTRA.x = t.x; EXTRA.y = t.y; EXTRA.dirX = 0; EXTRA.dirY = 0;
  EXTRA.silent = silent; EXTRA.knock = 0; EXTRA.poise = 0; EXTRA.heavy = false; EXTRA.crit = false; EXTRA.blocked = false; EXTRA.parried = false;
  EXTRA.killed = false; EXTRA.status = undefined; EXTRA.guardBreak = false; EXTRA.noParry = true; EXTRA.backstab = false; EXTRA.ranged = false;
  applyDamage(t, EXTRA);
}
/** Was the hit taken on the front (within `half` radians of the facing)? */
function frontal(e: Ent, info: DamageInfo, half: number): boolean {
  let a: number;
  if (info.dirX || info.dirY) a = Math.atan2(-info.dirY, -info.dirX);
  else if (info.src) a = Math.atan2(info.src.y - e.y, info.src.x - e.x);
  else return false;
  return Math.abs(angDiff(e.facing, a)) <= half;
}
/** Give back part of a hit that the body already applied (guards, wards). */
function refund(e: Ent, info: DamageInfo, frac: number): void {
  e.hp = Math.min(e.maxHp, e.hp + info.amount * frac);
  e.poise = Math.min(e.maxPoise, e.poise + (info.poise === undefined ? info.amount * 0.5 : info.poise));
}
function countNear(e: Entity, def: string, r: number): number {
  const n = G.sim.query(e.x, e.y, r, BUF); let c = 0;
  for (let i = 0; i < n; i++) if (BUF[i].def === def && !BUF[i].dead && BUF[i] !== e) c++;
  return c;
}
/** nearest live mob passing `ok` within r (allocation-free) */
function nearestMob(e: Entity, r: number, ok: (o: Ent) => boolean): Ent | null {
  const n = G.sim.query(e.x, e.y, r, BUF); let best: Ent | null = null, bd = 1e9;
  for (let i = 0; i < n; i++) {
    const o = BUF[i] as Ent;
    if (o === e || !o.mob || o.dead || !ok(o)) continue;
    const d = dist(o, e);
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}

/** Standard shell: housekeeping → senses → idle or combat; attack tokens released when an attack ends or the mob staggers. */
function mk(combat: (e: Ent, t: Ent, dt: number) => void, extra?: Partial<Brain>, pre?: (e: Ent, dt: number) => boolean): Brain {
  return {
    init: initMem,
    think(e, dt) {
      tick(e, dt);
      if (pre && pre(e, dt)) return;
      const t = sense(e, dt);
      if (!t) { idle(e, dt); return; }
      combat(e, t, dt);
    },
    onAttackEnd(e) { releaseAttack(e); const mem = e.mob!.mem; mem.ph = 2; mem.t = rnd(0.6, 1.1); },
    onStagger(e) { releaseAttack(e); const mem = e.mob!.mem; mem.ph = 2; mem.t = 0.5; },
    onDeath(e) { releaseAttack(e); },
    ...extra,
  };
}

// ------------------------------------------------------------------ dimling — hovers at the rim of the lantern light, darts in from behind
const dimling = mk((e, t, dt) => {
  const m = e.mob!, mem = m.mem;
  if (m.fear > 0) {
    if (!mem.scat) { mem.scat = 1; emote(e, '!!', 0xb09cff); }
    releaseAttack(e); mem.ph = 0; moveAway(e, t.x, t.y, 1.35); return;
  }
  mem.scat = 0;
  if (mem.ph === 1 && !mem.dart) { mem.dart = 1; G.audio.play('telegraph', { x: e.x, y: e.y, vol: 0.45, pitch: 1.5 }); emote(e, '!', 0xff9a8a); }
  else if (mem.ph !== 1) mem.dart = 0;
  mem.bt = (mem.bt || 0) - dt;
  if (mem.bt <= 0) { mem.bt = 1 + (e.id % 5) * 0.1; mem.bold = countNear(e, 'husk', 7) > 0 ? 0.5 : 1; }   // a husk's false lamp emboldens them
  const lr = t.player && t.player.lanternOn && t.ctl ? t.ctl.lantern.radius : 0;
  const b = mem.bold || 1;
  // circle the rim of the lantern (wider and bolder when it is shuttered: they cannot see the edge), one darts at a time
  melee(e, t, dt, { ring: lr ? clamp(lr * 0.8, 3, 4.4) : 2.6, wait: [0.9 * b, 2.2 * b], burst: 1.45, circle: 0.55 });
});

// ------------------------------------------------------------------ mourner — slow bruiser; strong light turns it to salt-stone
const mourner = mk((e, t, dt) => {
  const mem = e.mob!.mem;
  if (mem.ph === 1 && !mem.moan) { mem.moan = 1; G.audio.play('wail', { x: e.x, y: e.y, vol: 0.5, pitch: 0.55 }); emote(e, '...', 0xb09cff); }
  else if (mem.ph !== 1) mem.moan = 0;
  // never circles, never backs off: it walks straight at you, so walk it into lamp light
  melee(e, t, dt, { ring: 1.5, wait: [0.5, 1.0], burst: 1 });
  if (mem.ph === 2) { mem.ph = 0; }
}, {
  anim(e) { return e.mob!.mem.stone > 0 ? 'stone' : ''; },
  onHit(e, info) {
    const mem = e.mob!.mem;
    if (!(mem.stone > 0) || info.silent || mem.re) return;
    if (info.heavy) {
      // salt-stone shatters under a heavy blow: x3
      mem.re = 1;
      G.fx.burst('shard', e.x, e.y, e.height * 0.6, 14, { speed: 4, color: 0xd8dce8 });
      G.audio.play('hit_stone', { x: e.x, y: e.y, pitch: 0.8 });
      G.fx.floatText('SHATTER', e.x, e.y, e.height + 0.5, 0xd8f0ff, { big: true });
      trueDamage(e, info.amount * 2, info.src);
      mem.re = 0;
    } else G.audio.play('hit_stone', { x: e.x, y: e.y, vol: 0.6 });
  },
}, (e, dt) => {
  const m = e.mob!, mem = m.mem;
  const lit = !!lampLightAt(e.x, e.y);
  if (lit || m.fear > 0) {
    if (!(mem.stone > 0)) { G.audio.play('freeze', { x: e.x, y: e.y, vol: 0.7 }); G.fx.burst('shard', e.x, e.y, e.height * 0.5, 6, { speed: 1.5, color: 0xd8dce8 }); emote(e, '!', 0xd8dce8); }
    mem.stone = Math.max(mem.stone || 0, lit ? 0.7 : Math.max(2.5, m.fear));
    m.fear = 0;
  }
  if (!(mem.stone > 0)) return false;
  mem.stone -= dt;
  applyStatus(e, 'petrified', 0.3, null);
  releaseAttack(e); mem.ph = 0; m.engaging = false; stop(e); m.face = e.facing;
  return true;
});

// ------------------------------------------------------------------ snuffer — ignores you, runs for the nearest lit lamp and puts it out
const SNUFF_TIME = 1.2;
const snuffer: Brain = {
  init: initMem,
  think(e, dt) {
    tick(e, dt);
    const m = e.mob!, mem = m.mem;
    const p = nearestPlayer(e, 12);
    if (mem.ch > 0) {
      const lamp = entityById(mem.lamp);
      if (!lamp || !lamp.interact || !lamp.interact.data.lit || dist(lamp, e) > 2.2) mem.ch = 0;
      else {
        mem.ch += dt; stop(e); m.face = Math.atan2(lamp.y - e.y, lamp.x - e.x);
        if (mem.ch >= SNUFF_TIME) {
          mem.ch = 0; mem.cool = 0.8;
          setLit(lamp, false, e);
          G.audio.play('snuff', { x: lamp.x, y: lamp.y });
          noise(lamp.x, lamp.y, 8, 'snuff');
        }
        return;
      }
    }
    if (mem.lch > 0) {
      // pinching out the player's own lantern: hit it (or step away) to stop it
      const q = entityById(mem.lp) as Ent | null;
      if (!q || !q.player || !q.player.lanternOn || q.player.downed || dist(q, e) > 2.3) { mem.lch = 0; mem.cool = 0.6; }
      else {
        mem.lch += dt; stop(e); m.face = Math.atan2(q.y - e.y, q.x - e.x);
        if (mem.lch >= SNUFF_TIME) {
          mem.lch = 0; mem.flee = 4; mem.lcd = 9;
          setLantern(q, false);
          G.fx.floatText('snuffed!', q.x, q.y, 1.6, 0xb09cff);
          noise(q.x, q.y, 8, 'snuff');
        }
        return;
      }
    }
    if (mem.lcd > 0) mem.lcd -= dt;
    if (mem.flee > 0) { mem.flee -= dt; if (p) { moveAway(e, p.x, p.y, 1.25); return; } }
    if (m.fear > 0 && p) { moveAway(e, p.x, p.y, 1.25); return; }
    if (mem.cool > 0) { mem.cool -= dt; stop(e); return; }
    // nearest lit lamp that is not a waylamp (those are the player's anchors, never snuffed)
    const ls = litLamps(); let lamp: Ent | null = null, bd = 22;
    for (let i = 0; i < ls.length; i++) {
      const l = ls[i];
      if (!l.interact || l.interact.kind === 'waylamp' || !l.interact.data.lit) continue;
      const d = dist(l, e);
      if (d < bd) { bd = d; lamp = l; }
    }
    if (lamp) {
      if (bd < lamp.radius + e.radius + 0.75) {
        mem.ch = 0.001; mem.lamp = lamp.id; stop(e);
        G.fx.telegraph('ring', lamp.x, lamp.y, { r: 1.2, r2: 0.9, color: 0x8a6cff }, SNUFF_TIME);
        G.audio.play('telegraph', { x: e.x, y: e.y, pitch: 0.6 });
        emote(e, '!', 0xb09cff);
      } else moveTo(e, lamp.x, lamp.y, 1);
      return;
    }
    // no lamp left to put out: the lantern in your hand is the next light (night only; it skulks by day)
    if (p && p.player!.lanternOn && !(mem.lcd > 0) && isDark()) {
      const d = dist(p, e);
      if (d < 1.5 + e.radius) {
        mem.lch = 0.001; mem.lp = p.id; stop(e);
        G.fx.telegraph('ring', p.x, p.y, { r: 1.2, r2: 0.9, color: 0x8a6cff }, SNUFF_TIME, p);
        G.audio.play('telegraph', { x: e.x, y: e.y, pitch: 0.6 });
        emote(e, '!', 0xb09cff);
      } else moveTo(e, p.x, p.y, 1, p);
      return;
    }
    if (p && dist(p, e) < 7) moveAway(e, p.x, p.y, 0.7); else idle(e, dt);
  },
  anim(e) { const mem = e.mob!.mem; return mem.ch > 0 || mem.lch > 0 ? 'snuff' : ''; },
  onHit(e) { const mem = e.mob!.mem; mem.ch = 0; if (mem.lch > 0) { mem.lch = 0; mem.flee = 2.5; mem.lcd = 4; } },
  onStagger(e) { const mem = e.mob!.mem; mem.ch = 0; mem.lch = 0; },
};

// ------------------------------------------------------------------ wailer — floats behind allies, wards one, calls more unless interrupted
const wailer = mk((e, t, dt) => {
  const m = e.mob!, mem = m.mem, d = dist(e, t);
  if (m.fear > 0 || d < 3.4) {
    if (!mem.shriek) { mem.shriek = 1; G.audio.play('wail', { x: e.x, y: e.y, vol: 0.5, pitch: 1.6 }); emote(e, '!!', 0xb09cff); }
    moveAway(e, t.x, t.y, 1.2); return;
  }
  if (d > 5) mem.shriek = 0;
  const ally = nearestMob(e, 7, o => o.team === e.team && o.def !== 'wailer' && !!o.mob!.def.attacks.length);
  if (ally) {
    ally.mob!.mem.shT = G.time.now + 0.4;             // the ward: see the 'hit' listener in index.ts
    const ax = ally.x - e.x, ay = ally.y - e.y;
    for (let k = 1; k <= 3; k++) G.fx.burst('gloam', e.x + ax * k * 0.25, e.y + ay * k * 0.25, 0.9, 1, { speed: 0.2, up: 0.3, life: 0.3, color: 0x9a7cff });
  }
  // call two dimlings (2.5 s channel, cancelled by any hit)
  if (mobReady(e, 1) && d > 4 && countNear(e, 'dimling', 12) < 4 && requestAttack(e, t, m.def.attacks[1])) {
    if (mobAttack(e, 1)) {
      stop(e);
      G.fx.telegraph('ring', e.x, e.y, { r: 1.4, r2: 1.1, color: 0x9a7cff }, 2.5, e);
      G.audio.play('wail', { x: e.x, y: e.y });
      emote(e, '!', 0xb09cff);
      return;
    }
    releaseAttack(e);
  }
  if (ally && dist(ally, t) < 9) {
    // hide on the far side of the ally
    const ax = ally.x - t.x, ay = ally.y - t.y, al = Math.hypot(ax, ay) || 1, want = Math.max(al + 2.5, 6);
    const gx = t.x + (ax / al) * want, gy = t.y + (ay / al) * want;
    if (Math.hypot(gx - e.x, gy - e.y) > 1) moveTo(e, gx, gy, 0.9); else stop(e);
    m.face = Math.atan2(t.y - e.y, t.x - e.x);
    const a0 = m.def.attacks[0];
    if (mobReady(e, 0) && d <= 9 && los(e.x, e.y, t.x, t.y) && requestAttack(e, t, a0)) { if (!mobAttack(e, 0)) releaseAttack(e); }
  } else ranged(e, t, dt, { want: 6.5 });
  mem.ph = 0;
}, {
  onHit(e) {
    const m = e.mob!;
    if (m.atk && m.atk.id === 'summon' && m.phase === 0) {
      m.atk = null; m.engaging = false; m.cd[1] = 6; m.gcd = 0.6; releaseAttack(e);
      G.fx.floatText('silenced', e.x, e.y, e.height + 0.4, 0xb09cff);
    }
  },
  onAttackEnd(e, atk) {
    releaseAttack(e);
    if (atk.id !== 'summon') return;
    const t = entityById(e.mob!.targetId);
    for (let k = 0; k < 2; k++) {
      const a = e.facing + (k ? 1.3 : -1.3), x = e.x + Math.cos(a) * 1.2, y = e.y + Math.sin(a) * 1.2;
      const s = walkable(x, y, 0.3) ? spawnMob('dimling', x, y) : spawnMob('dimling', e.x, e.y);
      if (!s) continue;
      if (t) { s.mob!.targetId = t.id; s.mob!.alert = 6; }
      G.fx.burst('gloam', s.x, s.y, 0.5, 10, { speed: 2, up: 1 });
    }
    G.audio.play('wail', { x: e.x, y: e.y, pitch: 1.3 });
  },
});

// ------------------------------------------------------------------ pallbearer — tower shield blocks the front; open after its slam / guard break
const pallbearer = mk((e, t, dt) => {
  const m = e.mob!, mem = m.mem;
  if (mem.open > 0) { mem.open -= dt; stop(e); m.face = e.facing; m.engaging = false; return; }
  if (mem.bash && mobReady(e, 1) && dist(e, t) < 2.4) { mem.bash = 0; mem.blk = 0; stop(e); mobAttack(e, 1); return; }
  if (G.time.now - (mem.blkT || 0) > 1.5) mem.blk = 0;
  melee(e, t, dt, { ring: 1.8, wait: [1.1, 2.2], burst: 1 });
}, {
  anim(e, moving) { const m = e.mob!; return !moving && m.targetId && !(m.mem.open > 0) ? 'guard' : ''; },
  onAttackEnd(e, atk) { releaseAttack(e); const mem = e.mob!.mem; mem.ph = 0; mem.t = rnd(1.1, 2); if (atk.id === 'slam') { mem.open = 1.6; emote(e, '...', 0xffd27a); } },
  onHit(e, info) {
    const m = e.mob!, mem = m.mem;
    if (info.silent || info.type === 'true' || mem.open > 0 || e.stagger > 0 || (m.atk && m.phase >= 1) || !frontal(e, info, 1.22)) return;
    const big = !!info.heavy || (info.poise !== undefined && info.poise >= 26);
    G.audio.play('block', { x: e.x, y: e.y, pitch: big ? 0.7 : 1 });
    G.fx.burst('spark', e.x + Math.cos(e.facing) * 0.5, e.y + Math.sin(e.facing) * 0.5, 1, 6, { speed: 3 });
    if (big) {
      refund(e, info, 0.5);
      mem.g = (mem.g === undefined ? 2 : mem.g) - 1;
      if (mem.g <= 0) {
        mem.g = 2; mem.open = 2.2;
        G.audio.play('guard_break', { x: e.x, y: e.y });
        G.fx.floatText('GUARD BROKEN', e.x, e.y, e.height + 0.5, 0xffd27a, { big: true });
        staggerEnt(e, 1.5, info.src as Ent | null);
      }
    } else {
      refund(e, info, 0.85);
      G.fx.floatText('blocked', e.x, e.y, e.height + 0.3, 0x9aa0b8);
      // button-mashing into the shield earns a bash
      mem.blk = (G.time.now - (mem.blkT || 0) > 1.5 ? 0 : mem.blk || 0) + 1; mem.blkT = G.time.now;
      if (mem.blk >= 3) { mem.bash = 1; m.thinkT = 0; }
    }
  },
  onStagger(e) { releaseAttack(e); const mem = e.mob!.mem; mem.ph = 0; mem.open = Math.max(mem.open || 0, 0.4); },
});

// ------------------------------------------------------------------ lurker — ripples in the shallows; grabs and drags; harmless once lit
const lurker: Brain = {
  init(e) { initMem(e); e.mob!.mem.cool = 0.5; },
  think(e, dt) {
    const m = e.mob!, mem = m.mem;
    stop(e);
    if ((m.fear > 0 && !(mem.rev > 0.3)) || lampLightAt(e.x, e.y)) {
      if (!(mem.rev > 0)) { emote(e, '!', 0xb09cff); G.fx.burst('splash', e.x, e.y, 0.2, 10, { speed: 2.5, up: 2 }); }
      mem.rev = Math.max(mem.rev || 0, 3); m.fear = 0;
    }
    if (mem.rev > 0) { mem.rev -= dt; mem.drag = 0; if (mem.rev <= 0) mem.cool = 1; return; }
    if (mem.drag) {
      const t = entityById(mem.drag);
      mem.dragT -= dt;
      if (!t || t.dead || (t.player && t.player.downed) || dist(t, e) > 3 || mem.dragT <= 0) { mem.drag = 0; mem.cool = 2.5; mem.rev = 1.2; return; }
      const dx = e.x - t.x, dy = e.y - t.y, d = Math.hypot(dx, dy) || 1;
      if (d > 0.5) { t.kx += (dx / d) * 3.4; t.ky += (dy / d) * 3.4; }
      m.face = Math.atan2(-dy, -dx);
      mem.dn = (mem.dn || 0) + 1;
      if (mem.dn % 4 === 0) { trueDamage(t, 4, e, 'gloam', false); G.fx.burst('splash', t.x, t.y, 0.2, 4, { speed: 1.5, up: 1.5 }); }
      return;
    }
    if (mem.cool > 0) { mem.cool -= dt; return; }
    const p = nearestPlayer(e, 1.4 + e.radius);
    if (p) { m.targetId = p.id; mobAttack(e, 0); }
  },
  anim(e) { const mem = e.mob!.mem; return mem.drag ? 'grab' : mem.rev > 0 ? 'idle' : 'hidden'; },
  onAttackEnd(e, _atk, hit) {
    const m = e.mob!, mem = m.mem;
    if (hit && m.targetId) { mem.drag = m.targetId; mem.dragT = 3; mem.dn = 0; } else { mem.cool = 2; mem.rev = 1.5; }
  },
  onHit(e) { const mem = e.mob!.mem; mem.drag = 0; mem.rev = Math.max(mem.rev || 0, 1.5); mem.cool = 2; },
  onStagger(e) { const mem = e.mob!.mem; mem.drag = 0; mem.rev = Math.max(mem.rev || 0, 1.5); },
};

// ------------------------------------------------------------------ thornwolf — the alpha fronts, the pack flanks; howl + regroup when hurt
const thornwolf = mk((e, t, dt) => {
  const m = e.mob!, mem = m.mem, d = dist(e, t);
  const alpha = isAlpha(e, t);
  if (hasStatus(e, 'burning')) m.fear = Math.max(m.fear, 1);
  if (m.fear > 0) { releaseAttack(e); mem.ph = 0; moveAway(e, t.x, t.y, 1.4); return; }
  if (mem.ph === 1 && !mem.snarl && !mem.feint) { mem.snarl = 1; G.audio.play('growl', { x: e.x, y: e.y, vol: 0.5, pitch: alpha ? 0.8 : 1.2 }); }
  else if (mem.ph !== 1) mem.snarl = 0;
  if (e.hp < e.maxHp * 0.35 && !mem.howl) {
    mem.howl = 1; mem.ret = 3; releaseAttack(e); mem.ph = 0;
    G.audio.play('howl', { x: e.x, y: e.y });
    emote(e, 'awoo', 0xd8d8e8);
    noise(e.x, e.y, 12, 'howl');
    // the pack answers: everyone presses the attack
    const n = G.sim.query(e.x, e.y, 12, BUF);
    for (let i = 0; i < n; i++) { const o = BUF[i] as Ent; if (o.def === 'thornwolf' && o !== e && o.mob && !o.dead) { if (!o.mob.targetId) o.mob.targetId = t.id; o.mob.mem.t = Math.min(o.mob.mem.t || 0, 0.2); } }
  }
  if (mem.ret > 0) {
    mem.ret -= dt;
    if (d < 8) moveAway(e, t.x, t.y, 1.3); else orbit(e, t, 8.5, mem.sign, 0.4);
    return;
  }
  // fear fire: never dart across burning ground
  if (mem.ph === 1) {
    const ux = (t.x - e.x) / (d || 1), uy = (t.y - e.y) / (d || 1);
    if (isBurning(G.area, Math.floor(e.x + ux), Math.floor(e.y + uy)) || isBurning(G.area, Math.floor(t.x), Math.floor(t.y))) { releaseAttack(e); mem.ph = 2; mem.t = 0.8; }
  }
  melee(e, t, dt, { ring: 3.5, behind: !alpha, front: alpha, wait: alpha ? [0.5, 1.2] : [0.9, 2], burst: 1.5, feint: 0.22 });
});

// ------------------------------------------------------------------ tusker — paws, then charges in a straight line; a wall stuns it
const tusker = mk((e, t, dt) => {
  const m = e.mob!, mem = m.mem, d = dist(e, t), ang = Math.atan2(t.y - e.y, t.x - e.x);
  const A = m.def.attacks;
  mem.ph = 0;
  if (d < 2.1 && mobReady(e, 1) && requestAttack(e, t, A[1])) { stop(e); if (!mobAttack(e, 1)) releaseAttack(e); return; }
  if (d >= 3 && d <= 8 && mobReady(e, 0) && Math.abs(angDiff(e.facing, ang)) < 0.6 && clearPath(e.x, e.y, t.x, t.y, 0.4) && requestAttack(e, t, A[0])) {
    mem.sx = e.x; mem.sy = e.y; stop(e);
    if (mobAttack(e, 0)) { G.fx.burst('dust', e.x, e.y, 0.1, 8, { speed: 1.5, up: 0.8 }); return; }
    releaseAttack(e);
  }
  if (!los(e.x, e.y, t.x, t.y) || d > 9) { moveTo(e, t.x, t.y, 1, t); return; }
  if (d < 3.2 && !mobReady(e, 1)) { moveAway(e, t.x, t.y, 0.8); m.face = ang; return; }
  orbit(e, t, 5.5, mem.sign, mobReady(e, 0) ? 0.25 : 0.6);
}, {
  onAttackEnd(e, atk, hit) {
    releaseAttack(e);
    const mem = e.mob!.mem; mem.t = rnd(0.6, 1.1);
    if (atk.id !== 'charge' || hit) return;
    const moved = Math.hypot(e.x - mem.sx, e.y - mem.sy);
    const fx = e.x + Math.cos(e.facing) * (e.radius + 0.35), fy = e.y + Math.sin(e.facing) * (e.radius + 0.35);
    if (moved < (atk.lunge || 0) * 0.85 && !walkable(fx, fy, 0.1)) {
      // ran into something solid
      G.fx.shake(0.4, Math.cos(e.facing), Math.sin(e.facing));
      G.fx.burst('dust', fx, fy, 0.5, 12, { speed: 3 }); G.fx.burst('star', e.x, e.y, e.height + 0.2, 6, { speed: 1.4, up: 0.8 });
      G.audio.play('hit_wood', { x: e.x, y: e.y, pitch: 0.6 });
      noise(e.x, e.y, 9, 'crash');
      staggerEnt(e, 2, null);
    }
  },
});

// ------------------------------------------------------------------ poachers — blade holds the line for the bows; they rout when it breaks
function routed(e: Ent, dt: number): boolean {
  const m = e.mob!, mem = m.mem;
  if (!(mem.rout > 0)) return false;
  mem.rout -= dt;
  const p = nearestPlayer(e, 30);
  releaseAttack(e); m.targetId = 0; m.engaging = false;
  if (!p || dist(p, e) > 17) { e.remove = true; return true; }      // got away
  moveAway(e, p.x, p.y, 1.3);
  if (mem.rout <= 0) { mem.st = 0; m.homeX = e.x; m.homeY = e.y; }
  return true;
}
/** A poacher fell: the survivors nearby break if it was their leader (the first blade) or half the band is gone. */
export function poacherFell(dead: Ent): void {
  const n = G.sim.query(dead.x, dead.y, 14, BUF);
  let alive = 0, lowBlade = 1e9;
  for (let i = 0; i < n; i++) { const o = BUF[i] as Ent; if (o.mob && !o.dead && o !== dead && o.team === TEAM_RIVAL) { alive++; if (o.def === 'poacher_blade' && o.id < lowBlade) lowBlade = o.id; } }
  if (!alive) return;
  const wasLeader = dead.def === 'poacher_blade' && dead.id < lowBlade;
  let band = alive + 1;
  for (let i = 0; i < n; i++) {
    const o = BUF[i] as Ent;
    if (!o.mob || o.dead || o === dead || o.team !== TEAM_RIVAL) continue;
    const mem = o.mob.mem;
    mem.band = band = Math.max(mem.band || 0, band);
  }
  if (!wasLeader && alive > band / 2) return;
  for (let i = 0; i < n; i++) {
    const o = BUF[i] as Ent;
    if (!o.mob || o.dead || o === dead || o.team !== TEAM_RIVAL || o.mob.mem.rout > 0) continue;
    o.mob.mem.rout = 7; o.mob.thinkT = 0;
    emote(o, '!!', 0xff9a8a);
  }
}
const poacherBlade = mk((e, t, dt) => {
  const m = e.mob!, mem = m.mem;
  mem.wt2 = (mem.wt2 || 0) - dt;
  if (mem.wt2 <= 0) { mem.wt2 = 1; const w = nearestMob(e, 10, o => o.def === 'poacher_bow'); mem.ward = w ? w.id : 0; }
  const ward = entityById(mem.ward);
  if (ward && !ward.dead && mem.ph === 0 && dist(e, t) > 2.8) {
    // stand between the archer and the threat
    const ax = t.x - ward.x, ay = t.y - ward.y, al = Math.hypot(ax, ay) || 1, k = Math.min(3, al * 0.5);
    const gx = ward.x + (ax / al) * k, gy = ward.y + (ay / al) * k;
    mem.hold = (mem.hold || 0) + dt;
    if (al < 9 && Math.hypot(gx - t.x, gy - t.y) > 2.6 && mem.hold < 3 + (e.id % 3) * 0.8) {   // holds the line a few seconds, then steps out for one exchange
      if (Math.hypot(gx - e.x, gy - e.y) > 0.5) moveTo(e, gx, gy, 0.9); else stop(e);
      m.face = Math.atan2(t.y - e.y, t.x - e.x); m.engaging = false;
      return;
    }
  }
  // with an archer behind it: feint often and give ground after every exchange so the bow has a clear lane
  const w = !!(ward && !ward.dead);
  if (mem.ph === 2) mem.hold = 0;
  if (mem.ph === 1 && !mem.cry) { mem.cry = 1; if (!mem.feint) emote(e, 'ha!', 0xff9a8a); }
  else if (mem.ph !== 1) mem.cry = 0;
  melee(e, t, dt, { ring: w ? 2.8 : 2.1, wait: w ? [1.2, 2.2] : [0.7, 1.6], burst: 1.3, feint: w ? 0.4 : 0.25, circle: w ? 0 : 0.35 });
}, {
  anim(e, moving) { return !moving && G.time.now - (e.mob!.mem.pbT || -9) < 0.45 ? 'block' : ''; },
  onHit(e, info) {
    const m = e.mob!;
    if (info.silent || info.heavy || info.type === 'true' || m.atk || e.stagger > 0 || !frontal(e, info, 1.1) || !G.rng.chance(0.55)) return;
    refund(e, info, 0.7); m.mem.pbT = G.time.now;
    G.audio.play('block', { x: e.x, y: e.y });
    G.fx.burst('spark', e.x + Math.cos(e.facing) * 0.4, e.y + Math.sin(e.facing) * 0.4, 0.9, 5, { speed: 3 });
    G.fx.floatText('blocked', e.x, e.y, e.height + 0.3, 0x9aa0b8);
  },
}, routed);
const poacherBow = mk((e, t, dt) => {
  const m = e.mob!, mem = m.mem;
  mem.ph = 0;
  mem.wt2 = (mem.wt2 || 0) - dt;
  if (mem.wt2 <= 0) { mem.wt2 = 1.5; mem.thr = nearestMob(e, 12, o => o.def === 'poacher_bow' && o.id < e.id) ? 0 : 1; }   // one of the band carries the oil
  let ai = 0;
  if (mem.thr) {
    if (hasStatus(t, 'oiled') && mobReady(e, 2)) ai = 2;
    else if (mobReady(e, 1) && !hasStatus(t, 'oiled') && !hasStatus(t, 'burning')) ai = 1;
  }
  if (ai === 1 && dist(e, t) > (m.def.attacks[1].maxRange ?? 8) - 0.3) ai = 0;
  ranged(e, t, dt, { want: 7, atk: ai });
}, undefined, (e, dt) => {
  if (routed(e, dt)) return true;
  // panics when you get in its face: no shot, drops the aim and runs for room
  const m = e.mob!, mem = m.mem, p = nearestPlayer(e, 2.4);
  if (p && !(mem.panic > 0) && !m.atk && m.targetId) { mem.panic = 1.4; emote(e, '!!', 0xff9a8a); releaseAttack(e); }
  if (!(mem.panic > 0)) return false;
  mem.panic -= dt;
  const q = p || nearestPlayer(e, 8);
  if (!q) { mem.panic = 0; return false; }
  m.engaging = false; moveAway(e, q.x, q.y, 1.3);
  return true;
});

// ------------------------------------------------------------------ husk — keeps its distance behind a false lamp, throws picks
const husk = mk((e, t, dt) => {
  const m = e.mob!, d = dist(e, t);
  m.mem.ph = 0;
  if (d < 1.9 && mobReady(e, 1) && requestAttack(e, t, m.def.attacks[1])) { stop(e); if (!mobAttack(e, 1)) releaseAttack(e); return; }
  ranged(e, t, dt, { want: 5.5, strafe: 0.35 });
}, {
  // the false lamp bursts into dimlings unless it dies inside real light (a lit lamp, or a lantern held close)
  onDeath(e) {
    releaseAttack(e);
    let lit = !!lampLightAt(e.x, e.y);
    for (let i = 0; i < G.players.length && !lit; i++) { const p = G.players[i]; if (p.player && p.player.lanternOn && !p.dead && dist(p, e) < 2.6) lit = true; }
    if (lit) { G.fx.burst('light', e.x, e.y, 0.8, 10, { speed: 2 }); G.fx.floatText('laid to rest', e.x, e.y, e.height + 0.4, 0xffe08a); return; }
    G.audio.play('wail', { x: e.x, y: e.y, pitch: 1.4, vol: 0.7 });
    G.fx.floatText('it bursts in the dark', e.x, e.y, e.height + 0.4, 0x9adf9a);
    const tid = e.mob!.targetId;
    for (let k = 0; k < 2; k++) {
      const a = k * Math.PI + 0.6, x = e.x + Math.cos(a) * 0.7, y = e.y + Math.sin(a) * 0.7;
      const s = spawnMob('dimling', walkable(x, y, 0.3) ? x : e.x, walkable(x, y, 0.3) ? y : e.y);
      if (!s) continue;
      s.mob!.targetId = tid; s.mob!.alert = 6; s.mob!.mem.noDrop = 1;
      G.fx.burst('gloam', s.x, s.y, 0.5, 10, { speed: 2, up: 1 });
    }
  },
});

/** A wolf died: if it led the pack the rest lose their nerve; any dimling near a dying dimling scatters. */
export function packFell(dead: Ent): void {
  if (dead.def === 'thornwolf') {
    if (!alphaFell(dead.id)) return;
    const n = G.sim.query(dead.x, dead.y, 12, BUF); let any = false;
    for (let i = 0; i < n; i++) {
      const o = BUF[i] as Ent;
      if (o.def !== 'thornwolf' || o === dead || o.dead || !o.mob) continue;
      o.mob.fear = Math.max(o.mob.fear, 3.2); o.mob.mem.howl = 1; any = true;
      emote(o, '!!', 0xd8d8e8);
    }
    if (any) G.audio.play('howl', { x: dead.x, y: dead.y, pitch: 1.5, vol: 0.6 });
  } else if (dead.def === 'dimling') {
    const n = G.sim.query(dead.x, dead.y, 5.5, BUF);
    for (let i = 0; i < n; i++) { const o = BUF[i] as Ent; if (o.def === 'dimling' && o !== dead && !o.dead && o.mob) o.mob.fear = Math.max(o.mob.fear, 1.1 + (o.id % 4) * 0.2); }
  }
}
export function registerBrains(): void {
  registerBrain('dimling', dimling); registerBrain('mourner', mourner); registerBrain('snuffer', snuffer); registerBrain('wailer', wailer);
  registerBrain('pallbearer', pallbearer); registerBrain('lurker', lurker); registerBrain('thornwolf', thornwolf); registerBrain('tusker', tusker);
  registerBrain('poacher_blade', poacherBlade); registerBrain('poacher_bow', poacherBow); registerBrain('husk', husk);
}
