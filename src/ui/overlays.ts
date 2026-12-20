// Non-modal overlays: sun/moon dial + Gloam gauge + objective, boss bar, world prompts, toasts, banners, fades, FPS.
import { G } from '../core/game';
import type { BtnName, Vec2 } from '../core/types';
import { el, icon, hasFrame, keycap, setKey, btnGlyph, sfx } from './dom';

// ---------------------------------------------------------------------------------------------
// Top-centre: dial, Gloam gauge, objective
// ---------------------------------------------------------------------------------------------
const DW = 57, DH = 22;
export class TopCentre {
  readonly root: HTMLElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly gauge: HTMLElement; private readonly gaugeFill: HTMLElement;
  private readonly phase: HTMLElement;
  private readonly obj: HTMLElement; private readonly objText: HTMLElement;
  private readonly fps: HTMLElement;
  readonly menuBtn: HTMLElement;
  private todQ = -1; private gloamQ = -1; private night = false; private phaseName = '';
  private objective = ''; private objFlip = false;
  private fpsOn = false; private fpsAcc = 0; private fpsN = 0; private fpsShown = -1;
  private visible = true;

  constructor() {
    this.root = el('div', 'gw-top');
    const plate = el('div', 'gw-dial');
    const cv = document.createElement('canvas'); cv.width = DW; cv.height = DH; cv.className = 'gw-dial-canvas';
    this.ctx = cv.getContext('2d');
    plate.appendChild(cv);
    this.phase = el('div', 'gw-dial-phase');
    plate.appendChild(this.phase);
    this.gauge = el('div', 'gw-gloam'); this.gaugeFill = el('div', 'gw-gloam-fill');
    this.gauge.appendChild(this.gaugeFill);
    plate.appendChild(this.gauge);
    this.menuBtn = el('button', 'gw-hud-menu');
    this.menuBtn.setAttribute('aria-label', 'Pause');
    this.menuBtn.appendChild(el('i')); this.menuBtn.appendChild(el('i')); this.menuBtn.appendChild(el('i'));
    this.fps = el('div', 'gw-fps'); this.fps.style.display = 'none';
    this.obj = el('div', 'gw-objective'); this.obj.style.display = 'none';
    this.obj.appendChild(el('i', 'gw-objective-mark'));
    this.objText = el('span', 'gw-objective-text');
    this.obj.appendChild(this.objText);
    this.root.appendChild(plate); this.root.appendChild(this.obj); this.root.appendChild(this.menuBtn); this.root.appendChild(this.fps);
  }

  setObjective(text: string): void {
    text = text || '';
    if (text === this.objective) return;
    this.objective = text;
    if (!text) { this.obj.style.display = 'none'; return; }
    this.objText.textContent = text;
    this.obj.style.display = '';
    this.objFlip = !this.objFlip;
    this.obj.classList.toggle('gw-objA', this.objFlip); this.obj.classList.toggle('gw-objB', !this.objFlip);
  }

  private drawDial(tod: number): void {
    const c = this.ctx; if (!c) return;
    c.clearRect(0, 0, DW, DH);
    const cx = (DW - 1) / 2, cy = DH - 4, rx = 24, ry = 15;
    const night = tod < 0.25 || tod >= 0.75;
    // arc of the sky: dotted track
    for (let i = 0; i <= 24; i++) {
      const a = Math.PI * (i / 24);
      const x = Math.round(cx - Math.cos(a) * rx), y = Math.round(cy - Math.sin(a) * ry);
      c.fillStyle = i % 6 === 0 ? (night ? '#7a5bb0' : '#9c8a80') : (night ? '#2c2152' : '#3b3c52');
      c.fillRect(x, y, 1, 1);
    }
    // horizon
    c.fillStyle = night ? '#49367d' : '#6b5a5c'; c.fillRect(2, cy + 1, DW - 4, 1);
    c.fillStyle = '#0d0b14'; c.fillRect(2, cy + 2, DW - 4, 1);
    for (let x = 4; x < DW - 4; x += 8) { c.fillStyle = night ? '#2c2152' : '#3b3c52'; c.fillRect(x, cy + 1, 2, 1); }
    // body position: day 0.25 -> 0.75 sweeps left to right; night 0.75 -> 0.25 likewise
    const t = night ? ((tod + 0.25) % 1) * 2 : (tod - 0.25) * 2;
    const a = Math.PI * Math.max(0, Math.min(1, t));
    const bx = Math.round(cx - Math.cos(a) * rx), by = Math.round(cy - Math.sin(a) * ry);
    if (!night) {
      const lowSun = Math.sin(a) < 0.45;
      c.fillStyle = '#0d0b14'; c.fillRect(bx - 3, by - 2, 7, 5); c.fillRect(bx - 2, by - 3, 5, 7);
      c.fillStyle = lowSun ? '#de6f1c' : '#f5a93b'; c.fillRect(bx - 2, by - 1, 5, 3); c.fillRect(bx - 1, by - 2, 3, 5);
      c.fillStyle = lowSun ? '#f5a93b' : '#ffe08a'; c.fillRect(bx - 1, by - 1, 2, 2);
      // rays
      c.fillStyle = lowSun ? '#a33a14' : '#de6f1c';
      c.fillRect(bx, by - 5, 1, 1); c.fillRect(bx - 5, by, 1, 1); c.fillRect(bx + 5, by, 1, 1);
      c.fillRect(bx - 4, by - 4, 1, 1); c.fillRect(bx + 4, by - 4, 1, 1);
    } else {
      c.fillStyle = '#0d0b14'; c.fillRect(bx - 3, by - 2, 7, 5); c.fillRect(bx - 2, by - 3, 5, 7);
      c.fillStyle = '#cfc0a8'; c.fillRect(bx - 2, by - 1, 5, 3); c.fillRect(bx - 1, by - 2, 3, 5);
      c.fillStyle = '#f2ead2'; c.fillRect(bx - 2, by - 1, 2, 3); c.fillRect(bx - 1, by - 2, 2, 1); c.fillRect(bx - 1, by + 2, 2, 1);
      // bite out of the crescent
      c.fillStyle = '#1a1430'; c.fillRect(bx + 1, by - 1, 2, 2); c.fillRect(bx + 2, by, 1, 2);
      // a few stars
      c.fillStyle = '#b79ae0';
      c.fillRect(8, 6, 1, 1); c.fillRect(DW - 10, 5, 1, 1); c.fillRect(20, 2, 1, 1); c.fillRect(DW - 22, 9, 1, 1);
    }
  }

  update(dt: number, show: boolean): void {
    if (show !== this.visible) { this.visible = show; this.root.classList.toggle('gw-top-off', !show); }
    // FPS meter runs regardless of the HUD being shown
    const want = !!(G.settings && G.settings.showFps);
    if (want !== this.fpsOn) { this.fpsOn = want; this.fps.style.display = want ? '' : 'none'; this.fpsAcc = 0; this.fpsN = 0; }
    if (want) {
      this.fpsAcc += dt; this.fpsN++;
      if (this.fpsAcc >= 0.5) {
        const f = Math.round(this.fpsN / this.fpsAcc);
        if (f !== this.fpsShown) { this.fpsShown = f; this.fps.textContent = f + ' fps'; }
        this.fpsAcc = 0; this.fpsN = 0;
      }
    }
    if (!show) return;
    const env = G.env;
    let tod = env ? env.tod : 0.5; tod = ((tod % 1) + 1) % 1;
    const q = Math.floor(tod * 240);
    if (q !== this.todQ) {
      this.todQ = q; this.drawDial(tod);
      const night = tod < 0.25 || tod >= 0.75;
      if (night !== this.night) { this.night = night; this.root.classList.toggle('gw-night', night); }
      const name = tod < 0.2 || tod >= 0.8 ? 'Night' : tod < 0.3 ? 'Dawn' : tod < 0.7 ? 'Day' : 'Dusk';
      if (name !== this.phaseName) { this.phaseName = name; this.phase.textContent = name; }
    }
    const g = env ? Math.max(0, Math.min(1, env.gloam)) : 0;
    const gq = Math.round(g * 100);
    if (gq !== this.gloamQ) {
      this.gaugeFill.style.transform = 'scaleX(' + gq / 100 + ')';
      if ((gq > 0) !== (this.gloamQ > 0)) this.gauge.classList.toggle('gw-gloam-on', gq > 0);
      if ((gq >= 75) !== (this.gloamQ >= 75)) this.gauge.classList.toggle('gw-gloam-high', gq >= 75);
      this.gloamQ = gq;
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Boss bar
// ---------------------------------------------------------------------------------------------
export class BossBar {
  readonly root: HTMLElement;
  private readonly nameEl: HTMLElement; private readonly subEl: HTMLElement;
  private readonly fill: HTMLElement; private readonly chip: HTMLElement; private readonly track: HTMLElement;
  private readonly pips: HTMLElement; private phase = 1; private hooked = false;
  private shown = false; private name = '\u0000'; private sub = '\u0000'; private hpQ = -1; private hitFlip = false;

  private setPhase(n: number): void {
    if (n === this.phase) return;
    this.phase = n;
    const k = this.pips.children;
    for (let i = 0; i < k.length; i++) k[i].classList.toggle('on', i < n);
    this.root.classList.toggle('gw-boss-p2', n >= 2);
  }

  constructor() {
    this.root = el('div', 'gw-boss');
    const head = el('div', 'gw-boss-head');
    this.nameEl = el('span', 'gw-boss-name'); this.subEl = el('span', 'gw-boss-sub');
    this.pips = el('span', 'gw-boss-pips');
    for (let i = 0; i < 2; i++) this.pips.appendChild(el('i', 'gw-boss-pip' + (i === 0 ? ' on' : '')));
    this.pips.setAttribute('aria-label', 'Phase');
    head.appendChild(this.nameEl); head.appendChild(this.pips); head.appendChild(this.subEl);
    this.track = el('div', 'gw-boss-track');
    this.chip = el('div', 'gw-boss-chip'); this.fill = el('div', 'gw-boss-fill');
    this.track.appendChild(this.chip); this.track.appendChild(this.fill); this.track.appendChild(el('div', 'gw-boss-ticks'));
    this.root.appendChild(head); this.root.appendChild(this.track);
  }

  set(info: { name: string; hp: number; maxHp: number; sub?: string } | null): void {
    if (!this.hooked && G.events) {
      this.hooked = true;
      const ev = G.events as unknown as { on(t: string, f: (p: { phase?: number }) => void): void };
      try { ev.on('bossPhase', (p) => this.setPhase(p && p.phase ? p.phase : 2)); ev.on('bossStart', () => this.setPhase(1)); } catch { /* optional */ }
    }
    if (!info) {
      if (this.shown) { this.shown = false; this.root.classList.remove('gw-boss-on'); this.hpQ = -1; this.setPhase(1); }
      return;
    }
    if (info.name !== this.name) { this.name = info.name; this.nameEl.textContent = info.name; }
    const sub = info.sub || '';
    if (sub !== this.sub) { this.sub = sub; this.subEl.textContent = sub; }
    const f = info.maxHp > 0 ? Math.max(0, Math.min(1, info.hp / info.maxHp)) : 0;
    const q = Math.ceil(f * 400);
    if (q !== this.hpQ) {
      const fresh = this.hpQ < 0;
      const s = 'scaleX(' + q / 400 + ')';
      if (fresh) { this.chip.style.transition = 'none'; this.chip.style.transform = s; void this.chip.offsetWidth; this.chip.style.transition = ''; }
      this.fill.style.transform = s;
      this.chip.style.transform = s;
      if (!fresh && q < this.hpQ) { this.hitFlip = !this.hitFlip; this.track.classList.toggle('gw-hitA', this.hitFlip); this.track.classList.toggle('gw-hitB', !this.hitFlip); }
      this.hpQ = q;
    }
    if (!this.shown) { this.shown = true; this.root.classList.add('gw-boss-on'); }
  }
}

// ---------------------------------------------------------------------------------------------
// World-anchored prompts
// ---------------------------------------------------------------------------------------------
interface PromptRec {
  root: HTMLElement; key: HTMLElement; ring: HTMLElement; label: HTMLElement;
  x: number; y: number; z: number; text: string; btn: BtnName; slot: number; progress: number;
  seen: number; live: boolean; shown: boolean;
  dText: string; dGlyph: string; dX: number; dY: number; dProg: number;
}
export class Prompts {
  readonly layer: HTMLElement;
  private readonly pool: PromptRec[] = [];
  private tick = 0;
  private readonly tmp: Vec2 = { x: 0, y: 0 };
  private offX = 0; private offY = 0; private rectAge = 0;

  constructor() { this.layer = el('div', 'gw-layer gw-l-prompts'); }

  private make(): PromptRec {
    const root = el('div', 'gw-prompt'); root.style.display = 'none';
    const ring = el('span', 'gw-prompt-ring');
    const key = keycap('');
    ring.appendChild(key);
    const label = el('span', 'gw-prompt-text');
    root.appendChild(ring); root.appendChild(label);
    this.layer.appendChild(root);
    const r: PromptRec = { root, key, ring, label, x: 0, y: 0, z: 0, text: '', btn: 'Interact', slot: 0, progress: -1, seen: -9, live: false, shown: false, dText: '\u0000', dGlyph: '\u0000', dX: -1e9, dY: -1e9, dProg: -2 };
    this.pool.push(r);
    return r;
  }

  /** Called (possibly several times per rendered frame) by the sim while a prompt is valid. */
  add(x: number, y: number, z: number, text: string, btn: BtnName, slot: number, progress?: number): void {
    const pool = this.pool;
    let rec: PromptRec | null = null, free: PromptRec | null = null;
    for (let i = 0; i < pool.length; i++) {
      const r = pool[i];
      if (r.live && r.slot === slot && r.btn === btn && r.text === text) { rec = r; break; }
      if (!r.live && !free) free = r;
    }
    if (!rec) {
      if (!free) { if (pool.length >= 12) return; free = this.make(); }
      rec = free; rec.live = true; rec.text = text; rec.btn = btn; rec.slot = slot;
    }
    rec.x = x; rec.y = y; rec.z = z; rec.progress = progress === undefined ? -1 : progress;
    rec.seen = this.tick;
  }

  update(suppress: boolean): void {
    this.tick++;
    const pool = this.pool, r = G.renderer;
    if (!pool.length) return;
    // the canvas normally fills the viewport; re-measure now and then in case it is letterboxed
    if (--this.rectAge <= 0) {
      this.rectAge = 30;
      const cv = document.getElementById('game');
      if (cv) { const b = cv.getBoundingClientRect(); this.offX = b.left; this.offY = b.top; }
    }
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      if (!p.live) continue;
      // refreshed during the sim steps since our last update? (two-frame grace covers frames with zero sim steps)
      if (suppress || !r || this.tick - p.seen > 2) {
        p.live = false;
        if (p.shown) { p.shown = false; p.root.style.display = 'none'; }
        continue;
      }
      const s = r.worldToScreen(p.x, p.y, p.z, this.tmp);
      const sx = Math.round(s.x + this.offX), sy = Math.round(s.y + this.offY);
      if (sx !== p.dX || sy !== p.dY) { p.dX = sx; p.dY = sy; p.root.style.transform = 'translate(' + sx + 'px,' + sy + 'px)'; }
      if (p.text !== p.dText) { p.dText = p.text; p.label.textContent = p.text; }
      const g = btnGlyph(p.btn, p.slot);
      if (g !== p.dGlyph) { p.dGlyph = g; setKey(p.key, g); }
      const pq = p.progress < 0 ? -1 : Math.round(Math.min(1, p.progress) * 40);
      if (pq !== p.dProg) {
        if ((pq >= 0) !== (p.dProg >= 0)) p.root.classList.toggle('gw-prompt-hold', pq >= 0);
        p.dProg = pq;
        if (pq >= 0) p.ring.style.setProperty('--p', String(pq / 40));
      }
      if (!p.shown) { p.shown = true; p.root.style.display = ''; }
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Toasts
// ---------------------------------------------------------------------------------------------
type ToastKind = 'info' | 'good' | 'bad' | 'lore';
let MAX_TOASTS = 3;
/** Phone layouts have room for two toasts in their zone; everything else shows three. */
export function setMaxToasts(n: number): void { MAX_TOASTS = n < 1 ? 1 : n; }
interface ToastRec { root: HTMLElement; countEl: HTMLElement; text: string; kind: ToastKind; t: number; n: number; leaving: boolean }
export class Toasts {
  readonly layer: HTMLElement;
  private readonly items: ToastRec[] = [];

  constructor() { this.layer = el('div', 'gw-toasts'); }

  private readonly queue: { text: string; opts?: { icon?: string; kind?: ToastKind; ms?: number } }[] = [];

  /** texts on screen (agent / test introspection) */
  texts(): string[] { const out: string[] = []; for (const it of this.items) if (!it.leaving) out.push(it.text); return out; }

  add(text: string, opts?: { icon?: string; kind?: ToastKind; ms?: number }): void {
    if (!text) return;
    const kind: ToastKind = (opts && opts.kind) || 'info';
    // reading time scales with length: short loot lines go quickly, narration lingers
    const life = Math.max(1.4, Math.min(8, ((opts && opts.ms) || (kind === 'lore' ? 2600 + text.length * 45 : 2200 + text.length * 30)) / 1000));
    for (const it of this.items) {
      if (!it.leaving && it.text === text && it.kind === kind) {
        if (kind === 'lore') { it.t = Math.max(it.t, 1.5); return; }   // narration never counts up
        it.n++; it.t = life; it.countEl.textContent = '\u00d7' + it.n;
        it.root.classList.remove('gw-toast-again'); void it.root.offsetWidth; it.root.classList.add('gw-toast-again');
        return;
      }
    }
    for (const q of this.queue) if (q.text === text) return;
    let live = 0; for (const it of this.items) if (!it.leaving) live++;
    if (live >= MAX_TOASTS) {
      // full: wait in line (bounded); the oldest on screen is hurried along
      if (this.queue.length < 8) this.queue.push({ text, opts });
      for (const it of this.items) if (!it.leaving) { if (it.t > 0.9) it.t = 0.9; break; }
      return;
    }
    const root = el('div', 'gw-toast gw-toast-' + kind);
    if (opts && opts.icon && hasFrame(opts.icon)) root.appendChild(icon(opts.icon, 2));
    else root.appendChild(el('i', 'gw-toast-mark'));
    root.appendChild(el('span', 'gw-toast-text', text));
    const countEl = el('span', 'gw-toast-count');
    root.appendChild(countEl);
    this.layer.appendChild(root);
    this.items.push({ root, countEl, text, kind, t: life, n: 1, leaving: false });
  }

  update(dt: number): void {
    const items = this.items;
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      it.t -= dt;
      if (!it.leaving && it.t <= 0) { it.leaving = true; it.t = 0.3; it.root.classList.add('gw-toast-out'); }
      else if (it.leaving && it.t <= 0) { it.root.remove(); items.splice(i, 1); }
    }
    if (this.queue.length) {
      let live = 0; for (const it of items) if (!it.leaving) live++;
      if (live < MAX_TOASTS) { const q = this.queue.shift()!; this.add(q.text, q.opts); }
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Banner
// ---------------------------------------------------------------------------------------------
type BannerKind = 'area' | 'boss' | 'kindle' | 'death' | 'victory';
export class Banner {
  readonly root: HTMLElement;
  private readonly titleEl: HTMLElement; private readonly subEl: HTMLElement;
  private t = 0; private phase: 0 | 1 | 2 = 0; private kind = '';

  constructor() {
    this.root = el('div', 'gw-banner');
    const inner = el('div', 'gw-banner-inner');
    this.titleEl = el('div', 'gw-banner-title');
    inner.appendChild(this.titleEl);
    inner.appendChild(el('div', 'gw-banner-rule'));
    this.subEl = el('div', 'gw-banner-sub');
    inner.appendChild(this.subEl);
    inner.appendChild(el('div', 'gw-banner-sweep'));
    this.root.appendChild(inner);
  }

  show(title: string, sub?: string, opts?: { ms?: number; kind?: BannerKind }): void {
    const kind: BannerKind = (opts && opts.kind) || 'area';
    if (!title && kind === 'death') title = 'GUTTERED';
    const defMs = kind === 'death' ? 4200 : kind === 'kindle' || kind === 'victory' ? 3800 : kind === 'boss' ? 3400 : 3000;
    this.titleEl.textContent = title;
    this.titleEl.dataset.text = title;
    this.subEl.textContent = sub || '';
    this.subEl.style.display = sub ? '' : 'none';
    const r = this.root;
    if (this.kind) r.classList.remove('gw-banner-' + this.kind);
    this.kind = kind;
    r.classList.remove('gw-banner-on', 'gw-banner-out');
    void r.offsetWidth;   // restart the entrance animation
    r.classList.add('gw-banner-' + kind, 'gw-banner-on');
    r.classList.toggle('gw-banner-long', title.length > 16);
    this.t = ((opts && opts.ms) || defMs) / 1000;
    this.phase = 1;
  }

  update(dt: number): void {
    if (!this.phase) return;
    this.t -= dt;
    if (this.phase === 1 && this.t <= 0) { this.phase = 2; this.t = 0.7; this.root.classList.add('gw-banner-out'); }
    else if (this.phase === 2 && this.t <= 0) { this.phase = 0; this.root.classList.remove('gw-banner-on', 'gw-banner-out'); }
  }
}

// ---------------------------------------------------------------------------------------------
// Fade
// ---------------------------------------------------------------------------------------------
interface FadeJob { action: () => void | Promise<void>; half: number; resolve: () => void }
export class Fader {
  readonly root: HTMLElement;
  private readonly queue: FadeJob[] = [];
  private job: FadeJob | null = null;
  private phase: 0 | 1 | 2 | 3 = 0;   // 0 idle, 1 darkening, 2 acting, 3 clearing
  private t = 0;

  constructor() { this.root = el('div', 'gw-fade'); }

  get busy(): boolean { return this.phase !== 0; }

  run(action: () => void | Promise<void>, ms = 420): Promise<void> {
    return new Promise<void>((resolve) => {
      this.queue.push({ action, half: Math.max(0.05, ms / 1000), resolve });
    });
  }

  private setAlpha(a: number, dur: number): void {
    this.root.style.transitionDuration = dur + 's';
    this.root.style.opacity = String(a);
  }

  update(dt: number): void {
    if (this.phase === 0) {
      const j = this.queue.shift();
      if (!j) return;
      this.job = j; this.phase = 1; this.t = j.half;
      this.root.classList.add('gw-fade-on');
      void this.root.offsetWidth;
      this.setAlpha(1, j.half);
      return;
    }
    const j = this.job; if (!j) { this.phase = 0; return; }
    if (this.phase === 1) {
      this.t -= dt;
      if (this.t > -0.04) return;
      this.phase = 2;
      let res: void | Promise<void>;
      try { res = j.action(); } catch (e) { console.error('[gloamwick] fade action failed', e); res = undefined; }
      const done = () => { if (this.job === j && this.phase === 2) { this.phase = 3; this.t = j.half; this.setAlpha(0, j.half); } };
      if (res && typeof (res as Promise<void>).then === 'function') (res as Promise<void>).then(done, (e) => { console.error('[gloamwick] fade action failed', e); done(); });
      else done();
      return;
    }
    if (this.phase === 3) {
      this.t -= dt;
      if (this.t > 0) return;
      this.phase = 0; this.job = null;
      if (!this.queue.length) this.root.classList.remove('gw-fade-on');
      j.resolve();
    }
  }
}

export function uiSound(id: string): void { sfx(id); }
