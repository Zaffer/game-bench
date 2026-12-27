import type { Battle, Enemy } from './battle'
import type { Cover } from './level'
import type { Point } from './math'
import { along, angle, clamp, deltaAngle, distance } from './math'
import { FRAG_DEFAULT, FRAG_RANGE, flightTime } from './equipment'

function predict(b: Battle, target: Enemy | Cover, seconds: number): Point {
  if ('role' in target) {
    return {
      x: target.x + target.velocity.x * seconds,
      z: target.z + target.velocity.z * seconds,
    }
  }
  if (target.kind === 'railgun' && b.train) return { x: target.x + b.train.speed * seconds, z: target.z }
  if (target.kind === 'plate' && b.practice) {
    const speed = b.practice.targets.get(target)!.velocity
    return { x: target.x + speed * seconds, z: target.z }
  }
  return target
}

/** Stick assist is a small cone about the player's intended bearing. A
 * visible target crossing the cone gets a little lead at long range. */
export function assistShot(direction: Point, b: Battle, keys: boolean) {
  if (!direction.x && !direction.z) return direction
  const intended = Math.atan2(direction.x, direction.z)
  const p = b.player
  let best = 1,
    aim = intended
  for (const target of [...b.enemies, ...b.targets]) {
    const dist = distance(p, target)
    if (dist > 14 || target.hp <= 0) continue
    const yaw = angle(p, target)
    const diff = Math.abs(deltaAngle(intended, yaw))
    const score = diff / (keys ? 0.41 : 0.237) + dist * 0.012
    if (score >= best) continue
    const ignore = 'role' in target ? undefined : target
    if (!b.clear(p, target, 0.05, ignore)) continue
    const future = predict(b, target, dist / b.weapon.speed)
    const lead = clamp(deltaAngle(yaw, angle(p, future)), -0.103, 0.103)
    aim = lead && b.clear(p, future, 0.05, ignore) ? yaw + lead : yaw
    best = score
  }
  return { x: Math.sin(aim), z: Math.cos(aim) }
}

/** Auto-range a quick throw without a mouse cursor. Frags can pass over
 * cover, including a wall between the thrower and the selected enemy. */
export function assistThrow(yaw: number, b: Battle, keys: boolean) {
  const p = b.player
  let best = 1
  let aim = { yaw, range: FRAG_DEFAULT }
  for (const target of [...b.targets, ...b.enemies]) {
    const dist = distance(p, target)
    if (dist > FRAG_RANGE + 1.3 || target.hp <= 0) continue
    const diff = Math.abs(deltaAngle(yaw, angle(p, target)))
    const score = diff / (keys ? 0.384 : 0.234) + dist * 0.014
    if (score >= best) continue
    const future = predict(b, target, flightTime(Math.min(dist, FRAG_RANGE)) * 0.83)
    const heading = yaw + clamp(deltaAngle(yaw, angle(p, future)), -0.32, 0.32)
    const range = clamp(distance(p, future), 1, FRAG_RANGE)
    // Do not aim behind the player when a very close target runs past.
    if (distance(along(p, heading, range), target) > 3.2) continue
    aim = { yaw: heading, range }
    best = score
  }
  return aim
}
