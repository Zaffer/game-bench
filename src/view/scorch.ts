import {
  CanvasTexture,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three/webgpu'
import type { Level } from '../game/level'
import type { Point } from '../game/math'
import { Random, TAU } from '../game/math'

const limit = 44
function soot() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')!
  const rng = new Random(9327)
  ctx.translate(128, 128)
  const ink = ctx.createRadialGradient(0, 0, 2, 0, 0, 106)
  ink.addColorStop(0, '#14141ee8')
  ink.addColorStop(0.31, '#19141cbd')
  ink.addColorStop(0.58, '#251c2372')
  ink.addColorStop(0.87, '#281f2b18')
  ink.addColorStop(1, '#281f2b00')
  ctx.fillStyle = ink
  ctx.fillRect(-128, -128, 256, 256)
  for (let i = 0; i < 172; i++) {
    const reach = rng.range(33, 118)
    ctx.rotate(rng.range(0, TAU))
    ctx.fillStyle = rng.pick(['#22182340', '#100f1e2b', '#18111963', '#42354643'])
    ctx.beginPath()
    ctx.moveTo(6, -rng.range(2, 6))
    ctx.lineTo(reach, 0)
    ctx.lineTo(reach * rng.range(0.24, 0.74), rng.range(1, 4))
    ctx.fill()
    ctx.fillRect(reach + 3, -2, rng.range(1, 6), rng.range(1, 3))
  }
  ctx.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 642; i++) {
    const r = rng.range(9, 112)
    ctx.rotate(rng.range(0, TAU))
    ctx.fillStyle = '#0000005b'
    ctx.fillRect(r, -0.5, rng.range(1, 6), rng.range(0.49, 2.5))
  }
  const texture = new CanvasTexture(c)
  texture.colorSpace = SRGBColorSpace
  return texture
}

/** Ring buffer of ground marks. Once set, decals don't require a per-frame
 * texture upload, and no marks survive a new deployment. */
export class Scorch {
  readonly mesh = new InstancedMesh(
    new PlaneGeometry().rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ map: soot(), opacity: 0.926, transparent: true, depthWrite: false }),
    limit,
  )
  private slot = 0
  private random = new Random(6182)
  private pose = new Object3D()

  constructor() {
    this.mesh.count = 0
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = -2
  }

  clear() {
    this.slot = this.mesh.count = 0
  }

  mark(point: Point, radius: number, level: Level) {
    const { x, z } = point
    const space = Math.min(level.width / 2 - Math.abs(x), level.depth / 2 - Math.abs(z))
    if (space <= 0) return
    const deck = level.id === 'deck' || level.id === 'harbor'
    const size = Math.min(radius * 1.75, deck ? space * 1.97 : Infinity)
    if (size < 0.57) return
    this.pose.position.set(x, 0.013, z)
    this.pose.rotation.y = this.random.range(0, TAU)
    this.pose.scale.set(size, 1, size * this.random.range(0.82, 1))
    this.pose.updateMatrix()
    this.mesh.setMatrixAt(this.slot, this.pose.matrix)
    this.slot = (this.slot + 1) % limit
    this.mesh.count = Math.min(limit, this.mesh.count + 1)
    this.mesh.instanceMatrix.needsUpdate = true
  }
}
