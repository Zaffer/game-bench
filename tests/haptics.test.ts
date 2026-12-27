import { expect, test } from 'bun:test'
import { Haptics } from '../src/haptics'
import { Battle } from '../src/game/battle'
import { outpost } from '../src/game/level'

test('hurt takes priority over recoil and debris, and resetting allows immediate input', () => {
  const b = new Battle(outpost())
  const feedback = new Haptics()
  const calls: GamepadEffectParameters[] = []
  const pad = {
    playEffect: async (_: string, params: GamepadEffectParameters) => {
      calls.push(params)
      return 'complete'
    },
    reset: async () => 'complete',
  } as GamepadHapticActuator
  b.event('blast', b.player)
  b.event('hurt', b.player)
  b.event('shot', b.player)
  feedback.respond(b, pad)
  expect(calls).toHaveLength(1)
  expect(calls[0].duration).toBe(183)
  b.events.length = 0
  b.event('shot', b.player)
  feedback.respond(b, pad)
  expect(calls).toHaveLength(1)
  feedback.stop()
  feedback.respond(b, pad)
  expect(calls[1].duration).toBe(53)
  b.events.length = 0
  b.event('blast', b.level.extract)
  feedback.stop()
  feedback.respond(b, pad)
  expect(calls).toHaveLength(2)
})

test('missing, denied or disconnected vibration hardware does not interrupt play', async () => {
  const b = new Battle(outpost())
  b.event('hurt', b.player)
  for (const sync of [true, false]) {
    let calls = 0
    const device = {
      playEffect: () => {
        calls++
        if (sync) throw Error('disconnected')
        return Promise.reject(Error('unsupported'))
      },
      reset: () => {
        throw Error('disconnected')
      },
    } as GamepadHapticActuator
    const feedback = new Haptics()
    feedback.respond(b)
    feedback.respond(b, device)
    await Promise.resolve()
    feedback.stop()
    feedback.respond(b, device)
    expect(calls).toBe(1)
  }
})
