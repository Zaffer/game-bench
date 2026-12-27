import type { Loadout } from '../game/equipment'
import { Kit } from './geometry'

// The display models are built around a common stylized grip and chassis.
// Unitless sizes here are chosen for readability at small preview sizes.
const black = 0x111923,
  rubber = 0x21252c,
  dark = 0x2c3642,
  steel = 0x424e58,
  highlight = 0x93a5a5
const sand = 0xb68b59,
  tan = 0xe0b680,
  brown = 0x785240,
  ivory = 0xefddad,
  orange = 0xfa6a23
const sides = [-1, 1]

function pin(k: Kit, x: number, y: number, z: number, r = 0.044) {
  k.beam([x, y, -z], [x, y, z], r * 2, 0, black, 8)
  k.beam([x, y, -z - 0.008], [x, y, z + 0.008], r, 0, highlight, 6)
}

function handle(k: Kit, base: number, paint: number) {
  k.plate(
    [
      [base - 0.212, -0.21],
      [base + 0.203, -0.21],
      [base + 0.158, -0.57],
      [base - 0.092, -1.193],
      [base - 0.561, -1.217],
    ],
    0,
    0.393,
    rubber,
  )
  k.plate(
    [
      [base - 0.577, -1.143],
      [base - 0.089, -1.148],
      [base - 0.071, -1.303],
      [base - 0.643, -1.303],
    ],
    0,
    0.422,
    black,
  )
  for (const s of sides) {
    k.plate(
      [
        [base - 0.19, -0.379],
        [base + 0.07, -0.406],
        [base - 0.174, -1.068],
        [base - 0.444, -1.067],
      ],
      s * 0.192,
      0.062,
      paint,
    )
    for (let i = 0; i < 5; i++) {
      k.box(base - 0.132 - i * 0.042, -0.526 - i * 0.109, s * 0.224, 0.19, 0.035, 0.025, dark)
    }
  }
  pin(k, base - 0.299, -0.995, 0.237, 0.042)
  k.box(base + 0.344, -0.654, 0, 0.597, 0.068, 0.187, steel)
  k.beam([base + 0.608, -0.65, 0], [base + 0.773, -0.266, 0], 0.094, 0.173, steel)
  k.beam([base + 0.385, -0.24, 0], [base + 0.327, -0.432, 0], 0.084, 0.092, black)
  k.beam([base + 0.327, -0.432, 0], [base + 0.377, -0.558, 0], 0.078, 0.093, black)
}

function tube(k: Kit, x: number, end: number, y: number, d: number, paint: number) {
  k.beam([x, y, 0], [end, y, 0], d, 0, paint, 12)
}

function rail(k: Kit, x: number, n: number, y: number) {
  k.box(x + (n - 1) * 0.055, y, 0, n * 0.11, 0.059, 0.334, black)
  for (let i = 0; i < n; i++) k.box(x + i * 0.11, y + 0.059, 0, 0.077, 0.082, 0.416, steel, 0.015)
}

function stock(k: Kit, x: number, y: number, paint: number, trim: number) {
  tube(k, x - 2.038, x + 0.45, y, 0.323, dark)
  for (let i = 0; i < 3; i++) tube(k, x + 0.068 * i, x + 0.068 * i + 0.04, y, 0.341, black)
  k.transform([x, y, 0], [0, 0, 0], () => {
    k.plate(
      [
        [-2.318, 0.279],
        [-0.433, 0.224],
        [-0.392, -0.16],
        [-1.988, -0.696],
        [-2.232, -0.697],
      ],
      0,
      0.509,
      paint,
    )
    k.plate(
      [
        [-2.304, 0.277],
        [-2.184, 0.277],
        [-2.103, -0.784],
        [-2.235, -0.784],
      ],
      0,
      0.572,
      rubber,
    )
    k.plate(
      [
        [-2.096, 0.286],
        [-1.071, 0.373],
        [-0.457, 0.227],
        [-0.529, 0.04],
        [-2.049, 0.04],
      ],
      0,
      0.573,
      trim,
    )
    for (const s of sides) {
      k.plate(
        [
          [-1.979, -0.038],
          [-1.041, -0.044],
          [-1.919, -0.406],
        ],
        s * 0.251,
        0.064,
        dark,
      )
      k.box(-0.734, 0.141, s * 0.289, 0.208, 0.164, 0.032, orange)
    }
    pin(k, -2.018, -0.524, 0.277, 0.064)
    pin(k, -0.592, -0.097, 0.27)
  })
}

function sight(k: Kit, x: number, y: number) {
  k.box(x, y + 0.042, 0, 0.631, 0.113, 0.468, dark, 0.044)
  k.box(x - 0.084, y + 0.11, 0, 0.324, 0.123, 0.385, black)
  tube(k, x - 0.286, x + 0.207, y + 0.236, 0.369, steel)
  tube(k, x - 0.101, x + 0.062, y + 0.236, 0.433, dark)
  tube(k, x + 0.184, x + 0.333, y + 0.236, 0.416, black)
  tube(k, x + 0.299, x + 0.34, y + 0.236, 0.316, 0x31b1c9)
  k.drum(x, y + 0.44, 0, 0.084, 0.093, dark, 8)
  pin(k, x - 0.16, y + 0.017, 0.253)
  pin(k, x + 0.165, y + 0.017, 0.253)
}

function magazine(k: Kit, x: number, paint: number, line: number) {
  k.transform([x, -0.216, 0], [0, 0, 0.18], () => {
    k.plate(
      [
        [-0.292, 0.224],
        [0.268, 0.223],
        [0.276, -0.549],
        [0.378, -1.029],
        [-0.202, -1.117],
        [-0.29, -0.527],
      ],
      0,
      0.421,
      paint,
    )
    for (const s of sides) {
      for (let i = 0; i < 3; i++) {
        const u = -0.167 + i * 0.155
        k.box(u, -0.388, 0.206 * s, 0.044, 0.386, 0.029, black)
        k.beam([u, -0.564, 0.212 * s], [u + 0.048, -0.836, 0.212 * s], 0.04, 0.028, black)
      }
    }
    k.box(0.073, -1.042, 0, 0.628, 0.127, 0.468, rubber, 0.031)
    k.box(0.053, -0.904, 0, 0.604, 0.096, 0.443, line)
  })
}

function carbine(k: Kit) {
  stock(k, -1.281, 0.191, sand, tan)
  handle(k, -0.979, brown)
  magazine(k, 0.122, dark, sand)
  k.plate(
    [
      [-1.395, 0.454],
      [0.55, 0.45],
      [0.526, -0.29],
      [-0.054, -0.34],
      [-1.107, -0.319],
      [-1.395, -0.156],
    ],
    0,
    0.516,
    sand,
  )
  k.box(-0.477, 0.317, 0, 2.056, 0.184, 0.606, tan, 0.049)
  k.plate(
    [
      [-0.215, -0.059],
      [0.409, -0.118],
      [0.484, -0.49],
      [-0.11, -0.443],
    ],
    0,
    0.511,
    brown,
  )
  tube(k, 0.421, 3.39, 0.151, 0.248, dark)
  k.box(1.417, 0.127, 0, 1.905, 0.58, 0.539, steel, 0.097, 0.87)
  k.box(1.372, 0.263, 0, 1.862, 0.273, 0.579, tan, 0.053, 0.913)
  k.box(1.527, -0.055, 0, 1.657, 0.269, 0.58, sand, 0.075, 0.929)
  rail(k, -1.29, 33, 0.467)
  rail(k, 2.218, 3, 0.457)
  sight(k, -0.533, 0.571)
  k.box(2.381, 0.426, 0, 0.171, 0.793, 0.234, dark, 0.034, 0.817)
  k.box(2.381, 0.801, 0, 0.178, 0.068, 0.204, orange)
  for (const s of sides) {
    k.box(-0.612, 0.141, s * 0.264, 0.916, 0.173, 0.081, dark, 0.052)
    k.box(-0.747, 0.143, s * 0.304, 0.534, 0.112, 0.057, black, 0.017)
    k.box(-0.39, 0.145, s * 0.317, 0.153, 0.086, 0.062, steel)
    for (let i = 0; i < 7; i++) {
      k.box(0.642 + i * 0.238, 0.264, s * 0.28, 0.146, 0.091, 0.057, dark, 0.026)
      k.box(0.633 + i * 0.238, -0.038, s * 0.287, 0.097, 0.114, 0.052, brown, 0.015)
    }
    for (let j = 0; j < 3; j++) k.box(-1.277 + j * 0.105, 0.309, s * 0.308, 0.054, 0.158, 0.03, orange)
    k.box(0.106, 0.071, 0.265 * s, 0.258, 0.111, 0.05, ivory)
  }
  pin(k, -1.157, -0.116, 0.289, 0.074)
  pin(k, -0.227, -0.154, 0.277)
  pin(k, 0.433, 0.099, 0.294)
  tube(k, 2.558, 2.839, 0.151, 0.287, steel)
  tube(k, 3.092, 3.27, 0.151, 0.341, black)
  tube(k, 3.249, 3.381, 0.151, 0.339, orange)
  tube(k, 3.361, 3.836, 0.151, 0.42, dark)
  for (let i = 0; i < 3; i++) k.box(3.448 + i * 0.13, 0.151, 0, 0.061, 0.211, 0.418, black)
  tube(k, 3.82, 3.864, 0.151, 0.283, black)
}

function shotgun(k: Kit) {
  const crimson = 0xcd412d
  const wood = 0x99482f
  k.plate(
    [
      [-3.73, 0.297],
      [-2.071, 0.244],
      [-1.347, 0.147],
      [-1.274, -0.12],
      [-3.591, -0.894],
    ],
    0,
    0.558,
    wood,
  )
  k.plate(
    [
      [-3.863, 0.315],
      [-3.694, 0.301],
      [-3.539, -0.921],
      [-3.71, -0.919],
    ],
    0,
    0.62,
    black,
  )
  k.plate(
    [
      [-3.607, 0.306],
      [-2.358, 0.324],
      [-2.117, 0.119],
      [-3.494, 0.08],
    ],
    0,
    0.617,
    dark,
  )
  handle(k, -1.573, wood)
  tube(k, -0.124, 3.77, 0.25, 0.363, steel)
  tube(k, -0.154, 3.414, -0.173, 0.289, dark)
  k.plate(
    [
      [-1.836, 0.3],
      [-1.586, 0.47],
      [0.245, 0.438],
      [0.197, -0.295],
      [-1.639, -0.355],
      [-1.849, -0.187],
    ],
    0,
    0.597,
    dark,
  )
  k.box(-0.614, 0.365, 0, 1.589, 0.216, 0.563, steel, 0.06)
  k.box(-0.342, -0.15, 0, 1.172, 0.29, 0.632, steel, 0.084)
  rail(k, -1.461, 13, 0.479)
  k.box(-1.423, 0.641, 0, 0.144, 0.241, 0.353, black)
  k.box(1.548, -0.144, 0, 1.75, 0.498, 0.649, rubber, 0.061, 0.911)
  k.box(1.548, -0.152, 0, 1.581, 0.469, 0.661, wood, 0.063)
  for (let i = 0; i < 9; i++) k.box(0.89 + i * 0.164, -0.151, 0, 0.079, 0.546, 0.693, brown, 0.034, 0.854)
  k.box(0.741, -0.162, 0, 0.162, 0.529, 0.685, crimson, 0.023)
  k.box(3.058, 0.064, 0, 0.213, 0.859, 0.46, dark, 0.045)
  k.box(3.058, 0.549, 0, 0.08, 0.156, 0.193, crimson)
  tube(k, 3.531, 3.872, 0.25, 0.449, dark)
  tube(k, 3.729, 3.842, 0.25, 0.472, crimson)
  tube(k, 3.87, 3.896, 0.25, 0.338, black)
  tube(k, 3.217, 3.514, -0.173, 0.321, rubber)
  for (const s of sides) {
    k.box(-0.548, 0.165, s * 0.299, 0.924, 0.207, 0.083, black, 0.027)
    k.box(-0.37, 0.154, s * 0.349, 0.457, 0.18, 0.054, highlight)
    k.box(-0.627, 0.16, s * 0.406, 0.234, 0.092, 0.219, black)
    k.box(-2.718, -0.211, s * 0.299, 1.283, 0.246, 0.113, rubber)
    for (let j = 0; j < 5; j++) {
      const x = -3.187 + j * 0.219
      const z = s * 0.397
      k.drum(x, -0.179, z, 0.094, 0.569, crimson, 10)
      k.drum(x, 0.065, z, 0.1, 0.105, 0xf3ac45, 10)
      k.drum(x, -0.213, z, 0.102, 0.126, black, 10)
    }
  }
  pin(k, -1.416, -0.118, 0.332, 0.071)
  pin(k, -0.014, -0.099, 0.339)
}

function viper(k: Kit) {
  const turf = 0x738674,
    olive = 0x516455,
    acid = 0xe1c14e
  k.box(-1.839, 0.288, 0, 1.491, 0.116, 0.274, steel, 0.034)
  k.beam([-2.435, -0.314, 0], [-1.162, 0.019, 0], 0.136, 0.219, steel)
  k.plate(
    [
      [-2.644, 0.426],
      [-2.432, 0.426],
      [-2.42, -0.537],
      [-2.633, -0.49],
    ],
    0,
    0.385,
    dark,
  )
  k.box(-1.793, 0.34, 0, 0.711, 0.179, 0.38, rubber, 0.032)
  k.box(-1.226, 0.038, 0, 0.234, 0.767, 0.414, olive, 0.07)
  handle(k, -0.915, olive)
  k.plate(
    [
      [-1.107, 0.345],
      [-0.971, 0.498],
      [1.014, 0.474],
      [1.138, 0.169],
      [1.016, -0.294],
      [-0.948, -0.303],
      [-1.101, -0.131],
    ],
    0,
    0.53,
    turf,
  )
  k.box(0.02, 0.41, 0, 2.079, 0.186, 0.511, olive, 0.078, 0.89)
  k.box(0.523, 0.03, 0, 1.143, 0.583, 0.59, dark, 0.069)
  k.box(0.55, 0.102, 0, 1.151, 0.38, 0.623, olive, 0.047)
  rail(k, -0.873, 18, 0.506)
  sight(k, -0.445, 0.616)
  k.transform([0.225, -0.188, 0], [0, 0, -0.105], () => {
    k.box(0, -0.5, 0, 0.39, 1.152, 0.345, rubber, 0.049)
    k.box(0, -0.67, 0, 0.405, 0.14, 0.369, acid)
    k.box(0, -1.112, 0, 0.473, 0.166, 0.39, black, 0.036)
    for (let i = 0; i < 3; i++) k.box(0, -0.806 - i * 0.087, 0, 0.408, 0.036, 0.37, steel)
  })
  k.plate(
    [
      [0.568, -0.171],
      [1.017, -0.168],
      [1.059, -0.387],
      [0.694, -0.841],
      [0.517, -0.781],
    ],
    0,
    0.406,
    dark,
  )
  for (const s of sides) {
    k.box(-0.573, 0.207, s * 0.244, 0.734, 0.156, 0.092, black)
    k.box(-0.717, 0.206, s * 0.288, 0.308, 0.117, 0.059, steel)
    k.box(-0.606, 0.214, s * 0.358, 0.094, 0.081, 0.177, acid)
    for (let i = 0; i < 6; i++) {
      k.box(0.128 + i * 0.168, 0.119, s * 0.311, 0.083, 0.178, 0.022, black)
    }
    k.box(-0.16, 0.052, s * 0.268, 0.133, 0.062, 0.017, acid)
  }
  pin(k, -1.226, 0.167, 0.224, 0.067)
  pin(k, -0.883, -0.137, 0.288, 0.045)
  tube(k, 0.945, 1.294, 0.152, 0.29, black)
  tube(k, 1.192, 1.359, 0.152, 0.412, acid)
  tube(k, 1.349, 2.587, 0.152, 0.509, dark)
  tube(k, 2.556, 2.688, 0.152, 0.469, rubber)
  tube(k, 2.684, 2.697, 0.152, 0.259, black)
  for (const x of [1.44, 1.571, 2.301, 2.425]) tube(k, x, x + 0.05, 0.152, 0.494, steel)
}

function marksman(k: Kit) {
  const slate = 0x486074,
    ice = 0xb4ced4,
    lens = 0x34c7f1
  stock(k, -2.168, 0.142, slate, ice)
  handle(k, -1.648, dark)
  k.plate(
    [
      [-2.105, 0.388],
      [0.314, 0.407],
      [0.392, -0.285],
      [-1.891, -0.298],
      [-2.14, -0.15],
    ],
    0,
    0.536,
    slate,
  )
  k.box(-0.891, 0.262, 0, 2.466, 0.367, 0.564, ice, 0.077)
  k.box(-0.383, -0.488, 0, 0.788, 0.876, 0.46, dark, 0.059, 0.961)
  k.box(-0.381, -0.902, 0, 0.833, 0.175, 0.51, steel, 0.061)
  k.box(-0.381, -0.806, 0, 0.797, 0.073, 0.471, lens)
  for (let j = 0; j < 4; j++) k.box(-0.621 + 0.165 * j, -0.547, 0, 0.072, 0.324, 0.484, black)
  rail(k, -1.965, 20, 0.479)
  for (const x of [-1.517, -0.324]) k.box(x, 0.681, 0, 0.319, 0.316, 0.429, dark, 0.043)
  tube(k, -2.341, 0.431, 1.003, 0.387, black)
  tube(k, -1.534, -1.249, 1.003, 0.46, slate)
  tube(k, -0.541, -0.164, 1.003, 0.453, slate)
  tube(k, -2.546, -1.902, 1.003, 0.574, dark)
  tube(k, -2.327, -2.279, 1.003, 0.581, highlight)
  tube(k, -2.568, -2.541, 1.003, 0.446, lens)
  k.drum(-0.884, 1.248, 0, 0.192, 0.25, steel)
  k.drum(-0.884, 1.339, 0, 0.216, 0.118, black)
  k.beam([-0.883, 1.018, -0.292], [-0.883, 1.018, 0.292], 0.337, 0, steel, 12)
  k.transform([0.067, 1.003, 0], [0, 0, -Math.PI / 2], () => k.drum(0, 0, 0, 0.215, 0.461, dark, 12, 1.52))
  tube(k, 0.259, 0.737, 1.003, 0.675, steel)
  tube(k, 0.553, 0.629, 1.003, 0.683, lens)
  tube(k, 0.645, 0.773, 1.003, 0.691, black)
  tube(k, 0.752, 0.783, 1.003, 0.529, lens)
  tube(k, 0.157, 4.51, 0.176, 0.25, dark)
  k.box(1.134, 0.104, 0, 2.065, 0.536, 0.47, slate, 0.068)
  k.box(1.18, 0.24, 0, 2.063, 0.283, 0.537, ice, 0.055)
  rail(k, 0.371, 15, 0.416)
  for (const s of sides) {
    k.box(-0.889, 0.227, s * 0.274, 1.218, 0.149, 0.088, dark, 0.032)
    k.box(-0.66, 0.22, s * 0.318, 0.712, 0.085, 0.036, highlight)
    k.beam([-1.306, 0.259, 0.299 * s], [-1.151, -0.093, 0.558 * s], 0.096, 0.082, steel)
    k.beam([-1.212, -0.115, 0.541 * s], [-1.064, -0.132, 0.595 * s], 0.189, 0, black, 8)
    for (let j = 0; j < 8; j++) {
      k.box(0.394 + j * 0.221, 0.211, s * 0.261, 0.124, 0.109, 0.052, slate, 0.023)
    }
    k.beam([1.855, -0.12, s * 0.181], [2.96, -0.141, s * 0.269], 0.118, 0.096, steel)
    k.box(2.99, -0.143, s * 0.256, 0.12, 0.152, 0.212, rubber)
  }
  pin(k, -1.859, -0.079, 0.291, 0.062)
  pin(k, -0.256, -0.109, 0.286)
  tube(k, 2.171, 2.335, 0.176, 0.33, steel)
  tube(k, 3.824, 4.034, 0.176, 0.323, black)
  tube(k, 4.022, 4.146, 0.176, 0.337, orange)
  k.box(4.543, 0.176, 0, 0.799, 0.463, 0.521, steel, 0.078, 0.86)
  tube(k, 4.874, 5.024, 0.176, 0.33, black)
  for (let i = 0; i < 3; i++) k.box(4.324 + i * 0.214, 0.176, 0, 0.104, 0.285, 0.526, black)
}

const designs = { carbine, shotgun, smg: viper, marksman }

export function displayWeapon(kind: Loadout) {
  const k = new Kit()
  designs[kind](k)
  return k.build().center()
}

/** Match the armory silhouette on the operator, including the equipped
 * optic and paint. The supporting hand stays at the same rig attachment. */
export function carriedWeapon(kind: Loadout) {
  const mesh = displayWeapon(kind)
  const extent = mesh.boundingBox!
  const length = { smg: 1.233, shotgun: 1.507, carbine: 1.539, marksman: 1.807 }[kind]
  const scale = length / (extent.max.x - extent.min.x)
  mesh.scale(scale, scale * 1.211, scale * 1.446)
  mesh.rotateY(-Math.PI / 2)
  const rise = { smg: 0.088, shotgun: 0.119, carbine: 0.095, marksman: 0.031 }[kind]
  return mesh.translate(0, -rise, length * 0.5)
}
