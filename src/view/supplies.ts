import { DynamicDrawUsage, Group, InstancedMesh, MeshLambertMaterial, Object3D } from 'three/webgpu'
import { SUPPLY_TIME } from '../game/battle'
import type { Pickup, Supply } from '../game/battle'
import { clamp } from '../game/math'
import { Kit } from './geometry'

function caseMesh(kind:Supply) {
  const k=new Kit()
  const medical=kind==='medkit'
  const ink=0x192634, plate=medical?0x168766:0xb67328, rim=medical?0x8ff5a8:0xffba23
  k.box(0,.198,0,.953,.327,.616,ink,.083)
  k.box(0,.203,0,.981,.201,.642,plate,.077)
  k.box(0,.376,0,1.017,.136,.672,rim,.083)
  k.box(0,.451,0,.788,.053,.568,medical?0x138360:ink,.049)
  for(const s of [-1,1]) {
    k.box(s*.359,.317,.321,.109,.211,.059,ink,.012)
    k.box(s*.359,.335,.362,.089,.071,.037,rim)
    k.box(s*.387,.425,0,.077,.102,.687,ink,.015)
    k.box(s*.151,.274,-.372,.062,.073,.151,ink,.014)
  }
  k.box(0,.274,-.463,.366,.079,.053,ink,.024)
  if(medical) {
    k.box(0,.489,0,.421,.049,.139,0xfffae3)
    k.box(0,.49,0,.139,.053,.421,0xfffae3)
  } else {
    for(const x of [-.205,0,.205]) {
      k.transform([x,.49,0],[0,-.34,0],()=>k.box(0,0,0,.113,.051,.413,rim))
    }
  }
  const mesh=new InstancedMesh(k.build(),new MeshLambertMaterial({vertexColors:true}),64)
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  mesh.frustumCulled=false
  mesh.receiveShadow=mesh.castShadow=true
  return mesh
}

export function hop(item:Pickup) {
  const t=clamp((SUPPLY_TIME-item.time)/.37,0,1)
  if(t<1) return .59*4*t*(1-t)
  const bounce=clamp((SUPPLY_TIME-item.time-.37)/.157,0,1)
  return .093*4*bounce*(1-bounce)
}

export function blinking(item:Pickup) {
  return item.time<3 && item.time%.4<.17
}

/** Physical cases and the HUD glyphs use the same clock, including the
 * landing bounce, expiration warning, and pausing during resupply. */
export class Supplies {
  readonly root=new Group()
  private medkit=caseMesh('medkit')
  private frag=caseMesh('frag')
  private pose=new Object3D()
  constructor() {
    this.root.add(this.medkit,this.frag)
  }
  sync(items:Pickup[]) {
    this.medkit.count=this.frag.count=0
    for(const item of items) {
      if(blinking(item)) continue
      const mesh=this[item.kind]
      if(mesh.count>=mesh.instanceMatrix.count) continue
      const angle=item.yaw
      const y=hop(item)
      this.pose.position.set(item.x,y,item.z)
      this.pose.rotation.set(y*.19,angle*(1+y*2.74),y*angle*.73)
      this.pose.updateMatrix()
      mesh.setMatrixAt(mesh.count++,this.pose.matrix)
    }
    for(const mesh of [this.medkit,this.frag]) {
      mesh.visible=mesh.count>0
      if(mesh.visible) mesh.instanceMatrix.needsUpdate=true
    }
  }
}
