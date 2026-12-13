// Level container: tiles, blocks, props, collision and line-of-sight.
import { GROUND, T, CH, bakeChunk, chunkOrigin } from './terrain.js';
import { clamp } from './util.js';

export const S = { FREE: 0, WALL: 1, WATER: 2, ROUND: 3 };

export class Level {
  constructor(kind, w, h, seed) {
    this.kind = kind; this.w = w; this.h = h; this.seed = seed;
    const n = w * h;
    this.ground = new Uint8Array(n);
    this.block = new Uint8Array(n);
    this.blockVar = new Uint8Array(n);
    this.blockTop = []; // optional top color per block kind
    this.solid = new Uint8Array(n);
    this.decal = new Uint8Array(n);
    this.biome = new Uint8Array(n);
    this.propAt = new Int32Array(n).fill(-1);
    this.props = [];
    this.bigs = []; // multi-tile structures {x0,y0,x1,y1, sprite, strips}
    this.lights = []; // static lights {x,y,r,col,flicker}
    this.chunks = new Map();
    this.chunkOrder = [];
    this.dark = 0; // base darkness (rifts are dark)
    this.flow = null;
  }
  idx(x, y) { return y * this.w + x; }
  inb(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  g(x, y) { return this.inb(x, y) ? this.ground[y * this.w + x] : 0; }
  setG(x, y, t) { if (this.inb(x, y)) this.ground[y * this.w + x] = t; }
  sol(x, y) { return this.inb(x, y) ? this.solid[y * this.w + x] : S.WALL; }
  recomputeSolid(x, y) {
    if (!this.inb(x, y)) return;
    const i = y * this.w + x;
    let s = S.FREE;
    if (GROUND[this.ground[i]].walk) s = S.WATER;
    if (this.block[i]) s = S.WALL;
    const p = this.propAt[i];
    if (p >= 0 && this.props[p].solid) s = Math.max(s, this.props[p].solid === 'round' ? S.ROUND : S.WALL);
    if (this.bigSolid && this.bigSolid[i]) s = S.WALL;
    if (this.dyn && this.dyn[i]) s = S.WALL;
    this.solid[i] = s;
  }
  recomputeAll() { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) this.recomputeSolid(x, y); }
  addProp(x, y, type, v = 0, solid = null, extra = null) {
    if (!this.inb(x, y)) return null;
    const i = y * this.w + x;
    if (this.propAt[i] >= 0) return null;
    const p = Object.assign({ x: x + 0.5, y: y + 0.5, type, v, solid }, extra || {});
    this.propAt[i] = this.props.length;
    this.props.push(p);
    return p;
  }
  removeProp(x, y) {
    const i = y * this.w + x;
    const p = this.propAt[i];
    if (p >= 0) { this.props[p].dead = true; this.propAt[i] = -1; this.recomputeSolid(x, y); }
  }
  setBlock(x, y, kind, v = 0) {
    if (!this.inb(x, y)) return;
    const i = y * this.w + x;
    this.block[i] = kind; this.blockVar[i] = v;
    this.recomputeSolid(x, y);
  }
  addBig(x0, y0, w, d, sprite, extra) {
    if (!this.bigSolid) this.bigSolid = new Uint8Array(this.w * this.h);
    const b = Object.assign({ x0, y0, x1: x0 + w, y1: y0 + d, sprite }, extra || {});
    this.bigs.push(b);
    for (let y = y0; y < y0 + d; y++) for (let x = x0; x < x0 + w; x++) if (this.inb(x, y)) {
      this.bigSolid[y * this.w + x] = 1; this.recomputeSolid(x, y);
    }
    return b;
  }
  // dynamic walls (player-built defenses)
  setDyn(x, y, v) {
    if (!this.dyn) this.dyn = new Uint8Array(this.w * this.h);
    if (!this.inb(x, y)) return;
    this.dyn[y * this.w + x] = v ? 1 : 0;
    this.recomputeSolid(x, y);
  }

  getChunk(cx, cy, allowBake = true) {
    const k = cx * 1000 + cy;
    let c = this.chunks.get(k);
    if (c) return c;
    if (!allowBake) return null;
    c = bakeChunk(this, cx, cy);
    this.chunks.set(k, c);
    this.chunkOrder.push(k);
    if (this.chunkOrder.length > 72) { const old = this.chunkOrder.shift(); this.chunks.delete(old); }
    return c;
  }
  invalidateChunkAt(x, y) {
    const cx = Math.floor(x / CH), cy = Math.floor(y / CH);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) this.chunks.delete((cx + dx) * 1000 + (cy + dy));
    this.chunkOrder = this.chunkOrder.filter((k) => this.chunks.has(k));
  }

  // circle vs tile collision. mode: 'walk' | 'fly' (ignores water) | 'ghost'
  blocked(x, y, r, mode = 'walk') {
    const x0 = Math.floor(x - r), x1 = Math.floor(x + r), y0 = Math.floor(y - r), y1 = Math.floor(y + r);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      const s = this.sol(tx, ty);
      if (!s) continue;
      if (s === S.WATER && mode === 'fly') continue;
      if (s === S.ROUND) {
        const dx = x - (tx + 0.5), dy = y - (ty + 0.5);
        if (dx * dx + dy * dy < (r + 0.28) * (r + 0.28)) return true;
        continue;
      }
      const cx = clamp(x, tx, tx + 1), cy = clamp(y, ty, ty + 1);
      if ((x - cx) * (x - cx) + (y - cy) * (y - cy) < r * r) return true;
    }
    return false;
  }
  // move with sliding; returns true if collided
  move(e, dx, dy, mode = 'walk') {
    const r = e.moveR || e.r || 0.3;
    let hit = false;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 0.25));
    const sx = dx / steps, sy = dy / steps;
    for (let i = 0; i < steps; i++) {
      if (!this.blocked(e.x + sx, e.y, r, mode)) e.x += sx;
      else { hit = true; if (!this.blocked(e.x + sx, e.y + Math.sign(sx || 1) * 0.0, r, mode)) e.x += sx; }
      if (!this.blocked(e.x, e.y + sy, r, mode)) e.y += sy;
      else hit = true;
    }
    // corner nudge: slide around round obstacles
    if (hit && (dx || dy)) {
      const l = Math.hypot(dx, dy);
      const px = -dy / l * 0.04, py = dx / l * 0.04;
      for (const s of [1, -1]) {
        if (!this.blocked(e.x + px * s + dx * 0.3, e.y + py * s + dy * 0.3, r, mode)) { e.x += px * s; e.y += py * s; break; }
      }
    }
    return hit;
  }
  // line of sight for projectiles/AI (walls and round obstacles block; water doesn't)
  los(x0, y0, x1, y1) {
    const d = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.ceil(d / 0.3);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
      const s = this.sol(Math.floor(x), Math.floor(y));
      if (s === S.WALL) return false;
      if (s === S.ROUND) { const dx = x - Math.floor(x) - 0.5, dy = y - Math.floor(y) - 0.5; if (dx * dx + dy * dy < 0.08) return false; }
    }
    return true;
  }
  projBlocked(x, y) {
    const s = this.sol(Math.floor(x), Math.floor(y));
    if (s === S.WALL) return true;
    if (s === S.ROUND) { const dx = x - Math.floor(x) - 0.5, dy = y - Math.floor(y) - 0.5; return dx * dx + dy * dy < 0.09; }
    return false;
  }
  walkable(x, y) { return this.sol(x, y) === S.FREE; }
  findFree(x, y, maxR = 8) {
    x = Math.floor(x); y = Math.floor(y);
    for (let r = 0; r <= maxR; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      if (this.walkable(x + dx, y + dy)) return [x + dx + 0.5, y + dy + 0.5];
    }
    return [x + 0.5, y + 0.5];
  }

  // BFS flow field toward target tiles; walls cost extra so enemies will attack player walls
  buildFlow(targets, wallCost = 0) {
    const n = this.w * this.h;
    const dist = new Float32Array(n).fill(1e9);
    const q = [];
    for (const [x, y] of targets) { const i = y * this.w + x; dist[i] = 0; q.push(i); }
    // Dijkstra-lite with bucket queue (costs 1 or wallCost)
    const buckets = [q];
    let cur = 0;
    while (cur < buckets.length) {
      const b = buckets[cur];
      if (!b || !b.length) { cur++; continue; }
      const i = b.pop();
      const d = dist[i];
      if (d < cur) continue;
      const x = i % this.w, y = (i / this.w) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (!this.inb(nx, ny)) continue;
        const j = ny * this.w + nx;
        let c = 1;
        const s = this.solid[j];
        if (s) {
          if (wallCost && this.dyn && this.dyn[j]) c = wallCost; else continue;
        }
        const nd = d + c;
        if (nd < dist[j]) { dist[j] = nd; (buckets[nd] ||= []).push(j); }
      }
    }
    this.flow = dist;
    return dist;
  }
  // BFS distance field from the players, limited to a window (used by monsters to path around obstacles)
  buildPlayerFlow(srcs, rad = 22) {
    const w = this.w, h = this.h;
    if (!this.pflow) this.pflow = new Float32Array(w * h);
    const f = this.pflow;
    let minx = w, miny = h, maxx = 0, maxy = 0;
    for (const [sx, sy] of srcs) { minx = Math.min(minx, sx - rad); miny = Math.min(miny, sy - rad); maxx = Math.max(maxx, sx + rad); maxy = Math.max(maxy, sy + rad); }
    minx = Math.max(0, Math.floor(minx)); miny = Math.max(0, Math.floor(miny)); maxx = Math.min(w - 1, Math.ceil(maxx)); maxy = Math.min(h - 1, Math.ceil(maxy));
    if (this.pbox) { const [a, b, c, d] = this.pbox; for (let y = b; y <= d; y++) f.fill(1e9, y * w + a, y * w + c + 1); } else f.fill(1e9);
    this.pbox = [minx, miny, maxx, maxy];
    const q = [];
    for (const [sx, sy] of srcs) { const i = Math.floor(sy) * w + Math.floor(sx); if (i >= 0 && i < f.length) { f[i] = 0; q.push(i); } }
    for (let qi = 0; qi < q.length; qi++) {
      const i = q[qi], x = i % w, y = (i / w) | 0, d = f[i] + 1;
      if (x > minx && !this.solid[i - 1] && f[i - 1] > d) { f[i - 1] = d; q.push(i - 1); }
      if (x < maxx && !this.solid[i + 1] && f[i + 1] > d) { f[i + 1] = d; q.push(i + 1); }
      if (y > miny && !this.solid[i - w] && f[i - w] > d) { f[i - w] = d; q.push(i - w); }
      if (y < maxy && !this.solid[i + w] && f[i + w] > d) { f[i + w] = d; q.push(i + w); }
    }
  }
  pflowDir(x, y) {
    if (!this.pflow) return null;
    const save = this.flow; this.flow = this.pflow;
    const r = this.flowDir(x, y);
    this.flow = save;
    return r;
  }
  flowDir(x, y) {
    if (!this.flow) return null;
    const tx = Math.floor(x), ty = Math.floor(y);
    let best = this.flow[ty * this.w + tx], bx = 0, by = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const nx = tx + dx, ny = ty + dy;
      if (!this.inb(nx, ny)) continue;
      if (dx && dy && (this.solid[ty * this.w + nx] || this.solid[ny * this.w + tx])) continue;
      const v = this.flow[ny * this.w + nx] + (dx && dy ? 0.42 : 0);
      if (v < best) { best = v; bx = dx; by = dy; }
    }
    if (!bx && !by) return null;
    return [tx + 0.5 + bx - x, ty + 0.5 + by - y];
  }
}

export { chunkOrigin, CH };
