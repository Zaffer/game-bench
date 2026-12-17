// The hammer drives three floor valves. A pack can trip them too.
// Once the yard is clear the steam can be used to temper the blades.
import {D,angle,grates,hammer,worksYard} from './world.js'
export const radius=41
export const inYard=a=>Math.abs(a.x+550)<245&&D(a,worksYard)<237
export const threatened=s=>s.mobs.some(m=>m.zone===11&&m.hp>0)
export const atGrate=a=>grates.findIndex(g=>D(a,g)<=radius)
export const whiteHot=b=>b&&b.age>=.7&&b.age<1
export const finished=(p,i)=>!!(p.steel&(1<<i))
const count=p=>grates.filter((g,i)=>finished(p,i)).length
const send=(s,o,type,data)=>s.events.push({type,x:o.x,y:o.y,...data})
const announce=(s,o,text)=>send(s,o,'message',{text})
function start(s,combat){
 s.press={age:combat?0:-.84,combat,lit:0,ready:0}
 send(s,hammer,'pressure')
}
export function workHammer(s,a){
 if(s.p.tide<2||D(a,hammer)>68)return
 if(threatened(s)){
   if(!s.press)start(s,true)
   return
 }
 if(s.p.steel===7){
   a.empower=5
   send(s,a,'glint')
   announce(s,a,'Tide steel · Swing once. Run sideways to bend the returning wave.')
   return
 }
 if(s.press&&!s.press.combat){
   s.press=null
   send(s,hammer,'block')
   return
 }
 start(s,false)
 announce(s,a,'Stand on a blue grate. Tap strike on gold. Each grate tempers the blade once.')
}
export function temper(s,a){
 const b=s.press
 if(!b||b.combat||!whiteHot(b))return
 const i=atGrate(a)
 if(i<0||finished(s.p,i)||b.ready&(1<<i))return
 b.ready|=1<<i
 send(s,a,'glint',{player:a.id})
}
export function forgePrompt(s){
 return threatened(s)?s.press?'Venting steam':'Fire the vents':s.p.steel===7?'Test the blade':s.press&&!s.press.combat?'Stop the hammer':'Temper blades'
}
export function smithGoal(s,a){
 const b=s.press
 if(threatened(s)){
   if(b&&b.age<1)return atGrate(a)>=0?'Steam rising · Dash clear!':'Stand clear of the steaming grates'
   return 'Lure the pack onto the grates'
 }
 if(s.p.steel===7)return 'Tide steel · Your crescent returns'
 if(!b||b.combat)return 'Temper your blades at the hammer'
 const i=atGrate(a)
 const note=i<0||finished(s.p,i)?'Stand on a blue grate':b.ready&(1<<i)?'Ready':whiteHot(b)?'Strike now!':'Tap strike on gold'
 return note+'  ·  '+count(s.p)+' / 3'
}
export function nextGrate(s){
 return s.press&&!s.press.combat?grates.find((g,i)=>!finished(s.p,i))||hammer:hammer
}
function blast(s,team,hurt,damage){
 for(const m of s.mobs){
   if(m.zone!==11||m.hp<=0)continue
   const index=atGrate(m)
   if(index===-1)continue
   // The steam rises inside the ward. The hound cannot brace against it.
   delete m.guardedBy
   m.state='stun';m.timer=m.total=1.55
   damage(s,m,Math.max(82,Math.ceil(m.max*.55)),angle(grates[index],m),165)
 }
 for(let a of team)if(!a.down&&inYard(a)&&atGrate(a)>=0)hurt(s,a,17)
}
function quench(s,team,b){
 if(!b.ready)return
 const p=s.p
 b.lit=b.ready
 for(let [i,g] of grates.entries())if(b.ready&(1<<i))send(s,g,'crystal'+(i+1))
 p.steel|=b.ready
 if(p.steel!==7)return
 for(let a of team)if(!a.down&&inYard(a))a.empower=6
 send(s,worksYard,'craft')
 announce(s,worksYard,'Tide steel · Swing to send a crescent. It now returns to you.')
}
export function stepPress(s,team,dt,hurt,damage){
 let b=s.press
 if(!team.some(a=>!a.down&&inYard(a))){
   if(b)s.press=null
   return
 }
 if(!b){
   if(threatened(s)&&(team.some(a=>!a.down&&atGrate(a)>=0)||
      s.mobs.some(m=>m.zone===11&&m.hp>0&&m.state!=='idle'&&atGrate(m)>=0)))start(s,true)
   return
 }
 let prev=b.age
 b.age+=dt
 if(prev<.7&&b.age>=.7)send(s,hammer,'pressurePeak')
 if(prev<1&&b.age>=1){
   if(b.combat)blast(s,team,hurt,damage)
   else quench(s,team,b)
   send(s,hammer,'anvil')
 }
 if(b.age>=2.45){
   if(b.combat||s.p.steel===7)s.press=null
   else{
     b.age-=2.45;b.lit=b.ready=0
     send(s,hammer,'pressure')
   }
 }
}
export function foundryStatus(s){
 const b=s.press
 return {hammer:{x:hammer.x,y:hammer.y},mode:b?b.combat?'vent':'tempering':threatened(s)?'armed':'rest',
   gold:!b?.combat&&!!whiteHot(b),impact:b?1-b.age:null,tempered:s.p.steel===7,radius,
   grates:grates.map((g,i)=>({...g,done:finished(s.p,i),ready:!!(b?.ready&(1<<i))}))}
}
