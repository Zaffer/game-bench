// Shared math, RNG and noise helpers.
export const ID = 'lanternfall';
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
export const dist = (ax, ay, bx, by) => Math.sqrt(dist2(ax, ay, bx, by));
export const len = (x, y) => Math.sqrt(x * x + y * y);
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const smooth = (t) => t * t * (3 - 2 * t);
export const approach = (v, t, d) => (v < t ? Math.min(v + d, t) : Math.max(v - d, t));

// Mulberry32 seeded PRNG
export function rng(seed) {
  let s = seed >>> 0;
  const f = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (a, b) => a + f() * (b - a);
  f.int = (a, b) => Math.floor(a + f() * (b - a + 1));
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.chance = (p) => f() < p;
  return f;
}
export const R = rng((Date.now() ^ 0x5eed) >>> 0); // non-deterministic gameplay rng

export function hash2(x, y, s = 0) {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Value noise with smooth interpolation + fbm
export function vnoise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = smooth(xf), v = smooth(yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
export function fbm(x, y, s = 0, oct = 4) {
  let amp = 0.5, f = 1, sum = 0, norm = 0;
  for (let i = 0; i < oct; i++) { sum += vnoise(x * f, y * f, s + i * 17) * amp; norm += amp; amp *= 0.5; f *= 2; }
  return sum / norm;
}

export function weighted(r, items, wkey = 'w') {
  let tot = 0; for (const it of items) tot += it[wkey];
  let x = r() * tot;
  for (const it of items) { x -= it[wkey]; if (x <= 0) return it; }
  return items[items.length - 1];
}

export function fmt(n) {
  n = Math.round(n);
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e4) return (n / 1e3).toFixed(1) + 'k';
  return '' + n;
}
export const pct = (v) => Math.round(v * 100) + '%';
export function uid() { return Math.random().toString(36).slice(2, 9); }
export function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

// Isometric projection: tile (x,y) -> screen px (relative)
export const TW = 32, TH = 16;
export const isoX = (x, y) => (x - y) * (TW / 2);
export const isoY = (x, y) => (x + y) * (TH / 2);
// screen delta -> world delta
export function screenToWorld(sx, sy) {
  const a = sx / (TW / 2), b = sy / (TH / 2);
  return [(a + b) / 2, (b - a) / 2];
}
// unit screen direction (stick/keys) -> world direction normalized
export function screenDirToWorld(dx, dy) {
  const wx = dx * 0.5 + dy, wy = dy - dx * 0.5; // dx/16 + dy/8 scaled by 16
  const l = Math.hypot(wx, wy);
  if (l < 1e-6) return [0, 0];
  const m = Math.min(1, Math.hypot(dx, dy));
  return [wx / l * m, wy / l * m];
}
