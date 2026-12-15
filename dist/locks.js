import {underways,TAU,pt,dist,places,sites} from './world.js'
import {depths} from './depths.js'
import {freePoint,spawn,polar,dir,maxHp,earn,burst,hurt,fan,ring,cap} from './game.js'

export const lockNames=['Fire relay','Lantern cipher','The long watch']
export const lockHelp=[
 'Take the living flame from the fire. Carry it to a dark column and use it there. Return for each flame. Dodge through the rotating rays.',
 'Light all five stones. Each stone changes itself and both neighbors. The central pillar restarts the pattern.',
 'Stand in the moving blue circle to hold the light. Defeat attackers or evade them until the light is full.'
]
export const relics=[
 ['Ashglass','Cuts burn for 18% more damage.'],
 ['Blue reed','Bow shots cost 4 less focus.'],
 ['Briar heart','Each successful pulse mends 25 health.'],
 ['Keeper’s vow','Dodge recovers 30% faster.']
]
export const full=(s,i)=>s.locks[i]==7
export const state=(s,a)=>(s.locks[a.region]&(1<<a.order))!=0
export function underground(s){
 let i=s.depth,d=underways[i]
 return d.locks.find(a=>!state(s,a))||d.end
}
export function relocate(g,a){
 g.foes=[];g.shots=[];g.event=null;g.packs={};g.fx=[]
 for(let p of g.players){
 Object.assign(p,freePoint(pt(a.x+p.slot*23,a.y+45)))
 p.hp=maxHp(g.s);p.down=0;p.dash=0;p.inv=1
 }
 g.s.potions=Math.max(g.s.potions,cap(g.s))
 g.fox.x=a.x+43;g.fox.y=a.y+49
}
export function enter(g,i){
 g.s.depth=i;g.s.goal=i-1
 relocate(g,underways[i].door)
 g.send(depths[i]+'  ·  Unseal three chambers below the bell')
 g.sound('bell')
}
function leave(g){
 let i=g.s.depth
 g.s.depth=0;relocate(g,places[i])
 g.sound('bell');g.send(full(g.s,i)?'The guardian is awake  ·  Ring the bell':'Back in the vale')
}
function lanterns(r){
 let mask=31
 for(let n of [[0,2],[1,4],[0,1,3],[0,2,4]][r-1])mask=toggle(mask,n)
 return mask
}
export const toggle=(mask,j)=>mask^(1<<j)^(1<<((j+1)%5))^(1<<((j+4)%5))
function finish(g){
 let {s,event:e}=g,a=e.site
 s.locks[a.region]|=1<<a.order
 g.foes=g.foes.filter(b=>!b.event);g.shots=[];g.event=null
 g.send((full(s,a.region)?'The ascent is open':'Seal broken')+'  ·  45 crowns')
 for(let b of g.players){b.hp=maxHp(s);b.down=0}
 s.potions=Math.max(s.potions,cap(s))
 earn(g,100,45);burst(g,a);g.sound('win');g.save()
}
export function useDepth(g,p,a){
 const {s,event:e}=g,i=s.depth,d=underways[i]
 if(a.type=='relic'){
 s.relics[i-1]=true;s.taken[a.id]=s.time;burst(g,a)
 g.send(relics[i-1].join('  ·  '));return
 }
 if(e&&e.stage!=6)return
 if(!e){
 if(a.type=='up')return leave(g)
 if(a.type=='ascent')return full(s,i)?leave(g):g.send('Three seals bar the ascent')
 if(a.type=='coal'||a.type=='dial')return g.send('Start at the center of the room')
 if(state(s,a))return g.send('This chamber is open')
 const k=a.order
 g.event={site:a,region:i,stage:6,progress:0,clock:0,elapsed:0,lights:[],text:lockNames[k],mask:lanterns(i),carriers:{},wave:0}
 if(k==0)g.event.carriers[p.slot]=true
 g.sound('bell');g.send(lockHelp[k]);return
 }
 if(e.site.order==0){
 if(a.type=='coal'){
 if(e.progress&(1<<a.order))return
 if(!e.carriers[p.slot])return g.send('Take a new flame from the central fire')
 e.progress|=1<<a.order;burst(g,a);e.carriers[p.slot]=false
 if(e.progress==15)return finish(g)
 }
 if(a.type=='furnace'){e.carriers[p.slot]=true;burst(g,p)}
 }
 if(e.site.order==1){
 if(a.type=='cipher'){e.mask=lanterns(i);g.send('Lanterns reset')}
 if(a.type=='dial'){
 e.mask=toggle(e.mask,a.order);ring(g,a,'#ffd775',55);g.sound('note'+a.order%3)
 if(e.mask==31)finish(g)
 }
 }
}
const count=mask=>mask.toString(2).split('1').length-1
export function tickDepth(g,e,team,dt){
 let a=e.site,k=a.order,i=a.region
 if(k==0){
 e.text='Fire relay  ·  '+count(e.progress)+' / 4'
 e.rays=[]
 for(let j=0;j<i+1;j++){
 let angle=e.elapsed*(.55+i*.07)+j*TAU/(i+1)
 let v=pt(Math.cos(angle),Math.sin(angle))
 e.rays.push([polar(a,62,angle),polar(a,235,angle)])
 if(e.elapsed<1.8)continue
 for(let b of team){
 let x=b.x-a.x,y=b.y-a.y,r=x*v.x+y*v.y
 if(r>60&&r<235&&Math.abs(x*v.y-y*v.x)<8)hurt(g,b,9,dir(a,b))
 }
 }
 if(e.clock<0&&g.foes.length<6){
 spawn(g,1,polar(a,200,e.elapsed),{event:true});e.clock=5
 }
 }
 if(k==1)e.text='Light all stones  ·  '+count(e.mask)+' / 5'
 if(k==2){
 let angle=e.elapsed*(.27+i*.035)
 let safe=e.safe=polar(a,124+42*Math.cos(e.elapsed*.41),angle)
 let friends=team.filter(b=>dist(b,safe)<68)
 if(friends.length)e.progress+=dt*(1+.15*(friends.length-1))
 let goal=17+2*i
 e.text='Hold the light  ·  '+Math.min(100,Math.floor(100*e.progress/goal))+'%'
 if(e.clock<=0&&g.foes.filter(a=>a.event).length<7){
 e.clock=5
 for(let j=0;j<3;j++)spawn(g,[0,1,2,3,5][(e.wave+j+i)%5],polar(a,217,angle+1.5+j*1.5),{event:true})
 e.wave++
 }
 if(e.progress>=goal)finish(g)
 }
}
export function tickTraps(g){
 let {s}=g
 for(let a of underways[s.depth].traps){
 if((s.time+a.off)%3.3<2.83)continue
 for(let b of g.players){
 let x=b.x-a.x,y=b.y-a.y
 if(dist(a,b)<81&&Math.abs(y+a.angle*x)<20)hurt(g,b,14,dir(a,b))
 }
 }
}
