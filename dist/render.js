import {memory} from './apparition.js'
import {guardArc,ripple} from './resonance.js'
import {drawHome} from './hearth.js'
import {drawReel} from './reel.js'
import {banks,skylight,stepDust,backwash} from './breeze.js'
import {pipework,equipment,cinders,mountYard} from './steam.js'
import {glade} from './world.js'
import {gladeFloor,gladeObject,petals,mountGlade} from './plum.js'
import {harmonics,voice,singing} from './verse.js'
import {irrigation,plotObject,shell,blossom} from './sluices.js'
import {gearwork,dialArt,orbit,starfall,stardust} from './celestial.js'
import {trail,impact,readHit,swordPose} from './impact.js'
import {glint,drawCuts} from './crescent.js'
import {heart,inCourt,soundings,beacon} from './calling.js'
import {racing,spectator} from './regatta.js'
import {routeLights,bearing} from './buoys.js'
import {drawFind} from './cabin.js'
import {drawAnchors} from './anchor.js'
import {rods,rodArt,stormSky,skyFlash} from './weather.js'
import {drawRay} from './nacre.js'
import {drawMoth,drawPrism,drawWatch} from './moths.js'
import {sealScene} from './sanctuary.js'
import {drawSeal} from './seals.js'
import {known} from './tokens.js'
import {seaFloor,seaSky,drawBoat} from './sea.js'
import {outer,ports} from './sail.js'
import {threads} from './packs.js'
import {drawFarewell} from './edda.js'
import {drawSurf,pinMarker,releaseLight,reachesPin} from './court.js'
import {ship,rigging,wheel} from './ferry.js'
import {warn,counterCue,carapace} from './warnings.js'
import {projects,repaired} from './works.js'
import {table} from './cardtable.js'
import {homecoming,lanterns,cardSpot} from './gullhaven.js'
import {drawCave} from './mine.js'
import {below,ore,Y,clamp,props,features,islands,region,angle,D} from './world.js'
import {drawActor,drawFerry,drawChime} from './actors.js'
import {party,tones,colors,active,target,waypoint,mooring,runeOf} from './sim.js'
import {fishingLine,drawFish} from './fishing.js'
import {terrain,forecast} from './terrain.js'
import {chest} from './salvage.js'

const sheets=[]
// Both islands can enter the edge of the camera while fighting at
// the Court. The normal draw path is also a no-worker fallback.
if(typeof Worker==='function'&&typeof OffscreenCanvas==='function'){
 try{
   const art=new Worker('./narrows.js',{type:'module',name:'brinewake:narrows'})
   art.onmessage=({data:[floor,tree,forge]})=>{
     mountGlade(floor,tree)
     mountYard(forge)
   }
   art.onerror=()=>art.terminate()
 }catch{}
}
// Drawing even a tiny piece of a compressed sheet can stall the first
// interactive frame. Decode off-thread, then size the harbour in idle time.
async function prepare(index,file){
 const url='./'+file+'.png'
 try{
   const response=await fetch(url)
   sheets[index]=await createImageBitmap(await response.blob())
 }catch{
   const img=new Image()
   img.src=url
   try{await img.decode()}catch{return}
   sheets[index]=img
 }
 const pieces=[{kind:63,size:88},{kind:31,size:31},...projects,
   ...props.filter(p=>Math.abs(p.x)<350&&Math.abs(p.y)<370)]
   .filter(p=>p.kind>>4===index)
 function batch(deadline){
   do{
     const p=pieces.pop()
     cachedSprite(p.kind,p.size)
   }while(pieces.length&&deadline?.timeRemaining()>4)
   if(pieces.length)idle(batch)
 }
 const idle=fn=>window.requestIdleCallback?window.requestIdleCallback(fn):setTimeout(fn,30)
 if(pieces.length)idle(batch)
}
;['harbour','outposts','landfall','southern'].forEach((file,i)=>prepare(i,file))
const cuts=[
 [6,21,302,291],[369,0,187,313],[625,16,307,298],[963,0,265,319],
 [48,316,214,302],[299,318,327,298],[627,331,307,284],[944,324,302,299],
 [13,636,299,298],[386,635,166,298],[625,624,313,313],[947,633,293,301],
 [8,957,299,285],[387,947,166,295],[625,962,308,278],[958,971,290,261],
 [1,1,309,305],[313,24,313,283],[626,0,312,307],[940,0,314,312],
 [0,313,308,317],[312,314,312,312],[626,310,315,318],[995,310,223,320],
 [6,660,300,256],[364,629,205,301],[627,633,310,303],[941,637,312,297],
 [25,936,251,317],[353,939,219,314],[621,942,326,312],[987,934,256,320],
 [2,8,307,299],[354,0,248,308],[624,15,316,293],[947,10,298,297],
 [0,310,318,308],[395,316,165,307],[641,315,281,303],[946,315,308,304],
 [0,625,318,312],[347,626,249,309],[623,636,323,297],[946,664,308,270],
 [20,955,290,292],[375,937,194,317],[621,940,317,308],[1008,944,189,302],
 [13,0,298,309],[317,0,315,307],[639,8,297,299],[942,0,303,310],
 [0,317,313,308],[318,310,297,319],[652,310,266,315],[942,312,312,316],
 [31,630,252,304],[310,630,321,307],[636,627,304,309],[942,627,312,304],
 [57,937,211,317],[317,937,296,317],[622,943,316,311],[939,940,315,314]
]
const instruments=new Map(features.filter(f=>f.tone).map(f=>[f.x,f.tone]))
// Percent heights across the opaque part of each roof. Sampling these
// profiles avoids reading pixels back from the GPU as the camera moves.
const roofs={
 0:[52,59,67,80,85,84,94,99,99,98,88,91,93,96,98,98,91,88,66,59],
 2:[56,59,66,70,76,86,86,86,85,86,88,90,96,98,99,98,96,72,65,60],
 3:[13,66,69,72,76,78,80,83,93,98,98,94,83,81,79,76,74,71,70,22],
 19:[50,54,60,63,73,77,87,98,99,87,89,90,92,93,99,99,90,79,72,69]
}
function roofCover(p,b){
 if(b.y>=p.y)return 0
 const dx=(b.x-p.x)*(p.flip?-1:1),cut=cuts[p.kind]
 const half=p.size*cut[2]/cut[3]*.5
 if(Math.abs(dx)>=half+6)return 0
 const profile=roofs[p.kind]
 const u=clamp(9.5+10*dx/half,0,19),i=u|0
 const h=profile[i]+(profile[Math.min(19,i+1)]-profile[i])*(u-i)
 const overlap=h*p.size*.01-Math.floor(p.r*.24)-(p.y-b.y)*Y
 return clamp(Math.min((overlap-3)/11,(half+6-Math.abs(dx))/9),0,1)
}
const atlasCache=new Map()
const tau=Math.PI*2
const round=Math.round
const cos=Math.cos,sin=Math.sin
function cachedSprite(id,size){
 const key=id+'-'+size
 let sprite=atlasCache.get(key)
 if(!sprite){
   const image=sheets[id>>4]
   if(!image)return
   const [a,b,w,h]=cuts[id]
   sprite=document.createElement('canvas')
   sprite.height=size;sprite.width=round(size*w/h)
   const c=sprite.getContext('2d')
   c.imageSmoothingQuality='high'
   c.drawImage(image,a,b,w,h,0,0,sprite.width,size)
   atlasCache.set(key,sprite)
 }
 return sprite
}
function sprite(g,id,x,y,size,flip=false){
 const sprite=cachedSprite(id,size)
 if(!sprite)return
 if(flip){g.save();g.translate(x,y);g.scale(-1,1);x=y=0}
 g.drawImage(sprite,x-(sprite.width>>1),y-size)
 if(flip)g.restore()
}
function oval(g,x,y,r,color,h=Y,line=0){
 g.beginPath();g.ellipse(x,y,r,r*h,0,0,tau)
 if(line){g.strokeStyle=color;g.lineWidth=line;g.stroke()}
 else{g.fillStyle=color;g.fill()}
}
function glow(g,x,y,r,rgb='255,155,40',alpha=.54){
 const grad=g.createRadialGradient(x,y,0,x,y,r)
 grad.addColorStop(0,'rgba('+rgb+','+alpha+')');grad.addColorStop(1,'rgba('+rgb+',0)')
 g.fillStyle=grad;g.fillRect(x-r,y-r,2*r,2*r)
}
function diamond(g,x,y,c){
 g.fillStyle=c
 for(let i=-3;i<=3;i++)g.fillRect(x-3+Math.abs(i),y+i,7-Math.abs(i)*2,1)
}
function mark(g,x,y,t,color){
 y+=round(2*sin(t*3))
 diamond(g,x,y,'#281d20')
 diamond(g,x,y-1,color)
 g.fillStyle='#603924';g.fillRect(x-1,y-2,3,3)
}
// The stone sits in the hollow left by a split geode. Keep the hollow
// on the ground after taking it, in line with the collision footprint.
function geode(g,x,y,t,moon,taken){
 sprite(g,21,x,y+3,33)
 oval(g,x,y-15,10,'#1c1537',.35)
 oval(g,x,y-15,10,'#c99adc',.35,1)
 if(taken)return
 const rgb=moon?'75,221,252':'255,166,36'
 const top=moon?'#a9ffff':'#ffeb95',shade=moon?'#4294d6':'#df5925'
 const v=y-33+round(2*sin(t*2.5+x))
 glow(g,x,v,38,rgb,.65)
 for(let i=-11;i<=11;i++){
   const w=round((11-Math.abs(i))*.78)
   g.fillStyle='#181534';g.fillRect(x-w-1,v+i,2*w+3,1)
   g.fillStyle=i<0?'#fffbe4':top;g.fillRect(x-w,v+i,w+1,1)
   g.fillStyle=i<0?top:shade;g.fillRect(x+1,v+i,w,1)
 }
 const h=round(3+sin(t*5)*2)
 g.fillStyle='#fffcea';g.fillRect(x-5,v-4-h,1,2*h+1);g.fillRect(x-5-h,v-4,2*h+1,1)
 mark(g,x,y-54,t,top)
}
function surge(g,x,y,r,k){
 oval(g,x,y,r,'#f020483f')
 oval(g,x,y,r,'#ff8358',Y,1.4)
 oval(g,x,y,r*k,'#ffdfa6',Y,1.5)
 for(let j=0;j<18;j++){
   let a=j*tau/18+k*1.3
   const u=round(x+cos(a)*r),v=round(y+sin(a)*r*Y)
   g.fillStyle='#ff9d62';g.fillRect(u-1,v-1,3,2)
 }
}
function propVisible(p,s){
 if(s.p.won&&(p.kind===24&&p.x===-106||p.x===-92&&p.y===246))return false
 if(below(p))return true
 if(p.y<-994&&s.p.tide<2)return false
 if(s.p.tide<1&&Math.abs(p.x)<230&&p.y<-550)return false
 return true
}
function brazier(g,x,y,t,lit,spent){
 oval(g,x,y,13,'#07102370')
 g.fillStyle='#101428';g.fillRect(x-8,y-3,16,4);g.fillRect(x-5,y-14,10,13)
 g.fillStyle='#565063';g.fillRect(x-3,y-13,4,11)
 g.fillStyle='#b08456';g.fillRect(x-7,y-3,14,1)
 for(let j=0;j<6;j++){
   g.fillStyle=['#111325','#b67b41','#573337','#3f2332','#2a1d2c','#b27b4d'][j]
   g.fillRect(x-11+j,y-18+j,22-2*j,2)
 }
 oval(g,x,y-18,10,'#180e1e',.34)
 if(!lit&&spent){
   for(let i=0;i<9;i++){
     const u=(t*.63+.231*i)%1
     g.fillStyle='rgba(164,203,225,'+(.47*(1-u))+')'
     g.fillRect(x+round(6*sin(u*5+i*2.4)),-19+y-round(u*28),2+i%3,3)
   }
   return
 }
 if(!lit){mark(g,x,y-29,t,'#ffda68');return}
 for(let i=-7;i<8;i++){
   const v=Math.abs(i)
   const height=round((9-v)*2.5*(.7+sin(t*11+i*13)*.23))
   g.fillStyle='#f74d20';g.fillRect(x+i,y-17-height,2,height)
   g.fillStyle='#ffb122';g.fillRect(x+i,y-17-round(height*.66),2,round(height*.66))
   g.fillStyle='#fff1a1';g.fillRect(x+i,y-17-round(height*.35),1,round(height*.35))
 }
 glow(g,x,y-22,36)
}
function pier(g,x,y){
 for(let j=-7;j<=5;j++){
   const k=y+j*5
   g.fillStyle='#392839';g.fillRect(x-22,k,45,6)
   g.fillStyle=['#936049','#ad7750','#996849'][(j+9)%3];g.fillRect(x-22,k,45,4)
   g.fillStyle='#d29964';g.fillRect(x-21,k,42,1)
   g.fillStyle='#59383c';g.fillRect(x-19,k+2,3,1);g.fillRect(x+18,k+2,2,1)
   if(j%5===0)for(let a of [-21,20]){
     g.fillStyle='#382736';g.fillRect(x+a-3,k-6,7,12)
     g.fillStyle='#86523a';g.fillRect(x+a-2,k-5,4,10)
     g.fillStyle='#e3ab68';g.fillRect(x+a-3,k-7,7,4)
   }
 }
}
// The shared camera leaves room above a keeper's head and below their
// feet for the controls. Portrait has more vertical space to spare.
const span=n=>innerHeight>innerWidth?.55:n>2?.39:.51
export class View{
 constructor(canvas){
   this.canvas=canvas;this.others=[];this.split=false;this.columns=1;this.rows=1
   this.g=canvas.getContext('2d',{alpha:false})
   this.fx=[];this.shake=0;this.cx=0;this.cy=0;this.init=false
 }
 effect(e){
   if(e.type==='burst'){
     const f=this.fx.findLast(f=>f.type==='burst'&&f.time<.089&&D(f,e)<37)
     if(f){
       f.x=(f.x+e.x)*.5;f.y=(f.y+e.y)*.5
       return
     }
   }
   if(e.type==='hit'&&e.target!=null){
     // Overlapping flare facets arrive a few ticks apart. Keep one label.
     const f=this.fx.findLast(f=>f.type==='hit'&&f.target===e.target&&f.time<.108)
     if(f){f.n+=e.n;return}
   }
   if(e.type.startsWith('crystal'))this.fx.push({...e,type:'note',time:0,len:.6})
   if(['hurt','kill','parry','thunder'].includes(e.type)&&Math.abs(e.x-this.cx)<350)this.shake=e.type==='thunder'?5:2.4
   const length={peal:.44,chord:.42,step:.34,cultivate:.78,silence:.48,steam:.78,post:1.9,buoy:.54,find:1.65,pin:.72,lightning:.41,signalHorn:1.65,canvas:.5,sever:.53,crash:.31,wake:.4,dash:.2,hit:.36,kill:.54,hurt:.48,parry:.6,burst:.27,heal:.5,pick:.6,cast:.25,swing:.17,bell:1.8,thunder:.7,revive:1,perfect:.62,breaker:.44,heart:1.15,catch:1.6,snap:.71,thaw:.57,block:.22,frost:.55}
   if(length[e.type])this.fx.push({...e,time:0,len:length[e.type]})
 }
 aim(a,x,y){
  const u=x*this.columns*this.canvas.width/innerWidth+this.left,v=y*this.rows*this.canvas.height/innerHeight+this.top
  // The screen shows a tall sprite. The simulation aims in the ground
  // plane. Accept clicks anywhere on a visible body, including its head.
  for(let i=(this.aimPoints?.length||0)-1;i>=0;i--){
    const target=this.aimPoints[i]
    if(Math.abs(target.x-u)<=target.r&&v>=target.y*Y-target.h&&v<=target.y*Y+4)return angle(a,target)
  }
  return Math.atan2((v+9)/Y-a.y,u-a.x)
 }
 dispatch(e){
   let near=false
   for(const camera of [this,...this.others]){
     if(camera.canvas.hidden)continue
     if(Math.abs(e.x-camera.cx)<camera.canvas.width/2+100&&Math.abs(e.y*Y-camera.cy)<camera.canvas.height/2+95){
       camera.effect(e);near=true
     }
   }
   return near
 }
 layout(count){
   const columns=count===1||count===2&&innerWidth<innerHeight?1:2
   if(count===this.count&&this.columns===columns)return
   this.count=count
   this.split=count>1
   while(this.others.length<count-1){
     const panel=document.createElement('canvas')
     panel.className='splitCanvas'
     this.canvas.after(panel)
     this.others.push(new View(panel))
   }
   const cameras=[this,...this.others]
   cameras.forEach((v,i)=>{
     const c=v.canvas
     if(i)c.hidden=i>=count
     v.init=false;v.scale=1
     if(i>=count){v.fx=[];return}
     const rows=Math.ceil(count/columns)
     const span=count===3&&i===2?1:columns
     v.columns=span;v.rows=rows
     c.style.cssText='width:'+100/span+'%;height:'+100/rows+'%;left:'+100*(i%span)/span+'%;top:'+100*Math.floor(i/columns)/rows+'%'
     c.classList.toggle('bordered',count>1)
   })
 }
 frame(s,ids,dt,opt){
   const local=ids.map(i=>s.players[i]).filter(Boolean)
   this.watching=null
   if(s.cup&&!this.personal&&local.some(b=>b.place)){
     const target=spectator(s,local[0])||local[0]
     if(!target.place&&racing(target)&&local.every(b=>(spectator(s,b)||b)===target)){
       this.watching=target.id
       this.layout(1);this.frames=null
       this.draw(s,[target.id],dt,opt)
       return
     }
   }
   const width=innerWidth/innerHeight,h=clamp(570/width,304,510)/opt.zoom
   const w=Math.max(292,h*width)
   const limit=this.split?1.04:1.34
   const split=!s.finale&&local.length>1&&(this.isolate||local.some(a=>local.some(b=>
      Math.abs(a.x-b.x)+110>w*limit||(Math.abs(a.y-b.y)*Y+44)>Math.max(h,w/width)*limit*span(local.length))))
   this.layout(split?local.length:1)
   if(!split){this.frames=null;this.draw(s,ids,dt,opt);return}
   this.frames={}
   local.forEach((b,i)=>{
     const v=i?this.others[i-1]:this
     this.frames[b.id]={x:100*(i%v.columns)/v.columns,y:100*Math.floor(i/this.columns)/v.rows,w:100/v.columns,h:100/v.rows}
     const follow=spectator(s,b)||b
     v.draw(s,[follow.id],dt,opt)
     v.label(s,follow)
   })
 }
 label(s,a){
   if(racing(a)||a.fence)return
   const g=this.g,w=this.canvas.width,h=this.canvas.height
   const dest=waypoint(s,a)
   if(!dest||s.p.won&&s.p.lantern&&!below(a)&&!outer(a)&&!mooring(s)&&!s.call&&s.p.visited.some(i=>i>=18))return
   const dx=dest.x-a.x,dy=(dest.y-a.y)*Y
   if(Math.abs(dx)<w*.41&&Math.abs(dy)<h*.35)return
   const f=Math.min(w*.42/Math.abs(dx),h*.34/Math.abs(dy))
   g.save();g.translate(w/2+dx*f,h/2+dy*f);g.rotate(Math.atan2(dy,dx))
   g.beginPath();g.moveTo(7,0);g.lineTo(-6,-6);g.lineTo(-3,0);g.lineTo(-6,6);g.closePath()
   g.lineWidth=2;g.strokeStyle='#131020';g.stroke();g.fillStyle='#ffdc86';g.fill();g.restore()
 }
 draw(s,ids,dt,opt){
   const g=this.g,c=this.canvas,t=s.t,local=s.finale?[s.finale]:ids.map(id=>s.players[id]).filter(Boolean),a=local[0]
   if(!a)return
   const wide=innerWidth/innerHeight*this.rows/this.columns
   let h=clamp(570/wide,304,510)/opt.zoom,w=wide*h
   if(w<292){w=292;h=w/wide}
   if(racing(a)){h*=1.16;w*=1.16}
   let x0=a.x,x1=a.x,y0=a.y,y1=a.y
   for(let b of local){x0=Math.min(x0,b.x);x1=Math.max(x1,b.x);y0=Math.min(y0,b.y);y1=Math.max(y1,b.y)}
   const hearing=s.call&&!s.finale&&inCourt(a)
   if(hearing){
     x0=Math.min(x0,-137);x1=Math.max(x1,137)
     y0=Math.min(y0,heart.y-120);y1=Math.max(y1,heart.y+139)
   }
   const vertical=local.length>1?((y1-y0)*Y+44)/span(local.length):0
   const scale=clamp(Math.max((x1-x0+110)/w,vertical/h),1,1.75)
   this.scale=Math.max(scale,(this.scale||1)-dt*.4)
   if(a.fence&&local.every(b=>b.fence)){
     h=Math.max(232,292/wide);w=wide*h;this.scale=1
     x0=x1=glade.x;y0=y1=glade.y
   }
   if(s.finale){
     h=Math.max(146,163/wide);w=wide*h;this.scale=1
   }
   w=round(w*this.scale);h=round(h*this.scale)
   if(c.width!==w||c.height!==h){c.width=w;c.height=h;g.imageSmoothingEnabled=false}
   const cx=(x0+x1)/2,cy=(y0+y1)*.5*Y-(s.finale?26+8*sin(s.finale.age*.53):local.length>1?h*.078:8)
   const follow=!this.init||Math.hypot(this.cx-cx,this.cy-cy)>260?1:1-Math.exp(-dt*15)
   this.init=true
   this.cx+=(cx-this.cx)*follow;this.cy+=(cy-this.cy)*follow
   const shake=opt.shake?this.shake:0
   const L=this.left=round(this.cx-w/2+shake*sin(t*122)),T=this.top=round(this.cy-h/2+shake*cos(t*97))
   this.shake=Math.max(0,this.shake-dt*15)
   terrain(g,L,T,w,h,t,s.p.tide,s.p.won)
   if(!this.prefetched||Math.abs(t-this.prefetched)>.52){
     forecast(s,a,w,h)
     this.prefetched=t
   }
   const X=p=>round(p.x-L),Z=p=>round(p.y*Y-T)
   const visible=(p,r)=>p.x>=L-r&&p.x<L+w+r&&p.y*Y>=T-35&&p.y*Y<T+h+r
   // Reframe the close-up without moving any networked keeper. Keep
   // blades at rest and the centre clear as the suit falls away.
   const team=s.finale?party(s).filter(b=>D(b,a)<460).map((b,i)=>{
     const x=a.x+(i%2?1:-1)*Math.min(w/2-14,i<2?67:93)
     const y=a.y+(i<2?27:-32)
     return {x,y,kind:'keeper',face:angle({x,y},{x:a.x,y:a.y-46}),id:b.id,move:0}
   }):party(s)
   const items=[],lights=[]
   backwash(g,s,L,T,w,h)
   banks(g,s,L,T,w,h)
   if(s.dory)memory(g,s.dory,L,T,glow)
   const foundry=s.p.tide>=2&&L+w>=-800&&L<=-306&&T<=-1010*Y&&T+h>=-1560*Y
   if(foundry)pipework(g,s,L,T,glow,oval)
   const spring=s.p.tide>=2&&L+w>=glade.x-210&&L<=glade.x+210&&T<=glade.y*Y+125&&T+h>=glade.y*Y-226
   if(spring){
     gladeFloor(g,s,L,T,glow,oval)
     if(s.bout?.ai)items.push(s.bout.ai)
   }
   seaFloor(this,g,s,team,a)
   for(const f of this.fx)if(f.type==='step'||f.type==='dash'){
     const k=clamp(f.time/f.len,0,1)
     g.globalAlpha=1-k*k
     stepDust(g,f,X(f),Z(f),k,oval)
   }
   g.globalAlpha=1
   if(s.cup){
     if(visible(s.cup.lio,104))items.push(s.cup.lio)
     routeLights(g,s,a,L,T,sprite,oval,glow)
   }
   if(s.p.won&&visible(ports[0].landmark,128)){
     const f=ports[0].landmark
     pier(g,X(f),Z(f)+16)
     items.push({kind:63,x:f.x-47,y:f.y+8,size:88,r:0})
     if(!team.some(b=>b.boat&&D(b,f)<168))items.push({kind:'cutter',empty:true,face:1.79,x:-130,y:328})
   }
   for(const b of local){
    const f=target(s,b)
    if(!f||!['shaft','exitShaft','chest','ore'].includes(f.type))continue
    const x=X(f),y=Z(f),r=f.type==='chest'?17:f.type==='ore'?20:39
    oval(g,x,y,r+2,'#0d2737',Y,3)
    oval(g,x,y,r+2,'#7affdf',Y,1.5)
    glow(g,x,y,r+15,'85,254,216',.35)
   }
   for(const f of features){
    if(!visible(f,90)||!propVisible(f,s))continue
    const x=X(f),y=Z(f)
    if(f.type==='capstan'&&s.p.tide===2&&!s.p.won)items.push({...f,kind:'capstan'})
    if(f.type==='pier')pier(g,x,y)
    if(f.type==='brazier'&&s.west>=2&&s.fires.includes(f.id)){
      oval(g,x,y,53,'#ffcf6a36',Y)
      oval(g,x,y,53,'#ffe989aa',Y,1)
      glow(g,x,y-4,43)
    }
    if(f.type==='brazier'&&(s.west>=2||s.p.west))brazier(g,x,y,t,s.p.west||s.fires.includes(f.id),s.west===3)
    if(f.type==='herb'&&!(s.p.picked[f.id]>t)){
      oval(g,x,y,6,'#13172666')
      for(let i=-1;i<=1;i++){
       g.fillStyle='#255043';g.fillRect(x+i*3,y-6,2,7)
       g.fillStyle='#98e994';g.fillRect(x+i*4,y-3,3,2)
       g.fillStyle='#92fff8';g.fillRect(x+i*3-1,y-8+(i?2:0),3,3)
      }
      mark(g,x,y-14,t,'#8df5dc')
    }
   }
   drawAnchors(g,s,L,T,oval,glow)
   drawSurf(g,s,L,T,glow)
   if(s.reel)drawReel(g,s,L,T,team,glow,oval)
   if(s.storm)rods(g,s,L,T,items,glow,oval)
   if(s.watch)drawWatch(g,s,L,T,team,items,glow,oval,mark)
   if(s.p.won&&L+w>778&&L<1200&&T+h>2480*Y&&T<2840*Y)irrigation(g,s,L,T)
   if(s.p.won&&L+w> -1015&&L< -710&&T+h>970*Y&&T<1290*Y)gearwork(g,s,L,T,local,glow)
   for(let p of props){
     if(!visible(p,p.size+((p.kind===0||p.kind===2)?14:0))||!propVisible(p,s))continue
     const x=X(p),y=Z(p),r=p.r
     oval(g,x+3,y-r*.4,Math.max(5,r*1.3),'#08132677',.46)
     const i=Math.abs(p.x)<250?projects.findIndex(o=>o.x===p.x&&o.y===p.y):-1
     items.push(i>=0&&repaired(s.p,i)?{...p,...projects[i],flip:false}:p)
   }
   for(const b of team){
    if(!visible(b,b.boat?94:45))continue
    items.push(b)
    if(b.boat)continue
    if(b.fence){
      oval(g,X(b),Z(b),12,colors[b.id],Y,1.5)
      if(b.dash)glow(g,X(b),Z(b)-6,23,'92,241,233')
      continue
    }
    if(b.haste)glow(g,X(b),Z(b),23,'78,255,158')
    if(b.ward)oval(g,X(b),Z(b),15,'#fbc974',Y,1.5)
    if(b.primed){diamond(g,X(b)+13,Z(b)-17,'#ffef8f');glow(g,X(b)+13,Z(b)-17,17)}
    if(b.empower)oval(g,X(b),Z(b),15,'#86fff5',Y,2)
    if(b.dash)glow(g,X(b),Z(b)-6,23,'92,241,233')
    if(!s.finale&&(local.length>1||team.length>1))oval(g,X(b),Z(b),12,colors[b.id],Y,1.5)
   }
   if(visible(table,54))items.push({...table,kind:'table'})
   if(visible({x:85,y:-21},45))items.push({x:85,y:-21,kind:'smith',face:2.5})
   if(s.finale&&s.p.follows&&D(s.fox,a)<390)items.push({...s.fox,x:a.x+34,y:a.y+41,move:0,face:-2.6,bounce:0,attack:0})
   else if(!s.finale&&!s.fox.aboard&&visible(s.fox,32))items.push(s.fox)
   const ferry=ship(s)
   if(ferry&&visible(ferry,220)){
     rigging(g,s,ferry,L,T,lights)
     items.push(ferry)
   }else if(ferry&&!ferry.docked&&a.zone===6)rigging(g,s,ferry,L,T,lights)
   homecoming(s,a,items)
   if(s.p.won&&T+h>704)sealScene(s,items,team,visible)
   if(hearing)soundings(g,s,L,T,glow,oval)
   const currentPin=mooring(s)
   if(currentPin){
     const u=X(currentPin),v=Z(currentPin)
     glow(g,u,v-7,38)
     oval(g,u,v,19+sin(t*7)*2,'#ffdc85',Y,1.6)
     sprite(g,31,u,v+3,31)
   }
   for(const m of s.mobs){
     if(!active(s,m)||!visible(m,95)&&!m.locked)continue
     const x=X(m),y=Z(m)
     if(m.state==='submerge'){
       surge(g,round(m.landX-L),round(m.landY*Y-T),67,1-m.timer/m.total)
       continue
     }
     if(m.kind==='maw')carapace(g,m,x,y,t)
     if(m.kind==='crab')guardArc(g,m,x,y)
     if(m.state==='lure'){
       oval(g,x,y,192,'#2eeee520')
       for(let j=0;j<4;j++){
         const r=192*((t*.94+j*.25)%1)
         oval(g,x,y,r,'#5ef3f788',Y,1.6)
       }
       glow(g,x,y-32,70,'88,255,228')
     }
     if(m.kind==='warden'&&(m.locked||!m.freed)){
       const post=mooring(s)||features[5],n=round(D(post,m)/7)
       if(m.locked){
         oval(g,x,y,35,'#81c8ff',Y,2)
         glow(g,x,y-20,51,'88,157,242',.41)
       }
       for(let j=1;j<n;j++){
         let u=x+(X(post)-x)*j/n,v=y+(Z(post)-y)*j/n-4
         oval(g,u,v,3.8,'#14192a',j%2?.85:.35,2.5)
         oval(g,u,v-1,3.1,m.locked?'#ffda6f':'#91775d',j%2?.85:.35,1)
       }
     }
     items.push(m)
     if(m.slow){
       oval(g,x,y,24,'#8de8ff',Y,1)
       for(let j=-1;j<=1;j++)diamond(g,x+j*8,y-9-round(7*Math.sin(t*3+j*2)),'#9dfaff')
     }
     if(singing(m))harmonics(g,m,x,y,t,glow,oval)
     if(m.state==='wind')warn(g,m,x,y,L,T,surge,oval,glow)
     if(m.state==='cover'){
       const a=m.face,age=m.total-m.timer,outer=m.elite?36:31
       g.save();g.translate(x,y-4);g.scale(1,Y)
       for(const [r,width,c] of [[outer,6,'#352129'],[outer,4,age<.12?'#ff9a3a':'#ffd76a'],[outer-1,1,'#fff9d3']]){
         g.beginPath();g.arc(0,0,r,a-1.37,a+1.37);g.lineWidth=width;g.strokeStyle=c;g.stroke()
       }
       g.restore()
       diamond(g,x+round(cos(a)*(outer+1)),y+round(sin(a)*Y*outer)-4,'#fff6c6')
     }
     if(m.state==='sidestep'){
       const d=m.course,run=m.total-m.timer
       for(let j=0;j<8;j++){
         const step=(j%2?1:-1)*(j+2)
         const length=run<.11?j+4:10+j*3
         g.fillStyle=j<4?'#d7e9ffad':'#aedbde75'
         const dx=-cos(d)*length+sin(d)*step,dy=-sin(d)*length-cos(d)*step
         g.fillRect(x+round(dx),y+round(dy*Y)-2,3,2)
       }
     }
     if(m.state==='brace')oval(g,x,y-8,16,'#ffe591aa',.78,2)
   }
   for(const v of s.surges)surge(g,X(v),Z(v),v.r,1-v.time/v.total)
   for(const v of s.waves)if(v.voice)voice(g,v,X(v),Z(v),t,oval);else oval(g,X(v),Z(v),v.r,'#ff805f',Y,4)
   threads(g,s,L,T,Y,glow,oval)
   items.sort((a,b)=>a.y-b.y)
   const front=[],labels=[],aimPoints=this.aimPoints=[]
   for(let p of items){
    const x=X(p),y=Z(p),k=p.kind
    if(k==='hammer'||k==='chain'||k==='orePile'||k==='bowl'){
      if(team.some(b=>b.y<p.y&&b.y>p.y-p.size/Y&&Math.abs(b.x-p.x)<p.size*.47))g.globalAlpha=.38
      equipment(g,s,p,x,y,glow,mark,oval)
      g.globalAlpha=1
      continue
    }
    if(k==='plum'||k==='rack'||k==='lantern'){
      if(team.some(b=>b.y<p.y&&b.y>p.y-p.size/Y&&Math.abs(b.x-p.x)<p.size*.54))g.globalAlpha=.48
      gladeObject(g,s,p,x,y,glow,mark)
      g.globalAlpha=1
      continue
    }
    if(k==='drum'){
      if(team.some(b=>b.y<=p.y&&b.y>p.y-54&&Math.abs(b.x-p.x)<30))g.globalAlpha=.52
      dialArt(g,s,p,x,y,glow)
      g.globalAlpha=1
      continue
    }
    if(k==='bed'||k==='mill'){
      if(team.some(b=>b.y<=p.y&&b.y>p.y-p.size/Y&&Math.abs(b.x-p.x)<25))g.globalAlpha=.45
      plotObject(g,s,p,x,y,mark,glow)
      g.globalAlpha=1
      continue
    }
    if(k==='table'){
      const hiding=team.some(b=>b.y<=p.y&&b.y>p.y-46&&Math.abs(b.x-p.x)<23)
      if(hiding)g.globalAlpha=.45
      cardSpot(g,x,y,t,!hiding&&local.some(b=>D(b,p)<88))
      g.globalAlpha=1
      continue
    }
    if(k==='rod'){
      if(team.some(b=>b.y<=p.y&&b.y>p.y-86&&Math.abs(b.x-p.x)<18))g.globalAlpha=.32
      rodArt(g,p,x,y,t,glow,oval)
      g.globalAlpha=1
      continue
    }
    if(k==='prism'||k==='heart'){
      if(team.some(b=>b.y<p.y&&b.y>p.y-85&&Math.abs(b.x-p.x)<22))g.globalAlpha=.42
      drawPrism(g,s,p,x,y,glow,oval,mark)
      g.globalAlpha=1
      continue
    }
    if(k==='seal'){
      const face=Math.atan2(sin(p.face)*Y,cos(p.face))
      if(!p.swim)oval(g,x,y,13,'#121d3550')
      drawSeal(g,x,y,t,{...p,face})
      if(!p.swim&&!p.happy){
        if(p.flee>0){
          g.fillStyle='#ffebb1';g.fillRect(x,y-29,2,6);g.fillRect(x,y-21,2,2)
        }else if(p.trust>=1){
          diamond(g,x,y-26,colors[p.lead]||'#fff7ad')
        }else if(p.trust>0){
          oval(g,x,y+2,21,'#0a26386b',Y,2)
          g.beginPath()
          g.ellipse(x,y+2,21,21*Y,0,-Math.PI/2,tau*p.trust-Math.PI/2)
          g.strokeStyle='#72ffbd';g.lineWidth=2;g.stroke()
        }else if(s.beach.called>s.t||local.some(a=>D(a,p)<80))mark(g,x,y-26,t,'#ffd66d')
      }
      if(p.adult&&s.beach?.pups.some(b=>!b.happy&&b.trust>=1)){
        glow(g,x,y-14,46,'255,201,73')
        mark(g,x,y-35,t,'#ffda7c')
      }
      continue
    }
    if(p.boat||k==='cutter'){
      if(s.p.sky.wind&&p.boat&&p.move>.31&&!racing(p))stardust(g,t,x,y,p,glow)
      if(racing(a)&&a!==p&&D(p,a)<63)g.globalAlpha=.41
      drawBoat(g,s,p,x,y,oval)
      g.globalAlpha=1
      if((team.length>1||racing(p))&&p.boat){
        let top=y-76
        while(labels.some(v=>Math.abs(x-v.x)<19&&Math.abs(top-v.y)<11))top-=12
        labels.push({x,y:top,id:p.id})
      }
      continue
    }
    if(k==='ferry'){
      if(p.docked&&team.some(b=>Math.abs(b.x-p.x-14)<49&&b.y>p.y-175&&b.y<p.y-65))g.globalAlpha=.42
      drawFerry(g,x,y,t,{facing:-1,docked:p.docked,distress:p.distress})
      g.globalAlpha=1
      continue
    }
    if(k==='capstan'){
      wheel(g,s,x,y,glow,mark);continue
    }
    if(typeof k==='number'){
     const r=p.size
     if(k===21){
       const i=ore.findIndex(f=>f.x===p.x&&f.y===p.y)
       if(i>=0){geode(g,x,y,t,i,s.p.gems&1<<i);continue}
     }
     if(k===15){
       const open=s.p.open.includes(p.box)
       chest(g,x,y,t,open,glow)
       if(!open&&!s.finale)mark(g,x-2,y-28,t,'#ffe580')
       continue
     }
     const blocks=b=>b.y<p.y&&b.y>p.y-r/Y-17&&Math.abs(b.x-p.x)<(k===1?32:r*.44)
     let fade=0
     if(roofs[k]){
       for(const b of team)fade=Math.max(fade,roofCover(p,b))
       for(const m of s.mobs)if(m.state!=='idle')fade=Math.max(fade,roofCover(p,m))
     }else if(r>37&&(team.some(blocks)||s.mobs.some(m=>m.state!=='idle'&&blocks(m))))fade=1
     if(fade)g.globalAlpha=1-.66*fade
     if(k===9&&instruments.has(p.x)){
       if(s.east||s.p.east)aimPoints.push({x:p.x,y:p.y,h:57,r:19})
       const tone=instruments.get(p.x),played=s.ringing?.[tone]
       const pulse=played===undefined?0:clamp(1-(t-played)/.72,0,1)
       drawChime(g,x,y,t,tone,{pulse,lit:s.p.east})
       if(s.east&&tone===tones[s.east-1]&&(s.coach||t-(s.lastPlay||s.song)>6)){
         const wave=t%1
         oval(g,x,y,18+wave*11,'#ffda73',Y,2-wave)
       }
       if(pulse>0){
         const bell=features[4]
         for(let i=0;i<9;i++){
           const q=1-pulse-i*.033
           if(q<0)continue
           const u=round(x+q*(X(bell)-x)),v=round(y-37+q*(Z(bell)-y)-sin(q*Math.PI)*27)
           glow(g,u,v,8,'98,237,255',.45)
           g.fillStyle='#e2ffff';g.fillRect(u-1,v-1,2,2)
         }
       }
     }else{
       const base=y+Math.floor(p.r*.24)
       sprite(g,k,x,base,r,p.flip)
       if(k===0||k===2||k===19&&!fade)drawHome(g,k,x,base,t)
     }
     g.globalAlpha=1
     if(k===63){
       mark(g,x+46,y-30,t,'#ffd462')
       lights.push([x-15,y-34,34])
     }
     if(k===50)shell(g,s,x,y,glow,mark)
     if(k===54)orbit(g,s,x,y,glow)
     if(k===57&&!s.storm||k===53&&!s.watch||k===51&&s.p.seals!==7||k===54&&!known(s.p,1))mark(g,x,y-r-8,t,'#ffd462')
     if(k===50||k===54)lights.push([x,y-r*.57,37])
     if(k===56||k===57)lights.push([x,y-r*.44,53,'35,195,253'])
     if(k===35)mark(g,x,y-r-5,t,s.p.works===7?'#b3fffb':'#ffe58e')
     if(k===32)lights.push([x+27,y-47,26])
     if(k===39){
       lights.push([x,y-21,40,'94,241,162'])
       mark(g,x,y-r-5,t,'#82f2b2')
     }
     if(k===13)lights.push([x+(p.flip?-8:8),y-22,31])
     if(k===16||k===19)lights.push([x-17,y-r*.37,30])
     if(k===23)lights.push([x+(p.flip?1:-1)*.24*r,y-.79*r,33])
     if(k===21)lights.push([x,y-r*.42,r*.52,'175,75,240'])
     if(k===27)lights.push([x,y-r*.56,r*.66,'55,195,178'])
     if(k===2)lights.push([x-10,y-22,44])
     if(k===1)lights.push([x,y-110,54])
     if(k===3){
       const lit=p.x<0?s.p.west:s.p.east
       if(lit)lights.push([x,y-38,68,'117,255,215'])
       else mark(g,x,y-r-3,t,'#ffd67d')
     }
     if(k===18){
       const near=local.some(a=>target(s,a)?.type===(p.y< -2700?'exitShaft':'shaft'))
       const hue=near?'#76ffcc':'#ffe78c'
       mark(g,x,y-25,t,hue)
       glow(g,x,y-25,18,near?'84,254,193':'255,217,97',.46)
       if(near)oval(g,x,y+4,17,hue,Y,1.5)
     }
     if(!s.finale&&k===11&&!s.trial)mark(g,x,y-r-5,t,'#ffd67d')
     if(k===9)lights.push([x,y-42,25,'73,247,251'])
     continue
    }
    if(k==='ray'){
      const lift=round(p.lift)
      oval(g,x+3,y,36+lift*.27,'#020b22aa',.41)
      if(p.charged)glow(g,x,y-lift,62,'111,190,255',.27)
      aimPoints.push({x:p.x,y:p.y,h:lift+49,r:47})
      drawRay(g,x,y-lift-10,t,{face:Math.atan2(sin(p.face)*Y,cos(p.face)),move:p.state==='soar'||p.state==='plummet'?1:.25,
         attack:p.attack,hurt:clamp(p.flash*8,0,1),charged:p.charged,enraged:p.hp<p.max*.42,grounded:p.state==='stun'})
      continue
    }
    if(k!=='skiff')oval(g,x,y,k==='maw'?32:k==='warden'?23:k==='siren'?17:10,'#08162999',.39)
    const keeper=k==='keeper'
    if(p.max&&!keeper){
      const big=k==='warden'||k==='maw'
      aimPoints.push({x:p.x,y:p.y,r:big?31:p.elite?20:15,h:big?69:k==='siren'?58:k==='heron'?48:p.elite?41:30})
    }
    const face=p.fish?Math.PI/4:Math.atan2(sin(p.face)*Y,cos(p.face))
    const hop=k==='fox'&&p.bounce?Math.abs(sin(p.bounce*10))*6:0
    if(k==='lio'&&!(s.t-s.ceremony<24))mark(g,x,y-40,t,s.p.lantern?'#b3edff':'#ffdd63')
    if(k==='fox'&&!s.p.pip&&D(a,p)<98)mark(g,x,y-25,t,'#ffd67d')
    const pose={face,move:p.move||0,attack:k==='fox'&&p.attack?1-p.attack/.32:keeper&&p.swing?1-p.swing/.23:p.attack||0,hurt:Math.min(1,(p.flash||0)*7),dash:p.dash?1:0,player:p.id||0,dead:!!p.down,elite:p.elite,gear:keeper&&p.id?{...s.p,rune:runeOf(s.p,p.id)}:s.p,fishing:!!p.fish}
    if(keeper)swordPose(p,pose)
    if(p.fence?.left)pose.attack=.08+.21*(1-p.fence.left/p.fence.full)
    if(p.fence){
      pose.gear={...pose.gear,practice:true}
      if(a.id!==p.id)aimPoints.push({x:p.x,y:p.y,r:14,h:33})
    }
    if(keeper&&p.id===4){
      pose.gear={practice:true,arms:3,coat:3,glass:3,rune:1}
      pose.player=2
      pose.outline='#c2fff4'
      g.globalAlpha=.92
      drawActor(g,k,x,y,t,pose)
      g.globalAlpha=1
      continue
    }
    const hidden=keeper&&!s.finale&&items.some(b=>{
      if(p===b||b.kind==='keeper'||b.y<p.y)return false
      if(b.kind==='ray')return Math.abs(b.x-p.x)<47&&(b.y-p.y)*Y-b.lift<37
      const large=b.kind==='warden'||b.kind==='maw'
      const h=b.size||(large?65:36),r=b.size?Math.max(b.r,b.size*.45):large?37:17
      return (b.y-p.y)*Y<h+4&&Math.abs(p.x-b.x)<r+6
    })
    const melee=keeper&&!s.finale&&s.mobs.some(m=>m.state!=='idle'&&m.state!=='submerge'&&m.hp>0&&
      Math.abs(p.x-m.x)<(m.kind==='maw'||m.kind==='warden'?50:29)&&Math.abs(m.y-p.y)<74)
    if(hidden||melee)front.push({x,y,opts:{...pose,outline:colors[p.id]},melee})
    else if(k==='moth')drawMoth(g,p,x,y,t,glow)
    else drawActor(g,k,x,y-hop,t,pose)
    if(keeper)glint(g,p,x,y,face,glow)
    if(p.fish)fishingLine(g,p,x,y,t,oval)
    if(keeper&&team.length>1&&!(p.fence?.left&&p.fence.left<=.2)){
      // Keep the crab's shell, counter window and the other keeper's
      // head legible when a player closes the gap from below.
      const crowded=s.mobs.some(m=>m.state!=='idle'&&m.hp>0&&Math.abs(m.x-p.x)<29&&m.y<p.y+27&&m.y>p.y-96)
      let top=crowded?y+19:y-36
      while(labels.some(v=>Math.abs(x-v.x)<18&&Math.abs(top-v.y)<13))top+=crowded?13:-13
      labels.push({x,y:top,id:p.id})
    }
    if(!keeper&&p.max&&k!=='warden'&&k!=='maw'&&p.state!=='idle'){
      const dy=y-(k==='siren'?62:k==='heron'?52:k==='moth'?43:p.elite?46:34)
      g.fillStyle='#1b0d1a';g.fillRect(x-13,dy,26,4)
      g.fillStyle=p.slow?'#75faff':p.elite?'#ffb43a':'#ff6250';g.fillRect(x-12,dy+1,Math.ceil(p.hp/p.max*24),2)
    }
   }
   if(below(a))drawCave(g,s,L,T,t,team,glow,oval,Y,local)
   for(const v of front)if(!v.melee)drawActor(g,'keeper',v.x,v.y,t,v.opts)
   for(const b of s.bolts){
    const x=X(b),y=Z(b)-9
    if(!b.side&&b.returned){
      g.fillStyle='#ffa555';g.fillRect(x-2-round(b.vx*.05),y-1-round(b.vy*.05*Y),4,3)
      g.fillStyle='#fe7354';g.fillRect(x-1-round(b.vx*.09),y-round(b.vy*.09*Y),3,2)
    }
    if(b.lit){
      glow(g,x,y,26,'255,193,47',.97)
      oval(g,x,y,7,'#ffeb7a',1,2)
    }
    glow(g,x,y,19,b.side?['255,165,72','80,221,255','120,255,174','192,139,255'][b.rune]:'255,60,70',.88)
    oval(g,x,y,4,b.side?['#ffd472','#73f4ff','#8fffbd','#d496ff'][b.rune]:'#ff6255',1)
    oval(g,x,y,2,'#fffbd3',1)
   }
   drawCuts(g,s,L,T,glow)
   for(const f of this.fx){
     const k=clamp(f.time/f.len,0,1),x=X(f),y=Z(f)-8
     f.time+=dt
     g.globalAlpha=1-k*k
     if(f.type==='step')continue
     if(f.type==='cultivate'){
       blossom(g,f,x,y,k,T,L,glow)
     }else if(f.type==='post'){
       for(let i=0;i<4;i++){
         const t=(k-.14*i)*1.95
         if(t<0||t>1)continue
         const u=x+(i%2?1:-1)*(i<2?71:113),v=y-(i<2?-9:72)
         glow(g,u,v,41+k*20,i<2?'255,167,75':'73,230,201',.42*(1-t))
         for(let j=0;j<24;j++){
           const r=(j%3?52:68)*(1-(1-t)**3)
           const theta=j*tau/24+.13
           g.fillStyle=j%2?'#fff59c':i<2?'#ffa55d':'#62fff5'
           g.fillRect(round(u+cos(theta)*r),round(v+sin(theta)*r+t*t*43),2,3)
         }
       }
     }else if(f.type==='buoy'&&f.no){
       oval(g,x,y+8,36+63*k,f.bull?'#aaffee':'#ffe39b',Y,2)
     }else if(f.type==='find'){
       const u=y-23-round(14*Math.sin(Math.min(1,k*2)*1.57))
       glow(g,x,u,22,'255,212,124')
       drawFind(g,f.index,x,u,t)
     }else if(f.type==='pin'){
       oval(g,x,y+8,8+44*k,'#fff3b8',Y,2)
       glow(g,x,y,30,'255,168,53',.52)
     }else if(f.type==='lightning'){
       skyFlash(g,x,y,t,glow)
       oval(g,x,y+9,8+49*k,'#cdffff',Y,2)
     }else if(f.type==='signalHorn'){
       oval(g,x,y+8,18+k*176,'#edeee0',Y,1.5)
       for(let i=0;i<9;i++){
         const d=(k-i*.025)*401
         if(d<0)break
         const u=round(x+d*cos(f.face)),v=round(y+d*sin(f.face)*Y-25*sin(k*Math.PI))
         glow(g,u,v,22,'255,211,98',.53)
         diamond(g,u,v,'#fff6a5')
       }
     }else if(f.type==='canvas'){
       oval(g,x,y+9,22+k*39,'#acfffd',Y,2)
     }else if(f.type==='sever'||f.type==='crash'){
       const violet=f.type==='sever'
       glow(g,x,y,37,violet?'210,91,255':'255,175,93',.56)
       for(let j=0;j<16;j++){
         const a=j*8.42,r=13+k*(24+9*cos(j*2.7))
         g.fillStyle=violet?(j%2?'#f9aaff':'#fff2fc'):(j%2?'#ffc86e':'#fff8a2')
         g.fillRect(round(x+r*cos(a)),round(y+r*Y*sin(a)-12*sin(k*3.14)),2,3)
       }
     }else if(f.type==='wake'){
       oval(g,x,y+9,8+k*33,'#abfaff',Y,2)
       for(let i=0;i<10;i++){
         let a=i*4.8,h=5+21*(.5+.5*sin(i*31))
         g.fillStyle=i%2?'#49bcc8':'#bcffff'
         g.fillRect(round(x+cos(a)*k*31),round(y+sin(a)*k*15-h*sin(k*3)),2,4)
       }
     }else if(f.type==='block'){
       const h=round(y-14-k*11)
       for(let j=-2;j<=2;j++){
         g.fillStyle=j%2?'#8dc5ec':'#fffccc'
         g.fillRect(x+round(j*k*13),h+round(6*Math.abs(j)),2,3)
       }
     }else if(f.type==='frost'){
       oval(g,x,y,240*k,'#bdeaea',Y,2)
       glow(g,x,y,240*k,'123,237,255',.6)
     }else if(f.type==='thaw'){
       glow(g,x,y,45,'190,246,255',.8)
       for(let j=0;j<12;j++){
         const u=x+Math.cos(j*2.1)*k*42,v=y+Math.sin(j*2.1)*k*22-8
         diamond(g,round(u),round(v),j%2?'#ffaf65':'#baf8ff')
       }
       g.font='bold 11px Harbor';g.textAlign='center';g.lineWidth=2;g.strokeStyle='#221732'
       const row=y-(f.high?73:25)-k*23
       g.strokeText('SHATTER',x,row);g.fillStyle='#fff3c1';g.fillText('SHATTER',x,row)
     }else if(f.type==='snap'){
       glow(g,x,y,72,'255,194,69')
       for(let j=0;j<18;j++){
         const u=x+Math.cos(j*9.16)*k*50,v=y+Math.sin(j*9.16)*k*33
         g.fillStyle='#fff4a1';g.fillRect(round(u),round(v),3,4)
       }
     }else if(f.type==='catch'){
       g.globalAlpha=Math.min(1,4*(1-k))
       const h=round(y-34-8*Math.sin(k*3))
       glow(g,x,h,26,'255,225,117')
       drawFish(g,f.spot,x,h,t)
     }else if(f.type==='heart'){
       const h=round(y-15-k*20)
       g.fillStyle='#ff7575'
       g.fillRect(x-4,h,3,3);g.fillRect(x+1,h,3,3)
       for(let i=0;i<4;i++)g.fillRect(x-4+i,h+2+i,8-i*2,1)
       g.fillStyle='#ffdab8';g.fillRect(x-3,h+1,2,1)
     }else if(f.type==='note'){
       glow(g,x,y-36,45,'82,255,226',.93)
       oval(g,x,y+5,14+k*37,'#b8ffff',Y,2)
       g.font='11px Harbor';g.textAlign='center';g.fillStyle='#edfff3'
       g.fillText(features.find(o=>o.x===f.x&&o.tone)?.name?.split(' ')[0]||'',x,y-50-12*k)
     }else if(f.type==='steam'){
       glow(g,x,y-21,49,'248,201,148',.81*(1-k))
       for(let i=0;i<19;i++){
         const u=x+round((i%5-2)*(4+7*k)+sin(i*3+k*8)*4)
         const v=y-17-round((20+i%6*5)*k+sin(k*3.1)*9)
         g.fillStyle=(i%4?'rgba(187,220,237,':'rgba(255,241,209,')+(.85*(1-k))+')'
         g.fillRect(u,v,round(3+6*k),5)
       }
     }else if(f.type==='silence'){
       glow(g,x,y-18,67,'255,186,74',.71)
       for(let j=0;j<21;j++){
         const a=j*2.4,r=15+(j%4+1)*k*17
         const dx=x+round(cos(a)*r),dy=y-23+round(sin(a)*r*.65-12*sin(k*3))
         diamond(g,dx,dy,j%2?'#ffcf51':'#fff6ac')
       }
     }else if(f.type==='breaker'){
       oval(g,x,y+8,38*(1-k*.5),'#b0ffff',Y,3)
       glow(g,x,y,42,'73,228,253')
       for(let i=0;i<22;i++){
        let a=i*8.41,h=12+38*(.5+.5*sin(i*31))
        const u=round(x+cos(a)*k*40),v=round(y+sin(a)*k*22-h*sin(k*2.58))
        g.fillStyle='#64cadc';g.fillRect(u-2,v,4,6)
        g.fillStyle='#daffff';g.fillRect(u-1,v-2,3,4)
       }
     }else if(f.type==='peal'){
       ripple(g,f,x,y,k)
     }else if(f.type==='chord'){
       glow(g,x,y-16,24,'104,241,255',.52*(1-k))
       for(let j=0;j<7;j++){
         const u=x+round(cos(j*6)*14)
         diamond(g,u,round(y-4-j*3-k*27),'#cefffd')
       }
     }else if(f.type==='parry'||f.type==='perfect'){
       if(f.call){
         for(let j=0;j<19;j++){
           const theta=j*2.396,d=(1-(1-k)**3)*(16+j%7*3)
           g.fillStyle=j%3?'#ffc3b6':'#fff4d8'
           g.fillRect(round(x+d*cos(theta)),round(y-10+d*.6*sin(theta)-16*sin(k*3)),2+j%3,2)
         }
       }
       glow(g,x,y,40,'80,240,220',f.call?.38:.54)
       const label=f.call||(f.type==='parry'?'PARRY':'PERFECT')
       g.font='bold 10px Harbor';g.textAlign='center';g.lineWidth=2;g.strokeStyle='#112642'
       const lift=f.type==='parry'&&!f.call?48:32
       g.strokeText(label,x,y-lift-k*16);g.fillStyle='#a6fff2';g.fillText(label,x,y-lift-k*16)
     }else if(f.type==='swing'){
       trail(g,f,x,y,k)
     }else if(f.type==='hit'||f.type==='kill'){
       impact(g,f,x,y,k,glow)
     }else if(['bell','revive','heal','burst','thunder'].includes(f.type)){
       oval(g,x,y,(f.type==='bell'?280:63)*k,'#baffdf',Y,2)
       glow(g,x,y,45,'134,255,218',f.type==='burst'?.34:.54)
     }else{
       g.fillStyle=f.type==='hurt'?'#ff574a':f.type==='dash'?'#71f0ea':'#ffe49e'
       for(let j=0;j<12;j++){
        const r=(j%3+1)*k*12
        g.fillRect(round(x+cos(j*2.4)*r),round(y+sin(j*2.4)*r*.65-10*k),2,2)
       }
       if(f.n&&f.type!=='kill'){
        g.font='bold 10px Harbor';g.textAlign='center';g.fillText(f.n,x,y-15-k*21)
       }
     }
     g.globalAlpha=1
   }
   g.globalAlpha=1
   if(s.angler)for(const m of s.mobs)if(m.kind==='maw'&&m.state!=='submerge'&&visible(m,85))carapace(g,m,X(m),Z(m),t,true)
   for(const m of s.mobs)if(m.kind==='crab'&&m.state!=='idle'&&visible(m,60)&&team.some(b=>D(b,m)<58)){
     guardArc(g,m,X(m),Z(m),true)
   }
   // The front of a spell can hide a hood and a winding arm for the
   // whole counter window. Keep the keeper legible inside a crowded hit.
   for(const v of front)if(v.melee)drawActor(g,'keeper',v.x,v.y,t,v.opts)
   for(const f of this.fx)if(f.type==='hit'&&f.n){
     const k=clamp((f.time-dt)/f.len,0,1)
     g.globalAlpha=Math.min(1,(1-k)*2.3)
     readHit(g,f,X(f),Z(f)-(f.high?34:8),k)
   }
   g.globalAlpha=1
   this.fx=this.fx.filter(f=>f.time<f.len)
   g.fillStyle=s.p.won?'#ffbb4119':T> -1050?'#09164a36':'#0b19401f';g.fillRect(0,0,w,h)
   g.globalCompositeOperation='lighter'
   for(const [x,y,r,c] of lights)glow(g,x,y,r+2*sin(t*5+x),c,.37)
   for(let b of team)glow(g,X(b),Z(b)-9,47,'255,165,66',.12)
   g.globalCompositeOperation='source-over'
   if(s.finale){
     releaseLight(g,s.finale,L,T,drawFarewell,glow,oval)
     return
   }
   skylight(g,s,L,T,w,h,glow)
   for(let {x,y,id} of labels){
     g.fillStyle='#060915de';g.fillRect(x-7,y-8,15,10)
     g.fillStyle=id===4?'#ffecba':colors[id];g.font='bold 9px Harbor';g.textAlign='center'
     g.fillText(id===4?'Lio':'P'+(id+1),x,y)
   }
   if(foundry)cinders(g,s,L,T)
   if(spring)petals(g,s,L,T,glow)
   for(const m of s.mobs)if(m.state==='stun'&&visible(m,96)){
     const x=X(m),y=Z(m)-(m.kind==='ray'?45:m.kind==='maw'||m.kind==='warden'||m.kind==='siren'?70:m.kind==='heron'?62:m.elite?55:43)
     for(let j=0;j<3;j++){
       const a=j*tau/3+t*6
       const u=round(x+cos(a)*11),v=round(y+sin(a)*3)
       diamond(g,u,v,'#291c36')
       g.fillStyle='#ffe27e'
       g.fillRect(u-2,v,5,1);g.fillRect(u,v-2,1,5)
       g.fillStyle='#fffee4';g.fillRect(u,v,1,1)
     }
   }
   if(hearing)beacon(g,s,L,T,glow)
   if(s.zenith)starfall(g,s,L,T,w,h,glow)
   if(currentPin){
     const taut=!s.mobs.some(m=>m.locked&&m.state==='haul')
     pinMarker(g,currentPin,L,T,t,taut,taut&&local.some(a=>reachesPin(a,currentPin)))
   }
   for(const m of s.mobs)if(m.state==='wind'&&visible(m,85))counterCue(g,m,X(m),Z(m))
   seaSky(this,g,s)
   if(racing(a))bearing(g,s,a,X(a),Z(a))
   if(s.storm)stormSky(g,s,L,T)
   lanterns(g,s,this,sprite,glow)
   for(let j=0;j<34;j++){
    const x=round(((j*131+t*9-L*.72)%w+w)%w),y=round(((j*57+sin(j+t)*4-t*4-T*.72)%h+h)%h)
    g.fillStyle=j%3?'#ffdb8390':'#f4ffdbba';g.fillRect(x,y,1+j%2,1)
   }
 }
}
