// Couch co-op: a second hero on the same screen, played with a second controller (or the arrow keys).
//
// Player two is a real player object (same combat code, own class, skills, dodge, flask) that lives in G.ents.
// They share the camera, quests, loot and experience of player one, are kept at player one's level and outfitted
// automatically, and either hero can pick the other up when they fall.
import { G } from './state.js';
import { Input } from './input.js';
import { createPlayer } from './player.js';
import { makeItem, collect } from './items.js';
import { ORIGINS, SKILLS, WEAPONS, MAX_LEVEL } from './data.js';
import { floater, burst, moveEnt, foesOf, inZone, clearStatuses, statusPips } from './combat.js';
import { R, hpBar, text as drawText, toScreen } from './render.js';
import { el, dist, clamp } from './util.js';
import { toast, uiOpen } from './ui.js';
import { sfx } from './snd.js';
import { iconURL } from './sprites_icons.js';
import { skillCost } from './skills.js';

const REVIVE_TIME = 2.5, REVIVE_RANGE = 1.9, P1_BLEEDOUT = 14, P2_AUTO_REVIVE = 18;
const PAD_ACTIONS = { 0: 'attack', 1: 'dodge', 3: 'flask', 4: 'skill1', 5: 'skill2', 6: 'skill3', 7: 'skill4' };
const KEY_ACTIONS = { Period: 'attack', Slash: 'dodge', Digit7: 'skill1', Digit8: 'skill2', Digit9: 'skill3', Digit0: 'skill4', Minus: 'flask' };
const KEY_MOVES = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
const BUILD = { // what player two learns as the party levels
  blade: { skills: ['whirl', 'lunge', 'warcry', 'earthsplit'], passives: ['heavyhands', 'ironskin', 'bloodlust'], attr: ['might', 'vigor', 'might'] },
  ember: { skills: ['firebolt', 'frostnova', 'chainspark', 'meteor'], passives: ['elementalist', 'kindled', 'ironskin'], attr: ['wit', 'vigor', 'wit'] },
  hunt: { skills: ['volley', 'snare', 'shadowstep', 'bond'], passives: ['keeneye', 'fleet', 'ironskin'], attr: ['might', 'grace', 'vigor'] },
};

const C = { taps: {}, p2: null, origin: null, dev: null, inp: { mx: 0, my: 0, held: {}, pressed: {}, aimStick: null }, prev: {}, keys: {}, virtual: { mx: 0, my: 0, held: {}, pressed: {} }, auto: false, p1Down: null, rev: 0, downT: 0, farT: 0, joinPrev: {}, frame: null };
G.coop = C;
const active = () => !!(C.p2 && !C.p2.gone);
const partnerOrigin = (o) => ({ blade: 'ember', ember: 'blade', hunt: 'blade' }[o] || 'ember');
const devName = (d) => (!d ? '' : d.type === 'pad' ? `controller ${d.index + 1}` : d.type === 'kb' ? 'the arrow keys' : 'the computer');

// ---------------------------------------------------------------------------------------------- build and gear
function outfit(p2) {
  const p1 = G.player, L = clamp(p1.level, 1, MAX_LEVEL), B = BUILD[p2.origin] || BUILD.blade;
  if (p2._fit === L) return;
  const first = p2._fit === undefined;
  if (L > p2.level) { p2.attrPts += 3 * (L - p2.level); p2.skillPts += L - p2.level; p2.level = L; }
  let guard = 0;
  while (p2.skillPts > 0 && guard++ < 80) {
    let pick = B.skills.find((s) => !p2.skills[s]);
    const wantPassive = !pick || (Object.keys(p2.skills).length >= 2 && guard % 2 === 0);
    if (wantPassive) { const ps = B.passives.find((x) => (p2.passives[x] || 0) < Math.min(3, 1 + Math.floor(L / 6))); if (ps) { p2.passives[ps] = (p2.passives[ps] || 0) + 1; p2.skillPts--; continue; } }
    if (!pick) pick = B.skills.slice().sort((a, b) => p2.skills[a] - p2.skills[b]).find((s) => p2.skills[s] < 5);
    if (!pick) break;
    p2.skills[pick] = (p2.skills[pick] || 0) + 1; p2.skillPts--;
    if (!p2.bar.includes(pick)) { const i = p2.bar.indexOf(null); if (i >= 0) p2.bar[i] = pick; }
  }
  let i = 0; while (p2.attrPts > 0) { p2.attr[B.attr[i++ % B.attr.length]]++; p2.attrPts--; }
  // solid, unremarkable gear of the party's level in every slot: player one's finds stay the stars
  const o = ORIGINS[p2.origin], rar = L >= 12 ? 2 : 1;
  p2.eq = {};
  p2.eq.weapon = makeItem({ slot: 'weapon', base: o.weapon, ilvl: L, rarity: rar, elem: WEAPONS[o.weapon].magic ? 'fire' : undefined });
  for (const slot of ['helm', 'armor', 'boots', 'ring', 'charm']) p2.eq[slot] = makeItem({ slot, ilvl: L, rarity: rar });
  p2.recalc();
  if (first) { p2.hp = p2.maxHp; p2.mp = p2.maxMp; } else { p2.hp = Math.min(p2.maxHp, p2.hp + p2.maxHp * 0.5); floater(p2.x, p2.y, 'P2 LEVEL ' + L, '#5ae0e6', { z: 30, life: 1.2 }); }
  p2._fit = L; C.hudKey = '';
}

// ---------------------------------------------------------------------------------------------- input for player two
function readDevice() {
  const I = C.inp, d = C.dev;
  I.mx = 0; I.my = 0; I.aimStick = null;
  if (d.type === 'pad') {
    const pad = (navigator.getGamepads ? navigator.getGamepads() : [])[d.index];
    if (!pad || !pad.connected) { I.held = {}; C.padLost = true; return; }
    C.padLost = false;
    const dz = (v) => (Math.abs(v) < 0.22 ? 0 : v);
    I.mx = dz(pad.axes[0] || 0); I.my = dz(pad.axes[1] || 0);
    if (pad.buttons[14] && pad.buttons[14].pressed) I.mx -= 1; if (pad.buttons[15] && pad.buttons[15].pressed) I.mx += 1;
    if (pad.buttons[12] && pad.buttons[12].pressed) I.my -= 1; if (pad.buttons[13] && pad.buttons[13].pressed) I.my += 1;
    const rx = dz(pad.axes[2] || 0), ry = dz(pad.axes[3] || 0);
    if (Math.hypot(rx, ry) > 0.4) I.aimStick = [rx, ry];
    for (const k in PAD_ACTIONS) {
      const b = pad.buttons[k], on = !!b && (b.pressed || b.value > 0.4), a = PAD_ACTIONS[k];
      if (on && !C.prev[k]) I.pressed[a] = true;
      I.held[a] = on; C.prev[k] = on;
    }
  } else if (d.type === 'kb') {
    for (const k in KEY_MOVES) if (C.keys[k]) { I.mx += KEY_MOVES[k][0]; I.my += KEY_MOVES[k][1]; }
    for (const k in KEY_ACTIONS) I.held[KEY_ACTIONS[k]] = !!C.keys[k];
    for (const a in C.taps) I.pressed[a] = true; // latched on keydown, so even a very quick tap registers
    C.taps = {};
  } else { I.held = {}; autoPilot(); }
  I.mx += C.virtual.mx; I.my += C.virtual.my;
  for (const a in C.virtual.held) if (C.virtual.held[a]) I.held[a] = true;
  for (const a in C.virtual.pressed) if (C.virtual.pressed[a]) I.pressed[a] = true;
  C.virtual.pressed = {};
  const l = Math.hypot(I.mx, I.my); if (l > 1) { I.mx /= l; I.my /= l; }
}
// The player code reads the shared Input object, so player two borrows it for the length of their own update.
const NO_MOUSE = { x: 0, y: 0, wx: 0, wy: 0, down: false, pressed: false, rdown: false, shift: false, seen: false, over: false };
function withInput(fn) {
  const I = C.inp, s = { held: Input.held, pressed: Input.pressed, mx: Input.mx, my: Input.my, aimStick: Input.aimStick, device: Input.device, mouse: Input.mouse, tap: Input.tap };
  Input.held = I.held; Input.pressed = I.pressed; Input.mx = I.mx; Input.my = I.my; Input.aimStick = I.aimStick; Input.device = 'pad'; Input.mouse = NO_MOUSE; Input.tap = null;
  try { fn(); } finally { Object.assign(Input, s); I.pressed = {}; }
}
// A simple computer partner (used by agents and tests; also a way to try co-op alone).
function autoPilot() {
  const p2 = C.p2, p1 = G.player, I = C.inp;
  const toScreenDir = (wx, wy) => [wx - wy, (wx + wy) / 2];
  const go = (wx, wy) => { const [sx, sy] = toScreenDir(wx, wy), l = Math.hypot(sx, sy) || 1; I.mx = sx / l; I.my = sy / l; };
  for (const z of G.zones) { // step out of telegraphed attacks
    if (z.team !== 1 || !(z.dmg || z.tickDmg) || !inZone(z, p2)) continue;
    const ax = p2.x - z.x, ay = p2.y - z.y, l = Math.hypot(ax, ay) || 1;
    go(ax / l, ay / l);
    if (z.t > 0 && z.t < 0.35 && !p2.roll) I.pressed.dodge = true;
    return;
  }
  if (p2.hp < p2.maxHp * 0.4 && p2.flask > 0 && p2.flaskT <= 0) I.pressed.flask = true;
  if (p1.dead && C.p1Down) { const d = dist(p2.x, p2.y, p1.x, p1.y); if (d > 1.2) go((p1.x - p2.x) / d, (p1.y - p2.y) / d); return; }
  let t = null, bd = 9;
  for (const e of foesOf(0)) { const d = dist(p2.x, p2.y, e.x, e.y); if (d < bd && (e.aggro || d < 6)) { bd = d; t = e; } }
  if (t) {
    const w = p2.weaponDef(), ranged = w.style === 'shoot' || w.style === 'cast', want = w.range * (ranged ? 0.8 : 0.75) + t.r;
    if (bd > want) go((t.x - p2.x) / bd, (t.y - p2.y) / bd); else I.held.attack = true;
    for (let i = 0; i < 4; i++) { const id = p2.bar[i]; if (id && !(p2.cds[id] > 0) && p2.mp >= skillCost(p2, id) && bd < (SKILLS[id].tree === 'blade' ? 3.2 : 8)) { I.pressed['skill' + (i + 1)] = true; break; } }
    return;
  }
  const d = dist(p2.x, p2.y, p1.x, p1.y);
  if (d > 2.6) go((p1.x - p2.x) / d, (p1.y - p2.y) / d);
}

// ---------------------------------------------------------------------------------------------- join / leave
function place(p2) {
  const p1 = G.player;
  let [x, y] = [p1.x + 1.1, p1.y + 0.4];
  if (!G.map.free(x, y, 0.3)) [x, y] = G.map.nearestFree(p1.x, p1.y, 4);
  p2.x = x; p2.y = y; p2.kx = p2.ky = 0; p2.atk = null; p2.roll = null; p2.auto = null;
}
function join(origin, dev) {
  const p1 = G.player;
  if (!p1 || G.mode === 'title') return false;
  if (G.duel) { toast('Finish the duel first.', 'warn'); return false; }
  if (active()) leave(true);
  origin = ORIGINS[origin] ? origin : partnerOrigin(p1.origin);
  if (dev === undefined || dev === null) dev = freePad() >= 0 ? { type: 'pad', index: freePad() } : { type: 'kb' };
  if (typeof dev === 'number') dev = { type: 'pad', index: dev };
  if (typeof dev === 'string') dev = { type: dev };
  const p2 = createPlayer(origin, 'P2');
  p2.isP2 = true; p2.light = 4; p2.gold = 0; p2.flask = p2.flaskMax;
  C.p2 = p2; C.origin = origin; C.dev = dev; C.prev = {}; C.keys = {}; C.taps = {}; C.inp = { mx: 0, my: 0, held: {}, pressed: {}, aimStick: null }; C.rev = 0; C.downT = 0; C.p1Down = null;
  Input.p2Pad = dev.type === 'pad' ? dev.index : null;
  const baseUpdate = p2.update, baseRender = p2.render;
  p2.update = function (dt) {
    if (this.dead || this.gone || C.p2 !== this) return; // downed (see updateCoop) or already removed
    readDevice();
    withInput(() => baseUpdate.call(this, dt));
    leash(this, dt);
    gather(this, dt);
  };
  p2.render = function (ctx, sx, sy, Rr, ghost) {
    if (!this.dead) { ctx.strokeStyle = 'rgba(90,224,230,0.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(sx, sy, 9, 4.5, 0, 0, Math.PI * 2); ctx.stroke(); }
    baseRender.call(this, ctx, sx, sy, Rr, ghost);
  };
  p2.overhead = function (ctx, sx, sy) {
    drawText(this.dead ? 'P2 DOWN' : 'P2', sx, sy - 40, this.dead ? '#ff8a70' : '#5ae0e6');
    if (!this.dead) { hpBar(ctx, sx, sy - 33, 18, this.hp / this.maxHp, '#4fc46a'); statusPips(ctx, this, sx, sy - 37); }
    else if (C.rev > 0) hpBar(ctx, sx, sy - 33, 18, C.rev / REVIVE_TIME, '#f8c96a');
    if (C.p1Down) { const p1 = G.player, [x, y] = toScreen(p1.x, p1.y); drawText('DOWN ' + Math.ceil(C.p1Down.t), x, y - 28, '#ff8a70'); hpBar(ctx, x, y - 20, 18, C.p1Down.rev / REVIVE_TIME, '#f8c96a'); }
  };
  p2.onDeath = function () { // downed, not gone: player one can pick them up
    this.atk = null; this.roll = null; clearStatuses(this); C.rev = 0; C.downT = 0;
    sfx('death', { vol: 0.6 }); burst(this.x, this.y, 12, ['#5ae0e6', '#ffffff'], 20, 4, { up: 40 });
    floater(this.x, this.y, 'P2 DOWN', '#ff8a70', { scale: 2, life: 1.6, z: 30 });
    toast('Player 2 is down. Stand beside them to pick them up.', 'warn');
    if (C.p1Down) finishP1();
  };
  outfit(p2);
  place(p2);
  G.ents.push(p2);
  burst(p2.x, p2.y, 12, ['#5ae0e6', '#ffffff'], 24, 4, { up: 50 }); sfx('summon');
  toast(`Player 2 joins as ${ORIGINS[origin].name}, on ${devName(dev)}.`, 'quest');
  showFrame(true);
  return true;
}
function leave(quiet) {
  if (!C.p2) return false;
  C.p2.gone = true; C.p2 = null; C.dev = null; Input.p2Pad = null; C.keys = {};
  if (C.p1Down) finishP1();
  showFrame(false);
  if (!quiet) toast('Player 2 leaves the party.', 'info');
  return true;
}
const p1Pad = () => { for (const p of (navigator.getGamepads ? navigator.getGamepads() : [])) if (p && p.connected && p.index !== Input.p2Pad) return p.index; return -1; };
function freePad() { const mine = p1Pad(); for (const p of (navigator.getGamepads ? navigator.getGamepads() : [])) if (p && p.connected && p.index !== mine) return p.index; return -1; }

// ---------------------------------------------------------------------------------------------- staying together
function leash(p2, dt) {
  const p1 = G.player;
  const dx = p2.x - p1.x, dy = p2.y - p1.y, a = dx - dy, b = dx + dy; // screen-space separation is (a*16, b*8) pixels
  const la = Math.max(6, (R.W - 96) / 16), lb = Math.max(6, (R.H - 120) / 8);
  if (Math.abs(a) <= la && Math.abs(b) <= lb) { C.farT = 0; return; }
  const na = clamp(a, -la, la), nb = clamp(b, -lb, lb);
  moveEnt(p2, p1.x + (na + nb) / 2 - p2.x, p1.y + (nb - na) / 2 - p2.y); // slide back inside the picture
  C.farT += dt;
  const over = Math.max(Math.abs(p2.x - p1.x - (na + nb) / 2), Math.abs(p2.y - p1.y - (nb - na) / 2));
  if (over > 6 || C.farT > 1.5) { place(p2); C.farT = 0; burst(p2.x, p2.y, 10, ['#5ae0e6', '#ffffff'], 12, 3); } // stuck behind something: catch up
}
function gather(p2, dt) { // player two picks things up for the party
  for (const d of G.drops) {
    if (d.dead || d.z > 0 || d.t < 0.35) continue;
    if (d.kind === 'item' && (!G.settings.autoLoot || G.player.inv.length >= G.player.bagSize)) continue;
    if (d.kind === 'heart' && p2.hp >= p2.maxHp) continue;
    const dd = dist(p2.x, p2.y, d.x, d.y);
    if (dd > (d.kind === 'item' ? 1.3 : 2.6)) continue;
    const sp = Math.max(6, 14 - dd * 3) * dt;
    d.x += ((p2.x - d.x) / (dd || 1)) * sp; d.y += ((p2.y - d.y) / (dd || 1)) * sp;
    if (dd < 0.45) {
      if (d.kind === 'heart') { const h = Math.round(p2.maxHp * 0.18); p2.hp = Math.min(p2.maxHp, p2.hp + h); floater(p2.x, p2.y, '+' + h, '#6cc56a', { z: 28 }); sfx('heal', { vol: 0.5 }); }
      else collect(d);
      d.dead = true;
    }
  }
}

// ---------------------------------------------------------------------------------------------- falling and getting up
function revive(who, frac) {
  who.dead = false; who.hp = Math.max(1, Math.round(who.maxHp * frac)); who.iframes = 2; who.invuln = 1; who.kx = who.ky = 0; who.flash = 0.2;
  burst(who.x, who.y, 12, ['#f8c96a', '#ffffff'], 26, 4, { up: 60 }); sfx('heal');
  floater(who.x, who.y, 'BACK UP!', '#f8c96a', { scale: 2, life: 1.4, z: 30 });
}
function finishP1() { const p = G.player; C.p1Down = null; if (p && p.dead && p.die) p.die(); }
// called by player one's onDeath: with a partner still standing, they are downed instead of dead
G.coopDown = (p) => {
  if (!active() || C.p2.dead || G.duel || C.p1Down) return false;
  C.p1Down = { t: P1_BLEEDOUT, rev: 0 };
  p.atk = null; p.roll = null; p.auto = null; clearStatuses(p);
  sfx('death', { vol: 0.7 }); burst(p.x, p.y, 12, ['#f8c96a', '#f29a4a', '#ffffff'], 24, 4, { up: 40 });
  floater(p.x, p.y, 'DOWN', '#ff8a70', { scale: 2, life: 1.6, z: 30 });
  toast('You are down. Player 2 can pick you up by standing beside you.', 'warn');
  return true;
};
// which hero a monster should go for
G.heroFor = (m) => {
  const p1 = G.player, p2 = C.p2;
  if (!p2 || p2.gone || p2.dead) return p1;
  if (!p1 || p1.dead) return p2;
  const d1 = dist(m.x, m.y, p1.x, p1.y), d2 = dist(m.x, m.y, p2.x, p2.y), h = m.lastHurtBy;
  if (m._hero !== p1 && m._hero !== p2) m._hero = d2 < d1 ? p2 : p1; // first sight: the nearer hero
  else if ((h === p1 || h === p2) && h !== m._hero && (m._heroT || 0) < G.time) { m._hero = h; m._heroT = G.time + 3; } // then whoever is hurting it
  else if ((m._hero === p1 ? d1 - d2 : d2 - d1) > 5) m._hero = m._hero === p1 ? p2 : p1; // or one standing right there while the other is far off
  return m._hero;
};
G.coopHeroes = () => (active() ? [G.player, C.p2] : [G.player]);
G.coopEnter = () => { // after a map change: player two arrives beside player one, back on their feet
  const p2 = C.p2; if (!p2 || G.duel) return;
  C.p1Down = null; C.rev = 0;
  if (p2.dead) { p2.dead = false; p2.hp = Math.round(p2.maxHp * 0.5); }
  clearStatuses(p2); place(p2);
  if (!G.ents.includes(p2)) G.ents.push(p2);
};
G.coopRest = () => { const p2 = C.p2; if (!p2) return; p2.dead = false; p2.hp = p2.maxHp; p2.mp = p2.maxMp; p2.sta = p2.maxSta; p2.flask = p2.flaskMax; clearStatuses(p2); };
G.coopCam = (p) => { // what the camera should look at
  const p2 = C.p2;
  if (!p2 || p2.gone || !G.ents.includes(p2)) return null;
  if (p.dead && !p2.dead) return [p2.x, p2.y];
  if (p2.dead) return null;
  return [(p.x + p2.x) / 2, (p.y + p2.y) / 2];
};

// ---------------------------------------------------------------------------------------------- per-step
export function updateCoop(dt) {
  const p1 = G.player;
  if (!p1 || G.mode === 'title') return;
  if (!C.p2) { dropIn(); return; }
  const p2 = C.p2;
  if (G.duel) return;
  if (!G.ents.includes(p2) && !p2.gone) G.coopEnter();
  if (p2.level !== p1.level) outfit(p2);
  p2.flaskMax = p1.flaskMax; if (p2.flask > p2.flaskMax) p2.flask = p2.flaskMax;
  // picking each other up
  if (p2.dead) {
    C.downT += dt;
    const near = !p1.dead && dist(p1.x, p1.y, p2.x, p2.y) < REVIVE_RANGE;
    C.rev = near ? C.rev + dt : Math.max(0, C.rev - dt * 2);
    if (C.rev >= REVIVE_TIME) { revive(p2, 0.4); C.rev = 0; }
    else if (C.downT > P2_AUTO_REVIVE && !p1.dead) { revive(p2, 0.3); C.rev = 0; }
  }
  if (C.p1Down) {
    const s = C.p1Down;
    if (!p1.dead) C.p1Down = null;
    else {
      s.t -= dt;
      const near = !p2.dead && dist(p1.x, p1.y, p2.x, p2.y) < REVIVE_RANGE;
      s.rev = near ? s.rev + dt : Math.max(0, s.rev - dt * 2);
      if (s.rev >= REVIVE_TIME) { C.p1Down = null; revive(p1, 0.4); }
      else if (s.t <= 0 || p2.dead) finishP1();
    }
  }
  updateFrame();
}
// a second controller can join at any time by pressing Start (or A)
function dropIn() {
  if (G.mode !== 'play' || G.screen || G.duel || uiOpen() || !navigator.getGamepads) return;
  const mine = p1Pad();
  for (const p of navigator.getGamepads()) {
    if (!p || !p.connected || p.index === mine) continue;
    const on = (p.buttons[9] && p.buttons[9].pressed) || (p.buttons[0] && p.buttons[0].pressed);
    if (on && !C.joinPrev[p.index]) { C.joinPrev[p.index] = true; join(C.origin, { type: 'pad', index: p.index }); return; }
    C.joinPrev[p.index] = !!on;
  }
}

// ---------------------------------------------------------------------------------------------- HUD
function showFrame(on) {
  if (!C.frame) {
    const bar = (cls) => el('div', { class: 'bar ' + cls }, el('i'), cls === 'hp' ? el('b') : null);
    C.frame = el('div', { id: 'p2frame', class: 'hidden' }, el('div', { class: 'p2tag' }, 'P2'), el('div', { class: 'bars' }, bar('hp'), bar('mp')), el('div', { class: 'p2sk' }));
    const host = document.getElementById('hud-tl'); if (host) host.append(C.frame);
  }
  C.frame.classList.toggle('hidden', !on); C.hudKey = '';
}
function updateFrame() {
  const f = C.frame, p2 = C.p2; if (!f || !p2) return;
  const hp = f.querySelector('.bar.hp'), mp = f.querySelector('.bar.mp');
  hp.firstChild.style.transform = `scaleX(${clamp(p2.hp / p2.maxHp, 0, 1)})`; mp.firstChild.style.transform = `scaleX(${clamp(p2.mp / p2.maxMp, 0, 1)})`;
  const txt = p2.dead ? (C.rev > 0 ? 'getting up…' : 'DOWN') : `${Math.ceil(p2.hp)} / ${p2.maxHp}`;
  if (hp.lastChild.textContent !== txt) hp.lastChild.textContent = txt;
  f.classList.toggle('down', !!p2.dead);
  const key = p2.bar.join() + p2.flask;
  const sk = f.querySelector('.p2sk');
  if (C.hudKey !== key) {
    C.hudKey = key; sk.textContent = '';
    sk.append(el('span', { class: 'fl' }, el('img', { class: 'ic', src: iconURL(G.S, p2.flask > 0 ? 'flask' : 'flaskEmpty'), alt: '' }), String(p2.flask)));
    for (const id of p2.bar) if (id) sk.append(el('img', { class: 'ic', src: iconURL(G.S, SKILLS[id].icon), alt: SKILLS[id].name, 'data-sk': id }));
  }
  for (const im of sk.querySelectorAll('[data-sk]')) { const id = im.dataset.sk; im.classList.toggle('cd', p2.cds[id] > 0 || p2.mp < skillCost(p2, id)); }
}

// ---------------------------------------------------------------------------------------------- setup
const CONTROLS = {
  pad: 'Left stick move · right stick aim · A attack · B dodge-roll · LB RB LT RT skills · Y flask',
  kb: 'Arrow keys move · . attack · / dodge-roll · 7 8 9 0 skills · - flask (player one keeps WASD, J, Space, 1-4, Q)',
  auto: 'The computer plays player two.',
};
export function initCoop() {
  // player two's keys are taken before the normal handlers see them (only while they play on the keyboard)
  const key = (down) => (e) => {
    if (!C.dev || C.dev.type !== 'kb' || !(e.code in KEY_MOVES || e.code in KEY_ACTIONS)) return;
    const tag = (e.target && e.target.tagName) || '';
    if (down && (Input.uiActive || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT')) return;
    if (down && !e.repeat && KEY_ACTIONS[e.code]) C.taps[KEY_ACTIONS[e.code]] = true;
    C.keys[e.code] = down; e.stopImmediatePropagation(); if (down) e.preventDefault();
  };
  window.addEventListener('keydown', key(true), true); window.addEventListener('keyup', key(false), true);
  window.addEventListener('blur', () => { C.keys = {}; });
  let pickOrigin = null, pickDev = null;
  // the "Couch co-op" block of the Multiplayer window
  G.coopPanel = (b, refresh) => {
    const p1 = G.player;
    b.append(el('h3', {}, 'Couch co-op'));
    if (active()) {
      b.append(el('p', { class: 'good', 'data-k': 'coop-status', style: { margin: '0 0 0.3rem' } }, `Player 2 is playing ${ORIGINS[C.origin].name} on ${devName(C.dev)}.`),
        el('p', { class: 'dim', style: { fontSize: '0.8rem', margin: '0 0 0.4rem' } }, CONTROLS[C.dev.type]),
        el('div', { class: 'row', style: { flexWrap: 'wrap' } },
          ...Object.keys(ORIGINS).filter((o) => o !== C.origin).map((o) => el('button', { class: 'btn small', 'data-k': 'coop-as-' + o, onclick: () => { join(o, C.dev); refresh(); } }, 'Switch to ' + ORIGINS[o].name)),
          el('button', { class: 'btn small danger', 'data-k': 'coop-leave', onclick: () => { leave(); refresh(); } }, 'Remove player 2')));
      return;
    }
    const pads = [...(navigator.getGamepads ? navigator.getGamepads() : [])].filter((p) => p && p.connected);
    const mine = p1Pad(), other = freePad();
    const devs = [];
    if (other >= 0) devs.push([{ type: 'pad', index: other }, `Controller ${other + 1}`]);
    if (mine >= 0) devs.push([{ type: 'pad', index: mine }, `Controller ${mine + 1} (player one uses keyboard and mouse)`]);
    devs.push([{ type: 'kb' }, 'Keyboard: arrow keys']);
    const same = (x, y) => x && y && x.type === y.type && x.index === y.index;
    if (!pickDev || !devs.some(([d]) => same(d, pickDev))) pickDev = devs[0][0];
    if (!pickOrigin) pickOrigin = C.origin || partnerOrigin(p1.origin);
    b.append(el('p', { style: { margin: '0 0 0.4rem' } }, 'Add a second hero on this screen. You share the camera, quests, loot and experience; they stay at your level, and either of you can pick the other up after a fall. Foes are a little tougher with two.'),
      el('label', { class: 'opt' }, el('span', {}, 'Player 2 plays'), el('select', { 'data-k': 'coop-origin', onchange: (e) => { pickOrigin = e.target.value; } }, ...Object.keys(ORIGINS).map((o) => el('option', { value: o, selected: o === pickOrigin }, ORIGINS[o].name)))),
      el('label', { class: 'opt' }, el('span', {}, 'Using'), el('select', { 'data-k': 'coop-dev', onchange: (e) => { pickDev = devs[+e.target.value][0]; refresh(); } }, ...devs.map(([d, t], i) => el('option', { value: i, selected: same(d, pickDev) }, t)))),
      el('p', { class: 'dim', style: { fontSize: '0.8rem', margin: '0.2rem 0 0.4rem' } }, CONTROLS[pickDev.type]),
      el('div', { class: 'row' }, el('button', { class: 'btn gold', 'data-k': 'coop-join', onclick: () => { if (join(pickOrigin, pickDev)) refresh(); } }, 'Add player 2')),
      el('p', { class: 'dim', style: { fontSize: '0.8rem' } }, pads.length > 1 ? 'A second controller can also just press Start to join.' : 'Tip: connect a second controller and press Start on it to join at any time.'));
  };
  G.coopApi = {
    state() {
      const p2 = C.p2;
      return { active: active(), origin: C.origin, device: C.dev ? devName(C.dev) : null, p1Down: C.p1Down ? { bleedOut: Math.round(C.p1Down.t * 10) / 10, revive: Math.round((C.p1Down.rev / REVIVE_TIME) * 100) } : null,
        p2: p2 ? { x: Math.round(p2.x * 10) / 10, y: Math.round(p2.y * 10) / 10, hp: Math.ceil(p2.hp), maxHp: p2.maxHp, mp: Math.floor(p2.mp), level: p2.level, flask: p2.flask, down: !!p2.dead, revive: Math.round((C.rev / REVIVE_TIME) * 100), skills: p2.bar.map((id, i) => (id ? { slot: i + 1, id, ready: !(p2.cds[id] > 0) && p2.mp >= skillCost(p2, id) } : null)), weapon: p2.eq.weapon ? p2.eq.weapon.name : null } : null };
    },
    join: (origin, dev) => join(origin, dev === undefined ? 'auto' : dev),
    leave: () => leave(),
    // drive player two directly: {move:[sx,sy] (screen direction, 0,0 stops), attack:true|false, dodge:true, skill:1..4, flask:true}
    input(cmd = {}) {
      if (!active()) return false;
      const v = C.virtual;
      if (cmd.move) { v.mx = +cmd.move[0] || 0; v.my = +cmd.move[1] || 0; }
      if (cmd.attack !== undefined) v.held.attack = !!cmd.attack;
      if (cmd.dodge) v.pressed.dodge = true;
      if (cmd.flask) v.pressed.flask = true;
      if (cmd.skill) v.pressed['skill' + cmd.skill] = true;
      return true;
    },
  };
}
