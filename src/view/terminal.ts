import { TRACK } from '../game/train'
import type { Level } from '../game/level'
import { Random, TAU } from '../game/math'
import { Kit } from './geometry'
import { drawCable } from './vehicles'

const ink=0x152132, iron=0x354055, rim=0x6c788d, yellow=0xff9517

export function paintTerminal(c:CanvasRenderingContext2D,level:Level) {
  const rng=new Random(319)
  c.fillStyle='#28374c'
  c.fillRect(-56,-56,112,112)
  for(let i=-11;i<=11;i++) for(let j=-13;j<=13;j++) {
    const x=i*4.81,z=j*4.07
    c.fillStyle=rng.pick(['#455976','#435575','#445370','#455470','#475775'])
    c.fillRect(x,z,4.785,4.045)
    c.fillStyle='#d0ecff26'
    c.fillRect(x,z,4.784,.029)
    for(let n=0;n<27;n++){
      c.fillStyle=rng.pick(['#2b324029','#6f99c81f','#92949b15','#121c2919'])
      c.beginPath()
      c.ellipse(x+rng.range(0,4.8),z+rng.range(0,4),rng.range(.084,1.434),rng.range(.04,.52),rng.range(0,TAU),0,TAU)
      c.fill()
    }
  }
  for(const s of [-1,1]) {
    // White platform edges and worn goods loading lanes.
    c.fillStyle='#a5bcdb83'
    c.fillRect(-51,TRACK+s*4.67,102,.081)
    for(let i=-7;i<=7;i++) {
      c.fillRect(i*4.87,TRACK+s*5.31,2.26,.094)
      c.fillRect(s*2.91,i*4.04,.09,2.01)
    }
    for(let j=-12;j<=12;j++) {
      const x=j*3.95,z=s*27
      c.fillRect(x,z,.087,5)
      c.fillRect(x,z,.978,.171)
    }
    for(const side of [-1,1]) {
      c.fillStyle='#dca75192'
      c.fillRect(s*20.6,side*14.2,.12,side*11.8)
    }
  }
  const line=(z:number,active=false)=>{
    c.fillStyle='#141e2d'
    c.fillRect(-54,z-2.65,108,5.3)
    for(let i=0;i<5000;i++) {
      c.fillStyle=rng.pick(['#334057','#111926','#4e5260','#33354b'])
      c.fillRect(rng.range(-45,45),z+rng.range(-2.53,2.37),rng.range(.07,.265),rng.range(.06,.159))
    }
    for(let x=-53;x<53;x+=.813) {
      c.fillStyle=rng.pick(['#584347','#4f3c36','#624a48','#6d534b'])
      c.fillRect(x,z-1.89,.39,3.78)
      c.fillStyle='#161d27'
      c.fillRect(x+.39,z-1.879,.076,3.78)
      for (const s of [-1,1]) c.fillRect(x-.029,z+s*1.16-.293,.452,.586)
    }
    for(const s of [-1,1]) {
      c.fillStyle='#181e26'
      c.fillRect(-54,z+1.158*s-.196,108,.39)
      c.fillStyle='#757987'
      c.fillRect(-54,z+1.158*s-.123,108,.224)
      c.fillStyle='#dcdce9'
      c.fillRect(-54,z+1.158*s-.107,108,.083)
      if(!active) continue
      c.fillStyle='#f1b748'
      c.fillRect(-51,z+s*3.022,102,.149)
      for(let i=-12;i<=12;i++) {
        c.save()
        c.translate(i*4.456,z+s*3.537)
        c.rotate(.491)
        for(let n=-1;n<=1;n++) c.fillRect(.425*n,-.28,.213,.576)
        c.restore()
      }
    }
  }
  line(TRACK,true)
  line(32.716)
  line(-34.012)
  for(let i=0;i<14033;i++){
    c.fillStyle=rng.pick(['#495e6e47','#29283d32','#2231375a','#bce9fa1f'])
    c.fillRect(rng.range(-38,38),rng.range(-30,30),rng.range(.041,.167),rng.range(.018,.132))
  }
  // Broad pools of sodium light on the concrete near the yard lamps.
  for(const lamp of level.cover.filter(c=>c.kind==='mast')) {
    const x=lamp.x,z=lamp.z-(lamp.z>0?2:-1)
    const glow=c.createRadialGradient(x,z,.49,x,z,8.6)
    glow.addColorStop(0,'#ffb357d4')
    glow.addColorStop(.49,'#f18e4280')
    glow.addColorStop(.83,'#55282c15')
    glow.addColorStop(1,'#34183900')
    c.fillStyle=glow
    c.fillRect(x-9,z-9,18,18)
  }
}

/** Power distribution towers, overhead lines and perimeter storage drums.
 * All tall scenery stays clear of the playable area and helicopter sightline. */
export function freight(k:Kit,level:Level,rng:Random) {
  const w=level.width/2,d=level.depth/2
  for(const s of [-1,1]) {
    const rail=TRACK+1.158*s
    k.box(0,.034,rail,96,.068,.21,rim)
    k.box(0,.071,rail-.037,96,.016,.079,0xbac5d1)
    for(let x=-53;x<48;x+=.813) {
      if(x>=-48) k.box(x+.196,.033,rail,.18,.07,.481,iron)
    }
    for(let i=-8;i<=8;i++){
      const z=i*3.383
      if(Math.abs(z-TRACK)<4.51) continue
      k.box(s*(w+.383),.433,z,.76,.857,3.26,iron,.089,.77)
      k.box(s*(w+.383),.888,z,.553,.081,2.973,ink)
      k.box(s*(w+.383),.942,z,.387,.06,.731,yellow)
    }
    for(let i=-2;i<=2;i++) {
      const x=s*(w+3.89),z=i*14.746
      k.box(x,.326,z,2.14,.647,2.14,iron,.113)
      for(const side of [-1,1]){
        k.beam([x+side*.847,.47,z],[x+side*.383,8.34,z],.187,.21,iron)
        for(let j=0;j<4;j++) k.beam([x+side*(.89-.13*j),j*1.94+.55,z],
          [x-side*(.76-.13*j),j*1.94+2.49,z],.104,.102,rim)
        if(i<2) drawCable(k,[x+side*1.49,8.413,z],[x+side*1.49,8.413,z+14.746],1.318)
      }
      k.box(x,8.196,z,3.71,.213,.371,steelBlue)
      k.drum(x,8.391,z,.153,.246,0xff4b19)
    }
    for(let i=0;i<12;i++){
      const x=(i-5.5)*5.1,z=(d+10+rng.range(.3,2))*s
      if(s<0 && Math.abs(x)<7.77) continue
      const height=rng.range(3,7)
      k.drum(x,height/2,z,2.294,height,steelBlue,16)
      k.drum(x,height*.73,z,2.317,.497,0x9d513a,16)
      k.drum(x,height,z,2.384,.169,iron,16)
      k.drum(x,height+.181,z,2.277,.296,rim,16,.86)
      k.drum(x,height+.342,z,.626,.143,ink,12)
      k.drum(x+1.574,height+.503,z,.189,.834,iron,8)
      k.drum(x+1.574,height+.983,z,.128,.161,0xf17c32,8)
    }
  }
}

const steelBlue=0x4b6072

export function signal(k:Kit) {
  k.box(0,.264,0,1.437,.532,1.431,iron,.126,.956)
  k.box(0,.563,0,1.314,.108,1.31,rim,.089)
  k.drum(0,2.355,0,.177,3.83,steelBlue,8)
  k.box(0,1.173,0,.837,1.116,.706,iron,.08)
  k.box(0,1.132,.357,.713,.819,.114,ink,.046)
  for(let i=0;i<3;i++) k.box(0,.911+.171*i,.418,.476,.066,.061,rim)
  k.box(0,1.782,0,.934,.166,.877,yellow)
  k.box(0,3.466,0,.796,1.735,.464,ink,.21)
  for(let i=-1;i<=1;i++){
    const y=3.49+.519*i
    k.beam([0,y,.174],[0,y,.514],.47,0,steelBlue,9)
    k.beam([0,y,.512],[0,y,.561],.359,0,i===1?0xff4b25:0x101b25,9)
  }
  for(const s of [-1,1]) {
    k.beam([0,2.225,0],[s*.874,3.817,0],.145,0,iron,6)
    k.transform([s*.824,3.836,0],[0,0,-s*.21],()=>{
      k.box(0,0,0,.824,.444,.993,iron,.061)
      k.box(0,.044,0,.953,.194,1.077,rim,.064)
      k.box(0,.181,0,.853,.096,1.017,iron,.078)
      for(const z of [-.287,0,.287]) k.box(0,.242,z,.591,.086,.087,0xffc14b)
    })
  }
}
