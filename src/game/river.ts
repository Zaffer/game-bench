import type { Point } from './math'

export const bridges = [-14.31, 0.73, 14.17]
export const bridgeWidth = 3.73
export const stream = (x: number) => 1.51 * Math.sin(x * 0.238 - 0.3) - 0.029 * x + 0.24
export const bank = (x: number) => 2.523 + 0.274 * Math.sin(0.435 * x + 0.16)

export function wading(p: Point) {
  return (
    Math.abs(p.z - stream(p.x)) < bank(p.x) && !bridges.some((center) => Math.abs(center - p.x) < bridgeWidth / 2)
  )
}
