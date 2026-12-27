import {
  CanvasTexture, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace, Vector3,
} from 'three/webgpu'
import type { Battle } from '../game/battle'
import type { Level } from '../game/level'
import type { Point } from '../game/math'
import { TILT } from './projection'
import { clamp, distance, TAU } from '../game/math'
import { Kit } from './geometry'

const hull = 0x45504c
const olive = 0x63705b
const silver = 0x888b7b
const blue = 0x264959
const sky = 0x417184
const nearBlack = 0x1b242b
const rubber = 0x111720
const amber = 0xffa71b
const white = 0xf2e8bc

export function fuselage() {
  const k = new Kit()
  // Main cabin, windscreen, cheek windows and radar chin.
  k.transform([0,1.336,0],[Math.PI/2,0,0],()=>{
    k.lathe(0,0,0,hull,[
      [-2.98,.444,.5],[-2.44,.767,.74],[-1.891,1.119,.92],
      [1.096,1.214,1],[1.81,1.093,.91],[2.443,.762,1],[2.763,.522,.85],
    ],10,.918)
  })
  k.box(0,.78,.422,1.858,.625,4.251,hull,.326,.943)
  k.box(0,.542,.35,1.651,.284,3.73,nearBlack,.218)
  k.box(0,1.126,2.619,1.214,.666,.622,olive,.196,.83)
  k.drum(0,.806,2.583,.299,.527,nearBlack,8,.929)
  k.beam([0,.856,2.813],[0,.856,2.951],.287,.14,white,8)
  k.box(0,1.223,2.962,.78,.072,.058,nearBlack)
  k.box(0,1.173,2.998,.39,.058,.044,amber)
  for(const s of [-1,1]) {
    k.transform([s*.459,1.847,2.268],[-.701,s*.203,0],()=>{
      k.box(0,0,0,.938,1.042,.174,nearBlack,.069,.951)
      k.box(0,0,.091,.821,.917,.09,blue,.045,.956)
      k.box(0,.276,.144,.754,.247,.012,sky)
      k.beam([s*.348,-.407,.157],[-s*.132,-.281,.157],.037,.031,rubber)
    })
    k.transform([s*1.073,1.694,1.433],[0,s*1.381,.016],()=>{
      k.box(0,0,0,1.094,1.113,.127,nearBlack,.064)
      k.box(0,0,.082,.977,.981,.083,blue,.041)
      k.box(0,.311,.131,.971,.319,.024,sky)
      k.box(0,.065,.147,.064,.851,.033,rubber)
    })
    // Open side bay with slatted door and bright grab steps.
    k.box(s*1.124,1.356,-.42,.127,1.62,2.604,olive,.039)
    k.box(s*1.198,1.352,-.86,.094,1.343,1.233,nearBlack)
    k.box(s*1.267,1.409,-.823,.079,1.178,1.098,rubber)
    k.box(s*1.211,1.782,.344,.095,.664,.758,nearBlack)
    k.box(s*1.268,1.792,.344,.042,.541,.642,blue)
    k.box(s*1.245,2.152,-.295,.098,.09,2.569,silver)
    k.box(s*1.238,.683,-.164,.184,.096,2.173,amber)
    k.box(s*1.163,1.136,.371,.087,.092,.46,white)
    // Paired engine nacelles and black intake cowls.
    k.beam([s*.632,2.213,-1.771],[s*.632,2.213,.546],.759,.759,olive,10)
    k.beam([s*.632,2.213,.483],[s*.632,2.213,.776],.771,.771,nearBlack,10)
    k.beam([s*.632,2.213,.776],[s*.632,2.213,.812],.55,.55,rubber,10)
    k.beam([s*.612,2.201,-1.717],[s*.716,2.331,-2.341],.554,.554,nearBlack,10)
    k.beam([s*.716,2.331,-2.341],[s*.732,2.353,-2.432],.589,.589,silver,10)
    k.beam([s*.732,2.353,-2.432],[s*.741,2.37,-2.458],.482,.482,rubber,10)
    for (let i=0; i<4; i++) k.box(s*.632,2.583,-.601-i*.247,.343,.043,.134,nearBlack)
    // Sponsons, landing gear, warning chevrons.
    k.box(s*1.199,.897,.678,.478,.489,1.837,hull,.128,.812)
    k.beam([s*.821,1.054,.944],[s*1.312,.304,1.084],.148,.147,nearBlack,7)
    k.beam([s*1.148,.322,1.051],[s*1.454,.322,1.051],.641,.641,rubber,12)
    k.beam([s*1.452,.322,1.051],[s*1.476,.322,1.051],.319,.319,silver,10)
    k.box(s*1.185,1.186,.858,.217,.098,.507,hull)
    for (const t of [0,.238]) {
      k.transform([s*1.206,1.249,.783+t],[0,-s*.334,0],()=>k.box(0,0,0,.306,.022,.106,amber))
    }
  }
  // Rising boom, stabilizer and tail fin.
  k.transform([0,1.573,-2.38],[Math.PI/2+.12,0,0],()=>{
    k.lathe(0,0,0,hull,[[-4.523,.189,1],[-2.174,.269,.91],[.33,.519,.752]],8,1.224)
    for (const y of [-3.86,-3.47]) k.drum(0,y,0,.291,.172,amber,8)
  })
  k.box(0,2.014,-5.834,2.472,.125,.663,olive,.121,.741)
  k.transform([0,2.684,-6.784],[-.37,0,0],()=>{
    k.box(0,0,0,.257,1.941,.772,olive,.051,.656)
    k.box(0,.833,0,.249,.16,.631,amber,.061)
  })
  k.beam([0,1.293,-2.11],[0,.312,-2.805],.123,.122,nearBlack,7)
  k.beam([-.117,.231,-2.807],[.117,.231,-2.807],.463,.463,rubber,10)
  // Main rotor shaft and controls.
  k.drum(0,2.427,-.086,.531,.492,hull)
  k.drum(0,2.702,-.086,.496,.123,nearBlack)
  k.drum(0,2.941,-.086,.19,.47,silver)
  k.drum(0,3.184,-.086,.271,.211,nearBlack)
  k.drum(0,3.311,-.086,.205,.055,amber)
  return k.build()
}

function rotor(r:number) {
  // Soft swept arcs read better than rapidly flashing solid blades at low FPS.
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const c = canvas.getContext('2d')!
  c.translate(256,256)
  for (let i=0;i<4;i++) {
    for(let j=0;j<39;j++) {
      c.rotate(.019)
      c.fillStyle='rgba(24,30,34,'+(.048 + .143*j/39)+')'
      c.fillRect(21,0,232,5)
      c.fillStyle='rgba(255,225,134,'+(.05 + .149*j/39)+')'
      c.fillRect(235,0,13,5)
    }
    c.fillStyle = '#1a252cc4'
    c.fillRect(12,-3,236,8.5)
    c.fillStyle = '#ffcc58c9'
    c.fillRect(235,-3,13,8.5)
    c.rotate(Math.PI/2 - 39*.019)
  }
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  const mesh = new Mesh(new PlaneGeometry(r*2,r*2).rotateX(-Math.PI/2),
    new MeshBasicMaterial({map,transparent:true,depthWrite:false}))
  mesh.renderOrder = 5
  return mesh
}

function shadow() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const c = canvas.getContext('2d')!
  c.translate(128,128)
  const grad = c.createRadialGradient(0,0,20,0,0,124)
  grad.addColorStop(0,'#101522d8')
  grad.addColorStop(1,'#10152200')
  c.fillStyle = grad
  c.fillRect(-128,-128,256,256)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  return new Mesh(new PlaneGeometry(7.61,11.4).rotateX(-Math.PI/2),
    new MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity:.78}))
}

// Project the nearest wheel behind the far edge of the combat area, even
// when the pad sits unusually far south of the perimeter. A low helicopter
// can hide a squad firing directly into the extraction circle.
export function approach(level:Level,t:number) {
  const aim=level.extract
  const distance=(1-clamp(t/3.25,0,1))**2
  const hover=(aim.z+level.depth/2+3.56-1.86)*Math.tan(TILT)
  return {
    distance,
    x:aim.x+1.14-27*distance,
    z:aim.z-1.86-4*distance,
    y:hover+distance*6.73+.159*Math.sin(t*2.72),
    pitch:Math.sin(t*1.749)*.035-.11*Math.sin(distance*Math.PI),
    yaw:1.376+.14*distance,
    bank:Math.sin(t*1.6)*.028+.134*distance,
  }
}

function winch() {
  const kit=new Kit()
  kit.drum(0,-.495,0,.037,.99,nearBlack,6)
  kit.drum(0,-.967,0,.069,.061,amber,6)
  kit.drum(0,-.931,0,.061,.014,nearBlack,6)
  const cable=new Mesh(kit.build(),new MeshLambertMaterial({vertexColors:true}))
  cable.position.set(-1.407,.7,-.886)
  return cable
}

/** With three lines there are six ways to hook up the squad. In projection
 * a crossing is always longer than swapping the two crossed endpoints. */
export function rigLines(anchors:Point[],people:Point[]) {
  let best=Infinity
  let match=[0,1,2]
  for(const a of [0,1,2]) for(const b of [0,1,2]) {
    if(a===b) continue
    const route=[a,b,3-a-b]
    const length=route.reduce((total,j,i)=>total+distance(anchors[i],people[j]),0)
    if(length<best) {
      best=length
      match=route
    }
  }
  return match
}

function project(v:Vector3,y=0) {
  return {x:v.x,z:v.z*Math.sin(TILT)-(v.y+y)*Math.cos(TILT)}
}

export class Airlift {
  readonly root = new Group()
  private body = new Group()
  private main = rotor(5.34)
  private tail = rotor(.798)
  private shade = shadow()
  private cable = winch()
  private lines=[this.cable,this.cable.clone(),this.cable.clone()]
  private passengers?:Group[]
  private beacon = new MeshBasicMaterial({color:0xff301b})
  private arrival = 0
  private spin = 0
  private winchTop = new Vector3()
  private tether = new Vector3()
  private down = new Vector3(0,-1,0)
  private departure=0
  get departed() { return this.departure>=2.12 }

  constructor() {
    const craft = new Mesh(fuselage(),new MeshLambertMaterial({vertexColors:true}))
    craft.castShadow = craft.receiveShadow = true
    this.main.position.set(0,3.119,-.086)
    this.tail.position.set(.24,3.055,-6.943)
    this.tail.rotation.z = -Math.PI/2
    const k = new Kit()
    k.drum(0,3.721,-7.094,.105,.132,0xffffff)
    k.drum(.714,2.647,-1.484,.105,.132,0xffffff)
    this.lines[1].position.z-=1.14
    this.lines[2].position.z+=1.66
    this.body.add(craft,this.main,this.tail,...this.lines,new Mesh(k.build(),this.beacon))
    this.root.add(this.body,this.shade)
  }

  sync(b:Battle,dt:number,soldier:Group,patrol:{root:Group}[]) {
    if (!b.exfil) {
      this.root.visible = false
      this.passengers=undefined
      this.arrival = this.departure = 0
      return
    }
    this.root.visible = true
    this.arrival += dt
    if(b.state==='won') this.departure+=dt
    const t = this.arrival
    const {x,y,z,pitch,yaw,bank,distance}=approach(b.level,t)
    const exit=clamp(this.departure-1.12,0,1)
    const fly=exit*exit
    this.body.position.set(x+29*fly,y+2*fly,z-.76*fly)
    this.body.rotation.set(pitch+.173*exit,yaw,bank-.181*exit,'YXZ')
    const lower=clamp((t-2.14)/1.2,0,1)*(patrol.length?clamp((b.extraction-b.extractionTime+2)*.71,0,1):1)
    if(patrol.length && b.state==='won' && !this.passengers) {
      const crew=[soldier,...patrol.map(m=>m.root)]
      const anchors=this.lines.map(line=>project(this.body.localToWorld(line.position.clone())))
      this.passengers=rigLines(anchors,crew.map(r=>project(r.position,.98))).map(i=>crew[i])
    }
    for(const [i,line] of this.lines.entries()) {
      const passenger=this.passengers?.[i]??(i===0?soldier:patrol[i-1]?.root)
      line.visible=!!passenger && lower>0
      if(!passenger) continue
      line.scale.y=(y+.323)*lower
      line.rotation.set(0,0,.051*Math.sin(t*2.27+i)-bank)
      if(b.state==='won') this.board(passenger,line,i)
    }
    this.spin = (this.spin + dt*12.83) % TAU
    this.main.rotation.y = this.spin
    this.tail.rotation.y = this.spin*2
    this.shade.position.set(this.body.position.x+y*.18,.029,z+y*.16)
    this.shade.rotation.y = this.body.rotation.y
    this.shade.material.opacity = (1-distance)*.713
    this.beacon.color.setHex(t%.94<.176 ? 0xffe392 : 0xed3024)
  }

  /** Only the render rig moves. The soldier's simulation coordinates,
   * extraction time and score stay fixed at the moment of rescue. */
  private board(soldier:Group,line:Mesh,index:number) {
    const t=clamp((this.departure-.08-index*.049)/(1.08-index*.049),0,1)
    const lift=t*t*(3-2*t)
    this.body.localToWorld(this.winchTop.copy(line.position))
    soldier.visible=t<.99
    line.visible=t<.99
    this.winchTop.y-=.42
    soldier.position.lerp(this.winchTop,lift)
    soldier.rotation.z=.143*Math.sin(Math.PI*t)
    this.tether.copy(soldier.position)
    this.tether.y+=Math.min(.98,(1-t)*4)
    this.body.worldToLocal(this.tether).sub(line.position)
    line.scale.y=this.tether.length()
    line.quaternion.setFromUnitVectors(this.down,this.tether.normalize())
  }
}
