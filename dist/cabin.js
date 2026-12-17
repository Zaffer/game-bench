// Lio's wheelhouse, facing Gullhaven. The room and the keepsakes share a
// palette and a single pixel grid, even when an object is shown in the log.
const {PI,cos,sin,sqrt,round:r,floor,abs,min,max}=Math
function colors(s){
  return s.split(' ').map(hex=>{
    const n=parseInt(hex,16)
    return (0xff000000|(n&255)<<16|n&65280|n>>16)>>>0
  })
}
const oak=colors('160f1d 241423 321922 4c2529 66302a 873f2b a85630 cf7135 f39b4f ffd27b')
const brass=colors('42202c 773529 b95e2b df8535 f6b148 ffdb76 fff5b7')
const blue=colors('161327 222039 292e4f 374868 506f8f 7b9db2 a1c9d3 d4ece4 fffff0')
const red=colors('55142c 872032 ae2934 dc3930 f56138 ff9661 ffd392')
const teal=colors('122030 103843 10565b 177075 2d9a90 50c9b6 a4ebcf')
const linen=colors('462331 855044 af6a4c d99a68 f4c88a ffe7b1 fffff0')
const [ink,coal]=colors('0c0b19 171120')
const book=[blue,red,teal,brass,linen]
const palette={
 '#':ink,k:coal,n:blue[1],b:blue[2],u:blue[3],m:blue[4],i:blue[5],s:blue[6],f:blue[7],w:blue[8],
 a:brass[0],o:brass[1],c:brass[2],g:brass[3],y:brass[4],l:brass[5],p:brass[6],
 A:red[0],B:red[1],C:red[2],D:red[3],E:red[4],F:red[5],G:red[6],
 h:teal[1],j:teal[2],t:teal[3],v:teal[4],z:teal[5],x:teal[6],
 H:linen[1],J:linen[2],L:linen[3],N:linen[4],P:linen[5],W:linen[6]
}
for(let i=0;i<10;i++)palette[i]=oak[i]
let pixels,width,height
function target(array,w,h){pixels=array;width=w;height=h}
function px(x,y,c){
  x=r(x);y=r(y)
  if(x>=0&&x<width&&y>=0&&y<height)pixels[y*width+x]=c
}
function rect(x,y,w,h,c){
  x=r(x);y=r(y)
  const left=max(0,x),right=min(width,x+w)
  if(left>=right)return
  for(let j=max(y,0);j<min(height,y+h);j++)pixels.fill(c,j*width+left,j*width+right)
}
function line(x,y,u,v,c,b=1){
  x=r(x);y=r(y);u=r(u);v=r(v)
  const n=max(1,abs(u-x),abs(v-y))
  for(let i=0;i<=n;i++){
    const a=x+(u-x)*i/n,k=y+(v-y)*i/n
    if(b===1)px(a,k,c)
    else rect(a-(b>>1),k-(b>>1),b,b,c)
  }
}
function oval(x,y,w,h,c){
  for(let j=-h;j<=h;j++){
    const d=r(w*sqrt(1-j*j/((h+.2)*(h+.2))))
    rect(x-d,y+j,2*d+1,1,c)
  }
}
function stamp(x,y,s,flip=false,paint=palette){
  let i=0,j=0
  for(let k=0;k<s.length;k++){
    const q=s[k]
    if(q==='\n'){j++;i=0;continue}
    if(paint[q])px(x+(flip?-i:i),y+j,paint[q])
    i++
  }
}
function blend(a,b,f){
  const g=1-f
  return (0xff000000|r((a&255)*g+(b&255)*f)|r((a>>8&255)*g+(b>>8&255)*f)<<8|
    r((a>>16&255)*g+(b>>16&255)*f)<<16)>>>0
}
function halo(x,y,rad,f,c){
  x=r(x);y=r(y)
  for(let j=max(0,y-rad);j<=min(height-1,y+rad);j++){
    const row=(j-y)**2
    for(let i=max(0,x-rad);i<=min(width-1,x+rad);i++){
      const n=j*width+i,d=((i-x)**2+row)/(rad*rad)
      if(d>=1||!pixels[n])continue
      pixels[n]=blend(pixels[n],c,(1-d)**3*f)
    }
  }
}
function panel(w,h){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const g=canvas.getContext('2d')
  const image=g.createImageData(w,h)
  return {canvas,g,image,buf:new Uint32Array(image.data.buffer)}
}
function gleam(x,y,n,c){
  rect(x-n,y,2*n+1,1,c);rect(x,y-n,1,2*n+1,c)
  px(x,y,blue[8])
}

// Nine objects fished out of the wreckage. Coordinates here are in a
// 32-pixel inventory square. All nine rest on their own painted baselines.
const silver=colors('26314d 3c5276 6984a5 90b9d4 c2e6f1 e8f7ff ffffff')
const enamel=colors('101c44 0e346d 165299 1674b8 32a5db 7bd4f4 befaff')
const leaves=colors('193232 2c4c32 57773b a4b83f eff364')
const flame=colors('92212b cb4322 f66922 ff9829 ffcb55 fff48d fffff0')
const portraits=colors('262537 33405a 4c6981 8eb1ba f4c584 d77d47 9f4434')
function keepsake(i,t){
  const a=oak,b=brass,s=silver
  switch(i){
    case 0:{
      // Red yarn, one snowflake, and the cord that used to join the pair.
      stamp(12,3,`..gggg
.gg..cg
.y....g
.y....g
.gc...o
..cggg`)
      stamp(8,7,`.BBCCCCCCCCBB
.BFEEFEEFEEEC
.BEDDEDCEDDCB
.BPPLPPLPPLLC
.BDDCDEDDCDCB
..DDDCCCCCDDA
.BFEDDCDDDDCBB
.EEEEEEEDDDDCB
BEFEDDDDEDDDCBB
BEDDDDDlDDDCBABB
BEEDlDDlDDlCBADEC
BEDDDlllDPlCBBDDFC
BEDDDDlplDDCBBDDDB
BEEDlPlllPlCBDDDDB
BEDDDLllPDDBCDDDC
BEDDPDDlDDDDDDCB
BEDDDDDlDDDDCBB
.BEDDDDDDDCCCBA
.BDEDDDDDCCCBA
..BDDDDDDCCBA
...BCCCCCBBA
....BBBBBA`)
      break
    }
    case 1:{
      // A polished pea whistle with its little lanyard ring.
      for(let j=0;j<24;j++){
        const u=j*PI/12
        px(24+4*cos(u),7+4*sin(u),s[2])
        px(24+3*cos(u),7+3*sin(u),s[j<12?3:6])
      }
      oval(19,15,8,8,s[0]);oval(18,14,8,7,s[2])
      oval(18,13,7,6,s[4]);oval(18,13,5,5,s[1])
      oval(18,13,4,4,s[2]);oval(17,12,3,3,s[3])
      line(18,22,24,18,s[3]);line(20,21,23,19,s[5])
      stamp(13,8,`..wwww
.wff
wf.i
w.s
s
s
.i....s
..mmii
...uuu`)
      stamp(3,13,`.........uswii
........ufwsbm
.......ufws##u
......ufws###u
.....ufwsu###b
....ufwsiiuubb
...ufwsisssmub
..ufwsismsmub
.ufwsimsmmbn
ufwsiisimbn
.usiisuibn
..b###ibn
...n#bbn
....nnb`)
      if(cos(t*3)>.72)gleam(22,10,2,s[6])
      break
    }
    case 2:{
      // Speckled blue enamel. A chipped rim reveals the pale steel below.
      for(let y=0;y<14;y++){
        const f=sin(y/13*PI)
        rect(21+r(6*f),13+y,3,1,enamel[1])
        px(22+r(6*f),13+y,enamel[4])
        if(y<3||y>11)rect(21,13+y,4+r(5*f),1,enamel[y===0?5:2])
      }
      oval(14,26,9,3,enamel[0])
      oval(14,25,9,3,enamel[3])
      rect(5,11,19,15,enamel[1])
      rect(6,12,15,14,enamel[3])
      rect(7,12,7,14,enamel[4])
      rect(8,13,2,10,enamel[5])
      rect(20,12,1,12,enamel[2])
      oval(14,11,10,3,s[3]);oval(14,10,10,3,s[6])
      oval(14,10,8,2,enamel[2]);oval(14,11,7,1,oak[3])
      stamp(11,15,`....w
...www
..wwwww
...w.w
...www
..wwwww
.w.....w
..wwwww`)
      px(8,24,s[5]);px(21,19,s[4]);px(20,14,s[6])
      for(let j=0;j<6;j++)px(13+r(2*sin(j*.8+t*3)),7-j,s[4+j%2])
      break
    }
    case 3:{
      // A small double portrait in a pegged gilt frame.
      rect(3,5,26,23,a[1]);rect(3,4,26,23,b[3])
      rect(4,5,24,21,b[5]);rect(5,6,22,19,b[0])
      rect(6,7,20,17,portraits[2]);rect(6,7,20,6,portraits[3])
      stamp(6,8,`............kkknn
....2222...k222kkk
...256522.k244222kk
..24432222k222442kkk
..22222222k2LNNNN2k
.k24LNNL22kLNLLNL2k
.k2LNNNLL22NNNNLL2k
.22L#LN#LLL#LN#LL22
k22LNNNNL2JNNNLJ22
k2kJLLLJJ2JLLLJJ22k
.kCDDDDDLumNLLLmsuu
.CEFFECDEucimmmimmbb
BDEEDDDDEumucycuummb
BDDDLcLDCnmuuuuummub
CDDDcocCCnnubbubbbbn
CDDDCCCBBnnnbbbbbbnn`)
      for(const j of [4,27])for(const k of [5,25])px(j,k,b[6])
      rect(7,5,8,1,b[6]);rect(17,25,8,1,b[3])
      break
    }
    case 4:{
      // A whittled copy of Lio's red-sailed ferry.
      line(16,7,4,21,linen[3]);line(16,7,28,20,linen[3])
      rect(15,5,2,18,b[1]);rect(15,5,1,18,b[4])
      for(let n=0;n<7;n++){
        const y=4+r(sin(t*4-n*.7))
        rect(14-n,y,1,n>4?2:3,red[3]);px(14-n,y,red[5])
      }
      stamp(7,7,`...ggygggggggg
...BDDDDEEDCBB
..BDEEDpDDDDCCA
..BDDDpppDDDCBA
.BDDDpppppDDDCBA
.BDEDpDpDpDDDCBA
BDEDDpppppDDDCCBA
BEDDDDpppDDDDCCBA
BEDDDpppppDDCCCBA
BDDDpDDDDDppCCBBA
.oyyygggggggggyyo`)
      stamp(2,17,`..........................g
.og....................g..y
..gy...g...g...g...g...ggyg
..ogyggggggggggggggggyygo
..o77667767767766776676co
..o5454545454545454545co
...o778677867786778676o
....44454445444544444
.....bbbbuuuuubbubbb
.......kkkkkkkkkkk
......ggyyyyyyyygg`)
      break
    }
    case 5:{
      // Vent slots, wire guard and a bail handle on the miner's lamp.
      stamp(8,2,`......issm
....uio..gim
...us......um
..us........um
..mo........um
..mo........um
..mo..nuun..um
..u..nismin..u
.....umisib
....ummiimub
...miybbyybum
..imuyyyubyumi
.miiuybbbyuumi`)
      rect(10,15,12,11,b[2]);rect(11,15,10,10,flame[1])
      oval(16,21,4,4,flame[3])
      const tip=r(sin(t*7))
      line(16,23,16+tip,18,flame[5],3)
      line(16,23,16+tip,19,flame[6])
      for(const j of [8,22]){
        rect(j,14,2,12,s[0]);rect(j,14,1,12,s[2])
        rect(j,15,1,4,s[4])
      }
      for(const j of [12,20])rect(j,15,1,9,b[2])
      rect(10,16,13,1,b[2])
      stamp(7,23,`..miimmmmiimiimm
.iiygggggggggggmi
.miimmmmmmmummuub
imiuubuumguubummub
ubmbubbummuuumubbb
.nnnubbbubbbunnnn`)
      break
    }
    case 6:{
      // The last paper-dry flowers from the bluff.
      const petals=[[8,10],[13,5],[20,6],[24,12],[15,12]]
      for(const [x,y] of petals){
        const dx=r(.75*sin(t*2+x*.2))
        line(x+dx,y,15,22,leaves[2])
        line(x+dx,y+5,x-4+dx,y+3,leaves[1],2)
        line(x+dx,y+4,x-3+dx,y+2,leaves[3])
      }
      for(const [x,y] of petals){
        const dx=r(.75*sin(t*2+x*.2))
        stamp(x+dx-3,y-3,`...p
.pplyp
.ylglyl
pygcgly
.yloly
.yllyy
...g`)
      }
      stamp(9,16,`....ozxxzvo
....tvtvvto
....jzvvtj
...tvzxzvtj
..tvzxzzvvtj
.tvxxzzvvttjj
.vzxzzzvvttjj
.vxxzzzvvttjj
.vxzzzzvvttjh
.vzvvvvvtttjh
.tylyyylyyyoj
..tvtjjjjjjh
...jjhhhhh`)
      break
    }
    case 7:{
      // Four nested brass tubes, mahogany wrap and blue glass.
      for(let j=0;j<22;j++){
        const size=2+floor(j/6),cy=22-j*.56
        for(let k=-size;k<=size;k++){
          const w=k/size
          const h=w<-.8?4:w<-.55?6:w<-.12?5:w<.28?3:w<.7?2:1
          const c=j%6===0?b[0]:j%6===1?b[5]:j>=8&&j<=11?oak[h]:b[h]
          rect(4+j,cy+k,2,1,c)
        }
      }
      stamp(22,4,`.oygg
oyypgg
ogyissi
ogismmn
ogismnb
ogimmnb
ogimubb
ogmuubb
oomubbn
.ogubb
..oogn`)
      stamp(3,19,`ggy
oyg
ocg
oog
nog
.no`)
      if(sin(t*2)>.4)gleam(24,7,2,s[6])
      break
    }
    case 8:{
      // Edda with the old brass helmet closed.
      oval(16,16,12,13,a[1]);oval(16,15,12,12,b[3])
      oval(16,15,11,11,b[5]);oval(16,15,10,10,b[0])
      oval(16,15,9,9,teal[1])
      stamp(7,7,`.......cyyygc
.....cyygggggoo
....cygocoooocgo
...cyooniiiinoco
...oggnjtjttjnoo
..oyocnzvjzvjnogo
..ooccnxxjxzjnogo
..ognnnnnnnnnnngo
..ognnjzvjzvjnogo
...ognjvvjzvjnog
...ooconiiiinooo
.ggggoooooooooggg
.gyyccgggggggccog
..uunnnbmbbnnnnu
...bbnoccgconbb
.....noccccn`)
      for(let j=0;j<10;j++){
        const f=j*PI/5
        px(16+11*cos(f),15+11*sin(f),j<5?b[1]:b[6])
      }
      if(cos(t*2.3)>.72)gleam(10,6,2,b[6])
      break
    }
  }
}
const objects=[]
const itemWork=new Uint32Array(1024)
export function drawFind(g,i,x,y,t=0){
  if(!(i>=0&&i<9))return
  const a=objects[i]??=panel(32,32)
  const tick=floor(t*10)
  if(a.tick!==tick){
    itemWork.fill(0)
    target(itemWork,32,32)
    keepsake(i,tick*.1)
    for(let n=0;n<1024;n++)a.buf[n]=itemWork[n]||((itemWork[n-1]||itemWork[n+1]||itemWork[n-32]||itemWork[n+32])?ink:0)
    a.g.putImageData(a.image,0,0);a.tick=tick
  }
  g.drawImage(a.canvas,r(x)-16,r(y)-16)
}

// Seen from the ferry. The sun rests over the open water to the west of
// Gullhaven. Its first light is caught by the eastern face of each wave.
const sky=colors('393963 57538c 7869a4 ad82b1 de8e9f fb9a7a ffba78 ffe5a1')
const surf=colors('8770a1 585485 3a517c 2f5a79 2e6f89 3487a1 63a6bc afc9d7')
const shore=colors('24213b 383051 514266 6c5577 886882 af7b84 df9069 ffc079 ffe8ae')
const clouds=colors('565184 83609b a86898 d17898 e98889 ffa379 ffc383 ffe0a1')
const day=colors('ff6d44 ff995b ffa865 ffd28a fff0a9 fffff1')
let seed=0
function random(n){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return floor(n*(seed>>>0)/4294967296)
}
function skyBack(){
  for(let y=9;y<=66;y++){
    const row=(y-9)/8.1,k=min(6,floor(row))
    rect(72,y,195,1,blend(sky[k],sky[k+1],row-k))
  }
  for(let i=0;i<70;i++){
    const x=73+random(192),y=13+random(21)
    px(x,y,blend(pixels[x+y*width],linen[5],.35))
  }
  halo(146,56,54,.64,day[1])
  halo(146,56,27,.78,day[3])
  // Violet water, broken into glints by the surface animation.
  for(let j=0;j<29;j++){
    const f=j/29
    rect(72,66+j,195,1,blend(surf[0],surf[2],min(f*2,1)))
    for(let i=0;i<19;i++){
      const x=72+random(184)
      rect(x,66+j,2+random(11),1,surf[(f>.5?1:0)+random(4)])
    }
  }
  halo(146,65,41,.6,sky[4])
  halo(146,57,23,.79,day[2])
  oval(146,57,8,8,day[4]);oval(146,57,7,7,day[5])
}
function cloud(x,y,w,h,i){
  for(let j=-w;j<=w;j++){
    const v=1-abs(j)/w
    const d=r((h+h*.3*sin(j*.45+i)+h*.21*cos(j*.22+i*.5)+.9*cos(j*.83))*v)
    const b=r(.83*sin(j*.33))
    rect(x+j,y-d,1,max(1,d+b+1),clouds[i])
    if(d>1)px(x+j,y-d,clouds[i+1])
    if(v>.17)px(x+j,y+b,clouds[i+2])
    if(v>.46&&cos(j*.25)>.1)px(x+j,y+b+1,clouds[i+3])
    if(v>.6&&sin(j*.43)<-.2)px(x+j,y+b-1,clouds[i+1])
  }
}
function harbour(){
  // Islands behind the breakwater.
  for(let x=72;x<=265;x++){
    const left=x<135
    const h=r(left?(134-x)*.21:(x-163)*.13)
    const peak=h+r(cos(x*.2)*1.1+sin(x*.67)*.85)
    if(peak<=0)continue
    rect(x,66-peak,1,peak,shore[left?4:3])
    if(random(8)<3)px(x,65-peak,shore[5])
    if(h>2&&random(2))rect(x,65-peak,1,1,shore[6])
  }
  // Patched faces of the headland. Copper edges catch the last sun.
  for(let x=169;x<=254;x++){
    const slope=x-169
    const h=min(16,r(slope*.74+1.25*cos(x*.28)))-random(2)
    if(h<1)continue
    const y=70-h
    rect(x,y,1,h-r(sin(x*.12)),shore[1])
    const cut=sin(x*.91)+.4*sin(x*.31)
    if(cut>.25)rect(x,y,1,2+random(max(1,h-3)),shadeStone(cut))
    px(x,y,cut>0?shore[6]:shore[3])
    if(cut>.6&&h>3)px(x,y+1,shore[7])
    if(random(4)===0)px(x,70+random(2),surf[6])
  }
  function shadeStone(f){return f>.8?shore[4]:shore[2]}
  function cottage(x,y,w){
    rect(x,y,w,7,shore[0]);rect(x,y,3,6,shore[6])
    rect(x+2,y-5,1,5,shore[0])
    for(let j=0;j<3;j++){
      rect(x+j-1,y-j,w+2-j*2,1,shore[1])
      px(x+j-1,y-j,shore[5])
    }
    px(x+1,y+3,shore[1]);rect(x+w-3,y+2,1,2,brass[5])
  }
  cottage(206,52,8);cottage(215,51,9)
  cottage(223,49,10);cottage(231,51,8)
  cottage(235,48,10);cottage(245,50,9)
  for(let i=0;i<11;i++){
    const x=209+random(44)
    rect(x,57,1,7+random(3),shore[0])
    px(x,58,brass[4])
  }
  // Whitewashed lighthouse on the cliff. The rail is one pixel proud.
  stamp(187,27,`......g
......o
......n
.....nuu
....nuubn
...nmbbbbn
..nubbbbbbn
...ongyygn
...oypppyn
...oypppyn
..nonnnnnon
..nuuuuuuun
...nununnn
..nnnnnnnnn
....PPNHum
....PNLHuu
....PLmbuu
....PPNbuu
....PPNJun
....PPNJuu
...pPPNNJun
...pPmbLJun
...PNNNLJun
...PNNNLJun
...NNNNLHuu
...NNLHbHuu
..pNNlbbonnn
..PNNbbbonnn
..LNNbbbonnn
.nnnnnnnnnnnn`)
  cottage(200,52,7)
  for(let j=0;j<6;j++){
    const x=208+8*j
    rect(x,53,1,2,shore[7])
    px(x-2,58,day[4])
    rect(x+2,60,2,3,shore[3])
  }
  for(let j=0;j<10;j++){
    const x=174+random(44),y=65+random(4)
    px(x,y,shore[4]);px(x,y+1,shore[3])
  }
  // A low schooner on the far reach.
  stamp(112,57,`....b
....bn
...pbn
..pPbnL
.pPPbnNL
.NNLbnNNL
....b
nbbbubbubn
.nnnnnn`)
}
function outside(t){
  for(let i=0;i<9;i++){
    const depth=i%3
    const x=40+(i*83+t*(1.2+depth*.64))%280
    cloud(x,19+depth*12+(i*17%10),13+i%4*4,3+i%3,depth+1)
  }
  // A thin salmon bank along the horizon.
  for(let i=0;i<19;i++){
    const x=66+(17*i+t*3)%184
    const y=52+(i*7)%11
    if(x>133&&x<157){
      if(y<55||y>59)rect(x,y,3+i%4,1,day[4])
    }else rect(x,y,2+i%8,1,i%3===1?day[3]:clouds[5])
  }
  for(let j=0;j<25;j++){
    const f=j/25
    const x=146+2*sin(4*t+j*.5)
    const w=r((1.2+3*f+2*cos(t*2+j*.8)**2))
    for(let k=0;k<13;k++){
      const u=74+(k*83+j*9+cos(3*t+j)*3)%188
      const color=sin(t*3+k*7+j)
      if(color>0)rect(u,66+j,2+k%5,1,surf[color>.82?6:4])
    }
    if(cos(j*1.5+t*2)>.18)rect(x-w*2,66+j,w*4,1,clouds[4])
    if(j%5!==2)rect(x-w,66+j,w*2,1,day[j%2?2:3])
    if(sin(t*3-j*.35)>.1)rect(x-w*.7,66+j,w,1,day[5])
    if(cos(t*1.6+j*18)>.91)gleam(x+6*sin(j*3),66+j,1,day[4])
  }
  rect(72,66,94,1,sky[4]);rect(136,66,22,1,day[4])
  // Two gulls alternate a few strokes with a glide.
  for(let j=0;j<2;j++){
    const u=256-(t*9+103+j*9)%203
    const v=34+6*j+3*cos(t*1.4+j)
    const h=sin(t*2)>.5?2*sin(t*10-j):2
    line(u-3,v-h,u,v,shore[2])
    line(u,v,u+3,v-h+.5,shore[2])
    px(u,v+1,linen[5])
  }
  const sweep=sin(t*.77)
  if(abs(sweep)>.08){
    const len=r(83*abs(sweep))
    for(let i=2;i<len;i++){
      const x=193+(sweep>0?i:-i)
      if(x<75||x>=263)break
      const h=1+r(i*.082)
      for(let j=-h;j<=h;j++){
        const n=x+(35+j)*width
        pixels[n]=blend(pixels[n],day[4],.51*(1-i/len)*(1-abs(j)/(h+2)))
      }
    }
  }
  harbour()
  // Flecks in the lee of the rocks.
  for(let i=0;i<38;i++){
    const k=sin(2.5*t+i*7)
    if(k<-.3)continue
    const x=169+i*61%90,y=71+i*3%8
    rect(x+k*2,y,2+i%4,1,surf[k>.74?7:4])
  }
  halo(193,35,10,.48+.35*cos(t*1.54),day[3])
  rect(192,34,3,3,day[5])
}

// Joinery. A thin strip of reflected skylight runs along every ledge.
function board(x,y,w,h,tone=3){
  rect(x,y,w,h,oak[tone])
  rect(x,y,w,1,oak[tone+1]);rect(x,y+h-1,w,1,oak[max(0,tone-2)])
  for(let n=0;n<w*h/35;n++){
    const j=1+random(max(1,h-2)),u=random(w)
    const c=oak[tone+(random(2)?1:-1)]
    rect(x+u,y+j,min(w-u,random(10)+2),1,c)
  }
}
function shelf(x,y,w,l=5){
  rect(x,y-1,w,7,oak[0])
  rect(x+1,y,w-2,2,oak[l+1])
  rect(x+1,y+1,w-2,1,oak[l+2])
  rect(x+2,y+2,w-4,2,oak[l-1])
  rect(x+4,y+4,w-8,1,oak[l-2])
  rect(x+5,y+1,r(w*.22),1,oak[l+3])
  for(const k of [x+4,x+w-6]){
    rect(k,y+2,3,2,brass[0]);px(k+1,y+2,brass[4])
  }
}
function post(x,y,w,h,l=4){
  rect(x-1,y,w+2,h,oak[0])
  rect(x,y,w,h,oak[l-2]);rect(x,y,w-2,h,oak[l])
  rect(x+1,y,1,h,oak[l+2])
  for(let i=0;i<h/5;i++){
    const k=random(h-2)
    const c=oak[random(2)?l+1:l-1]
    rect(x+1+random(w-2),y+k,1,min(random(12)+1,h-k),c)
  }
}
function stud(x,y){
  rect(x-1,y-1,3,4,ink)
  rect(x-1,y-1,3,3,brass[1])
  rect(x-1,y-1,2,2,brass[4])
  px(x-1,y-1,brass[6])
}
function bookset(x,y,w,h){
  const end=x+w
  let previous=-1
  while(x<end-2){
    let j=random(5)
    if(j===previous||j>2&&previous>2)j=(j+2)%5
    previous=j
    const c=book[j]
    const thick=min(end-x,3+random(5)),len=h-random(6)
    rect(x,y-len,thick,len,oak[0])
    rect(x+1,y-len,thick-1,len,c[2])
    rect(x+1,y-len,1,len-1,c[3])
    rect(x+1,y-len+1,thick-1,1,c[4])
    rect(x+1,y-3,thick-1,1,c[4])
    if(thick>4){
      rect(x+1,y-len+4,thick-1,1,brass[2])
      px(x+2,y-len+6,linen[4])
      if(random(2))rect(x+1,y-5,thick-1,1,brass[2])
    }
    x+=thick
  }
}
function stack(x,y,w,h){
  for(let i=0;i<h;i++){
    const c=book[(i*2+1)%5],dx=random(4),len=w-random(4)
    rect(x+dx,y-i*5-5,len,5,oak[0])
    rect(x+dx,y-i*5-5,len,4,c[2])
    rect(x+dx+1,y-i*5-4,len-2,2,i%2?linen[3]:c[3])
    px(x+dx+2,y-i*5-4,linen[4])
    if(i%2===0)rect(x+dx+5,y-i*5-5,2,4,brass[3])
  }
}
function woodwork(){
  pixels.fill(oak[1])
  for(let j=0;j<=12;j++){
    const y=j*11
    board(0,y,336,11,2+random(2))
    for(let x=19+j%4*22;x<330;x+=72){
      rect(x,y,1,11,oak[0]);px(x+2,y+3,oak[5]);px(x+2,y+7,oak[4])
    }
  }
  for(let j=0;j<5;j++){
    const y=134+j*7
    board(0,y,336,7,3+random(2))
    for(let i=0;i<8;i++){
      const x=r(j%2*23-16+i*(43+j*3.5))
      line(x,y,x+r((x-168)*.09),y+6,oak[1])
      px(x+2,y+2,oak[5])
    }
  }
  // A woven runner with a scalloped border.
  for(let i=0;i<23;i++){
    const y=141+i,w=74+r(i*.75)
    rect(166-w,y,2*w+1,1,oak[0])
    rect(167-w,y,2*w-1,1,red[i===0||i===22?0:1])
    const stripe=i===2||i===20
    rect(170-w,y,2*w-8,1,stripe?brass[3]:i>6&&i<16?red[0]:red[2])
    for(let k=-w+7;k<w-7;k++){
      const q=abs(k)%14
      if(q===0&&i%3===0)px(166+k,y,brass[3])
      if((i===5||i===17)&&q<8)px(166+k,y,red[0])
      if(i>6&&i<16&&abs(q-7)+abs(i-11)===4)px(166+k,y,brass[2])
      if(i>9&&i<13&&q===7)px(166+k,y,brass[4])
    }
    for(const j of [-1,1]){
      px(166+w*j,y,brass[2])
      if(i%2===0)rect(166+w*j-(j<0?3:0),y,4,1,linen[2])
    }
  }
  for(const j of [72,257])post(j,0,9,135,4)
  // Wide oak frame and chamfered panes.
  rect(80,15,179,75,oak[0])
  for(const [x,w] of [[81,41],[128,81],[215,42]]){
    rect(x,18,w,71,oak[6])
    rect(x+1,19,w-2,69,oak[2])
    for(let j=0;j<66;j++){
      const corner=max(0,7-j,j-62)
      const lip=corner===0?0:corner===1?1:corner-1
      rect(x+1+lip,21+j,w-2-2*lip,1,0)
      px(x+lip,21+j,oak[7])
      px(x+w-1-lip,21+j,oak[5])
    }
    rect(x+3,87,w-6,1,oak[8])
    rect(x+4,88,w-8,1,oak[4])
  }
  for(const x of [123,210]){
    post(x,13,4,76,4)
    rect(x-1,25,6,3,oak[2]);rect(x,26,5,1,brass[3])
    rect(x-1,80,6,3,oak[2]);rect(x-1,81,6,1,brass[3])
    px(x+1,81,brass[5])
  }
  shelf(68,89,203,6)
  // Paired lockers. The bare hooks and shelves are visible until their
  // keepsakes come home.
  post(6,12,6,121);post(66,13,5,114)
  shelf(7,27,65,4)
  bookset(14,27,26,17)
  stack(42,27,22,3)
  for(let j=0;j<2;j++)board(13,33+12*j,53,12,j?3:4)
  for(const x of [26,54]){
    rect(x-2,33,5,5,oak[1]);stud(x,34)
    rect(x-1,36,2,3,brass[2]);px(x,36,brass[5])
  }
  shelf(7,57,65,4)
  post(267,12,6,104);post(324,11,6,103)
  board(273,17,51,36,3)
  for(const j of [277,284,291,299,306,313,320]){
    rect(j,20,2,33,oak[2]);rect(j+2,20,1,33,oak[4])
  }
  bookset(274,52,18,25)
  // A strip of ribbon caught in the logbook.
  stamp(281,44,`..DD
..DE
..DE
..DD
..DE
..DD
..DD
.DD
.DD
D.D`)
  stud(307,21)
  shelf(265,52,65,5)
  bookset(301,83,21,22)
  shelf(265,83,65,4)
  shelf(265,110,65,5)
  // Corked bottles and ink on the bottom shelf.
  stamp(273,90,`...ogc
...hvh
...hvh
...hvh
...tzh
...tzh
...tzh
..jtzvh
.jzzvvth
jvzvvtjjh
jvztttjjh
jzttttjjh
jtvtttjjh
jLNNNNNLh
jLNLHLNLh
jLNNNNNLh
jttjjjjhh
hvtjjjjhh
hjjjjjhhh
.hhhhhhh`)
  stamp(284,97,`..ooggo
..vmmu
..mimi
.uimisn
bimsmmub
bmububnb
buNuNNLn
buLNNNLn
buNLLLJn
bubuuubn
bubbbbbn
bnnnnnnn
.nnnnnn`)
}
function beams(){
  // Knee braces support the cambered deckhead.
  for(const j of [-1,1]){
    const x=j<0?80:256
    for(let i=0;i<17;i++){
      rect(j<0?x:x-16+i,14+i,17-i,1,oak[i===16?1:3])
      px(x-j*(16-i),14+i,oak[1])
    }
    line(x,28,x-13*j,15,oak[6])
    stud(x-3*j,19)
    post(j<0?0:331,0,5,168,3)
  }
  for(let i=0;i<336;i++){
    const y=r(5*(i/168-1)**2)
    rect(i,0,1,y+16,oak[0])
    rect(i,y+3,1,10,oak[2])
    rect(i,y+4,1,2,oak[4])
    rect(i,y+11,1,1,oak[5])
    if(random(8)===0)px(i,y+7,oak[3])
    if(i%17===0)px(i,y+9,oak[5])
  }
  for(const i of [10,70,123,210,262,323]){
    const y=r(5*(i/168-1)**2)
    rect(i-3,y+1,8,15,oak[0]);rect(i-2,y+2,6,13,blue[2])
    rect(i-1,y+3,2,11,blue[3]);stud(i,y+7)
  }
  // Sea-green curtains, gathered with a brass fastener.
  for(const j of [-1,1]){
    for(let y=15;y<=87;y++){
      const fold=(y-15)/72
      const w=r(6+11*(1-fold)**4+7*max(0,fold-.53))
      const base=j<0?72:265
      for(let i=0;i<w;i++){
        const f=i/w
        const c=[0,1,2,3,4,1,2,3,3,1][floor(10*f)]
        px(base-j*i,y,teal[c])
      }
      px(base-j*w,y,oak[0])
      if(y>53||y<35)px(base-j*(w-1),y,teal[4])
      if(y%10===0)px(base-j*(w-1),y,brass[3])
    }
    const sx=j<0?70:259
    rect(sx,54,9,5,oak[0]);rect(sx+1,55,7,2,brass[3]);rect(sx+1,55,6,1,brass[5])
    line(sx+5,58,sx+7,68,brass[2]);rect(sx+6,67,3,4,brass[4])
    px(sx+7,66,brass[5]);px(sx+7,70,brass[1])
  }
}

function stove(){
  // Cast iron stove with a patched copper flue.
  rect(17,62,14,42,oak[0])
  rect(18,63,12,37,blue[2])
  rect(19,63,2,34,blue[3])
  rect(21,63,2,34,blue[1])
  rect(27,63,2,34,blue[3])
  rect(29,63,1,34,oak[6])
  for(let y of [64,78,94]){
    rect(15,y,17,4,ink);rect(16,y,16,2,oak[5])
    rect(16,y,7,1,brass[3]);px(29,y+1,brass[4])
    px(19,y+1,brass[5]);px(23,y+1,oak[2])
  }
  for(const x of [15,44]){
    rect(x,131,6,11,ink)
    rect(x+1,131,3,10,blue[2])
    rect(x+2,131,1,9,oak[5])
  }
  rect(11,99,43,38,ink)
  rect(12,101,40,34,blue[1])
  rect(14,101,2,32,blue[3]);rect(48,101,2,32,oak[6])
  for(let y of [98,104,132]){
    rect(9,y,47,4,ink)
    rect(10,y,45,2,blue[2])
    rect(10,y,27,1,blue[3])
    rect(40,y,14,1,oak[6])
  }
  rect(17,108,30,22,ink)
  rect(18,109,28,20,brass[1])
  rect(19,110,26,18,oak[1])
  rect(20,111,24,16,ink)
  stud(49,118)
  // The little copper kettle has a dark bail and an ivory knob.
  stamp(24,74,`..........222222
........2677777762
.......276432223682
......2761......2672
.....276..........671
.....67...........672
....276............62
....276....oyygo...62
....26......goc....62
....26.....gyygo...62
....26...ogyygygco.62
....2g..oyyygccccco62.......oogo
....2gooccccooooooog2.......oygo
...ooyygggggggggggyyo......ogco
..ooyyygccccccccccggyo....ogco
.ogypplyggggcccccccggo...cggco
.oypllyygcccccccocccoococggco
ogypllyygcccccccooocccggggco
ogyyyyggcccccooooocccogggco
ocggygcccoooooooooocccoo
.ocggcccooaaaaaoocccccoo
.aooccoooooooooooocccoa
..aooccccccccccccccooa
....aooooooooooooooa`)
}
function chest(x,y,w){
  rect(x-1,y-2,w+2,24,oak[0])
  board(x,y,w,8,5);board(x,y+8,w,7,4);board(x,y+15,w,6,3)
  rect(x,y-1,w,1,oak[8]);rect(x+2,y+1,w-4,1,oak[6])
  for(const k of [x+3,x+w-7]){
    rect(k-1,y-1,6,22,ink);rect(k,y,4,21,blue[2])
    rect(k+1,y,1,21,blue[3])
    rect(k,y-1,4,1,brass[3])
    for(const j of [4,17])px(k+2,y+j,brass[4])
  }
  stamp(x+r(w/2)-3,y+5,`oyyyyyc
oygygyc
oggyggc
ogy#ygc
.ogggc
.ogggc
..ooc`)
}
function helm(){
  const x=237,y=88
  oval(x,137,21,4,oak[0])
  for(let i=0;i<38;i++){
    const w=r(8+i*.12)
    rect(x-w,y+10+i,2*w+1,1,oak[1])
    rect(x-w+1,y+10+i,2*w-2,1,oak[4]);rect(x+1,y+10+i,w-2,1,oak[3])
    px(x-w+2,y+10+i,oak[6])
  }
  shelf(x-13,131,27,4)
  for(const j of [0,1]){
    const xx=x-j
    for(let k=0;k<8;k++){
      const a=k*PI/4+.15
      const u=cos(a),v=sin(a)
      const spoke=(d,e,o,c,b)=>line(xx+d*u-o*v,y+d*v+o*u,xx+e*u-o*v,y+e*v+o*u,c,b)
      if(j===0){
        spoke(0,27,0,ink,5)
        spoke(20,26,0,ink,6)
        continue
      }
      spoke(1,25,0,oak[4],3)
      spoke(1,25,-1,oak[7],1)
      spoke(7,9,0,brass[2],3);spoke(9,10,-1,brass[5],1)
      spoke(23,26,0,oak[5],4)
      spoke(23,26,-1,oak[8],1)
      spoke(27,27,0,oak[2],3)
      spoke(26,26,0,brass[4],2)
    }
    // The wheel's outer rim is built from alternating strips of oak.
    for(let i=0;i<160;i++){
      const a=i*PI/80,u=cos(a),v=sin(a)
      for(let q=15;q<=21;q++){
        const c=q===15||q===21?ink:q===16?oak[6]:q===17?oak[4]:q===19?oak[7]:oak[5]
        px(xx+q*u,y+q*v,j===0?ink:c)
      }
    }
  }
  for(let k=0;k<8;k++){
    const a=k*PI/4+.15,u=cos(a),v=sin(a)
    stud(x-1+18*u,y+18*v)
  }
  for(const [w,c] of [[8,ink],[7,brass[2]],[6,brass[4]],[5,oak[2]],[4,oak[4]],[2,brass[4]]]){
    oval(x-1,y,w,w,c)
  }
  px(x-2,y-1,brass[6])
}
function table(){
  oval(150,141,65,6,oak[0])
  for(const x of [91,194]){
    post(x,114,10,29,5)
    shelf(x-2,138,14,4)
    for(let i=0;i<8;i++){
      rect(x-1,119+i,13-i,1,oak[2])
      px(x,119+i,oak[5])
    }
  }
  // Sunlight travels across the cherry top and the lip of the drawers.
  rect(91,111,113,18,oak[1])
  for(const x of [102,149]){
    board(x,115,43,12,4)
    rect(x+2,117,39,8,oak[2]);board(x+3,118,37,7,4)
    stud(x+20,121)
    line(x+16,121,x+17,124,brass[3])
    line(x+17,124,x+23,124,brass[4])
    line(x+23,124,x+24,121,brass[3])
    px(x+18,124,brass[5])
  }
  for(let j=0;j<12;j++){
    const w=51+j
    rect(148-w,98+j,w*2+1,1,oak[2])
    rect(149-w,98+j,w*2-1,1,oak[j%4===0?5:6])
    for(let k=0;k<6;k++){
      const u=148-w+random(w*2-12)
      rect(u,98+j,2+random(8),1,oak[7])
    }
  }
  shelf(85,109,126,6)
  // The voyage home. A dotted route runs between two painted islands.
  for(let i=0;i<12;i++){
    const x=128-r(i/4),y=97+i
    rect(x,y,46,1,linen[i===11?2:4])
    px(x+1,y,linen[5]);px(x+44,y,linen[2])
  }
  for(const x of [128,169]){
    line(x,98,x-3,108,linen[2],5)
    line(x,97,x-3,107,linen[4],4)
    line(x,96,x-3,106,linen[5],2)
    rect(x-5,107,4,1,linen[1])
  }
  stamp(132,98,`.....JJ....J
..JJHJJJJ.HJ............J...HH
.JJJJJ.HHJL.....AAA...JJJJHHHH
..HJJJL........A...A..JJHHHH
...JJJJJJ..A..A......JJHH
....JLJ..AA.......JJJJJ
.......A.........JHHJJ
..L..A....JJJ...JJJJ
JJLHJ....JJHH.....J`)
  // Ink, a feather, and a tiny brass compass with a ruby needle.
  stamp(124,80,`........wi
.......sfi
......sfii
.....sfiim
.....ffim
....sfiim
....ffi
...sfim
...ffi
..sii
..fi
.s
.i
m
i`)
  stamp(120,94,`.oyyyyo
.oubbuo
..ikkb
.nbuubn
nisnbbbn
nbbnkkkn
nbbbbbnn
.nnnnnn`)
  oval(161,105,6,4,brass[0])
  oval(161,104,5,3,brass[4])
  oval(161,104,4,2,blue[2])
  line(159,105,162,103,linen[5]);line(162,103,164,102,red[4])
  px(161,104,brass[5])
  // A squat stool pulled up to the table.
  oval(152,154,27,5,oak[0])
  for(const j of [-1,1]){
    line(152+j*12,136,152+j*16,154,oak[0],6)
    line(152+j*12,136,152+j*16,154,oak[4],4)
    line(151+j*12,136,151+j*16,153,oak[6],1)
    rect(149+j*16,152,6,2,brass[2])
  }
  line(139,148,165,148,oak[1],4);line(139,147,165,147,oak[5])
  oval(152,137,21,6,oak[1])
  oval(152,135,21,6,oak[5]);oval(152,134,21,6,oak[7])
  oval(152,133,20,6,teal[0]);oval(152,132,19,5,teal[2])
  oval(152,131,17,4,teal[3]);rect(139,130,10,1,teal[4])
  for(const x of [137,147,157,167])px(x,x<140||x>160?137:139,brass[5])
  oval(152,130,2,1,teal[1])
  px(152,131,teal[4])
  rect(139,134,4,1,teal[2]);rect(144,135,2,1,teal[2])
  rect(159,134,2,1,teal[1]);rect(162,133,3,1,teal[2])
}
function bunk(){
  oval(291,143,40,8,oak[1])
  for(const x of [253,319])post(x,117,7,29,4)
  rect(252,118,75,25,oak[1])
  oval(289,124,35,8,linen[3])
  rect(255,124,69,9,linen[3])
  oval(309,122,15,6,linen[4]);oval(311,120,12,4,linen[5])
  rect(299,126,21,1,linen[2])
  for(let k=0;k<39;k++){
    const x=254+k,y=119+r(1.5*sin(k*.43))
    rect(x,y,1,16,blue[k%10<6?3:2])
    rect(x,y,1,3,blue[k%10<6?5:4])
    px(x,y,blue[6])
    if(k%8<2)rect(x,y,1,17,teal[4])
    px(x,129,teal[5])
  }
  shelf(250,132,79,5)
  board(256,137,68,6,3)
  for(let k=0;k<21;k++){
    const x=262+k,y=142+r(sin(k*.68)*2)
    rect(x,130,1,y-130,blue[k%9<5?3:2])
    if(k%8<2)rect(x,130,1,y-130,teal[4])
    px(x,y-3,teal[5]);px(x,y-1,blue[5])
    if(k%2)rect(x,y,1,2,linen[4])
  }
}

function foreground(){
  // Three turns of the ferry's spare hawser and a frayed end.
  oval(232,151,23,5,ink)
  for(let j=0;j<3;j++){
    const w=18-j
    for(let i=0;i<190;i++){
      const a=i*PI/95,x=232+cos(a)*w+(j===1?-2:0),y=148-j*3+sin(a)*4
      rect(x,y-1,2,5,oak[1])
      rect(x,y,2,2,oak[5])
      rect(x,y-1,2,1,oak[7])
      if(i%8===2)line(x,y+1,x+1,y-1,oak[3])
      if(i%8===5)px(x,y,oak[6])
    }
  }
  for(let i=0;i<30;i++){
    const x=225-i,y=144+r(cos(i*.21)*4)+r(i*.19)
    rect(x,y,1,4,oak[1]);rect(x,y,1,3,oak[4]);px(x,y,i%3===2?oak[5]:oak[7])
    if(i%4===0)px(x,y+1,oak[6])
  }
  for(let i=0;i<3;i++)line(198,154,193-i,151+i*2,oak[5])
  // Logs and kindling in a low iron basket.
  oval(26,157,34,6,ink)
  const log=(x,y,w,h)=>{
    line(x,y,w,h,oak[0],8)
    line(x,y,w,h,oak[4],6)
    line(x,y-1,w,h-1,oak[6])
    line(x,y-2,w,h-2,oak[5])
    oval(x,y,4,4,oak[1]);oval(x,y,3,3,oak[6])
    oval(x,y,2,2,oak[3]);oval(x,y,1,1,oak[7])
    px(x-2,y-1,oak[8]);px(x+2,y+2,oak[5])
  }
  log(6,137,3,150);log(10,131,16,146);log(18,139,24,149)
  log(33,139,29,150);log(40,134,32,147);log(44,140,41,151)
  log(24,141,45,146);log(9,141,25,147)
  rect(2,144,46,13,blue[1])
  for(let j=0;j<6;j++){
    rect(4+7*j,144,5,13,oak[3])
    rect(4+7*j,145,1,12,oak[6])
    rect(6+7*j,146,1,7,oak[4])
  }
  for(const j of [143,154]){
    rect(1,j,49,4,ink)
    rect(2,j,47,2,blue[3])
    rect(8,j,19,1,blue[2]);rect(29,j,15,1,brass[2])
    for(const x of [5,18,31,44])px(x,j+1,brass[3])
  }
  // A heavy travel trunk in the foreground.
  chest(274,153,68)
  for(let j=0;j<6;j++){
    rect(274+j,153-j,68-j,1,oak[j===5?1:4])
    rect(278+j,153-j,5,1,blue[2])
    rect(317+j,153-j,5,1,blue[2])
  }
  stamp(291,151,`..oggygo
.oyooooo
.og....go
..o....og`)
  rect(286,154,1,14,oak[1]);rect(317,154,4,14,blue[2])
  rect(317,154,1,14,blue[3]);rect(317,154,4,1,brass[3])
  rect(303,158,9,1,oak[1]);rect(289,162,11,1,oak[4])
  stamp(282,155,`...o
..gg
.goggy
.LNNPP
.LLLNN
.LJHHN
..NNPL
..LHHN
..LNNN
..JNLL`)
  // Top corner braces.
  for(let i=0;i<24;i++)for(const j of [-1,1]){
    const x=j<0?0:335-i
    rect(x,23-i,i+1,1,oak[0])
    if(i>3)px(j<0?i-2:337-i,23-i,oak[3])
  }
}
function blaze(t){
  const beat=sin(t*10)+sin(t*7)
  rect(20,111,24,16,flame[0])
  for(let i=0;i<24;i++){
    const a=i*.58
    const h=r(7+3*sin(t*6+a)+1.6*sin(t*12-a)+2*cos(t*4-a*3))
    const x=20+i
    rect(x,126-h,1,h,flame[1])
    rect(x,129-h,1,max(0,h-3),flame[3])
    rect(x,126-r(h*.52),1,r(h*.52),flame[5])
    if(h>7)px(x,126-r(h*.31),flame[6])
  }
  line(23,124,36,127,oak[1],3);line(30,127,41,124,oak[2],3)
  line(23,123,36,126,flame[3]);line(30,126,41,123,flame[4])
  for(let i=0;i<4;i++)rect(23+i*5,111,2,16,ink)
  rect(20,112,24,1,oak[0]);rect(20,126,24,1,oak[0])
  halo(32,121,24,.4+.07*beat,flame[2])
  halo(32,121,11,.22+.03*beat,flame[3])
  // The kettle whistles in two short curls.
  for(let j=0;j<2;j++){
    let last
    for(let i=0;i<17;i++){
      const w=i/17
      const x=r(54+j+sin(-t*3+i*.57+j*.7)*(1+2*w)),y=84-i
      const strength=(1-w)*(.4+.13*sin(t*3-i*.4))
      const n=x+y*width
      pixels[n]=blend(pixels[n],linen[5],strength)
      if(last&&x!==last)pixels[n+(last>x?1:-1)]=blend(pixels[n],linen[5],strength)
      last=x
    }
  }
}
function cabinCat(t){
  // A ship's cat is asleep in the captain's bunk.
  const lift=r(sin(t*2.15)*.55)
  const time=t%19
  const watch=time>10.7&&time<12.1
  const twitch=sin(t*2.2)>.95||watch
  oval(300,130,20,3,oak[0])
  oval(305,123+lift,12,7,oak[2])
  oval(305,122+lift,11,6,oak[6])
  oval(305,120+lift,10,4,oak[7])
  rect(300,121,8,8,oak[7])
  oval(305,123+lift,6,3,oak[8])
  stamp(299,117+lift,`..5...5...5
..65..65.65
...5..65..5
..65...5
...5`)
  stamp(284,116,`..............4
.5...........64
.66...8777..674
.76787777887754
.76765776566754
.68775775777865
.67777777777765
.77777999777765
.788889NN988865
.7NNNNNNNNNNNN5
..PNNNNNNNNNNP
..PPLLN#NLLPPL
...PNNNLNNNNP
....PNNNNNNP
...PNPPP...NNNP`)
  if(watch)stamp(287,124,`#yyy....yyy#
.#gg....#gg`)
  else stamp(287,124,`#...#..#...#
.###....###`)
  if(twitch){
    px(285,115,oak[7]);px(286,116,oak[8])
  }
  rect(287,130,5,2,linen[5]);rect(294,130,4,2,linen[5])
  px(288,131,linen[3]);px(290,131,linen[3]);px(295,131,linen[3])
  for(let i=0;i<=15;i++){
    const x=315-i,y=124+r(sin(i*.13)*5+sin(t*2-i*.17)*i*.055-(watch?i*.23:0))
    rect(x,y,2,4,oak[2])
    rect(x,y,2,3,i>12?linen[5]:i%5<2?oak[5]:oak[7])
    px(x,y,i>12?linen[6]:oak[8])
  }
}
// A stowaway scouts the rug once in a while. The cat is almost awake.
function mouse(t){
  const q=t%19-7
  if(q<0||q>=4.4)return
  const f=min(1,q*.72,(4.4-q)*1.52)
  const x=r(167+33*f),y=150-(f<1?r(1+sin(24*t)):0)
  const flip=q>3.7
  const k=flip?1:-1
  for(let i=0;i<=9;i++)px(x+k*(3+i),y-r(sin(i*.56)*1.5),linen[2])
  oval(x,y+1,7,1,oak[1])
  stamp(x+6*k,y-8,`.......ubu
......uLLb
...miiummm
..mmsiiiimu
.bmimuuumm#u
.bmmmuubmiiup
..uubbububb
...L....L`,flip)
}
function bunting(t){
  // Short lengths of signal cloth and twine stir in the draught.
  const path=x=>r(6+14*sin((x-89)*PI/156)+.7*sin(t*2-x*.086))
  let prev=path(89)
  for(let x=90;x<=245;x++){
    const y=path(x)
    line(x-1,prev,x,y,oak[0])
    if(x%4!==0)px(x,y-1,oak[5])
    prev=y
  }
  const flags=[teal,red,brass,blue,red,teal,brass]
  for(let j=0;j<7;j++){
    const x=113+18*j,y=path(x)
    const c=flags[j]
    for(let i=0;i<=(j%2?9:10);i++){
      const w=j%2?4:5-r(i*.44)
      const a=x+r(sin(t*1.7-j*.76)*i*.17)
      rect(a-w,y+i,2*w+1,1,c[0])
      if(w>0)rect(a-w+1,y+i,2*w,1,c[i<2?2:3])
      if(w>=2)rect(a-w+1,y+i,2,1,c[4])
      if(i===4&&j%2===0)rect(a-w+1,y+i,2*w,1,c[1])
      if(j%2===1&&i>1&&i<8){
        const w=3-abs(4-i)
        rect(a-w,y+i,w*2+1,1,c[5])
      }
    }
  }
}
function oilLamp(t){
  const sway=sin(t*1.45)
  const x=99+r(sway*2),y=39
  // Chain and weight.
  for(let j=0;j<6;j++){
    const u=99+r(sway*j*.28)
    const v=11+3*j
    rect(u-1,v,3,4,oak[1]);rect(u-1,v,2,3,oak[5]);px(u,v+1,brass[4])
  }
  halo(x,y,32,.32,flame[3])
  oval(x,y+4,12,9,oak[0])
  oval(x,y+4,11,8,brass[2])
  oval(x,y+4,10,8,flame[3])
  oval(x,y+4,8,8,flame[4]);oval(x,y+5,6,6,flame[5])
  oval(x,y+5,4,4,flame[6])
  stamp(x-13,y-13,`...........ogggo
..........ogyyggo
.........noooyooon
.........ccooooocc
........nggogogoggn
........ncocgcgoccn
.......noggggyggggon
......noyygggyggggcon
.....noygygggggggggcon
....noccggcggcggcggccon
..noccggggggggcgcggcccoon
.noooocggggggggggggccoooon
nooyyyyllyllyllyyyllyygggon
.nnnnaaaaaaaaaaaaaaaaannnn`)
  for(const j of [-1,1]){
    line(x+7*j,y,x+6*j,y+11,brass[2])
    line(x+8*j,y+1,x+7*j,y+10,brass[4])
  }
  rect(x-9,y+10,19,3,oak[1])
  rect(x-9,y+10,19,1,brass[4]);rect(x-6,y+12,13,2,brass[1])
  stud(x,y+13)
  halo(x,y+5,22,.46+.02*cos(t*7),flame[3])
  halo(x,y+5,11,.49,flame[5])
  // Warm specks of dust near the lamp.
  for(let i=0;i<14;i++){
    const u=r(x-31+i*17%57+3*sin(t*.63+i))
    const v=r(22+(i*47+t*3)%62)
    const k=u+v*width
    if(k>0)pixels[k]=blend(pixels[k],linen[6],.38+.3*cos(t*1.7+i))
  }
}
function lamplight(){
  for(let y=0;y<168;y++)for(let x=0;x<336;x++){
    const n=x+y*width,c=pixels[n]
    if(!c)continue
    const vignette=.31*((x-163)**2/31500+.22*(y-77)**2/7500)
    const amber=max(0,1-((x-99)**2+(y-44)**2)/7300)**2
    const fire=max(0,1-((x-32)**2+(y-121)**2)/3100)**2
    const fill=max(0,1-((x-235)**2+(y-92)**2)/10000)
    const sunlight=max(0,1-((x-150)**2+(y-67)**2)/6900)
    const ray=y>87&&abs(x-146+(y-70)*.55)<29?.135:0
    const warmth=amber*.65+fire*.94+fill*.19+sunlight*.23+ray+max(0,1-abs(x-305)*.016)*.18
    const light=.81-vignette
    const red=min(255,r((c&255)*(light+warmth)+warmth*16))
    const green=min(255,r((c>>8&255)*(light+warmth*.79)+warmth*9))
    const blue=min(255,r((c>>16&255)*(.79+warmth*.38)+vignette*13+2))
    pixels[n]=(0xff000000|red|green<<8|blue<<16)>>>0
  }
}

const mugPaint={...palette,b:enamel[1],u:enamel[2],m:enamel[3],i:enamel[4]}
// The small things on the hook rail and the mug on the table have a
// second, smaller drawing for this view. Their inventory icons stay crisp.
function mounts(bits,t){
  if(bits&1){
    line(26,34,23,38,brass[3]);line(26,34,28,38,brass[2])
    stamp(20,37,`.###########
.#BBCCCCCCB#
.#EDEDEEDEC#
.#NlPllPlLB#
.#DDEDDDDBC#
.#BDDCDDDCB##
#CEDDDDDDDCB##
#EDDPlDlPDC#DB#
#ECDDlllDCCBDD#
#EDDlllllDCDDDB#
#EDDDlllDDDDDC#
#EDDlDlDlDCDB#
#EDDDDDDDCCB#
#CEDDDDDDCB#
.#DEDDCCCB#
..#BBCCBB#
...######`)
  }
  if(bits&2){
    line(54,35,56,40,brass[4]);line(55,35,58,40,brass[2])
    stamp(44,37,`...........#ss#
..........#s##s#
........##isi##
.......#fsiiiu#
......#wssuiisu#
.....#wsiuiiusu#
....#fsi##uiibu#
...#fsi##misub#
..#fsiimmsimb#
.#fsiiumuubb#
#fsiimm#####
.#iimm#
..#ub#
...##`)
    if(sin(t*2)>.8)gleam(57,42,1,silver[6])
  }
  if(bits&4){
    oval(109,106,11,2,oak[3])
    stamp(99,93,`......#########
.....#wwwwwwwww#
.....wi4333333iw
..###bssffffffsb#
.#isiuimisimmubb#
#im#suimiiwiuubb#
#iu.#uimuwfwmuub#
#iu.#uimumwimuub#
#iu.#uimuwfwmuub#
.#im#uimwwwwwmub#
..#suuiimimiuuub#
...##umiiimmuub#
.....#bumummbb#
......########`,false,mugPaint)
    for(let j=0;j<6;j++){
      const n=width*(91-j)+110+r(1.4*sin(t*3-j*.92))
      pixels[n]=blend(pixels[n],linen[6],.58-j*.06)
    }
  }
  if(bits&8)rect(273,81,26,2,ink)
  if(bits&16)oval(307,109,13,1,oak[1])
  if(bits&32){
    oval(69,130,13,2,oak[1])
    halo(70,121,28,.28+.045*cos(t*6),flame[3])
  }
  if(bits&64)oval(91,88,9,1,oak[1])
  if(bits&128){
    oval(191,106,13,2,oak[3])
    for(const j of [-1,1]){
      line(193,97,193+j*5,106,oak[0],3)
      line(193,97,193+j*5,106,brass[3])
      px(193+j*5,106,brass[5])
    }
  }
  if(bits&256){
    line(307,21,303,27,brass[3]);line(307,21,311,27,brass[2])
  }
}

// The shelves, charts and windows are stationary. The sea rises and falls
// gently outside. A whole-pixel translation preserves the painted detail.
const slots=[[26,45],[54,44],[109,98],[286,71],[307,98],[70,118],[91,76],[190,98],[307,37]]
let room,skyLayer,interior
export function drawCabin(g,t,bits,focus=-1){
  if(!room){
    room=panel(336,168)
    skyLayer=new Uint32Array(336*168)
    interior=new Uint32Array(336*168)
    seed=0
    target(skyLayer,336,168)
    skyBack()
    target(interior,336,168)
    seed=3
    woodwork();beams();stove();helm();bunk();table();chest(53,131,34);foreground();lamplight()
  }
  target(room.buf,336,168)
  pixels.set(skyLayer)
  seed=734
  outside(t)
  const bob=r(sin(t*1.42)*.75)
  if(bob)pixels.copyWithin(18*336,(18+bob)*336,(89+bob)*336)
  for(let i=0;i<interior.length;i++)if(interior[i])pixels[i]=interior[i]
  blaze(t);cabinCat(t);mouse(t);bunting(t);oilLamp(t)
  if(slots[focus])halo(...slots[focus],27,.32+.07*sin(t*4),brass[5])
  mounts(bits,t)
  room.g.putImageData(room.image,0,0)
  for(let i=3;i<9;i++)if(bits&(1<<i))drawFind(room.g,i,...slots[i],t)
  if(slots[focus]){
    const [x,v]=slots[focus]
    const y=v+(bits&(1<<focus)?(focus<3?-13:-17):0)+r(sin(t*4))
    const c=room.g
    for(let j=-5;j<=5;j++){
      const w=[5,2,1,1,0,0][abs(j)]
      c.fillStyle='#271323'
      c.fillRect(x-w-1,y+j,2*w+3,1)
      c.fillStyle='#ffc54a'
      c.fillRect(x-w,y+j,2*w+1,1)
      c.fillStyle='#ffffdb'
      if(abs(j)<3)c.fillRect(x-r(w*.6),y+j,2*r(w*.6)+1,1)
    }
    c.fillStyle='#ffe5a0'
    for(let j=0;j<3;j++){
      const a=t*1.25+j*2.09
      c.fillRect(r(x+cos(a)*8),r(y+sin(a)*5),1,1)
    }
  }
  g.drawImage(room.canvas,0,0)
}
