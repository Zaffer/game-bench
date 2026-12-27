import { BufferGeometry, Color, Euler, Float32BufferAttribute, Matrix4, Quaternion, Vector3 } from 'three/webgpu'
import { TAU } from '../game/math'

export type XYZ = [number, number, number]
type Loop = [number, number][]
const up = new Vector3(0, 1, 0)
const tmp = new Vector3()
const rgb = new Color()

/** Builds one flat-shaded mesh from a set of local shapes. All distances are metres. */
export class Kit {
  private points: number[] = []
  private tints: number[] = []
  private matrix = new Matrix4()

  transform(position: XYZ, rotation: XYZ, draw: () => void, scale: XYZ = [1, 1, 1]) {
    const old = this.matrix
    const orientation = new Quaternion().setFromEuler(new Euler(...rotation, 'YXZ'))
    this.matrix = old
      .clone()
      .multiply(new Matrix4().compose(new Vector3(...position), orientation, new Vector3(...scale)))
    draw()
    this.matrix = old
  }

  private vertex(p: XYZ, c: Color, brightness: number) {
    tmp.set(...p).applyMatrix4(this.matrix)
    this.points.push(tmp.x, tmp.y, tmp.z)
    this.tints.push(c.r * brightness, c.g * brightness, c.b * brightness)
  }

  face(a: XYZ, b: XYZ, c: XYZ, color: number, d?: XYZ) {
    rgb.setHex(color)
    this.vertex(a, rgb, 1)
    this.vertex(b, rgb, 1)
    this.vertex(c, rgb, 1)
    if (d) {
      this.vertex(a, rgb, 1)
      this.vertex(c, rgb, 1)
      this.vertex(d, rgb, 1)
    }
  }

  /** Extrude a footprint through rings of [height, horizontal scale, lightness]. */
  private profile(x: number, y: number, z: number, contour: Loop, levels: XYZ[], color: number) {
    let previous: XYZ[] = []
    let prevLight = 1
    rgb.setHex(color)
    for (let j = 0; j < levels.length; j++) {
      const [dy, s, light] = levels[j]
      const ring: XYZ[] = contour.map(([px, pz]) => [x + px * s, y + dy, z + pz * s])
      if (j > 0) {
        for (let k = 0; k < ring.length; k++) {
          const n = (k + 1) % ring.length
          this.vertex(previous[k], rgb, prevLight)
          this.vertex(previous[n], rgb, prevLight)
          this.vertex(ring[n], rgb, light)
          this.vertex(previous[k], rgb, prevLight)
          this.vertex(ring[n], rgb, light)
          this.vertex(ring[k], rgb, light)
        }
      }
      if (j === 0 || j === levels.length - 1) {
        for (let k = 2; k < ring.length; k++) {
          this.vertex(ring[0], rgb, light)
          this.vertex(ring[j ? k - 1 : k], rgb, light)
          this.vertex(ring[j ? k : k - 1], rgb, light)
        }
      }
      previous = ring
      prevLight = light
    }
  }

  /** A convex side plate in the x/y plane, with a narrow bevel on each face. */
  plate(contour: Loop, z: number, thickness: number, color: number, edge = 0.047) {
    let x = 0,
      y = 0,
      area = 0
    for (const [i, [a, b]] of contour.entries()) {
      x += a
      y += b
      const next = contour[(i + 1) % contour.length]
      area += a * next[1] - b * next[0]
    }
    x /= contour.length
    y /= contour.length
    const points = contour.map(([a, b]): [number, number] => [a - x, b - y])
    if (area > 0) points.reverse()
    const half = thickness * 0.5,
      bevel = Math.min(0.68 * half, edge)
    this.transform([x, y, z], [-Math.PI / 2, 0, 0], () => {
      this.profile(
        0,
        0,
        0,
        points,
        [
          [-half, 1 - edge, 1],
          [-half + bevel, 1, 1],
          [half - bevel, 1, 0.92],
          [half, 1 - edge, 1],
        ],
        color,
      )
    })
  }

  box(
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    color: number,
    corner = 0,
    top = 1,
    shade = 0.83,
  ) {
    const w = width / 2,
      d = depth / 2,
      h = height / 2
    const c = Math.min(w, d, corner)
    const loop: Loop =
      c > 0
        ? [
            [w - c, d],
            [w, d - c],
            [w, -d + c],
            [w - c, -d],
            [-w + c, -d],
            [-w, -d + c],
            [-w, d - c],
            [-w + c, d],
          ]
        : [
            [w, d],
            [w, -d],
            [-w, -d],
            [-w, d],
          ]
    this.profile(
      x,
      y,
      z,
      loop,
      [
        [-h, 1, shade],
        [h, top, 1],
      ],
      color,
    )
  }

  lathe(x: number, y: number, z: number, color: number, rings: XYZ[], sides = 10, elongation = 1) {
    const loop: Loop = []
    for (let i = 0; i < sides; i++) {
      const t = (TAU * (i + 0.5)) / sides
      loop.push([Math.sin(t), Math.cos(t) * elongation])
    }
    this.profile(x, y, z, loop, rings, color)
  }

  drum(x: number, y: number, z: number, r: number, h: number, color: number, sides = 10, top = 1) {
    this.lathe(
      x,
      y,
      z,
      color,
      [
        [-h / 2, r, 0.78],
        [h / 2, r * top, 1],
      ],
      sides,
    )
  }

  /** A beam between endpoints, rectangular by default or circular when sides are specified. */
  beam(a: XYZ, b: XYZ, w: number, d: number, color: number, sides = 0) {
    const old = this.matrix
    const from = new Vector3(...a)
    const axis = new Vector3(...b).sub(from)
    const length = axis.length()
    const center = from.addScaledVector(axis, 0.5)
    const rot = new Quaternion().setFromUnitVectors(up, axis.normalize())
    this.matrix = old.clone().multiply(new Matrix4().makeRotationFromQuaternion(rot).setPosition(center))
    if (sides) this.drum(0, 0, 0, w / 2, length, color, sides)
    else this.box(0, 0, 0, w, length, d, color)
    this.matrix = old
  }

  build() {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(this.points, 3))
    g.setAttribute('color', new Float32BufferAttribute(this.tints, 3))
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  }
}
