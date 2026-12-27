import { Kit } from './geometry'
import type { XYZ } from './geometry'

const charcoal = 0x191d24
const tire = 0x282831
const trim = 0x3c4646
const rivet = 0x7b8380
const glass = 0x183240
const reflection = 0x325362
const amber = 0xff9a21
const ivory = 0xfff1c2
const red = 0xc73020

function wheel(k: Kit, r: number, width: number) {
  k.drum(0, 0, 0, r, width, tire, 16)
  k.drum(0, 0, 0, r * 0.889, width + 0.058, charcoal, 16)
  k.drum(0, 0, 0, r * 0.565, width + 0.068, trim, 10)
  k.drum(0, 0, 0, r * 0.397, width + 0.075, 0x565853, 8)
  k.drum(0, 0, 0, r * 0.173, width + 0.104, charcoal, 8)
  for (let j = 0; j < 14; j++) {
    k.transform([0, 0, 0], [0, (j * Math.PI) / 7, 0], () => {
      k.box(0, 0, r, r * 0.28, width + 0.015, r * 0.098, charcoal)
    })
  }
}

function rack(k: Kit, x: number, y: number, z: number, w: number, d: number) {
  k.box(x, y, z, w, 0.046, d, charcoal)
  for (const side of [-1, 1]) k.box(x + side * w * 0.481, y + 0.065, z, 0.053, 0.099, d, trim)
  for (let i = -2; i <= 2; i++) k.box(x, y + 0.048, z + d * 0.208 * i, w, 0.064, 0.053, rivet)
}

/** Short wheelbase armored patrol truck. The nose points along local +Z. */
export function patrolTruck(k: Kit, paint = 0x727455, soft = 0x9c9a68) {
  k.box(0, 0.567, 0, 2.352, 0.365, 4.72, charcoal, 0.09)
  k.box(0, 0.939, 0, 2.432, 0.781, 4.802, paint, 0.128)
  k.box(0, 1.229, -0.425, 2.516, 0.362, 3.675, paint, 0.088)
  // Sloping cab, windshield and rear hatch
  k.box(0, 1.736, -0.37, 2.258, 1.085, 2.733, paint, 0.152, 0.83)
  k.transform([0, 1.814, 0.876], [-0.278, 0, 0], () => {
    k.box(0, 0, 0, 2.096, 0.84, 0.089, charcoal, 0.035)
    for (const s of [-1, 1]) {
      k.box(s * 0.483, 0, 0.054, 0.886, 0.653, 0.039, glass)
      k.box(s * 0.483, 0.199, 0.079, 0.886, 0.222, 0.018, reflection)
      k.beam([s * 0.126, -0.281, 0.096], [s * 0.751, -0.135, 0.096], 0.045, 0.031, charcoal)
    }
  })
  k.box(0, 2.205, -0.412, 2.126, 0.132, 2.461, soft, 0.08)
  rack(k, 0, 2.284, -0.412, 1.91, 1.846)
  k.box(-0.411, 2.467, -0.798, 0.793, 0.321, 0.823, paint, 0.05)
  k.box(0.307, 2.503, -0.711, 0.534, 0.419, 1.056, 0x735c39, 0.044)
  k.box(0.307, 2.526, -0.711, 0.551, 0.432, 0.119, trim)
  k.drum(0, 2.395, 0.252, 0.39, 0.067, trim, 12)
  k.drum(0, 2.438, 0.252, 0.332, 0.021, paint, 12)
  k.box(0.002, 2.473, 0.217, 0.311, 0.068, 0.058, trim)
  // Engine hood, vents and radiator
  k.box(0, 1.352, 1.671, 2.364, 0.294, 1.352, soft, 0.093, 0.956)
  k.box(0, 1.482, 1.693, 1.397, 0.146, 1.094, paint, 0.062, 0.843)
  for (let j = 0; j < 5; j++) k.box(0, 1.559, 1.31 + j * 0.134, 0.987, 0.027, 0.062, trim)
  k.box(0, 1.031, 2.408, 1.558, 0.654, 0.092, charcoal)
  for (let j = -4; j <= 4; j++) k.box(j * 0.167, 1.031, 2.467, 0.087, 0.672, 0.059, paint)
  k.box(0, 0.683, 2.411, 2.717, 0.231, 0.321, trim, 0.061)
  k.box(0, 0.651, -2.38, 2.703, 0.194, 0.348, trim, 0.075)
  for (const s of [-1, 1]) {
    k.box(s * 0.981, 1.047, 2.385, 0.38, 0.336, 0.142, charcoal)
    k.box(s * 0.981, 1.058, 2.479, 0.278, 0.191, 0.048, ivory)
    k.box(s * 1.173, 1.058, 2.454, 0.082, 0.182, 0.042, amber)
    k.box(s * 1.159, 1.021, -2.373, 0.216, 0.362, 0.146, red)
    k.box(s * 0.901, 1.431, -1.956, 0.268, 0.551, 0.931, paint, 0.062)
    k.box(s * 1.216, 0.671, -0.063, 0.283, 0.083, 2.106, trim)
    k.box(s * 1.261, 1.069, -0.241, 0.078, 0.466, 1.796, soft)
    for (const z of [-0.791, 0.289]) {
      k.transform([s * 1.078, 1.79, z], [0, 0, s * 0.184], () => {
        k.box(0, 0, 0, 0.081, 0.658, 1.043, charcoal)
        k.box(s * 0.041, 0, 0, 0.041, 0.544, 0.921, glass)
        k.box(s * 0.063, 0.154, 0, 0.012, 0.182, 0.922, reflection)
      })
      k.box(s * 1.303, 1.233, z - 0.146, 0.048, 0.056, 0.264, charcoal)
    }
    k.beam([s * 1.021, 1.46, 0.736], [s * 1.44, 1.617, 0.756], 0.051, 0.051, trim)
    k.box(s * 1.444, 1.719, 0.742, 0.108, 0.321, 0.218, trim, 0.035)
    for (const z of [-1.564, 1.522]) {
      k.transform([s * 1.211, 0.543, z], [0, 0, Math.PI / 2], () => wheel(k, 0.574, 0.41))
      k.box(s * 1.25, 1.235, z, 0.503, 0.199, 1.436, paint, 0.09)
    }
  }
  k.beam([-0.932, 1.464, -1.911], [-1.157, 3.272, -2.393], 0.038, 0.038, charcoal)
  k.transform([0.181, 1.195, -2.411], [Math.PI / 2, 0, 0], () => wheel(k, 0.535, 0.346))
}

export function drawCable(k: Kit, start: XYZ, end: XYZ, drop: number, color = 0x312932) {
  let p = start
  for (let i = 1; i <= 6; i++) {
    const t = i / 6
    const q: XYZ = [
      start[0] + (end[0] - start[0]) * t,
      start[1] + (end[1] - start[1]) * t - drop * (1 - (t * 2 - 1) ** 2),
      start[2] + (end[2] - start[2]) * t,
    ]
    k.beam(p, q, 0.038, 0.038, color)
    p = q
  }
}

export function carrier(k: Kit) {
  k.transform([0, 0, 0], [0, Math.PI, 0], () => {
    patrolTruck(k, 0x406777, 0x669194)
    // Armored communications module replaces the luggage rack.
    k.box(0, 2.62, -0.58, 1.99, 0.825, 1.65, 0x2f4957, 0.148, 0.91)
    k.box(0, 2.842, -0.58, 1.994, 0.146, 1.648, 0x48d6c4, 0.147, 0.943)
    k.box(0, 3.033, -0.58, 1.739, 0.067, 1.483, 0x667d82, 0.123)
    k.drum(0, 3.127, -0.58, 0.619, 0.17, trim)
    k.drum(0, 3.225, -0.58, 0.49, 0.065, charcoal)
    k.drum(0, 3.267, -0.58, 0.312, 0.073, 0x45e9ed)
    for (const side of [-1, 1]) {
      k.beam([side * 0.637, 3.09, -1.042], [side * 0.646, 3.822, -1.334], 0.034, 0.034, trim)
      k.box(side * 0.644, 2.359, 0.566, 0.412, 0.132, 0.219, 0x76ffef, 0.032)
      k.box(side * 1.265, 1.044, 0.01, 0.117, 0.226, 2.057, 0x5dffdc)
      k.box(side * 1.17, 1.026, -2.466, 0.246, 0.154, 0.037, 0x7cffe4)
    }
  })
}

export function barricade(k: Kit) {
  const signal = 0xef3928
  for (const side of [-1, 1]) {
    k.box(2.94 * side, 0.83, 0, 0.858, 1.66, 1.346, trim, 0.135)
    k.box(2.94 * side, 0.825, 0, 0.885, 1.094, 1.364, signal, 0.127)
    k.drum(2.94 * side, 1.741, 0, 0.265, 0.144, charcoal)
    k.drum(2.94 * side, 1.938, 0, 0.174, 0.315, signal)
  }
  k.box(0, 0.65, 0, 5.222, 1.291, 0.777, charcoal, 0.041)
  k.box(0, 1.044, 0, 5.186, 0.67, 0.829, signal)
  for (let i = -4; i <= 4; i++) {
    k.transform([i * 0.563, 1.049, 0], [0, 0, -0.29], () => k.box(0, 0, 0, 0.241, 0.664, 0.873, ivory))
  }
  k.box(0, 1.386, 0, 5.23, 0.134, 0.956, trim)
  for (let i = -6; i <= 6; i++) {
    k.box(i * 0.39, 1.464, 0, 0.195, 0.045, 0.891, i % 2 ? amber : charcoal)
    k.beam([i * 0.39, 0.137, 0.199], [i * 0.39, 0.687, 0.639], 0.093, 0.114, rivet)
  }
}
