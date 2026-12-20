// Calm play: Sabine's lamplighting rounds, fishing, and campfire cooking. Nothing here is required by the story.
//   G.calm — see CalmApi. Save section 'calm'. Events: fishCaught, dishCooked, lampRound.
import { G, clamp } from '../core/game';
import { Btn, T_WATER, SOLID_MOVE, type Entity, type Area } from '../core/types';
import type { Ent } from '../sim/types';
import { registerInteraction, setLit } from '../sim/interact';
import { registerStatus } from '../sim/defs';
import { applyStatus } from '../sim/combat';
import { phaseOf } from '../sim/env';
import { FishingSession, CATCHES, CATCH_BY_ID, FISH_IDS, type CatchDef, type FishRegion, type FishEvent } from './fishing';
import { INGREDIENTS, DISHES, DISH_BY_ID, MEAL_STATUSES, POT_SLOTS, resolveDish, type DishDef } from './cooking';

export interface FishSpot { id: string; name: string; region: FishRegion; x: number; y: number; wx: number; wy: number }
export interface CalmApi {
  /** 0..100: share of the Vale's lamp posts that are burning */
  brightness(): number;
  /** tags of the lamps still dark on Sabine's current round, and how many it started with */
  round(): { left: string[]; total: number; streak: number };
  /** force a new round now (normally posted at dusk) */
  postRound(): string[];
  spots(): FishSpot[];
  startFishing(player: Entity, spotId?: string): boolean;
  isFishing(player: Entity): boolean;
  /** open the cooking pot for a player (campfires call this) */
  openPot(player: Entity, fire?: Entity | null): void;
  /** cook these ingredient ids right now (takes them from the pack); returns the dish or null */
  cook(player: Entity, ids: string[], fire?: Entity | null): DishDef | null;
  /** calm items held (pack + calm stash) */
  count(player: Entity, id: string): number;
  give(player: Entity, id: string, n?: number): void;
  fishLog(): Record<string, number>;
  /** wax Sabine pays for a catch (0 = not a catch) */
  price(id: string): number;
}
declare module '../core/types' {
  interface Game { calm: CalmApi }
  interface GameEvents {
    fishCaught: { player: Entity; item: string; kind: string };
    dishCooked: { player: Entity; dish: string };
    lampRound: { left: number; total: number; complete: boolean };
  }
  interface SaveSections { calm?: unknown }
}

const LAMP_WAX = 6, ROUND_BONUS = 14;
interface CalmSave { round: string[]; total: number; streak: number; rounds: number; caught: Record<string, number>; stash: Record<string, number>; dishes: Record<string, number>; pending: boolean }
const fresh = (): CalmSave => ({ round: [], total: 0, streak: 0, rounds: 0, caught: {}, stash: {}, dishes: {}, pending: false });
let S = fresh();

// ------------------------------------------------------------------ items (pack if it knows the id, else our own stash)
function pack(): any { const g = G as any; return g.inv || g.progress || null; }
function packCount(p: Entity, id: string): number {
  const a = pack();
  try { if (a && typeof a.count === 'function') return +a.count(p, id) || 0; } catch { /* not ready */ }
  return 0;
}
function count(p: Entity, id: string): number { return packCount(p, id) + (S.stash[id] || 0); }
/** returns true if the pack took it (and toasts it itself) */
function give(p: Entity, id: string, n = 1): boolean {
  const a = pack();
  if (a && typeof a.give === 'function' && typeof a.count === 'function') {
    const before = packCount(p, id);
    try { a.give(p, id, n); } catch { /* unknown id */ }
    if (packCount(p, id) >= before + n) return true;
  }
  S.stash[id] = (S.stash[id] || 0) + n;
  return false;
}
function take(p: Entity, id: string, n = 1): void {
  const s = Math.min(S.stash[id] || 0, n);
  if (s) { S.stash[id] -= s; n -= s; }
  if (n > 0) { const a = pack(); try { if (a && typeof a.take === 'function') a.take(p, id, n); } catch { /* */ } }
}
function addWax(p: Entity | null, n: number): void {
  const e = p && p.player ? p : G.players[0];
  if (!e || !e.player) return;
  e.player.wax += n;
  G.fx.floatText('+' + n + ' wax', e.x, e.y, 1.5, 0xffd98a);
  G.audio.play('pickup_wax', { x: e.x, y: e.y, vol: 0.7 });
}

// ------------------------------------------------------------------ lamplighting rounds
function valePosts(): Ent[] {
  const a = G.areas && G.areas.vale, out: Ent[] = [];
  if (!a) return out;
  for (const e of a.entities as Ent[]) if (e.interact && e.interact.kind === 'lamp_post' && !e.remove) out.push(e);
  return out;
}
function brightness(): number {
  const ps = valePosts();
  if (!ps.length) return 100;
  let lit = 0; for (const e of ps) if (e.interact!.data.lit) lit++;
  return Math.round((lit / ps.length) * 100);
}
function lampName(tag: string): string {
  const e = valePosts().find(p => p.tag === tag);
  if (!e) return 'a lamp';
  let best = '', bd = 1e9;
  try { for (const p of G.world ? G.world.pois('vale') : []) { const d = Math.hypot(p.x - e.x, p.y - e.y); if (d < bd) { bd = d; best = p.name; } } } catch { /* */ }
  return best ? 'the lamp near ' + best : 'a road lamp';
}
function postRound(): string[] {
  const posts = valePosts();
  // lamps from an unfinished round stay on the list; a missed night breaks the streak
  S.round = S.round.filter(t => posts.some(p => p.tag === t && !p.interact!.data.lit));
  if (S.round.length) S.streak = 0;
  const cands = posts.filter(p => p.interact!.data.lit && !G.players.some(pl => G.area && G.area.id === 'vale' && Math.hypot(pl.x - p.x, pl.y - p.y) < 5));
  const want = Math.min(6 - S.round.length, cands.length - 1, 3 + (S.rounds > 2 ? 1 : 0) + (G.rng.chance(0.5) ? 1 : 0));
  if (want > 0) {
    // a walkable round: one lamp and its nearest neighbours
    const start = G.rng.pick(cands);
    cands.sort((a, b) => Math.hypot(a.x - start.x, a.y - start.y) - Math.hypot(b.x - start.x, b.y - start.y));
    for (let i = 0; i < want; i++) {
      const e = cands[i];
      setLit(e, false, null, true);
      G.setFlag('lit:' + e.tag, false);
      G.events.emit('lit', { id: e.tag, lit: false, by: null });
      if (G.area && G.area.id === 'vale') G.fx.burst('smoke', e.x, e.y, e.height * 0.8, 5, { speed: 0.4, up: 1 });
      S.round.push(e.tag);
    }
  }
  S.total = S.round.length; S.pending = false;
  if (S.total) {
    G.ui.toast('Sabine: "' + S.total + ' lamps guttered at dusk, starting with ' + lampName(S.round[0]) + '. Wax for whoever walks the round."', { icon: 'icon/lamp', kind: 'info', ms: 7000 });
    G.audio.play('quest', { vol: 0.6 });
    G.events.emit('lampRound', { left: S.total, total: S.total, complete: false });
  }
  return S.round.slice();
}
function onLit(id: string, lit: boolean, by: Entity | null): void {
  if (!lit) return;
  const i = S.round.indexOf(id);
  if (i < 0) return;
  S.round.splice(i, 1);
  addWax(by, LAMP_WAX);
  const b = brightness();
  if (S.round.length) G.ui.toast('Lamp lit — ' + S.round.length + ' to go. Vale brightness ' + b + '%.', { icon: 'icon/lamp', kind: 'good' });
  else {
    S.streak++; S.rounds++;
    for (const p of G.players) if (p.player) p.player.wax += ROUND_BONUS;
    G.ui.toast("Sabine's round is walked: +" + ROUND_BONUS + ' wax. Vale brightness ' + b + '%. The lit roads stay quiet tonight.' + (S.streak > 1 ? ' (' + S.streak + ' nights running)' : ''), { icon: 'icon/lamp', kind: 'good', ms: 6000 });
    G.audio.play('quest_done', { vol: 0.7 });
    const pl = by || G.players[0];
    if (pl) G.fx.burst('light', pl.x, pl.y, 1.2, 14, { speed: 2.2 });
  }
  G.setFlag('calm:bright', b);
  G.events.emit('lampRound', { left: S.round.length, total: S.total, complete: !S.round.length });
}

// ------------------------------------------------------------------ fishing
const SPOT_SEEDS: [string, string, FishRegion, number, number][] = [
  ['fish:mill_pond', 'Mill Pond', 'pond', 140, 150], ['fish:marsh_edge', 'Marsh Edge', 'marsh', 122, 168], ['fish:beach', "Wrecker's Strand", 'beach', 190, 21],
];
let spotsFor: Area | null = null, SPOTS: FishSpot[] = [];
function flagAt(a: Area, x: number, y: number): number { return x < 0 || y < 0 || x >= a.w || y >= a.h ? SOLID_MOVE : a.flags[y * a.w + x]; }
function buildSpots(a: Area): void {
  spotsFor = a; SPOTS = [];
  if (a.id !== 'vale') return;
  for (const [id, name, region, sx, sy] of SPOT_SEEDS) {
    // nearest shore tile (walkable, dry) that touches water, then the water tile beside it
    let best: FishSpot | null = null, bd = 1e9;
    for (let y = sy - 9; y <= sy + 9; y++) for (let x = sx - 9; x <= sx + 9; x++) {
      const f = flagAt(a, x, y);
      if (f & (SOLID_MOVE | T_WATER)) continue;
      const d = Math.hypot(x - sx, y - sy);
      if (d >= bd) continue;
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
        if (!(flagAt(a, x + dx, y + dy) & T_WATER)) continue;
        // cast lands two tiles out when there is room
        const far = (flagAt(a, x + dx * 2, y + dy * 2) & T_WATER) ? 2 : 1;
        bd = d; best = { id, name, region, x: x + 0.5, y: y + 0.5, wx: x + 0.5 + dx * far, wy: y + 0.5 + dy * far };
        break;
      }
    }
    if (best) SPOTS.push(best);
  }
}
function spots(): FishSpot[] { if (G.area && spotsFor !== G.area) buildSpots(G.area); return SPOTS; }

interface Sess { p: Ent; spot: FishSpot; s: FishingSession; x0: number; y0: number; hp: number; bob: Ent | null; bx: number; by: number; el: HTMLElement | null; doneT: number; msg: string }
const sessions: Sess[] = [];
const ripples: Ent[] = [];
const prevHeld: boolean[] = [false, false, false, false];
function sessOf(p: Entity): Sess | undefined { return sessions.find(s => s.p === p); }
function heldInteract(p: Entity): boolean {
  const ps = p.player;
  if (!ps || !ps.local || ps.inputSlot < 0) return false;
  return (G.input.frame(ps.inputSlot).held & Btn.Interact) !== 0;
}
function ripple(x: number, y: number): void {
  if (ripples.length > 12) return;
  const e = G.sim.spawn('calm_ripple', x, y, { kind: 'fxobj', sprite: 'fx_ripple', solid: false, shadow: 0, radius: 0.1, id: 'calm:ripple:' + G.time.frame + ':' + ripples.length }) as Ent;
  e.anim = 'ring'; e.animFrame = 0; e.alpha = 0.8;
  ripples.push(e);
}
function startFishing(player: Entity, spotId?: string): boolean {
  const p = player as Ent;
  if (!p.player || p.player.downed || sessOf(p)) return false;
  const all = spots();
  let spot = spotId ? all.find(s => s.id === spotId) : undefined;
  if (!spot) { let bd = 6; for (const s of all) { const d = Math.hypot(s.x - p.x, s.y - p.y); if (d < bd) { bd = d; spot = s; } } }
  if (!spot) return false;
  const excl = S.caught.drowned_locket ? ['drowned_locket'] : [];
  const s = new FishingSession({ region: spot.region, phase: phaseOf(G.env.tod), rain: G.env.weather === 'rain', exclude: excl }, () => G.rng.next());
  p.facing = Math.atan2(spot.wy - p.y, spot.wx - p.x);
  sessions.push({ p, spot, s, x0: p.x, y0: p.y, hp: p.hp, bob: null, bx: spot.wx, by: spot.wy, el: null, doneT: 0, msg: '' });
  G.audio.play('swing_pole', { x: p.x, y: p.y, vol: 0.4, pitch: 1.3 });
  return true;
}
function endMsg(se: Sess, text: string, good: boolean): void {
  se.msg = text;
  G.fx.floatText(text, se.p.x, se.p.y, 1.7, good ? 0xffe2a6 : 0xb8c4d8, { life: 1.6 });
}
function landCatch(se: Sess, c: CatchDef): void {
  const p = se.p;
  const first = !S.caught[c.id];
  S.caught[c.id] = (S.caught[c.id] || 0) + 1;
  G.audio.play('fish_catch', { x: p.x, y: p.y });
  G.fx.burst('splash', se.bx, se.by, 0.1, 14, { speed: 2.4, up: 2.6 });
  G.fx.burst(c.glow ? 'light' : 'star', p.x, p.y, 1.5, c.glow ? 12 : 6, { speed: 1.4, up: 1 });
  endMsg(se, c.name + '!', true);
  const slot = p.player!.inputSlot;
  if (slot >= 0) G.input.rumble(slot, 0.5, 0.8, 220);
  if (c.id === 'old_boot') {
    G.ui.toast('An old boot. There is a stub of wax in the toe.', { icon: c.icon, kind: 'info' });
    addWax(p, 2);
  } else {
    const packed = give(p, c.id, 1);
    if (!packed || first) G.ui.toast((first ? 'New catch: ' : '') + c.name + (first ? ' — ' + c.desc : ''), { icon: c.icon, kind: c.kind === 'treasure' || c.glow ? 'lore' : 'good', ms: first ? 6000 : 2600 });
    if (c.kind === 'treasure') { G.setFlag('calm:locket', true); G.audio.play('pickup_rare', { vol: 0.8 }); }
  }
  G.events.emit('fishCaught', { player: p, item: c.id, kind: c.kind });
}
function onFishEvent(se: Sess, ev: FishEvent): void {
  const p = se.p, s = se.s, slot = p.player!.inputSlot;
  switch (ev) {
    case 'cast': {
      // a strong cast lands further out along the same line
      const k = 0.6 + 0.4 * s.power;
      se.bx = se.spot.x + (se.spot.wx - se.spot.x) * k; se.by = se.spot.y + (se.spot.wy - se.spot.y) * k;
      se.bob = G.sim.spawn('calm_bobber', se.bx, se.by, { kind: 'fxobj', frame: 'fx/bubble', solid: false, shadow: 0, radius: 0.1, id: 'calm:bobber:' + p.id }) as Ent;
      se.bob.tint = 0xff6a4a; se.bob.scale = 1.4;
      G.audio.play('splash', { x: se.bx, y: se.by, vol: 0.5, pitch: 1.4 });
      G.fx.burst('splash', se.bx, se.by, 0.05, 5, { speed: 1.2, up: 1.6 });
      ripple(se.bx, se.by);
      break;
    }
    case 'nibble':
      G.fx.burst('bubble', se.bx, se.by, 0.05, 3, { speed: 0.4, up: 0.8 });
      ripple(se.bx, se.by);
      G.audio.play('tick', { x: se.bx, y: se.by, vol: 0.4 });
      break;
    case 'bite':
      G.audio.play('fish_bite', { x: p.x, y: p.y });
      G.fx.floatText('!', p.x, p.y, 1.9, 0xffe26a, { big: true, life: 0.9 });
      G.fx.burst('splash', se.bx, se.by, 0.05, 9, { speed: 1.8, up: 2.2 });
      ripple(se.bx, se.by);
      if (slot >= 0) G.input.rumble(slot, 0.7, 0.4, 160);
      break;
    case 'hooked':
      G.audio.play('bow_draw', { x: p.x, y: p.y, vol: 0.5 });
      G.fx.shake(0.08);
      break;
    case 'early': endMsg(se, 'Too soon...', false); break;
    case 'miss': endMsg(se, 'It slipped the hook.', false); G.fx.burst('bubble', se.bx, se.by, 0.05, 4, { speed: 0.5, up: 0.6 }); break;
    case 'snap': endMsg(se, 'The line snapped!', false); G.audio.play('bow_release', { x: p.x, y: p.y, vol: 0.6, pitch: 1.5 }); G.fx.shake(0.12); break;
    case 'escape': endMsg(se, 'It got away.', false); G.fx.burst('splash', se.bx, se.by, 0.05, 6, { speed: 1.4, up: 1.2 }); break;
    case 'catch': landCatch(se, s.fish!); break;
  }
}
// --- the little meter above the HUD (inline-styled: no stylesheet of ours)
function meter(se: Sess): HTMLElement {
  if (se.el) return se.el;
  const root = document.getElementById('ui') || document.body;
  const el = document.createElement('div');
  const idx = se.p.player!.slot;
  el.style.cssText = 'position:absolute;left:50%;bottom:' + (24 + idx * 11) + '%;transform:translateX(-50%);width:min(60vw,22em);padding:.5em .7em;background:rgba(18,16,24,.82);' +
    'border:2px solid #c9a25a;border-radius:4px;color:#f0e6cf;font-family:var(--f-body,inherit);text-align:center;pointer-events:none;z-index:30;image-rendering:pixelated';
  el.innerHTML = '<div data-k="t" style="margin-bottom:.35em;white-space:nowrap"></div>' +
    '<div data-k="bar" style="position:relative;height:.9em;background:#2a2633;border:1px solid #6b5a3a;overflow:hidden">' +
    '<div data-k="zone" style="position:absolute;top:0;bottom:0;background:#5d8a4e"></div>' +
    '<div data-k="mark" style="position:absolute;top:-1px;bottom:-1px;width:4px;margin-left:-2px;background:#fff4d0;box-shadow:0 0 4px #ffd98a"></div></div>' +
    '<div data-k="pw" style="height:.35em;margin-top:.3em;background:#2a2633"><div data-k="p" style="height:100%;width:0;background:#ffd98a"></div></div>';
  root.appendChild(el);
  se.el = el;
  return el;
}
function drawMeter(se: Sess): void {
  const el = meter(se), s = se.s;
  const q = (k: string) => el.querySelector('[data-k="' + k + '"]') as HTMLElement;
  const t = q('t'), bar = q('bar'), zone = q('zone'), mark = q('mark'), pw = q('pw'), pr = q('p');
  const slot = se.p.player!.inputSlot, key = slot >= 0 ? G.input.glyph(slot, 'Interact') : '';
  const pct = (v: number) => (clamp(v, 0, 1) * 100).toFixed(1) + '%';
  bar.style.display = s.phase === 'cast' || s.phase === 'reel' ? '' : 'none';
  pw.style.display = s.phase === 'reel' ? '' : 'none';
  el.style.borderColor = '#c9a25a';
  if (s.phase === 'cast') {
    t.textContent = 'Release ' + key + ' to cast';
    zone.style.left = '60%'; zone.style.width = '25%'; mark.style.left = pct(s.power);
  } else if (s.phase === 'wait') {
    t.textContent = 'Waiting for a bite' + '.'.repeat(1 + (Math.floor(s.t * 2) % 3)) + '  (move to stop)';
  } else if (s.phase === 'bite') {
    t.textContent = '!  Press ' + key + '  !';
    el.style.borderColor = Math.floor(s.t * 12) % 2 ? '#fff4d0' : '#ff9a4a';
  } else if (s.phase === 'reel') {
    t.textContent = s.inZone ? 'Steady...' : s.tension > s.zone ? 'Too tight - let go!' : 'Too slack - hold ' + key + '!';
    zone.style.left = pct(s.zone - s.zoneHalf); zone.style.width = pct(s.zoneHalf * 2);
    zone.style.background = s.inZone ? '#6fae5a' : '#5d8a4e';
    mark.style.left = pct(s.tension);
    pr.style.width = pct(s.progress);
    const danger = Math.max(s.strain, s.slack);
    if (danger > 0.35) el.style.borderColor = Math.floor(G.time.realNow * 0.012) % 2 ? '#e0563f' : '#c9a25a';
  } else t.textContent = se.msg;
}
function closeSess(se: Sess): void {
  if (se.bob) se.bob.remove = true;
  if (se.el) se.el.remove();
  const i = sessions.indexOf(se); if (i >= 0) sessions.splice(i, 1);
}
function updateFishing(dt: number): void {
  // ripples (ours to animate: fx objects have no brain)
  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i]; r.animFrame += dt * 10;
    if (r.animFrame >= 5.9 || r.remove) { r.remove = true; ripples.splice(i, 1); }
  }
  const all = spots(), t = G.time.realNow / 1000;
  for (const sp of all) {
    // the water at a spot stirs now and then, so it can be found
    if (!G.players.some(p => Math.abs(p.x - sp.x) + Math.abs(p.y - sp.y) < 18)) continue;
    const ph = (t + sp.x * 0.37) % 2.2;
    if (ph < dt) { ripple(sp.wx, sp.wy); if (G.rng.chance(0.4)) G.fx.burst('bubble', sp.wx, sp.wy, 0.05, 2, { speed: 0.3, up: 0.7 }); }
  }
  for (const pl of G.players as Ent[]) {
    const ps = pl.player!;
    if (!ps.local || ps.inputSlot < 0 || ps.inputSlot > 3) continue;
    const held = heldInteract(pl), pressed = held && !prevHeld[ps.inputSlot];
    prevHeld[ps.inputSlot] = held;
    if (sessOf(pl) || ps.downed || ps.focusId || (pl.ctl && pl.ctl.state !== 'idle')) continue;
    for (const sp of all) {
      if (Math.hypot(sp.x - pl.x, sp.y - pl.y) > 2.1) continue;
      G.ui.prompt(sp.wx, sp.wy, 0.5, 'Fish', 'Interact', ps.inputSlot);
      if (pressed) startFishing(pl, sp.id);
      break;
    }
  }
  for (let i = sessions.length - 1; i >= 0; i--) {
    const se = sessions[i], p = se.p, s = se.s;
    if (s.phase === 'done') {
      se.doneT += dt; drawMeter(se);
      if (se.doneT > 1.3) closeSess(se);
      continue;
    }
    if (p.remove || p.dead || p.player!.downed || p.hp < se.hp || Math.hypot(p.x - se.x0, p.y - se.y0) > 0.45 || !G.area.entities.includes(p)) {
      s.cancel(); closeSess(se); continue;
    }
    se.hp = p.hp;
    const ev = s.step(dt, heldInteract(p));
    if (ev) onFishEvent(se, ev);
    if (se.bob) {
      const b = se.bob, tt = G.time.realNow / 1000;
      b.z = s.phase === 'bite' ? -0.12 + 0.1 * Math.sin(tt * 30) : s.phase === 'reel' ? 0.04 * Math.sin(tt * 18) : 0.03 * Math.sin(tt * 3);
      if (s.phase === 'reel') {
        // the fish drags the float about, and comes in as you win
        const k = 1 - 0.7 * s.progress, a = tt * (2 + 3 * s.fish!.fight);
        b.x = se.spot.x + (se.bx - se.spot.x) * k + Math.cos(a) * 0.25; b.y = se.spot.y + (se.by - se.spot.y) * k + Math.sin(a * 1.3) * 0.25;
        if (G.rng.chance(dt * 5)) G.fx.burst('splash', b.x, b.y, 0.05, 2, { speed: 1, up: 1.2 });
      }
      if ((s.phase as string) === 'done') { b.remove = true; se.bob = null; }
    }
    drawMeter(se);
  }
}

// ------------------------------------------------------------------ cooking
let potOpen = false;
function eaters(by: Entity): Ent[] { return (G.players as Ent[]).filter(p => p === by || Math.hypot(p.x - by.x, p.y - by.y) < 8); }
function cook(player: Entity, ids: string[], fire?: Entity | null): DishDef | null {
  const pot = ids.filter(id => INGREDIENTS[id] && count(player, id) > 0).slice(0, POT_SLOTS);
  // the same thing twice needs two of it
  const need: Record<string, number> = {};
  for (const id of pot) need[id] = (need[id] || 0) + 1;
  for (const id in need) if (count(player, id) < need[id]) return null;
  const dish = resolveDish(pot);
  if (!dish) return null;
  for (const id of pot) take(player, id, 1);
  S.dishes[dish.id] = (S.dishes[dish.id] || 0) + 1;
  const at = fire || player;
  G.audio.play('eat', { x: at.x, y: at.y });
  G.fx.burst('smoke', at.x, at.y, 0.7, 8, { speed: 0.4, up: 1.4 });
  for (const e of eaters(player)) {
    if (e.player!.downed) continue;
    e.hp = Math.min(e.maxHp, e.hp + Math.ceil(e.maxHp * dish.heal));
    if (dish.status) applyStatus(e, dish.status, dish.dur, null);
    G.fx.burst('heart', e.x, e.y, 1.3, 4, { speed: 0.6, up: 1.2 });
  }
  const mins = dish.dur ? ' (' + Math.floor(dish.dur / 60) + ':' + ('0' + (dish.dur % 60)).slice(-2) + ')' : '';
  G.ui.toast(dish.name + ' — ' + dish.effect + mins, { icon: dish.icon, kind: 'good', ms: 5000 });
  G.events.emit('dishCooked', { player, dish: dish.id });
  return dish;
}
async function openPot(player: Entity, fire?: Entity | null): Promise<void> {
  if (potOpen) return;
  potOpen = true;
  try {
    const pot: string[] = [];
    for (;;) {
      const have = Object.keys(INGREDIENTS).map(id => ({ id, n: count(player, id) - pot.filter(x => x === id).length })).filter(h => h.n > 0)
        .sort((a, b) => b.n - a.n).slice(0, 6);
      const dish = resolveDish(pot);
      const slots = [0, 1, 2].map(i => (pot[i] ? INGREDIENTS[pot[i]].name : '—')).join(' · ');
      const full = pot.length >= POT_SLOTS;
      const text = !have.length && !pot.length ? 'The pot is warm and empty, and so is your pack. Fish, forage and farm food all cook here.'
        : 'In the pot: ' + slots + '.' + (dish ? ' Smells like ' + dish.name + (S.dishes[dish.id] ? ' (' + dish.effect + ')' : '') + '.' : ' What goes in?');
      const choices: { text: string; disabled?: boolean; hint?: string }[] = [];
      const acts: (() => boolean)[] = [];
      if (dish) { choices.push({ text: 'Cook and share it' }); acts.push(() => { cook(player, pot, fire); return true; }); }
      if (!full) for (const h of have) {
        choices.push({ text: 'Add ' + INGREDIENTS[h.id].name + ' (' + h.n + ')' });
        acts.push(() => { pot.push(h.id); G.audio.play('splash', { vol: 0.3, pitch: 1.6 }); return false; });
      }
      if (pot.length) { choices.push({ text: 'Take it all back out' }); acts.push(() => { pot.length = 0; return false; }); }
      if (fire && !pot.length) { choices.push({ text: 'Snuff the fire' }); acts.push(() => { setLit(fire as Ent, false, player as Ent); return true; }); }
      choices.push({ text: 'Leave it' }); acts.push(() => true);
      const pick = await G.ui.dialog({ speaker: 'Cooking pot', text, choices });
      const act = acts[pick] || acts[acts.length - 1];
      if (act()) break;
    }
  } finally { potOpen = false; }
}

// ------------------------------------------------------------------ journal
function renderJournal(root: HTMLElement): void {
  const el = (tag: string, text?: string, css?: string): HTMLElement => { const e = G.ui.el(tag, '', text); if (css) e.style.cssText = css; return e; };
  root.textContent = '';
  const wrap = el('div', '', 'display:flex;flex-direction:column;gap:.6em;overflow:auto;max-height:100%;padding:.4em');
  const b = brightness(), r = S.round;
  wrap.appendChild(el('h3', 'Vale brightness ' + b + '%', 'margin:0'));
  const bar = el('div', '', 'height:.6em;background:#2a2633;border:1px solid #6b5a3a');
  bar.appendChild(el('div', '', 'height:100%;width:' + b + '%;background:#ffd98a'));
  wrap.appendChild(bar);
  wrap.appendChild(el('div', r.length ? "Sabine's round: " + r.length + ' of ' + S.total + ' lamps still dark — ' + r.map(lampName).join('; ') + '. Light each one for wax.'
    : S.rounds ? 'Every lamp on the round is burning. Rounds walked: ' + S.rounds + (S.streak > 1 ? ' (' + S.streak + ' nights running).' : '.') + ' Sabine posts the next at dusk.'
      : 'At dusk Sabine posts which road lamps have guttered. Light them and the roads between stay quiet.'));
  wrap.appendChild(el('h3', 'Fishing log', 'margin:.4em 0 0'));
  wrap.appendChild(el('div', 'Cast where the water stirs: the Mill Pond, the Marsh Edge, the Strand. Hold to wind up, release to cast, press on the bite, then keep the line in the green.', 'opacity:.8'));
  for (const c of CATCHES) {
    const n = S.caught[c.id] || 0;
    if (!n && c.kind !== 'fish') continue;
    const row = el('div', '', 'display:flex;gap:.5em;align-items:center' + (n ? '' : ';opacity:.45'));
    const ic = G.ui.icon(c.icon, 2); if (!n) ic.style.filter = 'brightness(0)';
    row.appendChild(ic);
    row.appendChild(el('div', n ? c.name + ' ×' + n + ' — ' + c.desc : '??? — ' + c.regions.join(', ') + (c.when ? ' (' + c.when.join(', ') + ')' : '')));
    wrap.appendChild(row);
  }
  wrap.appendChild(el('h3', 'Campfire cooking', 'margin:.4em 0 0'));
  for (const d of DISHES) {
    const n = S.dishes[d.id] || 0;
    wrap.appendChild(el('div', n ? d.name + ' — ' + d.effect + ' ' + d.desc : '??? — not cooked yet', n ? '' : 'opacity:.45'));
  }
  root.appendChild(wrap);
}
let journalTries = 0, journalDone = false;
function tryJournal(): void {
  if (journalDone || journalTries++ > 600) return;
  const j = (G as any).journal;
  if (!j || typeof j.registerTab !== 'function') return;
  try { j.registerTab({ id: 'calm', title: 'Calm', order: 60, render: renderJournal }); } catch (e) { console.error('[gloamwick] calm journal tab', e); }
  journalDone = true;
}

// ------------------------------------------------------------------ init
let last = 0;
function frame(now: number): void {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  tryJournal();
  if (!G.sim || !G.sim.started || !G.area) { while (sessions.length) closeSess(sessions[0]); return; }
  if (G.time.paused || G.ui.blocking || dt <= 0) return;
  try {
    updateFishing(dt);
    if (S.pending && valePosts().length) postRound();
  } catch (e) { if (G.dev) console.error('[gloamwick] calm', e); }
}

export function initCalm(): void {
  const meal = { name: 'Well fed', icon: 'icon/fed', good: true, dur: 180 };
  registerStatus({ ...meal, id: 'meal_glow', name: 'Lamp-fed', cancels: MEAL_STATUSES.filter(s => s !== 'meal_glow'), taken: { gloam: 0.8 }, light: { radius: 4.5, color: 0xbfe8ff, intensity: 0.8, flicker: 0.05, z: 0.8 } });
  registerStatus({ ...meal, id: 'meal_stout', name: 'Well fed: stout', cancels: MEAL_STATUSES.filter(s => s !== 'meal_stout'), taken: { phys: 0.88, gloam: 0.92 } });
  registerStatus({ ...meal, id: 'meal_swift', name: 'Well fed: swift', cancels: MEAL_STATUSES.filter(s => s !== 'meal_swift'), speedMul: 1.08 });
  registerStatus({ ...meal, id: 'meal_keen', name: 'Well fed: keen', cancels: MEAL_STATUSES.filter(s => s !== 'meal_keen'), crit: 0.1 });

  const api: CalmApi = {
    brightness, postRound, spots, startFishing, cook,
    round: () => ({ left: S.round.slice(), total: S.total, streak: S.streak }),
    isFishing: p => !!sessOf(p),
    openPot: (p, fire) => { void openPot(p, fire); },
    count, give: (p, id, n) => { give(p, id, n); },
    fishLog: () => ({ ...S.caught }),
    price: id => (CATCH_BY_ID[id] ? CATCH_BY_ID[id].price : 0),
  };
  G.calm = api;

  G.save.register('calm', {
    serialize: () => S,
    deserialize: d => { S = { ...fresh(), ...((d && typeof d === 'object' ? d : {}) as Partial<CalmSave>) }; },
    reset: () => { S = fresh(); },
  });
  G.events.on('newGame', () => { S = fresh(); while (sessions.length) closeSess(sessions[0]); });
  G.events.on('areaChange', () => { while (sessions.length) closeSess(sessions[0]); ripples.length = 0; });
  G.events.on('timeOfDay', ({ phase }) => { if (phase === 'dusk') { if (valePosts().length) postRound(); else S.pending = true; } });
  G.events.on('lit', ({ id, lit, by }) => onLit(id, lit, by));
  G.events.on('objectUse', ({ obj, entity, player }) => {
    if (obj.type === 'fishing_spot') startFishing(player, typeof obj.id === 'string' ? obj.id : undefined);
    else if (obj.type === 'cooking_pot') void openPot(player, null);
    else if (obj.type === 'noticeboard' && S.round.length) {
      G.ui.toast("Sabine's round: " + S.round.length + ' dark — ' + S.round.slice(0, 3).map(lampName).join('; ') + '.', { icon: 'icon/lamp', ms: 6000 });
    }
    void entity;
  });
  // campfires: light a cold one, cook at a burning one (snuffing moves into the pot menu)
  registerInteraction('campfire', {
    use(p, t) { if (t.interact!.data.lit) void openPot(p, t); else setLit(t, true, p); },
    prompt(_p, t) { return t.interact!.data.lit ? 'Cook' : 'Light'; },
  });

  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); });
  if (G.dev && typeof window !== 'undefined') (window as any).__calm = { api, state: () => S, sessions, FISH_IDS, DISH_BY_ID };
}
