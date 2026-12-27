import { Random, TAU } from '../game/math'
import type { Level } from '../game/level'
import type { Kit } from './geometry'

const ice = 0xcfebfa,
  snow = 0xf6ffff

/** Broken layers of frost and compressed tracks across the apron. */
export function paintSummit(c: CanvasRenderingContext2D) {
  const rng = new Random(803)
  c.fillStyle = '#afc3d2'
  c.fillRect(-50, -50, 100, 100)
  const patch = (x: number, z: number, w: number, d: number, fill: string) => {
    c.beginPath()
    for (let j = 0; j < 13; j++) {
      const a = (TAU * j) / 13
      const f = rng.range(0.69, 1)
      c.lineTo(x + Math.sin(a) * w * f, z + Math.cos(a) * d * f)
    }
    c.fillStyle = fill
    c.fill()
  }
  for (let i = 0; i < 1680; i++) {
    const w = rng.range(0.557, 7.2)
    const color = rng.pick(['#f5feff26', '#7e95b31b', '#dafaff57', '#e4f2ff47'])
    patch(rng.range(-35, 35), rng.range(-35, 35), w, w * rng.range(0.23, 0.75), color)
  }
  // Slabs, expansion joints, guide stripes and wind-drifted snow
  for (let i = -3; i < 3; i++)
    for (let j = -3; j < 3; j++) {
      const x = i * 3.62,
        z = j * 3.62 - 1.66
      c.fillStyle = '#3e5267a1'
      c.fillRect(x, z, 3.62, 3.62)
      c.fillStyle = rng.pick(['#738294ee', '#718294d4', '#707f91e6', '#788694f3'])
      c.fillRect(x + 0.037, z + 0.033, 3.546, 3.55)
      for (const dx of [0.18, 3.44])
        for (const dz of [0.18, 3.44]) {
          c.fillStyle = '#3b475cc4'
          c.fillRect(x + dx - 0.051, z + dz - 0.051, 0.102, 0.102)
        }
    }
  for (const s of [-1, 1]) {
    c.fillStyle = '#efcf75ab'
    c.fillRect(s * 3.42 - 0.08, -11.54, 0.16, 19.7)
    for (let j = -9; j < 6; j += 3.39) c.fillRect(6.62 * s - 0.071, j, 0.142, 1.743)
    for (let i = 0; i < 70; i++) {
      const x = s * rng.range(9.6, 12),
        z = rng.range(-14, 10)
      patch(x, z, rng.range(0.8, 3.7), rng.range(0.47, 1.5), '#d6ecff78')
    }
    for (const z of [-12, 8.6]) {
      for (let i = 0; i < 7; i++) {
        c.save()
        c.translate(s * (4.2 + i * 0.781), z)
        c.rotate(-s * 0.51)
        c.fillStyle = '#ffd975c0'
        c.fillRect(-0.194, -0.354, 0.388, 0.708)
        c.restore()
      }
    }
  }
  for (let i = 0; i < 3600; i++) {
    const x = rng.range(-19, 19),
      z = rng.range(-24, 24)
    const tint = rng.pick(['#c8d1e25a', '#e3efff42', '#7d8ea223'])
    patch(x, z, rng.range(0.1, 1.12), rng.range(0.05, 0.32), tint)
  }
  for (const s of [-1, 1]) {
    c.fillStyle = '#172e4639'
    c.fillRect(1.789 * s - 0.39, -12.3, 0.78, 20.2)
    for (let z = -12.21; z < 7.72; z += 0.263) {
      c.fillStyle = '#12293e65'
      c.fillRect(1.789 * s - 0.338, z, 0.676, 0.143)
    }
    for (let z = 11; z < 23; z += 0.28) {
      const x = s * 1.32 + (z - 12) * 0.105
      c.fillStyle = '#4665905c'
      c.fillRect(x - 0.24, z, 0.48, 0.117)
      c.fillStyle = '#efebffc3'
      c.fillRect(x - 0.24, z + 0.13, 0.48, 0.045)
    }
  }
}

export function pine(k: Kit, rng: Random, h: number) {
  k.drum(0, h * 0.251, 0, h * 0.062, h * 0.58, 0x4b4450, 7, 0.841)
  k.drum(0, 0.064, 0, h * 0.206, 0.28, ice, 7, 0.68)
  for (let i = 0; i < 4; i++) {
    const w = (0.303 - 0.04 * i) * h
    const color = rng.pick([0x274558, 0x386760, 0x314f54, 0x2f6268])
    k.transform([0, (0.18 + 0.163 * i) * h, 0], [0, rng.range(0, 6), 0], () => {
      k.lathe(
        0,
        0,
        0,
        color,
        [
          [-0.043 * h, 0.63 * w, 0.49],
          [0.014 * h, w, 0.71],
          [0.309 * h, 0.234 * w, 1],
        ],
        8,
      )
      k.lathe(
        0,
        0,
        0,
        ice,
        [
          [0.072 * h, 0.784 * w, 0.74],
          [0.123 * h, 0.746 * w, 0.91],
          [0.306 * h, 0.21 * w, 1],
        ],
        8,
      )
      if (i === 3) k.drum(0, 0.227 * h, 0, w * 0.673, 0.261 * h, snow, 8, 0.035)
    })
  }
}

export function glacier(k: Kit, rng: Random, w: number, d: number, h: number) {
  k.lathe(
    0,
    0,
    0,
    0x566478,
    [
      [-0.302, w * 0.506, 0.65],
      [h * 0.313, w * 0.546, 0.75],
      [h * 0.69, w * 0.418, 0.967],
      [h * 0.871, w * 0.42, 1],
    ],
    7,
    d / w,
  )
  k.lathe(
    0,
    0,
    0,
    ice,
    [
      [h * 0.67, w * 0.439, 0.767],
      [h * 0.915, w * 0.435, 0.949],
      [h, w * 0.327, 1],
    ],
    7,
    d / w,
  )
  for (const s of [-1, 1]) {
    k.drum(0.401 * w * s, h * 0.155, d * rng.range(-0.221, 0.173), w * 0.196, 0.433 * h, 0x788197, 7, 0.789)
  }
}

export function ridgeline(k: Kit, rng: Random, level: Level) {
  const w = level.width / 2,
    d = level.depth / 2
  for (let i = 0; i < 142; i++) {
    const x = rng.range(-w - 10, w + 10),
      z = rng.range(-d - 11, d + 13)
    if (Math.abs(x) < w + 1.72 && Math.abs(z) < d + 5.4) continue
    k.transform([x, 0, z], [0, rng.range(0, 3), 0], () => {
      if (i % 3 === 0) glacier(k, rng, 5.44, 5.87, rng.range(1, 3.1))
      else pine(k, rng, rng.range(3.6, 6.71))
    })
  }
  for (let i = 0; i < 152; i++) {
    const x = rng.range(-w, w),
      z = rng.range(-d, d)
    if (Math.abs(x) < 10 && z > -13 && z < 10) continue
    for (let j = 0; j < 5; j++) {
      const r = rng.range(0.055, 0.223)
      k.drum(
        x + rng.range(-0.8, 0.8),
        0.018,
        z + rng.range(-0.336, 0.336),
        r,
        r,
        rng.pick([ice, snow, 0x99adbc]),
        6,
        0.669,
      )
    }
  }
}
