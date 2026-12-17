import {patterns} from './loom.js'
// Gullhaven cutters. Hull stations run from the squared stern to the rising
// beak. Each section records its distance along the keel, half-beam, height
// of the rail and distance along the waterline. The deck can heel while the
// waterline stays put.
const stations=[
  [-31,5,16,-25],[-27,9,14,-22],[-19,12,12,-16],[-7,13,11,-6],
  [5,13,11,4],[16,11,12,13],[25,7,14,20],[32,3,17,24],[36,0,22,27]
]
const ring=stations.concat(stations.slice(0,-1).reverse().map(([u,v,z,k])=>[u,-v,z,k]))
const {PI,sin,cos,round:r,floor,abs,min,max}=Math
const tint=s=>s.split(' ').map(hex=>{
  const n=parseInt(hex,16)
  return (0xff000000|(n&255)<<16|n&65280|n>>16)>>>0
})
const [ink,deep,navy,slate,sky,ice,white]=tint('100f20 18182c 21304b 345172 5884a4 b2deed fbfeda')
const [rust,bronze,gold,lemon]=tint('572e36 9c4f32 e49b43 ffe486')
const [sea,glow,foam]=tint('155263 2edbd0 b2fff3')
const [oak,knot,bark,teak,cedar,honey,linen]=tint('2b1b32 502c38 834037 b46137 de8845 ffc46a fff0b6')
const custom=patterns.map(p=>p.colours?tint(p.colours):null)
const dyes=[
  tint('601c36 a82532 ef3931 ff743b ffc278'),
  tint('4a255c 7f358d c759c5 ff86dd ffd4ef'),
  tint('133959 066773 0cbea4 5de89c f1ffad'),
  tint('753134 bb592a f6982b ffda41 fff7a0')
]
const [ginger,red,orange,sunlit,sand]=tint('6c2533 b64227 e87335 ffaf48 ffdda2')
const key={
  '#':ink,k:deep,n:navy,b:slate,m:sky,i:ice,w:white,
  r:rust,o:bronze,g:gold,y:lemon,d:sea,c:glow,f:foam,
  A:oak,B:knot,C:bark,D:teak,E:cedar,F:honey,G:linen,T:ginger,H:red,L:orange,S:sunlit,P:sand
}
const W=96,H=116,X=48,Y=90,origin=Y*W+X
const data=new Uint32Array(W*H)
function pixel(x,y,c){ data[origin+r(x)+r(y)*W]=c }
function rect(x,y,w,h,c){
  let i=origin+r(x)+r(y)*W
  for(let j=0;j<h;j++,i+=W)data.fill(c,i,i+w)
}
function line(x,y,X,Y,c,b=1){
  x=r(x);y=r(y);X=r(X);Y=r(Y)
  const dx=X-x,dy=Y-y,n=max(abs(dx),abs(dy))||1
  for(let i=0;i<=n;i++){
    if(b===1)pixel(x+i*dx/n,y+i*dy/n,c)
    else rect(x+i*dx/n-(b>>1),y+i*dy/n-(b>>1),b,b,c)
  }
}
function stamp(x,y,s){
  let i=0,j=0
  for(let k=0;k<s.length;k++){
    const ch=s[k]
    if(ch==='\n'){j++;i=0;continue}
    const c=key[ch]
    if(c)pixel(x+i,y+j,c)
    i++
  }
}
function beam(A,B){
  line(...A,...B,oak,3)
  line(...A,...B,teak)
  line(A[0],A[1]-1,B[0],B[1]-1,honey)
}
function rope([x,y],[u,v],drop,c){
  const n=r(max(abs(x-u),abs(y-v)))||1
  for(let i=0;i<=n;i++){
    const f=i/n
    pixel(x+(u-x)*f,y+(v-y)*f+4*f*(1-f)*drop,c)
  }
}
function render(pixels,heading,step,id,move,boost,empty,fox,fabric){
  data.fill(0)
  const a=heading*PI/16,dx=cos(a),dy=sin(a)
  const phase=step*PI/16,wind=phase*2
  const [dark,shade,paint,bright,edge]=custom[fabric]||dyes[id]
  Object.assign(key,{a:dark,h:shade,l:paint,s:bright,p:edge})
  const pitch=.035*cos(phase)+.031*move*sin(wind)+.095*boost
  const roll=.034*sin(phase)+.025*move*cos(wind)
  const bob=.85*sin(phase)+.55*move*sin(wind)
  function point(u,v,z){
    const h=z*(1+.002*u*pitch)+min(1,z/9)*(bob+u*pitch+v*roll)
    return [u*dx-v*dy+z*(roll*.65-dx*.02),.56*(u*dy+v*dx)-h]
  }
  // Cross sections of the lapstrake planking. Strakes narrow toward
  // the waterline. Near and far edges bracket the keeper and the rig.
  const join=(i,q)=>{
    const [u,v,z,k]=ring[i]
    return point(u+(k-u)*q*q,v*(1-.31*q*q),z*(1-q))
  }
  function rail(near){
    for(let i=0;i<ring.length;i++){
      const j=(i+1)%ring.length
      const A=join(i,0),B=join(j,0)
      if((A[0]<B[0])!==near)continue
      if(near){
        for(let k=48;k>=0;k--){
          const q=k/48
          const C=join(i,q),D=join(j,q)
          const band=k<6?bark:k<10?oak:k<18?teak:k<21?knot:k<29?bark:k<32?oak:k<40?navy:k<43?slate:deep
          line(...C,...D,band)
        }
        for(const k of [.14,.4,.64,.86]){
          const C=join(i,k),D=join(j,k)
          line(...C,...D,k===.14?cedar:k===.4?knot:k===.64?oak:slate)
        }
        const dr=join(i,.61)
        line(...A,...dr,knot,2)
        line(...A,...dr,teak)
        pixel(...join(i,.28),lemon)
        pixel(...join(i,.53),gold)
        const C=join(i,.3),D=join(j,.3)
        if(D[0]-C[0]>6)line(C[0]+2,C[1],(C[0]+D[0])*.5,(C[1]+D[1])*.5,cedar)
      }
      line(...A,...B,oak,3)
      line(...A,...B,near?honey:teak)
      if(near){
        pixel(A[0]+1,A[1]-1,linen)
        line(A[0],A[1]+1,A[0],A[1]-1,bronze)
        pixel(A[0],A[1]-1,lemon)
      }
    }
  }
  function deck(){
    // Planks and thwarts, with the tiller at the raised stern.
    for(let i=1;i<stations.length;i++){
      const [u,v,z]=stations[i-1],[U,V,Z]=stations[i]
      for(let j=0;j<=32;j++){
        const q=j/32,s=u+(U-u)*q,w=v+(V-v)*q,h=z+(Z-z)*q
        const color=j<4?knot:j<9?teak:bark
        line(...point(s,-w,h),...point(s,w,h),color)
      }
    }
    for(let j=-2;j<=2;j++){
      const v=j*4
      line(...point(-22,v,12),...point(18,v,12),knot)
      line(...point(-14,v,11),...point(-8,v,11),teak)
      line(...point(7,v,11),...point(14,v,11),teak)
    }
    rail(false)
    for(const u of [-20,-7,14]){
      const v=u===14?10:11
      beam(point(u,-v,11),point(u,v,11))
    }
    const [x,y]=point(18,0,13)
    stamp(x-5,y-3,`..DDFFFFE
.DFFECCCFD
DFECCFFEDF
FCDFECCCDF
.ECCFFFFD
..DCEEEE`)
    beam(point(-32,0,16),point(-11,4,16+move))
  }
  function lookout(){
    // On northbound runs Pip sidles back along the gunwale to see
    // underneath the boom. One ear flutters in the slipstream.
    const [u,v]=point(17+min(0,dy)*7,6-dy*2,12)
    const x=r(u),y=r(v)
    const lean=r(boost*dx)
    const head=x+r(dx*1.8)+lean
    const bob=r(sin(wind+1)*.6)
    for(let j=7;j>=0;j--){
      const f=j/7,a=x-2-j,b=y-3-r(f*(4+sin(wind)*2))
      rect(a,b,2,3,ink)
      rect(a,b,1,2,j>4?white:key.L)
      pixel(a,b-1,j>4?linen:key.S)
    }
    stamp(x-5,y-9,`...#LLLH#
..#SSLLLH#
.#SSLLPPPH
#LSLLHwwPH
#SLHHHPPPH
#LHHHHPPTH
#THHTHPLTH
.#TTT#TLTT
..PP...PP`)
    stamp(head-5,y-16+bob,`#.........#
#L#.....#L#
#PL#...#LP#
#PPLSSSLPP#
#THSSSSSHT#
#SLSSPSSLL#
#LLSLSSLLL#
#PHLLLSLLP#
.#wPPPPPww#
..#wwwww#
...#TTT#`)
    if(dy>-.54){
      stamp(head-4+r(dx),y-10+bob,`.#.SPS.#.
.#.PwP.#.
.wwwwwww.
...w#w`)
    }
    if(cos(wind)>.52||boost>.8){
      pixel(head-6,y-16+bob,ink)
      pixel(head-5,y-16+bob,orange)
    }
  }
  function pilot(){
    const [cx,cy]=point(-18+1.7*move,4,20)
    const x=r(cx+boost*1.4*dx),y=r(cy+boost*1.4+sin(wind)*.55)
    // Oilskin, scarf, and the familiar brass-rimmed storm hood.
    stamp(x-6,y-1,`..ggygo.gyg
.ymbmgoygmbg
.gbnnbmmbbg
.nbnnbbbnnn
bbnmbbmbbknn
.mbnngonknb
.nrogogygoo
..nbnnnbbkn
..bbnnknbbk
..kbbknnkkn`)
    if(dy<-.24)stamp(x-6,y+1,`hsslllllllsh
hllllyylllha
slllpwwplllha
lslyyyyyyllha
lslllyyllllha
slhllyyllllha
llhlyyyylllha
hhhhhhhhhhaaa`)
    const scarf=r(6+dx*(7+4*move+5*boost))
    for(let j=1;j>=0;j--){
      const len=scarf-j*4
      for(let i=1;i<len;i++){
        const f=i/len
        const v=y-1+r(f*(3+3*j-5*boost-2*move-4*dy)+sin(2*wind-5*f)*1.5)
        rect(x-3-i,v,1,4,dark)
        rect(x-3-i,v,1,3,j?shade:paint)
        pixel(x-3-i,v,bright)
        if(i===len-3)rect(x-3-i,v,1,3,edge)
      }
    }
    stamp(x-6,y-12,`.....bmmm
...bmmimbb
..bmbbbbbnb
.bmbbbnnnnkb
.bbbnnnnkkkn
bnnnnnnkkkkkn
bnnnnnkkkkkkn
nbnnnnkkkkkkn
nnbnnnnkkkknn
knnnbnnnnnknk
.knknnknnnkn
.ahhlllsllha
..slllllygha
...hhlhhga`)
    if(dy>-.6){
      const ex=x+r(dx*3)
      stamp(ex-4,y-9,`...oyg
..ogcgo
.og###go
og#####go
o#######o
b#######b
.n#####n
..nn#nn`)
      const sep=dy>.6?4:3
      for(const e of [ex-2,ex-2+sep]){
        rect(e-1,y-5,3,2,sea)
        rect(e-1,y-5,2,2,glow)
        pixel(e,y-5,foam)
      }
    }
    stamp(x-7,y+1,`.gyg
gyimo
ogggk
.bbn
.kbo
.kk`)
    if(dy>-.24){
      rect(x-2,y+3,3,3,bronze)
      pixel(x-1,y+3,lemon)
      pixel(x,y+4,glow)
    }
    const [hx,hy]=point(-11,4,16+move)
    line(x+3,y+4,hx,hy,deep,4)
    line(x+3,y+4,hx,hy,slate,2)
    rect(hx-2,hy-2,4,4,ink)
    rect(hx-1,hy-1,3,3,bronze)
    pixel(hx,hy-1,honey)
  }
  function jib([x,y],[bx,by]){
    const width=bx-x
    if(width<7||empty)return
    const shift=1.2*sin(wind)
    for(let j=0;j<=42;j++){
      const f=j/42
      const u=x+width*f
      const arch=sin(f*PI)
      const v=y+(by-y)*f+(3+shift)*arch
      const w=by-3*(1-f)+2*arch-(fox?9:0)*(1-f)
      const color=f<.12?bronze:f<.23?cedar:f<.33?honey:f<.48?linen:f<.74?white:f<.88?linen:honey
      line(u,v,u,w,color)
      if(f<.88){
        pixel(u,w-3,shade)
        pixel(u,w-2,bright)
      }
      if(f<.62)pixel(u,v+(w-v)*.65,honey)
      pixel(u,w,teak)
      pixel(u,v,linen)
    }
  }
  function mainSail([x,y],[mx,my]){
    const rise=dy*dx*4.2+(move+boost)*1.25*cos(wind)
    const top=y+3,bottom=my
    const trim=sin(wind)*1.25+move+boost
    const aft=-15-1.5*dy*dy-trim
    const fore=10+dy*dy*6
    const bar=[mx+aft-2,bottom-rise-1]
    const end=[mx+fore+3,bottom+rise]
    const [lx,ly]=point(-18,-8,13)
    const [rx,ry]=point(19,4,13)
    rope(bar,[lx,ly],1,bark)
    rope(end,[rx,ry],1,honey)
    beam(bar,end)
    if(empty){
      // In harbour the reef points gather the sail along the boom.
      for(let i=0;i<=34;i++){
        const f=i/34,wave=Math.sin(f*PI*6)
        const a=bar[0]+(end[0]-bar[0])*f
        const b=bar[1]+(end[1]-bar[1])*f-2
        const len=4+r(abs(wave)*2)
        rect(a,b-len,1,len+1,dark)
        rect(a,b-len,1,len-1,shade)
        rect(a,b-len,1,3,paint)
        pixel(a,b-len,bright)
        if(i%6===1)line(a-1,b-len-1,a+1,b,honey)
      }
      rope([x,y],bar,.5,teak)
      rope([x,y],end,.5,teak)
      return
    }
    // The lug sail's head and foot turn on different spars. Its leech
    // bellies forward and the trailing edge curls around the sheet.
    const left=[x-14-dx,top+3*dx],right=[x+fore-2,top-3*dx]
    beam([left[0]-2,left[1]],[right[0]+2,right[1]-1])
    let mark
    for(let j=0;j<=64;j++){
      const v=j/64,arc=sin(v*PI)
      const l=left[0]+(bar[0]+2-left[0])*v+arc*(2+sin(wind-v*3))
      const b=left[1]+(bar[1]-left[1])*v
      const u=right[0]+(end[0]-2-right[0])*v+(3.5+trim)*arc
      const h=right[1]+(end[1]-right[1])*v
      if(j===32)mark=[r((l+u)/2),r((b+h)/2)]
      for(let i=r(l);i<=r(u);i++){
        const f=(i-l)/(u-l),fold=f+.058*arc+.025*sin(wind-5*v)
        const s=b+f*(h-b)+sin(f*PI)*v*v*2
        let color=fold<.09?dark:fold<.24?shade:fold<.28?bright:fold<.62?paint:fold<.78?bright:fold<.84?paint:fold<.94?shade:dark
        if(j>53)color=fold<.2||fold>.8?dark:shade
        if(j>56&&j<61&&fold>.3&&fold<.6)color=paint
        if(i===r(l)+1||i===r(u)-1)color=bright
        if(j<3||j>60)color=dark
        if(j===5||j===6||j===55||j===56)color=boost>.5?white:edge
        if((j===16||j===43)&&(f<.27||f>.76))color=shade
        if(j<13&&abs(f-.16)<.04)color=bright
        if(j>=60&&j<64&&f>.1&&f<.8)color=shade
        if(i===r(l)||i===r(u))color=dark
        rect(i,s,1,2,color)
      }
    }
    const [a,b]=mark
    if(fabric){
      const patch=patterns[fabric].seal
      for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
        if(i===0&&j===0)continue
        stamp(a-7+i,b-7+j,shadows[fabric])
      }
      stamp(a-7,b-7,patch)
    }else{
    // The beacon in the keeper's seal, stitched over the belly seam.
    stamp(a-7,b-7,`........h
.......hah
......hhahh
.....haaaaah
...a..a.a.a..a
.aa...a.a.a...aa
...a..aaaaa..a
......aaaha
......aaaha
......aaaaa
.....haaaaah
.....aaaaaaa
.....aaaaaaa
....aaaaaaaaa
...aa.......aa
.aa..aaaaaaa..aa`)
    stamp(a-8,b-8,`........y
.......ywy
......wwwww
.....wwwwwww
...y..w.w.w..y
.yy...w.w.w...yy
...y..wwwww..y
......ywawy
......wwaww
......wwwww
.....ywwwwwy
.....wwwawww
.....wwwawww
....yyyyyyyyy
...ww.......ww
.ww..wwwwwww..ww`)
    }
    if(boost){
      pixel(a,b-9,white)
      pixel(a,b-10,lemon)
      for(const side of [-1,1]){
        pixel(a+side*9,b-3,lemon)
        pixel(a+side*10,b-3,white)
      }
    }
    for(const [sx,sy] of [left,right,bar,end]){
      rect(sx-1,sy-1,2,3,bronze)
      rect(sx,sy-1,1,2,lemon)
    }
  }
  function flag([x,y]){
    const n=r(9+6*dx+(3+2*dx)*move+(2+3*dx)*boost)
    for(let i=n;i>=1;i--){
      const f=i/n,s=sin(wind*2-7*f)
      const h=6-r(f*3),a=x-i
      const b=y+r(f*(3-4*move-2*boost-3*dy)+s*1.5)
      rect(a,b,1,h,shade)
      rect(a,b,1,h-1,s>.75?bright:paint)
      pixel(a,b,edge)
      if(i===4||i===6)rect(a,b,1,h,lemon)
      if(i>n-4)pixel(a,b+h-2,0)
    }
    stamp(x-2,y-2,`..y
.ywy
gyyyg
.ogo
..g`)
  }
  function bow(){
    const [ax,ay]=point(27,0,7),[x,y]=point(35,0,22)
    beam([ax,ay],[x,y])
    if(dx>.53){
      stamp(x-9,y-5,`.......gg
.....ogygo
g..ogyyyo
.gggoygo
..ogygo
..ggyoo
.ogyoog
ogyooo
gyogoo
googor
orogo
.ogo`)
    }
    stamp(x-3,y-4,`...g
..gyg
.oyyyg
gorrrog
.gyyygo
.ywwwyo
.gywyg
.ogggg
..ooo`)
    if(boost){
      const reach=r((4+sin(wind*2))*boost)
      line(x-reach,y+1,x+reach,y+1,lemon)
      line(x,y+1-reach,x,y+1+reach,lemon)
      rect(x-1,y,3,3,white)
    }
  }
  const head=point(3,0,62+max(0,dy)*8),boom=point(3,0,31+max(0,dy)*12)
  const cap=point(3,0,69+max(0,dy)*8)
  const stern=point(-31,0,16),nose=point(35,0,22)
  const foot=point(3,0,10)
  // Opening the rudder blade and trailing spar beyond the transom
  // distinguishes the stern from the lantern at the beak.
  const rudder=point(-34,0,1)
  line(...point(-34,0,6),...rudder,oak,5)
  line(...point(-34,0,5),...rudder,slate,3)
  line(...point(-34,0,4),...point(-34,0,2),sky)
  beam(point(-34,0,6),stern)
  const [rx,ry]=point(-32,0,13)
  rect(rx-2,ry,4,2,bronze)
  pixel(rx-1,ry,lemon)
  deck()
  if(dy<-.5)bow()
  rope(head,nose,.5,linen)
  rope(head,stern,2,teak)
  beam(foot,cap)
  stamp(foot[0]-3,foot[1]-4,`..BFB
.AoEoA
.CFFEC
AooDooA
ADDDDCA
.CCCCA`)
  beam(point(-5,-9,12),point(3,0,20))
  jib([head[0]+7,head[1]+8],[nose[0]-2,nose[1]-2])
  mainSail(head,boom)
  flag(cap)
  if(!empty&&fox)lookout()
  if(!empty)pilot()
  rail(true)
  if(dy>=-.5)bow()
  for(let i=0;i<data.length;i++){
    pixels[i]=data[i]||((data[i-1]||data[i+1]||data[i-W]||data[i+W])?ink:0)
  }
}
// Recycle a fixed pool of 32 small canvases. A newly steered hull is ready
// in the same frame and steady headings reuse the last painted wind pose.
const shadows=patterns.map(p=>p.seal?.replace(/[a-zA-Z]/g,'a'))
const frames=new Map()
let img,pixels
function bake(key,...args){
  let frame
  if(frames.size<32){
    const canvas=document.createElement('canvas')
    canvas.width=W;canvas.height=H
    const ctx=canvas.getContext('2d')
    frame={canvas,ctx}
    if(!img){
      img=ctx.createImageData(W,H)
      pixels=new Uint32Array(img.data.buffer)
    }
  }else{
    const id=frames.keys().next().value
    frame=frames.get(id)
    frames.delete(id)
  }
  render(pixels,...args)
  frame.ctx.putImageData(img,0,0)
  frames.set(key,frame)
  return frame
}
export function drawSailboat(g,x,y,t,{id=0,face=0,move=0,boost=0,empty=false,fox=false,fabric=0}={}){
  // Convert the projected travel vector back to a bearing in the water.
  const dir=r(Math.atan2(sin(face),.56*cos(face))*16/PI)
  const flip=abs(dir)>8
  const heading=flip?(dir<0?-16:16)-dir:dir
  const step=floor(t*16+(id&3)*7)&31
  const wind=empty?0:min(4,max(0,r(move*4))),sprint=empty?0:min(4,max(0,r(boost*4)))
  const crew=fabric*16+(id&3)*4+(empty?2:fox?1:0)
  const key=((((crew*5+wind)*5+sprint)*17+heading+8)*32+step)
  const frame=frames.get(key)||bake(key,heading,step,id&3,wind*.25,sprint*.25,empty,fox,fabric)
  if(flip){
    g.save()
    g.translate(r(x),r(y))
    g.scale(-1,1)
    g.drawImage(frame.canvas,-X,-Y)
    g.restore()
  }else g.drawImage(frame.canvas,r(x)-X,r(y)-Y)
}
