// Player hero entity.
import { G } from './state.js';
import { Entity, query, nearest } from './entity.js';
import { hit, coneHit, areaHit, shoot, tickStatus, canAct, slowMult, isFoe, zone } from './combat.js';
import { CALLINGS, SKILLS, CALLING_SKILLS, setTimeoutG } from './skills.js';
import { LEG } from './items.js';
import { slash, ring, flashCircle, burst, particle, wordText, sparks, embers, addFx } from './fx.js';
import { camera, ellipse, rect } from './gfx.js';
import { sfx } from './audio.js';
import { readIntent, padRumble, input } from './input.js';
import { R, TAU, clamp, angDiff } from './util.js';

export class Player extends Entity {
  constructor(hero, slot, ctrl, opts = {}) {
    super('player', 0, 0);
    this.hero = hero; this.slot = slot; this.ctrl = ctrl; this.local = opts.local !== false; this.remote = !!opts.remote;
    this.isPlayer = true; this.hittable = true; this.team = 0; this.r = 0.28;
    this.state = 'free'; this.stateT = 0; this.combo = 0; this.comboT = 0; this.atkT = 0; this.atkDur = 0; this.atkFired = false;
    this.cds = {}; this.skillCharges = {}; this.dodgeCharges = 2; this.dodgeRecharge = 0; this.iframes = 0; this.dodgeT = 0; this.perfectWindow = 0;
    this.focus = 60; this.flareCd = 0; this.flaskCd = 0; this.buffs = {}; this.vx = 0; this.vy = 0;
    this.intent = null; this.aimx = 1; this.aimy = 0; this.lastMovex = 1; this.lastMovey = 0;
    this.hitCount = 0; this.phoenixCd = 0; this.stepT = 0; this.deadT = 0;
    this.computeStats();
    this.hp = this.maxHp;
    this.kind = CALLINGS[hero.calling].kinds[opts.alt ? 1 : 0];
    this.name = hero.name;
    this.light = 74; this.lightCol = '#ffc860';
  }
  get calling() { return this.hero.calling; }
  has(t) { return !!(this.hero.talents && this.hero.talents[t]); }
  legend(id) { const g = this.hero.gear; for (const k in g) if (g[k] && g[k].lg === id) return true; return false; }

  computeStats() {
    const h = this.hero, C = CALLINGS[h.calling].base, lvl = h.level;
    const a = {};
    let wd = 6, ar = 0;
    for (const k in h.gear) {
      const it = h.gear[k]; if (!it) continue;
      const m = 1 + (it.up || 0) * 0.1;
      if (it.d) wd = it.d * m;
      if (it.ar) ar += it.ar * m;
      for (const key in it.a) a[key] = (a[key] || 0) + it.a[key] * m;
    }
    const s = {};
    s.wd = wd * (1 + (lvl - 1) * 0.04);
    s.dmgPct = (a.dmg || 0) / 100 + (this.legend('gloamshard') ? 0.35 : 0) + (h.glory || 0) * 0.01;
    s.fire = (a.fire || 0) / 100; s.frost = (a.frost || 0) / 100 + (this.has('a_bite') ? 0.2 : 0); s.storm = (a.storm || 0) / 100;
    s.crit = 0.05 + (a.crit || 0) / 100 + (this.has('r_deadeye') ? 0.1 : 0);
    s.critMult = 1.5 + (a.critm || 0) / 100 + (this.has('r_deadeye') ? 0.3 : 0);
    s.aspd = 1 + (a.aspd || 0) / 100;
    const meal = G.save && G.save.buffMeal && this.local ? G.save.buffMeal : {};
    s.move = C.move * (1 + (a.move || 0) / 100 + (this.has('r_swift') ? 0.12 : 0) + (meal.move || 0));
    s.cdr = Math.min(0.5, (a.cdr || 0) / 100 + (meal.cdr || 0));
    s.armor = C.armor + ar + (a.armor || 0) + (this.has('v_jugg') ? 50 : 0) + lvl * 2;
    const res = Math.min(0.6, (a.res || 0) / 100);
    this.res = { fire: res, frost: res, storm: res, gloam: res * 0.5 };
    s.loh = a.loh || 0; s.freg = (h.calling === 'arcanist' ? 6 : 4) + (a.freg || 0) + (this.has('a_focus') ? 2 : 0);
    s.poise = 1 + (a.poise || 0) / 100 + (this.has('v_exec') ? 0.3 : 0);
    s.flask = 1 + (a.flask || 0) / 100; s.pet = 1 + (a.pet || 0) / 100 + (this.legend('beastbond') ? 0.6 : 0);
    s.gold = 1 + (a.gold || 0) / 100; s.regen = (a.regen || 0) + lvl * 0.15;
    s.mealRegen = meal.regen || 0;
    s.maxFocus = 100 + (this.has('a_focus') ? 40 : 0);
    let mh = C.hp + (lvl - 1) * 14 + (a.hp || 0);
    if (this.has('v_iron')) mh *= 1.2;
    if (this.legend('gloamshard')) mh *= 0.8;
    if (meal.hp) mh *= 1 + meal.hp;
    if (this.duelHp) mh *= 2.5;
    this.maxHp = Math.round(mh);
    this.armor = s.armor;
    this.stats = s;
    this.speed = s.move;
    this.maxDodge = 2 + (this.has('r_evasion') ? 1 : 0);
    if (this.hp > this.maxHp) this.hp = this.maxHp;
    this.focusMax = s.maxFocus;
    this.reactMult = this.has('r_overload') ? 1.5 : 1;
    this.shatterMult = this.has('a_shatter') ? 1.4 : 1;
  }
  dmgMult(elem, skill) {
    const s = this.stats;
    let m = 1 + s.dmgPct + (elem === 'fire' ? s.fire : elem === 'frost' ? s.frost : elem === 'storm' ? s.storm : 0);
    if (this.legend('grulmoghide') && this.st.wet) m *= 1.3;
    if (this.has('v_phoenix') && false) m *= 1;
    if (this.buffs.lastStand) m *= 1.3;
    if (this.st.empower) m *= 1.25;
    if (G.save && G.save.buffMeal && G.save.buffMeal.dmg) m *= 1 + G.save.buffMeal.dmg;
    if (G.rift && G.rift.boons) m *= 1 + (G.rift.boons.dmg || 0);
    return m;
  }
  hit(mult, elem, extra = {}) {
    return Object.assign({ dmg: this.stats.wd * mult * this.dmgMult(elem, extra.skill), elem, src: this, poise: (extra.poise || 8) * this.stats.poise }, extra, { poise: (extra.poise || 8) * this.stats.poise });
  }
  targetMult(t, h) {
    let m = 1;
    if (t.staggerT > 0 && this.has('v_exec')) m *= 1.4;
    if (this.calling === 'ranger' && this.has('r_cryo') && (t.st.chill || t.st.frozen)) m *= 1.3;
    if (this.legend('ashscale') && t.st.burn && Math.hypot(t.x - this.x, t.y - this.y) < 4) m *= 1.25;
    if (G.rift && G.rift.boons && G.rift.boons.elite && (t.elite || t.boss)) m *= 1 + G.rift.boons.elite;
    return m;
  }
  onReaction(word, t) {
    if (this.has('a_conduit')) this.focus = Math.min(this.focusMax, this.focus + 8);
    if (G.rift && G.rift.boons && G.rift.boons.reactHeal) this.heal(this.maxHp * 0.03);
  }
  heal(n) { if (this.dead) return; const before = this.hp; this.hp = Math.min(this.maxHp, this.hp + n); return this.hp - before; }

  cdOf(id) { return this.cds[id] || 0; }
  skillCd(id) {
    const sk = SKILLS[id];
    let cd = sk.cd;
    if (id === 'trap' && this.has('r_traps')) cd -= 2;
    if (id === 'nova' && this.has('a_nova')) cd -= 2;
    if (id === 'meteor' && this.has('a_meteor')) cd -= 4;
    if (id === 'split' && this.has('v_split')) cd -= 4;
    if (G.rift && G.rift.boons && G.rift.boons.cdr) cd *= 1 - G.rift.boons.cdr;
    return cd * (1 - this.stats.cdr);
  }
  maxCharges(id) { return id === 'dash' && this.has('v_dash2') ? 2 : 1; }
  flareCdMax() { let c = 14; if (this.has('v_light')) c *= 0.7; if (this.legend('lostlantern')) c *= 0.5; return c; }

  // ---------------- update ----------------
  update(dt) {
    if (this.puppet) { this.updatePuppet(dt); return; }
    tickStatus(this, dt);
    if (this.dead) { this.deadT += dt; return; }
    let it = (this.ctrl && this.ctrl.read) ? this.ctrl.read(this) : (input.agent && this.slot === 0 && this.local && input.agent(this)) || readIntent(this.ctrl, camera, this);
    if ((G.buildMode || G.inputLockT > 0) && this.local) it = Object.assign(it, { mx: 0, my: 0, attack: false, attackP: false, skill: [false, false, false, false], dodge: false, interact: false, interactA: false, flare: false, flask: false });
    this.intent = it;
    // timers
    for (const k in this.cds) if (this.cds[k] > 0) this.cds[k] = Math.max(0, this.cds[k] - dt);
    for (const k in this.skillCharges) {
      const mc = this.maxCharges(k);
      if (this.skillCharges[k] < mc && this.cds[k] <= 0) { this.skillCharges[k]++; if (this.skillCharges[k] < mc) this.cds[k] = this.skillCd(k); }
    }
    for (const k in this.buffs) { this.buffs[k] -= dt; if (this.buffs[k] <= 0) delete this.buffs[k]; }
    if (this.flareCd > 0) this.flareCd -= dt;
    if (this.flaskCd > 0) this.flaskCd -= dt;
    if (this.iframes > 0) this.iframes -= dt;
    if (this.perfectWindow > 0) this.perfectWindow -= dt;
    if (this.dodgeT > 0) this.dodgeT -= dt;
    if (this.phoenixCd > 0) this.phoenixCd -= dt;
    if (this.hurtIframes > 0) { this.hurtIframes -= dt; }
    if (this.dodgeCharges < this.maxDodge) { this.dodgeRecharge += dt; if (this.dodgeRecharge >= 1.1) { this.dodgeRecharge = 0; this.dodgeCharges++; } }
    this.focus = Math.min(this.focusMax, this.focus + this.stats.freg * dt);
    if (this.stats.regen && !this.dead) this.heal((this.stats.regen + this.stats.mealRegen * this.maxHp) * dt);
    if (this.legend('grulmoghide') && this.st.wet) this.heal(this.maxHp * 0.02 * dt);
    if (this.healOverTime > 0) { const h = Math.min(this.healOverTime, this.hotRate * dt); this.heal(h); this.healOverTime -= h; }
    this.buffs.lastStand = this.has('v_jugg') && this.hp < this.maxHp * 0.3 ? 0.1 : undefined;
    if (this.buffs.lastStand === undefined) delete this.buffs.lastStand;
    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }
    // aim
    this.updateAim(it);
    // knockback
    if (this.kbx || this.kby) {
      if (this.has('v_jugg')) { this.kbx = this.kby = 0; }
      G.level.move(this, this.kbx * dt, this.kby * dt);
      const k = Math.max(0, 1 - 10 * dt); this.kbx *= k; this.kby *= k;
      if (Math.abs(this.kbx) + Math.abs(this.kby) < 0.05) this.kbx = this.kby = 0;
    }
    this.animT += dt;
    this.stateT += dt;
    const acting = canAct(this);
    // ---- state machine ----
    switch (this.state) {
      case 'free': this.freeState(dt, it, acting); break;
      case 'attack': this.attackState(dt, it); break;
      case 'lock': if (this.stateT >= this.lockT) this.toFree(); else this.moveBy(it, dt, this.lockMove || 0); if (it.dodge && this.stateT > this.lockT * 0.5) this.tryDodge(it); break;
      case 'dash': this.dashState(dt); break;
      case 'leap': this.leapState(dt); break;
      case 'block': this.blockState(dt, it); break;
      case 'whirl': this.whirlState(dt, it); break;
    }
    if (!acting && this.state !== 'free') { /* frozen/stunned: freeze in place */ }
    this.unstickT = (this.unstickT || 0) + dt;
    if (this.unstickT > 0.5) { this.unstickT = 0; if (this.state !== 'leap' && G.level.blocked(this.x, this.y, this.r * 0.7)) { const [fx, fy] = G.level.findFree(this.x, this.y, 4); this.x = fx; this.y = fy; } }
    // body-blocking: monsters stop you unless you are rolling or dashing through them
    if (this.state !== 'dash' && this.state !== 'leap' && !this.dead) {
      query(this.x, this.y, this.r + 1.6, (e) => {
        if (e === this || !e.hittable || e.dead || e.team === this.team || e.type === 'obj' || e.type === 'struct' || e.flying || e.hidden) return;
        if (!isFoe(this, e) && !e.isPlayer) return;
        const dx = this.x - e.x, dy = this.y - e.y, d = Math.hypot(dx, dy), min = this.r + e.r * 0.9;
        if (d < min && d > 0.001) {
          const push = (min - d) * (e.boss || e.immovable ? 1 : 0.7);
          G.level.move(this, dx / d * push, dy / d * push);
          if (!e.boss && !e.immovable && e.type === 'mob') G.level.move(e, -dx / d * (min - d) * 0.3, -dy / d * (min - d) * 0.3, e.moveMode);
        }
      });
    }
    // footsteps
    if (this.pose === 'walk') { this.stepT += dt; if (this.stepT > 0.3) { this.stepT = 0; particle(this.x, this.y, 0, (R() - 0.5), (R() - 0.5), 2, G.level.g(Math.floor(this.x), Math.floor(this.y)) === 5 ? '#a9d6cc' : '#8a7a5a', 0.3, { g: 6 }); sfx('step', this); } }
    // lantern light scales with Ember Hearts
    const hearts = G.save ? G.save.world.hearts.length : 0;
    this.light = 86 + hearts * 10 + (this.buffs.flareGlow ? 40 : 0);
  }
  updateAim(it) {
    let ax = this.aimx, ay = this.aimy;
    const moving = Math.abs(it.mx) + Math.abs(it.my) > 0.1;
    if (moving) { const l = Math.hypot(it.mx, it.my); this.lastMovex = it.mx / l; this.lastMovey = it.my / l; }
    if (it.aimSet && (Math.abs(it.ax) + Math.abs(it.ay) > 0.01)) {
      const l = Math.hypot(it.ax, it.ay); ax = it.ax / l; ay = it.ay / l;
      this.aimDist = it.mouseAim ? l : 5;
      this.autoTarget = null;
    } else {
      // soft auto-aim: nearest foe in a cone around movement/facing
      const fx = moving ? this.lastMovex : Math.cos(this.facing), fy = moving ? this.lastMovey : Math.sin(this.facing);
      const fa = Math.atan2(fy, fx);
      let best = null, bs = 1e9;
      query(this.x, this.y, 8, (e) => {
        if (!e.hittable || !isFoe(this, e) || e.dead || e.untargetable) return;
        const d = Math.hypot(e.x - this.x, e.y - this.y);
        const da = Math.abs(angDiff(fa, Math.atan2(e.y - this.y, e.x - this.x)));
        if (da > 1.3 && d > 2.2) return;
        const sc = d + da * 2.5;
        if (sc < bs) { bs = sc; best = e; }
      });
      this.autoTarget = best;
      if (best) { const d = Math.hypot(best.x - this.x, best.y - this.y) || 1; ax = (best.x - this.x) / d; ay = (best.y - this.y) / d; this.aimDist = d; }
      else { ax = fx; ay = fy; this.aimDist = 4; }
    }
    this.aimx = ax; this.aimy = ay;
  }
  aim() { return { ax: this.aimx, ay: this.aimy, dist: this.aimDist || 4 }; }
  moveBy(it, dt, mult = 1) {
    const sp = this.speed * slowMult(this) * mult * (G.rift && G.rift.boons && G.rift.boons.speed ? 1 + G.rift.boons.speed : 1);
    let mx = it.mx, my = it.my;
    // couch co-op leash
    if (G.leash && this.local) {
      const [sx, sy] = camera.toScreen(this.x + mx * 0.5, this.y + my * 0.5);
      const pad = 16;
      if ((sx < pad && mx - my < 0) || (sx > G.leash.w - pad && mx - my > 0)) { mx *= 0.0; }
      if ((sy < pad + 20 && mx + my < 0) || (sy > G.leash.h - pad && mx + my > 0)) { my *= 0.0; }
    }
    const tvx = mx * sp, tvy = my * sp;
    const acc = 40 * dt;
    this.vx += clamp(tvx - this.vx, -acc, acc); this.vy += clamp(tvy - this.vy, -acc, acc);
    if (Math.abs(this.vx) + Math.abs(this.vy) > 0.05) G.level.move(this, this.vx * dt, this.vy * dt);
    return Math.hypot(mx, my) > 0.1;
  }
  toFree() { this.state = 'free'; this.stateT = 0; this.poseFrame = -1; this.lockMove = 0; }

  freeState(dt, it, acting) {
    if (!acting) { this.pose = 'hurt'; return; }
    const moving = this.moveBy(it, dt, 1);
    this.pose = moving ? 'walk' : 'idle';
    this.animRate = this.speed / 4.2;
    if (moving) this.facing = Math.atan2(it.my, it.mx);
    if (it.dodge && this.tryDodge(it)) return;
    if (it.flare) this.flare();
    if (it.flask) this.drinkFlask();
    for (let i = 0; i < 4; i++) if (it.skill[i]) { if (this.useSkill(i)) return; }
    const wantAttack = it.attack && !(it.interactA && G.interactTarget && G.interactTarget.p === this && !this.autoTarget);
    if (wantAttack) this.startAttack();
  }
  tryDodge(it) {
    if (this.dodgeCharges <= 0 || !canAct(this)) return false;
    this.dodgeCharges--;
    let dx = it.mx, dy = it.my;
    if (Math.abs(dx) + Math.abs(dy) < 0.1) { dx = -this.aimx; dy = -this.aimy; if (this.calling === 'vanguard') { dx = Math.cos(this.facing); dy = Math.sin(this.facing); } }
    const l = Math.hypot(dx, dy) || 1;
    this.startDash(dx / l, dy / l, 3.0, 0.3, null, false, true);
    this.dodgeT = 0.3; this.perfectWindow = 0.2; this.perfectUsed = false;
    sfx('dodge');
    burst(this.x, this.y, 1, 5, ['#c8b890', '#a89870'], 2, 0.3, { up: 1 });
    if (G.rift && G.rift.boons && G.rift.boons.dodgeFrost) zone(this.x, this.y, 1.4, 2, this, { kind: 'frost', every: 0.5, tick: (e) => { e.st.chill = 2; e.st.chillStacks = (e.st.chillStacks || 0) + 1; } });
    return true;
  }
  onPerfectDodge(src) {
    this.perfectUsed = true;
    wordText(this.x, this.y, 'PERFECT', '#fff2a0', true);
    if (G.save) G.save.stats.perfect++;
    sfx('perfect');
    G.slowmo = 0.7;
    this.forceCrit = true;
    this.focus = Math.min(this.focusMax, this.focus + 20);
    this.dodgeCharges = Math.min(this.maxDodge, this.dodgeCharges + 1);
    ring(this.x, this.y, 1.5, '#fff2a0', 0.4);
    if (this.legend('aegisdawn')) { areaHit(this.x, this.y, 3, this, this.hit(1.2, 'light', { poise: 25, tag: 'skill' })); flashCircle(this.x, this.y, 3, '#fff2a0', 0.3); }
    G.events.push({ t: 'perfect' });
  }
  startDash(dx, dy, dist, dur, onEnd, backflip = false, isRoll = false) {
    this.state = 'dash'; this.stateT = 0;
    this.dash = { dx, dy, v: dist / dur, dur, onEnd, roll: isRoll };
    this.iframes = Math.max(this.iframes, dur * (isRoll ? 0.92 : 1));
    if (!backflip) this.facing = Math.atan2(dy, dx);
    this.pose = isRoll ? 'roll' : 'atk'; this.poseFrame = isRoll ? -1 : 1;
  }
  dashState(dt) {
    const d = this.dash;
    G.level.move(this, d.dx * d.v * dt, d.dy * d.v * dt);
    if (d.roll) { this.poseFrame = Math.min(3, Math.floor(this.stateT / d.dur * 4)); this.pose = 'roll'; }
    if (!d.roll && R() < 0.6) particle(this.x, this.y, 8, 0, 0, 0, '#d8dce8', 0.2, { float: true });
    if (this.stateT >= d.dur) {
      this.toFree();
      this.vx = d.dx * this.speed * 0.6; this.vy = d.dy * this.speed * 0.6;
      if (d.onEnd) d.onEnd();
    }
  }
  startLeap(tx, ty, dur, onLand) {
    this.state = 'leap'; this.stateT = 0;
    this.leap = { sx: this.x, sy: this.y, tx, ty, dur, onLand };
    this.iframes = Math.max(this.iframes, dur);
    this.pose = 'atk'; this.poseFrame = 0;
    this.facing = Math.atan2(ty - this.y, tx - this.x);
  }
  leapState(dt) {
    const l = this.leap, t = Math.min(1, this.stateT / l.dur);
    this.x = l.sx + (l.tx - l.sx) * t; this.y = l.sy + (l.ty - l.sy) * t; this.z = Math.sin(t * Math.PI) * 30;
    this.poseFrame = t > 0.8 ? 1 : 0;
    if (t >= 1) { this.z = 0; this.state = 'lock'; this.stateT = 0; this.lockT = 0.2; this.poseFrame = 2; if (l.onLand) l.onLand(); }
  }
  startBlock(a) { this.state = 'block'; this.stateT = 0; this.blockHits = 0; this.pose = 'idle'; this.poseFrame = 0; sfx('ui'); }
  blocking(h) {
    if (this.state !== 'block' || !h.src) return false;
    const a = Math.atan2(h.src.y - this.y, h.src.x - this.x);
    if (Math.abs(angDiff(this.facing, a)) > 1.5) return false;
    this.blockHits++;
    sparks(this.x + Math.cos(a) * 0.4, this.y + Math.sin(a) * 0.4, 12, Math.cos(a), Math.sin(a), 8, '#ffe08a');
    wordText(this.x, this.y, 'BLOCK', '#d8dce8');
    sfx('hitHeavy'); camera.addShake(2);
    if (this.has('v_riposte')) { this.focus = Math.min(this.focusMax, this.focus + 25); this.st.fortify = 3; }
    if (h.src && !h.src.isPlayer && h.src.maxPoise) { h.src.poise -= 15; }
    return true;
  }
  reflect(proj) {
    if (this.state !== 'block') return false;
    const a = Math.atan2(proj.y - this.y, proj.x - this.x);
    if (Math.abs(angDiff(this.facing, a)) > 1.5) return false;
    proj.team = 0; proj.src = this; proj.ang = a; proj.hitSet.clear(); proj.traveled = 0;
    proj.hinfo = Object.assign({}, proj.hinfo, { dmg: (proj.hinfo.dmg || 10) * 1.5, src: this });
    this.blockHits++;
    wordText(this.x, this.y, 'REFLECT', '#ffe08a'); sfx('hit');
    return true;
  }
  blockState(dt, it) {
    this.facing = Math.atan2(this.aimy, this.aimx);
    this.moveBy(it, dt, 0.35);
    this.pose = 'idle'; this.poseFrame = 0;
    const held = it.skillHeld[this.blockSlot ?? 1];
    if ((!held && this.stateT > 0.15) || this.stateT > 1.5) {
      // bash
      const emp = this.blockHits > 0 ? 2 : 1;
      const ang = this.facing;
      coneHit(this.x, this.y, ang, 1.9, 2.2, this, this.hit(1.2 * emp, 'phys', { poise: 40 * emp, kb: 5, heavy: emp > 1, status: { stun: 0.8 }, tag: 'skill', skill: 'bulwark' }));
      slash(this.x, this.y, ang, 1.4, 1.6, '#e0c060', 0.18);
      sfx('swingHeavy'); camera.addShake(emp * 1.5);
      this.state = 'lock'; this.stateT = 0; this.lockT = 0.25; this.pose = 'atk'; this.poseFrame = 1;
    }
  }
  startWhirl() { this.state = 'whirl'; this.stateT = 0; this.whirlTick = 0; this.whirlFire = 0; }
  whirlState(dt, it) {
    this.moveBy(it, dt, 0.75);
    this.facing += dt * 18; this.pose = 'atk'; this.poseFrame = 1;
    this.whirlTick -= dt;
    if (this.whirlTick <= 0) {
      this.whirlTick = 0.25;
      const brand = this.buffs.brand;
      areaHit(this.x, this.y, 1.9, this, this.hit(0.6, brand ? 'fire' : 'phys', { poise: 8, kb: this.has('v_whirlfire') ? 0 : 1.5, tag: 'skill', skill: 'whirl' }));
      if (this.has('v_whirlfire')) query(this.x, this.y, 3.5, (e) => { if (e.hittable && isFoe(this, e) && !e.boss) { e.kbx += (this.x - e.x) * 1.2; e.kby += (this.y - e.y) * 1.2; } });
      slash(this.x, this.y, this.facing, 1.5, 3.2, brand ? '#ffb03a' : '#d8dce8', 0.2);
      sfx('swing', this);
    }
    if (this.has('v_whirlfire')) { this.whirlFire -= dt; if (this.whirlFire <= 0) { this.whirlFire = 0.4; zone(this.x, this.y, 1, 2.5, this, { kind: 'fire', dps: this.stats.wd * 0.3 * this.dmgMult('fire'), elem: 'fire', light: 20 }); } }
    if (this.stateT >= 1.6) this.toFree();
  }

  useSkill(i) {
    const id = this.hero.skills[i];
    if (!id) return false;
    const sk = SKILLS[id];
    if (sk.lvl > this.hero.level) return false;
    const mc = this.maxCharges(id);
    if (this.skillCharges[id] === undefined) this.skillCharges[id] = mc;
    if (this.skillCharges[id] <= 0) { if (this.intent.skill[i]) G.events.push({ t: 'deny', p: this, why: 'cd' }); return false; }
    const cost = sk.cost * (G.rift && G.rift.boons && G.rift.boons.cost ? 1 - G.rift.boons.cost : 1);
    if (this.focus < cost) { G.events.push({ t: 'deny', p: this, why: 'focus' }); sfx('deny'); return false; }
    this.focus -= cost;
    if (id === 'bulwark') this.blockSlot = i;
    this.facing = Math.atan2(this.aimy, this.aimx);
    const lock = sk.use(this, this.aim());
    this.skillCharges[id]--;
    if (this.cds[id] <= 0 || this.cds[id] === undefined) this.cds[id] = this.skillCd(id);
    if (this.legend('echomantle') && R() < 0.25) { this.skillCharges[id] = mc; this.cds[id] = 0; wordText(this.x, this.y, 'ECHO', '#c8a0ff'); }
    if (lock && this.state === 'free') { this.state = 'lock'; this.stateT = 0; this.lockT = lock; this.pose = this.calling === 'arcanist' ? 'cast' : 'atk'; this.poseFrame = 1; this.lockMove = this.calling === 'vanguard' ? 0.2 : 0.4; }
    G.events.push({ t: 'skill', p: this, id });
    return true;
  }

  // ---------- basic attacks ----------
  startAttack() {
    const C = this.calling;
    this.state = 'attack'; this.stateT = 0; this.atkFired = false;
    this.facing = Math.atan2(this.aimy, this.aimx);
    const sp = this.stats.aspd * (G.rift && G.rift.boons && G.rift.boons.aspd ? 1 + G.rift.boons.aspd : 1);
    if (C === 'vanguard') {
      this.atkDur = (this.combo === 2 ? 0.52 : 0.36) / sp;
      this.atkHitAt = this.atkDur * 0.42;
      sfx(this.combo === 2 ? 'swingHeavy' : 'swing');
      // small lunge toward target
      const d = this.autoTarget ? Math.hypot(this.autoTarget.x - this.x, this.autoTarget.y - this.y) : 9;
      this.lunge = d > 1.2 && d < 3 ? Math.min(0.9, d - 1.0) : 0.25;
    } else if (C === 'ranger') { this.atkDur = 0.4 / sp; this.atkHitAt = this.atkDur * 0.5; }
    else { this.atkDur = 0.44 / sp; this.atkHitAt = this.atkDur * 0.45; }
    this.pose = this.calling === 'arcanist' ? 'cast' : 'atk'; this.poseFrame = 0;
  }
  attackState(dt, it) {
    const C = this.calling, t = this.stateT;
    if (C === 'vanguard') {
      if (t < this.atkHitAt) { const step = this.lunge / this.atkHitAt * dt; G.level.move(this, Math.cos(this.facing) * step, Math.sin(this.facing) * step); }
      this.poseFrame = t < this.atkHitAt ? 0 : t < this.atkHitAt + 0.08 ? 1 : 2;
    } else {
      this.moveBy(it, dt, C === 'ranger' ? 0.5 : 0.45);
      this.facing = Math.atan2(this.aimy, this.aimx);
      this.poseFrame = t < this.atkHitAt ? 0 : 1;
    }
    if (!this.atkFired && t >= this.atkHitAt) { this.atkFired = true; this.basicHit(); }
    // animation cancel into dodge after the hit
    if (it.dodge && (this.atkFired || t < 0.05)) { if (this.tryDodge(it)) return; }
    if (this.atkFired) for (let i = 0; i < 4; i++) if (it.skill[i]) { this.toFree(); if (this.useSkill(i)) return; }
    if (t >= this.atkDur) {
      this.toFree();
      if (C === 'vanguard') { this.combo = (this.combo + 1) % 3; this.comboT = 0.65; }
    }
  }
  basicHit() {
    const C = this.calling, ang = this.facing;
    const brand = this.buffs.brand;
    const sear = this.has('v_sear') ? 1.1 : 1;
    let any = 0;
    if (C === 'vanguard') {
      const heavy = this.combo === 2;
      const r = heavy ? 2.0 : 1.7, w = heavy ? 2.6 : 2.1;
      const info = this.hit((heavy ? 1.8 : 1.0) * sear, 'phys', { poise: heavy ? 30 : 10, kb: heavy ? 4 : 1.2, heavy, tag: 'basic' });
      if (heavy && this.has('v_sear')) info.status = null;
      const set = new Set();
      any = coneHit(this.x, this.y, ang, r, w, this, info, set);
      if (brand || (heavy && this.has('v_sear'))) for (const e of set) hit(e, this.hit(brand ? 0.6 : 0.3, 'fire', { tag: 'basic', poise: 0 }));
      slash(this.x, this.y, ang, r * 0.85, w, brand ? '#ffb03a' : heavy ? '#ffe08a' : '#d8dce8', heavy ? 0.2 : 0.14, 8, this.combo === 1);
      if (heavy) { camera.addShake(any ? 2 : 0.5); if (this.legend('cinderblade')) zone(this.x + Math.cos(ang) * 1.2, this.y + Math.sin(ang) * 1.2, 1.2, 3, this, { kind: 'fire', dps: this.stats.wd * 0.4 * this.dmgMult('fire'), elem: 'fire', light: 26 }); }
      if (brand && this.has('v_brand') && any) { areaHit(this.x + Math.cos(ang) * 1.2, this.y + Math.sin(ang) * 1.2, 1, this, this.hit(0.4, 'fire', { tag: 'basic' })); }
      if (any) this.focus = Math.min(this.focusMax, this.focus + (heavy ? 12 : 7));
    } else if (C === 'ranger') {
      const elem = this.legend('rimestring') ? 'frost' : 'phys';
      const crit = this.buffs.vault ? true : undefined;
      if (this.buffs.vault) delete this.buffs.vault;
      shoot(this, this.x, this.y, ang, { speed: 17, range: 10, look: 'arrow', col: elem === 'frost' ? '#8ad8ff' : '#ffffff', hit: Object.assign(this.hit(0.95, elem, { poise: 6, kb: 1, tag: 'basic' }), crit ? { crit: true } : {}),
        onHit: (pr, e) => { this.focus = Math.min(this.focusMax, this.focus + 6); if (this.has('r_static') && R() < 0.25) { e.st.shock = 4; } } });
      sfx('bow');
    } else {
      const storm = this.legend('stormglass');
      shoot(this, this.x, this.y, ang, { speed: 12, range: 9, look: 'orb', col: storm ? '#c8a0ff' : '#9ad8ff', homing: 4, pierce: storm ? 1 : 0, chain: this.has('a_arc') ? 1 : 0, light: 22, lightCol: storm ? '#c8a0ff' : '#7ad0ff', trail: storm ? '#c8a0ff' : '#7ad0ff',
        hit: this.hit(0.9, storm ? 'storm' : 'phys', { poise: 5, kb: 0.8, tag: 'basic' }), onHit: () => { this.focus = Math.min(this.focusMax, this.focus + 5); } });
      sfx('cast');
    }
  }

  flare() {
    if (this.flareCd > 0) { G.events.push({ t: 'deny', p: this, why: 'flare' }); return; }
    this.flareCd = this.flareCdMax();
    const hearts = G.save ? G.save.world.hearts.length : 0;
    const r = (3.2 + hearts * 0.4) * (this.has('v_light') ? 1.3 : 1);
    const mult = (0.8 + hearts * 0.2) * (this.legend('lostlantern') ? 3 : 1);
    areaHit(this.x, this.y, r, this, this.hit(mult, 'light', { poise: 30, kb: 2, tag: 'flare' }));
    query(this.x, this.y, r, (e) => { if (e.st && e.st.shroud) e.st.revealed = 8; });
    flashCircle(this.x, this.y, r, '#fff2a0', 0.35); ring(this.x, this.y, r, '#ffe08a', 0.5); ring(this.x, this.y, r * 0.6, '#ffffff', 0.4);
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; particle(this.x, this.y, 10, Math.cos(a) * 9, Math.sin(a) * 9, 2, '#fff2a0', 0.5, { drag: 3, float: true }); }
    this.buffs.flareGlow = 3;
    sfx('flare'); camera.addShake(2);
    G.events.push({ t: 'flare', p: this });
  }
  drinkFlask() {
    const f = this.hero.flask;
    if (this.flaskCd > 0) return;
    if (f.charges < 1) { G.events.push({ t: 'deny', p: this, why: 'flask' }); sfx('deny'); return; }
    if (this.hp >= this.maxHp) { wordText(this.x, this.y, 'Full health', '#a8a8b8'); return; }
    f.charges -= 1; this.flaskCd = 0.6;
    this.healOverTime = this.maxHp * 0.5 * this.stats.flask; this.hotRate = this.healOverTime / 0.8;
    sfx('flask');
    for (let i = 0; i < 10; i++) particle(this.x + (R() - 0.5) * 0.6, this.y + (R() - 0.5) * 0.6, 4 + R() * 10, 0, 0, 12, '#e04060', 0.6, { float: true, fade: true });
  }
  preventDeath() {
    if (this.has('v_phoenix') && this.phoenixCd <= 0) {
      this.phoenixCd = 90; this.hp = this.maxHp * 0.4;
      areaHit(this.x, this.y, 3, this, this.hit(2, 'fire', { kb: 6, poise: 50 }));
      flashCircle(this.x, this.y, 3, '#ffb03a', 0.4); embers(this.x, this.y, 30); wordText(this.x, this.y, 'PHOENIX', '#ffb03a', true);
      sfx('fire');
      return true;
    }
    if (G.rift && G.rift.boons && G.rift.boons.secondWind && !G.rift.usedSecondWind) {
      G.rift.usedSecondWind = true; this.hp = this.maxHp * 0.5; wordText(this.x, this.y, 'SECOND WIND', '#ffe08a', true); return true;
    }
    return false;
  }
  onHurt(dmg, h) {
    padRumble(this.ctrl ? this.ctrl.devices || [] : [], 0.6, 0.4, 120);
    if (this.st.fortify) {}
    if (h.src && h.src.team !== this.team && this.legend('bramblecrown') && h.tag !== 'dot' && h.src.hittable && Math.hypot(h.src.x - this.x, h.src.y - this.y) < 2.5) hit(h.src, this.hit(0.6, 'phys', { tag: 'thorns' }));
    // brief invulnerability to avoid gank chains
    if (h.tag !== 'dot') { this.iframes = Math.max(this.iframes, 0.35); this.iframeBlink = true; setTimeoutG(0.35, () => (this.iframeBlink = false)); }
    if (this.state === 'free' || this.state === 'attack') { /* light flinch, no lock for responsiveness */ }
  }
  get dmgTakenMult() { return (this.st.fortify ? 0.6 : 1) * (this.buffs.lastStand ? 0.8 : 1) * (G.diffMult || 1); }

  render(ctx) {
    super.render(ctx);
    // block shield glint
    if (this.state === 'block') {
      const [sx, sy] = camera.toScreen(this.x + Math.cos(this.facing) * 0.45, this.y + Math.sin(this.facing) * 0.45, 12);
      ellipse(ctx, sx, sy, 3, 5, '#e0c060'); ellipse(ctx, sx, sy, 2, 4, '#fff2a0');
    }
  }
  overlay(ctx) {
    if (this.dead) return;
    const multi = G.players.length > 1;
    if (!multi && !this.remote) return;
    const [sx, sy] = camera.toScreen(this.x, this.y, 34);
    ctx.font = '10px Lantern'; ctx.textAlign = 'center';
    const col = ['#ffd36b', '#7ad0ff', '#9ad84a', '#e88fb0'][this.slot % 4];
    ctx.fillStyle = '#140c1c'; ctx.fillText(this.name, sx + 1, sy + 1);
    ctx.fillStyle = col; ctx.fillText(this.name, sx, sy);
    rect(ctx, sx - 8, sy + 2, 16, 2, '#3a2030'); rect(ctx, sx - 8, sy + 2, Math.ceil(16 * this.hp / this.maxHp), 2, '#5ad06a');
  }
  updatePuppet(dt) {
    // network-driven: interpolate toward target
    if (this.net) {
      const k = Math.min(1, dt * 14);
      this.x += (this.net.x - this.x) * k; this.y += (this.net.y - this.y) * k; this.z = this.net.z || 0;
      this.facing = this.net.f; this.pose = this.net.p; this.poseFrame = this.net.pf; this.hp = this.net.hp; this.maxHp = this.net.mhp;
      this.dead = !!this.net.dead; this.state = this.net.st || 'free';
    }
    this.animT += dt;
    if (this.flashT > 0) this.flashT -= dt;
  }
}
