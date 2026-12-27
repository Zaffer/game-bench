import { expect, test } from 'bun:test'
import { Euler, Vector3 } from 'three/webgpu'
import { operations } from '../src/game/level'
import { approach, fuselage } from '../src/view/airlift'
import { TILT } from '../src/view/projection'

test('the extraction helicopter never covers a soldier along the north perimeter', () => {
  const geometry = fuselage()
  const hull = geometry.getAttribute('position')
  const rotation = new Euler()
  const position = new Vector3()
  const tan = Math.tan(TILT)
  // A heavy standing at the edge can project nearly 1.6m past it.
  const heavy = 3.1 / tan - 0.64
  for (const create of operations) {
    const level = create()
    let nearest = Infinity
    for (let tick = 0; tick < 180; tick++) {
      const pose = approach(level, tick * 0.081)
      rotation.set(pose.pitch, pose.yaw, pose.bank, 'YXZ')
      for (let i = 0; i < hull.count; i++) {
        position.fromBufferAttribute(hull, i).applyEuler(rotation)
        const groundZ = pose.z + position.z - (pose.y + position.y) / tan
        nearest = Math.min(nearest, -level.depth / 2 - groundZ)
      }
    }
    expect(nearest).toBeGreaterThan(heavy)
  }
  geometry.dispose()
})

import { rigLines } from '../src/view/airlift'
import { Random } from '../src/game/math'
import type { Point } from '../src/game/math'

test('three simultaneous winch paths never cross in screen space at hookup', () => {
  const random = new Random(134)
  const anchors = [
    { x: 0, z: -5.36 },
    { x: -1.13, z: -5.67 },
    { x: 1.81, z: -5.2 },
  ]
  const side = (a: Point, b: Point, p: Point) => (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x)
  const crosses = (a: Point, b: Point, c: Point, d: Point) =>
    side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0
  const connected = new Set<string>()
  for (let run = 0; run < 500; run++) {
    const crew = anchors.map(() => ({ x: random.range(-3.3, 3.3), z: random.range(-2.9, 2.9) }))
    const match = rigLines(anchors, crew)
    connected.add(match.join(','))
    expect(new Set(match).size).toBe(3)
    for (let i = 0; i < 2; i++)
      for (let j = i + 1; j < 3; j++) {
        expect(crosses(anchors[i], crew[match[i]], anchors[j], crew[match[j]])).toBe(false)
      }
  }
  expect(connected.size).toBe(6)
})
