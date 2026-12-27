import { expect, test } from 'bun:test'
import { Battle, STEP } from '../src/game/battle'
import { neutral } from '../src/game/controls'
import { terminal } from '../src/game/level'
import { hitBox } from '../src/game/math'
import { TRACK } from '../src/game/train'
import type { RailGun } from '../src/game/train'
import { weapons } from '../src/game/equipment'
import type { Loadout } from '../src/game/equipment'
import { trial } from './pilot'
import { advice } from '../src/ui/campaign'

function yard() {
  const level = terminal()
  level.guards = []
  const b = new Battle(level)
  const t = b.train!
  const wait = (n: number) => {
    for (let i = 0; i < Math.round(n / STEP); i++) b.step(neutral())
  }
  const disable = (gun: RailGun) => {
    b.shoot({ x: gun.car.x, z: TRACK + 2.184 }, Math.PI, 62, 2000, true)
    b.step(neutral())
  }
  return { b, t, wait, disable }
}

test('train reversals preserve spacing, clear both ends and avoid every cargo stack', () => {
  const { b, t } = yard()
  const blockers = b.level.cover.filter((c) => !t.cars.includes(c))
  let reversals = 0
  for (let i = 0; i < 1800; i++) {
    const speed = t.speed
    t.advance(b, 1 / 60)
    if (speed * t.speed < 0) reversals++
    for (let j = 0; j < t.cars.length; j++) {
      const c = t.cars[j]
      if (Math.abs(c.x) + c.w / 2 + 2 >= b.level.width / 2) throw Error('closed end')
      if (j && Math.abs(c.x - t.cars[j - 1].x - c.w) > 1e-6) throw Error('gap')
      for (const other of blockers) {
        if (Math.abs(c.x - other.x) < (c.w + other.w) / 2 && Math.abs(c.z - other.z) < (c.d + other.d) / 2 + 1.5)
          throw Error('obstructed track')
      }
    }
  }
  expect(reversals).toBeGreaterThanOrEqual(3)
  expect(t.remaining).toBe(3)
})

test('guns warn before firing and hostile fire cannot destroy the train', () => {
  const { b, t, wait } = yard()
  const g = t.guns[0]
  Object.assign(b.player, { x: g.car.x, z: 6 })
  b.shoot({ x: g.car.x, z: TRACK + 2.18 }, Math.PI, 62, 4000, false)
  wait(1.87)
  expect(g.car.hp).toBe(g.car.maxHp)
  expect(g.warning).toBeGreaterThan(0)
  expect(b.events.some((e) => e.type === 'cannon')).toBe(false)
  wait(0.52)
  expect(b.events.some((e) => e.type === 'cannon')).toBe(true)
  expect(t.cars.every((c) => c.hp === c.maxHp)).toBe(true)
  wait(0.5)
  expect(t.salvos).toHaveLength(3)
})

test('an artillery kill cancels the salvo, wrecks block shots until the train explodes', () => {
  const { b, t, disable, wait } = yard()
  b.reinforce = () => {}
  const [left, mid, right] = t.guns
  t.salvos.push({ x: 0, z: 0, time: 1, radius: 3, duration: 2 })
  disable(mid)
  expect(t.salvos).toHaveLength(0)
  expect(mid.car.kind).toBe('wreck')
  b.shoot({ x: mid.car.x, z: TRACK + 2.184 }, Math.PI, 62, 2000, true)
  b.step(neutral())
  expect(b.events.filter((e) => e.type === 'confirm').map((e) => e.value)).toEqual([1])
  expect(b.targets).toHaveLength(2)
  expect(b.clear({ x: mid.car.x, z: 2 }, { x: mid.car.x, z: -6 })).toBe(false)
  disable(left)
  disable(right)
  expect(b.exfil).toBe(false)
  wait(1.48)
  expect(b.events.filter((e) => e.type === 'disabled')).toHaveLength(3)
  expect(b.events.filter((e) => e.type === 'derail')).toHaveLength(4)
  expect(t.cleared).toBe(true)
  expect(b.exfil).toBe(true)
  expect(b.score).toBe(7600)
  expect(b.clear({ x: mid.car.x, z: 2 }, { x: mid.car.x, z: -6 })).toBe(true)
  expect(t.cars.every((c) => c.hp === 0)).toBe(true)
  expect(b.supplies).toHaveLength(6)
})

test('debriefing advice reflects the guns left at the time of defeat', () => {
  const { b, t, disable } = yard()
  expect(advice(b)).toContain('Gun B')
  disable(t.guns[1])
  expect(advice(b)).toContain('gun C')
  b.support = b.kit.requiredKills
  expect(advice(b)).toContain('airstrike')
  disable(t.guns[2])
  expect(advice(b)).toContain('gun A')
  disable(t.guns[0])
  expect(advice(b)).toContain('All three')
})

test('an operator running into the train does not slip through a coupling', () => {
  const { b, t } = yard()
  b.player.z = 1
  b.player.hp = 10000
  const cmd = { ...neutral(), move: { x: 0, z: -1 } }
  let crossed = false
  for (let i = 0; i < 1200; i++) {
    b.step(cmd)
    if (t.cars.some((c) => hitBox(b.player, 0, 0, c) === 0)) crossed = true
  }
  expect(crossed).toBe(false)
  expect(b.player.z).toBeGreaterThan(TRACK + 1.97)
})

test('all four weapons can finish Midnight Rail using regular pilot inputs', () => {
  for (const loadout of Object.keys(weapons) as Loadout[]) {
    expect(
      [1, 2, 3].some((seed) => trial(loadout, 'regular', seed, terminal, 'recruit').result === 'won'),
      loadout,
    ).toBe(true)
  }
})
