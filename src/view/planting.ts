import { Random, TAU } from '../game/math'
import { Kit } from './geometry'
import type { XYZ } from './geometry'

/** Folded, split palm leaves in alternating whorls around a curved trunk. */
export function palm(k:Kit, rng:Random, h:number) {
  const angle = rng.range(0,TAU)
  const lean = rng.range(.23,.81)
  const dx = Math.sin(angle)*lean, dz = Math.cos(angle)*lean
  const knot = (t:number):XYZ=>[dx*t*t,h*t,dz*t*t]
  const sections = Math.floor(2.1*h)
  for(let i=0;i<sections;i++) {
    const t=i/sections, p=knot(t), q=knot(t+1/sections)
    const r=.223-.096*t
    k.beam(p,q,r*2,r*2,rng.pick([0x765238,0x97633d,0x865435]),7)
    k.drum(...q,r*1.132,.142,0x553c2c,7,.86)
  }
  k.transform([dx,h,dz],[0,angle,0],()=>{
    for (let i=0;i<15;i++) {
      const layer = Math.floor(i/5)
      const length = rng.range(1.714,2.384) * h/4.81 * (1 - .083*layer)
      const width = length*rng.range(.139,.19)
      const rise = -.325 + layer * .37
      const mid = [0x4e5b30,0x6b803c,0x92a542][layer]
      const bright = [0x837e37,0x92983c,0xaab847][layer]
      k.transform([0,layer*.123,0],[0,i*TAU/5+layer*1.831+rng.range(-.215,.215),0],()=>{
        const node = (t:number, side=0):XYZ=>[
          side*width * Math.sin(Math.PI*t),
          length * (t*rise + .271*Math.sin(Math.PI*t)) - Math.abs(side)*width*.392,
          t*length,
        ]
        for(let j=0;j<6;j++) {
          const a=j/6,b=(j+1)/6
          const notch = (j>1 && j<5) ? rng.range(.014,.051):0
          k.face(node(a),node(b),node(Math.min(1,b+.081-notch),1),bright,node(a+.054,1))
          k.face(node(a),node(a+.065,-1),node(Math.min(1,b+.075-notch),-1),mid,node(b))
          k.face(node(b),node(a),node(a+.054,1),0x48502e,node(Math.min(1,b+.081-notch),1))
          k.face(node(b),node(Math.min(1,b+.075-notch),-1),node(a+.065,-1),0x39432c,node(a))
        }
      })
    }
  })
}

export function scrub(k:Kit,rng:Random,r:number) {
  for (let i=0;i<13;i++) {
    const t=i*2.4
    const length = r * rng.range(.72,1.21)
    const spread = (.52+.48*Math.sin(i))*length
    const tip:XYZ = [Math.sin(t)*spread, Math.sqrt(Math.max(.1,length*length-spread*spread)),Math.cos(t)*spread]
    const right:XYZ = [.161*r*Math.cos(t),.113,-.161*r*Math.sin(t)]
    const left:XYZ = [-right[0],.113,-right[2]]
    const origin:XYZ = [0,-.016,0]
    k.face(origin,tip,right,rng.pick([0x526138,0x778942,0x9c9c4e]))
    k.face(origin,left,tip,rng.pick([0x626d3d,0x919842,0xb0a251]))
    k.face(origin,tip,left,0x505432)
    k.face(origin,right,tip,0x505432)
  }
}
