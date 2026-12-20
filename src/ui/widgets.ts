// =====================================================================================================
// GLOAMWICK UI WIDGETS — the kit for anyone building a screen (journal, shop, cards, co-op lobby ...).
//
// SIZES    1rem = 16 design px at 1080p and follows --ui-scale (phone 0.75x .. 4K 2x). Use rem, never px.
// COLOURS  CSS variables from static/ui.css: --ink --slate-0..4 --bone --bone-2/3 --amber --flame-0..4
//          --gloam --gloam-0..4 --blood --leather-0..3 --brass. Fonts: var(--f-label) Silkscreen, var(--f-body) Pixelify Sans.
//
// QUICK START — a complete screen in a dozen lines:
//   import { defineScreen, list, toggle, buttonRow, confirm } from '../ui/widgets';
//   G.ui.registerScreen(defineScreen({
//     id: 'shop', title: 'Chandler\'s Counter',            // pauses defaults to true (sim stops in local play)
//     build({ body, nav, close, panel }) {
//       list(nav, body, [{ label: 'Tallow candle', right: '12 wax', icon: 'icon/candle' }], (item, i) => buy(i));
//       buttonRow(nav, body, [{ label: 'Leave', onPick: close }]);
//     },                                                    // nav.ready() + focus memory handled for you
//   }));
//   G.ui.openScreen('shop');
//
// NAVIGATION (src/ui/nav.ts)
//   nav(opts?) -> Nav           opts: { cols?, wrap?, memory?, onCancel?, onFocus? }   cols>1 = grid
//   nav.add(el, handlers)       handlers: { onPick, onAdjust(dir), onFocus, onAlt, onAlt2, disabled, group, desc, sound }
//   nav.ready()                 focus remembered/first entry (call once after building)
//   nav.handle(action) -> bool  feed UiActions from UIScreen.onAction; mouse hover/click + touch tap are wired by add()
//   nav.clear() / nav.focus(i) / nav.current / nav.index / nav.setDisabled(entry, bool)
//
// WIDGETS  (every widget that takes `nav` registers itself as focusable; `parent` is appended to)
//   panel(title, opts?)                         -> { el, head, body, foot, setTitle, setHints, setDesc, bindNav }
//   list(nav, parent, items, onPick, opts?)     -> { el, rows, setItems }       items: { label, sub?, right?, icon?, disabled?, hint?, desc? }
//   tabs(parent, labels, onChange, start?)      -> { el, index, select(i), handle(action) }   handle() eats tabL/tabR
//   slider(nav, parent, label, {min,max,step,value,format?,desc?}, onChange)   -> { el, value, set(v) }
//   toggle(nav, parent, label, value, onChange, opts?)                         -> { el, value, set(v) }
//   select(nav, parent, label, options, value, onChange, opts?)                -> { el, value, set(v) }   options: { value, label, desc? }
//   stepper(nav, parent, label, {min,max,step?,value,format?}, onChange)       -> { el, value, set(v) }
//   button(nav, parent, label, onPick, opts?)   -> NavEntry                      opts: { kind?: 'primary'|'danger', desc?, group? }
//   buttonRow(nav, parent, [{label,onPick,kind?,disabled?}])                    -> { el, entries }       left/right moves along the row
//   itemTile(iconFrame, label?, count?, rarity?) -> HTMLElement                  rarity: 'common'|'fine'|'rare'|'relic'; nav.add(tile, …) to focus it
//   grid(parent, cols)                          -> HTMLElement                  CSS grid for itemTiles (pair with nav({cols}))
//   detailPane(parent?)                         -> { el, set({title, sub?, body?, icon?, rows?}), clear() }
//   tooltip(anchor, title, body?) / hideTooltip()                               floating detail near an element
//   confirm(text, opts?)                        -> Promise<boolean>              opts: { title?, yes?, no?, danger? } — modal, fully navigable
//   progressBar(parent, value, max, opts?)      -> { el, set(value, max?) }      opts: { kind?: 'hp'|'stamina'|'gloam'|'amber', label? }
//   keyHint(btn, label?, slot?)                 -> HTMLElement                   btn = BtnName ('Interact') or UiAction ('confirm'); glyph via G.input.glyph
//   hintBar(parent, [[btn, label], …])          -> HTMLElement                   footer row of keyHints (auto-refreshes on device change)
//   heading(parent, text) / para(parent, text) / rule(parent)                   typographic helpers
//   defineScreen({ id, title, build, … })       -> UIScreen                      panel + nav + cancel handling + focus memory
//   el(tag, cls?, text?), icon(frame, scale?), pixelIcon(name, scale?), sfx(id) re-exported from ./dom
// =====================================================================================================
import { G } from '../core/game';
import type { BtnName, UiAction, UIScreen } from '../core/types';
import { el, icon, sfx, keycap, setKey, btnGlyph, uiGlyph, isBtnName, hasFrame, pixelIcon } from './dom';
import { Nav, nav, notePointerPick, type NavEntry, type NavHandlers, type NavOpts } from './nav';

export { el, icon, sfx, pixelIcon, Nav, nav };
export type { NavEntry, NavHandlers, NavOpts };

let groupSeq = 1000;

// ---------- key hints ----------
export type HintSpec = [btn: BtnName | UiAction, label: string, slot?: number];

function resolveGlyph(btn: string, slot: number): string {
  return isBtnName(btn) ? btnGlyph(btn, slot) : uiGlyph(btn as UiAction, slot);
}
/** Re-resolve every live key hint under `root` (called by the UI when a slot's device changes). */
export function refreshKeyHints(root: ParentNode): void {
  const ks = root.querySelectorAll<HTMLElement>('.gw-key[data-btn]');
  for (let i = 0; i < ks.length; i++) {
    const k = ks[i];
    setKey(k, resolveGlyph(k.dataset.btn || '', Number(k.dataset.slot) || 0));
  }
}
/** Keycap bound to a button/action; stays correct when the player swaps keyboard for pad. */
export function keyFor(btn: BtnName | UiAction, slot = 0): HTMLElement {
  const k = keycap(resolveGlyph(btn, slot));
  k.dataset.btn = btn; k.dataset.slot = String(slot);
  return k;
}
export function keyHint(btn: BtnName | UiAction, label?: string, slot = 0): HTMLElement {
  const h = el('span', 'gw-hint');
  h.appendChild(keyFor(btn, slot));
  if (label) h.appendChild(el('span', 'gw-hint-label', label));
  return h;
}
export function hintBar(parent: HTMLElement | null, hints: HintSpec[]): HTMLElement {
  const bar = el('div', 'gw-hints');
  for (const h of hints) bar.appendChild(keyHint(h[0], h[1], h[2] || 0));
  if (parent) parent.appendChild(bar);
  return bar;
}

// ---------- typography ----------
export function heading(parent: HTMLElement, text: string): HTMLElement { const h = el('div', 'gw-heading', text); parent.appendChild(h); return h; }
export function para(parent: HTMLElement, text: string, cls?: string): HTMLElement { const p = el('p', 'gw-para' + (cls ? ' ' + cls : ''), text); parent.appendChild(p); return p; }
export function rule(parent: HTMLElement): HTMLElement { const r = el('div', 'gw-rule'); parent.appendChild(r); return r; }

// ---------- panel ----------
export interface PanelOpts { cls?: string; size?: 'narrow' | 'normal' | 'wide' | 'full'; onClose?: () => void; hints?: HintSpec[] }
export interface Panel {
  el: HTMLElement; head: HTMLElement; titleEl: HTMLElement; body: HTMLElement; foot: HTMLElement;
  setTitle(t: string): void; setHints(h: HintSpec[]): void; setDesc(t: string): void;
  /** show the focused entry's `desc` in the footer */
  bindNav(n: Nav): void;
}
export function panel(title: string, opts: PanelOpts = {}): Panel {
  const root = el('div', 'gw-panel gw-panel-' + (opts.size || 'normal') + (opts.cls ? ' ' + opts.cls : ''));
  const head = el('div', 'gw-panel-head');
  const titleEl = el('div', 'gw-panel-title', title);
  head.appendChild(titleEl);
  head.appendChild(el('div', 'gw-panel-orn'));
  if (opts.onClose) {
    const back = el('button', 'gw-panel-close');
    back.appendChild(keyFor('cancel'));
    back.appendChild(el('span', '', 'Back'));
    const onClose = opts.onClose;
    back.addEventListener('click', (ev) => { ev.stopPropagation(); notePointerPick(); sfx('ui_back'); onClose(); });
    head.appendChild(back);
  }
  const body = el('div', 'gw-panel-body');
  const foot = el('div', 'gw-panel-foot');
  const desc = el('div', 'gw-panel-desc');
  let hints = el('div', 'gw-hints');
  foot.appendChild(desc); foot.appendChild(hints);
  root.appendChild(head); root.appendChild(body); root.appendChild(foot);
  const p: Panel = {
    el: root, head, titleEl, body, foot,
    setTitle(t) { titleEl.textContent = t; },
    setHints(h) { const nb = hintBar(null, h); foot.replaceChild(nb, hints); hints = nb; },
    setDesc(t) { if (desc.textContent !== t) desc.textContent = t; },
    bindNav(n) {
      const chained = n.opts.onFocus;
      n.opts.onFocus = (e, i) => { p.setDesc(e.desc || ''); if (chained) chained(e, i); };
      const cur = n.current; if (cur) p.setDesc(cur.desc || '');
    },
  };
  if (opts.hints) p.setHints(opts.hints);
  return p;
}

// ---------- list ----------
export interface ListItem { label: string; sub?: string; right?: string; icon?: string; disabled?: boolean; hint?: string; desc?: string; kind?: 'primary' | 'danger' }
export interface ListWidget<T extends ListItem> { el: HTMLElement; rows: HTMLElement[]; entries: NavEntry[]; setItems(items: T[]): void }
export function list<T extends ListItem>(n: Nav, parent: HTMLElement | null, items: T[], onPick: (item: T, index: number) => void, opts: { cls?: string; iconScale?: number } = {}): ListWidget<T> {
  const root = el('div', 'gw-list' + (opts.cls ? ' ' + opts.cls : ''));
  const w: ListWidget<T> = {
    el: root, rows: [], entries: [],
    setItems(next) {
      for (const e of w.entries) n.remove(e);
      w.entries.length = 0; w.rows.length = 0; root.textContent = '';
      next.forEach((it, i) => {
        const row = el('div', 'gw-item' + (it.kind ? ' gw-item-' + it.kind : ''));
        if (it.icon !== undefined) row.appendChild(icon(it.icon, opts.iconScale || 2));
        const txt = el('span', 'gw-item-text');
        txt.appendChild(el('span', 'gw-item-label', it.label));
        if (it.sub) txt.appendChild(el('span', 'gw-item-sub', it.sub));
        if (it.disabled && it.hint) txt.appendChild(el('span', 'gw-item-hint', it.hint));
        row.appendChild(txt);
        if (it.right) row.appendChild(el('span', 'gw-item-right', it.right));
        root.appendChild(row);
        w.rows.push(row);
        w.entries.push(n.add(row, { onPick: () => onPick(it, i), disabled: it.disabled, desc: it.desc || (it.disabled ? it.hint : undefined) }));
      });
    },
  };
  w.setItems(items);
  if (parent) parent.appendChild(root);
  return w;
}

// ---------- tabs ----------
export interface TabsWidget { el: HTMLElement; index: number; select(i: number, silent?: boolean): void; handle(a: UiAction): boolean }
export function tabs(parent: HTMLElement | null, labels: string[], onChange: (index: number) => void, start = 0): TabsWidget {
  const root = el('div', 'gw-tabs');
  root.appendChild(keyFor('tabL'));
  const strip = el('div', 'gw-tabs-strip');
  root.appendChild(strip);
  root.appendChild(keyFor('tabR'));
  const btns: HTMLElement[] = [];
  const w: TabsWidget = {
    el: root, index: -1,
    select(i, silent) {
      const c = labels.length; if (!c) return;
      i = ((i % c) + c) % c;
      if (i === w.index) return;
      if (w.index >= 0) btns[w.index].classList.remove('gw-tab-on');
      w.index = i; btns[i].classList.add('gw-tab-on');
      if (!silent) sfx('ui_tab');
      onChange(i);
    },
    handle(a) {
      if (a === 'tabL') { w.select(w.index - 1); return true; }
      if (a === 'tabR') { w.select(w.index + 1); return true; }
      return false;
    },
  };
  labels.forEach((l, i) => {
    const b = el('button', 'gw-tab', l);
    b.addEventListener('click', (ev) => { ev.stopPropagation(); notePointerPick(); w.select(i); });
    strip.appendChild(b); btns.push(b);
  });
  if (parent) parent.appendChild(root);
  w.select(start, true);
  return w;
}

// ---------- rows: slider / toggle / select / stepper ----------
interface RowParts { row: HTMLElement; ctl: HTMLElement }
function rowBase(label: string, cls: string): RowParts {
  const row = el('div', 'gw-row ' + cls);
  row.appendChild(el('span', 'gw-row-label', label));
  const ctl = el('span', 'gw-row-ctl');
  row.appendChild(ctl);
  return { row, ctl };
}
function arrow(dir: -1 | 1, onStep: (d: -1 | 1) => void): HTMLElement {
  const a = el('button', 'gw-arrow gw-arrow-' + (dir < 0 ? 'l' : 'r'));
  a.addEventListener('click', (ev) => { ev.stopPropagation(); notePointerPick(); onStep(dir); });
  return a;
}

export interface ValueWidget<T> { el: HTMLElement; value: T; set(v: T, silent?: boolean): void; entry: NavEntry }
export interface SliderOpts { min: number; max: number; step: number; value: number; format?: (v: number) => string; desc?: string }

export function slider(n: Nav, parent: HTMLElement | null, label: string, o: SliderOpts, onChange: (v: number) => void): ValueWidget<number> {
  const { row, ctl } = rowBase(label, 'gw-row-slider');
  const fmt = o.format || ((v: number) => Math.round(v * 100) + '%');
  const track = el('span', 'gw-slider');
  const fill = el('span', 'gw-slider-fill');
  const knob = el('span', 'gw-slider-knob');
  track.appendChild(fill); track.appendChild(knob);
  const val = el('span', 'gw-row-value');
  const span = o.max - o.min || 1;
  const snap = (v: number) => {
    v = Math.round((v - o.min) / o.step) * o.step + o.min;
    v = Math.round(v * 1e6) / 1e6;
    return v < o.min ? o.min : v > o.max ? o.max : v;
  };
  const paint = () => {
    const f = (w.value - o.min) / span;
    fill.style.width = f * 100 + '%';
    knob.style.left = f * 100 + '%';
    val.textContent = fmt(w.value);
  };
  const step = (d: -1 | 1) => {
    const nv = snap(w.value + d * o.step);
    if (nv === w.value) { sfx('ui_error'); return; }
    w.value = nv; paint(); sfx('ui_move', 0.9 + 0.3 * ((nv - o.min) / span)); onChange(nv);
  };
  ctl.appendChild(arrow(-1, step)); ctl.appendChild(track); ctl.appendChild(arrow(1, step)); ctl.appendChild(val);
  const entry = n.add(row, { onAdjust: (d) => { step(d); return true; }, desc: o.desc });
  const w: ValueWidget<number> = {
    el: row, value: snap(o.value), entry,
    set(v, silent) { v = snap(v); if (v === w.value) return; w.value = v; paint(); if (!silent) onChange(v); },
  };
  const fromPointer = (ev: PointerEvent) => {
    const r = track.getBoundingClientRect();
    const f = r.width > 0 ? (ev.clientX - r.left) / r.width : 0;
    const nv = snap(o.min + (f < 0 ? 0 : f > 1 ? 1 : f) * span);
    if (nv !== w.value) { w.value = nv; paint(); onChange(nv); }
  };
  track.addEventListener('pointerdown', (ev) => {
    ev.stopPropagation();
    try { track.setPointerCapture(ev.pointerId); } catch { /* ignore */ }
    n.focusEntry(entry);
    fromPointer(ev);
  });
  track.addEventListener('pointermove', (ev) => { if (ev.buttons & 1 || ev.pointerType === 'touch') { if (track.hasPointerCapture(ev.pointerId)) fromPointer(ev); } });
  track.addEventListener('pointerup', (ev) => { try { track.releasePointerCapture(ev.pointerId); } catch { /* ignore */ } sfx('ui_ok'); });
  track.addEventListener('click', (ev) => { ev.stopPropagation(); notePointerPick(); });
  paint();
  if (parent) parent.appendChild(row);
  return w;
}

export function toggle(n: Nav, parent: HTMLElement | null, label: string, value: boolean, onChange: (v: boolean) => void, opts: { desc?: string; on?: string; off?: string } = {}): ValueWidget<boolean> {
  const { row, ctl } = rowBase(label, 'gw-row-toggle');
  const sw = el('span', 'gw-toggle');
  sw.appendChild(el('span', 'gw-toggle-knob'));
  const val = el('span', 'gw-row-value');
  ctl.appendChild(sw); ctl.appendChild(val);
  const paint = () => { row.classList.toggle('gw-on', w.value); val.textContent = w.value ? (opts.on || 'On') : (opts.off || 'Off'); };
  const flip = (v: boolean) => { if (v === w.value) return; w.value = v; paint(); onChange(v); };
  const entry = n.add(row, {
    onPick: () => flip(!w.value), sound: 'ui_ok', desc: opts.desc,
    onAdjust: (d) => { const v = d > 0; if (v !== w.value) { sfx('ui_ok'); flip(v); } return true; },
  });
  const w: ValueWidget<boolean> = { el: row, value: !!value, entry, set(v, silent) { if (v === w.value) return; w.value = v; paint(); if (!silent) onChange(v); } };
  paint();
  if (parent) parent.appendChild(row);
  return w;
}

export interface SelectOption<T> { value: T; label: string; desc?: string }
export function select<T>(n: Nav, parent: HTMLElement | null, label: string, options: SelectOption<T>[], value: T, onChange: (v: T) => void, opts: { desc?: string } = {}): ValueWidget<T> {
  const { row, ctl } = rowBase(label, 'gw-row-select');
  const val = el('span', 'gw-select-value');
  const dots = el('span', 'gw-select-dots');
  const dotEls = options.map(() => { const d = el('i'); dots.appendChild(d); return d; });
  let idx = Math.max(0, options.findIndex(o => o.value === value));
  const paint = () => {
    const o = options[idx];
    val.textContent = o ? o.label : '';
    for (let i = 0; i < dotEls.length; i++) dotEls[i].classList.toggle('on', i === idx);
    entry.desc = (o && o.desc) || opts.desc;
    if (n.current === entry) n.focus(n.index, true, false);
  };
  const step = (d: -1 | 1) => {
    if (!options.length) return;
    idx = (idx + d + options.length) % options.length;
    w.value = options[idx].value; sfx('ui_move'); paint(); onChange(w.value);
  };
  const box = el('span', 'gw-select');
  box.appendChild(val); box.appendChild(dots);
  ctl.appendChild(arrow(-1, step)); ctl.appendChild(box); ctl.appendChild(arrow(1, step));
  const entry: NavEntry = n.add(row, { onPick: () => step(1), sound: '', onAdjust: (d) => { step(d); return true; }, desc: opts.desc });
  const w: ValueWidget<T> = {
    el: row, value, entry,
    set(v, silent) { const i = options.findIndex(o => o.value === v); if (i < 0 || i === idx) return; idx = i; w.value = v; paint(); if (!silent) onChange(v); },
  };
  paint();
  if (parent) parent.appendChild(row);
  return w;
}

export interface StepperOpts { min: number; max: number; step?: number; value: number; format?: (v: number) => string; desc?: string }
export function stepper(n: Nav, parent: HTMLElement | null, label: string, o: StepperOpts, onChange: (v: number) => void): ValueWidget<number> {
  const { row, ctl } = rowBase(label, 'gw-row-stepper');
  const st = o.step || 1;
  const val = el('span', 'gw-stepper-value');
  const clampV = (v: number) => v < o.min ? o.min : v > o.max ? o.max : v;
  const paint = () => { val.textContent = o.format ? o.format(w.value) : String(w.value); };
  const step = (d: -1 | 1) => {
    const nv = clampV(w.value + d * st);
    if (nv === w.value) { sfx('ui_error'); return; }
    w.value = nv; paint(); sfx('ui_move'); onChange(nv);
  };
  ctl.appendChild(arrow(-1, step)); ctl.appendChild(val); ctl.appendChild(arrow(1, step));
  const entry = n.add(row, { onAdjust: (d) => { step(d); return true; }, desc: o.desc });
  const w: ValueWidget<number> = { el: row, value: clampV(o.value), entry, set(v, silent) { v = clampV(v); if (v === w.value) return; w.value = v; paint(); if (!silent) onChange(v); } };
  paint();
  if (parent) parent.appendChild(row);
  return w;
}

// ---------- buttons ----------
export interface ButtonSpec { label: string; onPick: () => void; kind?: 'primary' | 'danger'; disabled?: boolean; desc?: string; sound?: string }
export function button(n: Nav, parent: HTMLElement | null, label: string, onPick: () => void, opts: { kind?: 'primary' | 'danger'; desc?: string; group?: number; disabled?: boolean; sound?: string } = {}): NavEntry {
  const b = el('div', 'gw-btn' + (opts.kind ? ' gw-btn-' + opts.kind : ''), label);
  if (parent) parent.appendChild(b);
  return n.add(b, { onPick, desc: opts.desc, group: opts.group, disabled: opts.disabled, sound: opts.sound });
}
export function buttonRow(n: Nav, parent: HTMLElement | null, buttons: ButtonSpec[]): { el: HTMLElement; entries: NavEntry[] } {
  const row = el('div', 'gw-btnrow');
  const group = groupSeq++;
  const entries = buttons.map(b => button(n, row, b.label, b.onPick, { kind: b.kind, desc: b.desc, group, disabled: b.disabled, sound: b.sound }));
  if (parent) parent.appendChild(row);
  return { el: row, entries };
}

// ---------- item tiles ----------
export type Rarity = 'common' | 'fine' | 'rare' | 'relic';
const RARITIES: Rarity[] = ['common', 'fine', 'rare', 'relic'];
export function itemTile(iconFrame: string, label?: string, count?: number, rarity?: Rarity | number): HTMLElement {
  const r = typeof rarity === 'number' ? RARITIES[Math.max(0, Math.min(3, rarity | 0))] : (rarity || 'common');
  const t = el('div', 'gw-tile gw-rarity-' + r);
  const slot = el('div', 'gw-tile-slot');
  slot.appendChild(icon(iconFrame, 3));
  if (count !== undefined && count !== 1) slot.appendChild(el('span', 'gw-tile-count', count > 999 ? '999+' : String(count)));
  t.appendChild(slot);
  if (label) t.appendChild(el('span', 'gw-tile-label', label));
  return t;
}
export function grid(parent: HTMLElement | null, cols: number): HTMLElement {
  const g = el('div', 'gw-grid');
  g.style.gridTemplateColumns = 'repeat(' + cols + ', minmax(0, 1fr))';
  if (parent) parent.appendChild(g);
  return g;
}

// ---------- detail pane / tooltip ----------
export interface DetailData { title: string; sub?: string; body?: string; icon?: string; rows?: [string, string][] }
export interface DetailPane { el: HTMLElement; set(d: DetailData): void; clear(): void }
function fillDetail(root: HTMLElement, d: DetailData): void {
  root.textContent = '';
  const head = el('div', 'gw-detail-head');
  if (d.icon && hasFrame(d.icon)) head.appendChild(icon(d.icon, 3));
  const tt = el('div', 'gw-detail-titles');
  tt.appendChild(el('div', 'gw-detail-title', d.title));
  if (d.sub) tt.appendChild(el('div', 'gw-detail-sub', d.sub));
  head.appendChild(tt);
  root.appendChild(head);
  if (d.body) root.appendChild(el('p', 'gw-detail-body', d.body));
  if (d.rows && d.rows.length) {
    const tb = el('div', 'gw-detail-rows');
    for (const r of d.rows) { tb.appendChild(el('span', 'gw-detail-k', r[0])); tb.appendChild(el('span', 'gw-detail-v', r[1])); }
    root.appendChild(tb);
  }
}
export function detailPane(parent?: HTMLElement | null): DetailPane {
  const root = el('div', 'gw-detail gw-detail-empty');
  if (parent) parent.appendChild(root);
  return {
    el: root,
    set(d) { root.classList.remove('gw-detail-empty'); fillDetail(root, d); },
    clear() { root.classList.add('gw-detail-empty'); root.textContent = ''; },
  };
}

let tipEl: HTMLElement | null = null;
/** Floating detail card next to `anchor` (kept on screen). One tooltip at a time. */
export function tooltip(anchor: HTMLElement, title: string, body?: string, extra?: Partial<DetailData>): void {
  const host = document.querySelector('.gw-ui .gw-l-tip') || document.body;
  if (!tipEl) tipEl = el('div', 'gw-detail gw-tooltip');
  if (tipEl.parentNode !== host) host.appendChild(tipEl);
  fillDetail(tipEl, { title, body, ...(extra || {}) });
  tipEl.style.display = 'block';
  const a = anchor.getBoundingClientRect();
  const t = tipEl.getBoundingClientRect();
  const vw = window.innerWidth, vh = window.innerHeight, gap = 8;
  let x = a.right + gap, y = a.top;
  if (x + t.width > vw - gap) x = a.left - gap - t.width;
  if (x < gap) x = Math.max(gap, Math.min(vw - t.width - gap, a.left));
  if (y + t.height > vh - gap) y = vh - gap - t.height;
  if (y < gap) y = gap;
  tipEl.style.transform = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
}
export function hideTooltip(): void { if (tipEl) tipEl.style.display = 'none'; }

// ---------- progress bar ----------
export interface BarWidget { el: HTMLElement; set(value: number, max?: number): void }
export function progressBar(parent: HTMLElement | null, value: number, max: number, opts: { kind?: 'hp' | 'stamina' | 'gloam' | 'amber'; label?: string } = {}): BarWidget {
  const root = el('div', 'gw-bar gw-bar-' + (opts.kind || 'amber'));
  const fill = el('div', 'gw-bar-fill');
  root.appendChild(fill);
  let lab: HTMLElement | null = null;
  if (opts.label !== undefined) { lab = el('span', 'gw-bar-label', opts.label); root.appendChild(lab); }
  let m = max, last = -1;
  const w: BarWidget = {
    el: root,
    set(v, mx) {
      if (mx !== undefined) m = mx;
      const f = m > 0 ? Math.max(0, Math.min(1, v / m)) : 0;
      const q = Math.round(f * 200);
      if (q !== last) { last = q; fill.style.transform = 'scaleX(' + q / 200 + ')'; }
    },
  };
  w.set(value);
  if (parent) parent.appendChild(root);
  return w;
}

// ---------- confirm ----------
export interface ConfirmOpts { title?: string; yes?: string; no?: string; danger?: boolean }
export const CONFIRM_SCREEN = '~confirm';
interface ConfirmArg { text: string; opts: ConfirmOpts; done: (v: boolean) => void }
/** Modal yes/no. Resolves false on cancel. Defaults focus to "no" when `danger`. */
export function confirm(text: string, opts: ConfirmOpts = {}): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    let settled = false;
    const done = (v: boolean) => { if (settled) return; settled = true; resolve(v); };
    const arg: ConfirmArg = { text, opts, done };
    if (!G.ui) { done(false); return; }
    G.ui.openScreen(CONFIRM_SCREEN, arg);
  });
}
export function confirmScreen(): UIScreen {
  let n: Nav | null = null;
  let finish: ((v: boolean) => void) | null = null;
  return {
    id: CONFIRM_SCREEN,
    pauses: true,
    open(root, argU) {
      const arg = argU as ConfirmArg;
      root.classList.add('gw-screen-modal');
      const p = panel(arg.opts.title || 'Are you sure?', { size: 'narrow', cls: 'gw-confirm' });
      para(p.body, arg.text, 'gw-confirm-text');
      const nv = nav({ onCancel: () => { answer(false, 'ui_back'); return true; } });
      n = nv;
      let answered = false;
      const answer = (v: boolean, sound?: string) => {
        if (answered) return; answered = true;
        if (sound) sfx(sound);
        arg.done(v);
        G.ui.closeScreen(CONFIRM_SCREEN);
      };
      finish = (v) => { if (!answered) { answered = true; arg.done(v); } };
      buttonRow(nv, p.body, [
        { label: arg.opts.no || 'Not yet', onPick: () => answer(false), sound: 'ui_back' },
        { label: arg.opts.yes || 'Yes', onPick: () => answer(true), kind: arg.opts.danger ? 'danger' : 'primary' },
      ]);
      p.setHints([['confirm', 'Choose'], ['cancel', 'Back']]);
      root.appendChild(p.el);
      nv.ready(arg.opts.danger ? 0 : 1);
      return () => { if (finish) finish(false); finish = null; n = null; };
    },
    onAction(a) {
      if (!n) return true;
      if (a === 'up' || a === 'down') return true;
      n.handle(a);
      return true;   // modal: nothing leaks to the screen underneath
    },
  };
}

// ---------- defineScreen ----------
export interface ScreenCtx { panel: Panel; body: HTMLElement; nav: Nav; root: HTMLElement; arg: unknown; close(): void }
export interface ScreenDef {
  id: string; title: string;
  pauses?: boolean;
  size?: PanelOpts['size']; cls?: string;
  /** footer key hints; default: confirm=Select, cancel=Back */
  hints?: HintSpec[];
  /** nav options (cols for grids…); memory defaults to the screen id */
  nav?: NavOpts;
  /** build into ctx.body, registering focusables on ctx.nav; may return a cleanup */
  build(ctx: ScreenCtx): void | (() => void);
  /** runs before the nav; return true to consume */
  onAction?(a: UiAction, ctx: ScreenCtx): boolean;
  update?(dt: number, ctx: ScreenCtx): void;
}
/** A standard panel screen: titled panel, Back button, footer hints, focus memory, nav routing. */
export function defineScreen(def: ScreenDef): UIScreen {
  let ctx: ScreenCtx | null = null;
  return {
    id: def.id,
    pauses: def.pauses,
    open(root, arg) {
      const close = () => G.ui.closeScreen(def.id);
      const p = panel(def.title, { size: def.size, cls: def.cls, onClose: close, hints: def.hints || [['confirm', 'Select'], ['cancel', 'Back']] });
      const nv = nav({ memory: def.id, ...(def.nav || {}) });
      const c: ScreenCtx = { panel: p, body: p.body, nav: nv, root, arg, close };
      ctx = c;
      root.appendChild(p.el);
      const cleanup = def.build(c);
      p.bindNav(nv);
      nv.ready();
      return () => { hideTooltip(); ctx = null; if (typeof cleanup === 'function') cleanup(); };
    },
    onAction(a) {
      if (!ctx) return false;
      if (def.onAction && def.onAction(a, ctx)) return true;
      return ctx.nav.handle(a);
    },
    update: def.update ? (dt) => { if (ctx && def.update) def.update(dt, ctx); } : undefined,
  };
}
