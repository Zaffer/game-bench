// Multi-tile structure sprites (houses, lantern tower) with iso strip slicing for depth sorting.
import { makeCanvas, outline, poly, rect, line, shade, ellipse, px as dot } from './gfx.js';
import { TW, TH } from './util.js';

const cache = new Map();
// Returns {c, ax, ay}: ax/ay = screen pixel of the footprint's top corner (tile x0,y0 corner) inside canvas.
export function buildingSprite(kind, w, d, opts = {}) {
  const k = kind + w + 'x' + d + JSON.stringify(opts);
  let s = cache.get(k);
  if (s) return s;
  const wallH = opts.wallH || 26, roofH = opts.roofH || 18, extra = opts.extra || 30;
  const cw = (w + d) * (TW / 2) + 8, chh = (w + d) * (TH / 2) + wallH + roofH + extra + 8;
  const c = makeCanvas(cw, chh);
  const x = c.getContext('2d');
  const ax = d * (TW / 2) + 4, ay = wallH + roofH + extra + 4;
  const P = (u, v, z) => [ax + (u - v) * (TW / 2), ay + (u + v) * (TH / 2) - z];
  const C = PAL[kind] || PAL.house;
  if (kind === 'tower') {
    drawTower(x, P, w, d, C);
  } else if (kind === 'pen') {
    // open fenced yard handled as props; just a small hut
    drawHouse(x, P, w, d, wallH, roofH, C, opts);
  } else if (kind === 'stall') {
    // market stall: posts + cloth roof
    for (const [u, v] of [[0.2, 0.2], [w - 0.2, 0.2], [0.2, d - 0.2], [w - 0.2, d - 0.2]]) { const [a, b] = P(u, v, 0); line(x, a, b, a, b - 20, '#6e4a2a'); }
    const roof = [P(-0.2, -0.2, 22), P(w + 0.2, -0.2, 22), P(w + 0.2, d + 0.2, 18), P(-0.2, d + 0.2, 18)];
    poly(x, roof, C.roof);
    for (let i = 0; i < 4; i++) { const u0 = i * (w + 0.4) / 4 - 0.2; poly(x, [P(u0, d + 0.2, 18), P(u0 + (w + 0.4) / 8, d + 0.2, 18), P(u0 + (w + 0.4) / 8, d + 0.2, 14), P(u0, d + 0.2, 14)], C.trim); }
    const tb = [P(0.3, 0.6, 8), P(w - 0.3, 0.6, 8), P(w - 0.3, d - 0.4, 8), P(0.3, d - 0.4, 8)];
    poly(x, tb, '#8a5e36');
    for (let i = 0; i < 6; i++) { const [a, b] = P(0.6 + (i % 3) * 0.5, 0.9 + Math.floor(i / 3) * 0.5, 10); ellipse(x, a, b, 2, 1.5, ['#d6304a', '#f5d25a', '#7aaa52', '#e88fb0', '#c8402a', '#9fd0f0'][i]); }
  } else {
    drawHouse(x, P, w, d, wallH, roofH, C, opts);
  }
  s = { c: outline(c), ax, ay, w, d };
  cache.set(k, s);
  return s;
}

const PAL = {
  house: { wallL: '#d8c8a8', wallR: '#b8a888', beam: '#5e4027', roof: '#8c3a3a', roofD: '#6e2a2a', roofL: '#a84a4a', door: '#4a3020', win: '#ffd36b', stone: '#7b7884' },
  hall: { wallL: '#c8c0b0', wallR: '#a8a090', beam: '#4a3a2a', roof: '#3a5a8c', roofD: '#2a4a6e', roofL: '#4a6aa5', door: '#4a3020', win: '#ffd36b', stone: '#6b6872' },
  tavern: { wallL: '#c8a878', wallR: '#a88858', beam: '#4a3020', roof: '#6a4a2a', roofD: '#4e3520', roofL: '#7e5a34', door: '#3a2414', win: '#ffb050', stone: '#7b7884', sign: 1 },
  smithy: { wallL: '#8e8b96', wallR: '#6e6b76', beam: '#3a3036', roof: '#4a4048', roofD: '#3a3036', roofL: '#5a5058', door: '#2a2020', win: '#ff8a3a', stone: '#5e5b66', chimney: 1 },
  home: { wallL: '#e0d0b0', wallR: '#c0b090', beam: '#6e4a2a', roof: '#5a7a3a', roofD: '#4a6a2a', roofL: '#6a8a4a', door: '#5e3f24', win: '#ffd36b', stone: '#7b7884', chimney: 1 },
  workshop: { wallL: '#b08a5a', wallR: '#8a6a40', beam: '#5e4027', roof: '#7a6a5a', roofD: '#5a4a3a', roofL: '#8a7a6a', door: '#4a3020', win: '#ffd36b', stone: '#7b7884' },
  hut: { wallL: '#a88a5a', wallR: '#886a3a', beam: '#5e4027', roof: '#c8a050', roofD: '#a88a40', roofL: '#d8b868', door: '#4a3020', win: '#ffd36b', stone: '#7b7884' },
  stall: { roof: '#a83a5a', trim: '#f0e0c0' },
  tower: { stone: '#8e8b96', stoneD: '#6e6b76', stoneL: '#a8a5b0', metal: '#3b3530', glow: '#ffd36b' },
  ruin: { wallL: '#8e8b96', wallR: '#6e6b76', beam: '#55525c', roof: '#3a2c48', roofD: '#2a2035', roofL: '#4a3a5a', door: '#1a1420', win: '#9b7bd0', stone: '#55525c' },
};

function drawHouse(x, P, w, d, H, R, C, opts) {
  // stone foundation
  poly(x, [P(0, d, 0), P(w, d, 0), P(w, d, 4), P(0, d, 4)], C.stone);
  poly(x, [P(w, 0, 0), P(w, d, 0), P(w, d, 4), P(w, 0, 4)], shade(C.stone, -0.2));
  // walls: left face (v=d) and right face (u=w)
  poly(x, [P(0, d, 4), P(w, d, 4), P(w, d, H), P(0, d, H)], C.wallL);
  poly(x, [P(w, 0, 4), P(w, d, 4), P(w, d, H), P(w, 0, H)], C.wallR);
  // timber beams
  for (let u = 0; u <= w; u += 1) { const [a, b] = P(u, d, 4), [, e] = P(u, d, H); line(x, a, b, a, e, C.beam); }
  for (let v = 0; v <= d; v += 1) { const [a, b] = P(w, v, 4), [, e] = P(w, v, H); line(x, a, b, a, e, C.beam); }
  { const [a1, b1] = P(0, d, H - 1), [a2, b2] = P(w, d, H - 1); line(x, a1, b1, a2, b2, C.beam); const [a3, b3] = P(w, 0, H - 1); line(x, a2, b2, a3, b3, C.beam); }
  // door (front-left face center)
  const du = w / 2;
  poly(x, [P(du - 0.35, d, 4), P(du + 0.35, d, 4), P(du + 0.35, d, 18), P(du - 0.35, d, 18)], C.door);
  poly(x, [P(du - 0.35, d, 18), P(du + 0.35, d, 18), P(du, d, 21)], C.door);
  { const [a, b] = P(du + 0.2, d, 11); dot(x, a, b, '#e0c060'); }
  // windows
  for (const u of [0.6, w - 0.6]) { if (Math.abs(u - du) < 0.8) continue; poly(x, [P(u - 0.25, d, 12), P(u + 0.25, d, 12), P(u + 0.25, d, 19), P(u - 0.25, d, 19)], C.win); const [a, b] = P(u, d, 19); line(x, a, b, a, b + 7, C.beam); }
  for (let v = 0.8; v < d; v += 1.6) { poly(x, [P(w, v - 0.25, 12), P(w, v + 0.25, 12), P(w, v + 0.25, 19), P(w, v - 0.25, 19)], shade(C.win, -0.15)); }
  // roof: ridge along u at v=d/2, overhang 0.3
  const o = 0.3, hv = d / 2;
  const back = [P(-o, -o, H), P(w + o, -o, H), P(w + o, hv, H + R), P(-o, hv, H + R)];
  const front = [P(-o, hv, H + R), P(w + o, hv, H + R), P(w + o, d + o, H - 2), P(-o, d + o, H - 2)];
  poly(x, back, C.roofD);
  // gable (right end)
  poly(x, [P(w, 0, H), P(w, d, H), P(w, hv, H + R)], shade(C.wallR, -0.05));
  poly(x, front, C.roof);
  // shingle lines
  for (let i = 1; i < 4; i++) { const t = i / 4; const a = P(-o, hv + (d / 2 + o) * t, H + R - (R + 2) * t), b = P(w + o, hv + (d / 2 + o) * t, H + R - (R + 2) * t); line(x, a[0], a[1], b[0], b[1], C.roofD); }
  { const a = P(-o, hv, H + R), b = P(w + o, hv, H + R); line(x, a[0], a[1], b[0], b[1], C.roofL); }
  if (C.chimney) { const [a, b] = P(w * 0.7, hv - 0.3, H + R + 2); rect(x, a - 3, b - 10, 6, 12, '#6b6872'); rect(x, a - 3, b - 10, 6, 2, '#8e8b96'); }
  if (C.sign || opts.sign) { const [a, b] = P(0.2, d + 0.6, 16); line(x, a, b, a + 6, b - 3, '#3b3530'); rect(x, a + 2, b - 2, 8, 6, '#99693d'); ellipse(x, a + 6, b + 1, 2, 2, opts.signCol || '#f5d25a'); }
}

function drawTower(x, P, w, d, C) {
  // Great Lantern: stone base pillar with iron cage and glowing core on top
  const H = 72;
  // stepped plinth
  poly(x, [P(-0.2, d + 0.2, 0), P(w + 0.2, d + 0.2, 0), P(w + 0.2, d + 0.2, 6), P(-0.2, d + 0.2, 6)], C.stoneD);
  poly(x, [P(w + 0.2, -0.2, 0), P(w + 0.2, d + 0.2, 0), P(w + 0.2, d + 0.2, 6), P(w + 0.2, -0.2, 6)], shade(C.stoneD, -0.2));
  poly(x, [P(-0.2, -0.2, 6), P(w + 0.2, -0.2, 6), P(w + 0.2, d + 0.2, 6), P(-0.2, d + 0.2, 6)], C.stoneL);
  poly(x, [P(0.15, d - 0.15, 6), P(w - 0.15, d - 0.15, 6), P(w - 0.15, d - 0.15, 12), P(0.15, d - 0.15, 12)], C.stoneD);
  poly(x, [P(w - 0.15, 0.15, 6), P(w - 0.15, d - 0.15, 6), P(w - 0.15, d - 0.15, 12), P(w - 0.15, 0.15, 12)], shade(C.stoneD, -0.2));
  poly(x, [P(0.15, 0.15, 12), P(w - 0.15, 0.15, 12), P(w - 0.15, d - 0.15, 12), P(0.15, d - 0.15, 12)], C.stone);
  const s0 = 0.5, s1 = w - 0.5;
  poly(x, [P(s0, s1, 12), P(s1, s1, 12), P(s1, s1, H), P(s0, s1, H)], C.stone);
  poly(x, [P(s1, s0, 12), P(s1, s1, 12), P(s1, s1, H), P(s1, s0, H)], C.stoneD);
  { const a = P(s0 + 0.1, s1, H - 6), b = P(s1, s1, H - 6); line(x, a[0], a[1], b[0], b[1], '#c8a040'); const c2 = P(s1, s0 + 0.1, H - 6); line(x, b[0], b[1], c2[0], c2[1], '#a88030'); }
  for (let z = 20; z < H - 8; z += 9) { const a = P(s0, s1, z), b = P(s1, s1, z), c2 = P(s1, s0, z); line(x, a[0], a[1], b[0], b[1], C.stoneD); line(x, b[0], b[1], c2[0], c2[1], shade(C.stoneD, -0.25)); }
  // cage
  const c0 = 0.1, c1 = w - 0.1, z0 = H, z1 = H + 34;
  poly(x, [P(c0 - 0.15, c0 - 0.15, z0), P(c1 + 0.15, c0 - 0.15, z0), P(c1 + 0.15, c1 + 0.15, z0), P(c0 - 0.15, c1 + 0.15, z0)], '#c8a040');
  poly(x, [P(c0, c0, z0), P(c1, c0, z0), P(c1, c1, z0), P(c0, c1, z0)], C.metal);
  for (const [u, v] of [[c0, c1], [c1, c1], [c1, c0]]) { const a = P(u, v, z0), b = P(u, v, z1); line(x, a[0], a[1], b[0], b[1], C.metal); line(x, a[0] + 1, a[1], b[0] + 1, b[1], C.metal); }
  poly(x, [P(c0 - 0.15, c0 - 0.15, z1), P(c1 + 0.15, c0 - 0.15, z1), P(c1 + 0.15, c1 + 0.15, z1), P(c0 - 0.15, c1 + 0.15, z1)], C.metal);
  { const a = P(w / 2, d / 2, z1 + 10); poly(x, [P(c0, c1, z1), P(c1, c1, z1), a], shade(C.metal, 0.2)); poly(x, [P(c1, c1, z1), P(c1, c0, z1), a], C.metal); }
  // core drawn dynamically (glow); leave a dark socket
  const m = P(w / 2, d / 2, (z0 + z1) / 2);
  ellipse(x, m[0], m[1] + 8, 7, 9, '#2a2025');
}
