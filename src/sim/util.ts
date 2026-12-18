// Deterministic helpers shared by the simulation. No DOM.
export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const sstep = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(bx - ax, by - ay);
export const dist2 = (ax: number, ay: number, bx: number, by: number) => (bx - ax) * (bx - ax) + (by - ay) * (by - ay);
export function angDiff(a: number, b: number) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return d; }
export function approach(v: number, target: number, step: number) { return v < target ? Math.min(target, v + step) : Math.max(target, v - step); }
export function turnToward(a: number, b: number, maxStep: number) { const d = angDiff(a, b); return Math.abs(d) <= maxStep ? b : a + Math.sign(d) * maxStep; }

export class RNG {
  s: number;
  constructor(seed: number) { this.s = seed >>> 0 || 1; }
  next() { let t = (this.s += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
  int(a: number, b: number) { return Math.floor(this.range(a, b + 1)); }
  chance(p: number) { return this.next() < p; }
  pick<T>(arr: readonly T[]): T { return arr[Math.floor(this.next() * arr.length)]; }
  weighted<T>(items: readonly T[], w: (t: T) => number): T {
    let tot = 0; for (const it of items) tot += w(it);
    let r = this.next() * tot; for (const it of items) { r -= w(it); if (r <= 0) return it; }
    return items[items.length - 1];
  }
  shuffle<T>(arr: T[]) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }
}

export function hash2(x: number, y: number, seed = 0) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export function vnoise(x: number, y: number, seed = 0) {
  const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hash2(xi, yi, seed), b = hash2(xi + 1, yi, seed), c = hash2(xi, yi + 1, seed), d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
export function fbm(x: number, y: number, seed = 0) { return 0.55 * vnoise(x, y, seed) + 0.3 * vnoise(x * 2.03 + 5.2, y * 2.03 + 1.3, seed + 1) + 0.15 * vnoise(x * 4.1 + 9.7, y * 4.1 + 3.1, seed + 2); }

/** distance from point to segment */
export function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay; const l2 = dx * dx + dy * dy;
  const t = l2 > 0 ? clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
}
export function polyDist(px: number, py: number, pts: number[][]) {
  let d = 1e9; for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, segDist(px, py, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])); return d;
}

/** screen-space direction (sx right, sy down) → world direction (unit) */
export function screenToWorldDir(sx: number, sy: number): [number, number] {
  const wx = sx / 2 + sy, wy = sy - sx / 2; const l = Math.hypot(wx, wy) || 1; return [wx / l, wy / l];
}
export const U = 16, ZH = 20;
export function projX(x: number, y: number) { return (x - y) * U; }
export function projY(x: number, y: number, z: number) { return (x + y) * (U / 2) - z * ZH; }
export function unproject(px: number, py: number): [number, number] { return [(px / U + py / (U / 2)) / 2, (py / (U / 2) - px / U) / 2]; }
