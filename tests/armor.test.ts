import { test, expect } from 'bun:test'
import { summit } from '../src/game/level'
import { Battle, STEP } from '../src/game/battle'
import { neutral } from '../src/game/controls'
import type { Armor } from '../src/game/armor'

function arena() {
  const level = summit()
  level.guards = []
  const b = new Battle(level)
  const orders = b.orders as Armor
  const run = (s: number) => {
    for (let t = 0; t < s; t += STEP) b.step(neutral())
  }
  return { b, orders, run }
}

test('tank wakes on proximity, rotates toward the operator and fires past its own hull', () => {
  const { b, orders, run } = arena()
  run(3)
  expect(orders.phase).toBe(0)
  b.player.x = 7
  b.player.z = 1
  run(1.5)
  expect(orders.phase).toBe(1)
  expect(orders.yaw).toBeGreaterThan(1)
  expect(b.rounds.length).toBeGreaterThan(0)
  run(0.78)
  expect(orders.tank.hp).toBe(orders.tank.maxHp)
  expect(b.player.hp).toBeLessThan(100)
})

test('mortar targets lock in place and respect dodge invulnerability', () => {
  const { b, orders } = arena()
  const p = b.player
  const mortar = () => orders.salvos.push({ x: p.x, z: p.z, radius: 2.5, time: 1.09, duration: 1.144 })
  orders.tank.hp--
  mortar()
  p.x += 3
  for (let t = 0; t < 0.1; t += STEP) b.step(neutral())
  expect(orders.salvos).toHaveLength(0)
  expect(p.hp).toBe(100)
  mortar()
  b.step({ ...neutral(), roll: true })
  for (let t = 0; t < 1; t += STEP) b.step(neutral())
  expect(p.hp).toBe(100)
  mortar()
  for (let t = 0; t < 0.1; t += STEP) b.step(neutral())
  expect(p.hp).toBe(66)
})

test('damage triggers successive support waves, destruction cancels mortars and opens extraction', () => {
  const { b, orders, run } = arena()
  const tank = orders.tank
  tank.hp = tank.maxHp * 0.6
  run(0.06)
  expect(orders.phase).toBe(2)
  expect(b.enemies.length).toBeGreaterThan(0)
  tank.hp = 15
  run(0.07)
  expect(orders.phase).toBe(3)
  orders.salvos.push({ x: b.player.x, z: b.player.z, time: 0, duration: 1, radius: 3 })
  b.shoot(tank, 0, 1, 36, true)
  run(0.1)
  expect(orders.salvos).toHaveLength(0)
  expect(orders.cleared).toBe(true)
  expect(b.exfil).toBe(true)
  expect(b.events.filter((e) => e.type === 'tank')).toHaveLength(1)
  expect(b.score).toBeGreaterThanOrEqual(5000)
})

test('Recruit keeps the rear sentry but replaces the flanking heavy gunners', () => {
  for (const mode of ['recruit', 'regular', 'veteran'] as const) {
    const b = new Battle(summit(), 'carbine', 34, mode)
    const heavies = b.enemies.filter((e) => e.role === 'heavy')
    expect(heavies).toHaveLength(mode === 'recruit' ? 1 : 3)
    expect(heavies.some((e) => e.z < -10)).toBe(true)
    expect(b.armor!.tank.maxHp).toBe(mode === 'recruit' ? 2457 : 3150)
  }
})

test('Recruit tank pauses its burst and releases a medkit at each new damage phase', () => {
  const b = new Battle(summit(), 'carbine', 34, 'recruit')
  const a = b.armor!
  const run = (t: number) => {
    for (let n = 0; n < Math.round(t / STEP); n++) a.advance(b, STEP)
  }
  const cannons = () => b.events.filter((e) => e.type === 'cannon').length
  b.player.z = 6
  run(1.33)
  expect(cannons()).toBe(1)
  for (const phase of [2, 3]) {
    const shots = cannons()
    a.tank.hp = a.tank.maxHp * (phase === 2 ? 0.6 : 0.3)
    run(2)
    expect(a.phase).toBe(phase)
    expect(b.supplies.filter((s) => s.kind === 'medkit')).toHaveLength(phase - 1)
    expect(cannons()).toBe(shots)
    run(1.21)
    expect(cannons() - shots).toBe(4 + phase)
  }
  run(0.8)
  expect(a.salvos).toHaveLength(2)
  expect(a.salvos.every((s) => s.duration > 2)).toBe(true)
})

test('direct shots into the rear hit twice as hard even while the cannon faces back', () => {
  const { b, orders } = arena()
  const t = orders.tank
  orders.yaw = Math.PI
  for (const [x, z, yaw, expected] of [
    [0, 3, Math.PI, 10],
    [-2.6, -1.2, Math.PI / 2, 10],
    [2.6, 1.2, -Math.PI / 2, 10],
    [0, -3, 0, 20],
    [1.5, -3, -0.45, 20],
  ]) {
    const hp = t.hp
    b.shoot({ x: t.x + x, z: t.z + z }, yaw, 76, 10, true)
    b.step(neutral())
    expect(hp - t.hp).toBe(expected)
    expect(b.events.filter((e) => e.type === 'spark').at(-1)?.value).toBe(expected)
  }
  const hp = t.hp
  b.shoot({ x: t.x, z: t.z - 3 }, 0, 76, 10, false)
  b.step(neutral())
  expect(hp - t.hp).toBe(0)
  expect(b.events.filter((e) => e.type === 'confirm')).toHaveLength(5)
  expect(b.events.filter((e) => e.type === 'spark').at(-1)?.value).toBe(0)
  expect(b.events.filter((e) => e.type === 'rear')).toHaveLength(1)
})

test('rear bonuses stack per pellet with one cue per volley', () => {
  const { b, orders, run } = arena()
  const t = orders.tank
  for (let i = 1; i <= 2; i++) {
    const hp = t.hp
    for (let j = -4; j <= 4; j++) b.shoot({ x: 0, z: t.z - 3 }, j * 0.031, 76, 12, true)
    b.step(neutral())
    expect(hp - t.hp).toBe(9 * 24)
    expect(b.events.filter((e) => e.type === 'rear')).toHaveLength(i)
    run(0.82)
  }
})
