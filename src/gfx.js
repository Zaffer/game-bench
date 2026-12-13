// Low-res canvas rendering, camera, pixel helpers and lighting.
import { isoX, isoY, screenToWorld, clamp, TW, TH } from './util.js';
import { input } from './input.js';

export const gfx = { canvas: null, ctx: null, W: 480, H: 270, scale: 4, dpr: 1, light: null, lctx: null, time: 0, uiScale: 2 };

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0);
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = false;
  return c;
}

export function initGfx(canvas) {
  gfx.canvas = canvas;
  gfx.ctx = canvas.getContext('2d', { alpha: false });
  resize();
  window.addEventListener('resize', resize);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);
}

export function resize() {
  const dpr = window.devicePixelRatio || 1;
  const cw = window.innerWidth, ch = window.innerHeight;
  const dw = cw * dpr, dh = ch * dpr;
  const portrait = ch > cw;
  const target = portrait ? 300 : 280; // logical px along the short axis
  const minDim = Math.min(dw, dh);
  let scale = Math.max(1, Math.round(minDim / target));
  // keep at least ~250 px along the short axis
  while (scale > 1 && minDim / scale < 230) scale--;
  const W = Math.ceil(dw / scale), H = Math.ceil(dh / scale);
  gfx.W = W; gfx.H = H; gfx.scale = scale; gfx.dpr = dpr;
  gfx.canvas.width = W; gfx.canvas.height = H;
  gfx.canvas.style.width = (W * scale / dpr) + 'px';
  gfx.canvas.style.height = (H * scale / dpr) + 'px';
  gfx.ctx.imageSmoothingEnabled = false;
  input.viewW = W; input.viewH = H;
  if (!gfx.light) { gfx.light = makeCanvas(W, H); gfx.lctx = gfx.light.getContext('2d'); }
  gfx.light.width = W; gfx.light.height = H;
  // UI pixel unit in CSS px: one game pixel. Clamp so UI is legible on phones and not huge on TVs.
  const unit = scale / dpr;
  const minCss = Math.min(cw, ch);
  const ui = minCss >= 600 ? clamp(Math.round(minCss / 360), 2, 8) : 1.5;
  gfx.uiScale = ui;
  document.documentElement.style.setProperty('--u', ui + 'px');
  document.documentElement.style.setProperty('--gu', unit + 'px');
  document.body.classList.toggle('portrait', portrait);
  document.body.classList.toggle('compact', Math.min(cw, ch) < 520);
}

export const camera = {
  x: 0, y: 0, // world tile coords at screen center
  shake: 0, sx: 0, sy: 0, zoom: 1,
  ox: 0, oy: 0, // screen offset of world origin (computed per frame)
  update(dt) {
    this.shake = Math.max(0, this.shake - dt * 30);
    const s = this.shake;
    this.sx = s > 0.1 ? (Math.random() * 2 - 1) * s : 0;
    this.sy = s > 0.1 ? (Math.random() * 2 - 1) * s : 0;
    this.ox = Math.round(gfx.W / 2 - isoX(this.x, this.y) + this.sx);
    this.oy = Math.round(gfx.H / 2 - isoY(this.x, this.y) + this.sy);
  },
  toScreen(x, y, z = 0) { return [Math.round(isoX(x, y) + this.ox), Math.round(isoY(x, y) + this.oy - z)]; },
  screenToWorld(sx, sy) { return screenToWorld(sx - this.ox, sy - this.oy); },
  addShake(v) { this.shake = Math.min(8, Math.max(this.shake, v)); },
  // world-rect visible (tile bounds)
  bounds(margin = 2) {
    const c = [this.screenToWorld(0, 0), this.screenToWorld(gfx.W, 0), this.screenToWorld(0, gfx.H), this.screenToWorld(gfx.W, gfx.H)];
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, y] of c) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    return [Math.floor(x0 - margin), Math.floor(y0 - margin), Math.ceil(x1 + margin), Math.ceil(y1 + margin)];
  },
};

// ---------- Pixel helpers (operate on any 2D ctx) ----------
export function px(c, x, y, col) { c.fillStyle = col; c.fillRect(x | 0, y | 0, 1, 1); }
export function rect(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
export function line(c, x0, y0, x1, y1, col) {
  c.fillStyle = col;
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, n = 0;
  while (n++ < 2000) {
    c.fillRect(x0, y0, 1, 1);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}
export function ellipse(c, cx, cy, rx, ry, col) {
  c.fillStyle = col;
  rx = Math.max(0.5, rx); ry = Math.max(0.5, ry);
  for (let y = -Math.ceil(ry); y <= Math.ceil(ry); y++) {
    const t = 1 - (y * y) / (ry * ry);
    if (t < 0) continue;
    const w = Math.round(rx * Math.sqrt(t));
    c.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1);
  }
}
export function circleOutline(c, cx, cy, r, col) { ellipseOutline(c, cx, cy, r, r, col); }
export function ellipseOutline(c, cx, cy, rx, ry, col, step = 1) {
  c.fillStyle = col;
  const n = Math.max(12, Math.round((rx + ry) * 3));
  let lx = null, ly = null;
  for (let i = 0; i < n; i += step) {
    const a = (i / n) * Math.PI * 2;
    const x = Math.round(cx + Math.cos(a) * rx), y = Math.round(cy + Math.sin(a) * ry);
    if (x !== lx || y !== ly) c.fillRect(x, y, 1, 1);
    lx = x; ly = y;
  }
}
// Filled iso diamond centered at (cx,cy) with half-widths
export function diamond(c, cx, cy, hw, hh, col) {
  c.fillStyle = col;
  for (let y = -hh; y < hh; y++) {
    const t = y < 0 ? (y + hh) / hh : (hh - y - 1) / hh;
    const w = Math.round(hw * t + (y < 0 ? 1 : 1));
    c.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2, 1);
  }
}

// Shade a hex color: f>0 lighten toward white, f<0 darken
const shadeCache = new Map();
export function shade(hex, f) {
  const k = hex + f;
  let v = shadeCache.get(k);
  if (v) return v;
  let n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (f > 0) { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
  else { r *= 1 + f; g *= 1 + f; b *= 1 + f; }
  v = '#' + ((1 << 24) | (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b)).toString(16).slice(1);
  shadeCache.set(k, v);
  return v;
}
export function mix(a, b, t) {
  const na = parseInt(a.slice(1), 16), nb = parseInt(b.slice(1), 16);
  const r = Math.round(((na >> 16) & 255) * (1 - t) + ((nb >> 16) & 255) * t);
  const g = Math.round(((na >> 8) & 255) * (1 - t) + ((nb >> 8) & 255) * t);
  const bl = Math.round((na & 255) * (1 - t) + (nb & 255) * t);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
}

// Add a 1px dark outline around non-transparent pixels of a canvas. Returns new canvas (+2px padding already expected).
export function outline(src, col = '#140c1c', alphaCut = 40) {
  const w = src.width, h = src.height;
  const sctx = src.getContext('2d');
  const id = sctx.getImageData(0, 0, w, h);
  const d = id.data;
  const out = new Uint8ClampedArray(d);
  const n = parseInt(col.slice(1), 16);
  const cr = (n >> 16) & 255, cg = (n >> 8) & 255, cb = n & 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (d[i + 3] > alphaCut) continue;
    const a = (xx, yy) => xx >= 0 && yy >= 0 && xx < w && yy < h && d[(yy * w + xx) * 4 + 3] > alphaCut;
    if (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1)) { out[i] = cr; out[i + 1] = cg; out[i + 2] = cb; out[i + 3] = 255; }
  }
  const c = makeCanvas(w, h);
  c.getContext('2d').putImageData(new ImageData(out, w, h), 0, 0);
  return c;
}
// Make a solid-color silhouette of a sprite (for hit flashes)
export function silhouette(src, col = '#ffffff') {
  const c = makeCanvas(src.width, src.height);
  const x = c.getContext('2d');
  x.drawImage(src, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
  return c;
}
export function flipH(src) {
  const c = makeCanvas(src.width, src.height);
  const x = c.getContext('2d');
  x.translate(src.width, 0); x.scale(-1, 1); x.drawImage(src, 0, 0);
  return c;
}

// Iso box: base footprint w x d tiles at screen anchor (sx,sy) = top corner of footprint diamond, height h px.
export function isoBox(c, sx, sy, w, d, h, top, left, right, edge) {
  const hw = TW / 2, hh = TH / 2;
  // corners of top face
  const T = [sx, sy - h], Rr = [sx + w * hw, sy + w * hh - h], B = [sx + (w - d) * hw, sy + (w + d) * hh - h], L = [sx - d * hw, sy + d * hh - h];
  poly(c, [L, B, [B[0], B[1] + h], [L[0], L[1] + h]], left);
  poly(c, [B, Rr, [Rr[0], Rr[1] + h], [B[0], B[1] + h]], right);
  poly(c, [T, Rr, B, L], top);
  if (edge) { line(c, L[0], L[1], B[0], B[1], edge); line(c, B[0], B[1], Rr[0], Rr[1], edge); }
}
export function poly(c, pts, col) {
  // scanline fill for crisp pixel polygons
  let y0 = Infinity, y1 = -Infinity;
  for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  y0 = Math.round(y0); y1 = Math.round(y1);
  c.fillStyle = col;
  for (let y = y0; y < y1; y++) {
    const yc = y + 0.5;
    const xs = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
    }
    xs.sort((p, q) => p - q);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const xa = Math.round(xs[i]), xb = Math.round(xs[i + 1]);
      if (xb > xa) c.fillRect(xa, y, xb - xa, 1);
    }
  }
}

// ---------- Lighting ----------
const lightSprites = new Map();
function lightSprite(r, col) {
  const k = r + col;
  let s = lightSprites.get(k);
  if (s) return s;
  const R = Math.ceil(r);
  s = makeCanvas(R * 2, R); // squashed for iso
  const x = s.getContext('2d');
  // dithered radial falloff in pixel steps for a crunchy pixel-art light
  const id = x.createImageData(R * 2, R);
  const n = parseInt(col.slice(1), 16);
  const cr = (n >> 16) & 255, cg = (n >> 8) & 255, cb = n & 255;
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let yy = 0; yy < R; yy++) for (let xx = 0; xx < R * 2; xx++) {
    const dx = (xx - R + 0.5) / R, dy = (yy - R / 2 + 0.5) / (R / 2);
    const d = Math.sqrt(dx * dx + dy * dy);
    let a = clamp(1 - d, 0, 1);
    a = a * a * (3 - 2 * a);
    const q = Math.floor(a * 5 + bayer[(yy & 3) * 4 + (xx & 3)] / 16) / 5;
    const i = (yy * R * 2 + xx) * 4;
    id.data[i] = cr; id.data[i + 1] = cg; id.data[i + 2] = cb; id.data[i + 3] = Math.round(clamp(q, 0, 1) * 255);
  }
  x.putImageData(id, 0, 0);
  lightSprites.set(k, s);
  return s;
}

// darkness: 0..1, tint: hex for ambient; lights: [{sx,sy,r,col,i}]
export function renderLighting(ctx, darkness, tint, lights) {
  if (darkness <= 0.02) return;
  const L = gfx.lctx;
  L.globalCompositeOperation = 'source-over';
  L.clearRect(0, 0, gfx.W, gfx.H);
  L.globalAlpha = 1;
  L.fillStyle = tint;
  L.fillRect(0, 0, gfx.W, gfx.H);
  L.globalCompositeOperation = 'destination-out';
  for (const l of lights) {
    const s = lightSprite(Math.round(l.r / 4) * 4, '#ffffff');
    L.globalAlpha = clamp(l.i ?? 1, 0, 1);
    L.drawImage(s, Math.round(l.sx - s.width / 2), Math.round(l.sy - s.height / 2));
  }
  L.globalAlpha = 1;
  L.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = darkness;
  ctx.drawImage(gfx.light, 0, 0);
  ctx.globalAlpha = 1;
  // warm additive glow
  ctx.globalCompositeOperation = 'lighter';
  for (const l of lights) {
    if (!l.col) continue;
    const s = lightSprite(Math.round(l.r * 0.6 / 4) * 4, l.col);
    ctx.globalAlpha = 0.22 * darkness * (l.i ?? 1);
    ctx.drawImage(s, Math.round(l.sx - s.width / 2), Math.round(l.sy - s.height / 2));
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

// Tiny bitmap text for in-world numbers (damage numbers etc.). 3x5 digits font.
const DIG = {
  '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001',
  '5': '111100111001111', '6': '111100111101111', '7': '111001010010010', '8': '111101111101111', '9': '111101111001111',
  '+': '000010111010000', '-': '000000111000000', '!': '010010010000010', '%': '101001010100101', 'x': '000101010101000',
};
const numCache = new Map();
export function numSprite(str, col, big = false) {
  const k = str + col + big;
  let c = numCache.get(k);
  if (c) return c;
  const s = big ? 2 : 1;
  const w = str.length * 4 * s + 2, h = 5 * s + 2;
  c = makeCanvas(w, h);
  const x = c.getContext('2d');
  for (let pass = 0; pass < 2; pass++) {
    x.fillStyle = pass === 0 ? '#140c1c' : col;
    for (let i = 0; i < str.length; i++) {
      const g = DIG[str[i]]; if (!g) continue;
      for (let j = 0; j < 15; j++) if (g[j] === '1') {
        const gx = 1 + i * 4 * s + (j % 3) * s, gy = 1 + Math.floor(j / 3) * s;
        if (pass === 0) { for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) x.fillRect(gx + ox, gy + oy, s, s); }
        else x.fillRect(gx, gy, s, s);
      }
    }
  }
  numCache.set(k, c);
  return c;
}
