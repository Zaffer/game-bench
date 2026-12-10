// Tiny procedural pixel-art toolkit. Everything in the game is drawn with this at load time.
import { RNG } from './util.js';

export const P = {
  ink: '#1a1423', shadow: '#2b2238', black: '#0d0a12', white: '#ffffff',
  stone1: '#3d3a4a', stone2: '#5b5868', stone3: '#807d8c', stone4: '#a9a6b3', stone5: '#d2cfd9',
  wood1: '#3b2620', wood2: '#5a3a2a', wood3: '#7d5236', wood4: '#a8744a', wood5: '#cf9d68',
  g1: '#1f3d2c', g2: '#2c5a37', g3: '#3f7d3f', g4: '#63a04a', g5: '#94c55c', g6: '#c4de7c',
  b1: '#1c2a4a', b2: '#27457a', b3: '#3470b0', b4: '#4f9fd6', b5: '#86c9ea', b6: '#c2e6f5',
  s1: '#a3855a', s2: '#c9a873', s3: '#e3c98f', s4: '#f3e2b3',
  w1: '#8fa3c2', w2: '#b9c8de', w3: '#dde6f2', w4: '#f6f9fd',
  r1: '#5c1d2a', r2: '#8f2b33', r3: '#c4423a', r4: '#e56b3f', r5: '#f29a4a', r6: '#f8c96a', r7: '#fdeeb0',
  p1: '#24163a', p2: '#3c2260', p3: '#5d3491', p4: '#8a52c4', p5: '#b783e6', p6: '#dcbcf5',
  sk1: '#8a5a44', sk2: '#c08a66', sk3: '#e3b58d', sk4: '#f5d6b5',
  a1: '#2a2428', a2: '#3f373c', a3: '#5a5054', a4: '#7a6f72',
  m1: '#3a3528', m2: '#544c36', m3: '#6e6746', m4: '#8a855a',
  teal1: '#1d4a4a', teal2: '#2f7a72', teal3: '#52b3a0', teal4: '#9be0c8',
  pink: '#e58fb0', gold: '#f2c14e',
};

const colCache = new Map();
export function rgba(c) {
  let v = colCache.get(c);
  if (v) return v;
  let r = 0, g = 0, b = 0, a = 255;
  if (c[0] === '#') {
    if (c.length === 4) { r = parseInt(c[1] + c[1], 16); g = parseInt(c[2] + c[2], 16); b = parseInt(c[3] + c[3], 16); }
    else { r = parseInt(c.slice(1, 3), 16); g = parseInt(c.slice(3, 5), 16); b = parseInt(c.slice(5, 7), 16); if (c.length >= 9) a = parseInt(c.slice(7, 9), 16); }
  }
  v = [r, g, b, a];
  colCache.set(c, v);
  return v;
}
const hex2 = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
export function mix(c1, c2, t) {
  const a = rgba(c1), b = rgba(c2);
  return '#' + hex2(a[0] + (b[0] - a[0]) * t) + hex2(a[1] + (b[1] - a[1]) * t) + hex2(a[2] + (b[2] - a[2]) * t);
}
export const darken = (c, t = 0.25) => mix(c, '#140c1e', t);
export const lighten = (c, t = 0.25) => mix(c, '#fff6e0', t);

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export class PC {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.d = new Uint8ClampedArray(w * h * 4);
  }
  px(x, y, c) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const v = rgba(c), i = (y * this.w + x) * 4, d = this.d;
    if (v[3] === 255) { d[i] = v[0]; d[i + 1] = v[1]; d[i + 2] = v[2]; d[i + 3] = 255; }
    else {
      const a = v[3] / 255, ia = 1 - a;
      d[i] = v[0] * a + d[i] * ia; d[i + 1] = v[1] * a + d[i + 1] * ia; d[i + 2] = v[2] * a + d[i + 2] * ia;
      d[i + 3] = Math.max(d[i + 3], v[3]);
    }
  }
  clearPx(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4; this.d[i + 3] = 0;
  }
  get(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 0;
    return this.d[(y * this.w + x) * 4 + 3];
  }
  rect(x, y, w, h, c) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c);
  }
  hline(x, y, w, c) { for (let i = 0; i < w; i++) this.px(x + i, y, c); }
  vline(x, y, h, c) { for (let i = 0; i < h; i++) this.px(x, y + i, c); }
  line(x0, y0, x1, y1, c) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.px(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  thickLine(x0, y0, x1, y1, c, t = 2) {
    for (let i = 0; i < t; i++) for (let j = 0; j < t; j++) this.line(x0 + i, y0 + j, x1 + i, y1 + j, c);
  }
  // filled ellipse; centre may be at .5 for even sizes
  ellipse(cx, cy, rx, ry, c) {
    const x0 = Math.floor(cx - rx), x1 = Math.ceil(cx + rx), y0 = Math.floor(cy - ry), y1 = Math.ceil(cy + ry);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) this.px(x, y, c);
    }
  }
  // ellipse with a simple 3-tone shade (light from top-left)
  ball(cx, cy, rx, ry, dark, mid, light) {
    const x0 = Math.floor(cx - rx), x1 = Math.ceil(cx + rx), y0 = Math.floor(cy - ry), y1 = Math.ceil(cy + ry);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      const r = dx * dx + dy * dy;
      if (r > 1) continue;
      const l = -dx * 0.55 - dy * 0.75 + (1 - r) * 0.35;
      this.px(x, y, l > 0.55 ? light : l > -0.25 ? mid : dark);
    }
  }
  poly(pts, c) {
    let minY = Infinity, maxY = -Infinity;
    for (const p of pts) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      const xs = [];
      const sy = y + 0.5;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if ((a[1] <= sy && b[1] > sy) || (b[1] <= sy && a[1] > sy)) xs.push(a[0] + ((sy - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) this.px(x, y, c);
      }
    }
  }
  // 1px outline around opaque pixels
  outline(c = P.ink, diag = false) {
    const w = this.w, h = this.h, src = this.d.slice();
    const op = (x, y) => x >= 0 && y >= 0 && x < w && y < h && src[(y * w + x) * 4 + 3] > 128;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (op(x, y)) continue;
      if (op(x - 1, y) || op(x + 1, y) || op(x, y - 1) || op(x, y + 1) ||
        (diag && (op(x - 1, y - 1) || op(x + 1, y - 1) || op(x - 1, y + 1) || op(x + 1, y + 1)))) this.px(x, y, c);
    }
    return this;
  }
  // sprinkle pixels of colour c over existing opaque pixels inside a rect
  speckle(rng, c, density, x = 0, y = 0, w = this.w, h = this.h) {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      if (this.get(i, j) && rng.next() < density) this.px(i, j, c);
    }
  }
  // recolour: replace exact colour a with b
  replace(a, b) {
    const va = rgba(a), vb = rgba(b), d = this.d;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] && d[i] === va[0] && d[i + 1] === va[1] && d[i + 2] === va[2]) { d[i] = vb[0]; d[i + 1] = vb[1]; d[i + 2] = vb[2]; }
    }
    return this;
  }
  blit(src, dx, dy) {
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
      const i = (y * src.w + x) * 4;
      if (src.d[i + 3] < 8) continue;
      const X = dx + x, Y = dy + y;
      if (X < 0 || Y < 0 || X >= this.w || Y >= this.h) continue;
      const o = (Y * this.w + X) * 4;
      this.d[o] = src.d[i]; this.d[o + 1] = src.d[i + 1]; this.d[o + 2] = src.d[i + 2]; this.d[o + 3] = src.d[i + 3];
    }
    return this;
  }
  flipped() {
    const o = new PC(this.w, this.h);
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const i = (y * this.w + x) * 4, j = (y * this.w + (this.w - 1 - x)) * 4;
      o.d[j] = this.d[i]; o.d[j + 1] = this.d[i + 1]; o.d[j + 2] = this.d[i + 2]; o.d[j + 3] = this.d[i + 3];
    }
    return o;
  }
  clone() { const o = new PC(this.w, this.h); o.d.set(this.d); return o; }
  toCanvas() {
    const c = makeCanvas(this.w, this.h);
    c.getContext('2d').putImageData(new ImageData(this.d, this.w, this.h), 0, 0);
    return c;
  }
}

// ---- isometric helpers (tile = 32x16 diamond) -------------------------------------------
export const TW = 32, TH = 16;
export function inDiamond(x, y) { // within the 32x16 diamond at origin
  const dy = Math.abs(y - 7.5);
  return Math.abs(x - 15.5) <= 2 * (8 - dy) + 0.01;
}
// distance (in px, approx) from the diamond edge, for fringes
export function diamondEdgeDist(x, y) {
  return (1 - (Math.abs(x - 15.5) / 16 + Math.abs(y - 7.5) / 8)) * 8;
}

// Draw a raised iso block into pc: top diamond at y=oy, sides of height h below it.
// topFn(x,y) -> colour for the top; left/right colours for the faces (fn(x,y,depth) or string).
export function isoBlock(pc, ox, oy, h, topFn, leftFn, rightFn) {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) {
    if (!inDiamond(x, y)) continue;
    pc.px(ox + x, oy + y, topFn(x, y));
  }
  // side faces: below the lower edges of the diamond
  for (let x = 0; x < 32; x++) {
    // lower edge y for this column
    const dx = Math.abs(x - 15.5);
    const edge = Math.floor(7.5 + (8 - (dx - 0.01) / 2)); // last row inside diamond in this column
    for (let k = 1; k <= h; k++) {
      const c = x < 16 ? (typeof leftFn === 'function' ? leftFn(x, k) : leftFn) : (typeof rightFn === 'function' ? rightFn(x, k) : rightFn);
      pc.px(ox + x, oy + edge + k, c);
    }
  }
}

// Generic iso box (w x d tiles footprint, height hpx) drawn with flat-shaded faces; returns anchor info.
// Canvas coords: the box's ground "south" corner (front) is at (ax, ay).
export function isoBoxSize(w, d, hpx) {
  return { W: (w + d) * 16, H: (w + d) * 8 + hpx };
}
// Convert local tile coords (0..w, 0..d) + height to pixel within a box canvas whose top-left is such that
// tile corner (0,0) at ground maps to x = d*16, y = hpx.
export function isoPt(w, d, hpx, tx, ty, z = 0) {
  return [d * 16 + (tx - ty) * 16, hpx + (tx + ty) * 8 - z];
}

export function sprite(pc, ax, ay) {
  const c = pc.toCanvas ? pc.toCanvas() : pc;
  return { c, ax, ay, w: c.width, h: c.height };
}
export function flipSprite(s) {
  const c = makeCanvas(s.w, s.h);
  const g = c.getContext('2d');
  g.translate(s.w, 0); g.scale(-1, 1); g.drawImage(s.c, 0, 0);
  return { c, ax: s.w - s.ax, ay: s.ay, w: s.w, h: s.h };
}
const tintCache = new WeakMap();
export function tinted(s, color) {
  let m = tintCache.get(s.c);
  if (!m) { m = new Map(); tintCache.set(s.c, m); }
  let t = m.get(color);
  if (t) return t;
  const c = makeCanvas(s.w, s.h);
  const g = c.getContext('2d');
  g.drawImage(s.c, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color; g.fillRect(0, 0, s.w, s.h);
  t = { c, ax: s.ax, ay: s.ay, w: s.w, h: s.h };
  m.set(color, t);
  return t;
}

// ---- bitmap font (3x5, variable width) ---------------------------------------------------
const FONT = {
  '0': ['111', '101', '101', '101', '111'], '1': ['01', '11', '01', '01', '01'], '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '011', '001', '111'], '4': ['101', '101', '111', '001', '001'], '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'], '7': ['111', '001', '010', '010', '010'], '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'],
  A: ['010', '101', '111', '101', '101'], B: ['110', '101', '110', '101', '110'], C: ['011', '100', '100', '100', '011'],
  D: ['110', '101', '101', '101', '110'], E: ['111', '100', '110', '100', '111'], F: ['111', '100', '110', '100', '100'],
  G: ['0111', '1000', '1011', '1001', '0111'], H: ['101', '101', '111', '101', '101'], I: ['111', '010', '010', '010', '111'],
  J: ['001', '001', '001', '101', '010'], K: ['101', '101', '110', '101', '101'], L: ['100', '100', '100', '100', '111'],
  M: ['10001', '11011', '10101', '10001', '10001'], N: ['1001', '1101', '1011', '1001', '1001'], O: ['010', '101', '101', '101', '010'],
  P: ['110', '101', '110', '100', '100'], Q: ['0110', '1001', '1001', '1010', '0101'], R: ['110', '101', '110', '101', '101'],
  S: ['011', '100', '010', '001', '110'], T: ['111', '010', '010', '010', '010'], U: ['101', '101', '101', '101', '111'],
  V: ['101', '101', '101', '101', '010'], W: ['10001', '10001', '10101', '11011', '10001'], X: ['101', '101', '010', '101', '101'],
  Y: ['101', '101', '010', '010', '010'], Z: ['111', '001', '010', '100', '111'],
  '!': ['1', '1', '1', '0', '1'], '?': ['111', '001', '010', '000', '010'], '+': ['000', '010', '111', '010', '000'],
  '-': ['000', '000', '111', '000', '000'], '.': ['0', '0', '0', '0', '1'], ',': ['00', '00', '00', '01', '10'],
  ':': ['0', '1', '0', '1', '0'], '%': ['101', '001', '010', '100', '101'], "'": ['1', '1', '0', '0', '0'],
  '/': ['001', '001', '010', '100', '100'], ' ': ['00', '00', '00', '00', '00'], '*': ['101', '010', '101', '000', '000'],
  '>': ['100', '010', '001', '010', '100'], '<': ['001', '010', '100', '010', '001'], '(': ['01', '10', '10', '10', '01'], ')': ['10', '01', '01', '01', '10'],
};
const textCache = new Map();
export function textSprite(str, color = '#ffffff', outline = P.ink, scale = 1) {
  const key = str + '|' + color + '|' + outline + '|' + scale;
  let s = textCache.get(key);
  if (s) return s;
  str = String(str).toUpperCase();
  let w = 0;
  for (const ch of str) w += (FONT[ch] || FONT['?'])[0].length + 1;
  w = Math.max(1, w - 1);
  const pc = new PC((w + 2) * scale, 7 * scale);
  let x = 1;
  for (const ch of str) {
    const g = FONT[ch] || FONT['?'];
    for (let r = 0; r < 5; r++) for (let i = 0; i < g[r].length; i++) {
      if (g[r][i] === '1') pc.rect((x + i) * scale, (1 + r) * scale, scale, scale, color);
    }
    x += g[0].length + 1;
  }
  if (outline) pc.outline(outline, true);
  s = sprite(pc, Math.floor(pc.w / 2), pc.h);
  if (textCache.size > 600) textCache.clear();
  textCache.set(key, s);
  return s;
}

export { RNG };
