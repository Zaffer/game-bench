import { expect, test } from 'bun:test'
import { Battle, STEP } from '../src/game/battle'
import { neutral } from '../src/game/controls'
import { harbor, operations } from '../src/game/level'
import { CAPTURE_TIME } from '../src/game/orders'
import { hitBox } from '../src/game/math'

test('all initial spawns are clear of collision boxes', () => {
  for (const create of operations) {
    const level = create()
    const blocked = []
    for (const p of [level.start, level.extract, ...level.guards]) {
      for (const box of level.cover) {
        const padding = 'role' in p && p.role === 'heavy' ? 0.58 : 0.411
        if (hitBox(p, 0, 0, box, padding) === 0)
          blocked.push(level.id + ' ' + JSON.stringify(p) + ' ' + box.kind + ' ' + box.x + ',' + box.z)
      }
    }
    expect(blocked).toEqual([])
  }
})

test('leaving a zone pauses progress and both uploads must complete before extraction', () => {
  const level = harbor()
  const b = new Battle(level)
  const cmd = neutral()
  const [one, two] = b.orders.markers
  const run = (seconds: number) => {
    for (let t = 0; t < seconds; t += STEP) {
      b.enemies.length = 0
      b.step(cmd)
    }
  }
  Object.assign(b.player, { x: one.x, z: one.z })
  run(CAPTURE_TIME / 2)
  expect(one.progress).toBeCloseTo(0.5, 2)
  Object.assign(b.player, level.extract)
  run(5)
  expect(one.progress).toBeCloseTo(0.5, 2)
  expect(b.exfil).toBe(false)
  Object.assign(b.player, { x: one.x, z: one.z })
  run(CAPTURE_TIME / 2 + 0.1)
  expect(b.orders.markers).toHaveLength(1)
  expect(b.exfil).toBe(false)
  Object.assign(b.player, { x: two.x, z: two.z })
  run(CAPTURE_TIME + 0.1)
  expect(b.exfil).toBe(true)
  expect(b.events.filter((e) => e.type === 'captured')).toHaveLength(2)
  expect(b.events.filter((e) => e.type === 'extract')).toHaveLength(1)
})

import { canyon } from '../src/game/level'
import { CONVOY_RANGE, Escort } from '../src/game/orders'
import { distance } from '../src/game/math'

test('convoy stops for separation and gates and finishes only on delivery', () => {
  const level = canyon()
  level.guards = []
  const b = new Battle(level)
  const route = b.orders as Escort
  const start = route.truck.z
  const run = (seconds: number, follow = false) => {
    for (let t = 0; t < seconds; t += STEP) {
      b.enemies.length = 0
      if (follow) Object.assign(b.player, { x: 3, z: route.truck.z })
      b.step(neutral())
    }
  }
  run(1)
  expect(route.truck.z).toBeLessThan(start)
  b.player.z = 32
  const checkpoint = route.truck.z
  run(2)
  expect(route.truck.z).toBe(checkpoint)
  run(10, true)
  expect(route.task).toBe('Destroy barricade')
  expect(route.truck.z).toBeGreaterThan(route.gates[0].z)
  route.gates[0].hp = 0
  run(12, true)
  expect(route.truck.z).toBeLessThan(route.gates[0].z)
  expect(route.truck.z).toBeGreaterThan(route.gates[1].z)
  expect(b.exfil).toBe(false)
  route.gates[1].hp = 0
  run(12, true)
  expect(route.cleared).toBe(true)
  expect(b.exfil).toBe(true)
  expect(distance(route.truck, b.player)).toBeLessThan(CONVOY_RANGE)
})

test('each uplink counterattack clock pauses outside its ring and varies with difficulty', () => {
  for (const mode of ['recruit', 'regular', 'veteran'] as const) {
    const b = new Battle(harbor(), 'carbine', 91, mode)
    const waves: string[][] = []
    b.reinforce = (roles) => waves.push(roles.slice())
    const [one, two] = b.orders.markers
    const hold = ({ x, z }: { x: number; z: number }, seconds: number) => {
      Object.assign(b.player, { x, z })
      for (let step = 0; step < Math.round(seconds / STEP); step++) b.orders.advance(b, STEP)
    }
    hold(one, 1.4)
    hold(b.level.start, 10)
    hold(two, 1.4)
    expect(waves).toHaveLength(mode === 'veteran' ? 2 : 0)
    hold(one, 1)
    expect(waves).toHaveLength(mode === 'veteran' ? 2 : 1)
    hold(one, 5.7)
    hold(two, 6.7)
    expect(waves.map((w) => w.length)).toEqual(
      {
        recruit: [2, 2, 2, 2],
        regular: [3, 3, 3, 3],
        veteran: [4, 4, 4, 4, 4, 4],
      }[mode],
    )
  }
})
