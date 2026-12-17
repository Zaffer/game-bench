import {found} from './salvage.js'
// A shared crew companion. Commands are actions that the host adjudicates.
import {D,angle,move,walkable,features} from './world.js'
export const den={x:-62,y:72}
export const tricks=['Track','Pounce','Rescue']
export const trait=[
 'Pip noses out salvage and brings back tidewort.',
 'Pip darts in after your finishing blow, stunning small prey.',
 'Pip carries a spare flask to a fallen or injured keeper.'
]
export const lessons=['Meet Pip by the west cottage.','Land a third sword strike with Pip nearby.','Share a catch with Pip from this menu.']
export function companion(){
 return {...den,kind:'fox',face:.15,move:0,attack:0,owner:0,recover:0,sprint:0,bounce:0,blocked:0,heel:0}
}
function event(s,type,at,extra){
 s.events.push({type,x:at.x,y:at.y,...extra})
}
function praise(s,text){
 event(s,'heart',s.fox)
 event(s,'message',s.fox,{text})
 s.fox.bounce=.65
}
export function trick(s,cmd,a){
 const p=s.p,f=s.fox
 if(cmd==='meet'&&!p.pip&&D(f,a)<46){
   p.pip=1;p.trick=0;p.follows=true;f.owner=a.id
   praise(s,'Pip joined the crew · Train together from your pack')
   event(s,'friend',f,{player:a.id})
   return
 }
 if(!p.pip)return
 if(cmd==='pet'){
   if(D(a,f)>50){event(s,'message',a,{text:'Get closer to Pip first.'});return}
   praise(s,'Pip leans into your palm.')
 }else if(cmd==='recall'){
   p.follows=!p.follows||f.owner!==a.id;f.owner=a.id
   if(!p.follows){f.home=true;f.mark=null}
   else{f.home=false;f.heel=2}
   event(s,'yip',f)
 }else if(cmd==='share'){
   if(!p.fish||p.pip&4)return
   p.fish--;p.pip|=4;p.trick=2;p.follows=true;f.owner=a.id;f.home=false
   f.recover=0
   praise(s,'Pip learned Rescue · One emergency flask every '+(found(p,1)?30:45)+' seconds')
 }else if(cmd.startsWith('lesson')){
   const k=Number(cmd.slice(6))
   if(!Number.isInteger(k)||k<0||k>=3||!(p.pip&(1<<k)))return
   p.trick=k;p.follows=true;f.owner=a.id;f.home=false
   event(s,'yip',f)
 }
}
export function mark(s,a,m){
 const p=s.p,f=s.fox
 if(!p.follows||D(a,f)>166)return
 if(!(p.pip&2)){
   p.pip|=2
   if(p.trick!==2)p.trick=1
   praise(s,p.trick===2?'Pip learned Pounce · Rescue stays active':'Pip learned Pounce · Now following up your third strike')
 }
 if(p.trick===1&&!f.cool&&m.hp>0)f.mark=m.id
}
function tuck(s,lead){
 const f=s.fox
 for(let j=0;j<8;j++){
   const a=lead.face+Math.PI+j*Math.PI*.25
   const x=lead.x+Math.cos(a)*21,y=lead.y+Math.sin(a)*21
   if(walkable(x,y,s.p.tide,3)){
     f.x=x;f.y=y;f.blocked=0;return
   }
 }
 f.x=lead.x;f.y=lead.y;f.blocked=0
}
function chase(s,target,dt,range,speed){
 const f=s.fox,d=D(f,target)
 if(d<range){f.move=0;f.face=angle(f,target);return true}
 const ox=f.x,oy=f.y
 let dir=angle(f,target)
 if(f.blocked>.16)dir+=1.05
 f.face=dir;f.move=1
 move(f,dt*speed*Math.cos(dir),dt*speed*Math.sin(dir),s.p.tide,3)
 if(Math.hypot(f.x-ox,f.y-oy)<dt*speed*.24)f.blocked+=dt
 else if(f.blocked>.16)f.blocked=f.blocked>.48?0:f.blocked+dt
 else f.blocked=0
 return false
}
export function updateFox(s,team,dt,damage,healMax){
 const p=s.p,f=s.fox,t=s.t
 if(!p.follows){
   f.aboard=false
   if(D(f,den)>80)tuck(s,{...den,face:0})
   if(D(f,den)>17){chase(s,den,dt,14,96);return}
   f.x=den.x+Math.sin(t*.71)*8;f.y=den.y+Math.cos(t*.71)*6
   f.face=Math.cos(t*.71)<0?3:.2;f.move=.4
   const near=team.find(a=>D(a,f)<41)
   if(near){f.face=angle(f,near);f.move=0}
   return
 }
 for(let k of ['bounce','recover','cool','attack','heel','hint'])if(f[k]>0)f[k]=Math.max(0,f[k]-dt)
 const lead=s.players[f.owner]||team[0]
 if(!s.players[f.owner])f.owner=lead.id
 if(lead.boat){
   Object.assign(f,{aboard:true,x:lead.x,y:lead.y,face:lead.face,move:0})
   return
 }
 if(f.aboard){f.aboard=false;tuck(s,lead)}
 const d=D(f,lead)
 if(d>220||f.blocked>1.2){tuck(s,lead);f.heel=.9;return}
 if(p.trick===2&&f.recover<=0){
   const need=team.filter(a=>D(a,lead)<154&&(a.down||a.hp<healMax*.28)).sort((a,b)=>a.hp-b.hp)[0]
   if(need){
    if(chase(s,need,dt,21,172)){
      need.hp=Math.min(healMax,need.hp+50);need.down=0;need.inv=1.4
      f.recover=found(p,1)?30:45
      event(s,'heal',need);praise(s,'Pip brought a spare flask!')
    }
    return
   }
 }
 if(!f.heel&&d<153){
   if(p.trick===1&&f.mark&&!f.cool){
     const m=s.mobs.find(b=>b.id===f.mark)
     if(m&&m.hp>0&&D(lead,m)<130){
       if(chase(s,m,dt,27,244)){
         f.attack=.32;f.cool=found(p,1)?2.2:3.2;f.mark=0;f.heel=.5
         event(s,'yip',f)
         damage(s,m,22,angle(f,m),130)
         if(!['warden','siren','maw','ray'].includes(m.kind)){m.state='stun';m.timer=.76}
       }
       return
     }
     f.mark=null
   }else if(!p.trick&&!f.cool){
     const herb=features.find(o=>o.type==='herb'&&D(o,lead)<102&&!(p.picked[o.id]>t))
     if(herb){
       if(chase(s,herb,dt,17,156)){
         p.herbs++;p.picked[herb.id]=t+150;f.cool=found(p,1)?1.6:2.6;f.heel=1
         event(s,'pick',f)
         event(s,'message',f,{text:'Pip found tidewort · +1'})
       }
       return
     }
     const chest=features.find(o=>o.type==='chest'&&D(o,lead)<127&&!p.open.includes(o.id))
     if(chest){
       if(chase(s,chest,dt,23,146)&&!f.hint){
         f.hint=9;f.bounce=.6;event(s,'yip',f)
       }
       return
     }
   }
 }
 const flank=lead.face+(lead.id%2?2.38:-2.38)
 const spot={x:lead.x+Math.cos(flank)*29,y:lead.y+Math.sin(flank)*29}
 const dest=walkable(spot.x,spot.y,p.tide,4)?spot:lead
 if(chase(s,dest,dt,dest===lead?26:12,d>68?188:126))f.face=lead.fish?1.3:lead.face
}
