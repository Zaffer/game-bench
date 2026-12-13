// Companions: taming, field AI, training, and turn-based pet battles.
import { G } from './state.js';
import { Entity, addEntity, query, nearest } from './entity.js';
import { hit, areaHit, coneHit, lineHit, shoot, tickStatus, isFoe, canAct, slowMult } from './combat.js';
import { burst, ring, wordText, particle, slash, flashCircle, beam, addFx } from './fx.js';
import { camera, makeCanvas, rect, ellipse } from './gfx.js';
import { actorFrame } from './actors.js';
import { sfx, playMusic } from './audio.js';
import { ui, $, el } from './ui.js';
import { tabRenderers } from './menus.js';
import { R, TAU, clamp, uid, esc, rng } from './util.js';

export const SPECIES = {
  foxling: { n: 'Foxling', el: 'fire', base: { pow: 6, grd: 4, spd: 8, wit: 5 }, moves: ['emberbite', 'flamedash', 'kindle'], field: 'flamedash', desc: 'A quick, fiery fox. Its tail never goes out.' },
  mossback: { n: 'Mossback', el: 'earth', base: { pow: 4, grd: 9, spd: 3, wit: 5 }, moves: ['shellbash', 'harden', 'regrowth'], field: 'taunt', desc: 'A gentle tortoise with a garden on its back. Draws enemy attention.' },
  moth: { n: 'Glimmermoth', el: 'storm', base: { pow: 5, grd: 4, spd: 7, wit: 8 }, moves: ['staticwing', 'glimmerdust', 'thunderwing'], field: 'zap', desc: 'Its wings crackle with static. Clever and hard to hit.' },
  frostpup: { n: 'Frostpup', el: 'frost', base: { pow: 6, grd: 5, spd: 7, wit: 5 }, moves: ['frostfang', 'howl', 'blizzard'], field: 'frostbreath', desc: 'Follows the coldest star. Loyal to a fault.' },
  boar: { n: 'Bristleboar', el: 'earth', base: { pow: 8, grd: 6, spd: 5, wit: 3 }, moves: ['tusk', 'charge', 'wallow'], field: 'charge', desc: 'Stubborn, strong, and always hungry.' },
  drakeling: { n: 'Drakeling', el: 'fire', base: { pow: 8, grd: 6, spd: 6, wit: 7 }, moves: ['firebreath', 'buffet', 'inferno'], field: 'firebreath', desc: 'Hatched from an ember egg in the Cinder Maw. Will grow up to be very large.' },
};
export const MOVES = {
  emberbite: { n: 'Ember Bite', el: 'fire', pw: 1.0, fx: { burn: 0.3 } }, flamedash: { n: 'Flame Dash', el: 'fire', pw: 1.35, prio: 1 }, kindle: { n: 'Kindle', el: 'fire', pw: 0, self: { pow: 1.3 } },
  shellbash: { n: 'Shell Bash', el: 'earth', pw: 1.0 }, harden: { n: 'Harden', el: 'earth', pw: 0, self: { grd: 1.5 } }, regrowth: { n: 'Regrowth', el: 'earth', pw: 0, heal: 0.35 },
  staticwing: { n: 'Static Wing', el: 'storm', pw: 1.0, fx: { shock: 0.5 } }, glimmerdust: { n: 'Glimmer Dust', el: 'storm', pw: 0, foe: { acc: 0.7 } }, thunderwing: { n: 'Thunderwing', el: 'storm', pw: 1.6, recoil: 0.15 },
  frostfang: { n: 'Frost Fang', el: 'frost', pw: 1.0, fx: { chill: 0.4 } }, howl: { n: 'Howl', el: 'frost', pw: 0, self: { pow: 1.3 } }, blizzard: { n: 'Blizzard Breath', el: 'frost', pw: 1.45 },
  tusk: { n: 'Tusk', el: 'earth', pw: 1.1 }, charge: { n: 'Charge', el: 'earth', pw: 1.7, recoil: 0.2 }, wallow: { n: 'Wallow', el: 'earth', pw: 0, heal: 0.3 },
  firebreath: { n: 'Firebreath', el: 'fire', pw: 1.3, fx: { burn: 0.3 } }, buffet: { n: 'Wing Buffet', el: 'earth', pw: 1.0, prio: 1 }, inferno: { n: 'Inferno', el: 'fire', pw: 2.1, recoil: 0.1 },
};
const BEATS = { fire: 'frost', frost: 'earth', earth: 'storm', storm: 'fire' };
const ELCOL = { fire: '#ff8a3a', frost: '#8ad8ff', storm: '#c8a0ff', earth: '#9ad84a' };
export function typeMult(a, d) { return BEATS[a] === d ? 1.5 : BEATS[d] === a ? 0.67 : 1; }

const S = () => G.save;
export function petMaxHp(p) { return Math.round(40 + p.lvl * 11 + p.st.grd * 7); }
export function petXpNeed(l) { return Math.round(30 * Math.pow(l, 1.5)); }
export function makePet(sp, lvl = 1) {
  const b = SPECIES[sp].base;
  const st = {}; for (const k in b) st[k] = b[k] + Math.floor(R() * 3);
  const p = { id: uid(), sp, name: SPECIES[sp].n, lvl, xp: 0, st, fat: 0, bond: 0 };
  for (let i = 1; i < lvl; i++) levelStats(p);
  p.hp = petMaxHp(p);
  return p;
}
function levelStats(p) { const b = SPECIES[p.sp].base; for (const k in p.st) p.st[k] += b[k] >= 7 ? 2 : 1; }
function penSlots() { return [0, 4, 7, 10][S().build.pen] || 4; }

// ---------------- field companion ----------------
class Companion extends Entity {
  constructor(data, owner) {
    super('pet', owner.x + 0.6, owner.y + 0.6);
    this.data = data; this.owner = owner; this.isPet = true; this.team = 0; this.hittable = true; this.kind = data.sp; this.name = data.name;
    this.r = 0.28; this.lvl = data.lvl; this.flying = data.sp === 'moth' || data.sp === 'drakeling';
    this.maxHp = petMaxHp(data) * 1.6; this.hp = this.maxHp; this.speed = 4.6 + data.st.spd * 0.05;
    this.atkCd = 0; this.specCd = 4; this.target = null; this.state = 'follow'; this.koT = 0; this.light = 0;
    this.armor = data.st.grd * 4; this.maxPoise = 0;
    if (data.sp === 'foxling' || data.sp === 'drakeling') { this.light = 28; this.lightCol = '#ff8a3a'; }
  }
  dmgBase() { const o = this.owner; return o.stats.wd * (0.35 + this.data.st.pow * 0.03) * o.stats.pet; }
  update(dt) {
    tickStatus(this, dt);
    const o = this.owner;
    if (this.dead) { this.koT += dt; if (this.koT > 20) { this.dead = false; this.hp = this.maxHp * 0.5; this.koT = 0; this.pose = 'idle'; ring(this.x, this.y, 1, '#9ad84a'); } return; }
    this.animT += dt;
    if (this.atkCd > 0) this.atkCd -= dt;
    if (this.specCd > 0) this.specCd -= dt;
    if (this.kbx || this.kby) { G.level.move(this, this.kbx * dt, this.kby * dt, this.flying ? 'fly' : 'walk'); this.kbx *= 0.85; this.kby *= 0.85; if (Math.abs(this.kbx) + Math.abs(this.kby) < 0.05) this.kbx = this.kby = 0; }
    if (!canAct(this)) { this.pose = 'hurt'; return; }
    // leash: teleport if far
    const od = Math.hypot(o.x - this.x, o.y - this.y);
    if (od > 14 || (G.level !== this.level && this.level)) { this.x = o.x + 0.5; this.y = o.y + 0.5; }
    this.level = G.level;
    // pick a target: what the owner is fighting
    if (!this.target || this.target.dead || Math.hypot(this.target.x - o.x, this.target.y - o.y) > 9) {
      this.target = nearest(o.x, o.y, 6.5, (e) => e.hittable && e.team === 1 && !e.dead && !e.untargetable && e.state !== 'idle' && e.state !== 'wander' && e.state !== 'submerged' || (e.boss && !e.dead));
    }
    const t = this.target;
    if (t && od < 10) {
      const d = Math.hypot(t.x - this.x, t.y - this.y);
      this.facing = Math.atan2(t.y - this.y, t.x - this.x);
      if (this.specCd <= 0 && d < 5) { this.special(t); return; }
      if (d > 1.1) { this.moveTo(t.x, t.y, dt, 1); this.pose = 'walk'; }
      else if (this.atkCd <= 0) {
        this.atkCd = 1.1 - this.data.st.spd * 0.02;
        this.pose = 'atk'; this.poseFrame = 1;
        hit(t, { dmg: this.dmgBase(), elem: elemOf(this.data.sp), src: this, kb: 1, poise: 6, tag: 'pet' });
        slash(this.x, this.y, this.facing, 0.8, 1.6, ELCOL[SPECIES[this.data.sp].el], 0.12);
        setTimeout(() => (this.poseFrame = -1), 150);
      } else this.pose = 'idle';
    } else {
      // follow behind owner
      const bx = o.x - o.aimx * 1.1 + 0.4, by = o.y - o.aimy * 1.1 + 0.4;
      const d = Math.hypot(bx - this.x, by - this.y);
      if (d > 0.6) { this.moveTo(bx, by, dt, d > 3 ? 1.3 : 0.9); this.pose = 'walk'; this.facing = Math.atan2(by - this.y, bx - this.x); }
      else this.pose = 'idle';
    }
  }
  moveTo(x, y, dt, m) {
    const dx = x - this.x, dy = y - this.y, l = Math.hypot(dx, dy) || 1;
    G.level.move(this, dx / l * this.speed * m * dt * slowMult(this), dy / l * this.speed * m * dt * slowMult(this), this.flying ? 'fly' : 'walk');
  }
  special(t, manual) {
    const sp = SPECIES[this.data.sp].field, b = this.dmgBase();
    this.specCd = manual ? 8 : 10 - this.data.st.wit * 0.15;
    this.pose = 'atk'; this.poseFrame = 1;
    const ang = Math.atan2(t.y - this.y, t.x - this.x);
    switch (sp) {
      case 'flamedash': { const ox = this.x, oy = this.y; G.level.move(this, Math.cos(ang) * 3, Math.sin(ang) * 3, 'walk'); lineHit(ox, oy, this.x, this.y, 0.7, this, { dmg: b * 2.2, elem: 'fire', src: this, kb: 2, tag: 'pet' }); beam(ox, oy, this.x, this.y, '#ffb03a', 0.25, 4); sfx('fire', this); break; }
      case 'taunt': { query(this.x, this.y, 5, (e) => { if (e.type === 'mob' && e.team === 1 && !e.boss) { e.target = this; e.atkTarget = this; } }); this.st.fortify = 4; this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.2); ring(this.x, this.y, 5, '#9ad84a'); wordText(this.x, this.y, 'TAUNT', '#9ad84a'); G.targetables = [this]; setTimeout(() => (G.targetables = null), 4000); break; }
      case 'zap': { let from = this, set = new Set(); let tg = t; for (let i = 0; i < 4 && tg; i++) { beam(from.x, from.y, tg.x, tg.y, '#c8a0ff', 0.2, 8, 5); hit(tg, { dmg: b * 1.4, elem: 'storm', src: this, tag: 'pet' }); set.add(tg); from = tg; tg = nearest(tg.x, tg.y, 4, (e) => e.hittable && e.team === 1 && !set.has(e)); } sfx('zap', this); break; }
      case 'frostbreath': { coneHit(this.x, this.y, ang, 3, 1.2, this, { dmg: b * 1.8, elem: 'frost', src: this, statusPower: 2, tag: 'pet' }); for (let i = 0; i < 14; i++) { const a = ang + (R() - 0.5) * 1.1; particle(this.x, this.y, 6, Math.cos(a) * 8, Math.sin(a) * 8, 1, '#c8f0ff', 0.35, { drag: 3, float: true }); } sfx('frost', this); break; }
      case 'charge': { const ox = this.x, oy = this.y; G.level.move(this, Math.cos(ang) * 4, Math.sin(ang) * 4, 'walk'); lineHit(ox, oy, this.x, this.y, 0.8, this, { dmg: b * 2.4, elem: 'phys', src: this, kb: 5, poise: 30, tag: 'pet' }); sfx('hitHeavy', this); break; }
      case 'firebreath': { coneHit(this.x, this.y, ang, 3.5, 1.1, this, { dmg: b * 2.2, elem: 'fire', src: this, tag: 'pet' }); for (let i = 0; i < 16; i++) { const a = ang + (R() - 0.5) * 1; particle(this.x, this.y, 10, Math.cos(a) * 9, Math.sin(a) * 9, 1, R() < 0.5 ? '#ffb03a' : '#ff6a2a', 0.35, { drag: 3, float: true }); } sfx('fire', this); break; }
    }
    setTimeout(() => (this.poseFrame = -1), 250);
  }
  onDeath() { wordText(this.x, this.y, this.name + ' is down!', '#e04040'); this.koT = 0; this.deathT = undefined; }
  overlay(ctx) {
    if (this.dead) return;
    const [sx, sy] = camera.toScreen(this.x, this.y, 22);
    if (this.hp < this.maxHp) { rect(ctx, sx - 7, sy, 14, 2, '#3a2030'); rect(ctx, sx - 7, sy, Math.ceil(14 * this.hp / this.maxHp), 2, '#6ad06a'); }
  }
  render(ctx) { if (this.dead) { ctx.globalAlpha = 0.5; super.render(ctx); ctx.globalAlpha = 1; return; } super.render(ctx); }
}
function elemOf(sp) { const e = SPECIES[sp].el; return e === 'earth' ? 'phys' : e; }

export const pets = {
  spawnActive() {
    if (G.activePet) { G.activePet.remove = true; G.activePet = null; }
    const a = S().activePet;
    const data = S().pets[a];
    const owner = G.players[0];
    if (!data || !owner) return;
    G.activePet = addEntity(new Companion(data, owner));
  },
  update(dt) {
    // passive fatigue recovery
    this._t = (this._t || 0) + dt;
    if (this._t > 6) { this._t = 0; for (const p of S().pets) p.fat = Math.max(0, p.fat - 1); }
    if (G.activePet && !G.entities.includes(G.activePet) && !G.activePet.remove) G.entities.push(G.activePet);
  },
  command(p) {
    const pet = G.activePet;
    if (!pet || pet.dead) { ui.toast('No companion is with you.'); return; }
    if (pet.specCd > 0) { wordText(pet.x, pet.y, Math.ceil(pet.specCd) + 's', '#a8a8b8'); return; }
    const t = p.autoTarget || nearest(p.x + p.aimx * 3, p.y + p.aimy * 3, 6, (e) => e.hittable && e.team === 1 && !e.dead);
    if (!t) { wordText(pet.x, pet.y, '?', '#ffffff'); return; }
    pet.target = t; pet.special(t, true);
  },
  onOwnerKill(t) {
    const pet = G.activePet;
    if (!pet || !pet.data) return;
    const d = pet.data;
    if (d.lvl >= G.players[0].hero.level + 1) return;
    d.xp += Math.max(1, Math.round((t.xp || 4) * 0.8));
    while (d.xp >= petXpNeed(d.lvl)) {
      d.xp -= petXpNeed(d.lvl); d.lvl++; levelStats(d);
      pet.maxHp = petMaxHp(d) * 1.6; pet.hp = pet.maxHp; pet.lvl = d.lvl;
      wordText(pet.x, pet.y, d.name + ' Lv ' + d.lvl, '#9ad84a', true); sfx('levelup');
    }
  },
  tameCandidate(p) {
    let best = null;
    query(p.x, p.y, 2.4, (e) => { if (e.type === 'mob' && e.tameable && !e.dead && e.hp / e.maxHp < 0.4) best = e; });
    return best;
  },
  tryTame(p, m) {
    if (S().petTreats <= 0) { ui.toast('You need a Treat. Buy them from Pell or bake them from sunwheat.'); sfx('deny'); return; }
    if (S().pets.length >= penSlots()) { ui.toast('Your Beast Pen is full. Upgrade it with Hobb.'); return; }
    S().petTreats--;
    const f = m.hp / m.maxHp;
    const chance = clamp(0.55 + (0.4 - f) * 1.5 + (m.tameTries || 0) * 0.15, 0.3, 0.97);
    m.tameTries = (m.tameTries || 0) + 1;
    for (let i = 0; i < 6; i++) particle(m.x, m.y, 14, (R() - 0.5) * 3, (R() - 0.5) * 3, 10, '#e88fb0', 0.8, { float: true });
    if (R() < chance) {
      const data = makePet(m.mobId, Math.max(1, m.lvl - 1));
      S().pets.push(data);
      m.remove = true; m.dead = true;
      wordText(m.x, m.y, 'BEFRIENDED!', '#e88fb0', true, 1.6); sfx('tame'); ring(m.x, m.y, 1.5, '#e88fb0', 0.6);
      import('./story.js').then((s) => s.story.event('tamed'));
      if (S().activePet < 0 || !G.activePet) { S().activePet = S().pets.length - 1; this.spawnActive(); G.activePet.x = m.x; G.activePet.y = m.y; }
      ui.toast(`${data.name} joined you! Manage companions at Bram’s Beast Pen.`);
      if (!S().world.flags.petTip) { S().world.flags.petTip = 1; ui.hint(`Your companion fights beside you. Press ${ui.key('pet')} to command its special attack.`, 7000); }
    } else {
      wordText(m.x, m.y, 'It hesitates...', '#e0a0b0'); sfx('deny');
      m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.05);
    }
  },
  onRest() { for (const p of S().pets) { p.fat = 0; p.hp = petMaxHp(p); } if (G.activePet && G.activePet.dead) { G.activePet.dead = false; G.activePet.hp = G.activePet.maxHp; } },
  beforeSave() {},
  giveEgg() {
    const d = makePet('drakeling', Math.max(3, G.players[0].hero.level - 2));
    if (S().pets.length < penSlots() + 1) S().pets.push(d);
    ui.toast('An ember egg hatched into a Drakeling! It joins your companions.');
  },
};

// ---------------- pet icon canvas ----------------
export function petCanvas(sp, scale = 1, back = false, mirror = false, pose = 'idle', frame = 0) {
  const fr = actorFrame(sp, pose, frame, back, mirror);
  const c = makeCanvas(fr.c.width, fr.c.height);
  c.getContext('2d').drawImage(fr.c, 0, 0);
  return c;
}

// ---------------- companions tab ----------------
tabRenderers._pets = (body, args, L, rerender) => {
  const list = S().pets;
  body.innerHTML = `<div class="col scroll" style="width:40%"><div class="hdr">Companions (${list.length}/${penSlots()}) • Treats: ${S().petTreats}</div><div class="col plist"></div></div><div class="col grow pinfo"></div>`;
  const pl = $('.plist', body), info = $('.pinfo', body);
  if (!list.length) { info.innerHTML = '<div class="dim">Weaken a wild beast (foxling, mossback, glimmermoth, frostpup, bristleboar) and offer it a treat to befriend it.</div>'; return; }
  list.forEach((p, i) => {
    const b = el('button', 'btn row' + (i === S().activePet ? ' primary' : ''), ''); b.dataset.nav = ''; b.dataset.nid = 'p' + i;
    const c = petCanvas(p.sp); c.style.width = c.width * 1.5 + 'px'; c.style.imageRendering = 'pixelated';
    b.append(c, el('span', '', `${esc(p.name)} <span class="dim">Lv ${p.lvl}</span>`));
    b.onfocusnav = b.onmouseenter = () => showInfo(p, i);
    b.onclick = () => { S().activePet = i; pets.spawnActive(); sfx('uiOk'); L.focusId = 'p' + i; rerender(); };
    pl.appendChild(b);
  });
  const showInfo = (p, i) => {
    const s = SPECIES[p.sp];
    info.innerHTML = `<div class="gold">${esc(p.name)} <span class="dim">— ${s.n}, <span style="color:${ELCOL[s.el]}">${s.el}</span></span></div><div>${s.desc}</div><div class="sep"></div>
      <div class="stat"><span class="dim">Level</span><b>${p.lvl} (${p.xp}/${petXpNeed(p.lvl)} xp)</b></div><div class="stat"><span class="dim">Power</span><b>${p.st.pow}</b></div><div class="stat"><span class="dim">Guard</span><b>${p.st.grd}</b></div><div class="stat"><span class="dim">Speed</span><b>${p.st.spd}</b></div><div class="stat"><span class="dim">Wits</span><b>${p.st.wit}</b></div>
      <div class="stat"><span class="dim">Fatigue</span><b>${p.fat}%</b></div><div class="sep"></div><div class="dim">Battle moves: ${s.moves.map((m) => MOVES[m].n).join(', ')}</div><div class="dim">Field special (${'G'}): ${{ flamedash: 'Flame Dash', taunt: 'Taunt & Shield', zap: 'Chain Zap', frostbreath: 'Frost Breath', charge: 'Charge', firebreath: 'Firebreath' }[s.field]}</div>
      ${i === S().activePet ? '<div class="green">Active companion</div>' : '<div class="dim">Select to make active.</div>'}`;
  };
  showInfo(list[Math.max(0, S().activePet)] || list[0], Math.max(0, S().activePet));
};

// ---------------- Beastkeeper: training + arena ----------------
const DRILLS = [
  { id: 'pow', n: 'Boulder Push', st: 'pow', d: 'Builds Power' }, { id: 'grd', n: 'Log Stand', st: 'grd', d: 'Builds Guard' },
  { id: 'spd', n: 'Meadow Sprint', st: 'spd', d: 'Builds Speed' }, { id: 'wit', n: 'Puzzle Box', st: 'wit', d: 'Builds Wits' },
];
ui.register('beastkeeper', (args) => {
  const L = ui.panel(`<div class="hdr">Bram’s Beast Pen</div><div class="col">
    <button class="btn primary" data-nav data-a="arena" data-default="1">Pet Arena (battles)</button>
    <button class="btn" data-nav data-a="train">Train a companion</button>
    <button class="btn" data-nav data-a="list">Manage companions</button>
    <button class="btn" data-nav data-a="treat">Bake treats (1 sunwheat → 2 treats)</button>
    <button class="btn" data-nav data-close>Leave</button></div>`, { narrow: true });
  L.root.onclick = (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return;
    if (a === 'list') { L.close(); ui.open('menu', { tab: 'pets', p: args.p }); }
    if (a === 'train') { L.close(); ui.open('train', args); }
    if (a === 'arena') { L.close(); ui.open('arena', args); }
    if (a === 'treat') { const c = S().farm.crops; if ((c.sunwheat || 0) < 1) { ui.toast('You need sunwheat from the fields.'); return; } c.sunwheat--; S().petTreats += 2; sfx('pickup'); ui.toast(`+2 Treats (now ${S().petTreats})`); }
  };
});
ui.register('train', (args) => {
  const list = S().pets;
  if (!list.length) { ui.toast('Befriend a beast first.'); return; }
  let sel = Math.max(0, S().activePet);
  const L = ui.panel(`<div class="tabs"><span class="hdr grow">Training Yard</span><button class="btn x" data-nav data-close>×</button></div><div class="pbody"></div>`, {});
  const body = $('.pbody', L.root);
  const render = () => {
    const p = list[sel];
    body.innerHTML = `<div class="col" style="width:36%">${list.map((q, i) => `<button class="btn ${i === sel ? 'primary' : ''}" data-nav data-p="${i}">${esc(q.name)} Lv${q.lvl} • ${q.fat}% tired</button>`).join('')}</div>
      <div class="col grow"><canvas class="yard" width="160" height="70" style="width:100%;image-rendering:pixelated;background:#2a3a20;border:2px solid #140c1c"></canvas>
      <div class="dim">Drills cost a treat. Tired companions train poorly — they recover over time and fully when you rest.</div>
      <div class="row wrap">${DRILLS.map((d) => `<button class="btn" data-nav data-d="${d.id}">${d.n}<br><span class="dim">${d.d} (${p.st[d.st]})</span></button>`).join('')}</div><div class="res gold"></div></div>`;
    drawYard($('.yard', body), p, null);
    body.querySelectorAll('[data-p]').forEach((b) => b.onclick = () => { sel = +b.dataset.p; render(); ui.refocus(L); });
    body.querySelectorAll('[data-d]').forEach((b) => b.onclick = () => {
      if (S().petTreats < 1) { ui.toast('You need a treat.'); sfx('deny'); return; }
      S().petTreats--;
      const d = DRILLS.find((x) => x.id === b.dataset.d);
      const pen = 1 + [0, 0, 0.25, 0.5][S().build.pen];
      const roll = R() * (1 - p.fat / 140) * pen + p.st.wit * 0.01;
      const res = roll > 0.85 ? ['GREAT!', 3] : roll > 0.55 ? ['Good', 2] : roll > 0.25 ? ['Okay', 1] : ['Failed...', 0];
      p.st[d.st] += res[1]; p.fat = Math.min(100, p.fat + 18); p.bond = (p.bond || 0) + 1;
      drawYard($('.yard', body), p, d.id, () => { $('.res', body).innerHTML = `${res[0]} ${d.st.toUpperCase()} +${res[1]}`; sfx(res[1] >= 2 ? 'levelup' : res[1] ? 'pickup' : 'deny'); });
      body.querySelectorAll('[data-d]').forEach((x) => x.disabled = true);
      setTimeout(() => { render(); $('.res', body).innerHTML = `${res[0]} ${d.st.toUpperCase()} +${res[1]}`; ui.refocus(L); if (G.activePet && G.activePet.data === p) pets.spawnActive(); }, 1300);
    });
    ui.refocus(L);
  };
  render();
});
function drawYard(c, p, drill, done) {
  const x = c.getContext('2d');
  let t0 = performance.now();
  const frame = () => {
    const t = (performance.now() - t0) / 1000;
    x.fillStyle = '#3a5a2a'; x.fillRect(0, 0, 160, 70);
    for (let i = 0; i < 40; i++) { x.fillStyle = i % 2 ? '#4a6a32' : '#2f4a22'; x.fillRect((i * 37) % 160, (i * 23) % 70, 2, 1); }
    let px = 40, pose = 'idle', fr = Math.floor(t * 2) % 2;
    if (drill) {
      pose = 'walk'; fr = Math.floor(t * 10) % 4;
      if (drill === 'spd') px = 20 + (t * 140) % 120;
      if (drill === 'pow') { px = 40 + Math.min(t, 1) * 40; x.fillStyle = '#6e6b76'; x.beginPath(); x.fillRect(px + 14, 34, 18, 16); }
      if (drill === 'grd') { pose = 'idle'; x.fillStyle = '#7a512e'; x.fillRect(70, 20 + Math.min(t * 40, 26), 30, 6); }
      if (drill === 'wit') { pose = 'idle'; x.fillStyle = '#c8a040'; x.fillRect(70, 38, 12, 12); x.fillStyle = '#fff0a0'; if (Math.floor(t * 4) % 2) x.fillRect(74, 34, 4, 4); }
    }
    const fra = actorFrame(p.sp, pose, fr, false, false);
    x.drawImage(fra.c, Math.round(px - fra.ax), Math.round(56 - fra.ay));
    if (drill && t < 1.2) requestAnimationFrame(frame); else if (drill && done) done();
  };
  frame();
}

// ---------------- Pet battles ----------------
const TRAINERS = [
  { n: 'Tamsin (apprentice)', team: [['foxling', -1]], reward: 40 },
  { n: 'Old Ferro', team: [['mossback', 0], ['boar', -1]], reward: 70 },
  { n: 'Lark the Swift', team: [['moth', 1], ['foxling', 1], ['frostpup', 0]], reward: 110 },
  { n: 'Bram the Beastkeeper', team: [['boar', 2], ['frostpup', 2], ['drakeling', 2]], reward: 250, champ: true },
];
ui.register('arena', (args) => {
  const won = S().world.petWins || {};
  const L = ui.panel(`<div class="hdr">Pet Arena</div><div class="dim">Pick up to 3 companions. Win against each trainer to face Bram.</div><div class="col list" style="margin-top:4px"></div>
    ${G.net && G.net.room ? '<button class="btn" data-nav data-pvp>Challenge online friend</button>' : ''}<button class="btn" data-nav data-close>Leave</button>`, { narrow: true });
  const list = $('.list', L.root);
  TRAINERS.forEach((t, i) => {
    const locked = t.champ && TRAINERS.slice(0, 3).some((_, j) => !won[j]);
    const b = el('button', 'btn' + (locked ? ' off' : ''), `${t.n}${won[i] ? ' ✓' : ''} <span class="dim">(${t.team.length} pets)</span>`); b.dataset.nav = '';
    b.onclick = () => { if (locked) { ui.toast('Beat the other trainers first.'); return; } if (!S().pets.length) { ui.toast('You have no companions.'); return; } L.close(); startPetBattle(i); };
    list.appendChild(b);
  });
  const pvp = L.root.querySelector('[data-pvp]'); if (pvp) pvp.onclick = () => { L.close(); import('./net.js').then((m) => m.net.challenge('pets')); };
});

function battlePet(data) { return { d: data, hp: petMaxHp(data), max: petMaxHp(data), mods: { pow: 1, grd: 1, acc: 1 }, st: {} }; }
export function startPetBattle(ti, remote) {
  const plv = Math.max(1, ...S().pets.map((p) => p.lvl));
  const mine = S().pets.slice().sort((a, b) => (b === S().pets[S().activePet]) - (a === S().pets[S().activePet]) || b.lvl - a.lvl).slice(0, 3).map(battlePet);
  let foe;
  if (remote) foe = remote.team.map(battlePet);
  else foe = TRAINERS[ti].team.map(([sp, d]) => battlePet(makePet(sp, Math.max(1, plv + d))));
  const B = { mine, foe, a: 0, b: 0, log: [], over: false, ti, remote };
  const rand = remote ? rng(remote.seed) : R;
  playMusic('cards');
  const L = ui.panel(`<div class="tabs"><span class="hdr grow">Pet Battle — ${remote ? esc(remote.name) : TRAINERS[ti].n}</span></div><div class="pbody" style="flex-direction:column"><canvas class="field" width="240" height="90" style="width:100%;max-height:45%;image-rendering:pixelated;border:2px solid #140c1c"></canvas>
    <div class="row" style="justify-content:space-between"><div class="col me" style="width:48%"></div><div class="col them" style="width:48%;text-align:right"></div></div><div class="log dim" style="min-height:2.4em"></div><div class="row wrap acts"></div></div>`, { onBack: () => {} });
  B.L = L;
  const cv = $('.field', L.root);
  let anim = { t: 0, who: null };
  const draw = () => {
    if (!document.body.contains(cv)) return;
    const x = cv.getContext('2d');
    x.imageSmoothingEnabled = false;
    x.fillStyle = '#4a6a32'; x.fillRect(0, 0, 240, 90);
    for (let i = 0; i < 60; i++) { x.fillStyle = i % 3 ? '#5a7a3a' : '#3a5a2a'; x.fillRect((i * 53) % 240, 8 + (i * 29) % 50, 2, 1); }
    x.fillStyle = '#8ab0d0'; x.fillRect(0, 0, 240, 14); x.fillStyle = '#6a90b8'; x.fillRect(0, 10, 240, 4); x.fillStyle = '#5a7a3a'; x.fillRect(0, 60, 240, 30);
    x.fillStyle = '#3a5a2a'; x.beginPath(); x.ellipse(60, 70, 34, 8, 0, 0, TAU); x.fill(); x.beginPath(); x.ellipse(180, 46, 30, 7, 0, 0, TAU); x.fill();
    const t = performance.now() / 1000;
    const pa = B.mine[B.a], pb = B.foe[B.b];
    const lunge = (who) => (anim.who === who && t - anim.t < 0.3 ? Math.sin((t - anim.t) / 0.3 * Math.PI) * 14 : 0);
    if (pa) { const f = actorFrame(pa.d.sp, pa.hp > 0 ? 'idle' : 'dead', Math.floor(t * 2) % 2, true, false); x.save(); x.translate(60 + lunge('me'), 70); x.scale(2, 2); x.drawImage(f.c, -f.ax, -f.ay); x.restore(); }
    if (pb) { const f = actorFrame(pb.d.sp, pb.hp > 0 ? 'idle' : 'dead', Math.floor(t * 2) % 2, false, true); x.save(); x.translate(180 - lunge('them'), 46); x.scale(2, 2); x.drawImage(f.c, -f.ax, -f.ay); x.restore(); }
    requestAnimationFrame(draw);
  };
  draw();
  const bar = (p) => `<div>${esc(p.d.name)} <span class="dim">Lv${p.d.lvl}</span> <span style="color:${ELCOL[SPECIES[p.d.sp].el]}">${SPECIES[p.d.sp].el}</span></div><div class="bar hp"><i style="width:${Math.max(0, p.hp / p.max * 100)}%"></i><span>${Math.max(0, Math.ceil(p.hp))}/${p.max}</span></div>${Object.keys(p.st).filter((k) => p.st[k] > 0).map((k) => `<span class="dim">${k}</span>`).join(' ')}`;
  const render = () => {
    $('.me', L.root).innerHTML = bar(B.mine[B.a]) + `<div class="dim">Team: ${B.mine.map((p) => p.hp > 0 ? '●' : '○').join('')}</div>`;
    $('.them', L.root).innerHTML = bar(B.foe[B.b]) + `<div class="dim">Team: ${B.foe.map((p) => p.hp > 0 ? '●' : '○').join('')}</div>`;
    $('.log', L.root).innerHTML = B.log.slice(-2).join('<br>');
    const acts = $('.acts', L.root);
    if (B.over) { acts.innerHTML = `<button class="btn primary" data-nav data-end data-default="1">Leave the arena</button>`; acts.querySelector('[data-end]').onclick = () => { L.close(); playMusic('village'); }; ui.autoFocus(L); return; }
    if (B.waiting) { acts.innerHTML = '<span class="dim">Waiting for opponent…</span>'; return; }
    const me = B.mine[B.a];
    acts.innerHTML = SPECIES[me.d.sp].moves.map((m) => { const M = MOVES[m]; const eff = M.pw ? typeMult(M.el, SPECIES[B.foe[B.b].d.sp].el) : 1; return `<button class="btn" data-nav data-m="${m}"><span style="color:${ELCOL[M.el]}">${M.n}</span>${M.pw ? ` <span class="dim">${Math.round(M.pw * 100)}</span>` : ''}${eff > 1 ? ' <span class="green">▲</span>' : eff < 1 ? ' <span class="red">▼</span>' : ''}</button>`; }).join('') +
      B.mine.map((p, i) => i !== B.a && p.hp > 0 ? `<button class="btn" data-nav data-sw="${i}">Switch: ${esc(p.d.name)}</button>` : '').join('') + `<button class="btn danger" data-nav data-flee>Forfeit</button>`;
    acts.querySelectorAll('[data-m]').forEach((b) => b.onclick = () => turn({ m: b.dataset.m }));
    acts.querySelectorAll('[data-sw]').forEach((b) => b.onclick = () => turn({ sw: +b.dataset.sw }));
    acts.querySelector('[data-flee]').onclick = () => { B.over = true; B.log.push('You forfeit.'); if (B.remote) B.remote.send({ forfeit: 1 }); render(); };
    ui.autoFocus(L);
  };
  const aiPick = () => {
    const me = B.foe[B.b], op = B.mine[B.a];
    const moves = SPECIES[me.d.sp].moves;
    let best = moves[0], bs = -1;
    for (const m of moves) {
      const M = MOVES[m];
      let s = M.pw * typeMult(M.el, SPECIES[op.d.sp].el) * (0.8 + R() * 0.4);
      if (M.heal && me.hp < me.max * 0.45) s = 1.8;
      if (M.self && R() < 0.25 && !me.boosted) s = 1.4;
      if (M.foe && R() < 0.2) s = 1.2;
      if (s > bs) { bs = s; best = m; }
    }
    return { m: best };
  };
  const doMove = (atk, def, m, who) => {
    const M = MOVES[m];
    if (atk.st.chill > 0 && rand() < 0.25) { B.log.push(`${atk.d.name} is frozen stiff!`); return; }
    B.log.push(`${atk.d.name} used <span style="color:${ELCOL[M.el]}">${M.n}</span>!`);
    anim = { t: performance.now() / 1000, who };
    if (M.heal) { atk.hp = Math.min(atk.max, atk.hp + atk.max * M.heal); sfx('flask'); return; }
    if (M.self) { for (const k in M.self) atk.mods[k] *= M.self[k]; atk.boosted = 1; sfx('cast'); return; }
    if (M.foe) { for (const k in M.foe) def.mods[k] *= M.foe[k]; sfx('cast'); return; }
    if (rand() > 0.95 * atk.mods.acc) { B.log.push('It missed!'); return; }
    const tm = typeMult(M.el, SPECIES[def.d.sp].el);
    let dmg = (8 + atk.d.lvl * 2.6) * M.pw * Math.sqrt((atk.d.st.pow * atk.mods.pow) / Math.max(1, def.d.st.grd * def.mods.grd)) * tm * (0.9 + rand() * 0.2);
    if (def.st.shock > 0) dmg *= 1.25;
    const crit = rand() < 0.06 + atk.d.st.wit * 0.006; if (crit) dmg *= 1.5;
    def.hp -= Math.round(dmg);
    if (tm > 1) B.log.push('It’s super effective!'); else if (tm < 1) B.log.push('It’s not very effective…');
    if (crit) B.log.push('A critical hit!');
    sfx(crit ? 'hitHeavy' : 'hit');
    if (M.fx) for (const k in M.fx) if (rand() < M.fx[k]) { def.st[k] = 3; B.log.push(`${def.d.name} is ${k === 'burn' ? 'burning' : k === 'chill' ? 'chilled' : 'shocked'}!`); }
    if (M.recoil) atk.hp -= Math.round(atk.max * M.recoil);
  };
  const endTurn = () => {
    for (const p of [B.mine[B.a], B.foe[B.b]]) { if (p.st.burn > 0 && p.hp > 0) { p.hp -= Math.round(p.max * 0.06); B.log.push(`${p.d.name} is hurt by the burn.`); } for (const k in p.st) p.st[k]--; }
    const nextAlive = (arr, i) => arr.findIndex((p, j) => p.hp > 0 && j !== i);
    if (B.foe[B.b].hp <= 0) { B.log.push(`${B.foe[B.b].d.name} fainted!`); const n = nextAlive(B.foe, B.b); if (n < 0) return win(true); B.b = n; B.log.push(`Opponent sends out ${B.foe[B.b].d.name}!`); }
    if (B.mine[B.a].hp <= 0) { B.log.push(`${B.mine[B.a].d.name} fainted!`); const n = nextAlive(B.mine, B.a); if (n < 0) return win(false); B.a = n; B.log.push(`Go, ${B.mine[B.a].d.name}!`); }
    render();
  };
  const win = (w) => {
    B.over = true;
    if (w) {
      B.log.push('<span class="gold">You win!</span>'); sfx('quest');
      if (!B.remote) {
        const t = TRAINERS[B.ti]; const first = !(S().world.petWins || {})[B.ti];
        S().world.petWins = Object.assign(S().world.petWins || {}, { [B.ti]: 1 });
        S().gold += t.reward * (first ? 2 : 1); S().petTreats += 2;
        for (const p of B.mine) { p.d.xp += 20 + p.d.lvl * 4; while (p.d.xp >= petXpNeed(p.d.lvl)) { p.d.xp -= petXpNeed(p.d.lvl); p.d.lvl++; levelStats(p.d); } }
        ui.toast(`+${t.reward * (first ? 2 : 1)}g, +2 treats${t.champ && first ? ' — Bram gives you his prized Drakeling egg!' : ''}`);
        if (t.champ && first) pets.giveEgg();
      }
    } else { B.log.push('<span class="red">You lost.</span> Train your companions and try again.'); sfx('deny'); }
    for (const p of B.mine) p.d.fat = Math.min(100, p.d.fat + 10);
    render();
  };
  const turn = (mine) => {
    if (B.over) return;
    if (B.remote) { B.waiting = true; B.myAct = mine; B.remote.send({ act: mine }); render(); tryResolve(); return; }
    resolve(mine, aiPick());
  };
  const resolve = (mine, theirs) => {
    if (mine.sw !== undefined) { B.a = mine.sw; B.log.push(`Go, ${B.mine[B.a].d.name}!`); }
    if (theirs.sw !== undefined) { B.b = theirs.sw; B.log.push(`Opponent sends out ${B.foe[B.b].d.name}!`); }
    const a = B.mine[B.a], b = B.foe[B.b];
    const order = [];
    if (mine.m) order.push(['me', a, b, mine.m]);
    if (theirs.m) order.push(['them', b, a, theirs.m]);
    order.sort((x, y) => ((MOVES[y[3]].prio || 0) - (MOVES[x[3]].prio || 0)) || (y[1].d.st.spd * (y[1].st.chill > 0 ? 0.5 : 1) - x[1].d.st.spd * (x[1].st.chill > 0 ? 0.5 : 1)) || (x[1].d.id < y[1].d.id ? -1 : 1));
    let i = 0;
    const step = () => {
      if (i >= order.length) { endTurn(); return; }
      const [who, at, de, m] = order[i++];
      if (at.hp > 0 && de.hp > 0) doMove(at, de, m, who);
      render();
      setTimeout(step, 600);
    };
    step();
  };
  const tryResolve = () => { if (B.myAct && B.theirAct) { const m = B.myAct, t = B.theirAct; B.myAct = B.theirAct = null; B.waiting = false; resolve(m, t); } };
  if (B.remote) { B.remote.onAct = (act) => { B.theirAct = act; tryResolve(); }; B.remote.onForfeit = () => win(true); }
  B.log.push(remote ? `${remote.name} wants to battle!` : `${TRAINERS[ti].n} wants to battle!`);
  render();
  return B;
}
