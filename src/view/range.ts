import { lanes, line, tracks } from '../game/range'
import { Random } from '../game/math'
import { Kit } from './geometry'

const metal=0x47545a,ink=0x222b33,edge=0x88989a,orange=0xf05d20,yellow=0xffad27

/** Stand the steel plate at shoulder height and tilt the painted face
 * towards the sun so all five rings read in the overhead camera. */
export function target(k:Kit) {
  k.box(0,.115,0,1.017,.22,.486,ink,.064)
  for(const s of [-1,1]) {
    k.box(s*.33,.162,0,.093,.194,.43,yellow)
    k.beam([s*.267,.21,0],[s*.343,.929,.17],.122,.12,metal)
  }
  k.transform([0,1.346,0],[-.627,0,0],()=>{
    const contour:[number,number][]=[
      [-.684,-.671],[.684,-.671],[.684,.503],[.384,.723],[-.384,.723],[-.684,.503],
    ]
    k.plate(contour,-.103,.164,ink)
    const disc=(radius:number,z:number,color:number)=>k.beam([0,0,z-.052],[0,0,z],radius*2,radius*2,color,24)
    disc(.635,.018,0x7d1821)
    disc(.608,.036,0xff4923)
    disc(.491,.055,0xfff4c9)
    disc(.372,.069,0xf43c21)
    disc(.27,.088,0xfff4c9)
    disc(.16,.104,0xbc1323)
    for(const s of [-1,1]) k.box(s*.57,-.554,.01,.142,.057,.04,yellow)
  })
}

export function paintRange(c:CanvasRenderingContext2D) {
  const rng=new Random(131)
  c.fillStyle='#b88557'
  c.fillRect(-27,-21,54,40)
  for(let i=0;i<1450;i++) {
    c.fillStyle=rng.pick(['#b268272d','#f5be7a35','#73433123'])
    c.beginPath()
    c.ellipse(rng.range(-20,20),rng.range(-13,14),rng.range(.2,2.1),rng.range(.1,.9),rng.range(-1.5,1.5),0,Math.PI*2)
    c.fill()
  }
  // Segmented concrete firing point and recessed tracks.
  for(let row=0;row<4;row++) for(let col=-3;col<=3;col++) {
    c.fillStyle=rng.pick(['#908476','#8f8074','#98897a'])
    c.fillRect(col*3.3-1.632,.954+row*2.71,3.265,2.68)
  }
  for(const [i,x] of lanes.entries()) {
    c.fillStyle='#fff1b59c'
    c.font='.935px Anton'
    c.textAlign='center'
    c.fillText('0'+(i+1),x,-3.53)
    for(const z of tracks) {
      c.fillStyle='#452e24b3'
      c.fillRect(x-1.526,z-.437,3.052,.875)
    }
    c.strokeStyle='#fff4c495'
    c.lineWidth=.076
    c.beginPath()
    c.moveTo(x-.46,2.69);c.lineTo(x,2.41);c.lineTo(x+.46,2.69)
    c.stroke()
    for(const s of [-1,1]) {
      c.fillStyle='#ffdc8676'
      c.fillRect(x+s*1.449,1.922,.1,4.74)
    }
  }
  c.fillStyle='#ffbc2d'
  c.fillRect(-10,line+.41,20,.131)
  c.fillStyle='#ffd990'
  c.fillRect(-10,6.91,20,.076)
  for(let x=-9.75;x<10;x+=.421) {
    c.save()
    c.translate(x,7.29)
    c.rotate(.438)
    c.fillRect(-.106,-.288,.212,.576)
    c.restore()
  }
  for(let i=0;i<3700;i++) {
    c.fillStyle=rng.pick(['#fedad415','#4a34151d','#71291211'])
    c.fillRect(rng.range(-10,10),rng.range(-8,8),rng.range(.04,.338),rng.range(.018,.15))
  }
}

export function firingLine(k:Kit) {
  for(const x of lanes) for(const z of tracks) {
    k.box(x,.043,z,3.02,.086,.818,ink,.055)
    for(const s of [-1,1]) {
      k.box(x,.079,z+s*.29,3.04,.103,.079,edge)
      k.box(x+s*1.42,.11,z,.104,.153,.817,metal)
      k.box(x+s*1.42,.19,z,.104,.038,.395,yellow)
    }
  }
  // Safety rail, stanchions and five numbered lanes.
  k.box(0,.164,line-.156,20,.318,.41,ink)
  k.box(0,.431,line-.156,20,.26,.32,metal)
  k.box(0,.564,line-.156,20,.05,.344,yellow)
  for(let i=-3;i<3;i++) {
    const x=(i+.5)*3.3
    k.box(x,.407,line-.156,.227,.798,.462,ink)
    k.box(x,.816,line-.156,.25,.062,.47,edge)
    k.box(x,.863,line-.156,.22,.061,.33,orange)
    k.box(x,1.41,-7.53,.25,2.89,.25,metal)
    k.box(x,2.89,-7.53,.274,.23,.274,orange)
    k.box(x,.94,-7.394,.25,1.81,.091,ink)
  }
  for(let i=0;i<7;i++) {
    k.box(0,i*.348+.174,-7.667,19.97,.313,.229,i%2?0x855638:0x926746)
  }
  for(const x of lanes) {
    k.box(x,2.41,-7.63,2.22,.133,.33,ink)
    for(const side of [-1,1]) {
      k.box(x+side*.95,2.42,-7.614,.226,.152,.392,yellow)
    }
  }
  for(const s of [-1,1]) {
    // Tiers of rubber tires and a corner flag outside each retaining wall.
    for(let i=0;i<15;i++){
      const x=11.63*s,z=.98*i-6.76
      for(let stack=0;stack<4;stack++) {
        k.drum(x,.22+stack*.421,z,.466,.405,stack%2?0x36363b:ink,10)
      }
      k.drum(x,1.703,z,.242,.03,0x17151b,10)
    }
    for(let i=0;i<7;i++) {
      k.box(10.318*s,1.159,i*2.387-7.18,.156,2.31,.163,metal)
      k.box(10.318*s,2.171,i*2.387-7.18,.173,.17,.179,yellow)
    }
    k.box(s*10.31,1.94,.05,.122,.1,14.53,ink)
    for(const z of [-6.9,.22,7.45]) {
      const x=9.53*s
      k.box(x,.062,z,.604,.116,.615,ink,.046)
      k.lathe(x,.111,z,orange,[[0,.256,.85],[.314,.19,1],[.824,.055,1]])
      k.lathe(x,.111,z,0xffebcb,[[.336,.191,.93],[.491,.149,1]])
    }
    for(let i=0;i<5;i++) {
      const x=s*(4.6+i*1.05)
      k.box(x,.57,-9.93,1.03,1.178,1.526,0x5b6549,.035)
      for(const d of [-1,1]) k.box(x+d*.289,.629,-9.93,.069,1.177,1.54,ink)
    }
  }
}
