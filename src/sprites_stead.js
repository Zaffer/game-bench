// Procedural pixel art for the Hearthstead: crops at four stages, homestead pieces, and the icons of what they yield.
// Kept apart from sprites_world.js and drawn with its own random stream, so nothing else in the world changes shape.
import { PC, P, sprite, RNG } from './pixel.js';

const SH = '#14101e55';
const mk = (w, h, ax, ay, fn, outline = true) => { const pc = new PC(w, h); fn(pc); if (outline) pc.outline(); return sprite(pc, ax, ay); };

// A crop is drawn on a 20x22 canvas with the middle of its tile at (10, 17). Stage 0 is a fresh seedling, 3 is ripe.
const crop = (fn) => [0, 1, 2, 3].map((st) => mk(20, 22, 10, 17, (pc) => fn(pc, st)));
const frond = (pc, x, y, dx, len, c1, c2) => { for (let k = 0; k < len; k++) pc.px(x + Math.round(dx * k * 0.6), y - k, k > len - 3 ? c2 : c1); };

export function buildSteadSprites(S) {
  const rng = new RNG(8842);
  const O = S.obj, I = S.icon;

  // ---- crops
  const C = S.crop = {};
  C.sunroot = crop((pc, st) => {
    if (st === 0) { pc.px(10, 16, P.g4); pc.px(9, 15, P.g5); pc.px(11, 15, P.g5); return; }
    const h = [0, 5, 8, 8][st];
    if (st === 3) { pc.ball(10, 15.5, 3.2, 2.4, '#b8581e', P.r5, P.r6); pc.ball(5.5, 16, 2, 1.8, '#b8581e', P.r5, P.r6); pc.ball(14.5, 16, 2, 1.8, '#b8581e', P.r5, P.r6); }
    frond(pc, 10, 14, 0, h, P.g3, P.g5); frond(pc, 9, 14, -1, h - 1, P.g3, P.g4); frond(pc, 11, 14, 1, h - 1, P.g4, P.g5);
    if (st >= 2) { frond(pc, 8, 15, -1.6, h - 3, P.g2, P.g4); frond(pc, 12, 15, 1.6, h - 3, P.g3, P.g5); }
    if (st === 3) { pc.px(10, 5, P.r6); pc.px(9, 6, P.r7); pc.px(11, 6, P.r6); }
  });
  C.wheat = crop((pc, st) => {
    if (st === 0) { for (const x of [7, 10, 13]) { pc.px(x, 16, P.g4); pc.px(x, 15, P.g5); } return; }
    const h = [0, 5, 9, 11][st], ripe = st === 3;
    for (let i = 0; i < 5; i++) {
      const x = 6 + i * 2, hh = h - (i & 1);
      pc.vline(x, 17 - hh, hh, ripe ? '#b8862e' : i & 1 ? P.g3 : P.g4);
      if (st >= 2) { const c1 = ripe ? P.r6 : P.g5, c2 = ripe ? P.r5 : P.g4; pc.px(x, 17 - hh - 1, c1); pc.px(x, 17 - hh, c1); pc.px(x + (i & 1 ? 1 : -1), 17 - hh + 1, c2); pc.px(x, 17 - hh + 2, c2); if (ripe) pc.px(x, 17 - hh - 2, P.r4); }
    }
  });
  C.glow = crop((pc, st) => {
    if (st === 0) { pc.px(10, 16, P.teal2); pc.px(10, 15, P.teal3); return; }
    const h = [0, 4, 6, 7][st];
    pc.vline(10, 17 - h, h, P.g3);
    const leaf = (x, y, dir, n, c, c2) => { for (let k = 0; k < n; k++) { pc.px(x + dir * k, y - (k >> 1), c); if (k > 0 && k < n - 1) pc.px(x + dir * k, y - (k >> 1) - 1, c2); } };
    leaf(9, 15, -1, 2 + st, P.teal3, P.teal4); leaf(11, 14, 1, 2 + st, P.teal3, P.teal4);
    if (st >= 2) { leaf(9, 12, -1, 1 + st, P.teal2, P.teal3); leaf(11, 11, 1, 1 + st, P.teal3, P.teal4); }
    if (st === 3) { pc.px(10, 9, P.w4); pc.px(6, 12, P.w4); pc.px(14, 11, P.w4); pc.px(10, 10, P.teal4); }
  });
  C.spore = crop((pc, st) => {
    const cap = (x, y, r) => { pc.vline(x, y - 2, 3, P.s4); if (r > 1) pc.vline(x + 1, y - 2, 3, P.s3); pc.ball(x + 0.5, y - 3 - r * 0.5, r + 1, r * 0.7 + 0.8, P.r2, P.r3, P.r4); pc.px(x - (r > 1 ? 1 : 0), y - 4 - (r >> 1), P.w4); if (r > 1) pc.px(x + 2, y - 3 - (r >> 1), P.w4); };
    if (st === 0) { pc.px(8, 16, P.s4); pc.px(11, 15, P.s4); pc.px(13, 16, P.s3); return; }
    cap(10, 16, st);
    if (st >= 2) cap(5, 17, st - 1);
    if (st >= 3) cap(14, 17, 1);
  });
  C.melon = crop((pc, st) => {
    if (st === 0) { pc.px(10, 16, P.g4); pc.px(11, 15, P.g5); return; }
    // a low vine that sprawls, then the fruit
    const vine = [[10, 16], [9, 15], [8, 15], [7, 14], [6, 14], [11, 15], [12, 14], [13, 14], [14, 13], [15, 13]];
    const n = [0, 5, 10, 10][st];
    for (let k = 0; k < n; k++) pc.px(vine[k][0], vine[k][1], k & 1 ? P.g3 : P.g4);
    for (const [x, y] of [[7, 13], [12, 13], [15, 12], [5, 14]].slice(0, st + 1)) { pc.px(x, y, P.g5); pc.px(x + 1, y, P.g4); pc.px(x, y - 1, P.g4); }
    if (st === 2) pc.ball(10, 14, 1.6, 1.4, P.w1, P.w2, P.w3);
    if (st === 3) { pc.ball(10, 12.5, 4.2, 3.6, P.w1, P.b6, P.w4); pc.vline(10, 9, 7, P.w2); pc.vline(7, 11, 4, P.w2); pc.vline(13, 11, 4, P.w1); pc.px(8, 10, P.w4); }
  });
  C.star = crop((pc, st) => {
    if (st === 0) { pc.px(10, 16, P.p4); pc.px(10, 15, P.p5); return; }
    const h = [0, 4, 8, 10][st];
    pc.vline(10, 17 - h, h, P.p3); pc.px(9, 15, P.p4); pc.px(11, 14, P.p4);
    if (st >= 2) { pc.px(8, 14, P.p4); pc.px(12, 13, P.p5); pc.px(9, 11, P.p4); pc.px(11, 10, P.p4); }
    if (st === 2) { pc.px(10, 8, P.p5); pc.px(10, 7, P.p6); }
    if (st === 3) { const y = 6; pc.px(10, y, P.w4); for (const [dx, dy] of [[0, -1], [0, -2], [1, 0], [2, 0], [-1, 0], [-2, 0], [0, 1], [0, 2]]) pc.px(10 + dx, y + dy, Math.abs(dx) + Math.abs(dy) > 1 ? P.r6 : P.r7); for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) pc.px(10 + dx, y + dy, P.p6); }
  });

  // ---- homestead pieces
  O.scarecrow = [mk(22, 36, 11, 32, (pc) => {
    pc.ellipse(11, 32, 6, 2.2, SH);
    pc.vline(10, 10, 22, P.wood2); pc.vline(11, 10, 22, P.wood3);
    pc.hline(3, 14, 16, P.wood2); pc.hline(3, 15, 16, P.wood1);
    pc.poly([[6, 13], [16, 13], [15, 23], [7, 23]], '#8f4a36'); pc.poly([[11, 13], [16, 13], [15, 23], [11, 23]], '#74382a');
    for (const x of [7, 9, 12, 14]) pc.px(x, 23 + (x & 1), '#d6b25a');
    pc.px(3, 16, '#d6b25a'); pc.px(4, 16, '#f0d77c'); pc.px(18, 16, '#d6b25a'); pc.px(17, 16, '#f0d77c');
    pc.ball(11, 9, 3.4, 3.2, '#a3855a', '#d6b25a', '#f0d77c'); pc.px(10, 9, P.ink); pc.px(12, 9, P.ink); pc.px(11, 11, P.wood1);
    pc.poly([[5, 6], [17, 6], [14, 5], [12, 1], [10, 1], [8, 5]], P.wood2); pc.hline(5, 6, 13, P.wood1); pc.px(11, 2, P.wood4);
  })];
  O.hive = [0, 1].map((f) => mk(18, 24, 9, 20, (pc) => {
    pc.ellipse(9, 20, 6.5, 2.2, SH);
    pc.vline(4, 15, 5, P.wood2); pc.vline(13, 15, 5, P.wood1); pc.rect(3, 13, 12, 2, P.wood3); pc.hline(3, 13, 12, P.wood4);
    const rows = [[6, 6, 6], [5, 8, 8], [4, 10, 10], [4, 12, 10], [5, 14, 8]];
    for (const [x, y, w] of rows) { pc.rect(x, y - 2, w, 2, '#d6a53a'); pc.hline(x, y - 2, w, '#f0c95a'); pc.px(x + w - 1, y - 1, '#a87a22'); pc.px(x + w - 2, y - 1, '#b8862e'); }
    pc.hline(7, 2, 4, '#f0c95a'); pc.hline(7, 3, 4, '#d6a53a');
    pc.rect(8, 9, 2, 2, P.ink);
    pc.px(f ? 14 : 2, f ? 6 : 8, '#f8e08a'); pc.px(f ? 15 : 1, f ? 5 : 9, P.ink);
  }));
  O.planter = [0, 1].map((v) => mk(22, 16, 11, 12, (pc) => {
    pc.ellipse(11, 12.5, 8.5, 2.5, SH);
    pc.poly([[2, 8], [11, 5], [20, 8], [11, 11]], '#5a3c28');
    pc.poly([[2, 8], [11, 11], [11, 14], [2, 11]], P.wood3); pc.poly([[11, 11], [20, 8], [20, 11], [11, 14]], P.wood2);
    pc.line(2, 8, 11, 11, P.wood4); pc.line(11, 11, 20, 8, P.wood3);
    const cols = v ? [P.p5, P.r6, P.w4] : [P.r3, P.pink, P.r6];
    [[6, 7], [11, 8], [15, 7], [9, 6], [13, 6]].forEach(([x, y], i) => { pc.vline(x, y - 2, 3, P.g3); pc.px(x, y - 3, cols[i % 3]); pc.px(x - 1, y - 2, cols[i % 3]); pc.px(x + 1, y - 2, cols[(i + 1) % 3]); pc.px(x + 1, y - 1, P.g4); });
  }));
  O.kennel = [mk(28, 28, 14, 23, (pc) => {
    pc.ellipse(14, 23.5, 11, 3.5, SH);
    pc.poly([[4, 12], [14, 16], [14, 25], [4, 21]], P.wood4); pc.poly([[14, 16], [24, 12], [24, 21], [14, 25]], P.wood3);
    for (let y = 14; y < 24; y += 3) { pc.line(4, y, 14, y + 4, P.wood3); pc.line(14, y + 4, 24, y, P.wood2); }
    pc.poly([[7, 17], [8, 15], [10, 15], [11, 17], [11, 23], [7, 21]], P.ink); pc.px(9, 19, P.p1);
    pc.poly([[2, 12], [12, 4], [16, 5], [14, 17]], '#8f4a36'); pc.poly([[14, 17], [16, 5], [26, 12], [24, 13]], '#74382a');
    pc.line(2, 12, 14, 17, '#b0623a'); pc.line(12, 4, 16, 5, '#b0623a');
    pc.px(19, 15, P.gold);
  })];
  O.dummy = [mk(18, 30, 9, 26, (pc) => {
    pc.ellipse(9, 26, 5.5, 2, SH);
    pc.vline(8, 14, 12, P.wood2); pc.vline(9, 14, 12, P.wood3); pc.hline(5, 25, 8, P.wood2);
    pc.hline(2, 11, 14, P.wood2); pc.px(2, 12, P.wood1); pc.px(15, 12, P.wood1);
    pc.ball(9, 13, 4.2, 5, '#a3855a', '#d6b25a', '#f0d77c'); pc.hline(5, 12, 8, P.wood1); pc.hline(5, 15, 8, P.wood1);
    pc.ball(9, 5, 3, 3, '#a3855a', '#d6b25a', '#f0d77c'); pc.px(8, 5, P.ink); pc.px(10, 5, P.ink);
    pc.ellipse(9, 13.5, 1.6, 1.6, P.r3); pc.px(9, 13, P.w4);
  })];
  // ---- icons (16x16)
  const ic = (name, fn) => { I[name] = mk(16, 16, 8, 14, fn); };
  ic('wood', (p) => { p.rect(2, 8, 11, 5, P.wood3); p.hline(2, 8, 11, P.wood4); p.hline(2, 12, 11, P.wood1); p.ellipse(13, 10.5, 2, 2.5, P.wood5); p.px(13, 10, P.wood3); p.rect(4, 3, 10, 5, P.wood2); p.hline(4, 3, 10, P.wood4); p.ellipse(14, 5.5, 2, 2.5, P.wood5); p.px(14, 5, P.wood3); p.px(6, 5, P.wood1); p.px(8, 10, P.wood2); });
  ic('stone', (p) => { p.poly([[2, 13], [2, 8], [6, 4], [11, 3], [14, 8], [14, 13]], P.stone3); p.poly([[6, 4], [11, 3], [14, 8], [9, 7]], P.stone5); p.poly([[9, 7], [14, 8], [14, 13], [8, 13]], P.stone2); p.px(5, 9, P.stone4); p.px(6, 11, P.stone2); });
  const seed = (name, c1, c2) => ic(name, (p) => { p.ball(8, 10, 5, 4.5, P.s1, P.s2, P.s4); p.rect(6, 3, 4, 3, P.s2); p.hline(5, 6, 6, P.wood2); p.px(8, 6, P.gold); p.rect(7, 9, 3, 3, c1); p.px(8, 10, c2); p.px(7, 9, c2); });
  seed('seed_sunroot', P.r5, P.r6); seed('seed_wheat', '#b8862e', P.r6); seed('seed_glow', P.teal3, P.teal4); seed('seed_spore', P.r3, P.w4); seed('seed_melon', P.b5, P.w4); seed('seed_star', P.p4, P.r7);
  ic('sunroot', (p) => { p.poly([[4, 6], [11, 6], [9, 14], [7, 14]], P.r5); p.poly([[8, 6], [11, 6], [9, 14], [8, 14]], '#b8581e'); p.vline(5, 7, 4, P.r6); p.hline(6, 9, 2, '#b8581e'); p.line(7, 5, 5, 1, P.g4); p.line(8, 5, 8, 1, P.g5); p.line(9, 5, 12, 2, P.g3); });
  ic('wheat', (p) => { p.line(8, 14, 8, 6, '#b8862e'); for (let k = 0; k < 4; k++) { p.px(8, 2 + k * 2, P.r6); p.px(7, 3 + k * 2, P.r5); p.px(9, 3 + k * 2, P.gold); p.px(6, 2 + k * 2, P.r6); p.px(10, 2 + k * 2, P.r6); } p.px(8, 1, P.r4); p.line(8, 12, 12, 9, '#b8862e'); p.line(8, 13, 4, 10, '#b8862e'); });
  ic('melon', (p) => { p.ball(8, 9, 6, 5, P.w1, P.b6, P.w4); p.vline(8, 4, 10, P.w2); p.vline(5, 6, 7, P.w2); p.vline(11, 6, 7, P.w1); p.px(8, 3, P.g4); p.px(9, 2, P.g5); p.px(5, 6, P.w4); });
  ic('starbloom', (p) => { p.vline(8, 9, 6, P.p3); p.px(7, 12, P.p4); p.px(9, 11, P.p4); for (const [dx, dy] of [[0, -1], [0, -2], [0, -3], [1, 0], [2, 0], [3, 0], [-1, 0], [-2, 0], [-3, 0], [0, 1], [0, 2]]) p.px(8 + dx, 6 + dy, Math.abs(dx) + Math.abs(dy) > 1 ? P.r6 : P.r7); for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1], [2, -2], [-2, -2]]) p.px(8 + dx, 6 + dy, P.p6); p.px(8, 6, P.w4); });
  ic('honey', (p) => { p.rect(4, 6, 8, 8, '#d6a53a'); p.vline(4, 6, 8, '#f0c95a'); p.vline(11, 6, 8, '#a87a22'); p.rect(4, 3, 8, 3, P.s3); p.hline(4, 3, 8, P.s4); p.hline(3, 5, 10, P.wood2); p.px(6, 8, P.r7); p.px(6, 9, P.r7); p.rect(7, 10, 3, 2, P.w3); });
  ic('bread', (p) => { p.ball(8, 9, 6, 4.5, P.wood3, '#cf9d68', '#f0d0a0'); p.line(5, 7, 6, 10, P.wood3); p.line(8, 6, 9, 10, P.wood3); p.line(11, 7, 12, 10, P.wood3); p.hline(3, 12, 10, P.wood2); });
  ic('roast', (p) => { p.ellipse(8, 11, 6.5, 2.6, P.w2); p.hline(3, 12, 10, P.w1); p.rect(4, 7, 3, 4, P.r5); p.rect(7, 6, 3, 5, P.r6); p.rect(10, 8, 3, 3, P.r5); p.px(5, 8, '#b8581e'); p.px(8, 8, '#b8581e'); p.px(11, 9, '#b8581e'); p.px(7, 3, P.w3); p.px(9, 2, P.w2); p.px(8, 4, P.w3); p.px(6, 6, P.g4); });
  ic('tart', (p) => { p.poly([[2, 11], [8, 4], [14, 11]], P.b6); p.poly([[5, 11], [8, 7], [11, 11]], P.w4); p.hline(2, 11, 13, '#cf9d68'); p.hline(3, 12, 11, P.wood3); p.px(8, 6, P.w2); p.px(6, 9, P.b5); p.px(10, 9, P.b5); p.px(8, 3, P.g5); });
  ic('elixir', (p) => { p.rect(7, 1, 3, 3, P.wood3); p.hline(6, 4, 5, P.stone5); p.ball(8.5, 10, 4.5, 4.5, P.p2, P.p4, P.p6); p.px(8, 9, P.r7); p.px(9, 10, P.r6); p.px(7, 11, P.r6); p.px(6, 8, P.w4); p.px(10, 12, P.gold); });
  ic('hoe', (p) => { p.thickLine(4, 13, 11, 3, P.wood3, 2); p.rect(9, 2, 5, 2, P.stone4); p.rect(12, 3, 2, 4, P.stone3); p.px(13, 6, P.stone2); });
  ic('shovel', (p) => { p.thickLine(4, 4, 9, 9, P.wood3, 2); p.poly([[8, 10], [11, 8], [14, 12], [12, 14], [9, 13]], P.stone4); p.poly([[11, 8], [14, 12], [12, 14]], P.stone2); p.rect(2, 2, 3, 3, P.wood4); });
  ic('hammer', (p) => { p.thickLine(4, 13, 10, 5, P.wood3, 2); p.rect(6, 2, 8, 4, P.stone3); p.hline(6, 2, 8, P.stone5); p.rect(12, 3, 2, 3, P.stone2); });
  ic('home', (p) => { p.poly([[1, 8], [8, 1], [15, 8]], P.r3); p.poly([[8, 1], [15, 8], [8, 8]], P.r2); p.rect(3, 8, 10, 6, P.s3); p.rect(8, 8, 5, 6, P.s2); p.rect(7, 10, 3, 4, P.wood2); p.px(4, 10, P.r6); p.px(5, 10, P.r6); p.px(11, 10, P.r7); });
  ic('soil', (p) => { p.poly([[1, 9], [8, 5], [15, 9], [8, 13]], '#6b4a32'); p.line(4, 9, 8, 7, '#4f3524'); p.line(6, 10, 10, 8, '#4f3524'); p.line(8, 11, 12, 9, '#4f3524'); p.px(8, 8, P.g5); p.px(8, 7, P.g4); });
  return S;
}
