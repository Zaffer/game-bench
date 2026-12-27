import {
  BufferGeometry, CircleGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh,
  MeshBasicMaterial, RingGeometry,
} from 'three/webgpu'
import { EXTRACT_RADIUS, EXTRACTION_TIME } from '../game/battle'
import type { Battle } from '../game/battle'
import { Supplies } from './supplies'
import { TAU } from '../game/math'

const detail = 96
function material(color: number, opacity: number) {
  return new MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,side:DoubleSide})
}

function ring(group:Group, radius:number, width:number, color:number, opacity=1) {
  const geometry = new RingGeometry(radius-width*.5,radius+width*.5,detail,1,-Math.PI/2,TAU)
  geometry.rotateX(Math.PI/2)
  const obj = new Mesh(geometry,material(color,opacity))
  group.add(obj)
  return obj
}

/** World-space decals share the depth buffer with boots, cover and effects. */
export class Markers {
  readonly root = new Group()
  private supplies = new Supplies()
  private player = new Group()
  private pad = new Group()
  private roll: ReturnType<typeof ring>
  private progress: ReturnType<typeof ring>
  private arrow: Mesh<BufferGeometry,MeshBasicMaterial>
  private white = new Color(0xfffadc)
  private cyan = new Color(0x8affed)
  private zones = [this.zone(),this.zone()]
  private glow = material(0x41e4c3,.22)

  private zone() {
    const g=new Group()
    const disk=new Mesh(new CircleGeometry(1,detail),material(0xffab2e,.164))
    disk.rotation.x = -Math.PI/2
    g.add(disk)
    ring(g,1,.019,0xffce52)
    const meter=ring(g,1,.047,0x65ffde)
    meter.renderOrder=4
    this.root.add(g)
    return {g,meter}
  }

  constructor() {
    const border = ring(this.player,.91,.11,0x171824,.72)
    border.renderOrder = 2
    this.roll = ring(this.player,.91,.048,0xfffadc)
    this.roll.renderOrder = 3
    const point = new BufferGeometry()
    point.setAttribute('position',new Float32BufferAttribute([
      -.146,0,.943, 0,0,1.192, .146,0,.943,
    ],3))
    this.arrow = new Mesh(point,material(0xffe9a1,1))
    this.arrow.renderOrder = 4
    this.player.add(this.arrow)
    const zone = new Mesh(new CircleGeometry(EXTRACT_RADIUS,detail),this.glow)
    zone.rotation.x = -Math.PI/2
    this.pad.add(zone)
    const line = ring(this.pad,EXTRACT_RADIUS,.062,0x83ffe4)
    line.renderOrder = 1
    this.progress = ring(this.pad,EXTRACT_RADIUS,.142,0xffface)
    this.progress.renderOrder = 2
    this.root.add(this.player,this.pad,this.supplies.root)
  }

  sync(b: Battle) {
    this.supplies.sync(b.supplies)
    const p = b.player
    this.player.position.set(p.x,.056,p.z)
    this.player.visible = !p.reload
    const color = (p.invulnerable || p.rollCooldown) ? this.cyan : this.white
    this.roll.material.color.copy(color)
    this.arrow.material.color.copy(color)
    this.arrow.rotation.y = p.yaw
    const rollSteps = Math.round((1 - p.rollCooldown/b.kit.cooldown)*detail)
    this.roll.visible = rollSteps > 0
    this.roll.geometry.setDrawRange(0,rollSteps*6)
    const captures=b.orders.markers.filter(m=>m.radius)
    for (let i=0;i<this.zones.length;i++){
      const {g,meter}=this.zones[i]
      const at=captures[i]
      g.visible=!!at
      if(at && at.radius){
        g.position.set(at.x,.041,at.z)
        g.scale.setScalar(at.radius)
        const ticks=Math.round(at.progress*detail)
        meter.visible=ticks>0
        meter.geometry.setDrawRange(0,ticks*6)
      }
    }
    this.pad.visible = b.exfil
    this.pad.position.set(b.level.extract.x,.044,b.level.extract.z)
    const completed = Math.round(b.extraction/EXTRACTION_TIME*detail)
    this.progress.visible = completed > 0
    this.progress.geometry.setDrawRange(0,completed*6)
    this.glow.opacity = .16+.051*Math.sin(b.elapsed*4)
  }
}
