import { Random, TAU } from '../game/math'
import type { Level } from '../game/level'
import type { Kit } from './geometry'

const ice=0xcfebfa, snow=0xf6ffff

/** Broken layers of frost and compressed tracks across the apron. */
export function paintSummit(c:CanvasRenderingContext2D) {
  const rng=new Random(803)
  c.fillStyle='#afc3d2'
  c.fillRect(-50,-50,100,100)
  const patch=(x:number,z:number,w:number,d:number,fill:string)=>{
    c.beginPath()
    for(let j=0;j<13;j++){
      const a=TAU*j/13
      const f=rng.range(.69,1)
      c.lineTo(x+Math.sin(a)*w*f,z+Math.cos(a)*d*f)
    }
    c.fillStyle=fill
    c.fill()
  }
  for(let i=0;i<1680;i++){
    const w=rng.range(.557,7.2)
    const color=rng.pick(['#f5feff26','#7e95b31b','#dafaff57','#e4f2ff47'])
    patch(rng.range(-35,35),rng.range(-35,35),w,w*rng.range(.23,.75),color)
  }
  // Slabs, expansion joints, guide stripes and wind-drifted snow
  for(let i=-3;i<3;i++) for(let j=-3;j<3;j++){
    const x=i*3.62, z=j*3.62-1.66
    c.fillStyle='#3e5267a1'
    c.fillRect(x,z,3.62,3.62)
    c.fillStyle=rng.pick(['#738294ee','#718294d4','#707f91e6','#788694f3'])
    c.fillRect(x+.037,z+.033,3.546,3.55)
    for (const dx of [.18,3.44]) for (const dz of [.18,3.44]) {
      c.fillStyle='#3b475cc4'
      c.fillRect(x+dx-.051,z+dz-.051,.102,.102)
    }
  }
  for(const s of [-1,1]){
    c.fillStyle='#efcf75ab'
    c.fillRect(s*3.42-.08,-11.54,.16,19.7)
    for(let j=-9;j<6;j+=3.39) c.fillRect(6.62*s-.071,j,.142,1.743)
    for(let i=0;i<70;i++){
      const x=s*rng.range(9.6,12), z=rng.range(-14,10)
      patch(x,z,rng.range(.8,3.7),rng.range(.47,1.5),'#d6ecff78')
    }
    for(const z of [-12,8.6]){
      for(let i=0;i<7;i++){
        c.save()
        c.translate(s*(4.2+i*.781),z)
        c.rotate(-s*.51)
        c.fillStyle='#ffd975c0'
        c.fillRect(-.194,-.354,.388,.708)
        c.restore()
      }
    }
  }
  for(let i=0;i<3600;i++){
    const x=rng.range(-19,19),z=rng.range(-24,24)
    const tint=rng.pick(['#c8d1e25a','#e3efff42','#7d8ea223'])
    patch(x,z,rng.range(.1,1.12),rng.range(.05,.32),tint)
  }
  for(const s of [-1,1]){
    c.fillStyle='#172e4639'
    c.fillRect(1.789*s-.39,-12.3,.78,20.2)
    for(let z=-12.21;z<7.72;z+=.263){
      c.fillStyle='#12293e65'
      c.fillRect(1.789*s-.338,z,.676,.143)
    }
    for(let z=11;z<23;z+=.28){
      const x=s*1.32+(z-12)*.105
      c.fillStyle='#4665905c'
      c.fillRect(x-.24,z,.48,.117)
      c.fillStyle='#efebffc3'
      c.fillRect(x-.24,z+.13,.48,.045)
    }
  }
}

export function pine(k:Kit,rng:Random,h:number) {
  k.drum(0,h*.251,0,h*.062,h*.58,0x4b4450,7,.841)
  k.drum(0,.064,0,h*.206,.28,ice,7,.68)
  for(let i=0;i<4;i++){
    const w=(.303-.04*i)*h
    const color=rng.pick([0x274558,0x386760,0x314f54,0x2f6268])
    k.transform([0,(.18+.163*i)*h,0],[0,rng.range(0,6),0],()=>{
      k.lathe(0,0,0,color,[[-.043*h,.63*w,.49],[.014*h,w,.71],[.309*h,.234*w,1]],8)
      k.lathe(0,0,0,ice,[[.072*h,.784*w,.74],[.123*h,.746*w,.91],[.306*h,.21*w,1]],8)
      if(i===3) k.drum(0,.227*h,0,w*.673,.261*h,snow,8,.035)
    })
  }
}

export function glacier(k:Kit,rng:Random,w:number,d:number,h:number) {
  k.lathe(0,0,0,0x566478,[
    [-.302,w*.506,.65],[h*.313,w*.546,.75],[h*.69,w*.418,.967],[h*.871,w*.42,1],
  ],7,d/w)
  k.lathe(0,0,0,ice,[[h*.67,w*.439,.767],[h*.915,w*.435,.949],[h,w*.327,1]],7,d/w)
  for (const s of [-1,1]) {
    k.drum(.401*w*s,h*.155,d*rng.range(-.221,.173),w*.196,.433*h,0x788197,7,.789)
  }
}

export function ridgeline(k:Kit,rng:Random,level:Level) {
  const w=level.width/2,d=level.depth/2
  for(let i=0;i<142;i++) {
    const x=rng.range(-w-10,w+10),z=rng.range(-d-11,d+13)
    if(Math.abs(x)<w+1.72 && Math.abs(z)<d+5.4) continue
    k.transform([x,0,z],[0,rng.range(0,3),0],()=>{
      if(i%3===0) glacier(k,rng,5.44,5.87,rng.range(1,3.1))
      else pine(k,rng,rng.range(3.6,6.71))
    })
  }
  for(let i=0;i<152;i++){
    const x=rng.range(-w,w),z=rng.range(-d,d)
    if(Math.abs(x)<10 && z>-13 && z<10) continue
    for(let j=0;j<5;j++){
      const r=rng.range(.055,.223)
      k.drum(x+rng.range(-.8,.8),.018,z+rng.range(-.336,.336),r,r,rng.pick([ice,snow,0x99adbc]),6,.669)
    }
  }
}
