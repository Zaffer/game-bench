import { DoubleSide, FrontSide, MeshLambertNodeMaterial, Vector2 } from 'three/webgpu'
import type { NodeMaterial } from 'three/webgpu'
import { interleavedGradientNoise, positionWorld, screenCoordinate, smoothstep, uniform, vec2 } from 'three/tsl'
import type { Point } from '../game/math'
import { TILT } from './projection'

/** Dither only the portion of a vehicle covering the operator. A per-pixel
 * mask preserves depth between overlapping faces of the barrel and turret,
 * and leaves the rest of the aircraft or tank fully opaque. */
export function cutaway(doubleSided = false) {
  const material = new MeshLambertNodeMaterial({
    vertexColors: true,
    side: doubleSided ? DoubleSide : FrontSide,
  })
  return { material, track: revealOperator(material) }
}

export function revealOperator(material: NodeMaterial, inner = 0.83, outer = 1.52, density = 1) {
  const center = uniform(new Vector2())
  const projected = vec2(
    positionWorld.x,
    positionWorld.z.mul(Math.sin(TILT)).sub(positionWorld.y.mul(Math.cos(TILT))),
  )
  const radius = projected.sub(center).length()
  const coverage = smoothstep(inner, outer, radius).mul(density)
  material.maskNode = interleavedGradientNoise(screenCoordinate).lessThan(coverage)
  return (p: Point) => {
    center.value.set(p.x, p.z * Math.sin(TILT) - 1.14 * Math.cos(TILT))
  }
}
