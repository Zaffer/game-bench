import {
  BufferGeometry,
  CircleGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  InstancedMesh,
  Object3D,
  DynamicDrawUsage,
} from 'three/webgpu'
import { EXTRACT_RADIUS } from '../game/battle'
import type { Battle } from '../game/battle'
import { Supplies } from './supplies'
import { TAU, distance, angle, lerp } from '../game/math'

const detail = 96
function material(color: number, opacity: number) {
  return new MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, side: DoubleSide })
}

function ring(group: Group, radius: number, width: number, color: number, opacity = 1) {
  const geometry = new RingGeometry(radius - width * 0.5, radius + width * 0.5, detail, 1, -Math.PI / 2, TAU)
  geometry.rotateX(Math.PI / 2)
  const obj = new Mesh(geometry, material(color, opacity))
  group.add(obj)
  return obj
}

/** March the chevrons from a fixed endpoint. Measuring from the moving
 * operator would make every turn slide back and forth as they walk. */
class Trail {
  readonly root = new Group()
  private destination = ring(this.root, 0.52, 0.078, 0x82f3ff)
  private instance = new Object3D()
  private steps: InstancedMesh<BufferGeometry, MeshBasicMaterial>

  constructor() {
    const geometry = new BufferGeometry()
    geometry.setAttribute(
      'position',
      new Float32BufferAttribute(
        [-0.238, 0, -0.19, 0, 0, 0.024, 0.238, 0, -0.19, -0.238, 0, -0.006, 0, 0, 0.215, 0.238, 0, -0.006],
        3,
      ),
    )
    geometry.setIndex([0, 1, 3, 3, 1, 4, 1, 2, 4, 4, 2, 5])
    this.steps = new InstancedMesh(geometry, material(0x82f3ff, 0.825), 100)
    this.steps.frustumCulled = false
    this.steps.instanceMatrix.setUsage(DynamicDrawUsage)
    this.steps.renderOrder = 2
    this.root.add(this.steps)
  }

  sync(b: Battle) {
    const end = b.trail.at(-1)
    this.root.visible = !!end
    if (!end) return
    const tint = b.level.id === 'summit' ? 0x08617e : 0x82f3ff
    this.steps.material.color.setHex(tint)
    this.destination.material.color.setHex(tint)
    this.destination.position.set(end.x, 0.061, end.z)
    this.destination.scale.setScalar(1 + 0.133 * Math.sin(b.elapsed * 4))
    const mesh = this.steps,
      step = this.instance
    let offset = 1.68 - ((b.elapsed * 1.491) % 1.28)
    mesh.count = 0
    for (let i = b.trail.length - 1; i >= 0; i--) {
      const from = i ? b.trail[i - 1] : b.player,
        to = b.trail[i]
      const length = distance(from, to)
      step.rotation.y = angle(from, to)
      while (offset < length && mesh.count < mesh.instanceMatrix.count) {
        const x = lerp(to.x, from.x, offset / length),
          z = lerp(to.z, from.z, offset / length)
        if (distance(b.player, { x, z }) > 1.31) {
          step.position.set(x, 0.06, z)
          step.updateMatrix()
          mesh.setMatrixAt(mesh.count++, step.matrix)
        }
        offset += 1.28
      }
      offset -= length
    }
    mesh.instanceMatrix.needsUpdate = true
  }
}

/** World-space decals share the depth buffer with boots, cover and effects. */
export class Markers {
  readonly root = new Group()
  private supplies = new Supplies()
  private trail = new Trail()
  private player = new Group()
  private pad = new Group()
  private roll: ReturnType<typeof ring>
  private progress: ReturnType<typeof ring>
  private arrow: Mesh<BufferGeometry, MeshBasicMaterial>
  private white = new Color(0xfffadc)
  private cyan = new Color(0x8affed)
  private zones = [this.zone(), this.zone()]
  private glow = material(0x41e4c3, 0.22)

  private zone() {
    const g = new Group()
    const disk = new Mesh(new CircleGeometry(1, detail), material(0xffab2e, 0.164))
    disk.rotation.x = -Math.PI / 2
    g.add(disk)
    ring(g, 1, 0.019, 0xffce52)
    const meter = ring(g, 1, 0.047, 0x65ffde)
    meter.renderOrder = 4
    this.root.add(g)
    return { g, meter }
  }

  constructor() {
    const border = ring(this.player, 0.91, 0.11, 0x171824, 0.72)
    border.renderOrder = 2
    this.roll = ring(this.player, 0.91, 0.048, 0xfffadc)
    this.roll.renderOrder = 3
    const point = new BufferGeometry()
    point.setAttribute('position', new Float32BufferAttribute([-0.146, 0, 0.943, 0, 0, 1.192, 0.146, 0, 0.943], 3))
    this.arrow = new Mesh(point, material(0xffe9a1, 1))
    this.arrow.renderOrder = 4
    this.player.add(this.arrow)
    const zone = new Mesh(new CircleGeometry(EXTRACT_RADIUS, detail), this.glow)
    zone.rotation.x = -Math.PI / 2
    this.pad.add(zone)
    const line = ring(this.pad, EXTRACT_RADIUS, 0.062, 0x83ffe4)
    line.renderOrder = 1
    this.progress = ring(this.pad, EXTRACT_RADIUS, 0.142, 0xffface)
    this.progress.renderOrder = 2
    this.root.add(this.player, this.pad, this.supplies.root, this.trail.root)
  }

  sync(b: Battle) {
    this.supplies.sync(b.supplies)
    this.trail.sync(b)
    const p = b.player
    this.player.position.set(p.x, 0.056, p.z)
    this.player.visible = !p.reload
    const color = p.invulnerable || p.rollCooldown ? this.cyan : this.white
    this.roll.material.color.copy(color)
    this.arrow.material.color.copy(color)
    this.arrow.rotation.y = p.yaw
    const rollSteps = Math.round((1 - p.rollCooldown / b.kit.cooldown) * detail)
    this.roll.visible = rollSteps > 0
    this.roll.geometry.setDrawRange(0, rollSteps * 6)
    const captures = b.orders.markers.filter((m) => m.radius)
    for (let i = 0; i < this.zones.length; i++) {
      const { g, meter } = this.zones[i]
      const at = captures[i]
      g.visible = !!at
      if (at && at.radius) {
        g.position.set(at.x, 0.041, at.z)
        g.scale.setScalar(at.radius)
        const ticks = Math.round(at.progress * detail)
        meter.visible = ticks > 0
        meter.geometry.setDrawRange(0, ticks * 6)
      }
    }
    this.pad.visible = b.exfil
    this.pad.position.set(b.level.extract.x, 0.044, b.level.extract.z)
    const completed = Math.round((b.extraction / b.extractionTime) * detail)
    this.progress.visible = completed > 0
    this.progress.geometry.setDrawRange(0, completed * 6)
    this.glow.opacity = 0.16 + 0.051 * Math.sin(b.elapsed * 4)
  }
}
