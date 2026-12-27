import { Mesh, MeshBasicMaterial } from 'three/webgpu'
import type { RailGun, Mount } from '../game/train'
import { TAU } from '../game/math'
import { Kit } from './geometry'

const rubber = 0x111926,
  iron = 0x263348,
  steel = 0x475b72,
  rim = 0x79899a
const carbon = 0x1c2331,
  hazard = 0xff9d17,
  red = 0xd32e22,
  rust = 0x862424,
  glow = 0xffeca5

function wheelset(k: Kit, s: number, x: number) {
  if (s > 0) k.box(x, 0.668, 0, 2.39, 0.574, 3.03, rubber, 0.18)
  for (const axle of [-1, 1]) {
    const a = x + axle * 0.612
    for (const [d, z, color] of [
      [1.088, 1.584, rubber],
      [0.896, 1.689, steel],
      [0.732, 1.708, iron],
      [0.438, 1.747, rim],
    ]) {
      k.beam([a, 0.58, s * 1.361], [a, 0.58, s * z], d, 0, color, 12)
    }
  }
  k.box(x, 0.854, s * 1.58, 2.536, 0.251, 0.182, iron, 0.054)
  k.box(x, 0.527, s * 1.784, 1.388, 0.112, 0.095, steel, 0.018)
  for (const c of [-1, 1]) k.box(x + c * 0.631, 0.533, s * 1.781, 0.264, 0.32, 0.096, carbon, 0.036)
}

/** The entire train runs on the same wheelbase. Local -X is the engine nose. */
export function carriage(k: Kit, engine: boolean) {
  k.box(0, 0.764, 0, 7.154, 0.64, 2.695, iron, 0.16)
  k.box(0, 1.139, 0, 7.316, 0.493, 3.718, steel, 0.193)
  k.box(0, 1.318, 0, 7.28, 0.242, 3.754, iron, 0.147)
  k.box(0, 1.463, 0, 6.988, 0.187, 3.478, steel, 0.147)
  for (const s of [-1, 1]) {
    k.box(s * 3.668, 0.863, 0, 0.385, 0.249, 0.471, rubber)
    k.box(0, 1.281, s * 1.864, 6.944, 0.104, 0.069, engine ? hazard : rust)
    k.box(0, 0.558, s * 1.476, 1.84, 0.683, 0.436, carbon, 0.093)
    for (let i = 0; i < 8; i++) k.box(i * 0.194 - 0.684, 0.58, s * 1.69, 0.072, 0.561, 0.079, steel)
    for (const x of [-2.126, 2.126]) wheelset(k, s, x)
    for (const end of [-1, 1]) {
      k.box(end * 3.25, 1.002, s * 1.735, 0.395, 0.644, 0.32, iron)
      k.box(end * 3.25, 1.166, s * 1.914, 0.182, 0.147, 0.12, glow)
    }
  }
  if (engine) locomotive(k)
  else gunDeck(k)
}

function locomotive(k: Kit) {
  const paint = 0x446475,
    trim = 0x94abad
  k.box(0.07, 2.097, 0, 6.811, 1.072, 3.176, paint, 0.33, 0.932)
  k.box(0.69, 2.63, 0, 4.797, 0.617, 2.739, steel, 0.37, 0.866)
  k.box(0.69, 2.969, 0, 4.521, 0.183, 2.332, iron, 0.263)
  k.box(-2.038, 2.847, 0, 2.267, 1.474, 3.218, paint, 0.324, 0.941)
  k.box(-2.036, 3.145, 0, 2.302, 0.577, 3.242, rubber, 0.319, 0.94)
  k.box(-2.036, 3.509, 0, 2.46, 0.213, 3.35, trim, 0.266, 0.956)
  k.box(-2.036, 3.671, 0, 1.969, 0.141, 2.962, steel, 0.23, 0.92)
  k.box(-2.038, 3.776, 0, 0.746, 0.181, 1.368, iron, 0.127)
  k.box(-2.039, 3.874, 0, 0.599, 0.047, 1.237, rim, 0.082)
  k.drum(-1.244, 3.818, 0.83, 0.157, 0.187, rubber, 9)
  k.drum(-1.244, 3.981, 0.83, 0.098, 0.287, hazard, 9)
  // Steel plow and a pair of high lamps across the front.
  k.box(-3.421, 0.741, 0, 0.471, 1.073, 3.834, iron, 0.174, 0.851)
  k.box(-3.607, 0.433, 0, 0.173, 0.143, 3.593, trim, 0.065)
  for (let i = -3; i <= 3; i++)
    k.transform([-3.664, 0.81, i * 0.414], [-0.48, 0, 0.044], () => {
      k.box(0, 0, 0, 0.047, 0.593, 0.197, hazard)
    })
  for (const s of [-1, 1]) {
    k.box(-3.336, 1.749, s * 1.018, 0.231, 0.476, 0.676, rubber, 0.096)
    k.box(-3.46, 1.812, s * 1.018, 0.116, 0.275, 0.436, glow, 0.038)
    k.box(-3.168, 3.137, s * 0.674, 0.097, 0.391, 1.056, 0xffbe55, 0.026)
    k.box(-2.446, 3.132, s * 1.604, 0.674, 0.399, 0.125, glow, 0.047)
    k.box(-1.573, 3.132, s * 1.604, 0.743, 0.399, 0.125, 0xffc353, 0.047)
    k.box(-2.038, 2.553, s * 1.6, 1.816, 0.182, 0.092, hazard)
    k.box(0.837, 2.137, s * 1.564, 3.698, 0.748, 0.117, carbon)
    for (let i = 0; i < 15; i++) k.box(-0.773 + i * 0.233, 2.147, s * 1.638, 0.079, 0.741, 0.093, steel)
    k.box(0.721, 1.718, s * 1.753, 4.279, 0.084, 0.24, rim)
    for (let i = 0; i < 5; i++) k.drum(-1.046 + i * 1.045, 2.041, s * 1.826, 0.041, 0.658, hazard, 6)
    k.beam([-1.056, 2.367, s * 1.826], [3.138, 2.367, s * 1.826], 0.086, 0, hazard, 7)
    for (let j = 0; j < 4; j++) k.box(2.759, 1.697 + j * 0.225, s * 1.659, 0.573, 0.099, 0.187, rim)
  }
  // Vented inspection covers and exhaust stacks.
  for (const x of [0.846, 2.072]) {
    k.drum(x, 3.109, 0, 0.596, 0.168, rim, 14)
    k.drum(x, 3.191, 0, 0.537, 0.073, rubber, 14)
    for (let i = -3; i <= 3; i++) k.box(x + i * 0.134, 3.243, 0, 0.051, 0.042, Math.sqrt(1 - i * i * 0.083), steel)
  }
  for (const s of [-1, 1]) {
    k.drum(-0.35, 3.219, s * 0.531, 0.326, 0.415, steel, 9, 0.883)
    k.drum(-0.35, 3.425, s * 0.531, 0.258, 0.098, rubber, 9)
  }
}

function gunDeck(k: Kit) {
  k.drum(0, 1.566, 0, 1.683, 0.26, carbon, 16)
  k.drum(0, 1.706, 0, 1.551, 0.161, steel, 16)
  for (const s of [-1, 1]) {
    k.box(s * 2.62, 1.74, 0, 1.612, 0.513, 3.119, iron, 0.126, 0.954)
    k.box(s * 2.62, 2.015, 0, 1.411, 0.069, 2.914, steel, 0.08)
    for (let i = -3; i <= 3; i++) {
      k.box(s * 2.69, 2.061, 0.366 * i, 1.124, 0.044, 0.173, carbon, 0.029)
      k.box(s * 2.74, 2.093, 0.366 * i, 1.012, 0.025, 0.076, rim)
    }
    k.box(s * 2.068, 2.129, 0, 0.181, 0.143, 2.652, red, 0.061)
    for (const end of [-1, 1]) {
      k.box(s * 2.629, 1.607, end * 1.736, 1.451, 0.492, 0.339, steel, 0.065)
      k.box(s * 2.523, 1.851, end * 1.741, 0.857, 0.044, 0.229, red)
    }
  }
}

function turret(type: Mount) {
  const k = new Kit()
  k.drum(0, 1.867, 0, 1.414, 0.315, rubber, 12)
  k.drum(0, 2.094, 0, 1.39, 0.234, red, 12, 0.961)
  k.box(0, 2.363, -0.126, 2.782, 0.752, 2.397, steel, 0.373, 0.914)
  k.box(0, 2.725, -0.126, 2.387, 0.164, 2.124, iron, 0.295)
  if (type === 'howitzer') {
    // Split arms hold the two steeply elevated tubes.
    k.box(0, 2.817, -0.73, 2.474, 0.841, 0.873, red, 0.136, 0.913)
    for (const s of [-1, 1]) {
      k.box(s * 1.073, 2.729, 0.072, 0.569, 0.854, 1.682, rim, 0.145)
      k.box(s * 1.048, 3.154, 0.072, 0.472, 0.119, 1.271, rust)
      k.beam([s * 0.847, 2.864, 0.341], [s * 1.474, 2.864, 0.341], 0.638, 0, iron, 10)
      k.beam([s * 1.474, 2.864, 0.341], [s * 1.586, 2.864, 0.341], 0.337, 0, red, 8)
    }
    k.box(0, 3.262, -0.735, 1.427, 0.07, 0.415, rubber)
    for (let i = -2; i <= 2; i++) k.box(i * 0.243, 3.308, -0.735, 0.106, 0.061, 0.334, hazard)
  } else {
    k.drum(0, 2.824, -0.343, 0.785, 0.252, steel, 10)
    k.drum(0, 2.955, -0.343, 0.671, 0.136, carbon, 10)
    k.drum(0, 3.056, -0.343, 0.565, 0.087, red, 10)
    for (const s of [-1, 1]) {
      k.box(s * 1.136, 2.719, 0.184, 0.514, 0.436, 1.67, red, 0.081, 0.89)
      k.box(s * 1.118, 2.912, 0.185, 0.313, 0.112, 1.119, rust, 0.071)
      k.box(s * 1.129, 2.797, 1.03, 0.241, 0.214, 0.114, glow)
    }
    const count = type === 'burst' ? 1 : 3
    for (let i = 0; i < count; i++) k.box((i - (count - 1) / 2) * 0.223, 3.116, -0.343, 0.12, 0.056, 0.696, glow)
  }
  return k.build()
}

function armament(type: Mount) {
  const k = new Kit()
  if (type === 'howitzer') {
    for (const s of [-1, 1]) {
      k.transform([s * 0.486, 2.775, 0.14], [-0.755, 0, 0], () => {
        const tube = (from: number, to: number, w: number, color: number) =>
          k.beam([0, 0, from], [0, 0, to], w, 0, color, 10)
        tube(-0.56, 2.19, 0.763, carbon)
        tube(0.537, 1.536, 0.814, steel)
        tube(1.487, 1.662, 0.853, red)
        tube(2.103, 2.543, 0.906, rim)
        tube(2.511, 2.61, 0.949, red)
        tube(2.611, 2.62, 0.627, rubber)
      })
    }
  } else if (type === 'burst') {
    k.beam([0, 2.512, 0.444], [0, 2.512, 1.677], 1.113, 0, rubber, 12)
    k.beam([0, 2.512, 1.18], [0, 2.512, 1.32], 1.167, 0, red, 12)
    for (let i = 0; i < 6; i++) {
      const x = 0.298 * Math.cos((i * TAU) / 6),
        y = 2.512 + 0.298 * Math.sin((i * TAU) / 6)
      k.beam([x, y, 1.261], [x, y, 3.64], 0.24, 0, steel, 7)
      k.beam([x, y, 3.607], [x, y, 3.73], 0.224, 0, rubber, 7)
    }
    for (const z of [1.866, 2.281, 3.2])
      k.beam([0, 2.512, z], [0, 2.512, z + 0.138], 0.931, 0, z === 3.2 ? red : iron, 10)
  } else {
    for (const s of [-1, 1]) {
      k.box(s * 0.496, 2.563, 1.063, 0.716, 0.701, 1.038, iron, 0.11)
      k.beam([s * 0.496, 2.6, 1.263], [s * 0.496, 2.6, 3.574], 0.378, 0, rim, 10)
      k.beam([s * 0.496, 2.6, 1.552], [s * 0.496, 2.6, 1.97], 0.517, 0, red, 10)
      k.box(s * 0.496, 2.599, 3.228, 0.536, 0.546, 0.876, carbon, 0.074)
      k.box(s * 0.496, 2.599, 3.332, 0.546, 0.557, 0.175, red)
    }
  }
  return k.build()
}

function damage() {
  const k = new Kit()
  k.drum(0, 1.819, 0, 1.39, 0.154, rubber, 13)
  k.drum(0, 1.883, 0, 1.019, 0.174, 0x45211e, 9)
  for (let i = 0; i < 8; i++) {
    k.transform([0, 1.826, 0], [0.261 * Math.sin(i * 7), i * 0.785, 0.219 * Math.cos(i)], () => {
      k.box(0, 0.136, 1.047, 0.749, 0.286, 0.564, carbon, 0.063, 0.846)
      k.box(0, 0.166, 0.743, 0.552, 0.096, 0.184, 0xf25115)
    })
  }
  return k.build()
}

export class RailRig {
  private mount: Mesh
  private arm: Mesh
  private wreck: Mesh
  private lamps: Mesh
  private light = new MeshBasicMaterial({ color: 0xff4817 })

  constructor(body: Mesh, type: Mount) {
    this.mount = new Mesh(turret(type), body.material)
    this.arm = new Mesh(armament(type), body.material)
    this.wreck = new Mesh(damage(), body.material)
    for (const mesh of [this.mount, this.arm, this.wreck]) mesh.castShadow = mesh.receiveShadow = true
    const k = new Kit()
    for (const s of [-1, 1]) {
      k.box(s * 2.066, 2.218, 0, 0.113, 0.06, 2.41, 0xffffff)
      k.box(0, 1.452, s * 1.851, 2.416, 0.096, 0.079, 0xffffff)
    }
    this.lamps = new Mesh(k.build(), this.light)
    this.mount.add(this.arm)
    body.add(this.mount, this.lamps, this.wreck)
  }

  sync(g: RailGun, time: number) {
    const active = g.car.kind === 'railgun'
    this.mount.visible = this.lamps.visible = active
    this.wreck.visible = !active
    this.mount.rotation.y = g.yaw
    this.arm.position.z = -g.recoil * 2.21
    this.arm.position.y = g.type === 'howitzer' ? -g.recoil * 1.39 : 0
    const charging = g.warning > 0 && Math.floor(time * 12) % 2 === 0
    this.light.color.setHex(charging || g.burst ? 0xffff88 : 0xff3828)
  }
}
