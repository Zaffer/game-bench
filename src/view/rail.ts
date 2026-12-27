import { Mesh, MeshBasicMaterial } from 'three/webgpu'
import type { RailGun, Mount } from '../game/train'
import { TAU } from '../game/math'
import { Kit } from './geometry'

const rubber=0x111926, iron=0x263348, steel=0x475b72, rim=0x79899a
const carbon=0x1c2331, hazard=0xff9d17, red=0xd32e22, rust=0x862424, glow=0xffeca5

function wheelset(k:Kit,s:number,x:number) {
  if(s>0) k.box(x,.668,0,2.39,.574,3.03,rubber,.18)
  for(const axle of [-1,1]) {
    const a=x+axle*.612
    for(const [d,z,color] of [[1.088,1.584,rubber],[.896,1.689,steel],[.732,1.708,iron],[.438,1.747,rim]]){
      k.beam([a,.58,s*1.361],[a,.58,s*z],d,0,color,12)
    }
  }
  k.box(x,.854,s*1.58,2.536,.251,.182,iron,.054)
  k.box(x,.527,s*1.784,1.388,.112,.095,steel,.018)
  for(const c of [-1,1]) k.box(x+c*.631,.533,s*1.781,.264,.32,.096,carbon,.036)
}

/** The entire train runs on the same wheelbase. Local -X is the engine nose. */
export function carriage(k:Kit,engine:boolean) {
  k.box(0,.764,0,7.154,.64,2.695,iron,.16)
  k.box(0,1.139,0,7.316,.493,3.718,steel,.193)
  k.box(0,1.318,0,7.28,.242,3.754,iron,.147)
  k.box(0,1.463,0,6.988,.187,3.478,steel,.147)
  for(const s of [-1,1]) {
    k.box(s*3.668,.863,0,.385,.249,.471,rubber)
    k.box(0,1.281,s*1.864,6.944,.104,.069,engine?hazard:rust)
    k.box(0,.558,s*1.476,1.84,.683,.436,carbon,.093)
    for(let i=0;i<8;i++) k.box(i*.194-.684,.58,s*1.69,.072,.561,.079,steel)
    for(const x of [-2.126,2.126]) wheelset(k,s,x)
    for(const end of [-1,1]) {
      k.box(end*3.25,1.002,s*1.735,.395,.644,.32,iron)
      k.box(end*3.25,1.166,s*1.914,.182,.147,.12,glow)
    }
  }
  if(engine) locomotive(k)
  else gunDeck(k)
}

function locomotive(k:Kit) {
  const paint=0x446475,trim=0x94abad
  k.box(.07,2.097,0,6.811,1.072,3.176,paint,.33,.932)
  k.box(.69,2.63,0,4.797,.617,2.739,steel,.37,.866)
  k.box(.69,2.969,0,4.521,.183,2.332,iron,.263)
  k.box(-2.038,2.847,0,2.267,1.474,3.218,paint,.324,.941)
  k.box(-2.036,3.145,0,2.302,.577,3.242,rubber,.319,.94)
  k.box(-2.036,3.509,0,2.46,.213,3.35,trim,.266,.956)
  k.box(-2.036,3.671,0,1.969,.141,2.962,steel,.23,.92)
  k.box(-2.038,3.776,0,.746,.181,1.368,iron,.127)
  k.box(-2.039,3.874,0,.599,.047,1.237,rim,.082)
  k.drum(-1.244,3.818,.83,.157,.187,rubber,9)
  k.drum(-1.244,3.981,.83,.098,.287,hazard,9)
  // Steel plow and a pair of high lamps across the front.
  k.box(-3.421,.741,0,.471,1.073,3.834,iron,.174,.851)
  k.box(-3.607,.433,0,.173,.143,3.593,trim,.065)
  for(let i=-3;i<=3;i++) k.transform([-3.664,.81,i*.414],[-.48,0,.044],()=>{
    k.box(0,0,0,.047,.593,.197,hazard)
  })
  for(const s of [-1,1]) {
    k.box(-3.336,1.749,s*1.018,.231,.476,.676,rubber,.096)
    k.box(-3.46,1.812,s*1.018,.116,.275,.436,glow,.038)
    k.box(-3.168,3.137,s*.674,.097,.391,1.056,0xffbe55,.026)
    k.box(-2.446,3.132,s*1.604,.674,.399,.125,glow,.047)
    k.box(-1.573,3.132,s*1.604,.743,.399,.125,0xffc353,.047)
    k.box(-2.038,2.553,s*1.6,1.816,.182,.092,hazard)
    k.box(.837,2.137,s*1.564,3.698,.748,.117,carbon)
    for(let i=0;i<15;i++) k.box(-.773+i*.233,2.147,s*1.638,.079,.741,.093,steel)
    k.box(.721,1.718,s*1.753,4.279,.084,.24,rim)
    for(let i=0;i<5;i++) k.drum(-1.046+i*1.045,2.041,s*1.826,.041,.658,hazard,6)
    k.beam([-1.056,2.367,s*1.826],[3.138,2.367,s*1.826],.086,0,hazard,7)
    for(let j=0;j<4;j++) k.box(2.759,1.697+j*.225,s*1.659,.573,.099,.187,rim)
  }
  // Vented inspection covers and exhaust stacks.
  for(const x of [.846,2.072]){
    k.drum(x,3.109,0,.596,.168,rim,14)
    k.drum(x,3.191,0,.537,.073,rubber,14)
    for(let i=-3;i<=3;i++) k.box(x+i*.134,3.243,0,.051,.042,Math.sqrt(1-i*i*.083),steel)
  }
  for(const s of [-1,1]) {
    k.drum(-.35,3.219,s*.531,.326,.415,steel,9,.883)
    k.drum(-.35,3.425,s*.531,.258,.098,rubber,9)
  }
}

function gunDeck(k:Kit) {
  k.drum(0,1.566,0,1.683,.26,carbon,16)
  k.drum(0,1.706,0,1.551,.161,steel,16)
  for(const s of [-1,1]) {
    k.box(s*2.62,1.74,0,1.612,.513,3.119,iron,.126,.954)
    k.box(s*2.62,2.015,0,1.411,.069,2.914,steel,.08)
    for(let i=-3;i<=3;i++){
      k.box(s*2.69,2.061,.366*i,1.124,.044,.173,carbon,.029)
      k.box(s*2.74,2.093,.366*i,1.012,.025,.076,rim)
    }
    k.box(s*2.068,2.129,0,.181,.143,2.652,red,.061)
    for(const end of [-1,1]){
      k.box(s*2.629,1.607,end*1.736,1.451,.492,.339,steel,.065)
      k.box(s*2.523,1.851,end*1.741,.857,.044,.229,red)
    }
  }
}

function turret(type:Mount) {
  const k=new Kit()
  k.drum(0,1.867,0,1.414,.315,rubber,12)
  k.drum(0,2.094,0,1.39,.234,red,12,.961)
  k.box(0,2.363,-.126,2.782,.752,2.397,steel,.373,.914)
  k.box(0,2.725,-.126,2.387,.164,2.124,iron,.295)
  if(type==='howitzer') {
    // Split arms hold the two steeply elevated tubes.
    k.box(0,2.817,-.73,2.474,.841,.873,red,.136,.913)
    for(const s of [-1,1]){
      k.box(s*1.073,2.729,.072,.569,.854,1.682,rim,.145)
      k.box(s*1.048,3.154,.072,.472,.119,1.271,rust)
      k.beam([s*.847,2.864,.341],[s*1.474,2.864,.341],.638,0,iron,10)
      k.beam([s*1.474,2.864,.341],[s*1.586,2.864,.341],.337,0,red,8)
    }
    k.box(0,3.262,-.735,1.427,.07,.415,rubber)
    for(let i=-2;i<=2;i++) k.box(i*.243,3.308,-.735,.106,.061,.334,hazard)
  } else {
    k.drum(0,2.824,-.343,.785,.252,steel,10)
    k.drum(0,2.955,-.343,.671,.136,carbon,10)
    k.drum(0,3.056,-.343,.565,.087,red,10)
    for(const s of [-1,1]){
      k.box(s*1.136,2.719,.184,.514,.436,1.67,red,.081,.89)
      k.box(s*1.118,2.912,.185,.313,.112,1.119,rust,.071)
      k.box(s*1.129,2.797,1.03,.241,.214,.114,glow)
    }
    const count=type==='burst'?1:3
    for(let i=0;i<count;i++) k.box((i-(count-1)/2)*.223,3.116,-.343,.12,.056,.696,glow)
  }
  return k.build()
}

function armament(type:Mount) {
  const k=new Kit()
  if(type==='howitzer'){
    for(const s of [-1,1]){
      k.transform([s*.486,2.775,.14],[-.755,0,0],()=>{
        const tube=(from:number,to:number,w:number,color:number)=>k.beam([0,0,from],[0,0,to],w,0,color,10)
        tube(-.56,2.19,.763,carbon)
        tube(.537,1.536,.814,steel)
        tube(1.487,1.662,.853,red)
        tube(2.103,2.543,.906,rim)
        tube(2.511,2.61,.949,red)
        tube(2.611,2.62,.627,rubber)
      })
    }
  } else if(type==='burst'){
    k.beam([0,2.512,.444],[0,2.512,1.677],1.113,0,rubber,12)
    k.beam([0,2.512,1.18],[0,2.512,1.32],1.167,0,red,12)
    for(let i=0;i<6;i++) {
      const x=.298*Math.cos(i*TAU/6),y=2.512+.298*Math.sin(i*TAU/6)
      k.beam([x,y,1.261],[x,y,3.64],.24,0,steel,7)
      k.beam([x,y,3.607],[x,y,3.73],.224,0,rubber,7)
    }
    for(const z of [1.866,2.281,3.2]) k.beam([0,2.512,z],[0,2.512,z+.138],.931,0,z===3.2?red:iron,10)
  } else {
    for(const s of [-1,1]){
      k.box(s*.496,2.563,1.063,.716,.701,1.038,iron,.11)
      k.beam([s*.496,2.6,1.263],[s*.496,2.6,3.574],.378,0,rim,10)
      k.beam([s*.496,2.6,1.552],[s*.496,2.6,1.97],.517,0,red,10)
      k.box(s*.496,2.599,3.228,.536,.546,.876,carbon,.074)
      k.box(s*.496,2.599,3.332,.546,.557,.175,red)
    }
  }
  return k.build()
}

function damage() {
  const k=new Kit()
  k.drum(0,1.819,0,1.39,.154,rubber,13)
  k.drum(0,1.883,0,1.019,.174,0x45211e,9)
  for(let i=0;i<8;i++) {
    k.transform([0,1.826,0],[.261*Math.sin(i*7),i*.785,.219*Math.cos(i)],()=>{
      k.box(0,.136,1.047,.749,.286,.564,carbon,.063,.846)
      k.box(0,.166,.743,.552,.096,.184,0xf25115)
    })
  }
  return k.build()
}

export class RailRig {
  private mount:Mesh
  private arm:Mesh
  private wreck:Mesh
  private lamps:Mesh
  private light=new MeshBasicMaterial({color:0xff4817})

  constructor(body:Mesh,type:Mount) {
    this.mount=new Mesh(turret(type),body.material)
    this.arm=new Mesh(armament(type),body.material)
    this.wreck=new Mesh(damage(),body.material)
    for(const mesh of [this.mount,this.arm,this.wreck]) mesh.castShadow=mesh.receiveShadow=true
    const k=new Kit()
    for(const s of [-1,1]) {
      k.box(s*2.066,2.218,0,.113,.06,2.41,0xffffff)
      k.box(0,1.452,s*1.851,2.416,.096,.079,0xffffff)
    }
    this.lamps=new Mesh(k.build(),this.light)
    this.mount.add(this.arm)
    body.add(this.mount,this.lamps,this.wreck)
  }

  sync(g:RailGun,time:number) {
    const active=g.car.kind==='railgun'
    this.mount.visible=this.lamps.visible=active
    this.wreck.visible=!active
    this.mount.rotation.y=g.yaw
    this.arm.position.z=-g.recoil*2.21
    this.arm.position.y=g.type==='howitzer'?-g.recoil*1.39:0
    const charging=g.warning>0 && Math.floor(time*12)%2===0
    this.light.color.setHex(charging||g.burst?0xffff88:0xff3828)
  }
}
