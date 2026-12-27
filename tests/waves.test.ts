import { expect, test } from 'bun:test'
import { Battle, STEP } from '../src/game/battle'
import { flightDeck } from '../src/game/level'
import { neutral } from '../src/game/controls'
import { distance } from '../src/game/math'
import type { Upgrade } from '../src/game/upgrades'

function finish(b: Battle) {
  const w = b.waves!
  for (let t = 0; t < 29 && !w.choices.length; t += STEP) {
    b.player.invulnerable = 1
    b.step(neutral())
    for (const e of b.enemies) e.hp = 0
    if (b.armor) b.armor.tank.hp = 0
  }
  expect(w.choices).toHaveLength(3)
}

test('intermission freezes time until one offered upgrade is selected', () => {
  const b = new Battle(flightDeck())
  const w = b.waves!
  expect(w.choose(b, 'extract')).toBe(false)
  finish(b)
  const t = b.elapsed
  for (let i = 0; i < 60; i++) b.step({ ...neutral(), fire: true, roll: true })
  expect(b.elapsed).toBe(t)
  expect(b.rounds).toHaveLength(0)
  expect(w.choose(b, 'extract')).toBe(false)
  expect(w.choose(b, 'fake' as Upgrade)).toBe(false)
  const option = w.choices[0]
  expect(w.choose(b, option)).toBe(true)
  expect(w.choose(b, option)).toBe(false)
  expect(b.kit.ranks[option]).toBe(1)
  expect(b.player.ammo).toBe(b.weapon.clip)
  expect(w.wave).toBe(2)
  expect(w.completed).toBe(1)
})

test('armor returns every fifth wave, with the option to extract after clearing it', () => {
  const b = new Battle(flightDeck())
  const w = b.waves!
  let health = 0
  for (let i = 1; i <= 10; i++) {
    if (i % 5 === 0) {
      expect(b.armor!.tank.hp).toBeGreaterThan(health)
      health = b.armor!.tank.maxHp
      expect(distance(b.armor!.tank, b.player)).toBeGreaterThan(7)
    } else expect(b.armor).toBeUndefined()
    finish(b)
    expect(w.canLeave).toBe(i % 5 === 0)
    expect(w.completed).toBe(i)
    expect(w.choose(b, i === 10 ? 'extract' : w.choices[0])).toBe(true)
  }
  Object.assign(b.player, b.level.extract)
  for (let i = 0; i < 375; i++) {
    b.player.invulnerable = 1
    b.step(neutral())
  }
  expect(b.events.filter((e) => e.type === 'waveClear')).toHaveLength(10)
  expect(b.events.filter((e) => e.type === 'extract')).toHaveLength(1)
  expect(b.state).toBe('won')
})

test('a wave never resolves if deployment is obstructed', () => {
  const level = flightDeck()
  level.width = level.depth = 8
  const b = new Battle(level)
  for (let i = 0; i < 600; i++) b.step(neutral())
  expect(b.enemies).toHaveLength(0)
  expect(b.waves!.status).toBe('7 left')
  expect(b.waves!.completed).toBe(0)
})

test('wingman checks line of sight and does not count its own hits as player accuracy', () => {
  const level = flightDeck()
  level.cover = []
  const b = new Battle(level)
  b.kit.apply('drone')
  b.spawn({ x: 1, z: 0 }, 'rifle')
  const enemy = b.enemies[0]
  level.cover.push({ x: 0, z: 2.3, w: 10, d: 0.9, hp: Infinity, maxHp: Infinity, kind: 'sandbags', flash: 0 })
  for (let t = 0; t < 0.47; t += STEP) b.step(neutral())
  expect(enemy.hp).toBe(enemy.maxHp)
  level.cover = []
  for (let t = 0; t < 0.31; t += STEP) b.step(neutral())
  expect(enemy.hp).toBeLessThan(enemy.maxHp)
  expect(b.hits).toBe(0)
  expect(b.shots).toBe(0)
  expect(b.events.some((e) => e.type === 'drone')).toBe(true)
})
