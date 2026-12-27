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
  kit.transform([0, 0.06, 0], [Math.PI * 0.5, 0, 0], () => {
    kit.lathe(
      0,
      0,
      0,
      gray,
      [
        [-3.2, 0.41, 0.5],
        [-2.452, 0.54, 0.71],
        [1.322, 0.51, 0.98],
        [2.66, 0.319, 1],
        [3.817, 0.031, 0.88],
      ],
      9,
      1.11,
    )
    kit.drum(0, 3.216, 0, 0.222, 0.491, dark, 9, 0.46)
  })
  kit.lathe(
    0,
    0.413,
    1.457,
    steel,
    [
      [-0.235, 0.379, 0.633],
      [0.013, 0.378, 0.852],
      [0.223, 0.308, 0.894],
      [0.329, 0.146, 1],
    ],
    9,
    2.912,
  )
  kit.lathe(
    0,
    0.45,
    1.56,
    0x163e53,
    [
      [0.022, 0.349, 0.881],
      [0.207, 0.296, 1],
      [0.317, 0.156, 1],
    ],
    9,
    2.714,
  )
  kit.box(0.084, 0.746, 1.523, 0.097, 0.047, 0.913, 0x78b6ba)
  for (const s of [-1, 1]) {
    // Swept wings. Mirror the winding on the port wing.
    kit.transform(
      [0, 0, 0],
      [0, 0, 0],
      () => {
        kit.face([0.16, 0.063, 1.563], [3.37, 0, -0.783], [3.37, 0.021, -1.46], light, [0.16, 0.139, -1.633])
        kit.face([0.377, 0.113, 0.966], [2.764, 0.089, -0.928], [2.799, 0.082, -1.416], gray, [0.154, 0.19, -1.551])
        kit.face([0.442, 0.142, -1.952], [1.73, 0.117, -2.847], [1.73, 0.142, -3.296], gray, [0.433, 0.167, -3.153])
        kit.box(2.77, 0.079, -1.102, 0.216, 0.115, 0.642, accent)
        kit.box(3.361, 0, -1.093, 0.087, 0.173, 1.194, steel, 0.034)
        kit.beam([1.525, -0.098, -1.433], [1.525, -0.097, 0.611], 0.171, 0.171, steel, 8)
        kit.beam([0.567, 0, -2.888], [0.567, 0, 1.023], 0.747, 0.747, steel, 8)
        kit.beam([0.567, 0, 1.023], [0.567, 0, 1.076], 0.653, 0.653, dark, 8)
        kit.beam([0.567, 0, -3.146], [0.567, 0, -2.562], 0.634, 0.634, dark, 8)
        kit.beam([0.567, 0, -3.19], [0.567, 0, -3.146], 0.489, 0.489, accent, 8)
        kit.transform([0.698, 0.689, -2.523], [-0.385, 0, -0.374], () => {
          kit.box(0, 0, 0, 0.133, 1.241, 1.482, gray, 0.026, 0.579)
          kit.box(0, 0.503, 0, 0.131, 0.15, 0.968, accent, 0.028)
        })
      },
      [s, 1, 1],
    )
  }
  return kit.build()
}

/** A pass locks onto a fixed axis at the instant the player calls it in. */
export class StrikeView {
  readonly root = new Group()
  private craft: Mesh
  private skin = cutaway(true)
  private spots: Mesh[] = []
  private beams: Mesh[] = []
  constructor() {
    this.craft = new Mesh(attackJet(), this.skin.material)
    this.craft.castShadow = true
    this.root.add(this.craft)
    const count = STRIKE_COUNT
    const ring = new RingGeometry(1.734, 1.805, 34).rotateX(-Math.PI / 2)
    const line = new PlaneGeometry(0.063, count * STRIKE_GAP).rotateX(-Math.PI / 2)
    const target = new MeshBasicMaterial({ color: 0xffaf39, transparent: true, opacity: 0.91, depthWrite: false })
    for (let i = 0; i < count; i++) {
      const circle = new Mesh(ring, target)
      circle.position.set(0, 0.064, STRIKE_START + i * STRIKE_GAP)
      this.root.add(circle)
      this.spots.push(circle)
    }
    for (const s of [-1, 1]) {
      const bar = new Mesh(line, target)
      bar.position.set(s * 2.33, 0.07, STRIKE_START + ((count - 1) * STRIKE_GAP) / 2)
      this.root.add(bar)
      this.beams.push(bar)
    }
  }

  sync(player: Point, pass?: Strike, boarding = 0) {
    this.root.visible = !!pass
    if (!pass) return
    const time = pass.time + boarding
    this.skin.track(player)
    this.root.position.set(pass.x, 0, pass.z)
    this.root.rotation.y = pass.yaw
    for (const [i, spot] of this.spots.entries()) {
      spot.visible = !boarding && i >= pass.hits && pass.time > i * 0.047
      spot.scale.setScalar(0.816 + 0.146 * Math.sin(pass.time * 12 - 2 * i))
    }
    for (const bar of this.beams) bar.visible = !boarding && pass.hits === 0
    this.craft.position.set(0.46, 7.68, (time - 0.71) * 46)
    this.craft.rotation.z = -0.144 + time * 0.13
  }
}
