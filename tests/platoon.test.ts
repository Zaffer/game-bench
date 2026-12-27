import { expect, test } from 'bun:test'
import { Mesh, Scene } from 'three/webgpu'
import { Battle } from '../src/game/battle'
import { neutral } from '../src/game/controls'
import { flightDeck } from '../src/game/level'
import { Platoon } from '../src/view/platoon'
import { infantry } from '../src/view/troops'

function pose(unit: ReturnType<typeof infantry>) {
  const coords: number[] = []
  unit.root.updateMatrixWorld(true)
  unit.root.traverse((child) => {
    if (child instanceof Mesh) coords.push(...child.matrixWorld.elements)
  })
  return coords
}

test('shots retire targets immediately and fading meshes return in a clean pose', () => {
  const b = new Battle(flightDeck())
  const squad = new Platoon(new Scene())
  const point = { x: 0, z: -4 }
  b.spawn(point, 'rifle')
  squad.sync(b)
  const e = b.enemies[0]
  const model = squad.active.get(e)!
  b.shoot({ x: 0, z: -3 }, Math.PI, 78, 100, true)
  b.step(neutral())
  expect(b.enemies).toHaveLength(0)
  expect(b.kills).toBe(1)
  squad.sync(b)
  expect(squad.active.size).toBe(1)
  b.elapsed += 0.57
  squad.sync(b)
  expect(model.root.position.z).toBeLessThan(e.z - 0.5)
  expect(model.material.opacity).toBeLessThan(0.7)
  expect(model.material.opacity).toBeGreaterThan(0.1)
  b.elapsed += 0.18
  squad.sync(b)
  expect(squad.active.size).toBe(0)
  expect(model.root.visible).toBe(false)
  b.spawn(point, 'rifle')
  const fresh = b.enemies[0]
  squad.sync(b)
  const expected = infantry('rifle')
  expected.sync(fresh, b.elapsed)
  expect(squad.active.get(fresh)).toBe(model)
  expect(model.material.opacity).toBe(1)
  expect(model.root.visible).toBe(true)
  expect(model.material.color.equals(expected.material.color)).toBe(true)
  expect(model.material.emissive.equals(expected.material.emissive)).toBe(true)
  expect(pose(model)).toEqual(pose(expected))
})

test('an impact slide stops at a nearby barrier and never moves the simulation', () => {
  const b = new Battle(flightDeck())
  const wall = b.level.cover.find((w) => w.kind === 'sandbags')!
  const point = { x: wall.x, z: wall.z - wall.d * 0.5 - 0.65 }
  b.spawn(point, 'heavy')
  const e = b.enemies[0]
  e.impact = { time: 0, yaw: 0, force: 1.4 }
  const rig = infantry('heavy')
  expect(rig.fall(e, 0.36, b.level)).toBe(true)
  expect(rig.root.position.z - point.z).toBeLessThan(0.02)
  expect(e.z).toBe(point.z)
  expect(rig.fall(e, 0.7, b.level)).toBe(false)
})

test('the reserve remains bounded over mixed attacks, restarts and simultaneous losses', () => {
  const scene = new Scene()
  const units = new Platoon(scene)
  for (const role of ['heavy', 'rifle', 'sniper', 'rusher'] as const) {
    const b = new Battle(flightDeck())
    for (let n = 0; n < 24; n++) b.spawn({ x: 0, z: 0 }, role)
    units.sync(b)
    expect(units.active.size).toBe(24)
    units.clear()
    expect(units.active.size).toBe(0)
    expect(scene.children.every((o) => !o.visible)).toBe(true)
  }
  expect(scene.children.length).toBeLessThanOrEqual(30)
})

test('boarding clears fallen units and hit flashes without changing the final combat tick', () => {
  const b = new Battle(flightDeck())
  const squad = new Platoon(new Scene())
  b.spawn({ x: 0, z: -4 }, 'rifle')
  b.spawn({ x: 7, z: -4 }, 'heavy')
  squad.sync(b)
  b.shoot({ x: 0, z: -3 }, Math.PI, 78, 100, true)
  b.step(neutral())
  expect(b.enemies.length).toBe(1)
  const enemy = b.enemies[0]
  enemy.flash = 0.1
  b.state = 'won'
  const before = JSON.stringify(enemy)
  const end = b.elapsed
  squad.sync(b)
  const unit = squad.active.get(enemy)!
  expect(unit.material.emissive.r).toBeGreaterThan(0)
  expect(squad.active.size).toBe(2)
  squad.sync(b, 1)
  expect(squad.active.size).toBe(1)
  expect(unit.material.emissive.r).toBe(0)
  expect(b.elapsed).toBe(end)
  expect(JSON.stringify(enemy)).toBe(before)
})
