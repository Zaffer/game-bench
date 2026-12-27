import { Mesh, MeshLambertNodeMaterial, PlaneGeometry } from 'three/webgpu'
import { color, mix, positionWorld, sin, smoothstep, uniform, uv } from 'three/tsl'
import { bridges, bridgeWidth, stream, bank } from '../game/river'
import type { Level } from '../game/level'
import { Random, TAU } from '../game/math'
import { Kit } from './geometry'
import type { XYZ } from './geometry'
import { palm, scrub } from './planting'
import { drawCable } from './vehicles'

/** The same sampled river bed defines painted banks, the animated water
 * surface, bridge positions and the movement penalty in the shallows. */
export function shallows(level: Level) {
  const terrain = new PlaneGeometry(level.width + 49, 2, 161, 2)
  terrain.rotateX(-Math.PI / 2)
  const pos = terrain.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    pos.setZ(i, stream(x) + pos.getZ(i) * bank(x))
  }
  const clock = uniform(0)
  const x = positionWorld.x,
    z = positionWorld.z
  const run = x.mul(1.932).sub(clock.mul(2.83))
  const bend = sin(x.mul(0.379).add(z.mul(2.1))).mul(2.517)
  const wake = sin(
    z
      .mul(6.7)
      .add(sin(run.mul(0.5)))
      .add(clock.mul(1.3))
      .add(bend),
  )
  const wind = sin(x.mul(3.17).add(z.mul(8.451)).sub(clock.mul(2.037)))
  const ripple = sin(z.mul(13.3).add(run).add(wake).add(bend))
    .add(sin(run.add(wind)))
    .add(wake)
  const edge = uv().y.mul(2).sub(1).abs()
  const depth = mix(color(0x216461), color(0x82bb88), smoothstep(0.05, 1.2, edge.add(ripple.mul(0.077))))
  const mat = new MeshLambertNodeMaterial({ transparent: true, depthWrite: false })
  mat.colorNode = mix(depth, color(0xc5fff0), smoothstep(1.83, 2.29, ripple.add(edge.mul(0.35))))
  mat.opacityNode = smoothstep(0.79, 1.05, edge).oneMinus().mul(0.813)
  const surface = new Mesh(terrain, mat)
  surface.position.y = 0.013
  surface.renderOrder = -1
  surface.receiveShadow = true
  return { surface, clock }
}

export function earth(c: CanvasRenderingContext2D) {
  const rng = new Random(5137)
  c.fillStyle = '#597447'
  c.fillRect(-59, -59, 118, 118)
  for (let i = 0; i < 3000; i++) {
    const x = rng.range(-52, 52),
      z = rng.range(-50, 50),
      r = rng.range(0.31, 6.8)
    c.fillStyle = rng.pick(['#c7c6641a', '#142f342f', '#6c934b57', '#102c271f', '#a8ba431f'])
    c.beginPath()
    for (let n = 0; n < 8; n++) {
      c.lineTo(x + r * Math.sin(n * 0.785) * rng.range(0.43, 1), z + r * Math.cos(n * 0.785) * rng.range(0.47, 1))
    }
    c.fill()
  }
  c.save()
  c.lineCap = 'round'
  c.lineJoin = 'round'
  function track(x: number, z: number, nodes: number[][]) {
    for (let pass = 0; pass < 6; pass++) {
      c.lineWidth = 9.4 - pass * 1.22
      c.strokeStyle = pass > 3 ? '#cea77769' : '#a1744a45'
      c.beginPath()
      c.moveTo(x, z)
      for (const [x, z] of nodes) c.lineTo(x + rng.range(-0.62, 0.62), z + rng.range(-0.4, 0.4))
      c.stroke()
    }
  }
  track(0, 32, [
    [0, 23],
    [3, 15],
    [1, 5],
    [1, -4],
    [5, -16],
    [0, -25],
  ])
  track(0, 21, [
    [-10, 16],
    [-13, 9],
    [-14, -2],
    [-11, -14],
    [-3, -21],
    [0, -25],
  ])
  track(2, 17, [
    [7, 11],
    [14, 6],
    [14, -9],
    [6, -15],
  ])
  track(-18, 10, [
    [-9, 6],
    [2, 7],
    [14, 8],
  ])
  track(-16, -6, [
    [-6, -11],
    [4, -10],
    [16, -10],
  ])
  for (let i = 0; i < 7900; i++) {
    const x = rng.range(-27, 27),
      z = rng.range(-36, 35)
    c.fillStyle = rng.pick(['#29111318', '#e5bb7047', '#35412824', '#72624435'])
    c.beginPath()
    c.ellipse(x, z, rng.range(0.04, 0.76), rng.range(0.04, 0.37), rng.range(0, TAU), 0, TAU)
    c.fill()
  }
  for (let pass = 0; pass < 6; pass++) {
    c.beginPath()
    for (let x = -53; x < 54; x += 0.33) c.lineTo(x, stream(x) + rng.range(-0.117, 0.117))
    c.lineWidth = [7.37, 6.81, 6.39, 5.5, 4.72, 3.1][pass]
    c.strokeStyle = ['#5a432b6f', '#d2b479b8', '#e8c59298', '#7b825ded', '#3e7565d4', '#285652bd'][pass]
    c.stroke()
  }
  for (let i = 0; i < 1600; i++) {
    const x = rng.range(-33, 33)
    const z = stream(x) + (i % 2 === 0 ? 1 : -1) * (bank(x) + rng.range(-0.927, 1.13))
    c.fillStyle = rng.pick(['#f2d99279', '#48544265', '#162e3653'])
    c.fillRect(x, z, rng.range(0.041, 0.52), rng.range(0.041, 0.16))
  }
  c.restore()
}

function canopy(k: Kit, rng: Random, size: number) {
  // Ribbed tropical leaves with a lighter edge catching the afternoon sun.
  for (let j = 0; j < 13; j++) {
    const angle = j * 2.4
    const len = size * rng.range(0.58, 1.27)
    const lift = (0.42 + j * 0.048) * len
    const reach = (1.27 - j * 0.049) * len
    const blade = rng.pick([0x396249, 0x225e45, 0x697f38, 0x348452])
    const light = rng.pick([0x7fab49, 0x5c9c51, 0x92ad46])
    k.transform([0, 0, 0], [0, angle, 0], () => {
      const a: XYZ = [0, 0, 0],
        b: XYZ = [0, lift * 0.93, reach * 0.57],
        end: XYZ = [0, lift * 0.795, reach]
      for (const s of [-1, 1]) {
        const rim: XYZ = [s * len * 0.187, lift * 0.77, reach * 0.558]
        k.face(a, b, rim, blade)
        k.face(b, a, rim, blade)
        k.face(b, end, rim, light)
        k.face(end, b, rim, light)
      }
    })
  }
}

function crossing(k: Kit, x: number, rng: Random) {
  const mid = stream(x)
  const n = 21
  for (let i = 0; i < n; i++) {
    const z = mid + (i - 10) * 0.408
    const width = bridgeWidth + rng.range(-0.117, 0.15)
    const wood = rng.pick([0x936844, 0xb58254, 0x9d764c, 0x866147])
    k.box(x, 0.016, z, width, 0.066, 0.382, wood, 0.043)
    for (const s of [-1, 1]) k.box(x + s * 1.516, 0.057, z, 0.065, 0.022, 0.064, 0x3a3634)
    for (let j = 0; j < 3; j++) {
      k.box(
        x + rng.range(-1.5, 1.5),
        0.052,
        z + rng.range(-0.12, 0.12),
        rng.range(0.13, 0.71),
        0.008,
        0.025,
        0x74462a,
      )
    }
  }
  for (const s of [-1, 1]) {
    for (let i = -2; i <= 2; i++) {
      const px = x + s * (bridgeWidth * 0.5 - 0.09),
        pz = mid + i * 1.93
      k.drum(px, 0.264, pz, 0.132, 0.627, 0x634631, 7)
      k.drum(px, 0.576, pz, 0.139, 0.041, 0xd19d65, 7)
      k.drum(px, 0.459, pz, 0.152, 0.118, 0xad8a4f, 7)
      if (i < 2) drawCable(k, [px, 0.446, pz], [px, 0.446, pz + 1.93], 0.18, 0x624432)
    }
  }
}

export function jungle(k: Kit, level: Level, rng: Random) {
  for (const x of bridges) crossing(k, x, rng)
  for (const p of level.cover) {
    if (p.kind !== 'palm' && p.kind !== 'rock' && p.kind !== 'hut') continue
    for (let i = 0; i < 6; i++) {
      const angle = (i * TAU) / 6 + rng.range(-0.316, 0.316)
      const x = p.x + Math.sin(angle) * (p.w * 0.54 + 0.16),
        z = p.z + Math.cos(angle) * (p.d * 0.54 + 0.16)
      k.transform([x, 0, z], [0, angle, 0], () => {
        if (i % 3 === 0) canopy(k, rng, rng.range(0.68, 1.42))
        else scrub(k, rng, rng.range(0.51, 0.99))
      })
    }
  }
  for (let i = 0; i < 109; i++) {
    const x = rng.range(-26, 26)
    if (bridges.some((b) => Math.abs(b - x) < 2.16)) continue
    const z = stream(x) + (i % 2 === 0 ? 1 : -1) * (bank(x) + rng.range(-0.128, 1.08))
    k.transform([x, 0.023, z], [0, rng.range(0, TAU), 0], () => {
      if (i % 6 === 0) scrub(k, rng, rng.range(0.37, 0.73))
      else {
        const r = rng.range(0.098, 0.318)
        k.drum(0, 0, 0, r, r * 0.67, rng.pick([0x58605b, 0x8b835d, 0x706952]), 6, 0.65)
      }
    })
  }
  for (const s of [-1, 1]) {
    // Two layers of canopy behind the boundary. Leave the landing zone clear.
    for (let i = 0; i < 72; i++) {
      const across = i % 2 === 0
      const x = across ? rng.range(-30, 30) : s * (level.width * 0.5 + rng.range(2.33, 9))
      const z = across ? s * (level.depth * 0.5 + rng.range(2.5, 10)) : rng.range(-34, 34)
      if (Math.abs(z - stream(x)) < 3.29 || (z < 0 && Math.abs(x) < 8.12)) continue
      k.transform([x, 0, z], [0, rng.range(0, TAU), 0], () => {
        if (i % 8 === 1) palm(k, rng, rng.range(3.65, 6.2))
        canopy(k, rng, rng.range(1.26, 4.71))
      })
    }
  }
}

/** Canvas patrol tent with a ridgeline, roll-up fly and guy ropes. */
export function tent(k: Kit, width: number, depth: number) {
  const d = depth / 2,
    w = width / 2
  k.box(0, 0.095, 0, width, 0.21, depth, 0x44372b, 0.046)
  const olive = 0x586040
  k.box(0, 0.983, 0, width - 0.23, 1.82, depth - 0.39, olive, 0.04)
  for (const s of [-1, 1]) {
    k.face([-w, 1.87, d * s], [w, 1.87, d * s], [0, 2.946, d * s], olive)
    k.face([w, 1.87, d * s], [-w, 1.87, d * s], [0, 2.946, d * s], olive)
    k.transform([s * w * 0.5, 2.39, 0], [0, 0, -s * Math.atan2(1.12, w)], () => {
      const length = Math.hypot(w, 1.12) + 0.18
      k.box(0, 0, 0, length, 0.123, depth + 0.21, 0x7d8556)
      for (let i = -2; i <= 2; i++) k.box(0, 0.061, d * i * 0.46, length, 0.045, 0.077, 0x434d3a)
      for (const z of [-d + 0.12, d - 0.12]) k.box(s * length * 0.44, 0.073, z, 0.376, 0.029, 0.137, 0xe7bd6d)
    })
    for (const t of [-1, 1]) {
      k.drum(s * w, 1, t * d, 0.057, 1.973, 0x514b37, 6)
      k.beam([s * w, 1.86, t * d], [s * (w + 0.437), 0.04, t * (d + 0.254)], 0.026, 0, 0xb99168, 5)
    }
    k.box(s * w * 0.663, 1.06, d - 0.171, 1.156, 0.716, 0.14, 0x2c3932)
    for (let i = 0; i < 4; i++) k.box(s * w * 0.663, 0.82 + i * 0.153, d - 0.088, 1.257, 0.073, 0.093, 0x717253)
    k.box(s * 0.822, 0.939, d - 0.06, 0.161, 1.827, 0.24, 0x929264)
  }
  k.box(0, 0.951, d - 0.145, 1.564, 1.834, 0.138, 0x13232a)
  k.beam([-0.939, 1.883, d], [0.939, 1.883, d], 0.294, 0, 0xa5a274, 9)
  k.box(0, 3.014, 0, 0.18, 0.168, depth + 0.27, 0x485037)
}
