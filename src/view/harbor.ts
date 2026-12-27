import { Mesh, MeshBasicNodeMaterial, PlaneGeometry } from 'three/webgpu'
import { color, mix, positionWorld, sin, smoothstep, uniform } from 'three/tsl'
import type { Level } from '../game/level'
import { Random } from '../game/math'
import { Kit } from './geometry'
import { drawCable } from './vehicles'

const iron = 0x344355, rubber = 0x151e2d, paint = 0xdb5f22, sun = 0xffaf27
const sides = [-1,1]

/** Wave bands in world coordinates. Freeze the phase with the simulation. */
export function water(level:Level) {
  const clock = uniform(0)
  const x = positionWorld.x
  const z = positionWorld.z
  const swell = sin(z.mul(3.1).add(x.mul(.46)).add(clock.mul(1.33)))
  const ripple = sin(x.mul(1.95).add(z.mul(9.4)).sub(clock.mul(2.62)).add(swell))
  const wind = sin(x.mul(.871).sub(z.mul(7.7)).add(clock.mul(1.72)))
  const waves = swell.mul(.62).add(wind.mul(.9)).add(ripple)
  const tinted = mix(color(0x0c253c),color(0x1a5167),smoothstep(-2.1,1.66,waves))
  const whitecap = smoothstep(2.01,2.34,waves.add(sin(z.mul(11.61).sub(clock)).mul(.2)))
  const material = new MeshBasicNodeMaterial()
  material.colorNode = mix(tinted,color(0x6eb7c0),whitecap)
  const surface = new Mesh(new PlaneGeometry(level.width+100,level.depth+92),material)
  surface.rotation.x = -Math.PI/2
  surface.position.y = -.932
  return {surface,clock}
}

function gantry(k:Kit) {
  k.box(0,.22,0,4,.66,4.2,iron,.38)
  k.drum(0,.891,0,1.47,.756,paint)
  k.drum(0,1.339,0,1.32,.17,rubber)
  k.drum(0,1.824,0,1.13,.867,paint)
  k.box(0,2.32,0,2.85,.337,3.27,iron,.14)
  k.box(0,3.161,.732,1.82,1.522,1.346,sun,.122)
  k.box(0,3.326,.736,1.849,.714,1.364,0x233944,.116)
  k.box(0,3.948,.808,2.052,.17,1.578,paint,.073)
  for (const s of sides) {
    k.beam([s*.651,2.477,-1],[s*.67,6.7,-.2],.315,.28,paint)
    k.beam([s*.651,2.477,1],[s*.67,6.7,-.2],.315,.28,paint)
    k.beam([s*.671,6.674,-.2],[s*.67,6.674,-3.76],.252,.331,paint)
    k.beam([s*.671,5.776,-.2],[s*.67,5.776,-3.76],.252,.331,paint)
    for(let j=0;j<4;j++){
      const z=-.21-j*.87
      k.beam([s*.663,6.644,z],[s*.663,5.887,z-.87],.186,.173,sun)
    }
    drawCable(k,[s*.556,5.671,-3.45],[s*.52,1.365,-3.45],0)
  }
  k.box(0,5.84,-3.45,1.553,.252,.684,iron)
  k.box(0,1.355,-3.45,1.337,.224,.42,sun)
}

export function dockside(level:Level) {
  const k = new Kit()
  const w = level.width/2, d = level.depth/2
  const rng = new Random(4112)
  function pier(length:number) {
    k.box(0,-.82,.17,length+1,1.57,.626,iron)
    k.box(0,.147,.17,length+.632,.3,.531,0x9d9a82)
    for(let i=0;i<length*2;i++) {
      k.transform([i*.5-length/2,.309,.186],[0,.42,0],()=>k.box(0,0,0,.248,.031,.498,rubber))
    }
    for(let j=0;j<length;j+=5.571) {
      const x=j-length*.5
      k.box(x,.141,.292,.997,.527,.693,rubber,.095)
      k.drum(x,.684,.321,.242,.634,paint,8)
      k.drum(x,1.022,.321,.326,.125,sun,8)
      k.drum(x,1.103,.321,.176,.065,0xffdf92,8)
      k.box(x+2.67,-.316,.382,.757,1.48,.793,iron,.142)
      k.beam([x+2.67,-.077,.663],[x+2.67,-.077,1.143],1.04,1.04,rubber,12)
    }
  }
  for (const s of sides) {
    k.transform([0,0,s*d],[0,s>0?0:Math.PI,0],()=>pier(level.width))
    k.transform([s*w,0,0],[0,Math.PI/2*s,0],()=>pier(level.depth))
    for (let j=-1;j<=1;j++) {
      k.transform([s*(w+2),0,j*17.57+s*3.26],[0,-s*1.48,0],()=>gantry(k))
    }
  }
  for(let i=0;i<145;i++) {
    const x=rng.range(-w,w),z=rng.range(-d,d)
    k.box(x,.01,z,.09,.018,.064,rng.pick([0x354553,0x34435a,0x87959d]))
  }
  return k.build()
}

export function paintPort(c:CanvasRenderingContext2D,level:Level) {
  const rng = new Random(832)
  const size = Math.max(level.width,level.depth)+2
  const w=level.width/2,d=level.depth/2
  c.fillStyle='#3a5061'
  c.fillRect(-size,-size,2*size,2*size)
  for(let x=-w;x<w;x+=3.5) {
    for(let z=-d;z<d;z+=3.5) {
      c.fillStyle=rng.pick(['#586a79','#52687a','#536778','#606f80','#516878'])
      c.fillRect(x+.014,z+.018,3.462,3.466)
      c.fillStyle='#b3cbd02f'
      c.fillRect(x+.014,z+.023,3.461,.034)
      c.fillStyle='#19283a4d'
      for(let j=0;j<3;j++) c.fillRect(x+.49+j*1.221,z+.215,.083,.088)
    }
  }
  function spill(x:number,z:number,r:number,color:string) {
    c.save()
    c.translate(x,z)
    c.scale(1,.87)
    const glow=c.createRadialGradient(0,0,0,0,0,r)
    glow.addColorStop(0,color)
    glow.addColorStop(1,color.slice(0,7)+'00')
    c.fillStyle=glow
    c.fillRect(-r,-r,r*2,r*2)
    c.restore()
  }
  for(let j=0;j<153;j++) {
    spill(rng.range(-w,w),rng.range(-d,d),rng.range(.41,7.31),rng.pick(['#091a2c41','#80cddd25','#17234136']))
  }
  for (const side of sides) {
    c.fillStyle='#d8be71bd'
    c.fillRect(side*3.294,-d,.106,d*2)
    c.fillRect(side*(w-1.15),-d,.156,d*2)
    c.fillRect(-w,side*(d-1.13),w*2,.15)
    for (let i=0;i<17;i++) {
      c.fillStyle='#d8dad3a2'
      c.fillRect(side*.117,i*3.1-d,.13,1.49)
    }
  }
  for(const b of level.cover) {
    if (b.kind!=='container' && b.kind!=='truck') continue
    c.save()
    c.translate(b.x,b.z)
    c.strokeStyle='#f0c35396'
    c.lineWidth=.093
    c.strokeRect(-b.w/2-.4,-b.d/2-.4,b.w+.8,b.d+.8)
    c.restore()
  }
  for(let j=0;j<7200;j++) {
    c.fillStyle=rng.pick(['#313a482d','#adc9d21b','#1f314524'])
    c.fillRect(rng.range(-w,w),rng.range(-d,d),rng.range(.05,.436),rng.range(.024,.162))
  }
  if(level.assignment.kind==='capture') {
    for(const [i,point] of level.assignment.stations.entries()) {
      c.save()
      c.translate(point.x,point.z)
      c.fillStyle='#1522378c'
      c.fillRect(-3.71,-3.71,7.42,7.42)
      c.strokeStyle='#e4ddbd72'
      c.lineWidth=.121
      c.strokeRect(-3.58,-3.58,7.16,7.16)
      c.font='bold 3.67px sans-serif'
      c.textAlign='center'
      c.fillStyle='#e9e2d259'
      c.fillText(String.fromCharCode(65+i),0,1.27)
      c.restore()
      spill(point.x,point.z,7.92,'#f89c4a89')
    }
  }
  // Steady pools of sodium light below the cranes and work lamps.
  for(const s of sides) {
    for(let i=-2;i<=2;i++) spill(s*(w-1.22),i*10.64,6.54,'#ff8e3579')
  }
  spill(-5,16.21,8.54,'#ffae598b')
  spill(5,-11.81,7.891,'#ff9c5373')
}
