// Gullhaven. Coordinates below are measured directly on the field sprites
// at the foot of each building, after projection and mirroring.
const {PI,abs,max,min,sin,cos,asin,floor,round,sqrt}=Math
const tau=2*PI
const sat=x=>max(0,min(1,x))
const fract=x=>x-floor(x)
const blend=(a,b,k)=>{
  const r=(a>>16),g=(a>>8)&255,u=a&255
  return (r+round(((b>>16)-r)*k))<<16|(g+round((((b>>8)&255)-g)*k))<<8|u+round(((b&255)-u)*k)
}
let pixels,width,origin
function dot(x,y,c,a=1){
  if(a<=0)return
  const k=4*(origin+round(x)+round(y)*width),alpha=pixels[k+3]
  if(alpha&&a<1){
    const old=alpha/255*(1-a)
    c=blend(c,pixels[k]<<16|pixels[k+1]<<8|pixels[k+2],old/(old+a))
    a+=old
  }
  pixels[k]=c>>16;pixels[k+1]=(c>>8)&255;pixels[k+2]=c&255;pixels[k+3]=round(a*255)
}
function hash(x,y){
  const n=Math.imul(x*317+y*1751,0x7ab12b7f)
  return ((n^(n>>>16))&255)/255
}
function span(y,rows){
  for(let i=1;i<rows.length;i++){
    const [v,l,r]=rows[i]
    if(y>v)continue
    const [u,a,b]=rows[i-1],k=(y-u)/(v-u)
    return [round(a+(l-a)*k),round(b+(r-b)*k)]
  }
}
// Each animation is drawn into narrow strips when seen for the first time.
function layer(x,y,w,h,count,seconds,paint){
  return {x,y,w,h,count,seconds,paint,cache:[]}
}
function show(g,x,y,t,l){
  const {w,h,count,seconds,cache}=l
  const id=floor(fract(t/seconds)*count)%count,row=id>>3,col=id&7
  let strip=cache[row]
  if(!strip){
    const c=document.createElement('canvas')
    c.width=w*8;c.height=h
    strip=cache[row]={c,ctx:c.getContext('2d'),mask:0}
  }
  if(!(strip.mask&1<<col)){
    const image=strip.ctx.createImageData(w,h)
    pixels=image.data;width=w;origin=-l.y*w-l.x
    l.paint(id/count)
    pixels=null
    strip.ctx.putImageData(image,w*col,0)
    strip.mask|=1<<col
  }
  g.drawImage(strip.c,w*col,0,w,h,round(x)+l.x,round(y)+l.y,w,h)
}

// The rim, axle, stone pier and moss are all part of the existing mill.
// Three hand-traced silhouettes let the moving parts turn behind them.
const rim=[
  [-58,-36,-32],[-56,-41,-27],[-51,-45,-23],[-44,-47,-19],
  [-38,-47,-18],[-33,-46,-18],[-29,-45,-18],[-25,-43,-18],
  [-22,-39,-19],[-20,-37,-20]
]
const pier=[
  [-42,-36,-34],[-40,-38,-31],[-37,-39,-30],[-35,-40,-29],
  [-31,-41,-29],[-27,-42,-29],[-26,-47,-28],[-23,-54,-28],
  [-22,-55,-24],[-20,-55,-20]
]
const buckets=[
  [-63,-29,-20],[-61,-25,-16],[-58,-21,-12],[-55,-19,-10],
  [-52,-17,-8],[-49,-15,-6],[-44,-13,-4],[-40,-12,-3],
  [-35,-11,-3],[-30,-11,-3],[-25,-11,-3],[-21,-12,-4],[-17,-13,-6],[-15,-14,-7]
]
function timbers(f){
  const arms=[]
  for(let i=0;i<8;i++){
    const a=tau*(i+f)/8
    const x=17.6*cos(a)+1.5*sin(a),y=2.4*cos(a)+22.6*sin(a)
    const d=sqrt(x*x+y*y)
    arms.push([x/d,y/d,d])
  }
  for(let y=-58;y<=-20;y++){
    const [a,b]=span(y,rim),[l,r]=y<-42?[1,0]:span(y,pier)
    for(let x=a;x<=b;x++){
      if(x>=l&&x<=r)continue
      const u=x+33.4,v=y+38.6
      const cover=(x===a||x===b)?.72:1
      const noise=hash(x,y)
      let c=blend(0x090f15,0x1b2525,.37+.34*sin(.64*u+.18*v)+noise*.24)
      c=blend(c,0x2d231f,sat((u-v+9)*.012))
      for(let i=0;i<8;i++){
        const arm=arms[i],dx=arm[0],dy=arm[1],length=arm[2]
        const p=u*dx+v*dy
        if(p<0)continue
        const cross=dx*v-dy*u,d=abs(cross)
        if(d>2.5)continue
        const k=1.84-.25*abs(dx)
        const lit=cross*(.84*dx+.46*dy)<0
        let wood=blend(0x563324,0x905c39,sat(.3+noise*.22+dx*.33-dy*.21))
        if(lit)wood=blend(wood,0xcb9354,sat((d-.18)*.86))
        else wood=blend(wood,0x372420,sat(d-.13))
        const shadow=sat((p/length-.67)*2.1)+sat((7-p)*.2)
        wood=blend(wood,0x331e18,min(.7,shadow))
        c=blend(c,wood,sat(k+.55-d))
      }
      dot(x,y,c,cover)
    }
  }
  // Exposed paddles. Their apparent vertical spacing compresses as
  // each blade rolls over the crown of the wheel.
  for(let y=-63;y<=-15;y++){
    const [a,b]=span(y,buckets)
    for(let x=a;x<=b;x++){
      const u=(x-a)/(b-a),q=(y+37.8+2.15*u)/26
      const turn=asin(max(-1,min(1,q)))
      const gap=tau/16*26*max(.39,cos(turn))
      const d=(fract(turn*16/tau-2*f+.5)-.5)*gap
      const noise=hash(x,y)
      let c=blend(0x171719,0x46312b,sat((-y-26)/43))
      c=blend(c,0x182b2e,sat((y+55)/28)*.62)
      c=blend(c,0x0d1316,sat(d*.48)*.63)
      const shade=sat((y+52)/38)
      let oak=blend(0xd9a259,0x915632,shade)
      if(d<0)oak=blend(oak,0xffde94,.81-shade*.3)
      else oak=blend(oak,0x65321e,sat(d*.6))
      oak=blend(oak,0x422a23,noise*.13+abs(u-.42)*.34)
      if(y>-25)oak=blend(oak,0x529294,(y+25)*.032)
      c=blend(c,oak,sat(1.78-abs(d)))
      dot(x,y,c,x===a||x===b?.83:1)
    }
  }
  // The top edge of each bucket briefly catches the sea light. A
  // loose bead leaves the rim and overtakes the next descending blade.
  for(let j=-4;j<3;j++){
    const h=j+2*f
    if(h<-1||h>2.5)continue
    const y=round(-40+26*sin(h*tau/16))
    const [a,b]=span(y,buckets)
    const k=sat(h+1)*sat(2.5-h)
    const x=round(a+(b-a)*.74)
    dot(x,y-1,0xffeda6,k*.67)
    dot(x+1,y-1,0xb1efdd,k*.88)
    dot(x-1,y,0x84caca,k*.6)
    const z=h-.27
    if(z>0&&z<1.3){
      const q=-38+15*z+3*z*z
      dot(x,q,0x70bfca,.62)
      dot(x,q+1,0xb6e7d8,.77)
    }
  }
  for(let j=0;j<8;j++){
    const a=tau*(f+j)/8
    const x=round(-33.2+17.9*cos(a)+1.8*sin(a)),y=round(-38+2.3*cos(a)+22.3*sin(a))
    if(y>-25&&x<-19)continue
    dot(x,y,0x39211d,.8);dot(x,y-1,0xc39b6f,.72)
  }
}
function spill(f){
  // The threads of water lead into the two splashes already on the sill.
  for(let i=0;i<2;i++){
    const x=i?-3:-13,y=i?-19:-16
    const b=i?-9:-6
    for(let j=y;j<=b;j++){
      const phase=fract((j-y)*.185-f*7+i*.44)
      const k=x+round(.43*sin(phase*tau)+.16)
      dot(k-1,j,0x5ba9aa,.39)
      dot(k,j,blend(0x60969a,0xbde6d2,phase),.38+.46*phase)
      if(phase>.76)dot(k+1,j,0xb7eee5,.55)
    }
    for(let j=0;j<4;j++){
      const h=fract(f*3+j*.25+.13*i)
      const u=x+(j%2?1:-1)*(1+2*h)
      dot(u,b+1-10*h*(1-h),0xa6e1d3,.8-h*.5)
    }
    for(let j=0;j<7;j++){
      const h=fract(f*4+j*.46+.12*i)
      dot(x-3+j,b+(j%2),blend(0x398788,0xe4ffef,h),.75)
    }
    const k=fract(f*2+i*.33)
    dot(x-2-k*3,b+1+k*2,0x8addd4,.73-.55*k)
    dot(x-1-k*3,b+1+k*2,0xaffff0,.53-.43*k)
  }
}
const wood=layer(-56,-66,58,56,48,1.92,timbers)
const water=layer(-22,-22,28,23,48,1.92,spill)

function wash(x,y,w,h,c,strength){
  for(let i=-h;i<=h;i++){
    const b=1-i*i/(h*h)
    for(let j=-w;j<=w;j++){
      const a=b-j*j/(w*w)
      if(a>0)dot(x+j,y+i,c,a*a*strength)
    }
  }
}
function cloud(x,y,w,h,c,a){
  for(let j=-h;j<=h;j++){
    const d=sqrt(1-(j/(h+.25))**2)*w
    for(let i=-floor(d);i<=floor(d);i++){
      const edge=sat(min(d-abs(i)+.3,h-abs(j)+.53))
      dot(x+i,y+j,c,a*edge)
    }
  }
}
// The same onshore wind takes the heavy forge smoke and the lighter
// steam of the cookstove. New puffs start just inside the open flue.
function chimney(x,y,f,coal){
  const p=f*6
  for(let k=5;k>=0;k--){
    const q=(fract(p)+k)/6,i=(k+6-floor(p))%6
    const d=i%2?1:-1,wind=17+3*sin(tau*f+i)
    const u=x+round(q*(wind*q+1.68*sin(7*q+i*2))),v=y-round((coal?20:18)*q)
    const w=2+round((coal?5:3)*q),h=1+round(3*q)
    const a=sat(q*14)*sat(1.24-1.32*q)*(coal?.76:.56)
    const c=coal?0x616070:0xa9a1a1
    cloud(u+2*d,v-1,w,h+1,c,a*.52)
    cloud(u-d,v-2,w,h,coal?0x88818b:0xc6bdb4,a*.47)
    cloud(u-d,v,w,h,coal?0x464252:0x948b89,a*.57)
    cloud(u-2,v-2,w-1,h,coal?0xa69a98:0xf8e4cf,a*.48)
    cloud(u-2,v-3,w-2,h-1,coal?0xcab499:0xffedd3,a*.38)
    if(q<.41)wash(u,v,w,h,coal?0xaa6e55:0xafa29b,a*.46)
  }
  wash(x,y-1,3,2,coal?0x977674:0xc4ae95,.39)
  if(coal){
    wash(x,y,6,2,0xff8123,.28+.1*cos(f*tau*5))
    for(let i=0;i<6;i++){
      const q=fract(f*(1+i%3)+hash(i*i+3,9))
      const u=x+round(16*q*q+3*sin(i*3+q*7))
      dot(u,y-14*q,blend(0xffed7b,0xf57a20,q),sat(1.32-1.42*q)*.95)
    }
  }
}
const stack=layer(7,-130,59,36,48,3.2,f=>chimney(25,-102,f,true))
const stove=layer(13,-121,57,32,48,3.2,f=>chimney(31,-95,fract(f+.38),false))

const heat=[0x9c1803,0xca2a02,0xf34c05,0xff7907,0xffb80a,0xffee32,0xfffd9d,0xfffde6]
function hearth(f){
  const t=f*tau
  // The left side of the bed is cooler, in the draught from the door.
  for(let j=0;j<11;j++){
    const left=j<9?-5:-3,right=j<8?8:j===8?7:5
    for(let x=left;x<=right;x++){
      const u=x+sin(t*3+j*.82+x*.38)*.91+sin(t*5+j*.33)*j*.065
      const wave=sin(t*4-1.52*u-j*.7)*1.19+sin(1.15*u+t*2)*.8
      const k=8.58+wave-abs(2.4-u)*.84-j*.94
      const b=sat(k/7.05)*6.1+sat(1-abs(u-2.5)/4-j*.04)*1.31
      const m=min(7,floor(b))
      let c=blend(heat[m],heat[min(m+1,7)],b-m)
      if(j===0)c=blend(c,0xf66706,.36)
      dot(x,-30-j,c,min(.9,sat(1.65-j*.12)*sat((9-abs(x-2))*.36)))
    }
  }
  for(let i=0;i<12;i++){
    const q=fract(f*5+i*.238)
    dot(-4+i,-29+(i>8?1:0),heat[q<.15?5:q<.54?3:1],.61)
  }
  const glow=.56+.13*sin(t*3)+.17*cos(t*7)
  wash(2,-33,15,13,0xff7a12,glow*.22)
  wash(2,-35,8,7,0xffe62c,glow*.16)
  wash(-6,-31,18,18,0xff6415,glow*.13)
  wash(-11,-23,9,5,0xffb061,glow*.26)
  // Sparks drift out of the throat and go dark under the eaves.
  for(let i=0;i<13;i++){
    const q=fract(f*(2+i%2)+hash(i,5))
    const x=round(3+cos(i*3+q*7)*2-q*q*(9+13*hash(i,32)))
    const y=round(-33-q*(12+11*hash(i,25)))
    const a=sat((1-q)*2.1)
    dot(x,y,blend(0xfffe8b,0xff7a17,q),a)
    if(i%2===0)dot(x,y+1,0xff8a16,a*.61)
  }
  for(let i=0;i<4;i++){
    const x=-10-i*2,y=-23-floor(i*.5)
    dot(x,y,0xffc36e,.14+glow*.39)
  }
}
const coals=layer(-27,-57,49,46,48,2.4,hearth)

// A window seat in the red-roofed cottage. The cat hops up, follows
// something with its eyes, blinks, then slips back behind the sill.
function upstairs(f){
  const t=tau*f
  wash(-26,-57,8,9,0xffae24,.2+.04*sin(9*t)+.04*cos(16*t))
  const q=f*8
  if(q<.75||q>=5.81)return
  const d=round(max(0,1.04-q,q-5.54)**2*100)
  const lean=q>3.65&&q<5?1:0
  const blink=(q>1.75&&q<1.93)||(q>4.34&&q<4.52)
  const face=q>1.21&&q<2.62
  const dark=0x301a20
  const plot=(x,y,c=dark,a=.97)=>{
    if(x>=-30&&x<=-23&&y+d>=-61&&y+d<=-53)dot(x,y+d,c,a)
  }
  for(let j=0;j<4;j++){
    const x=-30+round(.58*sin(q*5+j*.68))
    plot(max(-30,x),-53-j,dark,.87)
  }
  plot(-29,-53)
  for(let j=0;j<4;j++){
    for(let i=-1;i<=1;i++)plot(-26+i,-53-j)
  }
  const x=-27+lean,b=-57+(q>5.31?1:0)
  for(let j=-1;j<=1;j++)for(let i=-2;i<=2;i++){
    if(abs(i)===2&&j>0)continue
    plot(x+i,b+j)
  }
  for(const s of [-1,1]){
    plot(x+2*s,b-2)
    plot(x+2*s,b-3,dark,.82)
    plot(x+s,b-2,dark,.75)
    if(!blink)plot(x+s,b,face?0xffdd78:0xc28e47)
  }
  plot(x,b+1,0x8b5744)
}
const garret=layer(-36,-67,20,20,96,8,upstairs)

export function drawHome(g,kind,x,y,t=0){
  if(!Number.isFinite(t))t=0
  if(kind===19){
    show(g,x,y,t,wood)
    show(g,x,y,t,water)
  }else if(kind===2){
    show(g,x,y,t,coals)
    show(g,x,y,t,stack)
  }else if(kind===0){
    show(g,x,y,t,stove)
    show(g,x,y,t,garret)
  }
}
