import {makeGame,makePlayer,freePoint,tick,command,target,dir,near,maxHp,points,price,interact} from '../dist/game.js'
import {sites,random,dist,pt,terrain,walkable,bank} from '../dist/world.js'
const randomSource=random(8329)
Math.random=randomSource
function assert(x,msg){if(!x)throw Error(msg)}
function run(mode=1,party=1){
 const g=makeGame(),s=g.s
 s.mode=mode;s.locks.fill(7)
 if(party>1)g.players.push(makePlayer(1))
 let menus=[],timings=[],p=g.players[0]
 g.menu=k=>menus.push(k)
 function approach(b){
 let a=freePoint({x:b.x,y:b.y+(b.r||0)+14})
 Object.assign(p,a)
 if(near(g,p)?.id!=b.id){
 for(let i=0;i<48;i++){
 Object.assign(p,freePoint({x:b.x+Math.cos(i)*39,y:b.y+Math.sin(i)*39}))
 if(near(g,p)?.id==b.id)break
 }
 }
 assert(near(g,p)?.id==b.id,'unreachable '+JSON.stringify(b))
 }
 for(let a of sites)if(a.type!="folk")approach(a)
 function play(a){
 approach(a)
 if(party==2)Object.assign(g.players[1],pt(p.x+5,p.y-4))
 interact(g,p)
 assert(g.event,'start '+JSON.stringify(a))
 let t=g.t
 for(let i=0;i<15000&&g.event;i++){
 let e=g.event,action=false
 let enemies=g.foes.filter(a=>a.hp>0&&!a.ward&&(a.event||dist(a,p)<80)).sort((a,b)=>dist(a,p)-dist(b,p)),b=enemies[0]
 let goal=b||a
 if(e.stage==1){
 let stone=sites.find(c=>c.parent==a.id&&c.order==e.seq[e.progress])
 goal=stone
 action=e.preview<=0&&near(g,p)?.id==stone.id
 }
 if(e.stage==2&&e.region!=3){
 let sparks=e.lights.filter(a=>!a.bad).sort((a,b)=>dist(a,p)-dist(b,p))
 goal=sparks.some(a=>a.owner!=null)?a:sparks[0]||a
 }
 let d=dist(p,goal),v=dir(p,goal)
 let direct=b&&b==goal
 let danger=b&&b.phase=='wind'&&b.wait<.15&&(b.kind=='smash'||b.kind=='charge')&&dist(p,b)<80
 let move=d>(direct?35:9)
 let input={x:move?v.x:0,y:move?v.y:0,act:action,atk:!!b&&dist(p,b)<55,bow:!!b&&dist(p,b)>53,pulse:!!b&&dist(p,b)<120,roll:danger,heal:p.hp<maxHp(s)*.45}
 tick(g,[input,{...input,act:false}],1/90)
 }
 let entry=[a.region,a.stage??3,Math.round(g.t-t),s.kills,s.level,Math.round(p.hp)]
 timings.push(entry)
 if(g.event||s.stage[a.region-1]!=(a.stage??3)+1)throw Error(JSON.stringify({entry,event:g.event,p,near:near(g,p),foes:g.foes.map(a=>[a.type,a.x,a.y,a.phase])}))
 while(points(s)>0)command(g,p,'skill',[1,2,0,5,4,3][s.skills.length])
 if(s.coins>=price(s)){
 let camp=sites.find(b=>b.type=='camp')
 approach(camp);interact(g,p);command(g,p,'forge')
 }
 }
 for(let i=0;i<16;i++)play(target(s))
 assert(menus.includes('choice'),'choice missing')
 command(g,p,'ending',party%2)
 assert(menus.includes('complete')&&s.ending,'not completed')
 console.log({mode,party,timings,kills:s.kills,level:s.level,hp:p.hp,seconds:g.t,bytes:JSON.stringify(s).length})
}
run(1,1);run(0,2)
