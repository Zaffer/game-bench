import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicNodeMaterial } from 'three/webgpu'
import { attribute, fract, positionLocal, sin, uniform, vec3 } from 'three/tsl'
import { Random } from '../game/math'

/** Drift and wrap the flakes in the vertex shader. Pausing the game freezes
 * both the snowfall and the lighting on the water in other maps. */
export function snowfield() {
  const rng=new Random(517)
  const positions:number[]=[], flakes:number[]=[]
  for(let i=0;i<1100;i++){
    const size=rng.range(.021,.054)
    const x=rng.range(-33,33),z=rng.range(-35,42)
    const t=rng.next(), speed=rng.range(.135,.276)
    positions.push(-size,0,0, size,0,size*.293, size*.76,size*1.135,-size*1.87)
    for(let j=0;j<3;j++) flakes.push(x,z,t,speed)
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3))
  geometry.setAttribute('flake',new Float32BufferAttribute(flakes,4))
  const f=attribute('flake','vec4')
  const clock=uniform(0)
  const life=fract(clock.mul(f.w).add(f.z))
  const shift=sin(clock.mul(2.41).add(f.x)).mul(.396)
  const material=new MeshBasicNodeMaterial({transparent:true,opacity:.71,depthWrite:false,side:DoubleSide})
  material.positionNode=positionLocal.add(vec3(
    f.x.add(life.mul(2.834)).add(shift),
    life.oneMinus().mul(12),
    f.y.add(life.mul(1.56)),
  ))
  material.opacityNode=sin(life.mul(Math.PI)).mul(.79)
  const mesh=new Mesh(geometry,material)
  mesh.frustumCulled=false
  return {mesh,clock}
}
