import { expect, test } from 'bun:test'
import { placePin } from '../src/ui/placement'

test('a marker clears the portrait radar while preserving the bearing', () => {
  const target = { x: 655, y: -340 }
  const pin = placePin(390, 844, 0.78, target, [{ x: 339, z: 73, w: 79, d: 124 }])
  expect(pin.y).toBeGreaterThan(158)
  expect((pin.x - 195) / (pin.y - 422)).toBeCloseTo((target.x - 195) / (target.y - 422))
  expect(pin.inset).toBeLessThan(1)
})

test('central markers stay fixed when clear of HUD panels', () => {
  const target = { x: 681, y: 423 }
  const pin = placePin(1366, 768, 0.991, target, [{ x: 800, z: 58, w: 250, d: 68 }])
  expect(pin).toEqual({ ...target, inset: 1 })
})
