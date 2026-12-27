import { expect, test } from 'bun:test'
import { Vector3 } from 'three/webgpu'
import type { Loadout } from '../src/game/equipment'
import { weapons } from '../src/game/equipment'
import { carriedWeapon, displayWeapon } from '../src/view/arsenal'
import { operations } from '../src/game/level'
import { Random } from '../src/game/math'
import { buildCover } from '../src/view/scenery'

test('every primary is centered for inspection and fits the operator rig',()=>{
  for(const name of Object.keys(weapons) as Loadout[]) {
    const preview=displayWeapon(name)
    const center=preview.boundingBox!.getCenter(new Vector3())
    expect(center.length()).toBeLessThan(.0001)
    const field=carriedWeapon(name)
    const limits=field.boundingBox!
    expect(limits.min.z).toBeCloseTo(0,3)
    expect(limits.max.z).toBeGreaterThan(1.15)
    expect(limits.max.z).toBeLessThan(1.92)
    expect(limits.min.y).toBeGreaterThan(-.65)
    for (const attr of ['normal','position','color']) {
      expect([...field.getAttribute(attr).array].every(Number.isFinite)).toBe(true)
    }
  }
})

test('each collidable object has a nonempty render mesh with matching vertex colors',()=>{
  const rng=new Random(131)
  for(const create of operations) {
    const level=create()
    for(const b of level.cover){
      const geometry=buildCover(b,rng,level.id==='summit')
      const count=geometry.getAttribute('position').count
      expect(count).toBeGreaterThan(0)
      expect(geometry.getAttribute('color').count).toBe(count)
      expect(geometry.boundingSphere!.radius).toBeGreaterThan(0)
    }
  }
})
