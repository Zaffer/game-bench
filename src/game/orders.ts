import { Train } from './train'
import { Practice } from './range'
import { Patrol } from './patrol'
import { Waves } from './waves'
import { Armor } from './armor'
import type { Battle } from './battle'
import type { Cover, Level, Role } from './level'
import type { Difficulty } from './difficulty'
import { clamp, distance } from './math'
import type { Point } from './math'

export type Assignment =
  | { kind: 'practice' }
  | { kind: 'train' }
  | { kind: 'rescue'; sites: Point[] }
  | { kind: 'waves' }
  | { kind: 'raid' }
  | { kind: 'armor' }
  | { kind: 'capture'; stations: Point[] }
  | { kind: 'escort'; destination: number }

export interface Waypoint extends Point {
  id: string
  height: number
  progress: number
  radius?: number
}

export interface Orders {
  readonly cleared: boolean
  readonly task: string
  readonly status: string
  readonly markers: Waypoint[]
  advance(b: Battle, dt: number): void
}

class Sabotage implements Orders {
  readonly task = 'Destroy relays'
  private targets: Cover[]
  constructor(level: Level) {
    this.targets = level.cover.filter((b) => b.kind === 'relay')
  }
  get cleared() {
    return this.targets.every((r) => r.hp <= 0)
  }
  get status() {
    return this.targets.filter((b) => b.hp <= 0).length + ' / ' + this.targets.length
  }
  get markers() {
    return this.targets.flatMap((target, i) =>
      target.hp > 0
        ? [
            {
              x: target.x,
              z: target.z,
              id: String.fromCharCode(65 + i),
              height: 4.42,
              progress: target.hp / target.maxHp,
            },
          ]
        : [],
    )
  }
  advance() {
    /* Destruction is resolved by the combat simulation. */
  }
}

export const CAPTURE_TIME = 8
export const CAPTURE_RADIUS = 3.63

const counterattacks: Record<Difficulty, { delay: number; interval: number; roles: Role[] }> = {
  recruit: { delay: 2.34, interval: 4.15, roles: ['rifle', 'rusher'] },
  regular: { delay: 1.61, interval: 3.52, roles: ['rifle', 'rifle', 'rusher'] },
  veteran: { delay: 0, interval: 3.08, roles: ['rifle', 'rifle', 'rusher', 'rusher'] },
}

class Capture implements Orders {
  private points: (Waypoint & { counterattack?: number })[]
  private transmitting?: Waypoint
  constructor(stations: Point[]) {
    this.points = stations.map(({ x, z }, i) => ({
      x,
      z,
      id: String.fromCharCode(65 + i),
      height: 0.5,
      radius: CAPTURE_RADIUS,
      progress: 0,
    }))
  }
  get cleared() {
    return this.points.every((p) => p.progress >= 1)
  }
  get task() {
    return this.transmitting ? 'Hold the uplink' : 'Secure uplinks'
  }
  get status() {
    return this.transmitting
      ? Math.floor(this.transmitting.progress * 100) + '%'
      : this.points.filter((p) => p.progress === 1).length + ' / ' + this.points.length
  }
  get markers() {
    return this.points.filter((p) => p.progress < 1)
  }

  advance(b: Battle, dt: number) {
    const current = this.points.find((p) => p.progress < 1 && distance(p, b.player) < CAPTURE_RADIUS)
    if (current && current !== this.transmitting) b.event('online', current)
    this.transmitting = current
    if (!current) return
    current.progress = clamp(current.progress + dt / CAPTURE_TIME, 0, 1)
    // Let a new operator learn the ring before the first counterattack.
    // Leaving pauses the same timer, so re-entering can't skip the wave.
    const attack = counterattacks[b.mode]
    current.counterattack ??= attack.delay
    current.counterattack -= dt
    if (current.counterattack <= 0) {
      current.counterattack = attack.interval
      b.reinforce(attack.roles)
    }
    if (current.progress === 1) {
      b.event('captured', current, 0, b.award(1250))
      this.transmitting = undefined
      b.drop(current, 'medkit')
      b.drop({ x: current.x + 1.4, z: current.z }, 'frag')
    }
  }
}

export const CONVOY_RANGE = 5.49
export const CONVOY_SPEED = 1.96

export class Escort implements Orders {
  readonly truck: Cover
  readonly gates: Cover[]
  private start: number
  private wave = 3.9
  private routedAt: number
  private blocked?: Cover
  moving = false
  travel = 0

  constructor(
    level: Level,
    private destination: number,
  ) {
    this.truck = level.cover.find((b) => b.kind === 'carrier')!
    this.gates = level.cover.filter((b) => b.kind === 'gate')
    this.start = this.routedAt = this.truck.z
  }

  get cleared() {
    return this.truck.z <= this.destination
  }
  get task() {
    if (this.blocked) return 'Destroy barricade'
    return this.moving ? 'Escort truck' : 'Rejoin truck'
  }

  get status() {
    return Math.floor(this.travel * 100) + '%'
  }
  get markers() {
    if (this.cleared) return []
    const truck = this.truck
    const zone: Waypoint = {
      x: truck.x,
      z: truck.z,
      id: 'T',
      height: 4.26,
      radius: CONVOY_RANGE,
      progress: this.travel,
    }
    const gate = this.blocked
    if (!gate) return [zone]
    return [zone, { x: gate.x, z: gate.z, id: '!', height: 2.77, progress: gate.hp / gate.maxHp }]
  }

  advance(b: Battle, dt: number) {
    const truck = this.truck
    const gate = this.gates.find((g) => g.hp > 0 && truck.z > g.z && truck.z - g.z < 5.84)
    if (gate && gate !== this.blocked) b.event('roadblock', gate)
    this.blocked = gate
    this.moving = !this.blocked && distance(truck, b.player) < CONVOY_RANGE
    if (this.moving) {
      truck.z = Math.max(truck.z - CONVOY_SPEED * dt, this.destination)
      this.travel = (this.start - truck.z) / (this.start - this.destination)
      if (this.routedAt - truck.z > 0.47 || this.cleared) {
        b.refreshRoutes()
        this.routedAt = truck.z
      }
      if (this.cleared) {
        this.moving = false
        b.award(2000)
      }
    }
    this.wave -= dt
    if (this.wave <= 0) {
      this.wave = 4.675
      b.reinforce(['rusher', 'rifle', 'rifle', 'rusher'])
    }
  }
}

export function assign(level: Level, seed: number, mode: Difficulty): Orders {
  switch (level.assignment.kind) {
    case 'practice':
      return new Practice(level)
    case 'train':
      return new Train(level, mode)
    case 'rescue':
      return new Patrol(level.assignment.sites)
    case 'waves':
      return new Waves(level, seed)
    case 'armor':
      return new Armor(level)
    case 'escort':
      return new Escort(level, level.assignment.destination)
    case 'raid':
      return new Sabotage(level)
    case 'capture':
      return new Capture(level.assignment.stations)
  }
}
