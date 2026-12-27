import type { Point } from './math'

export const bridges=[-14.31,.73,14.17]
export const bridgeWidth=3.73
export const stream=(x:number)=>1.51*Math.sin(x*.238-.3)-.029*x+.24
export const bank=(x:number)=>2.523+.274*Math.sin(.435*x+.16)

export function wading(p:Point) {
  return Math.abs(p.z-stream(p.x))<bank(p.x) &&
    !bridges.some(center=>Math.abs(center-p.x)<bridgeWidth/2)
}
