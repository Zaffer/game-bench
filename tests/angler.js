import {create,player,tick,action,fresh,maxHP} from '../dist/sim.js'
import {D,angle} from '../dist/world.js'
import assert from 'node:assert/strict'
function fight(num,gear,style){
 const p={...fresh(),tide:2,west:true,east:true,arms:gear,coat:gear,glass:Math.min(gear+1,3),charms:{1:1},gems:3,aims:[3,0,1,2]}
 const s=create(p)
 for(let id=0;id<num;id++)s.players[id]=player(id,p,{x:id*12,y:-4742})
 action(s,s.players[0],'use')
 assert.ok(s.angler)
 let damage=0,parries=0,bites=0,blocks=0
 const angler=s.mobs.find(m=>m.kind==='maw')
 assert.equal(angler.state,'submerge')
 assert.ok(angler.timer>=1)
 assert.ok(s.players.every(a=>D(angler,a)>90))
 while(s.t<110&&s.angler){
   const inputs=s.players.map((a,i)=>{
    const dist=D(a,angler),dir=angle(a,angler)
    const wind=angler.state==='wind'
    const danger=wind&&angler.timer<.16&&angler.timer>.07
    const dodge=style===2&&danger&&dist<80
    const hit=style===3?wind&&angler.timer<.18&&angler.timer>.08||!wind&&angler.state!=='lure':true
    const moving=style>0&&(dodge||dist>28||style===4)
    const heading=dir+(dodge?Math.PI*.7:style===4&&dist<50?Math.PI*.45:0)
    return {x:moving?Math.cos(heading):0,y:moving?Math.sin(heading):0,hit,flare:true,dash:dodge,heal:a.hp<maxHP(p)*.55}
   })
   tick(s,inputs,1/120)
   for(const e of s.events){
    if(e.type==='hurt'||e.type==='down')damage+=e.n||1
    if(e.type==='parry')parries++
    if(e.type==='swing'&&e.enemy)bites++
    if(e.type==='block')blocks++
   }
   s.events=[]
 }
 return {num,gear,style,win:p.prism,secs:s.t|0,damage,parries,bites,blocks}
}
for(const style of [0,1,2,3,4]){
 const rows=[]
 for(let num of [1,2,4])for(let gear of [1,2,3])rows.push(fight(num,gear,style))
 assert.equal(rows.filter(r=>r.win).length,style<2?0:9)
 console.log(['Stationary','Pursuit','Dodge','Counter','Circle'][style],rows.filter(r=>r.win).length,'/ 9',rows.map(r=>(r.win?'':'L')+r.secs).join(' '))
}
