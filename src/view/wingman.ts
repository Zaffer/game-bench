import { Mesh, MeshLambertMaterial } from 'three/webgpu'
import type { Drone } from '../game/battle'
import { Kit } from './geometry'

export class Wingman {
  readonly body: Mesh
  private rotors: Mesh[] = []

  constructor() {
    const dark = 0x142836,
      steel = 0x36677a,
      light = 0xc2d3ce
    const shell = new Kit()
    const fan = new Kit()
    const cyan = 0x55fbe9
    const material = new MeshLambertMaterial({ vertexColors: true })
    fan.box(0, 0, 0, 0.057, 0.029, 0.441, light, 0.026)
    fan.drum(0, 0.011, 0, 0.061, 0.049, cyan, 7)
    const propeller = fan.build()
    shell.box(0, 0, 0, 0.558, 0.337, 0.889, dark, 0.162, 0.79)
    shell.box(0, 0.157, -0.035, 0.535, 0.173, 0.737, light, 0.141, 0.789)
    shell.box(0, 0.247, -0.033, 0.216, 0.036, 0.544, steel, 0.069)
    shell.box(0, 0.261, -0.033, 0.12, 0.036, 0.38, cyan)
    shell.beam([0, -0.072, 0.36], [0, -0.072, 0.531], 0.188, 0.18, steel, 8)
    shell.beam([0, -0.072, 0.53], [0, -0.072, 0.598], 0.129, 0.14, cyan, 8)
    for (const x of [-0.484, 0.484])
      for (const z of [-0.316, 0.316]) {
        shell.beam([0, 0, 0], [x, 0.032, z], 0.112, 0.131, steel)
        shell.drum(x, 0.044, z, 0.237, 0.166, dark, 10, 0.92)
        shell.drum(x, 0.132, z, 0.216, 0.035, steel)
        shell.box(x, 0.005, Math.sign(z) * 0.538, 0.173, 0.087, 0.036, cyan)
        const rotor = new Mesh(propeller, material)
        rotor.position.set(x, 0.191, z)
        this.rotors.push(rotor)
      }
    this.body = new Mesh(shell.build(), material)
    this.body.castShadow = true
    this.body.add(...this.rotors)
  }

  sync(d: Drone | undefined, time: number) {
    this.body.visible = !!d
    if (!d) return
    this.body.position.set(d.x, d.height, d.z)
    this.body.rotation.set(0.049, d.yaw, 0.065 * Math.sin(time * 2.7), 'YXZ')
    this.rotors.forEach((m, i) => {
      m.rotation.y = time * (i % 2 ? 1 : -1) * 36 + i
    })
  }
}
