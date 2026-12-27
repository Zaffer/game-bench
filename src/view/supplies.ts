import { DynamicDrawUsage, Group, InstancedMesh, MeshLambertMaterial, Object3D } from 'three/webgpu'
import { SUPPLY_TIME } from '../game/battle'
import type { Pickup, Supply } from '../game/battle'
import { clamp } from '../game/math'
import { Kit } from './geometry'

function caseMesh(kind: Supply) {
  const k = new Kit()
  const medical = kind === 'medkit'
  const ink = 0x192634,
    plate = medical ? 0x168766 : 0xb67328,
    rim = medical ? 0x8ff5a8 : 0xffba23
  k.box(0, 0.198, 0, 0.953, 0.327, 0.616, ink, 0.083)
  k.box(0, 0.203, 0, 0.981, 0.201, 0.642, plate, 0.077)
  k.box(0, 0.376, 0, 1.017, 0.136, 0.672, rim, 0.083)
  k.box(0, 0.451, 0, 0.788, 0.053, 0.568, medical ? 0x138360 : ink, 0.049)
  for (const s of [-1, 1]) {
    k.box(s * 0.359, 0.317, 0.321, 0.109, 0.211, 0.059, ink, 0.012)
    k.box(s * 0.359, 0.335, 0.362, 0.089, 0.071, 0.037, rim)
    k.box(s * 0.387, 0.425, 0, 0.077, 0.102, 0.687, ink, 0.015)
    k.box(s * 0.151, 0.274, -0.372, 0.062, 0.073, 0.151, ink, 0.014)
  }
  k.box(0, 0.274, -0.463, 0.366, 0.079, 0.053, ink, 0.024)
  if (medical) {
    k.box(0, 0.489, 0, 0.421, 0.049, 0.139, 0xfffae3)
    k.box(0, 0.49, 0, 0.139, 0.053, 0.421, 0xfffae3)
  } else {
    for (const x of [-0.205, 0, 0.205]) {
      k.transform([x, 0.49, 0], [0, -0.34, 0], () => k.box(0, 0, 0, 0.113, 0.051, 0.413, rim))
    }
  }
  const mesh = new InstancedMesh(k.build(), new MeshLambertMaterial({ vertexColors: true }), 64)
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  mesh.frustumCulled = false
  mesh.receiveShadow = mesh.castShadow = true
  return mesh
}

export function hop(item: Pickup) {
  const t = clamp((SUPPLY_TIME - item.time) / 0.37, 0, 1)
  if (t < 1) return 0.59 * 4 * t * (1 - t)
  const bounce = clamp((SUPPLY_TIME - item.time - 0.37) / 0.157, 0, 1)
  return 0.093 * 4 * bounce * (1 - bounce)
}

export function blinking(item: Pickup) {
  return item.time < 3 && item.time % 0.4 < 0.17
}

/** Physical cases and the HUD glyphs use the same clock, including the
 * landing bounce, expiration warning, and pausing during resupply. */
export class Supplies {
  readonly root = new Group()
  private medkit = caseMesh('medkit')
  private frag = caseMesh('frag')
  private pose = new Object3D()
  constructor() {
    this.root.add(this.medkit, this.frag)
  }
  sync(items: Pickup[]) {
    this.medkit.count = this.frag.count = 0
    for (const item of items) {
      if (blinking(item)) continue
      const mesh = this[item.kind]
      if (mesh.count >= mesh.instanceMatrix.count) continue
      const angle = item.yaw
      const y = hop(item)
      this.pose.position.set(item.x, y, item.z)
      this.pose.rotation.set(y * 0.19, angle * (1 + y * 2.74), y * angle * 0.73)
      this.pose.updateMatrix()
      mesh.setMatrixAt(mesh.count++, this.pose.matrix)
    }
    for (const mesh of [this.medkit, this.frag]) {
      mesh.visible = mesh.count > 0
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = true
    }
  }
}
