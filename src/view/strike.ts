import { cutaway } from './cutaway'
import type { Point } from '../game/math'
import { Group, Mesh, MeshBasicMaterial, PlaneGeometry, RingGeometry } from 'three/webgpu'
import { STRIKE_COUNT, STRIKE_GAP, STRIKE_START } from '../game/equipment'
import type { Strike } from '../game/battle'
import { Kit } from './geometry'

export function attackJet() {
  const kit = new Kit()
  const light = 0xb5c3c6
  const gray = 0x839598
  const steel = 0x3f5260
  const dark = 0x172933
  const accent = 0xff8627
  kit.transform([0,.06,0],[Math.PI*.5,0,0],()=>{
    kit.lathe(0,0,0,gray,[[-3.2,.41,.5],[-2.452,.54,.71],[1.322,.51,.98],[2.66,.319,1],[3.817,.031,.88]],9,1.11)
    kit.drum(0,3.216,0,.222,.491,dark,9,.46)
  })
  kit.lathe(0,.413,1.457,steel,[[-.235,.379,.633],[.013,.378,.852],[.223,.308,.894],[.329,.146,1]],9,2.912)
  kit.lathe(0,.45,1.56,0x163e53,[[.022,.349,.881],[.207,.296,1],[.317,.156,1]],9,2.714)
  kit.box(.084,.746,1.523,.097,.047,.913,0x78b6ba)
  for (const s of [-1,1]) {
    // Swept wings. Mirror the winding on the port wing.
    kit.transform([0,0,0],[0,0,0],()=>{
      kit.face([.16,.063,1.563],[3.37,0,-.783],[3.37,.021,-1.46],light,[.16,.139,-1.633])
      kit.face([.377,.113,.966],[2.764,.089,-.928],[2.799,.082,-1.416],gray,[.154,.19,-1.551])
      kit.face([.442,.142,-1.952],[1.73,.117,-2.847],[1.73,.142,-3.296],gray,[.433,.167,-3.153])
      kit.box(2.77,.079,-1.102,.216,.115,.642,accent)
      kit.box(3.361,0,-1.093,.087,.173,1.194,steel,.034)
      kit.beam([1.525,-.098,-1.433],[1.525,-.097,.611],.171,.171,steel,8)
      kit.beam([.567,0,-2.888],[.567,0,1.023],.747,.747,steel,8)
      kit.beam([.567,0,1.023],[.567,0,1.076],.653,.653,dark,8)
      kit.beam([.567,0,-3.146],[.567,0,-2.562],.634,.634,dark,8)
      kit.beam([.567,0,-3.19],[.567,0,-3.146],.489,.489,accent,8)
      kit.transform([.698,.689,-2.523],[-.385,0,-.374],()=>{
        kit.box(0,0,0,.133,1.241,1.482,gray,.026,.579)
        kit.box(0,.503,0,.131,.15,.968,accent,.028)
      })
    },[s,1,1])
  }
  return kit.build()
}

/** A pass locks onto a fixed axis at the instant the player calls it in. */
export class StrikeView {
  readonly root = new Group()
  private craft: Mesh
  private skin=cutaway(true)
  private spots: Mesh[] = []
  private beams: Mesh[] = []
  constructor() {
    this.craft = new Mesh(attackJet(),this.skin.material)
    this.craft.castShadow = true
    this.root.add(this.craft)
    const count = STRIKE_COUNT
    const ring = new RingGeometry(1.734,1.805,34).rotateX(-Math.PI/2)
    const line = new PlaneGeometry(.063,count*STRIKE_GAP).rotateX(-Math.PI/2)
    const target = new MeshBasicMaterial({color:0xffaf39,transparent:true,opacity:.91,depthWrite:false})
    for (let i=0; i<count; i++) {
      const circle = new Mesh(ring,target)
      circle.position.set(0,.064,STRIKE_START+i*STRIKE_GAP)
      this.root.add(circle)
      this.spots.push(circle)
    }
    for (const s of [-1,1]) {
      const bar = new Mesh(line,target)
      bar.position.set(s*2.33,.07,STRIKE_START+(count-1)*STRIKE_GAP/2)
      this.root.add(bar)
      this.beams.push(bar)
    }
  }

  sync(player:Point,pass?:Strike) {
    this.root.visible = !!pass
    if (!pass) return
    this.skin.track(player)
    this.root.position.set(pass.x,0,pass.z)
    this.root.rotation.y = pass.yaw
    for (const [i,spot] of this.spots.entries()) {
      spot.visible = i>=pass.hits && pass.time>i*.047
      spot.scale.setScalar(.816+.146*Math.sin(pass.time*12-2*i))
    }
    for (const bar of this.beams) bar.visible = pass.hits===0
    this.craft.position.set(.46,7.68,(pass.time-.71)*46)
    this.craft.rotation.z = -.144+pass.time*.13
  }
}
