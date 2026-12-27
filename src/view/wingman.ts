import { Mesh, MeshLambertMaterial } from 'three/webgpu'
import type { Drone } from '../game/battle'
import { Kit } from './geometry'

export class Wingman {
  readonly body:Mesh
  private rotors: Mesh[]=[]

  constructor() {
    const dark=0x142836, steel=0x36677a, light=0xc2d3ce
    const shell=new Kit()
    const fan=new Kit()
    const cyan=0x55fbe9
    const material=new MeshLambertMaterial({vertexColors:true})
    fan.box(0,0,0,.057,.029,.441,light,.026)
    fan.drum(0,.011,0,.061,.049,cyan,7)
    const propeller=fan.build()
    shell.box(0,0,0,.558,.337,.889,dark,.162,.79)
    shell.box(0,.157,-.035,.535,.173,.737,light,.141,.789)
    shell.box(0,.247,-.033,.216,.036,.544,steel,.069)
    shell.box(0,.261,-.033,.12,.036,.38,cyan)
    shell.beam([0,-.072,.36],[0,-.072,.531],.188,.18,steel,8)
    shell.beam([0,-.072,.53],[0,-.072,.598],.129,.14,cyan,8)
    for(const x of [-.484,.484]) for(const z of [-.316,.316]) {
      shell.beam([0,0,0],[x,.032,z],.112,.131,steel)
      shell.drum(x,.044,z,.237,.166,dark,10,.92)
      shell.drum(x,.132,z,.216,.035,steel)
      shell.box(x,.005,Math.sign(z)*.538,.173,.087,.036,cyan)
      const rotor=new Mesh(propeller,material)
      rotor.position.set(x,.191,z)
      this.rotors.push(rotor)
    }
    this.body=new Mesh(shell.build(),material)
    this.body.castShadow=true
    this.body.add(...this.rotors)
  }

  sync(d:Drone|undefined,time:number) {
    this.body.visible=!!d
    if(!d) return
    this.body.position.set(d.x,d.height,d.z)
    this.body.rotation.set(.049,d.yaw,.065*Math.sin(time*2.7),'YXZ')
    this.rotors.forEach((m,i)=>{m.rotation.y=time*(i%2?1:-1)*36+i})
  }
}
