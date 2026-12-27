/** World coordinates are metres in the horizontal x/z plane, with north at -z. */
export interface Point {
  x: number
  z: number
}
export interface Rect extends Point {
  w: number
  d: number
}
export const TAU = Math.PI * 2
export const clamp = (value: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, value))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const damp = (a: number, b: number, rate: number, dt: number) => lerp(a, b, 1 - Math.exp(-rate * dt))
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const angle = (a: Point, b: Point) => Math.atan2(b.x - a.x, b.z - a.z)
export const deltaAngle = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
export const along = (p: Point, yaw: number, r: number): Point => ({
  x: p.x + Math.sin(yaw) * r,
  z: p.z + Math.cos(yaw) * r,
})
export const copy = (p: Point) => ({ x: p.x, z: p.z })

export class Random {
  constructor(private seed: number) {}
  next() {
    let s = (this.seed = (this.seed + 0x6d2b79f5) | 0)
    s = Math.imul(s ^ (s >>> 15), 1 | s)
    s ^= s + Math.imul(s ^ (s >>> 7), 61 | s)
    return ((s ^ (s >>> 14)) >>> 0) / 4294967296
  }
  range(a: number, b: number) {
    return lerp(a, b, this.next())
  }
  pick<T>(values: readonly T[]) {
    return values[Math.floor(this.next() * values.length)]
  }
}

/** First fraction along segment p -> p+(dx,dz), or Infinity on a miss. */
export function hitBox(p: Point, dx: number, dz: number, b: Rect, pad = 0) {
  const x = b.x - p.x,
    z = b.z - p.z,
    w = b.w / 2 + pad,
    d = b.d / 2 + pad
  if ((!dx && Math.abs(x) > w) || (!dz && Math.abs(z) > d)) return Infinity
  const tx = dx ? (x - Math.sign(dx) * w) / dx : -Infinity
  const tz = dz ? (z - Math.sign(dz) * d) / dz : -Infinity
  const endX = dx ? (x + Math.sign(dx) * w) / dx : Infinity
  const endZ = dz ? (z + Math.sign(dz) * d) / dz : Infinity
  const start = Math.max(0, tx, tz)
  return start <= Math.min(1, endX, endZ) ? start : Infinity
}

export function hitCircle(p: Point, dx: number, dz: number, centre: Point, r: number) {
  const x = centre.x - p.x,
    z = centre.z - p.z
  const c = x * x + z * z - r * r
  if (c <= 0) return 0
  const a = dx * dx + dz * dz
  const b = dx * x + dz * z
  const disc = b * b - a * c
  if (b <= 0 || disc < 0) return Infinity
  const time = (b - Math.sqrt(disc)) / a
  return time <= 1 ? time : Infinity
}

export function pushOutside(p: Point, radius: number, b: Rect) {
  const w = b.w / 2,
    d = b.d / 2
  const x = p.x - b.x,
    z = p.z - b.z
  if (Math.abs(x) >= w + radius || Math.abs(z) >= d + radius) return
  const dx = x - clamp(x, -w, w),
    dz = z - clamp(z, -d, d)
  const dist = Math.hypot(dx, dz)
  if (dist >= radius) return
  if (dist > 0) {
    p.x += dx * (radius / dist - 1)
    p.z += dz * (radius / dist - 1)
  } else if (w - Math.abs(x) < d - Math.abs(z)) {
    p.x = b.x + (x < 0 ? -1 : 1) * (w + radius)
  } else {
    p.z = b.z + (z < 0 ? -1 : 1) * (d + radius)
  }
}
