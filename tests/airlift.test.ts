import { expect, test } from 'bun:test'
import { Euler,Vector3 } from 'three/webgpu'
import { operations } from '../src/game/level'
import { approach,fuselage } from '../src/view/airlift'
import { TILT } from '../src/view/projection'

test('the extraction helicopter never covers a soldier along the north perimeter',()=>{
  const geometry=fuselage()
  const hull=geometry.getAttribute('position')
  const rotation=new Euler()
  const position=new Vector3()
  const tan=Math.tan(TILT)
  // A heavy standing at the edge can project nearly 1.6m past it.
  const heavy=3.1/tan-.64
  for(const create of operations) {
    const level=create()
    let nearest=Infinity
    for(let tick=0;tick<180;tick++) {
      const pose=approach(level,tick*.081)
      rotation.set(pose.pitch,pose.yaw,pose.bank,'YXZ')
      for(let i=0;i<hull.count;i++) {
        position.fromBufferAttribute(hull,i).applyEuler(rotation)
        const groundZ=pose.z+position.z-(pose.y+position.y)/tan
        nearest=Math.min(nearest,-level.depth/2-groundZ)
      }
    }
    expect(nearest).toBeGreaterThan(heavy)
  }
  geometry.dispose()
})
