import { expect, test } from 'bun:test'
import { Battle, STEP } from '../src/game/battle'
import { assistShot, assistThrow } from '../src/game/aim'
import { neutral } from '../src/game/controls'
import { outpost, terminal } from '../src/game/level'
import { FRAG_DEFAULT, FRAG_RANGE } from '../src/game/equipment'
import { angle, distance } from '../src/game/math'
import { unprojectStick, TILT } from '../src/view/projection'

test('diagonal controller and thumb input preserves screen direction at every speed', () => {
  for (const x of [0, 0.1, -0.28, 0.32, -0.79])
    for (const z of [0, 0.01, 0.573, -0.19, -0.63]) {
      const v = unprojectStick({ x, z })
      expect(Math.hypot(v.x, v.z)).toBeCloseTo(Math.hypot(x, z), 9)
      expect(Math.atan2(v.x, v.z * Math.sin(TILT))).toBeCloseTo(Math.atan2(x, z), 9)
    }
})

function pit() {
  const level = outpost()
  level.start = { x: 0, z: 0 }
  level.guards = []
  level.cover = level.cover.filter((b) => b.kind === 'relay')
  return new Battle(level)
}

test('assist leads a strafing infantryman within a narrow cone', () => {
  const b = pit()
  b.spawn({ x: 0, z: 9 }, 'rifle')
  b.enemies[0].velocity.x = 2.4
  const aim = assistShot({ x: 0, z: 1 }, b, false)
  expect(aim.x).toBeCloseTo(0.058, 2)
  const frag = assistThrow(0, b, false)
  expect(frag.yaw).toBeGreaterThan(0.12)
  expect(frag.yaw).toBeLessThan(0.22)
  expect(frag.range).toBeCloseTo(9.12, 1)
  expect(assistShot({ x: -1, z: 0 }, b, false).z).toBeCloseTo(0)
  expect(assistThrow(Math.PI, b, false)).toEqual({ yaw: Math.PI, range: FRAG_DEFAULT })
})

test('frags can acquire through cover, rifles require a clear line', () => {
  const b = pit()
  b.spawn({ x: 0.4, z: 3 }, 'rifle')
  b.level.cover.push({ kind: 'sandbags', hp: Infinity, maxHp: Infinity, flash: 0, x: 0, z: 1.8, w: 5, d: 1 })
  const aim = assistShot({ x: 0, z: 1 }, b, false)
  expect(aim.x).toBe(0)
  const frag = assistThrow(0, b, false)
  expect(frag.yaw).toBeCloseTo(angle(b.player, b.enemies[0]))
  expect(frag.range).toBeCloseTo(distance(b.player, b.enemies[0]))
  b.step({ ...neutral(), grenade: true, atPress: { grenade: frag } })
  for (let i = 0; i < 80; i++) b.step(neutral())
  expect(b.kills).toBe(1)
})

test('throw range clips at ten metres and follows a moving train', () => {
  const b = new Battle(terminal())
  b.enemies.length = 0
  const t = b.train!
  t.advance(b, STEP)
  const gun = t.guns[1].car
  Object.assign(b.player, { x: gun.x, z: gun.z + 10.35 })
  const shot = assistShot({ x: 0, z: -1 }, b, false)
  const frag = assistThrow(Math.PI, b, false)
  expect(shot.x).toBeGreaterThan(0.07)
  expect(frag.range).toBe(FRAG_RANGE)
  expect(frag.yaw).toBeLessThan(Math.PI - 0.2)
})

test('grenade and reload tapped during a dodge execute once on landing', () => {
  const b = pit()
  b.player.ammo = 10
  b.step({ ...neutral(), roll: true, move: { x: 0, z: 1 } })
  b.step({
    ...neutral(),
    grenade: true,
    reload: true,
    aim: { x: 1, z: 0 },
    atPress: { grenade: { yaw: -Math.PI / 2, range: 4.4 } },
  })
  expect(b.grenades).toHaveLength(0)
  expect(b.player.reload).toBe(0)
  for (let i = 0; i < 45; i++) b.step(neutral())
  expect(b.grenades[0].to.x).toBeCloseTo(-4.4)
  expect(b.grenades[0].from.z).toBeGreaterThan(3)
  expect(b.player.grenades).toBe(2)
  expect(b.player.reload).toBeGreaterThan(0)
  for (let i = 0; i < 230; i++) b.step(neutral())
  expect(b.events.filter((e) => e.type === 'throw')).toHaveLength(1)
  expect(b.events.filter((e) => e.type === 'reload')).toHaveLength(1)
})
