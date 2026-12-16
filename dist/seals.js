// Bellglass Reef. Storm grey, milk and coffee coats pick up warm reflected
// light from the beach. Each pup also has its own markings and earless tuft.
const {sin,cos,abs,round:r,max,min,PI,floor,sqrt}=Math
function colors(string){
  return string.split(' ').map(hex=>{
    const n=parseInt(hex,16)
    return (0xff000000|(n&255)<<16|n&65280|n>>16)>>>0
  })
}
const coats=[
  colors('4b3343 78535a a97668 c99579 e8b888 f9d9a3 ffefc6 fffff0'),
  colors('382333 5d3840 795053 936a5e b18570 d1a488 e8c2a1 ffedcc'),
  colors('16192e 22293f 2c3b55 37506a 506f86 7597a6 91b8c0 d3f4ed'),
  colors('1d1d33 343243 4d4756 645e69 797988 9b9da8 b6c0c1 deeee2')
]
const [ink,eye,iris,dot,pink,coral,cocoa,biscuit,buff,milk,white,salt,sea,teal]=colors('100f20 21182c 754336 915246 e99777 ffbea5 a57660 e6ae82 fbd9a6 fff1ce fffff5 c2fff6 297d90 64e0d3')
const marks={'#':ink,k:eye,o:iris,d:dot,p:pink,c:coral,a:cocoa,b:biscuit,h:buff,m:milk,w:white}
const W=80,H=64,X=40,Y=45,O=Y*W+X
const work=new Uint32Array(W*H),top=new Int8Array(W),bottom=new Int8Array(W)
function px(x,y,c){ work[O+r(x)+r(y)*W]=c }
function box(x,y,w,h,c){
  let n=O+r(x)+r(y)*W
  for(let j=0;j<h;j++,n+=W)work.fill(c,n,n+w)
}
function stamp(x,y,s){
  let i=0,j=0
  for(let k=0;k<s.length;k++){
    const ch=s[k]
    if(ch==='\n'){j++;i=0;continue}
    if(marks[ch])px(x+i,y+j,marks[ch])
    i++
  }
}
// Upper and lower contours close around the spine and neck as the seal
// sits up. One continuous coat lets the shoulders bunch during a shuffle.
function section(x,y,w,h){
  for(let i=-w;i<=w;i++){
    const k=X+r(x)+i,d=h*sqrt(1-(i/(w+.28))**2)
    top[k]=min(top[k],r(y-d));bottom[k]=max(bottom[k],r(y+d))
  }
}
function render(pixels,step,id,heading,move,swim,trust,adult,happy){
  const coat=coats[adult?3:id]
  Object.assign(marks,coat)
  work.fill(0);top.fill(100);bottom.fill(-100)
  const phase=PI*step/32,breath=sin(3*phase),beat=8*phase
  const s=adult?1.55:1,ax=heading*PI/8,dx=cos(ax),dy=sin(ax)
  const at=(u,v,z)=>[s*(u*dx-v*dy),s*(.56*(u*dy+v*dx)-z)]
  // Rear, open the flippers, then three quick claps before settling.
  const clapping=happy&&!swim&&move<.5
  const act=clapping?step-20:-1
  const pose=max(0,min(1,act/5,(24-act)/5))
  // The coffee pup flops onto its back on open sand, kicking its feet
  // and tipping its muzzle up before rolling over to look at the keeper.
  const rolling=id===1&&dx>.66&&dy>=-.45
  const roll=rolling?([0,.03,.1,.17,.29,.46,.7,.92,1,1,.94,.91,.96,1,1,.95,.88,.93,1,.78,.56,.33,.18,.06][act]||0):0
  const rear=rolling?0:pose
  const clap=rolling?0:adult?
    [0,0,.15,.33,.72,1,1,.86,.47,.21,.09,.18,.42,.8,1,1,.89,.64,.41,.14,0][act-1]||0:
    [0,.12,.62,1,1,.46,.12,.18,.84,1,1,.3,.14,.45,1,1,.7,.3,0][act-3]||0
  const look=ax+(PI*.5-ax)*pose
  const fx=cos(look),fy=sin(look)
  const blink=step===4||step===5||step===48||clap>.78
  const sniff=step>=50&&step<=58?sin((step-50)*PI*.25):0
  // Hand-timed gather, spring, follow through and contact.
  const gather=[.1,.48,.87,1,.43,.1,0,0][step&7]*move
  const reach=[-.8,-1,-.52,0,.67,1,.4,-.36][step&7]*move
  const sit=swim?0:min(1,trust+rear)*(1-.72*move)
  const tail=-8+(swim?0:gather*1.8+roll*.5)
  const rump=swim?-5+move*sin(phase*5)*1.8:3.4+gather+roll*1.5
  const neck=swim?-2.7:4.7+.33*breath+gather
  const nose=swim?5.6:6-1.6*sit-1.2*rear+reach+4*roll
  const lift=swim?5.8+1.1*sin(phase*4)+1.1*trust+dy*2.7:
    7.8+4.8*sit+3.9*rear+clap+.5*breath+sniff*.6+1.4*gather
  const [hx,hy]=at(nose,0,lift+(adult?-1.3:0))
  const headX=r(hx+rear*sin(beat)*1.25),headY=r(hy+(lift-6.9+cos(beat)*.6)*roll)
  function paddle([x,y],[u,v],width,back){
    const a=u-x,b=v-y,d=Math.hypot(a,b)||1
    for(let k=0;k<=16;k++){
      const f=k/16
      const w=width*(.48+sin(PI*f*.83)*.6)
      for(let j=-w;j<=w;j+=.48){
        const t=f-(k>12?abs(j/w)*.095:0)
        let c=j<-.66*w?5:j<-.15*w?4:j<w*.4?3:1
        if(back)c=max(0,c-1)
        if(k>10&&j>.1&&j<.58)c=1
        if(k>=15&&id===2&&!adult)c=6
        if(j<=-w||j>=w-.5||k===16)c=0
        px(x+a*t-b*j/d,y+b*t+a*j/d,coat[c])
      }
    }
  }
  function rearFlippers(){
    const flick=(sin(beat*.5)+1)*.65+clap+move*1.3
    const twist=sin(beat)*move*2
    for(let j=-1;j<=1;j+=2){
      const z=swim?-5+move*7*sin(phase*5-.8):2.5+flick-j*1.6+roll*(3.8+j*3*sin(beat))
      const tip=at(tail-6.6+j*.9,j*4+twist,z)
      paddle(at(tail+1,j*1.6,rump),tip,s*2.1,j<0)
    }
  }
  function coatBody(){
    for(let i=0;i<=12;i++){
      const f=i/12
      const w=2+3.6*sin(f*PI*.74)
      section(...at(tail+(tail*-1+3)*f,0,rump+(neck-rump)*f),r(s*w),s*w*.96+(swim?sin(f*PI)*1.2:0))
    }
    for(let j=0;j<=6;j++){
      const f=j/6
      section(...at(3+(nose-3)*f,0,neck+(lift-5.4*roll-neck)*f),r(s*(5.5-1.2*f)),s*4.4)
    }
    for(let i=0;i<W;i++){
      const h=bottom[i]-top[i]
      if(h<0)continue
      const x=i-X
      for(let j=0;j<=h;j++){
        const t=j/(h+1)
        const c=t<.08?6:t<.28?5:t<.47?4:t<.63?3:t<.78?2:t<.92?1:0
        px(x,top[i]+j,coat[swim?max(0,c-1):c])
      }
    }
    // Freckles are anchored to the flank. The adult has irregular rosettes.
    for(const [u,v,z,w] of [[-7,2,4,1],[-5,1,4.5,2],[-3,2,4.8,1],[-1,1,5,2],[1,2,4.3,1],[-3,4,3.5,2],[2,4,3.2,1]]){
      const [x,y]=at(u,v,z+1.1+gather-(swim?6:0))
      const k=X+r(x)
      if(y<top[k]+1||y>bottom[k]-1)continue
      if(adult){
        if(w===2)stamp(x-1,y-1,`.22
101
.14`)
        else stamp(x,y,`13
.6`)
      }else if(id!==0)px(x,y,coat[id===1?2:6])
    }
    if(adult&&dy<-.24){
      for(const [u,v,h,w] of [[-2,-3,6,1],[-1,2,8,3],[0,-3,9,2],[1,-.6,7,1],[3,1.7,9,1],[4,-1.3,10,2]]){
        const [x,y]=at(u,v,h+gather-(swim?7:0)),i=X+r(x)
        if(y<top[i]+1||y>bottom[i]-2)continue
        if(w===3)stamp(x,y,`12
015
.5`)
        else box(x,y,w,1,coat[1])
      }
    }
    if(swim)return
    if(roll>.17){
      const width=r(6.4*roll),axisY=r(-5-3*roll)
      for(let i=-width;i<=width;i++){
        const q=i/(width+1),d=r(3.8*sqrt(1-q*q))
        for(let j=-d;j<=d;j++){
          const x=i+2,y=r(axisY+j+dy*x*.55),k=X+x
          if(y<=top[k]||y>bottom[k]-1)continue
          px(x,y,j<-d*.5?milk:j<d*.36?buff:j<d*.85?biscuit:coat[4])
        }
      }
      return
    }
    const cx=headX+fx*2*s,cy=headY+2
    const [bx,by]=at(3.8,1,2.4)
    const width=dy<-.1&&!rear?0:(3.2+.6*fy)*s
    for(let j=0;j<=by-cy;j++){
      const f=j/(by-cy+1)
      const x=r(cx+(bx-cx)*f),y=r(cy+j)
      const d=r(width*(.79-.58*f*f+.24*sin(f*PI)))
      for(let k=-d;k<=d&&d>0;k++){
        const n=x+k+X
        if(y>=bottom[n]-1||y<top[n])continue
        const q=abs(k)/d+.15*sin(k*3+j)
        px(x+k,y,f>.83||q>.86?coat[4]:f>.64||q>.65?biscuit:f<.36?milk:buff)
      }
    }
  }
  function arm(j){
    if(swim)return
    const [x,y]=at(3,3.1*j,4+1.9*rear)
    const [u,v]=at(.8+4*reach,8*j,.6+gather*2.6)
    if(roll){
      const ax=x+(1.4+j*1.4-x)*roll
      const ay=y+(-5.8+j*2.3-y)*roll
      const tu=u+(.3+j*1.9+2.5*cos(beat)-u)*roll
      const tv=v+(-14+j*2.5+1.6*sin(beat)-v)*roll
      paddle([ax,ay],[tu,tv],2,j<0)
      return
    }
    const ox=headX+j*s*4.7
    const oy=headY+s*11
    const tx=headX+j*(.55+11*(1-clap))*s
    const ty=headY+s*(7.4+(1-clap)*.3)
    paddle([x+(ox-x)*rear,y+(oy-y)*rear],[u+(tx-u)*rear,v+(ty-v)*rear],s*(2.2+rear*.45),j<0&&rear<.5)
  }
  function head(){
    const x=headX,y=headY
    if(adult){
      stamp(x-9,y-8,`......6777766
....67777766666
...6776666665665
..676665665655555
.67656666655555444
.665555555544444443
6656555545544444433
6555545544444433333
5444444444443333332
5444444444333333322
.44444333333333222
.34433333333322222
..333333332222222
...3222222222111
.....222211111
.......11111`)
      stamp(x-7,y-5,`.24
212.2
.24`)
      stamp(x+3,y-5,`4.23
..3`)
    }else{
      stamp(x-7,y-6,`.....677766
...677777666
..67767666665
.6766666655555
.6656555555554
665555555544544
654555555544443
554445444444443
544444444444333
.4444443333332
.3433333332222
..32222222221
....2211111`)
      if(id===0)stamp(x-3,y-7,`.7..7
67777`)
      if(id===1)stamp(x-4,y-5,`33...3
.43.3`)
      if(id===2)stamp(x-1,y-6,`.7
676
.6`)
    }
    if(roll>.46){
      if(roll<.78){
        stamp(x-5,y-4,`..2w#
..2#k.hmh
..22.hm#mh
....hm#hmh
.....hhko
.2#...ham
.2k#.2bh
..pp22`)
      }else{
        stamp(x-4,y-5,`....323
...#wk3.h
...##3.hm
...2.hmmhh
....hmo#mh
....hk##mh
....hmo#mh
...2.hmmhh
...#w3.hm
...##k3.h
....323`)
      }
      return
    }
    if(fy<-.83)return
    const profile=fy<.04,far=fx>.65
    const shift=r(fx*(adult?5:3))
    const eyes=y+r(fy*1.2)-1
    const eyeX=x+shift
    if(fy<-.42){
      box(x+(adult?8:6),eyes,2,2,ink)
      px(x+(adult?9:7),eyes,white)
      return
    }
    for(let j=-1;j<=1;j+=2){
      if(j===1&&profile)continue
      const ex=eyeX+(far?(j<0?-2:3):j*(adult?5:4))
      if(id===1&&!adult)stamp(ex-2,eyes-2,`.233
23332
32332
.333`)
      if(blink){
        box(ex-1,eyes,3,1,ink)
        px(ex,eyes+(clap>.78?-1:1),ink)
      }else{
        stamp(ex-1,eyes-1,`.##
#w#
#ko
.k`)
      }
      if(!adult&&id!==2)box(ex-1,eyes+2,3,1,pink)
    }
    const nx=eyeX+r(fx*(adult?3:1)),ny=eyes+2
    if(adult)stamp(nx-6,ny-1,`...hmm.mmh
..hmmmmmhhh
.hhmmmmmhhhb
.hmmmmmmhhhb
..hmmmmhhhb
...bhhhhhb
....bbbbb`)
    else stamp(nx-4,ny,`.hmm.mmh
hmmmmmmmh
hmmmmmmmh
.bhmmmmh
..bhhhb`)
    stamp(nx-1,ny,`###
.#`)
    if(clap>.66||happy&&step>=52&&step<56)stamp(nx-2,ny+2,`#kkk#
.#p#
..c`)
    else stamp(nx-2,ny+2,`o.o.o
.oko`)
    for(let j=-1;j<=1;j+=2){
      if(j===1&&profile)continue
      const start=adult?4:3
      px(nx+j*start,ny+1,cocoa)
      px(nx+j*(start+1),ny+2,biscuit)
      for(let n=0;n<3;n++){
        px(nx+j*(n+start+1),ny+1-(n>>1),milk)
        px(nx+j*(n+start+1),ny+3+(n>>1),buff)
      }
    }
  }
  if(dy>=0)rearFlippers()
  if(dy<-.6&&pose<.5)head()
  if((dy<.35||roll)&&rear<.5)arm(-1)
  coatBody()
  if(dy<0)rearFlippers()
  if(dy>=-.6||pose>=.5)head()
  if(!roll&&(dy>=.35||rear>=.5))arm(-1)
  arm(1)
  // The thin waterline cuts into the coat. Concentric broken highlights
  // echo the little ripples around the tide pools.
  pixels.fill(0)
  for(let i=0;i<work.length;i++){
    if(swim&&floor(i/W)-Y>r(s*1.7))continue
    pixels[i]=work[i]||((work[i-1]||work[i+1]||work[i-W]||work[i+W])?ink:0)
  }
  if(swim){
    for(let j=-1;j<=1;j+=2){
      const w=r(s*(14+sin(phase*4)*1.6))
      for(let x=-w;x<=w;x++){
        const f=(x+w)/(2*w)
        const y=r(j*(1+3*sin(f*PI))*s)
        const n=O+x+y*W
        if(j<0&&pixels[n])continue
        const foam=sin(f*13+phase*5+j)
        if(foam>-.25)pixels[n]=foam>.85?salt:teal
        if(foam<-.48)pixels[n+W]=sea
      }
    }
    for(let x=-r(15*s);x<=r(15*s);x++){
      const n=O+x+r(s*1.7)*W
      if(!pixels[n])continue
      const crest=sin(x*.7+phase*6)
      pixels[n]=crest<.2?sea:crest>.87?salt:teal
      if(crest>.5)pixels[n-W]=teal
    }
  }
}
const frames=new Map()
let image,pixels
function bake(k,...args){
  let frame
  if(frames.size<64){
    const canvas=document.createElement('canvas')
    canvas.width=W;canvas.height=H
    const g=canvas.getContext('2d')
    if(!image){
      image=g.createImageData(W,H)
      pixels=new Uint32Array(image.data.buffer)
    }
    frame={g,canvas}
  }else{
    const prev=frames.keys().next().value
    frame=frames.get(prev)
    frames.delete(prev)
  }
  render(pixels,...args)
  frame.g.putImageData(image,0,0)
  frames.set(k,frame)
  return frame
}
export function drawSeal(g,x,y,t,{id=0,face=0,move=0,swim=false,trust=0,adult=id===3,happy=false}={}){
  const dir=r(Math.atan2(sin(face),cos(face)*.56)*8/PI)
  const flip=abs(dir)>4,heading=flip?(dir<0?-8:8)-dir:dir
  const speed=max(0,min(4,r(move*4))),sit=max(0,min(6,r(trust*6)))
  const name=adult?3:id%3
  const step=floor(t*12+id*17)&63
  const k=[step,name,heading,speed,sit,+!!swim,+!!happy].join('/')
  const frame=frames.get(k)||bake(k,step,name,heading,speed*.25,swim,sit/6,adult,happy)
  if(flip){
    g.save()
    g.translate(r(x),r(y))
    g.scale(-1,1)
    g.drawImage(frame.canvas,-X,-Y)
    g.restore()
  }else g.drawImage(frame.canvas,r(x)-X,r(y)-Y)
}
