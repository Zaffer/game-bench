// Procedural pixel art: terrain tiles, fringes, raised blocks, props, buildings.
import { PC, P, inDiamond, isoBlock, sprite, mix, darken, lighten, RNG } from './pixel.js';

export const T = {
  VOID: 0, GRASS: 1, LUSH: 2, FIELD: 3, DIRT: 4, SAND: 5, WATER: 6, DEEP: 7, SNOW: 8, ICE: 9, ASH: 10, LAVA: 11,
  MUD: 12, BOG: 13, STONE: 14, PLANK: 15, COBBLE: 16, OBSID: 17, RIFT: 18, ROOTF: 19, CRYPT: 20, FROSTF: 21, CAVE: 22,
  SOIL: 23,
};

// pri: fringe priority (higher overlaps lower). walk=false blocks movement. water lets projectiles pass.
export const TERRAIN = [
  { id: 'void', walk: false, cols: ['#0d0a12', '#0d0a12', '#0d0a12'], style: 'flat', pri: -1, map: '#0d0a12' },
  { id: 'grass', cols: ['#5f9c46', '#528c3e', '#84b858'], style: 'grass', pri: 8, map: '#5f9c46' },
  { id: 'lush', cols: ['#3f7d42', '#336b3a', '#579650'], style: 'grass', pri: 9, map: '#3a7340' },
  { id: 'field', cols: ['#a9a84e', '#97953f', '#c9c66c'], style: 'grass', pri: 7, map: '#a9a84e' },
  { id: 'dirt', cols: ['#9a7448', '#86633c', '#b38d5e'], style: 'pebble', pri: 3, map: '#a88254' },
  { id: 'sand', cols: ['#e0c68c', '#cfb277', '#f0dfae'], style: 'dots', pri: 4, map: '#e0c68c' },
  { id: 'water', cols: ['#3a78b8', '#2f66a4', '#5aa2da'], style: 'water', walk: false, water: true, pri: 0, map: '#3a78b8' },
  { id: 'deep', cols: ['#27457a', '#213a6a', '#2f5796'], style: 'water', walk: false, water: true, pri: 0, map: '#27457a' },
  { id: 'snow', cols: ['#dde6f2', '#c3d1e6', '#f6f9fd'], style: 'dots', pri: 6, map: '#dde6f2' },
  { id: 'ice', cols: ['#86c9ea', '#6fb4dc', '#c2e6f5'], style: 'ice', pri: 2, map: '#86c9ea' },
  { id: 'ash', cols: ['#5a5054', '#4a4146', '#766b6e'], style: 'pebble', pri: 5, map: '#5a5054' },
  { id: 'lava', cols: ['#e56b3f', '#c4423a', '#f8c96a'], style: 'lava', walk: false, water: true, glow: true, pri: 0, map: '#e56b3f' },
  { id: 'mud', cols: ['#6a6a46', '#59593c', '#84875a'], style: 'grass', pri: 6, map: '#6a6a46' },
  { id: 'bog', cols: ['#3f6e63', '#345b52', '#5a8c7c'], style: 'water', slow: true, pri: 1, map: '#3f6e63' },
  { id: 'stone', cols: ['#6b6878', '#5b5868', '#807d8c'], style: 'slab', pri: -1, map: '#6b6878' },
  { id: 'plank', cols: ['#a8744a', '#8a5c3a', '#c08c5c'], style: 'plank', pri: -1, map: '#a8744a' },
  { id: 'cobble', cols: ['#9a94a0', '#7f7a88', '#b4afba'], style: 'cobble', pri: -1, map: '#9a94a0' },
  { id: 'obsid', cols: ['#372a4e', '#2b2040', '#4d3a6a'], style: 'slab', pri: -1, map: '#372a4e', inlay: '#f2c14e' },
  { id: 'rift', cols: ['#2a1c42', '#221636', '#3c2860'], style: 'rift', pri: -1, map: '#2a1c42' },
  { id: 'rootf', cols: ['#5c4a36', '#4c3c2c', '#6e5a42'], style: 'pebble', pri: -1, map: '#5c4a36' },
  { id: 'crypt', cols: ['#4a6468', '#3e5558', '#5c7a7c'], style: 'slab', pri: -1, map: '#4a6468' },
  { id: 'frostf', cols: ['#9fb6d4', '#8aa2c4', '#c4d6ea'], style: 'slab', pri: -1, map: '#9fb6d4' },
  { id: 'cave', cols: ['#57525e', '#4a4552', '#69636f'], style: 'pebble', pri: -1, map: '#57525e' },
  // tilled soil of the Hearthstead. seed: drawn with its own random stream, so adding it leaves every older sprite as it was
  { id: 'soil', cols: ['#6b4a32', '#553a27', '#80593c'], style: 'furrow', pri: -1, map: '#6b4a32', seed: 4417 },
];
for (let i = 0; i < TERRAIN.length; i++) { const t = TERRAIN[i]; t.i = i; if (t.walk === undefined) t.walk = true; }

function uv(x, y) { // tile-space coords within diamond (0..1)
  const a = (x - 15.5) / 32, b = (y + 0.5) / 16;
  return [b + a, b - a];
}

function makeTile(def, rng) {
  const pc = new PC(32, 16);
  const [c0, c1, c2] = def.cols;
  const st = def.style;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) {
    if (!inDiamond(x, y)) continue;
    const [u, v] = uv(x, y);
    let c = c0;
    if (st === 'slab') {
      // one big paving slab w/ bevel, plus a cross joint on some
      c = c0;
      if (u > 0.94 || v > 0.94) c = c1;
      else if (u < 0.06 || v < 0.06) c = c2;
    } else if (st === 'plank') {
      const k = Math.floor(v * 4);
      c = (k & 1) ? c0 : mix(c0, c2, 0.35);
      if ((v * 4) % 1 > 0.82) c = c1;
      if (Math.abs(u - ((k * 0.37 + 0.2) % 1)) < 0.03) c = c1;
    } else if (st === 'furrow') {
      const k = (v * 4 + 0.1) % 1;
      c = k > 0.72 ? c1 : k < 0.2 ? c2 : c0;
    } else if (st === 'cobble') {
      const row = Math.floor(v * 3);
      const uu = u * 3 + (row & 1 ? 0.5 : 0);
      const fu = uu % 1, fv = (v * 3) % 1;
      c = ((Math.floor(uu) + row * 2) % 3 === 0) ? mix(c0, c2, 0.5) : c0;
      if (fu > 0.86 || fv > 0.84) c = c1;
    }
    pc.px(x, y, c);
  }
  // organic detail
  if (st === 'grass') {
    pc.speckle(rng, c1, 0.10);
    for (let i = 0; i < 5; i++) { // blades
      const x = rng.int(4, 27), y = rng.int(3, 12);
      if (inDiamond(x, y - 1) && inDiamond(x, y)) { pc.px(x, y - 1, c2); pc.px(x, y, c2); if (rng.chance(0.5)) pc.px(x + 1, y - 2, c2); }
    }
    for (let i = 0; i < 3; i++) { const x = rng.int(4, 27), y = rng.int(3, 12); if (inDiamond(x, y)) pc.px(x, y, darken(c1, 0.2)); }
  } else if (st === 'pebble') {
    pc.speckle(rng, c1, 0.12); pc.speckle(rng, c2, 0.05);
    for (let i = 0; i < 2; i++) {
      const x = rng.int(6, 24), y = rng.int(4, 11);
      if (inDiamond(x, y) && inDiamond(x + 1, y)) { pc.px(x, y, c2); pc.px(x + 1, y, c2); pc.px(x, y + 1, c1); pc.px(x + 1, y + 1, c1); }
    }
  } else if (st === 'dots') {
    pc.speckle(rng, c1, 0.07); pc.speckle(rng, c2, 0.06);
    for (let i = 0; i < 2; i++) { const x = rng.int(6, 22), y = rng.int(4, 11); if (inDiamond(x + 3, y)) pc.hline(x, y, 3, c1); }
  } else if (st === 'water') {
    pc.speckle(rng, c1, 0.10);
    for (let i = 0; i < 3; i++) { const x = rng.int(5, 22), y = rng.int(3, 12); if (inDiamond(x, y) && inDiamond(x + 3, y)) pc.hline(x, y, rng.int(2, 4), c2); }
  } else if (st === 'ice') {
    pc.speckle(rng, c1, 0.08);
    for (let i = 0; i < 3; i++) { const x = rng.int(6, 22), y = rng.int(3, 11); for (let k = 0; k < 4; k++) if (inDiamond(x + k * 2, y + k)) pc.px(x + k * 2, y + k, c2); }
  } else if (st === 'lava') {
    pc.speckle(rng, c1, 0.25);
    for (let i = 0; i < 4; i++) { const x = rng.int(5, 22), y = rng.int(3, 12); if (inDiamond(x, y) && inDiamond(x + 3, y)) pc.hline(x, y, rng.int(2, 4), c2); }
    pc.speckle(rng, '#7a2a2a', 0.06);
  } else if (st === 'slab') {
    pc.speckle(rng, c1, 0.04); pc.speckle(rng, c2, 0.03);
    if (rng.chance(0.4)) { let x = rng.int(8, 20), y = rng.int(4, 10); for (let k = 0; k < 5; k++) { if (inDiamond(x, y)) pc.px(x, y, c1); x += rng.int(0, 1) ? 1 : -1; y += rng.int(0, 1); } }
    if (def.inlay && rng.chance(0.3)) { pc.px(15, 7, def.inlay); pc.px(16, 7, def.inlay); pc.px(15, 8, def.inlay); pc.px(16, 8, def.inlay); }
  } else if (st === 'furrow') {
    pc.speckle(rng, c1, 0.06); pc.speckle(rng, c2, 0.04);
  } else if (st === 'cobble' || st === 'plank') {
    pc.speckle(rng, c1, 0.04);
  } else if (st === 'rift') {
    pc.speckle(rng, c1, 0.15); pc.speckle(rng, c2, 0.06);
    if (rng.chance(0.6)) { let x = rng.int(6, 22), y = rng.int(3, 11); for (let k = 0; k < 7; k++) { if (inDiamond(x, y)) pc.px(x, y, k % 3 === 0 ? P.p5 : P.p4); x += rng.int(-1, 2); y += rng.int(-1, 1); } }
  }
  return pc;
}

// fringe strip of terrain colours along one diamond edge. edge: 0=NE 1=SE 2=SW 3=NW
function makeFringe(def, edge, rng) {
  const pc = new PC(32, 16);
  const [c0, c1, c2] = def.cols;
  const n = []; for (let i = 0; i < 34; i++) n.push(rng.range(1.2, 4.2));
  for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) {
    if (!inDiamond(x, y)) continue;
    const u = (x - 15.5) / 16, v = (y - 7.5) / 8;
    const d = edge === 0 ? 1 - (u - v) : edge === 1 ? 1 - (u + v) : edge === 2 ? 1 - (-u + v) : 1 - (-u - v);
    const th = n[(edge === 0 || edge === 2) ? x : 31 - x] || 2;
    if (d * 8 < th) pc.px(x, y, rng.chance(0.18) ? c1 : rng.chance(0.08) ? c2 : c0);
  }
  return pc;
}
// shoreline drawn on a water tile. edge NE/NW get an earth bank (land is "above"), SE/SW get foam only.
function makeShore(edge, rng, bank, foam) {
  const pc = new PC(32, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) {
    if (!inDiamond(x, y)) continue;
    const u = (x - 15.5) / 16, v = (y - 7.5) / 8;
    const d = (edge === 0 ? 1 - (u - v) : edge === 1 ? 1 - (u + v) : edge === 2 ? 1 - (-u + v) : 1 - (-u - v)) * 8;
    if (edge === 0 || edge === 3) {
      if (d < 2.2) pc.px(x, y, d < 1.1 ? bank : darken(bank, 0.3));
      else if (d < 3.4 && rng.chance(0.7)) pc.px(x, y, foam);
    } else if (d < 1.2 && rng.chance(0.75)) pc.px(x, y, foam);
  }
  return pc;
}

// ---- raised blocks ------------------------------------------------------------------------
function blockSprite(h, top, left, right, opts = {}) {
  const rng = opts.rng;
  const pc = new PC(32, 16 + h);
  const brick = opts.brick;
  const topFn = (x, y) => {
    const [u, v] = uv(x, y);
    if (opts.topEdge && (u < 0.07 || v < 0.07 || u > 0.93 || v > 0.93)) return opts.topEdge;
    const r = rng.next();
    return r < 0.08 ? top[1] : r < 0.12 ? top[2] : top[0];
  };
  const face = (cols) => (x, k) => {
    if (brick) {
      const row = Math.floor((k - 1) / 4);
      if ((k - 1) % 4 === 3) return cols[1];
      if ((x + (row & 1 ? 4 : 0)) % 8 === 0) return cols[1];
      return rng.next() < 0.08 ? cols[2] : cols[0];
    }
    const r = rng.next();
    if (k <= 1) return cols[2];
    if (k >= h - 1) return cols[1];
    if ((k + ((x * 3) >> 3)) % 7 === 0) return r < 0.7 ? cols[1] : cols[0];
    return r < 0.05 ? cols[1] : r < 0.08 ? cols[2] : cols[0];
  };
  isoBlock(pc, 0, 0, h, topFn, face(left), face(right));
  if (opts.post) opts.post(pc, rng);
  return sprite(pc, 16, h);
}

function tri(base) { return [base, darken(base, 0.25), lighten(base, 0.18)]; }

// ---- foliage & props ----------------------------------------------------------------------
const SH = '#14101e66'; // baked ground shadow
function shadow(pc, cx, cy, rx, ry) { pc.ellipse(cx, cy, rx, ry, SH); }

function oak(rng, pal, trunk = [P.wood2, P.wood1, P.wood3]) {
  const pc = new PC(36, 48);
  shadow(pc, 18, 43.5, 11, 4);
  pc.rect(16, 30, 4, 14, trunk[0]); pc.vline(16, 30, 14, trunk[1]); pc.vline(19, 32, 10, trunk[2]);
  pc.px(15, 43, trunk[0]); pc.px(20, 43, trunk[0]); pc.px(14, 44, trunk[1]);
  const blobs = [[18, 20, 12, 10], [10, 25, 7, 6], [26, 25, 7, 6], [18, 11, 9, 7], [12, 16, 7, 6], [24, 15, 7, 6]];
  for (const b of blobs) pc.ball(b[0] + rng.int(-1, 1), b[1] + rng.int(-1, 1), b[2], b[3], pal[0], pal[1], pal[2]);
  for (let i = 0; i < 26; i++) { const x = rng.int(6, 30), y = rng.int(5, 30); if (pc.get(x, y) > 200 && y < 31) pc.px(x, y, rng.chance(0.5) ? pal[3] : pal[0]); }
  pc.outline();
  return sprite(pc, 18, 44);
}
function pine(rng, pal, snow) {
  const pc = new PC(28, 50);
  shadow(pc, 14, 45.5, 9, 3.5);
  pc.rect(13, 38, 3, 8, P.wood2); pc.vline(13, 38, 8, P.wood1);
  const tiers = [[8, 4, 4], [14, 6, 9], [21, 8, 14], [29, 10, 20], [37, 11, 27]]; // [baseY, halfW, topY]
  for (let t = tiers.length - 1; t >= 0; t--) {
    const [by, hw, ty] = tiers[t];
    for (let y = ty; y <= by; y++) {
      const w = Math.round(((y - ty) / (by - ty)) * hw);
      for (let x = -w; x <= w; x++) {
        let c = x < -w * 0.3 ? pal[2] : x > w * 0.45 ? pal[0] : pal[1];
        if (y === by && (x + t) % 3 === 0) continue;
        if (snow && y - ty < 2 + (x & 1)) c = x > 1 ? P.w2 : P.w4;
        pc.px(14 + x, y, c);
      }
    }
  }
  pc.outline();
  return sprite(pc, 14, 46);
}
function deadTree(rng, c = [P.wood1, '#2c1c1a', P.wood2], ember) {
  const pc = new PC(30, 42);
  shadow(pc, 15, 37.5, 8, 3);
  pc.rect(13, 18, 4, 20, c[0]); pc.vline(13, 18, 20, c[1]); pc.vline(16, 22, 14, c[2]);
  const br = [[14, 20, 6, 8], [15, 18, 24, 6], [14, 26, 4, 18], [16, 24, 26, 16], [15, 18, 14, 4], [8, 11, 5, 4], [22, 9, 27, 3]];
  for (const b of br) pc.thickLine(b[0], b[1], b[2] + rng.int(-1, 1), b[3] + rng.int(-1, 1), c[0], 2);
  if (ember) for (let i = 0; i < 6; i++) { const x = rng.int(4, 26), y = rng.int(3, 30); if (pc.get(x, y)) pc.px(x, y, rng.chance(0.5) ? P.r5 : P.r4); }
  pc.outline();
  return sprite(pc, 15, 38);
}
function willow(rng) {
  const pc = new PC(38, 46);
  shadow(pc, 19, 41.5, 11, 4);
  pc.rect(17, 24, 5, 18, '#4a4032'); pc.vline(17, 24, 18, '#352c24'); pc.vline(21, 28, 12, '#5e5240');
  const pal = ['#33594a', '#487a5c', '#6a9c70'];
  pc.ball(19, 15, 14, 10, pal[0], pal[1], pal[2]);
  for (let x = 5; x < 34; x += 2) { const len = rng.int(6, 16); for (let k = 0; k < len; k++) pc.px(x + (k > len / 2 ? rng.int(0, 1) : 0), 18 + k, k > len - 3 ? pal[2] : (x & 2) ? pal[0] : pal[1]); }
  pc.outline();
  return sprite(pc, 19, 42);
}
function bush(rng, pal, berry) {
  const pc = new PC(20, 16);
  shadow(pc, 10, 13.5, 8, 2.5);
  pc.ball(10, 9, 7, 5, pal[0], pal[1], pal[2]); pc.ball(5, 10, 4, 3.5, pal[0], pal[1], pal[2]); pc.ball(15, 10, 4, 3.5, pal[0], pal[1], pal[2]);
  for (let i = 0; i < 5; i++) { const x = rng.int(3, 16), y = rng.int(5, 12); if (pc.get(x, y) > 200) pc.px(x, y, berry || pal[3] || pal[2]); }
  pc.outline();
  return sprite(pc, 10, 13);
}
function rock(rng, cols, big, snow) {
  const w = big ? 26 : 16, h = big ? 22 : 12;
  const pc = new PC(w, h);
  shadow(pc, w / 2, h - 2.5, w / 2 - 1, 2.5);
  if (big) {
    pc.poly([[4, 19], [2, 12], [7, 4], [14, 2], [21, 6], [24, 14], [22, 19]], cols[0]);
    pc.poly([[7, 4], [14, 2], [21, 6], [15, 9], [8, 9]], cols[2]);
    pc.poly([[15, 9], [21, 6], [24, 14], [22, 19], [14, 19]], cols[1]);
    if (snow) pc.poly([[7, 4], [14, 2], [21, 6], [16, 7], [9, 7]], P.w4);
  } else {
    pc.poly([[2, 10], [2, 6], [6, 2], [11, 2], [14, 6], [14, 10]], cols[0]);
    pc.poly([[6, 2], [11, 2], [14, 6], [9, 5]], cols[2]);
    pc.poly([[9, 5], [14, 6], [14, 10], [8, 10]], cols[1]);
    if (snow) pc.hline(6, 2, 5, P.w4);
  }
  pc.speckle(rng, cols[1], 0.05);
  pc.outline();
  return sprite(pc, w / 2, h - 2);
}
function small(w, h, ax, ay, fn, outline = true) {
  const pc = new PC(w, h); fn(pc); if (outline) pc.outline(); return sprite(pc, ax, ay);
}

// ---- iso box helpers for buildings -------------------------------------------------------
class Box {
  constructor(w, d, hpx, extraTop = 0, pad = 2) {
    this.w = w; this.d = d; this.h = hpx; this.pad = pad; this.extra = extraTop;
    this.pc = new PC((w + d) * 16 + pad * 2, (w + d) * 8 + hpx + extraTop + pad * 2);
  }
  pt(tx, ty, z = 0) { return [this.pad + this.d * 16 + (tx - ty) * 16, this.pad + this.extra + this.h + (tx + ty) * 8 - z]; }
  quad(a, b, c, d, col) { this.pc.poly([this.pt(...a), this.pt(...b), this.pt(...c), this.pt(...d)], col); }
  tri(a, b, c, col) { this.pc.poly([this.pt(...a), this.pt(...b), this.pt(...c)], col); }
  // anchor = ground position of tile-space origin corner (0,0)
  sprite() { const [ax, ay] = this.pt(0, 0, 0); return sprite(this.pc, ax, ay); }
}

function house(rng, wall, roof, o = {}) {
  const w = o.w || 3, d = o.d || 3, wh = o.wh || 20, rh = o.rh || 16;
  const b = new Box(w, d, wh, rh + 6);
  const pc = b.pc;
  const wl = tri(wall), rf = tri(roof);
  // walls: SW face (y=d) and SE face (x=w)
  b.quad([0, d, 0], [w, d, 0], [w, d, wh], [0, d, wh], wl[0]);
  b.quad([w, 0, 0], [w, d, 0], [w, d, wh], [w, 0, wh], wl[1]);
  // timber frame
  const beam = P.wood1;
  for (const t of [0, w]) { const a = b.pt(t, d, 0), c = b.pt(t, d, wh); pc.line(a[0] - (t ? 1 : 0), a[1], c[0] - (t ? 1 : 0), c[1], beam); }
  { const a = b.pt(w, 0, 0), c = b.pt(w, 0, wh); pc.line(a[0] - 1, a[1], c[0] - 1, c[1], beam); }
  { const a = b.pt(0, d, wh * 0.5), c = b.pt(w, d, wh * 0.5); pc.line(a[0], a[1], c[0], c[1], darken(wall, 0.18)); }
  // stone footing
  b.quad([0, d, 0], [w, d, 0], [w, d, 4], [0, d, 4], P.stone2);
  b.quad([w, 0, 0], [w, d, 0], [w, d, 4], [w, 0, 4], P.stone1);
  // door on SW face
  const dx = o.doorAt ?? w * 0.5;
  b.quad([dx - 0.3, d, 0], [dx + 0.3, d, 0], [dx + 0.3, d, 13], [dx - 0.3, d, 13], P.wood2);
  b.quad([dx - 0.22, d, 0], [dx + 0.22, d, 0], [dx + 0.22, d, 11], [dx - 0.22, d, 11], P.wood3);
  { const k = b.pt(dx + 0.12, d, 6); pc.px(k[0], k[1], P.gold); }
  // windows
  const win = (face, t) => {
    const lit = o.lit !== false;
    const c1 = lit ? P.r6 : P.b2, c2 = lit ? P.r7 : P.b3;
    if (face === 0) { b.quad([t - 0.22, d, 8], [t + 0.22, d, 8], [t + 0.22, d, 15], [t - 0.22, d, 15], beam); b.quad([t - 0.15, d, 9], [t + 0.15, d, 9], [t + 0.15, d, 14], [t - 0.15, d, 14], c1); const k = b.pt(t - 0.08, d, 12); pc.px(k[0], k[1], c2); }
    else { b.quad([w, t - 0.22, 8], [w, t + 0.22, 8], [w, t + 0.22, 15], [w, t - 0.22, 15], beam); b.quad([w, t - 0.15, 9], [w, t + 0.15, 9], [w, t + 0.15, 14], [w, t - 0.15, 14], c1); const k = b.pt(w, t + 0.05, 12); pc.px(k[0], k[1], c2); }
  };
  if (w >= 3) { if (dx > 1) win(0, 0.6); if (dx < w - 1) win(0, w - 0.6); }
  win(1, d * 0.3); if (d >= 3) win(1, d * 0.72);
  // gable roof, ridge along x at y=d/2, with overhang
  const ov = 0.25, m = d / 2;
  b.tri([w, 0, wh], [w, d, wh], [w, m, wh + rh], wl[1]);
  { const a = b.pt(w, m, wh + rh - 6); pc.rect(a[0] - 1, a[1], 2, 3, beam); }
  b.quad([-ov, d + ov, wh - 2], [w + ov, d + ov, wh - 2], [w + ov, m, wh + rh], [-ov, m, wh + rh], rf[0]);
  // shingle rows
  for (let i = 1; i < 5; i++) {
    const t = i / 5; const yy = d + ov - (d / 2 + ov) * t, zz = wh - 2 + (rh + 2) * t;
    const a = b.pt(-ov, yy, zz), c = b.pt(w + ov, yy, zz); pc.line(a[0], a[1], c[0], c[1], rf[1]);
  }
  { const a = b.pt(-ov, m, wh + rh), c = b.pt(w + ov, m, wh + rh); pc.line(a[0], a[1], c[0], c[1], rf[2]); pc.line(a[0], a[1] - 1, c[0], c[1] - 1, rf[2]); }
  { const a = b.pt(-ov, d + ov, wh - 2), c = b.pt(w + ov, d + ov, wh - 2); pc.line(a[0], a[1], c[0], c[1], rf[1]); }
  // roof edge on the gable side
  { const a = b.pt(w + ov, d + ov, wh - 2), c = b.pt(w + ov, m, wh + rh), e = b.pt(w + ov, -ov, wh - 2); pc.line(a[0], a[1], c[0], c[1], rf[1]); pc.line(c[0], c[1], e[0], e[1], rf[1]); pc.line(a[0], a[1] - 1, c[0], c[1] - 1, rf[1]); }
  if (o.chimney) {
    const cx = w * 0.25, cz = wh + rh * 0.55;
    b.quad([cx, m + 0.6, cz], [cx + 0.4, m + 0.6, cz], [cx + 0.4, m + 0.6, cz + 12], [cx, m + 0.6, cz + 12], P.stone3);
    b.quad([cx + 0.4, m + 0.25, cz + 3], [cx + 0.4, m + 0.6, cz], [cx + 0.4, m + 0.6, cz + 12], [cx + 0.4, m + 0.25, cz + 12], P.stone2);
  }
  if (o.sign) { // hanging sign on SW wall
    const a = b.pt(o.signAt ?? 0.55, d, 17); pc.rect(a[0] - 3, a[1] - 3, 7, 6, P.wood4); pc.rect(a[0] - 2, a[1] - 2, 5, 4, o.sign); pc.px(a[0], a[1] - 4, beam);
  }
  pc.outline();
  return b.sprite();
}

function stall(awn1, awn2) {
  const b = new Box(2, 1, 12, 12);
  const pc = b.pc;
  b.quad([0, 1, 0], [2, 1, 0], [2, 1, 8], [0, 1, 8], P.wood3);
  b.quad([2, 0, 0], [2, 1, 0], [2, 1, 8], [2, 0, 8], P.wood2);
  b.quad([0, 0, 8], [2, 0, 8], [2, 1, 8], [0, 1, 8], P.wood4);
  // goods
  for (let i = 0; i < 4; i++) { const p = b.pt(0.3 + i * 0.45, 0.5, 9); pc.rect(p[0] - 1, p[1] - 2, 3, 3, [P.r3, P.g5, P.r6, P.b4][i]); }
  // posts
  for (const t of [0.05, 1.95]) { const a = b.pt(t, 1, 8), c = b.pt(t, 1, 22); pc.line(a[0], a[1], c[0], c[1], P.wood1); }
  // awning
  for (let i = 0; i < 6; i++) {
    const t0 = (i / 6) * 2.2 - 0.1, t1 = ((i + 1) / 6) * 2.2 - 0.1;
    b.quad([t0, 1.25, 19], [t1, 1.25, 19], [t1, -0.1, 25], [t0, -0.1, 25], i & 1 ? awn1 : awn2);
  }
  { const a = b.pt(-0.1, 1.25, 19), c = b.pt(2.1, 1.25, 19); pc.line(a[0], a[1] + 1, c[0], c[1] + 1, darken(awn1, 0.3)); }
  pc.outline();
  return b.sprite();
}

function fireFrames(n, big, unlitToo, cols = [P.r4, P.r5, P.r6, P.r7]) {
  const out = [];
  const rng = new RNG(77 + (big ? 5 : 0));
  const W = big ? 26 : 16, H = big ? 30 : 20;
  const base = (pc) => {
    shadow(pc, W / 2, H - 3.5, W / 2 - 2, 3);
    if (big) { // stone ring hearth
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; pc.ball(W / 2 + Math.cos(a) * 9, H - 5 + Math.sin(a) * 4, 2.4, 1.8, P.stone1, P.stone3, P.stone4); }
    }
    pc.thickLine(W / 2 - 5, H - 4, W / 2 + 4, H - 6, P.wood2, 2); pc.thickLine(W / 2 - 5, H - 6, W / 2 + 4, H - 4, P.wood3, 2);
  };
  for (let f = 0; f < n; f++) {
    const pc = new PC(W, H); base(pc);
    const fh = big ? 16 : 10, fw = big ? 6 : 4;
    for (let y = 0; y < fh; y++) {
      const t = y / fh;
      const w = Math.max(0.6, fw * Math.sin(Math.PI * (0.15 + 0.85 * (1 - t))) * (0.75 + rng.range(-0.15, 0.2)));
      const off = Math.sin(f * 2.1 + y * 0.6) * (1 - t < 0.6 ? 1.2 : 0.3);
      for (let x = -w; x <= w; x++) {
        const r = Math.abs(x) / w;
        pc.px(W / 2 + x + off * t * 1.5, H - 6 - y, r > 0.75 ? cols[0] : r > 0.45 ? cols[1] : t > 0.6 ? cols[1] : r > 0.2 ? cols[2] : cols[3]);
      }
    }
    pc.px(W / 2 + rng.int(-4, 4), H - 8 - fh - rng.int(0, 3), cols[2]);
    pc.outline();
    out.push(sprite(pc, W / 2, H - 4));
  }
  if (unlitToo) { const pc = new PC(W, H); base(pc); pc.px(W / 2, H - 7, P.a2); pc.outline(); out.unlit = sprite(pc, W / 2, H - 4); }
  return out;
}

function beaconSprites() {
  const mk = (lit, f) => {
    const pc = new PC(30, 58);
    shadow(pc, 15, 53.5, 12, 4);
    // stepped stone base
    pc.poly([[3, 53], [15, 47], [27, 53], [15, 57]], P.stone3); pc.poly([[3, 53], [15, 57], [15, 55], [3, 51]], P.stone2);
    pc.poly([[3, 51], [15, 45], [27, 51], [15, 56]], P.stone4); pc.poly([[15, 56], [27, 51], [27, 53], [15, 57]], P.stone1);
    // pillar
    pc.rect(11, 22, 8, 28, P.stone3); pc.rect(11, 22, 2, 28, P.stone4); pc.rect(17, 22, 2, 28, P.stone1);
    for (let y = 26; y < 48; y += 6) pc.hline(11, y, 8, P.stone2);
    pc.rect(13, 30, 4, 8, lit ? P.r6 : P.p3); pc.px(14, 32, lit ? P.r7 : P.p4); pc.px(15, 35, lit ? P.r7 : P.p4);
    // bowl
    pc.poly([[6, 16], [24, 16], [20, 23], [10, 23]], P.stone2); pc.hline(6, 15, 18, P.stone4); pc.hline(7, 16, 16, P.stone1);
    if (lit) {
      const cols = [P.r4, P.r5, P.r6, P.r7];
      for (let y = 0; y < 15; y++) {
        const t = y / 15; const w = 6.5 * Math.sin(Math.PI * (0.2 + 0.8 * (1 - t))) * (0.85 + 0.15 * Math.sin(f * 1.9 + y));
        const off = Math.sin(f * 2.1 + y * 0.5) * t * 2;
        for (let x = -w; x <= w; x++) { const r = Math.abs(x) / w; pc.px(15 + x + off, 14 - y, r > 0.75 ? cols[0] : r > 0.45 ? cols[1] : r > 0.2 ? cols[2] : cols[3]); }
      }
    } else { pc.hline(9, 14, 12, P.a1); pc.px(12, 13, P.a2); pc.px(16, 13, P.a2); pc.px(14, 12, P.p4); }
    pc.outline();
    return sprite(pc, 15, 53);
  };
  return { unlit: mk(false, 0), lit: [mk(true, 0), mk(true, 1), mk(true, 2), mk(true, 3)] };
}

function portalFrames(cols, n = 4) {
  const out = [];
  for (let f = 0; f < n; f++) {
    const pc = new PC(28, 40);
    shadow(pc, 14, 36.5, 11, 3);
    // stone arch
    for (let a = 0; a <= 20; a++) { const t = Math.PI * (a / 20); const x = 14 - Math.cos(t) * 11, y = 20 - Math.sin(t) * 16; pc.rect(x - 1, y - 1, 3, 3, a % 4 < 2 ? P.stone3 : P.stone2); }
    pc.rect(2, 20, 3, 17, P.stone3); pc.rect(23, 20, 3, 17, P.stone2); pc.vline(2, 20, 17, P.stone4);
    for (let y = 6; y < 37; y++) for (let x = 5; x < 23; x++) {
      const dx = (x - 13.5) / 9, dy = (y - 21) / 16;
      const r = Math.sqrt(dx * dx + dy * dy);
      if (y < 20 && r > 1) continue;
      const a = Math.atan2(dy, dx) + r * 4 - f * (Math.PI * 2 / n);
      const k = Math.sin(a * 2) * 0.5 + 0.5;
      pc.px(x, y, r < 0.18 ? cols[3] : k > 0.7 ? cols[2] : k > 0.35 ? cols[1] : cols[0]);
    }
    pc.outline();
    out.push(sprite(pc, 14, 36));
  }
  return out;
}

export function buildWorldSprites() {
  const S = {};
  const rng = new RNG(1234);
  // tiles
  S.tiles = TERRAIN.map((def) => { const r = def.seed ? new RNG(def.seed) : rng; const v = []; for (let i = 0; i < 4; i++) v.push(makeTile(def, r).toCanvas()); return v; });
  S.fringe = TERRAIN.map((def) => {
    if (def.pri <= 0) return null;
    const e = []; for (let edge = 0; edge < 4; edge++) e.push([makeFringe(def, edge, rng).toCanvas(), makeFringe(def, edge, rng).toCanvas()]);
    return e;
  });
  S.shore = [0, 1, 2, 3].map((e) => [makeShore(e, rng, '#6e5236', '#c2e6f5').toCanvas(), makeShore(e, rng, '#6e5236', '#c2e6f5').toCanvas()]);
  S.shoreDark = [0, 1, 2, 3].map((e) => [makeShore(e, rng, '#3a3528', '#7ab0a0').toCanvas()]);
  // water sparkle overlay frames
  S.sparkle = [0, 1, 2].map((f) => { const pc = new PC(8, 3); if (f === 0) pc.hline(2, 1, 3, '#c2e6f5'); else if (f === 1) { pc.hline(1, 1, 5, '#c2e6f5'); pc.px(3, 0, '#ffffff'); } else pc.hline(3, 1, 2, '#86c9ea'); return sprite(pc, 4, 1); });
  S.lavaGlow = [0, 1].map((f) => { const pc = new PC(8, 4); pc.hline(1 + f, 1, 4, P.r7); pc.hline(2, 2, 3 + f, P.r6); return sprite(pc, 4, 2); });

  // blocks
  const B = S.blocks = {};
  const gray = [P.stone3, P.stone2, P.stone4], grayD = [P.stone2, P.stone1, P.stone3];
  const mkCliff = (h, top, l, r, snow) => blockSprite(h, top, l, r, {
    rng, post: (pc, g) => {
      // rim: light on the far edges, dark on the near edges so stacked blocks still read as rock
      for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) { if (!inDiamond(x, y)) continue; const [u, v] = uv(x, y); if (u < 0.07 || v < 0.07) pc.px(x, y, top[2]); else if (u > 0.93 || v > 0.93) pc.px(x, y, top[1]); }
      for (let i = 0; i < 3; i++) { let x = g.int(2, 29), y = 12 + g.int(0, 6); for (let k = 0; k < h - 6; k += 2) { if (pc.get(x, y + k) > 200) pc.px(x, y + k, x < 16 ? l[1] : r[1]); if (g.chance(0.4)) x += g.int(-1, 1); } }
      if (snow) for (let x = 0; x < 32; x++) { const e = Math.floor(7.5 + (8 - (Math.abs(x - 15.5)) / 2)); for (let k = 1; k <= 1 + ((x * 7) % 3); k++) pc.px(x, e + k, P.w3); }
    },
  });
  B.cliff = [mkCliff(22, ['#8c8896', P.stone3, P.stone4], gray, grayD), mkCliff(28, ['#8c8896', P.stone3, P.stone4], gray, grayD), mkCliff(17, ['#8c8896', P.stone3, P.stone4], gray, grayD)];
  B.cliffGrass = [mkCliff(22, ['#5f9c46', '#528c3e', '#84b858'], gray, grayD), mkCliff(27, ['#5f9c46', '#528c3e', '#84b858'], gray, grayD)];
  B.cliffSnow = [mkCliff(24, [P.w3, P.w2, P.w4], [P.w1, '#7189ad', P.w2], ['#7189ad', '#5a7096', P.w1], true), mkCliff(32, [P.w3, P.w2, P.w4], [P.w1, '#7189ad', P.w2], ['#7189ad', '#5a7096', P.w1], true)];
  B.cliffAsh = [mkCliff(22, [P.a3, P.a2, P.a4], [P.a2, P.a1, P.a3], [P.a1, '#1c181c', P.a2]), mkCliff(30, [P.a3, P.a2, P.a4], [P.a2, P.a1, P.a3], [P.a1, '#1c181c', P.a2])];
  B.cliffMud = [mkCliff(18, ['#6a6a46', '#59593c', '#84875a'], [P.m2, P.m1, P.m3], [P.m1, '#2a261c', P.m2])];
  B.wallStone = [blockSprite(20, [P.stone2, P.stone1, P.stone3], [P.stone3, P.stone1, P.stone4], [P.stone2, P.stone1, P.stone3], { rng, brick: true, topEdge: P.stone3 })];
  B.wallRoot = [blockSprite(20, ['#4c3c2c', '#3d3024', '#5c4a36'], ['#6e5a42', '#4c3c2c', '#84704f'], ['#574634', '#3d3024', '#6e5a42'], {
    rng, post: (pc, g) => { for (let i = 0; i < 4; i++) { let x = g.int(1, 30); for (let k = 0; k < 14; k++) { const e = Math.floor(7.5 + (8 - (Math.abs(x - 15.5)) / 2)); if (pc.get(x, e + 2 + k) > 200) pc.px(x, e + 2 + k, k % 5 === 4 ? '#3f7d42' : '#3b2620'); if (g.chance(0.3)) x += g.int(-1, 1); } } pc.speckle(g, '#3f7d42', 0.05, 0, 0, 32, 14); },
  })];
  B.wallCrypt = [blockSprite(20, ['#3e5558', '#334548', '#4a6468'], ['#5c7a7c', '#3e5558', '#74908e'], ['#4a6468', '#334548', '#5c7a7c'], { rng, brick: true, topEdge: '#4a6468', post: (pc, g) => pc.speckle(g, '#3f7d42', 0.04) })];
  B.wallIce = [blockSprite(22, [P.b5, P.b4, P.b6], [P.b4, P.b3, P.b6], [P.b3, P.b2, P.b5], { rng, topEdge: P.b6, post: (pc, g) => { for (let i = 0; i < 4; i++) { const x = g.int(2, 28), y = g.int(14, 28); pc.line(x, y, x + 2, y + 5, P.b6); } } })];
  B.wallSpire = [blockSprite(22, [P.p1, '#1c102e', P.p2], [P.p2, P.p1, P.p3], ['#2e1a4c', P.p1, P.p2], { rng, brick: true, topEdge: P.p2, post: (pc) => { pc.px(7, 18, P.gold); pc.px(8, 19, P.gold); pc.px(7, 20, P.gold); pc.px(24, 18, P.r5); pc.px(23, 19, P.r5); pc.px(24, 20, P.r5); } })];
  B.wallRift = [blockSprite(24, [P.p2, P.p1, P.p3], [P.p3, P.p2, P.p4], [P.p2, P.p1, P.p3], { rng, post: (pc, g) => { for (let i = 0; i < 3; i++) { const x = g.int(3, 27), y = g.int(12, 30); pc.line(x, y, x + g.int(-2, 2), y + 6, P.p5); pc.px(x, y, P.p6); } } })];
  B.wallCave = [blockSprite(21, ['#4a4552', '#3d3945', '#57525e'], ['#5e5966', '#45404c', '#726c7a'], ['#4d4855', '#383440', '#5e5966'], { rng })];
  // low "cutaway" variants: near walls are drawn short so they never hide the action
  const lowOf = (top, l, r, brick, edge) => [blockSprite(7, top, l, r, { rng, brick, topEdge: edge })];
  B.wallStoneLow = lowOf([P.stone2, P.stone1, P.stone3], [P.stone3, P.stone1, P.stone4], [P.stone2, P.stone1, P.stone3], true, P.stone3);
  B.wallRootLow = lowOf(['#4c3c2c', '#3d3024', '#5c4a36'], ['#6e5a42', '#4c3c2c', '#84704f'], ['#574634', '#3d3024', '#6e5a42'], false, '#5c4a36');
  B.wallCryptLow = lowOf(['#3e5558', '#334548', '#4a6468'], ['#5c7a7c', '#3e5558', '#74908e'], ['#4a6468', '#334548', '#5c7a7c'], true, '#4a6468');
  B.wallIceLow = lowOf([P.b5, P.b4, P.b6], [P.b4, P.b3, P.b6], [P.b3, P.b2, P.b5], false, P.b6);
  B.wallSpireLow = lowOf([P.p1, '#1c102e', P.p2], [P.p2, P.p1, P.p3], ['#2e1a4c', P.p1, P.p2], true, P.p2);
  B.wallRiftLow = lowOf([P.p2, P.p1, P.p3], [P.p3, P.p2, P.p4], [P.p2, P.p1, P.p3], false, P.p3);
  B.wallCaveLow = lowOf(['#4a4552', '#3d3945', '#57525e'], ['#5e5966', '#45404c', '#726c7a'], ['#4d4855', '#383440', '#5e5966'], false, '#57525e');
  B.gloamWall = [0, 1].map((f) => blockSprite(26, [P.p2, P.p1, P.p3], [P.p3, P.p1, P.p4], [P.p2, P.p1, P.p3], { rng, post: (pc, g) => { for (let i = 0; i < 7; i++) { const x = g.int(2, 29), y = g.int(4, 34); if (pc.get(x, y) > 200) { pc.px(x, y, f ? P.p6 : P.p5); pc.px(x, y + 1, P.p4); } } } }));
  B.hedge = [blockSprite(12, ['#3f7d42', '#336b3a', '#579650'], ['#336b3a', '#2a5a31', '#3f7d42'], ['#2a5a31', '#1f4a28', '#336b3a'], { rng })];
  B.fence = [small(32, 26, 16, 10, (pc) => { // low wooden fence on tile edges (drawn as block-ish)
    for (const [x, y] of [[4, 17], [15, 22], [27, 17], [15, 11]]) { pc.rect(x, y - 9, 2, 9, P.wood3); pc.px(x, y - 9, P.wood4); }
    pc.line(5, 11, 15, 16, P.wood4); pc.line(16, 16, 27, 11, P.wood2); pc.line(5, 14, 15, 19, P.wood4); pc.line(16, 19, 27, 14, P.wood2);
  })];

  // objects
  const O = S.obj = {};
  const gp = [P.g2, P.g3, P.g4, P.g5];
  O.oak = [oak(rng, gp), oak(rng, ['#2a6a3a', '#3f8a45', '#6aae52', '#9ed068']), oak(rng, gp)];
  O.oakDark = [oak(rng, ['#1b3a30', '#28523a', '#3a7048', '#52904a']), oak(rng, ['#1f4034', '#2c5a3c', '#44804a', '#5a9a52'])];
  O.oakAutumn = [oak(rng, ['#8f3b2a', '#c45c32', '#e58a3f', '#f8c96a']), oak(rng, ['#9a5a1e', '#cf8a2e', '#eab54a', '#f8dc7a'])];
  O.pine = [pine(rng, ['#1d4a3c', '#2a6a4c', '#3f8a5c']), pine(rng, ['#1f4034', '#2c5a3c', '#44804a'])];
  O.pineSnow = [pine(rng, ['#1d4a4a', '#2a6a62', '#3f8a78'], true), pine(rng, ['#234a50', '#2f6468', '#4a8884'], true)];
  O.dead = [deadTree(rng), deadTree(rng)];
  O.deadAsh = [deadTree(rng, ['#2a2428', '#1c181c', '#3f373c'], true), deadTree(rng, ['#2a2428', '#1c181c', '#3f373c'], true)];
  O.willow = [willow(rng), willow(rng)];
  O.bush = [bush(rng, gp), bush(rng, gp, P.r3), bush(rng, ['#2a6a3a', '#3f8a45', '#6aae52'], P.pink)];
  O.bushSnow = [bush(rng, [P.w1, P.w2, P.w4, P.w3])];
  O.bushDry = [bush(rng, ['#5e5240', '#7a6a4a', '#948258', '#a89868'])];
  O.rock = [rock(rng, gray), rock(rng, gray)];
  O.boulder = [rock(rng, gray, true), rock(rng, [P.stone2, P.stone1, P.stone3], true)];
  O.boulderSnow = [rock(rng, [P.w1, '#7189ad', P.w2], true, true)];
  O.boulderAsh = [rock(rng, [P.a2, P.a1, P.a3], true)];
  O.rockAsh = [rock(rng, [P.a2, P.a1, P.a3])];
  O.rockSnow = [rock(rng, [P.w1, '#7189ad', P.w2], false, true)];
  // ground decor (non-solid, no outline to sit in the grass)
  const flower = (c, c2) => small(8, 8, 4, 7, (pc) => { pc.px(3, 6, P.g2); pc.px(3, 5, P.g3); pc.px(3, 3, c2); pc.px(2, 4, c); pc.px(4, 4, c); pc.px(3, 4, P.r6); pc.px(3, 2, c); pc.px(5, 6, P.g3); pc.px(6, 5, c); }, false);
  O.flower = [flower(P.r3, P.r4), flower(P.w4, P.w3), flower(P.p5, P.p4), flower(P.r6, P.r5), flower(P.b5, P.b4)];
  O.tuft = [0, 1, 2].map((i) => small(8, 6, 4, 5, (pc) => { for (let k = 0; k < 4; k++) { const x = 1 + k * 2 - (i & 1); pc.vline(x, 5 - 2 - ((k + i) % 3), 2 + ((k + i) % 3), k & 1 ? '#84b858' : '#528c3e'); } }, false));
  O.tuftDry = [small(8, 6, 4, 5, (pc) => { for (let k = 0; k < 4; k++) pc.vline(1 + k * 2, 1 + (k % 2), 4 - (k % 2), k & 1 ? '#c9c66c' : '#97953f'); }, false)];
  O.reed = [0, 1].map((i) => small(10, 14, 5, 13, (pc) => { for (let k = 0; k < 4; k++) { const x = 1 + k * 2 + (i ? 1 : 0), h = 8 + ((k * 3 + i) % 4); pc.vline(x, 13 - h, h, k & 1 ? '#6a9c70' : '#487a5c'); if (k % 2 === 0) pc.vline(x, 13 - h - 1, 3, P.wood2); } }, false));
  O.lily = [small(10, 6, 5, 3, (pc) => { pc.ellipse(5, 3, 4, 2, '#487a5c'); pc.px(3, 2, '#6a9c70'); pc.px(5, 3, '#33594a'); pc.px(6, 2, P.pink); }, false)];
  O.shroomDecor = [small(8, 8, 4, 7, (pc) => { pc.vline(3, 4, 3, P.s4); pc.hline(1, 3, 5, P.r3); pc.hline(2, 2, 3, P.r4); pc.px(2, 3, P.w4); pc.px(5, 5, P.s4); pc.px(5, 4, P.r3); }), small(8, 8, 4, 7, (pc) => { pc.vline(3, 4, 3, P.s4); pc.hline(1, 3, 5, P.p4); pc.hline(2, 2, 3, P.p5); pc.px(4, 3, P.p6); })];
  O.bones = [small(12, 7, 6, 5, (pc) => { pc.line(1, 4, 9, 2, P.s4); pc.px(1, 3, P.s4); pc.px(10, 3, P.s4); pc.ellipse(7, 4.5, 2, 1.5, P.w3); pc.px(6, 4, P.ink); }, false)];
  O.stump = [small(14, 12, 7, 9, (pc) => { shadow(pc, 7, 9.5, 6, 2); pc.rect(3, 4, 8, 6, P.wood2); pc.ellipse(7, 4, 4, 2, P.wood4); pc.px(7, 4, P.wood3); pc.vline(3, 5, 5, P.wood1); })];
  O.log = [small(20, 10, 10, 8, (pc) => { shadow(pc, 10, 8, 8, 2); pc.rect(3, 3, 14, 5, P.wood3); pc.hline(3, 3, 14, P.wood4); pc.hline(3, 7, 14, P.wood1); pc.ellipse(17, 5.5, 2, 2.5, P.wood5); pc.px(17, 5, P.wood3); })];
  O.crystal = [0, 1].map((i) => small(14, 20, 7, 17, (pc) => { shadow(pc, 7, 17, 5, 2); const c = i ? [P.b3, P.b5, P.b6] : [P.p3, P.p5, P.p6]; pc.poly([[5, 17], [3, 8], [6, 1], [9, 8], [8, 17]], c[1]); pc.poly([[6, 1], [9, 8], [8, 17], [6, 17]], c[0]); pc.vline(5, 5, 8, c[2]); pc.poly([[9, 17], [9, 11], [11, 7], [12, 12], [12, 17]], c[0]); pc.vline(10, 10, 5, c[1]); }));
  O.iceSpike = [small(14, 22, 7, 19, (pc) => { shadow(pc, 7, 19, 5, 2); pc.poly([[3, 19], [6, 1], [10, 19]], P.b5); pc.poly([[6, 1], [10, 19], [7, 19]], P.b4); pc.vline(5, 8, 8, P.b6); pc.poly([[9, 19], [11, 9], [13, 19]], P.b4); })];
  O.emberCrack = [small(16, 8, 8, 4, (pc) => { let x = 1, y = 4; for (let k = 0; k < 13; k++) { pc.px(x, y, k % 4 === 0 ? P.r6 : P.r4); x++; y += [0, 1, -1, 0, -1, 1, 0][k % 7]; } }, false)];
  O.grave = [small(12, 14, 6, 12, (pc) => { shadow(pc, 6, 12, 4.5, 1.8); pc.rect(3, 3, 6, 9, P.stone3); pc.hline(4, 2, 4, P.stone3); pc.vline(3, 3, 9, P.stone4); pc.hline(5, 5, 2, P.stone1); pc.vline(5.5, 4, 4, P.stone1); pc.px(8, 10, '#3f7d42'); })];
  O.pillar = [small(14, 30, 7, 26, (pc) => { shadow(pc, 7, 26, 6, 2.5); pc.rect(4, 6, 6, 20, P.stone4); pc.vline(4, 6, 20, P.stone5); pc.rect(8, 6, 2, 20, P.stone2); pc.rect(3, 4, 8, 3, P.stone3); pc.rect(3, 24, 8, 3, P.stone3); pc.px(6, 12, P.stone2); pc.px(7, 18, P.stone2); }), small(14, 18, 7, 14, (pc) => { shadow(pc, 7, 14, 6, 2.5); pc.rect(4, 6, 6, 8, P.stone4); pc.rect(8, 6, 2, 8, P.stone2); pc.poly([[4, 6], [6, 3], [8, 5], [10, 6]], P.stone3); pc.rect(3, 12, 8, 3, P.stone3); })];
  O.statue = [small(18, 34, 9, 30, (pc) => { // hooded lantern-bearer statue
    shadow(pc, 9, 30, 7, 3); pc.rect(3, 25, 12, 5, P.stone2); pc.hline(3, 25, 12, P.stone4);
    pc.poly([[5, 25], [6, 12], [12, 12], [13, 25]], P.stone3); pc.vline(6, 13, 12, P.stone4);
    pc.ellipse(9, 9, 3.5, 4, P.stone3); pc.rect(7, 8, 4, 3, P.stone1); pc.line(13, 14, 15, 18, P.stone3); pc.rect(14, 18, 3, 4, P.stone4); pc.px(15, 20, P.r6);
  })];
  // village props
  O.crate = [small(14, 15, 7, 12, (pc) => { shadow(pc, 7, 12, 6, 2); pc.poly([[1, 5], [7, 2], [13, 5], [7, 8]], P.wood5); pc.poly([[1, 5], [7, 8], [7, 14], [1, 11]], P.wood4); pc.poly([[7, 8], [13, 5], [13, 11], [7, 14]], P.wood3); pc.line(1, 5, 7, 14, P.wood2); pc.line(13, 5, 7, 14, P.wood2); })];
  O.barrel = [small(12, 16, 6, 13, (pc) => { shadow(pc, 6, 13, 5, 2); pc.rect(2, 3, 8, 11, P.wood3); pc.vline(2, 4, 9, P.wood4); pc.vline(9, 4, 9, P.wood2); pc.ellipse(6, 3, 4, 1.6, P.wood5); pc.hline(2, 6, 8, P.stone2); pc.hline(2, 11, 8, P.stone2); })];
  O.pot = [small(10, 12, 5, 10, (pc) => { shadow(pc, 5, 10, 4, 1.5); pc.ball(5, 7, 3.6, 3.6, P.r2, '#a85a3a', P.r5); pc.hline(3, 3, 4, '#a85a3a'); pc.hline(3, 2, 4, P.r5); })];
  O.well = [small(24, 30, 12, 24, (pc) => { shadow(pc, 12, 24, 10, 4); pc.ellipse(12, 20, 9, 5, P.stone2); pc.rect(3, 15, 18, 6, P.stone3); pc.ellipse(12, 15, 9, 5, P.stone4); pc.ellipse(12, 15, 6.5, 3.4, P.b1); pc.px(10, 15, P.b3); pc.vline(4, 3, 12, P.wood2); pc.vline(19, 3, 12, P.wood2); pc.poly([[1, 5], [12, 0], [23, 5], [12, 4]], P.r2); pc.hline(5, 6, 14, P.wood3); pc.vline(12, 6, 6, P.s1); })];
  O.lamp = [small(10, 28, 5, 26, (pc) => { shadow(pc, 5, 26, 3.5, 1.5); pc.vline(4, 8, 18, P.stone1); pc.vline(5, 8, 18, P.stone2); pc.rect(2, 2, 6, 6, P.stone1); pc.rect(3, 3, 4, 4, P.r6); pc.px(4, 4, P.r7); pc.hline(2, 1, 6, P.stone2); pc.hline(3, 25, 4, P.stone2); })];
  O.sign = [small(14, 16, 7, 14, (pc) => { shadow(pc, 7, 14, 4, 1.5); pc.vline(6, 6, 8, P.wood2); pc.vline(7, 6, 8, P.wood3); pc.rect(1, 2, 12, 6, P.wood4); pc.hline(1, 2, 12, P.wood5); pc.hline(3, 4, 7, P.wood2); pc.hline(3, 6, 5, P.wood2); })];
  O.bench = [small(20, 12, 10, 9, (pc) => { shadow(pc, 10, 10, 8, 2); pc.poly([[2, 5], [12, 1], [18, 4], [8, 8]], P.wood4); pc.vline(3, 6, 4, P.wood2); pc.vline(8, 8, 3, P.wood2); pc.vline(17, 5, 4, P.wood2); })];
  O.table = [small(22, 16, 11, 12, (pc) => { shadow(pc, 11, 13, 9, 3); pc.poly([[1, 6], [11, 1], [21, 6], [11, 11]], P.wood4); pc.poly([[1, 6], [11, 11], [11, 13], [1, 8]], P.wood2); pc.poly([[11, 11], [21, 6], [21, 8], [11, 13]], P.wood1); pc.vline(2, 8, 5, P.wood2); pc.vline(11, 12, 4, P.wood2); pc.vline(20, 8, 5, P.wood1); pc.rect(8, 4, 3, 3, P.w4); pc.rect(12, 5, 3, 3, P.r3); pc.px(13, 6, P.r6); })];
  O.hay = [small(18, 14, 9, 11, (pc) => { shadow(pc, 9, 11, 8, 2.5); pc.ball(9, 7, 7.5, 5.5, '#a3855a', '#d6b25a', '#f0d77c'); pc.hline(3, 6, 12, '#a3855a'); pc.hline(3, 9, 12, '#a3855a'); })];
  O.anvil = [small(16, 14, 8, 11, (pc) => { shadow(pc, 8, 11, 6, 2); pc.rect(5, 8, 6, 4, P.wood2); pc.rect(2, 3, 12, 3, P.stone2); pc.hline(2, 3, 13, P.stone4); pc.rect(5, 6, 6, 2, P.stone1); pc.px(1, 4, P.stone2); })];
  O.forge = [0, 1].map((f) => small(22, 26, 11, 22, (pc) => { shadow(pc, 11, 22, 9, 3); pc.rect(3, 9, 16, 13, P.stone2); pc.rect(3, 9, 3, 13, P.stone3); pc.poly([[3, 9], [11, 5], [19, 9], [11, 12]], P.stone4); pc.rect(7, 13, 8, 7, P.black); pc.rect(8, 15 + f, 6, 5 - f, P.r4); pc.rect(9, 16, 4, 4, P.r6); pc.px(10 + f, 17, P.r7); pc.rect(13, 0, 4, 8, P.stone3); pc.vline(16, 0, 8, P.stone1); }));
  O.cookpot = [0, 1].map((f) => small(16, 18, 8, 15, (pc) => { shadow(pc, 8, 15, 6, 2); pc.line(2, 15, 6, 3, P.wood2); pc.line(13, 15, 9, 3, P.wood2); pc.ball(8, 10, 5, 4, P.a1, P.a2, P.a4); pc.hline(4, 7, 8, P.a3); pc.hline(5, 7, 6, '#8a6a3a'); pc.px(6 + f * 3, 5 - f, P.w3); pc.px(9 - f * 2, 3 + f, P.w2); pc.px(6, 14, P.r5); pc.px(9, 14, P.r4); pc.px(7 + f, 13, P.r6); }));
  O.board = [small(22, 24, 11, 21, (pc) => { shadow(pc, 11, 21, 8, 2.5); pc.vline(3, 6, 16, P.wood2); pc.vline(18, 6, 16, P.wood2); pc.rect(2, 3, 18, 12, P.wood4); pc.rect(3, 4, 16, 10, P.wood3); pc.rect(5, 5, 4, 5, P.s4); pc.rect(11, 6, 5, 4, P.s4); pc.rect(7, 10, 4, 3, P.w3); pc.px(6, 5, P.r3); pc.px(13, 6, P.r3); pc.poly([[1, 3], [11, 0], [21, 3]], P.r2); })];
  O.stash = [small(18, 16, 9, 13, (pc) => { shadow(pc, 9, 13, 8, 2.5); pc.rect(2, 6, 14, 7, P.p3); pc.rect(2, 3, 14, 4, P.p4); pc.hline(2, 3, 14, P.p5); pc.vline(2, 4, 9, P.gold); pc.vline(15, 4, 9, P.gold); pc.hline(2, 7, 14, P.gold); pc.rect(8, 6, 2, 3, P.gold); })];
  O.cardtable = [small(22, 18, 11, 14, (pc) => { shadow(pc, 11, 15, 9, 3); pc.poly([[1, 8], [11, 3], [21, 8], [11, 13]], '#2c5a37'); pc.poly([[1, 8], [11, 13], [11, 15], [1, 10]], P.wood2); pc.poly([[11, 13], [21, 8], [21, 10], [11, 15]], P.wood1); pc.vline(2, 10, 5, P.wood2); pc.vline(11, 14, 4, P.wood2); pc.vline(20, 10, 5, P.wood1); pc.rect(7, 6, 3, 2, P.w4); pc.rect(11, 8, 3, 2, P.r3); pc.rect(13, 5, 3, 2, P.b4); pc.px(10, 10, P.gold); })];
  O.boat = [small(30, 16, 15, 11, (pc) => { pc.poly([[2, 6], [28, 6], [24, 13], [6, 13]], P.wood3); pc.hline(2, 6, 27, P.wood5); pc.hline(6, 13, 18, P.wood1); pc.hline(8, 9, 14, P.wood2); })];
  O.tent = [small(30, 26, 15, 22, (pc) => { shadow(pc, 15, 22, 13, 3.5); pc.poly([[2, 21], [15, 2], [28, 21]], '#b0623a'); pc.poly([[15, 2], [28, 21], [18, 23]], '#8a4a30'); pc.poly([[12, 22], [15, 9], [18, 23]], P.ink); pc.line(15, 2, 15, 0, P.wood2); pc.line(2, 21, 15, 2, '#d08a4a'); })];
  // interactive
  O.chest = [small(18, 16, 9, 13, (pc) => { shadow(pc, 9, 13, 8, 2.5); pc.rect(2, 7, 14, 6, P.wood3); pc.rect(2, 3, 14, 5, P.wood4); pc.hline(3, 2, 12, P.wood4); pc.hline(2, 3, 14, P.wood5); pc.vline(2, 3, 10, P.gold); pc.vline(15, 3, 10, P.gold); pc.hline(2, 7, 14, P.gold); pc.rect(8, 6, 2, 3, P.r6); pc.vline(9, 9, 4, P.wood2); })];
  O.chestOpen = [small(18, 18, 9, 15, (pc) => { shadow(pc, 9, 15, 8, 2.5); pc.rect(2, 9, 14, 6, P.wood3); pc.rect(3, 9, 12, 2, P.black); pc.hline(4, 10, 10, P.gold); pc.px(6, 9, P.r6); pc.px(11, 9, P.r7); pc.poly([[2, 8], [3, 1], [14, 1], [15, 8]], P.wood2); pc.hline(3, 1, 12, P.wood4); pc.vline(2, 9, 6, P.gold); pc.vline(15, 9, 6, P.gold); })];
  O.chestRare = [small(18, 16, 9, 13, (pc) => { shadow(pc, 9, 13, 8, 2.5); pc.rect(2, 7, 14, 6, P.p3); pc.rect(2, 3, 14, 5, P.p4); pc.hline(3, 2, 12, P.p4); pc.hline(2, 3, 14, P.p5); pc.vline(2, 3, 10, P.gold); pc.vline(15, 3, 10, P.gold); pc.hline(2, 7, 14, P.gold); pc.rect(8, 6, 2, 3, P.r7); pc.vline(5, 4, 9, P.gold); pc.vline(12, 4, 9, P.gold); })];
  O.campfire = fireFrames(4, false, true);
  O.hearth = fireFrames(4, true, true);
  O.gloamfire = fireFrames(4, false, false, [P.p3, P.p4, P.p5, P.p6]);
  O.beacon = beaconSprites();
  O.portal = portalFrames([P.p2, P.p3, P.p5, P.p6]);
  O.portalGold = portalFrames([P.r4, P.r5, P.r6, P.r7]);
  O.cave = [small(34, 30, 17, 24, (pc) => { // dungeon entrance: rocky mound with dark mouth
    shadow(pc, 17, 25, 15, 4);
    pc.poly([[1, 25], [4, 12], [11, 4], [22, 2], [30, 10], [33, 25], [17, 29]], P.stone3);
    pc.poly([[11, 4], [22, 2], [30, 10], [20, 9]], P.stone4); pc.poly([[20, 9], [30, 10], [33, 25], [24, 27]], P.stone2);
    pc.poly([[9, 26], [10, 14], [14, 10], [20, 10], [24, 14], [25, 26], [17, 28]], P.black);
    pc.poly([[12, 26], [13, 17], [16, 14], [19, 14], [21, 17], [22, 26]], P.p1);
    pc.px(4, 22, '#3f7d42'); pc.px(5, 23, '#3f7d42'); pc.px(28, 21, '#3f7d42');
  })];
  O.stairs = [small(32, 22, 16, 6, (pc) => { for (let i = 0; i < 5; i++) { pc.poly([[16 - i * 2.4, 3 + i * 3.4], [28 - i * 2.4, 9 + i * 3.4 - 6 + 6], [16, 15 + i * 1.2], [4 + i * 2.4, 9 + i * 3.4]], i === 4 ? P.black : mix(P.stone3, P.black, i / 5)); } pc.poly([[1, 8], [16, 0], [31, 8], [16, 3]], P.stone4); }, false)];
  O.tablet = [small(14, 20, 7, 17, (pc) => { shadow(pc, 7, 17, 5.5, 2); pc.poly([[3, 17], [3, 5], [5, 2], [9, 2], [11, 5], [11, 17]], P.stone3); pc.vline(3, 5, 12, P.stone4); pc.vline(10, 5, 12, P.stone2); for (let y = 6; y < 15; y += 2) pc.hline(5, y, 4 + (y % 4 ? 0 : 1), P.r6); })];
  O.ore = [small(18, 14, 9, 12, (pc) => { shadow(pc, 9, 12, 8, 2); pc.poly([[2, 12], [2, 7], [6, 3], [12, 2], [16, 7], [16, 12]], P.stone2); pc.poly([[6, 3], [12, 2], [16, 7], [10, 6]], P.stone3); for (const [x, y] of [[5, 7], [9, 9], [12, 6], [7, 10], [13, 10]]) { pc.px(x, y, P.b5); pc.px(x + 1, y, P.b6); pc.px(x, y + 1, P.b4); } }), small(18, 14, 9, 12, (pc) => { shadow(pc, 9, 12, 8, 2); pc.poly([[2, 12], [2, 7], [6, 3], [12, 2], [16, 7], [16, 12]], P.stone1); pc.poly([[6, 3], [12, 2], [16, 7], [10, 6]], P.stone2); })];
  O.herb = [small(12, 12, 6, 10, (pc) => { pc.vline(5, 5, 5, P.g3); pc.line(5, 7, 2, 5, P.g4); pc.line(6, 8, 9, 5, P.g4); pc.px(5, 3, P.teal4); pc.px(4, 4, P.teal3); pc.px(6, 4, P.teal3); pc.px(5, 2, P.w4); pc.px(2, 4, P.teal4); pc.px(9, 4, P.teal4); }), small(12, 12, 6, 10, (pc) => { pc.vline(5, 7, 3, P.g2); pc.line(5, 8, 3, 7, P.g3); pc.line(6, 8, 8, 7, P.g3); })];
  O.fishspot = [0, 1, 2].map((f) => small(20, 10, 10, 5, (pc) => { const r = 3 + f * 2.2; for (let a = 0; a < 40; a++) { const t = (a / 40) * Math.PI * 2; if ((a + f) % 5 < 3) pc.px(10 + Math.cos(t) * r * 1.6, 5 + Math.sin(t) * r * 0.8, f === 2 ? '#86c9ea' : '#c2e6f5'); } if (f < 2) pc.px(10, 5, '#ffffff'); }, false));
  O.brazier = { unlit: small(12, 20, 6, 17, (pc) => { shadow(pc, 6, 17, 4.5, 1.8); pc.vline(5, 9, 8, P.stone1); pc.vline(6, 9, 8, P.stone2); pc.hline(3, 16, 6, P.stone2); pc.poly([[2, 5], [10, 5], [8, 9], [4, 9]], P.stone2); pc.hline(2, 5, 8, P.stone4); pc.hline(4, 4, 4, P.a1); }), lit: [0, 1, 2].map((f) => small(12, 22, 6, 19, (pc) => { shadow(pc, 6, 19, 4.5, 1.8); pc.vline(5, 11, 8, P.stone1); pc.vline(6, 11, 8, P.stone2); pc.hline(3, 18, 6, P.stone2); pc.poly([[2, 7], [10, 7], [8, 11], [4, 11]], P.stone2); pc.hline(2, 7, 8, P.stone4); pc.poly([[3, 6], [4 + f, 1], [6, 3], [8 - f, 0 + f], [9, 6]], P.r5); pc.poly([[4, 6], [6, 2 + f], [8, 6]], P.r6); pc.px(6, 5, P.r7); })) };
  O.plate = [small(32, 16, 16, 8, (pc) => { for (let y = 3; y < 13; y++) for (let x = 6; x < 26; x++) if (Math.abs(x - 15.5) / 10 + Math.abs(y - 7.5) / 5 <= 1) pc.px(x, y, Math.abs(x - 15.5) / 10 + Math.abs(y - 7.5) / 5 > 0.78 ? P.stone1 : P.stone4); pc.px(15, 7, P.gold); pc.px(16, 8, P.gold); }, false), small(32, 16, 16, 8, (pc) => { for (let y = 3; y < 13; y++) for (let x = 6; x < 26; x++) if (Math.abs(x - 15.5) / 10 + Math.abs(y - 7.5) / 5 <= 1) pc.px(x, y, Math.abs(x - 15.5) / 10 + Math.abs(y - 7.5) / 5 > 0.78 ? P.stone1 : P.r6); }, false)];
  O.spikes = [small(32, 16, 16, 8, (pc) => { for (const [x, y] of [[10, 7], [16, 4], [22, 7], [16, 10], [13, 8], [19, 8]]) { pc.px(x, y, P.stone1); pc.px(x, y + 1, P.stone1); } }, false), small(32, 20, 16, 12, (pc) => { for (const [x, y] of [[10, 11], [16, 8], [22, 11], [16, 14], [13, 12], [19, 12]]) { pc.vline(x, y - 7, 8, P.stone4); pc.vline(x + 1, y - 5, 6, P.stone2); pc.px(x, y - 8, P.w4); } })];
  O.door = [blockSprite(22, [P.wood2, P.wood1, P.wood3], [P.wood3, P.wood1, P.wood4], [P.wood2, P.wood1, P.wood3], { rng, post: (pc) => { pc.rect(6, 18, 3, 3, P.gold); pc.rect(23, 18, 3, 3, P.gold); for (let k = 0; k < 20; k += 5) { pc.hline(1, 14 + k, 14, P.stone1); } } })];
  O.doorGold = [blockSprite(24, [P.p2, P.p1, P.p3], [P.p3, P.p1, P.p4], [P.p2, P.p1, P.p3], { rng, post: (pc) => { pc.rect(5, 17, 5, 6, P.gold); pc.rect(22, 17, 5, 6, P.gold); pc.px(7, 19, P.r7); pc.px(24, 19, P.r7); } })];
  O.riftstone = [0, 1, 2, 3].map((f) => small(20, 34, 10, 30, (pc) => { shadow(pc, 10, 30, 8, 3); pc.poly([[4, 30], [3, 14], [8, 2], [13, 4], [16, 16], [15, 30]], P.p2); pc.poly([[8, 2], [13, 4], [16, 16], [15, 30], [10, 30], [9, 12]], P.p1); pc.vline(5, 12, 14, P.p3); const y = 8 + f * 5; pc.px(9, y, P.p6); pc.px(8, y + 2, P.p5); pc.px(10, y + 4, P.p5); pc.px(9, (y + 11) % 26 + 3, P.p6); pc.rect(8, 14, 3, 5, P.p5); pc.px(9, 16, P.w4); }));
  O.arena = [small(40, 36, 20, 30, (pc) => { shadow(pc, 20, 30, 18, 5); pc.rect(4, 10, 5, 20, P.stone3); pc.rect(31, 10, 5, 20, P.stone2); pc.vline(4, 10, 20, P.stone4); pc.poly([[2, 10], [20, 2], [38, 10], [38, 14], [20, 6], [2, 14]], P.r2); pc.poly([[2, 10], [20, 2], [38, 10], [20, 5]], P.r3); pc.rect(17, 7, 6, 6, P.gold); pc.px(19, 9, P.r3); pc.px(20, 10, P.r3); pc.rect(9, 26, 22, 2, P.wood2); })];
  O.banner = [small(10, 28, 5, 26, (pc) => { shadow(pc, 5, 26, 3, 1.2); pc.vline(4, 1, 25, P.wood2); pc.rect(5, 2, 5, 12, P.r3); pc.poly([[5, 14], [10, 14], [7, 17]], P.r3); pc.px(7, 6, P.gold); pc.px(7, 8, P.gold); pc.px(6, 7, P.gold); pc.px(8, 7, P.gold); })];
  O.web = [small(18, 14, 9, 8, (pc) => { for (let a = 0; a < 6; a++) { const t = a * Math.PI / 3; pc.line(9, 7, 9 + Math.cos(t) * 8, 7 + Math.sin(t) * 6, '#d2cfd999'); } for (let r = 3; r < 8; r += 3) for (let a = 0; a < 24; a++) { const t = a * Math.PI / 12; pc.px(9 + Math.cos(t) * r, 7 + Math.sin(t) * r * 0.75, '#d2cfd9aa'); } }, false)];
  O.thornvine = [0, 1].map((f) => small(14, 26, 7, 23, (pc) => { shadow(pc, 7, 23, 5, 2); let x = 7; for (let y = 23; y > 3; y--) { x = 7 + Math.round(Math.sin(y * 0.5 + f * 1.5) * 2.2); pc.rect(x - 1, y, 3, 1, y % 5 === 0 ? '#2a5a31' : '#3f7d42'); if (y % 4 === 0) { pc.px(x + 2, y - 1, P.r3); pc.px(x - 2, y, P.r3); } } pc.ellipse(x + 0.5, 3, 2.5, 2.5, P.r3); pc.px(x, 2, P.r5); }));

  // buildings
  const Bd = S.bld = {};
  Bd.house1 = house(rng, '#d8c8a0', '#a8483a', { chimney: true });
  Bd.house2 = house(rng, '#cdbb98', '#4a6a9a', {});
  Bd.house3 = house(rng, '#dcd0b0', '#5a8a4a', { w: 3, d: 2, wh: 18, rh: 13 });
  Bd.tavern = house(rng, '#d2b98c', '#8a3a2e', { w: 4, d: 3, wh: 24, rh: 18, chimney: true, sign: P.gold, doorAt: 1.6 });
  Bd.smithy = house(rng, '#9a94a0', '#4a4552', { w: 3, d: 3, wh: 20, rh: 12, chimney: true, sign: P.stone5, lit: true });
  Bd.hall = house(rng, '#e0d4b4', '#6a4a8a', { w: 4, d: 4, wh: 26, rh: 20, sign: P.r6, doorAt: 2 });
  Bd.hut = house(rng, '#8a7a5a', '#5e5240', { w: 2, d: 2, wh: 15, rh: 11, lit: false });
  Bd.stallRed = stall('#c4423a', '#f3e2b3'); Bd.stallBlue = stall('#3470b0', '#f3e2b3'); Bd.stallGreen = stall('#3f7d3f', '#f3e2b3');
  return S;
}
