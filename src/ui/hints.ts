// Onboarding hint queue (one hint at a time, shown when relevant, never repeated once done) and world-anchored
// speech bubbles (NPC barks on a readable plate at dialogue type size).
import { G } from '../core/game';
import { Btn, type BtnName, type Entity, type Vec2 } from '../core/types';
import { el, keycap, setKey, btnGlyph, deviceOf, sfx } from './dom';

// ---------------------------------------------------------------------------------------------
// Hints
// ---------------------------------------------------------------------------------------------
type Part = string | { btn: BtnName } | { key: string };
interface HintDef {
  id: string;
  /** message parts; `touch` replaces them on touch screens when given */
  parts: Part[]; touch?: Part[]; pad?: Part[];
  /** becomes relevant */
  when(c: Ctx): boolean;
  /** the player has done it (checked every frame, even while the hint is not shown) */
  done(c: Ctx): boolean;
  /** needs these earlier hints resolved first */
  after?: string[];
}
interface Ctx { p: Entity; held: number; night: boolean; foe: number; moved: number; objectiveAge: number; kindlePrompt: boolean; kindled: boolean; journalSeen: boolean }

const KEY = 'gloamwick:hints';
const GAP = 6, MIN_SHOW = 5, MAX_SHOW = 16, MAX_SHOWS = 2;

const HINTS: HintDef[] = [
  { id: 'move', parts: [{ key: 'W' }, { key: 'A' }, { key: 'S' }, { key: 'D' }, 'to walk. The mouse aims.'], pad: [{ key: 'L stick' }, 'to walk.', { key: 'R stick' }, 'aims.'],
    touch: ['Drag the left side of the screen to walk.'],
    when: () => true, done: c => c.moved > 2.5 },
  { id: 'kindle', parts: ['A cold waylamp. Hold', { btn: 'Interact' }, 'to kindle it: it becomes your checkpoint.'],
    when: c => c.kindlePrompt, done: c => c.kindled },
  { id: 'attack', parts: [{ btn: 'Attack' }, 'strikes.', { btn: 'Dodge' }, 'rolls clear of a blow.'],
    when: c => c.foe < 8, done: c => (c.held & (Btn.Attack | Btn.Dodge)) !== 0 },
  { id: 'block', parts: ['Hold', { btn: 'Block' }, 'to guard; tap it just before a hit to parry. Hold', { btn: 'Heavy' }, 'to break a guard.'], after: ['attack'],
    when: c => c.foe < 6, done: c => (c.held & (Btn.Block | Btn.Heavy)) !== 0 },
  { id: 'flask', parts: ['Wounded.', { btn: 'Flask' }, 'drinks from your flask.'],
    when: c => c.p.hp < c.p.maxHp * 0.5 && !!c.p.player && c.p.player.flask > 0, done: c => (c.held & Btn.Flask) !== 0 },
  { id: 'lantern', parts: ['Dark draws the Gloam.', { btn: 'Lantern' }, 'shutters or opens your lantern: light is seen from afar.'], after: ['move'],
    when: c => c.night && c.foe > 7, done: c => (c.held & Btn.Lantern) !== 0 },
  { id: 'journal', parts: [{ btn: 'Journal' }, 'opens the journal: leads, map, and what people told you.'], after: ['move'],
    when: c => c.objectiveAge > 8 && c.foe > 10, done: c => c.journalSeen || (c.held & Btn.Journal) !== 0 },
];

/** Screen zones (CSS px) speech bubbles must stay out of: left/right columns and the top band. Set by the UI root. */
export const speechSafe = { l: 0, r: 0, t: 0 };

export class Hints {
  readonly root: HTMLElement;
  private readonly body: HTMLElement;
  private done: Record<string, 1> = {};
  private shows: Record<string, number> = {};
  private cur: HintDef | null = null; private curT = 0; private gap = 2.5; private leaving = 0;
  private dev = ''; private startX = NaN; private startY = NaN;
  private objective = ''; private objectiveAge = 0;
  private kindlePromptT = 0; private kindled = false; private journalSeen = false;
  private hooked = false;
  private readonly ctx: Ctx = { p: null as unknown as Entity, held: 0, night: false, foe: 99, moved: 0, objectiveAge: 0, kindlePrompt: false, kindled: false, journalSeen: false };

  constructor() {
    this.root = el('div', 'gw-tut'); this.root.style.display = 'none';
    this.root.appendChild(el('i', 'gw-tut-mark'));
    this.body = el('div', 'gw-tut-body');
    this.root.appendChild(this.body);
    try { const raw = localStorage.getItem(KEY); if (raw) this.done = JSON.parse(raw) || {}; } catch { this.done = {}; }
  }

  /** id of the hint on screen ('' if none) */
  get current(): string { return this.cur && !this.leaving ? this.cur.id : ''; }
  get text(): string { return this.cur && !this.leaving ? (this.body.textContent || '') : ''; }

  private persist(): void { try { localStorage.setItem(KEY, JSON.stringify(this.done)); } catch { /* private mode */ } }
  reset(): void { this.ctx.moved = 0; this.done = {}; this.shows = {}; this.startX = NaN; this.objectiveAge = 0; this.kindled = false; this.journalSeen = false; this.gap = 2.5; this.hide(true); this.persist(); }

  notePrompt(text: string): void { if (/kindle/i.test(text)) this.kindlePromptT = 0.5; }
  noteObjective(text: string): void { if (text !== this.objective) { this.objective = text; if (!text) this.objectiveAge = 0; } }
  noteScreen(id: string): void { if (id === 'journal') this.journalSeen = true; }

  private hook(): void {
    if (this.hooked || !G.events) return;
    this.hooked = true;
    try {
      G.events.on('kindle', () => { this.kindled = true; });
      G.events.on('newGame', () => this.reset());
    } catch { /* optional */ }
  }

  private render(h: HintDef): void {
    const dev = deviceOf(0);
    const pad = dev === 'xbox' || dev === 'ps' || dev === 'switch';
    const parts = dev === 'touch' && h.touch ? h.touch : pad && h.pad ? h.pad : h.parts;
    this.body.textContent = '';
    for (const part of parts) {
      if (typeof part === 'string') { this.body.appendChild(el('span', 'gw-tut-text', part)); continue; }
      const g = 'btn' in part ? btnGlyph(part.btn, 0) : part.key;
      const k = keycap(''); setKey(k, g || ('btn' in part ? part.btn : ''));
      this.body.appendChild(k);
    }
    this.dev = dev;
  }

  private hide(now = false): void {
    if (!this.cur) return;
    if (now) { this.cur = null; this.leaving = 0; this.root.style.display = 'none'; this.root.classList.remove('gw-tut-out'); return; }
    if (!this.leaving) { this.leaving = 0.3; this.root.classList.add('gw-tut-out'); }
  }

  /** `quiet`: a dialogue / screen / fade owns the screen, or the HUD is hidden. */
  update(dt: number, quiet: boolean): void {
    this.hook();
    const p = G.players && G.players[0];
    const on = !!p && !!G.sim && G.sim.started && !(G.settings && G.settings.hints === false);
    if (p && (p.dead || (p.player && p.player.downed))) quiet = true;
    if (!on) { this.hide(true); return; }
    // ---- context ----
    const c = this.ctx; c.p = p;
    let held = 0; try { const f = G.input.frame(0); held = f.held | f.pressed; } catch { held = 0; }
    c.held = quiet ? 0 : held;
    if (!(this.startX === this.startX)) { this.startX = p.x; this.startY = p.y; }
    c.moved = Math.max(c.moved, Math.abs(p.x - this.startX) + Math.abs(p.y - this.startY));
    const tod = G.env ? ((G.env.tod % 1) + 1) % 1 : 0.5;
    c.night = tod < 0.22 || tod > 0.78 || (!!G.env && G.env.gloam > 0.35);
    let foe = 99;
    const ents = G.area && G.area.entities;
    if (ents) for (let i = 0; i < ents.length; i++) {
      const e = ents[i];
      if (e.kind !== 'mob' || e.dead || e.team === p.team || e.hidden) continue;
      const d = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
      if (d < foe) foe = d;
    }
    c.foe = foe;
    if (this.objective && !quiet) this.objectiveAge += dt;
    c.objectiveAge = this.objectiveAge;
    if (this.kindlePromptT > 0) this.kindlePromptT -= dt;
    c.kindlePrompt = this.kindlePromptT > 0; c.kindled = this.kindled; c.journalSeen = this.journalSeen;

    // ---- completion (even while unseen) ----
    let changed = false;
    for (const h of HINTS) {
      if (this.done[h.id]) continue;
      if (h.id === 'move' && !(c.moved > 2.5)) continue;
      // actions other than moving only count once their hint has been relevant, so mashing in a cutscene teaches nothing
      if (h.id !== 'move' && !(this.shows[h.id] || h.when(c))) continue;
      if (h.done(c)) { this.done[h.id] = 1; changed = true; if (this.cur === h) { this.curT = Math.max(this.curT, MIN_SHOW - 1.2); } }
    }
    if (changed) this.persist();

    // ---- current hint ----
    if (this.leaving > 0) {
      this.leaving -= dt;
      if (this.leaving <= 0) { this.cur = null; this.leaving = 0; this.root.style.display = 'none'; this.root.classList.remove('gw-tut-out'); this.gap = GAP; }
      return;
    }
    if (this.cur) {
      if (quiet) { this.root.style.visibility = 'hidden'; return; }
      this.root.style.visibility = '';
      if (deviceOf(0) !== this.dev) this.render(this.cur);
      this.curT += dt;
      const isDone = !!this.done[this.cur.id];
      if ((isDone && this.curT >= MIN_SHOW) || this.curT >= MAX_SHOW) this.hide();
      return;
    }
    if (quiet) return;
    if (this.gap > 0) { this.gap -= dt; return; }
    for (const h of HINTS) {
      if (this.done[h.id] || (this.shows[h.id] || 0) >= MAX_SHOWS) continue;
      if (h.after && h.after.some(id => !this.done[id] && !this.shows[id])) continue;
      if (!h.when(c)) continue;
      this.cur = h; this.curT = 0; this.shows[h.id] = (this.shows[h.id] || 0) + 1;
      this.render(h);
      this.root.style.display = ''; this.root.style.visibility = '';
      this.root.classList.remove('gw-tut-in'); void this.root.offsetWidth; this.root.classList.add('gw-tut-in');
      sfx('ui_move');
      break;
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Speech bubbles
// ---------------------------------------------------------------------------------------------
interface Bubble { root: HTMLElement; who: HTMLElement; text: HTMLElement; ent: Entity | null; x: number; y: number; z: number; t: number; live: boolean; dX: number; dY: number; h: number; w: number }
export class Speech {
  readonly layer: HTMLElement;
  private readonly pool: Bubble[] = [];
  private readonly tmp: Vec2 = { x: 0, y: 0 };

  constructor() { this.layer = el('div', 'gw-layer gw-l-speech'); }

  /** texts currently shown (agent / test introspection) */
  lines(): string[] { const out: string[] = []; for (const b of this.pool) if (b.live) out.push((b.who.textContent ? b.who.textContent + ': ' : '') + b.text.textContent); return out; }

  say(text: string, x: number, y: number, z: number, who?: string, opts?: { life?: number; ent?: Entity | null }): void {
    if (!text) return;
    const ent = (opts && opts.ent) || null;
    let b: Bubble | null = null;
    for (const q of this.pool) { if (q.live && ent && q.ent === ent) { b = q; break; } }
    if (!b) for (const q of this.pool) { if (!q.live) { b = q; break; } }
    if (!b) {
      if (this.pool.length >= 4) { b = this.pool[0]; for (const q of this.pool) if (q.t < b.t) b = q; }
      else {
        const root = el('div', 'gw-speech'); const inner = el('div', 'gw-speech-inner');
        const whoEl = el('span', 'gw-speech-who'); const textEl = el('span', 'gw-speech-text');
        inner.appendChild(whoEl); inner.appendChild(textEl); root.appendChild(inner);
        this.layer.appendChild(root);
        b = { root, who: whoEl, text: textEl, ent: null, x: 0, y: 0, z: 0, t: 0, live: false, dX: -1e9, dY: -1e9, h: 0, w: 0 };
        this.pool.push(b);
      }
    }
    b.ent = ent; b.x = x; b.y = y; b.z = z;
    b.who.textContent = who || ''; b.text.textContent = text;
    b.t = (opts && opts.life) || Math.min(7, 2.2 + text.length * 0.055);
    b.live = true; b.dX = -1e9;
    b.root.style.display = '';
    b.root.classList.remove('gw-speech-out', 'gw-speech-in'); b.h = (b.root.firstElementChild as HTMLElement).offsetHeight + 14; b.w = (b.root.firstElementChild as HTMLElement).offsetWidth + 8; b.root.classList.add('gw-speech-in');
  }

  update(dt: number, hidden: boolean): void {
    const r = G.renderer;
    for (const b of this.pool) {
      if (!b.live) continue;
      b.t -= dt;
      if (b.t <= 0 || !r || (b.ent && (b.ent.dead || b.ent.hidden))) { b.live = false; b.root.style.display = 'none'; continue; }
      if (b.t < 0.3) b.root.classList.add('gw-speech-out');
      b.root.style.visibility = hidden ? 'hidden' : '';
      if (hidden) continue;
      const e = b.ent;
      const s = r.worldToScreen(e ? e.x : b.x, e ? e.y : b.y, b.z, this.tmp);
      // keep the plate on screen
      const w = window.innerWidth, m = 150 * (parseFloat(document.documentElement.style.fontSize) || 16) / 16;
      const lo = m + speechSafe.l, hi = w - m - speechSafe.r;
      const sx = Math.round(lo < hi ? Math.max(lo, Math.min(hi, s.x)) : (lo + hi) / 2), sy0 = Math.round(Math.max(m * 1.05, speechSafe.t + b.h, s.y));
      // two barks squeezed into the same spot: the later one drops below the earlier
      let sy = sy0;
      for (const p of this.pool) { if (p === b) break; if (p.live && Math.abs(sx - p.dX) < (b.w + p.w) / 2 && sy > p.dY - p.h && sy - b.h < p.dY) sy = p.dY + b.h + 2; }
      if (sx !== b.dX || sy !== b.dY) { b.dX = sx; b.dY = sy; b.root.style.transform = 'translate(' + sx + 'px,' + sy + 'px)'; }
    }
  }
}
