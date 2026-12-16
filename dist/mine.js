import {angle,D,below,lamps,shaft,exitShaft,pool,ore,walkable,features} from './world.js'

export const nextLight=(p,i)=>p.aims[i]===[3,0,1,2][i]
export function links(p){
 let lit=0
 while(lit<4&&nextLight(p,lit))lit++
 return lit
}
export function loadMine(p){
 if(!p.aims)p.aims=[1,3,3,3]
 p.gems??=0;p.prism??=false
}
export function caveGoal(s,a){
 if(s.p.prism)return 'Storm lens recovered · Return through the stair'
 if(!links(s.p)&&a.y>-3860)return 'Follow either passage to the Lensworks'
 if(links(s.p)<4)return 'Connect the four lenses · '+links(s.p)+' / 4'
 if(!s.angler)return 'Wake the lure in the Black Pool'
 return 'Defeat the Hollow Angler'
}
export function caveTarget(s,a){
 if(!below(a))return
 if(s.p.prism)return exitShaft
 const n=links(s.p)
 if(n===4)return pool
 if(a.y>-3580)return {x:a.x>0?440:-440,y:-3690}
 return lamps[n]
}
function fx(s,type,at,more){s.events.push({type,x:at.x,y:at.y,...more})}
function message(s,a,text){fx(s,'message',a,{text})}
export function gate(s,a){
 if(!below(a)||links(s.p)===4)return
 if(a.y<-4414){
   a.y=-4414
   if(!a.warn||a.warn<s.t){message(s,a,'The seal is dark. Close the circuit at the lenses.');a.warn=s.t+4}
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
  a.inv=1.6;a.dash=0
  fx(s,'descent',a,{player:a.id,exiting})
 }else if(f.type==='mirror'){
   const n=links(p)
   if(f.order<n||n===4)return
   p.aims[f.order]=(p.aims[f.order]+1)%4
   const now=links(p)
   fx(s,'crystal'+(1+now%3),f)
   if(now===4){
    fx(s,'bell',f)
    message(s,f,'Light pours through the north seal. The way is open.')
   }else if(now>n)message(s,f,'The light catches · '+now+' / 4 linked')
   else if(f.order>n)message(s,f,'This lens needs light. Start at the glowing one.')
 }else if(f.type==='ore'){
   const choice=ore.indexOf(f)
   if(p.gems&(1<<choice))return
   p.gems|=1<<choice
   fx(s,'pick',f)
   message(s,f,choice?'Moonstone · The crew recovers lantern charge faster':'Sunstone · The crew restores 10 more health per flask')
 }else if(f.type==='pool'&&!s.angler&&!p.prism){
   s.angler=true
   spawn(s,'m',0,-4675,17,'angler')
   message(s,a,'Get behind its shell or dodge the bite to stun it!')
   fx(s,'thunder',a)
 }
}
export function drawCave(g,s,L,T,t,party,glow,oval,Y){
 const X=p=>Math.round(p.x-L),Z=p=>Math.round(p.y*Y-T)
 const n=links(s.p)
 // Lens arrows and the light path they redirect.
 function ray(x,y,u,v,lit){
   g.beginPath();g.moveTo(x,y);g.lineTo(u,v)
   g.strokeStyle=lit?'#00b3f779':'#89f3dd58';g.lineWidth=lit?7:2;g.stroke()
   g.strokeStyle=lit?'#bffff5':'#75f0e995';g.lineWidth=1;g.stroke()
   if(lit)for(let j=0;j<4;j++){
     const k=(t*.7+j*.25)%1
     glow(g,x+(u-x)*k,y+(v-y)*k,9,'85,254,244',.63)
   }
 }
 if(T<-3600*Y&&T>-4700*Y){
   const basis={x:0,y:-4074}
   ray(X(basis),Z(basis)-29,X(lamps[0]),Z(lamps[0])-29,true)
   for(const f of lamps){
     const i=f.order,x=X(f),y=Z(f)-29,b=lamps[(i+1)%4],r=s.p.aims[i]*Math.PI*.5
     const lit=i<=n
     if(i<n)ray(x,y,X(b),Z(b)-29,true)
     else{
       const u=x+Math.cos(r)*39,v=y+Math.sin(r)*23
       ray(x,y,u,v,lit)
       g.fillStyle=lit?'#fff8bc':'#b8b7b9'
       g.save();g.translate(u,v);g.rotate(r);g.beginPath();g.moveTo(5,0);g.lineTo(-3,-4);g.lineTo(-3,4);g.fill();g.restore()
     }
     if(i===n)oval(g,x,y+29,18+Math.sin(t*5)*2,'#ffd471',Y,1.6)
   }
   if(n<4){
     const y=Z({y:-4414})
     for(let i=-54;i<=54;i+=6){
       const h=27+Math.round(8*Math.cos(t*2+i))
       g.fillStyle='#d174ff99';g.fillRect(i-L,y-h,2,h)
       glow(g,i-L,y-h/2,19,'155,75,235',.23)
     }
   }
 }
 if(!s.angler&&!s.p.prism){
  const x=X(pool),y=Z(pool)-27
  glow(g,x,y,40,'105,241,239',.56)
  oval(g,x,y,4+Math.sin(t*4),'#cefff9',1)
 }
 g.fillStyle='#0d092436';g.fillRect(0,0,g.canvas.width,g.canvas.height)
 for(let a of party)if(below(a)){
   glow(g,X(a),Z(a)-4,102,'253,179,109',.14)
 }
}
