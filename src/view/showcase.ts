import {
  CanvasTexture, DirectionalLight, HemisphereLight, Mesh, MeshBasicMaterial, MeshPhongMaterial, OrthographicCamera, PlaneGeometry,
  Scene, SRGBColorSpace, Vector3,
} from 'three/webgpu'
import type { WebGPURenderer } from 'three/webgpu'
import type { Loadout } from '../game/equipment'
import { clamp, damp } from '../game/math'
import { displayWeapon } from './arsenal'

function backdrop() {
  const c=document.createElement('canvas')
  c.width=1024
  c.height=384
  const g=c.getContext('2d')!
  g.translate(512,192)
  g.save()
  g.scale(1,.62)
  const halo=g.createRadialGradient(0,0,62,0,0,615)
  halo.addColorStop(0,'#3b5056')
  halo.addColorStop(1,'#0b171c')
  g.fillStyle=halo
  g.fillRect(-512,-347,1024,694)
  g.restore()
  g.fillStyle='#e2feff0c'
  for(let i=-16;i<=16;i++) g.fillRect(i*32,-192,1,384)
  for(let i=-6;i<=6;i++) g.fillRect(-512,i*32,1024,1)
  g.fillStyle='#e2feff42'
  for(let i=-4;i<=4;i++) for(let j=-2;j<=2;j++){
    g.fillRect(i*128-4,j*96,9,1)
    g.fillRect(i*128,j*96-4,1,9)
  }
  const texture=new CanvasTexture(c)
  texture.colorSpace=SRGBColorSpace
  return texture
}

/** The same rendering device and canvas draw the battle and the armory.
 * Rotation is controlled on the surrounding element so no window listeners
 * survive a closed inspection. */
export class Showcase {
  private scene=new Scene()
  private board=new Mesh(new PlaneGeometry(),new MeshBasicMaterial({map:backdrop()}))
  private camera=new OrthographicCamera(-5,5,2,-2,.1,50)
  private material=new MeshPhongMaterial({vertexColors:true,specular:0x424747,shininess:17})
  private models=new Map<Loadout,Mesh>()
  private model?:Mesh
  private slot?:HTMLElement
  private width=0
  private height=0
  private pitch=0
  private yaw=0
  private drag?:{id:number,x:number,y:number}
  private last=0
  private handled=false
  private motion=matchMedia('(prefers-reduced-motion:reduce)')

  constructor() {
    this.camera.position.z=20
    this.board.position.z=-7
    this.scene.add(this.board)
    this.scene.add(new HemisphereLight(0xe1faff,0xac978c,1.43))
    const key=new DirectionalLight(0xffdfbe,2.37)
    const rim=new DirectionalLight(0xf68335,2.98)
    const fill=new DirectionalLight(0x71a8fc,1.16)
    key.position.set(2,5,3)
    rim.position.set(-1,1,-2)
    fill.position.set(-2,-1,3)
    this.scene.add(key,rim,fill)
  }

  private mount(slot:HTMLElement,kind:Loadout,canvas:HTMLCanvasElement) {
    if (this.model) this.scene.remove(this.model)
    let model=this.models.get(kind)
    if (!model) {
      model=new Mesh(displayWeapon(kind),this.material)
      this.models.set(kind,model)
    }
    this.model=model
    this.scene.add(model)
    this.drag=undefined
    this.slot=slot
    this.width=0
    this.last=0
    this.pitch=.284
    this.yaw=-.326
    this.handled=false
    slot.append(canvas)
    slot.addEventListener('pointerdown',e=>{
      if(this.drag || e.button!==0) return
      this.drag={id:e.pointerId,x:e.clientX,y:e.clientY}
      slot.setPointerCapture(e.pointerId)
      this.handled=true
    })
    slot.addEventListener('pointermove',e=>{
      const drag=this.drag
      if(!drag || drag.id!==e.pointerId) return
      this.yaw+=(e.clientX-drag.x)*6/this.width
      this.pitch=clamp(this.pitch+(e.clientY-drag.y)*3/this.height,-1.4,1.4)
      drag.x=e.clientX
      drag.y=e.clientY
    })
    slot.addEventListener('lostpointercapture',e=>{if(this.drag?.id===e.pointerId) this.drag=undefined})
    slot.addEventListener('dblclick',()=>{
      this.handled=false
      this.pitch=.284
      this.yaw=-.326
    })
  }

  render(renderer:WebGPURenderer,slot:HTMLElement,kind:Loadout,now:number) {
    if(slot!==this.slot) this.mount(slot,kind,renderer.domElement)
    const w=slot.clientWidth,h=slot.clientHeight
    if(!w||!h) return
    const resize=w!==this.width||h!==this.height
    if (!resize && now-this.last<30) return
    const model=this.model!
    if(resize){
      this.width=w
      this.height=h
      renderer.setPixelRatio(Math.min(2,Math.max(1.65,devicePixelRatio)))
      renderer.setSize(w,h,false)
      const size=model.geometry.boundingBox!.getSize(new Vector3())
      const aspect=w/h
      const width=Math.max(size.x*1.148,size.y*1.225*aspect)
      this.board.scale.set(width,width/aspect,1)
      this.camera.left=-width*.5
      this.camera.right=width*.5
      this.camera.top=width*.5/aspect
      this.camera.bottom=-this.camera.top
      this.camera.updateProjectionMatrix()
    }
    const dt=this.last?(now-this.last)/1000:1
    const drift=this.motion.matches||this.handled?0:Math.sin(now*.001146)*.13
    const pitch=damp(model.rotation.x,(this.pitch+drift*.372),25,dt)
    const yaw=damp(model.rotation.y,this.yaw+drift,25,dt)
    model.rotation.set(pitch,yaw,.076,'ZYX')
    renderer.render(this.scene,this.camera)
    this.last=now
  }
}
