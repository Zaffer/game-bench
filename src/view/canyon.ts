import type { Level } from '../game/level'
import { Random, TAU } from '../game/math'
import { Kit } from './geometry'
import { boulder } from './scenery'
import { drawCable } from './vehicles'
import { scrub } from './planting'

export function paintRoad(c:CanvasRenderingContext2D,level:Level) {
  const r=new Random(316)
  const w=level.width*.5,d=level.depth*.5+16
  c.fillStyle='#bf6c43'
  c.fillRect(-w-32,-d-10,w*2+64,d*2+20)
  for(let i=0;i<1640;i++) {
    const x=r.range(-w-10,w+10),z=r.range(-d,d),rad=r.range(.28,5)
    c.fillStyle=r.pick(['#ed913d29','#ffa75631','#692a261c','#fbd59232','#6621231a'])
    c.beginPath()
    for(let j=0;j<8;j++) {
      const a=j*TAU/8
      c.lineTo(x+Math.cos(a)*rad*r.range(.44,1),z+Math.sin(a)*rad*r.range(.35,.81))
    }
    c.fill()
  }
  c.fillStyle='#894832ae'
  c.fillRect(-5,-d,10,2*d)
  c.fillStyle='#51464a'
  c.fillRect(-4.315,-d,8.63,2*d)
  for (const s of [-1,1]) {
    c.fillStyle='#ffe0a691'
    c.fillRect(s*3.886,-d,.121,2*d)
    c.fillStyle='#ffc441d8'
    c.fillRect(s*.177-.065,-d,.13,2*d)
    for(let j=0;j<480;j++) {
      c.fillStyle=r.pick(['#fc965649','#331f2b47','#ffce9421','#ffad633a'])
      c.fillRect(s*r.range(3.5,5.1)-.21,r.range(-d,d),r.range(.083,.65),r.range(.15,.94))
    }
    for (const wheel of [1.2,3.1]) {
      c.fillStyle='#2e22291f'
      c.fillRect(s*wheel-.28,-d,.56,d*2)
    }
  }
  for(let j=0;j<210;j++) {
    const x=r.range(-4.3,4.3),z=r.range(-d,d)
    c.fillStyle=r.pick(['#231e250e','#2216241e','#fce4be0d'])
    c.fillRect(x,z,r.range(.01,.62),r.range(.14,5.63))
  }
  for(let i=0;i<67;i++) {
    const x=r.range(-4.16,4.16),z=r.range(-d,d)
    c.strokeStyle='#23162077'
    c.lineWidth=r.range(.014,.044)
    c.beginPath()
    c.moveTo(x,z)
    for(let j=1;j<9;j++) {
      c.lineTo(x-j*.204+r.range(-.14,.14),z+j*.124+r.range(-.16,.16))
    }
    c.stroke()
  }
  for (const b of level.cover) {
    if (b.kind!=='gate') continue
    c.save()
    c.translate(0,b.z+2.41)
    c.fillStyle='#fff1c486'
    c.fillRect(-3.844,0,7.688,.24)
    for(let j=-5;j<=5;j++){
      c.save()
      c.translate(j*.654,.73)
      c.rotate(.361)
      c.fillRect(-.14,-.312,.28,.625)
      c.restore()
    }
    c.restore()
  }
}

function pole(k:Kit) {
  k.drum(0,2.64,0,.152,5.28,0x845037,6,.783)
  k.drum(0,.62,0,.282,1.24,0x525153,6,.784)
  k.box(0,4.954,0,.271,.24,1.996,0x4d3432)
  for(const s of [-1,1]) {
    k.drum(0,5.24,s*.737,.125,.426,0x9f9a7b,6)
    k.drum(0,5.316,s*.737,.159,.082,0x423b3b,6)
  }
  k.box(0,3.429,0,.425,.513,.653,0x8e7756)
}

function cactus(k:Kit,rng:Random) {
  const h=rng.range(.739,1.76)
  k.drum(0,h*.5,0,.197,h,0x5b733e,8)
  k.drum(0,h+.086,0,.197,.179,0x6d883b,8,.39)
  for(const s of [-1,1]) {
    const y=h*rng.range(.23,.48)
    k.beam([0,y,0],[s*.386,y+.14,0],.219,.219,0x596736,7)
    k.drum(s*.386,y+h*.22,0,.121,h*.335,0x788437,7,.84)
  }
}

export function cliffs(k:Kit, level:Level, rng:Random) {
  const w=level.width/2,d=level.depth/2
  for(const s of [-1,1]) {
    let i=-d
    while(i<d+5) {
      const h=rng.range(3.41,6.55)
      const x=s*(w+2.6)
      const z=i+rng.range(-1.5,1.5)
      const span=rng.range(4.75,8.13)
      k.transform([x,0,z],[0,rng.range(-.324,.324),0],()=>boulder(k,rng,6.1,span,h))
      k.transform([x+6*s,0,z+1.5],[0,0,0],()=>boulder(k,rng,8.43,8.43,h*1.35))
      k.transform([x+10*s,0,z+3],[0,.235,0],()=>boulder(k,rng,7.51,6.92,h*1.69))
      i+=span*.754
    }
    for(let i=-d;i<d;i+=11) {
      const x=(w+.23)*s
      k.transform([x,0,i],[0,0,0],()=>pole(k))
      if(i+11<d) drawCable(k,[x,5.34,i],[x,5.34,i+11],1.16)
      k.transform([s*(w-.27),0,i+3.84],[0,rng.range(-.5,.5),0],()=>cactus(k,rng))
    }
    for(let i=0;i<33;i++) {
      const x=s*rng.range(5.33,w),z=rng.range(-d,d)
      k.transform([x,0,z],[0,rng.range(-1,1),0],()=>scrub(k,rng,rng.range(.45,.897)))
    }
  }
}
