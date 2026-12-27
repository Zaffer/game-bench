import { expect, test } from 'bun:test'
import { Battle, STEP, SUPPLY_TIME } from '../src/game/battle'
import { neutral } from '../src/game/controls'
import { canyon, flightDeck, summit } from '../src/game/level'
import { hitBox } from '../src/game/math'
import { blinking, hop, Supplies } from '../src/view/supplies'
import type { InstancedMesh } from 'three/webgpu'

for (const create of [canyon, summit]) {
  test(create.name + ' vehicle keeps pickups outside its footprint while driving', () => {
    const level = create()
    level.guards.length = 0
    const b = new Battle(level)
    const v = level.cover.find((c) => c.kind === 'tank' || c.kind === 'carrier')!
    const dir = v.kind === 'tank' ? 1 : -1
    if (v.kind === 'tank') v.hp -= 1
    b.drop({ x: v.x, z: v.z + dir * (v.d / 2 + 1.05) }, 'medkit')
    const item = b.supplies[0]
    const start = item.z
    for (let i = 0; i < 1.19 / STEP; i++) {
      b.step(neutral())
      expect(hitBox(item, 0, 0, v, 0.49)).toBe(Infinity)
    }
    expect((item.z - start) * dir).toBeGreaterThan(0.75)
    Object.assign(b.player, { x: item.x, z: item.z + dir * 0.61, hp: 38 })
    b.step(neutral())
    expect(b.player.hp).toBe(73)
    expect(b.supplies).toHaveLength(0)
  })
}

test('cases wait for space in inventory, stay synchronized and expire after 24 seconds', () => {
  const b = new Battle(flightDeck())
  const view = new Supplies()
  const [medkit, frag] = view.root.children as InstancedMesh[]
  b.drop(b.player, 'medkit')
  b.drop(b.player, 'frag')
  b.step(neutral())
  expect(b.supplies).toHaveLength(2)
  const [kit] = b.supplies
  expect(hop(kit)).toBeGreaterThan(0)
  kit.time = SUPPLY_TIME - 1
  expect(hop(kit)).toBe(0)
  view.sync(b.supplies)
  expect(medkit.count).toBe(1)
  expect(frag.count).toBe(1)
  b.player.grenades--
  b.step(neutral())
  view.sync(b.supplies)
  expect(frag.count).toBe(0)
  expect(b.player.grenades).toBe(b.kit.capacity)
  kit.time = 0.127
  expect(blinking(kit)).toBe(true)
  view.sync(b.supplies)
  expect(medkit.count).toBe(0)
  for (let n = 0; n < 20; n++) b.step(neutral())
  expect(b.elapsed).toBeLessThan(1)
  expect(b.supplies).toHaveLength(0)
})
