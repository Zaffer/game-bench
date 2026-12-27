import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicNodeMaterial } from 'three/webgpu'
import { attribute, fract, positionLocal, sin, uniform, vec3 } from 'three/tsl'
import { Random } from '../game/math'

/** Drift and wrap the particles in the vertex shader. Pausing the game
 * freezes the precipitation and the lighting on the water. */
export function precipitation(weather: 'snow' | 'rain') {
  const rng = new Random(517)
  const positions: number[] = [],
    particles: number[] = []
  const rain = weather === 'rain'
  for (let i = 0; i < (rain ? 1500 : 1100); i++) {
    const size = rng.range(0.021, 0.054)
    const x = rng.range(-33, 33),
      z = rng.range(-35, 42)
    const t = rng.next(),
      speed = rain ? rng.range(1.43, 1.73) : rng.range(0.135, 0.276)
    if (rain) positions.push(-0.016, 0, 0, 0.016, 0, 0.011, -3.6 * size, 11 * size, -1.65 * size)
    else positions.push(-size, 0, 0, size, 0, size * 0.293, size * 0.76, size * 1.135, -size * 1.87)
    for (let j = 0; j < 3; j++) particles.push(x, z, t, speed)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('streak', new Float32BufferAttribute(particles, 4))
  const f = attribute('streak', 'vec4')
  const clock = uniform(0)
  const life = fract(clock.mul(f.w).add(f.z))
  const shift = sin(clock.mul(2.41).add(f.x)).mul(rain ? 0.055 : 0.396)
  const material = new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    color: rain ? 0x9adcff : 0xffffff,
  })
  material.positionNode = positionLocal.add(
    vec3(f.x.add(life.mul(rain ? 3.927 : 2.834)).add(shift), life.oneMinus().mul(12), f.y.add(life.mul(1.56))),
  )
  material.opacityNode = sin(life.mul(Math.PI)).mul(rain ? 0.335 : 0.79)
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  return { mesh, clock }
}
