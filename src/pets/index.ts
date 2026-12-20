// Pip the mothling: the Wick's companion. One entity (kind 'pet', sprite set 'pip') that follows player 1 on a soft spring,
// perches on lit lamps / the lantern when you stand still, reacts to the world, hints at things you have not seen, and
// obeys Btn.PetCmd: tap = fetch / kindle, hold = dazzle. Feeding raises a 0..5 bond; each level upgrades one trick.
// Pip never blocks, is never targeted (team 0, mass 0) and cannot be hurt.
import { G, clamp, angDiff } from '../core/game';
import { Btn, SIM_DT, type Entity, type ParticleKind } from '../core/types';
import type { Ent } from '../sim/types';
import { makeEntity, addEntity, setAnim, tickAnim, entityById } from '../sim/world';
import { setLit, isLit, registerInteraction } from '../sim/interact';
import { applyStatus, staggerEnt, hostile } from '../sim/combat';
import { registerStatus } from '../sim/defs';
import { registerHook } from '../story/runner';

export type PipMode = 'follow' | 'perch' | 'fetch' | 'carry' | 'dazzle' | 'point';
export type PipEmote = 'heart' | 'alert' | 'question' | 'note' | 'sad' | 'sleep' | 'angry' | 'dots' | 'spark';
export interface PetsApi {
  /** Pip's live entity (null before a game starts) */
  entity(): Entity | null;
  /** bond level 0..5 */
  bond(): number;
  /** raw bond points (level thresholds: BOND_STEPS) */
  xp(): number;
  /** add bond points (treats, story beats); announces a new trick on level-up */
  addBond(points: number): void;
  /** offer a honey treat (uses an inventory item when G.progress knows one). Returns false if Pip is full / nothing to offer. */
  feed(): boolean;
  /** show an emote over Pip (the story's `emote('pip', kind)` should land here) */
  emote(kind: PipEmote): void;
  /** issue a trick from code (same as tap / hold of PetCmd). Returns true if Pip set off. */
  command(kind: 'fetch' | 'dazzle', player?: Entity): boolean;
  mode(): PipMode;
  /** dazzle cooldown for a HUD pip: seconds left and the full duration */
  cooldown(): { t: number; max: number };
  tricks(): { name: string; desc: string; known: boolean }[];
}
declare module '../core/types' {
  interface Game { pets: PetsApi }
  interface GameEvents {
    pipBond: { level: number };
    pipFetch: { target: Entity; what: 'lamp' | 'pickup' };
    pipDazzle: { target: Entity };
    pipAlert: { target: Entity };
  }
}

export const BOND_STEPS = [1, 3, 5, 8, 12];
export const DAZZLE_STATUS = 'dazzled';
const TRICKS: { name: string; desc: string }[] = [
  { name: 'Long Errand', desc: 'Pip fetches and kindles from much farther away.' },
  { name: 'Quick Wings', desc: 'Dazzle is ready again sooner.' },
  { name: 'Heal-moth', desc: 'A perfect dodge shakes loose a mending moth.' },
  { name: 'Wide Glare', desc: 'Dazzle catches everything near its target, and lasts longer.' },
  { name: 'Moth-sense', desc: 'Pip glows brighter and notices hidden things from far off.' },
];
const FOODS = ['honey_treat', 'honey', 'honeycomb', 'honeythistle', 'glimmercap'];
const LAMPS = ['lamp_post', 'brazier', 'campfire', 'candles'];
const HOLD_T = 0.32;

const st = { xp: 0, full: false, scarf: false };
let pip: Ent | null = null;
let mode: PipMode = 'follow';
let modeT = 0, targetId = 0, perched = false, perchLamp = 0;
let px = 0, py = 0, pz = 0;            // current flight goal
let sx = 0, sy = 0;                    // Pip's own position: the sim's tile/crowd nudges are discarded (a moth flies over them)
let idleT = 0, checkT = 0, hintT = 3, hintCd = 0, dazzleCd = 0, fetchCd = 0, healCd = 0, happyT = 0, sadShown = false, wob = 0;
let cmdBy: Ent | null = null, cmdT = 0;
const hinted = new Map<number, number>();
const BUF: Entity[] = [];

function level(): number { let l = 0; while (l < BOND_STEPS.length && st.xp >= BOND_STEPS[l]) l++; return l; }
function fetchRange(): number { return level() >= 1 ? 11 : 7; }
function dazzleMax(): number { return level() >= 2 ? 8 : 12; }
function dazzleDur(): number { return level() >= 4 ? 3.4 : 2.4; }
function hintRange(): number { return level() >= 5 ? 13 : 9; }
function lead(): Ent | null {
  for (let i = 0; i < G.players.length; i++) { const p = G.players[i]; if (!p.remove && p.player && !p.player.downed) return p as Ent; }
  return (G.players[0] as Ent) || null;
}

// ------------------------------------------------------------------ emotes
const EMOTES: Record<PipEmote, [string, ParticleKind | null, number, string]> = {
  heart: ['', 'heart', 0xff7a9a, 'chirp_happy'], alert: ['!', null, 0xffd24a, 'chirp'], question: ['?', null, 0xcfe0ff, 'chirp'],
  note: ['', 'note', 0xffe9a8, 'chirp_happy'], sad: ['. . .', null, 0x9ab0d8, 'chirp_sad'], sleep: ['z z', null, 0xcfd8ff, ''],
  angry: ['!!', null, 0xff6a4a, 'chirp'], dots: ['. . .', null, 0xffffff, ''], spark: ['', 'star', 0xffe9a8, 'chirp_happy'],
};
function emote(kind: PipEmote): void {
  const e = pip, d = EMOTES[kind];
  if (!e || !d) return;
  const z = e.z + 1.0;
  if (d[0]) G.fx.floatText(d[0], e.x, e.y, z, d[2], { big: kind === 'alert', life: 1.1 });
  if (d[1]) G.fx.burst(d[1], e.x, e.y, z - 0.2, kind === 'spark' ? 6 : 3, { speed: 0.7, up: 1.3, color: d[2], life: 0.9 });
  if (d[3]) G.audio.play(d[3], { x: e.x, y: e.y, vol: 0.7, pitch: 1.25 });
  if (kind === 'heart' || kind === 'note' || kind === 'spark') happyT = Math.max(happyT, 1.0);
  if (kind === 'sleep') idleT = 99;
}

// ------------------------------------------------------------------ entity
function ensure(): Ent | null {
  const p = lead();
  if (!G.sim || !G.sim.started || !G.area || !p) return null;
  if (pip && !pip.remove && G.area.entities.indexOf(pip) >= 0) return pip;
  const e = makeEntity('pet', 'pip', p.x + 0.6, p.y - 0.4);
  e.sprite = 'pip'; e.anim = 'idle'; e.tag = 'pip';
  e.radius = 0.18; e.height = 0.6; e.mass = 1e-6;   // featherweight: the sim's separation can never shove anyone with it
  e.solid = false; e.team = 0; e.shadow = 0.14;
  e.hp = e.maxHp = 1; e.iframes = 1e9; e.emissive = true;
  e.interact = { kind: 'pip', prompt: 'Pip', range: 1.0, hold: 0, enabled: true, btn: 'Interact', data: {} };
  pip = addEntity(e); sx = e.x; sy = e.y;
  mode = 'follow'; modeT = 0; perched = false; targetId = 0; cmdBy = null;
  dress();
  return pip;
}
function dress(): void {
  if (!pip) return;
  const p = G.players[0];
  pip.accent = st.scarf ? 0xd4627a : p && p.player ? p.player.color : 0xe8a33d;
  pip.light = { radius: level() >= 5 ? 3.4 : 2.4, color: 0xffe2a0, intensity: level() >= 5 ? 0.6 : 0.45, flicker: 0.15, z: 0.6 };
}
/** the world runtime may post the story's NPC "pip" (sprite 'pet_pip') at its spot: there is only one Pip, and it is ours */
function banishDoubles(): void {
  const es = G.area.entities;
  for (let i = 0; i < es.length; i++) {
    const e = es[i];
    if (e === pip || e.remove) continue;
    if (e.sprite === 'pet_pip' || (e.kind === 'npc' && (e.def === 'pip' || e.tag === 'pip' || e.def === 'npc_pip'))) { e.hidden = true; e.remove = true; }
  }
}

function setMode(m: PipMode, target = 0): void {
  mode = m; modeT = 0; targetId = target; perched = false;
  if (pip && m !== 'perch') perchLamp = 0;
}
/** critically-soft spring flight toward the goal; a touch under-damped so Pip overshoots and settles */
function fly(e: Ent, k: number, maxSp: number): number {
  const dx = px - e.x, dy = py - e.y, c = 2 * Math.sqrt(k) * 0.62;
  e.vx += (dx * k - e.vx * c) * SIM_DT; e.vy += (dy * k - e.vy * c) * SIM_DT;
  const sp = Math.hypot(e.vx, e.vy);
  if (sp > maxSp) { e.vx *= maxSp / sp; e.vy *= maxSp / sp; }
  e.x += e.vx * SIM_DT; e.y += e.vy * SIM_DT;
  e.z += (pz - e.z) * Math.min(1, 7 * SIM_DT);
  const a = G.area;
  e.x = clamp(e.x, 0.2, a.w - 0.2); e.y = clamp(e.y, 0.2, a.h - 0.2);
  if (sp > 0.8) e.facing = Math.atan2(e.vy, e.vx);
  return Math.hypot(dx, dy);
}

// ------------------------------------------------------------------ tricks
function isLamp(t: Entity): boolean { return t.kind === 'prop' && !!t.interact && t.interact.enabled !== false && (LAMPS.indexOf(t.def) >= 0 || LAMPS.indexOf(t.interact.kind) >= 0); }
function fetch(by: Ent): boolean {
  const e = pip;
  if (!e || fetchCd > 0 || mode === 'fetch' || mode === 'carry' || mode === 'dazzle') return false;
  const r = fetchRange();
  const n = G.sim.query(by.x, by.y, r, BUF);
  let best: Entity | null = null, bd = 1e9;
  for (let i = 0; i < n; i++) {
    const t = BUF[i];
    if (t.remove || t.hidden) continue;
    const d = Math.hypot(t.x - by.x, t.y - by.y);
    let score = d;
    if (isLamp(t) && !isLit(t)) score = d - 2;                 // light first: a lamp matters more than loose wax
    else if (t.pickup && t.pickup.delay <= 0 && d > 0.9 && t.pickup.item !== 'wax_lost') score = d;
    else continue;
    if (score >= bd || !G.sim.los(by.x, by.y, t.x, t.y)) continue;
    bd = score; best = t;
  }
  fetchCd = 0.5;
  if (!best) { emote('question'); return false; }
  setMode('fetch', best.id);
  G.audio.play('chirp', { x: e.x, y: e.y, vol: 0.6, pitch: 1.4 });
  return true;
}
function aimedFoe(by: Ent): Ent | null {
  const aim = by.ctl ? by.ctl.aim : by.facing;
  const n = G.sim.query(by.x, by.y, 8, BUF);
  let best: Ent | null = null, bs = 1e9;
  for (let i = 0; i < n; i++) {
    const t = BUF[i] as Ent;
    if (!t.mob || t.dead || t.remove || t.hidden || !hostile(by, t) || (t.mob.def.flags && t.mob.def.flags.dummy)) continue;
    const d = Math.hypot(t.x - by.x, t.y - by.y), off = Math.abs(angDiff(aim, Math.atan2(t.y - by.y, t.x - by.x)));
    if (off > 0.9 && d > 3) continue;
    const s = d + off * 4;
    if (s < bs) { bs = s; best = t; }
  }
  return best;
}
function dazzle(by: Ent): boolean {
  const e = pip;
  if (!e || mode === 'dazzle') return false;
  if (dazzleCd > 0) { emote('dots'); G.audio.play('ui_error', { vol: 0.4 }); return false; }
  const t = aimedFoe(by);
  if (!t) { emote('question'); return false; }
  setMode('dazzle', t.id);
  dazzleCd = dazzleMax();
  G.audio.play('chirp', { x: e.x, y: e.y, vol: 0.8, pitch: 1.6 });
  return true;
}
function dazzleOne(t: Ent, by: Ent | null, main: boolean): void {
  const m = t.mob;
  if (!m || t.dead) return;
  const fl = m.def.flags || {}, dur = dazzleDur();
  if (fl.boss) { if (main) { m.gcd = Math.max(m.gcd, 0.5); G.fx.burst('star', t.x, t.y, t.height, 4, { speed: 1.2 }); } return; }
  applyStatus(t, DAZZLE_STATUS, dur, by);
  if (fl.fearsLight) { m.fear = Math.max(m.fear, dur); staggerEnt(t, 0.7, by); }
  else { m.atk = null; m.engaging = false; m.gcd = Math.max(m.gcd, 1.1); }     // a faceful of moth: it loses its swing
  m.face = Math.atan2(pip!.y - t.y, pip!.x - t.x);
}
function flash(t: Ent, by: Ent | null): void {
  const e = pip!;
  setAnim(e, 'attack'); e.animFrame = 0;
  G.audio.play('shine', { x: t.x, y: t.y, vol: 0.9, pitch: 1.3 });
  G.fx.burst('light', t.x, t.y, t.height * 0.8, 14, { speed: 3 });
  G.fx.burst('star', t.x, t.y, t.height, 6, { speed: 1.6, up: 0.8, color: 0xffe9a8 });
  dazzleOne(t, by, true);
  if (level() >= 4) {
    const n = G.sim.query(t.x, t.y, 2.6, BUF);
    for (let i = 0; i < n; i++) { const o = BUF[i] as Ent; if (o !== t && o.mob && by && hostile(by, o)) dazzleOne(o, by, false); }
  }
  G.events.emit('pipDazzle', { target: t });
}

// ------------------------------------------------------------------ hints
function unseen(t: Ent, p: Ent): boolean {
  const m = t.mob!;
  if (t.anim === 'hidden' || (m.mem && (m.mem.hidden || 0) > 0)) return true;         // a lurker under the bog
  if (m.targetId !== p.id) return false;
  if (!G.sim.los(p.x, p.y, t.x, t.y)) return true;                                    // stalking from behind a wall
  const d = Math.hypot(t.x - p.x, t.y - p.y);
  const behind = Math.abs(angDiff(p.facing, Math.atan2(t.y - p.y, t.x - p.x))) > 2.1;
  return behind && d < 7 && (!p.ctl || p.ctl.combatT > 2.5);                          // creeping up on your back
}
function lookForTrouble(p: Ent): void {
  if (mode !== 'follow' && mode !== 'perch') return;
  if (hintCd > 0 || (G.settings && G.settings.hints === false)) return;
  const n = G.sim.query(p.x, p.y, hintRange(), BUF);
  const now = G.time.now;
  for (let i = 0; i < n; i++) {
    const t = BUF[i] as Ent;
    if (!t.mob || t.dead || t.remove || !hostile(p, t) || (t.mob.def.flags && t.mob.def.flags.dummy)) continue;
    const last = hinted.get(t.id);
    if (last !== undefined && now - last < 25 && now >= last) continue;
    if (!unseen(t, p)) continue;
    hinted.set(t.id, now); hintCd = 7;
    if (hinted.size > 64) hinted.clear();
    pointAt(t.x, t.y, 1.4);
    emote('alert');
    G.events.emit('pipAlert', { target: t });
    return;
  }
}
function pointAt(x: number, y: number, hold: number): void {
  const p = lead(), e = pip;
  if (!p || !e) return;
  const a = Math.atan2(y - p.y, x - p.x), d = Math.min(1.8, Math.hypot(x - p.x, y - p.y) * 0.6);
  setMode('point'); modeT = -hold;
  px = p.x + Math.cos(a) * d; py = p.y + Math.sin(a) * d; pz = 0.25;
  e.facing = a;
}

// ------------------------------------------------------------------ bond
function inventory(): Record<string, unknown> | null { return ((G as unknown as { progress?: Record<string, unknown> }).progress) || null; }
function invCall(names: string[], ...args: unknown[]): unknown {
  const inv = inventory();
  if (!inv) return undefined;
  for (const n of names) { const f = inv[n]; if (typeof f === 'function') { try { return (f as (...a: unknown[]) => unknown).apply(inv, args); } catch { return undefined; } } }
  return undefined;
}
function addBond(points: number): void {
  const before = level();
  st.xp = clamp(st.xp + points, 0, BOND_STEPS[BOND_STEPS.length - 1]);
  const now = level();
  if (now <= before) return;
  dress();
  const t = TRICKS[now - 1];
  G.audio.play('levelup', { vol: 0.7, pitch: 1.3 });
  G.ui.toast(`Pip learned ${t.name}. ${t.desc}`, { kind: 'good', icon: 'icon/pip', ms: 5200 });
  if (pip) { G.fx.burst('heart', pip.x, pip.y, pip.z + 0.9, 6, { speed: 0.9, up: 1.4 }); happyT = 1.6; }
  G.setFlag('pip_bond', now);
  G.events.emit('pipBond', { level: now });
  if (G.save) G.save.save();
}
function feed(): boolean {
  if (st.full) {
    emote('dots');
    G.ui.toast('Pip is round with honey. Perhaps after a rest.', { kind: 'info', icon: 'icon/pip' });
    return false;
  }
  if (inventory()) {
    let used = '';
    for (const id of FOODS) {
      const c = invCall(['count', 'has', 'itemCount'], id);
      if (c === undefined) { used = '?'; break; }                 // inventory API unknown: do not charge
      if (c === true || (typeof c === 'number' && c > 0)) { invCall(['take', 'remove', 'consume', 'removeItem'], id, 1); used = id; break; }
    }
    if (!used) {
      emote('sad');
      G.ui.toast('No honey. Pip forgives you. Barely.', { kind: 'info', icon: 'icon/pip' });
      return false;
    }
  }
  st.full = true;
  G.audio.play('eat', { vol: 0.6, pitch: 1.5 });
  emote('heart');
  addBond(1);
  return true;
}

// ------------------------------------------------------------------ per-step update
function update(): void {
  const e = ensure(), p = lead();
  if (!e || !p) return;
  const dt = SIM_DT;
  if (Math.hypot(e.x - sx, e.y - sy) < 1.5) { e.x = sx; e.y = sy; } else { e.vx = e.vy = 0; }   // else: the sim carried Pip to a new place
  wob += dt;
  if (dazzleCd > 0) dazzleCd -= dt;
  if (fetchCd > 0) fetchCd -= dt;
  if (healCd > 0) healCd -= dt;
  if (hintCd > 0) hintCd -= dt;
  if (happyT > 0) happyT -= dt;
  if ((checkT -= dt) <= 0) { checkT = 0.5; banishDoubles(); dress(); }

  // --- command: tap = fetch, hold = dazzle (the sim tells us about the press; we time the hold)
  if (cmdBy) {
    const held = !!(cmdBy.ctl && (cmdBy.ctl.input.held & Btn.PetCmd));
    cmdT += dt;
    if (!held) { fetch(cmdBy); cmdBy = null; }
    else if (cmdT >= HOLD_T) { dazzle(cmdBy); cmdBy = null; }
  }

  if (Math.hypot(e.x - p.x, e.y - p.y) > 18) { e.x = p.x + 0.5; e.y = p.y - 0.4; e.vx = e.vy = 0; if (mode !== 'follow') setMode('follow'); }
  const speed = Math.hypot(p.vx, p.vy), fighting = !!p.ctl && p.ctl.combatT < 3;
  const low = p.hp / p.maxHp < 0.3 && !p.dead;
  if (low && !sadShown) { sadShown = true; emote('sad'); } else if (!low && p.hp / p.maxHp > 0.5) sadShown = false;
  modeT += dt;
  let anim = 'fly', k = 34, maxSp = 11;

  switch (mode) {
    case 'follow': {
      const f = p.facing, side = Math.sin(wob * 0.35) > 0 ? 1 : -1;
      const back = low ? 0.35 : 0.75, out = low ? 0.3 : 0.55;
      px = p.x - Math.cos(f) * back - Math.sin(f) * out * side + Math.cos(wob * 1.7) * 0.14;
      py = p.y - Math.sin(f) * back + Math.cos(f) * out * side + Math.sin(wob * 2.3) * 0.14;
      pz = 0.15 + Math.sin(wob * 3.1) * 0.05;
      const d = fly(e, k, maxSp);
      anim = d > 0.5 || speed > 1 ? 'fly' : 'idle';
      if (d < 0.5 && speed < 1) e.facing = p.facing;
      if (speed < 0.3 && !fighting && !low) idleT += dt; else idleT = 0;
      if (idleT > 2.5) { idleT = 0; choosePerch(p); }
      if ((hintT -= dt) <= 0) { hintT = 0.5; lookForTrouble(p); }
      break;
    }
    case 'perch': {
      const lamp = perchLamp ? entityById(perchLamp) : null;
      if (speed > 0.6 || fighting || low || (perchLamp && (!lamp || !isLit(lamp)))) { setMode('follow'); break; }
      if (lamp) { px = lamp.x + 0.04; py = lamp.y + 0.04; pz = (lamp.light && lamp.light.z !== undefined ? lamp.light.z : lamp.height) * 0.95; }
      else { px = p.x + Math.cos(p.facing + 1.0) * 0.36; py = p.y + Math.sin(p.facing + 1.0) * 0.36; pz = 0.5; }
      if (!perched) {
        if (fly(e, 26, 7) < 0.1 && Math.abs(e.z - pz) < 0.08) { perched = true; e.vx = e.vy = 0; G.audio.play('chirp', { x: e.x, y: e.y, vol: 0.35, pitch: 1.5 }); }
      } else { e.x = px; e.y = py; e.z = pz; e.facing = lamp ? Math.atan2(p.y - e.y, p.x - e.x) : p.facing; }
      anim = perched ? (lamp ? 'perch' : 'sit') : 'fly';
      if ((hintT -= dt) <= 0) { hintT = 0.5; lookForTrouble(p); }
      break;
    }
    case 'fetch': {
      const t = entityById(targetId);
      if (!t || t.remove || modeT > 6 || (isLamp(t) && isLit(t))) { setMode('follow'); break; }
      px = t.x; py = t.y; pz = t.pickup ? 0.1 : Math.min(1.2, t.height * 0.8);
      k = 46; maxSp = 14;
      if (fly(e, k, maxSp) < 0.35) {
        if (t.pickup) { setMode('carry', t.id); G.audio.play('pickup', { x: e.x, y: e.y, vol: 0.5, pitch: 1.4 }); G.events.emit('pipFetch', { target: t, what: 'pickup' }); }
        else { setLit(t, true, p); G.events.emit('pipFetch', { target: t, what: 'lamp' }); setMode('follow'); happyT = 1.2; }
      }
      break;
    }
    case 'carry': {
      const t = entityById(targetId);
      if (!t || t.remove || !t.pickup) { setMode('follow'); happyT = 0.9; break; }
      if (modeT > 6) { setMode('follow'); break; }
      px = p.x; py = p.y; pz = 0.3; k = 46; maxSp = 14;
      fly(e, k, maxSp);
      t.x = e.x; t.y = e.y; t.z = Math.max(0.05, e.z); t.vx = t.vy = t.vz = 0; t.pickup.delay = 0;
      break;
    }
    case 'dazzle': {
      const t = entityById(targetId);
      if (!t || t.dead || t.remove) { setMode('follow'); break; }
      const a = wob * 14;
      px = t.x + Math.cos(a) * 0.3; py = t.y + Math.sin(a) * 0.3; pz = Math.max(0.3, t.height * 0.7);
      k = 60; maxSp = 16;
      const d = fly(e, k, maxSp);
      if (!perched && (d < 0.7 || modeT > 0.7)) { perched = true; modeT = 0; flash(t, p); }   // `perched` doubles as "has flashed"
      anim = 'attack';
      if (perched && modeT > 0.55) setMode('follow');
      break;
    }
    case 'point': {
      const a = e.facing;
      fly(e, 40, 12);
      e.facing = a; anim = 'fly';
      if (modeT > 0) setMode('follow');
      break;
    }
  }
  if (mode === 'follow' || mode === 'point') {
    if (happyT > 0) anim = 'happy';
    else if (low && mode === 'follow') { anim = 'sad'; e.z = Math.max(e.z, 0.4); }
  }
  setAnim(e, anim);
  tickAnim(e, dt, anim === 'fly' ? clamp(Math.hypot(e.vx, e.vy) / 4, 1, 1.8) : 1);
  if (e.flash > 0) e.flash = Math.max(0, e.flash - dt * 9);
  // only a Pip sitting on the lantern can be spoken to; a hovering moth must never take the focus from a lamp or a neighbour
  if (e.interact) e.interact.range = mode === 'perch' && perched && !perchLamp ? 1.0 : -9;
  sx = e.x; sy = e.y;
}
function choosePerch(p: Ent): void {
  const n = G.sim.query(p.x, p.y, 4.5, BUF);
  let best: Entity | null = null, bd = 1e9;
  for (let i = 0; i < n; i++) {
    const t = BUF[i];
    if (t.kind !== 'prop' || !t.interact || !isLit(t) || t.remove) continue;
    const d = Math.hypot(t.x - p.x, t.y - p.y);
    if (d < bd) { bd = d; best = t; }
  }
  setMode('perch'); perchLamp = best ? best.id : 0;
}

function resetState(): void {
  st.xp = 0; st.full = false; st.scarf = false;
  pip = null; mode = 'follow'; cmdBy = null; hinted.clear();
  dazzleCd = fetchCd = healCd = hintCd = happyT = idleT = 0; sadShown = false;
}

const api: PetsApi = {
  entity: () => (pip && !pip.remove ? pip : null),
  bond: level,
  xp: () => st.xp,
  addBond, feed, emote,
  command(kind, player) {
    const by = (player as Ent) || lead();
    if (!by || !ensure()) return false;
    return kind === 'fetch' ? fetch(by) : dazzle(by);
  },
  mode: () => mode,
  cooldown: () => ({ t: Math.max(0, dazzleCd), max: dazzleMax() }),
  tricks: () => TRICKS.map((t, i) => ({ name: t.name, desc: t.desc, known: level() > i })),
};

let wrapped = false;
export function initPets(): void {
  G.pets = api;
  registerStatus({ id: DAZZLE_STATUS, name: 'Dazzled', icon: 'icon/st_dazzled', good: false, dur: 2.4, speedMul: 0.5, tint: 0xfff0b0, taken: { light: 1.25 } });

  // sprite alias: story data calls the set 'pet_pip'
  const sets = G.atlas && G.atlas.anims;
  if (sets && sets.pip && !sets.pet_pip) sets.pet_pip = sets.pip;

  // Pip updates right after every sim step (the sim does not drive pets)
  if (!wrapped && G.sim) {
    wrapped = true;
    const step = G.sim.step.bind(G.sim);
    G.sim.step = () => { step(); if (G.sim.started) update(); };
  }

  if (G.save) G.save.register('pets', {
    serialize: () => ({ v: 1, xp: st.xp, full: st.full, scarf: st.scarf }),
    deserialize: (d) => {
      const o = (d && typeof d === 'object' ? d : {}) as { xp?: number; full?: boolean; scarf?: boolean };
      resetState();
      st.xp = clamp(Number(o.xp) || 0, 0, BOND_STEPS[BOND_STEPS.length - 1]); st.full = !!o.full; st.scarf = !!o.scarf;
    },
    reset: resetState,
  });

  const ev = G.events;
  ev.on('newGame', resetState);
  ev.on('petCmd', ({ player }) => { if (!cmdBy) { cmdBy = player as Ent; cmdT = 0; } });
  ev.on('lampLit', ({ target, lit }) => {
    if (!pip || !lit || Math.hypot(target.x - pip.x, target.y - pip.y) > 12) return;
    happyT = 1.3;
    G.fx.burst('note', pip.x, pip.y, pip.z + 0.9, 3, { speed: 0.6, up: 1.2, color: 0xffe9a8 });
    G.audio.play('chirp_happy', { x: pip.x, y: pip.y, vol: 0.6, pitch: 1.2, delay: 0.15 });
  });
  ev.on('kindle', () => { happyT = 2; if (pip) emote('heart'); });
  ev.on('rest', () => { st.full = false; });
  ev.on('timeOfDay', ({ phase }) => { if (phase === 'dawn') st.full = false; });
  ev.on('areaChange', () => { hinted.clear(); if (mode !== 'follow') setMode('follow'); });
  ev.on('playerDown', () => { if (pip) emote('sad'); });
  ev.on('perfectDodge', ({ player }) => {
    if (level() < 3 || healCd > 0 || player.dead) return;
    healCd = 8;
    const heal = Math.min(player.maxHp - player.hp, Math.round(player.maxHp * 0.06) + 2);
    if (heal <= 0) return;
    player.hp += heal;
    G.fx.burst('heart', player.x, player.y, 1.1, 4, { speed: 0.8, up: 1.4, color: 0xa8f0c0 });
    G.fx.floatText('+' + heal, player.x, player.y, 1.5, 0xa8f0c0);
    happyT = 0.8;
  });

  // talking to Pip: only while it sits still (perched) so a hovering moth never steals a prompt
  registerInteraction('pip', {
    prompt: () => (mode === 'perch' && perched && !perchLamp && G.story && !G.story.busy && G.story.has('talk_pip') ? 'Pip' : null),
    use: () => { if (G.story) void G.story.run('talk_pip'); },
  });

  // story hooks
  registerHook('feed_pip', () => { feed(); });
  registerHook('pip', (args) => {
    const what = String(args.do || '');
    if (what === 'bond') addBond(Number(args.n) || 1);
    else if (what === 'scarf') { st.scarf = true; dress(); emote('note'); }
    else if (what === 'shrine') { const l = level(); if (l < BOND_STEPS.length) addBond(BOND_STEPS[l] - st.xp); else emote('heart'); }
    else if (what === 'point') pointTheWay();
    else if (what === 'happy') emote('heart');
  });

  if (G.dev) (globalThis as unknown as { __pip?: PetsApi }).__pip = api;
}

/** "Where to, Pip?": dart toward the pinned lead's place if the world knows it, else the nearest unkindled waylamp */
function pointTheWay(): void {
  const p = lead();
  if (!p || !pip) return;
  let tx = NaN, ty = NaN;
  try {
    const story = G.story, world = G.world;
    if (story && world) {
      const l = story.leads().find(v => v.pinned) || story.leads().find(v => v.active && !v.done);
      const poi = l && l.hint && l.hint.poi ? world.poi(l.hint.poi) : null;
      if (poi) { tx = poi.x; ty = poi.y; }
    }
  } catch { /* the story or world is not up yet */ }
  if (isNaN(tx)) {
    let bd = 1e9;
    for (const t of G.area.entities) {
      if (t.def !== 'waylamp' || isLit(t)) continue;
      const d = Math.hypot(t.x - p.x, t.y - p.y);
      if (d < bd) { bd = d; tx = t.x; ty = t.y; }
    }
  }
  if (isNaN(tx)) { emote('question'); return; }
  pointAt(tx, ty, 2.2);
  emote('spark');
}
