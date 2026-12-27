import type { Outfit } from '../progress'
import type { Kit, XYZ } from './geometry'

export interface Uniform {
  jacket: number
  pants: number
  vest: number
  helmet: number
  strap: number
  id: number
}

export const wardrobe: Record<Outfit, Uniform> = {
  dune: { jacket: 0x85765a, pants: 0x645647, vest: 0x34393a, helmet: 0xf6dea8, strap: 0xc09862, id: 0xff6b16 },
  canopy: { jacket: 0x758044, pants: 0x475034, vest: 0x253835, helmet: 0x93a755, strap: 0x9e8e57, id: 0xffc332 },
  frost: { jacket: 0xdce5e8, pants: 0x758795, vest: 0x405965, helmet: 0xf3f7ff, strap: 0x8ea8bb, id: 0x34ceff },
  flight: { jacket: 0x396892, pants: 0x385075, vest: 0x233449, helmet: 0xf8f5df, strap: 0xb0b5ba, id: 0xffad31 },
  night: { jacket: 0x474359, pants: 0x222535, vest: 0x151b25, helmet: 0x3d3a55, strap: 0x626182, id: 0x9bff58 },
  honor: { jacket: 0x1e303e, pants: 0x151c2c, vest: 0x272737, helmet: 0xffc248, strap: 0xc38634, id: 0xffdb56 },
}

const black = 0x131925,
  rubber = 0x252832,
  grey = 0x49535d,
  white = 0xfffce1
const brass = 0xd28c31,
  gold = 0xffcb43

function boonie(k: Kit, u: Uniform) {
  k.lathe(
    0,
    1.909,
    0.107,
    u.helmet,
    [
      [-0.079, 0.568, 0.63],
      [-0.039, 0.59, 0.93],
      [0.001, 0.57, 1],
      [0.065, 0.397, 0.92],
      [0.237, 0.345, 1],
    ],
    12,
    1.1,
  )
  k.drum(0, 2.013, 0.107, 0.389, 0.087, u.vest, 12, 0.941)
  for (let i = 0; i < 12; i++) {
    k.transform([0, 2, 0.107], [0, (i * Math.PI) / 6, 0], () => {
      const patch = i % 3 === 0 ? u.pants : i % 3 === 1 ? u.strap : u.jacket
      k.box(0, 0.013, 0.409, 0.091, 0.114, 0.069, patch, 0.012)
      k.box(0, 0.156, 0.287, 0.174, 0.022, 0.111, patch, 0.022)
      if (i % 2 === 0) k.box(0.041, -0.052, 0.511, 0.147, 0.027, 0.101, patch, 0.036)
    })
  }
  // Folded canvas roll strapped to the rucksack.
  k.beam([-0.448, 1.581, -0.426], [0.448, 1.581, -0.426], 0.307, 0, u.pants, 9)
  for (const s of [-1, 1]) {
    k.beam([s * 0.19, 1.581, -0.426], [s * 0.256, 1.581, -0.426], 0.336, 0, u.strap, 9)
    k.box(0.53 * s, 1.532, 0.123, 0.234, 0.101, 0.337, u.pants, 0.057)
    k.box(0.53 * s, 1.592, 0.123, 0.189, 0.039, 0.126, u.id, 0.017)
  }
}

function hood(k: Kit, u: Uniform) {
  k.lathe(
    0,
    1.901,
    -0.015,
    u.helmet,
    [
      [-0.36, 0.487, 0.614],
      [-0.063, 0.503, 0.818],
      [0.11, 0.467, 1],
      [0.269, 0.328, 1],
      [0.31, 0.18, 1],
    ],
    11,
  )
  k.lathe(
    0,
    1.904,
    0.141,
    u.helmet,
    [
      [-0.093, 0.458, 0.893],
      [0.067, 0.448, 1],
      [0.247, 0.287, 1],
    ],
    10,
    1.12,
  )
  for (const s of [-1, 1]) {
    // Fur-lined ear flaps and padded sleeves.
    k.box(0.382 * s, 1.713, 0.222, 0.202, 0.382, 0.417, u.strap, 0.096, 1.07)
    k.box(0.381 * s, 1.714, 0.266, 0.224, 0.307, 0.347, u.helmet, 0.092, 1.09)
    k.box(0.502 * s, 1.428, 0.114, 0.325, 0.305, 0.469, u.helmet, 0.067, 0.869)
    k.box(0.516 * s, 1.591, 0.114, 0.207, 0.038, 0.308, u.strap, 0.042)
    k.box(0.52 * s, 1.616, 0.117, 0.144, 0.021, 0.079, u.id)
  }
  k.box(0, 1.754, 0.522, 0.687, 0.261, 0.184, black, 0.057, 0.944)
  k.box(0, 1.764, 0.552, 0.618, 0.176, 0.144, u.id, 0.037)
  k.box(-0.118, 1.81, 0.628, 0.278, 0.031, 0.019, white)
  k.box(0.031, 2.114, 0.511, 0.342, 0.143, 0.096, u.strap, 0.045)
  k.box(0.027, 2.13, 0.568, 0.157, 0.062, 0.037, white)
}

function pilot(k: Kit, u: Uniform) {
  k.lathe(
    0,
    1.908,
    0.096,
    u.helmet,
    [
      [-0.146, 0.402, 0.68],
      [0.042, 0.449, 1],
      [0.216, 0.364, 1],
      [0.299, 0.242, 1],
      [0.333, 0.131, 1],
    ],
    12,
    1.13,
  )
  k.box(0, 1.829, 0.467, 0.748, 0.339, 0.316, black, 0.127, 1.063)
  k.box(0, 1.839, 0.529, 0.681, 0.206, 0.222, 0x1e4e66, 0.084)
  k.box(-0.104, 1.887, 0.647, 0.247, 0.052, 0.034, 0x79c2dd)
  k.box(0, 1.593, 0.546, 0.329, 0.236, 0.264, rubber, 0.081, 0.787)
  for (const s of [-1, 1]) {
    k.beam([0.343 * s, 1.799, 0.137], [0.478 * s, 1.799, 0.137], 0.436, 0, grey, 9)
    k.beam([0.467 * s, 1.799, 0.137], [0.5 * s, 1.799, 0.137], 0.329, 0, u.helmet, 9)
    k.beam([0.5 * s, 1.799, 0.137], [0.517 * s, 1.799, 0.137], 0.211, 0, u.jacket, 9)
    k.beam([0.062 * s, 1.987, 0.604], [0.062 * s, 2.215, 0.286], 0.082, 0.05, u.jacket)
    k.beam([0.062 * s, 2.215, 0.29], [0.062 * s, 2.229, -0.067], 0.082, 0.053, u.jacket)
    k.beam([0.062 * s, 2.219, -0.062], [0.062 * s, 2.033, -0.34], 0.082, 0.064, u.jacket)
    k.box(0.257 * s, 1.337, 0.327, 0.146, 0.418, 0.148, u.id, 0.042)
  }
  // Ribbed breathing hose from mask to the shoulder coupling.
  let start: XYZ = [0, 1.601, 0.665]
  for (let i = 1; i <= 12; i++) {
    const t = i / 12
    const p: XYZ = [
      0.412 * t,
      1.601 - 0.329 * t - 0.138 * Math.sin(t * Math.PI),
      0.665 + 0.093 * Math.sin(t * Math.PI) - 0.267 * t * t,
    ]
    k.beam(start, p, i % 2 ? 0.117 : 0.129, 0, i % 2 ? grey : black, 7)
    start = p
  }
}

function optics(k: Kit, u: Uniform) {
  k.drum(0, 1.995, 0.078, 0.448, 0.14, black, 10, 0.945)
  k.box(0, 2.098, 0.37, 0.278, 0.189, 0.257, grey, 0.043)
  k.box(0, 2.063, 0.596, 0.716, 0.108, 0.181, black, 0.039)
  for (const s of [-1, 1]) {
    k.box(0.382 * s, 1.858, 0.092, 0.129, 0.351, 0.364, rubber, 0.046)
    k.box(0.413 * s, 1.858, 0.112, 0.126, 0.169, 0.223, grey, 0.046)
    k.box(0.413 * s, 1.95, 0.112, 0.093, 0.041, 0.173, u.id, 0.02)
    for (const i of [0, 1]) {
      const x = (0.106 + 0.213 * i) * s,
        y = 2.134 - 0.062 * i
      const barrel = (from: number, to: number, width: number, color: number) =>
        k.beam([x, y, from], [x, y, to], width, 0, color, 9)
      barrel(0.411, 0.789, 0.204, black)
      barrel(0.48, 0.611, 0.218, grey)
      barrel(0.709, 0.818, 0.225, rubber)
      barrel(0.816, 0.831, 0.164, 0x49c723)
      barrel(0.831, 0.836, 0.104, u.id)
    }
  }
}

function dress(k: Kit, u: Uniform) {
  k.drum(0, 1.939, 0.121, 0.462, 0.115, black, 12)
  k.drum(0, 1.99, 0.125, 0.469, 0.041, u.id, 12)
  k.lathe(
    0,
    2.049,
    0.108,
    u.helmet,
    [
      [-0.061, 0.446, 0.75],
      [0.086, 0.516, 1],
      [0.158, 0.464, 1],
      [0.184, 0.323, 0.9],
    ],
    12,
    1.089,
  )
  k.box(0, 1.917, 0.531, 0.631, 0.076, 0.381, black, 0.115)
  k.box(0, 1.925, 0.698, 0.487, 0.039, 0.067, gold, 0.031)
  k.box(0, 2.037, 0.6, 0.3, 0.245, 0.084, black, 0.026)
  for (const s of [-1, 1]) {
    k.beam([0, 1.976, 0.649], [s * 0.109, 2.092, 0.649], 0.051, 0.029, gold)
    k.box(0.514 * s, 1.576, 0.093, 0.352, 0.134, 0.495, brass, 0.051, 0.916)
    k.box(0.514 * s, 1.654, 0.093, 0.307, 0.063, 0.436, gold, 0.042)
    for (let j = -1; j < 2; j++) k.box(0.521 * s, 1.693, 0.085 + j * 0.109, 0.176, 0.04, 0.048, white)
    k.box(0.28 * s, 1.337, 0.337, 0.096, 0.41, 0.115, gold, 0.013)
  }
  k.drum(0, 2.242, 0.118, 0.254, 0.061, black, 10)
  const point = (i: number): XYZ => {
    const angle = (i * Math.PI) / 5
    const r = i % 2 ? 0.091 : 0.204
    return [r * Math.sin(angle), 2.277, 0.118 + r * Math.cos(angle)]
  }
  for (let i = 0; i < 10; i++) k.face(point(i), point(i + 1), [0, 2.31, 0.118], i % 2 ? gold : brass)
}

export function insignia(k: Kit, outfit: Outfit) {
  const u = wardrobe[outfit]
  if (outfit === 'canopy') boonie(k, u)
  if (outfit === 'frost') hood(k, u)
  if (outfit === 'flight') pilot(k, u)
  if (outfit === 'night') optics(k, u)
  if (outfit === 'honor') dress(k, u)
}
