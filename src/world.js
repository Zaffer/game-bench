// Maps: data structure, overworld generation, dungeon generation, pathfinding.
import { RNG, fbm, hash2, clamp, Heap, dist } from './util.js';
import { T, TERRAIN } from './sprites_world.js';

export const WORLD_N = 224, WORLD_C = 112;
export const CHUNK = 16;
export const STEAD_N = 15; // the Hearthstead is a square of this many tiles a side (see stead.js)

// ---- object registry ------------------------------------------------------------------------
// kind: 'flat' (baked into ground), 'tall' (depth sorted), 'block' (raised cube)
// solid: 0 none, 1 blocks walking, 2 blocks walking + projectiles/sight
export const OBJ = [null];
export const OID = {};
function def(name, spr, kind, solid, extra = {}) {
  const d = { i: OBJ.length, name, spr, kind, solid, ...extra };
  OBJ.push(d); OID[name] = d.i;
  return d;
}
// register one more object kind (used by modules that bring their own sprites); ids are never saved
export function defObj(name, spr, kind, solid, extra) { return OID[name] ? OBJ[OID[name]] : def(name, spr, kind, solid, extra); }
export function defineObjects(S) {
  if (OBJ.length > 1) return;
  const O = S.obj, B = S.blocks;
  for (const k of ['oak', 'oakDark', 'oakAutumn', 'pine', 'pineSnow', 'dead', 'deadAsh', 'willow']) def(k, O[k], 'tall', 2, { fade: true });
  for (const k of ['boulder', 'boulderSnow', 'boulderAsh']) def(k, O[k], 'tall', 2);
  for (const k of ['rock', 'rockAsh', 'rockSnow', 'stump', 'log', 'crystal', 'iceSpike', 'grave', 'pillar', 'statue', 'crate', 'barrel', 'pot', 'well', 'sign', 'bench', 'table', 'hay', 'anvil', 'board', 'stash', 'cardtable', 'tent', 'banner', 'arena']) def(k, O[k], 'tall', 1);
  def('lamp', O.lamp, 'tall', 1, { light: [3.2, '#ffcf80'] });
  def('forge', O.forge, 'tall', 1, { anim: 3, light: [2.6, '#ff9a50'] });
  def('cookpot', O.cookpot, 'tall', 1, { anim: 3, light: [1.6, '#ff9a50'] });
  for (const k of ['bush', 'bushSnow', 'bushDry']) def(k, O[k], 'tall', 0);
  for (const k of ['flower', 'tuft', 'tuftDry', 'reed', 'lily', 'shroomDecor', 'bones', 'emberCrack', 'web', 'boat']) def(k, O[k], 'flat', 0);
  for (const k in B) {
    def(k, B[k], 'block', 2, k === 'gloamWall' ? { anim: 2, light: [1.5, '#8a52c4'] } : k === 'fence' || k === 'hedge' ? { low: true, solid: 1 } : {});
  }
  OBJ[OID.fence].solid = 1; OBJ[OID.hedge].solid = 1;
}

export class GameMap {
  constructor(id, w, h) {
    this.id = id; this.w = w; this.h = h;
    this.t = new Uint8Array(w * h);
    this.o = new Uint8Array(w * h);
    this.ov = new Uint8Array(w * h);
    this.solid = new Uint8Array(w * h);
    this.explored = new Uint8Array(w * h);
    this.props = [];     // big sprites (buildings): {spr, x, y, w, d}
    this.inter = [];     // interactables
    this.lights = [];    // static lights {x,y,r,color}
    this.spawns = [];    // monster spawn points
    this.pois = {};      // named points
    this.zones = [];     // named regions for labels {name,x,y,r}
    this.dark = 0;       // fixed ambient darkness (dungeons) 0..1; overworld uses time of day
    this.outdoor = false;
    this.name = id;
    this.music = 'dungeon';
    this.bg = '#0d0a12';
    this.version = 0;    // bump to invalidate chunk caches
    this.dirtyChunks = new Set();
  }
  idx(x, y) { return y * this.w + x; }
  inb(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  terrain(x, y) { return this.inb(x, y) ? this.t[y * this.w + x] : 0; }
  isSolid(x, y) { // walking
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return true;
    return this.solid[y * this.w + x] !== 0;
  }
  blocksSight(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return true;
    return this.solid[y * this.w + x] === 2;
  }
  setT(x, y, t) { if (this.inb(x, y)) this.t[y * this.w + x] = t; }
  setObj(x, y, name, variant) {
    if (!this.inb(x, y)) return;
    const i = y * this.w + x;
    if (!name) { this.o[i] = 0; return; }
    const d = OBJ[OID[name]];
    this.o[i] = d.i;
    this.ov[i] = variant !== undefined ? variant : Math.floor(hash2(x, y, 7) * 251);
  }
  // recompute walkability for a tile from terrain + object (+ extra blockers set by interactables)
  refreshSolid(x, y) {
    if (!this.inb(x, y)) return;
    const i = y * this.w + x;
    const ter = TERRAIN[this.t[i]];
    let s = ter.walk ? 0 : 1;
    const o = this.o[i];
    if (o) s = Math.max(s, OBJ[o].solid);
    this.solid[i] = s;
  }
  refreshAllSolid() {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) this.refreshSolid(x, y);
    for (const p of this.props) for (let y = p.y; y < p.y + p.d; y++) for (let x = p.x; x < p.x + p.w; x++) if (this.inb(x, y)) this.solid[y * this.w + x] = 2;
    for (const it of this.inter) if (it.solid) this.blockInter(it, true);
  }
  blockInter(it, on) {
    const x = Math.floor(it.x), y = Math.floor(it.y);
    if (!this.inb(x, y)) return;
    if (on) this.solid[y * this.w + x] = Math.max(this.solid[y * this.w + x], it.solid);
    else this.refreshSolid(x, y);
  }
  touch(x, y) { this.dirtyChunks.add(Math.floor(x / CHUNK) + ',' + Math.floor(y / CHUNK)); }
  // line of sight between two points (grid walk)
  los(x0, y0, x1, y1) {
    const d = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.ceil(d * 2);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (this.blocksSight(Math.floor(x0 + (x1 - x0) * t), Math.floor(y0 + (y1 - y0) * t))) return false;
    }
    return true;
  }
  // is the straight line walkable? (ignores the last `slack` tiles so solid targets can be approached)
  walkLine(x0, y0, x1, y1, slack = 0) {
    const d = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.ceil(d * 3);
    for (let i = 1; i < n; i++) {
      const t = i / n; if (d * (1 - t) < slack) break;
      const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
      if (!this.free(x, y, 0.24)) return false;
    }
    return true;
  }
  // can a circle of radius r stand at (x,y)?
  free(x, y, r = 0.28) {
    const x0 = Math.floor(x - r), x1 = Math.floor(x + r), y0 = Math.floor(y - r), y1 = Math.floor(y + r);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (this.isSolid(tx, ty)) return false;
    return true;
  }
  // find nearest free tile centre to (x,y)
  nearestFree(x, y, maxR = 12) {
    x = Math.floor(x); y = Math.floor(y);
    for (let r = 0; r <= maxR; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        if (!this.isSolid(x + dx, y + dy)) return [x + dx + 0.5, y + dy + 0.5];
      }
    }
    return [x + 0.5, y + 0.5];
  }
  // A* path (8-dir, no corner cutting). Returns array of [x,y] tile centres or null.
  path(sx, sy, tx, ty, maxNodes = 4000) {
    sx = Math.floor(sx); sy = Math.floor(sy); tx = Math.floor(tx); ty = Math.floor(ty);
    if (this.isSolid(tx, ty)) { const p = this.nearestFree(tx, ty, 4); tx = Math.floor(p[0]); ty = Math.floor(p[1]); }
    if (sx === tx && sy === ty) return [];
    const w = this.w, start = sy * w + sx, goal = ty * w + tx;
    const open = new Heap(); const g = new Map(); const came = new Map();
    g.set(start, 0); open.push(start, 0);
    let nodes = 0, best = start, bestH = Infinity;
    const H = (i) => { const x = i % w, y = (i / w) | 0; const dx = Math.abs(x - tx), dy = Math.abs(y - ty); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
    while (open.size && nodes++ < maxNodes) {
      const cur = open.pop();
      if (cur === goal) { best = cur; break; }
      const cx = cur % w, cy = (cur / w) | 0, cg = g.get(cur);
      const hh = H(cur); if (hh < bestH) { bestH = hh; best = cur; }
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = cx + dx, ny = cy + dy;
        if (this.isSolid(nx, ny)) continue;
        if (dx && dy && (this.isSolid(cx + dx, cy) || this.isSolid(cx, cy + dy))) continue;
        const ni = ny * w + nx;
        const cost = cg + (dx && dy ? 1.414 : 1) + (TERRAIN[this.t[ni]].slow ? 0.6 : 0);
        if (cost < (g.get(ni) ?? Infinity)) { g.set(ni, cost); came.set(ni, cur); open.push(ni, cost + H(ni)); }
      }
    }
    if (best === start) return null;
    const out = [];
    let c = best;
    while (c !== start) { out.push([(c % w) + 0.5, ((c / w) | 0) + 0.5]); c = came.get(c); }
    out.reverse();
    out.partial = best !== goal;
    return out;
  }
  addInter(it) { it.id = it.id || (it.kind + '_' + this.inter.length); this.inter.push(it); return it; }
  findInter(pred) { return this.inter.find(pred); }
}

// compass helpers: phi in degrees (0 = screen north, clockwise), r in tiles
export function compass(phi, r, cx = WORLD_C, cy = WORLD_C) {
  const a = (phi * Math.PI) / 180;
  const sx = Math.sin(a) * r, sy = -Math.cos(a) * r;
  return [Math.round(cx + (sx + sy) * 0.7071), Math.round(cy + (sy - sx) * 0.7071)];
}
function phiOf(dx, dy) {
  let p = (Math.atan2((dx - dy) * 0.7071, -(dx + dy) * 0.7071) * 180) / Math.PI;
  return p < 0 ? p + 360 : p;
}

// village buildings: [sprite, dx, dy, w, d] relative to the world centre
export const VILLAGE_BLD = [['hall', -12, -6, 4, 4], ['tavern', -5, -12, 4, 3], ['smithy', 6, -9, 3, 3], ['house3', 10, -3, 3, 2], ['house1', 9, 12, 3, 3], ['house2', -13, 9, 3, 3], ['stallRed', 5, 6, 2, 1], ['stallBlue', 8, 9, 2, 1]];
export const BIOMES = {
  meadow: { name: 'Hearthmeadow', lvl: [1, 4], music: 'meadow' },
  fields: { name: 'Goldenreach', lvl: [2, 5], music: 'meadow' },
  forest: { name: 'Whisperwood', lvl: [4, 7], music: 'forest' },
  marsh: { name: 'Saltmarsh', lvl: [7, 10], music: 'marsh' },
  peaks: { name: 'Frostpeak', lvl: [10, 13], music: 'peaks' },
  ash: { name: 'The Ashen Reach', lvl: [13, 16], music: 'ash' },
  beach: { name: 'The Strand', lvl: [1, 4], music: 'meadow' },
  village: { name: 'Emberrest', lvl: [1, 1], music: 'village' },
  stead: { name: 'The Hearthstead', lvl: [1, 1], music: 'village' },
};

export function biomeAt(x, y, seed) {
  const dx = x - WORLD_C, dy = y - WORLD_C;
  const r = Math.hypot(dx, dy);
  let phi = phiOf(dx, dy) + (fbm(x / 36, y / 36, seed + 11, 3) - 0.5) * 36;
  const rr = r + (fbm(x / 22, y / 22, seed + 23, 3) - 0.5) * 14;
  const edge = 99 + (fbm(x / 30, y / 30, seed + 31, 3) - 0.5) * 20;
  if (r > edge + 3) return r > edge + 10 ? 'deep' : 'sea';
  if (r > edge - 2.5) return 'beach';
  if (rr < 36) return 'meadow';
  phi = (phi + 360) % 360;
  if (phi >= 332 || phi < 28) return rr < 43 ? 'meadow' : 'ash';
  if (phi < 108) return 'peaks';
  if (phi < 198) return 'marsh';
  if (phi < 250) return 'fields';
  return 'forest';
}

// ---- overworld ------------------------------------------------------------------------------
export function genWorld(seed = 20261) {
  const N = WORLD_N, C = WORLD_C;
  const m = new GameMap('world', N, N);
  m.outdoor = true; m.name = 'Vael'; m.bg = '#213a6a'; m.music = 'meadow'; m.seed = seed;
  const rng = new RNG(seed);
  const biome = new Array(N * N);
  m.biomeIds = ['deep', 'sea', 'beach', 'meadow', 'fields', 'forest', 'marsh', 'peaks', 'ash'];
  m.biome = new Uint8Array(N * N);
  const B = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? 'deep' : biome[y * N + x]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const b = biomeAt(x, y, seed); biome[y * N + x] = b; m.biome[y * N + x] = m.biomeIds.indexOf(b); }

  // --- base terrain
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const b = biome[y * N + x];
    const n1 = fbm(x / 9, y / 9, seed + 41, 3), n2 = fbm(x / 17, y / 17, seed + 53, 3);
    const ridge = Math.abs(fbm(x / 20, y / 20, seed + 67, 3) - 0.5) * 2;
    let t = T.GRASS, cliff = null;
    switch (b) {
      case 'deep': t = T.DEEP; break;
      case 'sea': t = T.WATER; break;
      case 'beach': t = T.SAND; break;
      case 'meadow': t = n2 > 0.56 ? T.LUSH : T.GRASS; if (n1 < 0.2 && n2 < 0.42) t = T.WATER; else if (n1 < 0.235 && n2 < 0.45) t = T.SAND; if (ridge < 0.022 && t !== T.WATER) cliff = 'cliffGrass'; break;
      case 'fields': t = n2 > 0.5 ? T.FIELD : T.GRASS; if (n1 < 0.19) t = T.WATER; else if (n1 < 0.22) t = T.SAND; if (ridge < 0.02 && t !== T.WATER) cliff = 'cliffGrass'; break;
      case 'forest': t = n1 > 0.62 ? T.GRASS : T.LUSH; if (n1 < 0.17) t = T.WATER; if (ridge < 0.03 && t !== T.WATER) cliff = 'cliffGrass'; break;
      case 'marsh': t = n1 < 0.36 ? T.WATER : n1 < 0.5 ? T.BOG : T.MUD; if (n2 > 0.66) t = T.MUD; break;
      case 'peaks': t = n1 < 0.25 ? T.ICE : T.SNOW; if (ridge < 0.075 && t !== T.ICE) cliff = 'cliffSnow'; break;
      case 'ash': t = n1 < 0.2 ? T.LAVA : T.ASH; if (ridge < 0.045 && t !== T.LAVA) cliff = 'cliffAsh'; break;
    }
    m.t[y * N + x] = t;
    if (cliff) m.setObj(x, y, cliff);
  }
  // The Ashen Reach is sealed by the Gloamwall. Its coast counts as part of it, so nobody sneaks round by the beach.
  const inA = new Uint8Array(N * N);
  const inland = (b) => b !== 'beach' && b !== 'sea' && b !== 'deep';
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const b = biome[y * N + x];
    if (b === 'ash') { inA[y * N + x] = 1; continue; }
    if (b !== 'beach') continue;
    for (let r = 1; r <= 12; r++) { // nearest inland biome decides which coast this is
      let ash = 0, other = 0;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const bb = B(x + dx, y + dy); if (bb === 'ash') ash++; else if (inland(bb)) other++; }
      if (ash || other) { if (ash >= other) inA[y * N + x] = 1; break; }
    }
  }
  for (let y = 2; y < N - 2; y++) for (let x = 2; x < N - 2; x++) {
    if (!inA[y * N + x]) continue;
    let border = false;
    for (let dy = -2; dy <= 2 && !border; dy++) for (let dx = -2; dx <= 2; dx++) { const j = (y + dy) * N + x + dx; const b = biome[j]; if (!inA[j] && b !== 'sea' && b !== 'deep') { border = true; break; } }
    if (border) { if (biome[y * N + x] === 'ash') m.t[y * N + x] = T.ASH; m.setObj(x, y, 'gloamWall'); }
  }

  // --- points of interest
  const P = m.pois;
  const place = (name, phi, r) => { P[name] = compass(phi, r); return P[name]; };
  P.village = [C, C];
  place('gate', 0, 46);
  place('spire', 0, 80);
  place('beaconForest', 292, 72); place('beaconMarsh', 152, 72); place('beaconPeaks', 68, 72);
  place('campForest', 285, 44); place('campMarsh', 150, 45); place('campPeaks', 70, 45); place('campFields', 222, 52); place('campAsh', 2, 60);
  place('pond', 215, 21);
  place('cellar', 248, 38);
  place('hermit', 268, 58);
  place('witch', 182, 60);
  place('tower', 96, 60);
  place('orefield', 58, 64);
  place('shipwreck', 228, 84);
  place('grove', 304, 62);
  place('ruins', 130, 60);
  place('camp1', 310, 40); place('camp2', 200, 42); place('camp3', 120, 50); place('camp4', 88, 78); place('camp5', 353, 66); place('camp6', 250, 70);
  place('hunt1', 262, 80); place('hunt2', 168, 84); place('hunt3', 62, 84);

  const clearDisc = (cx, cy, r, terr, keepWater) => {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      if (!m.inb(x, y)) continue;
      const d = Math.hypot(x - cx, y - cy) + (hash2(x, y, 3) - 0.5) * 1.6;
      if (d > r) continue;
      const i = y * N + x;
      if (m.o[i] && OBJ[m.o[i]].name === 'gloamWall') continue; // never punch holes in the Gloamwall
      m.o[i] = 0;
      const ter = TERRAIN[m.t[i]];
      if (terr !== undefined && !(keepWater && ter.water)) { if (!ter.walk || terr !== null) m.t[i] = terr ?? T.GRASS; }
      else if (!ter.walk && !keepWater) m.t[i] = T.DIRT;
    }
  };
  const groundFor = (b) => ({ meadow: T.GRASS, fields: T.FIELD, forest: T.LUSH, marsh: T.MUD, peaks: T.SNOW, ash: T.ASH, beach: T.SAND }[b] ?? T.GRASS);

  // village clearing
  clearDisc(C, C, 19, T.GRASS);
  for (let y = C - 6; y <= C + 6; y++) for (let x = C - 6; x <= C + 6; x++) if (Math.hypot(x - C, y - C) < 5.6 + hash2(x, y, 9) * 0.8) m.t[y * N + x] = T.COBBLE;
  // pond near the village (for fishing)
  { const [px, py] = P.pond; clearDisc(px, py, 7, T.GRASS); for (let y = py - 5; y <= py + 5; y++) for (let x = px - 5; x <= px + 5; x++) { const d = Math.hypot((x - px) * 0.85, y - py) + fbm(x / 3, y / 3, seed + 5, 2) * 1.5; if (d < 4.2) m.t[y * N + x] = T.WATER; else if (d < 5) m.t[y * N + x] = T.SAND; } }
  for (const k in P) {
    if (k === 'village' || k === 'pond') continue;
    const [px, py] = P[k];
    const b = B(px, py);
    const r = k.startsWith('beacon') || k === 'spire' ? 7 : k === 'gate' ? 3 : k.startsWith('hunt') ? 6 : 4.5;
    clearDisc(px, py, r, groundFor(b === 'sea' || b === 'deep' ? 'beach' : b));
  }

  // --- roads (A* over a cost field so they wind naturally)
  const roadCost = (x, y) => {
    const i = y * N + x; const ter = TERRAIN[m.t[i]];
    let c = 1 + fbm(x / 7, y / 7, seed + 71, 2) * 2.4;
    if (ter.water) c += m.t[i] === T.DEEP ? 80 : 14;
    if (m.t[i] === T.LAVA) c += 30;
    if (m.o[i]) c += OBJ[m.o[i]].name === 'gloamWall' ? 6 : 22;
    const vx = x - C, vy = y - C;
    if (Math.abs(vx) < 18 && Math.abs(vy) < 18) for (const b of VILLAGE_BLD) if (vx >= b[1] - 1 && vx <= b[1] + b[3] && vy >= b[2] - 1 && vy <= b[2] + b[4] + 1) { c += 300; break; }
    if (m.t[i] === T.DIRT || m.t[i] === T.PLANK) c = 0.6;
    return c;
  };
  const carveRoad = (a, b, width = 1, gate = false) => {
    const w = N, start = a[1] * w + a[0], goal = b[1] * w + b[0];
    const open = new Heap(); const g = new Float64Array(N * N).fill(1e9); const came = new Int32Array(N * N).fill(-1); // float64: float32 rounding can make a relaxation look like an improvement forever
    g[start] = 0; open.push(start, 0);
    while (open.size) {
      const cur = open.pop(); if (cur === goal) break;
      const cx = cur % w, cy = (cur / w) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy; if (nx < 2 || ny < 2 || nx >= N - 2 || ny >= N - 2) continue;
        const ni = ny * w + nx; const c = g[cur] + roadCost(nx, ny);
        if (c < g[ni]) { g[ni] = c; came[ni] = cur; open.push(ni, c + (Math.abs(nx - b[0]) + Math.abs(ny - b[1])) * 1.2); }
      }
    }
    let c = goal; const pts = [];
    while (c !== -1 && c !== start) { pts.push([c % w, (c / w) | 0]); c = came[c]; }
    for (const [x, y] of pts) for (let dy = -width; dy <= width; dy++) for (let dx = -width; dx <= width; dx++) {
      const X = x + dx, Y = y + dy; if (!m.inb(X, Y)) continue;
      if (Math.abs(dx) + Math.abs(dy) > width + (hash2(X, Y, 13) > 0.72 ? 1 : 0)) continue;
      const i = Y * N + X;
      const core = dx === 0 && dy === 0 || Math.abs(dx) + Math.abs(dy) <= 1;
      const o = m.o[i] ? OBJ[m.o[i]].name : null;
      if (o === 'gloamWall' && !gate) continue;
      if (o === 'gloamWall' && gate) { P.gateTiles = P.gateTiles || []; if (core) { P.gateTiles.push([X, Y]); } continue; }
      if (core || (o && o.startsWith('cliff'))) m.o[i] = 0;
      const ter = TERRAIN[m.t[i]];
      if (ter.water || m.t[i] === T.LAVA) { if (core) m.t[i] = T.PLANK; }
      else if (m.t[i] !== T.COBBLE && (core || hash2(X, Y, 17) > 0.35)) m.t[i] = (biome[i] === 'peaks' && hash2(X, Y, 19) > 0.8) ? T.SNOW : T.DIRT;
    }
    return pts;
  };
  const V = P.village;
  carveRoad(V, P.campForest); carveRoad(P.campForest, P.beaconForest);
  carveRoad(V, P.campMarsh); carveRoad(P.campMarsh, P.beaconMarsh);
  carveRoad(V, P.campPeaks); carveRoad(P.campPeaks, P.beaconPeaks);
  carveRoad(V, P.campFields); carveRoad(P.campFields, P.shipwreck);
  carveRoad(V, P.pond);
  carveRoad(V, P.gate, 1, true); carveRoad(P.gate, P.campAsh, 1, true); carveRoad(P.campAsh, P.spire, 1, true);
  carveRoad(P.campForest, P.hermit); carveRoad(P.campMarsh, P.witch); carveRoad(P.campPeaks, P.tower); carveRoad(P.campPeaks, P.orefield);
  carveRoad(P.campFields, P.cellar); carveRoad(P.campForest, P.grove); carveRoad(P.campMarsh, P.ruins);
  // gate: make sure the wall is continuous where the road passes, record gate tiles
  if (!P.gateTiles || !P.gateTiles.length) P.gateTiles = [[P.gate[0], P.gate[1]]];

  // --- scatter vegetation & rocks
  const poiNear = (x, y, r) => { for (const k in P) { const p = P[k]; if (typeof p[0] === 'number' && Math.abs(p[0] - x) < r && Math.abs(p[1] - y) < r) return true; } return false; };
  for (let y = 2; y < N - 2; y++) for (let x = 2; x < N - 2; x++) {
    const i = y * N + x;
    if (m.o[i]) continue;
    const t = m.t[i], b = biome[i];
    if (t === T.DIRT || t === T.PLANK || t === T.COBBLE) { if (t === T.DIRT && rng.chance(0.03)) m.setObj(x, y, 'tuft'); continue; }
    const dV = Math.hypot(x - C, y - C);
    const r = rng.next();
    const clearing = fbm(x / 11, y / 11, seed + 91, 2);
    if (t === T.WATER) { if (b === 'marsh' && r < 0.06) m.setObj(x, y, 'lily'); else if (b === 'meadow' && r < 0.04) m.setObj(x, y, 'lily'); continue; }
    if (t === T.BOG) { if (r < 0.10) m.setObj(x, y, 'reed'); else if (r < 0.12) m.setObj(x, y, 'lily'); else if (r < 0.135) m.setObj(x, y, 'willow'); continue; }
    if (!TERRAIN[t].walk) continue;
    if (poiNear(x, y, 4)) { if (r < 0.08 && (b === 'meadow' || b === 'forest' || b === 'fields')) m.setObj(x, y, r < 0.04 ? 'flower' : 'tuft'); continue; }
    if (dV < 19) { // village green
      if (dV > 7 && r < 0.05) m.setObj(x, y, 'flower'); else if (dV > 7 && r < 0.12) m.setObj(x, y, 'tuft'); else if (dV > 14 && r < 0.15) m.setObj(x, y, 'oak');
      continue;
    }
    switch (b) {
      case 'meadow':
        if (r < 0.03 + (clearing > 0.6 ? 0.07 : 0)) m.setObj(x, y, 'oak'); else if (r < 0.05) m.setObj(x, y, 'bush'); else if (r < 0.11) m.setObj(x, y, 'flower'); else if (r < 0.22) m.setObj(x, y, 'tuft'); else if (r < 0.228) m.setObj(x, y, 'rock'); else if (r < 0.231) m.setObj(x, y, 'boulder');
        break;
      case 'fields':
        if (r < 0.018) m.setObj(x, y, 'oakAutumn'); else if (r < 0.03) m.setObj(x, y, 'bushDry'); else if (r < 0.14) m.setObj(x, y, 'tuftDry'); else if (r < 0.17) m.setObj(x, y, 'flower'); else if (r < 0.176) m.setObj(x, y, 'hay'); else if (r < 0.182) m.setObj(x, y, 'rock');
        break;
      case 'forest': {
        const dens = clearing < 0.38 ? 0.03 : clearing > 0.6 ? 0.34 : 0.2;
        if (r < dens) m.setObj(x, y, r < dens * 0.45 ? 'oakDark' : r < dens * 0.75 ? 'pine' : 'oak'); else if (r < dens + 0.03) m.setObj(x, y, 'bush'); else if (r < dens + 0.07) m.setObj(x, y, 'shroomDecor'); else if (r < dens + 0.16) m.setObj(x, y, 'tuft'); else if (r < dens + 0.17) m.setObj(x, y, 'stump'); else if (r < dens + 0.178) m.setObj(x, y, 'log'); else if (r < dens + 0.19) m.setObj(x, y, 'flower');
        break;
      }
      case 'marsh':
        if (r < 0.05) m.setObj(x, y, 'willow'); else if (r < 0.075) m.setObj(x, y, 'dead'); else if (r < 0.15) m.setObj(x, y, 'reed'); else if (r < 0.165) m.setObj(x, y, 'bones'); else if (r < 0.18) m.setObj(x, y, 'rock'); else if (r < 0.2) m.setObj(x, y, 'shroomDecor'); else if (r < 0.26) m.setObj(x, y, 'tuft');
        break;
      case 'peaks':
        if (t === T.ICE) { if (r < 0.025) m.setObj(x, y, 'iceSpike'); break; }
        if (r < 0.07 + (clearing > 0.62 ? 0.1 : 0)) m.setObj(x, y, 'pineSnow'); else if (r < 0.09) m.setObj(x, y, 'boulderSnow'); else if (r < 0.11) m.setObj(x, y, 'rockSnow'); else if (r < 0.13) m.setObj(x, y, 'bushSnow'); else if (r < 0.14) m.setObj(x, y, 'iceSpike');
        break;
      case 'ash':
        if (r < 0.045) m.setObj(x, y, 'deadAsh'); else if (r < 0.065) m.setObj(x, y, 'boulderAsh'); else if (r < 0.085) m.setObj(x, y, 'rockAsh'); else if (r < 0.13) m.setObj(x, y, 'emberCrack'); else if (r < 0.145) m.setObj(x, y, 'bones');
        break;
      case 'beach':
        if (r < 0.012) m.setObj(x, y, 'rock'); else if (r < 0.02) m.setObj(x, y, 'bones'); else if (r < 0.03) m.setObj(x, y, 'tuftDry');
        break;
    }
  }
  // --- the Hearthstead: an abandoned steading east of the village that the player can claim, farm and build on
  // (stead.js). populateWorld lays it out after everything else is in place, and it draws no random numbers, so
  // the rest of the island is exactly what it was before the steading existed (older saves find their world as it was).
  m.layStead = () => {
    const [sx, sy] = compass(118, 27), h = (STEAD_N - 1) / 2;
    carveRoad(V, [sx, sy]);
    P.stead = [sx, sy];
    const st = m.stead = { x0: sx - h, y0: sy - h, cx: sx, cy: sy, base: new Uint8Array(STEAD_N * STEAD_N) };
    for (let y = st.y0 - 2; y < st.y0 + STEAD_N + 2; y++) for (let x = st.x0 - 2; x < st.x0 + STEAD_N + 2; x++) {
      if (!m.inb(x, y)) continue;
      const i = y * N + x, inside = x >= st.x0 && y >= st.y0 && x < st.x0 + STEAD_N && y < st.y0 + STEAD_N;
      const o = m.o[i] ? OBJ[m.o[i]] : null;
      if (o && o.name === 'gloamWall') continue;
      if (o && (inside || o.solid)) m.o[i] = 0;
      const t = m.t[i];
      if (t !== T.DIRT && t !== T.GRASS && t !== T.LUSH) m.t[i] = hash2(x, y, 41) > 0.72 ? T.LUSH : T.GRASS;
      if (inside) st.base[(y - st.y0) * STEAD_N + (x - st.x0)] = m.t[i];
    }
  };
  m.biomeAt = (x, y) => { x = Math.floor(x); y = Math.floor(y); if (!m.inb(x, y)) return 'deep'; if (Math.hypot(x - C, y - C) < 19) return 'village'; return m.biomeIds[m.biome[y * N + x]]; };
  m.rngSeed = seed;
  return m;
}

// Is the whole world connected to the village? (validation helper for tests / random seeds)
export function reachable(m, from, to) {
  return !!(m.path(from[0], from[1], to[0], to[1], 200000) || { partial: true }).partial === false;
}

// ---- dungeons -------------------------------------------------------------------------------
export const THEMES = {
  warren: { floor: T.ROOTF, wall: 'wallRoot', decor: ['shroomDecor', 'bones', 'web'], props: ['stump', 'rock'], dark: 0.72, music: 'dungeon', name: 'Rootwarren', tint: '#8fd08a' },
  chapel: { floor: T.CRYPT, wall: 'wallCrypt', decor: ['bones', 'reed'], props: ['pillar', 'grave', 'pot'], dark: 0.74, music: 'dungeon', name: 'The Drowned Chapel', pools: T.BOG, tint: '#8ad0c8' },
  hollow: { floor: T.FROSTF, wall: 'wallIce', decor: ['bones'], props: ['iceSpike', 'crystal', 'rockSnow'], dark: 0.62, music: 'dungeon', name: 'Hoarfrost Hollow', pools: T.ICE, tint: '#a8d8ff' },
  spire: { floor: T.OBSID, wall: 'wallSpire', decor: ['bones', 'emberCrack'], props: ['pillar', 'statue', 'crystal'], dark: 0.76, music: 'dungeon', name: 'The Hollow Spire', pools: T.LAVA, tint: '#c8a8ff' },
  rift: { floor: T.RIFT, wall: 'wallRift', decor: ['bones', 'emberCrack'], props: ['crystal', 'pillar'], dark: 0.7, music: 'rift', name: 'Gloam Rift', tint: '#c8a8ff' },
  cave: { floor: T.CAVE, wall: 'wallCave', decor: ['bones', 'shroomDecor'], props: ['rock', 'barrel', 'crate'], dark: 0.72, music: 'dungeon', name: 'Cave', tint: '#d0c8b8' },
};

// opts: { theme, seed, size, rooms, boss:true|false, bossRoom: size, puzzle:true }
export function genDungeon(id, opts) {
  const th = THEMES[opts.theme];
  const W = opts.size || 56, H = opts.size || 56;
  const m = new GameMap(id, W, H);
  const rng = new RNG(opts.seed || 1);
  m.dark = th.dark; m.music = opts.music || th.music; m.name = opts.name || th.name; m.theme = opts.theme; m.tint = th.tint;
  const rooms = [];
  const want = opts.rooms || 8;
  const tryRoom = (w, h, tag) => {
    for (let k = 0; k < 200; k++) {
      const x = rng.int(3, W - w - 4), y = rng.int(3, H - h - 4);
      let ok = true;
      for (const r of rooms) if (x < r.x + r.w + 3 && x + w + 3 > r.x && y < r.y + r.h + 3 && y + h + 3 > r.y) { ok = false; break; }
      if (ok) { const r = { x, y, w, h, tag, cx: x + (w >> 1), cy: y + (h >> 1) }; rooms.push(r); return r; }
    }
    return null;
  };
  if (opts.boss) tryRoom(opts.bossRoom || 15, opts.bossRoom || 15, 'boss');
  tryRoom(7, 7, 'start');
  for (let i = 0; i < want; i++) tryRoom(rng.int(7, 11), rng.int(7, 11), 'room');
  const start = rooms.find((r) => r.tag === 'start');
  const boss = rooms.find((r) => r.tag === 'boss');
  // carve rooms (slightly organic corners)
  for (const r of rooms) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
    const corner = (x === r.x || x === r.x + r.w - 1) && (y === r.y || y === r.y + r.h - 1);
    if (corner && r.tag !== 'boss') continue;
    if (r.tag === 'boss') { const d = Math.hypot(x - r.cx, y - r.cy); if (d > r.w / 2 + 0.3) continue; }
    m.t[y * W + x] = th.floor;
  }
  // connect: MST by distance from start, then extra loops
  const conn = [start]; const rest = rooms.filter((r) => r !== start);
  const edges = [];
  while (rest.length) {
    let best = null;
    for (const a of conn) for (const b of rest) { if (b === boss && rest.length > 1) continue; const d = Math.abs(a.cx - b.cx) + Math.abs(a.cy - b.cy); if (!best || d < best.d) best = { a, b, d }; }
    if (!best) { best = { a: conn[conn.length - 1], b: rest[0], d: 0 }; }
    edges.push(best); conn.push(best.b); rest.splice(rest.indexOf(best.b), 1);
  }
  for (let i = 0; i < 2; i++) { const a = rng.pick(rooms), b = rng.pick(rooms); if (a !== b && a !== boss && b !== boss) edges.push({ a, b }); }
  // corridors are routed with a small Dijkstra so they never tunnel through the (sealed) boss room
  const corridor = (a, b) => {
    const avoid = (x, y) => boss && a !== boss && b !== boss && x >= boss.x - 3 && x < boss.x + boss.w + 3 && y >= boss.y - 3 && y < boss.y + boss.h + 3;
    const start = a.cy * W + a.cx, goal = b.cy * W + b.cx;
    const cost = new Float64Array(W * H).fill(1e9), came = new Int32Array(W * H).fill(-1);
    const open = new Heap(); cost[start] = 0; open.push(start, 0);
    while (open.size) {
      const cur = open.pop(); if (cur === goal) break;
      const cx = cur % W, cy = (cur / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 2 || ny < 2 || nx >= W - 3 || ny >= H - 3 || avoid(nx, ny)) continue;
        const ni = ny * W + nx;
        const turn = came[cur] >= 0 && (cur - came[cur]) !== (ni - cur) ? 0.6 : 0;
        const c = cost[cur] + (m.t[ni] ? 0.4 : 1) + turn + rng.next() * 0.05;
        if (c < cost[ni]) { cost[ni] = c; came[ni] = cur; open.push(ni, c + Math.abs(nx - b.cx) + Math.abs(ny - b.cy)); }
      }
    }
    let c = goal;
    while (c !== -1) { const x = c % W, y = (c / W) | 0; for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) if (m.inb(x + dx, y + dy) && !m.t[(y + dy) * W + x + dx]) m.t[(y + dy) * W + x + dx] = th.floor; if (c === start) break; c = came[c]; }
  };
  for (const e of edges) corridor(e.a, e.b);
  // pools / hazards
  if (th.pools) for (const r of rooms) {
    if (r.tag !== 'room' || !rng.chance(0.55)) continue;
    const px = rng.int(r.x + 2, r.x + r.w - 3), py = rng.int(r.y + 2, r.y + r.h - 3);
    for (let y = py - 1; y <= py + 1; y++) for (let x = px - 1; x <= px + 1; x++) if (rng.chance(0.75) && m.t[y * W + x] === th.floor && !(x === r.cx && y === r.cy)) m.t[y * W + x] = th.pools;
  }
  // walls
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (m.t[y * W + x]) continue;
    let near = false, front = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (m.inb(x + dx, y + dy) && m.t[(y + dy) * W + x + dx]) { near = true; if (dx <= 0 && dy <= 0) front = true; } }
    // "front" walls have floor behind them (up-screen): draw them low so they never hide the action
    if (near) m.setObj(x, y, front ? th.wall + 'Low' : th.wall);
  }
  // decor & props
  for (const r of rooms) {
    const n = r.tag === 'boss' ? 0 : rng.int(1, 4);
    for (let i = 0; i < n; i++) {
      const x = rng.int(r.x + 1, r.x + r.w - 2), y = rng.int(r.y + 1, r.y + r.h - 2);
      if (Math.abs(x - r.cx) < 2 && Math.abs(y - r.cy) < 2) continue;
      if (m.t[y * W + x] !== th.floor || m.o[y * W + x]) continue;
      // keep props against walls so corridors stay open
      const edge = x === r.x + 1 || y === r.y + 1 || x === r.x + r.w - 2 || y === r.y + r.h - 2;
      if (edge) m.setObj(x, y, rng.pick(th.props));
    }
    for (let i = 0; i < 6; i++) { const x = rng.int(r.x, r.x + r.w - 1), y = rng.int(r.y, r.y + r.h - 1); if (m.t[y * W + x] === th.floor && !m.o[y * W + x] && rng.chance(0.5)) m.setObj(x, y, rng.pick(th.decor)); }
  }
  m.rooms = rooms; m.startRoom = start; m.bossRoom = boss;
  m.pois.start = [start.cx, start.cy];
  if (boss) m.pois.boss = [boss.cx, boss.cy];
  // distance ordering for content placement
  for (const r of rooms) r.dist = Math.abs(r.cx - start.cx) + Math.abs(r.cy - start.cy);
  m.refreshAllSolid();
  return m;
}

export function roomFreeSpot(m, r, rng, margin = 1) {
  for (let k = 0; k < 60; k++) {
    const x = rng.int(r.x + margin, r.x + r.w - 1 - margin), y = rng.int(r.y + margin, r.y + r.h - 1 - margin);
    if (Math.abs(x - r.cx) < 2 && Math.abs(y - r.cy) < 2) continue; // keep room centres free for objectives
    if (!m.isSolid(x, y) && !m.inter.some((it) => Math.abs(it.x - x - 0.5) < 2.1 && Math.abs(it.y - y - 0.5) < 2.1)) return [x + 0.5, y + 0.5];
  }
  return [r.cx + 0.5, r.cy + 0.5];
}

export { T, TERRAIN, dist, clamp };
