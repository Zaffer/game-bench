// Journal map: a cached per-area base image (terrain + decos, only where explored) drawn through the game's iso
// transform, with markers (POIs, waylamps, party, pinned lead) redrawn on top. Only redraws when dirty.
import { G } from '../../core/game';
import type { Area, UiAction } from '../../core/types';
import { SOLID_MOVE } from '../../core/types';
import { tileColor, decoColor } from '../../world/mapcolors';
import type { Poi } from '../../world/types';
import { el } from '../dom';
import { storyApi } from '../../story/index';

const PAPER = 0xcdbb92, PAPER_HATCH = 0xbba77c;
const REVEAL_R = 11, POI_R = 12;

/** POIs a player has come near (ids are `<area>|<poi>`). Saved by the journal section. */
export const discovered = new Set<string>();
/** fallback explored bitmaps, used only while G.world.explored() is unavailable */
const ownExplored = new Map<string, Uint8Array>();

interface Base { canvas: HTMLCanvasElement; key: string }
const bases = new Map<string, Base>();

function world(): typeof G.world | undefined { return (G as { world?: typeof G.world }).world; }
export function resetMap(): void { discovered.clear(); ownExplored.clear(); bases.clear(); }

export function exploredOf(area: Area): Uint8Array {
  let ex: Uint8Array | null = null;
  try { ex = world()?.explored?.(area.id) ?? null; } catch { ex = null; }
  if (ex && ex.length >= area.w * area.h) return ex;
  let own = ownExplored.get(area.id);
  if (!own || own.length !== area.w * area.h) { own = new Uint8Array(area.w * area.h); ownExplored.set(area.id, own); }
  return own;
}
function poisOf(area: Area): Poi[] {
  try { return world()?.pois?.(area.id) || []; } catch { return []; }
}

/** Called twice a second during play: reveals the fallback bitmap and discovers nearby POIs. */
export function trackExploration(): void {
  const area = G.area;
  if (!area || !G.players) return;
  let usingOwn = false;
  try { usingOwn = !(world()?.explored?.(area.id)); } catch { usingOwn = true; }
  const pois = poisOf(area);
  for (const p of G.players) {
    if (!p || p.dead && !p.player) continue;
    if (usingOwn) {
      const ex = exploredOf(area), cx = p.x | 0, cy = p.y | 0;
      for (let y = Math.max(0, cy - REVEAL_R); y <= Math.min(area.h - 1, cy + REVEAL_R); y++) {
        const dy = y - cy, span = Math.sqrt(REVEAL_R * REVEAL_R - dy * dy) | 0;
        ex.fill(1, y * area.w + Math.max(0, cx - span), y * area.w + Math.min(area.w - 1, cx + span) + 1);
      }
    }
    for (const poi of pois) {
      const k = area.id + '|' + poi.id;
      if (discovered.has(k)) continue;
      const dx = poi.x - p.x, dy = poi.y - p.y;
      if (dx * dx + dy * dy <= POI_R * POI_R) discovered.add(k);
    }
  }
}

function exploredSum(ex: Uint8Array): number { let s = 0; for (let i = 0; i < ex.length; i++) s += ex[i]; return s; }

/** Build (or reuse) the 1px-per-tile base image of an area. */
function baseFor(area: Area): HTMLCanvasElement {
  const ex = exploredOf(area);
  const key = `${area.w}x${area.h}:${area.tilesVersion}:${area.decoVersion}:${exploredSum(ex)}`;
  let b = bases.get(area.id);
  if (b && b.key === key) return b.canvas;
  const w = area.w, h = area.h;
  const canvas = b ? b.canvas : document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  const px = new Uint32Array(img.data.buffer);
  const abgr = (c: number) => 0xff000000 | ((c & 0xff) << 16) | (c & 0xff00) | ((c >> 16) & 0xff);
  const paper = abgr(PAPER), hatch = abgr(PAPER_HATCH);
  const lut = new Uint32Array(256), lutDark = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    const c = tileColor(i);
    lut[i] = abgr(c);
    lutDark[i] = abgr((((c >> 16) & 0xff) * 0.72) << 16 | (((c >> 8) & 0xff) * 0.72) << 8 | ((c & 0xff) * 0.72));
  }
  const ground = area.ground, flags = area.flags;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    if (!ex[i]) px[i] = ((x + y) & 3) === 0 ? hatch : paper;
    else px[i] = (flags[i] & SOLID_MOVE) && !(ground[i] === 0) ? lutDark[ground[i]] : lut[ground[i]];
  }
  for (const d of area.decos) {
    const c = decoColor(d.frame);
    if (!c) continue;
    const fw = d.fw || 1, fh = d.fh || 1, x0 = Math.floor(d.x), y0 = Math.floor(d.y), col = abgr(c);
    for (let yy = y0 - fh + 1; yy <= y0; yy++) for (let xx = x0 - fw + 1; xx <= x0; xx++) {
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      const i = yy * w + xx;
      if (ex[i]) px[i] = col;
    }
  }
  ctx.putImageData(img, 0, 0);
  b = { canvas, key };
  bases.set(area.id, b);
  return canvas;
}

import { markerTo, objectiveMarker, shownObjective, screenWord, paces } from './nav';
function hex(c: number): string { return '#' + (c & 0xffffff).toString(16).padStart(6, '0'); }
const BEARINGS = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
/** Compass word for a world-space offset, as it reads on screen (north = up). */
export function bearing(dx: number, dy: number): string {
  const u = dx - dy, v = (dx + dy) / 2;
  return BEARINGS[((Math.round(Math.atan2(v, u) / (Math.PI / 4)) % 8) + 8) % 8];
}
function pretty(id: string): string { return id.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()); }

export interface MapView { el: HTMLElement; onAction(a: UiAction): boolean; destroy(): void; lastDrawMs: number }

export function createMap(parent: HTMLElement): MapView {
  const root = el('div', 'gwj-map');
  const wrap = el('div', 'gwj-map-wrap');
  const canvas = document.createElement('canvas');
  canvas.className = 'gwj-map-canvas';
  wrap.appendChild(canvas);
  const side = el('div', 'gwj-map-side');
  root.appendChild(wrap); root.appendChild(side);
  parent.appendChild(root);

  const area = G.area;
  const title = el('div', 'gwj-map-title', area ? area.name : 'Nowhere');
  const pinLine = el('div', 'gwj-map-pin');
  side.appendChild(title); side.appendChild(pinLine);
  const legend = el('div', 'gwj-legend');
  const leg = (cls: string, text: string, color?: string) => {
    const r = el('div', 'gwj-leg'); const sw = el('span', 'gwj-sw ' + cls); if (color) sw.style.background = color;
    r.appendChild(sw); r.appendChild(el('span', '', text)); legend.appendChild(r);
  };
  (G.players || []).forEach((p, i) => leg('gwj-sw-player', p.player?.name || 'Wick ' + (i + 1), hex(p.player?.color || p.accent || 0xf5a93b)));
  leg('gwj-sw-lamp', 'Waylamp, lit'); leg('gwj-sw-lamp gwj-sw-off', 'Waylamp, dark'); leg('gwj-sw-poi', 'Place you have found');
  leg('gwj-sw-pin', 'Pinned lead'); leg('gwj-sw-fog', 'Not yet walked');
  side.appendChild(legend);
  side.appendChild(el('div', 'gwj-map-help', 'Directions pan. Confirm changes zoom. Drag to move the page.'));

  let zoom = 0, panX = 0, panY = 0, dirty = true, raf = 0, alive = true;
  const view: MapView = { el: root, lastDrawMs: 0, onAction, destroy };
  const focus = () => { const p = G.players && G.players[0]; return p ? { x: p.x, y: p.y } : { x: (area?.w || 0) / 2, y: (area?.h || 0) / 2 }; };
  { const f = focus(); panX = f.x; panY = f.y; }

  function draw(): void {
    dirty = false;
    if (!area) return;
    const t0 = performance.now();
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const cw = Math.max(64, Math.round(wrap.clientWidth * dpr)), ch = Math.max(64, Math.round(wrap.clientHeight * dpr));
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    const ctx = canvas.getContext('2d')!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = hex(PAPER); ctx.fillRect(0, 0, cw, ch);
    // fit: the whole diamond ((w+h) wide, (w+h)/2 tall) inside the canvas; zoom 1 = 3x that, centred on the pan point
    const span = area.w + area.h;
    const fit = Math.min(cw / span, ch / (span / 2)) * 0.96;
    const s = Math.max(1, zoom ? fit * 3 : fit);
    const cx = zoom ? panX : area.w / 2, cy = zoom ? panY : area.h / 2;
    const ox = cw / 2 - (cx - cy) * s, oy = ch / 2 - (cx + cy) * s / 2;
    const X = (x: number, y: number) => ox + (x - y) * s, Y = (x: number, y: number) => oy + (x + y) * s / 2;
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(s, s / 2, -s, s / 2, ox, oy);
    ctx.drawImage(baseFor(area), 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const ex = exploredOf(area);
    const seen = (x: number, y: number) => { const tx = x | 0, ty = y | 0; return tx >= 0 && ty >= 0 && tx < area.w && ty < area.h && !!ex[ty * area.w + tx]; };
    const u = Math.max(2, Math.round(Math.min(cw, ch) / 150));   // marker unit in device px
    const ink = '#1c1420';
    const diamond = (x: number, y: number, r: number, fill: string) => {
      ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath();
      ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = Math.max(1, u * 0.5); ctx.strokeStyle = ink; ctx.stroke();
    };
    ctx.font = `${Math.round(u * 5.5)}px "Pixelify Sans", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    const label = (text: string, x: number, y: number) => {
      ctx.lineWidth = u * 1.2; ctx.strokeStyle = 'rgba(233,220,184,.9)'; ctx.lineJoin = 'round';
      ctx.strokeText(text, x, y); ctx.fillStyle = ink; ctx.fillText(text, x, y);
    };
    // POIs
    const pois = poisOf(area);
    const pinnedPoi = pinInfo(pois);
    for (const p of pois) {
      if (!discovered.has(area.id + '|' + p.id)) continue;
      const x = X(p.x, p.y), y = Y(p.x, p.y);
      diamond(x, y, u * 1.6, '#f2ead2');
      if (zoom || pois.length <= 14) label(p.name, x, y - u * 2.2);
    }
    // waylamps
    let lamps: { id: string; name: string; area: string; x: number; y: number; lit: boolean }[] = [];
    try { lamps = world()?.lamps?.() || []; } catch { lamps = []; }
    for (const l of lamps) {
      if (l.area !== area.id || (!l.lit && !seen(l.x, l.y))) continue;
      const x = X(l.x, l.y), y = Y(l.x, l.y);
      ctx.beginPath(); ctx.arc(x, y, u * 1.8, 0, Math.PI * 2);
      ctx.fillStyle = l.lit ? '#f5a93b' : '#6b5a5c'; ctx.fill(); ctx.lineWidth = Math.max(1, u * 0.5); ctx.strokeStyle = ink; ctx.stroke();
      if (l.lit) { ctx.beginPath(); ctx.arc(x, y, u * 0.7, 0, Math.PI * 2); ctx.fillStyle = '#ffe08a'; ctx.fill(); }
    }
    // pinned lead: a ring only when the place is already discovered
    if (pinnedPoi && discovered.has(area.id + '|' + pinnedPoi.id)) {
      const x = X(pinnedPoi.x, pinnedPoi.y), y = Y(pinnedPoi.x, pinnedPoi.y);
      ctx.beginPath(); ctx.arc(x, y, u * 4, 0, Math.PI * 2); ctx.lineWidth = u; ctx.strokeStyle = '#c7383e'; ctx.stroke();
    }
    // party
    (G.players || []).forEach((p) => {
      const x = X(p.x, p.y), y = Y(p.x, p.y);
      ctx.beginPath(); ctx.arc(x, y, u * 2.2, 0, Math.PI * 2);
      ctx.fillStyle = hex(p.player?.color || p.accent || 0xf5a93b); ctx.fill();
      ctx.lineWidth = u * 0.8; ctx.strokeStyle = '#fff6dc'; ctx.stroke();
      ctx.lineWidth = Math.max(1, u * 0.4); ctx.strokeStyle = ink; ctx.beginPath(); ctx.arc(x, y, u * 2.8, 0, Math.PI * 2); ctx.stroke();
    });
    // compass
    ctx.textBaseline = 'middle'; label('N', cw - u * 8, u * 6);
    ctx.beginPath(); ctx.moveTo(cw - u * 8, u * 10); ctx.lineTo(cw - u * 8, u * 20); ctx.lineWidth = u * 0.8; ctx.strokeStyle = ink; ctx.stroke();
    view.lastDrawMs = performance.now() - t0;
  }

  function pinInfo(pois: Poi[]): Poi | null {
    let text = 'No lead pinned.';
    let found: Poi | null = null;
    try {
      const story = (G as { story?: typeof G.story }).story || storyApi;
      const lead = story?.pinned ? story.leads().find(l => l.id === story.pinned) : null;
      if (lead) {
        text = `Pinned: ${lead.title}. ${lead.objective}.`;
        const pid = lead.hint?.poi;
        let poi: Poi | null = pid ? pois.find(p => p.id === pid) || null : null;
        let elsewhere = false;
        if (!poi && pid) { try { poi = world()?.poi?.(pid) || null; elsewhere = !!poi; } catch { poi = null; } }
        const me = G.players && G.players[0];
        if (poi && elsewhere) text += ' It is not on this page.';
        else if (poi && me && area) {
          found = poi;
          const m = markerTo(poi.id);
          const where = discovered.has(area.id + '|' + poi.id) ? poi.name : 'ground you have not walked yet';
          if (!m || m.dist < 8) text += ` You are standing near it (${poi.name}).`;
          else text += ` ${where}: ${screenWord(m)} of Wick as you see the world, ${paces(m.dist)} off. The arrow under the sun dial points the way.`;
        }
      }
      else {
        const obj = shownObjective(), m = objectiveMarker(obj);
        if (obj) text = obj + '.';
        if (m) { found = pois.find(p => p.id === m.poi) || null; text += m.dist < 8 ? ` You are standing near it (${m.name}).` : ` ${m.name}: ${screenWord(m)} of Wick as you see the world, ${paces(m.dist)} off. The arrow under the sun dial points the way.`; }
      }
    } catch { /* story not ready */ }
    if (pinLine.textContent !== text) pinLine.textContent = text;
    return found;
  }

  function loop(): void {
    if (!alive) return;
    if (dirty && wrap.clientWidth > 0) draw();
    raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { dirty = true; }) : null;
  ro?.observe(wrap);

  function clampPan(): void {
    if (!area) return;
    panX = Math.max(0, Math.min(area.w, panX)); panY = Math.max(0, Math.min(area.h, panY));
  }
  function onAction(a: UiAction): boolean {
    if (!area) return false;
    const step = Math.max(6, (area.w + area.h) / 40);
    // screen-true panning: up = world (-x,-y), right = world (+x,-y)
    if (a === 'confirm') { zoom = zoom ? 0 : 1; if (zoom) { const f = focus(); panX = f.x; panY = f.y; } dirty = true; return true; }
    if (a === 'up' || a === 'down' || a === 'left' || a === 'right') {
      if (!zoom) { zoom = 1; }
      else if (a === 'up') { panX -= step; panY -= step; }
      else if (a === 'down') { panX += step; panY += step; }
      else if (a === 'left') { panX -= step; panY += step; }
      else { panX += step; panY -= step; }
      clampPan(); dirty = true; return true;
    }
    return false;
  }
  // pointer drag (mouse / touch)
  let drag: { x: number; y: number; moved: boolean } | null = null;
  canvas.addEventListener('pointerdown', (ev) => { drag = { x: ev.clientX, y: ev.clientY, moved: false }; try { canvas.setPointerCapture(ev.pointerId); } catch { /* ignore */ } });
  canvas.addEventListener('pointermove', (ev) => {
    if (!drag || !area || !zoom) return;
    const dpr = canvas.width / Math.max(1, canvas.clientWidth);
    const span = area.w + area.h;
    const s = Math.max(1, Math.min(canvas.width / span, canvas.height / (span / 2)) * 0.96 * 3);
    const du = (ev.clientX - drag.x) * dpr / s, dv = (ev.clientY - drag.y) * dpr / s * 2;
    if (Math.abs(du) + Math.abs(dv) > 0.5) drag.moved = true;
    panX -= (du + dv) / 2; panY -= (dv - du) / 2;
    drag.x = ev.clientX; drag.y = ev.clientY; clampPan(); dirty = true;
  });
  const end = (ev: PointerEvent) => {
    if (drag && !drag.moved && ev.type === 'pointerup') { zoom = zoom ? 0 : 1; if (zoom) { const f = focus(); panX = f.x; panY = f.y; } dirty = true; }
    drag = null;
  };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('click', (ev) => ev.stopPropagation());

  function destroy(): void { alive = false; cancelAnimationFrame(raf); ro?.disconnect(); }
  return view;
}
