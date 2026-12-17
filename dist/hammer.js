// The link forge of the West Narrows.
// All dimensions are in field pixels, relative to the foot of the press.
const {PI,cos,sin,abs,ceil,max,min,round:r,floor,sqrt}=Math
const tau=2*PI,W=144,H=134,X=72,Y=108,O=Y*W+X
const sat=x=>min(1,max(0,x))
const ease=x=>x*x*(3-2*x)
const inks=s=>s.split(' ').map(h=>{
  const n=parseInt(h,16)
  return (0xff000000|(n&255)<<16|n&65280|n>>16)>>>0
})
const stone=inks('111123 1a192c 282639 3c3749 564956 78616a 91797a b39988 d8baa1 fee3b4')
const iron=inks('0e1020 17192c 222941 34455b 485f71 627d8a 84a2aa b1cccb e2eddd fffbe8')
const brass=inks('231524 44212b 67312b 93472c b8612e d98234 f2a94d ffd479 fff3b1 fffff0')
const patina=inks('13172b 122337 173446 194958 216069 2e8080 53a194 87c3a7 b4dabe e4ffe1')
const fire=inks('2c1021 5b1823 982220 cd3115 f9510e ff7e13 ffae15 ffd639 fff885 ffffe0')
const soot=inks('1c1a30 28243a 383147 483e50 675461 996962 ca8271 eb9a74 f6b581 ffd992')
const ink=iron[0],white=brass[9]
const pal=(a,k)=>Object.fromEntries(a.map((c,i)=>[k[i],c]))
const paint={
  '#':ink,...pal(iron,'0123456789'),...pal(brass,'aurglpPFxw'),
  ...pal(stone,'kzvbmnisdf'),...pal(patina,'ABCEGHJKLN'),...pal(fire,'otqyehMDVU')
}
let data
function px(x,y,c){data[O+r(x)+r(y)*W]=c}
function rect(x,y,w,h,c){
  let start=O+r(x)+r(y)*W
  for(let i=0;i<h;i++,start+=W)data.fill(c,start,start+w)
}
function line(x,y,u,v,c,w=1){
  const n=max(1,ceil(abs(u-x)),ceil(abs(v-y))),h=w>>1
  for(let i=0;i<=n;i++){
    const a=x+(u-x)*i/n,b=y+(v-y)*i/n
    if(w===1)px(a,b,c)
    else rect(a-h,b-h,w,w,c)
  }
}
function path(c,w,...p){
  for(let j=2;j<p.length;j+=2)line(p[j-2],p[j-1],p[j],p[j+1],c,w)
}
function fill(c,...p){
  let low=Infinity,high=-Infinity
  for(let i=1;i<p.length;i+=2){
    low=min(low,p[i]);high=max(high,p[i])
  }
  const cuts=[]
  for(let y=ceil(low);y<high;y++){
    cuts.length=0
    for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
      const a=p[i+1],b=p[j+1]
      if((a<=y)===(b<=y))continue
      const x=r(p[i]+(p[j]-p[i])*(y-a)/(b-a))
      let k=cuts.length
      while(k>0&&cuts[k-1]>x){cuts[k]=cuts[k-1];k--}
      cuts[k]=x
    }
    for(let k=0;k<cuts.length;k+=2)rect(cuts[k],y,cuts[k+1]-cuts[k]+1,1,c)
  }
}
function oval(x,y,a,b,c){
  for(let j=-b;j<=b;j++){
    const d=r(sqrt(1-(j/(b+.2))**2)*a)
    rect(x-d,y+j,2*d+1,1,c)
  }
}
function glint(x,y,c){
  rect(x-1,y,3,1,c);rect(x,y-1,1,3,c);px(x,y,white)
}
function stamp(x,y,s,p=paint,d=1){
  let i=0,j=0
  for(const k of s){
    if(k==='\n'){i=0;j++;continue}
    if(p[k])px(x+i*d,y+j,p[k])
    i++
  }
}
function grit(x,y){
  let n=(x*3719+y*93859)^((x*y+11)*48397)
  n=Math.imul(n^(n>>>5),0x2c1b3c6d)
  return (n^(n>>>12))&255
}
const fade=(c,k)=>((c&0xffffff)|r(255*sat(k))<<24)>>>0
function heat(x,y,w,h,power){
  for(let j=-h;j<h;j++){
    const b=1-j*j/(h*h),start=O+x+(y+j)*W
    for(let i=-w;i<w;i++){
      const a=b-i*i/(w*w)
      if(a<=0)continue
      const k=power*a*a,pos=start+i,c=data[pos]
      if(!c){data[pos]=fade(fire[4],k*.55);continue}
      const red=min(255,(c&255)+r(k*162))
      const green=min(255,((c>>8)&255)+r(k*74))
      const blue=min(255,((c>>16)&255)+r(k*18))
      data[pos]=(c&0xff000000)|red|green<<8|blue<<16
    }
  }
}

// The lower two courses are rough ashlar on a ring of old slag.
function foundation(){
  fill(0x68211125,-57,-4,-33,-19,29,-17,54,-10,59,0,48,10,12,19,-18,21,-46,15,-58,6)
  fill(0x9222142a,-54,-7,-26,-15,48,-13,56,1,43,10,9,17,-18,18,-45,10)
  fill(ink,-54,-13,-35,-23,35,-23,52,-12,52,4,43,9,7,16,-17,15,-43,10,-54,3)
  fill(stone[2],-53,-9,50,-10,51,3,42,8,5,14,-20,13,-44,8,-53,2)
  fill(stone[4],-53,-13,-35,-21,37,-22,51,-12,51,-3,42,2,5,10,-21,8,-44,2,-53,-3)
  for(let j=0;j<2;j++){
    const n=j?7:6
    for(let i=0;i<n;i++){
      const x=j?i*7+1:-1-i*8,k=j?1:-1
      const y=(j?10:9)-r(i*(j?1.3:1.4)),v=y-r(i>3?2:1)
      const x1=x+k*(j?6:7)
      const c=j?iron:stone,b=grit(i,j)%2+2
      fill(ink,x,y-1,x1,y-2,x1,v+4,x,y+6)
      fill(c[b],x,y,x1,v,x1,v+3,x,y+5)
      line(x,y,x1,v,c[b+1]);line(x,y+4,x1,v+3,c[2])
      line(x,y,x1,v,c[b+2])
      px(x+k*2,y, c[b+3]);px(x1-k,v+2,c[b-1])
    }
  }
  path(stone[1],2,-53,-3,-48,1,-42,3)
  path(stone[4],1,-53,-4,-44,1,-38,2)
  for(let i=0;i<3;i++){
    const y=i*2-3,x=i*3-53
    line(x,y,x,y+5,stone[1]);line(x+1,y+1,x+1,y+4,stone[3])
  }
  fill(stone[2],-44,-2,-16,-15,42,-11,47,-2,30,4,2,9,-30,4)
  for(let i=0;i<390;i++){
    const x=grit(i,8)%94-47,y=grit(1,i)%13-r(abs(x)*.18)-5
    const c=x<0?stone:iron
    px(x,y,c[grit(i,2)%5+1])
    if(i%4===0)px(x+1,y,c[3])
  }
  // A pair of well-worn steps.
  for(let j=0;j<2;j++){
    const x=-34+j*2,y=6+j*5
    fill(ink,x,y,x+18,y+2,x+18,y+8,x+13,y+9,x-3,y+6,x-3,y+3)
    fill(stone[3],x,y+1,x+17,y+3,x+17,y+7,x+13,y+8,x-2,y+6,x-2,y+3)
    fill(stone[j?4:5],x,y,x+17,y+2,x+13,y+6,x-2,y+4)
    line(x-2,y+4,x+13,y+6,stone[j?5:6]);line(x+13,y+6,x+17,y+3,stone[2])
    line(x+4,y+1,x+2,y+4,stone[3]);line(x+2,y+4,x+2,y+6,stone[2])
    rect(x+8,y+5,2,1,stone[6]);px(x+4,y+3,stone[6]);px(x+6,y+4,stone[3])
  }
  line(-32,13,-20,14,stone[5]);px(-29,13,stone[6]);px(-23,14,stone[6])
  line(-35,7,-18,9,stone[4]);line(-34,7,-32,7,stone[6])
  px(-26,8,stone[5]);px(-31,12,stone[4])
  path(stone[4],1,-35,16,-27,17,-24,17)
  px(-25,17,stone[5]);px(-20,18,stone[6])
  line(33,5,39,4,iron[4]);line(35,5,38,4,iron[5])
  px(40,4,iron[7]);px(32,6,iron[6]);px(43,2,stone[4])
  // The quoins sit just above flood level and are crusted with salt.
  path(stone[4],1,-48,5,-40,9,-37,9)
  path(stone[5],1,-45,5,-42,7,-40,7)
  line(-50,1,-46,3,stone[4])
  px(-43,5,stone[6]);px(-46,4,stone[6]);px(-41,10,stone[5])
  line(46,5,50,3,stone[4]);line(47,4,49,3,stone[6])
  px(44,8,iron[4]);px(46,7,stone[3])
  line(29,8,34,7,stone[3]);px(32,8,stone[5]);px(29,9,stone[4])
  line(2,14,9,13,iron[4]);px(8,14,iron[5]);px(11,12,iron[5])
  px(-15,14,stone[5]);px(-13,15,stone[4]);px(-11,14,stone[4])
  // Spalled stone chips along the front rim.
  for(const [x,y,l] of [[-49,9,3],[-43,12,2],[-40,10,4],[-52,7,1],[-13,17,2],[42,10,2],[49,6,4],[53,8,1],[38,12,1],[-2,18,1]]){
    oval(x,y,l,l>2?2:1,ink);rect(x-l+1,y-1,l,1,stone[5])
    line(x-l+1,y,x,y+1,stone[3]);px(x+1,y,stone[4])
  }
}

// Curved metal bands and fluted cylinders share the same light direction.
function hoop(x,y,w,h,c=brass,shine=0){
  for(let i=-w;i<=w;i++){
    const q=i/w,b=y+r(2*(1-q*q))
    const a=q<-.9?3:q<-.69?5:q<-.38?7:q<-.16?6:q<.32?5:q<.64?4:q<.94?3:2
    const m=a+shine
    rect(x+i,b-1,1,h+2,ink);rect(x+i,b,1,h,c[m-1])
    px(x+i,b,c[min(m+1,9)]);px(x+i,b+h-1,c[max(m-2,1)])
    if(h>2&&i%5===0){px(x+i,b+1,c[max(m-2,0)]);px(x+i,b,c[min(m+2,9)])}
  }
}
function chimney(){
  const x=-31
  fill(ink,x-13,-46,x-8,-76,x+8,-76,x+13,-46)
  for(let j=0;j<7;j++){
    const y=-75+j*4,w=7+floor(j*.7)
    for(let i=-w;i<=w;i++){
      const q=i/w,b=y+r(2*(1-q*q)),m=(i+10+j*3)%6
      if(m===0)continue
      const v=q<-.85?3:q<-.35?5:q<.25?4:q<.6?3:2
      const k=grit(floor((i+10+j*3)/6),j)%3===0?v-1:v
      rect(x+i,b,1,3,stone[k])
      if(m<4)px(x+i,b,stone[k+1])
      if(grit(i,j)%7===0)px(x+i,b+2,stone[k-1])
    }
  }
  // The narrow vents let the coal glow through.
  for(const i of [-5,-1,3,6]){
    const y=i>4?-68:-67
    rect(x+i-1,y-1,3,7,ink)
    rect(x+i,y,1,5,fire[2]);rect(x+i,y+2,1,3,fire[i<4?5:4])
    px(x+i,y+4,fire[7])
  }
  hoop(x,-62,10,2,brass);hoop(x,-55,12,3,iron,-1)
  for(const [i,j] of [[-7,-60],[-3,-59],[4,-58],[8,-60]]){
    line(x+i,j,x+i+1,j+2,stone[1]);px(x+i-1,j+1,stone[6])
  }
  hoop(x,-72,10,2,iron)
  for(const i of [-8,8]){rect(x+i,-69,1,10,brass[2]);rect(x+i,-68,1,5,brass[i<0?5:3])}
  hoop(x,-76,10,4,iron,-1)
  hoop(x,-79,11,4,brass)
  oval(x,-80,12,5,ink);oval(x,-80,11,4,stone[4])
  oval(x-1,-81,10,3,stone[6]);oval(x,-81,8,2,ink)
  oval(x,-80,6,1,fire[2]);line(x-4,-80,x+3,-80,fire[5])
  rect(x-8,-83,3,1,stone[8]);px(x+8,-81,stone[7])
  for(const [i,j] of [[-9,-81],[-6,-79],[1,-78],[8,-80]]){
    line(x+i,j,x+i-1,j+1,stone[2]);px(x+i+1,j+1,stone[6])
  }
  line(x-9,-79,x-6,-78,stone[8]);line(x-4,-77,x-2,-77,stone[7])
  line(x-10,-77,x-6,-75,brass[6]);line(x-5,-75,x+3,-75,brass[5])
  line(x-6,-75,x-3,-75,brass[8]);line(x+4,-75,x+8,-76,brass[3])
  px(x-8,-76,brass[4]);px(x+5,-75,brass[6])
  line(x-5,-73,x-2,-73,iron[3]);line(x+3,-74,x+6,-74,iron[2])
  px(x+7,-73,brass[4])

}
function furnace(){
  chimney()
  fill(ink,-53,-36,-43,-46,-13,-47,-6,-38,-6,-3,-19,4,-43,2,-53,-5)
  fill(stone[2],-52,-34,-41,-42,-10,-40,-8,-3,-19,3,-43,1,-52,-6)
  fill(stone[3],-51,-35,-42,-40,-41,1,-51,-5)
  for(let j=0;j<7;j++){
    const y=-36+j*5
    for(let i=0;i<5;i++){
      const x=-43+i*8,a=grit(i,j)%2
      rect(x,y,7,4,stone[3+a]);line(x,y,x+5,y,stone[4+a])
      px(x+6,y+3,stone[2]);px(x+2,y+1,stone[4+a])
    }
    line(-51,y-3,-45,y,stone[5]);line(-51,y,-45,y+3,stone[2])
    line(-51,y+1,-45,y+4,stone[1])
    line(-50+j%2*3,y-2+j%2,-50+j%2*3,y+1+j%2,stone[2])
  }
  // Broad copper plates, verdigris collecting under their seams.
  fill(ink,-54,-36,-49,-46,-40,-55,-21,-56,-11,-50,-4,-38,-6,-34,-42,-31)
  fill(patina[3],-53,-37,-48,-46,-39,-54,-22,-55,-11,-49,-5,-38,-7,-36,-41,-32)
  fill(patina[5],-52,-38,-48,-46,-40,-54,-23,-54,-38,-47,-43,-34)
  fill(patina[4],-43,-34,-38,-47,-23,-54,-21,-50,-31,-45,-33,-34)
  fill(patina[2],-21,-49,-13,-49,-6,-38,-17,-35)
  // Standing seams and old streaks of verdigris.
  fill(patina[4],-37,-47,-29,-48,-31,-36,-43,-34)
  fill(patina[3],-29,-48,-23,-49,-20,-36,-31,-35)
  fill(patina[5],-36,-48,-31,-49,-35,-42,-43,-36)
  for(let j=0;j<2;j++){
    const x=-40-j*4,y=-52+j*4
    line(x,y,x+5,y+2,patina[7-j]);line(x,y+1,x+6,y+4,patina[2])
  }
  for(const [a,b] of [[-33,-37],[-27,-27],[-21,-16]]){
    const y=b<-30?-35:-37
    line(a,-49,b,y,patina[2],2)
    line(a,-49,b,y,patina[5])
    line(a,-48,b,-41,patina[4])
    px(b-1,y,patina[1]);px(b,y-1,patina[7])
  }
  path(patina[6],1,-37,-46,-40,-42,-42,-37)
  path(patina[5],1,-35,-46,-37,-41,-38,-39)
  line(-32,-45,-33,-43,patina[7])
  line(-25,-46,-25,-44,patina[5])
  line(-19,-41,-18,-39,patina[5])
  line(-43,-39,-39,-40,patina[2])
  px(-44,-41,patina[7]);px(-41,-36,patina[6]);px(-31,-39,patina[5])
  px(-35,-37,patina[3]);px(-26,-45,patina[4]);px(-18,-42,patina[4])
  path(ink,4,-52,-38,-42,-33,-9,-36)
  path(brass[3],2,-52,-38,-42,-33,-9,-36)
  path(brass[6],1,-52,-39,-42,-34,-9,-37)
  path(brass[8],1,-49,-38,-42,-34,-35,-35)
  path(ink,4,-43,-52,-35,-49,-19,-51)
  path(brass[4],2,-43,-52,-35,-49,-19,-51)
  path(brass[7],1,-43,-53,-35,-50,-19,-52)
  path(ink,4,-38,-50,-42,-45,-46,-36)
  path(brass[5],2,-38,-50,-42,-45,-46,-36)
  path(brass[8],1,-39,-51,-43,-46,-47,-37)
  line(-50,-42,-48,-46,patina[6])
  line(-48,-44,-47,-46,patina[4]);line(-45,-49,-43,-51,patina[6])
  line(-44,-39,-43,-42,brass[7]);px(-42,-46,white)
  px(-45,-36,brass[2]);px(-43,-34,white);px(-48,-38,brass[4])
  door()
  // The stone is chipped along the hot inner arch.
  px(-40,-27,stone[6]);px(-41,-28,stone[4]);px(-37,-32,stone[7])
  px(-34,-31,brass[4]);px(-33,-32,brass[3])
  px(-19,-31,brass[4]);px(-14,-29,stone[5])
  px(-41,-14,stone[5]);px(-45,-20,stone[4])
  line(-48,-12,-45,-11,stone[4]);line(-48,-10,-45,-9,stone[2])
  tongs()
}
function door(){
  // Slag-blackened voussoirs of the firebox.
  const x=-26,y=-20
  oval(x,y,18,18,ink)
  rect(x-18,y,37,17,ink)
  for(let i=0;i<11;i++){
    const a=PI*i/11,b=PI*(i+.94)/11
    const u=(p,s)=>x-r(cos(p)*s),v=(p,s)=>y-r(sin(p)*s)
    const m=i<2?3:i<6?5:i<8?4:3
    fill(stone[m-1],u(a,17),v(a,17),u(b,17),v(b,17),u(b,11),v(b,11),u(a,11),v(a,11))
    line(u(a,17),v(a,17),u(b,17),v(b,17),stone[m])
    line(u(a,16),v(a,16),u(a,14),v(a,14),stone[m+1])
    line(u(a,13),v(a,13),u(b,13),v(b,13),brass[3])
  }
  for(const k of [-1,1]){
    for(let i=0;i<3;i++){
      const a=x+(k<0?-17:12),b=y+i*5+1
      rect(a,b,6,4,stone[3]);rect(a,b,5,1,stone[5])
      rect(a+(k===-1?4:0),b,2,4,brass[2])
      px(a+2,b+1,stone[4])
    }
    const a=x+k*16
    rect(a-3,y+10,7,7,ink)
    rect(a-2,y+11,5,5,iron[2]);rect(a-2,y+11,5,1,iron[4])
    px(a-1,y+12,iron[5]);px(a,y+14,brass[3])
  }
  oval(x,y,12,12,fire[1]);rect(x-12,y,25,13,fire[1])
  oval(x,y,11,11,fire[2]);rect(x-11,y,23,12,fire[2])
  // A cast brass anchor on the keystone, polished by handling.
  stamp(-32,-44,`....#####
..##xPFFp##
.#pgaaaargP#
#xraaPFPaarg#
#PaaaP#Paaag#
#paaaPFPaaar#
#raaaaFaaaar#
#raPFPxPFPag#
#gPaaaFaaaPg#
.#PPaaFaaPP#
..#PpaFapP#
...#PPFPP#
....#rpr#
.....###`)
  fill(ink,-43,-9,-9,-9,-11,-3,-17,1,-40,0)
  fill(stone[3],-42,-8,-10,-8,-12,-4,-18,0,-40,-1)
  fill(stone[5],-42,-8,-11,-8,-15,-5,-40,-4)
  path(stone[6],1,-38,-4,-22,-4,-16,-5)
  for(let i=0;i<3;i++)line(-36+7*i,-4,-35+7*i,-1,stone[1])
  line(-42,-3,-39,-2,stone[5])
  px(-39,-6,stone[7]);px(-22,-5,stone[8]);px(-17,-3,stone[6])
  line(-42,-29,-39,-33,stone[6]);px(-44,-24,stone[5]);px(-42,-21,brass[5])
  px(-13,-27,stone[4]);px(-10,-24,stone[6]);px(-10,-21,stone[5])
}
function flames(f){
  const t=tau*f
  // Broad tongues rise against the back of the kiln. Short, hot flames
  // at the front burst between the coal and the teeth of the grate.
  for(let j=0;j<20;j++)for(let i=-10;i<=10;i++){
    const a=(j-10)/10
    if(j>10&&i*i+108*a*a>100)continue
    const z=i+sin(j*.6+t*4+i*.17)*(1+j*.04)+.8*sin(j*.9-t*5)
    const p=abs(z)*.8+sin(z*.8+1.8*sin(t*3)+j*.08)*2.8
    const h=15+2*sin(1.8*z-t*5+j*.25)+2*cos(t*4+i*.6)
    const m=h-p-j
    const b=grit(i,floor(t*5)+j)%3
    const n=m<-5?2:m<-2?3:m<0?4:m<2?5:m<4?6:m<7?7:m<9?8:9
    px(-26+i,-10-j,fire[j<2?min(9,n+b):n])
  }
  for(let i=0;i<9;i++){
    const p=(f*(2+i%3)+grit(i,29)/256)%1
    const x=-35+(grit(i,8)%19)+sin(t*3+i)
    const y=-14-p*12
    if((x+26)**2+(y+20)**2<95)px(x,y,fire[p<.42?9:7])
  }
  for(let i=0;i<25;i++){
    const x=-38+i,b=grit(i,13)%4,d=grit(i,28)%5
    const h=floor((f*8+d)%4)
    rect(x,-9-b,1,b+1,fire[1+d%3]);px(x,-9-b,fire[3+h])
  }
  path(ink,2,-38,-9,-34,-8,-17,-8,-14,-9)
  for(let i=0;i<6;i++){
    const x=-36+i*4,b=-16+i%3,d=i<3?1:-1
    line(x,b,x,-9,ink,2);line(x,b,x,-10,fire[1])
    px(x,b,fire[6]);px(x-1,b+1,brass[4]);px(x+d,-9,brass[3])
  }
  line(-36,-8,-16,-8,fire[4])
  line(-35,-7,-17,-7,fire[2])
  for(let i=0;i<8;i++){
    const x=-36+i*3,y=-7+grit(i,0)%3
    px(x,y,fire[3+(i+floor(f*16))%4]);px(x+1,y,fire[3])
  }
  // Fallen cinders burn between the stones.
  for(const [x,y] of [[-39,2],[-33,5],[-34,3],[-23,1],[-19,3],[-16,4],[-17,7]]){
    const n=sin(t*4+grit(x,y))
    px(x,y,fire[3+r(n)])
    if(n>.3)px(x,y-1,fire[4])
  }
  heat(-26,-17,23,22,.44+.06*sin(t*3)+.05*sin(t*7))
  heat(-26,-9,16,11,.52+.06*cos(t*5))
  heat(-26,4,17,13,.41+.04*cos(t*3))
  heat(-31,-63,15,10,.22+.04*cos(t*4))
}

function tongs(){
  // Left by the door for the smith on the next watch.
  path(ink,3,-54,2,-50,-17,-52,-21,-51,-24)
  path(ink,3,-49,3,-51,-17,-48,-21,-48,-25)
  path(iron[4],1,-54,2,-50,-17,-52,-21,-51,-24)
  path(iron[5],1,-49,3,-51,-17,-48,-21,-48,-25)
  line(-53,-5,-51,-14,iron[6]);line(-50,-6,-50,-11,iron[3])
  line(-52,-20,-52,-23,iron[7]);line(-48,-22,-48,-24,brass[6])
  rect(-52,-18,4,4,ink);rect(-51,-17,2,2,brass[4])
  px(-51,-17,brass[8]);px(-49,-17,brass[3])
  line(-54,2,-53,-3,brass[3],2);line(-49,3,-49,-3,brass[3],2)
  px(-54,-3,brass[7]);px(-49,-3,brass[6]);px(-55,1,brass[5]);px(-50,2,brass[5])
}

// A bent steam line with a hot side, a rolled seam and a black edge.
function pipe(...pts){
  path(ink,7,...pts)
  path(brass[3],5,...pts)
  path(brass[5],3,...pts.map(v=>v-1))
  path(brass[7],1,...pts.map(v=>v-2))
}
function collar(x,y,horizontal=false){
  if(horizontal){
    rect(x-2,y-4,5,9,ink);rect(x-1,y-3,3,7,brass[3])
    rect(x-1,y-3,3,3,brass[5]);rect(x-1,y-2,3,1,brass[8])
    line(x+1,y-1,x+1,y+3,brass[2]);px(x,y+2,brass[6])
  }else{
    rect(x-4,y-2,9,5,ink);rect(x-3,y-1,7,3,brass[3])
    rect(x-3,y-1,3,3,brass[5]);rect(x-2,y-1,1,3,brass[8])
    line(x-1,y+1,x+3,y+1,brass[2]);px(x+2,y,brass[6])
  }
}
function frameBody(){
  // The return pipe hugs the back of the frame.
  pipe(21,-60,32,-60,36,-64,36,-68)
  collar(36,-68)
  oval(36,-70,5,2,ink);oval(36,-70,4,1,brass[5])
  line(34,-70,38,-70,iron[1]);px(32,-70,brass[8])
  pipe(-16,-42,-16,-58,-11,-63,13,-63)
  collar(-16,-56);collar(-7,-63,true);collar(4,-63,true)
  path(brass[8],1,-18,-60,-13,-65,-10,-65);line(-9,-65,2,-65,brass[7])
  line(-15,-62,-12,-65,brass[8])
  line(-16,-59,-12,-63,brass[4]);px(-11,-63,brass[4])
  line(-11,-61,-10,-61,brass[2]);px(-8,-62,brass[7]);px(-8,-65,white)
  line(-4,-64,0,-64,brass[6])
  line(-3,-61,2,-61,brass[2]);px(-4,-61,brass[4]);px(0,-63,brass[4])
  px(1,-64,brass[7]);px(2,-66,brass[7]);px(3,-61,brass[5])
  px(29,-62,brass[7]);line(31,-59,33,-61,brass[4]);line(32,-58,36,-62,brass[2])
  line(33,-62,35,-64,brass[6]);line(34,-63,35,-65,brass[8]);px(37,-63,brass[4])
  pipe(-10,-42,-10,-49,-5,-54,13,-54)
  pipe(32,-43,46,-43,49,-40,49,-20,43,-14)
  collar(49,-33);collar(49,-23)
  line(44,-45,48,-41,brass[7]);line(44,-42,46,-40,brass[4])
  line(47,-40,47,-37,brass[8]);px(50,-39,brass[5])
  line(49,-37,49,-36,brass[4]);line(50,-34,52,-34,brass[3])
  px(51,-26,brass[4]);px(49,-24,brass[8]);px(49,-20,brass[4])
  // Cast-iron press frame. At the back, hot firebrick shows through the
  // vents between the guide rails.
  fill(ink,-8,-4,-8,-48,-2,-54,32,-54,41,-45,41,-29,48,-14,48,0,39,6,-7,9)
  fill(stone[1],-6,-5,-6,-41,2,-50,31,-50,39,-44,39,-8,35,0,-5,4)
  fill(fire[0],0,-6,0,-32,6,-41,26,-42,34,-34,34,-7)
  for(let i=0;i<8;i++){
    const x=1+i*4
    rect(x,-35,3,27,fire[0])
    rect(x,-25,3,15,brass[1])
    rect(x,-16,3,6,fire[1])
    line(x+2,-33,x+2,-10,ink)
  }
  for(const x of [-5,37]){
    const d=x<0?1:-1
    rect(x-5,-46,11,41,ink)
    rect(x-4,-44,9,37,iron[3]);rect(x-3,-44,6,37,iron[2])
    rect(x-4,-43,1,33,iron[5]);rect(x,-40,2,29,iron[1])
    rect(x-1,-39,1,24,iron[4])
    const u=x+4*d
    rect(u-2,-46,5,39,ink)
    rect(u-1,-45,3,36,iron[3])
    rect(u-1,-43,1,30,iron[5])
    rect(u,-19,1,9,brass[4]);rect(u-1,-13,1,4,fire[4])
    for(const y of [-43,-18]){
      rect(x-5,y-3,11,6,ink)
      rect(x-4,y-2,9,4,iron[3])
      rect(x-4,y-2,9,1,iron[5])
      rect(x-3,y-2,2,1,iron[7]);px(x+1,y-1,brass[7])
      line(x-2,y+1,x+4,y+1,iron[2])
    }
    fill(ink,x-4,-20,x+4,-20,x+10,-7,x+10,-2,x-6,-2)
    fill(iron[2],x-3,-19,x+3,-19,x+9,-7,x+9,-3,x-5,-3)
    fill(iron[3],x,-19,x+2,-19,x+7,-8,x+4,-8)
    line(x+2,-18,x+6,-10,iron[5]);line(x-2,-17,x-4,-8,iron[4])
    rect(x-6,-8,16,6,ink);rect(x-5,-7,14,4,iron[2])
    line(x-5,-7,x+8,-7,iron[4]);line(x-3,-6,x+5,-6,iron[3])
    rect(x,-7,3,1,iron[6]);px(x+6,-5,brass[6])
    line(x-4,-3,x+2,-3,iron[1])
    rect(x-6,-2,16,4,ink);rect(x-5,-1,14,2,stone[3])
    line(x-5,-1,x+5,-1,stone[5])
  }
  // Deep curved shoulders. A bead of brass follows the arch.
  fill(ink,-8,-40,-6,-53,29,-55,41,-48,41,-36,33,-35,28,-42,4,-42,-2,-36)
  fill(iron[3],-7,-42,-4,-52,29,-54,40,-47,40,-37,34,-37,29,-44,4,-44,-2,-38)
  fill(iron[2],-6,-43,-3,-49,27,-52,38,-46,38,-39,34,-40,29,-45,4,-45)
  path(iron[5],1,-6,-51,28,-54,39,-47)
  path(brass[3],2,24,-46,30,-46,36,-40)
  path(brass[6],1,25,-47,30,-47,36,-41)
  path(iron[4],1,26,-44,29,-44,34,-38)
  for(let i=0;i<2;i++){
    const x=32+i*4,y=-48+2*i
    oval(x,y,2,2,ink);oval(x,y,1,1,iron[4]);px(x,y-1,iron[7])
  }
  line(37,-33,37,-25,iron[4]);line(37,-22,42,-20,iron[5])
  line(39,-22,42,-21,iron[3]);line(39,-20,41,-19,iron[2])
  // A side valve and the keeper's red handwheel.
  line(38,-38,44,-33,ink,4);line(38,-38,44,-33,brass[3],2)
  line(38,-39,44,-34,brass[5])
  // Worn guide bevels and recessed bolt heads.
  for(const d of [-1,1]){
    const x=16+d*19
    line(x,-34,x,-23,iron[3])
    line(x-d,-33,x-d,-28,iron[6])
    line(x-d,-27,x-d,-20,iron[4]);px(x-d,-26,brass[6])
    rect(x-1,-20,3,3,ink);px(x,-19,brass[5]);px(x,-20,brass[7])
    line(x,-17,x,-15,iron[5]);px(x+d,-17,iron[7])
  }
  path(iron[4],1,43,-15,45,-10,43,-9)
  line(40,-8,44,-8,iron[4]);line(41,-7,43,-7,iron[6])
  px(40,-5,iron[4]);px(44,-5,brass[7])
  engine()
}
function valve(x,y,turn){
  oval(x,y,8,8,ink);oval(x,y,7,7,fire[2]);oval(x,y-1,7,6,fire[3])
  oval(x,y,5,5,ink)
  for(let i=0;i<5;i++){
    const a=i*tau/5+.37+turn
    const u=cos(a)*5,v=sin(a)*5
    line(x,y,x+u,y+v,brass[2],2);line(x,y,x+u,y+v,brass[6])
    px(x+u,y+v,brass[6]);px(x+u*1.22,y+v*1.22,brass[4])
  }
  line(x-5,y-5,x-2,y-7,brass[6]);line(x-1,y-7,x+1,y-7,fire[5])
  line(x-7,y-2,x-7,y+1,brass[6]);px(x-6,y-3,brass[7])
  line(x+5,y+4,x+3,y+6,fire[2])
  oval(x,y,2,2,brass[2]);oval(x,y,1,1,brass[5])
  px(x-1,y-1,brass[8]);px(x+1,y+1,brass[1])
}
// The hinged exhaust flap has a weighted arm. The hinge remains fixed.
function lever(a){
  const d=cos(a),v=sin(a),x=41,y=-72
  const u=x-10*d,w=y-10*v
  const p=x+6*d,q=y+6*v
  line(u,w,p,q,ink,4);line(u,w,p,q,iron[5],2)
  line(u,w-1,p,q-1,iron[7])
  line(u,w,x-3*d,y-3*v,brass[4],2)
  line(u,w-1,x-4*d,y-4*v-1,brass[7])
  oval(p,q,3,3,ink);oval(p,q,2,2,iron[3])
  line(p-1,q-1,p+1,q-1,iron[5]);px(p-1,q-2,iron[7])
  line(x,y,x+3*d,y+3*v,brass[4]);px(x+3*d,y+3*v,brass[6])
  oval(x,y,2,2,ink);oval(x,y,1,1,brass[5]);px(x-1,y-1,brass[8])
}
function engine(){
  const x=16
  // The dome is riveted copper while the sleeve below is cast brass.
  rect(x-11,-70,23,20,ink)
  oval(x,-68,11,9,ink);oval(x,-68,10,8,patina[2])
  oval(x-2,-69,8,7,patina[3]);oval(x-4,-70,5,5,patina[4])
  oval(x-5,-71,4,3,patina[5]);line(x-7,-72,x-4,-74,patina[7])
  for(let i=-1;i<=1;i++){
    const k=x+i*6
    line(k,-67,x+i*3,-75,patina[1],2)
    line(k,-67,x+i*3,-75,brass[i<0?6:i===0?5:3])
    px(k-1,-68,brass[i<0?8:5])
  }
  hoop(x,-78,5,3,brass)
  oval(x,-78,5,2,ink);oval(x,-78,4,1,brass[6])
  line(x-2,-78,x+2,-78,brass[3]);px(x-3,-79,brass[8])
  // Reflected light on the ribs points toward the firebox.
  for(let i=-10;i<=10;i++){
    const n=(i+13)%4
    const v=i<-8?4:i<-4?6:i<2?5:i<6?4:3
    rect(x+i,-64,1,15,brass[n===0?max(1,v-3):n===1?v+1:n===2?v:v-1])
    rect(x+i,-54,1,4,brass[n===0?v-2:v-1])
  }
  hoop(x,-68,12,4,brass)
  hoop(x,-65,12,3,iron,-1)
  hoop(x,-55,12,3,iron,-1)
  hoop(x,-53,13,4,brass)
  hoop(x,-50,11,3,iron,-1)
  line(8,-71,10,-73,patina[7]);px(14,-71,patina[6]);px(12,-70,patina[4])
  line(17,-73,17,-70,patina[4]);px(21,-71,patina[5])
  px(15,-74,brass[7]);px(18,-74,patina[4]);px(11,-70,brass[7])
  px(12,-66,brass[8]);px(21,-66,brass[5]);px(22,-65,brass[7])
  path(iron[3],1,13,-63,18,-63,20,-64)
  line(12,-60,12,-56,brass[5])
  line(14,-58,16,-60,brass[6]);line(20,-58,21,-59,brass[5])
  px(8,-58,brass[7]);px(9,-57,brass[5]);px(22,-55,brass[3])
  px(11,-55,iron[3]);px(20,-54,iron[5]);px(13,-54,iron[6])
  px(12,-51,brass[8]);px(22,-51,brass[6]);px(8,-51,white)
}

function table(){
  // Broad foot and narrow waist of the stake anvil. The horn points
  // clear of the press so the smith can draw out the next blank.
  fill(ink,1,-8,32,-9,30,8,23,11,2,10,-1,7)
  fill(stone[3],1,-3,31,-6,29,7,21,10,3,9,0,7)
  fill(iron[2],7,-2,26,-4,25,3,30,5,23,8,1,7,1,5)
  fill(iron[3],7,-2,23,-3,21,3,24,5,2,6,7,3)
  path(iron[5],1,13,0,11,4,7,5)
  path(ink,1,2,7,22,8,29,6)
  line(1,6,22,7,iron[5]);line(4,6,11,6,iron[7])
  line(23,7,28,5,iron[4])
  fill(ink,-3,-10,32,-11,43,-10,40,-6,30,-2,21,0,10,2,0,-1)
  fill(iron[3],-2,-9,30,-10,41,-9,39,-6,30,-3,22,-1,9,1,1,-2)
  fill(iron[2],4,-6,27,-6,21,-3,19,0,11,1,8,-2,2,-3)
  fill(iron[4],26,-8,41,-9,37,-6,29,-4)
  line(28,-4,37,-7,iron[5]);line(30,-6,33,-7,iron[6])
  fill(iron[5],-2,-10,25,-11,31,-10,42,-10,40,-9,30,-7,-1,-6)
  line(-1,-6,29,-7,iron[8]);line(30,-8,40,-9,iron[7])
  rect(1,-7,24,1,iron[7]);line(28,-8,29,-10,iron[2])
  px(34,-9,white);px(38,-9,iron[8]);px(28,-7,iron[4])
  for(const [x,y] of [[10,1],[17,1],[24,-2]]){
    line(x,y,x+1,y-1,iron[1]);px(x,y-1,iron[4])
  }
  line(12,-1,15,-1,iron[3]);px(20,0,iron[5]);px(22,1,iron[4])
  line(23,2,27,4,iron[4]);line(21,3,24,4,iron[5])
  line(10,5,17,5,iron[4]);px(12,4,iron[6]);px(18,5,iron[6])
  line(31,-2,36,-4,iron[4]);px(34,-4,iron[6]);px(36,-5,iron[5])
  line(2,-3,6,-2,iron[5]);line(4,-3,6,-3,iron[6])
  line(25,-9,27,-9,iron[6]);line(26,-9,27,-9,iron[8])
  // The draped chain twists as it drops down the side of the anvil.
  // Alternate links are seen edge on. The last three rest on the sill.
  stamp(10,6,`....#######..
..##5668875#.
.#774##22345#
#85##....#34#
#64#...##345#
#54####3444#.
.#3444443##..
..#######....`)
  stamp(-6,7,`....#######..
...#8655666#.
..#85#####35#
..#63#....24#
..#54######4#
...#5333333#.
....#######..`)
  stamp(4,8,`......######.
...###556775#
..#678433334#
.#8543222###.
.#4332###....
..####.......`)
  stamp(-10,-4,`...###..
..#LPo#.
.#F5#35#
.#63#24#
.#54.34#
.#43.24#
.#52.34#
.#64#34#
..#532#.
...###..`)
  stamp(-9,2,`..###....
.#675#...
.#633#...
.#6435#..
..#753#..
..#8645#.
...#643#.
....#64#.
.....##..`)
  stamp(-9,-12,`....#####...
..##PFFFlg#.
.#Plg##agrg#
#Pp#....#lg#
#l3#...#ggg#
#54#####lr#.
.#rpgggrr#..
..#######...`)
  stamp(-8,-9,`..##...
.#Pg#..
#Pgr#..
#pg3#..
#63#...
#53#...
.##....`)
  px(-7,-5,brass[4]);px(-7,-4,iron[6]);px(-7,-3,iron[5]);px(-6,-4,brass[2])
  px(-4,8,iron[6]);px(-4,9,iron[5]);px(-3,10,iron[4]);px(4,10,iron[7])
}
// Leave the centre of the eye dark between the bright welding seams.
function link(f,s){
  const y=-15+s
  stamp(7,y,`....qqqqqqqqqq...
..ehMMMMMMDDDDMe.
.hDVVVVVUVVUUUVMe
.MDeqqoooottoohVD
qVhtoootttttttqMD
qVhttttttttttthDM
.hVhqoooooooqeVMh
..hVMMMMMMMMMVMe.
...eMDDDDMMMDhe..
....eyeehhheey...`)
  stamp(-2,-13,`......aaaaaaa.
..aaarpFDDMDh.
.aPpPpMDhhheea
.glgggeeyqqqaa
.aaaaaaaaaaa..`)
  line(4,-12,8,-12,fire[8]);line(3,-11,8,-11,fire[5])
  heat(16,-10,22,16,.3+.04*sin(f*tau*3)+s*.2)
  heat(16,-10,13,8,.2+s*.4)
}

function gauge(charge){
  const x=-5,y=-47
  oval(x,y,8,8,ink);oval(x,y,7,7,brass[2])
  oval(x,y-1,7,7,brass[5]);oval(x,y-1,6,6,brass[7])
  oval(x,y,6,6,ink);oval(x,y,5,5,stone[6]);oval(x,y-1,5,4,brass[8])
  line(x-2,y-4,x+2,y-4,brass[7])
  line(x-5,y+1,x-3,y+3,stone[6])
  line(x+3,y+3,x+5,y+1,brass[4])
  for(let i=0;i<7;i++){
    const a=PI+i*PI/6
    px(x+4*cos(a),y+4*sin(a),i<5?brass[3]:fire[3])
  }
  line(x+3,y-3,x+4,y-1,fire[3])
  const a=PI*(1.08+.84*charge)
  line(x,y,x+4*cos(a),y+4*sin(a),fire[3])
  line(x,y,x+3*cos(a),y+3*sin(a),brass[1])
  oval(x,y,1,1,iron[1]);px(x,y,brass[5])
  line(x-2,y+3,x+2,y+3,brass[3])
  px(x-6,y-3,brass[8]);px(x-5,y+4,brass[7]);px(x-1,y+6,brass[5])
  px(x+1,y+6,brass[6]);px(x+6,y+2,brass[7])
  px(x-4,y-6,white);px(x-6,y-4,brass[8]);px(x+5,y+4,brass[6])
}
function ram(b){
  const top=b-14,h=max(1,b+36)
  rect(9,-45,15,h,ink)
  for(let i=0;i<13;i++){
    const m=[3,5,7,8,6,6,5,5,4,3,2,4,2][i]
    rect(10+i,-45,1,h,iron[m])
    rect(10+i,-45,1,min(h,2),iron[max(1,m-2)])
    if(h>6&&i<8)px(10+i,-39-floor(i/3),iron[min(8,m+1)])
  }
  if(top>=-43){
    rect(8,top-2,17,3,ink)
    rect(9,top-1,15,1,brass[3])
    rect(9,top-1,8,1,brass[5]);line(11,top-1,13,top-1,brass[7])
  }
  stamp(1,top,`....#######################....
...#87776665555556666554433#...
..#8754544434444444543333332#..
.#8754#####################32#.
#7453#glPPglggrgrgglgPlgggr#32#
#634#pgroooooooooooooooorrog#2#
#534#lr#Prg#########grP#rrro#2#
#533#grrglg#########glgrroro#2#
#4332#rrgllp#######pllgroor#32#
#32232#glPPPpl###lpPPPlrroo#32#
.#4332#####################32#.
..#6555555444444444455555332#..
..#3222222223333333332222222#..
...#rrgggglllllplllllggggrr#...
....#######################....`)
  // Central brass wedge points at the scarf to be welded.
  stamp(12,top+3,`...#P#...
..#PFP#..
.#PFwxp#.
#PpFFFlr#
.#gFFPp#.
..#pPl#..
...#r#...`)
  for(const x of [7,25]){
    px(x,b-7,brass[1]);px(x,b-8,brass[7])
    px(x,b-11,iron[6]);px(x-1,b-11,iron[4]);px(x+1,b-11,iron[2])
  }
  px(3,b-10,iron[7]);px(28,b-11,iron[5]);px(5,b-4,iron[4])
  px(9,b-3,iron[7]);px(10,b-3,iron[6]);px(26,b-4,iron[4])
  line(7,b-1,25,b-1,brass[4]);line(12,b-1,21,b-1,fire[5])
}

const vapor=inks('344158 455975 597591 748fa4 8caebf a2cad6 b9dce6 d2eef2 e2f4ed fdfdf4')
function puff(x,y,w,h,c,alpha){
  const a=r(255*sat(alpha))
  if(!a||w<0||h<0)return
  x=r(x);y=r(y)
  for(let j=-h;j<=h;j++){
    const d=r(sqrt(1-(j/(h+.2))**2)*w),start=O+x+(y+j)*W
    for(let i=-d;i<=d;i++){
      const k=start+i,b=data[k],m=(b>>>24)*(255-a)/255
      const sum=m+a,u=a/sum
      const R=(b&255)+r(((c&255)-(b&255))*u)
      const G=((b>>8)&255)+r((((c>>8)&255)-((b>>8)&255))*u)
      const B=((b>>16)&255)+r((((c>>16)&255)-((b>>16)&255))*u)
      data[k]=R|(G<<8)|(B<<16)|(r(sum)<<24)
    }
  }
}
function exhaust(f){
  // The smoke billows to port. Each packet has a warm underside until
  // it rolls out of the furnace light and turns the colour of the sky.
  for(let j=5;j>=0;j--){
    const h=(f*6%1+j)/6,i=(j+6-floor(f*6))%6,d=i%2?-1:1
    const x=-31-r(22*h*h+2*sin(h*8+i)),y=-81-r(19*h)
    const w=2+r(3*h)+i%2,a=sat(1.18-1.18*h)*sat(12*h)
    puff(x,y,w+1,w,soot[1],a*.87)
    puff(x-3*d,y-2,w,w,soot[2],a)
    puff(x-3*d,y-3,w-1,w-1,vapor[3],a*.48)
    puff(x+d*2,y-1,w,w,soot[2],a*.9)
    puff(x+d*2-1,y-2,w-1,w-1,soot[4],a*.77)
    puff(x-d,y+1,w,w-1,soot[2],a*.9)
    puff(x-d,y+2,w-1,w-2,soot[5],a*sat(1-2*h))
    if(h>.3)puff(x+d*(w+3),y-1,2,1,vapor[1],a*.45)
  }
  for(let i=0;i<11;i++){
    const h=(f*(2+i%2)+grit(i,38)/256)%1
    const x=-34+grit(i,21)%9-16*h*h+2*sin(i*4+h*8),y=-81-21*h
    px(x,y,fade(fire[i%2?5:7],sat(1.75-1.9*h)))
    if(i%3===0&&h<.73)px(x,y+1,fire[3])
  }
  heat(-32,-81,13,9,.47+.08*sin(tau*5*f))
}
function release(a){
  // The weighted relief valve opens. A jet of white steam breaks up
  // into smaller curls before it can drift over the stack.
  const k=sat(a*25)*sat(2.5-a*6)
  if(k>0){
    for(let y=0;y<14;y++){
      const d=r(1+y/6+.65*sin(y*1.5-a*48))
      const x=36+r(y*y*.014+.54*sin(y*.76-a*33))
      puff(x,-71-y,d,0,vapor[5],k*(1-y/15))
      puff(x-1,-71-y,max(0,d-1),0,vapor[9],k*(1-y/13))
    }
  }
  for(let i=0;i<6;i++){
    const u=(a-i*.06)/.63
    if(u<=0||u>=1)continue
    const b=sat(u*10)*sat(1.27-1.27*u)
    const x=36+r((i%2?1:-1)*u*6+16*u*u)
    const y=-74-r(25*u+2*sin(u*PI))
    const w=1+r((i<3?4:3)*sin(u*2.8)),d=i%2?-1:1
    puff(x+d,y,w+1,w,vapor[4],b*.55)
    puff(x-d*w,y-1,w,w,vapor[6],b*.57)
    puff(x-d*w-1,y-2,w-1,w-1,vapor[8],b*.61)
    puff(x+d*w,y-3,w-1,w-1,vapor[5],b*.74)
    puff(x+d*w-1,y-4,w-2,w-2,vapor[8],b*.55)
    puff(x,y-1,w,w,vapor[7],b*.71)
    puff(x-1,y-2,w-1,w-1,vapor[9],b*.86)
    if(i%3===0)puff(x+d*(2*w+3),y-4,2,1,vapor[7],b*.65)
  }
}

// The two sides of the weld throw fans of scale. The cooler chips arc
// down and skip once on the stone instead of hovering in place.
function sparks(a){
  for(let i=0;i<38;i++){
    const s=i%2===0?1:-1
    const speed=grit(i,24)/256
    const b=i<9?a:a-.015-(grit(i,47)%6)*.016
    const life=.28+(grit(i,83)/256)*.37
    if(b<0||b>life+.14)continue
    if(b>life){
      const d=(b-life)/.14
      const x=16+s*(21+r(speed*24)+r(d*5))
      if(i%3!==0)px(x,7-r(11*d*(1-d)),fire[d<.38?6:4])
      continue
    }
    const q=b/life
    const distance=15+speed*24
    const height=4+(grit(i,35)/256)*26
    const fly=t=>18*t-4*height*t*(1-t)
    const x=16+s*(6+r(distance*q)),y=-11+r(fly(q))
    const color=q<.2?9:q<.43?8:q<.62?7:q<.8?6:q<.92?5:4
    const tail=max(0,q-.075*(1-q))
    const u=16+s*(6+r(tail*distance)),v=-11+r(fly(tail))
    line(u,v,x,y,fire[max(3,color-3)])
    px(x,y,fire[color])
    if(i%5===0&&q>.08&&q<.4)px(x-s,y,fire[7])
    if(i%9===1&&q>.28&&q<.4)glint(x,y,fire[6])
  }
  if(a<.1){
    const b=a/.1
    for(const s of [-1,1]){
      for(let i=0;i<8;i++){
        const d=12+grit(i,s*5)%16,h=grit(i,9)%20-5
        const x=16+s*(6+r(b*d)),y=-11-r(b*h)
        line(x,y,16+s*(7+d),-11-h,fire[i%3+4])
        if(b<.65)line(x,y,x+r(s*(1-b)*d*.7),y-r((1-b)*h*.7),fire[8])
      }
    }
    if(a<.05){
      const w=1+r(2*(1-a/.05))
      line(0,-11,32,-11,fire[9],w)
      glint(5,-11,white);glint(24,-11,white)
    }
  }
}
function strike(f,phase){
  let lift=8,charge=.12+.05*sin(f*tau*3),compression=0
  const a=phase-1
  if(phase>=0&&phase<1){
    const raised=ease(sat(phase/.81))
    const down=sat((phase-.86)/.14)
    charge+=.83*raised
    lift=r(8+11*raised-19*down*down)
  }else if(phase>=1){
    charge+=.83*(1-ease(sat(a/.47)))
    lift=r(8*ease(sat((a-.3)/.6))+4.2*abs(sin(a*31))*Math.exp(-a*9))
    compression=a<.03?1:0
  }
  const turn=phase<0?0:a<0?ease(sat(phase/.84)):1-ease(sat(a/.48))
  valve(42,-29,turn*2.42)
  const opening=a<0?0:sat(a*22)*sat((.53-a)*6)
  lever(1.26*opening)
  gauge(charge)
  link(f,compression)
  ram(-14-lift+compression)
  if(phase>=0&&a<.42){
    const c=phase<1?sat((phase-.25)*1.5):1-a/.42
    heat(16,-14-lift,17,11,c*.54)
    heat(16,-13,16,10,.24*c)
  }
  if(a>=0){
    if(a<.4){
      const v=1-a/.4
      heat(16,-12,36,29,1.15*v*v)
      heat(16,-11,26,13,1.34*v*v*v)
    }
    if(a<.9)sparks(a)
    if(a<.98)release(a)
  }
}

// The fixed masonry is painted once. At 15 fps the kiln, embers and
// stack update together. Keep this layer during the 60 fps stroke.
let masonry,ambient,image,pixels,last=-1
const sheets=[]
function compose(tick,frame){
  if(!masonry){
    data=masonry=new Uint32Array(W*H)
    foundation()
    frameBody()
    furnace()
    table()
    ambient=new Uint32Array(W*H)
    image=new ImageData(W,H)
    pixels=new Uint32Array(image.data.buffer)
  }
  const f=tick/36
  if(last!==tick){
    data=ambient
    data.set(masonry)
    exhaust(f)
    flames(f)
    last=tick
  }
  data=pixels
  data.set(ambient)
  strike(f,frame?frame/60:-1)
  return image
}
// Six idle strips and a single live frame. Composite each entire pose
// before drawing it so a keeper behind the forge shows through evenly.
export function drawHammer(g,x,y,t=0,{phase=-1}={}){
  if(g.globalAlpha===0)return
  const tick=Number.isFinite(t)?((floor(t*15)%36)+36)%36:0
  const frame=phase>0&&phase<2?floor(phase*60):0
  const row=frame?6:floor(tick/6),col=frame?0:tick%6
  let strip=sheets[row]
  if(!strip){
    const sheet=document.createElement('canvas')
    sheet.width=W*(frame?1:6);sheet.height=H
    strip=sheets[row]={sheet,ctx:sheet.getContext('2d'),keys:[]}
  }
  const key=frame*36+tick
  if(strip.keys[col]!==key){
    strip.ctx.putImageData(compose(tick,frame),W*col,0)
    strip.keys[col]=key
  }
  g.drawImage(strip.sheet,W*col,0,W,H,r(x)-X,r(y)-Y,W,H)
}
