import { AdditiveBlending, CanvasTexture, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry } from 'three/webgpu'
import type { Level } from '../game/level'
import { Random, TAU } from '../game/math'
import { Kit } from './geometry'
import { attackJet } from './strike'
import { drawCable } from './vehicles'

const sides=[-1,1]

export function paintDeck(c:CanvasRenderingContext2D,level:Level) {
  const rng=new Random(9835)
  const w=level.width*.5,d=level.depth*.5
  const rim='#eeb041c6', white='#d8e7eb99', seam='#0c1a30ac'
  c.fillStyle='#101d2d'
  c.fillRect(-w-.5,-d-.5,w*2+1,d*2+1)
  const halo=(x:number,z:number,rx:number,rz:number,color:string)=>{
    c.save()
    c.translate(x,z)
    c.scale(rx,rz)
    const light=c.createRadialGradient(0,0,0,0,0,1)
    light.addColorStop(0,color)
    light.addColorStop(1,color.slice(0,7)+'00')
    c.fillStyle=light
    c.fillRect(-1,-1,2,2)
    c.restore()
  }
  for(let i=-5;i<5;i++){
    for(let j=-8;j<8;j++){
      const x=i*3.76,z=j*2.24
      c.fillStyle=rng.pick(['#4c5764','#485666','#455664','#48596c','#495763','#565e6c'])
      c.fillRect(x+.023,z+.027,3.726,2.203)
      c.fillStyle='#c0ffff56'
      c.fillRect(x+.056,z+.039,3.641,.024)
      for (const dx of [.159,3.606]){
        for(const dz of [.171,2.089]) {
          c.fillStyle=seam
          c.fillRect(x+dx-.037,z+dz-.037,.08,.08)
        }
      }
    }
  }
  // Recessed catapult channels and safety zones
  for(const side of sides){
    c.save()
    c.scale(side,1)
    c.fillStyle=seam
    c.fillRect(3.506,-d,.451,d*2)
    c.fillRect(15.65,-d,1.43,d*2)
    c.fillStyle='#9aa2ad'
    c.fillRect(3.621,-d,.065,d*2)
    c.fillRect(3.823,-d,.065,d*2)
    c.fillStyle=rim
    c.fillRect(4.34,-d,.155,d*2)
    c.fillRect(15.321,-d,.192,d*2)
    c.fillRect(17.44,-d,.178,d*2)
    for(let z=-d;z<d;z+=1.087){
      c.save()
      c.translate(16.347,z)
      c.rotate(.541)
      c.fillStyle=rim
      c.fillRect(-.658,-.232,1.316,.464)
      c.restore()
    }
    for (const end of sides) {
      c.fillStyle=white
      c.fillRect(5.1,16.11*end,10.05,.093)
      c.fillRect(6.954,8.816*end,3.133,.085)
      for (let j=0;j<5;j++) c.fillRect(5.55+j*.577,14.181*end,.302,end*1.32)
      c.fillStyle='#171f2ac9'
      c.fillRect(10.18,2.643*end,4.39,.62*end)
      c.fillStyle='#e99440ae'
      c.fillRect(10.18,2.831*end,4.39,.211*end)
    }
    c.restore()
    for(let j=-4;j<=4;j++){
      halo(side*4.107,j*3.78,1.273,2.91,'#53f1ff68')
      halo(side*4.107,j*3.78,.341,.583,'#7afcffa8')
      halo(side*4.107,j*3.78+.89,.079,1.618,'#8ceaff93')
    }
    for(const end of sides) {
      halo(side*12.5,end*12.3,6.56,7.488,'#ff7e32aa')
      halo(side*6.1,end*6.89,4.512,3.78,'#ff8e4b9a')
      halo(side*17,end*6.17,4.88,8.6,'#ff74229f')
    }
  }
  c.fillStyle=white
  for(let j=0;j<6;j++) {
    c.fillRect(-.054,4.28+j*2.217,.108,1.085)
  }
  c.font='800 2.6px sans-serif'
  c.textAlign='center'
  c.fillStyle='#f2eddf95'
  c.fillText('07',7.98,12.141)
  c.fillText('07',-7.98,12.141)
  // Naval aviation roundel
  c.strokeStyle=white
  c.lineWidth=.14
  c.beginPath()
  c.arc(0,0,2.237,0,TAU)
  c.stroke()
  c.fillStyle='#e4d6b799'
  c.beginPath()
  for(let j=0;j<10;j++){
    const t=j*TAU/10,r=j%2?.816:1.991
    c.lineTo(Math.sin(t)*r,-Math.cos(t)*r)
  }
  c.fill()
  for(const side of sides){
    for(let j=0;j<3;j++) c.fillRect(side*(2.483-j*.054),j*.35-.356,side*(.936-j*.185),.218)
  }
  // Broken reflections and skid marks
  for(let j=0;j<152;j++) {
    halo(rng.range(-w,w),rng.range(-d,d),rng.range(.3,1.7),rng.range(1,6.74),
      rng.pick(['#8eefff21','#01051536','#080e2446','#e8f9ff27']))
  }
  for(let j=0;j<12420;j++){
    c.fillStyle=rng.pick(['#03162b46','#baccfc28','#2044623a','#fae1d034'])
    c.fillRect(rng.range(-w,w),rng.range(-d,d),rng.range(.06,.538),rng.range(.01,.074))
  }
}

const rail=0x697381, base=0x1b2a39, yellow=0xf99a2e
export function hull(level:Level) {
  const k=new Kit()
  const w=level.width/2,d=level.depth/2
  k.box(0,-.941,0,level.width+.7,1.85,level.depth+1,0x273341)
  function edge(half:number) {
    k.box(0,-.187,0,2*half,.461,.671,base)
    k.box(0,.059,0,2*half,.195,.273,rail)
    const count=Math.ceil(half*.694)
    const step=half*2/count
    for(let j=0;j<=count;j++) {
      const x=-half+j*step
      k.box(x,.509,0,.134,1.041,.134,rail)
      k.box(x,.863,0,.146,.334,.146,yellow)
      k.box(x,1.043,0,.154,.103,.154,0xffe5af)
      if(j<count) for(const y of [.548,.891]) drawCable(k,[x,y,0],[x+step,y,0],.136,rail)
    }
  }
  for(const s of sides) {
    k.transform([0,0,s*(d+.185)],[0,0,0],()=>edge(w))
    k.transform([s*(w+.19),0,0],[0,Math.PI/2,0],()=>edge(d))
    for(let j=-4;j<=4;j++) {
      k.box(s*4.107,.034,j*3.78,.32,.077,.677,base,.046)
      k.box(s*4.107,.074,j*3.78,.166,.066,.484,0x8effff,.039)
    }
    for (const t of sides) {
      // Aircraft elevators outside the active landing area
      const x=9*s,z=t*(d+4.791)
      k.box(x,-.86,z,10.1,1.52,9.61,rail,.314)
      k.box(x,-.167,z,9.76,.187,9.426,0x3b444f)
      for (const edge of sides) {
        k.box(x+4.48*edge,-.069,z,.156,.033,9.213,yellow)
        for (let j=-3;j<=3;j++) {
          k.box(x+j,0,z+4.286*edge,.524,.165,.326,base)
          k.box(x+j,.072,z+4.286*edge,.418,.128,.22,yellow)
        }
      }
    }
  }
  return k.build()
}

export function deckJets(level:Level) {
  const fleet=new Group()
  const shape=attackJet()
  const material=new MeshLambertMaterial({vertexColors:true,side:2})
  for(const s of sides) for(const t of sides){
    const craft=new Mesh(shape,material)
    craft.position.set(9*s,.537,t*(level.depth/2+4.74))
    craft.rotation.y=(t>0?Math.PI:0)+.301*s*t
    craft.castShadow=craft.receiveShadow=true
    fleet.add(craft)
  }
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=96
  const ctx=canvas.getContext('2d')!
  const glow=ctx.createRadialGradient(48,48,0,48,48,48)
  glow.addColorStop(0,'#d5ffffe1')
  glow.addColorStop(.162,'#73e0ff89')
  glow.addColorStop(.423,'#3ac5ff45')
  glow.addColorStop(1,'#428aff00')
  ctx.fillStyle=glow
  ctx.fillRect(0,0,96,96)
  const halo=new MeshBasicMaterial({
    map:new CanvasTexture(canvas),transparent:true,depthWrite:false,blending:AdditiveBlending,
  })
  const plane=new PlaneGeometry(1.63,2.774).rotateX(-Math.PI/2)
  for(const s of sides) for(let j=-4;j<=4;j++){
    const light=new Mesh(plane,halo)
    light.position.set(s*4.107,.114,j*3.78)
    fleet.add(light)
  }
  return fleet
}
