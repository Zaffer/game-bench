import {toggle} from '../dist/locks.js'
import {underways} from '../dist/world.js'
// Policy for a human-speed expedition. Only uses positions and walkability exposed to players.
import {sites,dist,walkable,nearRoad,pt} from '../dist/world.js'
import {dir,price,points,maxHp} from '../dist/game.js'
const step=14
function line(a,b,r=7){
 let n=Math.ceil(dist(a,b)/5)
 for(let i=1;i<=n;i++)if(!walkable(a.x+(b.x-a.x)*i/n,a.y+(b.y-a.y)*i/n,r))return false
 return true
}
export function plan(start,goal,reach=45){
 let open=[],seen=new Map()
 function push(v){
 let j=open.length
 while(j>0){
 let k=(j-1)>>1
 if(open[k].f<=v.f)break
 open[j]=open[k];j=k
 }
 open[j]=v
 }
 function pop(){
 let m=open[0],a=open.pop()
 if(open.length){
 let i=0
 while(i*2+1<open.length){
 let j=i*2+1
 if(j+1<open.length&&open[j+1].f<open[j].f)j++
 if(open[j].f>=a.f)break
 open[i]=open[j];i=j
 }
 open[i]=a
 }
 return m
 }
 push({...pt(start.x,start.y),cost:0,f:0})
 for(let j=0;j<85000&&open.length;j++){
 let q=pop(),d=dist(q,goal)
 if(d<reach){
 let path=[pt(q.x,q.y)],a=q
 while(q.from){
 q=q.from
 if(q.from&&line(a,q.from,10))continue
 path.unshift(pt(q.x,q.y));a=q
 }
 return path.slice(1)
 }
 for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)if(u||v){
 let x=q.x+step*u,y=q.y+step*v,b={x,y},key=Math.round(x)*12000+Math.round(y)
 let cost=q.cost+(u*v?19.8:14)
 if(seen.get(key)<=cost+.01||!walkable(x,y,9)||!line(q,b))continue
 if(nearRoad(x,y)>52)cost+=4; if(seen.get(key)<=cost+.01)continue
 seen.set(key,cost)
 push({...b,cost,f:cost+dist(b,goal)*1.45,from:q})
 }
 }
 throw Error('No route from '+Math.round(start.x)+','+Math.round(start.y)+' to '+goal.x+','+goal.y)
}
export function policy(){
 let path=[],target=-1,stamp=0,last=pt(0,0),retry=0
 return function({world:s,trial:e,objective:a,player:p,enemies:foes,near,menu}){
 if(menu=='choice')return 'ending0'
 if(menu=='complete')return 'resume'
 if(menu=='memory')return points(s)?'gifts':'resume'
 if(menu=='gifts')return points(s)?'skill'+[1,2,0,5,4,3][s.skills.length]:'resume'
 if(menu)return 'resume'
 if(!a||p.hp<=0)return {}
 let b=foes.filter(a=>!a.ward&&(a.event||dist(a,p)<180)).sort((a,b)=>dist(a,p)-dist(b,p))[0]
 let goal=a,act=false,focus=false
 if(e){
 target=-1
 if(e.stage==6){
 const d=underways[s.depth]
 if(e.site.type=='watch')goal=e.safe||a
 if(e.site.type=='furnace'){
 goal=e.carriers[0]?d.towers.find(q=>!(e.progress&(1<<q.order))):e.site
 act=near?.id==goal.id
 }
 if(e.site.type=='cipher'){
 for(let n=1;n<32;n++){
 let m=e.mask
 for(let j=0;j<5;j++)if(n&(1<<j))m=toggle(m,j)
 if(m==31){goal=d.pads.find(q=>n&(1<<q.order));break}
 }
 act=near?.id==goal.id
 }
 }else if(e.stage==1){
 goal=sites.find(c=>c.parent==a.id&&c.order==e.seq[e.progress])
 act=!e.preview&&near?.id==goal.id
 }else if(e.stage==2&&e.region!=3){
 let sparks=e.lights.filter(a=>!a.bad).sort((a,b)=>dist(a,p)-dist(b,p))
 goal=sparks.some(a=>a.owner!=null)?a:sparks[0]||a
 }else{
 goal=b||a;focus=!!b
 }
 }else if(near?.id==a.id){target=-1;act=true}
 else{
 if(dist(last,p)>18){last=pt(p.x,p.y);stamp=s.time;retry=0}
 if(s.time-stamp>1){
 target=-1;stamp=s.time;retry++
 if(retry>5)throw Error('Navigation stalled '+JSON.stringify({x:p.x,y:p.y,goal:a.id,near}))
 }
 if(target!=a.id||!path.length){
 path=plan(p,a);target=a.id
 }
 while(path.length&&dist(p,path[0])<12)path.shift()
 goal=path[0]||a
 }
 let v=dir(p,goal),d=dist(p,goal),move=d>(focus?34:6)
 let danger=b&&b.phase=='wind'&&b.wait<.21&&(b.kind=='smash'||b.kind=='charge')&&dist(p,b)<80
 let i={x:move?v.x:0,y:move?v.y:0,act,atk:!!b&&dist(p,b)<53,bow:!!b&&dist(p,b)>=53&&dist(p,b)<276,pulse:!!b&&dist(p,b)<110,roll:danger,heal:p.hp<maxHp(s)*.5}
 return i
 }
}
