// BAD PENNY — DOM helpers + device-agnostic focus navigation (pad / keys / mouse / touch all drive the same buttons).
import { input } from '../core/input.js';
import { audio } from '../core/audio.js';

/** el('div.cls#id', {onclick, text, html, dataset:{}, style:{}, ...attrs}, ...children) */
export function el(spec, props, ...kids) {
  const m = spec.match(/^([a-z0-9]+)?(.*)$/i);
  const e = document.createElement(m[1] || 'div');
  for (const part of (m[2] || '').match(/[.#][^.#]+/g) || []) { if (part[0] === '.') e.classList.add(part.slice(1)); else e.id = part.slice(1); }
  if (props && (typeof props !== 'object' || props instanceof Node || Array.isArray(props))) { kids.unshift(props); props = null; }
  if (props) for (const k in props) {
    const v = props[k]; if (v == null || v === false) continue;
    if (k === 'text') e.textContent = v; else if (k === 'html') e.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k === 'dataset') Object.assign(e.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className += ' ' + v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  const add = (c) => { if (c == null || c === false) return; if (Array.isArray(c)) c.forEach(add); else e.append(c instanceof Node ? c : document.createTextNode(String(c))); };
  kids.forEach(add);
  return e;
}
export const clear = (e) => { while (e.firstChild) e.removeChild(e.firstChild); return e; };
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/** Keycap glyph for an action on the active device, e.g. key('kick') -> <span class="key">SPACE</span> */
export const key = (action, pi = 0) => `<span class="key">${input.glyph(action, pi)}</span>`;

const FOCUSABLE = 'button:not([disabled]):not([hidden]), [tabindex="0"], input[type=range], select';
const scopes = []; // {root, onBack, onEvent, last}

function visible(e) { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }
function focusables(root) { return [...root.querySelectorAll(FOCUSABLE)].filter(visible); }

export const ui = {
  root: null,
  init() {
    this.root = document.getElementById('ui');
    input.uiHandler = (ev, pi, arg) => this.handle(ev, pi, arg);
    // hovering with a mouse moves focus so every device agrees on "the selected thing"
    document.addEventListener('mousemove', (e) => {
      const t = e.target.closest && e.target.closest(FOCUSABLE);
      const sc = scopes[scopes.length - 1];
      if (t && sc && sc.root.contains(t) && document.activeElement !== t && t.tagName !== 'INPUT') t.focus({ preventScroll: true });
    });
    // keyboard on a focused slider: the browser would eat ↑/↓ (changing the value) and core input ignores keys typed
    // into <input>s, which trapped keyboard users on the first Settings slider. ←/→ stay native (they adjust it).
    document.addEventListener('keydown', (e) => {
      const t = e.target; if (!t || t.tagName !== 'INPUT' || t.type !== 'range') return;
      const ev = { ArrowUp: 'up', ArrowDown: 'down', KeyW: 'up', KeyS: 'down', Escape: 'back', Backspace: 'back' }[e.code];
      if (!ev || !scopes.length) return;
      e.preventDefault(); e.stopPropagation(); this.handle(ev, 0);
    }, true);
    document.addEventListener('focusin', (e) => { const sc = scopes[scopes.length - 1]; if (sc && sc.root.contains(e.target)) { if (sc.last !== e.target && sc.last) audio.sfx('ui_move', { vol: 0.5 }); sc.last = e.target; } });
    document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('button'); if (b && !b.dataset.silent) audio.sfx(b.classList.contains('back') ? 'ui_back' : 'ui_ok', { vol: 0.6 }); }, true);
    const fit = () => {
      const w = innerWidth, h = innerHeight;
      let rem = Math.min(h / 50, w / 80);
      if (h < 520) rem = Math.max(rem, h / 34); // phones in landscape: bigger relative UI
      rem = Math.max(9.5, Math.min(34, rem));
      document.documentElement.style.fontSize = rem.toFixed(2) + 'px';
    };
    addEventListener('resize', fit); fit();
  },

  /** Make `root` the active navigation scope (modal stack). opts: {onBack(), onEvent(ev, pi) -> true if handled, initial: Element|selector} */
  pushScope(root, opts = {}) {
    const sc = { root, onBack: opts.onBack, onEvent: opts.onEvent, last: null };
    scopes.push(sc);
    const init = typeof opts.initial === 'string' ? root.querySelector(opts.initial) : opts.initial;
    requestAnimationFrame(() => { if (scopes[scopes.length - 1] !== sc) return; const f = init && visible(init) ? init : focusables(root)[0]; if (f) f.focus({ preventScroll: true }); });
    return () => this.popScope(sc);
  },
  popScope(sc) {
    const i = sc ? scopes.indexOf(sc) : scopes.length - 1;
    if (i < 0) return; scopes.splice(i, 1);
    const top = scopes[scopes.length - 1];
    if (top) requestAnimationFrame(() => { const f = top.last && document.contains(top.last) && visible(top.last) ? top.last : focusables(top.root)[0]; if (f) f.focus({ preventScroll: true }); });
  },
  clearScopes() { scopes.length = 0; },
  get scopeDepth() { return scopes.length; },
  /** Re-focus something sensible after the scope's DOM was rebuilt. */
  refocus(prefer) {
    const sc = scopes[scopes.length - 1]; if (!sc) return;
    const f = (prefer && (typeof prefer === 'string' ? sc.root.querySelector(prefer) : prefer)) || focusables(sc.root)[0];
    if (f) f.focus({ preventScroll: true });
  },

  handle(ev, pi, arg) {
    const sc = scopes[scopes.length - 1];
    if (!sc) return;
    if (sc.onEvent && sc.onEvent(ev, pi, arg) === true) return;
    let cur = document.activeElement;
    if (!cur || !sc.root.contains(cur)) cur = null;
    if (ev === 'ok') { if (cur) { if (cur.tagName === 'INPUT' || cur.tagName === 'SELECT') return; cur.click(); } else this.refocus(); return; }
    if (ev === 'back') { if (sc.onBack) { audio.sfx('ui_back', { vol: 0.6 }); sc.onBack(); } return; }
    if (ev === 'scroll') { const s = (cur && cur.closest('.scroll')) || sc.root.querySelector('.scroll'); if (s) s.scrollTop += arg * 28; return; }
    if (ev === 'tabL' || ev === 'tabR') {
      const tabs = [...sc.root.querySelectorAll('[data-tab]')].filter(visible);
      if (tabs.length) { const i = tabs.findIndex((t) => t.classList.contains('on')); const n = tabs[(i + (ev === 'tabR' ? 1 : -1) + tabs.length) % tabs.length]; n.click(); audio.sfx('ui_tab', { vol: 0.6 }); }
      return;
    }
    if (!['up', 'down', 'left', 'right'].includes(ev)) return;
    if (cur && (ev === 'left' || ev === 'right')) {
      if (cur.tagName === 'INPUT' && cur.type === 'range') { const st = +cur.step || 1; cur.value = +cur.value + (ev === 'right' ? st : -st); cur.dispatchEvent(new Event('input', { bubbles: true })); return; }
      if (cur.tagName === 'SELECT') { const n = cur.selectedIndex + (ev === 'right' ? 1 : -1); if (n >= 0 && n < cur.options.length) { cur.selectedIndex = n; cur.dispatchEvent(new Event('change', { bubbles: true })); } return; }
      if (cur.dataset.lr != null) { cur.dispatchEvent(new CustomEvent('lr', { detail: ev === 'right' ? 1 : -1, bubbles: true })); return; }
    }
    const list = focusables(sc.root);
    if (!list.length) return;
    if (!cur) { list[0].focus(); return; }
    const a = cur.getBoundingClientRect(); const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    const dx = ev === 'left' ? -1 : ev === 'right' ? 1 : 0, dy = ev === 'up' ? -1 : ev === 'down' ? 1 : 0;
    let best = null, bs = 1e9;
    // moving vertically inside a scroll list: stay in that list while it has something further along (rows that are
    // scrolled out of view must win over a visible button that merely sits under the list, e.g. Settings → Back)
    const pane = dy ? cur.closest('.scroll') : null;
    for (const c of list) {
      if (c === cur) continue;
      const r = c.getBoundingClientRect();
      // distance between rect edges along the axis, centre offset across it
      const cx = Math.max(r.left, Math.min(ax, r.right)), cy = Math.max(r.top, Math.min(ay, r.bottom));
      const along = dx ? (r.left + r.width / 2 - ax) * dx : (r.top + r.height / 2 - ay) * dy;
      if (along < 4) continue;
      const across = dx ? Math.abs(cy - ay) : Math.abs(cx - ax);
      const edge = dx ? (dx > 0 ? r.left - a.right : a.left - r.right) : (dy > 0 ? r.top - a.bottom : a.top - r.bottom);
      const s = Math.max(0, edge) + across * 2.6 + along * 0.15 + (pane && !pane.contains(c) ? 1e5 : 0);
      if (s < bs) { bs = s; best = c; }
    }
    if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  },

  toast(text, kind = '') {
    let host = document.getElementById('toasts');
    if (!host) return;
    const t = el('div.toast' + (kind ? '.' + kind : ''), { html: text });
    host.append(t);
    setTimeout(() => t.classList.add('out'), 3200); setTimeout(() => t.remove(), 3800);
  },

  /** Modal yes/no. Resolves true/false. */
  confirm(text, yes = 'Confirm', no = 'Cancel') {
    return new Promise((res) => {
      const done = (v) => { pop(); m.remove(); res(v); };
      const m = el('div.modal', el('div.panel.dialog', el('p', { html: text }), el('div.row', el('button.btn', { text: yes, onclick: () => done(true) }), el('button.btn.back', { text: no, onclick: () => done(false) }))));
      this.root.append(m);
      const pop = this.pushScope(m, { onBack: () => done(false), initial: '.btn.back' });
    });
  },
};
