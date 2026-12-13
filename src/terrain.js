// Ground types, per-pixel ground texturing baked into chunk canvases, and prop sprites.
import { makeCanvas, outline, shade, ellipse, rect, line, isoBox, poly, diamond, px as dot, mix } from './gfx.js';
import { hash2, vnoise, rng, TW, TH, clamp } from './util.js';

export const T = {
  VOID: 0, GRASS: 1, FOREST: 2, DIRT: 3, SAND: 4, SHALLOW: 5, DEEP: 6, MUD: 7, STONE: 8, COBBLE: 9, ASH: 10, BASALT: 11,
  LAVA: 12, SOIL: 13, GLOAM: 14, WOOD: 15, MOSS: 16, SNOW: 17, RUNE: 18,
};
// walk: 0 walkable, 1 blocked (water/lava/void: projectiles pass)
export const GROUND = [
  { n: 'void', c: ['#0d0a14', '#120e1a', '#0a0810'], walk: 1, hard: 1 },
  { n: 'grass', c: ['#5b9a3d', '#4f8b36', '#69aa45', '#437a30'], walk: 0 },
  { n: 'forest', c: ['#3d6b35', '#35602f', '#46783b', '#2c5029'], walk: 0 },
  { n: 'dirt', c: ['#9b7b4d', '#8a6b41', '#ab8b5b', '#76593a'], walk: 0 },
  { n: 'sand', c: ['#d4bf85', '#c7b077', '#e0cd96', '#b89f68'], walk: 0 },
  { n: 'shallow', c: ['#3f7d78', '#387270', '#4b8c86', '#2f6463'], walk: 0, water: 1 },
  { n: 'deep', c: ['#21495c', '#1c4153', '#285368', '#173949'], walk: 1, water: 1 },
  { n: 'mud', c: ['#5d5a3b', '#524f33', '#686544', '#46432c'], walk: 0 },
  { n: 'stone', c: ['#6b6872', '#5e5b66', '#77747f', '#4f4c57'], walk: 0, hard: 1 },
  { n: 'cobble', c: ['#8c8379', '#7a7067', '#9b938a', '#665c54'], walk: 0, hard: 1 },
  { n: 'ash', c: ['#5a4f4f', '#4f4545', '#655959', '#433a3a'], walk: 0 },
  { n: 'basalt', c: ['#3b3541', '#332e39', '#453e4b', '#2a2530'], walk: 0 },
  { n: 'lava', c: ['#e2562c', '#c9421f', '#f7823a', '#ffc04a'], walk: 1, lava: 1 },
  { n: 'soil', c: ['#6b4a2e', '#5b3e26', '#7a5636', '#4b321f'], walk: 0, hard: 1 },
  { n: 'gloam', c: ['#2c2237', '#251c2f', '#352a42', '#1d1626'], walk: 0 },
  { n: 'wood', c: ['#8a5e36', '#7a512e', '#99693d', '#5e3f24'], walk: 0, hard: 1 },
  { n: 'moss', c: ['#55705a', '#4b6450', '#617d65', '#3d5442'], walk: 0, hard: 1 },
  { n: 'snow', c: ['#d9e2ea', '#c9d3de', '#e8eef3', '#b3bfcc'], walk: 0 },
  { n: 'rune', c: ['#4a3f5e', '#3f3550', '#57496e', '#33293f'], walk: 0, hard: 1 },
];

// ---------- chunk baking ----------
export const CH = 16;
export function chunkOrigin(cx, cy) {
  const x0 = cx * CH, y0 = cy * CH;
  return [(x0 - (y0 + CH)) * (TW / 2), (x0 + y0) * (TH / 2)];
}

export function bakeChunk(level, cx, cy) {
  const W = CH * TW, H = CH * TH + 1;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  const id = ctx.createImageData(W, H);
  const d = id.data;
  const [ox, oy] = chunkOrigin(cx, cy);
  const x0 = cx * CH, y0 = cy * CH, x1 = x0 + CH, y1 = y0 + CH;
  const seed = level.seed | 0;
  const colCache = {};
  const rgb = (hex) => colCache[hex] || (colCache[hex] = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]);
  for (let py = 0; py < H; py++) {
    const gy = oy + py + 0.5;
    for (let pxl = 0; pxl < W; pxl++) {
      const gx = ox + pxl + 0.5;
      const a = gx / (TW / 2), b = gy / (TH / 2);
      const wx = (a + b) / 2, wy = (b - a) / 2;
      if (wx < x0 || wx >= x1 || wy < y0 || wy >= y1) continue;
      const col = groundPixel(level, wx, wy, ox + pxl, oy + py, seed);
      if (!col) continue;
      const [r, g, bb] = rgb(col);
      const i = (py * W + pxl) * 4;
      d[i] = r; d[i + 1] = g; d[i + 2] = bb; d[i + 3] = 255;
    }
  }
  ctx.putImageData(id, 0, 0);
  // decals (flat painted details per tile)
  for (let ty = y0; ty < y1; ty++) for (let tx = x0; tx < x1; tx++) {
    const dec = level.decal ? level.decal[ty * level.w + tx] : 0;
    if (!dec) continue;
    const sx = (tx - ty) * (TW / 2) - ox, sy = (tx + ty) * (TH / 2) - oy;
    drawDecal(ctx, dec, sx, sy + TH / 2, hash2(tx, ty, 9));
  }
  return c;
}

function typeAt(level, x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  if (xi < 0 || yi < 0 || xi >= level.w || yi >= level.h) return 0;
  return level.ground[yi * level.w + xi];
}

function groundPixel(level, wx, wy, gx, gy, seed) {
  const base = typeAt(level, wx, wy);
  let t = base;
  if (!GROUND[base].hard) {
    // organic boundary wobble
    const nx = vnoise(wx * 2.3, wy * 2.3, seed + 3) - 0.5, ny = vnoise(wx * 2.3 + 40, wy * 2.3, seed + 5) - 0.5;
    const t2 = typeAt(level, wx + nx * 0.8, wy + ny * 0.8);
    if (!GROUND[t2].hard) t = t2;
  }
  const G = GROUND[t].c;
  const h = hash2(gx, gy, 7);
  const n = vnoise(wx * 0.9, wy * 0.9, seed + 11);
  switch (t) {
    case T.GRASS: case T.FOREST: {
      let c = n > 0.55 ? G[2] : n < 0.35 ? G[1] : G[0];
      const bl = hash2(gx, gy >> 1, 3);
      if (bl < 0.07) c = G[2];
      else if (bl > 0.95) c = G[3];
      if (t === T.FOREST && vnoise(wx * 1.7, wy * 1.7, seed + 21) > 0.68) c = h < 0.5 ? '#6b5a32' : '#5a4b2b';
      if (t === T.GRASS && h < 0.0025) c = ['#f2ead2', '#f5d25a', '#e88fb0', '#9fd0f0'][Math.floor(h * 1600) % 4];
      return edgeShade(level, wx, wy, c, t);
    }
    case T.SHALLOW: case T.DEEP: {
      let c = n > 0.55 ? G[2] : G[0];
      if (((gy + Math.floor(vnoise(wx * 3, wy * 3, seed) * 6)) % 7 === 0) && h < 0.6) c = G[2];
      if (h > 0.985) c = shade(G[2], 0.25);
      // bank: land just behind (screen-up) the water
      const up = typeAt(level, ...scr(wx, wy, 0, -3));
      if (!GROUND[up].water && up !== T.VOID) return t === T.DEEP ? '#3d2f25' : '#4e4a33';
      const up2 = typeAt(level, ...scr(wx, wy, 0, -5));
      if (!GROUND[up2].water && up2 !== T.VOID) return t === T.DEEP ? '#173949' : '#2f6463';
      // foam along shores
      if (!GROUND[typeAt(level, ...scr(wx, wy, 0, 1))].water || !GROUND[typeAt(level, ...scr(wx, wy, 2, 0))].water || !GROUND[typeAt(level, ...scr(wx, wy, -2, 0))].water) return h < 0.7 ? '#a9d6cc' : G[2];
      if (t === T.SHALLOW && hash2(gx >> 1, gy, 13) < 0.02) return '#5c7a46';
      return c;
    }
    case T.LAVA: {
      const k = vnoise(wx * 2.2, wy * 2.2, seed + 9);
      let c = k > 0.62 ? G[3] : k > 0.48 ? G[2] : k < 0.3 ? '#8a2b1c' : G[0];
      const up = typeAt(level, ...scr(wx, wy, 0, -3));
      if (up !== T.LAVA) return '#2a2025';
      return c;
    }
    case T.VOID: {
      const up = typeAt(level, ...scr(wx, wy, 0, -4));
      if (up !== T.VOID) return hash2(gx, gy, 1) < 0.5 ? '#2a2030' : '#231a29';
      return h < 0.01 ? '#2b2440' : G[0];
    }
    case T.STONE: case T.RUNE: case T.MOSS: {
      const fx = wx - Math.floor(wx), fy = wy - Math.floor(wy);
      const tv = hash2(Math.floor(wx), Math.floor(wy), seed);
      let c = tv < 0.3 ? G[1] : tv > 0.8 ? G[2] : G[0];
      if (fx < 0.06 || fy < 0.06) c = G[3];
      else if (fx > 0.94 || fy > 0.94) c = shade(c, 0.08);
      else if (h < 0.03) c = G[3];
      if (t === T.MOSS && vnoise(wx * 1.4, wy * 1.4, seed + 2) > 0.6) c = h < 0.5 ? '#5e8a4a' : '#4f7a40';
      if (t === T.RUNE && Math.abs(vnoise(wx * 0.8, wy * 0.8, seed + 4) - 0.5) < 0.015) c = '#9b7bd0';
      return c;
    }
    case T.COBBLE: {
      const sx = wx * 2.2, sy = wy * 2.2 + (Math.floor(wx * 2.2) & 1) * 0.5;
      const fx = sx - Math.floor(sx), fy = sy - Math.floor(sy);
      const tv = hash2(Math.floor(sx), Math.floor(sy), seed);
      let c = tv < 0.33 ? G[1] : tv > 0.7 ? G[2] : G[0];
      if (fx < 0.12 || fy < 0.12) c = G[3];
      else if (fx < 0.24 && fy > 0.2) c = shade(c, 0.1);
      return c;
    }
    case T.SOIL: {
      const f = (wx * 3) % 1;
      let c = f < 0.3 ? G[3] : f < 0.45 ? G[1] : G[0];
      if (h < 0.04) c = G[2];
      return c;
    }
    case T.WOOD: {
      const f = (wy * 4) % 1;
      let c = f < 0.12 ? G[3] : hash2(Math.floor(wy * 4), Math.floor(wx * 1.3 + Math.floor(wy * 4) * 0.5), 2) < 0.5 ? G[0] : G[1];
      if (h < 0.03) c = G[2];
      return c;
    }
    case T.GLOAM: {
      let c = n > 0.55 ? G[2] : n < 0.35 ? G[1] : G[0];
      const v = Math.abs(vnoise(wx * 1.1, wy * 1.1, seed + 31) - 0.5);
      if (v < 0.018) c = '#7b55a8'; else if (v < 0.03) c = '#4a3563';
      if (h < 0.004) c = '#b58ae0';
      return c;
    }
    case T.ASH: case T.BASALT: {
      let c = n > 0.55 ? G[2] : n < 0.35 ? G[1] : G[0];
      if (h < 0.05) c = G[3]; else if (h > 0.97) c = G[2];
      if (t === T.BASALT && Math.abs(vnoise(wx * 1.3, wy * 1.3, seed + 7) - 0.5) < 0.012) c = '#c9542b';
      return c;
    }
    default: {
      let c = n > 0.58 ? G[2] : n < 0.35 ? G[1] : G[0];
      if (h < 0.04) c = G[3]; else if (h > 0.97) c = G[2];
      return edgeShade(level, wx, wy, c, t);
    }
  }
}
// screen-pixel offset -> world offset
function scr(wx, wy, dx, dy) { const a = dx / 16, b = dy / 8; return [wx + (a + b) / 2, wy + (b - a) / 2]; }
function edgeShade(level, wx, wy, c, t) {
  // darken land pixels right behind a water edge (gives raised-land feel)
  return c;
}

// ---------- decals (baked into chunks) ----------
function drawDecal(c, dec, sx, sy, h) {
  switch (dec) {
    case 1: // flowers
      for (let i = 0; i < 4; i++) { const a = hash2(sx + i, sy, 1); dot(c, sx - 8 + a * 16, sy - 3 + hash2(i, sy, 2) * 6, ['#f2ead2', '#f5d25a', '#e88fb0'][i % 3]); }
      break;
    case 2: // pebbles
      for (let i = 0; i < 3; i++) { const a = hash2(sx + i, sy, 3); rect(c, sx - 8 + a * 16, sy - 2 + hash2(i, sy, 4) * 4, 2, 1, '#7d7a72'); }
      break;
    case 3: // bones
      line(c, sx - 4, sy, sx + 3, sy - 2, '#d9d2bd'); dot(c, sx - 5, sy, '#e9e2cd'); dot(c, sx + 4, sy - 2, '#e9e2cd');
      break;
    case 4: // cracks (gloam)
      line(c, sx - 6, sy - 1, sx, sy + 1, '#7b55a8'); line(c, sx, sy + 1, sx + 5, sy - 2, '#7b55a8');
      break;
    case 5: // scorch
      ellipse(c, sx, sy, 6, 3, '#2e2626');
      break;
    case 6: // path stones
      rect(c, sx - 5, sy - 1, 3, 2, '#b8a27a'); rect(c, sx + 2, sy + 1, 3, 2, '#b8a27a');
      break;
    case 7: // rune circle
      for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; dot(c, sx + Math.cos(a) * 12, sy + Math.sin(a) * 6, '#9b7bd0'); }
      break;
  }
}

// ---------- prop sprites ----------
// Each returns {c: canvas, ax, ay} where (ax,ay) is the anchor pixel (tile center on ground).
const propCache = new Map();
export function propSprite(type, variant = 0) {
  const k = type + ':' + variant;
  let s = propCache.get(k);
  if (!s) { s = makeProp(type, variant); propCache.set(k, s); }
  return s;
}

function canvasFor(w, h) { const c = makeCanvas(w, h); return [c, c.getContext('2d')]; }
function finish(c, ax, ay, ol = true) { return { c: ol ? outline(c) : c, ax, ay }; }

function blob(x, cx, cy, r, ry, cols, r2) {
  // shaded round canopy: dark base, mid, highlight top-left
  ellipse(x, cx, cy, r, ry, cols[0]);
  ellipse(x, cx - r * 0.12, cy - ry * 0.15, r * 0.85, ry * 0.8, cols[1]);
  ellipse(x, cx - r * 0.3, cy - ry * 0.38, r * 0.45, ry * 0.4, cols[2]);
  // leafy speckle
  for (let i = 0; i < r * 3; i++) {
    const a = r2() * Math.PI * 2, d = Math.sqrt(r2());
    const px = cx + Math.cos(a) * r * d * 0.9, py = cy + Math.sin(a) * ry * d * 0.9;
    dot(x, px, py, r2() < 0.5 ? cols[0] : cols[2]);
  }
}

function makeProp(type, v) {
  const r = rng(hash2(v, type.length, 77) * 1e9);
  switch (type) {
    case 'oak': {
      const [c, x] = canvasFor(44, 58);
      rect(x, 20, 34, 5, 20, '#5e4027'); rect(x, 20, 34, 2, 20, '#76512f'); rect(x, 18, 51, 9, 3, '#5e4027');
      const g = v % 3 === 0 ? ['#2f5a2a', '#3f7a35', '#5f9c45'] : v % 3 === 1 ? ['#33602c', '#47853a', '#6aab4b'] : ['#2b5328', '#3b7132', '#579140'];
      blob(x, 22, 24, 17, 15, g, r);
      blob(x, 14, 30, 9, 7, g, r); blob(x, 30, 29, 10, 8, g, r);
      return finish(c, 22, 54);
    }
    case 'pine': {
      const [c, x] = canvasFor(30, 64);
      rect(x, 13, 50, 4, 11, '#4e3522');
      const g = ['#1f4433', '#2c5d45', '#3f7a58'];
      for (let i = 0; i < 4; i++) {
        const y = 12 + i * 10, w = 5 + i * 3.2;
        poly(x, [[15, y - 8], [15 + w, y + 8], [15 - w, y + 8]], g[0]);
        poly(x, [[15, y - 7], [15 + w * 0.5, y + 6], [15 - w + 1, y + 7]], g[1]);
        poly(x, [[14, y - 5], [14, y + 3], [15 - w * 0.6, y + 5]], g[2]);
      }
      if (v % 2) for (let i = 0; i < 8; i++) dot(x, 8 + r() * 14, 10 + r() * 38, '#e8f0f2');
      return finish(c, 15, 60);
    }
    case 'birch': {
      const [c, x] = canvasFor(34, 56);
      rect(x, 15, 26, 4, 28, '#e6e0d2'); for (let i = 0; i < 5; i++) rect(x, 15 + (i % 2) * 2, 28 + i * 5, 2, 1, '#3b3530');
      blob(x, 17, 20, 13, 14, ['#6c8a2c', '#8fad3a', '#c1d15a'], r);
      return finish(c, 17, 53);
    }
    case 'willow': {
      const [c, x] = canvasFor(48, 56);
      rect(x, 21, 30, 6, 22, '#4a3b2a'); rect(x, 21, 30, 2, 22, '#5c4a35');
      blob(x, 24, 22, 20, 13, ['#2f4f3a', '#466e4c', '#6a9468'], r);
      for (let i = 0; i < 14; i++) { const sx = 6 + i * 2.6 + r() * 2; line(x, sx, 24 + r() * 6, sx + r() * 2 - 1, 36 + r() * 12, i % 2 ? '#3a5d43' : '#577f57'); }
      return finish(c, 24, 52);
    }
    case 'deadtree': {
      const [c, x] = canvasFor(36, 50);
      const col = v % 2 ? '#3a2f2c' : '#4b3c35';
      rect(x, 16, 18, 4, 30, col);
      line(x, 17, 26, 7, 14, col); line(x, 7, 14, 5, 8, col); line(x, 19, 22, 29, 10, col); line(x, 29, 10, 31, 4, col);
      line(x, 18, 18, 16, 5, col); line(x, 24, 18, 26, 14, col); line(x, 10, 18, 9, 20, col);
      return finish(c, 18, 47);
    }
    case 'shroom': { // giant mushroom (forest)
      const [c, x] = canvasFor(36, 44);
      rect(x, 15, 20, 6, 20, '#e8dcc0'); rect(x, 15, 20, 2, 20, '#fff6e0');
      const cap = v % 2 ? ['#7a2b4a', '#a53e63', '#d0668c'] : ['#2b4a7a', '#3e63a5', '#6a8ed0'];
      ellipse(x, 18, 16, 16, 9, cap[0]); ellipse(x, 17, 14, 14, 7, cap[1]); ellipse(x, 13, 11, 6, 3, cap[2]);
      for (let i = 0; i < 5; i++) ellipse(x, 6 + r() * 24, 10 + r() * 8, 1.5, 1, '#f4ecd8');
      rect(x, 4, 21, 28, 2, cap[0]);
      return finish(c, 18, 40);
    }
    case 'charred': {
      const [c, x] = canvasFor(32, 48);
      rect(x, 14, 14, 4, 30, '#221c1e'); line(x, 15, 22, 6, 12, '#221c1e'); line(x, 17, 18, 26, 9, '#221c1e');
      for (let i = 0; i < 3; i++) dot(x, 14 + r() * 4, 18 + r() * 24, '#e2562c');
      return finish(c, 16, 45);
    }
    case 'bush': {
      const [c, x] = canvasFor(26, 18);
      const g = v % 3 === 2 ? ['#2f5a2a', '#4a8238', '#7aaa52'] : ['#2f5a2a', '#3f7a35', '#5f9c45'];
      blob(x, 13, 10, 11, 7, g, r);
      if (v % 3 === 1) for (let i = 0; i < 4; i++) dot(x, 5 + r() * 16, 5 + r() * 8, '#d6304a');
      return finish(c, 13, 15);
    }
    case 'reeds': {
      const [c, x] = canvasFor(18, 20);
      for (let i = 0; i < 7; i++) { const sx = 3 + i * 2; line(x, sx, 18, sx + (r() * 4 - 2), 4 + r() * 6, i % 2 ? '#6d7d3a' : '#87974a'); }
      rect(x, 5, 4, 2, 4, '#6b4a2e'); rect(x, 11, 6, 2, 4, '#6b4a2e');
      return finish(c, 9, 17);
    }
    case 'grass': {
      const [c, x] = canvasFor(16, 12);
      for (let i = 0; i < 6; i++) { const sx = 2 + i * 2.2; line(x, sx, 11, sx + (r() * 3 - 1.5), 3 + r() * 4, i % 2 ? '#4f8b36' : '#6fb446'); }
      return { c, ax: 8, ay: 10 };
    }
    case 'rock': {
      const [c, x] = canvasFor(22, 16);
      const g = ['#55525c', '#6e6b76', '#8e8b96'];
      ellipse(x, 11, 9, 9, 6, g[0]); ellipse(x, 10, 8, 7, 5, g[1]); ellipse(x, 8, 6, 3, 2, g[2]);
      return finish(c, 11, 12);
    }
    case 'boulder': {
      const [c, x] = canvasFor(36, 30);
      const g = v % 2 ? ['#4e4a55', '#67636f', '#85818d'] : ['#4a4c42', '#626656', '#7f846f'];
      ellipse(x, 18, 18, 16, 11, g[0]); ellipse(x, 16, 15, 13, 9, g[1]); ellipse(x, 12, 11, 6, 4, g[2]);
      line(x, 18, 10, 22, 20, g[0]);
      if (v % 3 === 0) { ellipse(x, 22, 9, 6, 2, '#5f9c45'); }
      return finish(c, 18, 24);
    }
    case 'crystal': {
      const [c, x] = canvasFor(24, 32);
      const g = v % 2 ? ['#5a3c8c', '#8a63c9', '#d2b8ff'] : ['#2b6b8c', '#49a1c9', '#b8f0ff'];
      poly(x, [[12, 2], [17, 12], [15, 28], [9, 28], [7, 12]], g[0]);
      poly(x, [[12, 2], [12, 28], [9, 28], [7, 12]], g[1]);
      line(x, 11, 5, 9, 14, g[2]);
      poly(x, [[5, 14], [8, 20], [7, 29], [3, 29], [2, 20]], g[0]);
      poly(x, [[19, 16], [22, 22], [20, 29], [16, 29], [16, 22]], g[1]);
      return finish(c, 12, 28);
    }
    case 'stump': {
      const [c, x] = canvasFor(20, 16);
      rect(x, 4, 6, 12, 7, '#5e4027'); ellipse(x, 10, 6, 6, 3, '#a58156'); ellipse(x, 10, 6, 3, 1, '#7a5a3a');
      return finish(c, 10, 12);
    }
    case 'pillar': { // ruined pillar
      const [c, x] = canvasFor(20, 44);
      const h = 18 + (v % 3) * 7;
      rect(x, 4, 40 - h, 12, h, '#7b7884'); rect(x, 4, 40 - h, 4, h, '#918e9a'); rect(x, 13, 40 - h, 3, h, '#5e5b66');
      rect(x, 2, 38, 16, 4, '#6b6872');
      if (v % 2) { ellipse(x, 8, 40 - h + 4, 4, 2, '#5f9c45'); }
      return finish(c, 10, 40);
    }
    case 'fence': { // along x axis
      const [c, x] = canvasFor(36, 22);
      line(x, 2, 10, 34, 26 - 10, '#8a5e36'); line(x, 2, 6, 34, 22 - 10, '#8a5e36');
      for (let i = 0; i < 3; i++) rect(x, 3 + i * 14, 3 + i * 7 - 2, 3, 11, '#6e4a2a');
      return finish(c, 18, 14);
    }
    case 'fencey': { // along y axis
      const [c, x] = canvasFor(36, 22);
      line(x, 34, 10, 2, 16, '#8a5e36'); line(x, 34, 6, 2, 12, '#8a5e36');
      for (let i = 0; i < 3; i++) rect(x, 31 - i * 14, 3 + i * 7 - 2, 3, 11, '#6e4a2a');
      return finish(c, 18, 14);
    }
    case 'lamp': {
      const [c, x] = canvasFor(12, 34);
      rect(x, 5, 8, 2, 24, '#3b3530'); rect(x, 2, 4, 8, 6, '#3b3530'); rect(x, 3, 5, 6, 4, '#ffd36b'); rect(x, 4, 5, 2, 2, '#fff2c0');
      rect(x, 3, 30, 6, 2, '#3b3530');
      return finish(c, 6, 31);
    }
    case 'barrel': {
      const [c, x] = canvasFor(14, 18);
      rect(x, 2, 3, 10, 13, '#7a512e'); rect(x, 2, 3, 3, 13, '#99693d'); rect(x, 2, 5, 10, 1, '#4a3a2e'); rect(x, 2, 12, 10, 1, '#4a3a2e');
      ellipse(x, 7, 3, 5, 1.5, '#5e3f24');
      return finish(c, 7, 15);
    }
    case 'crate': {
      const [c, x] = canvasFor(30, 28);
      isoBox(x, 15, 6, 0.7, 0.7, 12, '#b08050', '#8a5e36', '#6e4a2a', '#5e3f24');
      return finish(c, 15, 17);
    }
    case 'sign': {
      const [c, x] = canvasFor(18, 22);
      rect(x, 8, 8, 2, 13, '#5e4027'); rect(x, 2, 3, 14, 7, '#99693d'); rect(x, 4, 5, 10, 1, '#5e3f24'); rect(x, 4, 7, 7, 1, '#5e3f24');
      return finish(c, 9, 20);
    }
    case 'bones': {
      const [c, x] = canvasFor(20, 12);
      ellipse(x, 6, 6, 3, 2.5, '#e9e2cd'); dot(x, 5, 6, '#3b3530'); dot(x, 7, 6, '#3b3530');
      line(x, 9, 8, 17, 6, '#d9d2bd'); line(x, 11, 10, 16, 10, '#d9d2bd');
      return finish(c, 10, 9);
    }
    case 'tent': {
      const [c, x] = canvasFor(44, 34);
      poly(x, [[22, 4], [42, 28], [2, 28]], v % 2 ? '#8c3a3a' : '#3a5a8c');
      poly(x, [[22, 4], [22, 28], [2, 28]], v % 2 ? '#a54a4a' : '#4a6fa5');
      poly(x, [[22, 12], [27, 28], [17, 28]], '#2a2025');
      return finish(c, 22, 28);
    }
    case 'gloamspire': {
      const [c, x] = canvasFor(28, 56);
      poly(x, [[14, 2], [22, 50], [6, 50]], '#241b2e'); poly(x, [[14, 2], [14, 50], [6, 50]], '#352a42');
      line(x, 14, 8, 12, 44, '#7b55a8'); dot(x, 13, 20, '#d2b8ff'); dot(x, 12, 34, '#d2b8ff');
      return finish(c, 14, 50);
    }
    case 'cart': {
      const [c, x] = canvasFor(40, 30);
      isoBox(x, 20, 6, 1, 0.6, 9, '#99693d', '#7a512e', '#5e3f24');
      ellipse(x, 10, 22, 4, 4, '#3b3530'); ellipse(x, 10, 22, 2, 2, '#8a5e36');
      ellipse(x, 28, 24, 4, 4, '#3b3530'); ellipse(x, 28, 24, 2, 2, '#8a5e36');
      return finish(c, 20, 22);
    }
    case 'well': {
      const [c, x] = canvasFor(34, 40);
      ellipse(x, 17, 30, 13, 7, '#6b6872'); ellipse(x, 17, 28, 13, 7, '#8e8b96'); ellipse(x, 17, 28, 9, 4, '#1a2a33');
      rect(x, 5, 6, 2, 22, '#5e4027'); rect(x, 27, 6, 2, 22, '#5e4027'); poly(x, [[17, 0], [32, 8], [2, 8]], '#8c3a3a');
      return finish(c, 17, 30);
    }
    case 'anvil': {
      const [c, x] = canvasFor(22, 16);
      rect(x, 4, 4, 14, 4, '#4a4a55'); rect(x, 2, 4, 3, 2, '#4a4a55'); rect(x, 8, 8, 6, 5, '#3a3a44'); rect(x, 5, 4, 12, 1, '#7a7a88');
      return finish(c, 11, 13);
    }
    case 'haybale': {
      const [c, x] = canvasFor(30, 24);
      isoBox(x, 15, 4, 0.7, 0.6, 9, '#e0c060', '#c8a848', '#a88a38');
      return finish(c, 15, 15);
    }
    case 'torch': {
      const [c, x] = canvasFor(10, 24);
      rect(x, 4, 8, 2, 14, '#5e4027'); rect(x, 3, 4, 4, 4, '#3b3530');
      return finish(c, 5, 21);
    }
    case 'brazier': {
      const [c, x] = canvasFor(18, 20);
      rect(x, 4, 8, 10, 4, '#4a4a55'); rect(x, 6, 12, 2, 6, '#3a3a44'); rect(x, 10, 12, 2, 6, '#3a3a44'); rect(x, 5, 8, 8, 1, '#7a7a88');
      return finish(c, 9, 17);
    }
    case 'stalag': {
      const [c, x] = canvasFor(20, 30);
      const g = ['#3b3541', '#524a5a', '#6b6274'];
      poly(x, [[10, 2], [17, 27], [3, 27]], g[0]); poly(x, [[10, 2], [10, 27], [3, 27]], g[1]); line(x, 9, 6, 6, 22, g[2]);
      return finish(c, 10, 26);
    }
    case 'ruinwall': {
      const [c, x] = canvasFor(36, 40);
      isoBox(x, 18, 10, 1, 0.4, 14 + (v % 3) * 6, '#8e8b96', '#6e6b76', '#55525c', '#46434d');
      if (v % 2) ellipse(x, 12, 12, 5, 2, '#5f9c45');
      return finish(c, 18, 28);
    }
  }
  const [c] = canvasFor(4, 4);
  return { c, ax: 2, ay: 2 };
}

// palisade: a cluster of sharpened vertical logs filling the tile
function palisadeSprite(v) {
  const [c, x] = canvasFor(36, 46);
  const rr = rng(v * 131 + 7);
  const pts = [];
  // logs along the tile diamond, back to front so front logs overlap
  for (let i = 0; i < 9; i++) {
    const u = (i % 3) / 2, w = Math.floor(i / 3) / 2;
    pts.push([u, w]);
  }
  pts.sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]));
  for (const [u, w] of pts) {
    const gx = 18 + (u - w) * 12, gy = 34 + (u + w) * 6 - 6;
    const h = 22 + Math.floor(rr() * 6);
    const col = rr() < 0.5 ? '#8a5e36' : '#7a512e';
    rect(x, gx - 2, gy - h, 5, h, col);
    rect(x, gx - 2, gy - h, 1, h, '#a87a4a');
    rect(x, gx + 2, gy - h, 1, h, '#5e3f24');
    poly(x, [[gx - 2, gy - h], [gx + 0.5, gy - h - 4], [gx + 3, gy - h]], '#c8a070');
    rect(x, gx - 2, gy - h + 6, 5, 1, '#4a3020');
  }
  return { c: outline(c), ax: 18, ay: 37 };
}
// ---------- wall blocks (iso cubes) ----------
// block kinds: 1 rock, 2 cliff (biome tinted), 3 dungeon wall, 4 palisade, 5 hedge, 6 ice, 7 gloam wall, 8 house wall
export const BLOCKS = {
  1: { h: 22, top: '#7a7782', left: '#5e5b66', right: '#4b4852', edge: '#8e8b96' },
  2: { h: 26, top: '#5f9c45', left: '#6e5a44', right: '#584635', edge: '#7aaa52', grassTop: 1 },
  3: { h: 30, top: '#4a4652', left: '#3a3641', right: '#2e2a34', edge: '#5a5562', brick: 1 },
  4: { h: 22, top: '#a07850', left: '#8a5e36', right: '#6e4a2a', edge: '#b08a5a', logs: 1 },
  5: { h: 16, top: '#4a8238', left: '#35602f', right: '#2c5029', edge: '#5f9c45' },
  6: { h: 24, top: '#c9d3de', left: '#8aa4bd', right: '#6f8aa5', edge: '#e8eef3' },
  7: { h: 28, top: '#3a2c48', left: '#2a2035', right: '#1f1828', edge: '#6a4c8c', glow: 1 },
  8: { h: 26, top: '#3d3542', left: '#4a3a30', right: '#3a2d25', edge: '#56493f' },
  9: { h: 26, top: '#504548', left: '#3b3236', right: '#2e272b', edge: '#62565a' }, // basalt cliff
  10: { h: 26, top: '#4b6b45', left: '#4a4a3c', right: '#3a3a2f', edge: '#5d7d55' }, // fen bank
};
const blockCache = new Map();
export function blockSprite(kind, v = 0, topCol) {
  const k = kind + ':' + v + ':' + (topCol || '');
  let s = blockCache.get(k);
  if (s) return s;
  if (kind === 4) { s = palisadeSprite(v); blockCache.set(k, s); return s; }
  const B = BLOCKS[kind] || BLOCKS[1];
  const h = B.h + (v % 3) * 2;
  const [c, x] = canvasFor(34, 18 + h);
  const top = topCol || B.top;
  x.translate(1, 1);
  isoBox(x, 16, h, 1, 1, h, top, B.left, B.right, B.edge);
  const rr = rng(v * 977 + kind);
  if (B.brick) {
    for (let yy = h - 4; yy > 0; yy -= 6) { line(x, 0, 8 + yy, 16, 16 + yy, shade(B.left, -0.25)); line(x, 16, 16 + yy, 32, 8 + yy, shade(B.right, -0.25)); }
  }
  if (B.logs) {
    for (let i = 1; i < 4; i++) { line(x, i * 4, 8 + i * 2, i * 4, 8 + i * 2 + h, shade(B.left, -0.2)); line(x, 16 + i * 4, 16 - i * 2, 16 + i * 4, 16 - i * 2 + h, shade(B.right, -0.2)); }
    for (let i = 0; i < 4; i++) { const xx = 2 + i * 8; const yy = (xx < 16 ? 8 + xx / 2 : 24 - xx / 2); poly(x, [[xx, yy - 4], [xx + 4, yy - 7 + (xx < 16 ? 2 : -2)], [xx + 4, yy - 2]], B.edge); }
  }
  if (B.grassTop || kind === 10) {
    for (let i = 0; i < 10; i++) { const xx = 1 + rr() * 30; const yy = xx < 16 ? 8 + xx / 2 : 24 - xx / 2; line(x, xx, yy, xx, yy + 1 + rr() * 3, top); }
  }
  if (B.glow) { for (let i = 0; i < 3; i++) { const xx = 3 + rr() * 26; const yy = (xx < 16 ? 8 + xx / 2 : 24 - xx / 2) + 4 + rr() * (h - 8); line(x, xx, yy, xx + 2, yy + 3, '#9b7bd0'); } }
  if (kind === 1 || kind === 9) { for (let i = 0; i < 4; i++) { const xx = 2 + rr() * 28; const yy = (xx < 16 ? 8 + xx / 2 : 24 - xx / 2) + 3 + rr() * (h - 6); dot(x, xx, yy, shade(B.left, -0.3)); } }
  x.setTransform(1, 0, 0, 1, 0, 0);
  s = { c: outline(c), ax: 17, ay: h + 9 }; // anchor = tile center at ground
  blockCache.set(k, s);
  return s;
}
