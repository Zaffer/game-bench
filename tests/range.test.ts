import { expect, test } from 'bun:test'
import { Battle, STEP } from '../src/game/battle'
import { neutral } from '../src/game/controls'
import { line, plateCount, rangeSite } from '../src/game/range'
import { weapons } from '../src/game/equipment'
import type { Loadout } from '../src/game/equipment'
import { distance } from '../src/game/math'
import { readProfile, recordRun } from '../src/profile'
import { awards } from '../src/progress'

test('the safety line holds through rolls, movement costs no time, grenades are disabled', () => {
  const b = new Battle(rangeSite())
  const movement = { ...neutral(), move: { x: 0, z: -1 }, grenade: true, roll: true }
  for (let i = 0; i < 500; i++) b.step(movement)
  expect(b.player.z).toBe(line + b.player.radius)
  expect(b.practice!.time).toBe(0)
  expect(b.targets).toHaveLength(3)
  expect(b.grenades).toHaveLength(0)
  expect(b.events.some((e) => e.type === 'throw')).toBe(false)
})

test('all four primaries can shoot the entire range and bank an independent time', () => {
  const profile = readProfile()
  for (const name of Object.keys(weapons) as Loadout[]) {
    const b = new Battle(rangeSite(), name)
    const r = b.practice!
    const x = b.targets[0].x
    let finishedAt = 0,
      rounds = 0
    for (let t = 0; t < 50 && b.state === 'active'; t += STEP) {
      const plate = b.targets[0]
      const cmd = neutral()
      if (plate) {
        const v = r.targets.get(plate)!.velocity
        cmd.target = { x: plate.x + (v * distance(b.player, plate)) / b.weapon.speed, z: plate.z }
        cmd.fire = true
      } else if (r.finished) cmd.fire = true
      b.step(cmd)
      if (!finishedAt && r.finished) {
        finishedAt = r.time
        rounds = b.shots
      }
    }
    expect(x).toBeLessThan(-5)
    expect(b.state, name).toBe('won')
    expect(b.exfil).toBe(false)
    expect(b.practice!.cleared).toBe(true)
    expect(r.time).toBe(finishedAt)
    expect(b.shots).toBe(rounds)
    expect(b.events.filter((e) => e.type === 'plate')).toHaveLength(plateCount)
    expect(b.supplies).toHaveLength(0)
    expect(b.hits).toBeLessThanOrEqual(b.shots)
    expect(awards(b.level, true, r.time, false)).toEqual([])
    recordRun(profile, b)
    expect(profile.range[name]).toBe(r.time)
    r.time += 4
    recordRun(profile, b)
    expect(profile.range[name]).toBe(finishedAt)
  }
  expect(Object.keys(profile.range)).toHaveLength(4)
  expect(profile.best).toBe(0)
  expect(profile.mission).toBe(0)
  expect(profile.records).toEqual({})
})
