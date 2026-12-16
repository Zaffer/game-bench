import { TILE_H, TILE_W } from '../config';

export interface Vec2 {
  x: number;
  y: number;
}

// Convert continuous world tile coordinates (wx, wy) -> isometric screen pixel coordinates
export function worldToIso(wx: number, wy: number): Vec2 {
  return {
    x: (wx - wy) * (TILE_W * 0.5),
    y: (wx + wy) * (TILE_H * 0.5),
  };
}

// Convert isometric screen pixel coordinates -> world tile coordinates
export function isoToWorld(sx: number, sy: number): Vec2 {
  const halfW = TILE_W * 0.5;
  const halfH = TILE_H * 0.5;
  return {
    x: (sx / halfW + sy / halfH) * 0.5,
    y: (sy / halfH - sx / halfW) * 0.5,
  };
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function distSq(ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
}

export function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

export function normalize(x: number, y: number): Vec2 {
  const l = Math.hypot(x, y);
  if (l < 1e-6) return { x: 0, y: 0 };
  return { x: x / l, y: y / l };
}

export function angleDiff(a: number, b: number): number {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Convert screen-space directional input (dx right, dy down) into world-space isometric movement vector
export function screenDirToWorldDir(sdx: number, sdy: number): Vec2 {
  // iso x = (wx - wy)*16, iso y = (wx + wy)*8
  // So screen right (+1, 0) => wx +1, wy -1; screen down (0, +1) => wx +1, wy +1
  const wx = sdx + sdy;
  const wy = sdy - sdx;
  return normalize(wx, wy);
}

export function worldDirToFacing4(wx: number, wy: number): 'se' | 'sw' | 'ne' | 'nw' {
  // Convert to iso screen delta
  const sx = wx - wy;
  const sy = wx + wy;
  if (sy >= 0) return sx >= 0 ? 'se' : 'sw';
  return sx >= 0 ? 'ne' : 'nw';
}

export class SeededRNG {
  private s: number;
  constructor(seed: number) {
    this.s = seed >>> 0 || 1;
  }
  next(): number {
    let t = (this.s += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }
  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }
  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
}
