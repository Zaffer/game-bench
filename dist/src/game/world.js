// The level: obstacles, spatial hash, nav grid, cover points, destruction, and the terrain underneath.
import * as THREE from 'three/webgpu';
import { PROPS } from '../gfx/props.js';
import { Kit } from '../gfx/kit.js';
import { PropBatch, staticMaterial, houseMaterial } from '../gfx/materials.js';
import { Terrain, DecalLayer, Grass, D } from '../gfx/terrain.js';
import { T } from '../gfx/fx.js';
import { clamp, dist2, rnd, rndS } from '../core/util.js';

const CELL = 4;
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), AX = new THREE.Vector3(), Q2 = new THREE.Quaternion();
const SQ = Math.SQRT2;

export class World {
  constructor(game, def) {
    this.game = game; this.def = def; this.size = def.size; this.scene = game.scene;
    this.decals = new DecalLayer(def.size, game.settings.quality >= 1 ? 4096 : 2048);
    this.terrain = new Terrain(this.scene, def.ground, this.decals);
    this.bounds = def.bounds; this.obs = []; this.hash = new Map(); this.batches = {}; this.falling = []; this.cover = []; this.pending = {}; this.meshes = []; this.stamp = 0;
    this.N = def.size; this.block = new Uint8Array(this.N * this.N); this.flow = new Float32Array(this.N * this.N).fill(1e9); this.flowT = 0;
    this.gS = new Float32Array(this.N * this.N); this.came = new Int32Array(this.N * this.N); this.mark = new Int32Array(this.N * this.N); this.markId = 0;
  }
  at(x, z) { return this.terrain.at(x, z); }

  // -- building ------------------------------------------------------------
  // Queued until finalize() so instance capacities are exact.
  prop(type, x, z, rot = 0, opt = {}) {
    const def = PROPS[type]; if (!def) throw new Error('unknown prop ' + type);
    const o = { type, def, x, z, rot, y: this.at(x, z) + (opt.y ?? 0), s: opt.s ?? 1, hp: opt.hp ?? def.hp ?? Infinity, h: def.h * (opt.s ?? 1), low: !!def.low, mat: def.mat, alive: true, idx: -1, tag: opt.tag, tilt: opt.tilt ?? 0, maxHp: opt.hp ?? def.hp ?? Infinity, nohit: opt.nohit };
    if (def.r) { o.c = true; o.r = def.r * o.s; } else { o.hw = def.w * o.s; o.hd = def.d * o.s; }
    (this.pending[type] ??= []).push(o); if (!def.ghost) this._insert(o);
    return o;
  }
  // drop a queued prop again before finalize
  unprop(o) { const L = this.pending[o.type], i = L?.indexOf(o) ?? -1; if (i < 0) return; L.splice(i, 1); if (!o.def.ghost) this._remove(o); }
  line(type, x0, z0, x1, z1, step, opt = {}) { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / step)), a = Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2; const out = []; for (let i = 0; i < n; i++) { if (opt.gaps?.includes(i)) continue; const t = (i + 0.5) / n; out.push(this.prop(type, x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, a + (opt.flip ? Math.PI : 0) + (opt.jit ? rndS(opt.jit) : 0), opt)); } return out; }
  // Solid block without a prop (buildings, water, cliffs).
  solid(x, z, w, d, rot = 0, h = 4, opt = {}) { const o = { type: 'solid', def: {}, x, z, rot, hw: w / 2, hd: d / 2, h, low: !!opt.low, mat: opt.mat ?? 'concrete', alive: true, hp: Infinity, idx: -1, water: opt.water }; this._insert(o); return o; }
  // Every building stands alone so explosives can bring it down. Geometry is local; the mesh carries the position.
  building(fn, opt, x, z, rot = 0, h = opt.h) {
    const k = new Kit(); fn(k, opt); const m = new THREE.Mesh(k.build(), (this.houseMat ??= houseMaterial())); m.position.set(x, this.at(x, z) - 0.05, z); m.rotation.y = rot; m.castShadow = m.receiveShadow = true; this.scene.add(m); this.meshes.push(m);
    const o = this.solid(x, z, opt.w, opt.d, rot, h, { mat: 'brick' }); o.house = m; o.hp = o.maxHp = 900 + opt.w * opt.d * 9; o.tall = opt.h; (this.houses ??= []).push(o); return o;
  }
  bake(fn) { this.kit ??= new Kit(); fn(this.kit); }
  // Walkable surfaces (bridges, runway paint) are drawn with the ground, under the markers.
  floor(fn) { const k = new Kit(); fn(k); const m = new THREE.Mesh(k.build(), staticMaterial({ cut: false })); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = -2; this.scene.add(m); this.meshes.push(m); }

  _insert(o) { o.nid ??= this.nid = (this.nid ?? 0) + 1; o.cos = Math.cos(o.rot); o.sin = Math.sin(o.rot); o.rad = o.c ? o.r : Math.hypot(o.hw, o.hd); this.obs.push(o); this._cells(o, (k) => { let a = this.hash.get(k); if (!a) this.hash.set(k, (a = [])); a.push(o); }); this._nav(o, 1); }
  _remove(o) { o.alive = false; this._cells(o, (k) => { const a = this.hash.get(k), i = a.indexOf(o); if (i >= 0) a.splice(i, 1); }); const i = this.obs.indexOf(o); if (i >= 0) this.obs.splice(i, 1); this._nav(o, 0); }
  _cells(o, fn) { const r = o.rad; for (let j = Math.floor((o.z - r) / CELL); j <= Math.floor((o.z + r) / CELL); j++) for (let i = Math.floor((o.x - r) / CELL); i <= Math.floor((o.x + r) / CELL); i++) fn((i + 512) * 1024 + j + 512); }
  _nav(o, v) {
    const pad = 0.42, r = o.rad + pad, H = this.N / 2;
    for (let j = Math.floor(o.z - r + H); j <= o.z + r + H; j++) for (let i = Math.floor(o.x - r + H); i <= o.x + r + H; i++) {
      if (i < 0 || j < 0 || i >= this.N || j >= this.N) continue; const cx = i + 0.5 - H, cz = j + 0.5 - H; if (!this._inside(o, cx, cz, pad)) continue;
      const k = j * this.N + i; if (v) this.block[k] = Math.min(250, this.block[k] + 1); else if (this.block[k]) this.block[k]--;
    }
  }
  _inside(o, x, z, pad) { const dx = x - o.x, dz = z - o.z; if (o.c) return dx * dx + dz * dz < (o.r + pad) ** 2; const lx = dx * o.cos - dz * o.sin, lz = dx * o.sin + dz * o.cos; return Math.abs(lx) < o.hw + pad && Math.abs(lz) < o.hd + pad; }

  matrix(o, m = M) { Q.setFromAxisAngle(UP, o.rot); if (o.fall) { AX.set(Math.cos(o.fallDir), 0, -Math.sin(o.fallDir)); Q2.setFromAxisAngle(AX, o.fall); Q.premultiply(Q2); } return m.compose(P.set(o.x, o.y, o.z), Q, S.set(o.s, o.s, o.s)); }
  skirt(def) { // plateau beyond the modelled ground, so no camera ever finds the end of the world
    const H = def.size / 2, c = def.ground?.layers?.[0]?.tint ?? '#7a6a50', k = new Kit(), W = 160; for (const [x, z, w, d] of [[0, -H - W / 2, def.size + W * 2, W], [0, H + W / 2, def.size + W * 2, W], [-H - W / 2, 0, W, def.size], [H + W / 2, 0, W, def.size]]) k.box(w, 1, d, { c, x, z, y: this.at(0, Math.sign(z) * (H - 1.5)) * 0.8 - 0.4, r: 1, w: 0, bevel: 0 }); const m = new THREE.Mesh(k.build(), staticMaterial({ cut: false })); m.receiveShadow = false; this.scene.add(m); this.meshes.push(m);
  }
  finalize() {
    const cap = {}; for (const t in this.pending) cap[t] = (cap[t] ?? 0) + this.pending[t].length;
    for (let pass = 0; pass < 2; pass++) for (const t in { ...cap }) { const b = PROPS[t].becomes; if (b && pass === 0) cap[b] = (cap[b] ?? 0) + (this.pending[t]?.length ?? 0); if (PROPS[t].falls && pass === 0) cap.stump = (cap.stump ?? 0) + (this.pending[t]?.length ?? 0); }
    if (this.houses) for (const [t, n] of [['rubble', 6], ['rubbleC', 6], ['wallLow', 7]]) cap[t] = (cap[t] ?? 0) + this.houses.length * n;
    for (const t in cap) { this.batches[t] = new PropBatch(this.scene, PROPS[t].geo(), cap[t] + 4, { top: 1, cut: (PROPS[t].h ?? 1) >= 1.9 && !PROPS[t].low }); }
    for (const t in this.pending) for (const o of this.pending[t]) o.idx = this.batches[t].add(this.matrix(o));
    this.pending = null;
    if (this.kit?.count) { const m = new THREE.Mesh(this.kit.build(), staticMaterial()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.scene.add(m); this.meshes.push(m); }
    this.kit = null;
    // nothing may path outside the playable rectangle
    const H = this.N / 2; for (let j = 0; j < this.N; j++) for (let i = 0; i < this.N; i++) if (!this.inBounds(i + 0.5 - H, j + 0.5 - H, 0.55)) this.block[j * this.N + i] = 200;
    // cover points around anything big enough to hide behind
    for (const o of this.obs) if (o.h > 0.7 && !o.water && !o.def.passBullets && o.rad > 0.45) this._cover(o);
    Grass.scale = [0.6, 1.5, 2.6, 3.6][this.game.settings.quality] ?? 2; if (this.def.grass) this.grass = new Grass(this.scene, this.terrain, this.decals, this.def.grass);
    this.updateFlow(0, 0, true);
  }
  _cover(o) {
    const pad = 0.75, push = (lx, lz) => { const x = o.x + lx * o.cos + lz * o.sin, z = o.z - lx * o.sin + lz * o.cos; if (this.walkable(x, z)) this.cover.push({ x, z, o, low: o.low, used: null }); };
    if (o.c) { for (let i = 0; i < 6; i++) { const a = i * 1.047, x = o.x + Math.sin(a) * (o.r + pad), z = o.z + Math.cos(a) * (o.r + pad); if (this.walkable(x, z)) this.cover.push({ x, z, o, low: o.low, used: null }); } return; }
    if (o.hw > 12 || o.hd > 12) return;
    const n = Math.max(1, Math.round(o.hw / 0.9)), m = Math.max(1, Math.round(o.hd / 0.9));
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) push(((i + 0.5) / n * 2 - 1) * o.hw, s * (o.hd + pad));
    for (let i = 0; i < m; i++) for (const s of [-1, 1]) push(s * (o.hw + pad), ((i + 0.5) / m * 2 - 1) * o.hd);
  }

  // -- queries -------------------------------------------------------------
  cell(x, z) { const H = this.N / 2, i = Math.floor(x + H), j = Math.floor(z + H); return i < 0 || j < 0 || i >= this.N || j >= this.N ? -1 : j * this.N + i; }
  inBounds(x, z, pad = 0) { const b = this.bounds; return x > b[0] + pad && z > b[1] + pad && x < b[2] - pad && z < b[3] - pad; }
  walkable(x, z) { const k = this.cell(x, z); return k >= 0 && !this.block[k] && this.inBounds(x, z, 0.5); }
  near(x, z, r, fn) {
    this.stamp++; for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) { const a = this.hash.get((i + 512) * 1024 + j + 512); if (a) for (let n = a.length - 1; n >= 0; n--) { const o = a[n]; if (o && o.stamp !== this.stamp) { o.stamp = this.stamp; if (fn(o) === true) return; } } }
  }
  // Push a circle out of everything solid. Writes to `out` and returns the last obstacle touched.
  push(x, z, r, out, opt) {
    let hit = null;
    for (let it = 0; it < 2; it++) this.near(x, z, r + 0.1, (o) => {
      if (o.def.slow && !opt?.solidWire) { const d = this._inside(o, x, z, r * 0.4); if (d) out.slow = 1; return; }
      const dx = x - o.x, dz = z - o.z;
      if (o.c) { const R = o.r + r, d2 = dx * dx + dz * dz; if (d2 < R * R) { const d = Math.sqrt(d2) || 1e-3; x = o.x + (dx / d) * R; z = o.z + (dz / d) * R; hit = o; } return; }
      let lx = dx * o.cos - dz * o.sin, lz = dx * o.sin + dz * o.cos; const qx = clamp(lx, -o.hw, o.hw), qz = clamp(lz, -o.hd, o.hd); let ex = lx - qx, ez = lz - qz; const d2 = ex * ex + ez * ez;
      if (d2 > r * r) return;
      if (d2 > 1e-8) { const d = Math.sqrt(d2), k = r / d; lx = qx + ex * k; lz = qz + ez * k; } else { const px = o.hw - Math.abs(lx), pz = o.hd - Math.abs(lz); if (px < pz) lx = Math.sign(lx || 1) * (o.hw + r); else lz = Math.sign(lz || 1) * (o.hd + r); }
      x = o.x + lx * o.cos + lz * o.sin; z = o.z - lx * o.sin + lz * o.cos; hit = o;
    });
    const b = this.bounds; x = clamp(x, b[0] + r, b[2] - r); z = clamp(z, b[1] + r, b[3] - r); out.x = x; out.z = z; return hit;
  }
  // First obstacle on a segment. skip(o) filters.
  ray(x0, z0, x1, z1, skip, res = {}) {
    let best = 1.0001, bo = null, bnx = 0, bnz = 0; const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), steps = Math.max(1, Math.ceil(L / CELL)); this.stamp++;
    const test = (o) => {
      if (skip?.(o)) return; const ox = x0 - o.x, oz = z0 - o.z;
      if (o.c) { const a = dx * dx + dz * dz, b = ox * dx + oz * dz, c = ox * ox + oz * oz - o.r * o.r; if (c < 0) return; const D2 = b * b - a * c; if (D2 < 0 || a === 0) return; const t = (-b - Math.sqrt(D2)) / a; if (t >= 0 && t < best) { best = t; bo = o; bnx = (ox + dx * t) / o.r; bnz = (oz + dz * t) / o.r; } return; }
      const lx = ox * o.cos - oz * o.sin, lz = ox * o.sin + oz * o.cos, ddx = dx * o.cos - dz * o.sin, ddz = dx * o.sin + dz * o.cos; if (Math.abs(lx) < o.hw && Math.abs(lz) < o.hd) return;
      let t0 = 0, t1 = best, nx = 0, nz = 0;
      if (Math.abs(ddx) < 1e-9) { if (Math.abs(lx) > o.hw) return; } else { let a = (-o.hw - lx) / ddx, b = (o.hw - lx) / ddx, s = -1; if (a > b) { [a, b] = [b, a]; s = 1; } if (a > t0) { t0 = a; nx = s; nz = 0; } if (b < t1) t1 = b; if (t0 > t1) return; }
      if (Math.abs(ddz) < 1e-9) { if (Math.abs(lz) > o.hd) return; } else { let a = (-o.hd - lz) / ddz, b = (o.hd - lz) / ddz, s = -1; if (a > b) { [a, b] = [b, a]; s = 1; } if (a > t0) { t0 = a; nz = s; nx = 0; } if (b < t1) t1 = b; if (t0 > t1) return; }
      if (t0 > 0 && t0 < best) { best = t0; bo = o; bnx = nx * o.cos + nz * o.sin; bnz = -nx * o.sin + nz * o.cos; }
    };
    for (let s = 0; s <= steps; s++) { const px = x0 + (dx * s) / steps, pz = z0 + (dz * s) / steps; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { if (steps === 1 && L < 2 && (i || j)) { const fx = px / CELL - Math.floor(px / CELL), fz = pz / CELL - Math.floor(pz / CELL); if ((i < 0 && fx > 0.5) || (i > 0 && fx < 0.5) || (j < 0 && fz > 0.5) || (j > 0 && fz < 0.5)) continue; } const a = this.hash.get((Math.floor(px / CELL) + i + 512) * 1024 + Math.floor(pz / CELL) + j + 512); if (a) for (const o of a) if (o.stamp !== this.stamp) { o.stamp = this.stamp; test(o); } } }
    if (!bo) return null; res.o = bo; res.t = best; res.x = x0 + dx * best; res.z = z0 + dz * best; res.nx = bnx; res.nz = bnz; return res;
  }
  static HIGH = (o) => o.low || o.def.passBullets || o.water;
  los(x0, z0, x1, z1) { return !this.ray(x0, z0, x1, z1, World.HIGH); }

  // -- navigation ----------------------------------------------------------
  // Distance field to the players; every melee-minded or lost unit just walks downhill on it.
  updateFlow(dt, _z, force) {
    this.flowT -= dt; if (this.flowT > 0 && !force) return; this.flowT = 0.28; const N = this.N, F = this.flow; F.fill(1e9); const q = this._q ??= new Int32Array(N * N * 4); let h = 0, t = 0; const mask = q.length - 1;
    for (const p of this.game.players ?? []) { if (p.dead) continue; const k = this.cell(p.x, p.z); if (k >= 0) { F[k] = 0; q[t++] = k; } }
    // SPFA over an 8-connected grid; levels are small enough that this stays well under a millisecond
    const len = q.length; while (h !== t) {
      const k = q[h]; h = (h + 1) % len; const f = F[k], i = k % N, j = (k / N) | 0; if (i < 1 || j < 1 || i > N - 2 || j > N - 2) continue;
      for (let d = 0; d < 8; d++) { const di = DX[d], dj = DZ[d], n = k + dj * N + di; if (this.block[n]) continue; if (d > 3 && (this.block[k + di] || this.block[k + dj * N])) continue; const c = f + (d > 3 ? SQ : 1); if (c < F[n] - 0.01) { F[n] = c; q[t] = n; t = (t + 1) % len; } }
    }
  }
  flowDir(x, z, out) {
    const N = this.N, k = this.cell(x, z); out.x = 0; out.z = 0; if (k < 0) return 1e9; const i = k % N, j = (k / N) | 0; if (i < 1 || j < 1 || i > N - 2 || j > N - 2) return 1e9; let best = this.flow[k], bd = -1;
    for (let d = 0; d < 8; d++) { const n = k + DZ[d] * N + DX[d]; if (d > 3 && (this.block[k + DX[d]] || this.block[k + DZ[d] * N])) continue; if (this.flow[n] < best) { best = this.flow[n]; bd = d; } }
    if (bd >= 0) { const l = Math.hypot(DX[bd], DZ[bd]); out.x = DX[bd] / l; out.z = DZ[bd] / l; } return this.flow[k];
  }
  // A* with string pulling; returns [[x,z],...] or null.
  path(x0, z0, x1, z1, maxIter = 5000) {
    const N = this.N, H = N / 2; let s = this.cell(x0, z0), g = this.cell(x1, z1); if (s < 0 || g < 0) return null; if (this.block[g]) { g = this._free(g); if (g < 0) return null; } if (this.block[s]) { s = this._free(s); if (s < 0) return null; }
    if (this.clear(x0, z0, x1, z1)) return [[x1, z1]];
    const id = ++this.markId, G = this.gS, C = this.came, Mk = this.mark, heap = [], gi = g % N, gj = (g / N) | 0, hf = (k) => { const a = Math.abs((k % N) - gi), b = Math.abs(((k / N) | 0) - gj); return Math.max(a, b) + 0.414 * Math.min(a, b); };
    const up = (e) => { let i = heap.push(e) - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; };
    const pop = () => { const r = heap[0], e = heap.pop(); const n = heap.length; if (n) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= n) break; if (c + 1 < n && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return r; };
    G[s] = 0; Mk[s] = id; C[s] = -1; up([hf(s), s]); let it = 0, ok = false;
    while (heap.length && it++ < maxIter) { const [f, k] = pop(); if (k === g) { ok = true; break; } if (f > G[k] + hf(k) + 0.01) continue; const i = k % N, j = (k / N) | 0; if (i < 1 || j < 1 || i > N - 2 || j > N - 2) continue; for (let d = 0; d < 8; d++) { const n = k + DZ[d] * N + DX[d]; if (this.block[n]) continue; if (d > 3 && (this.block[k + DX[d]] || this.block[k + DZ[d] * N])) continue; const c = G[k] + (d > 3 ? SQ : 1); if (Mk[n] !== id || c < G[n] - 0.001) { G[n] = c; Mk[n] = id; C[n] = k; up([c + hf(n), n]); } } }
    if (!ok) return null; const pts = []; for (let k = g; k >= 0; k = C[k]) pts.push([(k % N) + 0.5 - H, ((k / N) | 0) + 0.5 - H]); pts.reverse(); pts[pts.length - 1] = this.block[this.cell(x1, z1)] ? pts[pts.length - 1] : [x1, z1];
    const out = []; let a = [x0, z0], i = 0; while (i < pts.length - 1) { let j = Math.min(pts.length - 1, i + 24); while (j > i + 1 && !this.clear(a[0], a[1], pts[j][0], pts[j][1])) j--; out.push(pts[j]); a = pts[j]; i = j; } if (!out.length) out.push(pts[pts.length - 1]); return out;
  }
  _free(k) { const N = this.N, i = k % N, j = (k / N) | 0; for (let r = 1; r < 8; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; const x = i + a, y = j + b; if (x > 0 && y > 0 && x < N && y < N && !this.block[y * N + x]) return y * N + x; } return -1; }
  clear(x0, z0, x1, z1) { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / 0.4); for (let i = 0; i <= n; i++) { const t = n ? i / n : 0, k = this.cell(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t); if (k < 0 || this.block[k]) return false; } return true; }
  spot(x, z, r0, r1, need) { for (let i = 0; i < 30; i++) { const a = rnd(6.283), r = rnd(r0, r1), px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; if (this.walkable(px, pz) && (!need || need(px, pz))) return [px, pz]; } return null; }

  // -- damage --------------------------------------------------------------
  hit(o, dmg, x, y, z, dx, dz, explosive) {
    if (!o.alive || o.nohit) return; if (o.hp === Infinity || (o.house && !explosive)) return; if (o.house && o.hp > 0) { o.tilt = (o.tilt ?? 0) + 1; this.game.fx.dust(o.x + rndS(o.hw), o.z + rndS(o.hd), 6, 1.3, o.h * 0.8); } const k = explosive ? (o.house ? 1.5 : 2.2) : o.mat === 'concrete' ? 0.5 : o.mat === 'sand' ? 0.35 : 1; o.hp -= dmg * k; if (o.hp <= 0) this.destroy(o, dx, dz, explosive);
  }
  destroy(o, dx = 0, dz = 0, explosive = false) {
    if (!o.alive) return; const g = this.game, d = o.def; this._remove(o); if (o.house) return this.collapse(o, dx, dz);
    if (d.falls) { this._add('stump', o, 1); o.fallDir = Math.atan2(dx, dz); o.fall = 0; o.fv = explosive ? 1.4 : 0.3; this.falling.push(o); g.audio?.at('treefall', o.x, o.z); } else { this.batches[o.type]?.remove(o.idx); if (d.becomes) this._add(d.becomes, o); g.fx.breakup(o, dx, dz, explosive); }
    if (d.boom) g.combat.queueBoom(o.x, o.z, { ...d.boom, src: 'barrel', delay: rnd(0.04, 0.16) });
    this.cover = this.cover.filter((c) => c.o !== o); g.emit('destroyed', o);
  }
  // Down through its own floor in under a second, rolling dust outward, leaving rubble you can cross.
  collapse(o, dx, dz) {
    const g = this.game; this.cover = this.cover.filter((c) => c.o !== o); o.t = 0; o.lx = dx * 0.24 + rndS(0.06); o.lz = dz * 0.24 + rndS(0.06); (this.sinking ??= []).push(o); g.audio.at('stonebreak', o.x, o.z, 1.3); g.audio.at('explodeBig', o.x, o.z, 0.6); g.shake(0.6, o.x, o.z); g.stats.score += 500; g.hud?.float(o.x, 4, o.z, 'DEMOLISHED +500', '#efe7cf', 1); g.emit('destroyed', o);
    for (const u of [...g.enemies, ...g.friends]) if (u.alive && !u.air && !u.isVehicle) { const ax = (u.x - o.x) * o.cos - (u.z - o.z) * o.sin, az = (u.x - o.x) * o.sin + (u.z - o.z) * o.cos; if (Math.abs(ax) < o.hw + 1.6 && Math.abs(az) < o.hd + 1.6) g.combat.strike(u, u.team ? 90 : 22, { src: 'blast', kind: 'collapse', blast: 1, x: o.x, z: o.z, dx: Math.sign(u.x - o.x) * 0.7, dz: Math.sign(u.z - o.z) * 0.7, knock: 8, lift: 2, team: u.team ? 0 : 1 }); }
  }
  sink(dt) {
    const g = this.game; for (let i = this.sinking.length - 1; i >= 0; i--) { const o = this.sinking[i], m = o.house; o.t += dt; const k = Math.min(1, o.t / 0.95), e = k * k; m.position.y = this.at(o.x, o.z) - e * (o.tall + 1.2); m.rotation.x = o.lz * e * 1.6; m.rotation.z = -o.lx * e * 1.6; m.position.x = o.x + rndS(0.05); const per = 2 * (o.hw + o.hd);
      for (let n = 0; n < 3; n++) { const s = Math.random() < o.hw / (o.hw + o.hd), lx = s ? rndS(o.hw) : Math.sign(rndS(1)) * o.hw, lz = s ? Math.sign(rndS(1)) * o.hd : rndS(o.hd), x = o.x + lx * o.cos + lz * o.sin, z = o.z - lx * o.sin + lz * o.cos; const gy = this.at(x, z), ox = Math.sign(lx) * (s ? 0.3 : 1), oz = Math.sign(lz) * (s ? 1 : 0.3), wx = ox * o.cos + oz * o.sin, wz = -ox * o.sin + oz * o.cos; g.fx.p.emit(T.SMOKE, 2, { x, y: gy + 0.5, z, spread: 0.7, dx: wx, dz: wz, dy: 0.18, cone: 0.28, v0: 3, v1: 10, l0: 1.1, l1: 2.6, s0: 1.0, s1: 4.0, color: g.fx.dustCol, g: gy }); g.fx.p.emit(T.SMOKE, 1, { x: o.x + rndS(o.hw), y: gy + o.tall * (1 - e), z: o.z + rndS(o.hd), spread: 0.6, dy: 1, cone: 0.4, v0: 1, v1: 5, l0: 1.1, l1: 2.4, s0: 1.2, s1: 3.6, color: g.fx.dustCol, g: gy }); g.fx.chunks.emit(7, { x, y: this.at(x, z) + o.tall * (1 - e) * 0.8, z, spread: 0.5, dx: Math.sign(x - o.x), dz: Math.sign(z - o.z), dy: 0.6, cone: 0.5, v0: 2, v1: 9, l0: 14, l1: 30, s0: 0.1, s1: 0.75, color: Math.random() < 0.5 ? '#a8967a' : '#7d7467', g: this.at(x, z) }); }
      if (k >= 1) { this.sinking.splice(i, 1); m.removeFromParent(); m.geometry.dispose(); this.meshes.splice(this.meshes.indexOf(m), 1); for (let n = 0; n < 6; n++) { const s = n % 2, u = rndS(0.6), lx = s ? u * o.hw : (n % 4 ? 1 : -1) * o.hw, lz = s ? (n % 4 > 1 ? 1 : -1) * o.hd : u * o.hd; this._add('wallLow', { x: o.x + lx * o.cos + lz * o.sin, z: o.z - lx * o.sin + lz * o.cos, rot: o.rot + (s ? 0 : 1.571) + rndS(0.12), s: 0.85 + rnd(0.35) }); } for (let n = 0; n < 9; n++) { const lx = rndS(o.hw * 0.8), lz = rndS(o.hd * 0.8); this._add(n % 2 ? 'rubbleC' : 'rubble', { x: o.x + lx * o.cos + lz * o.sin, z: o.z - lx * o.sin + lz * o.cos, rot: rnd(6.28), s: 1.1 + rnd(0.5) }); } this.decals.add(D.SCORCH, o.x, o.z, o.hw * 1.3, o.hd * 1.3, o.rot, '#5a5044', 0.7); this.decals.add(D.SPLAT, o.x, o.z, o.hw * 1.8, o.hd * 1.8, o.rot, '#8f8470', 0.8); g.shake(0.4, o.x, o.z); g.fx.dust(o.x, o.z, 26, 3); void per; } }
  }
  _add(type, o, s) { const def = PROPS[type], n = { type, def, x: o.x, z: o.z, y: this.at(o.x, o.z), rot: o.rot, s: s ?? o.s, hp: Infinity, h: def.h, low: !!def.low, mat: def.mat, alive: true, idx: -1 }; if (def.r) { n.c = true; n.r = def.r; } else { n.hw = def.w; n.hd = def.d; } n.idx = this.batches[type]?.add(this.matrix(n)) ?? -1; if (!def.ghost) this._insert(n); return n; }
  update(dt) {
    if (this.sinking?.length) this.sink(dt);
    for (let i = this.falling.length - 1; i >= 0; i--) { const o = this.falling[i]; o.fv += Math.sin(o.fall + 0.12) * 5.2 * dt; o.fall += o.fv * dt; if (o.fall > 1.5) { o.fall = 1.5; this.falling.splice(i, 1); const L = o.h * 0.75; for (let k = 1; k <= 3; k++) this.game.fx.dust(o.x + Math.sin(o.fallDir) * L * k / 3, o.z + Math.cos(o.fallDir) * L * k / 3, 7, 1.1); this.game.shake(0.12, o.x, o.z); this.game.combat.treeCrush(o, L); } this.batches[o.type].set(o.idx, this.matrix(o)); }
    this.updateFlow(dt);
  }
  dispose() { for (const k in this.batches) this.batches[k].dispose(); for (const m of this.meshes) { m.removeFromParent(); m.geometry.dispose(); if (m.material !== this.houseMat) m.material.dispose(); } this.houseMat?.dispose(); this.grass?.dispose(); this.terrain.dispose(); this.decals.dispose(); }
}
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1];
