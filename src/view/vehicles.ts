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

function wheel(k:Kit, r:number, width:number) {
  k.drum(0,0,0,r,width,tire,16)
  k.drum(0,0,0,r*.889,width+.058,charcoal,16)
  k.drum(0,0,0,r*.565,width+.068,trim,10)
  k.drum(0,0,0,r*.397,width+.075,0x565853,8)
  k.drum(0,0,0,r*.173,width+.104,charcoal,8)
  for (let j=0;j<14;j++) {
    k.transform([0,0,0],[0,j*Math.PI/7,0],()=>{
      k.box(0,0,r,r*.28,width+.015,r*.098,charcoal)
    })
  }
}

function rack(k:Kit, x:number, y:number, z:number, w:number, d:number) {
  k.box(x,y,z,w,.046,d,charcoal)
  for (const side of [-1,1]) k.box(x+side*w*.481,y+.065,z,.053,.099,d,trim)
  for (let i=-2;i<=2;i++) k.box(x,y+.048,z+d*.208*i,w,.064,.053,rivet)
}

/** Short wheelbase armored patrol truck. The nose points along local +Z. */
export function patrolTruck(k:Kit, paint=0x727455, soft=0x9c9a68) {
  k.box(0,.567,0,2.352,.365,4.72,charcoal,.09)
  k.box(0,.939,0,2.432,.781,4.802,paint,.128)
  k.box(0,1.229,-.425,2.516,.362,3.675,paint,.088)
  // Sloping cab, windshield and rear hatch
  k.box(0,1.736,-.37,2.258,1.085,2.733,paint,.152,.83)
  k.transform([0,1.814,.876],[-.278,0,0],()=>{
    k.box(0,0,0,2.096,.84,.089,charcoal,.035)
    for(const s of [-1,1]) {
      k.box(s*.483,0,.054,.886,.653,.039,glass)
      k.box(s*.483,.199,.079,.886,.222,.018,reflection)
      k.beam([s*.126,-.281,.096],[s*.751,-.135,.096],.045,.031,charcoal)
    }
  })
  k.box(0,2.205,-.412,2.126,.132,2.461,soft,.08)
  rack(k,0,2.284,-.412,1.91,1.846)
  k.box(-.411,2.467,-.798,.793,.321,.823,paint,.05)
  k.box(.307,2.503,-.711,.534,.419,1.056,0x735c39,.044)
  k.box(.307,2.526,-.711,.551,.432,.119,trim)
  k.drum(0,2.395,.252,.39,.067,trim,12)
  k.drum(0,2.438,.252,.332,.021,paint,12)
  k.box(.002,2.473,.217,.311,.068,.058,trim)
  // Engine hood, vents and radiator
  k.box(0,1.352,1.671,2.364,.294,1.352,soft,.093,.956)
  k.box(0,1.482,1.693,1.397,.146,1.094,paint,.062,.843)
  for(let j=0;j<5;j++) k.box(0,1.559,1.31+j*.134,.987,.027,.062,trim)
  k.box(0,1.031,2.408,1.558,.654,.092,charcoal)
  for(let j=-4;j<=4;j++) k.box(j*.167,1.031,2.467,.087,.672,.059,paint)
  k.box(0,.683,2.411,2.717,.231,.321,trim,.061)
  k.box(0,.651,-2.38,2.703,.194,.348,trim,.075)
  for(const s of [-1,1]) {
    k.box(s*.981,1.047,2.385,.38,.336,.142,charcoal)
    k.box(s*.981,1.058,2.479,.278,.191,.048,ivory)
    k.box(s*1.173,1.058,2.454,.082,.182,.042,amber)
    k.box(s*1.159,1.021,-2.373,.216,.362,.146,red)
    k.box(s*.901,1.431,-1.956,.268,.551,.931,paint,.062)
    k.box(s*1.216,.671,-.063,.283,.083,2.106,trim)
    k.box(s*1.261,1.069,-.241,.078,.466,1.796,soft)
    for (const z of [-.791,.289]) {
      k.transform([s*1.078,1.79,z],[0,0,s*.184],()=>{
        k.box(0,0,0,.081,.658,1.043,charcoal)
        k.box(s*.041,0,0,.041,.544,.921,glass)
        k.box(s*.063,.154,0,.012,.182,.922,reflection)
      })
      k.box(s*1.303,1.233,z-.146,.048,.056,.264,charcoal)
    }
    k.beam([s*1.021,1.46,.736],[s*1.44,1.617,.756],.051,.051,trim)
    k.box(s*1.444,1.719,.742,.108,.321,.218,trim,.035)
    for(const z of [-1.564,1.522]) {
      k.transform([s*1.211,.543,z],[0,0,Math.PI/2],()=>wheel(k,.574,.41))
      k.box(s*1.25,1.235,z,.503,.199,1.436,paint,.09)
    }
  }
  k.beam([-.932,1.464,-1.911],[-1.157,3.272,-2.393],.038,.038,charcoal)
  k.transform([.181,1.195,-2.411],[Math.PI/2,0,0],()=>wheel(k,.535,.346))
}

export function drawCable(k:Kit, start:XYZ, end:XYZ, drop:number, color=0x312932) {
  let p = start
  for(let i=1; i<=6; i++) {
    const t = i/6
    const q:XYZ = [
      start[0]+(end[0]-start[0])*t,
      start[1]+(end[1]-start[1])*t-drop*(1-(t*2-1)**2),
      start[2]+(end[2]-start[2])*t,
    ]
    k.beam(p,q,.038,.038,color)
    p=q
  }
}

export function carrier(k:Kit) {
  k.transform([0,0,0],[0,Math.PI,0],()=>{
    patrolTruck(k,0x406777,0x669194)
    // Armored communications module replaces the luggage rack.
    k.box(0,2.62,-.58,1.99,.825,1.65,0x2f4957,.148,.91)
    k.box(0,2.842,-.58,1.994,.146,1.648,0x48d6c4,.147,.943)
    k.box(0,3.033,-.58,1.739,.067,1.483,0x667d82,.123)
    k.drum(0,3.127,-.58,.619,.17,trim)
    k.drum(0,3.225,-.58,.49,.065,charcoal)
    k.drum(0,3.267,-.58,.312,.073,0x45e9ed)
    for (const side of [-1,1]) {
      k.beam([side*.637,3.09,-1.042],[side*.646,3.822,-1.334],.034,.034,trim)
      k.box(side*.644,2.359,.566,.412,.132,.219,0x76ffef,.032)
      k.box(side*1.265,1.044,.01,.117,.226,2.057,0x5dffdc)
      k.box(side*1.17,1.026,-2.466,.246,.154,.037,0x7cffe4)
    }
  })
}

export function barricade(k:Kit) {
  const signal=0xef3928
  for(const side of [-1,1]) {
    k.box(2.94*side,.83,0,.858,1.66,1.346,trim,.135)
    k.box(2.94*side,.825,0,.885,1.094,1.364,signal,.127)
    k.drum(2.94*side,1.741,0,.265,.144,charcoal)
    k.drum(2.94*side,1.938,0,.174,.315,signal)
  }
  k.box(0,.65,0,5.222,1.291,.777,charcoal,.041)
  k.box(0,1.044,0,5.186,.67,.829,signal)
  for (let i=-4;i<=4;i++) {
    k.transform([i*.563,1.049,0],[0,0,-.29],()=>k.box(0,0,0,.241,.664,.873,ivory))
  }
  k.box(0,1.386,0,5.23,.134,.956,trim)
  for(let i=-6;i<=6;i++) {
    k.box(i*.39,1.464,0,.195,.045,.891,i%2?amber:charcoal)
    k.beam([i*.39,.137,.199],[i*.39,.687,.639],.093,.114,rivet)
  }
}
