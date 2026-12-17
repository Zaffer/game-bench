import {drawActor} from './actors.js'

// Moonrise on the south pier. The boards and lights use the same whole
// pixel grid as the game. The keeper gets a double-sized sprite throughout.
const {abs,cos,floor,max,min,round:r,sin,sqrt}=Math
const W=168,H=74
const inks=s=>s.split(' ').map(h=>{
  const n=parseInt(h,16)
  return (0xff000000|(n&255)<<16|n&65280|n>>16)>>>0
})
const night=inks('090c20 161639 212557 27417a 325f8e 4a93ac 8fd3d8 c2f1ed fffedf')
const tide=inks('0e172c 102343 17345a 1a4a70 1b6385 2e88a5 49acbd 7de3d9 defbe4')
const brass=inks('381e2c 6b3028 aa4f25 de7624 ffab39 ffda6c fff5b5 fffff1')
const oak=inks('100e1f 20162a 3a1e2a 54272a 73302a 9b432a bf5f34 e68441 fbb359 ffdd88')
const slate=inks('121124 221e36 2f3049 414766 556987 758eac 99bccf c7e8e3')
const red=inks('631938 9f2632 d63432 fb5733 ff9051 ffd59e')
const jade=inks('142e3b 174c5d 176877 229392 47c4aa 95f8cc')
const ink=night[0],white=brass[7]
const paint={
  '#':ink,k:slate[0],n:slate[1],b:slate[2],u:slate[3],m:slate[4],i:slate[5],f:slate[6],s:slate[7],
  a:brass[0],o:brass[1],c:brass[2],g:brass[3],y:brass[4],l:brass[5],p:brass[6],w:white,
  A:red[0],B:red[1],C:red[2],D:red[3],E:red[4],F:red[5],
  h:jade[0],j:jade[1],t:jade[2],v:jade[3],z:jade[4],x:jade[5]
}
for(let i=0;i<10;i++)paint[i]=oak[i]
let pixels,horizon,planks
function px(x,y,c){
  x=r(x);y=r(y)
  if(x>=0&&x<W&&y>=0&&y<H)pixels[x+y*W]=c
}
function box(x,y,w,h,c){
  x=r(x);y=r(y)
  const a=max(0,x),b=min(x+w,W)
  if(a>=b)return
  for(let row=max(0,y);row<min(y+h,H);row++)pixels.fill(c,row*W+a,row*W+b)
}
function line(x,y,u,v,c,w=1){
  const n=max(abs(u-x),abs(v-y),1)
  for(let i=0;i<=n;i++){
    const a=x+(u-x)*i/n,b=y+(v-y)*i/n
    if(w===1)px(a,b,c)
    else box(a,b,w,w,c)
  }
}
function oval(x,y,w,h,c){
  for(let j=-h;j<=h;j++){
    const a=r(sqrt(1-(j/(h+.2))**2)*w)
    box(x-a,y+j,2*a+1,1,c)
  }
}
function stamp(x,y,s,colors=paint){
  let i=0,j=0
  for(let k=0;k<s.length;k++){
    const q=s[k]
    if(q==='\n'){i=0;j++;continue}
    if(colors[q])px(x+i,y+j,colors[q])
    i++
  }
}
function mix(a,b,f){
  const m=1-f
  return (0xff000000|r((a&255)*m+(b&255)*f)|r((a>>8&255)*m+(b>>8&255)*f)<<8|
    r((a>>16&255)*m+(b>>16&255)*f)<<16)>>>0
}
function glow(x,y,rad,f,c){
  x=r(x);y=r(y)
  for(let j=max(0,y-rad);j<=min(H-1,y+rad);j++){
    const yy=(j-y)**2
    for(let i=max(0,x-rad);i<=min(W-1,x+rad);i++){
      const n=j*W+i,v=1-((i-x)**2+yy)/(rad*rad)
      if(v>0)pixels[n]=mix(pixels[n],c,v*v*v*f)
    }
  }
}
function glint(x,y,c){
  box(x-1,y,3,1,c)
  box(x,y-1,1,3,c)
  px(x,y,white)
}

// Cool water, a band of pale sea mist, a fingernail moon.
function skyline(){
  for(let y=0;y<H;y++)box(0,y,W,1,y<35?mix(night[1],night[5],(y/35)**1.3):
    mix(tide[4],tide[1],min(1,sqrt((y-35)/37))))
  glow(57,33,71,.54,night[6])
  glow(105,28,52,.24,night[6])
}
function seascape(t){
  pixels.set(horizon)
  for(let i=0;i<47;i++){
    const x=1+(i*47)%165,y=1+(i*137+i*i*29)%23
    const twinkle=sin(i*7+t*1.5)
    px(x,y,night[twinkle>.75?6:twinkle>.2?5:4])
    if(i%8===2&&twinkle>.8)glint(x,y,night[5])
  }
  // A meteor goes seaward over the hill, once every thirteen seconds.
  const moment=t%13
  if(moment>5&&moment<5.76){
    const head=(moment-5)/.76
    for(let i=0;i<17;i++){
      const u=40*head-i
      if(u<0)break
      const x=48-u,y=2+u*.25
      const c=mix(night[3],i>1?night[6]:white,(1-i/18)*(1-head*head))
      px(x,y,c)
    }
  }
  glow(47,12,19,.25,tide[7])
  stamp(40,5,`......ff
....fsw
...fwws
..fwww
.swwws
.swwws
.swwww......s
.swwwws....sf
.fwwwwwssssw
..swwwwwwwwf
...swwwwwwf
....fssssf`)
  // Thin strips of cloud drift under the moon.
  for(let i=0;i<15;i++){
    const x=(i*47+t*(.8+i%4*.35))%201-30,y=16+i*13%14
    const c=mix(night[y<20?4:5],night[6],i%5*.07)
    box(x,y,8+i%14,1,c)
    box(x+5,y-1,4+i%9,1,c)
    if(i%3)box(x-6,y+2,i%4+2,1,c)
  }
  for(let x=0;x<W;x++){
    const cut=31+r(sin(x*.27)+sin(x*.1)*2+2*cos(x*.164))
    box(x,cut,1,35-cut,night[4])
    const d=32+r(2*sin(x*.25)+2.1*cos(x*.14))
    box(x,d,1,35-d,night[3])
  }
  for(let j=0;j<160;j++){
    const y=35+(j*17)%39
    const x=(j*117.71+t*(1+j%5)*.72)%182-10
    const i=y>50?1:2
    box(x,y,2+j%9,1,tide[i+j%3])
  }
  for(let j=0;j<26;j++){
    const u=sin(t*2.6-j*1.55)
    box(44+sin(j*7)*9+u*3,35+j,3+j%6,1,tide[u>.2?6:5])
    if(j%3!==1)box(19+sin(j*3+t*1.5)*4-j%3,38+j,1+j%4,1,mix(oak[8],tide[2],.34+j*.023))
    if(j%4!==2)box(152+sin(j*1.2+t)*7-j%4,39+j,2+j%6,1,mix(oak[8],tide[3],.53+j*.016))
  }
  // Dark backs roll under the pier. A thin broken lip catches moonlight.
  for(let j=0;j<6;j++){
    const y=39+(j*7+t*1.9)%42
    const x=3+cos(j*2+t*.65)*7
    const f=sin((y-39)*.078)
    box(x,y,8+j%5,1,mix(tide[2],tide[6],f*f*.78))
    box(x+3,y+1,9,1,tide[1])
    box(x-2,y-1,4,1,mix(tide[3],tide[7],f*f*.63))
    box(151-x,y+1,12,1,mix(tide[2],tide[6],f*f*.57))
  }
  for(let i=0;i<8;i++){
    const x=150+i*3,h=3+i%5+floor(i*.75)
    box(x,31-h,1,h+3,night[2])
    for(let j=1;j<h;j++){
      const w=floor(j*.35+j%2*.5)
      box(x-w,31-h+j,2*w+1,1,night[2])
    }
  }
}
function harbour(t){
  for(let i=0;i<37;i++){
    const y=28+floor(max(i-18,0)*.42+sin(.89*i)*.8)
    box(i,y,1,37-y,night[2])
    if(i%7<4)box(i,y+2,1,37-y-2,night[1])
  }
  for(const [x,y,h] of [[-2,25,7],[4,23,8],[10,26,6],[25,27,6],[29,30,5]]){
    box(x,y,6,h,night[2]);box(x+1,y,3,h,night[3])
    for(let j=0;j<4;j++)box(x+j-1,y-j,8-2*j,1,night[1])
    box(x+4,y-4,1,4,night[2])
    box(x+1,y+1,1,2,brass[4]);px(x+3,y+2,brass[5])
  }
  stamp(13,6,`......n
......n
.....nnn
....nbubn
...nbbubnn
....nnnnn
....mlyyb
....mpwpb
..nbbbmbbnn
...nnnnnnn
....buufn
....buufn
....bnnun
....buuin
....AABEn
....AABEn
....buufn
....bnufn
...nbuuiin
...nbuuiin
...nbuuiin
...nbuuifn
..bnbmmiiun`)
  const spin=sin(t*.79)
  const span=r(abs(spin)*57)
  for(let i=4;i<span;i++){
    const x=19+Math.sign(spin)*i
    if(x<0)break
    for(let j=-floor(i/8);j<2;j++){
      const idx=x+(13+j)*W
      pixels[idx]=mix(pixels[idx],brass[6],.32*(1-i/span))
    }
  }
  glow(19,13,11,.55-.27*abs(spin),brass[4])
  glint(19,13,brass[6])
  for(let j=0;j<6;j++){
    const x=3+j*5
    box(x,32+j%2,1,3,night[1]);px(x+1,34,night[3])
  }
  box(0,35,27,1,night[1]);box(0,36,33,1,night[1])
  box(7+sin(t*2),37,8,1,tide[4]);box(30+sin(t*1.8),37,9,1,tide[5])
}

// The long grain alternates direction and the warm side of the pier
// catches a narrow reflection from the lamp on every board.
function dock(){
  for(let y=46;y<H;y++){
    const edge=82-r((y-46)*.14)-y
    box(edge-1,y,173-2*edge,7,ink)
    box(edge,y,171-2*edge,4,oak[3])
  }
  for(let j=0;j<5;j++){
    const y=[46,50,55,61,68][j],h=j+4
    for(let k=0;k<h;k++){
      const edge=82-r((y+k-46)*.14)-y-k
      for(let x=max(0,edge);x<171-edge;x++){
        const factor=min(1,max(0,(x-47)*.013))
        const highlight=max(0,1-abs(130-x)*.027)
        const value=k===0?4:k===h-1?0:k===h-2?1:2
        const cool=slate[max(0,value-1+(j%2))]
        const warm=oak[value+2+(j%2)]
        const moon=max(0,1-abs(62-x)*.024)
        const tone=mix(mix(cool,warm,factor),night[6],moon*(k===0?.45:.13))
        px(x,y+k,mix(tone,brass[4],highlight*(k===0?.68:.22)))
      }
    }
    for(let k=0;k<23;k++){
      const x=84-y+(k*17+j*35)%(2*y-6),v=y+1+(j*12+7*k)%(h-2)
      const a=v*W+x
      box(x,v,k%6+1,1,mix(pixels[a],k%3?ink:x>82?brass[5]:night[6],.25))
    }
    for(const x of [89-y,80+r(16*cos(j*4)),y+79]){
      line(x,y,x+1,y+h-1,oak[1])
      box(x+3,y+1,2,1,oak[0]);px(x+3,y+1,x>99?oak[7]:slate[4])
    }
  }
  // Through bolts and three turns of hemp rope.
  function post(x,y,h){
    box(x-5,y,11,h,ink)
    box(x-4,y,6,h,oak[2]);box(x-4,y,2,h,slate[3]);box(x-3,y+13,1,6,slate[2])
    box(x+3,y,1,h-1,oak[5])
    oval(x,y,5,2,ink);oval(x,y,4,1,slate[5])
    box(x-1,y,4,1,oak[2])
    for(let i=0;i<3;i++){
      const v=y+4+i*2
      box(x-6,v,13,2,oak[2]);box(x-5,v,8,1,oak[5])
      box(x+1,v,5,1,oak[7])
      for(let a=-4;a<=4;a+=4)px(x+a+i%2,v,oak[3])
    }
  }
  for(let i=0;i<=21;i++){
    const x=12+i,y=r(54-i*.61+5*sin(i*.15))
    box(x,y,1,3,ink);px(x,y,i%4===2?oak[4]:oak[6])
  }
  post(33,37,15)
  post(12,50,27)
  for(let i=0;i<13;i++){
    const y=57+r(7*sin(.18*i))
    box(12-i,y,1,3,ink);px(12-i,y,i%4===2?oak[4]:oak[6])
  }
  // A frayed coil of hawser. Pip likes to sit in the middle.
  oval(37,68,16,3,ink)
  stamp(21,58,`.........###########
......###76767775656###
....##77654335556667756##
...#7634##766656677653276#
..#73###574345444566765347#
.#74#276432########34576247#
.#64#572##333323322##346327#
.#5734743444666555443457347#
..#684377664444455667763576#
..#357553466677776665336753#
...#3257765443333344667842#
....#435577776666667775345#
.....##343555555455533453#
.......###3444444444443##
..........#############`)
  line(27,64,30,69,oak[2],2);line(28,64,31,69,oak[7])
  line(29,64,32,69,oak[2],2);line(30,65,32,69,oak[7])
  line(38,66,45,70,ink,2);line(39,66,45,70,oak[6])
  line(45,70,54,69,ink,2);line(45,70,54,69,oak[6])
  line(52,70,55,70,oak[4])
  oval(76,65,20,3,oak[1]);oval(76,65,15,2,ink)
}
function lamp(t){
  for(let i=0;i<7;i++){
    const x=112+i*4
    box(x,69+i%4,2+i%3,1,sin(i+2*t)>.4?oak[7]:oak[5])
  }

  box(148,4,9,60,ink);box(149,5,4,57,oak[4]);box(149,6,1,55,oak[7])
  box(151,7,1,55,oak[6]);box(154,8,1,51,oak[2])
  oval(152,4,4,1,oak[6]);box(149,4,4,1,oak[8])
  box(154,14,1,16,oak[3]);box(151,35,1,5,oak[4])
  for(let i=0;i<3;i++){
    const y=11+16*i
    box(148,y,9,3,ink);box(149,y,6,2,slate[2])
    px(149,y,brass[3]);px(152,y,oak[7]);px(154,y,slate[4])
  }
  line(138,7,148,17,ink,3);line(138,7,149,18,oak[5])
  box(132,5,25,4,ink);box(133,5,21,2,oak[5]);box(135,6,13,1,oak[7])
  for(let j=0;j<5;j++){
    const x=146+j*2
    line(x,4,x+2,9,oak[2],2);line(x,4,x+2,9,oak[7])
    px(x,4,oak[9])
  }
  for(let j=0;j<3;j++){
    const y=44+j*2
    box(147,y,11,2,ink)
    box(148,y,8,1,oak[4]);box(148,y,4,1,oak[7])
  }
  for(let j=0;j<15;j++){
    const y=r(47+j*.45+3*sin(j*.15))
    box(154+j,y,1,3,ink);px(154+j,y,j%4===2?oak[4]:oak[6])
  }
  const x=r(136+sin(t*1.8)*.93)
  line(136,8,x,14,ink,2);line(136,8,x,14,oak[2])
  px(x,10,brass[3])
  stamp(x-7,11,`......###
.....#gya#
.....#o.a#
....##ggo##
...#gylyyco#
..#cgyyyggco#
.#accggccoooa#
.##lllllllll##
..#oypppppyo#
..#gypppppyg#
..#glpwppplg#
..#glpwwpplg#
..#glpwwwplg#
..#gywwwwwyg#
..#oglppplgo#
..#cgggggggc#
..#oyyyyyyyo#
...##ccgco##
.....#####`)
  const f=.5+.05*sin(t*8)+.04*cos(t*11)
  glow(x,22,30,f*.52,brass[3]);glow(x,22,14,f*.83,brass[4])
  glow(x,22,7,.89,brass[6])
  box(x-2,20,5,4,brass[6]);box(x-1,22,3,2,white);px(x,21,white)
  for(let i=0;i<2;i++){
    const a=t*2+i*1.5
    const u=x+cos(a)*10,v=21+sin(a*2.4)*6
    px(u,v,brass[4]);px(u+1,v-r(sin(t*19)*1.2),brass[6])
  }
}

// Waxed hide, an oilcloth roll and the keeper's last flask.
function satchel(){
  oval(126,63,19,3,oak[2]);oval(126,63,17,2,ink)
  stamp(110,34,`..........########
.........#77776554#
.........#82####35#
.......##############
.....##zttztt0vttvvvh##
....#xvzvvvtt7zttzzvtjh#
...#zvvvtttjj7zvvvvtttj#
...#vvtttjjjj6vvtttjjtj#
...#vvtttjjjj5tttjjhhtj#
...#ttjjhjjhh4tjjhhtvj#
....#hhhhhhhh3hhhhhtj#
....##################
...#56788767777778776#
..#7786655666566556764#
..#8754645555654544675#
.#68556544556655565475#
.#75223343344334223343#
.#75lyg445666554lyg433#
.#55gyc444454444gyc443#
.#45353343434343553433#
#656666554455555666544#
#665555444566555555444#
#764764433444334764433#
#564lg5344555545lg5333#
#565lyc444433445lyc332#
#564453544444445443332#
#534333433332333332222#
.#3344444444444444322#
..#33222222222222222#
...#################`)
  for(const x of [117,126]){
    box(x,36,3,11,oak[2]);box(x+1,36,2,9,oak[5])
    px(x+1,36,oak[8]);box(x,42,3,2,brass[4]);px(x+1,42,brass[2])
  }
  stamp(128,35,`....########
..##xzzvvtth#
.#xzvvttjjhjj#
#zvvthhhhttjt#
#zvthttttjhtj#
#vthtjhhjjhtj#
#vthjthhhjhtj#
#tthjtjjjhtjh#
#jtthhhhhtjh#
.#httttttjh#
..#hhhhhhh#
...#######`)
  stamp(131,44,`#4333322#
#56545433#
#676555433#
#644333332#
#546765433#
#345554433#
#234444432#
#223333322#
#454544443#
#655665544#
#745lyc443#
#634ggc433#
#434554433#
#343443333#
#233333322#
.########`)
  stamp(106,52,`...#####
...#ygc#
...#ccc#
..#fmsib#
...#iub#
..#siEcu#
.#usFDCBb#
.#fwEDCAb#
.#isDCCAb#
.#uDCBBAn#
.#bCAAAnb#
..#unnnb#
...#####`)
}

const jewel=[
  inks('84382d e86424 ffb736 fff183 fffff4'),
  inks('1c459b 2e82dc 5ed6f3 b8fff3 fffff4'),
  inks('422677 7840bc b995ff e6d8ff fffff4')
]
const [shade,glass,arc,flash,spark]=jewel[2]
const lensPaint={...paint,A:shade,B:glass,C:arc,D:flash,E:spark}
function finds(t,gems,prism){
  // The pair of stones sit in the two diamond buckles of the pack.
  for(let j=0;j<2;j++){
    if(!(gems&1<<j))continue
    const x=117+10*j,y=53,c=jewel[j]
    glow(x,y,11,.58,c[1])
    for(let i=-5;i<=5;i++){
      const w=r((5-abs(i))*.83)
      box(x-w-1,y+i,2*w+3,1,ink)
      box(x-w,y+i,2*w+1,1,i<0?brass[5]:brass[2])
      if(w>=1){
        box(x-w+1,y+i,w,1,c[i<0?3:2])
        if(w>1)box(x+1,y+i,w-1,1,c[i<0?2:1])
      }
    }
    if(sin(t*2+j*3)>.83)glint(x-1,y-2,c[3])
    else px(x-1,y-2,c[4])
  }
  if(prism){
    oval(144,64,12,2,oak[1])
    glow(144,55,17,.48,arc)
    stamp(135,46,`........###
.......#gyg#
......#clplc#
....##gyDDDyg##
...#gyDEEDDDCCy#
..#ogDEDDEDDDCCg#
..#gcDDEEEDCCCCg#
..#gcDDCCECCCBBo#
..#ycCCCEECCCBBo#
..#ycCCDEDCCCBBo#
..#gcBCEEBEDCCBo#
..#ogBDDDBBECCBg#
...#ggEDBBBCEDg#
....#yCCBBBCCg#
.....##gyyyy##
.....#g#####go#
....#yc#####ggc#
...#ggcgyyyygggo#
..###############`,lensPaint)
    if(sin(t*3)>.6)glint(140,52,flash)
  }
}

const glowInk=[
  inks('7b192d ed3822 ff7d24 ffc835 fffcb1'),
  inks('195bb3 309add 55f2fc b0fffb fffff4'),
  inks('1c653f 2aaf40 63e658 cbf982 ffffc6'),
  inks('602898 9952ff c192ff edccff fff9bf')
]
const cuts=[
`.......#
......#2#
......#32#
.....#232#
.....#2321#.#
..#.#22321##2#
.#2#223432111#
.#12233432112#
.#12234443211#
.#11234443211#
..#112343211#
...#1112111#
....#######`,
`......#
.....#3#
...#.#2#.#
..#3#121#3#
...#13331#
..#1234321#
.#321444123#
..#1234321#
...#13331#
..#3#121#3#
...#.#2#.#
.....#3#
......#`,
`.........####
......###223#
.....#223332#
.##.#1233211#
.#2#12332111#
.#2#2232211#
.#12342111#
.#124311##33#
..#331##2321#
..#32#33211#
.#22#1111##
.#3######
..#`,
`.....###
....#343#
....#3#2#
...##323##
..#3324222#
...##232##
.#..#232#..#
#3#.#232#.#2#
#32##232##22#
.#332232222#
..##32322##
....#323#
.....#3#
......#`
]
const charms=glowInk.map(c=>({'#':night[1],...c}))
function charm(t,rune){
  const x=107,y=23+r(2*sin(t*2)),c=glowInk[rune]
  glow(x,y,19,.55+.08*sin(t*3),c[1]);glow(x,y,11,.48,c[2])
  stamp(x-6,y-6,cuts[rune],charms[rune])
  for(let i=0;i<3;i++){
    const u=t*1.62+i*2.095
    const a=x+10*cos(u),b=y+8*sin(u)-3*cos(u)
    if(sin(u)>.96)glint(a,b,c[3]);else px(a,b,c[4])
  }
}

// Keep one animation per mounted panel, even when the player cycles charms.
const active=new WeakMap()
export function drawPack(canvas,p,id=0,rune=p.rune||0){
  if(active.has(canvas)){
    cancelAnimationFrame(active.get(canvas))
    active.delete(canvas)
  }
  if(!horizon){
    pixels=horizon=new Uint32Array(W*H)
    skyline()
    pixels=planks=new Uint32Array(W*H)
    dock()
  }
  const gear={arms:p.arms,coat:p.coat,glass:p.glass,dress:{[id]:p.dress?.[id]},rune}
  const {gems,prism,follows}=p
  canvas.width=W;canvas.height=H
  const g=canvas.getContext('2d')
  g.imageSmoothingEnabled=false
  const image=g.createImageData(W,H)
  const background=new Uint32Array(image.data.buffer)
  // Leave enough headroom above the raised hood, and below the blade on
  // the lowest breath. Nearest-neighbour sampling keeps each edge hard.
  const rim=document.createElement('canvas')
  rim.width=76;rim.height=78
  const ghost=rim.getContext('2d')
  ghost.imageSmoothingEnabled=false
  const color=ghost.createLinearGradient(5,0,61,0)
  color.addColorStop(0,'#6ca9d198')
  color.addColorStop(.45,'#abe7eeaa')
  color.addColorStop(.74,'#ffcf83a0')
  color.addColorStop(1,['#ff9738aa','#79ecffaa','#99ffaa99','#e998ffaa'][rune])
  const pose={gear,face:.82,player:id}
  function paintFrame(t){
    pixels=background
    seascape(t);harbour(t)
    for(let i=35*W;i<W*H;i++)if(planks[i])pixels[i]=planks[i]
    lamp(t);satchel()
    finds(t,gems,prism);charm(t,rune)
    pixels=null
    g.putImageData(image,0,0)
    if(follows)drawActor(g,'fox',37,63,t*.72,{face:.38})
    // The moon and the lamp catch only the upturned edges of the hood.
    // Reuse the actual sprite to cut two one-pixel masks facing the lights.
    ghost.clearRect(0,0,76,78)
    ghost.save();ghost.translate(0,1);ghost.scale(2,2)
    drawActor(ghost,'keeper',19,33,t*.62,pose)
    ghost.restore()
    g.drawImage(rim,38,0,76,74)
    ghost.globalCompositeOperation='destination-out'
    ghost.drawImage(rim,0,0,39,40,1,1,39,40)
    ghost.drawImage(rim,41,0,35,40,40,1,35,40)
    ghost.globalCompositeOperation='source-in'
    ghost.fillStyle=color;ghost.fillRect(0,0,76,78)
    ghost.globalCompositeOperation='source-over'
    g.drawImage(rim,0,0,76,39,38,0,76,37)
  }
  let last=performance.now()
  function animate(now){
    if(!canvas.isConnected){
      active.delete(canvas)
      return
    }
    if(now-last>=60){
      last=now
      paintFrame(now*.001)
    }
    active.set(canvas,requestAnimationFrame(animate))
  }
  paintFrame(last*.001)
  if(canvas.isConnected)active.set(canvas,requestAnimationFrame(animate))
}
