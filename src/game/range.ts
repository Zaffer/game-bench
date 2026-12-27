import type { Battle } from './battle'
import type { Level, Cover } from './level'
import type { Orders } from './orders'
import { clamp } from './math'

export const lanes = [-6.6, -3.3, 0, 3.3, 6.6]
export const tracks = [-1.48, -4.97]
export const line = 1.28
// Near lane indexes 0..4, distant 5..9. Use the same sequences for every
// weapon. Moving targets start in phase with the clock, even after a retry.
const sets = [
  [0, 2, 4],
  [5, 1, 3, 9],
  [0, 6, 7, 4],
  [5, 1, 7, 3, 9],
]
export const plateCount = sets.flat().length

export function rangeSite(): Level {
  const cover: Cover[] = tracks.flatMap((z) =>
    lanes.map((x) => ({
      kind: 'plate',
      x,
      z,
      w: 1.29,
      d: 0.52,
      maxHp: 46,
      hp: 0,
      flash: 0,
    })),
  )
  return {
    id: 'range',
    name: 'Firing range',
    assignment: { kind: 'practice' },
    briefing:
      'Knock down all ' + plateCount + ' plates with your primary weapon. The clock starts on your first shot.',
    start: { x: 0, z: 4.6 },
    extract: { x: 0, z: -6 },
    width: 20,
    depth: 16,
    cover,
    guards: [],
  }
}

export class Practice implements Orders {
  readonly markers = []
  readonly targets: Map<Cover, { lift: number; velocity: number; lane: number }>
  time = 0
  down = 0
  private round = 0
  private wait = 0
  private since = 0

  constructor(private level: Level) {
    this.targets = new Map(level.cover.map((t, i) => [t, { lift: 0, velocity: 0, lane: i % lanes.length }]))
    this.raise()
    for (const [t, v] of this.targets) if (t.hp > 0) v.lift = 1
  }

  get status() {
    return this.down + ' / ' + plateCount
  }
  get finished() {
    return this.down === plateCount
  }
  get task() {
    return this.finished ? 'Range clear' : this.time ? 'Drop plates' : 'Fire to start'
  }
  get cleared() {
    return this.finished && this.wait <= 0
  }

  private raise() {
    for (const i of sets[this.round]) {
      const plate = this.level.cover[i]
      const v = this.targets.get(plate)!
      v.velocity = 0
      plate.x = lanes[v.lane]
      plate.hp = plate.maxHp
    }
    this.since = 0
  }

  advance(b: Battle, dt: number) {
    if (!b.shots) return
    if (this.down < plateCount) this.time += dt
    this.since += dt
    let active = 0
    for (const [t, v] of this.targets) {
      const raised = t.hp > 0
      v.lift = clamp(v.lift + (raised ? 6 : -5.7) * dt, 0, 1)
      if (!raised) continue
      active++
      const speed = [0, 1.66, 2.33, 2.83][this.round]
      const swing = speed * (v.lane % 2 ? -1 : 1)
      const x = lanes[v.lane] + Math.sin(this.since * swing) * 1.12
      v.velocity = (x - t.x) / dt
      t.x = x
    }
    if (this.wait > 0) {
      this.wait -= dt
      if (this.wait <= 0 && this.down < plateCount) {
        this.round++
        this.raise()
        b.event('loaded', b.player)
      }
    } else if (!active) {
      this.wait = this.down === plateCount ? 0.59 : 0.42
    }
  }
}
