export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const damp = (a: number, b: number, k: number, dt: number) => lerp(b, a, Math.exp(-k * dt));
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const wrapA = (a: number) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
export const angDiff = (from: number, to: number) => wrapA(to - from);
export const turnTo = (a: number, b: number, max: number) => { const d = angDiff(a, b); return a + clamp(d, -max, max); };
export const dampA = (a: number, b: number, k: number, dt: number) => a + angDiff(a, b) * (1 - Math.exp(-k * dt));
export const hyp = (x: number, y: number) => Math.sqrt(x * x + y * y);
export const d2 = (ax: number, ay: number, bx: number, by: number) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
export class Rng {
  s: number;
  constructor(seed = 1) { this.s = (seed >>> 0) || 1; }
  f() { let t = (this.s += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  r(a: number, b: number) { return a + (b - a) * this.f(); }
  i(a: number, b: number) { return Math.floor(this.r(a, b + 1)); }
  pick<T>(a: readonly T[]): T { return a[Math.floor(this.f() * a.length)]!; }
  chance(p: number) { return this.f() < p; }
  shuffle<T>(a: T[]) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.f() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; } return a; }
}
export const rnd = (a = 1, b?: number) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)]!;
/** distance from point to segment, returns t too */
export function segPoint(ax: number, ay: number, bx: number, by: number, px: number, py: number) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1e-9;
  const t = clamp(((px - ax) * dx + (py - ay) * dy) / l2);
  const cx = ax + dx * t, cy = ay + dy * t;
  return { d: hyp(px - cx, py - cy), t, x: cx, y: cy };
}
/** time of intercept for a projectile of speed s; returns lead point */
export function lead(sx: number, sy: number, tx: number, ty: number, tvx: number, tvy: number, s: number) {
  const dx = tx - sx, dy = ty - sy; const a = tvx * tvx + tvy * tvy - s * s, b = 2 * (dx * tvx + dy * tvy), c = dx * dx + dy * dy;
  let t = 0; const disc = b * b - 4 * a * c;
  if (disc > 0 && Math.abs(a) > 1e-6) { const q = Math.sqrt(disc); const t1 = (-b - q) / (2 * a), t2 = (-b + q) / (2 * a); t = Math.min(t1 > 0 ? t1 : 1e9, t2 > 0 ? t2 : 1e9); if (t > 3) t = hyp(dx, dy) / s; }
  return { x: tx + tvx * t, y: ty + tvy * t, t };
}
// ---- value noise shared with the shader (same hash) so gameplay dust == visible dust
const fr = (x: number) => x - Math.floor(x);
const h2 = (x: number, y: number) => { let a = fr(x * 0.1031), b = fr(y * 0.1031), c = fr(x * 0.1031); const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return fr((a + b) * c); };
export function vnoise(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  return lerp(lerp(h2(ix, iy), h2(ix + 1, iy), fx), lerp(h2(ix, iy + 1), h2(ix + 1, iy + 1), fx), fy);
}
export const fbm = (x: number, y: number) => vnoise(x, y) * 0.5 + vnoise(x * 2.03 + 17, y * 2.03 + 17) * 0.27 + vnoise(x * 4.1 + 41, y * 4.1 + 41) * 0.15 + vnoise(x * 8.3 + 5, y * 8.3 + 5) * 0.08;
/** natural dust density at a world point; env.dust = [scale, coverage, gain] */
export const dustAt = (x: number, y: number, seed: number, scale: number, cover: number, gain: number) => {
  const n = fbm(x * scale + seed, y * scale - seed); return smooth(cover, cover + 0.28, n) * gain;
};
