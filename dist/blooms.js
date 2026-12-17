// Pearl Cay • raised beds and a tide-driven lift pump.
// Each strip holds eight poses. Empty frames are painted only when seen.
const {PI,cos,sin,abs,ceil,max,min,round:r,floor,sqrt}=Math
const tau=2*PI
// One shared soil layer and a separate sheet of each crop keep all
// garden poses, including the pump, below 5 MiB of RGBA pixels.
const beds={w:50,h:34,base:18,strips:[]}
const plants={w:52,h:40,base:36,strips:[]}
const wheels={w:60,h:74,base:60,strips:[]}
let data,W,O
function sprite(g,x,y,atlas,index,draw){
  const {w,h,base,strips}=atlas
  const row=index>>3,col=index&7
  let strip=strips[row]
  if(!strip){
    const sheet=document.createElement('canvas')
    sheet.width=w*8;sheet.height=h
    const ctx=sheet.getContext('2d')
    strip=strips[row]={sheet,ctx,used:0}
  }
  if(!(strip.used&1<<col)){
    const image=strip.ctx.createImageData(w,h)
    W=w;O=w*base+(w>>1)
    data=new Uint32Array(image.data.buffer)
    draw()
    data=null
    strip.ctx.putImageData(image,col*w,0)
    strip.used|=1<<col
  }
  g.drawImage(strip.sheet,col*w,0,w,h,r(x)-(w>>1),r(y)-base,w,h)
}
const inks=s=>s.split(' ').map(h=>{
  const n=parseInt(h,16)
  return (0xff000000|(n&255)<<16|n&65280|n>>16)>>>0
})
const timber=inks('1f1120 3a1c25 572429 75332a 94422a b65a31 d77c42 e89854 f3bb74 ffdfa2')
const bronze=inks('2e1826 512326 743326 9c4a28 c66929 e48b31 f6ac3e ffd25a ffed97 fffff1')
const rock=inks('15172b 282337 453448 674956 875c5f a37568 c89574 e4b883 ffd891 fffac1')
const brass=inks('221725 392328 58352e 824d32 ac6835 cc893c ecad4c fbd675 fff0a3 ffffe7')
const sea=inks('11172b 102a40 163f5a 125c72 0b8190 169fa8 3ac5be 75e5d1 abf8d9 effff6')
const sky=inks('0e1027 1c2344 234164 2d5b80 3d83aa 40abd0 5cd8e5 8cf3f2 c4fff5 f3ffff')
const cord=inks('24152c 50172e 79162d a11f33 c83132 e94935 fe6d36 ff9541 ffbd63 fff2a3')
const mint=inks('0a1c26 0b3537 0a4f45 0b6651 108157 189e63 37bf7a 69df96 a5fcb4 edffd6')
const jade=inks('0a1626 0e2f39 10474f 0f615c 0c806c 17a380 2ac597 58e8ad 9effc4 edffdb')
const kelp=inks('121d26 1a392c 2d5533 477037 6a903e 8caf43 b5ce4b e3ec66 ffff96 ffffdf')
const frost=inks('16112e 201c49 293471 254e94 2472c0 279be2 4ec5fa 80e6fe b7f6ff f8ffff')
const iris=inks('1b142f 331846 55266b 6f3694 964abb b465d5 cd8af1 e2adff f7d6ff fffaff')
const flame=inks('2f1126 5c1223 891d25 b4311e df4614 f96911 ff9816 ffc52a fff15b ffffd7')
const ink=rock[0],white=bronze[9]
const shade=0x66211231
const pal=(a,k='0123456789')=>Object.fromEntries(a.map((c,i)=>[k[i],c]))
const paint={
  '#':ink,w:white,...pal(timber),...pal(brass,'aourglpPFW'),
  ...pal(rock,'knbvmisdxz'),...pal(sea,'ABCDEfGHJK')
}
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

// Raised by one plank, with a low cut stone at each corner. The little
// basin at the front holds a visible sample of the last watering.
const drySoil=inks('1b101d 311821 432028 562528 692e28 843c2b 9d4c31 b66540 d78557 fba978')
const wetSoil=inks('120f20 1d1327 25192c 332033 412b38 54353f 69454b 865956 b57560 ce916e')
function planter(wet,f){
  const soil=wet?wetSoil:drySoil
  // Ground contact and timber walls.
  fill(shade,-23,2,-2,-11,24,0,24,4,4,15,-4,14,-22,6)
  fill(ink,-22,-4,0,-16,22,-4,22,1,0,13,-22,1)
  fill(timber[2],-21,-4,0,-15,21,-4,21,1,0,12,-21,1)
  fill(timber[4],-21,-3,-1,7,-1,11,-21,1)
  for(const d of [-1,1]){
    const p=(i,c,w=1)=>line(20*d,-3+i,0,8+i,c,w)
    const poly=(c,...a)=>fill(c,...a.map((v,i)=>i%2?v:d*v))
    poly(timber[1],0,-16,22,-4,18,-1,0,-11)
    line(0,-15,d*20,-4,ink,3)
    poly(timber[5],0,-15,21,-4,18,-2,0,-12)
    line(0,-15,d*20,-4,timber[8])
    line(0,-13,d*18,-4,timber[6])
    line(0,-11,18*d,-2,timber[2])
    p(2,timber[d===1?4:6])
    p(3,timber[d===1?3:4])
    line(6*d,6,10*d,4,timber[2])
    line(12*d,2,15*d,1,timber[d===1?5:7])
  }
  stamp(-2,-17,`.###.
#pPPg#
#lrug#
#ruug#
..#`)
  // Lumps of loam and three small rows.
  fill(soil[0],-19,-3,0,-13,19,-3,0,8)
  fill(soil[3],-18,-3,0,-12,18,-3,0,7)
  for(let y=-11;y<7;y++)for(let x=-18;x<=18;x++){
    if(abs(x)+abs(y+3)*1.85>16.5)continue
    const n=grit(x,y)
    if(n<115)px(x,y,soil[n%6+1])
    if(n>242)px(x,y,soil[n%3+5])
  }
  for(const [x,y] of [[0,-8],[-8,-3],[9,-3],[0,1]]){
    oval(x,y,4,2,soil[2]);oval(x,y,3,1,soil[1])
    path(soil[5],1,x-3,y-1,x,y-2,x+2,y-1)
    path(soil[4],1,x-4,y,x-2,y+1,x+1,y+1)
    px(x+3,y,soil[6]);px(x-2,y-1,soil[7])
    px(x,y,soil[0]);px(x-1,y,soil[0])
  }
  if(wet){
    for(const [x,y] of [[-13,-3],[-8,0],[4,-5],[6,1],[1,4],[12,-3]]){
      rect(x-1,y,3,1,sea[2]);px(x,y,sea[4]);px(x-1,y,sea[5])
      if(sin(f*tau+x+y)>.65)px(x-1,y,sea[8])
    }
  }
  // Brass-bound rim.
  for(const d of [-1,1]){
    const left=d<0
    const p=(y,c,w=1)=>line(d*20,-4+y,0,7+y,c,w)
    p(0,timber[1],3)
    p(0,timber[left?6:5],2)
    p(0,timber[left?8:7])
    p(-1,timber[left?7:6])
    p(1,timber[2])
    for(const [x,y] of [[7,3],[16,-2]]){
      line(d*(x-1),y,d*x,y+4,brass[0],3)
      line(d*(x-1),y,d*x,y+3,brass[left?5:4])
      px(d*x,y-1,brass[8]);px(d*(x-1),y,brass[7])
      px(d*x,y+2,brass[2]);px(d*x,y+3,brass[6])
    }
    stamp(18*d,-6,`.####.
#sxsi#
#ximb#
#vmbn#
#vibn#
#bbn#
.###`,paint,d)
    px(d*20,-5,rock[8]);px(d*18,-4,rock[7])
    line(13*d,1,14*d,1,timber[4])
    px(11*d,3,timber[3]);px(5*d,6,timber[7])
    px(10*d,-8,timber[5]);px(15*d,-5,timber[7]);px(18*d,-4,timber[9])
    px(d*17,-2,timber[8]);px(d*11,2,timber[8]);px(d*4,4,timber[8])
  }
  stamp(-4,4,`..#####
.#pFFPlr#
#l32223g#
#poaaauP#
#lglplPr#
.#urogru#
..#urol#
...####`)
  if(wet){
    // A trickle runs around the irrigation grooves to a brass cup.
    for(const d of [-1,1]){
      path(timber[2],2,12*d,3,8*d,5,4*d,7)
      line(11*d,3,5*d,6,sea[3])
      line(10*d,4,7*d,5,sky[5])
      px(d*5,6,sea[6]);px(d*7,5,sea[4]);px(d*8,5,sea[7])
      if(f>.24&&f<.74)px(d*(f<.51?10:8),f<.51?4:5,sea[8])
    }
    rect(-3,6,7,2,sky[4]);rect(-2,7,5,1,sky[6])
    px(-2,6,sky[7]);px(0,6,sky[5]);px(2,6,sea[8])
    px(r(1.5*cos(tau*f)),7,sky[9])
    px(0,8,sky[5])
    const p=floor(f*8)
    if(p<5)px(0,9,sky[7])
    if(p>=3&&p<7)px(0,9+r((p-2)*.8),sky[8])
    if(p===6||p===7){
      px(-1,12,sea[5]);px(1,12,sea[5])
      if(p===7)px(2,12,sky[7])
    }
  }
}

function wind(phase,lag,n){
  const a=phase*tau+lag
  return r(n*(.64*sin(a)+.27*sin(2*a-.63)+.14*cos(3*a)))
}
// Four pockets. New shoots differ in both the notch of the cotyledons
// and the colour of the split seed coats at their feet.
function shoots(f,id){
  const p=[jade,frost,kelp][id],tip=[kelp,iris,flame][id]
  const q={...pal(p),...pal(tip,'znvrogPFWS'),w:white}
  for(const [x,y,d] of [[0,-8,1],[-8,-3,-1],[9,-3,1],[0,1,-1]]){
    const u=x+wind(f,x*.3,1)
    line(x,y,u,y-3,p[1],2);line(x,y,u,y-3,p[5])
    if(id===0)stamp(u-2*d,y-5,`....097
.86.485
.066481
...4`,q,d)
    if(id===1)stamp(u-2*d,y-6,`.....8
..4.84
.88.9
.0576
...25`,q,d)
    if(id===2)stamp(u-2*d,y-5,`...W...
.5.F.6
.79g57
..275`,q,d)
    px(x-d,y,tip[4]);px(x-d,y-1,tip[7])
    px(x+d,y,tip[5]);px(x+2*d,y-1,tip[7])
    px(x,y-1,p[7]);px(x,y,p[3])
  }
}
function windmint(age,f){
  if(!age)return shoots(f,0)
  const full=age===2
  const leaf0=pal(mint),leaf1=pal(jade)
  function leaf(x,y,d,n,blue=false){
    const p=blue?leaf1:leaf0
    if(n===0)stamp(x,y-4,`...00
..0870
.08540
.3650
.25`,p,d)
    if(n===1)stamp(x,y-5,`....0000
..0878860
.0775552
04766320
0754220
.32`,p,d)
    if(n===2)stamp(x,y-5,`....00000
..04787640
.068658752
.356774630
039554330
.53220`,p,d)
    if(n===3)stamp(x,y-3,`...0000
..077870
.36866540
3757665240
.35433220
...02310`,p,d)
  }
  function stalk(x,y,u,v,k){
    const m=r((x+u)*.5)+wind(f,k,1),h=r((y+v)*.5)
    path(ink,3,x,y,m,h,u,v)
    path(jade[4],2,x,y,m,h,u,v)
    path(kelp[6],1,x,y,m,h,u,v)
    leaf(m,h+1,-1,1,k<0)
    leaf(m,h,1,0,k>=0)
  }
  // The tall stems bend farthest below the weight of the seed heads.
  const a=wind(f,.05,2.7),b=-10+wind(f,.9,2),c=10+wind(f,-.7,2.3)
  const v=full?-24:-14
  stalk(0,-6,a,v,.3)
  leaf(a,v+(full?7:3),-1,0)
  leaf(a,v+(full?7:3),1,1,true)
  if(full){
    leaf(1,-8,-1,2,true)
    leaf(-1,-9,1,1)
  }
  stalk(-8,-3,b,full?-16:-10,-1)
  stalk(9,-3,c,full?-19:-11,1)
  leaf(-7,-4,-1,full?2:1)
  leaf(-9,-3,1,1,true)
  leaf(8,-4,1,full?2:1,true)
  if(full)leaf(10,-4,-1,2)
  leaf(b,full?-14:-9,-1,1,true)
  leaf(c,full?-15:-9,1,1)
  if(full){
    leaf(-1,-3,-1,2)
    leaf(0,-2,1,2,true)
    leaf(1,-8,-1,3,true);leaf(-1,-9,1,2)
    leaf(-6,-5,-1,3)
    leaf(7,-6,1,3)
  }
  const u=wind(f,-.22,1)
  line(0,1,u,-6,jade[1],3)
  line(0,1,u,-6,kelp[6])
  leaf(u,-4,-1,1,true)
  leaf(u,-5,1,0)
  leaf(0,0,1,full?3:1)
  leaf(0,0,-1,full?3:1,true)
  px(0,1,jade[5]);px(-2,0,jade[8]);px(3,-2,mint[8])
  for(const [x,y] of [[-11,-5],[12,-5],[-5,-1],[5,-1]])px(x,y,mint[7])
  if(!full)return
  const q={...pal(bronze),v:mint[1],h:mint[5],p:mint[7],w:white,a:jade[2],b:jade[4],i:jade[8],s:sky[8]}
  function head(x,y,big){
    stamp(x-(big?5:3),y-(big?5:3),big?
`..9..9..w
...ww89w
w.9s898s9.w
.9w97779ww
.887658788
9w876w568w9
.887657788
.w997878ww
a.w9888sw.a
..ahwpwha
....bhb`:
`.w.9.w
..w88
.9788w
8w757w8
.87978
.v9b9v
...p`,q)
    px(x+1,y+1,bronze[6])
    px(x-1,y-1,bronze[7])
    if(big){
      px(x-3,y+5,jade[4]);px(x+3,y+4,jade[5])
      px(x-3,y-4,white);px(x+4,y-2,white)
    }
  }
  head(b,-17,false)
  head(c,-20,false)
  head(a,-25,true)
  const j=wind(f,.31,1.7)
  path(jade[1],2,1,-5,j,-9,j-1,-11)
  path(kelp[6],1,1,-5,j,-9,j-1,-11)
  leaf(j,-6,1,0)
  head(j-1,-11,false)
  // The wind tugs away one loose seed at a time.
  for(let i=0;i<3;i++){
    const t=(f+i*.34)%1
    if(t>.82)continue
    const x=r([0,10,-10][i]+4+12*t+sin(tau*t)),y=r([-27,-22,-20][i]-7*t-sin(tau*t*2))
    if(t<.66){
      px(x-1,y,bronze[8]);px(x+1,y,white);px(x,y+1,bronze[7])
      px(x-1,y+2,bronze[5])
    }else px(x,y,bronze[8])
  }
}

// Ice-blue croziers. The last pinnae give way to pearl buds at the coil.
function frostFern(age,f){
  if(!age)return shoots(f,1)
  const full=age===2
  const q={...pal(frost),...pal(iris,'ABCDGJLUVE'),w:white}
  function curl(x,y,u,v,d,big){
    const a=u-4*d,b=v+6
    path(frost[0],4,x,y,x-d,y-4,a,b,a,v)
    path(frost[3],2,x,y,x-d,y-4,a,b,a,v)
    path(frost[6],1,x,y,x-d,y-4,a,b,a,v)
    path(frost[4],1,x+d,y-1,x,y-4,a+d,b,a+d,v)
    const n=big?5:3
    for(let i=0;i<n;i++){
      const k=i/n,ax=r(x+(a-x)*k),ay=r(y-1+(v-y)*k)
      stamp(ax,ay-3,`....00
..08570
.57644
.6420
.1`,q,d)
      stamp(ax,ay-5,`...0
..780
.573
.64
.3`,q,-d)
    }
    if(big)stamp(u-5*d,v-5,
`....00000
..00788860
.0788447760
.7852110570
074207604840
06306UG04520
07400642640
06410006530
07544476610
.78555310
.764321
.57631`,q,d)
    else stamp(u-4*d,v-4,
`...0000
.0078860
.78633670
075101060
0640GL061
0640D0450
.7734462
.674432
.4352`,q,d)
    if(full){
      px(u,v,iris[7]);px(u+d,v,iris[5])
      if(cos(tau*f+v)>.5)px(u,v,white)
      if(big){
        px(u+d,v-3,frost[6]);px(u-2*d,v-2,frost[6])
        px(u-2*d,v+2,frost[3]);px(u+3*d,v+1,frost[4])
        px(u+4*d,v-1,frost[6]);px(u+3*d,v+2,frost[7])
      }
    }
  }
  // Slender pinnae in a fan. Alternate the upper and lower rows.
  function fan(x,y,d,k,n=5){
    const a=tau*f+k
    const p=[]
    for(let i=0;i<=n;i++){
      const u=x+d*(i*2+r(1.2*i/n*sin(a)))
      const v=y-r(sin(1.9*i/n)*n*1.64+i*.2+1.2*i/n*cos(a))
      p.push(u,v)
    }
    path(frost[0],3,...p)
    path(frost[3],2,...p)
    path(frost[6],1,...p)
    for(let i=n-1;i>=1;i--){
      const u=p[i*2],v=p[i*2+1]
      if(i>1)stamp(u,v-1,`..
.0540
.46440
..53
..2`,q,d)
      stamp(u,v-5,i<n-1?`..00
.0870
.665
.54
.42`:`..0
.870
.533
.645`,q,d)
    }
    stamp(p[2*n],p[2*n+1]-2,`..70
.78650
.64542
.2..3`,q,d)
  }
  if(full){fan(0,-6,-1,1.1,5);fan(3,-4,1,-.7,5)}
  curl(-3,-3,-7+wind(f,.13,2.2),full?-24:-14,-1,full)
  curl(5,-3,10+wind(f,.83,2),full?-19:-12,1,false)
  if(full){
    fan(-4,-3,-1,2.1,6)
    fan(4,-3,1,-.1,5)
    fan(1,-4,1,-.5,4)
  }
  fan(-1,0,-1,-1,full?5:4)
  fan(0,1,1,.3,full?5:4)
  stamp(-5,-6,`....0
.60.76..7
.98488584
..547976
...5643
....564
....143`,q)
  if(!full)return
  // A low, curling frond forming around the central stalk.
  stamp(-5,-10,`.....00.
.00.0660..0
.080065.780
.066435654
..3676742
...04652
....13650
.....430`,q)
  // Violet sori cluster on the undersides of the lower fronds.
  for(const [x,y] of [[-12,-8],[-2,-5],[10,-8],[-3,-16]]){
    stamp(x-3,y-3,`...D
.GJUL
.LVEULC
.DLJVG0
..CDJ`,q)
    if(sin(f*tau*2+x)>.2)px(x,y-1,white)
  }
  for(let i=0;i<6;i++){
    const p=(f+.26*i)%1
    const x=r([-13,-2,7,15,-18,18][i]+1.8*sin(p*tau))
    const y=r([-30,-34,-32,-26,-23,-20][i]+p*11)
    if(p<.23||p>.84)continue
    if(i%2===1&&p<.51)glint(x,y,frost[8])
    else px(x,y,p<.38?iris[7]:frost[9])
  }
}

// Starglass • arching strap leaves and six-petalled fire lilies.
function starglass(age,f){
  if(!age)return shoots(f,2)
  const q={...pal(kelp),...pal(jade,'knbcdefhij'),...pal(flame,'aurglpPFWS'),w:white}
  const full=age===2
  function blade(x,y,d,s=0){
    stamp(x,y-[9,7,5][s],[
`......0
.....080
....087
...0850
..07540
..0643
.0563
.3632
.542
.42`,
`.....000
...076678
..076330
.06530
.563
.f41
.d4
.c2`,
`...kkk
..khfhi
.kfhfec
.fhfdck
.fdcck
.cbk`][s],q,d)
  }
  function lily(x,y,big){
    const petal={...pal(flame),a:ink,d:cord[2],Z:bronze[7],w:white}
    stamp(x-(big?8:5),y-(big?9:5),big?
`........d
.......d9d
.......987
......d9874
.dd...98765d..dd
.d99dd98753dd99d
..d98668776889d
...9987667889d
...d97699967d
..dd8799w9978dd
.9898659w9568899
98Z76666966557889
ddd35467876443ddd
....d5778676d
...d784487375d
..d884.d87d479d
..97d..d86d.d78d
..d.....77....d
........d`:
`....d9d
..d.987.d
.d9d876d9d
.d9877789d
..d79998d
.d767w767d
98867968789
.dd56765dd
..d45754d
..7d.86.7
.....d`,petal)
    if(big){
      px(x-2,y-1,cord[3]);px(x+2,y-1,cord[3]);px(x,y-3,cord[4])
      px(x-2,y-2,cord[6]);px(x+2,y-2,cord[6]);px(x,y-4,cord[6])
      if(cos(tau*f)>.25)glint(x,y,flame[9])
      if(cos(tau*f)<-.72)glint(x+6,y-3,flame[8])
    }
  }
  function stem(x,y,u,v,d){
    const m=r(.51*x+.49*u)+d
    path(ink,3,x,y,m,r((v+y)*.5),u,v)
    path(cord[3],2,x,y,m,r((v+y)*.5),u,v)
    path(bronze[6],1,x,y,m,r((v+y)*.5),u,v)
    blade(m,r((v+y)*.5)+2,-d,1)
    if(age===2)blade(m,r((v+y)*.5)+6,d,0)
  }
  function bud(x,y,d){
    stamp(x-d*2,y-6,`...a
..aFa
..WFP
.FFPp
.6pg4
.3652
..24`,q,d)
  }
  const a=wind(f,.1,2.2),b=(full?-13:-11)+wind(f,.4,1.5),c=(full?13:11)+wind(f,-.35,1.7)
  blade(-2,-7,-1);blade(2,-7,1)
  stem(0,-7,a,full?-21:-12,1)
  stem(-8,-3,b,full?-13:-8,-1)
  stem(9,-3,c,full?-14:-9,1)
  blade(-8,-3,-1,1);blade(9,-3,1,1)
  blade(-1,1,-1);blade(1,1,1)
  blade(-2,-1,-1,1);blade(2,0,1,1)
  blade(-7,-2,-1,2);blade(8,-2,1,2)
  blade(0,2,-1,2);blade(0,2,1,2)
  stamp(-4,-8,`..k....k
..7k..k7
..676k65
.6d77675
..d665d
..k544
...k34
....2`,q)
  path(jade[5],1,-7,-6,-5,-4,-1,-3)
  path(jade[4],1,9,-5,6,-4,4,-1)
  px(-9,-4,jade[7]);px(10,-5,jade[7]);px(2,0,mint[5])
  if(!full){
    bud(a,-13,1);bud(b,-8,-1);bud(c,-9,1)
    return
  }
  blade(-8,-6,-1);blade(8,-6,1)
  blade(-9,-3,-1,1);blade(8,-4,1,1)
  lily(a,-22,true)
  lily(b,-14,false);lily(c,-16,false)
  const e=wind(f,-.35,1)
  path(kelp[6],1,0,-3,2,-4,e,-7)
  bud(e,-6,-1)
  px(e+1,-9,flame[8]);px(e,-10,flame[7])
  // Pollen drifts from the lit corona.
  for(let i=0;i<7;i++){
    const p=(i*.618+f)%1
    const d=i%2?1:-1
    const x=d*(8+i+r(sin(p*tau+i)*1.8+p*2))
    const y=r(-14-(i%3)*4-p*13)
    if(p<.22||p>.88)continue
    px(x,y,flame[p<.67?8:6])
    px(x,y+1,cord[5])
    if(p>.48&&p<.6&&i%2)glint(x,y,flame[8])
  }
}

// Water comes through a low stone race under the paddles. The far post
// carries the rocking beam, driven by the eccentric on the near hub.
function race(f,run){
  fill(shade,-27,-5,-14,-10,21,-13,28,-7,28,1,20,5,-10,13,-23,11,-28,8)
  fill(ink,-27,-7,11,-15,26,-10,26,0,-17,11,-27,6)
  fill(rock[2],-26,-6,11,-14,25,-9,25,0,-17,10,-26,5)
  fill(rock[4],-24,-5,10,-13,24,-8,22,-3,-16,9,-24,5)
  fill(sea[1],-24,-1,22,-12,25,-10,25,-5,-18,7)
  fill(sea[3],-23,0,24,-11,24,-6,-18,6)
  for(let i=0;i<18;i++){
    const n=grit(i,918)%48
    const x=r((n+48-48*(f*2%1))%48)-24,y=grit(i,3)%5-3
    const k=run?x:n-24,h=y-r(.24*k)-2
    if(k<22&&k>-22)line(k,h,k+3,h-1,sea[run?3+i%5:2+i%3])
  }
  for(let i=0;i<7;i++){
    const x=20-i*7,y=-3+r(i*1.55)
    fill(ink,x-2,y,x+4,y-2,x+6,y,x+6,y+4,x+1,y+5,x-5,y+2)
    fill(rock[3],x-2,y,x+3,y-1,x+5,y,x+5,y+3,x+1,y+4,x-4,y+2)
    fill(rock[5],x-2,y,x+4,y-1,x+5,y,x,y+3,x-4,y+1)
    line(x-2,y,x+3,y-1,rock[7]);px(x-1,y+1,rock[6])
    line(x+2,y+2,x+4,y+1,rock[2])
    px(x+1,y+2,rock[4]);px(x+4,y+3,rock[4])
    if(i%3===0)rect(x,y+2,2,1,kelp[3])
  }
  // Iron-bound timbers above and below the channel.
  line(-22,-8,14,-16,ink,6);line(-22,-8,14,-16,timber[3],4)
  line(-22,-10,14,-18,timber[6]);line(-22,-8,14,-16,timber[2])
  path(ink,7,-15,-8,-7,-44,0,-9)
  path(timber[3],5,-15,-8,-7,-44,0,-9)
  path(timber[5],2,-16,-8,-7,-44,-1,-9)
  line(-7,-41,-15,-9,timber[7]);line(-8,-35,-13,-11,timber[2])
  path(timber[1],5,-14,-20,-2,-22,-4,-30,-12,-28)
  path(timber[4],2,-14,-21,-2,-23,-4,-30,-12,-28)
  line(-13,-22,-2,-24,timber[6])
  for(const [x,y] of [[-12,-22],[-4,-30],[-9,-37]]){
    px(x,y,brass[7]);px(x,y+1,brass[3])
  }
  line(-4,-23,6,-27,ink,5)
  line(-5,-24,5,-26,timber[4],3)
  rect(-3,-23,6,16,ink);rect(-2,-22,4,14,timber[3]);rect(-2,-21,1,12,timber[6])
  // Iron bolts and a carved bar on the exposed portion of the frame.
  line(-9,-39,-12,-25,timber[3])
  line(-9,-38,-11,-26,timber[6])
  line(-6,-37,-5,-31,timber[7])
  line(-8,-38,-4,-39,brass[1],3)
  line(-8,-38,-4,-39,brass[5])
  px(-6,-38,brass[7]);px(-8,-39,brass[3]);px(-4,-39,brass[6])
  // A little pennon over the bearing, stirring with the sea breeze.
  rect(-7,-56,2,12,ink);rect(-7,-55,1,10,brass[5]);px(-7,-55,brass[8])
  oval(-7,-56,1,1,brass[3]);px(-7,-57,brass[7])
  for(let i=0;i<14;i++){
    const p=1-i/14
    const y=-54+r((1-p)*sin(.9*i+tau*f*3)*(run?1.5:.5)+(run?0:2)*(1-p))
    const h=2+r(p*3)
    rect(-8-i,y,1,h,cord[2]);rect(-8-i,y,1,h-1,cord[i%7<3?4:5])
    if(i<10)px(-8-i,y,cord[7])
    if(i===2||i===3)rect(-8-i,y,1,h-1,bronze[7])
    if(i===13)px(-8-i,y+2,cord[3])
  }
}
function catchBasin(f,run){
  // Low stone basin beside the spout.
  stamp(-28,-3,`....######.
..##xssimm##
.#xsivvvvvm#
#xsiAnnnnnvi#
#sivnABBBnbi#
#ivvnnnAnnvs#
#vmisivvvmsv#
.#vmbbmssvm#
..#vmnbbbv#
...#vmmvv#
....#####`)
  if(!run)return
  for(let j=0;j<11;j++){
    const p=floor(f*80)
    const x=-24+r((j+8)*(j+8)*.004)
    const flash=(j-p*2+160)%5
    rect(x-1,-10+j,3,1,sky[5+flash%3])
    px(x-1,-10+j,sea[flash<2?9:7])
    px(x,-10+j,sky[flash===4?8:6])
  }
  oval(-22,1,4,2,sea[4]);oval(-22,1,3,1,sea[6])
  px(-25,0,sea[8]);px(-24,1,white);px(-21,1,sea[8])
  for(let i=0;i<5;i++){
    const t=(f*6+.19*i)%1
    const x=-23+(i%2?1:-1)*(1+r(t*(2+i%3)))
    const y=-r(3*t*(1-t)*(3+i%3))
    px(x,y,sea[i%2?9:6]);px(x,y+1,sea[6])
  }
}
function waterColumn(f,run,y){
  // The piston slides through a fixed brass gland.
  rect(-20,y,5,-30-y,ink)
  rect(-19,y,3,-30-y,sky[3]);rect(-19,y,1,-30-y,sky[7])
  rect(-18,y+1,1,2,sky[5])
  stamp(-23,-37,`....#####
...#pFPlr#
...#loogr#
..#PPFPlro#
.#PFppPlgro#
.#lgoooougo#
.#PppPllgrr#
.#lrpuuuoro#
.#gCDEEDCBo#
.#gDfHfECBo#
.#gEHGfEDCo#
.#gEffDCCBo#
.#gDffECCBo#
.#gCDEEDCBo#
.#Ppglgggro#
.#lruoouoro#
.#PpPPllgro#
.#rpggllgro#
.#rgplloruo#
.#rgplloruo#
.#rgpgllruo#
.#rgplgggro#
.#rgplgggro#
.#pPFPlpgro#
.#lgoooougo#
.#pPFFPlgro#
.#rgooorroo#
.#rrggorrro#
#rllPPplggro#
#loogurrorgo#
#rllppplggro#
#rogggrrrooo#
.##########`)
  path(brass[3],1,-21,-32,-20,-34,-18,-34)
  px(-20,-34,brass[6]);px(-19,-35,brass[8]);px(-16,-34,brass[3])
  // Curved discharge pipe, extended clear of the body.
  path(ink,6,-18,-25,-22,-25,-24,-23,-24,-20)
  path(bronze[3],4,-18,-25,-22,-25,-24,-23,-24,-20)
  path(bronze[6],2,-18,-26,-22,-26,-25,-23,-25,-20)
  path(bronze[8],1,-19,-26,-22,-26,-24,-24)
  rect(-27,-21,6,3,ink);rect(-27,-21,6,1,bronze[5])
  rect(-27,-20,6,1,bronze[3]);px(-26,-21,bronze[8])
  px(-18,-26,bronze[4]);px(-19,-26,bronze[6]);px(-20,-25,bronze[8])
  path(bronze[3],1,-17,-23,-19,-25,-19,-27)
  path(bronze[5],1,-20,-24,-19,-23,-17,-23)
  px(-24,-25,white);px(-26,-22,bronze[4]);px(-25,-20,bronze[6])
  px(-23,-21,bronze[7]);px(-18,-24,bronze[7])
  if(run){
    for(let j=0;j<9;j++){
      const x=-24+r(j*j*.005)
      const p=floor(f*80)
      const flash=(j-p*2+160)%5
      rect(x-1,-18+j,3,1,sea[4+flash%3])
      px(x-1,-18+j,sea[flash<2?9:7])
      px(x,-18+j,sky[flash===4?8:6])
      if(flash===0)px(x+2,-19+j,sea[8])
    }
  }
  path(timber[1],3,-19,-10,-19,-6,-13,-7)
  path(brass[6],1,-20,-10,-20,-7,-13,-8)
  px(-18,-8,brass[8]);px(-20,-13,brass[8])
  rect(-21,-32,7,2,sea[1]);rect(-20,-32,5,1,sea[5]);px(-19,-32,sea[8])
  rect(-20,-16,4,3,sea[2]);rect(-19,-16,2,2,run?sea[6]:sea[4])
  px(-19,-16,run?sea[9]:sea[5]);px(-16,-10,brass[3])
}
// Wheel plane. A unit along the race projects to (+.90,−.23).
// Height projects to .83, corresponding to the field's .56 ground scale.
function project(u,v,back=0){
  return [r(7+.9*u)-back,r(-16+.83*v-.23*u)-back]
}
function radial(a,radius,back=0){
  return project(radius*cos(a),radius*sin(a),back)
}
function waterWheel(f,run){
  const turn=f*tau
  function planks(front){
    for(let i=0;i<12;i++){
      const a=turn+i*tau/12
      if((.33*cos(a)+.56*sin(a)<0)!==front)continue
      const m=radial(a,15),n=radial(a,21),o=radial(a,21,5),p=radial(a,15,5)
      path(ink,3,...m,...n,...o,...p,...m)
      const light=front&&sin(a)<.5
      fill(timber[light?5:3],...m,...n,...o,...p)
      line(...m,...p,timber[2])
      line(...p,...o,timber[light?6:4])
      line(...n,...o,timber[light?7:5])
      line(...n,...m,timber[light?5:4])
      const a1=radial(a,20,1),a2=radial(a,20,4)
      line(...a1,...a2,timber[light?3:2])
      px(o[0],o[1],timber[light?9:6])
      // Wet paddles carry a few drops almost halfway up.
      if(run&&cos(a)<-.48&&sin(a)>-.7){
        const b=radial(a,19,3)
        line(...b,...n,sea[6]);px(...n,sea[8])
        px(b[0]-1,b[1]+2,sea[7])
      }
    }
  }
  function face(back){
    const cx=7-back,cy=-16-back
    // Inverse projection for even spoke widths and a continuous iron tyre.
    const c=cos(turn),s=sin(turn)
    function spoke(u,v){
      const a=abs(u*c+v*s),b=abs(v*c-u*s)
      return min(a,b,abs(a-b)*.7071)
    }
    for(let y=-17;y<=17;y++)for(let x=-17;x<=17;x++){
      const u=x/.9,v=(y+.23*u)/.83
      const d=u*u+v*v,a=spoke(u,v)
      if(d>354)continue
      let color
      if(d<142){
        if(a>2.1)continue
        const sun=spoke(u+.54,v+.78)<a
        color=a>1.19?ink:back?timber[2]:timber[sun?8:5]
      }else if(back){
        color=d<172||d>312?ink:timber[d<275?2:3]
      }else{
        const sun=x+y<2
        color=d<174||d>312?ink:
          d<197?brass[sun?7:5]:
          d<222?timber[sun?4:2]:
          d>272?brass[sun?8:6]:timber[sun?6:5]
        if(d>=193&&d<=268&&a<1.65)color=brass[a<1.04?4:1]
      }
      px(cx+x,cy+y,color)
    }
    if(back)return
    for(let i=0;i<8;i++){
      const a=turn+i*PI*.25
      const [bx,by]=radial(a,15)
      px(bx,by,brass[1]);px(bx,by-1,brass[8]);px(bx+1,by,brass[5])
      px(...radial(a+PI*.12,15),timber[3])
    }
  }
  planks(false)
  face(5)
  planks(true)
  // Two splayed feet sit on a beam above the race.
  for(const s of [-1,1]){
    const x=8+s*7,y=2-s*2
    line(8,-7,x,y,ink,5)
    line(8,-7,x,y,timber[3],3)
    line(7,-7,x-1,y,timber[6])
    rect(x-2,y-1,5,3,ink);rect(x-1,y-1,3,2,rock[4]);px(x-1,y-1,rock[7])
  }
  face(0)
  rect(6,-13,4,17,ink);rect(7,-13,2,16,timber[4])
  rect(7,-13,1,15,timber[7])
  rect(6,0,4,2,brass[2]);rect(7,0,2,1,brass[6]);px(7,0,brass[8])
  // Front bearing.
  oval(7,-16,5,5,ink)
  oval(7,-16,4,4,brass[4]);oval(7,-17,4,3,brass[6])
  oval(7,-16,3,3,brass[1]);oval(7,-16,2,2,sea[run?5:3])
  oval(7,-16,1,1,sea[run?7:5]);px(6,-17,white)
  for(const a of [0,.5,1,1.5]){
    const [x,y]=radial(PI*a+turn,4.6)
    px(x,y,brass[8])
  }
}
// A pinned crank and a fixed-length rod rock the timber beam. Solve
// the two circles in the vertical plane, then project the three pins.
function linkage(f){
  const a=f*tau
  const crankX=4.6*cos(a),crankY=4.6*sin(a)
  const half=12.5/.9
  const rod=(29+.23*half)/.83
  const dx=crankX+half,dy=crankY+rod,d=sqrt(dx*dx+dy*dy)
  const tilt=Math.atan2(dy,dx)-Math.acos((d*d+half*half-rod*rod)/(2*d*half))
  const a1=half*cos(tilt),b1=half*sin(tilt)
  return {
    pin:project(crankX,crankY),
    pivot:project(-half,-rod),
    rod:project(-half+a1,-rod+b1),
    piston:project(-half-a1,-rod-b1)
  }
}
function beam({pin,pivot,rod,piston}){
  // Walking beam and iron connecting rod over the front cheek.
  line(...pin,...rod,ink,4)
  line(...pin,...rod,sky[3],2)
  line(pin[0]-1,pin[1],rod[0]-1,rod[1],sky[7])
  for(let i=0;i<3;i++){
    const k=.38+.23*i,x=r(pin[0]+(rod[0]-pin[0])*k),y=r(pin[1]+(rod[1]-pin[1])*k)
    rect(x-2,y,4,2,brass[1]);rect(x-1,y,2,1,brass[6]);px(x-1,y,brass[8])
  }
  line(7,-16,...pin,ink,4)
  line(7,-16,...pin,bronze[4],2)
  line(7,-16,...pin,bronze[7])
  line(...piston,...rod,ink,6)
  line(...piston,...rod,timber[3],4)
  line(piston[0],piston[1]-1,rod[0],rod[1]-1,timber[6])
  line(piston[0],piston[1]-2,rod[0],rod[1]-2,timber[8])
  for(const j of [-1,1]){
    const x=pivot[0]+j*7,y=r(pivot[1]+j*(rod[1]-piston[1])*.27)
    rect(x-1,y-2,2,4,timber[2]);rect(x,y-2,1,4,brass[5])
    px(x,y-2,brass[8]);px(x-2,y-1,timber[7])
  }
  for(const [x,y] of [pin,piston,rod]){
    oval(x,y,2,2,ink);oval(x,y,1,1,brass[5]);px(x,y-1,brass[8])
    px(x+1,y,brass[3]);px(x-1,y,brass[7])
  }
  px(7,-16,white)
  const [x,y]=pivot
  oval(x,y,4,4,ink);oval(x,y,3,3,brass[4])
  oval(x,y-1,3,2,brass[7]);oval(x,y,2,2,brass[1])
  oval(x,y,1,1,sea[5]);px(x,y-1,white)
  px(x-3,y-1,brass[5]);px(x+2,y-2,brass[5])
  px(x+2,y+1,brass[7]);px(x-2,y+2,brass[3])
}
// A little spray follows each board into the race and rises with it
// at the other side. The droplets leap, separate, and fall downstream.
function splash(f){
  for(let j=0;j<2;j++){
    const x0=j?17:-4,y0=j?-5:0
    for(let i=0;i<8;i++){
      const p=(f*12+i*.124+j*.4)%1
      const x=x0+(j?1:-1)*(i%4+r((2+i%4)*p))
      const y=y0-r(p*(1-p)*(8+(i%5)*4))
      const burst=p<.15||p>.84
      px(x,y,sea[burst?6:i%2?8:9])
      px(x,y+1,sea[burst?5:6])
      if(i%3===1&&p<.65)px(x-1,y+1,sea[7])
      if(burst)rect(x-1,y0,3,1,sea[6])
    }
    const u=x0+(j?1:-1)*(2+r(sin(f*tau*12)))
    line(x0,y0,u,y0-1,sea[8])
    px(u,y0-2,white)
  }
  line(-15,2,-9,0,sea[5]);line(-11,2,-8,1,sea[7])
  line(18,-4,22,-5,sea[4]);px(23,-6,sea[6])
  for(let i=0;i<5;i++){
    const q=(f*6+i*.19)%1
    const u=-5-r(q*10),v=r(-.13*u+i%2)
    rect(u,v,2,1,sea[i%2?7:6])
    px(u-1,v-1,sea[8])
  }
}
function pump(f,run){
  const parts=linkage(f)
  race(f,run)
  waterColumn(f,run,parts.piston[1])
  waterWheel(f,run)
  beam(parts)
  if(run)splash(f)
  catchBasin(f,run)
}

const crops=[windmint,frostFern,starglass]
function plot(g,x,y,id,age,wet,f){
  const water=wet?floor(f*8):0
  sprite(g,x,y,beds,wet?1+water:0,()=>planter(wet,water/8))
  if(id<0)return
  const count=[16,24,40][age],start=id*80+[0,16,40][age]
  const step=floor(f*count)
  sprite(g,x,y,plants,start+step,()=>crops[id](age,step/count))
}
// All stages follow the same three-second gust. At reduced opacity,
// composite foliage and dirt first so the outlines fade as one.
let composite
export function drawBed(g,x,y,t=0,{crop=-1,stage=0,watered=false}={}){
  const id=min(2,max(-1,crop|0)),age=min(2,max(0,stage|0))
  const cycle=Number.isFinite(t)?t/3:0
  const f=(cycle-floor(cycle))%1
  if(id>=0&&g.globalAlpha<1){
    if(!composite){
      const c=document.createElement('canvas')
      c.width=c.height=52
      composite=c.getContext('2d')
    }
    composite.clearRect(0,0,52,52)
    plot(composite,26,36,id,age,watered,f)
    g.drawImage(composite.canvas,r(x)-26,r(y)-36)
  }else plot(g,x,y,id,age,watered,f)
}
// elapsed tracks seconds of powered motion across starts and stops.
// Without a separate counter, use the resting pose when unpowered.
export function drawWheel(g,x,y,t=0,running=false,elapsed=running?t:0){
  const step=Number.isFinite(elapsed)?(floor((elapsed%5)*16)+80)%80:0
  sprite(g,x,y,wheels,running?step:80+step,()=>pump(step/80,running))
}
