import { lanes, line, tracks } from '../game/range'
import { Random } from '../game/math'
import { Kit } from './geometry'

const metal = 0x47545a,
  ink = 0x222b33,
  edge = 0x88989a,
  orange = 0xf05d20,
  yellow = 0xffad27

/** Stand the steel plate at shoulder height and tilt the painted face
 * towards the sun so all five rings read in the overhead camera. */
export function target(k: Kit) {
  k.box(0, 0.115, 0, 1.017, 0.22, 0.486, ink, 0.064)
  for (const s of [-1, 1]) {
    k.box(s * 0.33, 0.162, 0, 0.093, 0.194, 0.43, yellow)
    k.beam([s * 0.267, 0.21, 0], [s * 0.343, 0.929, 0.17], 0.122, 0.12, metal)
  }
  k.transform([0, 1.346, 0], [-0.627, 0, 0], () => {
    const contour: [number, number][] = [
      [-0.684, -0.671],
      [0.684, -0.671],
      [0.684, 0.503],
      [0.384, 0.723],
      [-0.384, 0.723],
      [-0.684, 0.503],
    ]
    k.plate(contour, -0.103, 0.164, ink)
    const disc = (radius: number, z: number, color: number) =>
      k.beam([0, 0, z - 0.052], [0, 0, z], radius * 2, radius * 2, color, 24)
    disc(0.635, 0.018, 0x7d1821)
    disc(0.608, 0.036, 0xff4923)
    disc(0.491, 0.055, 0xfff4c9)
    disc(0.372, 0.069, 0xf43c21)
    disc(0.27, 0.088, 0xfff4c9)
    disc(0.16, 0.104, 0xbc1323)
    for (const s of [-1, 1]) k.box(s * 0.57, -0.554, 0.01, 0.142, 0.057, 0.04, yellow)
  })
}

export function paintRange(c: CanvasRenderingContext2D) {
  const rng = new Random(131)
  c.fillStyle = '#b88557'
  c.fillRect(-27, -21, 54, 40)
  for (let i = 0; i < 1450; i++) {
    c.fillStyle = rng.pick(['#b268272d', '#f5be7a35', '#73433123'])
    c.beginPath()
    c.ellipse(
      rng.range(-20, 20),
      rng.range(-13, 14),
      rng.range(0.2, 2.1),
      rng.range(0.1, 0.9),
      rng.range(-1.5, 1.5),
      0,
      Math.PI * 2,
    )
    c.fill()
  }
  // Segmented concrete firing point and recessed tracks.
  for (let row = 0; row < 4; row++)
    for (let col = -3; col <= 3; col++) {
      c.fillStyle = rng.pick(['#908476', '#8f8074', '#98897a'])
      c.fillRect(col * 3.3 - 1.632, 0.954 + row * 2.71, 3.265, 2.68)
    }
  for (const [i, x] of lanes.entries()) {
    c.fillStyle = '#fff1b59c'
    c.font = '.935px Anton'
    c.textAlign = 'center'
    c.fillText('0' + (i + 1), x, -3.53)
    for (const z of tracks) {
      c.fillStyle = '#452e24b3'
      c.fillRect(x - 1.526, z - 0.437, 3.052, 0.875)
    }
    c.strokeStyle = '#fff4c495'
    c.lineWidth = 0.076
    c.beginPath()
    c.moveTo(x - 0.46, 2.69)
    c.lineTo(x, 2.41)
    c.lineTo(x + 0.46, 2.69)
    c.stroke()
    for (const s of [-1, 1]) {
      c.fillStyle = '#ffdc8676'
      c.fillRect(x + s * 1.449, 1.922, 0.1, 4.74)
    }
  }
  c.fillStyle = '#ffbc2d'
  c.fillRect(-10, line + 0.41, 20, 0.131)
  c.fillStyle = '#ffd990'
  c.fillRect(-10, 6.91, 20, 0.076)
  for (let x = -9.75; x < 10; x += 0.421) {
    c.save()
    c.translate(x, 7.29)
    c.rotate(0.438)
    c.fillRect(-0.106, -0.288, 0.212, 0.576)
    c.restore()
  }
  for (let i = 0; i < 3700; i++) {
    c.fillStyle = rng.pick(['#fedad415', '#4a34151d', '#71291211'])
    c.fillRect(rng.range(-10, 10), rng.range(-8, 8), rng.range(0.04, 0.338), rng.range(0.018, 0.15))
  }
}

export function firingLine(k: Kit) {
  for (const x of lanes)
    for (const z of tracks) {
      k.box(x, 0.043, z, 3.02, 0.086, 0.818, ink, 0.055)
      for (const s of [-1, 1]) {
        k.box(x, 0.079, z + s * 0.29, 3.04, 0.103, 0.079, edge)
        k.box(x + s * 1.42, 0.11, z, 0.104, 0.153, 0.817, metal)
        k.box(x + s * 1.42, 0.19, z, 0.104, 0.038, 0.395, yellow)
      }
    }
  // Safety rail, stanchions and five numbered lanes.
  k.box(0, 0.164, line - 0.156, 20, 0.318, 0.41, ink)
  k.box(0, 0.431, line - 0.156, 20, 0.26, 0.32, metal)
  k.box(0, 0.564, line - 0.156, 20, 0.05, 0.344, yellow)
  for (let i = -3; i < 3; i++) {
    const x = (i + 0.5) * 3.3
    k.box(x, 0.407, line - 0.156, 0.227, 0.798, 0.462, ink)
    k.box(x, 0.816, line - 0.156, 0.25, 0.062, 0.47, edge)
    k.box(x, 0.863, line - 0.156, 0.22, 0.061, 0.33, orange)
    k.box(x, 1.41, -7.53, 0.25, 2.89, 0.25, metal)
    k.box(x, 2.89, -7.53, 0.274, 0.23, 0.274, orange)
    k.box(x, 0.94, -7.394, 0.25, 1.81, 0.091, ink)
  }
  for (let i = 0; i < 7; i++) {
    k.box(0, i * 0.348 + 0.174, -7.667, 19.97, 0.313, 0.229, i % 2 ? 0x855638 : 0x926746)
  }
  for (const x of lanes) {
    k.box(x, 2.41, -7.63, 2.22, 0.133, 0.33, ink)
    for (const side of [-1, 1]) {
      k.box(x + side * 0.95, 2.42, -7.614, 0.226, 0.152, 0.392, yellow)
    }
  }
  for (const s of [-1, 1]) {
    // Tiers of rubber tires and a corner flag outside each retaining wall.
    for (let i = 0; i < 15; i++) {
      const x = 11.63 * s,
        z = 0.98 * i - 6.76
      for (let stack = 0; stack < 4; stack++) {
        k.drum(x, 0.22 + stack * 0.421, z, 0.466, 0.405, stack % 2 ? 0x36363b : ink, 10)
      }
      k.drum(x, 1.703, z, 0.242, 0.03, 0x17151b, 10)
    }
    for (let i = 0; i < 7; i++) {
      k.box(10.318 * s, 1.159, i * 2.387 - 7.18, 0.156, 2.31, 0.163, metal)
      k.box(10.318 * s, 2.171, i * 2.387 - 7.18, 0.173, 0.17, 0.179, yellow)
    }
    k.box(s * 10.31, 1.94, 0.05, 0.122, 0.1, 14.53, ink)
    for (const z of [-6.9, 0.22, 7.45]) {
      const x = 9.53 * s
      k.box(x, 0.062, z, 0.604, 0.116, 0.615, ink, 0.046)
      k.lathe(x, 0.111, z, orange, [
        [0, 0.256, 0.85],
        [0.314, 0.19, 1],
        [0.824, 0.055, 1],
      ])
      k.lathe(x, 0.111, z, 0xffebcb, [
        [0.336, 0.191, 0.93],
        [0.491, 0.149, 1],
      ])
    }
    for (let i = 0; i < 5; i++) {
      const x = s * (4.6 + i * 1.05)
      k.box(x, 0.57, -9.93, 1.03, 1.178, 1.526, 0x5b6549, 0.035)
      for (const d of [-1, 1]) k.box(x + d * 0.289, 0.629, -9.93, 0.069, 1.177, 1.54, ink)
    }
  }
}
