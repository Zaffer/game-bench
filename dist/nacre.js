// Nacre, the stormray. All pieces share one low-resolution depth buffer,
// including the thin luminous embroidery, curled fins and streaming tail.
// World coordinates run noseward, across the wings, and above the back.
const {PI,sin,cos,abs,round:r,floor,max,min,sqrt}=Math
const W=184,H=176,X=92,Y=88,O=Y*W+X
const work=new Uint32Array(W*H),depth=new Float32Array(W*H)
function tint(s){
  return s.split(' ').map(hex=>{
    const n=parseInt(hex,16)
    return (0xff000000|(n&255)<<16|n&65280|n>>16)>>>0
  })
}
const slate=tint('0d0e22 15172e 1c2241 233359 2e4a70 3c668f 568fb0 80bfcf ceeee3')
const dusk=tint('0d1028 241735 281d44 493167 762d54 b53556 ed5149 ff9460 ffdb92')
const shell=tint('13152c 1d2947 244564 376e8c 5aa4ba 9de4df fff5cb')
const amber=tint('291a2c 532637 8f4135 c56a34 f5a93f ffda71 fff5b5')
const coral=tint('391a3a 742341 a83346 df4750 f87256 ffab67 fff4a4')
const faint=tint('141834 18203d 213147 244459 32607a 457c91 6896ac')
const current=tint('0d2037 144056 126980 159eb3 14e3e5 70fff5 e7fff7')
const flare=tint('2b122e 682142 aa3544 fa583d ff9639 ffdf65 fffeda')
const [ink,white]=tint('0a0b1a fffff0')
const clamp=(x,a=0,b=1)=>min(b,max(a,x))
const mix=(a,b,k)=>a+(b-a)*k
function ramp(x,a,b){
  const t=clamp((x-a)/(b-a));return t*t*(3-2*t)
}
function pixel(x,y,d,c){
  const i=O+r(x)+r(y)*W
  if(depth[i]<=d){depth[i]=d;work[i]=c}
}
function dot([x,y,d],size,c,bias=0){
  for(let j=-size;j<=size;j++){
    const w=r(sqrt(size*size-j*j))
    for(let i=-w;i<=w;i++)pixel(x+i,y+j,d+bias,c)
  }
}
function line([x,y,d],[u,v,z],c,width=0,bias=0){
  const n=max(1,Math.ceil(max(abs(u-x),abs(v-y))))
  for(let i=0;i<=n;i++){
    const f=i/n,a=mix(x,u,f),b=mix(y,v,f),h=mix(d,z,f)+bias
    if(width)dot([a,b,h],width,c)
    else pixel(a,b,h,c)
  }
}
function star([x,y,d],size,glow,bias=1.5){
  d+=bias
  for(let i=-size;i<=size;i++){
    const c=abs(i)<=1?glow[6]:glow[4]
    pixel(x+i,y,d,c);pixel(x,y+i,d,c)
  }
  pixel(x,y,d,white)
}
// Tapered enamel and shell. A dark rim remains on the lower edge when two
// adjacent spines overlap, even when the ray turns edge-on.
function spine(A,B,w,h,colors,bias=0){
  const [x,y,d]=A,[u,v,z]=B
  const n=1+Math.ceil(max(abs(u-x),abs(v-y))*1.3)
  for(let i=0;i<=n;i++){
    const f=i/n,a=r(mix(x,u,f)),b=r(mix(y,v,f)),k=mix(d,z,f)+bias
    const radius=mix(w,h,f),ext=r(radius)
    for(let j=-ext;j<=ext;j++)for(let q=-ext;q<=ext;q++){
      const m=j*j+q*q
      if(m>(radius+.27)**2)continue
      const light=radius<.8?4:m>(radius-.6)**2?(j<0?3:1):
        j<-.32*radius&&q<=0?6:j<0?5:j<radius*.38?4:2
      pixel(a+q,b+j,k+radius-m/(2*radius+.1),colors[light])
    }
  }
}
// Pigment follows the moving surface. Texture coordinates run from 0 to 1.
function triangle(a,b,c,shade){
  const x=a[0],y=a[1],dx=b[0]-x,dy=b[1]-y,ex=c[0]-x,ey=c[1]-y
  const area=dx*ey-dy*ex
  if(abs(area)<.001)return
  const ax=Math.ceil(min(x,b[0],c[0])),bx=floor(max(x,b[0],c[0]))
  const ay=Math.ceil(min(y,b[1],c[1])),by=floor(max(y,b[1],c[1]))
  const ix=ey/area,iy=-ex/area,jx=-dy/area,jy=dx/area
  for(let v=ay;v<=by;v++){
    let f=(ax-x)*ix+(v-y)*iy,h=(ax-x)*jx+(v-y)*jy
    for(let u=ax;u<=bx;u++,f+=ix,h+=jx){
      if(f<-.0001||h<-.0001||f+h>1.0001)continue
      const k=O+v*W+u,z=(1-f-h)*a[2]+f*b[2]+h*c[2]
      if(depth[k]>z)continue
      depth[k]=z
      work[k]=shade((1-f-h)*a[3]+f*b[3]+h*c[3],(1-f-h)*a[4]+f*b[4]+h*c[4],area<0)
    }
  }
}
function cloth(rows,cols,position,paint){
  let prev
  for(let j=0;j<=rows;j++){
    const row=[]
    for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/rows,p=position(u,v)
      p.push(u,v);row.push(p)
      if(i&&prev){
        triangle(prev[i-1],prev[i],p,paint)
        triangle(prev[i-1],p,row[i-1],paint)
      }
    }
    prev=row
  }
}
// Leading and trailing edges, from the muscular shoulder to the wingtip.
const silhouette=[
  [13,-23],[16,-20],[17,-17],[16.7,-14],[15.4,-12],[13.6,-10],
  [11,-8.5],[8,-8],[6,-8],[3,-8.6],[-1,-9],[-7,-7]
]
const stars=[[.19,.46],[.29,.31],[.38,.55],[.51,.37],[.63,.51],[.81,.36]]
const sparks=[[.22,.65],[.28,.52],[.35,.32],[.48,.63],[.42,.46],[.52,.26],[.57,.43],[.68,.32],[.27,.75]]
const profile=[
  [-24,1.3,1.5],[-21,4.5,2.6],[-17,7,4.2],[-12,9.7,5.6],
  [-6,12.3,7.2],[0,14.2,8.3],[6,14.6,8.1],[12,13.6,7.2],
  [16,12.4,6.3],[19,10.6,5.2],[21,8.5,3.7],[22,7,1.3]
]
function render(out,step,heading,move,attack,hurt,charged,enraged,grounded){
  work.fill(0);depth.fill(-200)
  const a=heading*PI/32,dx=cos(a),dy=sin(a)
  const phase=step*PI/30
  const wingbeat=phase-.27*move
  const heave=sin(phase*2)
  const windup=grounded?0:ramp(attack,0,.35)*(1-ramp(attack,.38,.49))
  const thrust=grounded?0:ramp(attack,.375,.485)*(1-ramp(attack,.69,.93))
  const after=grounded?0:sin(clamp((attack-.68)/.32)*PI)
  const charging=attack>0&&attack<.4&&!grounded
  const armor=enraged&&!grounded?dusk:slate
  const glow=grounded?faint:enraged?flare:current
  const starsLight=grounded?faint:current
  const pitch=grounded?.009*heave:.05*cos(phase)+.19*windup-.16*thrust+.06*after
  const bank=grounded?0:.04*sin(phase+.4)+.055*move*sin(phase*2)
  function at(u,v,z){
    const h=z+pitch*max(u,-22)+bank*v
    const k=dy*u+dx*v
    return [dx*u-dy*v,.67*k-h,k+.67*h]
  }
  function flash(A,B,seed,scale){
    const [x,y,d]=A,[u,v,z]=B
    let prev=A
    for(let i=1;i<=6;i++){
      const q=i/6,angle=seed+i*15+floor(step/3)*53
      const size=sin(q*PI)*scale
      const p=[mix(x,u,q)+sin(angle*3)*size,mix(y,v,q)+cos(angle*.5)*size,mix(d,z,q)]
      line(prev,p,current[3],1,4)
      line(prev,p,i%3===0?current[4]:current[6],0,6)
      prev=p
    }
  }
  function wing(j){
    // Integrate the lift along eleven spars. The tip turns over last,
    // and the loose trailing edge follows behind the leading edge.
    const sections=[]
    let span=6,lift=0
    const strength=.7+.3*abs(dy)
    for(let i=0;i<=11;i++){
      const q=i/11
      const lag=wingbeat-q*1.82+j*.075
      const beat=sin(lag)*(.5+.62*q+.14*move)+.045
      let angle=beat*strength
      angle=mix(angle,(.48+q*.92)*strength,windup)
      angle=mix(angle,-.43+q*.56-.44*sin(attack*13+q*2),thrust)
      angle+=after*(.24-q*.86)
      // A little banking into the turn keeps the near tip in silhouette.
      if(angle*j*dx>0)angle*=1-.62*dx*dx
      if(grounded)angle=-.12+.08*q+.011*heave
      if(i){
        span+=4.75*cos(angle)*(1-thrust*.19)
        lift+=4.55*sin(angle)
      }
      const twist=grounded?.09:(cos(lag)*q*(6+move)+q)*(1-q**8)
      const sweep=q*q*(2.3*sin(lag)+21*thrust-5*windup+move*3)
      const [front,back]=silhouette[i]
      sections.push([span,lift,front-sweep,back-sweep,twist])
    }
    function pos(q,f,h=0){
      const k=min(10,floor(q*11)),t=q*11-k
      const A=sections[k],B=sections[k+1]
      const span=mix(A[0],B[0],t)
      const u=mix(mix(A[2],B[2],t),mix(A[3],B[3],t),f)
      const tilt=mix(A[4],B[4],t)
      const arch=4*(1-q)*sin(f*PI)
      const z=mix(A[1],B[1],t)+arch+(f-.5)*tilt+h
      return at(u,span*j,z)
    }
    function paint(q,f,back){
      if(back===(j>0)){
        if(f<.15||q>.8)return glow[4]
        return shell[f<.35?5:f<.75?4:2]
      }
      const curve=f+.16*q*(1-q)
      if(f<.058)return glow[4]
      if(f<.115)return armor[6]
      if(q>.87&&f>.32)return glow[f<.49?6:3]
      if(curve<.23)return armor[5]
      if(curve<.265)return armor[3]
      if(curve<.37)return armor[4]
      if(curve<.64)return armor[2]
      if(curve<.71)return armor[3]
      if(curve<.77)return armor[4]
      if(curve<.81)return armor[2]
      if(f>.94)return glow[3]
      return armor[3]
    }
    cloth(7,11,pos,paint)
    // Engraved leading rims and long vanes sweeping into the wake.
    for(let i=0;i<11;i++){
      const q=i/11,p=(i+1)/11
      line(pos(q,0),pos(p,0),glow[5],0,.6)
      line(pos(q,1),pos(p,1),armor[1],0,.6)
      if(i>1&&i<9)line(pos(q,.155),pos(p,.155),i<6?amber[4]:glow[4],0,.9)
      if(i>1&&i<8){
        line(pos(q,.74),pos(q-.044,1),armor[1],0,.9)
        line(pos(q+.027,.77),pos(q-.02,.96),armor[5],0,1)
      }
    }
    const points=stars.map(([q,f])=>pos(q,f,1.3))
    for(let i=1;i<points.length;i++)line(points[i-1],points[i],starsLight[3],0,.8)
    for(let i=0;i<points.length;i++){
      const p=points[i],size=i===2||i===4?2:1
      dot(p,size,starsLight[2],.9)
      if(grounded)dot(p,1,faint[5],1)
      else star(p,size+(cos(phase*3-i*2)>.76?1:0),starsLight)
    }
    for(const [q,f] of sparks)dot(pos(q,f,1),0,starsLight[5],.5)
    if(charged&&!grounded){
      const A=pos(.08,.03,4),B=pos(.51,.04,4),C=pos(.99,.4,1)
      B[0]+=dx*12
      B[1]+=dy*11
      flash(A,B,j*14,4);flash(B,C,j*37,4.5)
      star(B,3,current,7)
      if((step+4*j+12)%12<6){
        const D=pos(.56,.92,2),E=pos(.24,.97,2)
        flash(D,E,j*54,3)
      }
    }
    if(charging){
      const limit=r(10*windup)
      for(let i=0;i<limit;i++){
        const q=i/11,p=(i+1)/11
        line(pos(q,.065),pos(p,.065),glow[5],1,2)
        line(pos(q,.065),pos(p,.065),white,0,3)
      }
      if(limit)star(pos(limit/11,.065),4,glow,4)
    }
  }
  function shellPoint(f,t){
    const seg=min(10,floor(f*11)),k=f*11-seg
    const a=profile[seg],b=profile[seg+1]
    const u=mix(a[0],b[0],k),w=mix(a[1],b[1],k),h=mix(a[2],b[2],k)
    return at(u,w*sin(t*PI*2),h*cos(t*PI*2)*(1+.025*heave))
  }
  function body(){
    cloth(20,11,shellPoint,(f,t)=>{
      const d=min(t,1-t)
      if(d>.29)return shell[d>.42?5:3]
      const edge=d+.02*sin(31*f)
      if(f<.64&&edge>.075&&edge<.15&&f%.105<.026)return armor[2]
      if(edge<.045)return armor[6]
      if(edge<.1)return armor[5]
      if(edge<.165)return armor[4]
      if(edge<.21)return armor[3]
      return armor[1]
    })
    for(const j of [-1,1]){
      for(let i=0;i<4;i++){
        const f=.27+i*.1
        const A=shellPoint(f,.018*j),B=shellPoint(f+.025,.08*j),C=shellPoint(f+.11,.165*j)
        line(A,B,armor[3],1,.5);line(B,C,armor[2],1,.5)
        line(A,B,armor[6],0,2);line(B,C,glow[3],0,2)
      }
    }
    for(const j of [-1,1]){
      const A=at(-8,0,7.7),B=at(-5,6*j,7.6),C=at(3,10.5*j,6.4)
      line(A,B,amber[1],1,.4);line(B,C,amber[1],1,.4)
      line(A,B,amber[5],0,2);line(B,C,amber[4],0,2)
      line(C,at(7,14*j,4.8),amber[5],0,1)
    }
    for(let i=0;i<3;i++){
      const P=at(-12+i*5,0,7+i*1.15)
      dot(P,2,armor[1],1)
      dot(P,1,glow[4],2)
      if(!grounded)dot(P,0,glow[6],3)
    }
    const fin=at(-19,0,11)
    for(let k=0;k<8;k++)line(at(-11-k,0,4-k*.17),fin,armor[k<3?5:3],1,.2)
    line(fin,at(-10,0,5),glow[4],0,1.5)
  }
  function ribbon(){
    const knots=[]
    for(let i=0;i<=29;i++){
      const q=i/29
      const wave=grounded?.46*sin(4*q)+.1*sin(phase-q):sin(phase*2-5.7*q)
      const sweep=(16-8*thrust)*wave*sin(q*PI*.57)
      const lift=grounded?-3:.8+q*(7*sin(phase*2-5.7*q+.49)+thrust*7)
      knots.push(at(-20-q*61,sweep,lift))
    }
    for(let i=29;i>=1;i--){
      const A=knots[i-1],B=knots[i]
      const width=i>21?.55+1.66*sin((i-21)*PI/8):2.6-i*.08
      spine(A,B,width,width-.06,i>22?glow:armor)
      if(i<22&&i%7===3)dot(B,r(width),amber[4],width)
      if(i===22)dot(B,1,amber[5],width)
      line(A,B,i>21?glow[6]:glow[3],0,width+1)
    }
    if(!grounded)star(knots[29],2,glow,2)
  }
  function crown(){
    const h=grounded?-2:windup*3
    // An open mouth of shadow under a notched golden lip.
    for(let i=-9;i<=9;i++){
      const f=abs(i)/9
      const v=22.7-f*f*2
      const top=1.8-3.6*f
      const base=top-2.9+.6*f-3.6*windup*(1-f)
      line(at(v,i,top),at(v,i,base),ink,1,1)
      dot(at(v,i,top),0,amber[f<.4?5:3],2.2)
      dot(at(v,i,base),0,armor[5],2.2)
      if(abs(i)<5)dot(at(v,i,top-1.5),0,glow[3],2.2)
      if(charging)line(at(v,i,base+.4),at(v,i,base+2.5*windup),glow[4],0,2)
    }
    for(const j of [-1,1]){
      // Two rolled cephalic fins scoop the storm into the mask.
      const spread=windup*2.2-thrust*3
      const A=at(15,11*j,1),B=at(22,(16+spread)*j,-1-dy)
      const C=at(29,(17+spread)*j,-1-dy),D=at(35,(11+spread)*j,1-6*dy)
      spine(A,B,3.4,4,armor)
      spine(B,C,3.4,2.65,amber)
      spine(C,D,2.65,.45,amber)
      line(A,B,amber[5],0,4.5)
      line(B,C,glow[5],0,4.5)
      line(C,D,amber[6],0,3)
      dot(B,1,glow[4],5)
      // Brow, cheek and the folded outer edge of the mask.
      const inside=at(18,3*j,5)
      const temple=at(11,12*j,6)
      const tip=at(5,16*j,8)
      spine(inside,temple,2.5,3.1,amber,1)
      spine(temple,tip,3,.45,amber,1)
      spine(temple,at(15,15*j,3),1.7,.5,amber,1)
      const eye=at(18,8.5*j,4.2),iris=at(15,14*j,5.8)
      line(eye,iris,amber[2],4,1)
      line(eye,iris,ink,3,2)
      if(!grounded){
        line(eye,iris,glow[3],2,3)
        line(eye,iris,glow[5],1,5)
        line(at(17,10*j,5),at(17,11*j,4.5),ink,0,12)
        dot(at(17,9*j,5),1,glow[6],8)
      }else line(eye,iris,faint[3],0,3)
    }
    const A=at(4,0,8),B=at(12,0,8),C=at(18,0,6)
    spine(A,B,2.8,5,amber,.7)
    spine(B,C,5,2,amber,.7)
    spine(C,at(22,0,1.8),2,.45,amber,3)
    dot(B,3,ink,6);dot(B,2,glow[4],7)
    if(!grounded)star(B,2,glow,8)
    const root=at(3,0,8),peak=at(-2,0,17),tip=at(1,1,29+h)
    spine(root,peak,3.8,2.8,coral,.7)
    spine(peak,tip,2.8,.65,coral,.7)
    line(at(3,-1,10),at(-1,-1,17),coral[5],0,4.8)
    line(at(-1,0,18),at(1,1,28+h),coral[4],0,2.9)
    const shoot=at(-3,4,25+h)
    spine(at(-1,1,20),shoot,1.2,.4,coral,1)
    dot(shoot,0,coral[5],1)
    for(const j of [-1,1]){
      const fork=at(-3*j,6*j,17+h),bud=at(1-2*j,8*j,23+j+h)
      spine(peak,fork,2.3,1.9,coral,.7)
      spine(fork,bud,1.9,.35,coral,.7)
      spine(fork,at(-7*j,12*j,20+h),1.7,.5,coral,.7)
      spine(at(2,0,14),at(-4*j,4*j,17),1.8,.5,coral)
      dot(bud,0,coral[6],1)
      dot(at(-7*j,12*j,20+h),0,coral[5],1)
    }
    if(charging){
      const rad=r(2+6*windup)
      const orb=at(20+windup*9,0,5-8*dy)
      star(tip,3+r(4*windup),glow,4)
      for(let j=-1;j<=1;j+=2){
        const end=at(29,17*j,-1-dy)
        line(end,orb,glow[3],0,7)
      }
      dot(orb,rad,glow[2],10)
      dot(orb,rad-1,glow[4],11)
      dot(orb,max(0,rad-3),glow[6],12)
      star(orb,rad+3,glow,14)
    }
  }

  ribbon()
  wing(-1);wing(1)
  body();crown()
  for(let i=0;i<work.length;i++){
    let c=work[i]
    if(!c)c=work[i-1]||work[i+1]||work[i-W]||work[i+W]?ink:0
    else if(hurt){
      const k=1-hurt
      c=0xffffffff-((255-(c&255))*k|0)-(((255-(c>>8&255))*k|0)<<8)-(((255-(c>>16&255))*k|0)<<16)
    }
    out[i]=c
  }
}
// Six recent poses keep the canvases below 0.75 MiB regardless of turns.
const pool=new Map()
let image,pixels
function bake(key,...args){
  let frame
  if(pool.size<6){
    const canvas=document.createElement('canvas')
    canvas.width=W;canvas.height=H
    const g=canvas.getContext('2d')
    if(!image){image=g.createImageData(W,H);pixels=new Uint32Array(image.data.buffer)}
    frame={g,canvas}
  }else{
    const prev=pool.keys().next().value
    frame=pool.get(prev);pool.delete(prev)
  }
  render(pixels,...args)
  frame.g.putImageData(image,0,0)
  pool.set(key,frame)
  return frame
}
export function drawRay(g,x,y,t,{face=PI/2,move=0,attack=0,hurt=0,charged=false,enraged=false,grounded=false}={}){
  // Keep full bearings so the tail never jumps across the spine on turns.
  const heading=r(Math.atan2(sin(face),.56*cos(face))*32/PI)
  const step=floor(t*30)%60
  const speed=r(clamp(move)*4),act=attack>0?max(1,r(clamp(attack)*80)):0,hit=r(clamp(hurt)*8)
  const key=[step,heading,speed,act,hit,+!!charged,+!!enraged,+!!grounded].join('/')
  const frame=pool.get(key)||bake(key,step,heading,speed/4,act/80,hit/8,charged,enraged,grounded)
  g.drawImage(frame.canvas,r(x)-X,r(y)-Y)
}
