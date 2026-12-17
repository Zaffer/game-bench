import {fabric,patterns} from './loom.js'
// Brinewake sprite workshop. All geometry is drawn on a whole-pixel grid.
// Poses are baked on demand. Left-handed facings reuse a reflected frame.
// Two independent pools bound backing-store allocation to 14 MiB. Keep a
// recently drawn boss pose from displacing the common walk cycles.
const small={capacity:320,frames:new Map()},large={capacity:32,frames:new Map()}
const {sin, cos, abs, PI, round: r, floor} = Math
const colors = str => str.split(' ').map(hex => {
  const rgb = parseInt(hex,16)
  return (0xff000000 | (rgb & 255)<<16 | (rgb & 65280) | rgb>>16) >>>0
})
const [ink,black,navy,blue,mist,ice,white] = colors('100f20 18182c 21304b 345172 5884a4 b2deed fbfeda')
const [rust,bronze,gold,lemon] = colors('572e36 9c4f32 e49b43 ffe486')
const [deep,green,cyan,foam] = colors('123845 19747a 2edbd0 b2fff3')
const cloths = [
  colors('601c36 a82532 ef3931 ff743b ffc278'),
  colors('4a255c 7f358d c759c5 ff86dd ffd4ef'),
  colors('133959 066773 0cbea4 5de89c f1ffad'),
  colors('753134 bb592a f6982b ffda41 fff7a0')
]
const custom=patterns.map(p=>p.colours?colors(p.colours):null)
const common = {
  '#':ink, k:black, n:navy, b:blue, m:mist, i:ice, w:white,
  r:rust, o:bronze, g:gold, y:lemon, d:deep, t:green, c:cyan, f:foam
}
const cloth = ([a,h,l,s,p]) => ({a,h,l,s,p})
let data, size, origin, palette
function pixel(x,y,c) { data[origin + r(x) + r(y)*size] = c }
function rect(x,y,w,h,c) {
  let i = origin+r(x)+r(y)*size
  for(let j=0;j<h;j++,i+=size) data.fill(c,i,i+w)
}
function line(x,y,X,Y,c,b=1) {
  const n = Math.ceil(Math.max(abs(X-x),abs(Y-y))) || 1
  for(let i=0;i<=n;i++) {
    const u = x+(X-x)*i/n, v = y+(Y-y)*i/n
    if (b===1) pixel(u,v,c)
    else rect(u-(b>>1),v-(b>>1),b,b,c)
  }
}
function oval(x,y,a,b,c) {
  for(let j=-b;j<=b;j++){
    const h = r(a*Math.sqrt(1-(j/(b+.25))**2))
    rect(x-h,y+j,2*h+1,1,c)
  }
}
function stamp(x,y,s,mirror=false) {
  let i=0,j=0
  for(let k=0;k<s.length;k++) {
    const ch=s[k]
    if(ch==='\n'){i=0;j++;continue}
    const c = palette[ch]
    if(c) pixel(x+(mirror?-i:i),y+j,c)
    i++
  }
}
// Face 0 looks north, 2 east, 4 south. Positive stride starts with the right boot.
const runeColors = [
  colors('af2f32 ff732c fff278'),
  colors('237aaa 43ebfb dffeff'),
  colors('2a773c 73e65b deffa6'),
  colors('642d9b c192ff fff9bf')
]
function keeper({dir,phase,moving,swing,dash,player,dead,gear={},fishing}) {
  const {arms=0,coat=0,glass=0,rune=0}=gear
  const [dark,light,spark]=runeColors[rune] || runeColors[0]
  const side = r(2*sin(dir*PI/4)), front = dir>1
  const run = moving||dash, gait = run ? sin(phase) : 0
  const lean = dash ? 4 : swing ? r(sin(swing*PI)*3) : run ? 1 : 0
  const x = r(lean*side*.5)
  const y = dead ? -8 : dash ? -12 : -17 + (run?r(abs(gait)*2)-1:r(sin(phase)*.7))
  const sample=fabric(gear,player)
  const dyes = custom[sample]||cloths[player%4], [a,h,l,s,p]=dyes
  Object.assign(palette,cloth(dyes))
  // Boots and split coat.
  for(let j=1;j>=-1;j-=2){
    const bx=r(j*(3-side+gait*side*2.5))
    const by=r(-1-Math.max(0,j*cos(phase)*4)*(run?1:0)+gait*(dir-2)*j)
    line(2*j,y+7,bx,by-1,black,4)
    line(2*j,y+7,bx,by-2,blue,2)
    rect(bx-2,by-2,5,3,black)
    rect(bx-1,by-2,3,1,bronze)
    rect(bx-1+(side?1:0),by-1,3,1,mist)
    pixel(bx+(side?2:-1),by-1,ice)
  }
  const lift = dash ? 5 : run ? 3 : 0
  function cape(){
    for(let i=0;i<12;i++){
      const f = i/11, dx=r(-f*(lift+side*1.5)+sin(phase-3*f)), w=r(5+f*2)
      const dy=y+i-r(f*lift)
      rect(x+dx-w,dy,2*w,2,a)
      rect(x+dx-w,dy,2*w-3,1,h)
      rect(x+dx-w,dy,2+r(f*3),1,l)
      rect(x+dx-w+1,dy,1,1,s)
      rect(x+dx,dy,2,1,l)
      if(coat>0){
        pixel(x+dx-w+1,dy,lemon)
        if(i===10)rect(x+dx-w+1,dy,2*w-3,1,gold)
      }
    }
    if(!front) stamp(x-4-r(side*.5+lift*.5),y+3-r(lift*.5),patterns[sample]?.clasp||`...p
..pyp
.paaap
...y
..pyp
...p`)
  }
  if(front) cape()
  stamp(x-5,y-1,`..knnbbnk
.kbbmmbbnk
.kbbinmbbk
..nbgobbn
.knbbbmbnk
.knbbinbnk
.krroygork
.gogrrrogg
knnbbgnnbnk
kbbnngbbmnk
.bm.nobb.bn
.m..nnnb..b`)
  const reach = swing ? sin(PI*swing) : 0
  const angle = dead ? .23 : swing ? (dir-2)*PI/4 + (swing-.5)*4.1 : dash ? 2.92 : run ? .75 : 1.04
  const ax = fishing?5:r(x+5 + reach*(cos(angle)*8-4))
  const ay = Math.max(-20,r(y+5+reach*(sin(angle)*(sin(angle)<0?12:6)+2)))
  function blade(){
    if(fishing){
      const tip = -24
      line(ax-2,ay+3,ax+10,tip+1,rust,3)
      line(ax+10,tip+1,ax+16,tip,bronze,2)
      line(ax+16,tip,ax+20,tip+1,gold,2)
      line(ax-2,ay+3,ax+10,tip,lemon)
      line(ax+10,tip-1,ax+16,tip-1,lemon)
      rect(ax+2,ay-1,3,3,bronze)
      pixel(ax+3,ay,lemon)
      return
    }
    const dx=cos(angle),dy=sin(angle)
    const seg=(d,e,q,c,w)=>line(ax+dx*d-dy*q,ay+dy*d+dx*q,ax+dx*e-dy*q,ay+dy*e+dx*q,c,w)
    seg(-3,15,0,ink,4)
    seg(-3,2,0,bronze,2)
    if(gear.practice){
      seg(3,15,0,'#98583c',3)
      seg(4,15,-1,'#fee39d',1)
      seg(3,14,0,'#deb071',1)
      line(ax+dx*3-dy*3,ay+dy*3+dx*3,ax+dx*3+dy*3,ay+dy*3-dx*3,ink,3)
      line(ax+dx*3-dy*3,ay+dy*3+dx*3,ax+dx*3+dy*3,ay+dy*3-dx*3,gold,1)
      oval(ax,ay,2,2,black)
      rect(ax-1,ay-1,2,2,bronze)
      return
    }
    seg(3,14,0,mist,3)
    seg(3,15,-1,ice,1)
    seg(4,15,0,white,1)
    seg(5,11,1,blue,1)
    seg(13,16,0,ice,1)
    pixel(ax+dx*16,ay+dy*16,white)
    line(ax+dx*3-dy*3,ay+dy*3+dx*3,ax+dx*3+dy*3,ay+dy*3-dx*3,ink,3)
    line(ax+dx*3-dy*3,ay+dy*3+dx*3,ax+dx*3+dy*3,ay+dy*3-dx*3,gold,1)
    seg(2,3,0,lemon,2)
    seg(-3,-3,0,gold,2)
    if(arms){
      seg(4,12,1,gold,1)
      seg(4,7,-1,lemon,2)
      for(const side of [-1,1]){
        seg(3,4,side*3,gold,2)
        seg(4,4,side*4,lemon,1)
      }
      if(arms>=2){
        seg(4,13,0,light,1)
        seg(6,10,0,spark,1)
        seg(-3,-3,0,light,2)
      }
      if(arms===3){
        seg(5,8,-2,light,2)
        seg(9,12,-2,spark,1)
        seg(5,8,2,dark,1)
        seg(3,4,0,light,2)
        seg(4,4,0,spark,1)
      }
    }
    oval(ax,ay,2,2,black)
    rect(ax-1,ay-1,2,2,bronze)
  }
  if(!front||dash) blade()
  line(x+4,y+2,ax,ay,ink,5)
  line(x+4,y+2,ax,ay,blue,3)
  stamp(x+3,y,`.gyg
gymgo
ogoor
.nbmk`)
  const off = r(gait*1.5)
  stamp(x-8,y+1+off,`.ygy
gmbgo
ogook
.kbnk
.knbk
.rogk
.orrk
.kkk`)
  if(coat>=2){
    stamp(x+4,y,`..gyy
.yggo
.goo`)
    stamp(x-9,y+off,`yyg
.ogg
..oo`)
  }
  if (!front) cape()
  if(glass){
    const gx=x-8,gy=y+8+off
    rect(gx-1,gy-2,3,1,gold)
    oval(gx,gy,2,2,bronze)
    rect(gx-1,gy-1,3,3,light)
    pixel(gx,gy,spark)
    if(glass>=2){
      rect(gx-2,gy-2,5,1,lemon)
      rect(gx-2,gy+2,5,1,gold)
      rect(gx,gy-1,1,3,spark)
    }
    if(glass===3){
      pixel(gx,gy+3,lemon)
      pixel(gx-4,gy+r(2*sin(phase)),spark)
      pixel(gx+3,gy-r(2*cos(phase)),light)
    }
  }
  // Scarf streams behind, catches the breeze even at rest.
  for(let j=0;j<2;j++){
    const len = (run?17:12)-j*4
    for(let i=len;i>=0;i--){
      const u=i/len
      const sx=x-4-i
      const sy=y-2+r(sin(phase*(run?2:1)-u*5)*1.6+u*(j*4+1-lift))
      rect(sx,sy,1,4,a)
      rect(sx,sy,1,3,j?h:l)
      pixel(sx,sy,s)
      if(i===len-2) rect(sx,sy,1,3,p)
    }
  }
  if(front&&!dash) blade()
  // Hood, deep eye wells and gilt headband.
  stamp(x-7,y-13,`......bbbb
....bmmmimb
...bmmbbbnbb
..bmmbbbnnnnb
..mbbbnnnkkkn
.bbbnnnkkkkkkn
.bnnnnkkkkkkkn
.nnnnkkkkkkkkn
.bnnnkkkkkkknn
.bnknnkkkkknnb
nnbknnnkkknbbnk
knnbknnnnnbbnk
.kknnnnnnnbnk`)
  if(front) {
    const ex=x+(dir===2?3:dir===3?2:0)
    stamp(ex-5,y-10,`....oyg
...oggyg
..og#c#go
.og#####go
og#######go
o#########o
b#########b
.n#######n
..nn###nn`)
    const sep=dir===2?3:5
    if(dead){
      rect(ex-3,y-3,2,1,green)
      rect(ex-3+sep,y-3,2,1,green)
    }else{
      rect(ex-3,y-4,sep+2,1,deep)
      rect(ex-3,y-4,2,2,cyan)
      rect(ex-3+sep,y-4,2,2,cyan)
      pixel(ex-2,y-4,foam)
      pixel(ex-3+sep,y-4,foam)
    }
  } else {
    stamp(x-4,y-8,`mmbbbnnnb
bbbbbnnnk
nbbnnnnnk
knnnnnnnb
kknnnnnbm
.nkkknbm`)
    if(dir===1) stamp(x+3,y-10,`og
.og
..og
..bog
..b#o
..b##
..bfc
..bcc`)
  }
  if(coat===3){
    stamp(x-7,y-14,`y
gyy
.ogy
.rog
..o`)
    stamp(x+7,y-14,`y
gyy
.ogy
.rog
..o`,true)
  }
  stamp(x-7,y-2,`sslhhaaaahhlls
.lslllhhllssh
.hllssslshhhg
..ahhhhlhlgyo
....aaha..og`)
}
const actors = {lio,baker,sailor,maw,heron,siren,skiff,warden,keeper,crab,wisp,hound:p=>quadruped(p,false),fox:p=>quadruped(p,true),smith}
const bigSprite=kind=>kind==='maw'||kind==='warden'||kind==='skiff'||kind==='heron'||kind==='siren'
function bake(kind, pose,recycled){
  size=bigSprite(kind)?128:64
  const pivot=size===128?83:38
  origin=pivot*size+(size>>1)
  const pool=size===128?large:small
  if(!pool.scratch){
    pool.scratch=new ImageData(size,size)
    pool.pixels=new Uint32Array(pool.scratch.data.buffer)
    pool.source=new Uint32Array(size*size)
  }
  const {scratch,pixels,source}=pool
  data=source
  data.fill(0)
  palette={...common}
  actors[kind](pose)
  const sprite=recycled||document.createElement('canvas')
  if(!recycled) {
    sprite.width=size*2
    sprite.height=size
  }
  const ctx=sprite.getContext('2d')
  for(let i=0;i<pixels.length;i++) {
    pixels[i]=data[i]||((data[i-1]||data[i+1]||data[i-size]||data[i+size])?ink:0)
  }
  ctx.putImageData(scratch,0,0)
  for(let i=0;i<pixels.length;i++) if(pixels[i]) pixels[i]=white
  ctx.putImageData(scratch,size,0)
  return {sprite,size,pivot}
}
export function drawActor(ctx,kind,x,y,t=0,opts={}) {
  if(!actors[kind]) return
  const {face=0,move=0,attack=0,dash=0,hurt=0,player=0,dead=false,elite=false,gear,fishing=false} = opts
  const heading = ((r(face*4/PI)+2)%8+8)%8
  const flip=heading>4, dir=kind==='skiff'?2:flip?8-heading:heading
  const moving=move>.05
  const villager=kind==='lio'||kind==='baker'||kind==='sailor'
  const step=villager ? (floor(t*(moving?12:8))&(moving?7:31))
    : (floor(t*(kind==='skiff'?4:kind==='siren'?8:moving?18:6))&7)
  const swing=attack>0?Math.max(1,Math.min(11,r(12*attack))):0
  const {capacity,frames}=bigSprite(kind)?large:small
  const kit=kind==='keeper'&&gear ? (gear.arms|0)+4*(gear.coat|0)+16*(gear.glass|0)+64*(gear.rune|0)+256*fabric(gear,player)+(gear.practice?4096:0) : 0
  const key=[kind,dir,step,+moving,swing,+!!dash,kind==='keeper'?player:0,+!!dead,+!!elite,kit,+!!fishing].join('/')
  let frame=frames.get(key)
  if(!frame){
    let recycled
    if(frames.size>=capacity) {
      const oldest=frames.keys().next().value
      recycled=frames.get(oldest).sprite
      frames.delete(oldest)
    }
    frame=bake(kind,{dir,moving,phase:step*PI/4,swing:swing/12,dash:!!dash,player,dead,elite,gear,fishing},recycled)
  }else frames.delete(key)
  frames.set(key,frame)
  const {sprite,size:s,pivot}=frame
  ctx.save()
  ctx.translate(r(x),r(y))
  if(flip) ctx.scale(-1,1)
  if(elite) { ctx.scale(1.25,1.25); ctx.imageSmoothingEnabled=false }
  if(opts.outline){
    if(!frame.rim){
      const rim=frame.rim=document.createElement('canvas')
      rim.width=rim.height=s
      const g=rim.getContext('2d')
      for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]])g.drawImage(sprite,s,0,s,s,dx,dy,s,s)
      g.globalCompositeOperation='source-in'
      g.fillStyle=opts.outline
      g.fillRect(0,0,s,s)
    }
    ctx.drawImage(frame.rim,-s/2,-pivot)
  }
  ctx.drawImage(sprite,0,0,s,s,-s/2,-pivot,s,s)
  if(hurt>0){
    ctx.globalAlpha*=Math.min(1,hurt)
    ctx.drawImage(sprite,s,0,s,s,-s/2,-pivot,s,s)
  }
  ctx.restore()
}

const carapace = colors('5c1f36 a12f37 e44f30 ff8635 ffd36a')
function crown(x,y) {
  stamp(x-5,y-6,`.....w
w....y....w
yg..gyg..gy
.ogyygyygo
.gggocoggg
.gyoofyoog
..ogggooo`)
}
function crab({dir,phase,moving,swing,dead,elite}){
  Object.assign(palette,cloth(carapace))
  const thrust=sin(swing*PI)
  const X=r(sin(dir*PI/4)*4*thrust)
  const Y=dead?-4:-8+r((dir-2)*thrust+(moving?abs(sin(phase)):cos(phase)*.6))
  for(let j=-1;j<2;j+=2) {
    for(let n=0;n<3;n++){
      const step=moving ? sin(phase+PI*n)*j:0
      const x=j*(13-n*2)+r(step*2)
      const y=-2+n-r(Math.max(0,step)*3)
      line(X+j*5,Y,x-j*2,y-4,ink,4)
      line(X+j*5,Y-1,x-j*2,y-4,blue,2)
      line(x-j*2,y-4,x,y,black,2)
      line(x-j*2,y-4,x-j,y-2,carapace[2],1)
      pixel(x-j*2,y-5,carapace[4])
    }
  }
  function claw(j){
    const opening = swing && swing<.45?2:0
    const x=X+j*(11+r(cos(phase)+opening-thrust*2))+r(sin(dir*PI/4)*thrust*6)
    const y=Y-2+r(j*sin(phase)-opening+(dir-2)*2.2*thrust+(dir-2)*1.5)
    line(X+j*5,Y,x,y,black,5)
    line(X+j*5,Y-1,x,y,carapace[1],3)
    stamp(x+4*j,y-5,`...p...p
..ps..ps
.spl..sl
.psh..lh
sslhhslh
sllsllha
lllhhha#
hlhaaa#
.aahh#`,j===1)
  }
  if(dir<2) {claw(-1);claw(1)}
  stamp(X-9,Y-9,`....i....m....i
....m..bimi...m
.i..bmimmmmb.mb..i
.mmbmmmbbbmbmmbbmb
..bmmbbnnbbbnbmmb
.mmmnbmbbnnbbbbmbb
.mbnnnnkkknnnnnbbn
bbnnkkkkkkkkkkknnbb
.bnkkknnbbnnkkknnb
..nknbbbmmbbnknnk
...kkrrogoorrkkk
....kkroooorkkk
......kkkkkkk`)
  if(dir>=2) {
    claw(-1);claw(1)
    stamp(X-6+(dir===2?1:0),Y-4,`ggg#######ggg
.yygg###ggyy
.wwyy###yyww
..rrr###rrr
....i.i.i`)
  }
  if(dir===1) stamp(X+5,Y-4,`#####
##gyg
#ywy
.rrr`)
  if(elite) crown(X,Y-8)
}

const bloom=colors('45215b 82377c c34990 ff72b1 ffc6de')
function wisp({dir,phase,swing,dead,elite}){
  Object.assign(palette,cloth(bloom))
  const pulse=sin(swing*PI)
  const y=dead?-6:r(-20+sin(phase)*2-(elite?1:5)*pulse)
  for(let j=-2;j<=2;j++) {
    const len = 14+r(cos(phase+j)*2-j*j*1.05+pulse*4)
    for(let i=0;i<len;i++) {
      const a=i/len
      const x=j*3+r(sin(phase-a*6+j/2)*(1+2*a)+j*a*2*pulse)
      const c=j%2===0?bloom: [deep,green,cyan,foam,white]
      pixel(x,y+3+i,c[i===len-1?4:i>len-4?3:1])
      if(i<len-2) pixel(x+1,y+3+i,c[0])
    }
  }
  stamp(-9,y-9,`.........p
......pppsps
.....psssslsp
....psslllhhsl
...psslllhhhlsp
..psslhsllhhlssl
..sslhslhhahhlsl
.sslhlshaahahllsl
.pshlshaaaahhslhsp
.slhlhaakkkaahlhll
slhlhaaakkkaaahlhsl
lhlhaaakkkkkaaahlhl
hshallakkkkkallahlh
pshppshahahahhppssp
.s..slpslhlpsll..s
.......spsps`)
  if(elite) crown(0,y-8)
  const eye=r(sin(dir*PI/4)*3)
  oval(eye,y+2,4,3,ink)
  oval(eye,y+1,3,2,deep)
  oval(eye,y+1,2,2,pulse>.6?gold:cyan)
  rect(eye,y,1,3,white)
  for(let j=-1;j<=1;j+=2) {
    const x=j*r(10+2*pulse)
    pixel(x,y+r(sin(phase)*2),foam)
    rect(x+j,y-7+r(cos(phase)*2),2,2,bloom[3])
    pixel(x+j*3,y+5+r(cos(phase)*2),cyan)
  }
}

const silver=colors('16304a 21596c 398d92 61bbaa 99e8d1')
const ginger=colors('6c2533 b64227 e87335 ffaf48 ffdda2')
function quadruped(pose,fox) {
  const {dir,phase,moving,swing,dead}=pose
  const dye=fox?ginger:silver
  Object.assign(palette,cloth(dye))
  const gait=moving?sin(phase):0, side=sin(dir*PI/4)
  const leap=sin(swing*PI)
  const y=dead?-3:r((fox?-6:-10)-abs(gait)*1.5-leap*3+sin(phase)*.75)
  const x=r(side*leap*4)
  const w=fox?4:7
  function tail(){
    const xx=x-r(side*w)
    const yy=y-r((dir-2)*2)
    for(let i=0;i<=10;i++){
      const f=i/10
      const a=xx-i
      const b=yy-r(f*(6+sin(phase)*2.5)+sin(f*PI)*-2)
      const radius = r(1+2*sin(f*PI)-f)
      oval(a,b,radius,radius,fox?(i>6?white:dye[2]):dye[1])
      pixel(a,b-radius,fox?(i>5?white:dye[3]):dye[3])
      pixel(a,b+radius,fox?(i>6?dye[4]:dye[1]):dye[0])
    }
    if(!fox) stamp(xx-12,yy-11-r(sin(phase)*2),`..p
s.sl
phsl
.slh.s
..lhh
...h`)
  }
  function head(){
    const X=x+r(side*(w+1+leap*3))
    const Y=y-2+r((dir-2)*(fox?1:2)+leap*2)
    if(fox){
      stamp(X-6,Y-9,`s.........s
sl.......ls
spl.....lps
lpysssslwpl
hosspssslol
.lspsssssl
.sllspssll
pllllslllpw
.wwpplppww
...wwwww`)
      if(dir>=2) stamp(X-3+(dir===2?2:dir===3?1:0),Y-3,`#.lsl.#
#.pwp.#
wwwwwww
..w#w`)
    } else {
      stamp(X-8,Y-11,`p..............p
sl............ls
lsl...ppps...lsl
hpsl.pssssl.lsph
.hlspsllllssslh
.ahslhhshhhhhhha
.aahllhhlhhlhhaa
.hhhaahllhhaaahl
.ahlhhallhahhha
.ahlllhaahlllha
..pislhhhlhlip
...aipllhhlipa
....aalhhlaa
.....aahhaa`)
      if(dir>=2) {
        const ex=X-6+(dir===2?3:dir===3?2:0)
        stamp(ex,Y-5,`.l########l
.oog####goo
..yyg##gyy
.b###ll###b
.iamhpphmaw
..wbbkkbbw
...i####i`)
        stamp(ex+1,Y+1+r(leap*2),`.w#r##r#w
..i#oo#i
...ihhi`)
      }
      if(dir===1) stamp(X+3,Y-5,`..ah#
.a##go
.h#yyg
..lha#
..hhi`)
      if(pose.elite) crown(X,Y-8)
    }
  }
  if(dir>=2) tail()
  if(dir<2) head()
  for(let j=-1;j<=1;j+=2)for(let n=-1;n<=1;n+=2){
    const bx=x+r(n*side*(w-1)+j*(1+(1-side)*3))
    const by=y+n*r((dir-2)*1.5)
    const fx=bx+r(gait*(n*3+j*2)+n*leap*4)
    const fy=dead?0:r(-1+n*(dir-2)*.8-Math.max(0,gait*n*j)*(fox?2:3)-leap*2)
    line(bx,by,fx-1,fy-1,dye[0],fox?2:3)
    rect(fx-1,fy-1,3,2,black)
    rect(fx,fy,2,1,fox?dye[4]:mist)
  }
  const width = r(w*side)+(fox?2:4)
  oval(x,y,width,fox?3:5,dye[0])
  oval(x,y-1,width,fox?2:4,dye[1])
  oval(x-1,y-2,width-1,fox?2:3,dye[2])
  if(!fox) {
    stamp(x-9,y-12,`........p
....s...sl..p
.s..sl..sll.sl.s
..slslh.lhhlhhll
..llhlhshahhahhp
...hlaalhaalhpsl
...ahhhhlpslllha
....gplssllhahaa
.....hllhahaahhl
......ahhalhlhs
.......hhahls
........ahh
.........s`)
  }
  if(dir>=2) head()
  if(dir<2) tail()
}

function smith({dir,phase}){
  Object.assign(palette,cloth(ginger))
  const bob=r(sin(phase)*.7)
  stamp(-8,-11,`.nbbbmmkknnbmnk
..bnnbbkkbnnbb
..bnbnnkknnbnb
..kbbnnkknbbbk
..kbbbnkknbbbk
..roorrkkrroor
...orrk..krro
..kbbbk..kbbbk
..knnnk..knnnk
.kbnbbk..kbbnbk
.kmmmbk..kbmmmk
.kkkkkk..kkkkkk`)
  stamp(-10,-21+bob,`.....mnngggnnmm
...mbimllhhllmmmbm
..bmmbogkkkkkgbbmmb
..wmmrogyyyygooimmmb
..mmboonbmbbnorobmb
..bbrombbmbbnnoorrr
..ssrombbmbbnnorlls
..slrombbmbbnnorhls
..lhrogyggggygorrlh
..loorrrogyoorrrrro
..gyyygooooooologyg
..oroorroooooolorro
..rrrkorllooolorrrr
...oo.oloolooooroo
......ogroooorg
.......rrroorr`)
  // Mara ties her hair back with a copper band.
  stamp(-7,-34+bob,`..........imi
........iwwmmmb
.....miwwimmbbb
...miwwiimmbbygb
..mwiimibbbbmmm
.mwiimimmbbmbbmb
.iwimmibbbmmbbbm
.mimmibpssmlbbmb
.mimbpsssslhbbbm
.mmbppssllh#lbbn
.mm#oolhol##lmbb
.bl##plh####lso
.olwwpllh##lllo
.c.lssplllllhc
....lsahlhlh
.....lssllh
......llhh`)
  stamp(6,-22+bob,`.mi
.mimb
.imbb
.bbmb
mimb
mbbb
.ggo
.ibb
.mb
.b`)
  const x=-9-r(sin(phase))
  line(x,-6,x-3,-17,ink,4)
  line(x,-6,x-3,-17,bronze,2)
  stamp(x-7,-21,`.immmimmb
immmbmmmn
immmbmmmn
mbbbnbbbn
bnnnknnnn
.kkk.kkk`)
  stamp(x-2,-12+bob,`rooog
rlslo
rhlho
.orr`)
}

const coral=colors('5c213c 97384d d94c55 fa7969 ffc087')
function warden({dir,moving,phase,swing,dead}){
  Object.assign(palette,cloth(coral))
  const step=moving ? sin(phase) : 0, side=sin(dir*PI/4)
  const smash = sin(PI*swing)
  const X=r(side*smash*5)
  const Y=dead?-18:r(-35+2*abs(step)+smash*5+sin(phase)*.8)
  function boot(j){
    const x=j*(8+r(side*step*5))
    const y=dead?0:r((dir-2)*j*step-Math.max(0,j*step*4))
    line(X+j*7,Y+9,x,y-6,ink,11)
    line(X+j*7,Y+9,x,y-6,navy,9)
    line(X+j*7,Y+9,x,y-6,blue,5)
    stamp(x+j*6,y-16,`..mmmbbbbnn
.mimbnnnnkb
bmmbbnkykkk
bmbbnnogorn
ogyygggoork
roooorrkknk
.kkkooonnkk
.gbnobbbnbk
.bbnnooonkk
.mbnnbbbnnk
.bnnnnnnnnk
bbmmmbbnnnk
mmmbbbnnnnk
gggyyggggok
ooogooooork
kkkrrkkkkk`,j===1)
  }
  boot(-1);boot(1)
  // Ragged funeral shroud, sodden tassels.
  for(let i=-12;i<=12;i++) {
    const h = 18+r(5*sin(i*.7)+2*sin(i*2.5)+cos(phase-i/4))
    const x = X+i
    line(x,Y+3,x-3,Y+h, i%5===0?green:i%3===0?navy:deep,2)
    if(i%4===0) pixel(x-3,Y+h,cyan)
  }
  oval(X,Y,15,14,black)
  stamp(X-14,Y-4,`....mmbbbbbmmimmmmbbnnbb
...mmbbbbbmmmmbbbnbnnnnbn
..mbmbbnnnnbbbbbnnnbbbbnnb
.bmmmbbbnnnggoognnnnbbnbbnb
.mbbnnnkkogyygyygokknnnbbnb
.bbnkkkrogyk###kygorkkkknnb
.nkkoogogk##dtd##kgogoookkn
.oooggoyk#dtcfctd#kyogggook
.gggooogk#dtffftd#kgooogggo
.ooorrrogk#dtctd#kgorrrroo
.rkkknnrogk#####kgornnnkkk
..bbbnbnrogygggygornnnbbb
..nbbnknknoogggooknkknnnb
...gognnkkkroorkkkknnogg
...rooggggggggggggggggoo
....krrrooorrrooooorrkk
....gknbbnnnngnnnnbnngo
....bnnkknnnggnnnknnnbk
....nnnnbbogogobbnnbbnk
...knnnnboogkggoonbnnbnk
...nbbbogookkkgoogoggooo
...googookk...kkkorrrooo
...ooor`)
  // Coiled diving hose and riveted bell.
  line(X-11,Y-3,X-13,Y-17,rust,5)
  line(X-13,Y-17,X-4,Y-19,bronze,4)
  for(let i=0;i<4;i++) line(X-14,Y-5-i*3,X-11,Y-5-i*3,gold,2)
  const hx=X+r(2*side), hy=Y-14+r(smash*2)
  stamp(hx-11,hy-12,`.........oggyo
.......oggyyyggo
.....gynyygoggygoo
....gymggoggoggoogo
...gyyygggygoggooooo
..gyyggogyygggrooogoo
..ygggogggooorrroooor
.ogygogoogggggggooooor
.ogygooogggoooooogooor
ogygygoggoooooooogogggo
gooyogoggoooooooogoyygo
grogyoogggooooooggrooogr
groggroogggggggggorrrogr
gooygrooogggggggoorrooor
ogggrooooooooooorrrrooo
.oooogoooooooooorrrrro
.roggoooooooorrrrrooro
..rogyggoooooorroooor
...rooogggggygggooor
....rroooooooooorrr
....ggrrrrrrrrrrroo
...oggyyyyggggggoooo
...rooggggggggggooor
....rroooooooooorrr`)
  const ex=hx+r(side*4)
  if(dir>1) {
    stamp(ex-8,hy-7,`.....ooyyyoo
...ogyymmmmygo
..gygkkk##kkkgo
.ogok########kgo
.gok#dddddddd#ko
ogg#dddttttddd#go
gyk#ttccccccct#og
ggk#fccfffffcf#gg
oyk#ccffffffcc#go
ogk#ttccccccct#go
.og#ddttttttdd#o
.ook#dddddddd#ko
..ogk########kg
...roggkoookgo
.....rogggor`)
    for(let i=-4;i<=4;i+=4) {
      line(ex+i,hy-4,ex+i,hy+4,black,2)
      pixel(ex+i,hy-4,mist)
      pixel(ex+i,hy+3,green)
    }
  } else {
    stamp(ex-6,hy-6,`...bbmmmmmbb
..bmnnkkknnmb
.bmnkbbbknnnb
.bnkmmmbbbknb
.bnkggooggknb
.bnkmmmbbbknb
.bnkggooggknb
.bnkmmmbbbknb
.bnkbbbbbnknb
..bnknnkkknb
...bbmmmmmb`)
  }
  function shoulder(j){
    const x=X+15*j
    const y=Y-5+r(j*cos(phase))
    if(j<0){
      stamp(x-12,y-23,`........p
...p....ls
...s...psl
...sl..hs...p
...sl..hl..ps
..p.ls.sl..sl...p
..sl.hlsl.ls....l
..lsl.hsl.hl...sl
...hllhsllh....l
....ahhlllh..lls
s..p..ahlhl.lhs
ll.sl..hsllhlh
.lhlh..hslhha
..hlshhlhhha
...hlshllha
....ahhlhha
.....hhlah
......alh`)
    } else stamp(x-5,y-14,`......s...p
....s.hl..s
....l.hl.sl
....hlhlhlh
.....hllhha.p
......hhahhls
....s..ahahh
....lhlahla`)
    stamp(x+j*9,y-8,`.....mbbmmmmbb
...gogggyygggggo
..gybbmmmbbbbbbgo
.gymibmbbbmbbnnbgo
.gmmibbbbbnnnnnbbo
ommbbbbbbnknnnbnnn
gnbnmmbbkkoknbbbnn
ybnmbbnkkooobbbnn
gmbbbnngoggogbnnb
gmbbnnnnooogonnb
obnnngnnnroornn
gnbbnnnnnnnnkn
oggyggggoogoo
.ooggggggooo
..rrooooor`,j===1)
    if(j<0) stamp(x-7,y-10,`..i
.immb..ii
.ikmb.imbb
.bbbnbiknb
..bbi.bbbn
..immb..n
..bknb
...bb`)
  }
  if(dir<2) {
    for(let j=-1;j<=1;j+=2) {
      stamp(X+j*5-4,Y-3,`..oggygo
.gyyggogo
.gymmbbbo
.gmbbbnno
.oggggggo
.ommmbbbo
.ommbbnno
.ombbnnno
.obnnnnko
.obnnnnko
.oggggggo
.oobbnnoo
..oooooo`)
    }
  }
  // Left bracer and claws
  const by=Y+7+r(sin(phase)*2)
  line(X-15,Y-4,X-16,by,ink,12)
  stamp(X-22,by-5,`..bmbbnnnnn
.bmimbbnnnnb
.bmbbnnnknnb
.ggyyyggggoo
.ooggggggoor
brrooooorrrr
.bmmmbbnnbn
.bmbnnbnnbk
nbnnnbnnnbk
ggyygggggoo
ooggggggoor
.orrrrooor
.mbmbmbnbk
.nbnbnbnbk
.ikiikiink
.k.i.ki.k`)
  shoulder(-1)
  // Heavy anchor with a curved crown, stock and barbed palms.
  const theta = swing ? (dir-2)*PI/4+(swing-.5)*4.3 : .97+sin(phase)*.05
  const dx=cos(theta),dy=sin(theta)
  const ax = r(X+17+smash*(dx*12-10))
  const ay = r(Y+10+smash*(dy*9+2))
  const u=(d,q)=>ax+d*dx-q*dy, v=(d,q)=>ay+d*dy+q*dx
  const seg=(d,q,e,p,c,w=1)=>line(u(d,q),v(d,q),u(e,p),v(e,p),c,w)
  function anchor(){
    seg(-7,0,27,0,ink,7)
    seg(-7,0,27,0,blue,5)
    seg(-7,-1,25,-1,mist,2)
    seg(-6,1,24,1,navy)
    for(let i=1;i<4;i++) seg(i*4,-2,i*4+1,2,i===1?lemon:gold,2)
    seg(6,-8,6,8,ink,5)
    seg(6,-8,6,8,bronze,3)
    seg(5,-8,5,8,gold)
    oval(u(-8,0),v(-8,0),3,3,gold)
    oval(u(-8,0),v(-8,0),2,2,ink)
    for(const j of [-1,1]){
      seg(27,0,24,8*j,ink,7)
      seg(24,8*j,19,13*j,ink,7)
      seg(19,13*j,16,14*j,ink,5)
      seg(27,0,24,8*j,blue,5)
      seg(24,8*j,18,13*j,blue,5)
      seg(28,0,25,8*j,mist,2)
      seg(25,8*j,17,15*j,ice,2)
      for(let k=0;k<8;k++)seg(15+k,(15-k)*j,16+k,14*j,k<2?ice:mist)
      seg(15,15*j,21,9*j,white)
    }
    oval(u(26,0),v(26,0),4,4,bronze)
    oval(u(26,0),v(26,0),3,3,gold)
    oval(u(26,0),v(26,0),2,2,deep)
    rect(u(26,0)-1,v(26,0)-1,2,2,cyan)
    stamp(ax-5,ay-4,`.bbmmmbbbn
.mmbmmnbbn
.ogoyggggo
bmkbnnbnbb
mbnbnbnbnb
mbnbnbnbnb
bnknknknkn
.nknknknnk
..kkkkkkk`)
  }
  line(X+15,Y-4,ax,ay,ink,12)
  line(X+15,Y-4,ax,ay,blue,9)
  line(X+15,Y-4,ax,ay,navy,6)
  line(X+12,Y-5,ax-3,ay-2,gold,2)
  if(dy<0) anchor()
  shoulder(1)
  if(dy>=0) anchor()
}

const sailcloth=colors('5c2034 9f2f35 da4135 f8643f ffa04d')
function skiff({phase}){
  Object.assign(palette,cloth(sailcloth))
  const bob=r(sin(phase)*.8)
  const shift = r(cos(phase))
  const plank=colors('372039 5b3543 94503b c87842 fbbe69')
  origin+=bob*size
  // Hull cross sections rise toward the prow.
  for(let i=-40;i<=41;i++){
    const u=(i+40)/81
    const arc=sin(u*PI)
    const y=r(-17+arc*8-u*3)
    const w=1+r(12*arc)
    const h=r(4+arc*7)
    rect(i,y-w,1,w+h,plank[0])
    rect(i,y-w,1,w,plank[(i+40)%6===0?1:2])
    if(w>1) rect(i,y-w,1,1,plank[4])
    for(let j=0;j<3;j++){
      const row=y+r(j*h/3)
      rect(i,row,1,2,plank[3-j])
      pixel(i,row+2,plank[1])
      if((i+j*5)%14===0){
        rect(i,row,1,2,plank[0])
        pixel(i-2,row,plank[4-j])
      }
    }
    pixel(i,y-1,plank[4])
    pixel(i,y+h-2,navy)
    pixel(i,y+h-1,blue)
  }
  for(let j=-3;j<=3;j++) {
    const x=j*10
    const y=-10-r(j*j*.47+j*.4)
    rect(x-1,y-2,3,9,plank[0])
    rect(x,y-2,2,8,plank[1])
    rect(x,y-2,1,7,plank[3])
    rect(x-1,y-3,3,2,plank[4])
    rect(x-1,y-1,3,1,bronze)
  }
  // Swept stern post, figurehead and gilt scrollwork.
  stamp(-44,-27,`gg
oyg
.oyg
.rog
.oro
..ogy
..roy
..rog
...ogg
...oygggo
....roooggg
....rrooogggg
.....rrooogg
......rrroo`)
  stamp(34,-31,`.....g
...g.ogo
...ygoogo
....gggyyyg
....goookyggo
...ooogggooog
...gogyooogy
...ggogr..r
..gygoo
..ygoor
..ggoo
.gygoo
gygoor
ygooor
ggoro
goro
ooor
oor`)
  // Rigging and mast.
  line(-4,-64,34,-19,plank[0])
  line(-4,-62,-35,-18,plank[0])
  line(-4,-51,-29,-16,lemon)
  rect(-6,-67,4,53,plank[0])
  rect(-5,-67,2,52,plank[3])
  rect(-5,-66,1,45,plank[4])
  // Curved main, scarlet panels pulled over three stays.
  for(let i=0;i<=37;i++){
    const u=i/37
    const left=-8-r(17*u+sin(PI*u)*(7+shift))
    const right=-1+r(19*u+sin(PI*u)*(11+shift))
    const y=-59+i
    for(let x=left;x<=right;x++) {
      const f=(x-left)/(right-left)
      const yy=y+r(u*u*sin(f*PI)*4)
      let color=f<.1?3:f<.25?2:f<.38?1:f<.44?2:f<.7?3:f<.93?2:1
      if(i===1||i===35) color=4
      if(i===0||i===37||x===right)color=0
      rect(x,yy,1,2,sailcloth[color])
      if(x===left)pixel(x,yy,lemon)
      if(i===10||i===21||i===33)pixel(x,yy,sailcloth[1])
      if((x===right-2||x===left+2)&&i<35)pixel(x,yy,sailcloth[4])
    }
  }
  // Beacon insignia.
  stamp(-8,-48,`.......y
......ywy
......www
.....wwwww
..w.wwwwwww.w
....w.w.w.w
ww..w.w.w.w..ww
....wwwwwww
.....ywwwy
.....ywwwy
.....wwwww
....ywwwwwy
....wwwwwww
...yyyyyyyyy
..wwwwwwwwwww
ww...........ww`)
  line(-11,-59,0,-60,rust,2)
  line(-11,-60,0,-61,plank[4])
  stamp(-6,-69,`.ygy
ygygg
.ogo`)
  for(let i=1;i<=22;i++){
    const y=-67+r(sin(phase-i*.28)*1.5)
    const h=6-r(i*.2)
    rect(-5-i,y,1,h,sailcloth[2])
    pixel(-5-i,y,sailcloth[4])
    if(h>2)pixel(-5-i,y+h-1,sailcloth[1])
    if(i===4||i===7)rect(-5-i,y,1,h,lemon)
  }
  for(const j of [-1,1]){
    const x=j*30, y=j===1?-29:-27
    rect(x-1,y-3,3,14,rust)
    rect(x,y-3,1,13,gold)
    stamp(x-3,y-4,`...y
..gog
.ggggg
gooooog
.oyyyo
.ywwwy
.ywwwy
.ywwwy
.oywyo
.ogogo
..ogo`)
  }
  // Lace of white foam along the waterline.
  for(let i=-32;i<=32;i++) {
    const y=2-r((i+3)**2*.009)
    const wave=sin(i*.4-phase)
    if(wave>.2) pixel(i,y,wave>.85?foam:cyan)
    if(wave<-.25) pixel(i,y+2,green)
  }
}

// A shorebird assembled like a mobile: the humerus lifts first, then the
// wrist turns and the long flight feathers trail the stroke by one frame.
const rime=colors('183275 175eb3 1996ff 69e2ff f8fffb')
function heron({dir,moving,phase,swing,elite}){
  Object.assign(palette,cloth(rime))
  const [abyss,cold,electric,sky,snow]=rime
  const fly=moving||swing>0
  const dive=sin(PI*swing)**4, flare=sin(PI*swing)
  const fd=dir*PI/4, fx=sin(fd),fy=-cos(fd)
  const beat=fly?cos(phase):0
  const X=r(4*dive*fx)
  const Y=fly?r(-19+7*dive+1.7*beat+2*dive*fy):-15+r(.6*cos(phase))
  // Long stilt legs fold behind the pelvis.
  for(const j of [-1,1]){
    const a=X+j*3,b=Y+2
    const kx=r(a-2-fx*(fly?5:0)),ky=fly?b+4:b+5
    const tx=fly?kx-r(4*fx-j):a-1,ty=fly?ky+2-r(fy*2):j+0
    line(a,b,kx,ky,abyss,3)
    line(a-1,b,kx-1,ky,sky)
    line(kx,ky,tx,ty-1,cold,2)
    line(kx,ky,tx,ty-1,electric)
    rect(kx-1,ky-1,2,2,sky)
    line(tx,ty,tx+2,ty,cold)
    pixel(tx+1,ty,sky)
    pixel(tx-1,ty-1,ice)
  }
  // Fine pennants and tail fan.
  for(let j=-2;j<=2;j++){
    const len=15-j*j
    const x=X-r(len*fx+j*fy*1.5),y=Y+r(3-len*fy*.52+2*j)
    line(X-2,Y,x,y,navy,3)
    line(X-2,Y-1,x,y,mist,2)
    line(X-2,Y-1,x+1,y-1,j%2?ice:snow)
  }
  function wing(j){
    if(!fly){
      const bx=X+j*4-r(3*fx),by=Y-4+r(j*sin(phase)*.64)
      stamp(bx+j*7,by,`.....ippii
....ipiwimi
...ipwimimm
..ipwiimmmb
..iwimmmibb
.iwbmimmbb
.imibibnb
.mimbiib
.ibimmb
mb.ibm
b.ibm
..mb
..b`,j===1)
      return
    }
    const lift=(swing?flare:beat)
    const drop=(swing?flare:cos(phase-.85))
    const sx=X+j*4,sy=Y-2
    const ex=X+j*8-r(2*fx),ey=Y-3+r(fx*j*4-4*lift)
    const wx=X+j*15-r((j>0?11:6)*fx),wy=Y-5+r(fx*j*6-8*lift)
    const wingTipX=r(X+j*(29-6*abs(drop))-fx*(j>0?32:5))
    const wingTipY=r(Y-7+fx*j*7-14*drop)
    // Primary and secondary feathers. The notches stay legible even in profile.
    for(let i=0;i<=8;i++) {
      const f=i/8
      const ax=r(sx+(wx-sx)*f),ay=r(sy+(wy-sy)*f)
      const bx=r(X+(wingTipX-X)*f+j*(3+7*sin(f*PI))-fx*(1-f)*9)
      const by=r(Y+(wingTipY-Y)*f+(1-f*f)*9+7*sin(f*PI)-fy*2*(1-f)+(i%2?2:0))
      const mx=r((ax+bx)*.5+2*j),my=r((ay+by)*.5)
      line(ax,ay,mx,my,navy,4)
      line(mx,my,bx,by,blue,2)
      line(ax,ay,mx,my,mist,3)
      line(mx,my,bx,by,i%3===0?sky:ice,1)
      line(ax,ay,mx,my-1,i%2?ice:snow,2)
      if(i>3)line(mx,my-1,bx,by-1,snow)
    }
    for(const [x,y,u,v] of [[sx,sy,ex,ey],[ex,ey,wx,wy]]){
      line(x,y,u,v,blue,4)
      line(x,y-1,u,v-1,ice,3)
      line(x,y-1,u,v-1,snow)
    }
    line(wx,wy,wingTipX,wingTipY,blue,3)
    line(wx,wy,wingTipX,wingTipY,ice,2)
    line(wx,wy-1,wingTipX,wingTipY-1,snow)
    oval(wx,wy-1,2,2,ice)
    rect(wx-1,wy-2,2,2,snow)
    pixel(wx,wy+1,electric)
  }
  wing(-1)
  if(dir!==2)wing(1)
  const nx=X+r(5*fx),ny=Y-2
  const hx=X+r(fx*((fly?10:5)+5*dive)),hy=Y+r((fly?-8:-13)+dive*9+fy*(2+dive*3))
  function neck() {
    // Serpentine neck doubles back at rest, unfolds to spear its prey.
    const elbowX=nx-r(fly?0:4),elbowY=r((ny+hy)*.5)
    for(const [x,y,u,v] of [[nx,ny,elbowX,elbowY],[elbowX,elbowY,hx,hy]]){
      line(x,y,u,v,navy,6)
      line(x,y,u,v,ice,4)
      line(x+1,y,u+1,v,snow)
      line(x-1,y,u-1,v,mist)
    }
    if(!fly) stamp(elbowX-4,elbowY-2,`..ii
.iim
.imm
.im
.m
m`)
  }
  function head() {
    const tx=hx+r((12+dive*2)*fx),ty=hy+r(3+5*fy+dive*6)
    // Black occipital plumes.
    line(hx-2,hy-3,hx-12,hy-4+r(sin(phase)),blue,2)
    line(hx-3,hy-3,hx-13,hy-5+r(sin(phase)),ice)
    line(hx-1,hy-2,hx-9,hy-1,cold)
    line(hx-3,hy-4,hx-7,hy-7,ice)
    stamp(hx-5,hy-5,`...ipppi
..ipppppi
.ipwiiiipi
.ipmmmbbmi
immbn##nmi
.ib####kbi
..imbbbmi
...immm
....im`)
    if(dir===0)stamp(hx-4,hy-2,`wiiiiiim
mibbbimb
..mimb
...im`)
    if(dir!==0){
      line(hx+2*fx,hy+1,tx,ty,bronze,3)
      line(hx+2*fx,hy,tx,ty,gold,2)
      line(hx+2*fx,hy,tx,ty-1,lemon)
      pixel(tx+1,ty+1,gold)
      if(dir===4) {
        for(const j of [-1,1]){
          rect(hx+j*3-1,hy-1,3,3,ink)
          rect(hx+j*3-1,hy-1,2,2,electric)
          pixel(hx+j*3,hy-1,foam)
        }
      } else {
        stamp(hx-4,hy-2,`b######
.##lll#
..#pfsh
...hhl`)
      }
    }
    if(elite)crown(hx,hy-5)
  }
  if(dir<2){neck();head()}
  stamp(X-6,Y-5,`...miiiiim
..iippiippim
.mipwwppwimp
.ipibmimmibi
mimbbnbbnbmm
bmbimnbbimmb
bimnbminbmmi
.biibnibmmb
..mibnbbim
...mimimm
....mbbm
.....bb`)
  if(dir===2)wing(1)
  if(dir>=2){neck();head()}
}



// A tidal oracle carried by eight arms. A shifting mantle frames the face.
// Each arm follows its own arc. The distal curl lags the lift at the root.
const amethyst=colors('2a1745 502261 823889 bd50af ef8ece')
const pearl=colors('675585 9899cc bdeefa fcf7f3')
function siren({dir,phase,swing}){
  Object.assign(palette,cloth(amethyst))
  const [shade,dark,plum,lilac,pink]=amethyst
  const force=sin(swing*PI), surge=force**4
  const side=sin(dir*PI/4), down=-cos(dir*PI/4)
  const X=r(1.3*cos(phase)+3*side*surge),Y=r(-25+1.6*sin(phase)-3*force+3*surge)
  const hx=X+r(2*side),hy=Y-8
  function orb(x,y,big=false){
    oval(x,y,big?3:2,big?3:2,pearl[0])
    oval(x,y,big?2:1,big?2:1,pearl[1])
    oval(x,y-1,big?2:1,big?2:1,pearl[2])
    rect(x-1,y-2,2,2,pearl[3])
    pixel(x+1,y+1,pink)
  }
  function arm(j,k){
    const theta=phase+j*.85+k*1.33
    const sway=sin(theta), bend=cos(theta)
    const startX=X+j*(k===3?1:5),startY=Y+[12,7,3,15][k]
    const shape=[
      // Farthest pair hangs beneath the mantle.
      [9,12, 16,8, 24+sway*2,6+bend*3],
      // Flared hem pools beneath her with the tide.
      [8,12, 16,21+sway*4, 25+bend*3,21+sway*3],
      // Upper arms bear a pair of hovering pearls.
      [19,3, 20+2*sway,-10-7*force, 28+2*bend,-6-9*force+2*sway],
      // Closer pair curls backward on itself.
      [4,22, 5+2*bend,26+bend, 11+sway*3,26+bend*2]
    ][k]
    const [u,v,w,z,endX,endY]=shape
    const strike=k===2?surge:0
    const ex=X+j*(endX-5*strike)+strike*side*12
    const ey=Y+endY+strike*(9+down*9)
    const pts=[]
    for(let i=0;i<=36;i++){
      const f=i/36,g=1-f
      const ax=startX*g**3+3*f*g*g*(X+j*u)+3*f*f*g*(X+j*w)+ex*f**3
      const ay=startY*g**3+3*f*g*g*(Y+v)+3*f*f*g*(Y+z)+ey*f**3
      const a=r((k===0?3:k===2?3.5:4.2)*(1-f*(k===2 ? .9 : .45)))
      pts.push([r(ax),r(ay),a])
    }
    if(k!==2) {
      const radius=k===1?5:3
      for(let i=1;i<=18;i++){
        const f=i/18,a=f*(4.3+bend*.8),b=radius*(1-f*.43)
        pts.push([r(ex+j*b*sin(a)),r(ey+b*cos(a)-radius),r(2*(1-f))])
      }
    }
    for(const [x,y,a] of pts) oval(x,y,a+1,a+1,ink)
    for(const [x,y,a] of pts){
      oval(x,y,a,a,shade)
      if(a>0)oval(x,y-1,a,a-1,k===0?dark:plum)
      if(a>1)oval(x,y-1,a-1,a-2,k===0?plum:lilac)
    }
    for(let i=2;i<pts.length-4;i+=5){
      const [x,y,a]=pts[i]
      if(k===0)pixel(x,y-a,lilac)
      else {
        pixel(x,y-a,pink)
        rect(x-1,y+a-1,2,1,i%8===2?pink:lilac)
      }
    }
    if(k===2) {
      if(force>.5){
        oval(ex,ey-6,5,5,plum)
        oval(ex,ey-6,4,4,pink)
      }
      orb(ex,ey-6,true)
      rect(ex-2,ey,5,1,gold)
      pixel(ex,ey+1,lemon)
    }
  }
  for(const j of [-1,1])arm(j,0)
  for(const j of [-1,1])arm(j,1)
  // Loose strands of the mantle are always in motion.
  for(const j of [-1,1]) {
    for(let i=0;i<24;i++) {
      const xx=hx+j*(8+r(sin(phase+i*.34+j*.4)*2+sin(i*.13)*3))
      const yy=hy+i-2
      rect(xx-2,yy,5,1,shade)
      rect(xx-1,yy,3,1,plum)
      pixel(xx+j,yy,lilac)
      if(i%6===0) pixel(xx,yy,pink)
    }
  }
  for(const j of [-1,1])arm(j,2)
  stamp(X-11,Y-3,`s.....................s
sl...s...........s...ls
plll.sl.........ls.lllp
.splhlsg.......gslhlps
..slhhpyogggggoyphhls
..hslhaggoyyyoggahls
...ashhkgoyyyogkhhsa
...ahhhakgooogkahhha
....ahhakaogokahhha
....ahlhaagcgaahlha
....ahshkgofogkhsha
....ahlkgyfcfygklha
....ahhkgoyfyogkhha
...ahhkgahgyghagkhha
...ahlgkalhgahlkglha
..ahlgohahlglhahoglha
..hlgohlhlagahlhholghh
..hsglhlhakkklahlhlgsh
.hslhhhlakk#kkalhhhlsh
.hlhlahak.....kahalhlh
llhlhaa.........aahlhll`)
  for(const j of [-1,1])arm(j,3)
  // Concentric flutes of a violet scallop.
  stamp(hx-13,hy-11,`..........l..s..l
.......s..sl.ps.ls..s
....s..sl.slpsslls.ls..s
.s..sl.lslsspspsslssl.ls..s
.sl.lslhlslslplslsslhlsl.ls
.lslhllhlhlhlslhlhlhlllhlsl
..lhlhllhhhahhhahhhllhlhhl
..hlhhlhaaahhhahhhahlhhlhh
...ahlhhalhhhhhhhlahalhha
...hhllhlhhhhhhhlhhhllhha
...ahlhhahhhhhhhhahhhlhha
....ahhhlllllllhhlhlhhha
....hahlaahhhhlhhhlahlha
....hlhahhhhhhhhhhhhalha
....lahhhhhhhhhhhhhhhahl
.....hhhhhahhhaahhhhhhh
......hhhhhhhhhhhhhhhh
.......ahhhhaahhhhhaa
........ahhhhhhhhha`)
  if(dir>0){
    // The pearl mask has dark recessed eye sockets and a gilded third eye.
    const mx=hx+r(side*3)
    stamp(mx-8,hy-7,`g......ygy......g
og...ogycygo...go
.ogogywfifywgogo
..gymwfffffwmyg
..gmwwwiwiwwwmg
..giwwiiyiiwwig
..gmmiwiyiwimmg
.go##kmwgwk##og
.gm#cckigikccmg
..gi#f#iyi#f#ig
..ogmiwiyiwimgo
...ogiwiyiwigo
....ogiwmwigo
.....ogiiigo
......ogiog
.......ogo
........y`)
    for(const j of [-1,1]) {
      const ex=mx+j*4
      line(ex+j*2,hy-1,ex-j,hy+2,ink,3)
      rect(ex-1,hy,3,2,cyan)
      pixel(ex,hy,foam)
      pixel(ex,hy+3,green)
    }
    if(surge>.6){
      rect(mx-4,hy+1,3,2,white)
      rect(mx+2,hy+1,3,2,white)
    }
  }else{
    stamp(hx-6,hy-7,`.....gyg
...ogyyyggo
..gphhghhlpg
.ophhahgaahpo
.ghhahhghaahg
.ghahalglahahg
.ghahalgllahhg
.ogahalglahago
..oghhaghhhgo
...oggyyyggo
.....oggo
......g`)
    orb(hx,hy,true)
  }
  for(let j=-1;j<=1;j+=2){
    const e=hx+j*10
    rect(e,hy+1,1,8,gold)
    pixel(e,hy+3,lemon)
    orb(e,hy+8)
  }
  // Constellation of drifting salt pearls.
  for(let i=0;i<9;i++){
    const a=PI*(i/8)+.06*cos(phase)
    const x=hx+r((18+2*surge)*cos(a))
    const y=hy-7-r(10*sin(a)+sin(phase+i*2)*1.1)
    if(i%2===0)orb(x,y,i===4)
    else{
      oval(x,y,1,1,pearl[2])
      pixel(x,y-1,pearl[3])
      pixel(x+1,y+1,lilac)
    }
    if(sin(phase+i*3)>.8){
      pixel(x-1,y-3,white)
      pixel(x-2,y-2,white)
    }
  }
}

// The Hollow Angler. Its lantern trails the charge, then swings forward
// while the mandible is recovering. The lids flare before the jaws lock.
const pelagic=colors('16355a 135372 118b98 25e4cc a4fff4')
const throat=colors('410f25 852035 c63236 ff5344 ff8a67')
function maw({dir,moving,phase,swing}){
  Object.assign(palette,cloth(pelagic))
  const [abyss,trench,tide,aqua,glint]=pelagic
  const [wine,blood,scarlet,red,coral]=throat
  const side=sin(dir*PI/4),front=-cos(dir*PI/4)
  const gape=swing>0&&swing<.5 ? sin(swing*PI*1.35) : 0
  const lock=swing>=.5 ? Math.max(0,1-(swing-.5)*3) : 0
  const heave=moving?sin(phase):0
  const X=r(side*5*lock+heave*1.5)
  const Y=r(-21+sin(phase)*1.1+(moving?abs(heave)*2-1:0)-2*gape+lock*3*front)
  const hx=X+r(side*(dir===1?17:dir===2?12:9)),hy=Y+r(front*2)
  // Bone hooks over overlapping plates on the flippers.
  function paw(j){
    const x=X+j*25+r(3*j*heave),y=-2-r(Math.max(0,j*heave)*5)
    line(X+j*17,Y,x,y-7,ink,13)
    line(X+j*17,Y,x,y-7,trench,10)
    stamp(X+j*23,Y-3,`...immmm
..imiiimb
..iimmbbn
..mbbbbhna
.mbnnahhnan
.nbnahshhaa
.nbnaahahah
..hhlshhahn
..lahhhahn
...ahhahn
.....ahn`,j===1)
    stamp(x+j*8,y-19,`......miiii
....mmiipimmb
...imbmmmbnnmb
..mbmbbnnnnhnb
.mimbbnnaasnhb
.imbnaaahspahb
.mbnammbahnabb
.bnammiimbanb
.nmmibmbmmbab
..bbmmmbbnnhb
.mmbbbbbnnnbb
ibmmnnnnnaab
mmibbaaslaap
mbbbnasppaa
bnnaaabhahaa
.ainbiinbink
.miniwbbipb
.i..ib..ib
....i...i`,j===1)
    for(let k=-1;k<=1;k++){
      const xx=x+k*4
      line(xx,y-3,xx+k,y+1,blue,3)
      line(xx,y-3,xx+k,y+1,ice,2)
      line(xx,y-2,xx+k+1,y+2,white)
    }
  }
  // Fanned gills. Each webbed lobe is tethered to a luminous spine.
  function fin(j){
    const x=X+j*16,y=Y-2
    const ripple=sin(phase+j)
    for(let i=4;i>=0;i--){
      const bend=sin(i*.55+phase)*2
      const reach=8+r(10*sin(i*.55)+gape*3)
      const u=x+j*reach,v=y-19+i*6+r(bend-gape*5)
      const c=x+j*(reach-6),d=y-10+i*4+r(ripple*2-gape*2)
      for(let k=0;k<6;k++){
        line(x,y+i,c+j*2,d-k+4,k<3?trench:tide,3)
        line(c,d-k+4,u-j*k,v+2, k<2?trench:tide,2)
      }
      line(x,y+i,c,d-2,abyss,3)
      line(c,d-2,u,v,abyss,3)
      line(x,y+i,c,d-2,aqua,2)
      line(c,d-2,u,v,aqua,2)
      line(c,d-3,u,v-1,glint)
      line(u,v,u+j*3,v-2,glint)
      pixel(c,d+2,glint)
    }
  }
  function shell(x,y){
    oval(x,y,25,18,ink)
    oval(x,y-1,24,17,navy)
    oval(x,y-6,22,12,blue)
    const plate=`.....immmmi
...mbiimibbbm
..mbmbbbbbnbbm
.mbbbnbnnnaabm
mbbnahhhhlannbm
bnaaaahlhaaannb
nnnahhhlhhhaann
.nnaahlsslhaan
..nnaaahhhaan
....nnnaaann
......nnn`
    for(let row=0;row<3;row++){
      const cols=row===1?4:3
      for(let i=0;i<cols;i++) {
        const a=i-(cols-1)*.5
        stamp(x+r(a*11)-7,y-15+row*7+r(a*a*2),plate)
      }
    }
    for(let j=-1;j<=1;j+=2){
      stamp(x+j*19,y+8,`nnaaa
.nbbaaaaa
.nbbnlaaahhh
..bbnllsaahhlhaah
...bnaahhsshahllsaah
....bnnnaahhlllaaahha
......bnnaaaahlhaaa
..........nnnnaaha
............bhhaa`,j===1)
      for(let i=0;i<4;i++){
        const xx=x+j*(i*5+3)
        stamp(xx,y+2+i,`mic
mc
s
c`,j===1)
      }
    }
    for(let i=-2;i<=2;i++){
      const xx=x+i*7,yy=y-13+abs(i)*2
      stamp(xx-3,yy-10,`..p
..ip
..sip
.lsip
.hlimi
ahhlmb
.hhaaa`,i>0)
    }
  }
  // One faceted eye with an incandescent pupil.
  function eye(j){
    const x=hx+j*(13-r(side*(dir===1?4:2))),y=hy-9-r(gape*3)+r(side*j)
    stamp(x+j*10,y-11,`i
mi...i
mim..im
.mim.mim
.mbimbmim
..mbbmbmibm
..mnbbnbbbbm
...bnnbbbnnnb
...an##nbnnanb
...hn####nnnaa
...aa######nn
....bn######n
....mmahhaaa
.....immbbb
......mii`,j===1)
    oval(x,y,6,5,ink)
    oval(x,y,4,4,blood)
    oval(x,y,3,3,red)
    oval(x,y+1,2,2,gold)
    rect(x-1,y,3,2,lemon)
    rect(x,y-1,1,5,ink)
    pixel(x-1,y,white)
    line(x+j*5,y-4,x-j*5,y-1,navy,3)
    line(x+j*5,y-5,x-j*5,y-2,mist,2)
    line(x+j*4,y-6,x-j*5,y-3,ice)
  }
  function jaw(){
    const x=hx+r(lock*side*3),y=hy+5
    const width=18-r(side*(dir===1?5:2))+r(gape*2)
    const height=9+r(gape*4-lock*5+.65*sin(phase))
    // Each column of the mouth is wedged into the arc of the jaw. The base
    // of every fang follows its gum as the chin drops.
    function gum(n,j){
      const curve=j===1 ? .73*n**4 : .94*abs(n)**1.85
      return y+j*r(height*(1-curve)) + r(2*n*side)
    }
    for(let i=-width-3;i<=width+3;i++){
      const n=Math.max(-1,Math.min(1,i/width))
      const top=gum(n,-1),bottom=gum(n,1)
      const dx=abs(i)-width
      const h=bottom-top+1
      rect(x+i,top-3,1,h+8,ink)
      rect(x+i,top-2,1,h+6,dx>1?blue:mist)
      if(dx>1)continue
      rect(x+i,top-2,1,h+5,blood)
      rect(x+i,top-1,1,h+3,scarlet)
      if(dx<0) {
        rect(x+i,top,1,h,wine)
        if(h>4)rect(x+i,top+2,1,h-4,ink)
        pixel(x+i,top-1,coral)
        pixel(x+i,bottom+1,red)
      }
    }
    if(height>6){
      oval(x,y+height-4,width-6,4,blood)
      oval(x-1,y+height-5,width-9,3,scarlet)
      line(x-6,y+height-6,x-2,y+height-7,coral)
      line(x+3,y+height-7,x+8,y+height-6,red)
      if(gape>.37){
        const tx=x+r(4*sin(phase))
        line(x,y+height-5,tx,y+height-9,scarlet,4)
        line(tx,y+height-9,tx+2,y+height-10,red,2)
        pixel(tx+1,y+height-11,coral)
      }
    }
    for(const j of [-1,1]){
      stamp(x+j*(width+4),y-4,`mm
mmb
mbi
bmi
bmi
.bn
.mm
..i`,j===1)
      const count=j===1?8:7
      for(let i=0;i<count;i++){
        const n=(i/(count-1)*2-1)*.83
        const rootX=x+r(n*width)
        const rootY=gum(n,j)
        const lengths=j===1?[7,4,4,3,4,3,4,7]:[4,8,5,6,5,8,4]
        const len=r(lengths[i]+gape*1.5-lock*2)
        const tipX=rootX-r(n*4)
        for(let k=0;k<=len;k++){
          const m=r(rootX+(tipX-rootX)*k/len)
          const row=rootY-j*k
          const half=k<len*.18&&len>=6?2:k<len*.57?1:0
          rect(m-half,row,half*2+1,1,k===0?mist:ice)
          if(k>0)pixel(m+half,row,white)
          if(k===len)pixel(m,row,white)
        }
      }
    }
  }
  function lure(){
    const bx=hx-5,by=hy-15
    const lx=hx+14+r(cos(phase)*3-6*lock+side*4)
    const ly=hy-22+r(sin(phase)*2-gape+lock*3)
    const control=-61+Math.max(0,hy+21)*.55
    for(let k=0;k<2;k++) {
      for(let i=0;i<=30;i++){
        const t=i/30,g=1-t
        const a=r(bx*g**3+3*(bx-1)*g*g*t+3*(lx+2)*g*t*t+lx*t**3)
        const b=r(by*g**3+3*control*g*t+ly*t**3)
        if(k===0)rect(a-2,b-2,5,5,ink)
        else{
          rect(a-1,b-1,3,3,tide)
          pixel(a,b,aqua)
        }
      }
    }
    for(let i=2;i<29;i+=4){
      const t=i/30,g=1-t
      const a=r(bx*g**3+3*(bx-1)*g*g*t+3*(lx+2)*g*t*t+lx*t**3)
      const b=r(by*g**3+3*control*g*t+ly*t**3)
      rect(a-1,b-1,2,2,glint)
    }
    stamp(lx-3,ly-6,`..ogo
.ogygo
goyyyog
..gyg`)
    oval(lx,ly,6,6,abyss)
    oval(lx,ly,5,5,tide)
    oval(lx,ly,4,4,aqua)
    oval(lx,ly-1,3,3,glint)
    oval(lx-1,ly-1,2,2,white)
    if(cos(phase)>.6||gape>.5){
      line(lx-5,ly-1,lx+3,ly-1,white)
      line(lx-1,ly-5,lx-1,ly+3,white)
    }
    pixel(lx+2,ly+3,ice)
    for(const j of [-1,1]){
      const xx=lx+j*7,yy=ly+r(j*cos(phase)*3)
      pixel(xx,yy,foam)
    }
  }
  fin(-1);fin(1)
  paw(-1);paw(1)
  shell(X-r(side*4),Y)
  if(dir===0) {
    // Barbed tail fan over the rear plating.
    for(let i=-2;i<=2;i++){
      const x=X+i*6+r(3*sin(phase)),y=Y+16+2*abs(i)
      line(X,Y+9,x,y,ink,5)
      line(X,Y+9,x,y,trench,4)
      line(X,Y+8,x,y,aqua,2)
      line(x,y,x+(i>0?1:-1),y+1,glint)
    }
    stamp(X-6,Y+3,`..ibmbmmbbi
.imbmmimbbbi
.mbbaahhaanb
.nbmhlsslhmb
..nbaassaan
..anbhhhbn
...nnmbbn
.....nb`)
  }
  if(dir!==0){
    oval(hx,hy,21,17,navy)
    for(const j of [-1,1])eye(j)
    stamp(hx-10,hy-18,`.....immmmbmmmmi
...miibmbbbmbbiim
..iimbnnhhhhbnnbmim
.mmbnnahhllhhaannbmm
mmbnaahltssltlhaanbmm
.bnahhhaassaaahhhanb
..nnnaahhllhhaanaann
...bnnaahhhhaannnb
....mmbaannnaabmm
.....ibbnahhanbbi
.......mbnnnnbm
........mbbbm`)
    jaw()
    if(dir===1||dir===2){
      paw(-1)
      // Near gill overlaps the bite when the head turns away.
      const ax=dir===1?hx-18:hx-24
      stamp(ax-9,hy-6,`p
.sp
..pp...i
...spimib
..mhsibbn
.mmmhlbbb
bmmbhlaabb
nbbbmhhbbn
ahbbnahlbbn
.hahalnhbbb
.lhahalnnbbn
.slhhllnnahn
..slhhslaahn
..pslhslahn
...sslslha
....psssh
......ps`)
    }
  }
  lure()
}

// People from the ferry. Slower footsteps than the keepers and four-second
// idle cycles leave time for the gestures to settle between greetings.
const sunSkin=colors('632e2c ab5131 da7749 f69e5c ffc87b')
const roseSkin=colors('662e38 a45446 dd8766 f7ac83 ffdb9f')
const umberSkin=colors('411f29 723527 a55835 c77a4b eda76b')
const marigold=colors('873928 b6551d ec8f15 fdbc2d ffe877')
const plumWool=colors('41213e 72315c a8486c d5738b ffada0')
function villager({dir,moving,phase},skin,garment,width,height){
  const frame=moving?-1:r(phase*4/PI)
  const stride=moving?sin(phase):0, side=sin(dir*PI/4)
  const x=r((moving?1:0)*side+stride*(1-side))
  const y=-height+(moving?r(abs(stride)*2)-1:r(cos(phase*.5)*.75))
  Object.assign(palette,cloth(garment),{A:skin[0],H:skin[1],L:skin[2],S:skin[3],P:skin[4]})
  for(let j=-1;j<=1;j+=2){
    const bx=r(j*(width-side*2+side*stride*4))
    const lift=moving?Math.max(0,j*cos(phase)*3):0
    const by=r(-1-lift+stride*j*(dir-2))
    line(x+j*width,-10,bx,by-2,black,4)
    line(x+j*width,-10,bx,by-3,blue,2)
    stamp(bx-2,by-3,`roogr
krrrk
bnbbn
nnkkk`)
    if(dir>=2&&dir!==4)rect(bx+2,by-1,2,2,navy)
    pixel(bx+1,by-1,mist)
  }
  return {x,y,side,stride,frame,front:dir>=2,dir}
}

function lio(pose){
  const {x,y,side,stride,frame,front,dir}=villager(pose,sunSkin,marigold,3,19)
  const {phase,moving}=pose
  // A yellow oilskin and the dark teal scarf she wore on the crossing.
  const gust=sin(phase-(moving ? .6 : 0))
  const waving=!moving&&front&&(frame<11||frame>28)
  function cape(){
    for(let i=0;i<15;i++){
      const f=i/14
      const wx=r(x-f*(2+side*(moving?6:3))+gust*f*1.5),wy=y+i-r(f*(moving?4:1))
      const w=6+r(3*f)
      rect(wx-w,wy,w*2,1,marigold[0])
      rect(wx-w,wy,w*2-2,1,marigold[1])
      rect(wx-w+1,wy,w-1,1,marigold[2])
      rect(wx-w+1,wy,2,1,marigold[3])
      rect(wx+1,wy,3,1,marigold[2])
      pixel(wx+1,wy,marigold[3])
      if(i===12)rect(wx-w,wy,w*2-2,1,marigold[4])
    }
    stamp(x-7,y,`sypppssssppss
.lppsshhlpps
.llspsllpssl
..llppppssl
...hlllllh
....ahhha`)
  }
  function lamp(){
    const lx=x-8+r(stride*3),ly=y+6+r(stride)
    line(x-4,y+1,lx,ly,bronze,5)
    line(x-4,y+1,lx,ly,white,3)
    stamp(lx-3,ly-2,`..ggy
..LSL
..HHL
..oro
.gokog
rggyggr
roywyor
rgwwwgr
rgwwwgr
roywyor
.rooor`)
  }
  if(front)cape()
  stamp(x-6,y,`..spiiiwips
.lpswiiwwspl
.spsswiwspps
.hspswwpspsh
.hspssipspsh
.hllpswpsslh
.hrroooygrrh
..oyggogooo
..hibwiiwmh
..hibiwiimh
.hlibmiwimlh
.lhibmmiimhl
.shihbbbmihs
..gb..b..bg`)
  if(!front)lamp()
  // The wave starts at the elbow. A quick turn of the wrist sends back
  // a small reply to anyone waiting along the quay.
  const lift=waving?[.85,1,1,1,1,1,1,1,.93,.7,.35][frame]??(frame-28)*.2:0
  const ex=x+7+r(4*lift-2*stride),ey=y+4-r(4*lift)
  const wx=ex+r(lift*(2-2*sin(phase*1.5))-stride*2)
  const wy=ey+3-r(lift*11)
  line(x+4,y,ex,ey,bronze,5)
  line(x+4,y,ex,ey,ice,4)
  line(x+4,y,ex,ey,white,2)
  line(ex,ey,wx,wy,sunSkin[1],4)
  line(ex,ey,wx,wy,sunSkin[3],2)
  rect(ex-2,ey-1,4,1,gold)
  if(lift>.52){
    stamp(wx-2,wy-3,`.P.S
.SPSL
.SSSL
LSSSL
.HLLH
.gyg`)
  }else stamp(wx-2,wy-1,`.ggg
.SSL
.LLH`)
  if(!front)cape()
  if(front){
    lamp()
    stamp(x-7,y,`sypsllpssyps
lsspslpssppsl
.lsspspsspls
.llssspslps
..hlsspsss
..ahslpsll
...hslpl
...hspl
...hsl
..hsl
..ls
..s`)
  }
  // Windblown dark hair edged with the light of the setting sun.
  const hx=x+r(2*side),hy=y-14
  stamp(hx-8,hy,`......orrgorr
....gorrrrkkor
..orrrnkkrkkkkn
.orrnkknrkkkknkn
orknknknkkknkkkn
rnnknnkkkkkkkkkk
rnkkkkkkkkkkkkkn
knkkkkkkkkkkkkkn
nkkkkkkkkkkkkkkn
.kkknkkkkkkknkk
.kkknkkkkkknkkk
..kknkkkkknkkn
..nknkkknkkn`)
  stamp(hx-12,hy+5+r(gust),`..okkknn
orkknrkk
..nknkkk
.knknk
..kk
.k`)
  if(dir===1)stamp(hx+6,hy+6,`kLL
kSL
gLH
y.H
..H`)
  if(front){
    const fx=hx-6+r(side*1.7)
    stamp(fx,hy+3,`......LLL
....kLSSSL
...kLSSPPS
.kHLSSSPPSL
kLHLSHSSSLL
LSHSLSSSSSL
LHHSSPSSSSL
g.HLSSSLSLH
..HLLLSSSL
...AHLLLLH
....aHHHH`)
    if(waving){
      stamp(fx+2,hy+7,`.##...##
#..#.H..#
.L.SSS.L
..AwwwwA
...ALHA
....AA`)
    }else {
      stamp(fx+2,hy+7,`HH....HH
.#....#.
.#....#.
L......L
...AAA`)
      if(frame===18)rect(fx+2,hy+9,8,1,sunSkin[3])
    }
    pixel(fx,hy+11,lemon)
  }
  stamp(x-7,y-1,`tccctttdddtttc
.ttcccttttccg
..dtttccccgyo
...ddttttggy`)
}

function baker(pose){
  const {x,y,side,stride,frame,front,dir}=villager(pose,roseSkin,plumWool,4,19)
  const {phase,moving}=pose
  const offer=frame>=20&&frame<=29?sin((frame-20)*PI/9):0
  const lean=r(side*(1+offer*2))
  const tx=x+r(side*5)+r(stride),ty=y+7-r(offer*2+stride*.5)
  if(dir===1)stamp(tx+5,ty-3,`.yy
.gygo
ogogo
iwwiw
mmmim
.gogo
.oyor
..og`)
  // Padded skirt, patched apron and a raspberry-coloured shawl.
  stamp(x-10,y-3,`....ppssssssssssp
...ssllhhhhhhhlss
..slhlhhhhhhhhlhls
..lhhlhhhhhhhhhllhl
.slhhahhhhhhhahhhlls
.lhhaahlhhhhlhaahhhl
.lhahahlhhhhlhahaha
.lhhahlhaaaahlhahhhl
..aaalhaaahahhlaaah
...aahlaahhaahlhaa
...aahlhahhaahlhaa
..ahlhlhahhaahlhlha
..hhlllhahhaahlllhah
..lhlhlhahhaahlhlhlah
.lhhlllhlhhaalhhlhhlah
.lillssllssssllllssil
..llhhhhahhhahhhahll
...haaaaahhhahaaahha`)
  if(front)stamp(x-5+r(3*side),y+4,`igoyggygoi
mmbiwwiibm
mbiwwwwwim
miwiiwiwim
miwimimiim
miwiiwiwim
iiwiwiwiwim
wwwwwwwwiwm
mimimimimim`)
  // Ivory kerchief, folded at the back of her head.
  const hx=x+lean,hy=y-12
  stamp(hx-9,hy,`......wwwwww
....wwiiwwwwiw
...wwwwwwiiwwiw
..wwiiwwwwwwwiiw
.iwwwwwwiwwwwwiiw
.wwiwwiwwwiiiwwim
.iwwiiwwiwwwwwiim
.iwiwwiwiwwiwimmm
.miwiiwwiwiwimibm
.bmiwwwiwwwiimmbm
..bmiwwwwiwimibm
..mbmiiwwiiiibm
....bbimiiimmb
.....bbimmmb`)
  if(front){
    const fx=hx-6+r(side*2)
    stamp(fx,hy+3,`...mwwiiim
..miiwmmmbm
.immLLSSSLm
.mmLSSPSSSL
.LLmwwSSwwL
.HLS##SL##L
.LSSliPLliS
..LSLLSLLSL
..LLLLHLLL
...HLSHLLH
....HHHH`)
    stamp(hx-8,hy+11,`iwimLLLLLLLimiw
.miwwwiiiwwwim
..mmiiwwwiimm
...imiimiimi`)
    stamp(fx+3,hy+11,`.LHHH`)
    pixel(fx+4,hy+11,white)
    if(offer>.5)stamp(fx+4,hy+11,`ww`)
    if(frame===6)stamp(fx+4,hy+8,`LSLSLL`)
  }else{
    stamp(hx-5,hy+6,`wiimmmiiiim
miiwwiwiim
.mimwwmim
..bmimbb
..mmimbb
..wmimimi
.mwiimiim
.mwmwiibm
..i.imb`)
  }
  for(const j of [-1,1]){
    const fx=tx+j*8
    line(x+j*8,y+2,fx,ty,plumWool[1],5)
    line(x+j*8,y+2,fx,ty,plumWool[2],3)
    rect(fx-2,ty-1,4,3,ice)
    if(!front)stamp(fx-2,ty,`iwii
miim
.hh`)
  }
  if(front){
    // Fresh loaves sit in a wicker basket lined with checked cloth.
    stamp(tx-9,ty-5,`....y....yy
...ywgg.ywgg...y
..ygoygygoyg..ygy
..gygogygyoggygygo
.ggyggoggygoggygog
orogogogogogogogoro
iwwiwwiwwiwwiwwiwwi
mmmimmimmimmimmimmm
.ogggogggogggogggo
.royrooyrooyrooyor
..gogogogogogogog
...rogggogggogor
....rrrrrrrrrrr`)
    stamp(tx-11,ty+1,`.LLSS
.HLSS
.HHL`)
    stamp(tx+8,ty+1,`SSLL
LLLH
.HH`)
    // A wisp of steam rises, breaks and reforms.
    if(!moving)for(let i=0;i<3;i++){
      const f=(frame+i*2)%7
      if(f<5)pixel(tx-4+i*4+r(sin(phase+i)),ty-6-f,ice)
    }
  }else{
    stamp(x-7,y+1,`llsslllllllssll
.lllsssssslll
..hhhllllhhh
...haaahhaa`)
  }
}

function sailor(pose){
  const {x,y,side,stride,frame,front,dir}=villager(pose,umberSkin,cloths[0],4,20)
  const {phase}=pose
  const shade=frame>=11&&frame<23?Math.min(1,(frame-11)*.5,(23-frame)*.5):0
  const shoulder=x-r(stride)
  // Work shirt with a broad sailor's collar over striped jersey.
  stamp(x-9,y-2,`.....mmibbbim
...immibbbbbimmm
..immibmnkknmbmimm
.mmmmnnbwwwibnnbmm
.immbnnmmmmibmnnbim
.mmbnnnbbmmibnnnbmm
.mmbnnniwwwimnnnbmm
.bbbbnnbbbbibnnnbbn
.bbbbnnbbmmibnnnbbn
..bbnnniwwwimnnnnb
...nnbnnibbibnbnn
...nnbnbbnnibnbbn
..nnbnbnbbnibnbbn
..rogororrrrygoror
..rrygrogrrrgorrro
..bbbnnbbknbbbnnbm
..bmmbnbbknbmbmbbm
..bnnbnbbknbbnnbbn`)
  // A thick coil of hemp, carried over one shoulder.
  const rx=shoulder-7,ry=y+7+r(sin(phase)*.85)
  line(x-6,y,rx,ry,blue,6)
  line(x-7,y,rx-1,ry,ice,3)
  stamp(rx-6,ry-6,`....gyyygo
..gyyogogyg
.gyoggggogyo
.goyggoogygo
yoygo..oggygo
yggo....ogogo
ogygo...oggyo
oygo....ogogo
.gygo..ogggo
.ogygoggogyo
..ogyygoygo
....goygog
.....rrogo
.......go
.......o`)
  stamp(rx-4,ry-6,`HLSSL
.HLLH
..HH`)
  // He shields his eyes and looks out to sea.
  const ax=x+8+r(3*shade-3*stride),ay=y+5-r(6*shade)
  const fx=ax-r(shade*4),fy=ay+3-r(11*shade)
  line(x+6,y+2,ax,ay,blue,6)
  line(x+7,y+1,ax,ay,ice,4)
  line(ax,ay,fx,fy,umberSkin[1],4)
  line(ax,ay,fx,fy,umberSkin[3],2)
  rect(ax-3,ay-1,5,2,white)
  if(!front)stamp(x-6,y,`iwwwwwwwwwwwi
.miiiiiiiiim
..mmbbbbbmm
...mmbbbmm
....mmbmm
.....mmm`)
  const hx=x+r(side*2)+r(shade),hy=y-13
  stamp(hx-7,hy,`....hhhhlll
..hllllssllh
.llslslslllll
.lslslslsllhlh
lllhhhhhhhhhlhl
hhhlhlhlhlhlhhh
hhhlhlhlhlhlhhh
ahhhhhhhhhhhhha
kkbnkkbkknbknkk
.kkknkkkkknkkk
.knnkkkkkkknkk
.kkknkkkkknkkk
..nkkkkkkkkbn
..knkkknkkkkn
...kkbkkknkk
....kkkkkkk`)
  if(front){
    const bx=hx-5+r(1.7*side)
    stamp(bx,hy+7,`kHLLLLLLHHk
.LSSSSSSLLH
.LAALSLLAAL
.L#LSSLL#SL
gLLLSPSLLLH
.hkAHHHHkk
.knkkHkkbn
..knnkkbnk
...kbknnk
....kkkn`)
    pixel(bx+3,hy+10,umberSkin[4])
    pixel(bx+9,hy+10,umberSkin[4])
    if(shade)stamp(bx+1,hy+10,`AALSSLLAA`)
    if(frame===5)stamp(bx+1,hy+10,`LLLSSLLLL`)
  }
  if(dir===1)stamp(hx+5,hy+7,`HH
LHL
HL
HH`)
  if(shade){
    stamp(fx-3,fy-2,`SSSLL
LLLSL
.HLL`)
  }else stamp(fx-2,fy,`HSL
HSL
.HH`)
}

// Lio's ferry. The hull is carved in vertical sections so the same rising
// sheer line guides the planking, the rail, and the feet of each passenger.
const teak=colors('281a30 492332 733531 9c4831 c36a34 e98f43 f6bc68 ffeb9c')
const cinnabar=colors('501630 811f30 aa1e29 d7292d f1402d ff6937 ff9754')
const storm=colors('14223b 1c344d 315171 4c7085 829bb6')
const peacock=colors('0e2c40 114b59 037c78 0cb2a0 6ee2c0')
const linen=colors('51333d 825443 bd8258 e5b36f ffd694 fff7cf')
const beacon=colors('632635 c47a27 fbb432 ffed77 fff6d3')
const shipFrames=new Map()
function ferryCanvas(step,docked,distress){
  const w=192,h=128,baseline=108
  size=w
  data=new Uint32Array(w*h)
  origin=baseline*w+w/2
  palette={...common}
  const t=step*PI/16
  const deck=x=>-19-r((x+5)**2*.00235)
  const aft=x=>-40+r((x-12)**2*.0019)
  const paint=a=>Object.assign(palette,cloth(a))
  const rope=(x1,y1,x2,y2,sag=0,c=linen[2],weight=1)=>{
    const n=Math.max(3,r(Math.max(abs(x2-x1),abs(y2-y1))/3))
    let x=x1,y=y1
    for(let i=1;i<=n;i++){
      const f=i/n,X=r(x1+(x2-x1)*f),Y=r(y1+(y2-y1)*f+sag*4*f*(1-f))
      line(x,y,X,Y,c,weight)
      x=X;y=Y
    }
  }
  function timber(x1,y1,x2,y2,d){
    line(x1,y1,x2,y2,teak[0],d)
    line(x1,y1-1,x2,y2-1,teak[3],d-2)
    line(x1,y1-(d>>1),x2,y2-(d>>1),teak[5])
  }
  function lamp(x,y){
    paint(beacon)
    stamp(x-5,y-7,`....ogo
...royor
...gyyyg
..oggyggo
.gyygygyyg
ooooogooooo
.gllsssllg
.oslppplso
.ospwwwpso
.ospwpwpso
.ospwwwpso
.oslppplso
.gllsssllg
.ogggogggo
..orogoro
....ogo`)
  }
  function pennant(x,y,len,dyes){
    for(let i=0;i<len;i++){
      const f=i/len,yy=y+r(sin(t*3-f*5)*1.8+f)
      const n=8-r(f*6)
      rect(x-i,yy,1,n,dyes[2])
      pixel(x-i,yy,dyes[4])
      pixel(x-i,yy+n-1,dyes[1])
      if(i===4||i===7)rect(x-i,yy+1,1,n-2,lemon)
    }
  }
  function post(x,y){
    rect(x-2,y,5,10,teak[1])
    rect(x-1,y,3,9,teak[4])
    rect(x-1,y,1,7,teak[6])
    rect(x-2,y-1,5,2,teak[3])
    rect(x-2,y-2,5,1,teak[7])
    pixel(x,y+4,teak[1])
  }
  function deckwood(){
    // At the transom the rudder sweeps into the water behind the hull.
    timber(-65,-29,-74,-9,6)
    line(-69,-14,-74,-8,teak[4],4)
    line(-69,-10,-75,-10,teak[1],2)
    for(let x=-70;x<=72;x++){
      const a=aft(x),b=deck(x)
      rect(x,a,1,Math.max(0,b-a+2),teak[2])
      rect(x,a,1,4,teak[0])
      pixel(x,a,teak[6])
      for(let y=a+4;y<=b;y++){
        const n=(88+x+floor(y*.6))%7
        pixel(x,y,teak[n===0?2:n===1?5:n===6?3:4])
      }
    }
    for(let i=-4;i<=4;i++){
      const x=i*15
      post(x,aft(x)-3)
      if(i<4)line(x,aft(x)-2,x+15,aft(x+15)-2,teak[5])
    }
  }
  function hull(){
    for(let x=-71;x<=73;x++){
      const a=deck(x),bottom=-1-r(14*(x/72)**4+1.8*sin(x*.033)**2)
      const n=bottom-a
      rect(x,a,1,n,teak[1])
      for(let j=0;j<n;j++){
        const row=floor(j/4),v=(x+97+row*12)%28
        const grain=sin(x*.13+j*3)+cos(x*.33-row)
        let c=(j%4===3)?1:(j%4===0)?5:4
        if(c>1&&grain<-.3)c--
        if(row>1)c--
        if(x<-53||x>58)c--
        if(v===0)c=1
        if(v===1&&j%4===1)c=6
        if(j>n-4)c=1
        pixel(x,a+j,teak[Math.max(0,c)])
      }
      rect(x,a,1,2,teak[0])
      pixel(x,a-1,teak[6])
      pixel(x,bottom-3,storm[2])
      if(x%7!==0)pixel(x,bottom-2,storm[1])
    }
    // Copper ribs, bolted through the strakes. A pale bead follows the gunwale.
    for(let i=-5;i<=5;i++){
      const x=i*13,y=deck(x),dx=-r(x*.09),h=13-r((x/65)**6*2)
      line(x,y,x+dx,y+h,teak[0],4)
      line(x,y,x+dx,y+h,teak[3],2)
      line(x-1,y,x+dx-1,y+h,teak[5])
      rect(x-2,y+3,5,3,teak[1])
      rect(x-1,y+3,3,1,teak[5])
      pixel(x,y+4,teak[7])
    }
    for(let x=-69;x<=70;x++){
      const y=deck(x)
      pixel(x,y+7,teak[1])
      pixel(x,y+8,teak[5])
      pixel(x,y+9,teak[2])
    }
    for(let x=-63;x<=63;x+=14){
      const y=deck(x)
      post(x,y-6)
      if(x<63) {
        const v=deck(x+14)
        timber(x,y-6,x+14,v-6,4)
        line(x,y-8,x+14,v-8,teak[7])
      }
    }
    // Sweeping prow and raised counter.
    for(const j of [-1,1]){
      const a=j===1?-35:-30
      timber(j*72,a,j*62,-12,7)
      timber(j*62,-12,j*46,-6,6)
      line(j*73,a,j*61,-11,teak[6],2)
      line(j*61,-11,j*48,-6,teak[6])
      line(j*70,a,j*59,-15,teak[3],2)
      for(let k=0;k<4;k++)line(j*(66-k),-24+k*2,j*(71-k),-22+k*2,linen[k%2+2],2)
    }
    // Gilded sea horse. Its curled tail disappears into the prow.
    stamp(61,-49,`......y
......gy..y
......ggg.go
......gyygogo
....y.ggyyyggo
....gyogyygyyygo
.....gygookooyygo
...y..gygooogygoo
...gygygoorggroyg
....gyggoogg..gg
.....yggoo
....ygorog
...gyggrog
..gyggoor
..yggoror
.gyggooor
.yggooror
.ggoooro
ggooorro
gooorrr
gooorrr
gooorr`)
    for(const i of [-1,1]){
      const x=i*22,y=deck(x)+5
      oval(x,y,5,5,ink)
      oval(x,y,4,4,teak[3])
      oval(x,y,3,3,teak[5])
      oval(x,y,2,2,navy)
      pixel(x-1,y-1,lemon)
      pixel(x,y-1,white)
      pixel(x,y,teak[6])
    }
    // A pair of braided mooring warps with a little slack.
    for(const j of [-1,1]){
      const x=j*36,u=j*55
      rope(x,deck(x)-6,u,deck(u)-6,12,teak[0],4)
      rope(x,deck(x)-6,u,deck(u)-6,12,linen[2],2)
      rope(x,deck(x)-7,u,deck(u)-7,12,linen[4])
      for(let i=0;i<3;i++)line(x-1,deck(x)-7+i*2,x+2,deck(x)-6+i*2,linen[3])
    }
    // Lighthouse boss at the centre of the beam.
    stamp(-9,-24,`.......ggg
..g...gyyyg...g
.yogogyygyygogoy
.gooooodddoooogo
..goroogygororg
...ggodyyydogg
..gogodgygdgog
ggyygodgygdgoyygg
..oggodgygdggo
....gooyyyogo
.....ogyyyggo
......oggggo
........g`)
  }
  function sail(){
    rope(-18,-85,62,-35,5,linen[2])
    rope(-19,-85,-62,-32,4,linen[2])
    rope(-13,-80,34,-35,3,linen[3])
    rope(-23,-75,-54,-26,4,linen[1])
    timber(-19,-88,-16,-24,6)
    rect(-20,-87,1,60,teak[6])
    line(-16,-87,-16,-25,teak[1])
    for(let i=0;i<4;i++)line(-20,-40+i*2,-14,-39+i*2,linen[3])
    // A broad red mainsail, partly furled clear of the shelter below.
    const top=x=>-77-r((x+51)*.12)
    const swell=sin(3*t)
    for(let y=-87;y<=-44;y++){
      const f=(y+87)/43
      const x1=-50+r(f*8-(2+swell)*sin(PI*f))
      const x2=17+r((7+swell)*sin(PI*f)-f*4)
      for(let x=x1;x<=x2;x++){
        const u=(x-x1)/(x2-x1)
        const bottom=-48+r(2*sin(u*PI)+1.6*sin(5*u*PI+2*t))
        if(y<top(x)||y>bottom)continue
        const light=sin(PI*(u-.09))*2+.3*cos(t*2+u*13)+sin(PI*f)
        const seam=(x+62+r(f*4))%12
        const fold=sin(u*27+f*3)*cos(f*6+u)
        let c=1+floor(light+fold*.78)
        if(seam===0)c--
        if(seam===1)c++
        if(y>bottom-4)c-=2
        if(y===top(x)+2)c=5
        if(u<.12&&y%6===0)c++
        if(y===bottom-5&&u<.18)c=4
        pixel(x,y,cinnabar[Math.max(0,Math.min(5,c))])
        if(x===x1||x===x2||y===bottom-2)pixel(x,y,cinnabar[5])
        if(x===x2-2||x===x1+1)pixel(x,y,cinnabar[2])
      }
    }
    stamp(-27,-78,`..........y
....y.....y.....y
.....y....w....y
.........ywy
........yywyy
..yy...yywwwyy...yy
......ywwwwwwwy
.....ywwwwwwwwwy
........yyyyy
........yw.wy
yyy.....yw.wy.....yyy
........yyyyy
.......yyyyyyy
........wwwww
........wwwww
........wwwww
.......wwwwwww
.......wwwwwww
......wwwwwwwww
....yyyyyyyyyyyyy
...yyyyyyyyyyyyyyy
yyy...............yyy`)
    timber(-55,-77,21,-86,4)
    rope(-48,-76,-61,-32,2,linen[3])
    rope(16,-84,13,-46,4,teak[1])
    for(let j=0;j<6;j++){
      const y=-71+j*6
      line(-56,y,-50-j*2,y+1,linen[3])
    }
    for(let x=-49;x<=16;x+=13){
      const y=top(x)
      line(x-1,y-3,x,y+2,linen[4])
      line(x+1,y-3,x+2,y+2,linen[3])
    }
    stamp(-22,-95,`...gy
..gyyg
.ogyygo
.oggggo
..roor
..oggo`)
    pennant(-21,-93,28,peacock)
    rope(-54,-77,-62,-31,1,linen[4])
    rope(20,-86,61,-30,5,linen[4])
    if(docked){
      rope(-34,-80,-67,-49,9,teak[6])
      for(let i=0;i<=5;i++){
        const u=(i+1)/8
        for(const j of [-1,1]){
          const x=j===1?r(20+41*u):r(-34-33*u)
          const y=j===1?r(-86+56*u+20*u*(1-u)):r(-80+31*u+36*u*(1-u))
          const dyes=[peacock,marigold,cloths[0]][i%3]
          for(let k=0;k<7;k++){
            const xx=x+j*r(.7*k),yy=y+k
            line(xx,yy,xx-j*7,y+6+r(sin(t*3+i)),dyes[k===0?4:k===6?1:2])
          }
        }
      }
    }
  }
  // Smaller members of the cast share a base shape. Different faces,
  // wrapped shawls and a few gestures tie them to the returning villagers.
  function bundled(x,y,dyes,skin,style,small=false){
    const shiver=r(.8*sin(t*2+x*.28))
    const u=x+(small?-1:0),v=y+shiver+(small?-1:0)
    const [a,b,c,d]=dyes
    paint(dyes)
    Object.assign(palette,{A:skin[0],H:skin[1],L:skin[2],S:skin[3],P:skin[4]})
    const len=small?7:11
    for(let j=0;j<len;j++){
      const rw=2+r(j*.5)
      rect(u-rw,v+j,rw*2,1,a)
      rect(u-rw,v+j,rw*2-2,1,b)
      rect(u-rw+1,v+j,2,1,c)
      pixel(u-rw+1,v+j,d)
      if(j>2)pixel(u+2,v+j,c)
      if(j>4)pixel(u-1,v+j,d)
    }
    if(style===0)stamp(u-6,v-10,`....ssspp
...sslphhh
..slspaakk
..sllahLPSL
.shhaLSSLSS
.slhaLS#LL#
.sllahLLSSL
llslaHLHHLL
llslhlaLLH
lllhhlhha
.hhssllhh
.allspsslsh
...ahhhlaa`)
    if(style===1)stamp(u-6,v-10,`...knkkkin
..kbbnnnkkn
.nnbkkkkkkk
.kknkLHLLLk
.kbnLLSSSLL
.nnLSAALHAA
.kkLS#LSLL#
.ahHLLLSLLL
..kkhLLLLH
..khhlaHAH
.ppsllhhhah
..ssppssslh
...hhhlhll`)
    if(style===2)stamp(u-7,v-10,`......wwww
....wwiiwww
...wiwwiiiiw
..iwiimmwwim
..iwimLPSLSL
.iwiLSLLSSLS
.iwiL##LSL##
.iwiSSPSPLLS
.imimSLHHHL
..miimLLSL
..lmiwwiimm
.lhlhmmiiim
...hhlhlhla`)
    if(style===3)stamp(u-6,v-10,`....ppss
...pssslh
..pslllhhl
..sshhllllh
.lslllllhhh
.lhkhkhhHLHL
.khkhLSLSLSL
.kkkH#LHLL#
..nnHHHLSHH
..kaaAkkkAk
..khkkkkkn
.llhhnnkn
..llhhkn`)
    if(style===4)stamp(u-5,v-8,`...ppsss
..spsllhh
..slhknkk
.lslkLSSL
.slhaSSSSS
.lhlaL#SL#
lslhlLSSSL
.lhlhhLLL
..hlllha
...sllhh`)
    if(style===4&&x<0&&x>-35){
      pixel(u+1,v-3,white)
      pixel(u+3,v-3,white)
    }
    if(small)stamp(u-2,v+3,`LSS..LL
HLL..HL`)
    if(style===1&&x>0){
      // A small hand holding on to the coat.
      rect(u+3,v+4,3,2,skin[3])
    }
  }
  function helm(){
    // The deckhand leans into the sweep of the tiller.
    const i=r(1.5*sin(t)),x=-54+i
    bundled(x,-39,cloths[0],umberSkin,3)
    paint(storm)
    stamp(x-6,-39,`..miihhhii
.mmibbbhbbm
.mibbnnhbbb
.ibnbnbbbnnb
.bbbnnbmbbnnb
.abbnnimibnba
..aannnmbnbna
..anbbbnnbba
..aabbnnbbna
..roogggrooo
..abbbnanbna`)
    timber(-72,-30,-45+i,-36,5)
    line(x-3,-38,x,-33,storm[1],4)
    line(x-3,-39,x,-34,ice,2)
    rect(x-1,-35,3,3,umberSkin[3])
    rect(x+6,-37,3,3,umberSkin[3])
  }
  function captain(){
    // At the bow Lio holds her lantern clear of the spray.
    const bob=r(.65*sin(t*2))
    const ox=43,oy=-49+bob
    const wave=distress?sin(t*4):sin(t)*.32
    const lx=64+r(3*wave),ly=-55+r(wave*4)
    paint(marigold)
    Object.assign(palette,{A:sunSkin[0],H:sunSkin[1],L:sunSkin[2],S:sunSkin[3],P:sunSkin[4]})
    for(let i=0;i<17;i++){
      const left=ox-6-r(.68*i)+r(sin(t*3+i*.25))
      const h=oy+i
      rect(left,h,ox-left+6,1,marigold[1])
      rect(left+1,h,3,1,marigold[3])
      rect(left+6,h,2,1,marigold[2])
      pixel(left,h,marigold[4])
      if(i>7)pixel(left+5,h,marigold[4])
    }
    stamp(ox-6,oy,`ppsslslsssss
llspplhsyisy
hlllpslspywi
hlhlpshpshwi
slhhllshpshi
slhhlsllpshi
llhllslllsih
lahlhlpsllih
ahahalplllih
hllhaorogggr
llhhlorooogr
hhhlhhnbnbnb
hhahlhbnnnbn
llhlhhbnbnnb
hlhlhhbmibnb
ahllhhmbibnb
hhahhlmbnbna
haahhlmmnbna`)
    stamp(ox-8,oy-14,`.....yypssss
....yyysllhhh
...yyspplhkkkn
..yspsllhkknkkk
.sypssllknkLLkk
.spsslhaknSSSSk
.hlpslhaknLLSLS
.lhllhakHHLH#SS
..hlhahkgLLLLSSL
....kknkLLLSLHH
....nnkkHLLLHLL
....kknkaHLLLH
.....aahkanHH
.......aahhh`)
    // Teal scarf follows the wind, with a second short tail.
    for(let i=0;i<=19;i++) {
      const v=oy+r(sin(t*3-i*.42)*1.5)-r(i*.21)
      const x=ox-5-i
      rect(x,v,1,i<15?5:3,peacock[0])
      rect(x,v,1,i<16?4:2,peacock[2])
      pixel(x,v,peacock[4])
      if(i<12)rect(x,v+4,1,2,peacock[1])
    }
    stamp(ox-7,oy-1,`ttccctdddtt
dttcccctttgo
.dttttcccygg
..ddtttttgo`)
    const ex=ox+11,ey=oy-3+r(wave*2)
    line(ox+5,oy+3,ex,ey,marigold[0],6)
    line(ox+5,oy+2,ex,ey,marigold[2],5)
    line(ox+5,oy+1,ex,ey-1,marigold[4],2)
    line(ex,ey,lx,ly-8,ink,5)
    line(ex,ey,lx,ly-8,sunSkin[1],3)
    line(ex,ey-1,lx,ly-9,sunSkin[4],2)
    line(ex,ey-2,ex+2,ey,white,3)
    rect(lx-1,ly-10,4,3,sunSkin[3])
    lamp(lx,ly)
    if(distress&&wave<-.65){
      line(lx-10,ly,lx+10,ly,lemon)
      line(lx,ly-10,lx,ly+10,lemon)
      rect(lx-3,ly-3,7,7,white)
      if(wave<-.9){
        for(let j of [-1,1]){
          line(lx+8*j,ly+7,lx+10*j,ly+10,lemon)
          line(lx+8*j,ly-7,lx+10*j,ly-10,lemon)
        }
      }
    }
    // One hand on the rail.
    line(ox,oy+6,ox+4,-37,teak[0],6)
    line(ox,oy+6,ox+4,-37,linen[2],4)
    line(ox-1,oy+6,ox+3,-37,linen[5],2)
    line(ox+4,-37,ox+10,-37,sunSkin[2],3)
    rect(ox+7,-39,1,4,lemon)
    rect(ox+9,-38,4,3,sunSkin[3])
    rect(ox+9,-38,4,1,sunSkin[4])
  }
  function company(){
    if(!docked){
      bundled(-38,-39,plumWool,roseSkin,0)
      bundled(-24,-39,storm,sunSkin,1)
      bundled(-9,-38,ginger,roseSkin,3)
      bundled(7,-40,peacock,umberSkin,1)
      bundled(20,-39,amethyst,sunSkin,0)
      helm()
      bundled(-41,-32,peacock,roseSkin,4,true)
      bundled(-29,-30,plumWool,roseSkin,2)
      bundled(-16,-28,cloths[3],sunSkin,4,true)
      bundled(-5,-30,storm,umberSkin,3)
      bundled(9,-30,cloths[0],sunSkin,0)
      bundled(19,-31,peacock,sunSkin,4,true)
      if(distress){
        const x=21+r(3*cos(4*t)),y=-53+r(3*sin(4*t))
        line(21,-37,26,-41,amethyst[1],5)
        line(21,-38,26,-42,amethyst[3],2)
        line(26,-41,x+6,y,ink,4)
        line(26,-41,x+6,y,sunSkin[3],2)
        rect(x+5,y-2,3,4,sunSkin[3])
        rect(x+4,y-1,1,2,sunSkin[2])
      }
      captain()
    }else{
      helm()
      // Lashed luggage and bundles of rolled canvas left on the deck.
      for(let i=0;i<3;i++){
        const xx=5+i*13,yy=-34-r(sin(i)*4)
        stamp(xx,yy,`..oggyyggggo
.ggooroogoggo
.googggygoogo
.oorogggrooro
.ogogogogogoo
.rorrooyorror
.roogogygogor
.roogogygogor
.roogogygogor
.rororogororr
.ogogogygogor
.rooorogoroor
..rrrrrrrrrr`)
      }
      stamp(30,-41,`..iiiimmim
.imwwiwimmb
miimimiiimi
mimwbwmbwmmb
bmibitiiitmb
.nbmmnmimmb
.bmimibmimmb
bmiimibmiimib
mmiiiiimimmbb
bmibmbbbmbbbn
.bbbbbbbbbnn`)
      for(const j of [-1,1]){
        const x=j<0?-62:54
        timber(x,-55,x,-27,4)
        stamp(x-2,-58,`.gyg
gyyyg
.ogo`)
        pennant(x-1,-54,18,j<0?marigold:cloths[0])
      }
    }
  }

  deckwood()
  sail()
  company()
  hull()
  if(!docked){
    // Small fingers grip the rail above the bobbing deck.
    Object.assign(palette,{H:sunSkin[1],L:sunSkin[2],S:sunSkin[3]})
    stamp(-19,-29,`.LSS..LSL
SLSS..SLS
HLLH..HLH`)
    stamp(17,-28,`.LSS..LSL
SLSS..SLS
HLLH..HLH`)
  }
  timber(-68,-45,-67,-24,4)
  lamp(-68,-46)

  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const g=canvas.getContext('2d'),img=g.createImageData(w,h),pixels=new Uint32Array(img.data.buffer)
  for(let i=0;i<data.length;i++){
    const v=data[i]||((data[i-1]||data[i+1]||data[i-w]||data[i+w])?ink:0)
    if(!v)continue
    const dy=r(sin(t)*.9+cos(t)*(i%w-w/2)*(docked ? .009 : .019))
    pixels[i+dy*w]=v
  }
  g.putImageData(img,0,0)
  return canvas
}
export function drawFerry(g,x,y,t=0,opts={}){
  const {facing=1,docked=false,distress=false}=opts
  const step=floor(t*8)&31
  // Retain at most one full cycle of pixel art, about 3 MiB.
  const key=step+(docked?32:distress?64:0)
  let frame=shipFrames.get(key)
  if(!frame){
    if(shipFrames.size===32)shipFrames.delete(shipFrames.keys().next().value)
    frame=ferryCanvas(step,docked,!docked&&distress)
    shipFrames.set(key,frame)
  }
  g.save()
  g.translate(r(x),r(y))
  if(facing<0)g.scale(-1,1)
  g.drawImage(frame,-96,-108)
  g.restore()
}

// Chime Abbey. One wide bass pipe, two sister pipes and a little set of
// three trebles. The same glass is cut thinner as the register climbs.
const seaGlass=[
  colors('122e59 0e5488 087db5 13b8e5 6cecff e4ffff'),
  colors('123951 106680 009cac 1cd7dc 74fff0 e6ffff'),
  colors('103e47 096b71 04a59a 1ce3cb 80ffea f2fff1')
]
const bellMetal=colors('392031 74332a b36532 e7983c ffc958 fff4a2')
const limestone=colors('29243b 453c4a 605560 887570 ae9885 d2bf99 f5e4bf')
const lichen=colors('2b3931 526333 86953d a4bf4e')
const chimeCache=new Map()
function chimeFrame(tone,step,lit,pulse){
  size=64
  const base=61
  origin=base*size+32
  data=new Uint32Array(size*size)
  const glass=seaGlass[tone-1]
  const [deep,shade,body,bright,rim,glint]=glass
  const [iron,red,bronze,copper,gold,sun]=bellMetal
  const [slate,shadow,stone,grey,dust,sand,frost]=limestone
  const ring=pulse/16
  const phase=step*PI/8
  const light=ring>.45?glint:lit?sun:gold
  const sway=sin((16-pulse)*(.9+.3*tone))*ring
  palette={...common,...cloth(glass),A:slate,H:shadow,L:stone,S:grey,P:dust,T:sand,W:frost,
    R:iron,O:red,B:bronze,G:copper,Y:gold,U:sun,M:lichen[1],V:lichen[2],X:lichen[3]}
  // Dressed limestone with clipped corners. The sun picks out the left
  // edges of the worn steps. Salt and old lichen collect around the base.
  function dais(y,w,h){
    for(let x=-w;x<=w;x++){
      const f=abs(x)/w
      const lip=y-r(Math.max(0,f-.36)*6)
      const back=y-8+r(Math.max(0,f-.36)*6)
      rect(x,back,1,h+lip-back,shadow)
      rect(x,back,1,lip-back,stone)
      pixel(x,back,dust)
      const facing=f>.41?x>0?2:4:3
      rect(x,lip,1,h-1,limestone[facing])
      pixel(x,lip,limestone[facing+2])
      if((x+30)%7===0||abs(x)===r(w*.4))rect(x,lip+1,1,h-2,shadow)
      if((x+34)%11===0)pixel(x,lip+1,sand)
    }
  }
  const width=18-tone
  dais(-5,width,5)
  dais(-9,width-3,5)
  stamp(-width+1,-7,`..VVX.
.MVXXV
MVMMVMM
VM..M
M`)
  stamp(width-8,-8,`..MMV
.MVVXMM
.M..MV
....M`)
  stamp(-5,-11,`..TGTTGTT
.WPBSLLBLP
.PBHAAAHLB
.PAHABAHAB
.PAHABAHAB
.LAHABAHAL
.HAHAHAAAL
.SLSSSSSLL`)
  for(let k=1-tone;k<tone;k+=2){
    const x=k*3
    rect(x-1,-8,3,5,iron)
    rect(x,-7,1,3,lit?sun:rim)
    pixel(x,-6,light)
  }
  // Bronze yokes hold the instrument clear of the stone.
  function yoke(j){
    if(tone===1)stamp(17*j,-37,`...Y
..YU
..GY
..BY
.BOG
BORY
O#RG
O#RB
O#RB
O#RB
O#RB
B#RO
G#RO
YGOB
.YGO
..YG
..YG
..BYG
..OBYGG
...ROYGG
....ROYGG
.....ROYGG
......ROBGG
.......ROOBG
........RRRO`,j===1)
    if(tone===2)stamp(j*16,-30,`Y
GY
.GY
.OGY
..OGY
...OB
...RY
...RY
...RG
...RG
...OG
...OBY
....OBY
.....OBY
......OBY`,j===1)
  }
  yoke(-1);yoke(1)
  if(tone===1){
    for(const j of [-1,1]){
      const x=j*14, a=x-j*r(1+2*abs(sway))
      line(x,-26,a,-39,iron,3)
      line(x,-26,a,-39,copper)
      oval(a,-39,3,3,iron)
      oval(a,-39,2,2,bronze)
      oval(a,-40,2,1,gold)
      pixel(a-j,-40,sun)
      stamp(x+j*2,-32,`UY
.GY
..BY
..OGY
..OBUG
...OGYG
...OBYYG
....OBYGG`,j===1)
    }
  }
  // The heavy flared bell at the foot acts as a resonator.
  oval(0,-14,width-4,5,iron)
  oval(0,-15,width-4,4,bronze)
  oval(0,-16,width-5,4,copper)
  oval(0,-16,width-6,3,iron)
  oval(0,-16,width-7,2,lit?bright:deep)
  function pipe(x,top,w,index){
    const bottom=-17
    const lean=sway*(tone===1?1.4:1)
    const lipX=x+r(lean)
    const lip=top-r(ring*(tone===1?1:2))
    for(let y=lip;y<=bottom;y++){
      const u=(bottom-y)/(bottom-lip)
      const a=x+r(lean*u)
      const glimmer=r(((step+index*4)%16)/16*(bottom-lip+12))-2
      rect(a-w-1,y,w*2+3,1,ink)
      rect(a-w,y,w*2+1,1,deep)
      const glow=lit||ring>.55
      rect(a-w+1,y,w*2-1,1,glow?body:shade)
      rect(a-w+1,y,w,1,glow?bright:body)
      rect(a-w+1,y,Math.max(1,w-2),1,glow?rim:bright)
      pixel(a-w+1,y,glow?glint:rim)
      pixel(a+w-1,y,glow?bright:body)
      if(w>3){
        pixel(a-w+2,y,u>.6?rim:bright)
        if(w>4)pixel(a+w-2,y,glow?rim:bright)
        if((y+60)%11<3)pixel(a-w+1,y,glint)
        if(y>bottom-5)rect(a-r(w*.5),y,r(w*.5),1,bright)
      }
      const mote=r(sin(index*1.7+phase+y*.2)*w*.6)
      if((y+step*2)%8===0)pixel(a+mote,y,glow?sun:rim)
      // Slanting caustic streaks move through the glass.
      for(let j=-w+1;j<w;j++){
        const f=y-top+r(j*.65)
        if(f===glimmer||f===glimmer-3)pixel(a+j,y,glint)
        else if(f===glimmer+1)pixel(a+j,y,rim)
        if(ring>.12&&abs(f-(1-ring)*(bottom-lip))<ring*8)pixel(a+j,y,glint)
      }
      if(lit||ring>.25)pixel(a,y,lit?glint:rim)
    }
    const mouth=w>=6?3:2
    // Open bell mouth and a pair of hammered brass collars.
    for(const y of [lip+5,bottom-4]){
      const a=y===lip+5?lipX:x
      rect(a-w-1,y-1,w*2+3,3,iron)
      rect(a-w,y,w*2+1,1,copper)
      rect(a-w+1,y,2,1,light)
      pixel(a+w-2,y,light)
    }
    // The wind speaks at a slot beneath a little brass labium.
    const mouthWidth=Math.max(2,r(w*1.2))
    const slot=lipX-r(mouthWidth/2)
    rect(slot,lip+7,mouthWidth,2,iron)
    rect(slot+1,lip+7,mouthWidth-1,1,ink)
    rect(slot,lip+9,mouthWidth,1,copper)
    pixel(slot,lip+9,sun)
    if(w>5){
      pixel(slot,lip+7,gold)
      pixel(slot+mouthWidth-1,lip+7,bronze)
    }
    oval(lipX,lip,w+2,mouth+1,red)
    oval(lipX,lip-1,w+2,mouth,copper)
    oval(lipX,lip-1,w+1,mouth,light)
    oval(lipX,lip-1,w,mouth-1,iron)
    oval(lipX,lip,w-1,mouth-2,lit?glint:bright)
    pixel(lipX-w-1,lip-2,sun)
    if(ring>.3){
      const a=lipX-r(w*.55),b=lip-mouth-1
      line(a-2,b,a+2,b,glint)
      line(a,b-1,a,b+2,glint)
    }
    if(w>3){
      pixel(lipX+w,lip,glint)
      rect(lipX-w+2,lip-mouth-1,3,1,sun)
    }
    // Brass flared feet seat the pipes in a common wind chest.
    oval(x,bottom,w+2,2,iron)
    oval(x,bottom-1,w+1,1,bronze)
    rect(x-w,bottom-2,w*2,1,copper)
    pixel(x-w+1,bottom-2,light)
    if(w>=6){
      stamp(x-6,-37,`G.....Y.....G
.G...YUY...G
..G.YOhOY.G
...YOhshOY
...YhppphY
...GOhshOG
....GOhOG
.....GYG
......O`)
    }
    if(lit){
      // Once the sequence is solved, the conductor warms in every pipe.
      const yy=lip+11+r((bottom-lip-14)*(.5+.36*sin(phase+index)))
      rect(x-1,yy,3,1,sun)
      rect(x,yy-2,1,5,glint)
    }
  }
  if(tone===1) {
    pipe(0,-52,7,0)
    stamp(-11,-20,`U..........G..........U
YG........GYG........GY
OGY......GYUYG......YGO
.OGYBBBBGUYYUYGGBBBYGO
..OBGYUGBRGhGRBGUYGBO
....RBOGyBlslBYGOBR
......RBOGYUYGOBOR
.........RBGOBR
..........ROR`)
  }else if(tone===2){
    pipe(-7,-49,4,0)
    pipe(7,-41,4,1)
    stamp(-6,-27,`U.....Y.....U
OY...GYG...YO
.GY.GYUYg.YG
..GYGUhUGYG
...GYhphYG
....GYUYg
.....GYG
......O`)
  }else{
    pipe(-10,-38,2,0)
    pipe(10,-38,2,2)
    pipe(0,-44,3,1)
    stamp(-13,-20,`Y...........Y...........Y
GY.........GYG.........YG
.GY.......GYUYg.......YG
..GY....OGYOhOYG....GY
...GYBBBGYOhphOYGGBYG
.....GGYBGYOhOYGBYGG
.........BGYUYGB
...........GYG`)
  }
  if(tone===2){
    for(let j=-1;j<=1;j+=2){
      stamp(j*15,-35,`.U
YGY
.BY
.GY
.RO
.OG
..G
..O`,j===1)
    }
    stamp(-4,-18,`.YYGGGYY
..BYsYB
..GYpYG
..BOsOB
...YGY`)
  }
  if(tone===3){
    for(let j=-1;j<=1;j+=2){
      stamp(j*16,-32,`Y
GG
.OY
.BY
..GY
..OGY
.GOY
..OY
...GY
...OG
....B`,j===1)
    }
  }
  if(lit){
    for(let j=-1;j<=1;j+=2){
      const u=width-4
      line(j*u,-12,j*(u-4),-9,gold)
      pixel(j*u,-13,sun)
    }
    rect(-4,-10,9,1,gold)
    rect(-4,-5,9,1,light)
    for(let j=1-tone;j<tone;j+=2){
      const u=j*3
      rect(u-1,-8,3,3,bright)
      rect(u,-8,1,3,glint)
    }
  }
  const sprite=document.createElement('canvas')
  sprite.width=sprite.height=size
  const g=sprite.getContext('2d'),img=g.createImageData(size,size)
  const pixels=new Uint32Array(img.data.buffer)
  for(let i=0;i<data.length;i++){
    pixels[i]=data[i]||((data[i-1]||data[i+1]||data[i-size]||data[i+size])?ink:0)
  }
  g.putImageData(img,0,0)
  return sprite
}
export function drawChime(g,x,y,t,tone,{pulse=0,lit=false}={}){
  // At most 192 distinct frames (3 MiB) including both unsolved and lit.
  const strike=r(Math.max(0,Math.min(1,pulse))*16)
  const step=strike?16-strike:floor(t*7+tone*2)&15
  const key=tone*128+(lit?64:0)+(strike?16+strike:step)
  let sprite=chimeCache.get(key)
  if(!sprite){
    sprite=chimeFrame(tone,step,lit,strike)
    chimeCache.set(key,sprite)
  }
  g.drawImage(sprite,r(x)-32,r(y)-61)
}
