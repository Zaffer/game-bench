import { Mesh } from 'three/webgpu'
import type { Armor } from '../game/armor'
import { Kit } from './geometry'

const dark=0x181f2a, tread=0x25293a, steel=0x475466, shell=0x515e72
const vent=0x11171f, edge=0x737d8a, red=0xe52b25, shade=0x27344a, warm=0xffd693

export function hull(k:Kit) {
  k.box(0,.71,0,3.48,1.12,5.35,dark,.38)
  k.box(0,1.12,0,4.32,.68,5.47,shade,.39,.946)
  k.box(0,1.48,-.13,3.9,.39,4.97,steel,.3,.973)
  k.box(0,1.536,1.986,2.8,.41,1.454,shell,.21,.9)
  k.box(0,1.566,2.3,1.49,.374,.672,edge,.12,.89)
  k.box(0,1.76,2.333,.95,.074,.15,vent)
  k.drum(0,1.67,0,1.45,.24,dark,16)
  k.drum(0,1.743,0,1.396,.21,edge,16)
  // The yellow cooling grille stays on the north end even as the turret turns.
  const caution=0xffb614
  k.box(0,1.699,-2.097,3.2,.192,1.253,vent,.106)
  k.box(0,1.813,-2.594,3.066,.121,.262,caution,.069)
  for(let i=0;i<4;i++) k.box(0,1.809,-2.34+i*.211,2.826,.087,.101,caution)
  for(const s of [-1,1]) {
    k.box(s*1.793,.68,0,.816,1.32,5.638,tread,.173,.964)
    k.box(s*1.848,1.34,0,.617,.14,5.46,dark,.103)
    for(let i=0;i<6;i++){
      const z=(i-2.5)*.813
      k.beam([s*1.91,.63,z],[s*2.225,.63,z],.726,0,steel,10)
      k.beam([s*2.225,.63,z],[s*2.265,.63,z],.369,0,shade,8)
    }
    // Mid-height armoured skirt broken into articulated panels.
    for(let i=0;i<5;i++){
      const z=(i-2)*.968
      k.box(s*2.113,1.09,z,.418,.963,.898,shell,.075,.88)
      k.box(s*2.17,1.499,z,.422,.133,.518,edge,.032)
      k.box(s*2.219,1.566,z,.249,.071,.218,i===3?red:shade)
    }
    k.box(s*1.171,1.646,2.164,.785,.337,.918,shade,.132,.83)
    k.box(s*1.131,1.839,2.164,.356,.079,.748,red)
    k.box(s*1.121,1.48,2.625,.557,.224,.216,dark,.057)
    k.box(s*1.103,1.484,2.759,.389,.152,.088,warm)
    k.box(s*1.239,1.308,-2.553,.446,.157,.32,red)
    k.box(s*1.702,1.697,-2.342,.462,.223,.698,caution,.084)
    k.box(s*1.702,1.824,-2.342,.423,.056,.16,vent)
    k.box(s*.583,.988,2.714,.698,.481,.296,steel,.118,.9)
    k.box(s*.583,.988,2.866,.386,.216,.057,dark)
  }
}

function treadBars() {
  const k=new Kit()
  for (const s of [-1,1]) {
    for(let i=-10;i<=10;i++){
      k.box(s*1.774,1.401,.251*i,.651,.13,.167,0x383c48,.025)
    }
    for (let i=0;i<5;i++) for (const end of [-1,1]) {
      k.box(s*1.78,.237+.236*i,2.795*end,.649,.112,.104,0x383c48)
    }
  }
  return k.build()
}

function turret() {
  const k=new Kit()
  k.box(0,2.026,-.13,3.242,.637,3.129,shade,.612,.988)
  k.box(0,2.347,-.066,3.46,.687,3.25,shell,.753,.817)
  k.box(0,2.676,-.121,2.669,.175,2.521,steel,.557,.951)
  k.box(0,2.47,-1.591,2.523,.58,.599,dark,.142)
  for(const s of [-1,1]){
    k.box(s*.65,2.73,-1.519,1.18,.195,.594,edge,.061)
    k.box(s*.65,2.849,-1.519,.31,.06,.569,red)
    k.box(s*1.475,2.317,-.351,.621,.61,1.457,shade,.163,.91)
    k.box(s*1.475,2.648,-.351,.374,.059,1.084,red,.045)
    k.transform([s*1.034,2.432,1.03],[0,.754*s,0],()=>{
      k.box(0,0,0,1.34,.59,.521,edge,.083,.849)
      k.box(0,.295,0,1.053,.063,.189,red)
      k.box(0,-.036,.268,.983,.132,.067,dark)
    })
    for(let i=0;i<3;i++) k.drum(s*1.493,2.71,.159-i*.388,.121,.27,dark,8)
  }
  k.drum(-.547,2.826,-.359,.61,.181,dark,10)
  k.drum(-.547,2.954,-.359,.527,.143,edge,10)
  k.drum(-.547,3.039,-.359,.427,.051,shade,10)
  for(const s of [-1,1]) k.beam([-.547+.292*s,3.079,-.509],[-.547,3.079,-.124],.122,.058,red)
  k.box(.674,2.797,-.418,.651,.409,.899,shade,.109)
  k.box(.674,2.925,.105,.487,.169,.272,vent)
  k.box(.674,2.925,.251,.341,.085,.046,0xff4226)
  k.beam([.94,2.978,-.789],[.983,4.278,-1.053],.047,.047,dark)
  k.box(0,2.403,1.287,.937,.692,.988,shade,.13,.874)
  return k.build()
}

function cannon() {
  const k=new Kit()
  k.beam([0,2.39,1.381],[0,2.39,2.597],.604,0,dark,10)
  k.beam([0,2.39,1.897],[0,2.39,2.367],.682,0,edge,10)
  k.beam([0,2.39,2.38],[0,2.39,4.721],.357,0,steel,10)
  for (const z of [2.981,3.146,3.752]) k.beam([0,2.39,z],[0,2.39,z+.106],.393,0,z<3.3?red:dark,10)
  k.box(0,2.39,4.364,.533,.449,.842,dark,.061)
  k.box(0,2.39,4.575,.546,.47,.208,edge,.036)
  k.beam([0,2.39,4.764],[0,2.39,4.82],.365,0,vent,10)
  return k.build()
}

/** Parent and moving assemblies share a single material for coherent hit
 * flashes and occlusion. Their geometries are freed with the map. */
export class TankRig {
  private turret: Mesh
  private barrel: Mesh
  private tracks: Mesh

  constructor(body:Mesh) {
    this.turret=new Mesh(turret(),body.material)
    this.barrel=new Mesh(cannon(),body.material)
    this.tracks=new Mesh(treadBars(),body.material)
    for (const m of [this.turret,this.barrel,this.tracks]) m.castShadow=m.receiveShadow=true
    this.turret.add(this.barrel)
    body.add(this.turret,this.tracks)
  }
  sync(a:Armor) {
    this.turret.rotation.y=a.yaw
    this.barrel.position.z=-a.recoil*3.47
    this.tracks.position.z=-a.tank.z%.251
  }
}
