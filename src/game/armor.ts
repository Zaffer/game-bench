import type { Battle } from './battle'
import type { Cover, Level } from './level'
import { difficulty } from './difficulty'
import { along, angle, clamp, copy, deltaAngle, distance } from './math'
import type { Point } from './math'
import type { Orders } from './orders'

export interface Salvo extends Point {
  time: number
  duration: number
  radius: number
}

/** Fire control for the tracked siege tank. The turret turns independently of
 * the hull. The last third of a burst is committed, giving flankers a window. */
export class Armor implements Orders {
  readonly tank: Cover
  readonly salvos: Salvo[] = []
  readonly task = 'Destroy tank'
  private origin: Point
  private routedAt: number
  private fireIn = 1.28
  private mortarIn = 2.43
  private phaseTime = 0
  private burst = 0
  phase = 0
  yaw = 0
  recoil = 0

  constructor(level: Level, patrol?: Point) {
    this.tank = level.cover.find((b) => b.kind === 'tank')!
    this.origin = patrol ?? copy(this.tank)
    this.routedAt = this.tank.z
  }

  get cleared() {
    return this.tank.hp <= 0
  }
  get status() {
    return Math.ceil((this.tank.hp * 100) / this.tank.maxHp) + '%'
  }
  get markers() {
    const t = this.tank
    return this.cleared ? [] : [{ x: t.x, z: t.z, id: '!', height: 6.13, progress: t.hp / t.maxHp }]
  }

  advance(b: Battle, dt: number) {
    const t = this.tank
    if (this.cleared) {
      this.salvos.length = 0
      return
    }
    if (!this.phase && distance(t, b.player) > 13.75 && t.hp === t.maxHp) return
    const phase = t.hp > t.maxHp * 0.67 ? 1 : t.hp > t.maxHp * 0.33 ? 2 : 3
    const profile = difficulty[b.mode]
    const training = b.mode === 'recruit' && !b.waves
    if (this.phase < phase) {
      this.phase = phase
      this.phaseTime = 0
      b.event('phase', t, 0, phase)
      if (phase > 1 && training) {
        // Damage to each section buys a short opportunity to reload,
        // collect a field kit or break contact with the new infantry.
        this.burst = 0
        this.fireIn = 2.4
        this.mortarIn = 3.75
        b.reinforce(phase === 2 ? ['rifle', 'rusher'] : ['rifle', 'rifle'])
        b.drop({ x: b.player.x < 0 ? -5 : 5, z: t.z }, 'medkit')
      } else if (phase === 2) b.reinforce(['rifle', 'rusher', 'rusher', 'rifle'])
      else if (phase === 3) b.reinforce(['sniper', 'heavy', 'rusher'])
    }
    this.phaseTime += dt
    // Reverse slowly at the ends of the open strip. Leave both flanks free.
    t.z += clamp(this.origin.z + Math.sin(b.elapsed * 0.58) * 4.5 - t.z, -dt * 2.28, dt * 2.28)
    if (Math.abs(t.z - this.routedAt) > 0.51) {
      b.refreshRoutes()
      this.routedAt = t.z
    }
    this.recoil = Math.max(0, this.recoil - dt)
    const error = deltaAngle(this.yaw, angle(t, b.player))
    const rate = this.burst ? (this.burst < 4 ? 0 : 0.32) : training ? 1.38 : 1.91
    this.yaw += clamp(error, -rate * dt, rate * dt)
    this.fireIn -= dt
    if (this.fireIn <= 0 && (this.burst || (Math.abs(error) < 0.18 && distance(t, b.player) < 18))) {
      if (!this.burst) this.burst = training ? 4 + this.phase : 5 + this.phase * 2
      const yaw = this.yaw + Math.sin(this.burst * 5 + this.phaseTime) * 0.153
      b.shoot(t, yaw, 12.43 * profile.projectile, 13, false, t)
      b.event('cannon', along(t, yaw, 2.83), yaw, 13)
      this.recoil = 0.103
      this.burst--
      this.fireIn = this.burst ? 0.112 : 1.45 * profile.reload
    }

    this.mortarIn -= dt
    if (this.mortarIn <= 0) {
      this.mortarIn = (4.13 - phase * 0.35) * profile.reload
      b.event('mortar', b.player)
      const heading = angle({ x: 0, z: 0 }, b.player.velocity)
      const count = training ? Math.min(phase, 2) : phase
      for (let i = 0; i < count; i++) {
        const center = along(b.player, heading, [0, 4.42, -4.42][i])
        this.salvos.push({ ...center, time: 0, duration: (training ? 2.07 : 1.63) + i * 0.175, radius: 2.663 })
      }
    }
    advanceSalvos(b, this.salvos, dt)
  }
}

export function advanceSalvos(b: Battle, salvos: Salvo[], dt: number) {
  for (let i = salvos.length - 1; i >= 0; i--) {
    const impact = salvos[i]
    impact.time += dt
    if (impact.time < impact.duration) continue
    b.event('blast', impact, 0, impact.radius)
    if (distance(impact, b.player) < impact.radius)
      b.hurt(34, angle(impact, b.player), impact, b.train ? 'artillery' : 'mortar')
    salvos.splice(i, 1)
  }
}
