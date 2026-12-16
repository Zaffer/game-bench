// Edda · the lifting of the chain. Sixty poses, sampled by event age so a
// crewmate can arrive partway through the farewell and see the right beat.
const {PI,sin,cos,round:r,hypot,abs,min,max}=Math
const clamp=x=>max(0,min(1,x))
const ramp=(time,a,b)=>clamp((time-a)/(b-a))
function ease(time,a,b){
  const t=ramp(time,a,b)
  return t*t*(3-2*t)
}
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
const W=144,H=120,X=72,Y=100,origin=Y*W+X
const work=new Uint32Array(W*H)
const suit=palette('#knbmiwrogydtcfahlsp',
  '100f20 18182c 21304b 345172 5884a4 b2deed fbfeda 572e36 9c4f32 e49b43 ffe486 123845 19747a 2edbd0 b2fff3 5c213c 97384d d94c55 fa7969 ffc087')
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

// Articulated parts match the Warden's original front-facing pixels.
const greave=`..mmmbbbbnn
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
kkkrrkkkkk`
const breast=`....mmbbbbbmmimmmmbbnnbb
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
...ooor`
const bell=`.........oggyo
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
....rroooooooooorrr`
const glass=`.....ooyyyoo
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
.....rogggor`
const leftCoral=`........p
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
......alh`
const rightCoral=`......s...p
....s.hl..s
....l.hl.sl
....hlhlhlh
.....hllhha.p
......hhahhls
....s..ahahh
....lhlahla`
const pauldron=`.....mbbmmmmbb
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
..rrooooor`
const barnacles=`..i
.immb..ii
.ikmb.imbb
.bbbnbiknb
..bbi.bbbn
..immb..n
..bknb
...bb`
const bracer=`..bmbbnnnnn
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
.k.i.ki.k`
const hand=`.bbmmmbbbn
.mmbmmnbbn
.ogoyggggo
bmkbnnbnbb
mbnbnbnbnb
mbnbnbnbnb
bnknknknkn
.nknknknnk
..kkkkkkk`
const knee=`...mmiiibbb
..immmmbbbnb
.mibnnbnnnnnb
.miobgggobnnb
.bngggggggonb
.bnygonkoogon
.bnyoobkroogb
.bnoggoooogon
..bnoggggoon
...bnnooonn
...kkknnnkk`
function legs(p,f,x,y,down){
  for(const j of [-1,1]){
    const bend=ease(f,j===1?7:5,j===1?12:11)
    const u=j*(8+r(bend*3)),v=-r(4*bend)
    line(x+7*j,y+9,u,v-6,p['#'],11)
    line(x+7*j,y+9,u,v-6,p.n,9)
    line(x+7*j,y+9,u,v-6,p.b,5)
    stamp(u+j*6,v-16,greave,p,j===1)
    if(bend>0){
      line(u-3,y+8,u,-4,p.n,8)
      stamp(u-6,-16+r(8*bend),knee,p)
    }
  }
  // Wet hems bunch on the ground as the weight settles onto the knees.
  for(let i=-12;i<=12;i++){
    const u=x+i,v=min(1,y+18+r(5*sin(i*.7)+2*sin(i*2.5)+cos(.4*f-i/4)))
    const a=u-3+r(i*down*.2)
    line(u,y+3,a,v,i%5===0?p.t:i%3===0?p.n:p.d,2)
    if(i%4===0)dot(a,v,p.c)
  }
}
function anchor(p,f){
  // The crown catches on the stones, the shaft falls and kicks once.
  const fall=ramp(f,1,7)**2
  const angle=.97*(1-fall)-.14*fall+.12*sin(PI*ramp(f,7,10))
  const dx=cos(angle),dy=sin(angle),scale=1-.47*fall
  const x=17+6*fall,y=-25+26*fall-3*sin(PI*ramp(f,7,10))
  const u=(d,q)=>x+d*dx-q*dy,v=(d,q)=>y+(d*dy+q*dx)*scale
  const rod=(d,q,e,h,c,w=1)=>line(u(d,q),v(d,q),u(e,h),v(e,h),c,w)
  rod(-7,0,27,0,p['#'],7)
  rod(-7,0,27,0,p.b,5)
  rod(-7,-1,25,-1,p.m,2)
  rod(-6,1,24,1,p.n)
  for(let i=1;i<=3;i++)rod(i*4,-2,i*4+1,2,i===1?p.y:p.g,2)
  rod(6,-8,6,8,p['#'],5)
  rod(6,-8,6,8,p.o,3)
  rod(5,-8,5,8,p.g)
  oval(u(-8,0),v(-8,0),3,3,p.g)
  oval(u(-8,0),v(-8,0),2,2,p['#'])
  for(const j of [-1,1]){
    rod(27,0,24,8*j,p['#'],7)
    rod(24,8*j,19,13*j,p['#'],7)
    rod(19,13*j,16,14*j,p['#'],5)
    rod(27,0,24,8*j,p.b,5)
    rod(24,8*j,18,13*j,p.b,5)
    rod(28,0,25,8*j,p.m,2)
    rod(25,8*j,17,15*j,p.i,2)
    for(let k=0;k<8;k++)rod(15+k,(15-k)*j,16+k,14*j,k<2?p.i:p.m)
    rod(15,15*j,21,9*j,p.w)
  }
  oval(u(26,0),v(26,0),4,4,p.o)
  oval(u(26,0),v(26,0),3,3,p.g)
  oval(u(26,0),v(26,0),2,2,p.d)
  rect(u(26,0)-1,v(26,0)-1,2,2,p.c)
}
const dome=new Uint32Array(28*28)
function helmet(p,f,x,y){
  // Draw the bell in its own coordinate space. Rotate rigidly about its
  // brass crown as it rolls off the left shoulder.
  const slip=ramp(f,16,24),roll=ease(f,24,29)
  x-=r(29*slip+6*roll)
  y+=r((-10-y)*slip*slip-3*sin(PI*roll))
  const a=-2.2*slip-.54*roll+.12*sin(f*1.6)*(1-roll)*ease(f,10,16)
  const dx=cos(a),dy=sin(a)
  const blink=ease(f,12,18)
  const q={...p,t:mix(p.t,p.n,blink),c:mix(p.c,p.k,blink),f:mix(p.f,p.n,blink)}
  // Reuse the clear top corner of the frame as a temporary stamp area.
  const sx=-57,sy=-84
  stamp(sx-11,sy-12,bell,q)
  stamp(sx-8,sy-7,glass,q)
  for(let i=-4;i<=4;i+=4){
    line(sx+i,sy-4,sx+i,sy+4,p.k,2)
    dot(sx+i,sy-4,p.m)
    dot(sx+i,sy+3,q.t)
  }
  for(let n=0;n<28;n++){
    const start=origin+sx-14+(sy-14+n)*W
    dome.set(work.subarray(start,start+28),n*28)
    work.fill(0,start,start+28)
  }
  for(let i=-16;i<=16;i++)for(let j=-16;j<=16;j++){
    const xx=14+r(dx*i+dy*j),yy=14+r(dx*j-dy*i)
    if(xx<0||xx>=28||yy<0||yy>=28)continue
    const c=dome[xx+28*yy]
    if(c)dot(x+i,y+j,c)
  }
}
function armour(f){
  const weight=ramp(f,4,12)**2
  const buckled=weight*14-2*sin(PI*ramp(f,12,15))+ease(f,16,23)*5
  const x=r(-2*sin(PI*ramp(f,2,13))+1.6*sin(PI*ramp(f,13,21)))
  const y=-35+r(buckled)
  const p={...suit}
  // The glow dies in the iron, then warm light wells up from the collar.
  const dim=ease(f,14,29)
  for(const k in p)p[k]=mix(p[k],suit['#'],dim*.54)
  legs(p,f,x,y,weight)
  oval(x,y,15,14,p.k)
  const heart={...p}
  for(const k of ['d','t','c','f']){
    heart[k]=mix(p[k],mix(suit.g,suit.w,.65),ease(f,12,17))
    heart[k]=mix(heart[k],p.k,ease(f,20,28))
  }
  stamp(x-14,y-4,breast,heart)
  const sag=ease(f,6,16)
  line(x-11,y-3,x-13,y-17+sag*6,p.r,5)
  line(x-13,y-17+sag*6,x-4,y-19+sag*10,p.o,4)
  for(let i=0;i<4;i++)line(x-14,y-5-i*(3-sag),x-11,y-5-i*(3-sag),p.g,2)
  const cx=x-r(3*ease(f,14,17)),cy=y-14+r(sag*6)
  if(f<14)helmet(p,f,cx,cy)
  const slump=ease(f,12,24)
  for(const j of [-1,1]){
    const a=x+j*(15+r(slump*4)),b=y-5+r(j*(1-weight)+slump*6)
    const reach=ease(f,j===1?8:7,12)
    const u=x+j*(16+r(reach*(j===1?7:9))),v=j<0?min(-9,-28+r(reach*19)):-25+r(reach*21)
    line(a,b,u,v,p['#'],12)
    line(a,b,u,v,p.b,9)
    line(a,b,u,v,p.n,6)
    const cuffY=r((b+v)*.5)
    stamp(r((a+u)*.5)-5,cuffY-2,`.bnnbbbbbb
ogyygggggo
.rooogooor
.nbbbnnnbn
.nbbnnbbnn`,p)
    if(j<0)stamp(u-6,v-5,bracer,p)
    else stamp(u-5,v-4,hand,p)
    if(j<0)stamp(a-12,b-23,leftCoral,p)
    else stamp(a-5,b-14,rightCoral,p)
    stamp(a+j*9,b-8,pauldron,p,j===1)
    if(j<0)stamp(a-7,b-10,barnacles,p)
  }
  if(f>=14){
    oval(x,y-6,11,4,p.o)
    oval(x,y-7,10,4,p.g)
    oval(x,y-7,8,3,p['#'])
    const light=ease(f,15,22)*(1-ease(f,30,42))
    oval(x,y-7,7,2,mix(p.k,suit.y,light))
    helmet(p,f,cx,cy)
  }
  anchor(p,f)
  if(f<5)stamp(x+12,-29+max(0,f-2),hand,p)
}

// The salt has silvered her hair. The clasp, the scarf and the
// beacon on the hem are the same ones the new keepers wear.
const ember=palette('knbmirslohywgpfet',
  '47233c 5c3044 863d3b 996048 c8976c 812c39 b43732 e1532b f78035 c15231 ffd172 fff9cb f3a243 ffe69b fffff6 1e6068 66f7de')
const skin=palette('AHSPL','73333b b55135 f59153 ffcc74 ffe297')
const sun=ember.f,amber=ember.g,honey=ember.y
const flame=ember.o
const sample=(t,sequence)=>{
  let i=0
  while(i+2<sequence.length&&t>sequence[i+2])i+=2
  if(i+2>=sequence.length)return sequence[i+1]
  return r(sequence[i+1]+(sequence[i+3]-sequence[i+1])*ramp(t,sequence[i],sequence[i+2]))
}
function spirit(f){
  const p={...ember,...skin}
  const lift=ease(f,18,29)
  const x=sample(f,[18,-2,23,1,28,2,34,0,38,-1,44,0,49,1])
  const y=sample(f,[18,-14,21,-19,24,-25,27,-31,29,-35,31,-34,36,-35,41,-33,44,-34,47,-36,52,-40,58,-43])
  const dip=sample(f,[17,4,22,3,28,1,30,0,34,-1,37,-1,41,1,43,1,45,0])
  const hx=x+sample(f,[18,2,23,3,29,1,35,1,38,1,44,0])
  const hy=y-15+dip
  // A spreading oilskin unfurls like a sail.
  const breeze=ease(f,20,32)
  const spread=sample(f,[18,0,22,3,25,7,28,14,32,11,37,15,42,13,45,16,48,18,52,21])
  for(let i=0;i<18;i++){
    const u=i/17
    const dx=x-5-r((spread+3*sin(.67*f-4*u))*u)
    const dy=y+i+1-r(u*u*(6+4*sin(.57*f-2*u))*breeze)
    const v=x+5+r(u*2-breeze*u*6)
    for(let j=dx;j<=v;j++){
      const a=(j-dx)/(v-dx)
      const c=a<.12?p.o:a<.23?p.l:a<.38?p.s:a<.52?p.l:a<.62?p.s:a<.76?p.r:p.n
      const row=dy+r(a*u*(y+i-dy))
      rect(j,row,1,2,i===16?amber:c)
      if(i===17&&(j%4===0||j%5===1))dot(j,row+2,c)
    }
    dot(dx,dy,p.y)
  }
  // A few unruly strands float against the wind.
  for(let j=0;j<5;j++){
    const len=5+r(breeze*(9-j*.7))
    for(let i=0;i<len;i++){
      const u=i/len
      const a=hx-4-i,b=hy+j*2+3+r(u*4+sin(.66*f-j*.7-u*5)*u*3)
      rect(a,b,1,3,p.k)
      dot(a,b,j%2?p.m:p.i)
      if(j===0&&u>.5)dot(a,b-2,p.y)
    }
  }
  // At first she is folded in on herself, then her boots clear the collar.
  for(let j=-1;j<=1;j+=2){
    const u=x+j*(3+r((1-lift)*3)),v=y+20-r((1-lift)*7)+r(j*sin(f*.52))
    line(x+j*2,y+6,u,v,p.n,4)
    line(x+j*2,y+6,u,v,p.b,2)
    stamp(u-2,v-1,`gyog
hbbh
nnbmb
..gyp`,p)
  }
  stamp(x-6,y-1,`....mersl
..wgimmelpy
.yigbmybmigy
.yimnmybnmgy
..igngwgmgh
..igbemeghh
..igbmwmgih
..ogywgwygo
..yobhmhogh
..onmbymnhg
.ginmbymbnig
.yimnbynbmmy
ghmhbnynbmhg
ynmnbgygbnmg
ylbgpgooygby
glgyknnkkgyg
.ygk.kkk.yy`,p)
  const left=x-8-r(sin(f*.48))
  line(x-5,y+2,left,y+8,p.n,5)
  line(x-5,y+1,left-1,y+7,p.i,3)
  stamp(left-2,y+7,`gygy
HSSP
AHSH
.HH`,p)
  // A lock of hair frames each cheek, catching the light along its edge.
  stamp(hx-8,hy,`......iypyy
....ipyygimim
..yiimmgimmmnb
.yimmbgimmnbbin
.immnbimnbbnnbni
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
  const fx=hx-5,fy=hy+4
  stamp(fx,fy,`.....SSPP
....SSPPLP
..kHSPPPPPS
..HSPSSPPPS
.HSPHHSSSHH
AHSSSSPPSSS
HSSPSSPLSSS
yHHSSSPSSSH
..HSSSSSSH
...HSSSSSH
....AHSSH
.....AHH`,p)
  const quiet=f<27||f>=41
  if(quiet){
    stamp(fx+2,fy+5,`H..H.H..H
.kk...kk`,p)
  }else{
    stamp(fx+2,fy+4,`.mm...mm
..k...k
..k...k`,p)
    dot(fx+5,fy+6,p.L)
  }
  if(f>=31)stamp(fx+4,fy+8,`H..H
.AA`,p)
  else rect(fx+5,fy+9,2,1,p.H)
  // Her scarf lifts away first.
  for(let j=0;j<2;j++){
    const n=7+r(breeze*(13-4*j))
    for(let i=n;i>=0;i--){
      const u=i/n,sx=x-3-i
      const sy=y+1+r(u*(j*4-1)+sin(.65*f-u*6)*u*2)
      rect(sx,sy,1,4,p.r)
      rect(sx,sy,1,2,j?p.l:p.o)
      dot(sx,sy,p.y)
    }
  }
  stamp(x-7,y,`glsllhhhhllygy
.lglsllllgypyg
..hlgooooggyg
...rrhlssllo
.....rahhh`,p)
  // The keeper's salute. Hand to heart, then brow, then heart again.
  const armX=x+sample(f,[18,6,25,8,29,7,31,8,33,12,35,13,40,13,42,9,43,8,46,7])
  const armY=y+sample(f,[18,5,28,7,31,6,33,2,34,-2,40,-2,42,4,44,6])
  const wristX=x+sample(f,[18,3,24,6,28,8,30,2,31,2,32,7,33,10,34,9,40,9,41,10,43,2])
  const wristY=y+sample(f,[18,4,26,9,28,11,30,4,31,4,32,0,33,-5,34,-10,40,-10,41,-4,43,4])
  line(x+5,y+2,armX,armY,p.k,6)
  line(x+5,y+2,armX,armY,p.i,4)
  line(x+5,y+1,armX,armY-1,p.y,2)
  line(armX,armY,wristX,wristY,p.k,5)
  line(armX,armY,wristX,wristY,p.m,3)
  line(armX+1,armY,wristX+1,wristY,p.i)
  stamp(x+4,y,`.ygy
ymbgy
gggoh
.ohh`,p)
  if(f>=34&&f<=40){
    stamp(wristX-5,wristY-1,`PLPPPPS
.SSSSSH
.....HH
....gyy`,p)
  }else if(f>=29){
    stamp(wristX-3,wristY-1,`.SLPPP
SSSSSH
.HSSHH
...H`,p)
  }else stamp(wristX-2,wristY-2,`.goy
LPPS
.HHS`,p)
}

// Give each fleck a stable flight path. There is no live particle state
// to lose if the frame rate drops or a remote player joins mid-sequence.
function noise(i){
  const a=sin(i*14.211+2.7)*39823.77
  return a-Math.floor(a)
}
function firefly(x,y,a,blink){
  x=r(x);y=r(y)
  if(x<=-68||x>=68||y<=-96||y>=16||a<=0)return
  const k=origin+y*W+x
  const col=mix(flame,sun,blink)
  const tip=(col&0xffffff)|r(255*a)<<24
  const glow=(amber&0xffffff)|r(90*a*blink)<<24
  if(blink>.65){
    for(const j of [-1,1,-W,W])if(!pixels[k+j])pixels[k+j]=glow
  }
  pixels[k]=tip
}
function apparition(f){
  work.fill(0)
  spirit(f)
  const floor=-25+r(ease(f,18,30)*19)
  // Build the lower edge out of reflected light. The silhouette starts
  // inside the elliptical collar and expands into a free-standing figure.
  const limit=ease(f,18,28)
  if(f<=30){
    for(let x=-32;x<=23;x++){
      const lip=r(floor-abs(x)*.37*(1-limit))
      for(let y=lip-4;y<=17;y++){
        const k=origin+y*W+x
        if(!work[k])continue
        const v=clamp((lip-y)/5)
        if(v<=0||v<noise(k+88)*.76)work[k]=0
        else work[k]=mix(sun,work[k],v)
      }
    }
  }
  const entrance=ease(f,18,22)
  const firstLight=1-ease(f,19,27)
  const departing=f>=42
  const progress=ramp(f,42,54)
  for(let y=-75;y<=floor+1;y++)for(let x=-36;x<=20;x++){
    const k=origin+y*W+x,c=work[k]
    const edge=!c&&(work[k-1]||work[k+1]||work[k-W]||work[k+W])
    if(!c&&!edge)continue
    const glow=edge ? .8+.2*sin(x*.4+y*.13-f):0
    const start=edge?mix(amber,sun,glow):c
    const value=mix(start,sun,(edge ? .6:.7)*firstLight)
    let shine=0
    if(departing){
      // First the fraying hem, then the boots and last her face.
      const d=hypot(x-2,(y+43)*.9)
      const at=clamp(1-d/31+.11*(noise(k)-.5)+.06*sin(.4*x-.24*y))
      if(progress>at)continue
      shine=clamp(1-(at-progress)*6)
    }
    const alpha=r((pixels[k]>>>24)*(1-entrance)+255*entrance)
    const color=mix(value,sun,shine)
    pixels[k]=(mix(pixels[k],color,entrance)&0xffffff)|alpha<<24
  }
  // A small updraft of droplets and golden motes as the pressure breaks.
  if(f<38)for(let i=0;i<27;i++){
    const u=(f-16-11*noise(i))/(7+6*noise(i+3))
    if(u<=0||u>=1)continue
    const x=(noise(10*i)-.5)*(16+u*35)-u*8
    const y=-22-u*(14+25*noise(8*i))
    firefly(x,y,sin(u*PI),.55+.4*cos(f+i))
  }
  if(!departing)return
  // The last pose is dispersed along a single wind current, fluttering
  // faster at the tips. Sparks detach in the same order as the pixels.
  for(let i=0;i<97;i++){
    const phase=noise(i+41),birth=42+10*phase
    const u=(f-birth)/(58.7-birth)
    if(u<0||u>=1)continue
    const a=noise(i+177),b=noise(i+231),c=noise(i+371)
    const x=2+(phase-1)*(a<.53?28:-14)*(1-u*.8)-u*(7+27*b)+sin(10*u+i)*(1+u*6)
    const y=-23-phase*22+(c-.5)*20-u*(16+a*34)
    const brightness=.58+.41*cos(i*7+f*1.15)
    const alpha=clamp(1.55-1.9*u)*(.45+brightness*.55)
    if(noise(i*14)<.95-u*.7)firefly(x,y,alpha,brightness)
  }
  if(f>=52){
    const star=1-abs(f-55)/4
    const x=-2-(f-52),y=-50-r((f-52)*1.9)
    for(let j=-r(3*star);j<=r(3*star);j++){
      firefly(x+j,y,star*.68,1)
      firefly(x,y+j,star*.68,1)
    }
    firefly(x,y,star,1)
  }
}

function commit(pixels,color,alpha){
  const opacity=r(alpha*255)<<24
  for(let i=0;i<work.length;i++){
    const c=work[i]||((work[i-1]||work[i+1]||work[i-W]||work[i+W])?color:0)
    if(c)pixels[i]=(c&0xffffff)|opacity
  }
}
let canvas,ctx,img,pixels,previous=-1
function render(f){
  if(!canvas){
    canvas=document.createElement('canvas')
    canvas.width=W;canvas.height=H
    ctx=canvas.getContext('2d')
    img=ctx.createImageData(W,H)
    pixels=new Uint32Array(img.data.buffer)
  }
  pixels.fill(0)
  work.fill(0)
  armour(f)
  commit(pixels,suit['#'],1-ease(f,36,56))
  if(f>=18&&f<59)apparition(f)
  ctx.putImageData(img,0,0)
  previous=f
}
export function drawFarewell(g,x,y,age){
  if(!(age>=0&&age<4.8))return
  const frame=Math.floor(age*12.5)
  if(frame!==previous)render(frame)
  g.drawImage(canvas,r(x)-X,r(y)-Y)
}
