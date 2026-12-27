import { Random, TAU } from '../game/math'
import { Kit } from './geometry'
import type { XYZ } from './geometry'

/** Folded, split palm leaves in alternating whorls around a curved trunk. */
export function palm(k: Kit, rng: Random, h: number) {
  const angle = rng.range(0, TAU)
  const lean = rng.range(0.23, 0.81)
  const dx = Math.sin(angle) * lean,
    dz = Math.cos(angle) * lean
  const knot = (t: number): XYZ => [dx * t * t, h * t, dz * t * t]
  const sections = Math.floor(2.1 * h)
  for (let i = 0; i < sections; i++) {
    const t = i / sections,
      p = knot(t),
      q = knot(t + 1 / sections)
    const r = 0.223 - 0.096 * t
    k.beam(p, q, r * 2, r * 2, rng.pick([0x765238, 0x97633d, 0x865435]), 7)
    k.drum(...q, r * 1.132, 0.142, 0x553c2c, 7, 0.86)
  }
  k.transform([dx, h, dz], [0, angle, 0], () => {
    for (let i = 0; i < 15; i++) {
      const layer = Math.floor(i / 5)
      const length = ((rng.range(1.714, 2.384) * h) / 4.81) * (1 - 0.083 * layer)
      const width = length * rng.range(0.139, 0.19)
      const rise = -0.325 + layer * 0.37
      const mid = [0x4e5b30, 0x6b803c, 0x92a542][layer]
      const bright = [0x837e37, 0x92983c, 0xaab847][layer]
      k.transform([0, layer * 0.123, 0], [0, (i * TAU) / 5 + layer * 1.831 + rng.range(-0.215, 0.215), 0], () => {
        const node = (t: number, side = 0): XYZ => [
          side * width * Math.sin(Math.PI * t),
          length * (t * rise + 0.271 * Math.sin(Math.PI * t)) - Math.abs(side) * width * 0.392,
          t * length,
        ]
        for (let j = 0; j < 6; j++) {
          const a = j / 6,
            b = (j + 1) / 6
          const notch = j > 1 && j < 5 ? rng.range(0.014, 0.051) : 0
          k.face(node(a), node(b), node(Math.min(1, b + 0.081 - notch), 1), bright, node(a + 0.054, 1))
          k.face(node(a), node(a + 0.065, -1), node(Math.min(1, b + 0.075 - notch), -1), mid, node(b))
          k.face(node(b), node(a), node(a + 0.054, 1), 0x48502e, node(Math.min(1, b + 0.081 - notch), 1))
          k.face(node(b), node(Math.min(1, b + 0.075 - notch), -1), node(a + 0.065, -1), 0x39432c, node(a))
        }
      })
    }
  })
}

export function scrub(k: Kit, rng: Random, r: number) {
  for (let i = 0; i < 13; i++) {
    const t = i * 2.4
    const length = r * rng.range(0.72, 1.21)
    const spread = (0.52 + 0.48 * Math.sin(i)) * length
    const tip: XYZ = [
      Math.sin(t) * spread,
      Math.sqrt(Math.max(0.1, length * length - spread * spread)),
      Math.cos(t) * spread,
    ]
    const right: XYZ = [0.161 * r * Math.cos(t), 0.113, -0.161 * r * Math.sin(t)]
    const left: XYZ = [-right[0], 0.113, -right[2]]
    const origin: XYZ = [0, -0.016, 0]
    k.face(origin, tip, right, rng.pick([0x526138, 0x778942, 0x9c9c4e]))
    k.face(origin, left, tip, rng.pick([0x626d3d, 0x919842, 0xb0a251]))
    k.face(origin, tip, left, 0x505432)
    k.face(origin, right, tip, 0x505432)
  }
}
