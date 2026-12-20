// Focus navigation shared by every screen: one helper for keyboard, gamepad, mouse hover/click and touch tap.
import type { UiAction } from '../core/types';
import { sfx } from './dom';

export interface NavHandlers {
  /** confirm / click / tap */
  onPick?: () => void;
  /** left / right while focused (sliders, selects, steppers). Return false to let the nav move focus instead. */
  onAdjust?: (dir: -1 | 1) => boolean | void;
  onFocus?: () => void;
  /** 'alt' / 'alt2' ui actions while focused (e.g. drop, sort) */
  onAlt?: () => void;
  onAlt2?: () => void;
  /** focusable but not pickable: picking plays ui_error */
  disabled?: boolean;
  /** entries that share a group number sit on one visual row; left/right moves between them */
  group?: number;
  /** one-line description shown by a bound panel/detail pane while focused */
  desc?: string;
  /** sfx on pick ('ui_ok' default, '' for none) */
  sound?: string;
}
export interface NavEntry extends NavHandlers { el: HTMLElement }
export interface NavOpts {
  /** >1 = grid of that many columns (row-major). Default 1 = vertical list. */
  cols?: number;
  /** wrap at the ends (default true) */
  wrap?: boolean;
  /** key under which the focused index is remembered between opens (usually the screen id) */
  memory?: string;
  /** 'cancel' handler; return false to let the screen stack handle it (closes the screen) */
  onCancel?: () => boolean | void;
  /** called whenever focus lands on an entry */
  onFocus?: (entry: NavEntry, index: number) => void;
}

const memory = new Map<string, number>();
let lastPointerPick = -1e9;
/** True just after a mouse/touch pick, so a 'confirm' ui action synthesised from the same click is not applied twice. */
export function pointerPickedRecently(): boolean { return performance.now() - lastPointerPick < 140; }
export function notePointerPick(): void { lastPointerPick = performance.now(); }
export function forgetNavMemory(key?: string): void { if (key) memory.delete(key); else memory.clear(); }

export class Nav {
  readonly items: NavEntry[] = [];
  index = -1;
  cols: number;
  wrap: boolean;
  readonly opts: NavOpts;

  constructor(opts: NavOpts = {}) {
    this.opts = opts;
    this.cols = opts.cols && opts.cols > 1 ? opts.cols | 0 : 1;
    this.wrap = opts.wrap !== false;
  }

  get current(): NavEntry | null { return this.index >= 0 && this.index < this.items.length ? this.items[this.index] : null; }
  get count(): number { return this.items.length; }

  /** Make `el` focusable. Hover focuses, click/tap focuses then picks. */
  add(el: HTMLElement, h: NavHandlers = {}): NavEntry {
    const entry = h as NavEntry;
    entry.el = el;
    el.classList.add('gw-nav');
    if (entry.disabled) el.classList.add('gw-disabled');
    this.items.push(entry);
    el.addEventListener('pointermove', () => {
      const i = this.items.indexOf(entry);
      if (i >= 0 && i !== this.index) this.focus(i, false, false);
    });
    el.addEventListener('click', (ev) => {
      const i = this.items.indexOf(entry);
      if (i < 0) return;
      ev.stopPropagation();
      notePointerPick();
      if (i !== this.index) this.focus(i, true, false);
      this.pick();
    });
    return entry;
  }

  remove(entry: NavEntry): void {
    const i = this.items.indexOf(entry);
    if (i < 0) return;
    entry.el.classList.remove('gw-focus');
    this.items.splice(i, 1);
    if (this.index >= this.items.length) this.index = this.items.length - 1;
    if (this.index >= 0) this.items[this.index].el.classList.add('gw-focus');
  }

  clear(): void {
    const cur = this.current; if (cur) cur.el.classList.remove('gw-focus');
    this.items.length = 0; this.index = -1;
  }

  setDisabled(entry: NavEntry, disabled: boolean): void {
    entry.disabled = disabled;
    entry.el.classList.toggle('gw-disabled', disabled);
  }

  /** Focus the remembered entry (or the first). Call once after building. */
  ready(preferred?: number): void {
    if (!this.items.length) return;
    let i = preferred !== undefined ? preferred : -1;
    if (i < 0 && this.opts.memory !== undefined) { const m = memory.get(this.opts.memory); if (m !== undefined) i = m; }
    if (i < 0 || i >= this.items.length) i = 0;
    this.index = -1;
    this.focus(i, true, true);
  }

  focus(i: number, silent = false, scroll = true): void {
    if (i < 0 || i >= this.items.length) return;
    const prev = this.current;
    const changed = i !== this.index;
    if (prev && changed) prev.el.classList.remove('gw-focus');
    this.index = i;
    const e = this.items[i];
    e.el.classList.add('gw-focus');
    if (this.opts.memory !== undefined) memory.set(this.opts.memory, i);
    if (changed && !silent) sfx('ui_move');
    if (scroll && typeof e.el.scrollIntoView === 'function') { try { e.el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch { /* old engines */ } }
    if (e.onFocus) e.onFocus();
    if (this.opts.onFocus) this.opts.onFocus(e, i);
  }

  focusEntry(entry: NavEntry, silent = true): void { const i = this.items.indexOf(entry); if (i >= 0) this.focus(i, silent); }

  pick(): boolean {
    const e = this.current; if (!e) return false;
    if (e.disabled) { sfx('ui_error'); e.el.classList.remove('gw-nudge'); void e.el.offsetWidth; e.el.classList.add('gw-nudge'); return true; }
    if (!e.onPick) return false;
    if (e.sound !== '') sfx(e.sound || 'ui_ok');
    e.onPick();
    return true;
  }

  /** Route a ui action. Returns true if consumed. */
  handle(a: UiAction): boolean {
    const n = this.items.length;
    if (a === 'cancel') return !!this.opts.onCancel && this.opts.onCancel() !== false;
    if (!n) return false;
    if (this.index < 0) { this.focus(0, true); return a === 'up' || a === 'down' || a === 'left' || a === 'right'; }
    const cur = this.items[this.index];
    switch (a) {
      case 'confirm': return this.pick();
      case 'alt': if (cur.onAlt) { cur.onAlt(); return true; } return false;
      case 'alt2': if (cur.onAlt2) { cur.onAlt2(); return true; } return false;
      case 'up': case 'down': {
        const d = a === 'down' ? 1 : -1;
        return this.cols > 1 ? this.moveGridV(d) : this.moveListV(d);
      }
      case 'left': case 'right': {
        const d: -1 | 1 = a === 'right' ? 1 : -1;
        if (cur.onAdjust && cur.onAdjust(d) !== false) return true;
        if (this.cols > 1) return this.moveGridH(d);
        if (cur.group !== undefined) return this.moveGroupH(d);
        return false;
      }
    }
    return false;
  }

  private rowStart(i: number): number {
    const g = this.items[i].group; if (g === undefined) return i;
    while (i > 0 && this.items[i - 1].group === g) i--;
    return i;
  }
  private rowEnd(i: number): number {
    const g = this.items[i].group; if (g === undefined) return i;
    const n = this.items.length;
    while (i < n - 1 && this.items[i + 1].group === g) i++;
    return i;
  }
  private moveListV(d: number): boolean {
    const n = this.items.length;
    const s = this.rowStart(this.index), e = this.rowEnd(this.index), col = this.index - s;
    let t = d > 0 ? e + 1 : s - 1;
    if (t < 0 || t >= n) {
      if (!this.wrap || (s === 0 && e === n - 1)) return true;
      t = d > 0 ? 0 : n - 1;
    }
    const ts = this.rowStart(t), te = this.rowEnd(t);
    this.focus(Math.min(ts + col, te));
    return true;
  }
  private moveGroupH(d: number): boolean {
    const s = this.rowStart(this.index), e = this.rowEnd(this.index);
    if (s === e) return false;
    let t = this.index + d;
    if (t < s) t = this.wrap ? e : s;
    if (t > e) t = this.wrap ? s : e;
    this.focus(t);
    return true;
  }
  private moveGridV(d: number): boolean {
    const n = this.items.length, c = this.cols;
    let t = this.index + d * c;
    if (t < 0 || t >= n) {
      if (!this.wrap) return true;
      const col = this.index % c;
      if (d > 0) t = col;
      else { const lastRow = Math.floor((n - 1) / c); t = lastRow * c + col; if (t >= n) t -= c; if (t < 0) t = n - 1; }
    }
    if (t !== this.index) this.focus(t);
    return true;
  }
  private moveGridH(d: number): boolean {
    const n = this.items.length;
    let t = this.index + d;
    if (t < 0) t = this.wrap ? n - 1 : 0;
    if (t >= n) t = this.wrap ? 0 : n - 1;
    if (t !== this.index) this.focus(t);
    return true;
  }
}

export function nav(opts?: NavOpts): Nav { return new Nav(opts); }
