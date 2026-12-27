import { expect, test } from 'bun:test'
import { Battle } from '../src/game/battle'
import { operations } from '../src/game/level'
import { Radio, calls } from '../src/radio'

test('each operation identifies its objective once without needing audio', () => {
  for (const create of operations) {
    const b = new Battle(create())
    const radio = new Radio()
    const line = calls[b.level.assignment.kind]
    expect(radio.update(b)).toBeUndefined()
    b.elapsed = 0.45
    expect(radio.update(b)).toBe(line)
    expect(radio.caption(b.elapsed)).toBe(line.caption)
    b.elapsed = 8
    expect(radio.update(b)).toBeUndefined()
    expect(radio.caption(b.elapsed)).toBe('')
  }
})

test('radio discards stale warnings, limits repetition and gives priority to extraction', () => {
  const b = new Battle(operations[0]())
  const radio = new Radio()
  b.elapsed = 1
  radio.update(b)
  b.event('warning', b.player)
  expect(radio.update(b)).toBeUndefined()
  b.events.length = 0
  b.elapsed = 7
  expect(radio.update(b)).toBeUndefined()
  b.event('warning', b.player)
  expect(radio.update(b)).toBe(calls.sniper)
  b.elapsed = 12
  expect(radio.update(b)).toBeUndefined()
  b.event('ready', b.player)
  expect(radio.update(b)).toBe(calls.ready)
  b.event('relay', b.player)
  b.event('extract', b.player)
  expect(radio.update(b)).toBe(calls.pad)
  b.event('lost', b.player)
  expect(radio.update(b)).toBe(calls.lost)
})

test('the audio ranges lie within the recording and have separate captions', () => {
  const end = { radio: 0, orders: 0 }
  const spoken = new Set<string>()
  for (const line of Object.values(calls)) {
    expect(line.start).toBeGreaterThan(end[line.bank])
    expect(line.duration).toBeGreaterThan(1)
    expect(spoken.has(line.caption)).toBe(false)
    spoken.add(line.caption)
    end[line.bank] = line.start + line.duration
  }
  expect(end.radio).toBeLessThan(50)
  expect(end.orders).toBeLessThan(18.54)
})

test('the score follows operation type and rises into the armored waves', async () => {
  const { scoreFor } = await import('../src/audio')
  const battles = operations.map((create) => new Battle(create()))
  expect(battles.map(scoreFor)).toEqual(['score', 'siege', 'score', 'siege', 'score', 'siege', 'score'])
  const survival = battles.at(-1)!
  for (let i = 1; i <= 15; i++) {
    survival.waves!.wave = i
    expect(scoreFor(survival)).toBe((i - 1) % 5 < 2 ? 'score' : 'siege')
  }
})
