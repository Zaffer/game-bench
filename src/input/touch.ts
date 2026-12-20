// Touch controls: floating left stick + right-thumb button cluster.
// The overlay is purely visual (pointer-events: none); hit-testing is done by hand against cached geometry from
// window-level pointer events. That keeps DOM menus/HUD buttons underneath fully tappable and gives fat-finger
// friendly targets (nearest button within a slop margin wins).
import { G } from '../core/game';
import { Btn, type UiAction } from '../core/types';
import { drawDisc, drawPill, drawStickBase, type IconName } from './touch-art';

const CSS = `
.gw-touch{position:absolute;inset:0;z-index:40;pointer-events:none;overflow:hidden;opacity:0;visibility:hidden;
  transition:opacity .16s linear,visibility 0s linear .16s;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:none}
.gw-touch.gw-show{opacity:1;visibility:visible;transition:opacity .1s linear}
.gw-touch canvas,.gw-touch .gw-lbl,.gw-touch .gw-nub{position:absolute;left:0;top:0;pointer-events:none;image-rendering:pixelated}
.gw-tb{opacity:.8;transition:transform .1s ease-out,filter .14s linear,opacity .14s linear;will-change:transform}
.gw-tb.gw-mini{opacity:.72}
.gw-tb.on{opacity:1;transform:scale(.88);filter:brightness(1.6) saturate(1.25) drop-shadow(0 0 6px rgba(255,224,138,.7));transition:none}
.gw-pill{opacity:.62}
.gw-pill.lit{opacity:.96}
.gw-lbl{display:flex;align-items:center;justify-content:center;overflow:hidden;white-space:nowrap;text-transform:uppercase;
  font-family:'Silkscreen','Pixelify Sans',ui-monospace,Menlo,Consolas,monospace;font-weight:700;line-height:1;color:#8088a0;
  text-shadow:1px 1px 0 #0d0b14;opacity:.75;transition:transform .1s ease-out}
.gw-lbl.lit{color:#ffe08a;opacity:1}
.gw-lbl.on{transform:scale(.9);transition:none}
.gw-stick{opacity:.3;transition:opacity .18s linear}
.gw-thumb{opacity:.34;transition:opacity .18s linear}
.gw-stick.on{opacity:.85;transition:none}
.gw-thumb.on{opacity:.95;transition:none;filter:brightness(1.2)}
.gw-nub{background:#ffe08a;box-shadow:0 0 0 1px #0d0b14;opacity:0}
.gw-nub.on{opacity:.95}
.gw-probe{position:absolute;visibility:hidden;pointer-events:none;width:0;height:0;
  padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)}
html.gw-touching,html.gw-touching body{touch-action:none;overscroll-behavior:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}
`;

const ANCHOR_BR = 0, ANCHOR_TR = 1;
interface TBtn {
  id: string; mask: number; ui: UiAction | '';
  /** layout spec at scale 1: centre offset from the anchored safe-area corner, radius (discs) or half-size (pill) */
  ax: number; ay: number; anchor: number; r: number; pw: number; ph: number;
  icon: IconName; accent: boolean; mini: boolean;
  el: HTMLCanvasElement; lbl: HTMLElement | null;
  /** resolved geometry in overlay CSS px */
  cx: number; cy: number; rr: number; hw: number; hh: number; artN: number;
  ptr: number;
}

export interface TouchHooks { activity(): void; ui(a: UiAction): void }

function disc(id: string, mask: number, icon: IconName, ax: number, ay: number, r: number, opt?: { accent?: boolean; mini?: boolean; anchor?: number; ui?: UiAction }): Omit<TBtn, 'el' | 'lbl'> {
  return { id, mask, ui: opt?.ui ?? '', ax, ay, anchor: opt?.anchor ?? ANCHOR_BR, r, pw: 0, ph: 0, icon, accent: !!opt?.accent, mini: !!opt?.mini,
    cx: 0, cy: 0, rr: 0, hw: 0, hh: 0, artN: 0, ptr: -1 };
}

/** Thumb-arc layout, scale 1, CSS px from the bottom-right (or top-right) safe-area corner. */
const SPECS: Omit<TBtn, 'el' | 'lbl'>[] = [
  disc('attack', Btn.Attack, 'sword', 86, 84, 44, { accent: true }),
  disc('dodge', Btn.Dodge, 'dash', 190, 66, 33),
  disc('heavy', Btn.Heavy, 'burst', 168, 148, 31),
  disc('block', Btn.Block, 'shield', 102, 191, 31),
  disc('art1', Btn.Art1, 'art1', 263, 121, 24),
  disc('art2', Btn.Art2, 'art2', 225, 200, 24),
  disc('art3', Btn.Art3, 'art3', 184, 250, 24),
  disc('flask', Btn.Flask, 'flask', 271, 44, 25),
  disc('lamp', Btn.Lantern, 'lamp', 328, 42, 24, { mini: true }),
  disc('item', Btn.Item, 'pouch', 37, 171, 25),
  disc('next', Btn.ItemNext, 'next', 28, 232, 24, { mini: true }),
  { ...disc('interact', Btn.Interact, 'none', 106, 258, 0), pw: 48, ph: 24 },
  disc('pause', Btn.Pause, 'pause', 34, 32, 24, { mini: true, anchor: ANCHOR_TR, ui: 'menu' }),
  disc('journal', Btn.Journal, 'book', 90, 32, 24, { mini: true, anchor: ANCHOR_TR, ui: 'journal' }),
  disc('pip', Btn.PetCmd, 'moth', 146, 32, 24, { mini: true, anchor: ANCHOR_TR }),
];

const STICK_R = 56, STICK_DEAD = 0.15, AIM_START = 14, AIM_STOP = 8, HIT_SLOP = 12, LEFT_ZONE = 0.45;

export class TouchPad {
  // device state read by the input service (edges accumulate in the pointer handlers)
  held = 0; pressed = 0; released = 0; suppress = 0;
  moveX = 0; moveY = 0; aimX = 0; aimY = 0; aiming = false;
  /** last free (non-control) touch in client px */
  freeX = 0; freeY = 0; freeDown = false; freeSeen = false;
  /** overlay enabled: first touch seen or setTouchVisible(true) */
  enabled = false;

  private root: HTMLElement; private layer: HTMLDivElement; private probe: HTMLDivElement;
  private btns: TBtn[] = []; private attack!: TBtn; private pill!: TBtn;
  private base: HTMLCanvasElement; private thumb: HTMLCanvasElement; private nub: HTMLDivElement;
  private hooks: TouchHooks;
  private shown = false; private laidOut = false; private layoutDirty = true;
  private W = 0; private H = 0; private left = 0; private top = 0; private scale = 1; private artPx = 3; private lastTouchScale = -1; private lastRScale = -1;
  // stick
  private stickPtr = -1; private sox = 0; private soy = 0; private stx = 0; private sty = 0; private stickDirty = true; private stickR = STICK_R;
  private restX = 0; private restY = 0; private baseSize = 0; private thumbSize = 0;
  // attack drag-aim
  private aox = 0; private aoy = 0; private nubX = 0; private nubY = 0; private nubDirty = false; private nubSize = 6;
  private freePtr = -1;
  private promptLabel = ''; private promptLit = false; private pillDrawnLit = -1;

  constructor(root: HTMLElement, hooks: TouchHooks) {
    this.root = root; this.hooks = hooks;
    if (!document.getElementById('gw-touch-css')) {
      const st = document.createElement('style'); st.id = 'gw-touch-css'; st.textContent = CSS; document.head.appendChild(st);
    }
    const layer = this.layer = document.createElement('div'); layer.className = 'gw-touch'; layer.setAttribute('aria-hidden', 'true');
    this.probe = document.createElement('div'); this.probe.className = 'gw-probe'; layer.appendChild(this.probe);
    this.base = document.createElement('canvas'); this.base.className = 'gw-stick'; layer.appendChild(this.base);
    this.thumb = document.createElement('canvas'); this.thumb.className = 'gw-thumb'; layer.appendChild(this.thumb);
    for (const s of SPECS) {
      const el = document.createElement('canvas'); el.className = 'gw-tb' + (s.mini ? ' gw-mini' : '') + (s.pw ? ' gw-pill' : ''); el.dataset.btn = s.id;
      layer.appendChild(el);
      let lbl: HTMLElement | null = null;
      if (s.pw) { lbl = document.createElement('div'); lbl.className = 'gw-lbl'; lbl.textContent = 'Use'; layer.appendChild(lbl); }
      const b: TBtn = { ...s, el, lbl }; this.btns.push(b);
      if (s.id === 'attack') this.attack = b;
      if (s.id === 'interact') this.pill = b;
    }
    this.nub = document.createElement('div'); this.nub.className = 'gw-nub'; layer.appendChild(this.nub);
    root.appendChild(layer);
    const relayout = () => { this.layoutDirty = true; };
    window.addEventListener('resize', relayout); window.addEventListener('orientationchange', relayout);
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(relayout).observe(root);
  }

  /** true if `t` is part of the overlay (never is in practice: the overlay is pointer-transparent) */
  contains(t: Node): boolean { return this.layer.contains(t); }

  // ------------------------------------------------------------------ layout
  private layout(): void {
    this.layoutDirty = false; this.laidOut = true;
    if (!this.layer.isConnected) this.root.appendChild(this.layer);
    const rc = this.layer.getBoundingClientRect();
    this.left = rc.left; this.top = rc.top; this.W = rc.width || window.innerWidth; this.H = rc.height || window.innerHeight;
    const cs = getComputedStyle(this.probe);
    const iT = parseFloat(cs.paddingTop) || 0, iR = parseFloat(cs.paddingRight) || 0, iB = parseFloat(cs.paddingBottom) || 0, iL = parseFloat(cs.paddingLeft) || 0;
    const ts = G.settings ? G.settings.touchScale || 1 : 1; this.lastTouchScale = ts;
    const minDim = Math.min(this.W, this.H);
    const auto = Math.max(0.82, Math.min(1.3, minDim / 390));
    // never let the cluster outgrow a short screen (pill top must stay below the top-right minis)
    const fit = Math.max(0.6, (this.H - iT - iB - 62) / 284);
    const s = this.scale = Math.min(ts * auto, Math.max(fit, 0.6));
    // art pixel = an integer multiple of the game's own pixel so the overlay never looks "mixel-y"
    const dpr = window.devicePixelRatio || 1;
    const rs = G.renderer && G.renderer.scale > 0 ? G.renderer.scale : 0; this.lastRScale = rs;
    const gamePx = rs ? rs / dpr : Math.max(1, Math.round(1.5 * dpr)) / dpr;
    const k = Math.max(1, Math.round((2.7 * Math.min(1.25, Math.max(1, s))) / gamePx));
    const ap = this.artPx = gamePx * k;

    for (let i = 0; i < this.btns.length; i++) {
      const b = this.btns[i];
      b.cx = this.W - iR - b.ax * s;
      b.cy = b.anchor === ANCHOR_BR ? this.H - iB - b.ay * s : iT + b.ay * s;
      if (b.pw) {
        const w = Math.max(14, Math.round((b.pw * 2 * s) / ap)), h = Math.max(7, Math.round((b.ph * 2 * s) / ap));
        b.hw = (w * ap) / 2; b.hh = (h * ap) / 2; b.rr = 0;
        this.place(b.el, b.cx - b.hw, b.cy - b.hh, w * ap, h * ap);
        if (b.artN !== w * 1000 + h) { b.artN = w * 1000 + h; this.pillDrawnLit = -1; }
        if (b.lbl) {
          this.place(b.lbl, b.cx - b.hw, b.cy - b.hh, w * ap, h * ap);
          const fp = Math.max(1, Math.round(1.5 * s * dpr));   // device px per font pixel (8 px pixel font)
          b.lbl.style.fontSize = (8 * fp) / dpr + 'px';
        }
      } else {
        const n = Math.max(9, Math.round((b.r * 2 * s) / ap));
        b.rr = (n * ap) / 2; b.hw = b.hh = b.rr;
        this.place(b.el, b.cx - b.rr, b.cy - b.rr, n * ap, n * ap);
        if (b.artN !== n) { b.artN = n; drawDisc(b.el, n, { icon: b.icon, accent: b.accent, fill: b.mini ? 0.5 : 0.62 }); }
      }
    }
    this.drawPillFace();
    // stick
    this.stickR = STICK_R * s;
    const bn = Math.max(15, Math.round((this.stickR * 2 + 14 * s) / ap)), tn = Math.max(9, Math.round((50 * s) / ap));
    if (this.base.width !== bn) drawStickBase(this.base, bn);
    if (this.thumb.width !== tn) drawDisc(this.thumb, tn, { accent: true, fill: 0.7 });
    this.baseSize = bn * ap; this.thumbSize = tn * ap;
    this.base.style.width = this.base.style.height = this.baseSize + 'px';
    this.thumb.style.width = this.thumb.style.height = this.thumbSize + 'px';
    this.restX = iL + 112 * s; this.restY = this.H - iB - 104 * s;
    this.nubSize = Math.max(2, Math.round(2 * ap)); this.nub.style.width = this.nub.style.height = this.nubSize + 'px';
    this.stickDirty = true; this.nubDirty = true;
  }
  private place(el: HTMLElement, x: number, y: number, w: number, h: number): void {
    const st = el.style; st.left = x + 'px'; st.top = y + 'px'; st.width = w + 'px'; st.height = h + 'px';
  }
  private drawPillFace(): void {
    const lit = this.promptLit ? 1 : 0;
    if (this.pillDrawnLit === lit) return;
    this.pillDrawnLit = lit;
    drawPill(this.pill.el, Math.floor(this.pill.artN / 1000), this.pill.artN % 1000, !!lit);
    this.pill.el.classList.toggle('lit', !!lit);
    if (this.pill.lbl) this.pill.lbl.classList.toggle('lit', !!lit);
  }

  // ------------------------------------------------------------------ per-frame upkeep (DOM writes only when dirty)
  update(show: boolean): void {
    if (show !== this.shown) {
      this.shown = show; this.layer.classList.toggle('gw-show', show);
      if (show) { this.layoutDirty = true; document.documentElement.classList.add('gw-touching'); }
    }
    if (!show) return;
    const ts = G.settings ? G.settings.touchScale || 1 : 1;
    const rs = G.renderer && G.renderer.scale > 0 ? G.renderer.scale : 0;
    if (this.layoutDirty || ts !== this.lastTouchScale || rs !== this.lastRScale || !this.layer.isConnected) this.layout();
    if (this.stickDirty) {
      this.stickDirty = false;
      const on = this.stickPtr !== -1;
      const bx = on ? this.sox : this.restX, by = on ? this.soy : this.restY;
      const tx = on ? this.stx : this.restX, ty = on ? this.sty : this.restY;
      this.base.style.transform = 'translate3d(' + (bx - this.baseSize / 2) + 'px,' + (by - this.baseSize / 2) + 'px,0)';
      this.thumb.style.transform = 'translate3d(' + (tx - this.thumbSize / 2) + 'px,' + (ty - this.thumbSize / 2) + 'px,0)';
      this.base.classList.toggle('on', on); this.thumb.classList.toggle('on', on);
    }
    if (this.nubDirty) {
      this.nubDirty = false;
      const a = this.attack;
      this.nub.classList.toggle('on', this.aiming);
      this.nub.style.transform = 'translate3d(' + (a.cx + this.nubX - this.nubSize / 2) + 'px,' + (a.cy + this.nubY - this.nubSize / 2) + 'px,0)';
    }
  }

  /** Contextual Interact pill: a label lights it up; null/'' dims it back to the default. */
  setPrompt(label: string | null): void {
    const l = label || '';
    if (l === this.promptLabel) return;
    this.promptLabel = l; this.promptLit = l !== '';
    if (this.pill.lbl) this.pill.lbl.textContent = l ? (l.length > 9 ? l.slice(0, 9) : l) : 'Use';
    if (this.laidOut) this.drawPillFace();
  }

  // ------------------------------------------------------------------ pointers
  /** Returns true if the touch was taken by a control (or the free pointer). */
  down(e: PointerEvent): boolean {
    if (!this.laidOut || this.layoutDirty) this.layout();
    const x = e.clientX - this.left, y = e.clientY - this.top, id = e.pointerId;
    const slop = HIT_SLOP * this.scale;
    let best: TBtn | null = null, bestD = slop;
    for (let i = 0; i < this.btns.length; i++) {
      const b = this.btns[i];
      let d: number;
      if (b.rr > 0) d = Math.hypot(x - b.cx, y - b.cy) - b.rr;
      else { const qx = Math.abs(x - b.cx) - b.hw, qy = Math.abs(y - b.cy) - b.hh; d = qx > 0 || qy > 0 ? Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) : Math.max(qx, qy); }
      if (d < bestD) { bestD = d; best = b; }
    }
    this.hooks.activity();
    if (best) {
      if (best.ptr === -1) {
        best.ptr = id; this.held |= best.mask; this.pressed |= best.mask;
        best.el.classList.add('on'); if (best.lbl) best.lbl.classList.add('on');
        if (best.ui) this.hooks.ui(best.ui);
        if (best === this.attack) { this.aox = x; this.aoy = y; this.nubX = this.nubY = 0; }
      }
      return true;
    }
    if (x < this.W * LEFT_ZONE && this.stickPtr === -1) {
      this.stickPtr = id; this.sox = this.stx = x; this.soy = this.sty = y; this.moveX = this.moveY = 0; this.stickDirty = true;
      return true;
    }
    if (this.freePtr === -1) { this.freePtr = id; this.freeDown = true; this.freeSeen = true; this.freeX = e.clientX; this.freeY = e.clientY; }
    return true;
  }

  move(e: PointerEvent): void {
    const id = e.pointerId;
    if (id === this.stickPtr) {
      const x = e.clientX - this.left, y = e.clientY - this.top, R = this.stickR;
      let dx = x - this.sox, dy = y - this.soy, m = Math.hypot(dx, dy);
      if (m > R) {            // base trails the thumb so the stick never "runs out"
        const k = (m - R) / m; this.sox += dx * k; this.soy += dy * k; dx = x - this.sox; dy = y - this.soy; m = R;
      }
      this.stx = x; this.sty = y;
      const n = m / R;
      if (n <= STICK_DEAD) { this.moveX = 0; this.moveY = 0; }
      else { const g = Math.min(1, (n - STICK_DEAD) / (0.92 - STICK_DEAD)) / m; this.moveX = dx * g; this.moveY = dy * g; }
      this.stickDirty = true;
    } else if (id === this.attack.ptr) {
      const dx = e.clientX - this.left - this.aox, dy = e.clientY - this.top - this.aoy, m = Math.hypot(dx, dy), s = this.scale;
      if (m > (this.aiming ? AIM_STOP : AIM_START) * s) {
        this.aiming = true; this.aimX = dx / m; this.aimY = dy / m;
        const lim = Math.min(m, this.attack.rr * 0.72); this.nubX = this.aimX * lim; this.nubY = this.aimY * lim;
      } else { this.aiming = false; this.aimX = this.aimY = 0; this.nubX = this.nubY = 0; }
      this.nubDirty = true;
    } else if (id === this.freePtr) { this.freeX = e.clientX; this.freeY = e.clientY; }
  }

  up(e: PointerEvent): void { this.lift(e.pointerId); }

  private lift(id: number): void {
    if (id === this.stickPtr) { this.stickPtr = -1; this.moveX = this.moveY = 0; this.stickDirty = true; return; }
    if (id === this.freePtr) { this.freePtr = -1; this.freeDown = false; return; }
    for (let i = 0; i < this.btns.length; i++) {
      const b = this.btns[i];
      if (b.ptr !== id) continue;
      b.ptr = -1; this.held &= ~b.mask;
      if (this.suppress & b.mask) this.suppress &= ~b.mask; else this.released |= b.mask;
      b.el.classList.remove('on'); if (b.lbl) b.lbl.classList.remove('on');
      if (b === this.attack) { this.aiming = false; this.aimX = this.aimY = 0; this.nubX = this.nubY = 0; this.nubDirty = true; }
      return;
    }
  }

  /** Release every control (blur, tab hidden, overlay switched off). */
  cancelAll(): void {
    if (this.stickPtr !== -1) this.lift(this.stickPtr);
    if (this.freePtr !== -1) this.lift(this.freePtr);
    for (let i = 0; i < this.btns.length; i++) if (this.btns[i].ptr !== -1) this.lift(this.btns[i].ptr);
  }
  anyDown(): boolean { return this.held !== 0 || this.stickPtr !== -1; }
}
