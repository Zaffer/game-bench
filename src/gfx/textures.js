// Procedural tiling textures, generated once on the CPU at boot.
import * as THREE from 'three/webgpu';
import { mulberry } from '../core/util.js';

function lattice(seed, n) { const r = mulberry(seed), a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = r(); return a; }
// Periodic value noise over a size x size image with `cells` lattice cells.
function octave(out, size, cells, amp, seed, sx = 1) {
  const nx = Math.max(1, Math.round(cells * sx)), ny = cells, L = lattice(seed, Math.max(nx, ny)), N = Math.max(nx, ny);
  const xi = new Int32Array(size), xj = new Int32Array(size), xf = new Float32Array(size);
  for (let x = 0; x < size; x++) { const f = (x / size) * nx, i = Math.floor(f), t = f - i; xi[x] = i % nx; xj[x] = (i + 1) % nx; xf[x] = t * t * (3 - 2 * t); }
  for (let y = 0; y < size; y++) {
    const f = (y / size) * ny, i = Math.floor(f), t0 = f - i, t = t0 * t0 * (3 - 2 * t0), a = (i % ny) * N, b = ((i + 1) % ny) * N;
    for (let x = 0, o = y * size; x < size; x++, o++) {
      const u = xf[x], p = xi[x], q = xj[x];
      const h0 = L[a + p] + (L[a + q] - L[a + p]) * u, h1 = L[b + p] + (L[b + q] - L[b + p]) * u;
      out[o] += (h0 + (h1 - h0) * t - 0.5) * amp;
    }
  }
}
function fbm(size, base, oct, seed, gain = 0.5, sx = 1) { const o = new Float32Array(size * size); let a = 1, c = base; for (let i = 0; i < oct && c <= size / 2; i++) { octave(o, size, c, a, seed + i * 131, sx); a *= gain; c *= 2; } return norm(o); }
function norm(a) { let lo = 1e9, hi = -1e9; for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; } const k = 1 / (hi - lo || 1); for (let i = 0; i < a.length; i++) a[i] = (a[i] - lo) * k; return a; }
// Periodic Worley: returns F1 and F2-F1 plus a per-cell id value.
function worley(size, cells, seed) {
  const r = mulberry(seed), px = new Float32Array(cells * cells), py = new Float32Array(cells * cells), id = new Float32Array(cells * cells);
  for (let i = 0; i < px.length; i++) { px[i] = r(); py[i] = r(); id[i] = r(); }
  const f1 = new Float32Array(size * size), ed = new Float32Array(size * size), cid = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const fx = (x / size) * cells, fy = (y / size) * cells, cx = fx | 0, cy = fy | 0; let a = 9, b = 9, k = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const ix = (cx + i + cells) % cells, iy = (cy + j + cells) % cells, n = iy * cells + ix;
      const dx = cx + i + px[n] - fx, dy = cy + j + py[n] - fy, d = Math.sqrt(dx * dx + dy * dy);
      if (d < a) { b = a; a = d; k = id[n]; } else if (d < b) b = d;
    }
    const o = y * size + x; f1[o] = a; ed[o] = b - a; cid[o] = k;
  }
  return { f1, ed, id: cid };
}

const S = 512;
const each = (fn) => { const a = new Float32Array(S * S); for (let i = 0; i < a.length; i++) a[i] = fn(i, i % S, (i / S) | 0); return a; };
const cl = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

function layers() {
  const L = [];
  const f4 = fbm(S, 4, 7, 11), f8 = fbm(S, 8, 6, 23), f32 = fbm(S, 32, 4, 37, 0.6), f3 = fbm(S, 3, 5, 71);
  const w10 = worley(S, 12, 5), w28 = worley(S, 30, 9), w60 = worley(S, 64, 12);
  { // 0 dirt: lumpy with embedded stones
    const st = each((i) => cl((0.34 - w28.f1[i]) * 5) * (w28.id[i] > 0.62 ? 1 : 0));
    L.push({ h: each((i) => f8[i] * 0.55 + f32[i] * 0.25 + st[i] * 0.35), a: each((i) => 0.62 + (f4[i] - 0.5) * 0.5 + (f32[i] - 0.5) * 0.35 + st[i] * 0.22), n: 2.6 });
  }
  { // 1 grass floor: short directional strokes in clumps
    const s1 = fbm(S, 16, 5, 91, 0.75, 3), s2 = fbm(S, 48, 3, 95, 0.75, 0.33), cl1 = w10.f1;
    L.push({ h: each((i) => s1[i] * 0.5 + s2[i] * 0.5), a: each((i) => 0.42 + s1[i] * 0.4 + s2[i] * 0.25 - cl1[i] * 0.22), n: 3.4 });
  }
  { // 2 sand: wind ripples
    const rp = each((i, x, y) => { const w = (f3[i] - 0.5) * 7 + (f8[i] - 0.5) * 1.6; return Math.sin((y / S) * Math.PI * 2 * 18 + w * 2.2 + Math.sin((x / S) * Math.PI * 2) * 1.4) * 0.5 + 0.5; });
    L.push({ h: each((i) => rp[i] * 0.42 * (0.35 + f4[i]) + f8[i] * 0.5 + f32[i] * 0.06), a: each((i) => 0.72 + (rp[i] - 0.5) * 0.12 + (f4[i] - 0.5) * 0.25 + (f32[i] - 0.5) * 0.12), n: 2.0 });
  }
  L.push({ h: each((i) => cl(1 - w28.f1[i] * 1.5) * 0.7 + cl(1 - w60.f1[i] * 1.6) * 0.3), a: each((i) => 0.4 + w28.id[i] * 0.4 + (cl(w28.ed[i] * 4) - 0.5) * 0.3 + (f32[i] - 0.5) * 0.2), n: 3.6 }); // 3 gravel
  { // 4 asphalt: fine aggregate, sparse cracks
    const cr = each((i) => cl(1 - w10.ed[i] * 26) * cl((f4[i] - 0.45) * 5));
    L.push({ h: each((i) => 0.6 + (w60.f1[i] - 0.4) * 0.2 - cr[i] * 0.6), a: each((i) => 0.55 + (w60.id[i] - 0.5) * 0.22 + (f4[i] - 0.5) * 0.3 + (f32[i] - 0.5) * 0.15 - cr[i] * 0.35), n: 1.8 });
  }
  { // 5 concrete slabs with joints
    const jt = each((i, x, y) => { const m = S / 2, dx = Math.min(x % m, m - (x % m)), dy = Math.min(y % m, m - (y % m)); return cl(1 - Math.min(dx, dy) / 3.2); });
    const cr = each((i) => cl(1 - w10.ed[i] * 30) * cl((f3[i] - 0.6) * 8));
    L.push({ h: each((i) => 0.7 + (f32[i] - 0.5) * 0.08 - jt[i] * 0.5 - cr[i] * 0.4), a: each((i, x, y) => 0.7 + (f4[i] - 0.5) * 0.3 + (f32[i] - 0.5) * 0.14 - jt[i] * 0.4 - cr[i] * 0.3 + ((((x / 256) | 0) * 3 + ((y / 256) | 0) * 5) % 4 - 1.5) * 0.03), n: 1.7 });
  }
  L.push({ h: each((i) => f4[i] * 0.8 + f32[i] * 0.05), a: each((i) => 0.88 + (f4[i] - 0.5) * 0.14 + (f32[i] - 0.5) * 0.06), n: 1.7 }); // 6 snow
  { // 7 mud: ploughed ruts
    const rut = each((i, x, y) => Math.sin((x / S) * Math.PI * 2 * 9 + (f3[i] - 0.5) * 3) * 0.5 + 0.5);
    L.push({ h: each((i) => rut[i] * 0.45 + f8[i] * 0.45 + f32[i] * 0.15), a: each((i) => 0.45 + rut[i] * 0.25 + (f8[i] - 0.5) * 0.4), n: 3.4 });
  }
  return L;
}

export function groundArray() {
  const L = layers(), data = new Uint8Array(S * S * 4 * L.length);
  L.forEach((l, k) => {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x, h = l.h, xa = h[y * S + ((x + 1) % S)], xb = h[y * S + ((x - 1 + S) % S)], ya = h[((y + 1) % S) * S + x], yb = h[((y - 1 + S) % S) * S + x];
      let nx = (xb - xa) * l.n * 2, ny = (yb - ya) * l.n * 2; const m = 1 / Math.hypot(nx, ny, 1); nx *= m; ny *= m;
      const o = (k * S * S + i) * 4;
      data[o] = (nx * 0.5 + 0.5) * 255; data[o + 1] = (ny * 0.5 + 0.5) * 255; data[o + 2] = cl(l.a[i]) * 255; data[o + 3] = cl(h[i]) * 255;
    }
  });
  const t = new THREE.DataArrayTexture(data, S, S, L.length);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

// R soft fbm, G fine grain, B streaks, A cell edges. Shared by every solid surface, smoke and decals.
export function noiseTexture() {
  const n = 256, f = fbm(n, 4, 6, 301), g = fbm(n, 32, 3, 317, 0.8), s = fbm(n, 6, 5, 331, 0.6, 6), w = (() => { const q = worley(n, 9, 45); return q.ed; })();
  const d = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) { d[i * 4] = f[i] * 255; d[i * 4 + 1] = g[i] * 255; d[i * 4 + 2] = s[i] * 255; d[i * 4 + 3] = cl(w[i] * 2.2) * 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
