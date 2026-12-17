// The watchkeeper's dory. The lamp and the figure take their cues
// from the same event clock, including when a guest arrives mid-scene.
const {PI,sin,cos,round:r,hypot,abs,min,max,floor}=Math
const clamp=x=>max(0,min(1,x))
function ease(t,a,b){
  const k=clamp((t-a)/(b-a))
  return k*k*(3-2*k)
}
function pose(t,keys){
  for(let i=2;i<keys.length;i+=2){
    if(t>keys[i])continue
    const k=ease(t,keys[i-2],keys[i])
    return r(keys[i-1]+(keys[i+1]-keys[i-1])*k)
  }
  return keys[keys.length-1]
}
const W=96,H=68,X=48,Y=55,origin=Y*W+X
const work=new Uint32Array(W*H)
const rgb=(r,g,b)=>(0xff000000|b<<16|g<<8|r)>>>0
function mix(a,b,k){
  const s=1-k
  return rgb(r((a&255)*s+(b&255)*k),r(((a>>8)&255)*s+((b>>8)&255)*k),r(((a>>16)&255)*s+((b>>16)&255)*k))
}
function palette(keys,colors){
  const p={}
  colors.split(' ').forEach((hex,i)=>{
    const c=parseInt(hex,16)
    p[keys[i]]=rgb(c>>16,(c>>8)&255,c&255)
  })
  return p
}
function rect(x,y,w,h,c){
  let i=origin+r(y)*W+r(x)
  for(let j=0;j<h;j++,i+=W)work.fill(c,i,i+w)
}
function dot(x,y,c){work[origin+r(y)*W+r(x)]=c}
function line(x,y,u,v,c,d=1){
  const dx=u-x,dy=v-y,n=Math.ceil(max(abs(dx),abs(dy)))||1
  for(let i=0;i<=n;i++){
    if(d===1)dot(x+dx*i/n,y+dy*i/n,c)
    else rect(x+dx*i/n-(d>>1),y+dy*i/n-(d>>1),d,d,c)
  }
}
function oval(x,y,w,h,c){
  for(let j=-h;j<=h;j++){
    const a=r(w*Math.sqrt(1-(j/(h+.35))**2))
    rect(x-a,y+j,2*a+1,1,c)
  }
}
function stamp(x,y,s,p,flip=false){
  let i=0,j=0
  for(const k of s){
    if(k==='\n'){i=0;j++;continue}
    if(p[k])dot(x+(flip?-i:i),y+j,p[k])
    i++
  }
}

const ship=palette('#knbdmicsvwapgrhlotfx',
  '0a162c 13243d 1b3550 234763 225b70 367994 629eb2 88c3c8 adf4e6 c0f5ee f1fff6 4c4954 855b4d bf8051 ebad5a ffcd72 ffea92 fffcc6 9e4542 fe8143 61f7f4')

function stern(){
  const p=ship
  for(let x=-34;x<=34;x++){
    const b=x/34,q=b*b
    const y=-14-r(3*q+max(0,b)*q)
    const h=10-r(5*q)
    rect(x,y,1,h,p['#'])
    dot(x,y,x<0?p.i:p.g)
    dot(x,y+1,p.b)
    dot(x,y+2,p.n)
    if((x+8)%9===0)rect(x,y+2,1,3,p.a)
  }
  // Two thwarts and the warm light on the far gunwale.
  line(-3,-14,6,-8,p.k,6)
  line(-3,-15,6,-9,p.i,4)
  line(16,-15,23,-9,p.k,6)
  line(16,-15,23,-9,p.p,4)
  line(16,-16,22,-10,p.g)
  line(14,-15,19,-11,p.p)
  line(18,-16,22,-12,p.a)
  line(4,-12,8,-9,p.b)
  line(-1,-13,4,-10,p.m)
  line(13,-15,19,-12,p.g)
  line(11,-15,16,-15,p.h)
  line(-32,-16,-22,-14,p.i)
  line(-29,-14,-25,-10,p.b,3)
  stamp(-31,-19,`..ncibn
.ibbbnkk
bbmbnbbn
niinbdmn`,p)
  // A loop of old rope on the transom.
  stamp(-29,-17,`..ahhhga
.ghgaaprp
pgaaagapg
pgapgpppa
apppppaaa`,p)
}
function gunwale(t){
  const p=ship
  for(let x=-34;x<=35;x++){
    const u=x/35,v=abs(u),z=v*v*v
    const y=-9-r(7*z+max(0,u)*z)
    const b=-r(v**4*8+max(u,0)**8*6)
    const h=b-y
    rect(x,y,1,h+1,p['#'])
    rect(x,y+1,1,h-1,p.k)
    dot(x,y,x<0?p.c:p.g)
    dot(x,y+1,x<0?p.m:p.p)
    if(h>4){
      rect(x,y+3,1,h-4,p.b)
      dot(x,y+3,p.d)
      dot(x,y+4,p.n)
    }
    if(h>6)dot(x,y+6,p.k)
    if(h>8)dot(x,y+7,p.d)
    if((x+12)%9===0){
      dot(x,y+3,x<0?p.i:p.g)
      dot(x,y+4,p.k)
    }
    if(x>3&&x<24)dot(x,y,x>9&&x<19?p.h:p.r)
    if(x<-23)dot(x,y,p.s)
  }
  line(-31,-13,-25,-11,p.i)
  line(-23,-8,-12,-7,p.m)
  line(-20,-5,-15,-5,p.i)
  line(-4,-4,6,-4,p.m)
  line(13,-6,21,-7,p.a)
  line(22,-7,30,-11,p.i)
  line(28,-10,31,-12,p.c)
  line(-17,-2,-7,-2,p.d)
  line(16,-3,24,-5,p.m)
  dot(-9,-4,p.i);dot(6,-3,p.c);dot(-28,-10,p.c)
  stamp(-36,-19,`bmmib
nbicm
.nbibn
..bmcbn
..nkimbkn
...bnimkn
....bndmbn
.....bbimn
.......nbb`,p)
  stamp(24,-22,`...........gc
..........phg
..........ghg
.........krp
........bmrp
.......bcsgp
......mcspg
....bicigr
..bicibrr
.bimnaph
mmbnarg
bbnapg
nkpgg
apgg
gp`,p)
  // The old chain scar on the bow. A coil is lashed clear of the light.
  line(8,-10,18,-10,p.p)
  line(10,-10,13,-10,p.r)
  line(16,-11,18,-11,p.h)
  line(-5,-9,-1,-9,p.c);dot(-4,-10,p.s)
  for(let i=0;i<4;i++){
    const x=9+i*4,y=i===3?-9:-8
    dot(x,y,p.a);dot(x,y-1,p.g)
    dot(x-1,y+2,p.m)
  }
  line(-9,-6,-3,-6,p.m);line(9,-5,12,-5,p.b)
  line(7,-4,10,-4,p.d);dot(13,-5,p.m)
  dot(-28,-11,p.n);dot(-25,-8,p.i)
  line(28,-14,32,-16,p.i)
  dot(24,-13,p.g);dot(30,-15,p.s)
  // A pair of belayed turns by the stem.
  stamp(20,-14,`.k.ag...a
.a.rr..gp
pakghapr
pgpgrpgp
.agpaag
..pga.ap
..ahg..p
...apap
....ap`,p)
  // Brass eye and traces of blue fire in the clinker seams.
  stamp(1,-10,`..ggg
.rrhgr
grapapg
grpcpra
.arapg
..pap`,p)
  dot(3,-6,p.r);dot(4,-6,p.a)
  dot(-8,-3,p.m);dot(-7,-3,p.m)
  line(6,-2,9,-2,p.m);line(-18,-2,-16,-2,p.m)
  dot(21,-4,p.i)
  for(let j=0;j<5;j++){
    const a=(t*.44+.21*j)%1
    const x=r(25-49*a),y=-1-r((x/27)**4*4)
    dot(x,y,p.m);dot(x-1,y,p.i)
    if(j%2)dot(x-2,y,p.s)
  }
}

function elbow(x,y,b,c,u,v){
  const p=ghost
  line(x,y,b,c,p.k,6)
  line(x,y,b,c,p.m,4)
  line(x,y-1,b,c-1,p.i,2)
  line(b,c,u,v,p.k,5)
  line(b,c,u,v,p.b,3)
  line(b+1,c-1,u+1,v-1,p.i)
  dot(b,c,p.m);dot(b,c+1,p.b)
  const px=r(.7*u+.3*b),py=r(.7*v+.3*c)
  if(abs(b-u)>abs(c-v)){
    line(px,py-1,px,py+1,p.u);dot(px,py-1,p.g)
  }else{
    line(px-1,py,px+1,py,p.u);dot(px-1,py,p.g)
  }
}
function glove(x,y){
  stamp(x-2,y-1,`.uRP
SPPPS
.HSH
..A`,ghost)
}

// The same keeper with the silver locks and the old red watch cloak
// seen again when the chain is finally lifted.
const ghost=palette('knbmijywrslougAHSPRL',
  '172038 25395a 375571 62829b 8fb9c4 b3dbe2 dcf9e9 fcfff5 5f3551 934256 d55d51 f78257 fbb169 ffda86 8b434c bf674e eb9964 fdc578 ffe2a4 fff0c5')
function head(t,x,y){
  const p=ghost
  const turn=ease(t,1.28,1.67)
  // Strands on the cheek catch the wind as she turns.
  for(let j=0;j<4;j++){
    const len=4+r((6-j+sin(t*7+j))*turn)
    for(let i=0;i<len;i++){
      const u=i/len,dx=x-3-i
      const dy=y+j*2+5+r(u*5+sin(t*7-j*.74-u*4)*u*2)
      rect(dx,dy,1,3,p.n)
      dot(dx,dy,j%2?p.b:p.m)
      if(j===0&&u>.37)dot(dx,dy-1,p.j)
    }
  }
  if(turn<.8){
    for(let j=0;j<4;j++){
      const h=10+r(2*sin(t*8+j))
      for(let i=0;i<h;i++){
        const u=i/h,dy=y+5+i
        const dx=x+5+r(u*(4-j)+u*sin(t*6+j+u*6))
        rect(dx,dy,2,1,j%2?p.b:p.m)
        dot(dx+1,dy,p.i)
      }
    }
  }
  stamp(x-8,y,`......iywyy
....ijyyjiiii
..yiiijgimmmnb
.yimmbjimmnbbim
.jmmnbimnbbnnbni
immbnmmknnnnnnbm
imbnbmkkknnnknnn
ibnnbkknnnnnknbm
mbnbkknnnnknknbn
bnmbnnnnnknbnnbm
nbinnknnbknnnbbm
gmnnbnnknnbknnbb
.ibnnmbnbkkbbmbm
..mmbmbbbkknbmmb
.mbmmbmmmnnbmbm
.mbmgmnigbnmmii
.ibmm.gmbbbiy
.yim..ymim`,p)
  if(turn<.25){
    stamp(x-9,y+3,`....immb
..yjmmbmm
.gjigmnmb
.PRRPSimb
.SSSHASmm
.PHkkHSmb
SPPLSPHim
.HSHSHAmm
.PAHSHbnb
..PSHAbnm
...HAAb`,p)
    if(t<.28||t>.98)dot(x-7,y+8,p.k)
    return
  }
  if(turn<.75){
    stamp(x-8,y+3,`....jmmmb
...oygimm
..PPPRHmb
.SPPPPSSbm
.PHSSHHHmb
.HkPPkHSm
SPSRSkSPm
.SSSSPSm
.SSHASSm
..HPSSA
...HAH`,p)
    return
  }
  const fx=x-5,fy=y+4
  stamp(fx,fy,`.....SSPP
....SSPPRP
..bHSPPPPPS
..HSPSSPPPS
.HSPHHSSSHH
AHSSSSPPSSS
HSSPSSPLSSS
jHHSSSPSSSH
..HSSSSSSH
...HSSSSSH
....AHSSH
.....AHH`,p)
  const quiet=t<1.55||(t>=2.33&&t<2.44)||t>=3.85
  if(quiet){
    stamp(fx+2,fy+5,`H..H.H..H
.kk...kk`,p)
  }else{
    stamp(fx+2,fy+4,`.bb...bb
..k...k
..k...k`,p)
    dot(fx+5,fy+6,p.L)
    dot(fx+3,fy+6,p.b)
    dot(fx+7,fy+6,p.b)
  }
  stamp(fx+4,fy+8,`H..H
.AA`,p)
  if(t>=3.06&&t<=3.27)rect(fx+5,fy+8,2,1,p.k)
}

function cloak(t,x,y){
  const p=ghost
  for(let j=0;j<14;j++){
    const u=j/14
    const left=x-6-r((9+3*sin(t*5-u*4))*u)
    const right=x+6+r(u*2)
    const v=y+j
    line(left,v,right,v,p.k)
    line(left+1,v,x-1,v,p.r)
    dot(left,v,p.l);dot(left+1,v,p.o)
    if(j>6)dot(left+3,v,p.s)
  }
  stamp(x-6,y-1,`....nmrsl
..ygiimbmug
.jiubmybmigy
.yimnmybnmgy
..igbgwgmgm
..igbimigmm
..bgbmwmgim
..bmgugbmgm
..mbngmnbmn
.mmbnbgmbnbm
.imnnbynbnii
.jimnbynbmmy
gmmmbnynbmmg
ynmnbgygbnmg
ylbgugooygby
glgyknnkkgyg`,p)
  stamp(x-1,y+6,`uugu
nbbn
nmmb
nnbb`,p)
}
function scarf(t,x,y){
  const p=ghost
  for(let j=1;j>=0;j--){
    const n=19-5*j+r(2*sin(t*5-j))
    for(let i=n;i>=0;i--){
      const u=i/n,sx=x-3-i
      const sy=y+1+r(u*(j*4-2)+sin(t*8-u*6)*u*2)
      rect(sx,sy,1,4,p.r)
      rect(sx,sy,1,2,j?p.s:p.l)
      dot(sx,sy,j?p.l:p.o)
      if(i===n-2)rect(sx,sy,1,3,p.u)
      if(j===0&&i===n)dot(sx,sy+1,p.g)
    }
  }
  stamp(x-7,y,`glsllooooullgy
.lglsllllguug
..ilgooooggyg
...rrilssllo
.....rumm`,p)
}

// The handle and blade pivot about a fixed oarlock. The blades feather
// just above the surface on the recovery, then lie along the port rail.
function sweep(t){
  const dx=pose(t,[0,-12,.39,16,.48,17,1.12,-20,1.34,-21,1.54,-18])
  const depth=pose(t,[0,6,.21,6,.44,16,.88,16,1.17,10,1.46,4])
  return {dx,depth}
}
function grip(t){
  const {dx,depth}=sweep(t)
  return {x:-11-r(dx*.41),y:-10-r(depth*.47)}
}
function oar(t,near){
  const p=ship,{dx,depth}=sweep(t),h=grip(t)
  const z=near?-10:-15
  const tuck=ease(t,1.13,1.51)
  const dy=near?depth-2*tuck:(-14+depth*.43)*(1-tuck)-tuck
  const v=-11+dx,w=z+r(dy)
  const u=r(-11+dx*.62),b=r(z+dy*.62)
  line(-11,z,v,w,p.k,3);line(-11,z,v,w,p.a,2)
  line(-11,z-1,v,w-1,p.g)
  line(u,b,v,w,p.k,4)
  line(u,b,v,w,p.d,3)
  line(u,b-1,v,w-1,p.c)
  line(u,b,v,w,p.m)
  rect(u-1,b-1,2,3,p.p)
  dot(u,b-1,p.h)
  if(near){
    line(h.x,h.y,-11,z,p.k,3)
    line(h.x,h.y,-11,z,p.g)
    stamp(-13,-11,`gabag
.ipa
..g`,p)
    if(t>.47&&t<1.12)dot(v,w,p.s)
  }
}

function skipper(t){
  const p=ghost
  const {dx}=sweep(t),g=grip(t),turn=ease(t,1.18,1.69)
  const x=-3-r(.22*dx*(1-turn))
  const y=pose(t,[0,-24,.42,-22,1.07,-25,1.43,-24,1.75,-26,2.08,-28,2.38,-26,2.65,-28,3,-26,3.35,-27,3.76,-27,4.25,-25])
  const hx=x-2+r(turn*2),hy=y-15+pose(t,[0,0,.46,2,1.2,0,1.4,1,1.65,-1,2.8,0,3.1,1,3.38,-1,3.72,-1,4.27,1])
  cloak(t,x,y)
  if(t<1.47){
    elbow(x-4,y+4,x-6,y+7,g.x-2,g.y-1)
    glove(g.x-2,g.y-1)
  }
  head(t,hx,hy)
  scarf(t,x,y)
  // The near arm draws the blade. Her other hand finds the lamp.
  if(t<1.47){
    const u=r((x+5+g.x)*.5)
    elbow(x+4,y+3,u,y+8,g.x,g.y)
    glove(g.x,g.y)
    stamp(x+2,y+1,`.uig
gmin
ubmk`,p)
  }else{
    const u=pose(t,[1.47,g.x-2,1.81,x-8,2.9,x-8,3.16,x-2,3.88,x-2,4.27,x-5])
    const v=pose(t,[1.47,g.y,1.81,y+8,2.9,y+8,3.16,y+4,3.88,y+4,4.27,y+7])
    elbow(x-5,y+3,x-8,y+9,u,v)
    glove(u,v)
    stamp(x-7,y+1,`.gim
gbmn
ubnk`,p)
    if(t<3.01){
      const lamp=lampAt(t)
      const b=pose(t,[1.47,g.x,1.78,lamp.x])
      const c=pose(t,[1.47,g.y,1.78,lamp.y-6])
      const ex=pose(t,[1.47,4,1.77,8,2.1,6,2.37,8,2.65,6,3,8])
      const ey=pose(t,[1.47,-17,1.77,-19,2.1,-30,2.37,-19,2.65,-30,3,-19])
      elbow(x+5,y+3,ex,ey,b,c)
      glove(b,c)
    }else{
      const b=pose(t,[3.01,14,3.14,x+3,3.22,x+3,3.43,x+9,3.78,x+9,4.12,x+1])
      const c=pose(t,[3.01,-23,3.14,y-2,3.22,y-2,3.43,y-10,3.78,y-10,4.12,y+5])
      const ex=pose(t,[3.01,8,3.14,6,3.38,x+13,3.85,x+13,4.19,x+8])
      const ey=pose(t,[3.01,-19,3.14,y+6,3.38,y-2,3.8,y-2,4.19,y+7])
      elbow(x+5,y+3,ex,ey,b,c)
      if(t>=3.36&&t<3.87){
        stamp(b-5,c-1,`LRPPPPS
.SSSSSH
.....HH
....ugg`,p)
      }else{
        glove(b,c)
        if(t>=3.11&&t<=3.25){
          line(x+1,y-3,b+2,c-2,p.g)
          dot(b+1,c-2,p.w)
        }
      }
    }
  }
}

// Centre of the flame, measured from the centre of the waterline.
function lampAt(t){
  const pulse=ease(t,1.77,2.1)-ease(t,2.13,2.37)+ease(t,2.4,2.65)-ease(t,2.69,3.02)
  return {x:14-r(4*pulse),y:-17-r(14*pulse)}
}
const frameAt=age=>min(87,max(0,floor(age*20+1e-7)))
export function doryLight(age){
  return lampAt(frameAt(age)/20)
}
function lantern(t){
  const {x,y}=lampAt(t),p=ship
  line(x-2,y-3,x-1,y-6,p.g)
  line(x+2,y-3,x+1,y-6,p.g)
  dot(x,y-6,p.h)
  stamp(x-4,y-5,`..g...g
..papap
.prhhrgp
arapppapa
.krlllra
.ahlolha
.aholora
.prlhhgp
arggrrgpa
.apapaap
...aga`,p)
  dot(x,y,p.w);dot(x-1,y+1,p.o)
  dot(x+r(sin(t*8)),y-1,p.o)
  dot(x-3,y-2,p.h);dot(x+2,y,p.h)
  dot(x-r(cos(t*13)),y+1,p.w)
}
function mote(x,y,c,a){
  const k=origin+r(x)+r(y)*W
  if(pixels[k]||a<=0)return
  pixels[k]=(c&0xffffff)|(r(255*clamp(a))<<24)
}
// The sparks of the lifting chain are already drifting from the cloak.
function glints(t,lamp){
  const p=ship
  for(let i=0;i<14;i++){
    const f=(t*(.49+.11*(i%3))+i*.319)%1
    const x=-14-i%5*3-r(12*f)+sin(i+f*7)*2
    const y=-15-i%6*2-r(f*(12+i%5*2))
    const a=sin(PI*f)*(.6+.3*sin(i+t*9))
    mote(x,y,i%3?p.s:p.w,a)
    if(a>.81)mote(x+1,y,p.s,.45)
  }
  for(let i=0;i<5;i++){
    const f=(t*.77+i*.633)%1
    const x=lamp.x+r(4*cos(i*7+f*5))-r(7*f)
    const y=lamp.y-3-r(f*(9+i))
    mote(x,y,p.h,sin(PI*f)*.86)
  }
}

let sheet,ctx,image,pixels,last=-1
function paint(f){
  if(!sheet){
    sheet=document.createElement('canvas')
    sheet.width=W;sheet.height=H
    ctx=sheet.getContext('2d')
    image=ctx.createImageData(W,H)
    pixels=new Uint32Array(image.data.buffer)
  }
  const t=f/20
  work.fill(0)
  oar(t,false)
  stern()
  skipper(t)
  gunwale(t)
  oar(t,true)
  lantern(t)
  pixels.fill(0)
  const lamp=lampAt(t)
  const catchLight=.97+.03*sin(t*11)
  for(let k=0;k<work.length;k++){
    const c=work[k],x=k%W-X,y=floor(k/W)-Y
    if(!c&&!work[k+1]&&!work[k-1]&&!work[k+W]&&!work[k-W])continue
    const d=(x-lamp.x)**2+(y-lamp.y)**2
    const light=clamp(1-d/260)*catchLight
    if(c){
      if(d>23&&light>0) pixels[k]=mix(c,ship.h,.30*light*light)
      else pixels[k]=c
    }else{
      const pulse=.58+.39*sin(t*4+x*.22+y*.27)
      let edge=mix(ship.i,ship.v,pulse)
      if(light>0)edge=mix(edge,ship.l,light)
      pixels[k]=edge
    }
  }
  glints(t,lamp)
  ctx.putImageData(image,0,0)
  last=f
}
export function drawDory(g,x,y,age){
  if(!(age>=0&&age<4.4))return
  const f=frameAt(age)
  if(f!==last)paint(f)
  g.drawImage(sheet,r(x)-X,r(y)-Y)
}
