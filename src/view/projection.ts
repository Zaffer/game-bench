import type { Point } from '../game/math'

// In this orthographic view a metre of height shifts the screen projection
// north by 1/tan(tilt) metres. Use the same plane for aim and occlusion.
export const TILT = Math.PI * 0.307
export const FIRE_HEIGHT = 1.35

// A diagonal dragged on glass should still be diagonal after the camera
// foreshortens depth. Keep the stick's original analog travel and speed.
export function unprojectStick(v: Point): Point {
  if (!v.x || !v.z) return v
  const z = v.z / Math.sin(TILT)
  const scale = Math.hypot(v.x, v.z) / Math.hypot(v.x, z)
  return { x: v.x * scale, z: z * scale }
}
