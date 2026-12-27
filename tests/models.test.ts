import { expect, test } from 'bun:test'
import { Vector3 } from 'three/webgpu'
import type { Loadout } from '../src/game/equipment'
import { weapons } from '../src/game/equipment'
import { carriedWeapon, displayWeapon } from '../src/view/arsenal'
import { operations } from '../src/game/level'
import { Random } from '../src/game/math'
import { buildCover } from '../src/view/scenery'

test('every primary is centered for inspection and fits the operator rig', () => {
  for (const name of Object.keys(weapons) as Loadout[]) {
    const preview = displayWeapon(name)
    const center = preview.boundingBox!.getCenter(new Vector3())
    expect(center.length()).toBeLessThan(0.0001)
    const field = carriedWeapon(name)
    const limits = field.boundingBox!
    expect(limits.min.z).toBeCloseTo(0, 3)
    expect(limits.max.z).toBeGreaterThan(1.15)
    expect(limits.max.z).toBeLessThan(1.92)
    expect(limits.min.y).toBeGreaterThan(-0.65)
    for (const attr of ['normal', 'position', 'color']) {
      expect([...field.getAttribute(attr).array].every(Number.isFinite)).toBe(true)
    }
  }
})

test('each collidable object has a nonempty render mesh with matching vertex colors', () => {
  const rng = new Random(131)
  for (const create of operations) {
    const level = create()
    for (const b of level.cover) {
      const geometry = buildCover(b, rng, level.id)
      const count = geometry.getAttribute('position').count
      expect(count).toBeGreaterThan(0)
      expect(geometry.getAttribute('color').count).toBe(count)
      expect(geometry.boundingSphere!.radius).toBeGreaterThan(0)
    }
  }
})

import { infantry, operator } from '../src/view/troops'
import { Box3, Mesh } from 'three/webgpu'
import { outfits } from '../src/progress'

test('all issued outfits fit the player rig, carry each weapon and have valid mesh attributes', () => {
  for (const outfit of outfits)
    for (const loadout of Object.keys(weapons) as Loadout[]) {
      const { root } = operator(loadout, outfit)
      const size = new Box3().setFromObject(root).getSize(new Vector3())
      expect(size.y).toBeGreaterThan(2.1)
      expect(size.y).toBeLessThan(2.5)
      expect(size.x).toBeLessThan(1.6)
      root.traverse((mesh) => {
        if (!(mesh instanceof Mesh)) return
        for (const attr of ['normal', 'position', 'color']) {
          expect([...mesh.geometry.getAttribute(attr).array].every(Number.isFinite)).toBe(true)
        }
      })
    }
})

test('infantry share parts but keep their own flash state and lifetime', () => {
  const a = infantry('heavy'),
    b = infantry('heavy'),
    c = infantry('sniper')
  function parts(unit: typeof a) {
    const meshes: Mesh[] = []
    unit.root.traverse((node) => {
      if (node instanceof Mesh) meshes.push(node)
    })
    return meshes
  }
  const first = parts(a),
    second = parts(b),
    last = parts(c)
  expect(first.length).toBeGreaterThan(0)
  let disposed = 0
  for (const [i, mesh] of first.entries()) {
    expect(mesh.geometry).toBe(second[i].geometry)
    expect(mesh.geometry).not.toBe(last[i].geometry)
    expect(mesh.material).not.toBe(second[i].material)
    mesh.geometry.addEventListener('dispose', () => disposed++)
  }
  a.material.addEventListener('dispose', () => disposed++)
  a.retire()
  expect(disposed).toBe(1)
  b.retire()
  c.retire()
})
