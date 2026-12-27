import { Group, Mesh, MeshLambertMaterial } from 'three/webgpu'
import type { Object3D } from 'three/webgpu'
import type { Cover, Level } from '../game/level'
import { Random } from '../game/math'
import type { Point } from '../game/math'
import { buildCover } from './scenery'
import { surface, dressing } from './terrain'
import { water } from './harbor'

/** Only use for self-contained model trees. Materials may be shared within the tree. */
export function release(root:Object3D) {
  const assets = new Set<{dispose:()=>void}>()
  root.removeFromParent()
  root.traverse(o=>{
    if (o instanceof Mesh) {
      assets.add(o.geometry)
      assets.add(o.material)
      if (o.material.map) assets.add(o.material.map)
    }
  })
  for(const asset of assets) asset.dispose()
}

export class World {
  readonly group = new Group()
  readonly props = new Map<Cover, Mesh>()
  private sea?: ReturnType<typeof water>

  constructor(level:Level, dynamicShadows:boolean) {
    const rng = new Random(685)
    const extras = new Mesh(dressing(level),new MeshLambertMaterial({vertexColors:true}))
    extras.castShadow=extras.receiveShadow=true
    this.group.add(extras)
    const fixed:Mesh[]=[extras]
    for (const b of level.cover) {
      const mesh = new Mesh(buildCover(b,rng),new MeshLambertMaterial({vertexColors:true}))
      mesh.position.set(b.x,0,b.z)
      mesh.castShadow=mesh.receiveShadow=true
      this.props.set(b,mesh)
      if (b.maxHp===Infinity && b.kind!=='carrier') fixed.push(mesh)
      this.group.add(mesh)
    }
    const ground=surface(level,dynamicShadows ? []:fixed)
    ground.receiveShadow=true
    this.group.add(ground)
    if(level.id==='harbor') {
      this.sea=water(level)
      this.group.add(this.sea.surface)
    }
  }

  rebind(level:Level) {
    const meshes = [...this.props.values()]
    this.props.clear()
    level.cover.forEach((b,i)=>this.props.set(b,meshes[i]))
  }

  sync(p:Point, time:number) {
    if(this.sea) this.sea.clock.value=time
    for (const [b,mesh] of this.props) {
      mesh.visible=b.hp>0
      if (b.kind==='carrier') mesh.position.set(b.x,.017*Math.sin(time*25),b.z)
      if (!(mesh.material instanceof MeshLambertMaterial)) continue
      const mat=mesh.material
      mat.emissive.setRGB(b.flash*8,b.flash*4,b.flash*2)
      const edge=b.z-b.d/2-p.z
      const tall=b.kind==='hut'||b.kind==='container'||b.kind==='relay'||b.kind==='rock'||b.kind==='truck'||b.kind==='carrier'||b.kind==='mast'
      const occluded=b.kind==='palm' ? Math.hypot(b.x-p.x,b.z-2.49-p.z)<3.1 :
        tall && Math.abs(p.x-b.x)<b.w/2+.36 &&
        edge>0 && edge<(b.kind==='hut'||b.kind==='relay'||b.kind==='mast'?2.91:1.87)
      if (mat.transparent!==occluded) {
        mat.transparent=occluded
        mat.depthWrite=!occluded
        mat.opacity=occluded?(b.kind==='palm' ? .129 : .16):1
        mat.needsUpdate=true
      }
    }
  }
}
