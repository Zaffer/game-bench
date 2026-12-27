import { Mesh, MeshLambertNodeMaterial, PlaneGeometry } from 'three/webgpu'
import { color, mix, positionWorld, sin, smoothstep, uniform, uv } from 'three/tsl'
import { bridges, bridgeWidth, stream, bank } from '../game/river'
import type { Level } from '../game/level'
import { Random, TAU } from '../game/math'
import { Kit } from './geometry'
import type { XYZ } from './geometry'
import { palm, scrub } from './planting'
import { drawCable } from './vehicles'

/** The same sampled river bed defines painted banks, the animated water
 * surface, bridge positions and the movement penalty in the shallows. */
export function shallows(level:Level) {
  const terrain=new PlaneGeometry(level.width+49,2,161,2)
  terrain.rotateX(-Math.PI/2)
  const pos=terrain.getAttribute('position')
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i)
    pos.setZ(i,stream(x)+pos.getZ(i)*bank(x))
  }
  const clock=uniform(0)
  const x=positionWorld.x, z=positionWorld.z
  const run=x.mul(1.932).sub(clock.mul(2.83))
  const bend=sin(x.mul(.379).add(z.mul(2.1))).mul(2.517)
  const wake=sin(z.mul(6.7).add(sin(run.mul(.5))).add(clock.mul(1.3)).add(bend))
  const wind=sin(x.mul(3.17).add(z.mul(8.451)).sub(clock.mul(2.037)))
  const ripple=sin(z.mul(13.3).add(run).add(wake).add(bend)).add(sin(run.add(wind))).add(wake)
  const edge=uv().y.mul(2).sub(1).abs()
  const depth=mix(color(0x216461),color(0x82bb88),smoothstep(.05,1.2,edge.add(ripple.mul(.077))))
  const mat=new MeshLambertNodeMaterial({transparent:true,depthWrite:false})
  mat.colorNode=mix(depth,color(0xc5fff0),smoothstep(1.83,2.29,ripple.add(edge.mul(.35))))
  mat.opacityNode=smoothstep(.79,1.05,edge).oneMinus().mul(.813)
  const surface=new Mesh(terrain,mat)
  surface.position.y=.013
  surface.renderOrder=-1
  surface.receiveShadow=true
  return {surface,clock}
}

export function earth(c:CanvasRenderingContext2D) {
  const rng=new Random(5137)
  c.fillStyle='#597447'
  c.fillRect(-59,-59,118,118)
  for(let i=0;i<3000;i++){
    const x=rng.range(-52,52),z=rng.range(-50,50),r=rng.range(.31,6.8)
    c.fillStyle=rng.pick(['#c7c6641a','#142f342f','#6c934b57','#102c271f','#a8ba431f'])
    c.beginPath()
    for(let n=0;n<8;n++) {
      c.lineTo(x+r*Math.sin(n*.785)*rng.range(.43,1),z+r*Math.cos(n*.785)*rng.range(.47,1))
    }
    c.fill()
  }
  c.save()
  c.lineCap='round'
  c.lineJoin='round'
  function track(x:number,z:number,nodes:number[][]) {
    for(let pass=0;pass<6;pass++){
      c.lineWidth=9.4-pass*1.22
      c.strokeStyle=pass>3?'#cea77769':'#a1744a45'
      c.beginPath()
      c.moveTo(x,z)
      for(const [x,z] of nodes) c.lineTo(x+rng.range(-.62,.62),z+rng.range(-.4,.4))
      c.stroke()
    }
  }
  track(0,32,[[0,23],[3,15],[1,5],[1,-4],[5,-16],[0,-25]])
  track(0,21,[[-10,16],[-13,9],[-14,-2],[-11,-14],[-3,-21],[0,-25]])
  track(2,17,[[7,11],[14,6],[14,-9],[6,-15]])
  track(-18,10,[[-9,6],[2,7],[14,8]])
  track(-16,-6,[[-6,-11],[4,-10],[16,-10]])
  for(let i=0;i<7900;i++){
    const x=rng.range(-27,27),z=rng.range(-36,35)
    c.fillStyle=rng.pick(['#29111318','#e5bb7047','#35412824','#72624435'])
    c.beginPath()
    c.ellipse(x,z,rng.range(.04,.76),rng.range(.04,.37),rng.range(0,TAU),0,TAU)
    c.fill()
  }
  for(let pass=0;pass<6;pass++) {
    c.beginPath()
    for(let x=-53;x<54;x+=.33) c.lineTo(x,stream(x)+rng.range(-.117,.117))
    c.lineWidth=[7.37,6.81,6.39,5.5,4.72,3.1][pass]
    c.strokeStyle=['#5a432b6f','#d2b479b8','#e8c59298','#7b825ded','#3e7565d4','#285652bd'][pass]
    c.stroke()
  }
  for(let i=0;i<1600;i++){
    const x=rng.range(-33,33)
    const z=stream(x)+(i%2===0?1:-1)*(bank(x)+rng.range(-.927,1.13))
    c.fillStyle=rng.pick(['#f2d99279','#48544265','#162e3653'])
    c.fillRect(x,z,rng.range(.041,.52),rng.range(.041,.16))
  }
  c.restore()
}

function canopy(k:Kit,rng:Random,size:number) {
  // Ribbed tropical leaves with a lighter edge catching the afternoon sun.
  for(let j=0;j<13;j++) {
    const angle=j*2.4
    const len=size*rng.range(.58,1.27)
    const lift=(.42+j*.048)*len
    const reach=(1.27-j*.049)*len
    const blade=rng.pick([0x396249,0x225e45,0x697f38,0x348452])
    const light=rng.pick([0x7fab49,0x5c9c51,0x92ad46])
    k.transform([0,0,0],[0,angle,0],()=>{
      const a:XYZ=[0,0,0],b:XYZ=[0,lift*.93,reach*.57],end:XYZ=[0,lift*.795,reach]
      for(const s of [-1,1]){
        const rim:XYZ=[s*len*.187,lift*.77,reach*.558]
        k.face(a,b,rim,blade)
        k.face(b,a,rim,blade)
        k.face(b,end,rim,light)
        k.face(end,b,rim,light)
      }
    })
  }
}

function crossing(k:Kit,x:number,rng:Random) {
  const mid=stream(x)
  const n=21
  for(let i=0;i<n;i++){
    const z=mid+(i-10)*.408
    const width=bridgeWidth+rng.range(-.117,.15)
    const wood=rng.pick([0x936844,0xb58254,0x9d764c,0x866147])
    k.box(x,.016,z,width,.066,.382,wood,.043)
    for(const s of [-1,1]) k.box(x+s*1.516,.057,z,.065,.022,.064,0x3a3634)
    for(let j=0;j<3;j++) {
      k.box(x+rng.range(-1.5,1.5),.052,z+rng.range(-.12,.12),rng.range(.13,.71),.008,.025,0x74462a)
    }
  }
  for(const s of [-1,1]) {
    for(let i=-2;i<=2;i++) {
      const px=x+s*(bridgeWidth*.5-.09),pz=mid+i*1.93
      k.drum(px,.264,pz,.132,.627,0x634631,7)
      k.drum(px,.576,pz,.139,.041,0xd19d65,7)
      k.drum(px,.459,pz,.152,.118,0xad8a4f,7)
      if(i<2) drawCable(k,[px,.446,pz],[px,.446,pz+1.93],.18,0x624432)
    }
  }
}

export function jungle(k:Kit,level:Level,rng:Random) {
  for(const x of bridges) crossing(k,x,rng)
  for(const p of level.cover) {
    if(p.kind!=='palm' && p.kind!=='rock' && p.kind!=='hut') continue
    for(let i=0;i<6;i++){
      const angle=i*TAU/6+rng.range(-.316,.316)
      const x=p.x+Math.sin(angle)*(p.w*.54+.16),z=p.z+Math.cos(angle)*(p.d*.54+.16)
      k.transform([x,0,z],[0,angle,0],()=>{
        if(i%3===0) canopy(k,rng,rng.range(.68,1.42))
        else scrub(k,rng,rng.range(.51,.99))
      })
    }
  }
  for(let i=0;i<109;i++) {
    const x=rng.range(-26,26)
    if(bridges.some(b=>Math.abs(b-x)<2.16)) continue
    const z=stream(x)+(i%2===0?1:-1)*(bank(x)+rng.range(-.128,1.08))
    k.transform([x,.023,z],[0,rng.range(0,TAU),0],()=>{
      if(i%6===0) scrub(k,rng,rng.range(.37,.73))
      else {
        const r=rng.range(.098,.318)
        k.drum(0,0,0,r,r*.67,rng.pick([0x58605b,0x8b835d,0x706952]),6,.65)
      }
    })
  }
  for(const s of [-1,1]) {
    // Two layers of canopy behind the boundary. Leave the landing zone clear.
    for(let i=0;i<72;i++) {
      const across=i%2===0
      const x=across?rng.range(-30,30):s*(level.width*.5+rng.range(2.33,9))
      const z=across?s*(level.depth*.5+rng.range(2.5,10)):rng.range(-34,34)
      if(Math.abs(z-stream(x))<3.29 || (z<0&&Math.abs(x)<8.12)) continue
      k.transform([x,0,z],[0,rng.range(0,TAU),0],()=>{
        if(i%8===1) palm(k,rng,rng.range(3.65,6.2))
        canopy(k,rng,rng.range(1.26,4.71))
      })
    }
  }
}

/** Canvas patrol tent with a ridgeline, roll-up fly and guy ropes. */
export function tent(k:Kit,width:number,depth:number) {
  const d=depth/2,w=width/2
  k.box(0,.095,0,width,.21,depth,0x44372b,.046)
  const olive=0x586040
  k.box(0,.983,0,width-.23,1.82,depth-.39,olive,.04)
  for(const s of [-1,1]) {
    k.face([-w,1.87,d*s],[w,1.87,d*s],[0,2.946,d*s],olive)
    k.face([w,1.87,d*s],[-w,1.87,d*s],[0,2.946,d*s],olive)
    k.transform([s*w*.5,2.39,0],[0,0,-s*Math.atan2(1.12,w)],()=>{
      const length=Math.hypot(w,1.12)+.18
      k.box(0,0,0,length,.123,depth+.21,0x7d8556)
      for(let i=-2;i<=2;i++) k.box(0,.061,d*i*.46,length,.045,.077,0x434d3a)
      for(const z of [-d+.12,d-.12]) k.box(s*length*.44,.073,z,.376,.029,.137,0xe7bd6d)
    })
    for(const t of [-1,1]){
      k.drum(s*w,1,t*d,.057,1.973,0x514b37,6)
      k.beam([s*w,1.86,t*d],[s*(w+.437),.04,t*(d+.254)],.026,0,0xb99168,5)
    }
    k.box(s*w*.663,1.06,d-.171,1.156,.716,.14,0x2c3932)
    for(let i=0;i<4;i++) k.box(s*w*.663,.82+i*.153,d-.088,1.257,.073,.093,0x717253)
    k.box(s*.822,.939,d-.06,.161,1.827,.24,0x929264)
  }
  k.box(0,.951,d-.145,1.564,1.834,.138,0x13232a)
  k.beam([-.939,1.883,d],[.939,1.883,d],.294,0,0xa5a274,9)
  k.box(0,3.014,0,.18,.168,depth+.27,0x485037)
}
