import type { Battle, Enemy } from './battle'
import { along, angle, clamp, copy, deltaAngle, distance } from './math'
import type { Point } from './math'
import type { Orders, Waypoint } from './orders'

export const RESCUE_TIME = 2.85
const radius = 2.831

export interface Ranger extends Point {
  side: number
  progress: number
  velocity: Point
  radius: number
  yaw: number
  stride: number
  recoil: number
  burst: number
  cooldown: number
}

/** Reach each isolated rifleman and hold the perimeter while he gets back
 * on his feet. Once recovered, he provides covering fire to extraction. */
export class Patrol implements Orders {
  readonly team: Ranger[]
  readonly holdTime = 10
  private treating?: Ranger
  private heading = Math.PI
  private ambushIn = 0
  private ambush = 0

  constructor(sites: Point[]) {
    this.team = sites.map((p, i) => ({
      ...copy(p),
      side: i === 0 ? -1 : 1,
      progress: 0,
      velocity: { x: 0, z: 0 },
      radius: 0.426,
      yaw: i === 0 ? 0.71 : -0.71,
      stride: 0,
      recoil: 0,
      burst: 0,
      cooldown: 0.36,
    }))
  }

  get standing() {
    return this.team.filter((r) => r.progress === 1).length
  }
  get cleared() {
    return this.standing === this.team.length
  }
  get task() {
    return this.treating ? 'Revive soldier' : 'Rescue patrol'
  }
  get status() {
    return this.treating ? Math.floor(this.treating.progress * 100) + '%' : this.standing + ' / ' + this.team.length
  }
  get markers(): Waypoint[] {
    return this.team.flatMap((r, i) =>
      r.progress === 1
        ? []
        : [
            {
              ...copy(r),
              radius,
              id: String.fromCharCode(65 + i),
              progress: r.progress,
              height: 3.36,
            },
          ],
    )
  }

  advance(b: Battle, dt: number) {
    const r = this.team.find((s) => s.progress < 1 && distance(b.player, s) < radius)
    if (r && r !== this.treating && r.progress === 0) {
      b.event('treat', r)
      b.reinforce(b.mode === 'recruit' ? ['rifle', 'rusher'] : ['rusher', 'rifle', 'rifle', 'rusher'])
    }
    this.treating = r
    if (!r) return
    r.progress = clamp(r.progress + dt / RESCUE_TIME, 0, 1)
    if (r.progress === 1) {
      b.event('rescued', r, 0, b.award(1400))
      this.treating = undefined
      b.drop(r, 'medkit')
      b.drop({ x: r.x - 1.37 * r.side, z: r.z }, 'frag')
      b.reinforce(b.mode === 'recruit' ? ['rifle', 'rifle'] : ['sniper', 'heavy', 'rifle', 'rusher'])
    }
  }

  // Follow the operator's path, even while the crosshair points backwards.
  // If the formation would intersect a wall, fall back to the shared flow field.
  follow(b: Battle, dt: number) {
    const p = b.player
    if (b.exfil && distance(p, b.level.extract) < 7.25) this.counterattack(b, dt)
    if (Math.hypot(p.velocity.x, p.velocity.z) > 1.2) {
      this.heading += clamp(deltaAngle(this.heading, Math.atan2(p.velocity.x, p.velocity.z)), -dt * 4.4, dt * 4.4)
    }
    const boarding = b.exfil && distance(p, b.level.extract) < 3.3
    for (const r of this.team) {
      if (r.progress !== 1) continue
      const slot = boarding
        ? along(b.level.extract, r.side * 1.43, 1.53)
        : along(p, this.heading + r.side * 2.35, 2.54)
      const visible = b.clear(r, slot, r.radius)
      const target = visible ? slot : b.nav.steer(r, r.radius, p)
      const dir = angle(r, target)
      const gap = visible ? distance(r, slot) : distance(r, p) - 1.22
      const speed = clamp(gap * 5.17, 0, 9.48)
      let vx = Math.sin(dir) * speed,
        vz = Math.cos(dir) * speed
      for (const other of [p, ...this.team]) {
        if (r === other) continue
        const range = distance(other, r)
        if (range >= 1.64) continue
        const away = range > 0.01 ? angle(other, r) : r.side * 1.57
        vx += Math.sin(away) * (1.64 - range) * 7.4
        vz += Math.cos(away) * (1.64 - range) * 7.4
      }
      b.move(r, vx, vz, 12.41)
      this.cover(b, r, dt)
    }
  }

  private counterattack(b: Battle, dt: number) {
    this.ambushIn -= dt
    if (this.ambushIn > 0 || b.enemies.length >= 13) return
    if (!this.ambush) b.event('ambush', b.player)
    this.ambushIn = b.mode === 'veteran' ? 2.54 : 3.42
    if (b.mode === 'recruit') b.reinforce(['rifle', 'rusher', 'rifle'])
    else if (this.ambush % 2 === 0) b.reinforce(['rifle', 'sniper', 'rusher', 'rifle'])
    else b.reinforce(['rifle', 'rusher', 'heavy', 'rusher'])
    this.ambush++
  }

  private cover(b: Battle, r: Ranger, dt: number) {
    r.recoil = Math.max(0, r.recoil - dt)
    r.cooldown = Math.max(0, r.cooldown - dt)
    let nearest: Enemy | undefined
    let best = 11.86
    for (const e of b.enemies) {
      if (e.hp <= 0 || !e.awake) continue
      const range = distance(e, r)
      if (range < best && b.clear(r, e)) {
        nearest = e
        best = range
      }
    }
    const facing = nearest ? angle(r, nearest) : this.heading
    const error = deltaAngle(r.yaw, facing)
    r.yaw += clamp(error, -9.21 * dt, 9.21 * dt)
    if (!nearest || Math.abs(error) > 0.091 || r.cooldown > 0) return
    if (!r.burst) r.burst = 3
    const yaw = r.yaw + 0.034 * Math.sin(b.elapsed * 11 + r.side)
    b.shoot(r, yaw, 36, 16, true, 'ally')
    b.event('covering', r, yaw)
    r.recoil = 0.09
    r.burst--
    r.cooldown = r.burst ? 0.119 : 1.04
  }
}
