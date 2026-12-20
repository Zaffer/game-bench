// UI foundation: element helper, sfx, atlas icons, procedural pixel glyphs, button glyphs, viewport scaling.
import { G } from '../core/game';
import { Btn, type BtnName, type UiAction, type DeviceKind } from '../core/types';

export function el(tag: string, cls?: string, text?: string): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined && text !== '') e.textContent = text;
  return e;
}

/** UI sound; never throws (audio may not exist yet or may reject unknown ids). */
export function sfx(id: string, pitch?: number): void {
  try { if (G.audio) G.audio.play(id, pitch === undefined ? undefined : { pitch }); } catch { /* silent */ }
}

// ---------------------------------------------------------------------------------------------
// Atlas icons
// ---------------------------------------------------------------------------------------------
let atlasImg: HTMLImageElement | null = null;
let atlasState: 'idle' | 'loading' | 'ready' | 'failed' = 'idle';
const atlasWaiters: (() => void)[] = [];
/** frame@scale -> master canvas (native frame pixels); clones are stamped from it. */
const iconMasters = new Map<string, HTMLCanvasElement>();

function ensureAtlas(): void {
  if (atlasState !== 'idle') return;
  atlasState = 'loading';
  const img = new Image();
  img.onload = () => {
    atlasState = 'ready';
    for (let i = 0; i < atlasWaiters.length; i++) { try { atlasWaiters[i](); } catch { /* ignore */ } }
    atlasWaiters.length = 0;
  };
  img.onerror = () => { atlasState = 'failed'; atlasWaiters.length = 0; };
  img.src = './assets/atlas.png';
  atlasImg = img;
}

export function hasFrame(frame: string | undefined | null): boolean {
  return !!frame && !!G.atlas && !!G.atlas.frames && !!G.atlas.frames[frame];
}

/** First frame name of `candidates` present in the atlas, or '' if none. */
export function firstFrame(...candidates: string[]): string {
  for (let i = 0; i < candidates.length; i++) if (hasFrame(candidates[i])) return candidates[i];
  return '';
}

function emptyIcon(scale: number, px = 16): HTMLElement {
  const e = el('span', 'gw-icon gw-icon-empty');
  e.style.width = e.style.height = (px * scale) / 16 + 'rem';
  return e;
}

/**
 * Render an atlas frame as a DOM icon. `scale` = design px per texel (1rem = 16 design px, so the icon follows --ui-scale).
 * A missing frame (or a missing atlas) yields a quiet empty slot of 16*scale; never throws.
 */
export function icon(frame: string, scale = 2): HTMLElement {
  try {
    if (!hasFrame(frame)) return emptyIcon(scale);
    const f = G.atlas.frames[frame];
    const w = Math.max(1, f[2] | 0), h = Math.max(1, f[3] | 0);
    const key = frame + '@' + scale;
    let master = iconMasters.get(key);
    if (!master) {
      master = document.createElement('canvas');
      master.width = w; master.height = h;
      iconMasters.set(key, master);
      const m = master;
      const paint = () => {
        const c = m.getContext('2d'); if (!c || !atlasImg) return;
        c.imageSmoothingEnabled = false;
        c.clearRect(0, 0, w, h);
        c.drawImage(atlasImg, f[0], f[1], w, h, 0, 0, w, h);
        m.dataset.ready = '1';
      };
      ensureAtlas();
      if (atlasState === 'ready') paint(); else if (atlasState === 'loading') atlasWaiters.push(paint);
    }
    const cv = document.createElement('canvas');
    cv.className = 'gw-icon';
    cv.width = w; cv.height = h;
    cv.style.width = (w * scale) / 16 + 'rem';
    cv.style.height = (h * scale) / 16 + 'rem';
    const src = master;
    const stamp = () => {
      const c = cv.getContext('2d'); if (!c) return;
      c.imageSmoothingEnabled = false;
      c.drawImage(src, 0, 0);
    };
    if (master.dataset.ready === '1') stamp(); else if (atlasState === 'loading') atlasWaiters.push(stamp);
    return cv;
  } catch {
    return emptyIcon(scale);
  }
}

// ---------------------------------------------------------------------------------------------
// Tiny procedural pixel glyphs (the HUD must not depend on art that may not be baked yet)
// ---------------------------------------------------------------------------------------------
interface Bitmap { rows: string[]; pal: Record<string, string> }
const INK = '#0d0b14';
const BITMAPS: Record<string, Bitmap> = {
  flask: {
    rows: [
      '...kkkk...',
      '...kwwk...',
      '..kkbbkk..',
      '...kggk...',
      '...kggk...',
      '..kgGGgk..',
      '.kgGaaAgk.',
      '.kaaaaAak.',
      '.kaaaAAak.',
      '.koaaaaok.',
      '..koooook.',
      '...kkkkk..',
    ],
    pal: { k: INK, w: '#b98a56', b: '#a3711f', g: '#5f8fa3', G: '#9fcbd3', a: '#f5a93b', A: '#ffe08a', o: '#de6f1c' },
  },
  wax: {
    rows: [
      '...kk...',
      '..kAAk..',
      '..kAak..',
      '.kAaaak.',
      'kAaaaaok',
      'kaaaaaok',
      'kaaaaook',
      '.koooook',
      '..kkkkk.',
    ],
    pal: { k: INK, A: '#ffe08a', a: '#f5a93b', o: '#de6f1c' },
  },
  moth: {
    rows: [
      'k.......k',
      'bk.....kb',
      'bbk.k.kbb',
      'bBbkbkbBb',
      '.bBbbbBb.',
      '.kbBbBbk.',
      '..kbkbk..',
      '...k.k...',
    ],
    pal: { k: INK, b: '#cfc0a8', B: '#f2ead2' },
  },
  down: {
    rows: [
      '..kkkkk..',
      '.kvvvvvk.',
      'kvVvvvVvk',
      'kvkkvkkvk',
      'kvVvvvVvk',
      '.kvvkvvk.',
      '.kvkvkvk.',
      '..kkkkk..',
    ],
    pal: { k: INK, v: '#7a5bb0', V: '#b79ae0' },
  },
};

/** A small hand-pixelled glyph ('flask' | 'wax' | 'moth' | 'down'); `scale` as for icon(). */
export function pixelIcon(name: string, scale = 2): HTMLElement {
  const b = BITMAPS[name];
  if (!b) return emptyIcon(scale, 10);
  const w = b.rows[0].length, h = b.rows.length;
  const cv = document.createElement('canvas');
  cv.className = 'gw-icon gw-pixicon';
  cv.width = w; cv.height = h;
  cv.style.width = (w * scale) / 16 + 'rem';
  cv.style.height = (h * scale) / 16 + 'rem';
  const c = cv.getContext('2d');
  if (c) {
    for (let y = 0; y < h; y++) {
      const row = b.rows[y];
      for (let x = 0; x < w; x++) {
        const col = b.pal[row[x]];
        if (col) { c.fillStyle = col; c.fillRect(x, y, 1, 1); }
      }
    }
  }
  return cv;
}

/** Atlas icon when any of `frames` exists, otherwise the named procedural glyph. */
export function iconOr(frames: string[], fallback: string, scale = 2): HTMLElement {
  const f = firstFrame(...frames);
  return f ? icon(f, scale) : pixelIcon(fallback, scale);
}

// ---------------------------------------------------------------------------------------------
// Button glyphs
// ---------------------------------------------------------------------------------------------
const UI_GLYPHS: Record<string, Partial<Record<UiAction, string>>> = {
  kbm:    { up: 'W', down: 'S', left: 'A', right: 'D', confirm: 'Enter', cancel: 'Esc', tabL: 'Q', tabR: 'E', alt: 'F', alt2: 'R' },
  xbox:   { up: 'D-pad', down: 'D-pad', left: 'D-pad', right: 'D-pad', confirm: 'A', cancel: 'B', tabL: 'LB', tabR: 'RB', alt: 'X', alt2: 'Y' },
  ps:     { up: 'D-pad', down: 'D-pad', left: 'D-pad', right: 'D-pad', confirm: '\u2715', cancel: '\u25CB', tabL: 'L1', tabR: 'R1', alt: '\u25A1', alt2: '\u25B3' },
  switch: { up: 'D-pad', down: 'D-pad', left: 'D-pad', right: 'D-pad', confirm: 'B', cancel: 'A', tabL: 'L', tabR: 'R', alt: 'Y', alt2: 'X' },
  touch:  {},
};

export function deviceOf(slot = 0): DeviceKind {
  try { return G.input ? G.input.device(slot) : 'kbm'; } catch { return 'kbm'; }
}

/** Glyph for a gameplay button on a slot's device ('' if unknown). */
export function btnGlyph(btn: BtnName, slot = 0): string {
  try { return G.input ? (G.input.glyph(slot, btn) || '') : ''; } catch { return ''; }
}

/**
 * Glyph for a UI action. Uses `G.input.uiGlyph(action, slot)` when the input module offers it (optional extension),
 * otherwise a per-device table. Touch has no glyphs (everything is tappable).
 */
export function uiGlyph(a: UiAction, slot = 0): string {
  const inp = G.input as unknown as { uiGlyph?: (a: UiAction, slot: number) => string } | null;
  if (inp && typeof inp.uiGlyph === 'function') {
    try { const s = inp.uiGlyph(a, slot); if (s) return s; } catch { /* fall through */ }
  }
  if (a === 'menu') return btnGlyph('Pause', slot);
  if (a === 'journal') return btnGlyph('Journal', slot);
  const dev = deviceOf(slot);
  const t = UI_GLYPHS[dev === 'virtual' ? 'kbm' : dev] || UI_GLYPHS.kbm;
  return t[a] || '';
}

export function isBtnName(s: string): s is BtnName { return Object.prototype.hasOwnProperty.call(Btn, s); }

/** A keycap element for a glyph string. Empty glyphs give an empty (hidden) cap. */
export function keycap(glyph: string): HTMLElement {
  const k = el('kbd', 'gw-key');
  setKey(k, glyph);
  return k;
}
export function setKey(k: HTMLElement, glyph: string): void {
  if (k.dataset.g === glyph) return;
  k.dataset.g = glyph;
  k.textContent = glyph;
  k.classList.toggle('gw-key-none', glyph === '');
  k.classList.toggle('gw-key-wide', glyph.length > 1);
  k.classList.toggle('gw-key-long', glyph.length > 3);
}

// ---------------------------------------------------------------------------------------------
// Viewport scale
// ---------------------------------------------------------------------------------------------
export interface Viewport { w: number; h: number; scale: number; compact: boolean; portrait: boolean; insetX: number }
export const viewport: Viewport = { w: 1920, h: 1080, scale: 1, compact: false, portrait: false, insetX: 0 };

/**
 * One scale for the whole UI. 1080p -> 1, 4K -> 2, 1440p/ultrawide -> 1.375, phones floor at 0.75 (held close),
 * snapped to eighths so the 8px-grid pixel fonts stay as crisp as the display allows.
 */
export function computeScale(w: number, h: number): number {
  let s = Math.min(h / 1080, w / 1280);
  // floors: a laptop-sized window keeps 14 px body text; phones (held close, little room) go lower
  const floor = w < 560 ? 0.5625 : h >= 600 ? 0.875 : 0.75;
  if (s < floor) s = floor;
  s *= textScale();
  const cap = Math.max(floor, Math.min(h / 560, w / 1000));   // never let big text push panels off a small screen
  if (s > cap) s = cap;
  s = Math.round(s * 8) / 8;
  return s < 0.5 ? 0.5 : s > 4 ? 4 : s;
}

const TEXT_KEY = 'gloamwick:textScale';
let textMul = 0;
/** Player's text-size preference (0.875 .. 1.5, default 1). */
export function textScale(): number {
  if (!textMul) { textMul = 1; try { const v = parseFloat(localStorage.getItem(TEXT_KEY) || ''); if (v >= 0.75 && v <= 1.5) textMul = v; } catch { /* default */ } }
  return textMul;
}
export function setTextScale(v: number): void {
  textMul = Math.max(0.875, Math.min(1.5, v));
  try { localStorage.setItem(TEXT_KEY, String(textMul)); } catch { /* private mode */ }
  const root = document.getElementById('ui'); if (root) { delete root.dataset.vp; applyViewport(root); }
  try { window.dispatchEvent(new Event('resize')); } catch { /* ignore */ }
}

/** Recompute --ui-scale and layout classes; `root` is the #ui element. Returns true if anything changed. */
export function applyViewport(root: HTMLElement): boolean {
  const w = window.innerWidth || document.documentElement.clientWidth || 1920;
  const h = window.innerHeight || document.documentElement.clientHeight || 1080;
  if (w === viewport.w && h === viewport.h && root.dataset.vp === '1') return false;
  const s = computeScale(w, h);
  viewport.w = w; viewport.h = h; viewport.scale = s;
  viewport.compact = h / s < 640;
  viewport.portrait = h > w * 1.15;
  // Keep HUD clusters inside a ~2:1 centred zone so they are not lost at the edges of a 21:9 / 32:9 panel.
  viewport.insetX = Math.max(0, Math.round((w - h * 2) / 2));
  const de = document.documentElement;
  de.style.setProperty('--ui-scale', String(s));
  de.style.fontSize = 16 * s + 'px';
  de.style.setProperty('--hud-inset', viewport.insetX + 'px');
  // Silkscreen is an 8 px bitmap face: label sizes snap to whole multiples of 8 device px so it never blurs.
  const dpr = window.devicePixelRatio || 1;
  const tiers: [string, number][] = [['xs', 10], ['s', 13], ['m', 16], ['l', 24], ['xl', 40], ['xxl', 56], ['logo', 104]];
  for (const [n, d] of tiers) de.style.setProperty('--fl-' + n, (Math.max(1, Math.floor((d * s * dpr) / 8 + 0.5)) * 8) / dpr + 'px');
  root.dataset.vp = '1';
  root.classList.toggle('gw-compact', viewport.compact);
  root.classList.toggle('gw-portrait', viewport.portrait);
  return true;
}

/** "1,240" without Intl (cheap, deterministic). */
export function fmtInt(n: number): string {
  n = Math.round(n);
  const neg = n < 0; if (neg) n = -n;
  let s = String(n), out = '';
  while (s.length > 3) { out = ',' + s.slice(-3) + out; s = s.slice(0, -3); }
  return (neg ? '-' : '') + s + out;
}

export function fmtPlaytime(seconds: number): string {
  const m = Math.max(0, Math.floor(seconds / 60));
  const h = Math.floor(m / 60);
  return h > 0 ? h + 'h ' + String(m % 60).padStart(2, '0') + 'm' : m + 'm';
}

/** 0xRRGGBB -> '#rrggbb' */
export function cssHex(c: number): string { return '#' + (c >>> 0 & 0xffffff).toString(16).padStart(6, '0'); }

export function isFullscreen(): boolean { return !!document.fullscreenElement; }
export function toggleFullscreen(): void {
  try {
    if (document.fullscreenElement) { void document.exitFullscreen().catch(() => {}); return; }
    const de = document.documentElement;
    void de.requestFullscreen({ navigationUI: 'hide' }).then(() => {
      const o = screen.orientation as unknown as { lock?: (o: string) => Promise<void> };
      if (o && typeof o.lock === 'function') o.lock('landscape').catch(() => {});
    }).catch(() => {});
  } catch { /* not allowed here */ }
}
