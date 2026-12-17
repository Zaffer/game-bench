// Brinewake • A deck of small paintings on a 64 × 52 grid.
// Each original is painted on first use. The same pixels are shared by
// the cards in hand, on the table and in the crew's collection.
const W=64,H=52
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
  // Sixteen mixing steps keep haloes and sunsets in distinct bands.
  const t=r(f*16)*16,u=256-t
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
// Integer scan conversion keeps each silhouette hard-edged.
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
function stamp(x,y,s,p=paint,flip=false){
  let i=0,j=0
  for(let k=0;k<s.length;k++){
    const q=s[k]
    if(q==='\n'){i=0;j++;continue}
    if(p[q])dot(x+(flip?-i:i),y+j,p[q])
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
function blendDot(x,y,c,f){
  x=r(x);y=r(y)
  if(x>=0&&x<W&&y>=0&&y<H){
    const i=x+y*W
    buf[i]=mix(buf[i],c,f)
  }
}
function grit(x,y){
  let n=(x*3719+y*93859)^((x*y+11)*48397)
  n=Math.imul(n^(n>>>5),0x2c1b3c6d)
  return (n^(n>>>12))&255
}
function wash(a,b,c,cut=27){
  for(let y=0;y<H;y++)box(0,y,W,1,y<cut?mix(a,b,y/cut):mix(b,c,(y-cut)/(H-cut)))
}
function spark(x,y,c,w=2,h=3){
  box(x-w,y,2*w+1,1,c)
  box(x,y-h,1,2*h+1,c)
  box(x-1,y,3,1,white);box(x,y-1,1,3,white)
}
function flecks(seed,count,light,shadow){
  for(let i=0;i<count;i++){
    const x=grit(i+seed,153)%W,y=grit(seed+6189,i+267)%H
    dot(x,y,i%4?shadow:light)
  }
}

// Rowan • ash in the wind, with the light of the bell caught in the blade.
const hood=inks('0c0c1f 131126 1a1c37 1d2848 293b60 38517a 5074a0 6f9cba 9ecdd3 c9f5e8')
const ember=inks('2b132a 471933 672036 932936 bf3c33 dc592f f97f32 ffa947 ffdb72 fff9b5')
const lamp=inks('041526 082936 0a484e 036d71 019698 0bbcb4 31e9d2 75ffeb bafff7 f5fff2')
const steel=inks('101225 1c203b 283451 344970 48658b 6e8fb3 92b9c7 b2dfdb d5f7e5 f5fff2')
function rowan(){
  wash(ember[0],ember[5],ember[2],30)
  glow(12,23,32,.94,ember[8])
  glow(53,20,23,.89,ember[5])
  for(let i=0;i<15;i++){
    const x=i*23%68,y=i*5%17
    box(x-6,y,8+i%6,1,ember[2+floor(y*.18)])
    box(x,y-1,3+i%4,1,ember[1+floor(y*.18)])
  }
  for(let i=0;i<19;i++){
    const x=i*47%65,y=i*17%25
    dot(x,y,ember[7]);if(i%3===0)dot(x-1,y+1,ember[6])
  }
  // Shoulder plates.
  fill(ink,6,54,8,40,16,34,40,32,55,39,61,54)
  fill(hood[3],9,54,11,41,17,36,39,34,52,39,58,54)
  path(steel[6],3,40,39,48,39,54,43,57,49)
  path(metal[5],2,39,41,48,41,54,46)
  path(metal[7],1,47,40,52,42,57,47)
  fill(steel[5],39,51,44,44,50,44,56,49,44,48)
  box(51,45,2,2,metal[5]);dot(51,45,white)
  // Hood, its rolled seam and a strip of reflected fire.
  fill(ink,10,32,11,21,15,13,22,7,29,3,35,2,41,4,48,12,51,20,52,32,44,41,17,39)
  fill(hood[3],11,32,13,21,16,14,23,8,30,4,35,3,41,6,47,13,50,22,50,31,43,40,18,37)
  fill(hood[5],12,30,15,18,19,13,25,8,32,4,36,4,42,7,47,14,43,12,38,9,31,8,24,14,19,19)
  fill(hood[7],15,19,20,12,29,6,35,4,41,7,33,6,26,11,22,12,19,17)
  path(metal[7],1,12,23,15,15,22,8,30,4,35,3,39,4)
  path(hood[7],1,40,5,43,7,46,11)
  path(steel[7],1,14,27,18,20,24,14,30,10)
  path(hood[2],2,32,8,39,12,44,17,47,26,47,32)
  path(hood[4],1,35,8,41,11,46,17,48,23)
  fill(hood[2],36,9,43,13,47,24,49,22,50,28,46,32,41,23)
  fill(hood[4],42,11,45,13,48,18,49,25,46,17)
  path(hood[5],1,43,9,48,15,50,22)
  path(hood[5],1,28,11,33,8,36,9)
  path(hood[6],1,26,9,32,6,36,6)
  path(hood[5],1,39,11,43,14,45,18)
  path(hood[4],1,36,10,41,15,45,23)
  path(hood[2],1,39,8,44,12,47,17)
  dot(33,5,steel[8]);dot(40,8,metal[4]);dot(44,11,metal[4])
  dot(47,15,metal[4]);dot(49,19,metal[4])
  path(ember[6],1,48,14,51,20,51,25)
  path(hood[6],1,19,15,24,11,31,7)
  path(hood[5],1,21,17,23,14,27,11)
  // Brass binding around the dark face.
  fill(ink,12,31,16,22,21,17,27,13,31,9,36,11,43,19,46,27,44,33,29,39,15,35)
  fill(metal[2],13,31,17,22,23,17,31,10,35,12,42,19,45,27,43,32,29,37,17,35)
  path(ember[7],2,14,29,18,22,25,16,31,11,36,14,41,20)
  path(ember[9],1,16,25,22,18,31,11,35,13)
  path(metal[5],1,39,16,44,23,45,26)
  fill(hood[0],15,31,19,23,25,18,31,14,34,15,41,23,43,29,41,34,33,37,18,35)
  fill(ink,17,32,25,20,30,19,36,20,41,27,41,32,35,35,27,37)
  path(hood[2],1,22,22,27,19,34,17)
  fill(hood[2],16,28,19,32,25,33,31,31,33,32,40,29,39,35,25,38,16,33)
  stamp(28,10,`...l
..lFl
.lgqgl
lg@x@gl
.g#j#g
..ogo
...r`,{...paint,q:lamp[9],x:lamp[6],j:lamp[3],'@':lamp[2]})
  for(const x of [23,35]){
    glow(x,26,9,.6,lamp[4])
    glow(x,26,6,.55,lamp[6])
    oval(x,26,2,3,lamp[5])
    box(x-1,24,3,5,lamp[7]);box(x-1,24,2,3,lamp[9])
    dot(x,29,lamp[6])
  }
  // Two lengths of silk streaming from the knot.
  fill(ink,37,33,48,29,53,24,60,23,68,17,65,35,55,35,47,40,38,40)
  fill(silk[3],39,33,48,30,54,25,61,24,66,20,66,33,56,34,48,39,39,39)
  fill(silk[5],42,33,51,28,55,25,62,24,66,21,64,28,55,30,48,34)
  path(silk[7],1,48,30,54,25,60,24,64,22)
  path(silk[1],2,46,36,53,31,58,30,61,31,67,29)
  path(silk[6],1,52,34,58,32,66,32)
  path(silk[8],1,55,25,58,30,58,32)
  fill(silk[2],41,38,48,36,54,36,59,38,67,37,65,45,60,45,50,39,44,42)
  path(silk[5],3,46,38,54,37,60,40,66,39)
  path(silk[7],1,53,36,60,39,64,38)
  fill(ink,10,32,17,30,28,34,40,31,48,32,47,39,40,42,34,49,20,47,13,41)
  fill(silk[3],11,32,16,31,28,35,40,32,47,33,46,38,39,41,34,47,21,46,14,40)
  fill(silk[5],12,33,17,32,27,35,35,34,39,33,33,37,26,39,17,37)
  fill(silk[6],13,32,18,32,28,36,24,36,16,34)
  path(silk[8],1,12,32,16,31,24,34)
  path(silk[1],2,14,36,23,40,30,39,39,36)
  path(silk[4],1,18,37,24,39,34,37)
  path(silk[6],1,20,40,26,42,31,41,37,38)
  path(silk[2],1,20,43,28,44,38,41)
  fill(silk[5],34,37,39,33,44,32,41,35,43,38,39,37,37,39)
  // The keeper's brass clasp.
  oval(39,39,4,4,ink)
  oval(39,39,3,3,metal[5]);oval(39,39,2,2,metal[2])
  box(38,36,3,1,metal[7]);dot(36,39,metal[7])
  dot(39,38,lamp[6]);box(38,39,3,1,lamp[7]);dot(39,40,lamp[5]);dot(39,39,white)
  dot(39,41,lamp[4]);dot(41,39,metal[5])
  path(silk[6],1,27,37,32,36,38,33)
  path(silk[7],1,44,38,49,34,52,33)
  path(silk[3],1,26,48,33,46,36,42)
  path(steel[4],1,41,48,45,46,51,47)
  path(steel[5],1,46,48,52,49,55,51)
  path(metal[3],1,36,45,40,48,41,51)
  path(metal[6],1,35,45,39,49,39,51)
  dot(45,48,metal[7]);dot(52,46,metal[7])
  // The forward edge of the blade enters the light.
  fill(ink,6,4,13,11,25,53,11,53)
  fill(steel[4],7,6,12,12,23,52,14,52)
  fill(steel[6],7,6,10,13,18,45,13,46)
  path(steel[8],1,8,11,14,42)
  path(white,1,7,6,8,17,14,44)
  path(metal[6],1,12,13,20,39)
  path(steel[7],1,12,22,14,32)
  path(steel[3],1,15,26,18,39,18,43)
  stroke(8,48,26,42,ink,6)
  stroke(8,48,26,42,metal[3],4)
  stroke(8,47,26,41,metal[6],2)
  stroke(9,46,25,41,metal[8])
  oval(18,45,3,3,metal[2]);oval(18,45,2,2,metal[6])
  oval(18,45,1,1,lamp[4]);dot(18,45,lamp[7])
  dot(17,44,metal[7]);dot(24,42,metal[7]);dot(12,46,metal[7])
  spark(8,17,metal[8],2,4)
  dot(12,9,metal[7]);dot(52,17,metal[8]);dot(59,16,silk[7])
  stroke(7,18,8,21,ink)
  box(7,16,1,2,white)
  dot(8,19,steel[8])
}

// Lio • the weather clears beyond the last squall.
const foam=inks('06112a 0b2241 123858 145474 13768d 1597a5 3fbdc0 73ddd4 b0f7d9 e7ffff')
const rain=inks('141232 1f2145 293b64 325780 4176a1 649ebe 81c4d0 a1dbd9 c3e4ce f2f4d6')
function lio(){
  wash(rain[1],rain[5],foam[2],24)
  glow(50,20,32,.63,rain[8])
  for(let j=0;j<17;j++){
    const y=grit(j,4)%27
    box(grit(1,j)%64,y,4+j%7,1,rain[3+floor(y*.14)])
  }
  for(let x=0;x<W;x++){
    const y=31+r(3*sin(x*.45)+2*cos(x*.17))
    box(x,y,1,H-y,foam[3]);box(x,y,1,3,foam[6]);dot(x,y,foam[8])
    if(x%3)dot(x,y-1,foam[7])
    dot(x,y+5,foam[5])
  }
  fill(ink,-1,-1,28,-1,13,12,-1,17)
  fill(silk[2],-1,-1,25,-1,12,11,-1,16)
  fill(silk[4],-1,-1,20,-1,8,7,16,4,12,8,-1,14)
  path(silk[6],1,0,13,12,8,21,1)
  stroke(3,20,3,0,wood[1],4);stroke(4,0,4,17,wood[6])
  stroke(15,8,0,29,wood[1]);stroke(16,8,0,30,wood[7])
  for(let i=0;i<22;i++){
    const x=grit(0,i)%W,y=grit(i,2)%32
    stroke(x,y,x-2,y+4,rain[5+i%3])
  }
  // Her slicker billows out in front of the rail.
  fill(ink,-1,52,10,38,17,35,24,32,37,36,46,45,50,54)
  fill(oil[3],0,53,13,39,19,36,32,35,42,43,46,53)
  fill(oil[5],3,53,12,41,19,38,23,40,15,45,12,52)
  fill(oil[7],5,52,11,43,18,39,13,45)
  path(oil[6],2,13,51,21,43,26,41)
  path(oil[1],2,17,51,22,47,30,45)
  path(oil[4],2,27,51,32,43,36,40)
  // Weathered oilskin, with a ridge of gold along the brim.
  fill(ink,4,33,8,25,10,18,15,11,26,4,33,2,39,3,48,9,48,13,30,27,18,37,11,35)
  fill(oil[3],6,32,10,25,11,19,16,12,26,6,33,3,39,4,47,10,45,13,25,27,15,35)
  fill(oil[5],10,29,13,18,20,10,30,5,37,4,43,7,31,9,21,14,17,19,23,16,18,23)
  fill(oil[7],12,24,14,16,19,11,28,6,37,4,34,6,28,7,23,11,26,10,18,16)
  path(oil[8],1,13,18,17,13,22,9,31,5,39,4)
  path(oil[6],2,7,32,13,30,18,26)
  path(oil[4],2,13,26,16,23,18,20)
  path(oil[6],1,19,14,25,11,28,9)
  path(oil[2],6,14,32,22,22,28,14,37,10,42,10,46,12)
  path(oil[6],4,13,32,21,21,28,13,36,9,42,9,46,12)
  path(oil[8],2,15,30,22,19,29,12,37,8,42,8,46,11)
  path(white,1,23,18,29,12,36,8,41,8)
  dot(19,15,white);dot(14,21,oil[8]);dot(25,9,white)
  dot(15,23,white);dot(16,22,oil[7]);dot(20,19,oil[8])
  dot(28,10,oil[9]);dot(28,11,oil[4]);dot(12,27,oil[7])
  path(oil[6],1,34,7,38,6,44,8)
  // Loose dark hair and the gleam of her little brass earring.
  fill(hair[0],13,34,21,23,28,15,37,10,43,10,48,13,47,21,44,33,32,39,20,38)
  fill(hair[2],19,29,24,20,31,15,38,11,43,11,35,16,28,19,24,26)
  path(hair[4],1,23,23,27,18,36,12,41,11)
  path(hair[1],2,20,28,18,31,12,33,9,32)
  path(hair[3],1,25,26,21,31,13,34)
  stroke(36,29,36,39,skin[1],12)
  path(hair[0],3,45,24,45,31,42,35,38,37)
  path(hair[1],1,45,29,47,34,46,35)
  fill(ink,24,25,28,18,37,12,43,12,47,17,47,28,44,33,38,37,32,34,26,30)
  fill(skin[3],25,25,28,18,38,13,43,13,46,17,46,27,44,32,38,36,32,33,28,29)
  fill(skin[5],28,24,33,16,40,13,45,16,46,23,44,31,40,35,36,34,32,30)
  fill(skin[6],30,24,37,15,41,14,45,18,43,28,40,31,34,30)
  fill(skin[7],32,23,38,15,42,16,42,19,38,22)
  path(skin[8],1,44,15,46,19,46,23)
  path(skin[7],1,46,26,45,30,42,33)
  stamp(22,22,`.AA
AEHFA
AFBDFA
AFAECA
.BEDA
..AFA
...P
..l.P
..Fl`)
  const face={...paint,J:metal[5],L:skin[8]}
  stamp(30,17,`..AA.......AAA
.B&AAA....B&
....ABA....GEC
.A&&&&AB..A&&&A
.Asf#&AB..d#&s&
..GdB&AF..dsABA
..EGDCF.G.EFFG
.....GG.GL
.EFGEFG.FGE
...E.F.FDB
.......G
....C.....BC
.....BBBAAB
......DEEGH`,face)
  dot(34,21,white);dot(41,21,white)
  dot(32,26,skin[3]);dot(35,25,skin[3]);dot(37,26,skin[3])
  box(31,24,2,1,skin[8])
  // Bangs follow the curve of the hood and break across the temple.
  fill(hair[0],22,24,29,17,38,12,42,12,37,15,35,18,29,20,28,24,29,29,26,26,25,23)
  path(hair[3],1,27,24,28,20,34,16,37,13)
  path(hair[0],1,33,16,31,21,30,25,31,27)
  path(hair[1],2,41,12,44,14,47,18)
  path(hair[0],1,44,12,47,15,49,15,50,14)
  path(hair[4],1,36,13,42,12)
  path(hair[1],1,25,28,26,34,25,36)
  path(hair[1],1,32,17,35,17,37,18)
  path(hair[1],1,40,18,43,17,44,17)
  path(wood[2],1,44,31,41,34,38,35,36,35)
  box(39,34,2,1,skin[7]);dot(45,30,skin[8])
  path(skin[2],1,34,28,36,29,39,29,41,28)
  dot(38,30,skin[7]);dot(40,29,skin[3]);dot(42,27,skin[3])
  dot(31,25,skin[7]);dot(37,26,skin[3]);dot(33,26,skin[4])
  // Muffler and signal whistle.
  path(ink,9,-2,30,9,37,17,34,26,36,34,39)
  path(scarf[3],7,-2,30,9,37,17,34,26,36,34,39)
  path(scarf[6],3,-1,29,9,35,17,32,26,34,35,38)
  path(scarf[8],1,0,28,9,34,17,31,25,33)
  path(scarf[1],2,1,32,9,38,17,36,23,36)
  path(scarf[5],1,6,38,9,39,17,36,25,38)
  path(scarf[0],5,17,38,24,40,33,42,37,40)
  path(scarf[4],3,17,37,25,40,33,41,37,39)
  path(scarf[6],1,19,37,26,39,32,39,37,38)
  path(scarf[2],1,3,34,10,37,18,35,26,37)
  path(scarf[7],1,11,35,17,33,24,34)
  path(scarf[5],1,18,36,27,38,33,40)
  path(scarf[7],1,3,29,6,35,8,38)
  dot(25,30,metal[7]);dot(24,30,metal[6]);dot(26,30,metal[5])
  path(metal[2],1,38,35,37,41,33,44)
  stamp(29,41,`.....###
....#ls##
...#fdwim#
..#siuiif#
.#smbuus#
#fibb###
#ib#
.##`)
  // A polished oaken peg. Thumb on the far side.
  path(ink,9,48,52,57,44,65,40)
  path(wood[4],6,49,52,56,45,65,40)
  path(metal[5],1,49,49,56,43,65,38)
  path(wood[2],2,56,47,66,43)
  stroke(52,28,63,52,ink,7)
  stroke(52,28,63,52,wood[4],5)
  stroke(51,28,62,52,wood[7])
  oval(52,28,4,4,ink);oval(52,27,3,3,wood[5])
  oval(52,28,3,2,wood[3]);box(50,25,3,1,wood[9])
  stroke(52,34,56,33,ink,4)
  stroke(52,34,56,33,metal[5],3);dot(53,33,metal[8])
  oval(60,44,4,4,ink);oval(60,44,3,3,metal[5]);box(59,44,3,1,metal[2])
  stroke(39,54,50,43,ink,10);stroke(40,54,50,43,skin[4],8)
  stroke(39,53,49,42,skin[6],5)
  stamp(46,36,`.....AAAA
...AAHIIHA
..AHHGEGFFA
.AHGGEDHHFFA
AIGFFDEEEHGFA
HGFDEEDEGFFEDA
GFFEDDEEEDEBA
EEEFFGGDDEDA
CDCDEEECDCA
..BCBCCDDA`)
  path(wood[2],2,44,44,47,46,50,50)
  path(metal[6],1,44,44,47,45,50,49)
  path(skin[8],1,39,48,43,45)
  dot(45,44,metal[7]);dot(53,37,skin[9])
  gleam(50,25,metal[8])
  gleam(34,42,steel[7])
}

// Edda • below the surface, still holding the line.
const brass=inks('161126 301824 4e262a 713628 94502e b86c32 db9444 ebbe60 f7dc8d fff3c1')
const patina=inks('0d172b 122337 163349 1c4550 366363 538276 7baa88 a2d4a9 d5f9cf f7ffff')
const coral=inks('20122a 45142c 63193a 8e2042 b92f4d de454d f6655a ff905f ffbc72 ffe8a7')
const abyss=inks('040921 07182d 09233e 063454 084c6a 0c687e 138799 27afa9 5cd0be 9af4cf')
function raybeam(x,s,w,h,c,f){
  for(let j=0;j<h;j++){
    const a=x+s*j,d=w*(1+j/h)
    for(let k=ceil(a-d);k<a+d;k++)blendDot(k,j,c,f*(1-j/h))
  }
}
function stud(x,y){
  oval(x,y,1,1,brass[2])
  dot(x,y,brass[6]);dot(x,y-1,brass[9])
}
function bubble(x,y){
  oval(x,y,1,1,foam[4]);dot(x,y,foam[6]);dot(x,y-1,foam[9]);dot(x+1,y,foam[7])
}
function edda(){
  wash(abyss[5],abyss[3],abyss[1])
  glow(12,1,40,.84,abyss[8])
  raybeam(14,-.55,2,35,lamp[8],.44)
  raybeam(21,-.46,4,46,foam[8],.26)
  raybeam(33,-.2,2,39,foam[6],.32)
  raybeam(6,-.36,1,25,foam[7],.42)
  flecks(21,42,foam[8],foam[4])
  for(let i=0;i<21;i++)box((i*15)%49,(i*7)%4,2+i%5,1,foam[4+i%5])
  // Waterlogged shroud and layered shoulder plates.
  fill(ink,-1,54,1,42,9,36,14,33,31,38,45,28,54,30,62,35,65,47,64,55)
  fill(steel[2],1,53,4,42,10,38,20,37,26,42,46,30,52,32,63,38,64,54)
  path(steel[4],3,2,49,6,42,17,38,24,42)
  path(steel[6],1,1,48,6,40,13,38,20,39)
  path(steel[3],3,4,51,10,45,16,44,21,47)
  path(steel[5],2,8,51,12,49,18,48,21,50)
  path(brass[5],2,2,54,7,46,13,42,19,44)
  path(steel[4],3,50,33,56,34,61,38,65,46)
  path(patina[4],1,47,34,56,37,61,43)
  path(coral[3],3,6,49,2,45,-1,44)
  path(coral[5],1,8,49,4,45,0,43)
  // Helmet is off-axis. Corrosion collects along the lower rim.
  oval(31,24,22,21,ink)
  for(let j=-20;j<=20;j++)for(let i=-21;i<=21;i++){
    const d=(i/21)**2+(j/20)**2
    if(d>1)continue
    const x=31+i,y=24+j,n=grit(x,y)
    const a=max(1,min(8,r(4.6-j*.13-i*.07+(n%3-1)*.5)))
    let c=brass[a]
    if(d>.89)c=j<-4?steel[8]:brass[2]
    if(n<32||(grit(i>>2,j>>2)<27&&n%3!==0))c=patina[a-1]
    dot(x,y,c)
  }
  path(brass[3],2,30,5,39,9,44,15,46,28,42,37)
  path(brass[7],1,29,5,38,9,44,17,45,24)
  path(lamp[8],1,13,15,18,9,25,5,30,4,37,5,42,8)
  // Side valve and old canvas hose.
  path(ink,7,48,22,55,24,57,31,56,36)
  path(brass[3],5,48,22,55,24,57,31,56,36)
  for(let i=0;i<4;i++)stroke(53+i,24+i*3,57+i,22+i*3,brass[5])
  oval(47,21,5,7,ink);oval(47,21,4,6,brass[6]);oval(48,21,3,5,brass[2])
  oval(48,21,2,4,patina[2]);path(brass[8],1,44,17,47,15,49,16)
  path(brass[6],1,45,25,47,27,50,26)
  // Collar and hinge.
  fill(ink,11,31,19,38,32,39,47,29,48,39,31,50,15,43)
  path(brass[3],6,14,37,23,42,33,41,46,33)
  path(brass[6],2,13,35,22,40,32,39,46,31)
  path(brass[7],1,14,40,22,45,33,44,45,37)
  path(patina[3],2,16,39,23,43,33,42,46,34)
  for(let i=0;i<4;i++)stud(20+i*7,43-r(abs(i-1)*1.3)-max(0,2*(i-1)))
  path(brass[4],2,10,51,16,48,22,48,27,52)
  path(brass[7],1,11,50,17,47,22,48,27,51)
  path(brass[3],2,25,50,32,48,38,45)
  box(16,50,5,2,lamp[5]);box(18,50,2,2,lamp[8])
  // Heavy hatch and the turquoise spirit behind the cage.
  oval(24,23,15,16,ink)
  oval(24,22,14,15,brass[4]);oval(23,21,14,14,brass[7])
  oval(23,22,13,14,brass[5])
  oval(23,22,12,13,brass[8]);oval(23,22,12,12,ink)
  oval(23,22,11,11,lamp[1])
  for(let i=0;i<10;i++){
    const a=i*PI*.2+.14
    const x=r(23+13*cos(a)),y=r(22+13.5*sin(a))
    dot(x,y,brass[1]);dot(x,y-1,brass[9])
  }
  glow(23,23,14,.85,lamp[4])
  for(let i=0;i<3;i++){
    const x=19+i*4
    path(lamp[5],3,x,28,x+1,24,x,21,x+1,19)
    path(lamp[7],1,x,27,x+1,24,x,22,x+1,19,x,17)
  }
  oval(23,24,4,3,lamp[7]);oval(23,24,2,2,lamp[9])
  path(lamp[5],1,14,21,15,18,18,15,21,14)
  for(let j of [-4,4]){
    const x=23+j,y=22+j
    stroke(x-3,12,x+2,32,patina[1],2)
    stroke(x-3,12,x+2,32,brass[5]);dot(x-2,17,brass[8])
    stroke(13,y+3,33,y-2,patina[1],2)
    stroke(13,y+2,33,y-3,brass[6]);dot(20,y,brass[9])
  }
  path(brass[5],1,14,20,21,18,28,16,33,16)
  path(brass[6],1,21,17,26,16,29,16)
  path(brass[6],1,13,28,23,25,34,24)
  dot(20,25,brass[9]);dot(28,24,brass[9])
  dot(28,21,lamp[8]);dot(29,20,lamp[6])
  glow(23,23,15,.25,lamp[6]);glow(23,23,7,.36,lamp[8])
  glow(18,51,8,.45,lamp[6])
  // Pink coral, small limpets and the last traces of red cloth.
  const p=keys(coral)
  stamp(37,0,`....57.....6
...354....752
...253.74.551..7
.7..54.53.44..75
.55.44354344..53
..5443344453553
..23334355343
.....354332
....44222
...343`,p)
  path(coral[2],3,11,41,9,37,8,32)
  path(coral[4],1,9,38,9,34,8,31)
  path(coral[4],1,9,36,5,35,3,34)
  stamp(3,24,`..7.......7
..54..6..73
.743..53.53
..43345443
...24553
..7.353
..55453
....442
...343
..443`,p)
  stamp(41,9,`..653
.7352
.6531324
.542646
..4522`,keys(patina))
  stud(42,28);stud(39,12)
  path(steel[3],1,58,40,61,44,63,46)
  path(steel[5],1,57,43,60,48,63,49)
  path(brass[5],2,54,50,61,48,64,45)
  path(brass[7],1,54,49,58,48,62,46)
  // Hauling chain, lifted out of the dark.
  const link={...keys(steel),'#':ink}
  for(let i=0;i<2;i++){
    const x=33+i*12,y=32-i*26
    stamp(x,y,`.......######
......#987665#
.....#87323333#
....#973#..#42#
....#63#....#51#
...#74#.....#42#
...#63#....#532#
..#84#.....#42#
..#63#....#532#
.#84#.....#42#
.#73#....#532#
#84#.....#42#
#63#....#532#
#84#....#42#
#74#...#532#
#545###534#
.#3445333#
..#33332#
...#####`,link)
  }
  for(let i=0;i<3;i++){
    const x=32+i*12,y=57-i*26
    stroke(x,y,x+6,y-13,ink,5)
    stroke(x,y,x+6,y-13,steel[3],3)
    stroke(x-1,y-1,x+5,y-14,steel[6])
    dot(x+1,y-4,steel[8]);dot(x+2,y-3,brass[4])
    dot(x+3,y-9,steel[7])
  }
  oval(47,41,7,7,ink)
  oval(46,41,6,6,steel[3])
  path(brass[5],2,42,46,46,48,52,45,53,41)
  path(brass[7],1,43,46,47,47,52,43)
  stamp(37,29,`........###
......##876#
....##865554#
...#865545443#
..#766e44e4433#
.#765ed33ed554#
#765ed3553e344#
#655dc4654343#
.#3445543442#
..#254443322#
...#3433dc2#
....##22cc#
....#3455c3#
....#45eec322
...#52edd2322
..#23dc433244
.#33cc333224`,{...link,'#':ink,c:brass[3],d:brass[5],e:brass[7]})
  dot(42,32,steel[8]);dot(46,30,steel[8])
  path(steel[5],1,48,49,53,46,55,40)
  path(brass[7],1,43,48,47,49,52,46)
  path(patina[3],2,56,23,57,28,55,34)
  path(brass[4],1,53,26,58,24)
  path(brass[6],1,53,30,58,28)
  path(brass[4],1,52,34,58,32)
  dot(48,20,brass[5]);dot(46,22,brass[4]);dot(44,26,steel[7])
  gleam(52,7,steel[8])
  bubble(7,17);bubble(3,9);bubble(14,6);bubble(45,6)
  dot(10,13,white);dot(4,20,foam[7]);dot(57,7,lamp[6])
  glow(32,14,30,.08,lamp[6])
}

// Mara • a pause between blows, watching the colour of the steel.
const kiln=inks('1e1024 391127 5a1228 82192a ab2526 cf3a1c f45712 ff8b17 ffc739 fff7a1')
const ash=inks('131529 222339 343451 445272 606f8d 7f93a7 9fb2bd bbcfcb d7e6db fff7e1')
const ruddy=inks('37142a 612134 842b30 a93c2d ca522e e86f33 f19349 ffaf55 ffd474 fff2a6')
function mara(){
  wash(kiln[0],kiln[3],kiln[7],22)
  for(let y=0;y<32;y+=6)for(let i=-1;i<6;i++){
    const x=i*13+((y/6)%2)*6
    box(x,y,12,5,kiln[1]);box(x,y+4,12,1,kiln[2])
    if(y>11)box(x+1,y+2,5,1,kiln[0])
  }
  glow(8,40,47,.97,kiln[6]);glow(55,32,29,.72,kiln[5])
  for(let i=0;i<17;i++){
    const x=grit(i,6)%W,y=31+grit(i,25)%19
    fill(kiln[7+i%3],x-4,54,x+1,y+4,x,y,x+5,y+7,x+8,54)
  }
  for(let i=0;i<43;i++){
    const x=grit(i,23)%W,y=grit(398,i)%40
    dot(x,y,kiln[9-i%2])
    if(i%3===2)stroke(x,y+1,x+1,y+3,kiln[6])
  }
  // Leather apron and the curved plates protecting her shoulders.
  fill(ink,8,54,9,45,14,38,26,34,27,27,43,25,46,32,56,36,64,47,64,55)
  fill(steel[2],10,53,11,44,16,39,26,36,43,32,54,36,63,46,63,53)
  fill(steel[4],43,40,49,35,55,37,60,42,54,40,52,41,46,44)
  path(steel[5],2,49,45,55,42,60,44,62,50)
  path(steel[6],1,55,43,60,45,61,49)
  path(metal[4],2,48,49,53,50,63,48)
  path(metal[7],1,55,49,60,49,62,48)
  // Neck, gorget and apron buckles.
  fill(ruddy[2],25,32,30,29,42,25,44,35,38,42,28,40)
  fill(ruddy[4],27,32,36,34,41,30,40,35,36,39,31,39)
  path(wood[1],7,19,39,26,46,39,46,48,35)
  path(wood[4],5,19,39,26,46,39,46,48,35)
  path(wood[6],1,23,39,28,44,38,44,46,35)
  fill(wood[3],22,53,24,45,41,44,45,54)
  path(wood[6],2,29,47,32,50,38,48,40,45)
  box(24,45,17,3,metal[3]);box(24,45,17,1,metal[7])
  box(29,49,10,3,wood[4])
  for(const [x,y] of [[23,42],[41,43],[33,46]])stud(x,y)
  path(wood[2],1,38,43,43,37,46,34)
  path(wood[7],1,42,42,46,37)
  path(wood[4],1,40,45,44,47,45,51)
  path(wood[1],2,24,48,28,50,35,50,41,48)
  path(wood[6],1,25,47,30,49,37,49,42,46)
  box(29,43,8,5,wood[1]);box(30,43,6,4,metal[5]);box(31,44,4,2,wood[3])
  dot(34,44,metal[7]);dot(30,43,metal[8]);dot(31,46,metal[7])
  path(steel[4],1,23,39,26,40,31,40,37,39)
  // Silver hair, gathered into a bun with one heavy braid.
  oval(43,9,10,8,ink);oval(43,9,9,7,ash[3])
  oval(42,8,8,5,ash[5]);oval(43,8,6,4,ash[3])
  path(ash[7],2,36,9,38,5,41,3,46,3,49,5)
  path(ash[4],1,39,8,43,5,48,7,50,11)
  path(ash[9],1,40,3,44,2,48,4)
  path(metal[3],5,43,8,48,14)
  path(metal[6],2,43,7,49,14)
  fill(ink,18,21,20,14,25,9,34,6,41,6,48,11,50,21,47,28,40,32,24,30)
  fill(ash[3],19,20,22,13,28,9,36,7,42,8,47,12,49,21,45,28,36,28,23,26)
  for(let j=0;j<4;j++){
    const x=48+j*2,y=22+j*5
    oval(x,y,4,5,ink);oval(x+1,y,3,5,ash[3])
    path(ash[5],2,x-2,y-2,x,y,x+2,y+1)
    path(ash[7],1,x-3,y-3,x,y-1,x+2,y-2)
    path(ash[2],1,x-1,y+3,x+2,y+1,x+2,y-1)
    dot(x+2,y+2,metal[4])
    path(ash[6],1,x-2,y+2,x+2,y,x+2,y-2)
    path(ash[2],1,x-2,y+2,x,y+4,x+2,y+4)
    dot(x+2,y-2,ash[8])
  }
  stroke(53,41,59,40,wood[1],4)
  stroke(53,41,58,40,metal[5],2)
  box(54,40,2,1,metal[8])
  path(ash[3],3,56,42,57,45,56,48)
  path(ash[6],1,55,42,56,44,55,47)
  // Heat and soot reflected in a weathered face.
  fill(ink,22,22,24,16,35,11,43,13,46,21,45,29,37,36,32,38,27,38,22,33)
  fill(ruddy[3],23,23,25,17,35,13,42,14,45,21,44,29,37,35,31,37,27,37,23,32)
  fill(ruddy[5],23,23,26,18,35,14,41,17,42,22,38,28,40,29,34,34,30,36,27,36,23,31)
  fill(ruddy[6],25,21,32,15,37,16,36,22,32,26,34,32,30,34,25,31)
  path(ruddy[8],2,23,25,24,31,27,35,30,36)
  path(ruddy[4],1,39,19,41,24,38,27)
  const face={...paint,...keys(ruddy)}
  stamp(23,18,`...22.....11AA114
...111..A1122223
..3746..166666442
.1AA1364751AAAA12
.A&9767768w#%G116
.B8H777656H#BE434
.868675555666544
.78786..56..4344
.69666..6555.34
.82A12..655..4`,face)
  path(ruddy[7],1,24,26,26,25,27,24)
  path(ruddy[1],1,26,30,29,31,33,31,36,29)
  box(29,32,3,1,ruddy[7])
  path(ruddy[7],1,28,35,31,35,34,33)
  dot(36,26,ruddy[3]);dot(39,26,ruddy[5]);dot(37,27,ruddy[2])
  dot(39,22,ruddy[3]);dot(38,21,ruddy[5])
  path(ruddy[3],1,38,24,40,23,41,23)
  stamp(41,20,`..123
.25642
.57232
.433524
..4342
..232
...l
..qxq
...q`,{...face,q:lamp[5],x:lamp[8]})
  // A lock falls loose when she bends over the forge.
  fill(ash[1],20,26,21,18,25,12,36,9,42,12,40,14,33,16,28,17,24,20,22,26)
  fill(ash[4],20,22,21,14,27,10,33,8,41,8,44,11,39,11,34,14,25,17,21,21)
  fill(ash[6],22,18,23,13,30,9,36,8,41,9,34,10,31,13,27,14)
  path(ash[8],1,21,18,23,14,28,11,34,9,40,8)
  path(ash[7],1,19,23,24,17,31,14,36,12)
  path(ash[5],2,43,12,44,16,42,21)
  path(ash[4],1,40,13,39,16,42,21)
  path(ash[1],1,34,15,31,19,27,21)
  path(ash[6],1,42,9,46,14,46,18)
  path(ash[9],1,25,13,29,10,35,8)
  path(ash[2],1,36,13,40,14,42,16)
  path(ash[4],2,39,11,42,14,43,20)
  path(ash[6],1,39,10,43,13,44,18)
  path(ash[3],1,22,20,22,24,23,25)
  path(ash[5],1,20,20,23,16,28,14)
  dot(42,20,ash[3]);dot(41,19,ash[2]);dot(41,18,ash[3])
  // Firelight catches both eyes and the tip of her nose.
  stamp(23,19,`..AAB..5..A11A
.63312.44A33444
.AAAB..7761AAAB
.A#I76.779#&749
.A&7776.8I3BC54
.8767655676654
.786665...766`,face)
  dot(25,22,white);dot(33,22,white)
  path(ruddy[7],1,28,24,26,26,28,26)
  path(ruddy[4],1,27,28,31,27,33,28)
  path(ruddy[6],1,28,28,30,28,31,29)
  dot(30,24,ruddy[7]);dot(38,21,ruddy[2])
  path(ruddy[3],1,26,31,27,32,30,33,34,32)
  path(ruddy[1],1,27,30,30,31,33,31,35,30)
  box(30,32,3,1,ruddy[7]);dot(35,31,ruddy[5])
  dot(40,29,ruddy[7]);dot(36,27,ruddy[6]);dot(37,27,ruddy[3])
  // A square-faced hammer, bright along its striking edge.
  stroke(14,25,20,54,ink,7)
  stroke(14,25,20,54,wood[4],5)
  stroke(13,28,18,52,wood[7])
  fill(ink,2,18,8,16,17,16,20,18,22,27,18,31,6,33,3,31)
  fill(steel[3],3,19,8,17,17,17,19,19,21,27,17,30,7,32,4,30)
  fill(steel[6],4,19,9,17,18,17,20,19,12,21,6,21)
  fill(steel[4],6,21,11,21,12,27,7,28)
  fill(steel[2],11,21,18,20,20,27,13,28)
  path(steel[8],1,5,19,10,18,17,17)
  path(steel[5],1,12,21,13,27)
  path(kiln[6],2,5,25,7,30,14,29,20,28)
  path(kiln[9],1,6,29,8,31,17,29)
  path(kiln[7],1,8,32,19,30)
  box(14,23,3,3,wood[4]);dot(15,24,metal[6])
  fill(steel[3],5,22,9,22,11,27,6,28)
  path(steel[6],1,5,23,10,22,11,26)
  path(steel[7],1,6,24,10,23)
  path(steel[2],1,5,28,10,27,11,27)
  path(kiln[8],1,11,28,15,28,19,27)
  dot(8,26,kiln[7]);dot(7,26,kiln[6]);dot(17,21,steel[4])
  path(steel[5],1,13,19,15,18,18,18)
  fill(ink,4,53,7,48,11,44,16,44,16,53)
  fill(steel[4],6,53,8,48,11,46,15,47,15,53)
  stroke(8,47,13,50,kiln[8])
  stroke(10,46,15,49,wood[1],3)
  stroke(11,45,15,47,metal[5])
  stamp(11,37,`...######
..#664466#
.#68975454#
#643345334#
#786344665#
.#32666543#
.#76443343#
..#6433563#
..#5756443#
...######`,face)
  dot(15,40,skin[9]);dot(17,41,skin[8]);dot(17,45,skin[2])
  path(wood[2],1,11,41,16,42,20,42)
  path(skin[2],1,14,39,17,39,19,40)
  glow(6,31,13,.35,kiln[7])
  spark(6,29,kiln[9],2,3)
  dot(23,42,kiln[9]);dot(25,46,kiln[7]);dot(14,34,kiln[8])
}

// Pip • a little more interested in a butterfly than the way home.
const russet=inks('291327 4c1825 792528 a63b26 cf5121 ea691c f98922 ffa83a ffd158 fff0a7')
const cream=inks('543040 965043 c37452 db9368 f0af78 f8c892 ffe0a5 fff0bf fff6d5 ffffee')
const reed=inks('112330 1d3c3a 2b5341 436e42 6d9145 9ba846 c1bb4d e4cf66 f6e792 fff6bf')
function pip(){
  wash(rain[5],rain[9],foam[5],19)
  path(rain[8],1,0,9,6,9,12,7,25,8,31,7,41,7)
  path(white,2,0,12,8,12,16,9,23,10)
  fill(rain[6],-1,15,6,13,10,15,14,15,20,18,32,19,-1,19)
  box(0,19,64,12,foam[6])
  box(0,19,64,1,foam[5])
  for(let i=0;i<36;i++){
    const x=grit(847,i)%64,y=grit(i,314)%10+20
    box(x,y,1+i%5,1,foam[i%4===1?9:7])
  }
  fill(cream[6],-2,26,11,29,21,30,45,29,65,25,66,57,-2,57)
  path(white,1,0,25,4,27,20,28,40,30,55,28,64,25)
  fill(reed[6],0,31,11,32,24,39,47,40,64,33,65,52,0,52)
  for(let i=0;i<51;i++){
    const x=grit(i,792)%64,y=grit(92,i)%15+36
    path(reed[i%4+3],2,x-3,y-3,x,y,x+5,y)
  }
  fill(rain[5],-2,16,4,15,10,17,14,17,16,19,-2,19)
  path(white,1,53,27,58,25,60,25,64,23)
  for(let i=0;i<36;i++){
    const x=grit(i,837)%64,y=grit(i,329)%8+27
    if(y>29||x>56)dot(x,y,cream[5+i%4])
  }
  path(blue[4],1,6,4,10,5,12,3,16,3)
  path(blue[4],1,2,6,4,7,6,6)
  stroke(4,19,9,19,foam[8])
  fill(reed[1],10,48,32,43,46,48,52,52,16,52)
  stroke(26,51,41,51,reed[0])
  // The wind catches the end of his brush.
  fill(russet[0],31,48,20,49,11,44,5,38,3,32,2,23,5,25,5,20,10,25,15,28,16,27,21,35,26,40)
  fill(russet[3],28,47,19,47,11,43,7,38,4,32,3,25,16,29,20,35,24,41)
  fill(russet[5],24,45,16,42,11,37,7,29,16,29,21,38)
  fill(russet[7],17,39,14,32,9,29,12,26,17,31,21,38,16,35)
  fill(cream[6],5,34,3,26,6,27,6,23,10,26,14,28,15,33,12,32,14,36,10,34,9,37)
  fill(cream[9],4,30,3,25,7,28,6,23,11,27,14,29,14,31,9,29,11,33,7,31,7,34)
  stroke(14,40,18,42,russet[6])
  dot(17,33,russet[8]);dot(14,37,cream[6]);dot(9,35,cream[3])
  path(cream[9],1,13,28,15,29,18,33)
  path(russet[6],1,16,39,19,41,17,41)
  // Hind leg, breast and black socks.
  fill(ink,15,50,17,44,16,40,22,32,31,27,41,32,45,37,45,46,48,48,46,51)
  fill(russet[3],17,49,19,44,17,40,23,33,33,28,42,34,39,45,42,49)
  fill(russet[6],18,42,20,36,26,31,33,32,31,37,25,39,23,43)
  fill(russet[7],19,39,22,34,29,31,25,36)
  fill(russet[2],23,46,26,40,28,45,33,47,37,50,25,50)
  for(const [x,y] of [[21,47],[42,45],[32,46]]){
    stamp(x-2,y-3,`##001##
#120113#
#1011220#
#03444320#
#01322110#
#########`,{...paint,...keys(russet)})
  }
  fill(cream[4],28,32,41,29,44,36,41,44,40,42,36,47,32,43,30,44,30,40,27,41)
  fill(cream[7],30,35,41,30,44,36,40,42,37,45,36,41,33,42)
  path(cream[9],2,42,34,42,37,38,41)
  path(cream[2],1,29,36,32,40,35,41)
  // Ears, one half cocked at the fluttering wings.
  fill(ink,20,25,16,15,16,6,19,5,24,8,32,15,37,14,43,6,47,3,49,4,50,13,48,22)
  fill(russet[6],21,25,17,15,17,9,20,7,31,16,37,15,44,7,48,6,49,13,46,23)
  fill(russet[2],21,21,19,11,20,9,29,17,41,16,47,7,48,13,46,21)
  fill(cream[3],22,20,21,12,27,18,22,17)
  fill(cream[3],42,16,46,10,46,17,45,15)
  fill(cream[6],23,21,21,16,25,18,24,15,30,19)
  fill(cream[7],42,17,46,13,46,19)
  path(cream[8],1,20,7,24,10,29,15)
  path(cream[9],1,40,13,44,8,47,6)
  // The two cheek tufts overlap the neck and stand away in the breeze.
  fill(russet[0],18,28,23,22,26,17,33,13,37,11,37,13,43,14,48,19,50,24,53,27,50,28,51,30,44,33,38,36,29,36,21,33,22,31,18,31,21,28)
  fill(russet[5],20,27,26,19,32,15,36,13,37,14,43,15,47,19,49,24,51,27,47,30,38,34,26,33,20,30,24,28)
  fill(russet[7],23,25,27,19,34,15,36,14,37,15,42,15,46,19,48,25,41,27,36,31,34,23,30,21)
  fill(russet[6],25,24,27,20,34,17,39,17,41,20,38,23,36,26,32,23)
  fill(russet[8],40,24,39,22,41,18,42,16,46,20,47,24)
  path(cream[8],1,34,15,36,14,42,15,46,19)
  stamp(21,18,`...................76
..........87......7997
......89997......78.##7
....67777.........8#00#
.......####.......#0W00#
.....##10W0#......#10u#
.....7#3002#....88b#bbLL
...467a#11#8...8888LKLLL
..7LMM88887...88LMMMMMMMLL
.KMMNNNMMMLL88LMM####NNM
MMNNNNNNNNMMLLNN#bu##NNMM
.LLMMNNNNNNNNNNNN###NNMHLLLL
IIKLMMMMNNNNN#MNNN#N#MH
...IKLMMMMNNNN#####NMH
......IKKKLMMNNNNNMHK
.........HHILMMMMKK
`,{...paint,...keys(russet),...keys(cream,'ABCDEFGHIL'),K:cream[6],L:cream[7],M:cream[8],N:cream[9]})
  stamp(26,22,`..#####..
.##1##w#.
.#01###2#
..#6652#.
...###..9`,{...paint,...keys(russet)})
  stamp(39,21,`.####.
#1##w#
#1###0
#4453#
.###.`,{...paint,...keys(russet)})
  dot(31,24,steel[2]);dot(41,23,steel[2])
  path(russet[3],1,24,24,21,27,25,26)
  path(cream[8],1,23,28,21,30,23,30)
  path(cream[6],1,47,27,51,27,48,25)
  path(cream[8],1,46,28,49,29,46,30)
  path(russet[0],1,50,25,52,27,49,28,51,30,44,33)
  path(cream[9],1,43,35,41,39,38,41)
  path(cream[8],1,42,35,39,38,36,39)
  path(cream[5],1,30,35,35,37,31,37,36,40)
  path(cream[6],1,31,39,35,43,36,42)
  dot(35,36,cream[7]);dot(27,34,cream[5]);dot(35,42,cream[8])
  stroke(27,36,23,39,russet[5])
  path(russet[3],1,24,43,26,42,28,38)
  dot(21,39,cream[6]);dot(23,38,russet[8]);dot(30,43,russet[4])
  dot(31,30,cream[3]);dot(34,29,cream[3]);dot(33,31,cream[4])
  dot(43,29,cream[3]);dot(42,30,cream[4]);dot(44,27,cream[4])
  dot(36,29,cream[9]);dot(39,28,steel[5])
  // A scattering of sea daisies through the grass.
  for(let i=0;i<21;i++){
    const x=grit(i,128)%64
    if(x>12&&x<49)continue
    const y=40+grit(i,193)%13
    stroke(x-3,y-8+i%4,x,y,reed[i%4+1],2)
    stroke(x+2,y-6,x,y,reed[i%4+2])
    if(i%2===1)gleam(x-3,y-8+i%4,cream[9])
    dot(x-3,y-8+i%4,oil[5])
  }
  path(reed[2],2,2,52,3,47,6,45)
  path(reed[6],1,1,45,3,49,2,50)
  path(reed[3],2,54,53,53,48,57,45)
  path(reed[6],1,52,47,54,51,57,48)
  path(reed[1],1,62,49,59,46,57,42)
  for(const [x,y] of [[5,40],[12,47],[50,44],[59,35]]){
    box(x-1,y,3,1,white);box(x,y-1,1,3,white)
    dot(x,y,oil[5])
  }
  stamp(50,5,`......##.
.....#pf#
..##.#fs#
.#pf#dsfi#
.#df#di##
..#ib#mf#
..##b#i#
..#f###
...#.`,{...paint,s:lamp[7],f:lamp[5],i:foam[5]})
  dot(55,8,white)
  dot(58,5,white);dot(51,12,foam[3])
  path(reed[2],1,3,52,7,49,8,49)
  path(reed[2],1,16,52,13,50,11,50)
  stroke(59,50,62,46,reed[4])
  dot(59,50,cream[6]);dot(61,47,reed[7])
  stroke(54,11,53,14,blue[2])
  dot(52,13,white)
}

// The Hollow Angler • reflected light on black plate and a pearl in the dark.
const scute=inks('06091a 0d112a 141b38 1c2b50 243e65 315c82 4181a0 6aacb7 8be3df c9ffee')
const flesh=inks('16091e 360920 5b0c22 89162a b41830 db2932 f64838 ff7254 fca074 ffe2a6')
const bone=inks('21182e 41273f 61405a 885768 a0787f b39390 d3b299 eacba9 fce9bf fffff1')
function angler(){
  wash(abyss[0],abyss[3],abyss[1],13)
  glow(25,6,32,.6,abyss[6])
  raybeam(26,-.2,3,36,abyss[8],.19)
  flecks(75,34,foam[8],foam[4])
  for(const [x,y,w] of [[3,11,3],[8,6,3],[14,4,2],[53,7,2],[60,13,5]]){
    fill(blue[0],x-w,-2,x+w,-1,x,y)
    stroke(x-1,y-3,x-w,0,blue[2])
    dot(x,y-1,foam[3])
  }
  for(const [x,y] of [[6,12],[12,8],[48,5],[51,9],[4,40]])bubble(x,y)
  // Barbs serve as a counterweight to the bulk of the jaw.
  for(const [x,y,u,v] of [[20,24,5,9],[14,29,-1,20],[8,36,0,31],[44,17,48,7],[45,20,58,9],[48,26,65,13],[51,32,64,23],[52,39,66,34],[49,46,63,44]]){
    const d=x>32?1:-1
    fill(ink,x-d*10,y,u,v-1,u+d,v+2,x+d*3,y+5)
    fill(foam[3],x-d*7,y,u,v+1,x+d*2,y+4)
    fill(lamp[5],x,y+1,u,v,x+d*2,y+3)
    stroke(x,y,u,v,lamp[7])
    stroke((x+u)/2,(y+v)/2,u,v,foam[9])
  }
  fill(scute[0],3,35,5,26,13,16,21,16,24,12,33,14,39,12,47,15,56,22,59,32,57,43,53,48,44,53,15,53,7,47)
  fill(scute[3],4,35,7,26,14,17,26,16,34,14,41,14,47,16,54,22,58,32,55,43,52,47,42,52,16,52,8,46)
  fill(scute[2],13,44,21,21,43,15,51,22,54,37,52,45,44,51,21,52)
  for(const [x,y] of [[43,16],[49,23],[51,31],[50,39]]){
    fill(scute[1],x,y+5,x+5,y-2,x+9,y+1,x+4,y+4,x+2,y+8)
    path(scute[4],2,x,y+4,x+3,y+1,x+6,y)
    path(scute[5],1,x,y+5,x+1,y+2,x+6,y)
    stroke(x+5,y,x+7,y-1,scute[7])
    dot(x+1,y+6,scute[6]);dot(x+5,y+4,scute[5])
  }
  path(scute[5],2,4,38,5,29,8,23,12,19)
  path(scute[7],1,5,30,9,23,15,17)
  path(scute[6],1,6,40,5,34,8,29)
  path(scute[5],1,50,44,55,41,56,39)
  path(scute[4],1,24,15,29,13,35,14)
  path(scute[6],1,25,15,31,14,33,15)
  // Red recesses around the eyes and a catlike pupil in each.
  stamp(10,16,`....########.............######
..##01222221##........###12110##
.##16P6P8P6411###...##158PP59110#
##1486P#FP854100####148PP#F986410#
.#13568#F854310000001457P#F866311#
..#1346#P543200111111347P#864311#
...#123634320013344201357654321#
....##11111000245554200111110##
......######02467887521#####`,{...paint,...keys(flesh)})
  // A broken brow of wet steel sweeping out into fins.
  for(const d of [-1,1]){
    const x=d===1?27:26
    const poly=(c,...a)=>fill(c,...a.map((v,i)=>i%2?v:x+v*d))
    poly(scute[0],-1,21,3,17,9,15,22,9,20,15,15,18,7,19,1,23)
    poly(scute[4],0,20,4,17,11,15,21,10,19,14,15,17,6,18,1,22)
    poly(scute[6],1,20,8,16,14,14,20,11,16,15,8,17)
    path(scute[8],1,x+d*4,18,x+d*11,15,x+d*20,11)
    path(scute[2],2,x+d,18,x+d*4,16,x+d*10,15,x+d*13,12)
    path(scute[6],1,x+d,17,x+d*4,16,x+d*8,16,x+d*12,13)
    dot(x+d*18,13,white)
  }
  // A dark throat and the red gum line follow its uneven arch.
  fill(scute[0],6,37,11,30,18,25,27,23,35,25,44,30,50,39,48,46,42,50,15,51,8,46)
  fill(flesh[3],7,37,12,30,20,25,27,24,36,26,44,31,49,39,47,46,42,49,15,50,9,45)
  fill(flesh[7],9,36,15,29,21,26,30,25,39,28,46,35,47,43,44,46,38,48,17,49,11,45)
  fill(flesh[4],10,37,16,30,25,26,32,26,42,32,46,38,45,44,38,47,16,47,11,43)
  fill(flesh[1],11,38,14,33,21,29,29,27,39,30,44,36,45,42,39,46,16,46,12,44)
  oval(28,36,13,7,flesh[0])
  fill(flesh[3],14,43,20,39,26,37,34,38,40,41,43,45,19,46)
  fill(flesh[5],19,43,25,39,32,39,39,44,35,46,18,45)
  path(flesh[7],1,20,42,25,40,31,40)
  path(flesh[6],1,26,44,29,42,34,43)
  // Each distinct fang catches the lure overhead.
  function tooth(x,y,a,b,w){
    const d=b<0?-1:1
    fill(bone[1],x-w-1,y,x+w+1,y,x+a+1,y+b,x+a,y+b+d,x+a-1,y+b)
    fill(bone[5],x-w,y,x+w,y,x+a,y+b)
    fill(bone[8],x-w,y,x+1,y,x+a,y+b)
    stroke(x-w,y,x+a,y+b,bone[9])
    box(x-w,y,w*2+1,1,bone[6])
    box(x-w,y,w,1,bone[9])
  }
  for(const p of [[11,36,4,2,2],[14,32,5,4,2],[18,29,3,8,2],[23,28,1,5,1],[27,27,0,7,2],[32,28,-1,5,1],[37,29,-3,9,2],[42,32,-4,5,2],[45,36,-4,3,2],[12,43,4,-3,2],[16,45,3,-8,2],[21,46,1,-4,2],[26,46,0,-5,1],[31,46,-1,-5,2],[36,46,-2,-6,1],[41,45,-4,-8,2],[45,42,-4,-2,1]])tooth(...p)
  path(flesh[8],1,11,33,16,28,25,25,34,26,39,29,42,30)
  path(flesh[7],1,9,44,13,47,21,48,33,48,41,47,47,44)
  path(scute[4],1,14,50,30,50,44,49)
  path(scute[6],1,20,50,28,50,33,49)
  // Reflected reds in the flickering water under the jaw.
  path(scute[4],1,14,51,23,51,28,50,36,50,44,49)
  path(scute[5],1,8,44,10,47,13,49)
  path(scute[5],1,44,29,48,33,50,38,50,43)
  path(scute[7],1,47,31,49,35,50,37)
  path(scute[7],1,10,30,9,33,7,35)
  path(scute[7],1,15,27,19,24,22,24)
  stroke(34,24,41,27,scute[5])
  stroke(36,25,39,26,scute[7])
  for(const [x,y] of [[48,21],[44,27],[50,28],[55,31],[53,35],[9,25],[6,37],[53,41],[26,20]]){
    dot(x,y,scute[7]);dot(x-2,y+2,scute[5]);dot(x+1,y+1,scute[2])
  }
  for(const [x,y] of [[45,34],[48,40],[34,48],[11,42],[9,40],[24,26]]){
    dot(x,y,flesh[9]);dot(x-1,y+1,flesh[7])
  }
  for(const [x,y] of [[16,19],[36,19]]){
    box(x-1,y,6,2,flesh[5]);box(x,y,4,3,kiln[7])
    box(x+1,y,2,3,metal[6])
    glow(x,y,8,.29,flesh[6])
    box(x+2,y,1,4,ink)
    dot(x,y,white);dot(x+3,y,white)
    dot(x+1,y+1,metal[7]);dot(x,y+2,metal[4])
    dot(x-2,y-1,scute[7])
  }
  path(scute[6],1,21,17,24,18,27,20,30,18)
  path(scute[4],1,24,20,26,21,29,21)
  path(scute[8],1,25,23,28,23,30,24)
  path(scute[2],1,46,21,47,23,51,21)
  path(scute[5],1,42,24,46,22,47,18)
  // Bioluminescent lure.
  path(scute[0],5,33,15,33,9,31,5,27,3,23,3,20,6,20,8)
  path(foam[4],3,33,15,33,9,31,5,27,3,23,3,20,6,20,8)
  path(lamp[6],1,32,15,32,9,30,5,27,4,23,4,20,7)
  path(lamp[7],1,34,10,31,5,27,3,23,3,21,5)
  dot(34,12,lamp[7]);dot(33,8,white);dot(32,14,white)
  glow(20,9,16,.6,lamp[6])
  oval(20,9,4,4,lamp[5]);oval(20,9,3,3,lamp[8]);oval(20,9,2,2,white)
}

// A shore crab • salt crystals and armour the colour of wet slate.
const claw=inks('250f21 521327 851b25 b52822 dc3821 f45313 ff7712 ffa22e ffd366 fff4be')
const dune=inks('462038 663044 8f4041 b85e41 dc7b42 ec9654 f9b563 f6d389 ffe7ad fffff4')
function crab(){
  wash(foam[5],rain[8],foam[7],16)
  path(white,2,0,9,6,9,10,7,16,7,22,8,30,8)
  path(rain[8],2,0,10,10,9,17,10,34,10)
  fill(dune[8],39,12,46,11,50,8,55,9,58,6,61,5,65,6,65,15,39,14)
  path(white,1,43,11,48,10,51,8,56,8,60,5,64,5)
  path(blue[3],1,10,4,13,5,15,3,18,3)
  path(blue[3],1,3,6,6,7,8,6)
  path(white,1,40,5,42,6,44,4)
  box(0,16,64,16,foam[5])
  for(let i=0;i<39;i++){
    const x=grit(i,28)%64,y=16+grit(i,7)%12
    box(x,y,1+i%4,1,foam[4+i%4])
  }
  box(0,29,64,23,dune[6])
  for(let i=0;i<114;i++){
    const x=grit(i,373)%64,y=29+grit(i,32)%24
    box(x,y,1+i%3,1,dune[4+i%5])
  }
  fill(foam[7],-2,22,17,25,26,29,53,26,65,24,65,32,34,34,19,33,-2,29)
  path(white,2,0,27,10,30,36,34,56,33,63,31)
  oval(32,44,24,4,dune[3])
  oval(34,44,19,3,wood[2])
  fill(wood[1],9,44,21,40,31,40,29,45,20,46,7,45)
  for(let i=0;i<54;i++){
    const x=grit(i,421)%64,y=39+grit(i,159)%14
    if(x>=15&&x<=45&&y<47){
      box(x,y,1+i%4,1,wood[1+i%3])
    }else{
      box(x,y,1+i%2,1,dune[i%4+4])
      dot(x+1,y+1,dune[8])
    }
  }
  path(dune[7],1,18,47,25,47,31,48)
  path(dune[4],1,2,43,7,44,12,45)
  for(const d of [-1,1]){
    for(let i=0;i<3;i++){
      const x=33+d*(25-i*5),y=32+i*2
      const u=x+d*4,v=y+9+i*2
      path(ink,5,33,y+2,x-d*4,y-2,x,y,u-d,v-2)
      path(scute[4],3,33,y+1,x-d*4,y-3,x,y,u-d,v-3)
      path(steel[7],1,x-d*6,y-4,x-d*2,y-4,x+d,y)
      path(scute[2],2,x,y+1,u-d,v-3)
      fill(ink,u-d*4,v-7,u,v-4,u+d,v+1,u-d*2,v-1)
      stroke(u-d,v-4,u,v-1,claw[4])
      dot(x-d*2,y-2,steel[6])
      path(steel[4],1,x,y-1,x+d*2,y+1,u-d,v-5)
      stroke(u-d*3,v-5,u-d,v-7,steel[6])
      dot(x,y-2,steel[8])
      stroke(u-d*2,v-2,u-d,v-1,claw[6])
    }
  }
  // The shell is edged in three rows of barnacled barbs.
  fill(ink,12,29,15,18,21,14,30,10,39,10,46,15,52,23,52,34,43,40,28,40,19,36)
  fill(steel[3],12,27,17,18,24,14,34,11,41,13,48,18,51,24,49,33,42,36,27,37,18,34)
  for(const [x,y,u,v] of [[20,20,15,12],[26,17,24,6],[34,14,35,6],[42,17,45,9],[48,20,53,15]]){
    fill(ink,x-6,y+3,u,v-1,x+5,y+1)
    fill(scute[4],x-5,y+3,u,v,x+4,y+1)
    fill(steel[6],x-3,y+1,u,v,x+1,y-1)
    stroke(x,y-2,u,v,steel[8])
    stroke(u,v,u,v+1,white)
  }
  path(steel[2],4,16,26,23,20,32,18,39,16,47,19)
  path(steel[6],2,17,25,24,19,34,16,42,16,45,18)
  path(steel[8],1,21,21,26,18,33,16,39,15,43,16)
  path(steel[4],2,18,29,26,25,33,24,40,27,47,23,50,21)
  path(steel[6],1,24,25,29,23,36,24,40,26,47,23)
  path(ink,4,22,28,29,26,40,29,45,26,49,24)
  for(const [x,y] of [[21,23],[27,20],[31,22],[39,18],[43,20],[47,19]]){
    box(x,y,2,2,steel[3])
    dot(x,y,steel[7]);dot(x-2,y-1,steel[6])
  }
  // Eyes and mandibles under a deep brow.
  stamp(24,24,`...6......5678......7.
..#066...345666...#66#
..##047663212236660###
..####1000010000011####
..#45####10##1###65###
..#6875664#####5677##
...#wW89856###678W6#
...##667888#1#78986#
....##2463#434#45##
....#1####55665####
....#0134205502310#
.....#0120#33#013#
.....#1244#44#35#
......#13#4054#3#
.......#1#2303##
.......########`,{...paint,...keys(claw)})
  path(steel[4],2,24,32,29,36,31,36)
  path(steel[6],1,26,32,28,34,30,35)
  path(steel[5],1,43,34,46,31,47,28)
  path(steel[7],1,30,35,32,36,34,34)
  path(steel[7],1,44,34,43,36,41,35)
  stamp(27,24,`87......5678.....88
7887..2455677656887
345687332234333754.
..2456532232234331
..122323334422210
540...........045`,keys(steel))
  stamp(27,29,`877654......6757
588w976...679w98
.4689976#677986
..123455.54431`,{...paint,...keys(claw)})
  path(steel[2],1,34,24,37,25,41,24)
  path(steel[5],1,31,21,34,19,41,18,44,20)
  path(steel[7],1,35,21,39,20,41,19)
  dot(26,17,white);dot(34,16,white);dot(37,18,steel[7]);dot(30,21,steel[8])
  path(steel[4],2,25,37,30,40,36,41,41,39,44,36)
  path(steel[2],2,25,38,30,41,35,42,42,40,44,37)
  stroke(30,39,34,40,steel[6])
  stroke(40,40,42,38,steel[6])
  stamp(32,34,`..#.#.
.#3543#.
#37F77F3#
#6511145#
#62###25#
.4.#5#.4
...#7#
...#`,{...paint,...keys(claw)})
  dot(30,30,white);dot(40,30,white);dot(42,29,claw[8])
  path(steel[5],1,47,24,44,27,43,29)
  path(steel[3],1,25,25,27,28,30,28)
  // Smaller claw held guardwise, larger claw coming right out of frame.
  fill(ink,49,31,47,24,49,17,52,12,54,14,56,22,57,20,57,15,56,10,61,14,64,21,63,28,58,34,51,34)
  fill(claw[3],50,30,48,24,50,17,52,14,55,24,57,23,59,17,57,12,61,16,63,21,62,28,57,32,52,32)
  fill(claw[6],51,29,49,21,52,15,54,22,55,26,60,22,60,17,58,13,62,18,62,24,57,29)
  path(claw[8],2,50,22,52,17,54,24,52,25)
  path(claw[8],1,59,14,61,18,61,23,57,27)
  path(claw[4],1,50,28,55,31,59,30)
  dot(52,17,white);dot(61,19,white);dot(59,26,white)
  fill(ink,0,29,0,20,5,14,12,11,22,12,23,14,17,17,12,20,16,23,13,26,20,25,19,22,24,24,27,22,28,29,26,36,21,40,12,41,5,38)
  fill(claw[3],1,28,1,20,6,14,13,12,21,13,11,19,11,22,14,23,11,27,18,27,22,25,25,25,27,23,27,29,25,36,21,39,12,40,5,36)
  fill(claw[5],2,27,2,20,7,15,14,13,20,13,12,17,9,20,10,24,14,29,22,26,27,24,26,30,21,36,12,37,6,34)
  fill(claw[7],3,25,3,20,7,16,14,13,18,13,10,17,7,22,12,28,10,31,5,29)
  fill(claw[7],16,31,23,26,27,24,25,30,21,33,17,34)
  fill(claw[2],2,29,6,33,15,37,23,35,20,39,10,39,6,37)
  path(claw[8],2,4,21,9,16,15,14,19,14)
  path(claw[8],1,16,30,21,27,24,27,26,24)
  path(claw[9],1,3,23,4,19,10,15,16,13,21,13)
  path(claw[4],1,6,25,11,29,15,32,19,31)
  path(claw[4],1,7,35,12,38,17,38)
  path(claw[6],1,4,30,9,33,13,35)
  path(claw[1],1,11,22,14,24,11,26)
  dot(8,24,claw[8]);dot(5,29,claw[7]);dot(17,36,claw[7]);dot(23,29,claw[9])
  gleam(7,17,white)
  dot(14,14,white);dot(21,27,white);dot(10,30,claw[8])
  path(claw[4],2,13,25,18,27,18,23,22,25,25,24)
  path(claw[8],1,14,25,17,26,18,23,22,25,26,23)
  path(claw[6],1,19,24,22,26,26,24)
  path(claw[1],1,10,20,13,23,11,26)
  dot(12,21,claw[4]);dot(14,25,claw[6]);dot(18,23,white)
  path(claw[1],1,25,34,24,37,20,39)
  path(claw[5],1,17,38,22,36,25,32)
  dot(22,32,claw[8]);dot(24,30,claw[4])
  for(const [x,y] of [[15,32],[6,28],[5,23],[51,26],[56,30],[59,24],[10,35]]){
    dot(x,y,claw[7]);dot(x+1,y+1,claw[4])
  }
  for(const [x,y] of [[15,46],[4,42],[54,44],[48,49],[11,49]]){
    box(x-1,y,3,1,white);dot(x,y-1,dune[8]);dot(x-2,y+1,dune[8])
    dot(x+3,y-2,white)
  }
  stroke(2,37,0,35,foam[8])
  dot(1,33,white);dot(58,36,white);dot(61,34,foam[9])
  dot(24,17,steel[5])
  path(steel[4],1,26,16,28,13,29,13)
  dot(28,15,steel[6]);dot(37,14,steel[6])
  path(steel[3],1,22,34,24,34,26,36)
  stroke(18,43,21,39,steel[3])
  path(steel[4],1,16,43,18,39,21,38)
  stroke(19,39,22,38,steel[6])
  stroke(13,42,15,40,steel[5])
  stroke(12,40,13,40,steel[8])
  dot(12,39,steel[5]);dot(14,40,steel[4])
  path(steel[4],1,44,37,48,37,50,41)
  path(steel[5],1,50,34,53,35,56,39)
  path(steel[4],1,57,34,60,35,60,37)
  stroke(48,36,49,37,steel[7])
  dot(53,35,steel[7]);dot(50,38,steel[5]);dot(24,38,steel[5])
  stroke(16,46,17,48,claw[5]);stroke(51,46,52,48,claw[5])
  dot(55,44,claw[7]);dot(55,42,claw[4])
  dot(24,44,wood[3]);dot(27,43,wood[4]);dot(31,46,wood[3])
  path(wood[1],1,37,43,41,42,47,42)
  stroke(36,45,42,45,wood[2]);dot(41,44,wood[3]);dot(39,46,wood[3])
}

// The hound • just one bound ahead of the breaking surf.
const fin=inks('080d21 101835 152946 153f58 16586b 237781 3fa294 6bc2a9 9de6c5 d8ffdc')
const squall=inks('151533 22234b 32376b 485492 636fb0 818cc6 a8afd8 cedbec e6f7ee ffffdf')
function hound(){
  wash(squall[1],squall[4],rain[7],21)
  glow(49,6,32,.54,foam[8])
  fill(squall[3],-2,29,10,18,12,13,15,12,19,14,29,19,38,29)
  fill(squall[2],-2,26,5,23,11,18,13,16,17,22,24,27)
  box(0,28,64,24,foam[3])
  for(let i=0;i<62;i++){
    const x=grit(i,796)%64,y=grit(i,279)%32
    stroke(x,y,x+3+i%4,y-2-i%3,y<19?squall[4+i%3]:rain[5])
  }
  fill(foam[6],-3,32,5,30,14,34,45,31,58,17,59,23,65,20,65,48,0,48)
  path(foam[8],2,0,30,4,30,11,33,45,32,53,26,57,20,56,24,64,20)
  for(let i=0;i<79;i++){
    const x=grit(i,911)%64,y=30+grit(i,29)%21
    stroke(x,y,x+3+i%3,y-1,foam[3+i%6])
  }
  // The ridge of the spine leads back to a fish's forked tail.
  fill(ink,39,29,46,19,55,16,58,14,57,7,54,5,59,7,62,4,62,12,60,19,54,24,49,29)
  fill(fin[4],43,27,49,20,57,16,59,12,57,7,59,9,61,6,61,12,59,18,53,24)
  path(fin[7],1,47,24,55,18,59,16,61,12,61,8)
  stroke(58,11,57,6,fin[6]);dot(57,6,fin[9]);dot(61,6,fin[9])
  fill(ink,13,30,23,19,29,12,36,9,43,10,50,15,56,28,53,33,41,39,39,45,27,44,21,37)
  fill(fin[3],16,31,29,14,36,10,43,11,49,15,55,27,52,33,38,39,37,43,28,41,22,35)
  fill(fin[5],27,16,36,10,45,12,50,18,51,22,44,17,34,20)
  path(fin[6],2,42,14,47,16,52,23,53,27)
  for(const [x,y,u,v] of [[24,15,20,7],[30,12,27,2],[36,12,37,4],[42,14,47,5],[48,19,54,12]]){
    fill(ink,x-5,y+1,u,v-1,x+4,y+3)
    fill(fin[5],x-3,y+1,u,v,x+3,y+2)
    fill(fin[7],x-1,y,u,v,x+2,y+1)
    stroke(u,v,x+1,y,fin[8])
    dot(u,v,white)
  }
  // Leg stretched towards the viewer. Black pads under pearl claws.
  fill(ink,29,31,38,22,47,23,51,28,50,33,44,39,40,43,39,48,30,50,24,47,25,43,33,38)
  fill(fin[2],34,32,39,24,46,24,50,29,48,34,39,42,38,47,31,48,26,46,32,40,36,38)
  fill(fin[4],36,34,39,25,45,24,49,28,47,33,37,43,31,42,38,36)
  fill(fin[5],39,31,44,25,47,27,44,32,35,40)
  path(fin[7],2,42,30,45,26,47,27)
  path(fin[6],1,48,31,44,36,38,41,35,41)
  path(fin[3],1,44,35,41,36,39,39)
  path(fin[2],1,45,37,48,36,52,32)
  path(fin[7],1,45,36,49,33,50,29)
  for(let i=0;i<3;i++){
    const x=29+i*4,y=i===1?44:43
    oval(x,y,3,3,ink);oval(x,y,2,2,fin[4])
    path(fin[6],1,x-1,y-1,x,y-2,x+1,y-2)
    fill(ink,x-3,y,x+1,y+1,x,y+4,x-4,y+7)
    fill(steel[6],x-2,y+1,x,y+2,x-3,y+6)
    stroke(x-3,y+5,x-1,y+1,white)
  }
  fill(ink,9,30,19,29,17,38,12,41,13,44,7,45,3,43,5,39,10,36)
  fill(fin[3],10,31,17,31,16,37,11,40,12,43,6,43,5,40,11,37)
  path(fin[5],1,7,40,12,37,14,34)
  for(let i=0;i<3;i++)stroke(3+i*3,44,5+i*3,41,steel[7])
  // Flared ears and cheek fins flare back against the direction of travel.
  fill(ink,11,25,8,16,7,7,10,5,18,13,25,12,30,13,41,4,42,12,40,19,38,22,44,20,41,25,46,25,39,31,34,32,37,35,26,40,17,39,10,33,5,30,10,29,5,23)
  fill(fin[4],12,24,9,17,8,7,10,6,17,14,28,13,31,14,40,6,41,12,38,19,35,24,42,21,38,26,44,26,35,30,29,30,34,35,26,38,18,38,12,34,7,31,12,29,7,25)
  fill(fin[1],12,21,9,10,10,9,17,17,23,18,34,15,40,8,39,15,32,22)
  fill(fin[6],10,15,8,7,16,16,19,14,25,12,31,16,40,6,41,12,38,10,31,21,24,23,17,22)
  fill(fin[3],12,19,14,15,24,14,30,16,36,12,31,21,36,20,31,27,24,32,12,29)
  path(fin[7],2,10,8,15,14,21,13,24,12,30,15,39,7)
  path(fin[9],1,9,6,15,13,22,11,25,11,29,14,34,10,40,6)
  path(fin[2],1,10,10,13,15,12,18)
  path(fin[4],1,14,20,20,16,23,16,28,18,33,16)
  path(fin[6],2,13,24,13,20,17,17,23,16,27,17)
  path(fin[6],2,30,22,35,19,39,13)
  path(fin[6],1,36,24,41,22,37,25,32,27)
  path(fin[7],1,36,27,42,26,38,29,32,30)
  // Deep open snarl with the fangs lit by foam on the water.
  stamp(9,18,`.....66433566543344....67
....55323245554323455667
.5555321123443211012234
.4311111001332100000555
.21Prr0001111000rrrP58
..1PWFgyr0100rygPWWP54
...rPFWWWl00rWFFFFyg44
...1rrggg0211lgggrr24
...41100034543311001246
..573111446885342002456
.67647757899887643667566
..77888910bbb010987786
....798w#00000#w98876
...4588w#10001#w8854
....525d0#1#1#0d2432
.....40401666104022
......00qkkkkq0002
......0w2oqoq2w02
.......w1oooo1w01
.......55dppds42
........2345431
.........00000`,{...paint,...keys(fin),q:flesh[4]})
  for(const [x,y] of [[15,24],[25,24]]){
    glow(x,y,6,.3,metal[5]);dot(x,y,white);dot(x+1,y,metal[7])
  }
  // Black nose projecting beyond the jowls.
  stamp(11,25,`..012221013441112310
..40111024454323210445
.4531023558774332125665
.477104557887654445677
.784123357788774477765
..88700000234565587654
..9871bb11023466887645
..89200000013578w9865
..68w1010016788w0w55
...6w1100789978w0d4
...5d002K202002w04
....001ooooo100d03
....012oqqqoo0002
....0w2qqqqqo0w01
....0w11oooo1dw01
.....3678ppds6641
......2344544321
.......10000001`,{...paint,...keys(fin),q:flesh[4],K:flesh[3]})
  path(steel[4],1,17,31,20,31,21,32)
  dot(16,31,white);dot(24,32,fin[2]);dot(26,32,fin[3]);dot(24,33,fin[3])
  dot(19,29,fin[7]);dot(22,29,fin[5]);dot(17,26,fin[2])
  path(fin[8],1,24,28,27,30,31,30)
  path(fin[2],2,12,18,12,13,11,10)
  path(fin[3],1,9,11,11,14,12,19)
  path(fin[5],1,10,14,9,10,10,9)
  path(fin[1],2,32,21,36,14,39,10,38,15,35,19)
  path(fin[6],1,34,21,38,18,40,13)
  path(fin[8],1,40,10,40,13,38,17)
  path(fin[5],1,22,18,19,17,16,18,12,21)
  path(fin[7],1,13,20,17,17,21,16,25,16)
  path(fin[8],1,24,18,29,19,34,15)
  stroke(25,17,29,17,fin[5]);dot(29,17,fin[6])
  path(fin[4],1,20,19,22,18,25,20)
  path(fin[3],1,15,22,12,20,9,21)
  path(fin[3],1,25,22,29,20,32,20)
  stroke(27,14,33,12,fin[2]);stroke(21,12,24,11,fin[8])
  path(fin[7],1,40,29,45,25,49,26,46,23,43,21)
  path(fin[6],1,39,33,44,29,46,28)
  path(fin[6],1,45,32,41,35,38,39)
  stroke(32,41,36,38,fin[5])
  path(fin[4],1,48,35,51,30,50,25,48,23)
  path(fin[7],1,48,16,52,19,53,22)
  path(fin[8],1,52,21,55,26,55,29)
  dot(53,26,white);dot(52,24,fin[7])
  dot(35,34,fin[7]);dot(32,38,fin[8]);dot(38,35,fin[5])
  dot(50,21,fin[8]);dot(49,19,fin[7]);dot(47,18,fin[7])
  dot(28,5,fin[7]);dot(36,10,fin[6]);dot(44,9,fin[7])
  path(white,1,8,28,11,31,14,32)
  path(fin[7],1,31,32,36,29,40,28)
  path(fin[4],1,11,36,13,35,14,34)
  path(fin[7],1,9,38,13,36,14,36)
  path(fin[9],1,8,40,11,39,12,40)
  dot(7,42,fin[7]);dot(4,42,white)
  // A bowed curtain of spray around the leading paw.
  path(foam[8],2,0,40,3,45,12,48,18,47,21,44,24,46,30,50,42,47,49,44,57,35,63,32)
  path(white,1,0,39,5,45,12,46,19,44,31,51,40,47,48,43,55,36,59,35,62,32)
  for(let i=0;i<46;i++){
    const x=grit(i,183)%64
    const y=47+grit(i,91)%6-r(abs(x-25)*.48)
    if((x>14&&x<39)||(x>3&&x<12))continue
    stroke(x,y,x+1,y-2,foam[i%3+7])
  }
  for(const [x,y] of [[6,33],[12,44],[21,40],[39,46],[42,41],[46,44],[54,32],[59,24]]){
    dot(x,y,foam[9]);dot(x+2,y-1,foam[7]);dot(x+1,y+3,foam[7])
  }
  stroke(24,48,28,45,white)
  stroke(36,49,39,45,white)
  stroke(30,50,32,46,white)
  path(foam[9],1,1,33,4,35,8,35)
  stroke(17,46,21,44,foam[7])
  stroke(15,33,16,36,steel[8]);dot(15,33,white);dot(15,34,white)
  stroke(18,34,18,35,steel[6])
  dot(20,35,steel[6]);dot(22,34,steel[8])
  path(flesh[5],1,18,38,20,37,22,38)
  dot(19,37,flesh[7]);dot(20,37,flesh[6])
  for(const [x,y] of [[15,24],[26,24]]){
    stroke(x,y-1,x,y,oil[2]);dot(x-1,y-1,white)
    dot(x+1,y,oil[8]);dot(x,y+1,oil[4])
  }
  path(fin[2],1,16,14,20,12,25,12,30,14,32,13)
  path(fin[7],1,19,14,24,13,28,15)
  path(fin[4],1,33,11,35,10,37,5)
  path(fin[3],1,42,12,45,10,47,6)
  stroke(8,11,7,8,ink)
  dot(54,5,squall[5]);dot(55,6,fin[3]);dot(56,6,fin[5])
  path(fin[2],1,26,8,28,10,32,11)
  path(fin[8],1,27,3,28,6,31,9)
  path(fin[6],1,27,5,28,7,30,9)
  dot(27,9,fin[5]);dot(29,11,fin[7]);dot(25,11,fin[6])
  path(fin[8],1,37,5,36,8,34,10)
  path(fin[3],1,38,6,39,8,40,9)
  path(fin[6],1,38,5,39,7,39,10)
  dot(31,7,fin[8]);dot(30,6,fin[2]);dot(29,5,fin[2])
  path(fin[3],1,39,13,41,10,41,7)
  stroke(36,16,39,12,fin[2])
  path(fin[7],1,46,8,43,12,43,14)
  path(fin[6],1,49,17,53,13,52,19)
  dot(47,14,fin[6]);dot(43,13,fin[8]);dot(50,16,fin[7])
  path(fin[3],1,42,31,44,29,46,26)
  path(fin[6],1,35,35,41,33,45,30)
  path(fin[3],1,35,36,39,35,42,35)
  dot(44,27,fin[6]);dot(45,26,fin[7]);dot(41,29,fin[4])
  dot(34,42,fin[5]);dot(36,43,fin[5]);dot(29,42,fin[5])
  stroke(27,44,29,43,fin[5])
}

// The marsh light • silk and an eye like the window of a diving suit.
const jelly=inks('1c0d30 39113e 561750 7a2061 9e2973 c93d88 e95ca1 ff8ebc ffc9d0 fff8e5')
const vault=inks('070b27 101539 171f50 232c68 2e417f 365a94 4279a7 5aa3b9 87d4cf bcffe1')
function wisp(){
  wash(vault[6],vault[2],vault[0],28)
  glow(15,-2,28,.6,vault[9])
  for(const [x,w,f] of [[4,2,.27],[11,3,.32],[19,1,.33],[25,4,.25],[35,2,.18],[41,1,.17]]){
    raybeam(x,-.46,w,42,vault[8],f)
  }
  // Half-buried colonnade.
  for(const [x,y,w] of [[7,18,3],[16,22,3],[44,23,4],[53,18,3],[61,14,5]]){
    const v=x===61?vault[0]:vault[2]
    fill(v,x-w,53,x-w+1,y-2,x+w,y+1,x+w+1,53)
    box(x-w+1,y+1,1,32,vault[3])
    box(x-w,y+2,2*w+2,1,vault[3])
    box(x-w,y+1,2*w+2,1,vault[4])
    for(let i=0;i<5;i++)box(x-w+1,y+7+i*6,w,1,vault[1])
  }
  path(vault[1],2,59,15,56,16,53,18,51,23)
  fill(vault[0],-1,53,-1,39,9,36,12,38,15,37,19,41,21,51,47,49,48,42,56,37,60,38,64,35,66,53)
  path(vault[2],1,0,39,8,36,12,38,16,37,19,41)
  for(let i=0;i<28;i++){
    const d=i%2?-1:1,x=d>0?grit(i,33)%15:64-grit(i,19)%18
    const y=40+grit(14,i)%14,v=y-grit(i,27)%12
    path(vault[i%4],1,x,y,x-d*2,y-6,x,v)
    dot(x,v,vault[4])
    if(i%7===1)dot(x,v-1,lamp[7])
  }
  path(vault[3],1,0,19,6,17,10,18,13,22,14,26)
  path(vault[2],2,1,18,6,16,10,17,13,21)
  for(const [x,y] of [[4,21],[8,21],[55,20],[58,20],[62,16]]){
    stroke(x,y,x-1,y+13,vault[4])
    box(x-2,y,5,1,vault[5]);box(x-1,y+1,4,1,vault[3])
    dot(x,y+6,vault[6]);dot(x,y+10,vault[2])
  }
  path(vault[3],2,63,42,58,43,57,40,52,42,49,48)
  path(vault[5],1,63,41,58,42,57,39,52,41,49,47)
  path(vault[3],2,0,42,4,41,8,43,10,42,12,45)
  path(vault[5],1,0,41,4,40,8,42,10,41,12,44)
  for(let i=0;i<16;i++){
    const x=grit(i,39)%47,y=grit(i,76)%4
    box(x,y,i%4+1,1,vault[x<25?7+i%3:5+i%2])
  }
  flecks(8493,60,lamp[8],vault[5])
  // Stingers curling in the undertow.
  glow(31,23,30,.54,jelly[4])
  function thread(x,y,dx,n,a,p,bright){
    let u=x,v=y
    for(let i=0;i<n;i++){
      const f=i/n
      x+=dx+a*sin(f*6.283+dx*15)
      y+=.89+.16*cos(i*.42)
      stroke(u,v,x,y,p[1],3)
      stroke(u,v,x,y,p[3],2)
      u=x;v=y
    }
    for(let i=n-1;i>=0;i--){
      const f=i/n
      x-=dx+a*sin(f*6.283+dx*15)
      y-=.89+.16*cos(i*.42)
      stroke(u,v,x,y,p[(bright?6:4)+r(1.7*cos(i*.49+dx*4))])
      if(i%6===4)dot(x-1,y,p[7])
      u=x;v=y
    }
  }
  thread(31,24,-.36,27,1.18,jelly,false)
  thread(24,24,-.36,19,1.7,lamp,false)
  thread(35,25,.41,18,1.1,jelly,false)
  thread(36,24,.46,23,1.72,lamp,true)
  thread(21,23,-.54,19,1.02,jelly,true)
  thread(29,22,-.22,30,1.2,lamp,true)
  thread(38,24,.49,22,1.07,jelly,true)
  thread(31,25,.1,27,.96,jelly,true)
  thread(33,21,.12,24,1.63,lamp,true)
  path(jelly[5],1,15,26,12,30,14,33,16,34,19,38,20,42,17,46)
  path(jelly[7],1,17,35,20,38,21,42,18,46)
  path(lamp[6],1,33,26,38,36,42,38,47,43,52,43,56,40)
  path(lamp[8],1,42,39,47,44,52,44,55,41)
  path(jelly[6],1,44,29,48,32,48,36,44,40,44,43,47,46,46,49)
  path(jelly[8],1,46,39,45,41,45,43,47,45)
  path(jelly[5],1,29,27,26,34,31,41,35,43,36,47,35,49)
  path(jelly[7],1,30,42,34,44,35,47)
  dot(17,46,jelly[9]);dot(46,49,jelly[9]);dot(55,41,lamp[9]);dot(35,49,jelly[9])
  // Lobes catching the overhead rays.
  fill(jelly[0],11,25,14,18,21,11,32,5,40,5,45,9,49,18,51,25,50,30,45,29,39,33,30,31,25,29,18,30,16,27,12,28)
  fill(jelly[4],12,25,16,17,23,11,34,6,40,6,45,11,48,18,50,25,49,29,45,28,39,32,30,30,24,28,19,29,16,26,13,27)
  fill(jelly[6],13,25,17,17,25,10,33,7,41,7,44,11,46,15,47,22,42,20,36,18,25,22,19,26,16,24)
  fill(jelly[7],16,21,20,14,26,10,35,6,40,7,42,10,34,10,24,17)
  fill(jelly[5],17,26,19,20,27,13,33,10,39,9,44,15,42,21,37,23,27,23,21,26)
  fill(jelly[3],13,26,17,23,20,25,26,19,38,16,46,19,49,26,46,27,39,31,28,29,24,27,20,28,17,25)
  fill(jelly[1],22,26,30,19,36,17,42,18,47,25,44,27,39,29,32,28,27,26)
  path(jelly[3],1,18,22,25,17,31,12,37,9,42,12)
  path(jelly[7],2,20,22,25,18,32,15,35,12)
  path(jelly[8],1,14,23,20,15,26,11,35,7,39,7,42,9)
  path(jelly[9],1,24,12,30,9,35,7)
  path(jelly[6],1,24,22,27,20,34,16,36,12,39,11,43,17)
  path(jelly[8],1,38,9,40,12,42,16,45,18)
  path(jelly[6],2,12,26,16,24,20,27,25,25,38,30,46,26,49,28)
  path(jelly[8],1,13,26,16,25,19,27,25,26,37,30,46,27,50,28)
  path(jelly[4],1,27,28,36,32,42,31,45,29)
  path(jelly[7],1,44,14,46,16,47,22,49,26)
  for(const [x,y] of [[17,22],[22,18],[25,20],[29,14],[34,14],[37,8],[41,14],[45,18],[48,22],[24,27],[40,29]]){
    dot(x,y,jelly[9]);dot(x+1,y+1,jelly[7])
  }
  for(const [x,y] of [[18,23],[24,15],[28,13],[35,10],[40,13],[42,16],[43,12],[47,23]]){
    dot(x,y,jelly[8]);dot(x-1,y+1,jelly[6]);dot(x-2,y,jelly[5])
  }
  path(jelly[6],1,15,22,19,19,24,15,26,12)
  path(jelly[9],1,16,21,20,16,24,14,25,13)
  path(jelly[4],1,24,20,31,16,35,11)
  path(jelly[7],1,45,21,47,24,46,26)
  path(jelly[6],1,27,27,32,29,39,30,43,28)
  dot(26,24,jelly[8]);dot(24,23,jelly[7]);dot(27,20,jelly[7])
  // A single blue flame moving inside the bell.
  oval(36,23,9,6,ink)
  oval(36,23,8,5,lamp[1])
  oval(36,23,6,5,lamp[3])
  oval(36,23,5,4,lamp[4])
  oval(36,23,3,4,lamp[6])
  glow(36,23,12,.48,lamp[6])
  oval(36,23,2,4,lamp[8])
  box(36,19,1,9,white)
  box(35,20,1,7,white)
  dot(31,21,lamp[8]);dot(41,25,lamp[7])
  // Apparitions in miniature and pearls of air.
  for(const [x,y] of [[7,15],[54,8],[56,31]]){
    glow(x,y,8,.35,jelly[7])
    stamp(x-3,y-3,`...86
..8765
.862225
762#s#4
.751#67
.p.65.6
..p4.p
.p..5.p
.6...p`,{...paint,...keys(jelly),s:lamp[7],p:vault[6]})
  }
  for(const [x,y] of [[18,8],[12,12],[53,19],[58,15],[6,31],[18,36],[44,40],[57,46]])bubble(x,y)
  glow(21,16,14,.21,jelly[8]);glow(41,12,10,.17,jelly[8])
  for(const [x,y] of [[6,25],[29,7],[22,26],[50,24],[28,40],[45,38],[13,42]])gleam(x,y,jelly[8])
}

// Frost heron • a pale spear of bone over the drowned mast.
const rime=inks('090f27 172140 233862 365487 517aaa 72a3cd 9ecfe6 c3eef0 e4fcf8 fffffa')
const sparkBlue=inks('081532 0c2555 0b407d 0055b6 006ceb 008eff 00c3ff 53ebff 9bfdff e6fffe')
function heron(){
  wash(vault[0],vault[3],squall[5],41)
  glow(53,9,19,.5,sparkBlue[4])
  path(squall[5],2,62,1,54,7,55,10,47,16,48,21,40,28)
  path(rime[7],1,62,1,54,7,55,10,47,16,48,21,40,28)
  path(squall[5],1,54,8,49,6,41,9)
  path(rime[6],1,52,12,56,13,64,22)
  for(let i=0;i<51;i++){
    const x=grit(i,844)%64,y=grit(723,i)%39
    stroke(x,y,x+2+i%3,y-1-i%2,vault[3+i%3])
  }
  // Tangled rigging knocked askew.
  path(ink,2,40,50,44,37,47,35,48,27)
  path(ink,1,43,32,56,35,58,37,57,38)
  path(ink,1,40,48,49,38,53,35,48,29,49,39,56,48)
  path(ink,1,48,31,45,34,39,41,31,48)
  path(vault[2],2,0,43,14,46,28,43,49,46,58,44,64,45)
  fill(vault[1],-1,43,12,44,19,46,23,44,35,45,39,47,53,45,64,42,64,53,-1,53)
  for(let i=0;i<26;i++){
    const x=grit(i,499)%64,y=43+grit(i,11)%10
    stroke(x,y,x+3,y-1,vault[i%6])
  }
  // Far wing silhouetted against lightning.
  for(let i=0;i<6;i++){
    const x=28+i*3,y=17-i*3,u=x+1+i,v=y-8
    path(ink,5,x,y,u,v)
    path(rime[3],3,x,y,u,v)
    path(rime[6],1,x-1,y,u-1,v)
  }
  path(ink,6,20,30,32,12,42,4,44,-3)
  path(rime[5],4,20,30,32,12,42,4,44,-3)
  for(let i=0;i<4;i++)stroke(36-i*2,9+i*2,37-i*2,1+i*2,rime[4],2)
  for(let i=0;i<4;i++){
    const x=30+i*3,y=11-i*2
    fill(ink,x-4,y,x-2,y-9,x+1,y-4,x+2,y+1)
    stroke(x-2,y-8,x,y+1,rime[4],2)
    stroke(x-2,y-8,x,y,rime[6])
    dot(x-1,y-2,rime[8])
  }
  path(rime[1],2,30,13,36,8,43,3,45,-1)
  path(rime[6],1,29,13,36,7,43,2)
  path(rime[4],1,36,11,40,6,46,4)
  // Tail and blue legs skim the swells.
  path(ink,3,19,31,9,33,4,35,0,41)
  path(sparkBlue[5],1,19,31,9,33,4,35,0,41)
  path(ink,3,22,33,17,38,11,37,6,41)
  stroke(7,40,5,40,sparkBlue[8])
  for(let i=0;i<3;i++){
    const x=15+i*3,y=27+i*2
    fill(rime[2],x+4,y-5,x+6,y+4,1-i,y-2)
    fill(rime[5+i],x+3,y-3,x+5,y+1,1-i,y-2)
  }
  for(let i=0;i<4;i++){
    const x=10+i*3,y=25+i
    path(rime[6],2,x,y,x+2,y+5,x+6,y+7)
    stroke(x,y,x+3,y+5,rime[9])
    dot(x+3,y+3,rime[3])
  }
  // A fan of torn and split primary feathers under the white leading edge.
  for(let i=0;i<8;i++){
    const x=25-i*2,y=20-i*2,u=11-i*2,v=29-i*3
    fill(rime[1],x+3,y-1,x,y+5,u,v+2,u-1,v,x-5,y-1)
    fill(rime[5],x+2,y,x,y+4,u,v+1,x-5,y)
    fill(rime[7],x,y,x-1,y+2,u,v,x-5,y)
    stroke(x-6,y+1,u,v,white)
    dot(x-6,y+3,rime[4]);dot(u+3,v,rime[4])
  }
  fill(ink,-1,1,10,1,18,6,23,5,28,10,28,20,22,26,15,16,9,10)
  fill(rime[4],-1,2,10,2,18,7,23,6,27,11,26,20,23,24,13,12)
  path(rime[7],4,3,4,11,5,18,9,23,8,25,11,24,20)
  path(rime[9],2,1,2,9,3,18,8,22,7,26,10,26,17)
  path(rime[5],2,6,7,13,9,20,14,23,15)
  for(let i=0;i<5;i++){
    const x=7+i*3,y=7+i*2
    fill(rime[3],x+3,y-1,x+7,y+4,x+1,y+2,x-4,y)
    stroke(x-3,y,x+3,y+2,rime[6],2)
    stroke(x-3,y-1,x+3,y+1,rime[8])
    dot(x+2,y,rime[9])
  }
  path(rime[8],1,20,19,18,14,12,11,9,8)
  path(rime[3],1,19,16,14,14,12,11)
  path(rime[6],1,22,9,24,11,23,14)
  path(rime[9],1,1,3,10,5,17,9)
  dot(16,12,rime[9]);dot(14,8,rime[5]);dot(21,8,rime[6])
  for(let i=0;i<5;i++){
    const x=14-i*2,y=24-i*3
    stroke(x,y,x-4,y+4,rime[3],3)
    stroke(x,y,x-4,y+4,rime[6])
    dot(x-3,y+3,rime[9]);dot(x-4,y+4,rime[8])
  }
  for(let i=0;i<5;i++){
    const x=11-i*2,y=23-i*3
    fill(rime[5],x+5,y-1,x+3,y+3,x-3,y+4,x-7,y+3)
    path(rime[7],2,x+3,y,x-1,y+2,x-7,y+3)
    path(rime[9],1,x+2,y,x-2,y+2,x-7,y+3)
    stroke(x,y+3,x+2,y+2,rime[3])
  }
  path(rime[7],1,10,23,17,22,20,24)
  path(rime[3],1,8,25,13,25,16,28,17,30)
  path(rime[6],1,15,20,10,16,6,16)
  // S-curved neck of interlocking vertebrae.
  path(ink,9,19,29,26,35,30,35,32,31,27,25,28,21,33,18)
  path(rime[4],7,19,29,26,35,30,35,32,31,27,25,28,21,33,18)
  path(rime[7],4,19,29,26,35,30,35,32,31,27,25,28,21,33,18)
  path(rime[8],2,20,32,25,36,31,36,33,32,32,29,28,24,29,21,33,19)
  for(const [x,y,u,v] of [[18,33,22,30],[21,36,24,32],[25,38,27,34],[30,37,29,34],[35,31,31,32],[33,28,30,30],[30,25,27,28],[29,21,24,22]]){
    stroke(x,y,u,v,rime[3])
    stroke(x,y-1,u,v-1,rime[8])
    dot(u,v,rime[5])
  }
  path(rime[9],1,18,31,25,36,30,36,33,33,33,30,29,24)
  path(rime[5],1,23,32,26,34,30,34,31,32)
  path(rime[3],1,21,32,23,30,26,30)
  path(rime[6],1,22,31,24,32,25,31)
  path(rime[6],1,25,29,28,28,30,29,31,32)
  path(rime[2],1,17,31,19,34,23,36)
  stroke(24,35,27,35,rime[7])
  for(let i=0;i<4;i++){
    const x=18+i*3,y=34+i
    fill(rime[3],x-1,y,x+2,y,x-2,y+4,x-6,y+5)
    stroke(x+1,y,x-5,y+4,rime[6])
    stroke(x,y,x-3,y+2,rime[8])
    dot(x-5,y+4,rime[9])
  }
  // Loose black crest, angled brow, bright blue eye.
  path(ink,4,33,17,22,14,17,9,9,9)
  path(rime[6],1,34,16,22,13,17,8,9,8)
  path(rime[9],1,34,15,23,12,18,7,12,7)
  path(ink,2,33,20,22,18,15,14,9,14)
  path(rime[5],1,31,19,22,17,16,14,13,14)
  fill(ink,19,20,26,14,36,12,43,16,45,24,39,29,31,27,25,23)
  fill(rime[6],20,20,27,15,36,13,42,16,44,23,39,28,32,26,25,22)
  fill(rime[8],21,20,27,15,35,13,42,17,42,20,34,17,28,19)
  path(white,1,25,16,31,13,36,13,42,16)
  stamp(25,17,`..566668888997665
.5567776545556777
.342111111123478
4200000011100225
.332100011110034
...3561001110456
....346610234765
......4577888766
........56789ww
............556`,{...paint,...keys(rime)})
  oval(36,21,4,3,ink)
  oval(36,21,3,2,sparkBlue[4])
  glow(36,21,10,.69,sparkBlue[5])
  oval(36,21,2,1,sparkBlue[8]);dot(36,21,white)
  path(rime[9],1,31,17,35,17,39,19)
  stroke(25,18,31,16,rime[8])
  stroke(30,15,34,14,rime[9])
  path(rime[4],1,23,21,29,24,34,25)
  path(rime[8],1,28,23,34,26,39,26)
  path(rime[6],1,30,21,27,21,24,20)
  path(rime[3],1,26,18,31,18,34,19)
  path(rime[4],1,38,15,41,17,42,20)
  dot(40,19,rime[8]);dot(39,18,rime[7]);dot(37,20,white)
  path(ink,2,30,17,24,17,18,14,12,14)
  path(rime[3],1,29,17,24,17,18,14,12,14)
  path(rime[7],1,28,16,24,16,18,13,12,13)
  // Two facets of the beak separated by a narrow black cut.
  fill(ink,40,26,42,18,47,20,55,30,62,43,53,37,44,30)
  fill(metal[3],41,25,43,19,47,21,55,31,60,41,50,33)
  fill(metal[6],42,23,43,19,47,21,54,31,60,41,52,32)
  path(metal[8],2,44,20,49,25,53,31)
  path(metal[5],1,42,25,50,32,57,38)
  path(metal[0],1,41,23,48,28,58,39)
  dot(45,23,metal[2]);dot(46,24,metal[2])
  gleam(44,20,metal[7])
  path(metal[7],1,46,27,50,31,55,36)
  path(metal[4],1,53,30,57,35,60,40)
  path(metal[1],1,43,24,49,29,58,39)
  // Snow driven along the whitecaps.
  glow(11,45,19,.29,sparkBlue[4])
  for(let i=0;i<55;i++){
    const x=grit(i,397)%64,y=42+grit(i,123)%11
    stroke(x,y,x+3,y-1,vault[3+i%5])
  }
  fill(vault[0],0,48,8,45,16,50,20,52,0,53)
  path(vault[6],1,1,48,7,45,15,50)
  path(rime[7],1,5,45,8,45,11,47)
  path(vault[7],1,22,45,28,45,36,43,42,45,58,44,64,41)
  path(vault[2],2,20,48,27,48,34,46,43,47,48,46,54,48,64,45)
  for(const [x,y] of [[8,39],[14,41],[23,44],[29,43],[43,45],[55,48],[60,35],[61,24],[53,18],[49,31],[42,30]]){
    dot(x,y,rime[7]);dot(x+1,y-1,rime[6]);dot(x-2,y+2,rime[4])
  }
  path(ink,1,42,42,45,37,45,35,48,33)
  stroke(42,43,45,37,vault[5])
  path(rime[6],1,1,36,6,33,9,33,12,32)
  path(sparkBlue[7],1,8,40,11,37,14,37)
  dot(8,35,sparkBlue[9]);dot(11,37,sparkBlue[9])
  dot(5,40,sparkBlue[9]);dot(2,39,sparkBlue[7])
}

// The siren • behind the ivory mask a voice older than the tide.
const orchid=inks('100c25 201136 36174b 521f61 752a7a 9e3893 c651b0 e97bc6 f8afd4 ffe1ec')
const opal=inks('1e103a 31194e 542f73 78518d 9777aa b2a4d1 c3d3f3 cbf2fb ffeff2 ffffec')
const dusk=inks('23143c 361950 592363 7d306d a03b6c c64e68 e77369 fa9375 ffbf80 fff1ad')
function pearl(x,y,n){
  oval(x,y,n+1,n+1,opal[1]);oval(x,y,n,n,opal[4])
  oval(x,y,n-1,n,opal[6]);oval(x,y-1,n-1,n-1,opal[7])
  dot(x,y+n-1,orchid[7]);dot(x+n-1,y,opal[8])
  box(x-1,y-n+1,2,2,opal[9]);dot(x-1,y-n,white)
}
function siren(){
  wash(dusk[0],dusk[6],dusk[1],27)
  glow(30,25,38,.76,dusk[8])
  for(let i=0;i<32;i++){
    const x=grit(i,79)%64,y=grit(i,466)%25
    stroke(x,y,x+3+i%8,y,dusk[max(1,floor(y/4))])
  }
  fill(opal[1],0,27,5,23,9,23,17,26,49,27,53,24,58,22,65,23,65,46,0,46)
  for(let i=0;i<41;i++){
    const x=grit(i,531)%64,y=28+grit(i,577)%23
    box(x,y,2+i%5,1,opal[2+i%3])
  }
  flecks(691,27,opal[7],orchid[6])
  // A tentacle is a sequence of tapering, interlocked contours.
  function arm(points,n,tint){
    const dots=[]
    for(let i=2;i<points.length;i+=2){
      const u=points[i-2],v=points[i-1],x=points[i],y=points[i+1]
      const count=max(abs(u-x),abs(v-y))
      for(let j=0;j<count;j++)dots.push([r(u+(x-u)*j/count),r(v+(y-v)*j/count)])
    }
    for(let pass=-1;pass<4;pass++){
      for(let i=0;i<dots.length;i++){
        const [x,y]=dots[i],m=r(n*(1-i/(dots.length+3)))
        if(pass<0)oval(x,y,m+1,m+1,orchid[0])
        if(pass===0)oval(x,y,m,m,orchid[tint+1])
        if(pass===1&&m>0)oval(x,y-1,m,m-1,orchid[tint+2])
        if(pass===2&&m>1)oval(x,y-2,m-1,m-2,orchid[tint+3])
        if(pass===3){
          if(i%5===1)dot(x,y-m,orchid[tint+6])
          if(i%5===2)dot(x,y-m+1,orchid[tint+4])
          if(i%4===2)dot(x,y+m-1,orchid[tint+4])
          if(i%4===3&&m>2)dot(x,y+m-2,orchid[tint+5])
          if(i%3===1&&m>3)dot(x,y+m-3,orchid[tint+2])
        }
      }
    }
  }
  arm([28,37,17,42,13,40,8,34,2,33,-2,37],5,0)
  arm([37,36,48,40,53,35,59,34,63,37,64,39],5,0)
  arm([29,39,18,38,13,35,10,30,6,28,2,28,0,30],6,1)
  arm([38,39,45,36,52,29,55,22,60,22,63,26],6,1)
  // Violet mantle with raised scallop ribs.
  fill(orchid[0],23,48,14,36,16,24,13,18,19,12,31,9,44,12,50,17,47,25,49,37,39,50)
  for(const d of [-1,1]){
    const x=d===1?32:31
    for(let i=0;i<6;i++){
      const u=x+d*(1+i*3),v=8+i+r(i*i*.15),a=x+d*i*3
      fill(orchid[0],a-d*5,v+14,a-d*2,v+6,u+d*2,v-1,u+d*2,v+7,a+d*2,v+12)
      fill(orchid[3],a-d*3,v+13,a-d,v+6,u+d*2,v,u+d,v+8,a+d,v+12)
      path(orchid[5],2,u+d,v+2,a-d,v+7,a-d,v+11)
      path(orchid[7],1,u+d*2,v,u,v+4,a-d*2,v+6)
      dot(u+d*2,v,opal[7])
    }
    const x1=x+d*13
    path(orchid[1],8,x1,22,x1+d*2,29,x1-d,34,x1+d,43)
    path(orchid[4],6,x1,22,x1+d*2,29,x1-d,34,x1+d,43)
    path(orchid[6],2,x1+d,21,x1+d*3,29,x1,33,x1-d,39)
    path(orchid[7],1,x1+d*2,20,x1+d*4,29,x1+d,33)
    path(orchid[2],1,x1-d,23,x1+d,29,x1-d*2,34)
  }
  // Gilt necklace and the lower pair of coils.
  fill(orchid[1],17,49,17,37,25,32,39,32,46,37,46,53,18,53)
  for(const d of [-1,1]){
    const x=d===1?32:31
    path(orchid[4],3,x+d*2,38,x+d*7,43,x+d*10,51)
    path(orchid[6],1,x+d*2,37,x+d*7,42,x+d*11,50)
    path(metal[4],2,x+d*9,34,x+d*6,38,x,41)
    path(metal[7],1,x+d*8,35,x+d*5,38,x,40)
  }
  fill(metal[1],26,42,31,38,37,42,32,51)
  fill(metal[5],27,42,31,39,36,42,32,49)
  fill(metal[7],28,42,31,40,35,42,32,48)
  oval(31,43,2,3,lamp[3]);oval(31,43,1,2,lamp[7]);dot(31,42,white)
  arm([28,51,21,50,8,47,4,43,4,40,7,37,11,38,12,41,10,43,8,42],6,2)
  arm([36,51,46,49,57,48,63,42,61,39,57,37,53,39,53,42,55,43,57,41],6,2)
  // A pointed mask. Each side carries a gold tear and a pendant pearl.
  for(const d of [-1,1]){
    const x=d===1?32:31
    const poly=(c,...p)=>fill(c,...p.map((v,i)=>i%2?v:x+v*d))
    const line=(c,n,...p)=>path(c,n,...p.map((v,i)=>i%2?v:x+v*d))
    poly(ink,-1,39,-1,13,5,15,10,19,14,13,14,20,12,23,12,29,7,34)
    poly(metal[4],0,38,0,14,5,16,9,20,13,15,13,20,11,23,11,29,6,34)
    poly(metal[7],0,36,0,15,5,17,9,20,13,15,13,18,10,22,10,29,6,32)
    poly(opal[5],0,36,0,15,9,21,10,28,4,33)
    poly(opal[7],0,35,0,16,8,20,9,25,7,29,3,32)
    poly(opal[9],0,31,0,17,8,21,9,24,5,23,3,26,2,31)
    line(metal[4],1,0,21,1,27,0,33)
    line(opal[8],1,7,29,3,31,2,33)
    line(metal[6],1,10,21,13,24,12,31)
    line(opal[5],1,9,22,6,22,4,23,2,25)
    line(ink,4,9,24,6,25,4,26)
    line(lamp[5],2,8,25,5,26)
    line(lamp[8],1,8,25,6,26)
    dot(x+d*7,25,white);dot(x+d*5,28,lamp[5]);dot(x+d*6,27,lamp[3])
    dot(x+d*4,29,lamp[7]);dot(x+d*12,27,metal[8])
    pearl(x+d*12,33,2)
    glow(x+d*6,25,6,.34,lamp[6])
  }
  fill(metal[4],27,17,31,12,36,17,32,22)
  fill(metal[7],28,17,31,13,35,17,32,21)
  oval(31,17,1,2,lamp[3]);box(31,16,2,3,lamp[6]);dot(31,16,white)
  stroke(31,21,31,34,metal[6])
  stroke(32,21,32,31,metal[8])
  // Gold filigree catches the reflected sunset.
  for(const d of [-1,1]){
    const x=d===1?32:31
    path(metal[3],1,x+d*8,18,x+d*6,19,x+d*4,16,x+d*3,18,x+d,21)
    path(metal[6],1,x+d*8,19,x+d*6,20,x+d*4,17,x+d*3,19,x+d,22)
    path(metal[8],1,x+d*12,17,x+d*9,20,x+d*7,19)
    path(opal[2],1,x+d*10,22,x+d*7,23,x+d*4,24,x+d*3,26)
    path(ink,1,x+d*10,23,x+d*7,24,x+d*4,25)
    path(ink,1,x+d*6,27,x+d*5,27,x+d*4,26)
    path(opal[4],1,x+d*8,28,x+d*6,30,x+d*3,29)
    path(opal[7],1,x+d*8,29,x+d*6,31,x+d*4,30)
    stroke(x+d*5,27,x+d*5,29,lamp[5])
    dot(x+d*5,28,lamp[8])
    dot(x+d*7,25,white)
    dot(x+d*4,26,lamp[6])
    stroke(x+d*2,29,x+d,33,opal[6])
    stroke(x+d*6,34,x+d*2,36,metal[3])
    dot(x+d*4,34,metal[8]);dot(x+d*9,30,metal[8])
    dot(x+d*10,28,metal[6]);dot(x+d*11,27,metal[4])
    stroke(x+d*12,28,x+d*12,30,metal[5])
    path(orchid[6],1,x+d*7,41,x+d*10,42,x+d*14,41,x+d*15,38)
    path(metal[4],1,x+d*4,43,x+d*7,40,x+d*9,42,x+d*11,43)
    path(metal[7],1,x+d*4,42,x+d*7,39,x+d*9,41)
    dot(x+d*7,40,metal[8]);dot(x+d*9,38,metal[5])
    dot(x+d*9,37,metal[7]);dot(x+d*12,37,metal[6])
    path(orchid[6],1,x+d*11,14,x+d*13,20,x+d*15,18)
    path(orchid[5],1,x+d*13,20,x+d*14,25,x+d*13,27)
    dot(x+d*15,24,orchid[7]);dot(x+d*16,28,orchid[6])
    dot(x+d*9,12,orchid[8]);dot(x+d*8,13,orchid[5])
    path(orchid[8],1,x+d*16,43,x+d*22,45,x+d*25,43)
    path(orchid[3],1,x+d*10,49,x+d*17,46,x+d*21,47)
  }
  path(opal[6],1,30,33,31,35,33,33)
  box(31,23,1,9,metal[4]);box(32,23,1,9,metal[7])
  dot(32,31,metal[8]);dot(31,28,metal[7]);dot(31,24,metal[8])
  dot(31,21,opal[4]);dot(32,21,opal[5])
  box(31,17,1,2,lamp[4]);dot(32,16,lamp[9]);dot(33,17,metal[4])
  path(orchid[5],2,14,36,13,32,10,29,6,28,2,29)
  path(orchid[7],1,13,31,10,29,5,28)
  path(orchid[5],2,50,33,52,28,56,23,59,22,62,25)
  path(orchid[7],1,51,29,55,24,59,23,61,24)
  dot(56,22,metal[6]);dot(61,23,metal[5]);dot(6,28,metal[6])
  path(orchid[7],1,4,40,7,37,11,38,12,41,10,42)
  path(orchid[7],1,60,39,57,37,54,39,54,42,56,42)
  glow(32,43,7,.31,lamp[7]);dot(31,42,white)
  path(orchid[3],2,1,36,6,33,10,34,14,38)
  path(orchid[5],1,0,36,5,33,10,34)
  path(orchid[3],2,50,35,55,34,59,32,63,34)
  path(orchid[5],1,51,34,55,33,60,31,63,32)
  for(const [x,y] of [[8,46],[9,43],[11,41],[53,42],[54,46],[57,47],[60,43]]){
    dot(x,y,orchid[7]);dot(x-1,y-1,orchid[5]);dot(x,y+1,orchid[4])
  }
  path(orchid[2],2,12,50,16,50,22,47,26,47,28,49,28,51)
  path(orchid[6],2,13,52,18,50,23,48,25,48,26,50,25,51)
  path(orchid[7],1,16,50,21,48,25,48,26,50)
  path(orchid[2],2,51,51,46,49,40,47,37,47,35,49,36,52)
  path(orchid[6],2,51,52,45,50,42,48,38,48,37,50,39,51)
  path(orchid[7],1,47,50,42,48,38,48,37,50)
  dot(21,50,orchid[7]);dot(42,50,orchid[7])
  dot(23,49,orchid[4]);dot(39,49,orchid[4])
  path(orchid[4],1,11,47,8,45,6,42,6,40)
  path(orchid[4],1,52,48,59,45,60,42)
  path(orchid[8],1,4,42,5,44,7,45)
  path(orchid[8],1,58,40,59,43,58,44)
  path(orchid[7],1,19,43,16,42,11,44)
  path(orchid[7],1,43,43,48,41,52,44)
  dot(12,49,orchid[6]);dot(14,47,orchid[7]);dot(17,46,orchid[6])
  dot(50,48,orchid[6]);dot(48,46,orchid[7]);dot(45,45,orchid[6])
  // The pearls float clear of their bent settings.
  for(const [x,y,n] of [[9,24,3],[11,15,2],[17,10,2],[24,6,2],[32,4,3],[40,6,2],[47,10,2],[53,14,2],[59,17,3]]){
    pearl(x,y,n)
    glow(x,y,8,.31,opal[8])
    dot(x+n-1,y+1,opal[4]);dot(x,y+n-1,orchid[7]);dot(x-1,y+n-1,opal[6])
    dot(x+n-2,y+1,opal[6]);dot(x-1,y,white)
  }
  gleam(30,3,white);gleam(8,23,white);gleam(58,16,white)
  dot(6,10,dusk[8]);dot(3,9,dusk[6]);dot(11,6,opal[7]);dot(16,4,dusk[8])
  dot(59,9,dusk[8]);dot(58,8,dusk[5]);dot(48,4,opal[7]);dot(54,6,dusk[8])
  dot(7,30,metal[6]);dot(53,31,metal[5]);dot(57,27,metal[7])
  dot(31,47,metal[5]);dot(32,47,metal[7])
}

// Nacre • the night sky reflected in two storm-dark wings.
const cobalt=inks('070c22 101331 142147 1c2f62 22457d 286391 3297ae 49d3cb 8bf9e4 dffff0')
const tempest=inks('231737 392345 523357 754766 99606c b8756d d59172 ecad7a f7ce8c fff1b5')
function nacre(){
  wash(tempest[2],tempest[7],tempest[1],24)
  glow(34,21,28,.95,tempest[9])
  oval(34,22,15,15,tempest[9])
  for(let i=0;i<24;i++){
    const x=grit(678,i)%64,y=grit(i,913)%14
    stroke(x,y,x+4+i%9,y-1,tempest[2+i%4])
  }
  for(const [x,y] of [[1,4],[51,13],[57,9],[63,6],[15,10],[8,8],[6,31],[62,25]]){
    oval(x,y,8,4,tempest[6])
    oval(x,y-1,8,4,tempest[4])
    oval(x+1,y-2,8,4,tempest[3])
    stroke(x-7,y+4,x,y+4,tempest[8])
  }
  path(white,1,7,2,15,5,13,8,25,16)
  path(white,1,55,0,58,4,51,9,50,13,42,16)
  path(tempest[8],1,55,6,61,7,65,13)
  fill(vault[3],0,35,9,36,15,39,19,39,27,35,39,36,44,34,50,34,62,31,66,32,66,53,0,53)
  for(let i=0;i<53;i++){
    const x=grit(i,499)%64,y=36+grit(i,163)%17
    stroke(x,y,x+3,y-1,vault[1+i%5])
  }
  path(foam[5],2,0,38,7,38,14,41,23,43,44,45,56,41,62,33)
  path(foam[7],1,0,37,7,37,14,40,23,42,44,44,56,40,62,32)
  for(const [x,y] of [[4,29],[9,33],[8,38],[15,41],[18,41],[26,45],[38,44],[47,42],[54,39],[58,32],[59,27]]){
    dot(x,y,white);dot(x-2,y-1,vault[6]);dot(x+1,y-2,vault[7])
    stroke(x+3,y,x,y+2,foam[8])
  }
  path(vault[2],2,2,45,9,41,16,46,25,48,37,50,48,47,62,42)
  path(vault[5],1,0,44,7,41,16,45,25,47,36,49,44,47,62,41)
  path(vault[7],1,6,41,8,41,11,43)
  path(vault[6],1,7,49,12,47,26,50)
  path(vault[7],1,38,48,40,46,46,45)
  path(vault[7],1,55,43,60,41,64,41)
  path(tempest[8],1,1,24,5,30,3,32,6,35)
  path(tempest[8],1,64,17,59,25,60,28,57,30)
  path(white,1,0,24,4,30,2,32,5,35)
  path(white,1,63,17,58,25,59,28,56,30)
  for(let y=19;y<52;y++){
    const f=.27+.28*sin((y-19)*PI/32)
    for(let x=0;x<64;x++)blendDot(x,y,vault[1],f)
  }
  // Ribbon tail curls away across the sun.
  const tail=[27,19,19,15,17,10,19,6,26,3,35,4,40,7,47,7]
  path(ink,4,...tail)
  path(cobalt[3],2,...tail)
  path(cobalt[6],1,25,16,19,13,18,9,20,6,26,4,35,5,40,7)
  stroke(21,12,22,15,metal[6],2)
  dot(20,13,metal[8]);dot(23,16,metal[4])
  stamp(38,4,`...###...###
.##443###674#
#6576556778#
#3367788889
###345678#
...######`,{...paint,...keys(cobalt)})
  glow(46,7,8,.37,lamp[6]);gleam(48,7,cobalt[8])
  path(cobalt[6],1,20,12,20,9,23,6,27,5,31,6)
  path(cobalt[7],1,15,10,17,6,25,2,34,3,39,6)
  path(cobalt[5],1,16,12,19,16,22,17)
  stroke(18,8,18,6,metal[5])
  dot(18,6,metal[7]);dot(18,7,metal[8]);dot(16,9,cobalt[8])
  stroke(36,4,34,6,metal[5]);dot(36,4,metal[8])
  dot(39,7,lamp[7]);dot(40,8,cobalt[8]);dot(42,8,lamp[6])
  path(tempest[9],1,22,8,28,6,35,7,43,12)
  path(tempest[9],1,21,8,24,7,24,12)
  path(tempest[3],1,24,2,29,1,34,2)
  // The whole underside carries the blue rim of a lightning flash.
  fill(ink,-3,3,13,14,21,18,25,15,35,13,42,17,52,12,65,1,64,12,61,18,57,22,58,24,50,30,43,37,31,41,21,39,7,30,1,23)
  fill(cobalt[2],-2,5,12,15,21,19,25,16,35,14,42,18,52,13,64,4,63,12,60,18,56,22,57,24,49,30,42,36,31,40,21,38,7,29,2,23)
  fill(cobalt[3],2,13,14,18,26,21,33,19,46,18,55,13,61,8,56,20,47,28,35,36,22,37,7,27)
  fill(cobalt[1],3,12,14,17,23,21,26,32,21,31,11,24)
  fill(cobalt[1],36,20,45,18,54,13,62,7,56,17,46,26,40,26)
  path(cobalt[4],2,0,7,13,16,22,19,26,17,35,16,42,19,52,14,63,5)
  path(cobalt[6],1,0,6,15,16,21,18,26,16,35,15,42,18,51,14,63,4)
  path(cobalt[4],3,3,21,15,31,24,36,34,34,47,29,56,21,62,10)
  path(cobalt[6],2,1,15,7,24,16,32,24,36,35,35,48,29,57,19,62,9)
  path(metal[5],1,2,14,8,23,16,30,23,34,34,33,47,27,56,18,61,9)
  path(metal[7],1,10,25,16,30,20,32)
  path(metal[7],1,47,27,54,20,56,17)
  path(lamp[7],1,0,9,3,19,9,27,18,33,24,37,38,34,50,29,58,19,63,7)
  path(cobalt[8],1,0,11,3,21,12,30,19,34)
  path(cobalt[8],1,49,29,59,19,63,10)
  // Stars and their thin connective threads.
  for(const p of [[4,12,10,20,15,19,17,25,22,27,21,22],[12,22,16,27,19,27],[41,22,48,21,50,17,54,17,59,11],[44,24,48,21,51,21]]){
    path(cobalt[5],1,...p)
  }
  for(const [x,y] of [[5,13],[8,19],[10,20],[12,16],[14,19],[17,25],[18,20],[21,22],[21,28],[42,22],[46,21],[48,21],[50,17],[54,17],[57,13]]){
    glow(x,y,5,.42,lamp[5])
    gleam(x,y,cobalt[7])
  }
  for(const [x,y] of [[4,12],[13,20],[9,22],[16,24],[18,22],[49,20],[52,18],[54,13],[57,14]]){
    dot(x,y,white);dot(x-1,y+2,cobalt[5])
  }
  for(const [x,y] of [[8,17],[15,20],[52,19],[56,13]])gleam(x,y,lamp[8])
  path(white,1,2,18,5,23,8,26)
  path(white,1,51,27,57,20,59,16)
  path(cobalt[5],1,7,27,12,32,16,33)
  path(cobalt[5],1,55,25,59,20,62,15)
  path(cobalt[6],1,3,10,11,15,15,16)
  path(cobalt[6],1,48,16,52,13,55,10)
  path(cobalt[2],1,9,17,11,19,13,19)
  // Massive paired cephalic fins, gold at the tips.
  fill(ink,27,33,30,39,24,43,25,47,30,51,24,51,18,47,17,41,20,37)
  fill(metal[3],27,35,29,38,23,43,24,47,28,51,23,49,19,46,18,41,21,38)
  fill(metal[6],25,36,26,39,21,43,22,47,19,44,20,40)
  path(metal[8],1,25,37,20,41,21,45,23,48,27,50)
  path(metal[5],1,24,41,23,44,25,47)
  fill(ink,40,31,45,27,50,29,54,34,54,41,50,45,47,46,49,42,48,37,43,35)
  fill(metal[4],42,31,46,28,50,31,53,35,53,40,50,44,49,44,50,42,49,36)
  fill(metal[6],45,31,47,30,52,35,52,40,50,43,51,38)
  path(metal[8],1,47,30,52,35,52,40,50,43)
  path(metal[5],1,46,33,50,36,50,39)
  // Articulated gold mask. One eye under each wing.
  fill(ink,17,28,23,21,26,16,31,13,38,16,42,21,49,23,47,33,39,39,31,40,24,39)
  fill(cobalt[3],18,28,24,21,28,16,31,15,37,16,42,23,48,23,46,32,39,37,31,39,24,37)
  fill(cobalt[4],22,27,28,19,32,17,37,20,40,25,37,29,28,32)
  path(metal[4],2,20,26,23,21,29,17,32,15,39,18,43,22)
  path(metal[6],1,20,25,26,19,30,17,35,16,39,18,42,21)
  path(cobalt[6],1,23,26,28,21,36,19,40,21)
  path(metal[5],2,28,36,35,34,41,34)
  path(metal[7],1,30,36,36,34,41,34)
  path(cobalt[7],1,31,39,36,37,42,36)
  stamp(17,23,`###..##.................1111###
#####12.................111002#
#21470##...............#034776#
#3148810#.............10478974#
.#5389870##..........106898640#
.#237899862#........0179987431#
..13578899863#....#17899854431
...14367789981##..#6898744311
...11445567751#...#77754311
....12233456631...1355421
.....111223331....11111`,{...paint,...keys(cobalt)})
  glow(25,31,8,.31,lamp[6]);glow(43,29,8,.31,lamp[6])
  path(cobalt[4],1,29,33,32,36,37,36,40,32)
  path(cobalt[2],1,34,34,40,34,43,32)
  path(metal[5],1,22,24,24,21,30,18)
  path(metal[7],1,34,19,37,19,40,21)
  path(metal[4],1,35,20,39,23,38,26)
  path(cobalt[7],1,24,24,27,22,29,21)
  path(cobalt[3],1,29,22,26,26,28,26)
  path(metal[2],5,17,23,27,28,34,31,44,21,46,18)
  path(metal[5],3,17,23,27,28,34,31,44,21,46,18)
  path(metal[7],1,16,22,27,27,34,30,44,20,46,17)
  oval(33,26,5,5,ink);oval(33,26,4,4,metal[4]);oval(33,26,3,4,metal[6])
  oval(33,26,2,3,lamp[3]);oval(33,26,2,2,lamp[7]);gleam(33,26,lamp[9])
  // Horn grown from a broken coral branch.
  const horn=[31,22,29,18,29,14,27,10,27,7]
  path(ink,5,...horn)
  path(coral[4],3,...horn)
  path(coral[6],2,30,20,29,17,29,14,27,10,27,7)
  path(coral[8],1,31,21,30,16,29,13,27,9)
  for(const p of [[28,17,24,16,22,13,22,11],[28,12,31,10,31,8],[30,17,34,15,36,11,39,11]]){
    path(coral[2],3,...p);path(coral[6],2,...p);path(coral[8],1,...p)
  }
  dot(27,7,coral[9]);dot(39,11,coral[9]);dot(22,11,coral[9])
  gleam(33,25,lamp[9])
  // A heavy clasp where the star lines meet.
  path(metal[4],1,38,27,39,25,44,21)
  path(metal[8],1,17,22,21,24,24,25)
  path(metal[7],1,28,31,32,32,36,31,39,28)
  path(metal[2],1,29,26,30,30,34,31,37,29)
  path(metal[8],1,30,24,32,22,35,22,36,24)
  path(metal[3],1,35,23,37,26,36,29)
  path(metal[7],1,31,29,34,30,36,29)
  path(lamp[4],1,32,24,31,26,32,28)
  path(lamp[6],1,35,25,34,27,32,27)
  gleam(33,26,white)
  for(const [x,y] of [[23,25],[27,29],[39,25],[44,20]])dot(x,y,white)
  path(metal[4],1,33,31,35,34,38,34)
  path(metal[7],1,34,32,35,33,37,32)
  path(metal[5],1,31,37,34,36,38,36,40,35)
  path(cobalt[7],1,28,38,33,39,40,37)
  path(cobalt[4],1,24,36,29,37,31,37)
  path(cobalt[2],1,24,37,28,39,34,40,40,38)
  dot(27,37,cobalt[6]);dot(42,34,cobalt[6]);dot(36,37,lamp[7])
  path(cobalt[5],1,20,35,18,39,20,39,24,36)
  path(metal[3],1,18,44,19,41,21,39,24,39)
  path(metal[5],1,18,41,21,39,22,39)
  path(metal[7],1,20,40,22,41,23,43)
  path(metal[8],1,24,47,27,50)
  path(metal[5],1,18,43,19,46,21,47)
  path(metal[7],1,47,31,50,32,51,34)
  path(metal[4],1,49,32,48,33,48,35)
  path(metal[8],1,48,34,50,36,51,41)
  path(metal[3],1,53,38,52,41,49,44)
  dot(19,43,white);dot(51,34,white);dot(22,46,white);dot(51,39,white)
  path(coral[4],1,24,15,27,17,31,18,35,15)
  path(coral[3],1,30,20,28,16,28,13)
  path(coral[7],1,31,19,30,16,30,14)
  dot(29,12,coral[9]);dot(27,9,coral[9]);dot(37,12,coral[9])
  dot(24,15,coral[8]);dot(36,12,coral[6]);dot(31,18,coral[8])
  dot(30,9,coral[3]);dot(27,8,coral[4])
  stamp(19,26,`1301
013710
12576110
0149877410
01379998410
.12568898740
..1123567873
...111124551`,{...paint,...keys(cobalt)})
  stamp(37,24,`........1301
.......01471
......1058751
.....10479851
....103789851
...1047897410
..10479875101
.10478875101
..13455110`,{...paint,...keys(cobalt)})
  glow(25,31,6,.48,lamp[6]);glow(44,29,6,.48,lamp[6])
  stroke(23,30,27,31,lamp[8]);dot(24,30,white);dot(26,31,white)
  stroke(41,31,45,28,lamp[8]);dot(44,28,white);dot(42,30,white)
  path(cobalt[3],1,21,33,25,35,29,36,31,35)
  path(cobalt[3],1,40,33,44,32,46,30)
  path(metal[5],1,20,25,27,28,30,29)
  path(metal[7],1,21,25,26,27,29,28)
  path(metal[5],1,38,28,44,22)
  path(metal[7],1,37,28,40,24,43,22)
  dot(28,28,white);dot(41,24,white)
  path(metal[3],1,20,24,24,25,26,24)
  path(metal[7],1,42,21,45,20,46,18)
  path(metal[6],1,30,31,33,32,37,30,40,28)
  path(metal[3],1,32,32,33,34,36,35,38,34)
  stroke(34,34,35,33,metal[7])
  dot(36,34,metal[8]);dot(36,36,metal[5])
  path(cobalt[7],1,33,39,39,37,46,33)
  path(cobalt[3],1,28,38,32,39,36,38)
  path(metal[2],1,48,35,46,34,44,35)
  path(metal[5],1,47,32,44,34,46,34)
  path(cobalt[2],1,22,38,24,36,27,37,29,38)
  path(metal[5],1,20,39,24,37,26,38)
  dot(23,38,metal[8]);dot(48,32,white)
  dot(46,30,lamp[7]);dot(38,34,metal[4]);dot(31,32,metal[4])
  path(coral[3],1,31,20,29,15,27,11,27,8)
  path(coral[6],1,30,21,28,15,27,13)
  dot(31,18,coral[8]);dot(27,13,coral[8]);dot(33,15,coral[9])
  path(metal[3],1,22,26,26,27,29,28)
  dot(26,27,metal[6]);dot(20,25,white)
}

// Bellglass pups • three warm coats under the last of the spray.
const down=inks('3e2940 69435a 986468 b3776d c78d75 deb17d efcb90 ffe3ad fff1cb fffff0')
const coffee=inks('291932 47283c 633844 824f50 99635c ae7d66 c29375 d8ae8a efcda0 ffeac5')
const slate=inks('151a2c 23273e 2b3752 334767 415d79 577993 7697a5 97b8b8 bfd8c9 dffff0')
function pups(){
  wash(rain[6],rain[9],foam[7],9)
  fill(foam[6],0,7,6,5,13,7,47,9,56,7,61,4,64,3,64,16,0,16)
  path(rain[8],1,0,4,5,3,10,4,15,4,19,3)
  path(white,1,44,5,53,5,60,2)
  box(0,9,64,14,foam[5])
  for(let i=0;i<39;i++){
    const x=grit(49,i)%64,y=9+grit(5,i)%13
    box(x,y,2+i%4,1,foam[5+i%4])
  }
  box(0,21,64,31,dune[7])
  path(foam[7],3,0,16,4,19,11,21,42,22,59,17,64,17)
  path(foam[9],2,0,15,4,18,11,20,22,22,43,22,58,17,64,16)
  path(foam[8],1,0,20,9,21,14,23,38,24,55,20,64,19)
  for(let i=0;i<52;i++){
    const x=grit(13,i)%64,y=23+grit(i,466)%29
    box(x,y,1+i%3,1,dune[5+i%4])
  }
  oval(33,44,34,6,dune[4])
  oval(32,44,32,4,wood[3])
  // Evening light off a line of low coastal rocks.
  path(rain[5],1,0,8,6,6,12,8)
  path(rain[7],1,0,8,8,8,14,9)
  stroke(10,4,18,4,white)
  path(white,1,39,4,46,3,55,4,63,1)
  path(rain[5],1,54,8,58,6,65,6)
  stroke(6,11,12,11,foam[8]);stroke(56,10,62,10,foam[9])
  path(foam[9],1,1,15,5,16,13,19,23,18)
  path(foam[7],1,2,18,8,20,16,20)
  for(let i=0;i<31;i++){
    const x=grit(i,5)%64,y=9+grit(i,49)%9
    box(x,y,1+i%3,1,foam[6+i%4])
  }
  gleam(11,12,white);gleam(53,14,foam[9])
  // The cream pup sits tallest, leaning over the other two.
  fill(ink,15,41,15,28,19,19,42,19,48,29,45,43,35,47,22,45)
  fill(down[4],16,40,16,28,20,20,41,20,47,29,44,42,35,46,22,44)
  fill(down[6],18,39,17,27,23,22,37,22,44,31,40,40,34,44,24,43)
  fill(down[8],24,23,38,23,37,34,34,41,28,40,25,33)
  fill(down[9],27,28,34,25,34,37,31,40,28,35)
  path(down[5],1,22,30,25,31,30,31)
  // Head. A soft broken edge with reflected warmth under the chin.
  oval(31,16,14,12,ink)
  oval(31,16,13,12,down[3])
  oval(31,15,13,11,down[6])
  oval(31,14,12,10,down[8])
  fill(ink,21,10,25,4,29,4,32,1,32,3,36,1,36,4,40,5,44,12)
  fill(down[8],20,11,26,5,29,5,31,3,31,5,35,3,35,5,39,6,42,11)
  fill(down[9],20,14,22,9,26,6,31,4,32,6,35,4,33,7,38,6,41,10,34,9,28,12)
  path(down[6],1,37,6,41,9,42,13)
  path(down[7],1,21,13,24,10,26,10)
  path(down[7],1,36,10,40,12,42,18)
  dot(31,8,down[7]);dot(29,8,down[6]);dot(28,9,down[7])
  const eyes={...paint,...keys(down),x:coffee[2],q:coffee[4],v:coffee[7],z:skin[6]}
  stamp(19,11,`..678998.........899887
..66788.........8888766
..433337.........733334
.53####3........3####35
.3#u##w#3......3#u##w#3
.5#7###x6......6#7###x5
.73xqqx5...778..5xqqx37
.8763356789999867533678
.88zzv779999999977vzz88
...7888999####99988887
....799999k#bk999998
...8793.399##99.3.398
....7999977##7.79998
.....7989x#99#x9987
......678899998875
.......4678888754`,eyes)
  path(down[5],1,18,19,24,20,28,21)
  path(down[5],1,34,21,40,20,44,19)
  stroke(19,22,27,22,down[7]);stroke(35,22,44,22,down[7])
  path(ink,1,18,20,17,16,18,12,20,9,22,7)
  path(down[9],1,18,17,19,11,23,7,27,5)
  path(down[9],1,36,4,40,7,42,10)
  path(down[5],1,43,12,44,16,43,20)
  path(down[7],1,24,12,26,11,29,11)
  path(down[7],1,34,11,37,11,39,12)
  stamp(21,13,`.47775
.2####3
.1#uw#k
.2w###1
.31qq23
.560136
.6zvvz6`,eyes)
  stamp(34,13,`..47775
.2####3
.1#uw#k
.2w###1
.31qq23
.560136
.6zvvz6`,eyes)
  stamp(25,18,`...7889998
.78899####988
.89799#bk#998
.9997.9##9979
.9899991199998
.98x99x##x99x
.998##x98x##99
..89999999998
...678998876`,eyes)
  dot(28,21,down[4]);dot(26,22,down[5]);dot(36,21,down[4]);dot(37,22,down[5])
  dot(22,12,down[7]);dot(25,9,down[6]);dot(27,11,down[5]);dot(31,10,down[7])
  dot(20,16,down[7]);dot(40,11,down[5]);dot(38,9,down[6])
  // The seal with a coffee coat sleeps against the first.
  fill(ink,-2,43,0,32,10,27,21,31,26,40,27,46,18,48,6,47)
  fill(coffee[3],-1,42,1,32,9,28,21,32,25,40,25,45,18,47,6,46)
  fill(coffee[5],0,41,1,36,12,31,19,32,20,40,14,44,5,44)
  oval(15,31,12,10,ink)
  oval(15,31,11,9,coffee[4])
  oval(15,30,10,9,coffee[6])
  oval(16,29,9,8,coffee[7])
  fill(ink,6,25,7,22,12,22,14,19,15,21,20,20,19,22,23,24,25,27)
  fill(coffee[7],6,26,9,23,12,23,14,21,15,23,18,21,18,23,21,23,24,27)
  path(coffee[8],2,6,29,9,25,14,23,17,24)
  path(coffee[9],1,7,26,11,23,14,23,17,22)
  stamp(5,26,`...55667777788877654
..55664.776677665454
.6455545.766662244454
.5353446667776#112135
.4311145.788786###16
.23###2.789998766774
.545665789#####99764
.56zvv79991b#0999v66
..57899.389##99.3.86
...6999999.##.99986
....69899x#99#x998
.....679999999987
.......67889876`,{...eyes,...keys(coffee)})
  path(coffee[8],1,3,34,9,34,13,35)
  path(coffee[7],1,4,37,8,36,13,36)
  path(coffee[5],1,4,28,5,25,10,23)
  path(coffee[7],1,3,33,5,28,9,26)
  path(coffee[9],1,6,26,9,24,13,23)
  path(coffee[3],1,4,32,7,34,5,36)
  path(coffee[5],1,19,23,23,25,25,28)
  path(coffee[4],1,21,26,24,29,24,32)
  for(const [x,y] of [[7,28],[11,26],[16,25],[20,25],[10,38],[4,40],[8,39]]){
    dot(x,y,coffee[4]);dot(x+1,y-1,coffee[5])
  }
  stamp(7,29,`...565577776665
.211156777666111
1####16677771###
2xqqx678888871q6
.7zvz799####99zv
.78889.9#bk#997
.78939799##9997
..9989999#99998
..89x99x##x99x8
...89##x98x##9
....678999987`,{...eyes,...keys(coffee)})
  stroke(2,33,11,34,cream[7]);stroke(4,36,11,35,cream[6])
  stroke(20,34,27,32,cream[7]);stroke(20,35,28,36,cream[6])
  // The slate pup's dark flank curls around the other side.
  fill(ink,38,46,38,36,48,29,58,26,63,29,65,43,55,47)
  fill(slate[4],39,45,39,36,49,30,58,27,62,30,64,42,55,46)
  fill(slate[5],41,42,47,32,57,28,62,31,62,38,53,43)
  fill(slate[6],56,29,60,28,63,33,59,37,55,36)
  oval(47,29,12,11,ink)
  oval(47,29,11,10,slate[4])
  oval(46,28,10,9,slate[6])
  oval(46,26,9,7,slate[7])
  fill(ink,38,24,41,20,46,18,46,16,49,18,52,17,53,21,57,26)
  fill(slate[7],38,26,42,20,46,19,47,18,49,19,51,18,51,21,56,26)
  path(slate[8],2,38,25,43,21,47,20,52,22)
  path(slate[9],1,39,23,43,20,47,19,50,19)
  stamp(36,24,`..666567777777666544
.55434656777565545433
.31##1457767465421124
.1w###25.774551####13
.1###x56666654#w##u#2
.31qq267889986#7###x3
.47777889999861xqqx34
.67zz899####998777665
.7889999#b#0999zzv65
.7893.399##99.399865
..6799998##79979875
....789x#99#x998765
.....6889999987654
.......566665433`,{...eyes,...keys(slate)})
  path(slate[8],1,34,30,38,31,42,33)
  path(slate[7],1,34,33,39,33,42,34)
  path(slate[8],1,50,33,56,33,60,32)
  path(slate[7],1,50,34,54,35,58,35)
  stamp(39,32,`7789####998zz76
9899#bk#9999987
99799##9976987
79999##9999987
89x99##x99x987
689##99x##987
467899999876`,{...eyes,...keys(slate)})
  dot(38,28,white);dot(40,27,white);dot(51,28,white);dot(55,29,white)
  stroke(35,31,40,33,down[8]);stroke(35,34,40,34,down[8])
  stroke(50,33,58,31,down[8]);stroke(50,34,59,35,down[7])
  path(slate[4],1,36,28,38,25,40,24)
  path(slate[6],1,37,25,41,22,44,21,47,21)
  path(slate[9],1,38,23,42,20,47,19)
  path(slate[6],1,52,21,55,24,56,27)
  path(slate[5],1,55,24,57,27,58,30)
  path(slate[4],1,56,36,58,33,58,29)
  path(slate[3],1,45,40,52,39,57,35)
  for(const [x,y] of [[45,23],[50,24],[41,23],[49,21],[56,30],[56,38],[60,35]]){
    dot(x,y,slate[4]);dot(x+1,y+1,slate[5])
  }
  dot(45,26,slate[5]);dot(46,24,slate[6]);dot(43,29,slate[5])
  // The short, flattened flippers overlap in a little heap.
  function flipper(x,y,p,d){
    stamp(x,y,`.......012100
......13544321
....11345654410
...134655433211
..146675443221
.145664443321
.14534332110
.13432110
.11110`,keys(p),d<0)
  }
  flipper(35,37,down,-1)
  flipper(3,39,coffee,1)
  flipper(15,40,coffee,1)
  flipper(34,40,slate,1)
  flipper(58,39,slate,-1)
  path(coffee[7],1,0,32,2,35,6,38,9,39)
  path(coffee[3],1,0,36,1,39,5,42)
  stroke(3,36,5,37,coffee[4]);dot(2,38,coffee[6])
  path(slate[7],1,59,28,62,31,63,35)
  path(slate[6],1,59,33,61,34,62,37)
  path(slate[4],1,57,42,60,39,63,38)
  path(slate[2],1,57,45,61,42,63,41)
  stroke(60,35,61,36,slate[4]);dot(62,33,slate[5])
  path(down[6],1,27,30,30,33,32,36)
  path(down[6],1,35,26,34,29,34,33)
  dot(31,30,down[6]);dot(30,31,down[7])
  for(let i=0;i<25;i++){
    const x=grit(143,i)%64,y=47+grit(i,356)%5
    box(x,y,1+i%3,1,dune[4+i%5])
  }
  for(const [x,y] of [[3,45],[14,48],[35,48],[54,48],[62,45]]){
    box(x-1,y,3,1,dune[8]);dot(x,y-1,white)
    dot(x-1,y+1,dune[4]);dot(x+2,y,dune[5])
  }
  stamp(27,43,`....1
....64
...573
144686553
.2769985
...5643
..45.43
..2...3`,keys(coral))
  stamp(26,18,`.789999998
.799#b##997
.899k##0998
.9.99kk99.9
.9x99kk99x9
.99xx##xx99
..899oo998
...789987`,eyes)
  stroke(21,20,26,21,cream[8]);stroke(37,21,43,19,cream[8])
  path(down[7],1,19,18,21,19,24,20)
  path(coffee[3],1,20,25,23,28,25,33)
  stamp(11,33,`7899####987
7999#bk#998
89999##9999
.9x99##99x9
.99xx##xx9
..8999998`,{...eyes,...keys(coffee)})
  dot(12,35,coffee[5]);dot(19,35,coffee[4]);dot(21,34,coffee[4])
  stroke(15,27,16,28,coffee[6]);dot(19,27,coffee[5])
  path(coffee[3],1,7,31,10,30,11,31)
  path(slate[8],1,44,31,47,32,49,32)
  stamp(39,32,`7899####987
7999#bk#998
89999##9999
.9x99##99x9
.99xx##xx9
..8999998`,{...eyes,...keys(slate)})
  dot(41,33,slate[5]);dot(48,34,slate[3]);dot(50,34,slate[4])
  dot(39,27,white);dot(52,28,white)
  dot(40,29,coffee[6]);dot(53,30,coffee[6])
  path(slate[2],1,45,39,51,38,55,36)
  path(slate[6],1,40,39,42,40,48,40,52,39)
  for(const [x,y,p,d] of [[6,45,coffee,1],[18,46,coffee,1],[37,46,slate,1],[55,45,slate,-1]]){
    path(p[6],1,x,y,x+d*3,y-3,x+d*6,y-3)
    stroke(x+2*d,y+1,x+5*d,y-1,p[2])
    stroke(x+4*d,y+1,x+7*d,y-1,p[2])
    dot(x,y,p[7]);dot(x+2*d,y,p[6])
    dot(x+d,y-2,p[4]);dot(x+3*d,y-1,p[4])
  }
  stroke(0,46,3,46,dune[5]);dot(3,46,dune[8])
  stroke(26,50,34,50,dune[5]);dot(31,48,coral[8]);dot(34,49,coral[5])
  dot(32,11,down[8]);dot(27,21,down[5]);dot(36,21,down[4])
  for(const x of [23,35]){
    box(x,14,4,3,ink);dot(x+1,14,white);dot(x+2,14,white)
    dot(x+1,15,white);dot(x+3,16,coffee[6]);dot(x+2,16,coffee[4])
  }
  path(coffee[2],1,28,22,29,23,34,23,35,22)
  dot(31,24,coral[4]);dot(32,24,coral[5])
  path(down[8],1,30,26,34,26,36,24)
  stroke(29,28,35,28,down[6]);stroke(31,27,33,27,down[7])
  path(coffee[2],1,7,30,8,31,11,31,12,30)
  stroke(8,30,10,30,coffee[6])
  path(coffee[1],1,18,29,19,30,22,30,23,29)
  path(coffee[2],1,13,36,14,37,18,37,20,36)
  dot(12,36,coffee[7]);dot(14,38,coffee[8]);dot(17,38,coffee[8])
  path(slate[2],1,41,35,42,36,46,36,48,35)
  dot(47,37,slate[7]);dot(48,36,slate[8])
  dot(36,35,slate[5]);dot(37,35,slate[6])
  stroke(16,42,20,43,coffee[3]);stroke(13,44,18,43,coffee[4])
  dot(18,43,coffee[6]);dot(19,44,coffee[5])
  path(slate[3],1,44,42,48,43,51,41)
  path(slate[5],1,41,42,44,43,47,43,52,41)
  dot(58,40,slate[3]);dot(60,38,slate[6])
  path(coffee[5],1,22,42,26,41,28,42)
  path(coffee[3],1,29,43,30,40,29,38)
  dot(36,5,down[7]);dot(33,11,down[8]);dot(37,23,down[7])
  path(ink,1,29,4,31,2,31,4,34,3,35,2,35,4)
  stroke(29,5,30,4,down[8]);dot(31,4,down[9]);dot(34,4,down[7])
  dot(36,4,down[9]);dot(32,4,down[7])
  dot(38,22,down[6]);dot(39,22,down[8])
  dot(24,19,skin[6]);dot(37,19,skin[6])
  dot(10,33,skin[6]);dot(8,33,coffee[7])
  path(down[6],1,30,29,32,30,34,29)
  dot(29,33,down[7]);dot(32,36,down[7])
  dot(35,32,slate[3]);dot(35,29,slate[2])
}

// Gullhaven • the hour the lantern is lit, looking back from the inlet.
const sunset=inks('201333 38204e 5d295c 823563 a74262 d15858 f67754 ff9c55 ffc36b ffe89e')
const chalk=inks('1c1a34 35314f 514762 745f74 99787e bc9385 d9ad87 f6ca91 ffe5af fff4d1')
const tide=inks('10142d 1a1d42 252e57 33416b 424e7e 5c6294 7c7fa7 a396a9 d7b1a7 fde0b2')
function beacon(){
  wash(sunset[1],sunset[7],sunset[4],27)
  glow(9,26,24,.7,sunset[9])
  for(let i=0;i<57;i++){
    const x=grit(4,i)%64,y=grit(i,728)%25
    box(x,y,2+i%8,1,sunset[min(8,1+floor(y/4)+i%2)])
  }
  fill(sunset[2],-1,0,25,-1,16,2,11,2,7,5,3,4,0,8)
  path(sunset[4],1,0,8,3,5,8,5,12,3,21,2)
  fill(sunset[2],39,-1,65,-1,65,7,59,7,55,5,51,5,47,3)
  path(sunset[5],1,44,3,52,6,56,6,60,8,64,8)
  oval(12,26,6,6,sunset[9]);oval(12,26,5,5,white)
  box(3,25,15,1,sunset[8]);box(9,28,18,1,sunset[7])
  fill(sunset[3],-1,25,3,27,7,29,14,30,21,27,25,27,34,21,43,26,51,22,56,25,66,21,66,33,-1,32)
  fill(sunset[2],-1,28,6,30,15,31,25,29,28,28,32,31,45,29,53,26,60,27,64,24,64,34,-1,33)
  stroke(0,29,6,30,sunset[4]);stroke(18,30,23,29,sunset[4])
  path(sunset[5],1,20,28,23,27,25,27)
  stroke(9,29,15,29,sunset[8])
  // Sun path and long lines of reflected pink light.
  for(let y=31;y<H;y++)box(0,y,64,1,mix(tide[5],tide[1],(y-31)/20))
  for(let i=0;i<88;i++){
    const x=grit(799,i)%32,y=31+grit(i,263)%21
    const bright=abs(x-10)<4+grit(i,22)%5
    box(x,y,1+i%5,1,bright?sunset[4+i%4]:tide[2+i%5])
  }
  for(let y=31;y<48;y+=2){
    const x=8+grit(y,44)%5
    box(x,y,1+grit(y,47)%4,1,sunset[y<38?9:8])
  }
  for(let y=32;y<46;y+=2){
    const x=9+grit(16,y)%6
    box(x-2,y,1+y%3,1,sunset[7]);dot(x+2,y,sunset[8])
    if(y<39)dot(x,y-1,sunset[9])
  }
  for(const [x,y] of [[5,32],[18,33],[1,35],[9,36],[7,38],[21,35]])box(x,y,2,1,tide[7])
  // Headland, near rocks and an old wooden landing.
  fill(tide[0],8,53,13,46,18,44,22,40,25,39,28,34,39,33,48,37,59,35,65,36,65,54)
  fill(tide[2],16,48,22,42,28,41,32,37,43,36,47,38,39,43,25,48)
  fill(tide[1],24,49,29,45,34,45,41,40,50,40,54,36,64,36,64,51)
  fill(tide[3],30,48,32,44,43,43,46,40,54,38,57,39,56,42,48,47,40,46)
  path(chalk[5],1,14,46,21,43,24,39,28,39,30,36)
  path(tide[4],1,19,46,24,43,29,43,34,39)
  path(tide[5],1,29,48,34,44,40,44,45,40,56,38)
  path(tide[1],1,36,48,41,45,44,44,47,41)
  for(let i=0;i<6;i++){
    const x=2+i*3,y=39+(i%3)
    box(x,y,2,9,tide[0]);dot(x,y,chalk[6]);dot(x,y+1,chalk[4])
    dot(x,y+9,tide[2]);dot(x-1,y+8,tide[6])
  }
  stroke(0,43,19,43,ink,2);stroke(0,42,19,42,wood[4])
  path(ink,1,2,39,5,40,8,41,11,39,14,40)
  stroke(13,43,21,43,tide[2])
  path(tide[4],1,0,50,4,49,8,50,14,48,16,48,21,44)
  path(tide[5],1,2,48,5,47,11,48,14,46,15,46)
  path(tide[8],1,7,50,12,49,15,47)
  box(2,46,1,3,ink);box(5,46,1,2,ink)
  box(8,44,1,4,ink);box(13,46,1,2,ink)
  stroke(0,43,18,43,tide[2]);stroke(0,42,15,42,wood[5])
  for(const x of [2,5,8,11,14,17]){
    box(x,42,1,3,ink);dot(x+1,42,wood[8])
  }
  stroke(2,46,6,44,ink);stroke(10,47,14,44,ink)
  path(wood[6],1,17,42,22,41,24,39,28,39)
  dot(25,40,metal[7]);dot(20,42,wood[8]);dot(18,43,metal[8])
  // Keeper's house and the rows below it.
  function house(x,y,w,h,roof){
    box(x,y,w,h,ink)
    box(x+1,y+1,w-2,h-2,chalk[3])
    box(x+w-4,y,3,h-1,chalk[1])
    box(x+2,y-5,2,5,ink)
    fill(ink,x-1,y+2,x+3,y-5,x+w-3,y-5,x+w+1,y+2)
    fill(roof,x+2,y+1,x+4,y-4,x+w-3,y-4,x+w,y+1)
    fill(chalk[6],x,y+1,x+3,y-3,x+5,y+1)
    path(chalk[6],1,x-1,y+1,x+3,y-4,x+w-4,y-4)
    stroke(x+4,y-3,x+w-3,y-3,wood[5])
    box(x+2,y+2,2,h-3,wood[2])
    box(x+2,y+2,1,2,metal[8])
    dot(x+w-3,y+2,sunset[8])
    dot(x+w-3,y+3,metal[5])
    path(tide[0],1,x-1,y+1,x+3,y-4,x+6,y+1,x+w,y+1)
    stroke(x,y+2,x+3,y-2,chalk[7])
    stroke(x+3,y-3,x+4,y-1,chalk[5])
    stroke(x+5,y-2,x+w-3,y-2,wood[4])
    stroke(x+5,y-3,x+w-3,y-3,sunset[4])
    dot(x+8,y-1,sunset[5])
    dot(x+3,y-1,tide[1]);dot(x+3,y,wood[5])
    dot(x+1,y+2,wood[2]);dot(x+4,y+2,wood[2])
    box(x+2,y+2,2,1,metal[7]);dot(x+2,y+2,metal[8])
    dot(x+3,y+3,wood[6])
    dot(x+w-5,y+2,metal[5]);dot(x+w-5,y+3,metal[7])
    box(x+1,y+h-2,4,1,chalk[2])
    dot(x+2,y-5,chalk[5]);box(x+1,y-5,2,1,ink)
    dot(x+2,y-5,chalk[5])
  }
  house(55,26,10,9,sunset[3]);house(45,31,12,8,sunset[2])
  path(tide[2],2,45,37,55,37,59,34,64,34)
  path(tide[5],1,46,37,55,36,59,33,64,33)
  box(60,35,2,2,metal[6]);dot(60,35,white)
  path(ink,1,55,29,56,24,56,23)
  path(chalk[4],1,56,23,59,22,63,23)
  // Masonry in cool shadow with its western edge catching the sunset.
  fill(ink,25,39,29,17,41,17,45,39)
  fill(chalk[3],26,38,30,18,40,18,44,38)
  fill(chalk[6],26,38,30,18,36,18,37,38)
  fill(chalk[8],27,38,30,18,33,18,32,38)
  path(chalk[9],1,29,20,26,38)
  path(chalk[5],1,36,19,38,37)
  path(chalk[2],1,40,22,42,37)
  for(let y=21;y<36;y+=3){
    const x=grit(y,82)%9+30
    box(x,y,1+y%3,1,chalk[x<33?6:4])
    dot(x+1,y+1,chalk[x<33?9:5])
  }
  for(const [x,y] of [[33,21],[37,26],[31,30]]){
    box(x,y,2,3,tide[0]);box(x,y,1,2,chalk[8]);dot(x+1,y,metal[5])
    box(x-1,y+3,4,1,chalk[4])
  }
  fill(tide[0],32,38,32,34,34,32,36,34,36,38)
  box(33,34,2,4,wood[3]);dot(34,35,metal[7])
  box(26,37,19,2,ink);box(27,37,13,1,tide[4])
  path(chalk[7],1,27,37,28,32,28,26,30,19)
  stroke(38,19,40,36,chalk[2]);stroke(39,21,41,37,chalk[3])
  box(30,19,10,1,chalk[4]);box(30,20,7,1,chalk[6])
  box(34,20,5,1,chalk[3]);dot(30,20,chalk[9])
  for(const [x,y] of [[30,22],[34,25],[37,24],[29,29],[35,29],[32,35],[36,31],[38,33],[40,35],[30,34]]){
    dot(x,y,chalk[x<34?7:4]);dot(x+1,y,chalk[x<34?6:4])
    dot(x,y+1,chalk[x<34?9:5])
  }
  path(chalk[4],1,28,27,33,28,40,28,42,27)
  path(chalk[7],1,28,28,32,29,35,29)
  path(tide[1],1,34,24,34,22,33,21)
  dot(33,22,metal[7]);dot(31,31,metal[6]);dot(32,31,ink)
  path(chalk[5],1,30,35,32,34,35,34,38,35)
  stroke(39,28,42,28,chalk[3])
  box(28,37,11,1,tide[4]);box(27,38,17,1,tide[1])
  // Cast iron balcony, cage and copper cap.
  box(28,8,14,10,ink)
  box(29,9,12,6,metal[3])
  box(30,9,10,5,metal[5]);box(31,9,7,5,metal[7])
  box(32,10,4,4,white)
  for(const x of [30,38,40])box(x,9,1,6,wood[2])
  box(25,15,20,2,ink)
  box(26,16,18,1,blue[4]);box(28,17,14,2,blue[1])
  box(29,18,11,1,blue[3]);box(25,13,20,1,ink)
  for(let x=25;x<45;x+=3){
    box(x,13,1,4,ink)
    dot(x,13,chalk[7]);dot(x,16,chalk[4])
  }
  fill(ink,26,8,31,4,34,3,37,4,43,8)
  fill(tide[3],28,8,31,5,34,4,39,6,41,8)
  fill(chalk[4],28,8,34,4,33,8)
  stroke(34,1,34,4,ink);dot(34,1,metal[6]);dot(33,2,chalk[8])
  // Cone of light swept across the swells.
  for(let x=0;x<W;x++){
    const d=abs(x-34),v=11+(x<34?d*.12:-d*.19),w=1+d*.104
    for(let y=ceil(v-w);y<v+w;y++)blendDot(x,y,metal[7],(.59-.25*abs(y-v)/w)*(1-d/72))
  }
  glow(34,11,12,.56,metal[6]);glow(34,11,7,.44,metal[8])
  spark(34,11,metal[7],6,3)
  box(27,8,16,1,ink)
  stroke(27,7,33,4,chalk[6]);stroke(28,7,33,5,chalk[8])
  path(tide[1],1,35,4,38,5,42,8)
  path(tide[3],1,34,5,37,6,39,7)
  path(tide[2],1,30,7,33,6,37,7)
  stroke(34,2,34,4,ink);dot(34,1,metal[7])
  box(25,15,20,1,ink);box(29,16,12,1,tide[4])
  box(25,13,20,1,wood[3]);box(29,13,11,1,metal[5])
  for(const x of [25,28,31,37,40,43]){
    box(x,13,1,4,tide[1])
    dot(x,13,chalk[x>28&&x<40?8:6])
  }
  stroke(29,9,29,12,wood[3]);stroke(40,9,40,12,wood[3])
  dot(30,9,metal[7]);dot(37,9,metal[6]);dot(32,8,metal[5])
  box(29,17,12,1,tide[2]);dot(28,16,chalk[5]);dot(31,16,chalk[6])
  path(tide[3],1,28,17,32,18,40,18)
  // Gulls turning above the mouth of the bay.
  path(ink,1,6,10,9,11,11,13,13,10,17,9)
  path(ink,1,14,17,17,18,19,16,21,16)
  path(ink,1,2,17,5,18,8,16)
  path(ink,1,48,14,51,15,54,13)
  path(tide[1],1,58,17,61,18,63,16)
  // A row of lights at the foot of the headland.
  house(46,43,11,9,sunset[2]);house(56,41,10,7,sunset[3])
  house(34,47,13,7,sunset[3])
  path(wood[4],1,14,50,23,47,27,44,29,44,31,41,36,39)
  path(chalk[6],1,15,50,23,48,24,46,28,45,31,42,35,40)
  path(tide[3],2,18,51,27,48,32,44,36,42)
  path(tide[5],1,25,51,28,49,34,47)
  path(tide[1],1,24,51,27,49,32,46,34,46)
  for(const [x,y] of [[29,40],[22,46],[33,47],[39,41],[45,39],[47,48],[55,38],[63,45]]){
    box(x,y,2,2,tide[0]);dot(x,y,dusk[3]);dot(x+1,y+1,dusk[4])
    dot(x-1,y+2,dusk[2]);dot(x+1,y+2,tide[1])
  }
  for(let i=0;i<14;i++){
    const x=grit(44,i)%42+22,y=43+grit(713,i)%10
    dot(x,y,metal[6]);dot(x-1,y+1,wood[4])
  }
  for(const [x,y] of [[25,41],[36,48],[50,44],[58,44],[47,32]]){
    glow(x,y,6,.45,sunset[6]);dot(x,y,metal[8])
  }
  // A few windows are still lit along the quay.
  for(const [x,y] of [[36,49],[48,45],[58,43],[47,33],[57,28]]){
    box(x-1,y-1,4,4,wood[1]);box(x,y,2,2,metal[7])
    dot(x,y,white);dot(x+1,y+1,metal[5])
    glow(x,y,5,.43,metal[5]);dot(x,y,white)
    stroke(x+4,y,x+4,y+1,metal[7])
    dot(x+2,y+1,wood[3])
  }
  path(ink,1,44,42,48,38,54,38,56,41)
  stroke(48,39,53,39,sunset[5]);dot(52,40,sunset[4])
  path(tide[1],1,54,36,55,33,56,31)
  path(chalk[6],1,35,46,38,43,43,43)
  path(tide[1],1,37,44,39,46,45,47)
  path(ink,1,56,38,60,36,64,36)
  path(ink,1,22,47,24,45,29,44,32,41,34,41)
  stroke(21,48,26,46,tide[4])
  dot(28,43,chalk[6]);dot(31,42,chalk[6]);dot(30,41,tide[2])
  stroke(8,32,16,32,sunset[7]);box(12,32,3,1,sunset[9])
  box(9,34,3,1,sunset[9]);dot(11,36,sunset[8]);dot(8,37,sunset[7])
  stroke(5,30,18,30,sunset[4]);box(10,30,5,1,sunset[6])
  path(chalk[7],1,28,24,32,24,35,25)
  stroke(37,22,38,25,chalk[4]);dot(38,26,ink)
  stroke(29,22,28,27,chalk[9]);dot(26,35,chalk[7])
  stroke(39,29,40,35,chalk[4]);dot(41,31,chalk[2])
  path(ink,1,27,16,30,18,39,18,42,16)
  stroke(30,17,39,17,tide[3]);dot(31,17,tide[5])
  stroke(33,9,36,9,metal[7])
  stroke(31,10,32,13,metal[5]);stroke(38,10,37,13,metal[5])
  box(33,10,3,3,white)
  glow(34,11,10,.28,metal[6]);glow(34,11,6,.56,white)
  stroke(32,11,36,11,white);dot(34,9,white)
  for(let x=0;x<64;x++){
    const d=abs(x-34)
    if(d<7)continue
    const y=11+(x<34?d*.12:-d*.19)
    blendDot(x,y,metal[7],.31*(1-d/45))
    blendDot(x,y-1,metal[8],.24*(1-d/45))
  }
}

// The last ferry • Lio takes the families through a gap in the squall.
const oak=inks('130f25 29152b 43202e 62292c 843830 a85130 ca6e38 e79749 fdb959 ffe497')
const signal=inks('330d26 57102d 7a142f a51b32 c6202e e12928 ed4230 ff6433 ff9650 ffd879')
function ferry(){
  wash(rain[2],foam[6],foam[2],24)
  glow(52,11,24,.78,rain[9])
  for(let i=0;i<36;i++){
    const x=grit(i,97)%64,y=grit(i,89)%23
    stroke(x,y,x+6+i%6,y-1,foam[2+i%4])
  }
  fill(rain[7],33,17,44,12,49,12,55,9,60,10,64,8,64,14,56,14,50,16)
  path(rain[9],1,38,15,44,12,50,12,55,9,60,10,64,8)
  path(rain[8],2,33,11,43,8,48,9,51,7,62,5)
  path(rain[9],1,46,17,50,16,59,15,64,13)
  path(foam[7],1,49,4,55,4,60,2,64,2)
  fill(rain[4],-1,13,6,15,13,21,29,25,49,22,59,16,65,19,66,31,-1,30)
  fill(foam[3],1,21,7,24,15,24,22,28,52,24,61,21,65,19,66,37,0,37)
  box(0,28,64,24,foam[4])
  for(let i=0;i<72;i++){
    const x=grit(i,433)%64,y=28+grit(i,331)%25
    stroke(x,y,x+4+i%4,y-2,foam[1+i%6])
  }
  // Stay ropes run all the way out to the stem and stern.
  path(ink,1,4,35,7,11,25,8,42,4,61,29)
  path(oak[7],1,6,35,8,13,25,9,42,6,58,26)
  stroke(25,3,27,31,ink,4);stroke(25,3,27,31,oak[6],2)
  fill(ink,4,-1,11,0,16,3,23,2,24,6,12,6,10,4,4,3)
  fill(scarf[5],4,0,10,1,16,4,23,3,23,5,12,5,9,3,6,3)
  path(scarf[8],1,6,1,11,2,16,4,22,3)
  box(23,2,3,2,metal[4]);box(23,1,2,2,metal[7]);dot(23,1,white)
  // Patched scarlet lug sail. A white beacon dyed into the canvas.
  fill(ink,6,10,42,3,47,13,45,25,13,31,7,23)
  fill(signal[2],7,11,42,4,46,13,44,24,13,30,8,23)
  fill(signal[4],9,11,41,5,45,13,43,23,14,29,9,22)
  fill(signal[5],12,13,20,10,35,8,42,7,43,16,40,22,26,25,19,25,15,27)
  fill(signal[6],13,14,21,10,37,8,40,9,28,12,19,17)
  path(signal[6],2,11,12,16,24,22,24,26,21,36,20,40,17)
  for(const [x,y] of [[10,12],[16,11],[31,8],[38,7]]){
    path(signal[3],1,x,y,x+2,y+6,x+1,y+15)
    path(signal[7],1,x+1,y,x+3,y+6,x+2,y+14)
  }
  stroke(6,10,43,3,ink,3)
  stroke(6,10,43,3,oak[6])
  stroke(8,9,31,5,oak[8])
  for(let i=0;i<8;i++){
    const x=7+i*5,y=r(10-i*.96)
    box(x,y-1,1,3,oak[3]);dot(x,y-1,metal[7])
  }
  stamp(18,9,`.......6
.......7
......787
.....78W87
....78WWW87
.5677WWWWW77654
....78WWW87
....WFFFFFW
.....FoooF
.....WFFF8
.....WFFFW
....7WW77F7
....8WW77F8
...7FF777FF7
...877777778`,{...paint,...keys(signal)})
  path(signal[7],1,13,29,20,27,37,25,44,23)
  dot(17,17,signal[9]);dot(34,13,signal[9]);dot(35,12,signal[8])
  glow(25,14,10,.32,signal[8]);gleam(25,14,white)
  path(signal[6],1,8,13,16,10,25,9,38,6,42,5)
  path(signal[3],1,9,20,12,26,19,26)
  path(signal[3],1,39,22,42,18,44,13)
  path(signal[4],1,15,12,18,17,17,23)
  path(signal[4],1,20,10,21,14,21,18,22,21)
  path(signal[6],1,29,9,32,15,31,20)
  path(signal[6],1,35,7,37,13,37,18)
  path(signal[7],1,38,6,40,10,41,16,40,19)
  stroke(14,16,21,15,signal[8]);stroke(29,14,37,13,signal[8])
  stroke(12,17,15,17,signal[7]);stroke(38,12,41,12,signal[7])
  box(23,17,5,1,signal[3]);box(23,18,5,1,metal[8])
  box(23,19,4,3,metal[7]);dot(26,20,signal[6])
  box(24,20,1,2,white);box(22,22,6,1,metal[7])
  box(23,16,5,1,signal[8]);dot(25,13,white);dot(25,16,white)
  dot(15,12,signal[9]);dot(34,8,signal[9])
  stroke(46,8,49,12,oak[7]);stroke(49,12,53,18,ink)
  stroke(4,20,7,12,ink)
  // Bundled passengers. A few heads peep over the gunwale.
  fill(ink,3,34,14,28,30,28,44,23,54,22,57,32,12,40)
  for(const [x,y,p,h] of [[11,28,scarf,1],[16,25,signal,2],[22,26,blue,0],[28,23,scarf,2],[35,22,coral,1],[39,24,blue,1],[16,30,blue,1],[22,30,scarf,2],[27,29,metal,1],[33,27,signal,2],[39,28,scarf,2]]){
    const hue=[skin[4],skin[6],skin[8]][h]
    box(x-2,y,5,7,ink);box(x-1,y+3,4,3,p[3])
    box(x-1,y+2,3,2,p[5]);dot(x+1,y+3,p[7]);dot(x-1,y+5,p[6])
    oval(x,y,2,2,ink);box(x,y,2,2,hue)
    dot(x+1,y+1,skin[5]);dot(x+1,y-1,skin[8])
    stroke(x-2,y-1,x+1,y-2,p[5]);dot(x-1,y-2,p[7])
  }
  // Lio in yellow, one arm up to catch the boom.
  stamp(39,16,`.##....####
#I4#..#6766#
.#6#.#76&&&4#
.#7##67&HH&6#
..#7#6&GE#H63
..#865&HGGH#
...#87GCFI#
....#77jhh##
....#78ljj77#
....#677jj57I#
...#56567764#
...#7834556#
..#65354454#
..#52111111`,{...paint,...keys(oil),j:scarf[5],h:scarf[7]})
  stroke(50,26,56,22,ink,2);stroke(50,25,56,21,oak[8])
  // Glimpses of faces through the hoods.
  stamp(40,16,`......###.
.....#7544#
.#..#767&&5#
..##87&FHH$k#
..#78$G#FG#k
..#67$HIHGG$
...#6$CFBF%
...#77EHHk#
....#8-llk
....#74lll`,{...paint,...keys(oil),l:scarf[6],k:scarf[2]})
  path(oil[8],1,41,20,43,23,44,23)
  stroke(51,27,54,24,ink,2);stroke(51,27,54,24,oak[6])
  dot(51,26,skin[8]);dot(50,27,skin[6]);dot(48,28,oil[8])
  dot(42,27,oil[7]);dot(40,29,skin[7])
  for(const [x,y,p] of [[11,28,scarf],[16,25,signal],[22,26,blue],[28,23,scarf],[35,22,coral],[16,30,blue],[22,30,scarf],[27,29,metal],[33,27,signal],[39,28,scarf]]){
    dot(x-1,y-1,p[5]);dot(x,y-1,skin[6])
    dot(x,y,skin[8]);dot(x+1,y,ink)
    dot(x+1,y+1,skin[7]);dot(x-1,y+2,p[4]);dot(x,y+2,p[7])
    dot(x,y+4,p[6]);dot(x+1,y+3,p[3])
  }
  path(coral[6],1,12,25,15,23,17,23)
  path(blue[6],1,19,24,21,23,23,24)
  dot(28,21,scarf[8]);dot(26,22,scarf[6]);dot(36,20,coral[8])
  dot(13,31,skin[8]);dot(15,33,skin[7]);dot(29,32,skin[6])
  dot(31,30,skin[7]);dot(34,31,skin[7]);dot(25,33,skin[8])
  // Clinker hull and an upswept brass stem.
  fill(ink,0,33,18,35,40,32,49,30,59,23,63,23,59,33,56,38,46,45,30,49,9,47,3,42)
  fill(oak[3],2,34,18,36,40,33,49,31,59,24,62,24,58,33,55,38,46,44,29,48,9,46,4,42)
  fill(oak[5],4,35,16,36,37,34,47,32,53,32,47,39,38,43,22,45,9,43)
  fill(oak[1],49,34,59,28,57,35,50,41,40,45,32,46,45,39)
  for(let i=0;i<3;i++){
    path(oak[1],1,5+i,37+i*3,17,39+i*3,29,38+i*3,40,36+i*3,49-i*2,33+i*3,58-i,29+i*3)
    path(oak[6-i],1,5+i,38+i*3,17,40+i*3,29,39+i*3,40,37+i*3,49-i*2,34+i*3,58-i,30+i*3)
  }
  path(oak[8],2,2,34,13,35,22,35,40,33,49,31,60,24)
  path(oak[9],1,51,29,57,25,61,23)
  path(metal[6],2,60,24,57,32,54,37,49,40)
  path(metal[8],1,60,24,56,34,52,38)
  path(oak[7],1,51,38,46,42,39,44,24,46)
  for(const [x,y] of [[7,35],[19,35],[31,34],[43,32]]){
    stroke(x,y,x+1,y+8,ink,3)
    stroke(x,y,x+1,y+8,oak[6])
    dot(x,y,metal[8]);dot(x,y+5,metal[7])
    path(oak[3],2,x,y+1,x+4,y+5,x+8,y+4,x+11,y)
    path(oak[8],1,x,y+1,x+4,y+5,x+8,y+4,x+11,y)
    dot(x+4,y+5,metal[8])
  }
  for(const [x,y] of [[14,41],[26,40],[38,38]]){
    oval(x,y,2,2,ink);oval(x,y,1,1,metal[6]);dot(x,y,metal[8])
  }
  for(const [x,y] of [[5,29],[55,19]]){
    stroke(x,y-4,x,y+6,ink,2)
    box(x-3,y-2,7,6,ink);box(x-2,y-3,5,7,wood[4])
    box(x-2,y-2,5,5,metal[5]);box(x-1,y-2,3,4,metal[7])
    stroke(x-2,y+3,x+2,y+3,oak[8]);dot(x,y-4,metal[8])
    glow(x,y,10,.52,metal[6]);gleam(x,y,white)
  }
  for(const [x,y] of [[5,29],[55,19]]){
    box(x-3,y-3,7,1,wood[3]);box(x-3,y+3,7,1,wood[3])
    box(x-3,y-2,1,5,wood[4]);box(x+3,y-2,1,5,wood[4])
    dot(x-2,y-3,metal[7]);dot(x+1,y+3,metal[8])
    stroke(x,y-2,x,y+1,white);dot(x-1,y,metal[7])
    glow(x,y,6,.32,metal[7])
    dot(x-1,y,white)
  }
  // The sunlit rail and darker seams of the clinker boards.
  path(oak[3],1,5,36,18,37,26,36,39,34,49,32)
  path(oak[8],1,5,34,18,35,31,34,44,32,51,30)
  path(oak[6],1,11,36,18,36,31,35,44,33)
  path(oak[7],1,50,32,54,30,60,26)
  path(oak[3],1,49,36,54,33,58,28)
  for(const [x,y] of [[7,35],[19,35],[31,34],[43,32]]){
    box(x,y-2,1,4,oak[1]);box(x+1,y-2,1,4,oak[7])
    dot(x,y-2,metal[8]);dot(x+1,y+1,oak[4])
    path(oak[8],1,x+2,y+1,x+5,y+3,x+8,y+3,x+11,y)
    stroke(x+4,y+4,x+7,y+4,oak[2]);dot(x+5,y+3,metal[8])
  }
  stroke(10,41,17,42,oak[4]);stroke(21,42,28,42,oak[4]);stroke(34,41,40,40,oak[4])
  stroke(14,41,15,41,metal[7]);dot(14,40,metal[8])
  stroke(26,40,27,40,metal[8]);dot(26,41,metal[6])
  stroke(38,38,39,38,metal[7]);dot(38,37,metal[8])
  dot(37,38,metal[6]);dot(17,43,oak[7]);dot(21,44,oak[6])
  stroke(29,43,35,42,oak[5]);stroke(22,45,31,44,oak[4])
  // White water climbing over the bow.
  fill(foam[1],-2,40,7,43,15,46,29,47,42,44,51,40,55,37,65,33,65,55,-1,55)
  path(foam[4],3,0,42,11,46,30,48,41,46,51,41,56,38,64,34)
  path(foam[7],2,0,40,11,45,29,47,42,44,52,40,55,36,60,36,64,33)
  path(foam[9],1,0,39,7,43,19,46,30,47,42,44,50,40,56,36,61,35,64,33)
  for(let i=0;i<36;i++){
    const x=grit(i,7)%64,y=42+grit(i,943)%11
    if(y<48&&x>12&&x<45)continue
    stroke(x,y,x+3,y-1,foam[3+i%5])
  }
  path(foam[6],2,1,42,5,43,9,46,16,48,21,47,30,49,44,45,53,41,59,37,64,35)
  path(foam[8],1,0,40,5,42,9,45,15,47,26,47,35,46,46,43,53,39,57,36,60,32,61,34,64,33)
  path(white,1,36,46,41,44,46,43,51,39,58,35)
  path(foam[4],2,10,50,19,49,31,51,39,50,47,46,53,45,61,40)
  path(foam[6],1,25,50,31,50,42,48,49,45,55,43,58,41)
  path(foam[3],1,2,47,10,48,16,51)
  path(foam[4],1,47,51,55,49,61,44,63,44)
  for(const [x,y] of [[2,38],[3,40],[10,44],[15,44],[30,46],[37,44],[44,43],[49,39],[52,37],[57,35],[60,30],[62,29],[62,38]]){
    dot(x,y,foam[9]);dot(x+1,y+2,foam[8]);dot(x-1,y+4,foam[6])
  }
  stroke(51,6,56,4,rain[7]);stroke(0,18,4,18,foam[7])
  dot(46,5,rain[8]);dot(5,7,rain[7]);dot(8,6,rain[6])
  dot(50,12,rain[8]);dot(63,13,foam[9]);dot(61,22,rain[8])
  stamp(40,16,`.....#####
I#..#76654#
H6#.#7&%-&6
.66#76GHHF&#
.4776$#GH#&
..677$HFHG$
...#8%FBD%
...#6jCFGh#
....#8jhhjj
....#78jhh6
....#677j55`,{...paint,...keys(oil),j:scarf[5],h:scarf[7]})
  dot(46,19,skin[7]);dot(47,21,skin[7]);dot(49,21,skin[7])
  dot(42,19,ink);dot(41,18,oil[6]);dot(43,21,oil[8])
  dot(50,19,oil[6]);dot(50,17,ink);dot(50,18,ink)
  dot(50,25,oil[7]);dot(49,27,skin[6]);dot(50,27,skin[8])
  dot(45,26,oil[8]);dot(43,27,oil[7]);dot(46,29,oil[6])
  stamp(12,22,`...664
..76543
.66FHG1#
.54#G#1#
..3GHG1
..F5C2#
..66##`,{...paint,...keys(signal)})
  stamp(24,20,`....654
...7654#
..655HH1#
..53H#H1
.#53GHG1
.#1GCF11
..44534
...5765`,{...paint,...keys(scarf)})
  stamp(30,24,`....67
..65454
.#4HHG3
.#2#G#3
..2HFC#
..5HF5
..66566
.3H633G`,{...paint,...keys(signal)})
  stamp(19,27,`..567
.5644#
.12GHI
.1#F#H
.2HGC1
.45674
.64G6`,{...paint,...keys(scarf)})
  box(30,19,1,1,signal[5]);dot(30,20,signal[7])
  stroke(9,29,11,28,scarf[5]);dot(11,28,skin[8])
  dot(10,31,scarf[6]);dot(11,32,skin[8])
  dot(36,22,skin[6]);dot(36,23,ink);dot(36,24,skin[8])
  dot(37,26,scarf[4]);dot(40,28,skin[8]);dot(37,29,skin[7])
  dot(26,30,skin[7]);dot(27,30,skin[8]);dot(28,30,ink)
  dot(24,31,scarf[7]);dot(23,33,skin[7]);dot(22,28,scarf[8])
  dot(16,30,skin[8]);dot(15,29,blue[6]);dot(18,32,skin[8])
  path(signal[9],1,21,19,23,18,24,19)
  path(signal[8],1,22,11,24,9,27,11)
  dot(24,13,metal[7]);dot(26,16,metal[7])
  box(24,16,3,1,white);dot(25,11,white)
  glow(25,14,6,.3,metal[8])
  path(oak[6],1,6,34,12,34,20,34,27,33,29,33)
  stroke(33,33,39,32,oak[7]);dot(37,32,metal[8])
  dot(8,33,metal[7]);dot(13,35,metal[8]);dot(20,33,metal[7])
  box(34,31,2,1,skin[7]);dot(35,31,skin[8])
  path(oak[3],1,10,39,13,40,16,39,18,37)
  stroke(17,40,19,41,oak[4]);dot(12,42,oak[3])
  dot(26,39,oak[4]);dot(25,40,metal[7]);dot(27,41,metal[5])
  dot(36,40,oak[3]);dot(36,39,oak[4]);dot(39,38,metal[5])
}

// Observatory moth • two tiny eclipses opening above the sun prism.
const velvet=inks('100c25 201036 361952 522579 7539a2 9643c2 b858e0 d779ed f7a6e8 ffe1ea')
const pollen=inks('260f31 4b173c 802044 b53546 df5247 fa7551 ff9966 ffb969 ffdf81 fff6a1')
const stars=inks('07091f 0f1030 19194b 282666 403781 614a9f 8760b6 b080c8 deaad4 fff0cf')
function moth(){
  wash(stars[0],stars[3],stars[1],25)
  glow(42,11,26,.6,stars[5]);glow(19,37,27,.49,stars[5])
  for(let i=0;i<90;i++){
    const x=grit(19,i)%64,y=grit(i,91)%52
    dot(x,y,stars[4+i%6])
  }
  for(let i=0;i<53;i++){
    const x=grit(i,597)%64,y=grit(43,i)%52
    dot(x,y,vault[i%4+3])
    dot(x-2,y+1,stars[i%3+2])
  }
  path(stars[3],1,1,35,7,30,9,28,16,25)
  path(stars[4],1,35,12,43,9,47,9,51,4,57,3)
  // The brass orrery inclined above a small glass sun.
  function orbit(x,y,a,b,turn,c){
    const u=cos(turn),v=sin(turn)
    for(let i=0;i<288;i++){
      const t=i*PI/144,h=a*cos(t),k=b*sin(t)
      dot(x+h*u-k*v,y+h*v+k*u,c)
    }
  }
  orbit(30,26,36,13,-.59,brass[3])
  orbit(30,25,36,13,-.59,brass[6])
  orbit(32,27,26,22,.25,brass[3])
  orbit(32,26,26,22,.25,brass[5])
  orbit(32,26,18,29,.51,brass[4])
  for(let i=0;i<20;i++){
    const a=i*PI/10+.09
    const x=32+25*cos(a),y=26+22*sin(a)
    dot(x,y,brass[7])
    if(i%5===1)oval(x,y,1,1,brass[6])
  }
  for(const [x,y] of [[9,5],[5,32],[18,44],[42,4],[52,36],[58,32]]){
    glow(x,y,7,.22,metal[6]);dot(x,y,brass[8]);dot(x-1,y+1,brass[5])
  }
  fill(metal[5],26,39,31,31,37,39,31,46)
  glow(31,40,13,.59,metal[6])
  for(const [x,y] of [[7,6],[17,8],[38,3],[54,8],[4,31],[53,40],[22,45]])gleam(x,y,stars[8])
  // Dark pylon and faceted prism.
  fill(stars[0],19,52,20,48,24,46,40,46,43,48,46,52)
  oval(31,49,10,2,metal[3]);oval(31,48,11,2,metal[5])
  oval(31,47,11,2,ink);oval(31,46,9,2,metal[5])
  oval(31,45,9,2,ink);oval(31,44,8,2,metal[5])
  oval(31,43,7,2,metal[2])
  box(26,43,11,2,metal[1]);box(28,45,7,1,metal[6])
  fill(stars[0],26,40,29,34,34,34,37,40,32,48)
  fill(metal[4],27,40,30,35,33,35,36,40,32,46)
  fill(metal[7],27,40,31,35,33,36,33,41,32,45)
  fill(metal[8],28,40,31,35,31,42)
  stroke(27,40,32,41,metal[6]);stroke(33,41,35,40,metal[5])
  path(metal[7],1,31,40,33,36,36,40)
  stroke(32,41,32,45,metal[8])
  box(24,48,4,1,metal[6]);box(28,49,8,1,metal[7])
  dot(32,47,white);dot(35,45,metal[7]);dot(25,45,metal[7])
  glow(31,41,9,.42,metal[6])
  // Plumed tails under fluted hindwings.
  for(const d of [-1,1]){
    const x=d===1?32:31
    const rel=p=>p.map((v,i)=>i%2?v:x+d*v)
    const poly=(c,...p)=>fill(c,...rel(p))
    const line=(c,w,...p)=>path(c,w,...rel(p))
    const px=(u,y,c)=>dot(x+d*u,y,c)
    poly(velvet[0],1,24,13,21,22,25,21,33,17,37,14,37,10,41,12,45,16,47,20,46,17,50,12,49,6,45,6,37,3,37)
    poly(velvet[3],2,25,13,23,21,26,20,33,16,36,12,36,9,41,11,46,16,48,18,47,16,49,11,48,7,44,7,36,4,36)
    poly(velvet[5],4,25,17,26,19,31,16,34,10,36,7,39)
    line(velvet[6],1,6,32,7,40,9,44,12,47,16,48)
    line(velvet[7],1,19,29,19,32,16,34,11,35,8,40,9,43)
    line(pollen[5],1,17,30,17,32,14,34,12,34)
    poly(velvet[1],4,29,11,27,15,28,12,33,6,36)
    line(pollen[6],2,6,33,9,30,12,30)
    line(pollen[8],1,6,33,9,31,11,30)
    px(8,32,pollen[9]);px(13,31,velvet[8])
    for(let i=0;i<4;i++){
      px(7+i,39+i*2,pollen[i+5])
      px(12+i,35-i,velvet[7])
    }
    line(velvet[2],1,7,35,11,33,16,32,19,28)
    line(velvet[6],1,8,36,12,33,17,31)
    line(velvet[8],1,7,36,7,39,9,44,12,47)
    line(velvet[4],1,12,32,10,34,9,37)
    line(pollen[4],1,7,38,6,40,7,44,11,47,16,49)
    px(6,41,pollen[7]);px(10,46,pollen[7]);px(16,47,pollen[7])
    for(const [u,y] of [[7,34],[12,32],[15,32],[18,30],[16,35],[14,36],[9,38]]){
      px(u,y,velvet[7]);px(u-1,y-1,velvet[5])
    }
    // Large, bright forewings with pink scales on the leading edge.
    poly(velvet[0],0,19,7,15,15,12,26,8,30,8,31,14,27,23,23,24,21,27,17,27,14,30,9,29,6,31,1,27)
    poly(velvet[3],1,20,7,16,17,12,28,9,30,11,29,16,26,22,23,23,20,26,16,26,13,29,8,28,6,30,2,26)
    poly(velvet[5],2,19,9,16,20,12,27,11,27,16,24,21,19,23,12,26,7,26,4,25)
    poly(velvet[6],1,20,8,16,19,12,26,11,19,16,10,22,6,26,3,25)
    poly(velvet[4],2,25,9,21,16,18,24,15,22,19,12,24,9,27)
    line(pollen[5],2,3,19,11,15,20,12,27,10)
    line(pollen[7],1,3,18,9,15,18,12,26,9,29,9)
    line(velvet[8],1,5,20,8,17,17,14,24,11)
    line(velvet[6],1,29,13,28,16,25,21,22,22,20,24,15,25,11,27,7,27)
    line(velvet[2],1,4,24,10,20,17,18,26,14)
    line(velvet[2],1,6,28,12,25,21,22,26,17,28,12)
    line(velvet[7],1,25,13,22,17,21,21,19,23)
    line(velvet[8],1,6,25,9,22,13,21)
    for(const [u,y] of [[6,18],[8,26],[11,27],[15,25],[19,24],[22,22],[25,20],[27,16],[28,12]]){
      px(u,y,pollen[7]);px(u+1,y-1,velvet[7])
    }
    // Eyespots with a luminous crescent and a black pupil.
    const sx=x+d*15
    oval(sx,19,6,5,velvet[1]);oval(sx,19,5,4,pollen[6])
    oval(sx,19,4,4,pollen[8]);oval(sx,19,4,3,pollen[9])
    oval(sx,20,3,2,velvet[2]);oval(sx,19,2,2,velvet[1])
    line(velvet[5],1,13,20,15,20,17,18)
    px(16,18,white);px(17,18,pollen[9]);px(15,17,pollen[7])
    px(16,21,velvet[5]);px(13,19,velvet[4])
    glow(sx,18,8,.2,pollen[8])
    // Swirls of orange and violet scales.
    line(velvet[2],1,5,24,8,20,9,17)
    line(velvet[8],1,4,20,7,18,9,16)
    line(pollen[6],1,20,13,26,11,28,11)
    line(velvet[7],1,23,12,22,15,21,17,23,20)
    line(velvet[4],1,20,21,22,21,23,17,26,12)
    line(velvet[5],1,19,23,21,23,25,18)
    line(velvet[7],1,26,15,24,18,23,21)
    line(velvet[8],1,6,28,9,26,14,26,18,24)
    line(velvet[3],1,7,28,15,27,22,23)
    line(pollen[4],1,10,25,13,24,18,24)
    for(const [u,y] of [[5,21],[7,24],[10,17],[12,14],[15,23],[19,15],[21,23],[23,14],[26,19],[28,13]]){
      px(u,y,pollen[8]);px(u+1,y,velvet[8])
      px(u,y+1,pollen[5])
    }
    line(pollen[6],1,11,20,13,22,17,22,19,20)
    line(pollen[9],1,12,17,14,16,17,16,19,18)
    line(pollen[8],1,13,21,17,21,19,19)
    px(13,20,velvet[3]);px(14,21,velvet[6])
    px(17,21,velvet[4]);px(18,20,velvet[5])
    px(15,19,velvet[2]);px(16,19,pollen[9]);px(16,18,white)
    px(14,18,velvet[3]);px(13,18,velvet[1]);px(15,20,velvet[4])
    px(11,18,pollen[8]);px(18,16,pollen[6]);px(11,20,pollen[8])
    // Copper feelers and the furry ruff.
    line(velvet[0],3,1,17,3,11,6,8,11,7)
    line(pollen[5],1,1,17,3,11,6,8,11,7)
    line(pollen[8],1,1,16,4,10,7,8)
    oval(x+11*d,7,1,1,pollen[8]);px(11,6,white)
    px(4,8,pollen[6]);px(7,6,pollen[6])
    line(pollen[6],1,3,15,5,11,8,9,11,9)
    line(pollen[4],1,4,11,5,7,8,6)
    px(7,7,pollen[8]);px(5,8,pollen[9]);px(3,10,pollen[7])
    line(velvet[1],2,2,25,5,28,4,32)
    line(pollen[5],1,2,25,5,28,4,31)
  }
  // Fur, jointed abdomen and the two warm eyes of the tiny creature.
  stamp(25,12,`.....##.##
....#87#67#
..##86F7F68#
..#86FFWFF68#
.#86FWWWWF68#
.#765FFF6576#
..#33252234#
..#1F1001F1#
.#35w1001w53#
..#12166121#
.45lrlPPlrl54
#4567lPPl7654#
..#567FF765#
...#446644#
...#lFFFFl#
....#2112#
....#lPP7#
....#2112#
....#lPP7#
....#2112#
.....#ll#
.....#12#
.....#76#
......##`,{...paint,...keys(velvet)})
  glow(31,16,8,.46,pollen[7])
  box(29,14,5,2,pollen[7]);dot(30,14,white);dot(31,15,metal[8])
  dot(32,13,pollen[6]);dot(28,16,pollen[7]);dot(34,16,pollen[7])
  path(velvet[2],1,28,17,31,19,35,17)
  box(28,19,3,3,ink);box(33,19,3,3,ink)
  dot(29,20,metal[8]);dot(34,20,metal[8])
  dot(31,20,pollen[5]);dot(32,20,pollen[5])
  path(pollen[5],1,28,23,31,25,34,23)
  stroke(29,26,34,26,velvet[4])
  box(29,28,1,3,pollen[5]);dot(33,28,pollen[7])
  dot(31,31,pollen[8]);dot(32,33,pollen[8])
  box(28,35,7,1,stars[0]);box(30,36,3,1,stars[1])
  dot(32,37,metal[6]);dot(32,38,metal[7])
  dot(31,40,metal[8]);dot(32,42,metal[7])
  glow(16,18,9,.17,pollen[7]);glow(47,18,9,.17,pollen[7])
  for(const [x,y] of [[5,5],[15,6],[24,3],[29,9],[53,3],[59,6],[60,29],[11,42],[7,46],[3,39],[44,44],[49,39],[56,48]]){
    dot(x,y,metal[8]);dot(x+1,y+1,pollen[5]);dot(x-1,y-1,opal[4])
  }
  // Two golden rings catch the light of the real lens below.
  for(const x of [16,47]){
    stamp(x-5,14,`...11211
..27455532
.3588888571
2589aa99832
258a9kl9852
259akuvv952
2589kqvv852
.1588qq8761
..24688743
...123321`,{...keys(pollen),a:white,k:velvet[0],l:velvet[1],u:velvet[2],v:velvet[4],q:velvet[6]})
    dot(x+1,18,velvet[1]);dot(x-1,20,velvet[2]);dot(x-2,17,white)
    dot(x+2,19,white);dot(x+1,20,velvet[7])
    dot(x-3,18,pollen[9]);dot(x+3,20,pollen[8]);dot(x-4,19,pollen[6])
    dot(x,21,pollen[8]);dot(x+1,21,pollen[9])
    glow(x,19,8,.21,pollen[7])
  }
  path(velvet[6],1,27,18,28,16,30,14)
  path(velvet[6],1,36,18,35,16,33,14)
  box(30,14,4,2,pollen[8]);box(31,15,2,2,pollen[9])
  dot(31,14,white);dot(30,16,pollen[7]);dot(33,16,pollen[7])
  path(pollen[6],1,27,22,31,24,35,22)
  dot(31,23,pollen[9]);dot(32,23,pollen[9])
  dot(22,44,pollen[7]);dot(41,44,pollen[7])
  stroke(26,44,29,45,pollen[7]);stroke(36,44,33,45,pollen[7])
  dot(31,42,pollen[9]);dot(32,41,white);dot(33,39,metal[6])
  gleam(30,39,pollen[9])
}

// Card IDs follow the order used by the Three Tides collection.
const artists=[rowan,lio,edda,mara,pip,angler,crab,hound,wisp,heron,siren,nacre,pups,beacon,ferry,moth]
const cards=Array(artists.length)
function miniature(id){
  const canvas=document.createElement('canvas')
  canvas.width=W;canvas.height=H
  const g=canvas.getContext('2d')
  const image=g.createImageData(W,H)
  buf=new Uint32Array(image.data.buffer)
  artists[id]()
  buf=null
  g.putImageData(image,0,0)
  return canvas
}

// Cover a box starting at x,y. The center 52 × 52 is composed for
// square cards, so faces retain their proportions on compact screens.
export function drawMiniature(ctx,id,x,y,width=64,height=52){
  if(!Number.isInteger(id)||id<0||id>=artists.length||!(width>0&&height>0))return
  const card=cards[id]||=miniature(id)
  const w=min(W,H*width/height),h=min(H,W*height/width)
  ctx.save()
  ctx.imageSmoothingEnabled=false
  ctx.drawImage(card,(W-w)*.5,(H-h)*.5,w,h,x,y,width,height)
  ctx.restore()
}
