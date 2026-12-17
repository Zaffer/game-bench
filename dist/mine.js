import {angle,D,below,lamps,shaft,exitShaft,pool,ore,walkable,features} from './world.js'

const initial=[2,3,3,0],solution=[3,0,2,3]
const activeLens=(p,i)=>i===0||i===3||aligned(p,i===1?0:3)
export const aligned=(p,i)=>p.beams[i]===solution[i]&&activeLens(p,i)
export const links=p=>Number(aligned(p,0))+Number(aligned(p,1))+Number(aligned(p,2))+Number(aligned(p,3))
export const pushDir=(a,f)=>(Math.round(angle(a,f)*2/Math.PI)+4)%4
export const direction=['east','south','west','north']
export function readBeams(raw){
 if(raw.prism)return solution.slice()
 // Translate already secured links from the old single circuit.
 if(raw.aims&&!raw.beams){
   const beams=initial.slice()
   for(const i of [0,1,2,3]){
     if(raw.aims[i]!==[3,0,1,2][i])break
     const j=[0,1,3,2][i]
     beams[j]=solution[j]
   }
   return beams
 }
 return initial.map((v,i)=>{
   const d=raw.beams?.[i]
   return Number.isInteger(d)&&d>=0&&d<4?d:v
 })
}
export function loadMine(p){
 p.beams=readBeams(p)
 delete p.aims
 p.gems??=0;p.prism??=false
}
export const reach={pool:100,shaft:78,exitShaft:72,chest:60,ore:54}
export const litGate=(p,a)=>a.y< -4414&&links(p)===4&&!p.prism
export function caveGoal(s,a){
 if(s.p.prism)return 'Storm lens recovered · Return through the stair'
 if(!links(s.p)&&a.y>-3860)return 'Follow either passage to the Lensworks'
 if(links(s.p)<4)return 'Join the beams at the diamond · '+links(s.p)+' / 4'
 if(!s.angler)return 'Wake the lure at the northern skull'
 return 'Defeat the Hollow Angler'
}
export function caveTarget(s,a){
 if(!below(a))return
 if(s.p.prism)return exitShaft
 const n=links(s.p)
 if(n===4)return pool
 if(a.y>-3580)return {x:a.x>0?440:-440,y:-3690}
 let best
 for(const f of lamps){
   const i=f.order
   if(!activeLens(s.p,i)||aligned(s.p,i))continue
   if(!best||D(a,f)<D(a,best))best=f
 }
 return best
}
function fx(s,type,at,more){s.events.push({type,x:at.x,y:at.y,...more})}
function message(s,a,text){fx(s,'message',a,{text})}
export function gate(s,a){
 if(!below(a)||links(s.p)===4)return
 if(a.y<-4414){
   a.y=-4414
   if(!a.warn||a.warn<s.t){message(s,a,'The seal is dark. Join the two beams at the diamond.');a.warn=s.t+4}
 }
}
export function interact(s,a,f,spawn){
 const p=s.p
 if(f.type==='shaft'||f.type==='exitShaft'){
  if(s.mobs.some(m=>m.hp>0&&m.state!=='idle'&&D(a,m)<174)){
    message(s,a,'Shake off your pursuers first.');return
  }
  const exiting=f.type==='exitShaft'
  a.x=exiting?shaft.x+17:0
  a.y=exiting?shaft.y+46:-3230
  a.zone=exiting?9:13
  a.inv=1.6;a.dash=0;a.landing=null
  fx(s,'descent',a,{player:a.id,exiting})
 }else if(f.type==='mirror'){
   const n=links(p)
   if(aligned(p,f.order))return
   const dir=pushDir(a,f)
   p.beams[f.order]=dir
   const now=links(p)
   if(now>n)fx(s,'crystal'+Math.min(3,now),f)
   else fx(s,'block',f)
   if(now===4){
     fx(s,'bell',f)
     message(s,f,'Light pours through the north seal. The way is open.')
   }else if(now>n)message(s,f,'The light catches · '+now+' / 4 linked')
   else if(!activeLens(p,f.order))message(s,f,'The lower lens must send light here first.')
   else message(s,f,'Push from another side. The light travels away from you.')
 }else if(f.type==='ore'){
   const choice=ore.indexOf(f)
   if(p.gems&(1<<choice))return
   p.gems|=1<<choice
   fx(s,'pick',f)
   message(s,f,choice?'Moonstone · The crew recovers lantern charge faster':'Sunstone · The crew restores 10 more health per flask')
 }else if(f.type==='pool'&&!s.angler&&!p.prism){
   s.angler=true
   // Bring up the shell away from the bait and the party, leaving a
   // clear route around the flank and a moment to read the breach.
   const best=[[-122,-4668],[122,-4668],[0,-4612],[-80,-4741],[80,-4741]]
     .map(([x,y])=>({x,y,room:Math.min(...s.players.filter(Boolean).map(b=>D(b,{x,y})))}))
     .filter(v=>D(a,v)<220&&walkable(v.x,v.y,2,26))
     .sort((a,b)=>b.room-a.room)[0]
   const m=spawn(s,'m',best.x,best.y,17,'angler')
   Object.assign(m,{state:'submerge',timer:1.12,total:1.12,landX:m.x,landY:m.y,face:angle(m,a)})
   message(s,a,'Get behind its shell or dodge the bite to stun it!')
   fx(s,'thunder',a)
 }
}
export function drawCave(g,s,L,T,t,party,glow,oval,Y,local){
 const X=p=>Math.round(p.x-L),Z=p=>Math.round(p.y*Y-T)
 const n=links(s.p)
 // A line of light starts from each side of the water wheel. Beams
 // latch into aligned sockets, so two people can work independently.
 const paint=['85,254,244','255,150,43','236,216,255']
 const ink=['#aafffe','#ffee96','#ffffff']
 function ray(x,y,u,v,j,power=1){
   const lit=power>0
   g.beginPath();g.moveTo(x,y);g.lineTo(u,v)
   g.strokeStyle=lit?'rgba('+paint[j]+',.32)':'#aa99d16a';g.lineWidth=lit?5:2;g.stroke()
   g.strokeStyle=lit?ink[j]:'#958cbc';g.lineWidth=1;g.stroke()
   if(lit){
     const count=power===1?4:2
     for(let h=0;h<count;h++){
       const k=(t*.7+h/count)%1
       glow(g,x+(u-x)*k,y+(v-y)*k,9,paint[j],.62)
     }
   }
 }
 function tip(x,y,r,color){
   g.save();g.translate(x,y);g.rotate(r)
   g.beginPath();g.moveTo(6,0);g.lineTo(-4,-4);g.lineTo(-2,0);g.lineTo(-4,4);g.closePath()
   g.strokeStyle='#0a0d1b';g.lineWidth=2;g.stroke()
   g.fillStyle=color;g.fill()
   g.restore()
 }
 if(T<-3600*Y&&T>-4800*Y){
   const center={x:0,y:lamps[1].y},cx=X(center),cy=Z(center)-29
   const top=Z({y:-4414})
   for(const i of [0,3]){
     const f=lamps[i]
     ray(cx,Z(f)-29,X(f),Z(f)-29,i===0?0:1)
   }
   for(const f of lamps){
     const i=f.order,x=X(f),y=Z(f)-29,r=s.p.beams[i]*Math.PI*.5
     const j=i<2?0:1,lit=activeLens(s.p,i)
     const to=i===0?lamps[1]:i===3?lamps[2]:center
     if(aligned(s.p,i)){
       ray(x,y,X(to),Z(to)-29,j)
       oval(g,x,y+29,16,ink[j],Y,1.5)
       continue
     }
     const u=x+Math.cos(r)*39,v=y+Math.sin(r)*25
     ray(x,y,u,v,j,lit?.5:0)
     tip(u,v,r,lit?ink[j]:'#b6a1c8')
     if(lit)oval(g,x,y+29,18+Math.sin(t*5)*2,ink[j],Y,1.35)
     for(const a of local){
       if(a.down||D(a,f)>51)continue
       const dir=pushDir(a,f)*Math.PI*.5
       const xx=x+Math.cos(dir)*56,yy=y+Math.sin(dir)*35
       g.beginPath();g.moveTo(x,y);g.lineTo(xx,yy)
       g.strokeStyle='#fff7cd';g.lineWidth=1.5
       g.setLineDash([3,3]);g.lineDashOffset=-t*13;g.stroke();g.setLineDash([]);g.lineDashOffset=0
       tip(xx,yy,dir,'#fff6cd')
     }
   }
   if(n===4){
     ray(cx,cy,cx,top-55,2)
     glow(g,cx,top-55,34,paint[2],.86)
   }
   // The two halves of the receiving crystal match the colour of the branch.
   // Gold collars surround the socket. The upper facets take the light
   // separately and turn white when the seal releases.
   oval(g,cx,cy+30,17,'#0e0a2090',Y)
   for(let h=0;h<3;h++){
     oval(g,cx,cy+28-h*3,13-h*2,'#33233e',.44)
     oval(g,cx,cy+27-h*3,13-h*2,h===2?'#b4ae9c':'#866347',.44,1.5)
   }
   for(let j=0;j<2;j++){
     const on=aligned(s.p,j+1)
     const side=j?1:-1
     for(let h=0;h<6;h++){
       const x=cx+side*(7+h)
       g.fillStyle='#301a2e';g.fillRect(x-1,cy+7+h,3,16-h)
       g.fillStyle='#eab563';g.fillRect(x,cy+6+h*2,1,12-h)
     }
     if(on)glow(g,cx,cy,30,paint[j],.75)
     const dark=['#123345','#643023'][j],medium=['#26849d','#d96236'][j]
     for(let h=0;h<11;h++){
       const x=cx+(j?h:-1-h),high=14-Math.floor(h*1.31)
       g.fillStyle='#130e21';g.fillRect(x,cy-high-2,1,high*2+5)
       g.fillStyle=on?medium:dark;g.fillRect(x,cy-high,1,high*2+1)
       g.fillStyle=on?ink[j]:medium;g.fillRect(x,cy-high,1,high+1)
       g.fillStyle=on?'#fffed7':'#99becc';g.fillRect(x,cy-high,1,1)
       if(h<3){
         g.fillStyle=on?'#fffceb':'#cda867';g.fillRect(x,cy-4+h,1,9-h*2)
       }
     }
   }
   if(n<4){
     for(let i=-54;i<=54;i+=6){
       const h=27+Math.round(8*Math.cos(t*2+i))
       g.fillStyle='#d174ff99';g.fillRect(i-L,top-h,2,h)
       glow(g,i-L,top-h/2,19,'155,75,235',.23)
     }
   }
 }
 if(!s.angler&&!s.p.prism){
  const x=X(pool),y=Z(pool)-27
  const ready=local.some(a=>!a.down&&D(a,pool)<=reach.pool)
  const c=ready?'#93ffe2':'#ffdd73'
  const v=y-23+Math.round(4*Math.sin(t*4))
  glow(g,x,y,40,'105,241,239',.66)
  oval(g,x,y,4+Math.sin(t*4),'#cefff9',1)
  for(let h=0;h<2;h++)for(let i=-8;i<=8;i++){
    const j=v-Math.round(Math.abs(i)*.72)
    g.fillStyle=h?c:'#180f22'
    g.fillRect(x+i-1+h,j-1+h,4-2*h,7-3*h)
  }
  for(let i=0;i<3;i++){
    const u=(t*.62+i/3)%1
    g.globalAlpha=1-u
    oval(g,x,y+25,21+u*53,c,Y,2)
  }
  g.globalAlpha=1
 }
 g.fillStyle='#0d092436';g.fillRect(0,0,g.canvas.width,g.canvas.height)
 for(let a of party)if(below(a)){
   glow(g,X(a),Z(a)-4,102,'253,179,109',.14)
 }
}
