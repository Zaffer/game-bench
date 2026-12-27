import { expect, test } from 'bun:test'
import { Battle, STEP } from '../src/game/battle'
import { neutral } from '../src/game/controls'
import { delta } from '../src/game/level'
import { distance } from '../src/game/math'
import { RESCUE_TIME } from '../src/game/patrol'
import { Pilot } from './pilot'

function camp() {
  const level = delta()
  level.guards = []
  const b = new Battle(level, 'marksman')
  b.reinforce = () => {}
  const patrol = b.patrol!
  const run = (seconds: number) => {
    for (let t = 0; t < seconds; t += STEP) b.step(neutral())
  }
  return { b, patrol, run }
}

test('each rescue pauses independently and the last starts a longer extraction', () => {
  const { b, patrol, run } = camp()
  const [a, c] = patrol.markers
  const travel = ({ x, z }: { x: number; z: number }) => Object.assign(b.player, { x, z })
  travel(a)
  run(RESCUE_TIME * 0.5)
  expect(patrol.task).toBe('Revive soldier')
  travel(c)
  run(RESCUE_TIME + 0.1)
  expect(patrol.standing).toBe(1)
  expect(patrol.team[0].progress).toBeCloseTo(0.5, 2)
  expect(b.exfil).toBe(false)
  travel(a)
  run(RESCUE_TIME * 0.53)
  expect(b.events.filter((e) => e.type === 'rescued')).toHaveLength(2)
  expect(b.events.filter((e) => e.type === 'treat')).toHaveLength(2)
  expect(b.exfil).toBe(true)
  travel(b.level.extract)
  run(4)
  expect(b.state).toBe('active')
  run(6.1)
  expect(b.state).toBe('won')
})

test('squad fire does not inherit precision rounds or affect player accuracy', () => {
  const { b, patrol } = camp()
  const [r] = patrol.team
  Object.assign(r, { x: 0, z: 20, progress: 1, yaw: Math.PI, cooldown: 0 })
  b.spawn({ x: 0, z: 16 }, 'rifle', true)
  patrol.follow(b, STEP)
  expect(b.rounds[0].owner).toBe('ally')
  expect(b.rounds[0].pierced).toBeUndefined()
  for (let i = 0; i < 24; i++) b.step(neutral())
  expect(b.enemies[0].hp).toBeLessThan(b.enemies[0].maxHp)
  expect(b.shots).toBe(0)
  expect(b.hits).toBe(0)
})

test('the squad navigates both rescue orders and meets the operator at the helicopter', () => {
  for (const seed of [1, 2]) {
    const b = new Battle(delta(), 'carbine', seed * 23, 'recruit')
    const pilot = new Pilot(b, 'regular', seed)
    let fire = 0
    while (b.elapsed < 65 && b.state === 'active') {
      const cmd = pilot.update(STEP)
      b.step(cmd)
      cmd.grenade = cmd.reload = cmd.roll = false
      fire += b.events.filter((e) => e.type === 'covering').length
      b.events.length = 0
    }
    expect(b.state).toBe('won')
    expect(fire).toBeGreaterThan(10)
    for (const r of b.patrol!.team) expect(distance(r, b.level.extract)).toBeLessThan(3.3)
  }
})

import { bridges, stream, wading } from '../src/game/river'

test('wading slows a crossing, while bridge travel and rolls stay at full speed', () => {
  const speed = (x: number, roll = false) => {
    const { b } = camp()
    Object.assign(b.player, { x, z: stream(x) })
    for (let step = 0; step < 24; step++) b.step({ ...neutral(), move: { x: 0, z: 1 }, roll })
    return b.player.velocity.z
  }
  expect(wading({ x: 6, z: stream(6) })).toBe(true)
  for (const x of bridges) {
    expect(wading({ x, z: stream(x) })).toBe(false)
    expect(speed(x)).toBeGreaterThan(speed(6) + 1.1)
    expect(speed(x, true)).toBeCloseTo(speed(6, true), 4)
  }
})
