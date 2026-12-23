// Run with bun test. These tests use the public simulation interface outside the shipping build.
import { test, expect } from 'bun:test'
import { flight, tick } from './dist/flight.js'
import { routes } from './dist/story.js'
const baseline = { mods: [0, 0, 0, 0, 0], weapon: 0 }
const held = { x: 0, y: 0, auto: true }
const dt = 1 / 120
function advance(g, cmd, n) {
  for (let i = 0; i < n; i++) tick(g, cmd, dt)
}
test('dash moves immediately, then recovers', () => {
  const game = flight(0, [baseline], false, 16 / 9, 1)
  const p = game.players[0],
    start = p.x
  advance(game, [{ x: 1, y: 0, dash: true }], 1)
  expect(p.x - start).toBeGreaterThan(8)
  expect(p.inv).toBeGreaterThan(0)
  advance(game, [held], 240)
  expect(p.dash).toBeLessThanOrEqual(0)
})
test('two pilots can complete a duel, then simulation stops', () => {
  const game = flight(0, [baseline, baseline], true, 16 / 9, 1)
  advance(game, [held, { x: 0, y: 0 }], 1200)
  expect(game.end).toBe('Pilot 1 wins')
  expect(game.timer).toBeGreaterThan(1)
})
test('a co-op flight does not fire into allies', () => {
  const game = flight(0, [baseline, baseline], false, 16 / 9, 1)
  advance(
    game,
    [
      { x: 0, y: 0, fire: true, aim: 0 },
      { x: 0, y: 0 },
    ],
    110,
  )
  expect(game.players[1].shield).toBe(game.players[1].cap)
})
test('campaign opens a field refit, waits for input, and awards the win', () => {
  const game = flight(0, [baseline], false, 16 / 9, 0.65)
  advance(game, [held], 120 * 60)
  expect(game.gift).toBe(true)
  const time = game.time
  advance(game, [held], 100)
  expect(game.time).toBe(time)
  game.gift = false
  advance(game, [held], 120 * 60)
  expect(game.end).toBe('won')
  expect(game.cash).toBeGreaterThan(0)
})
test('all campaign and endless waves start in bounds across aspect ratios', () => {
  for (let level = 0; level <= routes.length; level++) {
    for (let ratio of [9 / 19, 4 / 3, 16 / 9, 32 / 9]) {
      const g = flight(level, [baseline], false, ratio, 1)
      advance(g, [held], 60)
      for (let p of [...g.players, ...g.nodes, ...g.foes]) {
        expect(p.x > 0 && p.x < g.w && p.y > 0 && p.y < g.h).toBe(true)
      }
    }
  }
})
