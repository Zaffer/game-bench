import { hitBox } from '../game/math'
import type { Rect } from '../game/math'

/** Clamp the waypoint along its bearing. When the projected endpoint sits
 * under the HUD, walk it back to the first free point along the same ray. */
export function placePin(width: number, height: number, ui: number, at: { x: number; y: number }, panels: Rect[]) {
  const mid = { x: width / 2, z: height / 2 }
  const dx = at.x - mid.x,
    dy = at.y - mid.z
  const side = 35 * ui,
    above = 34 * ui,
    below = 45 * ui
  let t = Math.min(
    1,
    (mid.x - side) / Math.max(0.01, Math.abs(dx)),
    (mid.z - (dy < 0 ? above : below)) / Math.max(0.01, Math.abs(dy)),
  )
  for (let i = 0; i < panels.length; i++) {
    let next = t
    for (const r of panels) {
      const margin = {
        x: r.x,
        z: r.z + (above - below) / 2,
        w: r.w + side * 2,
        d: r.d + above + below,
      }
      const x = mid.x + dx * t,
        z = mid.z + dy * t
      if (Math.abs(x - margin.x) > margin.w * 0.5 || Math.abs(z - margin.z) > margin.d * 0.5) continue
      const hit = hitBox(mid, dx, dy, margin)
      if (hit > 0.05) next = Math.min(next, hit - 0.001)
    }
    if (next === t) break
    t = next
  }
  return { x: mid.x + dx * t, y: mid.z + dy * t, inset: t }
}
