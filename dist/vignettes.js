// Brinewake • Three views of the crossing, drawn on the field's pixel grid.
// The oilskin, the diving bell and the embrace are separate pieces so a
// swell or the tug of a chain can move them independently of their horizon.
const W=244,H=80
const {sin,cos,sqrt,round:r,floor,ceil,min,max,abs,PI}=Math
const inks=s=>s.split(' ').map(h=>{
  const n=parseInt(h,16)
  return (0xff000000|(n&255)<<16|n&65280|n>>16)>>>0
})
const blue=inks('090b1d 14122c 1e2340 283453 344c72 496e90 6c96b1 9cbfcc c7e6e4 effff2')
const wood=inks('130e1e 261327 3e1e29 58272b 79352c 9b4830 be6035 e38442 fbb359 ffdd88')
const metal=inks('361828 5c2728 803a27 b2592c da7c30 f6aa42 ffd669 fff5b5 fffff1')
const skin=inks('3f1827 6d2a31 983d32 bb5135 d26840 e9824f f89d5a ffb876 ffd595 fff1bf')
const hair=inks('0f0c1b 201121 381a28 54242b 763536 99483c c16a4e e9985b')
const oil=inks('481b29 71262a 9d3922 bf5319 de7716 f49b16 ffbb23 ffdb55 fff39a ffffd4')
const scarf=inks('0b1729 0b2940 0c3d55 095568 0b7179 148f89 28af9c 59d0b0 92efd0 d3ffe0')
const silk=inks('360e25 5a172a 7c1a2e a82535 c63335 e84432 fd6936 ff9248 ffb65e ffd693')
const snow=inks('183048 295371 3d7896 649fb7 98cfcf c4efe8 f5ffff')
const ink=blue[0],white=metal[8]
function keys(p,n='0123456789'){
  const out={}
  for(let i=0;i<p.length;i++)out[n[i]]=p[i]
  return out
}
const paint={
  '#':ink,w:white,
  ...keys(blue,'knbumifsdp'),...keys(wood),
  ...keys(metal,'aorgylPFW'),
  ...keys(skin,'ABCDEFGHIK'),
  ...keys(hair,'&$%+-:;~')
}
let buf
function mix(a,b,f){
  // The two outer channels can be interpolated in one operation.
  const t=r(f*256),u=256-t
  const rb=((a&0xff00ff)*u+(b&0xff00ff)*t+0x800080)>>>8&0xff00ff
  const g=((a&0xff00)*u+(b&0xff00)*t+0x8000)>>>8&0xff00
  return (0xff000000|rb|g)>>>0
}
function dot(x,y,c){
  x=r(x);y=r(y)
  if(x>=0&&x<W&&y>=0&&y<H)buf[y*W+x]=c
}
function box(x,y,w,h,c){
  x=r(x);y=r(y)
  const a=max(0,x),b=min(x+w,W)
  if(a>=b)return
  for(let j=max(0,y);j<min(H,y+h);j++)buf.fill(c,j*W+a,j*W+b)
}
function stroke(x,y,u,v,c,w=1){
  const n=max(1,ceil(abs(u-x)),ceil(abs(v-y))),h=w>>1
  for(let i=0;i<=n;i++){
    const a=x+(u-x)*i/n,b=y+(v-y)*i/n
    if(w===1)dot(a,b,c)
    else box(a-h,b-h,w,w,c)
  }
}
function path(c,w,...p){
  for(let j=2;j<p.length;j+=2)stroke(p[j-2],p[j-1],p[j],p[j+1],c,w)
}
function oval(x,y,a,b,c){
  for(let j=-b;j<=b;j++){
    const d=r(sqrt(1-(j/(b+.2))**2)*a)
    box(x-d,y+j,2*d+1,1,c)
  }
}
// Integer scan conversion keeps the hull and coats hard-edged.
function fill(c,...p){
  let y0=H,y1=0
  for(let i=1;i<p.length;i+=2){
    y0=min(y0,p[i]);y1=max(y1,p[i])
  }
  const cuts=[]
  for(let y=max(0,ceil(y0));y<min(H,y1);y++){
    cuts.length=0
    for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
      const a=p[i+1],b=p[j+1]
      if((a<=y)===(b<=y))continue
      const x=r(p[i]+(p[j]-p[i])*(y-a)/(b-a))
      let k=cuts.length
      while(k>0&&cuts[k-1]>x){cuts[k]=cuts[k-1];k--}
      cuts[k]=x
    }
    for(let k=0;k<cuts.length;k+=2)box(cuts[k],y,cuts[k+1]-cuts[k]+1,1,c)
  }
}
function stamp(x,y,s,p=paint){
  let i=0,j=0
  for(let k=0;k<s.length;k++){
    const q=s[k]
    if(q==='\n'){i=0;j++;continue}
    if(p[q])dot(x+i,y+j,p[q])
    i++
  }
}
function glow(x,y,rad,f,c){
  x=r(x);y=r(y)
  for(let j=max(0,y-rad);j<=min(H-1,y+rad);j++){
    const yy=(j-y)**2
    for(let i=max(0,x-rad);i<=min(W-1,x+rad);i++){
      const n=j*W+i,d=1-((i-x)**2+yy)/(rad*rad)
      if(d>0&&buf[n])buf[n]=mix(buf[n],c,d*d*d*f)
    }
  }
}
function gleam(x,y,c){
  box(x-1,y,3,1,c);box(x,y-1,1,3,c);dot(x,y,white)
}
function layer(draw){
  const prev=buf
  buf=new Uint32Array(W*H)
  draw()
  const image=buf
  buf=prev
  return image
}
function place(img,x=0,y=0){
  const start=max(0,-x),end=min(W,W-x),k=y*W+x
  for(let row=max(0,-y);row<min(H,H-y);row++){
    const at=row*W
    for(let i=at+start;i<at+end;i++)if(img[i])buf[i+k]=img[i]
  }
}
// Preserve the brighter middle when a prologue or half-screen menu crops
// to a portrait. Small silhouettes at the extreme edges sit farther back.
function margins(c,f){
  for(let x=0;x<51;x++){
    const a=f*(1-x/51)**2
    for(let y=0;y<H;y++){
      const n=x+y*W,k=n+W-1-2*x
      buf[n]=mix(buf[n],c,a);buf[k]=mix(buf[k],c,a)
    }
  }
}

const squall=inks('070d24 0e1735 182546 243e63 315881 4577a0 6a9ec1 93c1d8 c0e4ed e8f7ff')
const sea=inks('06142b 09213c 0b3859 0b5275 106c89 1989a2 33adc0 6bd2d8 a1eeeb dafff8')
const raincoat=inks('321032 4d1a3a 71203e 711a36 9f2434 c13936 e35f41 f58e55')
function gale(){
  for(let y=0;y<H;y++){
    const t=min(1,y/43)
    box(0,y,W,1,mix(squall[1],squall[6],t*t))
  }
  // Unlit windows, almost swallowed by the fog in the channel.
  glow(150,32,101,.66,squall[7])
  glow(83,47,65,.42,sea[5])
  for(let i=0;i<6;i++){
    const x=154+18*i,y=1+[1,4,8,0,10,8][i]
    oval(x,y,24,6+(i*7)%10,squall[2])
  }
  for(let i=0;i<5;i++){
    const x=172+18*i,y=7+[5,4,7,0,9][i]
    oval(x,y,15,5+i%3,squall[3])
    oval(x,y-5,12,6,squall[2])
  }
  for(let i=0;i<21;i++){
    const x=165+(i*17)%85,y=8+i*7%11
    oval(x,y,9+i%5,1+i%4,squall[i%4===1?4:3])
  }
  for(let i=0;i<16;i++){
    const x=154+(i*17)%90,y=1+i*7%12
    oval(x,y,12,2+i%4,squall[2])
  }
  glow(143,17,55,.4,squall[7])
  for(let x=146;x<W;x++){
    const cliff=48-r((x-146)*.22+sin(x*.39)+1.7*cos(x*.29)+2.7*sin(x*.06))
    box(x,cliff,1,60-cliff,squall[4])
    if(x%9>4)box(x,cliff+3,1,54-cliff,squall[3])
  }
  const pal=keys(squall)
  stamp(208,11,`......3
......3
.....333
....33333
...2333333
....33333
....34543
...2222222
....23333
....24333
....24333
....24333
....24323
....24333
....24333
...3443333
...3443333
...3443333
...3443333
...3443333
..334433333
..334433333`,pal)
  for(let i=0;i<7;i++){
    const x=224+i*3,h=(i*3)%7+5,y=30-r(i*.54)
    for(let j=0;j<h;j++){
      const d=floor(j*.24+(j%4)*.21)
      box(x-d,y-h+j,d*2+1,1,squall[3])
    }
  }
  for(let y=19;y<=46;y++){
    const v=(y-19)/27
    for(let x=150;x<W;x++){
      const n=x+W*y
      buf[n]=mix(buf[n],squall[7],.1+.36*v+.05*sin(x*.13+y*.52))
    }
  }
  glow(166,44,52,.36,squall[8])
}
function breakers(t){
  // Frayed skeins of fog run in front of the light.
  for(let j=0;j<29;j++){
    const u=4+(j*7)%23,x=263-(j*35.13+t*(1+j%4))%151
    const y=15+(j*17)%28
    for(let k=max(142,r(x-u));k<min(W,r(x+u));k++){
      const n=k+W*y
      buf[n]=mix(buf[n],squall[8],.32*(1-abs(x-k)/u))
      if(j%3===0)buf[n+W]=mix(buf[n+W],squall[8],.16*(1-abs(x-k)/u))
    }
  }
  for(let j=0;j<3;j++){
    for(let x=138;x<W;x++){
      const y=r(42+j*4+sin((x+t*13)*.27+j*6)*1.13+1.5*sin(x*.12+t*1.1+j*2.54))
      box(x,y,1,H-y,[squall[5],sea[4],sea[3]][j])
      if((x+j*3)%9<4)dot(x,y,sea[6+j])
    }
  }
  // A steep dark face breaks into a filament of white spray.
  const center=232+r(sin(t*1.7)*4),lift=r(3*cos(t*1.7))
  for(let x=147;x<W;x++){
    const d=x-center
    const y=r(60+sin(t*3.4+x*.78)*1.3+sin(t*1.3+x*.21)*2 - (18+lift)*max(0,1-d*d/399)**2)
    box(x,y,1,H-y,sea[2])
    box(x,y,1,5,sea[5])
    box(x,y,1,3,sea[7])
    box(x,y,1,1+r(1+sin(x*3.71+t*3)),sea[8])
    if(d%4===0)dot(x,y-1,sea[9])
    if(d%3!==0)dot(x,y+7,sea[4])
    for(let j=0;j<3;j++){
      const h=r(y+12+j*7+sin(x*.37+t*1.33)*3)
      if((x+4*j)%12<7)dot(x,h,sea[3+j])
    }
  }
  const X=center,Y=42-lift
  for(let i=-19;i<=19;i++){
    const x=X+i
    const d=sin(t*3.8+i*.9)*1.7+sin(t*1.2+i*.4)
    const y=r(Y+.037*(i+3)**2+d)
    const width=r(6+d)
    box(x,y-1,1,width,sea[5]);box(x,y-3,1,width,sea[7])
    dot(x,y-4,sea[8]);dot(x,y-2,sea[9])
    if(i%5===2)dot(x,y-5,sea[9])
    if(i%3)dot(x,y+3,sea[8])
    if(i%4===0)dot(x,y+5,sea[7])
    if(i>1){
      stroke(x,y+4,x+4,y+9,sea[4])
      stroke(x,y+6,x+5,y+17,sea[3])
    }
  }
  for(let j=0;j<52;j++){
    const a=(j*.321+t*.53)%1,v=4*a*(1-a)
    const x=center-1-a*(9+j%17)+6*sin(8*j)
    const y=41-lift-v*(2+j%7)+3*sin(j*3)+a*9
    dot(x,y,sea[6+j%4])
    if(j%4===1)dot(x-1,y+1,sea[7])
  }
}
function rigging(){
  // A reefed sail, tied to the spar, and the wheelhouse lantern.
  fill(ink,0,-1,118,-1,70,22,0,36)
  fill(raincoat[1],0,0,102,0,70,20,0,34)
  fill(raincoat[4],0,0,39,0,34,19,24,24,12,22,0,30)
  fill(raincoat[3],0,3,22,0,8,13,15,12,7,21,0,25)
  fill(raincoat[2],6,27,21,12,25,6,16,12,32,0,24,18)
  fill(raincoat[5],43,0,92,0,80,12,68,17,51,21)
  fill(raincoat[3],51,23,54,14,75,1,64,13,81,7,65,18)
  fill(raincoat[2],59,19,74,15,88,0,84,11,75,17)
  fill(raincoat[6],46,0,49,17,51,10,62,0)
  path(raincoat[6],1,0,32,7,28,30,25,51,23,72,18,83,12)
  for(let i=0;i<5;i++){
    const x=i*14+5,y=31-r(i*2.6)
    stroke(x,y,x+11,y-21,raincoat[2])
  }
  for(let j=0;j<2;j++){
    const x=j?67:15,y=j?15:0
    stroke(x,y,x+(j?20:-14),61,ink,2)
    stroke(x,y,x+(j?20:-14),61,wood[5])
  }
  stroke(41,0,48,79,ink,11)
  stroke(42,0,49,79,wood[3],8)
  stroke(44,0,51,79,wood[5],2)
  stroke(41,0,48,79,wood[1])
  for(let i=0;i<14;i++){
    const y=i*5
    if(i%3)box(41+r(y*.086),y,1,3,wood[5])
  }
  box(13,5,35,6,ink);box(14,6,32,4,wood[3])
  box(15,6,30,1,wood[6]);box(21,8,23,1,wood[2])
  stroke(24,10,39,25,ink,4)
  stroke(24,10,39,25,wood[4],2)
  for(let j=0;j<5;j++){
    const x=36+j*2
    stroke(x,4,x+2,12,wood[2],3);stroke(x,4,x+2,12,wood[7])
    dot(x,4,wood[9])
  }
  for(let j=0;j<3;j++){
    const y=33+j*2
    stroke(38,y,50,y+2,wood[2],3)
    stroke(38,y,50,y+2,wood[6])
  }
  for(let j=0;j<3;j++)box(57+j*7,22-j*2,2,1,skin[6])
  box(0,62,80,18,ink);box(0,62,80,2,wood[4])
}
function shipLight(t){
  const x=18+r(sin(t*1.91)*2),y=23
  stroke(20,10,x,23,ink,2);stroke(20,10,x,23,wood[4])
  stamp(x-8,y-7,`......####
.....#rglg#
.....#g..y#
.....#l..g#
....#rlgllg#
...#rglllgyg#
..#ogyPPlygyg#
##gllgllgyylgg##
#oggggggggggrrr#
.##llllllllll##
..#gFPPPPPPFg#
..#gPFPFFPFPg#
..#gPFwwwwFPg#
..#gPFwwwwFPg#
..#gPFwwwwFPg#
..#gPFFwwFFPg#
..#gPPFlPPlPg#
..#ryyyyyyyyo#
.#ogllllllllgo#
.##ggggygggg##
...##########`)
  glow(x,y+6,31,.45+.06*sin(t*4),metal[3])
  glow(x,y+6,17,.55,metal[5])
  glow(x,y+6,9,.83,metal[7])
  oval(x,y+6,2,3,white)
}

function rain(t,near){
  const count=near?57:178
  for(let i=0;i<count;i++){
    const speed=72+i%5*11+(near?37:0)
    const y=r((i*23.47+t*speed)%102)-17
    const x=r((i*59.23+36-y*.43)%285)-17
    const n=3+i%(near?10:5)
    if(near&&x>=99&&x<=158&&y<41)continue
    const tint=near?.34:.20
    for(let j=0;j<n;j++){
      const u=x-r(j*.44),v=y+j
      if(u<0||u>=W||v<0||v>=H)continue
      const k=u+v*W
      buf[k]=mix(buf[k],snow[5],tint*(j+2)/n)
    }
  }
}

// The same three passengers reappear when they reach the pier.
const familyPaint={...paint,...keys(silk,'RSTUVXYZ'),...keys(scarf,'hjqtxz!@?^')}
function family(x,y){
  // The old sailor.
  stamp(x,y+5,`..########
.#uitiiuub#
#uituqbtubn#
#ubbnkkkbbuk#
#bbbbuuubbbk#
.kkkkiiifubk#
.ku#HIGHEFD#
..buDE#HH#EG#
.munn#GFFGEH#
#kkbufsssfIII#
#kknbmiifEGDD#
knbkssifffsf#
knbmkfifssfm#
nnkmumifium#
bknbbuuimbb#
uubknbbnmbn#
miimuknubbn#
buummnkbbbnb#
bbubbbbbnbnn#
knnnnnknnnkk#
bnbkkkkkkkkk#`,familyPaint)
  // Mother and child, sheltering in one cloak.
  stamp(x+12,y,`...........#####
........###TXYSU#
.......#TVYYXVSST#
......#TUXVUTTSRR#
.....#TXYVT$&%kkSR#
.....#VYU%$IFGD#SR#
....#VXU&EGIIGHB&#
....#VT&EEHBGIGH&#
...#SU&BFGG#GG#IH#
...#ST&CFEEHHGGH#
..#TTU&CEEEEFBDG#
..#US&$&CDEEGEFA#
..#U&R&&&ABCCCA#
.#VS&RRS&&ABB#
.#TSRTUTUUVET#
#VTVXYVTSTUVVUS#
#VUTXUVVUTSTTSTU#
#VUTUVUTTSSUXUUS#
#VTUSTSSSSSSTUVVS#
#TUSSTSUSSSSUUUSTS#
#TTUTUUUTSSTUUTUVSS#
#VXYVUSSVTSSUUUTUTTS#
#UVUVTSSUUSSUUUTTXTS#
#TVXTSTTSTTUTSSTUSTSS#
#TUSSSTTSTUVTSSTTSTTSS#
#RRRRRRRRRRRRRRRRRRRRR#`,familyPaint)
  stamp(x+25,y+10,`.....#####
....#tz!zt#
...#t!!xxtq#
..#x!txqjht#
..#zqj&&%&hj#
.#xt&GIHHHGA#
.#q&CG#GHG#I#
.#t&CF#FGF#H#
##t&DEFGGEEE#
#xtqhADEBAEA#
#xtzxxhBBBA#
#qtx!xztqjtq#
#jqtxz!!zzxqj#
#jqtzzxxzzxttq#
#txz!@zxxttxxt#
#z!!z!xxtqxxxt#
#qx!ztqxttxxtt#
#qtxxtjtqqxxtt#
#jtqtjjjqqqjjj#
#jjqqqtttttquq#`,familyPaint)
}
function ferryPassengers(){
  family(0,40)
  stroke(-1,76,80,61,ink,9)
  stroke(-1,76,80,61,wood[3],6)
  stroke(-1,74,80,59,wood[6],1)
  stroke(-1,73,80,58,metal[5],1)
  stroke(-1,78,80,63,wood[2])
  for(let j=0;j<5;j++){
    const x=6+j*15,y=76-j*3
    dot(x,y,metal[4]);dot(x+1,y,wood[1])
  }
  for(let i=0;i<4;i++){
    const x=42+i*2
    stroke(x,64,x+3,73,ink,3)
    stroke(x,64,x+3,73,wood[6])
    dot(x,64,wood[8])
  }
  stroke(24,79,69,70,wood[2],3)
  stroke(35,78,62,72,wood[3])
  stamp(25,65,`....AAA...AAA
..AAHIBAAAGGFA
.AHEHEEAAHFGFEA
.AGEGDEBACCEDEA
..AABAA...BBAA`)
}

// The pilot. She watches the channel, both hands occupied by the wheel.
// Her silver whistle hangs on the bit of twine that runs inside the collar.
const yellow={...paint,...keys(oil)}
function pilotHood(){
  fill(ink,80,42,86,34,87,24,93,15,102,9,109,6,122,3,131,5,138,10,140,15,112,41,91,46)
  fill(oil[3],81,42,87,35,88,24,94,15,103,9,119,5,128,5,135,9,138,13,123,21,111,39,92,45)
  fill(oil[5],88,32,89,24,96,14,104,9,119,5,128,5,136,10,126,11,118,14,111,18,98,22,91,30)
  fill(oil[7],93,19,98,13,107,8,119,5,128,5,120,7,106,12,103,14,105,11,98,15)
  path(oil[8],1,91,20,98,13,106,9,119,5,125,4,130,5,136,9)
  path(white,1,99,12,106,9,113,7)
  fill(oil[4],87,36,90,28,99,20,105,18,115,17,110,22,104,32,93,35)
  fill(oil[6],90,29,96,23,100,21,108,20,101,24,98,24,95,28)
  fill(oil[2],85,40,94,32,101,31,109,25,104,35,95,42,88,41)
  fill(oil[4],85,40,93,34,100,34,94,39)
  path(oil[6],1,87,35,88,27,91,22)
  path(oil[3],1,97,25,100,22,104,21)
  path(oil[6],1,100,28,96,31,90,31)
  path(oil[3],1,93,22,102,17,109,11,119,8)
  path(oil[7],1,102,18,108,13,111,12)
  for(const [x,y] of [[96,17],[109,9],[94,26],[98,25],[90,33],[94,36],[100,14],[113,12]]){
    dot(x,y,oil[9]);dot(x,y+1,oil[3])
  }
  // Rolled edge of her sou'wester.
  path(oil[1],7,93,40,101,34,105,26,111,18,120,12,127,10,134,11,137,14)
  path(oil[5],5,92,39,99,34,104,26,110,18,119,12,126,10,133,11,137,14)
  path(oil[7],2,95,36,100,30,103,24,111,15,120,10,126,8,133,10,137,14)
  path(oil[8],1,130,9,135,11,138,14)
  path(hair[0],1,135,14,138,16,139,17)
  path(oil[9],1,102,24,110,15,119,10,126,8,131,9)
  stamp(96,31,`..65
.764
774
74`,yellow)
}
function pilotFace(){
  // Back of the head and neck, in shadow under the hood.
  fill(hair[0],96,40,103,28,107,22,113,17,124,11,129,10,136,12,132,23,119,40,112,46,107,45)
  fill(ink,109,36,130,35,123,45,122,53,104,48)
  fill(skin[1],111,35,129,36,123,43,121,49,107,46)
  fill(skin[3],115,38,123,39,122,46,120,49,114,46)
  fill(ink,110,32,117,18,130,12,135,17,136,21,136,25,135,27,139,31,138,33,137,34,137,38,135,42,132,44,124,44,115,39)
  fill(skin[4],111,32,117,19,130,13,134,17,135,22,134,27,138,31,136,33,136,39,134,42,131,43,124,43,114,37)
  fill(skin[5],118,33,120,22,130,15,133,17,134,27,137,31,134,34,136,38,134,41,129,43,125,42)
  fill(skin[6],124,21,130,16,133,19,134,22,131,24,125,23)
  fill(skin[6],123,31,130,28,133,27,138,31,135,32,130,31,127,33)
  fill(skin[3],111,28,122,23,118,32,120,36,126,42,123,42,116,38)
  // Warm reflected light and a thread of cold sky on the profile.
  path(skin[8],1,134,18,135,22,134,27,137,31,138,31)
  path(skin[7],1,136,34,136,38,134,41,132,42)
  box(128,42,5,1,skin[6])
  path(skin[2],1,117,36,120,40,125,43,131,43)
  path(hair[1],1,134,32,135,33,137,33)
  dot(133,32,skin[2]);dot(137,30,white)
  box(132,34,3,1,skin[6])
  oval(125,32,5,2,mix(skin[4],silk[5],.29))
  dot(122,32,skin[3]);dot(125,31,skin[3]);dot(127,33,skin[3])
  path(skin[7],1,124,30,130,29,132,29)
  dot(127,30,skin[8]);dot(135,30,skin[8])
  stamp(130,35,`..DCDEG
..BAAAB
..DCBEH
....DGH`)
  // Weather-reddened ear, brass hoop.
  stamp(108,28,`..AA
.ADEFA
.AGDDEC
.AGBCDE
.AFCADC
.AEDBC
..AEEB
...AFA
....P
...l.P
...F.P
....P`)
}
function pilotHair(){
  fill(hair[1],100,39,107,24,115,16,125,11,132,11,133,15,128,21,121,24,117,30,111,28,107,34,109,43,106,42)
  fill(hair[2],106,26,112,18,124,12,131,11,124,15,121,18,116,20,109,29)
  path(hair[4],1,107,25,112,19,120,14,128,11)
  path(hair[5],1,115,17,119,15,122,14)
  fill(hair[0],115,30,122,20,129,17,132,12,131,19,128,21,129,18,125,21,121,25,119,30,119,33)
  path(hair[2],2,117,30,118,26,124,20,130,15)
  path(hair[4],1,119,23,125,18,127,17)
  path(hair[0],2,119,25,117,31,118,35,121,37)
  path(hair[1],1,123,23,120,29,121,31)
  path(hair[0],3,131,13,134,14,137,18)
  path(hair[3],1,131,13,135,16,136,18)
  path(hair[0],1,131,14,132,20,130,21)
  path(hair[2],1,113,21,111,25,112,27)
  path(hair[1],2,103,35,103,32,100,36,99,38,97,39)
  path(hair[4],1,102,35,103,31,106,26)
  path(hair[0],4,107,28,103,34,104,38,102,41)
  path(hair[3],1,107,28,105,32,105,37,103,39)
  path(hair[1],2,110,37,111,42,108,45)
  path(hair[4],1,107,40,104,43)
}
function pilotBlink(t){
  const v=(t+.27)%6.7
  const shut=min(abs(v-3.1),abs(v-4.2))
  // The eye stays fixed ahead as the ship rolls.
  stamp(122,19,`....DDDDE
...B&&&&BC
..A&DDB&&&A
..ADGHHFEA&&
..CEFGHHHGDE`)
  if(shut<.105){
    stamp(125,25,`...EEEEEC
.FFEEEDCC
AA&&&&&&
....CDD`)
  }else if(shut<.16){
    stamp(124,24,`....CDCCB
.ABBBBBAA&
..&&&&&&&
..BBfI%&
...CCCD`)
  }else stamp(124,24,`.A&&&&&&&&&
..AIds$&A
...Addw##
....Bs:#&
....ABAA
.....CE`)
  // Fine moving locks over the brow.
  const curl=r(sin(t*3.6))
  path(hair[0],2,134,14,137,15,140,18+curl)
  path(hair[0],1,139,18+curl,141,19+curl,142,18+curl)
  path(hair[0],1,135,16,138,20,137,23+curl)
}

function shoulder(){
  // The free arm is braced below the framing of the picture.
  fill(ink,109,53,127,49,149,62,166,69,165,85,111,85)
  fill(oil[1],119,52,129,53,144,63,162,71,162,84,121,84)
  fill(oil[3],129,56,141,62,155,70,136,67)
  fill(ink,49,83,64,70,75,67,77,63,88,55,93,46,107,44,120,47,126,53,132,61,137,72,138,84)
  fill(oil[2],51,83,65,70,76,67,78,63,90,55,95,47,109,46,121,49,128,56,133,70,135,84)
  fill(oil[4],56,81,68,71,78,69,82,63,94,54,112,51,104,60,90,64,74,71,67,77)
  fill(oil[6],62,80,76,72,87,62,90,62,82,70,99,59,102,59,92,70,75,80)
  fill(oil[1],73,82,98,60,108,56,94,67,85,79)
  path(oil[8],1,57,79,67,71,76,68)
  path(oil[7],2,77,66,86,60,99,54)
  path(oil[5],1,69,74,83,65,90,62)
  path(oil[5],3,113,51,121,53,130,62,132,67)
  path(oil[7],1,117,52,124,54,130,62)
}
function muffler(){
  fill(ink,86,50,92,41,104,38,113,42,119,43,124,45,127,49,126,54,116,57,100,57,92,54)
  fill(scarf[2],89,50,94,43,103,39,113,43,119,44,124,46,126,51,118,56,104,56)
  fill(scarf[4],91,48,95,43,103,39,111,44,118,45,124,47,115,48,108,46,97,47)
  fill(scarf[6],94,45,101,40,106,42,110,45,103,43,99,43)
  path(scarf[7],1,95,43,101,40,104,41,108,44,115,45)
  path(scarf[8],1,103,40,106,42)
  path(scarf[1],2,95,46,103,45,116,49,124,48)
  fill(scarf[3],91,49,100,46,108,49,115,52,109,53,101,50)
  path(scarf[5],2,92,49,101,47,113,51,124,49)
  path(scarf[7],1,96,47,101,46,106,48)
  path(scarf[4],1,104,53,109,54,115,53)
  path(scarf[1],1,94,51,102,53,106,55)
  stamp(115,46,`...####
..#gllg#
.#lFnngg#
.#lgufnl#
.#gbf#by#
.#gon#ug#
..#gllg#
...####`)
  path(scarf[1],3,119,54,121,59,126,62)
  path(scarf[5],1,120,54,121,57,124,61)
}
function streaming(t){
  // The two tails share an origin but catch gusts at different moments.
  for(let j=1;j>=0;j--){
    const n=j?40:44
    for(let i=0;i<n;i++){
      const f=i/n,x=99-i
      const twist=cos(f*10-t*3.5+j*1.8)
      const y=r(46+sin(8*f-t*3+j*1.8)*f*6-f*(9-j*18)+sin(5*f-t*2)*f)
      const w=r((4-j+twist*1.25)*(1-max(0,i-n+9)*.065))
      box(x,y-w-1,1,w*2+3,ink)
      box(x,y-w,1,w*2+1,scarf[j?1:3])
      const fold=sin(f*10-t*3.5+j*1.8)
      box(x,y-w,1,w+1,scarf[(fold>.15?5:4)-j*2])
      dot(x,y-w,scarf[(fold>.15?7:6)-j*2])
      dot(x,y+w,scarf[2-j])
      if(fold<-.1&&j===0)box(x,y+w-2,1,2,scarf[1])
      if(fold>.17)dot(x,y-w+1,scarf[5-j])
      if(i>n-12&&j===0)dot(x,y+w-1,scarf[5])
      if(i===n-9||i===n-11)box(x,y-w,1,2*w+1,scarf[6-j*2])
    }
  }
  const k=sin(3*t)
  path(hair[0],2,104,43,96,41,93,44,89,44,84,41+k)
  path(hair[3],1,97,42,93,45,89,45,85,43+k)
  path(hair[0],2,108,40,95,43,89,44,80,42,77,42,72,45+k)
  path(hair[3],1,108,39,94,42,89,43,80,41,77,41,72,44+k)
  path(hair[1],1,100,39,93,39,87,41,83,40,76,36-k)
}
function whistle(t){
  const swing=r(2*sin(2.7*t))
  path(ink,1,153,41,150,47,143+swing,51,135+swing,53,127,53,119,51)
  path(metal[4],1,153,40,150,46,143+swing,50,135+swing,52,127,52,122,50)
  box(132,52,4,1,metal[6])
  stamp(136,34,`........######
.#######dwwwfd#
#swwwb##sfffisd#
#sifb#bdwfiifus#
.nbbbbbfssffium#sd#
..######fmiiiiu#u.i
.......#ifufium##s#
........#iuuum#
.........#uim#
..........###`)
  if(sin(t*2.35+1)>.9)gleam(147,35,snow[6])
}

// Steering gear is seen a little from the side. Its upper handles and the
// closed hand move about the same hub while the sleeve flexes at the cuff.
function wheelBand(){
  for(let y=0;y<H;y++)for(let x=135;x<=234;x++){
    const u=(x-191)/33,v=(y-90)/39,d=sqrt(u*u+v*v)
    const back=sqrt((u-.09)**2+v*v)
    const shine=sin((u*2+v*1.23)*4)*.5+sin(y*2)*.06
    if(back>.84&&back<1.14)dot(x,y,ink)
    if(back>.88&&back<1.1)dot(x,y,wood[2])
    if(d>.84&&d<=1.14)dot(x,y,ink)
    if(d>.89&&d<=1.11)dot(x,y,wood[d>1.07?7:d>1.02?5:d>.975?4:d>.93?3:5])
    if(d>1.075&&d<=1.11)dot(x,y,shine>0?metal[6]:snow[4])
    if(d>.988&&d<=1.016&&shine>0)dot(x,y,wood[6])
    if(d>.91&&d<=.94&&shine<0)dot(x,y,wood[7])
    if(d>.94&&d<1.075&&(x*17+y*11)%31<2)dot(x,y,wood[3])
    if(d>1.04&&d<1.09&&x%13<3)dot(x,y,snow[4])
  }
}
function wheel(t,band){
  const turn=.042*sin(t*1.6)+.015*cos(t*3.6)
  const c=191,h=90
  for(let j=-2;j<=2;j++){
    const a=j*PI/4+turn,u=33*sin(a),v=-39*cos(a)
    const b1=r(c+u*1.425),b2=r(h+v*1.425)
    const shine=u<0?1:-1
    stroke(c,h,b1,b2,ink,7)
    stroke(c,h,b1,b2,wood[4],5)
    stroke(c+shine,h,b1+shine,b2,wood[2],2)
    stroke(c-shine,h,b1-shine,b2,wood[7],1)
    for(let n=0;n<2;n++){
      const x=r(c+u*(.77+n*.43)),y=r(h+v*(.77+n*.43))
      oval(x,y,4,4,ink);oval(x,y,3,3,wood[4])
      box(x-3,y-1,7,2,metal[5]);dot(x-2,y-1,metal[7])
    }
    oval(b1,b2,4,4,ink);oval(b1,b2-1,3,3,wood[5])
    oval(b1+1,b2,2,2,wood[3])
    box(b1-2,b2-3,4,1,wood[8]);dot(b1-2,b2-2,snow[5])
  }
  place(band)
  for(let j=-1;j<=1;j++){
    const a=j*PI/4+turn
    const x=r(c+33*sin(a)),y=r(h-39*cos(a))
    oval(x,y,4,4,wood[2]);oval(x,y,3,3,metal[3])
    oval(x,y,2,2,metal[5]);box(x-1,y-2,2,1,metal[7])
    box(x-1,y,3,1,metal[1])
  }
  oval(c,h,15,14,ink);oval(c,h,14,13,metal[4])
  oval(c,h,13,12,metal[6]);oval(c,h,12,11,metal[2])
  oval(c,h,10,9,wood[4]);oval(c,h,8,8,ink)
  const a=turn-PI/4
  return [r(c+40*sin(a)),r(h-47*cos(a))]
}
function sleeve(x,y){
  // A heavy sleeve, rolled back to a pale linen cuff.
  fill(ink,91,76,94,63,101,56,110,54,117,56,123,62,x-19,y+7,x-11,y+11,x-20,81,83,82)
  fill(oil[2],94,75,95,64,103,56,111,55,118,58,123,64,x-18,y+9,x-13,y+12,x-23,82,87,82)
  fill(oil[5],96,72,97,63,103,57,111,55,117,58,122,65,117,73,113,79,111,73,105,74,102,80,92,80)
  fill(oil[7],98,64,103,58,109,55,115,57,105,61,100,68)
  path(oil[8],1,96,64,102,58,110,55,115,57)
  path(oil[9],1,104,57,110,55,112,56)
  fill(oil[3],96,77,102,69,112,61,114,61,111,65,109,69,103,75,100,76)
  fill(oil[4],107,76,113,67,119,62,120,67,117,69,116,76,113,80)
  fill(oil[1],115,80,120,69,120,77,125,70,123,80)
  path(oil[6],2,101,72,106,66,115,60)
  path(oil[6],1,97,77,103,72)
  path(oil[8],1,110,65,116,60,119,61)
  path(oil[7],1,108,71,114,67,115,65)
  path(oil[4],1,95,65,94,70,91,75)
  // Forearm and a wrap of stout canvas.
  fill(ink,119,71,133,64,x-11,y-3,x-8,y-2,x-3,y+8,132,85,115,83)
  fill(skin[2],120,72,132,66,x-10,y-1,x-5,y+8,132,82)
  fill(skin[4],120,72,135,64,x-10,y-1,x-6,y+6,130,81)
  fill(skin[6],124,70,135,64,x-10,y-1,x-7,y+3,140,71,131,77)
  path(skin[8],1,135,64,x-10,y-1)
  path(skin[7],1,135,66,x-9,y+1)
  // A rolled sleeve gathered at the elbow.
  fill(skin[1],106,83,112,75,113,71,117,70,117,66,121,65,124,61,129,62,137,68,137,71,140,74,138,78,135,79,134,83)
  fill(skin[5],108,83,113,75,115,72,118,71,118,67,124,63,128,63,136,68,136,70,139,74,137,77,131,82)
  fill(skin[8],109,83,115,73,119,72,119,68,124,63,128,63,135,68,135,71,138,74,137,76,120,82)
  fill(skin[7],112,78,117,71,124,71,130,76,125,74,122,74,126,78)
  path(skin[4],1,114,74,119,73,123,75,128,80)
  path(skin[4],1,117,70,122,69,126,71,130,75,131,78)
  path(skin[6],2,121,67,125,66,130,69,135,76,136,76)
  path(skin[4],1,121,65,126,66,130,68,133,72,136,73)
  path(skin[9],1,124,62,129,63,133,67,135,67)
  path(skin[9],1,120,70,125,69,127,71)
  path(skin[9],1,115,73,117,73,120,75,121,77)
  path(skin[3],2,137,72,138,75,135,78,133,78,131,81)
  path(wood[2],2,109,80,112,74,116,71,117,66,121,65,123,62)
  path(oil[6],1,109,78,110,74,114,71,116,66,120,64)
  // A fist closed around the peg. Each finger disappears behind the wood.
  stamp(x-13,y-8,`..........AA
........AAHHA
......AAHHGGFA
.....AGIIGFFFAA
....AGHHGFEGGGFA
...AFGIGGFFHHGFFA
..AGHHGGFEGGFEEFA
.AGHGGFEGGEEEGGEFA
AGGFGHHGFFEDEGGFEA
GGFFGGGFEEEDEFFFDA
GFFFGFFEDDDCDEEDCA
FFFFEEEDCCDCBCDCAA
FFEEEEDDBCCCBBAA
EEEEEDDCCBBCBAA
DEEDDCBBBAAAA
DDCCAABAAA
CCAA`)
  path(skin[6],1,x-11,y+2,x-7,y+1,x-4,y-2)
  path(skin[4],1,x-10,y+3,x-6,y+2,x-3,y)
  path(skin[2],1,x-9,y+6,x-5,y+4,x-2,y+4)
  stamp(x-10,y-7,`......AA
....AAHEA
...AIIHHEA
..EHIGEEDAA
.GGHHDCGHGGA
.FFFDBFIFGEFA
.EECBFGGDCBEFA
..DEEFDDCHFGFA
...DDCCEEECDEA
...BBCCDDCGEEA
...BBBADCEEEDA
......ABBDDDA`)
  path(wood[2],2,x-19,y+2,x-16,y+5,x-13,y+11)
  path(wood[4],1,x-18,y+1,x-15,y+4,x-12,y+10)
  path(metal[5],1,x-19,y+1,x-15,y+5)
  dot(x-16,y+4,snow[5])
  path(skin[8],1,x-23,y+6,x-20,y+4)
  for(const [u,v] of [[95,66],[99,63],[83,64],[111,59],[114,65],[73,71],[64,75]]){
    dot(u,v,oil[9]);dot(u,v+1,oil[7]);dot(u-1,v+2,oil[3])
  }
}
function crossing(){
  const sky=layer(gale)
  const rig=layer(rigging),people=layer(ferryPassengers)
  const body=layer(()=>{shoulder();pilotHood();pilotFace();pilotHair();muffler()})
  const band=layer(wheelBand)
  const live=new Uint32Array(W*H)
  return t=>{
    buf.set(sky)
    breakers(t);rain(t,false)
    place(rig);shipLight(t)
    place(people)
    glow(20,39,22,.18+.02*cos(t*4),metal[5])
    for(let i=0;i<3;i++){
      const q=(t*.56+i/3)%1
      const x=60+19*i,y=19-i*3+q*q*35
      if(q<.79)dot(x-4*q,y,squall[8])
    }
    streaming(t)
    const out=buf
    buf=live
    buf.set(body)
    pilotBlink(t);whistle(t)
    buf=out
    place(live,r(sin(t*2.3)*.73),r(.45+.38*cos(t*1.6)))
    const [x,y]=wheel(t,band)
    sleeve(x,y)
    rain(t,true)
    margins(blue[0],.31)
  }
}

// The submerged watch. A damaged bronze shell, fresh tips of coral,
// a few live limpets and a pale, moving light behind the bars.
const deep=inks('03091c 06192c 08273f 073855 085070 0d6e86 158d9c 25afae 4dd2ca 99f4dc')
const spirit=inks('031126 062139 063847 075664 09838a 09b4ba 22e0d4 68fff1 b8fff5 f7fffd')
const copper=inks('111329 291c29 41262b 663228 8a4729 b5672f dc9141 f6bf63 f7df92 fef5cd')
const verdigris=inks('0c2030 153141 22484a 2e6261 43867a 6ea480 a7cc98 e4edc8')
const rust=inks('101125 221825 36202a 502830 733933 9b5039 c96a3c ec984a')
const reef=inks('231533 441a39 742043 a02b4a d23a51 e7585a ff8b69 ffd39a')
const shell=inks('172037 243142 414e5c 606776 858478 a9ad8c d3dcbc f6fdd3')
const chainSteel=inks('040d21 0b1429 151f36 1b314b 27445e 305d71 4a8294 79a9ac ace3d6 eaffeb')
function grit(x,y){
  let n=(x*3719+y*93859)^((x*y+11)*48397)
  n=Math.imul(n^(n>>>5),0x2c1b3c6d)
  return (n^(n>>>12))&255
}
function stud(x,y){
  oval(x,y,2,2,copper[1]);box(x-1,y-1,3,3,copper[4])
  box(x-1,y-1,3,1,copper[7]);dot(x+1,y-1,spirit[8])
  dot(x,y,copper[2]);dot(x-1,y+1,copper[6])
}
function barnacles(x,y){
  stamp(x,y,`.....522
....67532
...75..632
...62.4521
...456661
.75345431
73.64421
6354342.64
356421.7.4
.4321..453
..22....2`,keys(shell))
}
function coralBranch(x,y,flip=false,size=1){
  // A branch thickens where each growth fork joins the last.
  const limbs=[
    [4,10,22,10,16,8,12,9,7],
    [3,10,17,15,12,15,8,18,5],
    [2,15,12,20,10,22,6],
    [2,17,10,18,8,18,7],
    [2,8,13,4,10,3,6],
    [2,8,12,6,7,7,4],
    [2,9,8,11,5,11,0],
    [2,10,4,8,3,8,1],
    [2,10,19,4,16,3,13,0,12],
    [1,7,17,5,14,6,12],
    [1,14,12,13,8,14,5],
    [1,10,8,13,6,14,2]
  ]
  for(let layer=0;layer<3;layer++)for(const [w,...points] of limbs){
    const width=max(1,r([w+1,w,max(1,w-1)][layer]*size))
    for(let i=2;i<points.length;i+=2){
      const c=reef[layer===0?1:layer===1?3:w>2?4:5]
      const a=flip?-size:size
      stroke(x+a*points[i-2],y+size*points[i-1]-layer*.44,x+a*points[i],y+size*points[i+1]-layer*.44,c,width)
    }
    if(layer===2){
      const n=points.length
      dot(x+(flip?-size:size)*points[n-2],y+size*points[n-1]-1,reef[7])
    }
  }
}
function divingBell(){
  // The rear flange still shows the hammering of the armorer.
  oval(92,31,30,29,ink)
  for(let y=3;y<=56;y++)for(let x=63;x<=121;x++){
    const u=(x-92)/29,v=(y-30)/28,d=u*u+v*v
    if(d>1)continue
    const light=.47*u-.78*v+.22*sqrt(1-d)
    const cut=grit(x,y),patch=grit(x>>2,y>>2)
    let index=min(7,max(1,r(3.2+light*3.6+((cut&7)-4)*.1)))
    let c=copper[index]
    if(cut>222||patch>224&&cut>105)c=rust[min(7,index+(cut%3)-1)]
    if((cut<22&&patch>60)||(patch<33&&cut<190))c=verdigris[max(1,index-1)]
    if(d>.89)c=v<-.32?spirit[6]:copper[1]
    if(d>.94&&v<-.48)c=spirit[8]
    dot(x,y,c)
  }
  path(copper[2],2,74,37,77,20,83,11,91,6,100,5)
  path(copper[6],1,74,34,78,19,84,11,93,6)
  path(copper[7],1,79,17,84,10,90,7)
  path(spirit[8],1,82,8,88,5,92,4)
  // Heavy corrugated hose and a round side fitting.
  path(ink,11,38,54,47,38,56,31,69,30)
  path(copper[2],8,38,54,47,38,56,31,69,30)
  path(verdigris[3],4,38,53,46,38,56,30,69,29)
  for(let i=0;i<7;i++){
    const x=44+i*3,y=r(40-i*1.5)
    stroke(x,y-4,x+4,y+1,ink,3)
    stroke(x,y-4,x+4,y+1,copper[4],2)
    dot(x,y-4,copper[7])
  }
  oval(66,28,7,10,ink);oval(66,28,6,9,copper[5])
  oval(67,28,6,8,copper[3]);oval(66,27,5,7,copper[7])
  oval(66,28,4,7,ink);oval(65,29,3,5,verdigris[2])
  path(spirit[8],1,62,21,65,19,68,20)
  for(let i=0;i<3;i++)box(63,26+i*3,6,1,copper[4])
  path(copper[5],1,67,24,66,28,67,33)
  path(verdigris[2],2,60,31,54,34,52,37,50,43)
  // Brass collar. A blue rim along the upper lip is lit from above.
  fill(ink,59,31,76,41,109,48,121,47,116,65,105,68,69,58,53,52)
  fill(copper[2],59,34,76,42,109,49,119,49,114,63,106,66,69,57,54,51)
  path(copper[5],3,59,35,66,40,79,45,100,50,118,50)
  path(copper[7],1,59,34,65,39,78,44,99,49,117,50)
  path(verdigris[3],3,58,43,71,50,94,55,114,56)
  path(copper[6],4,55,48,68,54,92,60,110,62)
  path(copper[3],1,55,49,68,55,93,61,111,63)
  path(copper[8],1,55,47,69,53,92,59,111,61)
  for(const [x,y] of [[66,46],[77,51],[91,54],[106,56],[77,27],[82,16],[75,36]])stud(x,y)
  path(copper[2],2,62,40,70,44,78,47,92,51)
  for(let i=0;i<11;i++){
    const x=61+i*4,y=r(40+14*sin(i*.128))
    if(i%3)box(x,y,2,3,copper[4])
    dot(x+1,y,copper[7])
  }
  path(verdigris[3],1,67,51,72,53,82,56,91,57)
  path(copper[7],1,63,39,72,43,78,44)
  // Glass seat and the chipped rim of the hatch.
  oval(102,31,21,23,ink)
  oval(102,30,20,22,copper[3])
  oval(103,29,20,21,copper[6])
  for(let j=-21;j<=21;j++)for(let i=-20;i<=20;i++){
    const d=(i/20)**2+(j/21)**2
    if(d<.58||d>1)continue
    const x=103+i,y=29+j,noise=grit(x,y)
    const f=sin((i+j)*.23)
    let c=copper[max(2,min(8,r(5-j*.09+i*.04+f*1.2)))]
    if(d>.87||d<.67)c=copper[j<0?8:5]
    if(noise<42)c=copper[3]
    if(noise>239)c=verdigris[j<0?5:3]
    dot(x,y,c)
  }
  for(let i=0;i<10;i++){
    const a=Math.PI*.2*i+.24
    const x=r(103+18*cos(a)),y=r(29+19*sin(a))
    oval(x,y,1,1,copper[2]);dot(x,y,copper[5]);dot(x,y-1,copper[8])
  }
  path(spirit[9],1,94,11,99,8,107,8,112,10)
  path(copper[8],1,85,29,86,23,88,21)
  oval(103,29,16,17,ink)
  // Coral and limpets have rooted in the old hoses.
  coralBranch(114,27,false,.69)
  coralBranch(48,2,false,.92)
  path(reef[2],3,56,21,54,11,49,10,47,5)
  path(reef[4],2,55,16,53,12,49,10,47,5)
  path(reef[5],1,55,15,52,12,48,11,44,11,42,8)
  dot(46,5,reef[7]);dot(42,8,reef[7])
  path(reef[3],2,58,22,67,19,68,17)
  path(reef[5],1,58,21,65,19,67,17)
  barnacles(55,17)
  barnacles(68,11)
  barnacles(75,5)
  barnacles(56,27)
}
function visor(t){
  // Distorted lamplight. The old flame is almost out.
  const power=(.5+.5*sin(2*t))**3
  for(let j=-15;j<=15;j++)for(let i=-15;i<=15;i++){
    const v=i*i/211+j*j/244
    if(v>1)continue
    const flicker=sin(j*.3+t*2.2)*1.6
    const w=i+flicker
    const hot=max(0,1-w*w/140-(j-4)*(j-4)/130)
    const light=1+(1-v)*1.9+(4.8+power*1.1)*hot
    dot(103+i,29+j,spirit[min(8,r(light))])
  }
  for(let i=0;i<3;i++){
    for(let j=0;j<14;j++){
      const u=r(98+i*5+sin(j*.52+t*2+i*1.2)*(1+j*.15))
      const y=37-j-r((2+i)*sin(t*1.7+i*.84))
      dot(u,y,spirit[8-floor(j*.21)])
      if(j<7)dot(u+1,y,spirit[8-floor(j*.29)])
    }
  }
  path(spirit[6],1,91,25,93,20,97,17)
  path(spirit[7],1,95,19,98,17,103,16)
  path(spirit[5],1,111,40,115,36,116,33)
  oval(103,33,3,2,spirit[9])
  glow(103,32,23,.25+.07*power,spirit[6])
  glow(103,32,10,.45+.22*power,spirit[8])
  // The cage projects a little toward the viewer in its middle.
  for(let j of [-6,6]){
    const a=103+j,b=29+j
    path(ink,3,a+4,14,a,29,a-3,44)
    path(copper[4],2,a+4,14,a,29,a-3,44)
    path(verdigris[5],1,a+4,15,a,29,a-3,43)
    path(ink,3,90,b-4,103,b,116,b+3)
    path(copper[4],2,90,b-4,103,b,116,b+3)
    path(copper[7],1,89,b-5,103,b-1,117,b+2)
    dot(a,b,spirit[7])
  }
  for(let j=0;j<2;j++)for(let i=0;i<2;i++){
    const x=98+12*i-j*3,y=21+3*i+j*12
    box(x,y-1,2,2,copper[6]);dot(x,y-1,spirit[8])
  }
  glow(103,32,13,.13+.06*power,spirit[7])
  glow(103,32,7,.38+.16*power,spirit[9])
  for(let i=0;i<9;i++){
    const a=(i*.31+t*.37)%1,x=98+i%5*2+sin(i+t*2)
    if(a<.7)dot(x,35-18*a,spirit[7])
  }
}

// Hauling links alternate broadside and edge-on. The near side of each
// iron loop passes in front of the ends of both adjacent links.
function ferryChain(dx,dy){
  const c=.882,s=-.471
  for(let side=0;side<2;side++){
    for(let i=-2+side;i<=14;i+=2){
      const x=98+i*12.2+dx,y=77-i*6.52+dy
      for(let j=-13;j<=13;j++)for(let k=-14;k<=14;k++){
        const a=k*c+j*s,b=j*c-k*s
        const f=max(0,abs(a)-(side?6.4:4.3))
        const d=sqrt(f*f+b*b)
        const v=d-(side?1.2:4.55)
        if(v>2.65||v< -2.65)continue
        const rusted=grit(i*10+k,j)
        const facing=side?b:b*v/max(1,d)
        let tone=facing<-.5?5:facing>.7?2:3
        if(facing<-1.1)tone++
        if(facing< -1.4&&k%5<3)tone++
        if(side&&abs(a)>6.5)tone-=2
        if(!side&&b<-1&&v>0)tone++
        let color=chainSteel[max(1,min(8,tone))]
        if(rusted<47&&tone<5)color=rust[3+rusted%4]
        if((i+j+2*k)%9===2&&b>1&&tone>2)color=copper[4]
        if(b< -1&&v< -1.2&&tone<5)color=rust[4]
        if(rusted>230&&tone>=5)color=chainSteel[8]
        if(abs(v)>1.75)color=ink
        dot(x+k,y+j,color)
      }
    }
  }
}

const glove={...keys(chainSteel),...keys(copper,'abcdefghijklmnopqrstuvwxyz'),...keys(verdigris,'ABCDEFGH'),'#':ink}
const indexPlate=`...####
..#8987##
.#8676665#
#76565444g#
#6545443efg#
#75454cehdb#
.#454dgfb334#
..#34edb4565#
...##1356664#
....#4555443#
....#3544442#
.....#243225#
......#245543#
.......#44432#
........#3211#
.........####`
const middlePlate=`..####
.#89876#
#8656655#
#76565544#
#655545344#
#544442dff#
.#435dfgc32#
..#24edc345#
...#b233655#
...#3455655#
....#554544#
....#244422#
.....#323443#
......#35543#
.......#4321#
........#212#
.........###`
const lastPlate=`..####
.#87666#
#8565f54#
#6555544#
#46445cf#
.#334edc2#
.#b3cb355#
..#b24455#
...#244443#
....#24313#
.....#3343#
......#322#
.......###`
function farArm(){
  // Bent elbow behind the chain. The brass seals keep the water out.
  fill(ink,148,82,154,65,161,55,169,39,174,31,194,28,191,54,184,73,181,83)
  fill(deep[2],150,81,156,65,164,55,171,39,175,36,193,31,188,56,180,81)
  fill(chainSteel[3],162,62,167,48,175,34,182,32,171,68,164,81,161,79)
  path(deep[2],12,170,66,157,76,145,82)
  oval(168,73,15,18,ink)
  oval(168,73,14,17,deep[2])
  for(let j=3;j>=0;j--){
    const x=171-j*5,y=42+10*j
    path(ink,10,x,y,x+6,y+6,x+15,y+8,x+18,y+7)
    path(chainSteel[3],7,x,y,x+6,y+6,x+15,y+8,x+18,y+7)
    path(verdigris[2],4,x,y-2,x+7,y+4,x+12,y+6)
    path(chainSteel[5],2,x,y-3,x+4,y+2)
    path(copper[3],3,x-1,y+1,x+6,y+8,x+15,y+10,x+18,y+9)
    path(copper[5],1,x-1,y+1,x+6,y+7,x+15,y+9,x+18,y+8)
    dot(x+4,y+5,copper[8]);dot(x+10,y+7,copper[7])
    dot(x+15,y+6,chainSteel[5])
    path(chainSteel[5],1,x+3,y+2,x+7,y+5,x+11,y+5)
    path(verdigris[3],1,x+8,y+4,x+15,y+6)
    dot(x+14,y+7,copper[6])
    dot(x+9,y+3,copper[5])
    stud(x+1,y+2)
  }
  barnacles(163,57)
  oval(184,34,13,12,ink)
  barnacles(163,57)
  oval(184,34,12,11,chainSteel[2])
  oval(183,33,11,11,chainSteel[4])
  path(ink,5,175,41,187,44,195,38,198,31)
  path(chainSteel[3],3,175,41,187,44,194,38,197,31)
  path(chainSteel[5],1,190,42,195,35,197,31)
}
function farGrip(){
  stamp(183,16,lastPlate,glove)
  stamp(178,19,middlePlate,glove)
  stamp(172,22,indexPlate,glove)
  stamp(168,27,lastPlate,glove)
  // A thumb closed over the first two fingers.
  stamp(179,30,`..........###
.........#564#
.......##64552#
.....##5434452#
...##654444442#
..#75544333342#
.#85543cbb333#
#76544efdca21#
#5453fc3122#
#344db22###
.###2###`,glove)
  dot(175,43,copper[6]);dot(179,45,copper[5])
  path(copper[5],1,175,41,181,44,187,44)
  path(chainSteel[6],1,190,42,194,39,196,34)
  dot(185,42,copper[3]);dot(191,33,copper[5])
}
function nearArm(){
  // Foreshortened gauntlet from the pauldron to the first chain link.
  fill(ink,35,81,51,63,73,59,101,52,115,48,124,45,135,58,122,67,103,84)
  fill(chainSteel[2],39,81,57,64,75,60,101,54,115,50,123,48,129,60,102,84)
  fill(chainSteel[4],60,76,76,61,102,54,118,48,123,50,118,58,109,69,81,78)
  fill(chainSteel[6],80,61,104,53,113,53,98,57,81,66)
  fill(verdigris[2],44,81,57,66,72,60,67,70,60,79)
  path(ink,4,44,81,57,67,66,63,74,61)
  path(copper[4],2,44,81,57,67,66,63,74,61)
  path(copper[6],1,45,79,56,67,67,62,74,61)
  for(let i=0;i<3;i++){
    const x=51+i*7,y=77-i*5
    path(ink,4,x,y,x+2,y+7,x+4,y+13)
    path(verdigris[3],2,x-1,y,x+1,y+8,x+4,y+13)
    path(chainSteel[6],1,x,y,x+2,y+5)
    dot(x,y,copper[6])
  }
  for(let i=0;i<4;i++){
    const x=71+8*i,y=63-2*i
    path(ink,7,x+4,y,x,y+9,x+4,y+19)
    path(verdigris[2],5,x+4,y,x,y+9,x+4,y+19)
    path(chainSteel[4],2,x+4,y-1,x,y+9,x+4,y+19)
    path(chainSteel[6],1,x+4,y-2,x+1,y+4,x,y+8)
    path(chainSteel[2],1,x+2,y+8,x+4,y+15)
  }
  for(let j=0;j<2;j++){
    const x=78+j*23,y=59-j*5
    path(ink,8,x+5,y,x,y+6,x-1,y+14,x+4,y+22)
    path(copper[3],6,x+5,y,x,y+6,x-1,y+14,x+4,y+22)
    path(copper[5],4,x+5,y,x,y+6,x-1,y+14,x+4,y+22)
    path(copper[7],1,x+5,y-2,x-1,y+5,x-2,y+14,x+2,y+21)
    path(copper[2],1,x+6,y-1,x+2,y+6,x+1,y+13,x+5,y+21)
    stud(x,y+10)
    dot(x+2,y+1,spirit[9]);dot(x-1,y+16,verdigris[4])
  }
  barnacles(93,60)
  // Heel of the palm and the curled thumb behind the chain.
  fill(ink,107,63,111,53,121,46,135,45,145,46,148,53,145,60,134,65,122,67)
  fill(chainSteel[3],108,63,113,52,121,47,135,46,144,47,147,53,142,59,134,63,123,65)
  path(chainSteel[5],2,145,50,143,57,136,61,129,63)
  path(copper[4],1,146,51,141,58,137,59)
}
function nearGrip(){
  // The iron knuckles wrap over the top of the link.
  fill(ink,105,60,108,54,116,48,128,41,137,41,137,51,123,66,112,66)
  fill(chainSteel[3],105,60,109,54,116,49,128,43,135,42,131,54,120,65,112,65)
  fill(chainSteel[4],106,58,111,53,120,47,131,42,129,47,119,58,116,63)
  path(chainSteel[6],2,108,55,117,48,128,43)
  path(chainSteel[8],1,109,54,115,49,120,47,129,42,134,42)
  path(copper[5],2,109,57,113,62,116,63)
  path(copper[2],2,111,56,117,60)
  stamp(129,42,indexPlate,glove)
  stamp(123,45,middlePlate,glove)
  stamp(117,49,middlePlate,glove)
  stamp(112,53,lastPlate,glove)
  for(let j=0;j<4;j++){
    const x=115+j*6,y=54-r(j*3.5)
    dot(x,y,spirit[9]);dot(x+1,y+1,chainSteel[8])
    dot(x+4,y+3,copper[4]);dot(x+3,y+5,copper[6])
    dot(x+7,y+9,copper[3])
  }
  path(chainSteel[5],2,107,57,109,53,114,50,122,46)
  path(copper[7],1,110,54,114,50,117,49)

}

const tattered=inks('071328 0d1e36 122a45 214463 346281 498ba1 63aebe 95d1d1')
const fray=inks('100d24 29132e 3f1e3e 602a4a 863451 ad4855 c35a64 ec8585')
const weed=inks('0b1930 153042 16444c 245953 397057 659767 8cbc74 b3d58a')
function ribbon(t,x,y,len,drop,spread,n,palette){
  const a=t*1.63+n*2.3
  for(let i=0;i<len;i++){
    const f=i/len,v=sin(a-f*8)
    const cx=x-i,cy=r(y+drop*f+v*f*5+sin(3*f-a*.7)*f*3)
    const h=r((spread+v)*(1-f**2.5))
    for(let k=-h;k<=h;k++){
      const noise=grit(i,k+n)
      if(f>.5&&noise<75*(f-.5))continue
      const edge=k===-h
      const d=sin(f*10-a)+sin(k*2+n)
      const c=edge?5+noise%2:k===h?0:min(5,max(1,2+r(d)+(k<0)))
      dot(cx,cy+k,palette[c])
    }
    if(h>1&&grit(i,n)<64)box(cx,cy+h,1,2+grit(i,n)%4,palette[2])
  }
}
function drapery(t){
  ribbon(t,66,30,56,-10,1.7,1,tattered)
  ribbon(t,62,34,68,-19,1.5,2,weed)
  ribbon(t,62,34,52,-25,1.2,3,weed)
  ribbon(t,61,31,58,-21,1.5,4,weed)
  ribbon(t,58,44,68,26,7,1,tattered)
  ribbon(t,54,38,51,-2,3,3,fray)
  ribbon(t,55,42,64,12,4,4,tattered)
  ribbon(t,52,52,63,30,10,5,tattered)
  ribbon(t,63,57,67,-3,3,6,fray)
  ribbon(t,171,55,34,30,4,1,tattered)
  ribbon(t,171,56,23,31,4,6,fray)
  ribbon(t,186,47,27,37,3,1,tattered)
}
function hauberk(){
  fill(ink,11,80,24,55,43,40,65,33,95,41,123,60,150,83)
  fill(tattered[2],18,81,32,55,48,41,68,37,108,56,142,83)
  fill(tattered[4],84,60,107,65,122,81,103,81)
  fill(tattered[2],95,64,126,68,145,85,104,85)
  path(tattered[4],2,123,69,132,73,143,80)
  path(copper[3],2,101,65,124,71,134,77,137,81)
  path(copper[5],1,123,73,128,74,133,78)
  stud(130,75)
  // Rounded steel shoulder and the overlapping arcs of a pauldron.
  oval(51,61,25,21,ink)
  oval(51,61,23,20,tattered[2])
  for(let j=0;j<33;j++)for(let i=0;i<44;i++){
    const u=(i-22)/22,v=(j-20)/19
    if(u*u+v*v>1)continue
    const a=grit(i,j)
    const level=min(7,max(1,r(2-3*v+u*.51+(a%4-2)*.24)))
    dot(29+i,41+j,a<31?verdigris[level]:chainSteel[level])
  }
  path(ink,6,31,54,37,47,46,43,57,43,68,49,73,56,75,64)
  path(copper[4],4,31,54,37,47,46,43,57,43,68,49,73,56,75,64)
  path(copper[7],1,30,54,36,47,46,42,57,42,68,48,74,56)
  path(verdigris[3],2,31,60,38,52,49,48,60,50,70,58)
  path(chainSteel[6],1,32,58,38,51,49,47,59,49,69,56)
  path(copper[2],4,29,70,39,62,47,60,59,61,69,64,71,67)
  path(copper[5],2,29,69,39,61,47,59,59,60,69,63)
  for(const [x,y] of [[37,55],[52,50],[65,55],[32,70],[49,63],[62,65]])stud(x,y)
  barnacles(32,44);barnacles(42,43)
}
function reefGrowth(t){
  ribbon(t,56,59,65,16,5,7,tattered)
  ribbon(t,52,55,56,-11,2,8,fray)
  ribbon(t,63,63,48,23,4,9,fray)
}
function shoulderGrowth(){
  coralBranch(28,54,false,.74)
  coralBranch(23,46,true,.56)
  barnacles(12,54)
  barnacles(53,60)
  barnacles(59,67)
}

function tornCuff(t){
  // The last ruined strips of a keeper's cloak still cling to the seals.
  ribbon(t,75,62,39,21,3,4,fray)
  ribbon(t,70,67,39,22,2,2,tattered)
  ribbon(t,171,55,27,27,3,3,tattered)
  ribbon(t,175,53,17,31,2,1,tattered)
  ribbon(t,174,58,24,26,2,3,fray)
}
function wristGrowth(){
  path(reef[2],3,72,70,70,65,75,60,76,57)
  path(reef[4],2,71,70,69,65,73,61,76,57)
  path(reef[3],2,72,70,67,68,63,66,62,62)
  path(reef[4],1,70,68,66,66,62,65,61,61)
  path(reef[4],1,64,66,67,62,67,60)
  dot(76,56,reef[6]);dot(61,61,reef[6]);dot(67,60,reef[6])
  path(copper[5],1,73,62,70,68,69,72)
  dot(71,65,copper[7]);dot(73,64,copper[4])
  barnacles(67,66)
  barnacles(60,71)
}

// A wreck rests at the back of the sound, just inside the depth where
// sunlight can reach. The slanted yards are visible through the schools.
function hulk(){
  const shade=deep[1],edge=deep[3]
  fill(shade,171,73,184,71,203,70,227,63,246,51,247,65,229,77,196,85,183,84)
  fill(deep[1],179,77,216,72,234,64,244,56,230,74,191,85)
  path(edge,1,194,73,220,67,237,59)
  stroke(203,68,240,51,shade,2)
  for(const [x,y,h] of [[225,65,33],[207,70,25]]){
    const u=x-r(h*.33),v=y-h
    stroke(x,y,u,v,shade,2)
    stroke(x-1,y,u-1,v,edge)
    stroke(u-11,v+8,u+12,v+1,shade)
    stroke(u-7,v+17,u+13,v+9,shade,2)
    stroke(x+10,y-4,u,v+4,shade);stroke(x-13,y+2,u,v+6,shade)
    path(shade,1,u-10,v+8,u-8,v+14,u-4,v+18,u-3,v+22)
    path(shade,1,u+10,v+2,u+6,v+7,u+10,v+10)
    for(let i=1;i<=9;i++){
      const off=r(2.7*sin(i*.54)+2+sin(i*6))
      box(u+i,v+5-floor(i*.28),1,off,shade)
    }
  }
  for(let i=0;i<10;i++){
    const x=195+i*4,y=73-r((x-195)*.28)
    box(x,y-3,1,4,shade)
    box(x+1,y,2,1,edge)
  }
  for(let i=0;i<15;i++){
    const x=176+i*5
    oval(x,79,4,1+i*19%5,deep[1])
  }
}
function seabed(){
  for(let y=0;y<H;y++){
    const c=mix(deep[4],deep[1],y/H)
    box(0,y,W,1,c)
  }
  glow(144,1,127,.65,deep[7])
  glow(28,25,59,.47,deep[2])
  for(let i=0;i<42;i++){
    const x=i*53%253
    oval(x,1,r(7+4*sin(i)),2+i%5,deep[4+i%3])
  }
  hulk()
  glow(151,2,99,.6,spirit[6])
  glow(175,1,71,.45,deep[7])
  glow(156,0,34,.41,spirit[7])
  glow(212,49,55,.19,deep[6])
}
function godray(origin,lean,w,depth,a,c){
  for(let j=0;j<depth;j++){
    const f=j/depth,x=origin+lean*j,d=w*(1+f*.46)
    const value=(1-f)*a
    for(let i=max(0,ceil(x-d));i<=min(W-1,x+d);i++){
      const n=i+j*W
      buf[n]=mix(buf[n],c,value*(1-.42*abs(i-x)/d))
    }
  }
}
function above(t){
  for(let i=0;i<20;i++){
    const x=124+(49*i)%104
    const lean=(x-194)*.008-.12+sin(t*.38+i*.07)*.17
    const a=(i%4===1?.38:.23)*(.71+sin(i*6+t)*.26)
    const w=i%3?1+i%5:8+i%6
    godray(x+r(2*sin(t*.64+i)),lean,w,53+7*(i%5),a,spirit[8])
  }
  for(let j=0;j<130;j++){
    const x=4+j*172.7%244+sin(t*1.5+j)*5
    const y=2+(j*5)%6+r(sin(t*1.3+j)*2)
    const shine=sin(t*2+j*4)*.5+.5
    const lit=x>119&&x<200
    box(x,y,2+j%8,1,lit?spirit[5+r(shine*3)]:deep[4+r(shine*2)])
  }
  for(let i=0;i<30;i++){
    const x=129+i*31%61
    const y=1+i*17%7
    if(sin(t*1.9+i*7)>.37)box(x+sin(t*2+i),y,1+i%5,1,spirit[9])
  }
}
function shoal(t){
  for(let j=0;j<3;j++){
    const base=[43,57,34][j]
    for(let i=0;i<4;i++){
      const x=(i*97-(t*(4+j*2))%277+1371+26*j)%277
      const y=base+3*sin(t+i)+i*1.7
      const c=deep[j===0?5:4]
      box(x,y,6,1,c);box(x+2,y-1,3,1,c)
      dot(x+6,y+sin(t*7+i),c);dot(x+6,y-cos(t*7+i),c)
      if(i%2===0){
        box(x+4,y+4,4,1,c);dot(x+8,y+5,c)
      }
    }
  }
}
function bubbles(t){
  for(let i=0;i<73;i++){
    const x=(i*31.37+sin(t*.75+i)*4+W)%W
    const y=82-(i*47.13+t*(2+i%4))%85
    if(x>50&&x<141)continue
    dot(x,y,deep[i%3+5])
  }
  for(let i=0;i<20;i++){
    const f=(i*.37+t*.19)%1
    const x=(i%3===0?52:i%3===1?117:154)+sin(i*.71+t*1.97)*3+f*7
    const y=45+cos(i*11)*6-f*54
    if(i%3===1&&y>=24)continue
    if(i%6===1){
      const n=r(x)+r(y)*W
      const water=buf[n]||deep[5]
      oval(x,y,2,2,mix(water,deep[2],.48))
      oval(x,y,1,1,mix(water,deep[7],.46))
      dot(x+1,y-1,spirit[8]);dot(x,y-2,spirit[9])
      dot(x-1,y+1,deep[8])
    }else{
      if(i%3)box(x,y,2,2,deep[6]);dot(x+1,y,spirit[8])
    }
  }
}

// Slow pools of sunlight travel over the corroded armour and the moving
// links. A pin of light runs along each upper edge under strain.
function refracted(t){
  for(let i=0;i<5;i++){
    const t0=t*.73+i*4.6
    for(let x=0;x<W;x++){
      const y=r(14+i*16+5*sin(x*.067+t0)+2.8*sin(x*.18-t0*1.1))
      const f=.03+.025*cos(x*.07+t0*1.2)
      for(let k=0;k<5&&y+k<H;k++){
        const n=(y+k)*W+x
        buf[n]=mix(buf[n],spirit[8],k===1?f*2:f)
      }
    }
  }
  for(let x=75;x<W;x++){
    const y=r(121-x*.532+2*sin(t*2.2+x*.31))
    if(y<0||y>=H)continue
    const k=x+y*W,c=buf[k]
    if((c>>8&255)>139)buf[k]=mix(c,spirit[9],.43)
  }
}
function below(){
  const bed=layer(seabed)
  const bell=layer(divingBell),suit=layer(hauberk)
  const gauntlets=layer(()=>{shoulderGrowth();farArm();nearArm();wristGrowth()})
  const fingers=layer(()=>{farGrip();nearGrip()})
  const poses=[-1,0,1,2].map(dx=>{
    const dy=r(-dx*.53)
    return layer(()=>{ferryChain(dx,dy);place(fingers,dx,dy)})
  })
  return t=>{
    buf.set(bed)
    above(t);shoal(t)
    drapery(t)
    place(suit,-6,0)
    place(bell);visor(t)
    reefGrowth(t)
    place(gauntlets)
    ribbon(t,58,53,44,-3,1,3,fray)
    const strain=(.5-.5*cos(t*1.5))**6
    const u=r(1.25*sin(t*1.5)+1.8*strain)
    place(poses[u+1])
    tornCuff(t)
    glow(103,32,40,.1+.04*sin(t*2),spirit[6])
    glow(47,52,59,.17,deep[5])
    glow(184,44,56,.13,deep[6])
    refracted(t)
    bubbles(t)
    margins(deep[0],.4)
  }
}

// First light. Lio is bareheaded now. The brass hoop, copper skin and
// teal scarf are the same ones we saw in the storm.
const coat=inks('121125 1c182e 29213d 322f50 45436a 565989 706e9b 9888a8 bc9aae dfb8b4')
const cheeks=inks('7a2431 ad3335 d64b37 ed5b40 fa7051 ff9067 ffb576')
function keeperHood(){
  fill(ink,119,38,117,26,119,17,123,10,129,6,138,4,145,3,154,5,160,10,164,19,166,25,162,30,159,37,151,44,134,49)
  fill(coat[3],120,36,119,23,122,16,126,10,130,7,138,5,147,4,155,7,160,12,163,20,165,24,159,29,158,36,146,44,129,43)
  fill(coat[5],121,22,125,13,133,7,146,5,153,7,159,13,161,18,154,11,151,11,142,9,132,12)
  fill(coat[7],124,16,130,9,136,7,144,5,155,8,149,8,145,7,137,9)
  path(metal[7],1,123,16,128,10,133,7,142,4,148,4,154,6,156,8)
  path(coat[6],1,155,8,159,12,161,17)
  fill(coat[2],120,24,125,18,138,12,131,19,139,14,151,11,144,16,135,20,132,24,127,26)
  fill(coat[4],126,26,133,19,142,16,149,16,142,22,134,28)
  path(coat[6],2,128,17,134,12,145,9)
  path(coat[3],2,139,7,146,11,151,18,153,25,154,31)
  path(coat[5],1,141,7,147,11,152,19,154,25,155,32)
  fill(coat[2],123,27,134,22,130,28,137,29,149,20,151,26,140,31,144,31,137,35,133,39,138,44,122,41)
  fill(coat[4],154,27,156,16,159,18,161,23,161,28,157,33)
  fill(coat[2],153,32,155,26,160,26,163,23,162,28,158,32,153,37,143,39)
  path(coat[5],1,145,28,150,25,152,23)
  path(coat[4],2,140,36,148,30,156,30)
  path(coat[6],1,145,33,151,30,155,30)
  path(coat[1],3,128,35,135,39,146,37,158,33)
  path(ink,1,126,9,131,6,138,4,146,3,154,5,158,8)
  path(metal[6],1,135,6,140,5,147,4,154,6)
  path(coat[8],1,143,5,148,8,151,11)
  path(coat[2],1,141,6,147,10,152,16,155,24)
  path(coat[7],1,139,7,144,10,149,17,151,21)
  path(coat[4],1,143,6,147,9,151,14)
  for(const [x,y] of [[145,9],[148,12],[151,16],[153,21],[154,25],[154,29]]){
    dot(x,y,metal[4]);dot(x-1,y,metal[5])
  }
  path(coat[2],2,143,31,148,26,153,25)
  path(coat[4],1,151,27,158,25,163,21)
  path(coat[6],1,156,24,161,21)
  path(coat[2],1,131,34,142,28,149,21)
  path(coat[5],1,132,29,139,26,145,21)
  path(coat[4],1,146,21,148,18)
  path(coat[3],2,134,36,142,31,144,31)
  path(metal[5],1,129,9,133,7,137,6)
  box(139,5,3,1,metal[7])
}
function pilotLocks(){
  // Loose hair, wind from the water and a strip of reflected sunrise.
  fill(hair[0],73,46,77,38,83,33,84,24,89,17,96,13,98,11,104,8,110,7,115,9,121,8,127,11,130,19,130,34,114,46,96,52,82,50)
  fill(hair[2],77,45,81,38,88,31,87,24,92,18,98,15,103,10,111,8,116,10,122,10,126,12,120,13,111,13,97,23,90,37,89,44)
  fill(hair[4],83,35,89,29,92,20,100,15,106,10,116,10,111,12,105,13,92,24)
  fill(hair[1],83,43,91,33,94,23,100,18,111,12,112,16,102,25,101,35,107,42,93,47,88,46,90,41)
  path(hair[6],1,85,29,88,22,94,16,100,14,106,10,112,9)
  path(metal[6],1,83,32,85,24,88,19,94,14,102,11,110,7,116,9)
  path(white,1,88,18,91,16,96,14,101,12)
  path(hair[4],2,96,22,100,17,106,14)
  path(hair[3],2,86,43,92,36,92,32,95,27)
  path(hair[7],1,82,43,89,35,92,27)
  path(hair[5],1,89,43,94,37,96,29)
  path(hair[3],1,78,42,85,38,89,31)
  path(hair[4],1,108,9,112,6,115,5,119,5)
}
function homeFace(){
  fill(ink,98,35,99,21,112,11,122,12,127,16,130,23,132,31,131,38,125,45,118,47,107,42,105,45,101,40)
  fill(skin[3],98,32,105,20,113,13,121,13,126,17,129,23,131,31,130,38,124,44,118,46,106,41)
  fill(skin[5],101,33,106,21,115,13,122,15,126,20,129,26,130,34,126,40,121,44,116,44,110,39)
  fill(skin[6],104,31,105,24,112,18,119,14,122,17,125,20,126,26,123,28,123,34,114,39,108,35)
  fill(skin[7],107,23,112,19,118,15,120,19,116,20)
  fill(skin[4],127,24,129,26,130,33,126,39,123,41,126,35)
  fill(skin[6],111,34,114,38,120,41,124,39,124,42,119,44,114,42)
  path(skin[7],1,116,42,119,43,123,42)
  path(skin[2],1,106,39,112,43,116,44)
  oval(111,32,6,3,mix(cheeks[4],skin[6],.27));oval(126,29,4,2,mix(cheeks[3],skin[5],.25))
  box(108,30,6,1,cheeks[5])
  for(let i=0;i<4;i++){
    dot(108+i*2,32-i%2,cheeks[2])
    dot(124+i,29-i%2,cheeks[2])
  }
  // Tilted brows and eyes screwed up with relief.
  stamp(104,18,`.........AB
.......A&A
.....A&&C
...B&AB
..AC`)
  stamp(117,16,`.BA
..A&&AA
.....BAA
........C`)
  stamp(104,24,`.....CDDCC
....A&&&&&B
...&&&HEEB&A
.&AAGEGHHHE
..&HEEFGGE
..FIFFGFE`)
  stamp(120,21,`....BC
..A&&&A
.A&FG&A&
.AGGHFEA
.CDEFFED`)
  stamp(116,25,`...GH
...GHE
...FGIH
...FDEG
..FEBC`)
  stamp(112,31,`............AB
.........BAAAB
.......AAKKKA
...BAAAKKKIAA
..AAKKKKKAAAB
...BIIIAAAAB
....BAAABDDB
.....ABDDDC
......BCCC
.......EE`)
  box(119,38,3,1,cheeks[4])
  box(120,37,2,1,cheeks[3])
  stamp(96,33,`..AA
.AGHHAA
.AFDDGFA
.AGBAGGA
.BFACGFA
..AGFEA
...ABCA
....l
...l.F
...F.P
....l`)
  // The little curls in front of her ears.
  fill(hair[0],93,32,96,21,112,12,120,11,124,14,117,14,109,18,102,26,102,33,106,41,104,43,100,36,99,33)
  fill(hair[2],97,29,103,22,114,13,121,11,118,15,113,16,107,22)
  path(hair[4],1,94,26,104,19,111,14,115,12)
  path(hair[3],2,101,24,99,29,100,34,102,38)
  path(hair[1],1,105,24,103,28,104,35,106,36)
  path(hair[1],1,116,12,112,16,106,20)
  path(hair[1],2,120,13,125,15,129,25)
  path(hair[3],1,121,12,126,16,128,22)
  path(hair[0],1,121,14,123,17,126,21)
  path(hair[2],1,116,19,113,20,110,20)
  path(hair[1],1,118,17,120,18,122,18)
  dot(114,20,hair[1])
  dot(107,28,white);dot(108,29,skin[9])
  dot(126,25,skin[9]);dot(127,25,white)

}

function windblown(t){
  const u=sin(2.12*t),v=cos(1.43*t)
  path(hair[0],2,102,14,93,17,89,23,80,29+u,72,30+u,68,34+v,69,38+u*2)
  path(hair[5],1,102,14,93,16,87,23,80,28+u,73,29+u,69,32+v)
  path(metal[7],1,94,15,86,23,80,27+u)
  path(hair[1],1,87,30,84,33,78,35+v,73,33+u,68,35+v)
  path(hair[4],1,89,28,86,32,80,34+v,77,33+u)
  path(hair[2],1,101,12,98,13,93,12+u,87,13+u,83,17+v)
  path(metal[6],1,103,11,97,12,93,11+u,88,12+u)
  path(hair[2],1,112,9,116,6,122,6+v,125,8)
  path(hair[0],1,89,41,82,38+v,78,39+v,75,41+v)
  path(hair[5],1,86,39,82,37+v,78,38+v)
  path(metal[7],1,84,37+v,80,37+v)
  // A tear runs down past her freckles.
  const age=(t+1.1)%8,f=min(1,age/3)
  if(f===1)return
  const x=106+r(f*f*5),y=29+r(9*f)
  for(let j=0;j<r(4-3*f);j++)dot(x,y-j,mix(skin[6],metal[7],1-f))
  dot(x,y,mix(white,skin[4],f*.79))
  if(f<.7)dot(x+1,y-1,white)
}

const scarves=[
  silk,
  inks('290e29 431c4a 662367 89328e a84cab c759c5 e16dd8 ff93e2 ffbacb ffe199'),
  inks('0e1529 102849 124354 066773 078b89 0cbea4 43dba6 5de89c a0f594 f1ffad'),
  inks('401623 672427 8e3323 b5491f dd701d f6982b ffb938 ffdb51 fff285 fffdc0')
]
function reunionCoats(c){
  // The keeper's back and the worn brass fittings of the sword belt.
  fill(ink,99,67,106,47,116,35,143,32,154,35,166,45,170,63,177,82,110,83)
  fill(coat[2],105,68,115,43,133,35,151,35,163,43,166,56,169,68,174,85,113,85)
  fill(coat[4],125,76,130,56,143,43,155,46,157,56,149,54,153,66,147,61,145,72,148,81,130,84)
  fill(coat[3],128,78,131,61,142,50,138,57,148,53,139,63,137,65,142,77,148,81)
  fill(coat[1],112,78,117,53,126,50,122,56,126,64,131,55,128,75,131,81)
  path(coat[6],2,131,72,132,65,138,59,144,56)
  path(coat[3],2,160,59,157,67,159,75)
  path(coat[4],1,160,65,158,68,162,76)
  path(coat[1],3,142,73,150,74,164,68)
  path(coat[5],1,150,76,154,75,159,72,164,72)
  path(ink,8,162,44,150,60,135,82)
  path(wood[3],6,162,44,150,60,135,82)
  path(wood[6],1,160,43,148,59,132,82)
  path(wood[2],1,163,44,151,61,137,81)
  stamp(136,66,`......g
.....gPyg
....yo.olgy
...Pg....rl
..lg....gy
..yg...gy
..rglgyy
.....yg`)
  stroke(142,71,145,68,metal[6])
  dot(143,69,metal[8])
  // Folded yellow oilskins.
  fill(ink,57,86,66,65,72,55,77,49,88,45,105,39,117,43,126,61,120,83)
  fill(oil[2],59,84,68,65,75,53,86,47,104,41,116,44,123,60,117,83)
  fill(oil[5],63,83,69,66,78,52,92,46,103,43,111,48,103,56,104,66,92,82)
  fill(oil[7],64,79,69,66,77,54,86,49,78,58,74,68,72,66)
  fill(oil[3],69,81,77,68,77,65,83,58,83,54,88,52,87,61,80,69,78,78)
  path(oil[9],2,67,68,73,57,78,51)
  path(oil[7],1,68,76,74,68,78,59)
  path(oil[4],2,83,81,85,72,95,62)
  path(oil[7],1,71,63,76,66,80,65)
  path(oil[7],1,94,78,101,71)
  path(oil[5],2,79,78,86,75,88,73)
  path(oil[7],1,76,80,79,75,88,70)
  path(oil[8],1,65,80,67,73,72,66)
  fill(c[1],123,40,135,42,153,37,163,42,166,58,154,53,138,59,123,62)
}
function embraceCollars(c){
  // Red, plum, sea-green or ochre, in the colours of the current keeper.
  fill(ink,117,47,124,40,136,36,143,37,148,34,156,34,163,39,168,45,163,51,157,51,151,55,136,53,126,57)
  fill(c[3],119,46,125,41,136,37,143,38,148,35,156,35,163,40,166,45,162,50,156,50,151,54,136,52,126,55)
  fill(c[6],121,45,127,40,133,38,144,39,140,42,129,43,126,46)
  fill(c[5],145,39,149,35,157,36,164,42,156,40,153,44,162,44,159,48,149,46)
  path(c[8],2,128,40,134,38,141,39)
  path(c[1],3,126,48,138,47,144,49,158,44)
  path(c[4],2,134,51,146,52,158,48)
  fill(scarf[0],86,46,95,43,109,42,118,47,114,53,93,53)
  fill(scarf[3],87,46,97,44,108,43,115,48,110,52,93,50)
  path(scarf[5],2,98,46,109,45,115,48)
  path(scarf[7],1,97,44,107,43,111,45)
  // The sou'wester has fallen back over Lio's shoulders.
  fill(ink,70,54,71,47,76,42,83,40,93,41,105,48,99,55,89,60,79,65,72,60)
  fill(oil[3],71,54,72,47,77,43,83,41,94,42,103,48,97,55,88,59,80,64,73,59)
  fill(oil[5],73,55,74,46,81,43,89,43,99,47,95,49,91,48,84,49,75,55)
  fill(oil[7],72,53,72,48,76,44,83,41,91,43,80,44,76,47)
  fill(oil[4],77,60,79,54,89,49,96,49,91,53,86,54,83,58)
  path(oil[8],1,73,46,77,42,83,41,92,42,98,45)
  path(oil[9],1,72,51,73,46,77,44)
  path(oil[2],1,76,51,80,47,87,46,92,48)
  path(oil[7],1,77,57,82,52,88,50)
}
function keeperArm(){
  // A padded glove draws her in a little closer.
  fill(ink,88,60,105,59,119,56,128,61,131,70,129,79,124,84,108,82,96,74,87,73)
  fill(coat[2],90,61,105,61,118,58,125,60,129,67,128,78,122,82,108,81,94,72)
  fill(coat[4],100,63,108,61,119,58,123,61,119,70,121,75,112,71,115,77,105,73)
  fill(coat[3],106,70,112,66,122,63,116,69,111,71,112,74)
  path(coat[5],2,107,73,117,78,118,75)
  path(coat[3],2,120,80,125,73,126,66)
  path(coat[6],1,105,68,114,65,119,64)
  path(ink,3,104,62,106,67,104,75)
  path(metal[4],1,103,62,105,67,103,74)
  stamp(72,60,`..................###
...............###543#
....#########n#65343#u#
...#7655334443344443bbb#
...#5543332233444434kmi#
....###223333344545nkfub#
..##7665344rrygggoonkibum#
.#765444333ogyyPggrnkmubm#
.#544333332orgggrornkmiub#
..#####22333rrroornkkibum#
...#5654443222344nbbkmubm#
..#65444333223334nknubnu#
..#5433322###4322nkumbu#
...#######54322322kkib#
.....#6654433222kkkkn#
....#5544332222#####
....###########`)
  path(wood[8],1,75,63,80,62,83,63)
  path(wood[8],1,74,67,76,66,81,66)
  path(wood[6],1,75,71,78,70,82,70)
  path(metal[5],1,96,63,98,67,96,74)
  path(coat[4],2,101,70,104,70,107,73)
  path(coat[5],1,101,68,106,72)
  path(metal[3],1,98,63,100,68,99,73)
  dot(91,67,metal[7])
}
function lioArm(){
  // Her elbow rises as she grips the back of the keeper's coat.
  fill(ink,87,61,92,54,99,49,109,47,118,49,124,46,139,39,147,36,154,45,144,51,131,60,119,66,108,70,90,66)
  fill(oil[4],89,62,94,54,102,49,111,48,117,50,123,48,119,58,115,64,109,69,96,66)
  fill(oil[6],90,62,95,55,102,50,111,48,117,51,113,55,105,57,99,63,97,65)
  fill(oil[5],102,62,113,53,120,51,115,59,109,63,107,66)
  fill(oil[3],94,62,102,55,108,52,112,51,104,56,104,59,96,64)
  path(oil[8],1,91,59,96,53,102,50,107,49,112,49)
  path(oil[9],1,92,56,98,51,103,49)
  path(oil[7],1,101,60,106,55,115,52)
  path(oil[2],2,113,52,109,58,106,64,103,66)
  path(oil[6],1,85,61,90,57,92,55)
  // Bare forearm with gold light on the leading side.
  fill(skin[2],119,53,128,45,145,37,151,44,143,50,127,60)
  fill(skin[4],120,52,128,46,146,37,150,44,139,51,126,58)
  fill(skin[5],122,51,130,45,147,37,148,42,136,49,126,56)
  path(skin[7],2,126,47,135,43,144,39)
  path(skin[8],1,128,45,137,41,146,37)
  path(skin[6],1,129,48,137,43,143,41)
  path(skin[8],1,137,43,141,41)
  // A wrinkled pale linen cuff.
  fill(wood[2],108,67,110,63,110,60,115,56,115,52,120,50,122,47,128,45,131,47,133,51,132,57,127,60,124,60,118,65,115,65)
  fill(skin[6],109,66,112,60,116,57,117,52,121,51,124,47,128,46,131,48,132,54,126,59,121,60,118,64,114,64)
  fill(skin[8],112,63,114,58,117,56,117,52,122,51,123,48,128,46,130,48,129,54,124,57,118,58,117,61)
  path(skin[5],2,123,49,127,51,127,56)
  path(skin[9],1,124,47,128,48,130,52)
  path(skin[4],1,119,51,123,53,123,58,125,59)
  path(skin[9],1,116,54,120,52,122,54)
  path(skin[5],1,115,57,119,56,120,58,120,62)
  path(skin[9],1,111,60,116,58,118,59)
  path(skin[4],1,112,62,116,60,116,63)
  path(skin[3],1,115,65,121,60,127,59,132,55)
  path(wood[3],2,142,39,145,42,146,48)
  path(metal[6],1,143,39,146,43,146,46)
  dot(145,41,white)
  // Fingers disappear into the folds over the far shoulder.
  stamp(144,33,`.......AAAA
....AAAHIIHAA
..AAHHHGGGGGFAA
.AHHGGGFEGGGGFFAA
AHGFFEEDDEEEGGFEFAA
GGFFEGHHHHGEEEFFEFA
FFEEFGGFFFFFGFEEEFEA
EFEFEEDCCDEEFFEEDEDA
AEFFGGGGFEDCDEFEDAAB
.AEGGFFFFFFEDDEEDAA
.AEEEFDEEFFEDCCBDA
.AEECDDDDCBEECAA
.ADDDBBBABBEECAA
..ACBAAA..ABBCA
...AA.......AA`)
  path(skin[7],1,148,39,151,38,155,38,159,40)
  path(skin[8],1,150,35,153,34,156,35)
  path(skin[8],1,149,42,152,42,156,43)
  dot(155,34,skin[9]);dot(154,38,skin[9])
}

// The split tails turn in the breeze, with an embroidered selvedge.
function mantle(t,c){
  const wave=t*1.86
  for(let tail=1;tail>=0;tail--){
    const length=tail?33:52
    let crest=0
    for(let i=0;i<length;i++){
      const f=i/length,z=sin(7*f-wave+tail*2)
      const x=155+i
      const y=46+f*(tail?32:17)+4*f*z+f*3*sin(wave*.6-f)
      const width=9+(1+z)*2-5*f**6
      const top=r(y-width+2*f*sin(f*13-wave))
      const bottom=r(y+width*1.18-9*max(0,f-.79)*5)
      const fold=r(y+z*width*.46)
      const tip=i>length-4?i-length+4:0
      const a=top+tip*3,b=bottom-tip
      box(x,a-1,1,b-a+3,ink)
      if(b<=a)continue
      for(let j=a;j<=b;j++){
        const k=(j-a)/(b-a)
        const shade=k<.075?6:k<.18?5:j<fold?4:j<fold+2?3:k<.8?2:1
        const index=max(1,shade-(tail?2:0))
        dot(x,j,c[index])
      }
      if(!tail){
        if(i)stroke(x-1,crest,x,a,c[7])
        crest=a
        if(i>8&&a<b-4){
          const k=r(a+(b-a)*(.37+.16*cos(f*11-wave)))
          box(x,k,1,min(b-k,1+r(2*(1-z))),c[5])
          if(i<length-5){
            dot(x,a+2,c[6])
            if(i%4<3)dot(x,b-2,c[5])
            if(i%3<2)dot(x,b-1,c[7])
          }
        }
      }
    }
  }
}

const dawn=inks('555080 776999 9b83a3 c48ba1 ed98a0 ffa291 ffb587 ffc985 ffe997 fffdc2')
const bay=inks('281f47 3f3d67 4c5781 63779e 8392ae b697b4 ecaba7 ffba8d ffe895 ffffce')
const walls=inks('38203b 533049 754450 8f5552 c97151 df925b f9ad67 ffc679 ffe8a6 fffacd')
function roseSky(){
  for(let y=0;y<H;y++){
    box(0,y,W,1,y<35?mix(dawn[1],dawn[7],(y/35)**.83):mix(bay[4],bay[1],(y-35)/45))
  }
  glow(64,25,88,.77,dawn[7])
  glow(121,35,52,.33,dawn[6])
  glow(222,25,67,.22,dawn[5])
  for(let x=0;x<W;x++){
    const h=r(30+1.3*sin(x*.46)+2*sin(x*.19)+2*sin(x*.08))
    box(x,h,1,35-h,dawn[3])
    box(x,r(32+sin(x*.37)),1,4,dawn[4])
  }
  for(let i=0;i<25;i++){
    const x=(i*41.9)%W,y=1+(i*13)%23
    const w=4+(i*13)%21,c=dawn[2+floor(y*.18)]
    box(x-w,y,2*w,2,c)
    oval(x,y-1,r(w*.73),2,c)
    oval(x-w*.42,y-3,r(w*.32),2,c)
    box(x-w-1,y+2,w,1,dawn[min(8,4+floor(y*.18))])
  }
  for(let i=0;i<24;i++){
    const x=19+26*cos(i*.24)+sin(i)*20,y=2+i*7%26
    box(x,y,4+i%11,1,dawn[6])
    if(i%4<2)box(x-13,y-1,7,1,dawn[7])
  }
  glow(64,24,46,.62,dawn[7])
  glow(64,25,22,.84,dawn[8])
  oval(64,25,8,8,dawn[9]);oval(64,25,7,7,white)
  box(55,30,13,1,dawn[8]);box(60,32,13,1,dawn[7])
  box(47,27,11,1,dawn[9]);box(56,25,6,1,dawn[9])
  box(66,21,13,1,dawn[9]);box(73,23,7,1,dawn[8])
  box(51,34,27,1,dawn[8])
  glow(63,37,21,.45,dawn[7])
}
function harbourLight(){
  // Gullhaven, looking back from the south pier.
  for(let x=143;x<W;x++){
    const y=r(34-(x-145)*.104+sin(.18*x)*2+sin(.42*x))
    box(x,y,1,37-y,dawn[2])
    if(x%5===3)box(x,y,1,3,dawn[4])
  }
  for(let x=177;x<W;x++){
    const top=r(35-max(0,x-178)*.39+sin(x*.25)*2+sin(x*.95)*.85)
    const shade=sin(x*.76)*2+r(sin(x*.3))
    box(x,top,1,39-top,bay[shade>0?2:3])
    box(x,top+1,1,5,dawn[4])
    if(shade<0)box(x,top+2,1,7,dawn[5])
    if(x%4===1)box(x,top-2,1,4,walls[4])
    dot(x,top,walls[7])
  }
  stamp(195,3,`.......1
.......1
......121
.....12221
....1223321
...111111111
....18www91
....1899981
..12223232211
...222242221
....9785532
....9785532
....9782532
....9782532
....9785532
....9785532
...997785332
...997285332
...997285332
...997785332
...997785332
..99977853322
..99977853322`,{...keys(walls),w:white})
  glow(202,9,10,.42,dawn[8])
  box(201,8,2,2,white)
  const homes=keys(walls)
  for(const [x,y] of [[233,10],[215,18],[207,21],[225,22],[192,27],[203,26],[218,25],[233,23]]){
    stamp(x,y,`............2
.....5......2
....1474445223
...148433343332
..14888233333332
.1488888233333333
124777778221221212
..98825582.211122
..98828882.219952
..98825582.219952
..99888882.219952
..99882882.211122
.7766626621222222
.4444424422222222`,homes)
  }
  for(let i=0;i<17;i++){
    const x=175+(i*17)%70,y=38+r(sin(i*15))
    box(x,y,7,1,bay[1]);box(x,y+1,5,1,bay[3])
  }
}
function wake(t){
  for(let j=0;j<116;j++){
    const y=35+(j*17)%39,x=(j*72.1+t*.82)%268-12
    box(x,y,3+j%7,1,bay[2+j%4])
    if(j%3===1)box(x+4,y-1,4,1,bay[6])
  }
  for(let j=0;j<34;j++){
    const u=sin(j*2.6+t*1.4),v=sin(j*7+t*2)
    box(58+u*5,35+j,14+r(v*4),1,bay[6])
    box(61-u*3,35+j,7+r(u*3),1,bay[v>.2?8:7])
    if(j%4<3)box(64+v*3,35+j,3+r(u*1.6),1,dawn[9])
    if(j%6===2&&v>.3)gleam(58+u*7,35+j,metal[7])
  }
  for(let i=0;i<17;i++){
    const x=180+(i*23)%61,y=39+(i*14)%19
    box(x+sin(t+i)*2,y,5+i%4,1,bay[5])
  }
}
function morningFerry(){
  // The same sail that framed the pilot at the start.
  const c=keys(walls)
  stroke(30,-1,32,52,walls[0],5);stroke(31,-1,33,52,walls[4],3)
  stroke(32,-1,34,52,walls[7])
  fill(silk[1],-2,-1,32,-1,32,19,16,22,-1,29)
  fill(silk[3],-2,-2,31,-2,25,7,21,18,-1,26)
  fill(silk[5],0,0,23,0,13,4,10,10,17,8,5,16,0,21)
  fill(silk[4],18,21,27,10,31,1,29,16)
  path(silk[7],1,0,27,8,24,21,21,31,19)
  stroke(35,-2,51,53,walls[2]);stroke(36,-2,52,53,walls[7])
  box(30,9,15,3,walls[1]);box(32,9,13,1,walls[6])
  stamp(38,12,`....1
....1
...131
..18551
.1655561
114666411
.1688861
.1689961
.1699961
.1699961
.1688861
114666411
.1111111`,c)
  for(let i=0;i<4;i++)box(28,16+2*i,8,1,walls[6])
  stroke(5,24,20,11,silk[3])
  stroke(0,13,12,3,silk[6])
  stroke(0,24,22,19,silk[6])
  stroke(32,0,34,53,walls[7])
  stroke(27,3,20,14,silk[4])
  fill(wood[1],-2,56,51,49,45,70,4,72)
  family(2,29)
  glow(27,53,34,.29,dawn[5]);glow(40,23,14,.29,dawn[7])
  stroke(0,58,52,53,wood[1],7)
  stroke(0,58,52,53,wood[4],4)
  stroke(0,56,53,51,walls[7])
  stroke(0,64,47,59,wood[3],7)
  stroke(0,62,49,57,wood[5])
  stamp(36,48,`..AA..AAA
.AHGAAIHFA
.AGEGAEEEFA
..BBAABBA`)
  for(let j=0;j<13;j++){
    const x=6+j*3,y=60-j%3
    dot(x,y,j%2?wood[6]:wood[2])
  }
  // A child's arm is raised toward home.
  stroke(39,49,45,45,scarf[1],5)
  stroke(39,48,45,45,scarf[3],3)
  stroke(40,47,43,45,scarf[5])
  stamp(43,39,`..F.F
.FHFF.G
.FHFGEF
..GFGEA
...FFA
..ABCA
.Aqtxh
.Axxtqh
.xxtqh
.ttth
.tth`,familyPaint)
}
function landing(){
  for(let i=0;i<4;i++){
    const y=60+i*6,x=r(193-i*20)
    box(x,y,W-x,6,wood[2])
    box(x,y,W-x,4,walls[4])
    box(x,y,W-x,1,walls[6])
    box(220+i*5,y,8,1,walls[8])
    for(let j=0;j<4;j++)box(204+i*4+j*9,y+1+j%3,3+j,1,walls[3])
  }
  // Last couple of families carrying their bundles ashore.
  for(const [x,y,c] of [[220,42,silk],[227,40,coat],[234,45,scarf]]){
    oval(x,y,3,4,ink)
    oval(x,y-1,3,3,c[2])
    box(x-3,y,1,2,walls[8])
    stroke(x-1,y+13,x-2,y+18,ink,2);stroke(x+1,y+12,x+2,y+18,ink,2)
    fill(ink,x-4,y+14,x-3,y+4,x,y+2,x+3,y+5,x+4,y+14)
    fill(c[3],x-3,y+12,x-2,y+4,x,y+3,x+2,y+6,x+3,y+13)
    path(c[6],1,x-4,y+13,x-2,y+5,x,y+3)
    path(c[5],1,x,y-3,x-2,y-2,x-3,y)
    path(c[4],1,x-1,y+5,x,y+10,x+2,y+9)
    path(walls[6],1,x-3,y+3,x-1,y+2)
    box(x-5,y+9,4,4,walls[2]);box(x-5,y+9,3,3,walls[5]);dot(x-4,y+9,walls[8])
  }
  stroke(0,73,90,66,wood[0],10)
  stroke(0,72,90,65,wood[4],6)
  stroke(0,69,90,62,walls[8])
  stroke(0,76,90,69,wood[7])
  box(0,77,71,3,wood[3])
  for(let j=0;j<9;j++){
    const x=5+j*5,y=73-j%3
    box(x,y,3+j%4,1,j%2?wood[3]:wood[6])
    box(x+1,y+6,4,1,j%2?wood[5]:wood[2])
  }
  for(let j=0;j<45;j++){
    const y=r(56+j*.15+4*sin(j*.074))
    box(8+j,y,1,2,wood[1]);dot(8+j,y,j%4?walls[7]:wood[3])
  }
  for(const x of [6,48,214,238]){
    const y=x>200?54:52
    box(x-4,y,9,28,ink)
    box(x-3,y,3,28,wood[4]);box(x+1,y,1,28,wood[3])
    box(x-1,y+12,1,6,wood[5]);box(x+1,y+11,1,13,wood[2])
    box(x-3,y+14,1,9,walls[5])
    oval(x,y,4,1,walls[8]);box(x-3,y,4,1,walls[6])
    for(let i=0;i<3;i++){
      const u=y+4+i*2
      box(x-5,u,11,2,wood[1]);box(x-4,u,9,1,wood[5])
      box(x-4,u,3,1,walls[7])
    }
  }
}
function gulls(t){
  for(let i=0;i<4;i++){
    const x=250-(t*(2.8+i*.3)+i*53+62)%266
    const y=9+i*4+2*sin(i+t)
    const d=2.2*sin(t*2.5+i*4)
    path(dawn[3],1,x-5,y+d+1,x-2,y+1,x,y+3,x+3,y+1,x+6,y+d)
    path(white,1,x-5,y+d,x-2,y,x,y+2,x+3,y,x+6,y+d-1)
  }
}
function sunrise(id){
  const c=scarves[id]||scarves[0]
  const horizon=layer(()=>{roseSky();harbourLight()})
  const boats=layer(()=>{morningFerry();landing()})
  const torso=layer(()=>{reunionCoats(c);keeperHood()})
  const head=layer(()=>{pilotLocks();homeFace()})
  const close=layer(()=>{embraceCollars(c);keeperArm();lioArm()})
  const hairLayer=new Uint32Array(W*H)
  return t=>{
    buf.set(horizon)
    wake(t);gulls(t)
    place(boats)
    place(torso)
    mantle(t,c)
    const out=buf
    buf=hairLayer
    buf.set(head)
    windblown(t)
    buf=out
    const hug=.5-.5*cos(t*1.5)
    place(hairLayer,r(hug),r(hug*.9))
    place(close)
    glow(83,28,42,.13,metal[6])
    glow(67,49,37,.14,dawn[6])
    margins(wood[0],.23)
  }
}

const jobs=new WeakMap()
export function drawVignette(canvas,scene,id=0){
  if(jobs.has(canvas))cancelAnimationFrame(jobs.get(canvas))
  canvas.width=W;canvas.height=H
  const g=canvas.getContext('2d')
  const frame=g.createImageData(W,H)
  const pixels=new Uint32Array(frame.data.buffer)
  const render=[crossing,below,sunrise][scene](id)
  function show(t){
    buf=pixels
    render(t)
    buf=null
    g.putImageData(frame,0,0)
  }
  let start=performance.now(),last=start
  function animate(now){
    if(!canvas.isConnected||canvas.closest('[hidden]')){
      jobs.delete(canvas)
      return
    }
    if(now-last>=55){
      last=now
      show((now-start)*.001)
    }
    jobs.set(canvas,requestAnimationFrame(animate))
  }
  show(0)
  jobs.set(canvas,requestAnimationFrame(animate))
}
