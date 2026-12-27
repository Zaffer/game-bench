import { expect, test } from 'bun:test'
import { Battle, STEP } from '../src/game/battle'
import { neutral } from '../src/game/controls'
import { outpost } from '../src/game/level'
import { distance } from '../src/game/math'
import { Navigation } from '../src/game/navigation'

function blocked() {
  const level = outpost()
  level.guards = []
  level.start = { x: 0, z: 4 }
  level.cover = level.cover.filter((b) => b.kind === 'relay')
  level.cover.push({ kind: 'crate', x: 0, z: 0, w: 9, d: 2, hp: 60, maxHp: 60, flash: 0 })
  return level
}

test('a rusher can pursue around a long wall and open fire', () => {
  const battle = new Battle(blocked())
  battle.spawn({ x: 0, z: -4 }, 'rusher', true)
  const cmd = neutral()
  let widest = 0
  for (let t = 0; t < 6; t += STEP) {
    battle.step(cmd)
    widest = Math.max(widest, Math.abs(battle.enemies[0].x))
  }
  expect(widest).toBeGreaterThan(4.88)
  expect(battle.player.hp).toBeLessThan(100)
})

test('destroying a crate opens a new route without moving the goal', () => {
  const level = blocked(),
    nav = new Navigation(level)
  const start = { x: 0, z: -4 }
  nav.update(level.start)
  expect(Math.abs(nav.steer(start, 0.48, level.start).x)).toBeGreaterThan(0.575)
  level.cover.at(-1)!.hp = 0
  nav.invalidate()
  nav.update(level.start)
  expect(Math.abs(nav.steer(start, 0.48, level.start).x)).toBeLessThan(0.575)
})

test('guards can reach a firing position from every spawn on the raid', () => {
  for (const guard of outpost().guards) {
    const level = outpost()
    level.guards = []
    const battle = new Battle(level)
    battle.spawn(guard, guard.role, true)
    const cmd = neutral()
    for (let t = 0; t < 38 && !battle.events.some((e) => e.type === 'enemyShot'); t += STEP) {
      battle.step(cmd)
    }
    const e = battle.enemies[0]
    expect(distance(e, battle.player), JSON.stringify(guard)).toBeLessThan(14.5)
    expect(
      battle.events.some((e) => e.type === 'enemyShot'),
      JSON.stringify(guard),
    ).toBe(true)
  }
})

test('a map route avoids unbroken cover and updates without changing enemy AI', () => {
  const level = blocked(),
    b = new Battle(level)
  const point = { x: 0, z: -4 }
  b.step(neutral())
  const before = b.nav.steer(point, 0.48, b.player)
  b.plot(point)
  expect(b.nav.steer(point, 0.48, b.player)).toEqual(before)
  expect(b.trail.length).toBeGreaterThan(1)
  expect(b.trail.some((p) => Math.abs(p.x) > 5)).toBe(true)
  expect(distance(b.trail.at(-1)!, point)).toBeLessThan(0.47)
  level.cover.at(-1)!.hp = 0
  b.refreshRoutes()
  b.step(neutral())
  expect(b.trail.length).toBe(1)
  Object.assign(b.player, point)
  for (let i = 0; i < 30; i++) b.step(neutral())
  expect(b.trail).toHaveLength(0)
})

test('waypoints in obstacles snap to reachable ground and can be removed manually', () => {
  const b = new Battle(blocked())
  b.plot({ x: 0, z: 0 })
  const end = b.trail.at(-1)!
  expect(Math.abs(end.z)).toBeGreaterThan(1.5)
  expect(b.clear(end, end, b.player.radius)).toBe(true)
  b.plot()
  expect(b.trail).toHaveLength(0)
})

import { crowd } from './crowds'
test('a blocked squad splits around cover and leaves space at the pad', () => {
  for (let i = 1; i <= 6; i++) {
    const wall = crowd(i, 'wall'),
      pad = crowd(i, 'pad')
    expect(wall.left).toBeGreaterThan(0.3)
    expect(wall.right).toBeGreaterThan(0.3)
    expect(wall.near).toBeLessThan(1.4)
    expect(pad.near).toBeLessThan(1.45)
    expect(pad.line).toBeGreaterThan(3)
  }
})
