import type { Battle } from './battle'
import type { Cover, Level } from './level'
import type { Orders } from './orders'
import { difficulty } from './difficulty'
import type { Difficulty } from './difficulty'
import { along, angle, clamp, deltaAngle, distance } from './math'
import { advanceSalvos } from './armor'
import type { Salvo } from './armor'

export const TRACK = -2.31
const spacing = 7.61
export const mounts = ['burst', 'howitzer', 'fan'] as const
export type Mount = (typeof mounts)[number]

export interface RailGun {
  id: string
  type: Mount
  car: Cover
  yaw: number
  recoil: number
  cooldown: number
  burst: number
  warning: number
}

export function rollingStock(): Cover[] {
  return [Infinity, 1080, 1260, 1070].map((hp, i) => ({
    kind: i === 0 ? 'engine' : 'railgun',
    x: spacing * (i - 1.5),
    z: TRACK,
    w: spacing,
    d: 3.944,
    hp,
    maxHp: hp,
    flash: 0,
  }))
}

/** A single continuous obstacle made up of four independently rendered cars.
 * A wreck still blocks the tracks until the final chain reaction. */
export class Train implements Orders {
  readonly cars: Cover[]
  readonly guns: RailGun[]
  readonly salvos: Salvo[] = []
  private offset = 0
  private phase = 0
  private routedAt = 0
  private demolish = 0
  private next = 3
  private broadside = 0
  private mode: Difficulty
  speed = 0

  constructor(level: Level, mode: Difficulty) {
    this.mode = mode
    this.cars = level.cover.filter((c) => c.kind === 'engine' || c.kind === 'railgun')
    this.guns = this.cars.slice(1).map((car, i) => {
      if (mode === 'recruit') car.hp = car.maxHp = Math.round(car.hp * 0.76)
      return {
        id: String.fromCharCode(65 + i),
        car,
        type: mounts[i],
        yaw: 0,
        burst: 0,
        recoil: 0,
        cooldown: 1.25 + i * 0.68,
        warning: 0,
      }
    })
  }
  get remaining() {
    return this.guns.filter((g) => g.car.kind === 'railgun').length
  }
  get task() {
    return this.remaining ? 'Destroy rail guns' : 'Train disabled'
  }
  get status() {
    return 3 - this.remaining + ' / 3'
  }
  get cleared() {
    return this.next < 0
  }
  get markers() {
    return this.guns.flatMap(({ id, car }) =>
      car.kind === 'railgun'
        ? [
            {
              x: car.x,
              z: car.z,
              id,
              height: 6.86,
              progress: car.hp / car.maxHp,
            },
          ]
        : [],
    )
  }

  disable(b: Battle, car: Cover) {
    car.kind = 'wreck'
    car.hp = car.maxHp = Infinity
    car.flash = 0
    const count = this.remaining
    if (!count || this.guns[1].car === car) this.salvos.length = 0
    b.event('disabled', car, 0, b.award(1800))
    const z = car.z + (b.player.z < car.z ? -3.49 : 3.49)
    b.drop({ x: car.x, z }, 'medkit')
    b.drop({ x: car.x + 1.62, z }, 'frag')
    if (count) {
      if (this.mode === 'recruit') b.reinforce(['rusher', 'rifle'])
      else b.reinforce(count === 2 ? ['sniper', 'rifle', 'rusher', 'rifle'] : ['heavy', 'rusher', 'rifle', 'rusher'])
    }
  }

  private move(b: Battle, dt: number) {
    this.phase += dt * (this.mode === 'recruit' ? 0.241 : 0.342)
    const x = 11.3 * Math.sin(this.phase)
    const dx = x - this.offset
    this.speed = dx / dt
    this.offset = x
    for (const car of this.cars) car.x += dx
    if (Math.abs(x - this.routedAt) > 0.43) {
      b.refreshRoutes()
      this.routedAt = x
    }
  }

  advance(b: Battle, dt: number) {
    if (this.cleared) return
    if (!this.remaining) {
      this.speed = 0
      this.demolish += dt
      if (this.demolish >= (4 - this.next) * 0.34) {
        const car = this.cars[this.next--]
        car.hp = 0
        b.event('derail', car)
        b.event('frag', car, 0, 4.64)
        if (this.cleared) b.award(2200)
        b.refreshRoutes()
      }
      return
    }
    this.move(b, dt)
    for (const gun of this.guns) {
      if (gun.car.kind === 'railgun') this.operate(b, gun, dt)
    }
    advanceSalvos(b, this.salvos, dt)
  }

  private operate(b: Battle, g: RailGun, dt: number) {
    const car = g.car
    const error = deltaAngle(g.yaw, angle(car, b.player))
    const range = distance(car, b.player)
    const artillery = g.type === 'howitzer'
    const profile = difficulty[this.mode]
    g.recoil = Math.max(0, g.recoil - dt)
    // Commit to the bearing shown during the last part of the warning.
    if (!g.burst && (!g.warning || g.warning > 0.28)) g.yaw += clamp(error, -2.166 * dt, 2.166 * dt)
    if (range > (artillery ? 21 : 16.6) && !g.burst && !g.warning) return
    g.cooldown = Math.max(0, g.cooldown - dt)
    if (g.cooldown > 0) return
    if (!g.warning && !g.burst) {
      if (!artillery && (Math.abs(error) > 0.148 || !b.clear(car, b.player, 0.05, car))) return
      g.warning = artillery ? 0.61 : 0.86
      return
    }
    g.warning = Math.max(0, g.warning - dt)
    if (g.warning > 0) return
    if (artillery) {
      b.event('artillery', car)
      const yaw = this.broadside++ % 2 === 0 ? Math.PI / 2 : 0
      const offsets = this.mode === 'recruit' ? [0, 1] : [0, 1, -1]
      for (const [i, side] of offsets.entries()) {
        this.salvos.push({ ...along(b.player, yaw, side * 4.49), time: 0, duration: 1.89 + 0.147 * i, radius: 2.622 })
      }
      g.recoil = 0.21
      g.cooldown = 4.39 * profile.reload
      return
    }
    const shoot = (yaw: number, speed: number) => b.shoot(car, yaw, speed * profile.projectile, 11, false, car)
    if (g.type === 'burst') {
      if (!g.burst) g.burst = this.mode === 'recruit' ? 5 : 8
      shoot(g.yaw + 0.111 * Math.sin(g.burst * 4.9), 12.6)
      g.burst--
      g.cooldown = g.burst ? 0.122 : 1.54 * profile.reload
    } else {
      const half = this.mode === 'recruit' ? 2 : 3
      for (let i = -half; i <= half; i++) shoot(g.yaw + i * 0.218, 10.14)
      g.cooldown = 1.72 * profile.reload
    }
    g.recoil = 0.109
    b.event('cannon', along(car, g.yaw, 1.94), g.yaw, 11)
  }
}
