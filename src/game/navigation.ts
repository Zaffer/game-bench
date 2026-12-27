import { clamp, distance, hitBox } from './math'
import type { Point } from './math'
import type { Level } from './level'

// Cardinal cells first for equal-cost alternatives. A diagonal step requires
// both adjacent cells to be clear, so routes cannot cut through a wall corner.
const directions = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
  [1, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
] as const
const size = 0.575
const padding = 0.64

/**
 * One reverse breadth-first search serves an entire squad. Geometry is static
 * between destruction events. Updating the field needs no per-cell allocation.
 */
export class Navigation {
  private columns: number
  private rows: number
  private origin: Point
  private cells: Point[]
  private open: Uint8Array
  private link: Int32Array
  private queue: Int32Array
  private goal = -1
  private dirty = true

  constructor(private level: Level) {
    const border = 0.72
    this.columns = Math.floor((level.width - border * 2) / size) + 1
    this.rows = Math.floor((level.depth - border * 2) / size) + 1
    const n = this.columns * this.rows
    this.open = new Uint8Array(n)
    this.link = new Int32Array(n)
    this.queue = new Int32Array(n)
    this.origin = { x: (-(this.columns - 1) * size) / 2, z: (-(this.rows - 1) * size) / 2 }
    this.cells = Array.from({ length: n }, (_, i) => ({
      x: this.origin.x + (i % this.columns) * size,
      z: this.origin.z + Math.floor(i / this.columns) * size,
    }))
  }

  invalidate() {
    this.dirty = true
  }

  /** The grid coordinates never change. A replay can share them while
   * keeping its own traversability, pursuit field and scratch queue. */
  fork(level: Level): Navigation {
    return Object.assign(Object.create(Navigation.prototype), this, {
      level,
      open: this.open.slice(),
      link: this.link.slice(),
      queue: new Int32Array(this.queue.length),
    })
  }

  private rasterize() {
    this.open.fill(1)
    const { columns, rows, origin } = this
    for (const b of this.level.cover) {
      if (b.hp <= 0) continue
      const left = Math.max(0, Math.ceil((b.x - b.w / 2 - padding - origin.x) / size))
      const top = Math.max(0, Math.ceil((b.z - b.d / 2 - padding - origin.z) / size))
      const right = Math.min(columns - 1, Math.floor((b.x + b.w / 2 + padding - origin.x) / size))
      const bottom = Math.min(rows - 1, Math.floor((b.z + b.d / 2 + padding - origin.z) / size))
      for (let row = top; row <= bottom; row++) {
        this.open.fill(0, row * columns + left, row * columns + right + 1)
      }
    }
    this.dirty = false
    this.goal = -1
  }

  private nearest(p: Point, ring = 3, reachable = false) {
    const { columns, rows, origin } = this
    const x = clamp(Math.round((p.x - origin.x) / size), 0, columns - 1)
    const z = clamp(Math.round((p.z - origin.z) / size), 0, rows - 1)
    const index = z * columns + x
    if (this.open[index] && (!reachable || this.link[index] >= 0)) return index
    let nearest = -1,
      d = Infinity
    for (let j = Math.max(z - ring, 0); j <= Math.min(z + ring, rows - 1); j++) {
      for (let i = Math.max(x - ring, 0); i <= Math.min(x + ring, columns - 1); i++) {
        const candidate = j * columns + i
        if (!this.open[candidate] || (reachable && this.link[candidate] < 0)) continue
        const dist = distance(p, this.cells[candidate])
        if (dist < d) {
          nearest = candidate
          d = dist
        }
      }
    }
    return nearest
  }

  /** Trace the existing field backwards, from the operator to their mark.
   * Snap marks inside buildings to reachable ground. Skip intermediate
   * corners only if the operator can walk the entire segment. */
  trail(from: Point, mark: Point) {
    if (this.goal < 0) return []
    let index = this.nearest(mark, 9, true)
    if (index < 0) return []
    const cells: Point[] = []
    while (index !== this.goal) {
      cells.push(this.cells[index])
      index = this.link[index]
    }
    const path: Point[] = []
    let start = from
    for (let i = cells.length - 1; i >= 0; ) {
      let next = i
      for (let j = i - 1; j >= 0; j--) {
        const dx = cells[j].x - start.x,
          dz = cells[j].z - start.z
        if (this.level.cover.some((b) => b.hp > 0 && hitBox(start, dx, dz, b, 0.449) <= 1)) break
        next = j
      }
      start = cells[next]
      path.push(start)
      i = next - 1
    }
    return path
  }

  update(goal: Point) {
    if (this.dirty) this.rasterize()
    const index = this.nearest(goal, 6)
    if (index === this.goal) return
    this.goal = index
    const { link, queue, open, columns, rows } = this
    link.fill(-1)
    if (index < 0) return
    link[index] = index
    queue[0] = index
    let head = 0,
      tail = 1
    while (head < tail) {
      const cell = queue[head++]
      const x = cell % columns,
        z = Math.floor(cell / columns)
      for (const [dx, dz] of directions) {
        if (x + dx < 0 || x + dx >= columns || z + dz < 0 || z + dz >= rows) continue
        const next = cell + dz * columns + dx
        if (!open[next] || link[next] !== -1) continue
        if (dx && dz && (!open[cell + dx] || !open[cell + dz * columns])) continue
        link[next] = cell
        queue[tail++] = next
      }
    }
  }

  /** Look ahead down the route to remove grid stepping on clear ground. */
  steer(from: Point, radius: number, fallback: Point) {
    const current = this.nearest(from)
    if (current < 0 || this.goal < 0 || this.link[current] < 0 || current === this.goal) return fallback
    let next = this.link[current]
    for (let i = 0; i < 6 && next !== this.goal; i++) {
      const check = this.cells[this.link[next]]
      const dx = check.x - from.x,
        dz = check.z - from.z
      if (this.level.cover.some((b) => b.hp > 0 && hitBox(from, dx, dz, b, radius) <= 1)) break
      next = this.link[next]
    }
    return this.cells[next]
  }
}
