import {
  CanvasTexture,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three/webgpu'
import type { Group, Mesh } from 'three/webgpu'
import { blinking } from './supplies'
import type { Point } from '../game/math'
import type { Battle, Enemy } from '../game/battle'
import type { Cover } from '../game/level'

/**
 * Software adapters don't have to rasterize the entire outpost twice. Project
 * the sun-facing triangles into a common footprint before uploading the sand.
 * The light points along (26,-36,16). Skip backfaces to avoid winding holes.
 */
export function bakeShadows(c: CanvasRenderingContext2D, meshes: Mesh[]) {
  const mask = document.createElement('canvas')
  mask.width = c.canvas.width
  mask.height = c.canvas.height
  const ctx = mask.getContext('2d', { willReadFrequently: true })!
  ctx.setTransform(c.getTransform())
  for (const mesh of meshes) {
    const pos = mesh.geometry.getAttribute('position')
    const points = new Float32Array(6)
    ctx.fillStyle = '#1e263e'
    ctx.beginPath()
    for (let i = 0; i < pos.count; i += 3) {
      // The scenery is a single mesh. Limit path complexity so the canvas
      // rasterizer never has to intersect a whole valley of overlapping faces.
      if (i && i % 384 === 0) {
        ctx.fill()
        ctx.beginPath()
      }
      for (let j = 0; j < 3; j++) {
        const height = pos.getY(i + j) + mesh.position.y
        points[j * 2] = mesh.position.x + pos.getX(i + j) + (height * 26) / 36
        points[j * 2 + 1] = mesh.position.z + pos.getZ(i + j) + (height * 16) / 36
      }
      const [ax, az, bx, bz, cx, cz] = points
      if ((bx - ax) * (cz - az) >= (bz - az) * (cx - ax)) continue
      ctx.moveTo(ax, az)
      ctx.lineTo(bx, bz)
      ctx.lineTo(cx, cz)
      ctx.closePath()
    }
    ctx.fill()
  }
  c.save()
  c.resetTransform()
  c.globalAlpha = 0.44
  c.drawImage(mask, 0, 0)
  c.restore()
}

/** Mobile and software shadow decals for moving and destructible objects. */
export class FieldShadows {
  readonly mesh: InstancedMesh
  private placement = new Object3D()

  constructor() {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 128
    const c = canvas.getContext('2d')!
    // Darken near contact, taper towards the silhouette.
    c.translate(64, 64)
    c.scale(64, 64)
    const grad = c.createRadialGradient(0, -0.34, 0.08, 0, 0, 1)
    grad.addColorStop(0, '#191620ea')
    grad.addColorStop(0.72, '#171529aa')
    grad.addColorStop(0.9, '#1215338c')
    grad.addColorStop(1, '#16183600')
    c.fillStyle = grad
    c.fillRect(-1, -1, 2, 2)
    const map = new CanvasTexture(canvas)
    map.colorSpace = SRGBColorSpace
    const mat = new MeshBasicMaterial({ map, transparent: true, opacity: 0.856, depthWrite: false })
    const geometry = new PlaneGeometry().rotateX(-Math.PI / 2)
    this.mesh = new InstancedMesh(geometry, mat, 180)
    this.mesh.frustumCulled = false
  }

  private add(pos: Point, size: number, length: number, shift: number, yaw = Math.atan2(26, 16)) {
    if (this.mesh.count >= this.mesh.instanceMatrix.count) return
    const target = this.placement
    target.position.set(pos.x + shift * 0.852, 0.026, pos.z + shift * 0.524)
    target.rotation.y = yaw
    target.scale.set(size, 1, length)
    target.updateMatrix()
    this.mesh.setMatrixAt(this.mesh.count++, target.matrix)
  }

  sync(battle: Battle, objects: Map<Cover, Mesh>, troops: ReadonlyMap<Enemy, { root: Group }>, boarding = 0) {
    this.mesh.count = 0
    const p = battle.player
    if (battle.state !== 'won') this.add(p, 1.653, p.rolling ? 2.1 : 3.145, 0.638)
    if (battle.patrol && battle.state !== 'won') {
      for (const r of battle.patrol.team) this.add(r, 1.49, r.progress === 1 ? 2.65 : 1.99, 0.48)
    }
    for (const e of battle.enemies) this.add(e, e.radius * 3.323, e.radius * 5.981, e.radius * 1.453)
    for (const [e, model] of troops) {
      if (e.hp > 0 || !e.impact) continue
      const scale = e.radius * Math.min(1, (e.impact.time + 0.68 - battle.elapsed - boarding) * 5)
      this.add(model.root.position, scale * 3.25, scale * 5.84, 0.059, e.impact.yaw)
    }
    for (const item of battle.supplies) {
      if (!blinking(item)) this.add(item, 1.098, 1.469, 0.106)
    }
    for (const [b, m] of objects) {
      if ((b.kind === 'engine' || b.kind === 'railgun' || b.kind === 'wreck') && m.visible) {
        this.add(b, 6.91, 10.462, 1.34, Math.PI / 2)
        this.add(b, 5.26, 9.943, 0.23, Math.PI / 2)
      } else if (b.kind === 'carrier') this.add(b, 4.624, 7.257, 0.927)
      else if (b.kind === 'tank' && m.visible) this.add(b, 6.02, 8.077, 0.874)
      else if (b.kind === 'gate' && m.visible) {
        for (let j = -3; j <= 3; j++) this.add({ x: b.x + j, z: b.z }, 1.867, 2.31, 0.521)
      } else if (m.visible && b.maxHp < Infinity) this.add(b, b.w * 1.861, b.d * 2.293, b.w * 0.496)
    }
    this.mesh.instanceMatrix.needsUpdate = true
  }
}
