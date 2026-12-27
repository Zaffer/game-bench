import { expect, test } from 'bun:test'
import { Battle, STEP } from '../src/game/battle'
import { operations, outpost, SURVIVAL } from '../src/game/level'
import { ReplayTape } from '../src/game/replay'
import { neutral } from '../src/game/controls'
import { rangeSite } from '../src/game/range'
import { Pilot, resupply } from './pilot'

function state(b: Battle) {
  const { nav, events, ...value } = b
  return JSON.stringify(value)
}

function verify(tape: ReplayTape, b: Battle) {
  const expected = state(b)
  const clip = tape.view()
  expect(clip.frames).toBeLessThanOrEqual(960)
  expect(tape.length).toBeLessThanOrEqual(1080)
  expect(clip.battle.player).not.toBe(b.player)
  expect(clip.battle.level.cover[0]).not.toBe(b.level.cover[0])
  expect(clip.battle.weapon).toBe(clip.battle.kit.weapon)
  if (clip.battle.armor) expect(clip.battle.level.cover).toContain(clip.battle.armor.tank)
  for (const pos of [0, 517, 18, 987, 67]) {
    clip.seek(pos)
    while (!clip.ended) {
      clip.next()
      clip.battle.events.length = 0
    }
    const result = state(clip.battle)
    if (result !== expected) {
      const at = Array.from(expected).findIndex((c, i) => result[i] !== c)
      expect(result.slice(at - 68, at + 124)).toBe(expected.slice(at - 68, at + 124))
    }
    expect(result === expected).toBe(true)
  }
  clip.battle.player.hp = 293
  clip.battle.level.cover[0].hp = -23
  expect(state(b) === expected).toBe(true)
}

for (const [i, create] of operations.entries()) {
  test('rewind and scrub ' + create().name, () => {
    const b = new Battle(create(), 'carbine', 3 * 23, 'recruit')
    const pilot = new Pilot(b, 'expert', 3)
    const tape = new ReplayTape()
    while (b.state === 'active' && b.elapsed < 90) {
      if (b.waves?.choices.length) {
        const choice = resupply(b, 5)
        b.waves.choose(b, choice)
        tape.select(choice)
      }
      const command = pilot.update(STEP)
      tape.step(b, command)
      command.grenade = command.reload = command.roll = command.strike = false
      b.events.length = 0
      if (Math.abs(b.elapsed - 14.43) < STEP / 2) verify(tape, b)
    }
    if (i === SURVIVAL) expect(b.waves!.completed).toBeGreaterThanOrEqual(5)
    expect(b.state).not.toBe('active')
    verify(tape, b)
  })
}

test('short clips, lethal hits, exact second rollover and no recording in practice', () => {
  const b = new Battle(outpost(), 'shotgun', 19, 'veteran')
  const tape = new ReplayTape()
  for (let i = 1; i <= 1500 && b.state === 'active'; i++) {
    tape.step(b, neutral())
    b.events.length = 0
    if ([1, 119, 120, 121, 960, 961, 1080, 1081].includes(i)) verify(tape, b)
  }
  expect(b.state).toBe('lost')
  const clip = tape.view()
  expect(clip.marks.at(-1)).toEqual({ at: clip.frames, hurt: true })
  verify(tape, b)
  const range = new Battle(rangeSite())
  const practice = new ReplayTape()
  practice.step(range, { ...neutral(), fire: true })
  expect(practice.length).toBe(0)
  expect(range.shots).toBe(1)
})
