import { signal } from './terminal'
import { target } from './range'
import { carriage } from './rail'
import { tent } from './delta'
import { hull } from './tank'
import { pine, glacier } from './summit'
import type { Cover } from '../game/level'
import { Random } from '../game/math'
import { barricade, carrier, patrolTruck } from './vehicles'
import { palm } from './planting'
import { Kit } from './geometry'

const coal = 0x212933,
  iron = 0x485560,
  edge = 0x728083,
  stripe = 0xffb029,
  ivory = 0xffe3b0

function sandbags(k: Kit, length: number, rng: Random) {
  const count = Math.max(2, Math.round(length / 1.16))
  const width = length / count
  for (let row = 0; row < 3; row++) {
    const start = row === 1 ? 0.5 : 0
    for (let i = -start; i < count; i++) {
      const w = i < 0 || i > count - 1 ? width / 2 : width
      const x = i < 0 ? w / 2 : i * width + w / 2
      k.transform(
        [x - length / 2, row * 0.342, rng.range(-0.035, 0.035)],
        [rng.range(-0.06, 0.06), rng.range(-0.08, 0.08), rng.range(-0.025, 0.025)],
        () => {
          const color = rng.pick([0xbd9964, 0x9a8055, 0xad8c5d, 0xb6956a])
          k.box(0, 0.16, 0, w, 0.32, 0.91, color, 0.143, 0.95, 0.55)
          k.box(0, 0.19, 0, w + 0.015, 0.034, 0.931, 0x8e7350, 0.139)
          k.box(0, 0.328, 0, w * 0.96, 0.104, 0.77, color, 0.119, 0.81)
        },
      )
    }
  }
}

function crate(k: Kit) {
  k.box(0, 0.61, 0, 1.297, 1.22, 1.297, 0x513c2d, 0.043)
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.25
    const wood = i % 2 ? 0xb8753c : 0xcb8d4c
    k.box(x, 1.246, 0, 0.24, 0.062, 1.26, wood)
    k.box(x, 0.638, 0.652, 0.24, 1.2, 0.035, wood)
  }
  for (const s of [-1, 1]) {
    k.box(0, 0.195, s * 0.646, 1.352, 0.188, 0.082, 0x9d602f)
    k.box(0, 1.13, s * 0.646, 1.352, 0.181, 0.082, 0xd49959)
    k.box(s * 0.544, 0.648, 0, 0.137, 1.32, 1.39, steelBand)
    k.box(s * 0.544, 1.34, 0.484, 0.18, 0.063, 0.152, iron)
  }
  k.box(0.074, 1.29, 0.21, 0.516, 0.032, 0.34, 0x66462e)
  k.box(0.074, 1.316, 0.21, 0.397, 0.019, 0.084, ivory)
  k.box(0.074, 1.316, 0.094, 0.255, 0.019, 0.05, ivory)
}
const steelBand = 0x414341

function barrel(k: Kit) {
  k.drum(0, 0.612, 0, 0.443, 1.214, 0xda3822, 12)
  for (const y of [0.056, 0.36, 0.87, 1.205]) k.drum(0, y, 0, 0.46, 0.061, coal, 12)
  k.drum(0, 1.243, 0, 0.408, 0.022, 0xed4722, 12)
  k.drum(0.239, 1.265, 0.076, 0.079, 0.043, iron)
  k.drum(0, 0.659, 0, 0.448, 0.115, ivory, 12)
  k.transform([0, 1.26, 0], [0, 0.76, 0], () => {
    k.box(0, 0, 0, 0.445, 0.016, 0.445, stripe)
    k.box(0, 0.012, 0, 0.257, 0.014, 0.257, coal)
  })
}

function container(k: Kit, length: number, width: number, rng: Random) {
  const [paint, rib, trim] = rng.pick([
    [0x48606a, 0x66818b, 0x293843],
    [0xa2472c, 0xb95831, 0x562922],
    [0x65674c, 0x848566, 0x363b31],
  ])
  k.box(0, 1.178, 0, length, 2.345, width, paint, 0.035, 1, 0.45)
  const n = Math.round(length / 0.32)
  for (let i = 1; i < n; i++) {
    const x = -length / 2 + (length * i) / n
    k.box(x, 2.362, 0, 0.13, 0.05, width * 0.91, rib)
    k.box(x, 1.18, width * 0.5, 0.131, 2.09, 0.098, rib)
  }
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      k.box(s * (length / 2 - 0.055), 1.186, t * (width / 2 - 0.055), 0.217, 2.402, 0.217, trim)
      k.box(s * (length / 2 - 0.055), 2.38, t * (width / 2 - 0.055), 0.112, 0.074, 0.112, edge)
      k.box((s * length) / 2, 1.176, (t * width) / 4, 0.079, 2.124, width * 0.455, rib)
      k.box(s * (length / 2 + 0.061), 1.176, (t * width) / 5, 0.07, 2.16, 0.062, iron)
    }
    k.box(s * (length * 0.5 - 0.044), 2.328, 0, 0.149, 0.135, width, trim)
    k.box(0, 2.328, s * (width * 0.5 - 0.044), length, 0.135, 0.149, trim)
    k.box(0, 0.113, s * (width * 0.5 - 0.044), length, 0.184, 0.149, trim)
  }
  k.box(1.748, 1.531, width * 0.5 + 0.054, 0.684, 0.32, 0.027, ivory)
  k.box(-0.725, 2.391, 0.18, 1.145, 0.031, 0.513, paint)
  for (let i = 0; i < 3; i++) {
    k.transform([-0.997 + i * 0.267, 2.42, 0.18], [0, -0.35, 0], () => k.box(0, 0, 0, 0.154, 0.034, 0.353, ivory))
  }
}

function hut(k: Kit, w: number, d: number, rng: Random) {
  const wall = 0xc19568,
    cap = 0xe7bd88,
    base = 0x936345
  k.box(0, 1.428, 0, w, 2.856, d, wall, 0.079, 1, 0.66)
  k.box(0, 0.259, 0, w + 0.085, 0.518, d + 0.085, base)
  k.box(0, 2.759, 0, w + 0.169, 0.138, d + 0.169, base)
  for (const s of [-1, 1]) {
    k.box((w * 0.5 - 0.085) * s, 2.93, 0, 0.236, 0.38, d, cap)
    k.box(0, 2.93, (d * 0.5 - 0.085) * s, w, 0.38, 0.236, cap)
    k.box(s * w * 0.322, 1.476, d / 2, 1.049, 1.178, 0.128, base)
    k.box(s * w * 0.322, 1.476, d / 2 + 0.07, 0.885, 1, 0.064, coal)
    k.box(s * w * 0.322, 1.007, d / 2 + 0.089, 1.137, 0.124, 0.194, cap)
    k.box(s * w * 0.322, 1.476, d / 2 + 0.114, 0.065, 1, 0.041, base)
  }
  k.box(0, 1.078, d / 2, 1.391, 2.158, 0.076, base)
  k.box(0, 1.025, d / 2 + 0.059, 1.187, 2.049, 0.068, 0x384446)
  k.box(0, 2.18, d / 2 + 0.208, 1.773, 0.146, 0.569, 0x846046)
  // Rooftop vents, conduit, patched sunshade
  k.box(0.95, 2.872, 0.861, 1.971, 0.028, 0.161, iron)
  k.box(-1.015, 3.15, 0.624, 2.021, 0.58, 1.25, 0x82765e, 0.045)
  for (let i = 0; i < 2; i++) {
    const x = -1.493 + i * 0.938
    k.drum(x, 3.458, 0.624, 0.443, 0.071, iron)
    k.drum(x, 3.502, 0.624, 0.373, 0.041, coal)
    k.drum(x, 3.534, 0.624, 0.087, 0.048, steelBand)
    for (let j = 0; j < 4; j++) k.box(x, 3.537, 0.4 + j * 0.146, 0.584, 0.041, 0.036, edge)
  }
  for (let i = 0; i < 11; i++) {
    k.box(
      rng.range(-1.8, 1.8),
      2.859,
      rng.range(-2, -0.66),
      rng.range(0.08, 0.489),
      0.008,
      rng.range(0.08, 0.42),
      0xb3835e,
    )
  }
  k.drum(1.312, 3.329, -1.017, 0.819, 0.972, 0x6b7874, 14)
  k.drum(1.312, 3.808, -1.017, 0.836, 0.089, iron, 14)
  k.drum(1.312, 3.895, -1.017, 0.26, 0.101, edge)
}

function relay(k: Kit) {
  k.box(0, 0.305, 0, 2.688, 0.601, 2.688, iron, 0.25)
  k.box(0, 1.105, 0, 2.39, 1.05, 2.39, coal, 0.143)
  k.box(0, 1.601, 0, 2.5, 0.191, 2.5, edge, 0.19)
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      k.box(s * 1.053, 1.086, t * 1.061, 0.313, 1.206, 0.316, stripe, 0.043)
      k.drum(s * 0.987, 1.779, t * 0.991, 0.138, 0.286, coal)
      k.drum(s * 0.987, 1.963, t * 0.991, 0.117, 0.189, 0xff321b)
    }
    k.box(s * 0.484, 1.014, 1.223, 0.721, 0.697, 0.083, iron)
    for (let j = 0; j < 4; j++) k.box(s * 0.484, 0.79 + j * 0.143, 1.278, 0.581, 0.065, 0.06, coal)
  }
  k.drum(0, 1.827, 0, 0.825, 0.32, iron)
  k.drum(0, 2.132, 0, 0.308, 0.609, steelBand)
  k.transform([0, 2.461, 0], [0.512, -0.591, 0], () => {
    k.lathe(
      0,
      0,
      0,
      0xb3aaa1,
      [
        [-0.206, 0.308, 0.63],
        [-0.101, 0.73, 0.75],
        [0.147, 1.121, 0.86],
        [0.281, 1.327, 1],
        [0.387, 1.317, 1],
        [0.236, 1.096, 1],
        [0.013, 0.672, 0.85],
        [-0.071, 0.196, 0.81],
      ],
      16,
    )
    for (const s of [-1, 1]) {
      k.beam([s * 1.183, 0.349, 0], [0, 1.187, 0], 0.049, 0.049, iron)
      k.beam([0, 0.349, s * 1.183], [0, 1.187, 0], 0.049, 0.049, iron)
    }
    k.drum(0, 1.171, 0, 0.158, 0.417, coal)
    k.drum(0, 1.391, 0, 0.169, 0.103, 0xff5627)
  })
}

export function boulder(k: Kit, rng: Random, w: number, d: number, h: number) {
  const n = rng.pick([6, 7, 8])
  const base = rng.pick([0x955638, 0xad633e, 0xbb7845, 0xa25e38])
  const ledge = rng.pick([0xd39667, 0xd38a52, 0xc67849])
  k.transform([0, -0.12, 0], [rng.range(-0.081, 0.091), 0, rng.range(-0.062, 0.064)], () => {
    k.lathe(
      0,
      0,
      0,
      base,
      [
        [-0.21, w * 0.522, 0.581],
        [h * 0.341, w * 0.501, 0.758],
        [h * 0.49, w * 0.462, 0.971],
      ],
      n,
      d / w,
    )
    k.lathe(
      0.002 * w,
      0,
      0.027 * d,
      ledge,
      [
        [h * 0.4, w * 0.467, 0.55],
        [h * 0.585, w * 0.479, 0.844],
        [h * 0.681, w * 0.436, 1],
      ],
      n,
      d / w,
    )
    k.lathe(
      0.02 * w,
      0,
      0.018 * d,
      base,
      [
        [h * 0.626, w * 0.41, 0.581],
        [h * 0.789, w * 0.428, 0.981],
        [h * 0.852, w * 0.391, 1],
      ],
      n,
      d / w,
    )
    k.lathe(
      0.014 * w,
      0,
      0.036 * d,
      ledge,
      [
        [h * 0.8, w * 0.414, 0.61],
        [h * 0.942, w * 0.414, 0.92],
        [h, w * 0.346, 1],
      ],
      n,
      d / w,
    )
  })
}

function mast(k: Kit) {
  k.box(0, 0.78, 0, 1.65, 1.56, 1.65, iron, 0.121)
  k.box(0, 1.52, 0, 1.74, 0.19, 1.74, stripe, 0.121)
  k.box(0, 1.12, 0.855, 1.125, 0.621, 0.093, coal)
  k.box(0, 1.12, 0.903, 0.881, 0.431, 0.048, 0x35e5df)
  k.drum(0, 1.693, 0, 0.628, 0.284, coal)
  k.drum(0, 3.058, 0, 0.181, 2.74, edge)
  for (const s of [-1, 1]) {
    k.beam([0, 2.977, 0], [s * 0.756, 3.938, 0], 0.068, 0.073, iron)
    k.box(s * 0.744, 4.031, 0, 0.268, 1.433, 0.186, ivory, 0.031)
    k.box(s * 0.744, 3.462, 0, 0.284, 0.097, 0.197, stripe)
  }
  k.drum(0, 4.491, 0, 0.166, 0.191, coal)
  k.drum(0, 4.683, 0, 0.122, 0.241, 0xff5634)
}

export function buildCover(b: Cover, rng: Random, site = 'relay') {
  const k = new Kit()
  const winter = site === 'summit'
  switch (b.kind) {
    case 'plate':
      target(k)
      break
    case 'crate':
      crate(k)
      break
    case 'sandbags':
    case 'container':
      k.transform([0, 0, 0], [0, b.w < b.d ? Math.PI / 2 : 0, 0], () => {
        const length = Math.max(b.w, b.d)
        if (b.kind === 'sandbags') sandbags(k, length, rng)
        else container(k, length, Math.min(b.w, b.d), rng)
      })
      break
    case 'barrel':
      barrel(k)
      break
    case 'hut':
      if (site === 'delta') {
        tent(k, b.w, b.d)
        break
      }
      hut(k, b.w, b.d, rng)
      if (winter) {
        k.box(0, 2.912, 0, b.w - 0.1, 0.071, b.d - 0.093, 0xd1e4f6, 0.131)
        k.box(0, 3.121, b.d / 2 - 0.077, b.w, 0.084, 0.257, 0xe9ffff, 0.071)
      }
      break
    case 'railgun':
    case 'wreck':
    case 'engine':
      carriage(k, b.kind === 'engine')
      break
    case 'tank':
      hull(k)
      break
    case 'pine':
      pine(k, rng, rng.range(4.243, 5.4))
      break
    case 'rock':
      if (winter) {
        glacier(k, rng, b.w, b.d, 2.49)
        break
      }
      boulder(k, rng, b.w, b.d, 2.062)
      k.transform([b.w * 0.32, 0, b.d * 0.281], [0, 0.6, 0], () => boulder(k, rng, b.w * 0.568, b.d * 0.471, 1.338))
      k.transform([-b.w * 0.326, 0, -b.d * 0.214], [0, -0.5, 0], () => boulder(k, rng, b.w * 0.5, b.d * 0.521, 1.729))
      break
    case 'truck':
      k.transform([0, 0, 0], [0, b.z > 12 ? 2.926 : -0.095, 0], () => patrolTruck(k))
      break
    case 'palm':
      palm(k, rng, rng.range(4.557, 5.43))
      break
    case 'carrier':
      carrier(k)
      break
    case 'gate':
      barricade(k)
      break
    case 'mast':
      if (site === 'terminal') signal(k)
      else mast(k)
      break
    case 'relay':
      relay(k)
      break
  }
  return k.build()
}
