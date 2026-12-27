export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const wrapAngle = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
export const angleTo = (a, b) => wrapAngle(b - a);
export const turnTo = (a, b, max) => a + clamp(wrapAngle(b - a), -max, max);
export const dampAngle = (a, b, k, dt) => a + wrapAngle(b - a) * (1 - Math.exp(-k * dt));
export const dist2 = (ax, az, bx, bz) => (ax - bx) ** 2 + (az - bz) ** 2;
export const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
export function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const rndS = (a = 1) => (Math.random() * 2 - 1) * a;
export const pick = (arr, r = Math.random) => arr[(r() * arr.length) | 0];
export function shuffle(a, r = Math.random) { for (let i = a.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
// Value noise, cheap and seedable; used for terrain heights and layout jitter.
export function makeNoise(seed = 1) {
  const p = new Float32Array(65536), r = mulberry(seed);
  for (let i = 0; i < p.length; i++) p[i] = r();
  const at = (x, y) => p[((x & 255) << 8) | (y & 255)];
  const n = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return lerp(lerp(at(xi, yi), at(xi + 1, yi), u), lerp(at(xi, yi + 1), at(xi + 1, yi + 1), u), v);
  };
  n.fbm = (x, y, o = 4) => { let s = 0, a = 0.5, t = 0; for (let i = 0; i < o; i++) { s += n(x, y) * a; t += a; a *= 0.5; x = x * 2.03 + 17.1; y = y * 2.01 + 9.7; } return s / t; };
  return n;
}
export const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const fmtNum = (n) => Math.round(n).toLocaleString('en-US');
