// Isometric projection constants (2:1 pixel-art diamond tiles)
export const TILE_W = 64;
export const TILE_H = 32;
export const HALF_W = TILE_W / 2;
export const HALF_H = TILE_H / 2;

export function worldToIso(wx, wy, wz = 0) {
  return {
    x: (wx - wy) * HALF_W,
    y: (wx + wy) * HALF_H - wz * 16,
  };
}

export function isoToWorld(ix, iy) {
  const a = ix / HALF_W;
  const b = iy / HALF_H;
  return {
    x: (a + b) * 0.5,
    y: (b - a) * 0.5,
  };
}

export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function dist(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.hypot(dx, dy);
}

export function distSq(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return dx * dx + dy * dy;
}

export function normalize(x, y) {
  const len = Math.hypot(x, y);
  if (len < 1e-6) return { x: 0, y: 0, len: 0 };
  return { x: x / len, y: y / len, len };
}

export function angleBetween(x1, y1, x2, y2) {
  return Math.atan2(y2 - y1, x2 - x1);
}

export function angleDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Deterministic fast PRNG (Mulberry32)
export function createRNG(seed = 1337) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2D(x, y, seed = 42) {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Smooth 2D value noise for organic biomes
export function valueNoise2D(x, y, seed = 42) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const n00 = hash2D(xi, yi, seed);
  const n10 = hash2D(xi + 1, yi, seed);
  const n01 = hash2D(xi, yi + 1, seed);
  const n11 = hash2D(xi + 1, yi + 1, seed);
  return lerp(lerp(n00, n10, u), lerp(n01, n11, u), v);
}

export function fbm2D(x, y, seed = 42, octaves = 3) {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    value += amp * valueNoise2D(x * freq, y * freq, seed + i * 97);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return value / norm;
}

export function pick(arr, rng = Math.random) {
  return arr[Math.floor(rng() * arr.length)];
}

export function randInt(min, max, rng = Math.random) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

export function randRange(min, max, rng = Math.random) {
  return min + rng() * (max - min);
}

// Convert screen movement (e.g. WASD right=+x, down=+y) into isometric world movement vector
export function screenDirToWorldDir(sx, sy) {
  if (Math.abs(sx) < 1e-4 && Math.abs(sy) < 1e-4) return { x: 0, y: 0 };
  // iso x = (wx - wy) * HALF_W, iso y = (wx + wy) * HALF_H
  // so wx ~ sx + sy, wy ~ sy - sx
  const wx = sx + sy;
  const wy = sy - sx;
  const n = normalize(wx, wy);
  return { x: n.x, y: n.y };
}

export function uid(prefix = 'e') {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}
