// Interactables: a generic `interact` component + per-player focus/prompt, and the built-in props
// (waylamp, lamp_post, brazier, campfire, candles, chest). Add behaviour for a new kind with:
//   registerInteraction('lever', { use(player, target) { ... }, prompt(player, target) { return 'Pull'; } });
// and create one with G.sim.spawn('<def>', x, y, { interact: { kind: 'lever', prompt: 'Pull' }, frame: 'prop/lever' }).
import { G, clamp } from '../core/game';
import { Btn, type Entity, type EntityKind, type LightSpec, type BtnName } from '../core/types';
import type { Ent, InteractComp } from './types';
import { S } from './state';
import { makeEntity, addEntity, entityById, query, pickFrame } from './world';
import { removeStatus } from './combat';
import { REVIVE_RANGE, revive, spawnPickup, spawnWax } from './party';

export interface Interaction {
  use(player: Ent, target: Ent): void;
  /** text for the prompt right now; null hides it (not usable at the moment). Defaults to interact.prompt. */
  prompt?(player: Ent, target: Ent): string | null;
}
const KINDS: Record<string, Interaction> = {};
export function registerInteraction(kind: string, h: Interaction): void { KINDS[kind] = h; }

const FOCUS_COLOR = 0xffd98a;
const LIGHTS: Record<string, LightSpec> = {
  waylamp: { radius: 8, color: 0xffd28a, intensity: 1.1, flicker: 0.1, z: 1.6 },
  lamp_post: { radius: 6, color: 0xffc880, intensity: 1, flicker: 0.06, z: 1.8 },
  brazier: { radius: 5.5, color: 0xff9a4a, intensity: 1, flicker: 0.3, z: 0.9 },
  campfire: { radius: 6, color: 0xff9a4a, intensity: 1, flicker: 0.35, z: 0.4 },
  candles: { radius: 3, color: 0xffd9a0, intensity: 0.8, flicker: 0.2, z: 0.5 },
};
const LAMP_KINDS = ['waylamp', 'lamp_post', 'brazier', 'campfire', 'candles'];

// ------------------------------------------------------------------ lamps
export function isLit(e: Entity): boolean { return !!(e.interact && e.interact.data.lit); }
/** Light / snuff a lamp-like prop: frame, light, flag `lit:<tag>`, events `lampLit` + `lit`. `quiet` = no sfx/fx/events (restoring state). */
export function setLit(e: Ent, lit: boolean, by: Ent | null, quiet = false): void {
  const ic = e.interact;
  if (!ic || (!quiet && !!ic.data.lit === lit)) return;
  ic.data.lit = lit;
  const base = typeof ic.data.frame === 'string' ? ic.data.frame : 'prop/' + e.def;
  e.frame = pickFrame(lit ? [base + '_lit', base] : [base + '_unlit', base, base + '_out']);
  e.light = lit ? LIGHTS[e.def] || LIGHTS[ic.kind] || LIGHTS.brazier : null;
  e.emissive = lit;
  if (ic.kind === 'waylamp') { ic.prompt = lit ? 'Rest' : 'Kindle'; ic.hold = lit ? 0 : 0.8; }
  else ic.prompt = lit ? 'Snuff' : 'Light';
  if (quiet) return;
  if (ic.kind !== 'waylamp') G.setFlag('lit:' + e.tag, lit);
  if (lit) {
    G.audio.play('kindle', { x: e.x, y: e.y, vol: ic.kind === 'waylamp' ? 1 : 0.6 });
    G.fx.burst('ember', e.x, e.y, e.height * 0.8, 10, { speed: 1.6, up: 2 });
    G.fx.burst('light', e.x, e.y, e.height * 0.8, 8, { speed: 2 });
  } else {
    G.audio.play('lamp_out', { x: e.x, y: e.y, vol: 0.7 });
    G.fx.burst('smoke', e.x, e.y, e.height * 0.8, 6, { speed: 0.5, up: 1.2 });
  }
  G.events.emit('lampLit', { target: e, lit, by });
  G.events.emit('lit', { id: e.tag, lit, by });
}
/** Find a placed prop by its tag (AreaObject id) in the current area. */
export function propByTag(tag: string): Ent | null {
  const es = G.area ? G.area.entities : [];
  for (let i = 0; i < es.length; i++) if (es[i].tag === tag && !es[i].remove) return es[i] as Ent;
  return null;
}

/** Sit at a waylamp: everyone is mended, flasks refill, Pip's spark returns, this becomes the wake point. */
export function restAt(lamp: Ent, by: Ent): void {
  for (let i = 0; i < G.players.length; i++) {
    const e = G.players[i] as Ent, p = e.player!, c = e.ctl!;
    if (p.downed) revive(e, 1, by);
    e.hp = e.maxHp; p.flask = p.maxFlask; p.stamina = p.maxStamina; c.sparkUsed = false;
    for (let k = e.statuses.length - 1; k >= 0; k--) removeStatus(e, e.statuses[k].id);
    G.fx.burst('heart', e.x, e.y, 1.2, 4, { speed: 0.6, up: 1.2 });
  }
  G.setFlag('lamp:last', G.area.id + '|' + by.x.toFixed(2) + '|' + by.y.toFixed(2) + '|' + lamp.tag);
}
registerInteraction('waylamp', {
  use(p, t) {
    const first = !t.interact!.data.lit;
    if (first) {
      setLit(t, true, p);
      G.setFlag('lamp:' + t.tag, true);
      G.fx.screenFlash(0xffe2a6, 0.22, 0.5); G.fx.shake(0.2);
    } else G.audio.play('flask', { x: t.x, y: t.y, vol: 0.6 });
    restAt(t, p);
    if (first) {
      G.ui.banner('Lamp kindled', String(t.interact!.data.name || ''), { kind: 'kindle' });
      G.events.emit('kindle', { lampId: t.tag, player: p });
    } else {
      G.ui.toast('You rest by the lamp.', { kind: 'good' });
      G.events.emit('rest', { lampId: t.tag, player: p });
    }
    G.save.save(true);
  },
});
const toggle: Interaction = { use(p, t) { setLit(t, !t.interact!.data.lit, p); } };
registerInteraction('lamp_post', toggle);
registerInteraction('brazier', toggle);
registerInteraction('campfire', toggle);
registerInteraction('chest', {
  use(_p, t) {
    const ic = t.interact!, d = ic.data;
    if (d.open) return;
    d.open = true; ic.enabled = false;
    const base = typeof d.frame === 'string' ? d.frame : 'prop/' + t.def;
    t.frame = pickFrame([base + '_open', 'prop/chest_open', base]);
    G.setFlag('open:' + t.tag, true);
    G.audio.play('chest', { x: t.x, y: t.y });
    G.fx.burst('light', t.x, t.y, 0.6, 10, { speed: 1.8 });
    G.fx.burst('dust', t.x, t.y, 0.2, 5, { speed: 1 });
    const wax = typeof d.wax === 'number' ? d.wax : 0;
    if (wax > 0) spawnWax(t.x, t.y, wax);
    if (typeof d.item === 'string' && d.item) spawnPickup(d.item, typeof d.n === 'number' ? d.n : 1, t.x, t.y);
  },
});

// ------------------------------------------------------------------ prop factory
function num(v: unknown, d: number): number { return typeof v === 'number' ? v : d; }
/**
 * Create a prop. Built-in defs: waylamp, lamp_post, brazier, campfire, candles ({ lit?, name? }), chest / chest_rare ({ wax?, item?, n? }).
 * Any other def makes a plain prop from opts: { kind?, frame?, sprite?, radius?, height?, solid?, breakable?, hp?, light?, shadow?, team?,
 * interact?: Partial<InteractComp> }. `id` (or `tag`) names it persistently; default tag is "<area>:<def>:<tx>,<ty>".
 */
export function spawnProp(def: string, x: number, y: number, opts?: Record<string, unknown>): Ent {
  const o = opts || {};
  const e = makeEntity((typeof o.kind === 'string' ? o.kind : 'prop') as EntityKind, def, x, y);
  const a = G.area;
  e.tag = typeof o.id === 'string' ? o.id : typeof o.tag === 'string' ? o.tag : (a ? a.id : '') + ':' + def + ':' + Math.floor(x) + ',' + Math.floor(y);
  e.mass = 0; e.solid = o.solid !== false; e.radius = num(o.radius, 0.3); e.height = num(o.height, 1);
  const ic: InteractComp = { kind: def, prompt: 'Use', range: 1.5, hold: 0, enabled: true, btn: 'Interact' as BtnName, data: {} };
  if (typeof o.frame === 'string') ic.data.frame = o.frame;
  if (LAMP_KINDS.indexOf(def) >= 0) {
    const way = def === 'waylamp';
    ic.kind = def === 'candles' ? 'brazier' : def;
    e.height = way ? 2.2 : def === 'lamp_post' ? 2 : def === 'campfire' || def === 'candles' ? 0.5 : 1;
    e.radius = num(o.radius, def === 'campfire' ? 0.4 : way ? 0.55 : 0.26);
    ic.range = 1.6;
    if (typeof o.name === 'string') ic.data.name = o.name;
    const saved = G.flags[(way ? 'lamp:' : 'lit:') + e.tag];
    const lit = typeof saved === 'boolean' ? saved : !!o.lit;
    e.interact = ic;
    setLit(e, lit, null, true);
  } else if (def === 'chest' || def === 'chest_rare') {
    ic.kind = 'chest'; ic.prompt = 'Open'; ic.range = 1.4;
    ic.data.wax = num(o.wax, def === 'chest_rare' ? 40 : 12);
    if (typeof o.item === 'string') { ic.data.item = o.item; ic.data.n = num(o.n, 1); }
    e.radius = num(o.radius, 0.38); e.height = 0.7;
    const open = G.flags['open:' + e.tag] === true;
    ic.data.open = open; ic.enabled = !open;
    const base = typeof o.frame === 'string' ? o.frame : 'prop/' + def;
    e.frame = pickFrame(open ? [base + '_open', 'prop/chest_open', base] : [base, 'prop/chest']);
    e.interact = ic;
  } else {
    if (typeof o.frame === 'string') e.frame = o.frame; else if (typeof o.sprite !== 'string') e.frame = pickFrame(['prop/' + def]);
    if (typeof o.sprite === 'string') e.sprite = o.sprite;
    if (o.light && typeof o.light === 'object') { e.light = o.light as LightSpec; e.emissive = true; }
    if (o.breakable) { e.breakable = true; e.hp = e.maxHp = num(o.hp, 1); }
    if (o.interact && typeof o.interact === 'object') { e.interact = { ...ic, ...(o.interact as Partial<InteractComp>), data: { ...ic.data, ...((o.interact as Partial<InteractComp>).data || {}) } }; }
  }
  e.shadow = num(o.shadow, e.radius * 1.1);
  if (typeof o.team === 'number') e.team = o.team;
  return addEntity(e);
}

/** Re-apply saved flags (`lamp:<tag>`, `lit:<tag>`, `open:<tag>`) to every placed prop — called after a save is loaded. */
export function restoreProps(): void {
  for (const id in G.areas) {
    const es = G.areas[id].entities as Ent[];
    for (let i = 0; i < es.length; i++) {
      const e = es[i], ic = e.interact;
      if (!ic) continue;
      if (ic.kind === 'chest') {
        if (G.flags['open:' + e.tag] === true && !ic.data.open) {
          ic.data.open = true; ic.enabled = false;
          const base = typeof ic.data.frame === 'string' ? ic.data.frame : 'prop/' + e.def;
          e.frame = pickFrame([base + '_open', 'prop/chest_open', base]);
        }
      } else if (LAMP_KINDS.indexOf(e.def) >= 0 || LAMP_KINDS.indexOf(ic.kind) >= 0) {
        const v = G.flags[(ic.kind === 'waylamp' ? 'lamp:' : 'lit:') + e.tag];
        if (typeof v === 'boolean' && v !== !!ic.data.lit) setLit(e, v, null, true);
      }
    }
  }
}

// ------------------------------------------------------------------ focus + prompts (every step)
const BUF: Entity[] = [];
function hasInteract(e: Entity): boolean { return !!e.interact && e.interact.enabled && !e.hidden; }

export function updateInteract(dt: number): void {
  const ps = G.players;
  for (let i = 0; i < ps.length; i++) {
    const c = ps[i].ctl!, prev = entityById(c.focus);
    if (prev) prev.outline = 0;
    c.focus = 0; ps[i].player!.focusId = 0;
  }
  if (S.wipeT > 0) return;
  for (let i = 0; i < ps.length; i++) {
    const e = ps[i] as Ent, p = e.player!, c = e.ctl!, f = c.input;
    if (p.downed) continue;
    if (c.state !== 'idle' && c.state !== 'block') { c.holdT = 0; continue; }
    // a fallen friend comes first
    let ally: Ent | null = null;
    for (let k = 0; k < ps.length; k++) {
      const o = ps[k] as Ent;
      if (o === e || !o.player!.downed) continue;
      const dx = o.x - e.x, dy = o.y - e.y;
      if (dx * dx + dy * dy <= REVIVE_RANGE * REVIVE_RANGE) { ally = o; break; }
    }
    if (ally) {
      if (p.local) G.ui.prompt(ally.x, ally.y, 0.9, 'Revive', 'Interact', p.inputSlot, ally.player!.reviveT);
      c.holdT = 0;
      continue;
    }
    const n = query(e.x, e.y, 2.8, BUF, hasInteract);
    let best: Ent | null = null, bs = 1e9;
    for (let k = 0; k < n; k++) {
      const t = BUF[k] as Ent, ic = t.interact!;
      if (t === e) continue;
      const dx = t.x - e.x, dy = t.y - e.y, d = Math.hypot(dx, dy) - t.radius;
      if (d > ic.range) continue;
      // prefer what you are facing
      const score = d - 0.5 * (dx * Math.cos(e.facing) + dy * Math.sin(e.facing)) / (d + t.radius + 0.01) + (ic.kind === 'pip' ? 4 : 0) - (t.kind === 'npc' ? 1.1 : 0);   // the companion never steals a prompt from the world; a person beside you outranks the furniture
      if (score < bs) { bs = score; best = t; }
    }
    if (!best) { c.holdT = 0; continue; }
    const ic = best.interact!, h = KINDS[ic.kind];
    const text = h && h.prompt ? h.prompt(e, best) : ic.prompt;
    if (text == null) { c.holdT = 0; continue; }
    best.outline = FOCUS_COLOR; c.focus = best.id; p.focusId = best.id;
    const bit = Btn[ic.btn] || Btn.Interact;
    let fire = false, progress: number | undefined;
    if (ic.hold > 0) {
      if (f.held & bit) { if (c.holdT >= 0) { c.holdT += dt; if (c.holdT >= ic.hold) { fire = true; c.holdT = -1; } } }
      else c.holdT = 0;
      progress = c.holdT < 0 ? 1 : clamp(c.holdT / ic.hold, 0, 1);
    } else {
      // a hold that just completed must be released before a press-type prompt on the same prop fires
      if (!(f.held & bit)) c.holdT = 0;
      if ((f.pressed & bit) && c.holdT >= 0) fire = true;
    }
    if (p.local) G.ui.prompt(best.x, best.y, best.height + 0.15, text, ic.btn, p.inputSlot, progress);
    if (fire) {
      if (h) h.use(e, best);
      G.events.emit('interact', { player: e, target: best });
    }
  }
}
