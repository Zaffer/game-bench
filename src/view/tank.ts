import { Mesh } from 'three/webgpu'
import type { Armor } from '../game/armor'
import { Kit } from './geometry'

const dark = 0x181f2a,
  tread = 0x25293a,
  steel = 0x475466,
  shell = 0x515e72
const vent = 0x11171f,
  edge = 0x737d8a,
  red = 0xe52b25,
  shade = 0x27344a,
  warm = 0xffd693

export function hull(k: Kit) {
  k.box(0, 0.71, 0, 3.48, 1.12, 5.35, dark, 0.38)
  k.box(0, 1.12, 0, 4.32, 0.68, 5.47, shade, 0.39, 0.946)
  k.box(0, 1.48, -0.13, 3.9, 0.39, 4.97, steel, 0.3, 0.973)
  k.box(0, 1.536, 1.986, 2.8, 0.41, 1.454, shell, 0.21, 0.9)
  k.box(0, 1.566, 2.3, 1.49, 0.374, 0.672, edge, 0.12, 0.89)
  k.box(0, 1.76, 2.333, 0.95, 0.074, 0.15, vent)
  k.drum(0, 1.67, 0, 1.45, 0.24, dark, 16)
  k.drum(0, 1.743, 0, 1.396, 0.21, edge, 16)
  // The yellow cooling grille stays on the north end even as the turret turns.
  const caution = 0xffb614
  k.box(0, 1.699, -2.097, 3.2, 0.192, 1.253, vent, 0.106)
  k.box(0, 1.813, -2.594, 3.066, 0.121, 0.262, caution, 0.069)
  for (let i = 0; i < 4; i++) k.box(0, 1.809, -2.34 + i * 0.211, 2.826, 0.087, 0.101, caution)
  for (const s of [-1, 1]) {
    k.box(s * 1.793, 0.68, 0, 0.816, 1.32, 5.638, tread, 0.173, 0.964)
    k.box(s * 1.848, 1.34, 0, 0.617, 0.14, 5.46, dark, 0.103)
    for (let i = 0; i < 6; i++) {
      const z = (i - 2.5) * 0.813
      k.beam([s * 1.91, 0.63, z], [s * 2.225, 0.63, z], 0.726, 0, steel, 10)
      k.beam([s * 2.225, 0.63, z], [s * 2.265, 0.63, z], 0.369, 0, shade, 8)
    }
    // Mid-height armoured skirt broken into articulated panels.
    for (let i = 0; i < 5; i++) {
      const z = (i - 2) * 0.968
      k.box(s * 2.113, 1.09, z, 0.418, 0.963, 0.898, shell, 0.075, 0.88)
      k.box(s * 2.17, 1.499, z, 0.422, 0.133, 0.518, edge, 0.032)
      k.box(s * 2.219, 1.566, z, 0.249, 0.071, 0.218, i === 3 ? red : shade)
    }
    k.box(s * 1.171, 1.646, 2.164, 0.785, 0.337, 0.918, shade, 0.132, 0.83)
    k.box(s * 1.131, 1.839, 2.164, 0.356, 0.079, 0.748, red)
    k.box(s * 1.121, 1.48, 2.625, 0.557, 0.224, 0.216, dark, 0.057)
    k.box(s * 1.103, 1.484, 2.759, 0.389, 0.152, 0.088, warm)
    k.box(s * 1.239, 1.308, -2.553, 0.446, 0.157, 0.32, red)
    k.box(s * 1.702, 1.697, -2.342, 0.462, 0.223, 0.698, caution, 0.084)
    k.box(s * 1.702, 1.824, -2.342, 0.423, 0.056, 0.16, vent)
    k.box(s * 0.583, 0.988, 2.714, 0.698, 0.481, 0.296, steel, 0.118, 0.9)
    k.box(s * 0.583, 0.988, 2.866, 0.386, 0.216, 0.057, dark)
  }
}

function treadBars() {
  const k = new Kit()
  for (const s of [-1, 1]) {
    for (let i = -10; i <= 10; i++) {
      k.box(s * 1.774, 1.401, 0.251 * i, 0.651, 0.13, 0.167, 0x383c48, 0.025)
    }
    for (let i = 0; i < 5; i++)
      for (const end of [-1, 1]) {
        k.box(s * 1.78, 0.237 + 0.236 * i, 2.795 * end, 0.649, 0.112, 0.104, 0x383c48)
      }
  }
  return k.build()
}

function turret() {
  const k = new Kit()
  k.box(0, 2.026, -0.13, 3.242, 0.637, 3.129, shade, 0.612, 0.988)
  k.box(0, 2.347, -0.066, 3.46, 0.687, 3.25, shell, 0.753, 0.817)
  k.box(0, 2.676, -0.121, 2.669, 0.175, 2.521, steel, 0.557, 0.951)
  k.box(0, 2.47, -1.591, 2.523, 0.58, 0.599, dark, 0.142)
  for (const s of [-1, 1]) {
    k.box(s * 0.65, 2.73, -1.519, 1.18, 0.195, 0.594, edge, 0.061)
    k.box(s * 0.65, 2.849, -1.519, 0.31, 0.06, 0.569, red)
    k.box(s * 1.475, 2.317, -0.351, 0.621, 0.61, 1.457, shade, 0.163, 0.91)
    k.box(s * 1.475, 2.648, -0.351, 0.374, 0.059, 1.084, red, 0.045)
    k.transform([s * 1.034, 2.432, 1.03], [0, 0.754 * s, 0], () => {
      k.box(0, 0, 0, 1.34, 0.59, 0.521, edge, 0.083, 0.849)
      k.box(0, 0.295, 0, 1.053, 0.063, 0.189, red)
      k.box(0, -0.036, 0.268, 0.983, 0.132, 0.067, dark)
    })
    for (let i = 0; i < 3; i++) k.drum(s * 1.493, 2.71, 0.159 - i * 0.388, 0.121, 0.27, dark, 8)
  }
  k.drum(-0.547, 2.826, -0.359, 0.61, 0.181, dark, 10)
  k.drum(-0.547, 2.954, -0.359, 0.527, 0.143, edge, 10)
  k.drum(-0.547, 3.039, -0.359, 0.427, 0.051, shade, 10)
  for (const s of [-1, 1]) k.beam([-0.547 + 0.292 * s, 3.079, -0.509], [-0.547, 3.079, -0.124], 0.122, 0.058, red)
  k.box(0.674, 2.797, -0.418, 0.651, 0.409, 0.899, shade, 0.109)
  k.box(0.674, 2.925, 0.105, 0.487, 0.169, 0.272, vent)
  k.box(0.674, 2.925, 0.251, 0.341, 0.085, 0.046, 0xff4226)
  k.beam([0.94, 2.978, -0.789], [0.983, 4.278, -1.053], 0.047, 0.047, dark)
  k.box(0, 2.403, 1.287, 0.937, 0.692, 0.988, shade, 0.13, 0.874)
  return k.build()
}

function cannon() {
  const k = new Kit()
  k.beam([0, 2.39, 1.381], [0, 2.39, 2.597], 0.604, 0, dark, 10)
  k.beam([0, 2.39, 1.897], [0, 2.39, 2.367], 0.682, 0, edge, 10)
  k.beam([0, 2.39, 2.38], [0, 2.39, 4.721], 0.357, 0, steel, 10)
  for (const z of [2.981, 3.146, 3.752])
    k.beam([0, 2.39, z], [0, 2.39, z + 0.106], 0.393, 0, z < 3.3 ? red : dark, 10)
  k.box(0, 2.39, 4.364, 0.533, 0.449, 0.842, dark, 0.061)
  k.box(0, 2.39, 4.575, 0.546, 0.47, 0.208, edge, 0.036)
  k.beam([0, 2.39, 4.764], [0, 2.39, 4.82], 0.365, 0, vent, 10)
  return k.build()
}

/** Parent and moving assemblies share a single material for coherent hit
 * flashes and occlusion. Their geometries are freed with the map. */
export class TankRig {
  private turret: Mesh
  private barrel: Mesh
  private tracks: Mesh

  constructor(body: Mesh) {
    this.turret = new Mesh(turret(), body.material)
    this.barrel = new Mesh(cannon(), body.material)
    this.tracks = new Mesh(treadBars(), body.material)
    for (const m of [this.turret, this.barrel, this.tracks]) m.castShadow = m.receiveShadow = true
    this.turret.add(this.barrel)
    body.add(this.turret, this.tracks)
  }
  sync(a: Armor) {
    this.turret.rotation.y = a.yaw
    this.barrel.position.z = -a.recoil * 3.47
    this.tracks.position.z = -a.tank.z % 0.251
  }
}
