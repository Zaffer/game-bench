import {nearby,dist,pt,walkable} from './world.js'
import {dir,hit,ring,burst,available,maxHp,earn,herbs} from './game.js'

export const tricks=[
 ['Track','Find and gather herbs while you explore.'],
 ['Pounce','Leap onto a foe winding up an attack. Interrupt ordinary enemies.'],
 ['Guardian','Find the weakest friend and restore their health in battle.']
]
export const level=s=>1+Number(s.bond>=8)+Number(s.bond>=20)
export function train(g,index){
 let {s}=g
 let food=s.fish.findIndex(n=>n>0)
 if(index<0||index>2)return
 if(!s.trained[index]){
 if(food<0)return
 s.fish[food]--;s.trained[index]=true
 }
 s.trick=index;g.fox.timer=0;g.fox.lock=null
 g.sound('heal')
}
function happy(g){
 let {s,fox}=g
 const old=level(s)
 s.bond++;fox.joy=1.1
 if(level(s)!=old){burst(g,fox);g.send('Pip grew closer  ·  Bond '+level(s))}
}
export function follow(g,dt){
 const {fox:a,s}=g,p=g.players[0]
 a.timer=Math.max(0,(a.timer||0)-dt)
 a.joy=Math.max(0,(a.joy||0)-dt)
 let d=dist(a,p)
 if(d>390){Object.assign(a,pt(p.x+35,p.y+30));a.lock=null}
 let l=level(s)
 if(!a.timer&&s.trick!=null&&!a.lock){
 if(s.trick==0){
 let plant=nearby(p.x,p.y,146).find(b=>b.type=='plant'&&dist(p,b)<138&&available(s,b))
 if(plant)a.lock={type:'herb',id:plant.id,x:plant.x,y:plant.y,item:plant.item}
 }else if(s.trick==1){
 let foe=g.foes.find(b=>!b.ward&&b.phase=='wind'&&dist(a,b)<176)
 if(foe)a.lock={type:'foe',id:foe.id,x:foe.x,y:foe.y}
 }else if(s.trick==2){
 let ally=g.players.filter(b=>b.hp>0&&b.hp<maxHp(s)*.62&&dist(b,a)<260).sort((a,b)=>a.hp-b.hp)[0]
 if(ally)a.lock={type:'ally',id:ally.slot,x:ally.x,y:ally.y}
 }
 if(!a.lock)a.timer=.12
 }
 if(a.lock){
 let q=a.lock
 let b=q.type=='ally'?g.players.find(k=>k.slot==q.id):q.type=='foe'?g.foes.find(k=>k.id==q.id):q
 if(!b||dist(b,p)>320){a.lock=null;return}
 let v=dir(a,b)
 if(dist(a,b)<20){
 if(q.type=='ally'){
 b.hp=Math.min(maxHp(s),b.hp+15+10*l);ring(g,b,'#57ff9f',49);a.timer=18-l*2
 g.sound('heal')
 }else if(q.type=='foe'){
 hit(g,b,24+l*12,v,9)
 if(!b.boss&&!b.anchor){b.phase='rest';b.wait=.7}
 ring(g,b,'#ffbc63',28);a.timer=4.6-l*.6
 }else if(available(s,{...q,type:'plant'})){
 s.taken[q.id]=s.time;s.bag[q.item]++;earn(g,4,0)
 g.fx.push({k:'text',x:a.x,y:a.y,msg:'+1 '+herbs[q.item],z:20,c:'#cffda1',d:.95})
 a.timer=4-l;g.sound('find')
 }
 happy(g);a.lock=null;return
 }
 const speed=q.type=='foe'?481:263
 a.face=v.x<0?-1:1;a.run=Math.floor(g.t*18)%4
 a.x+=v.x*dt*speed;a.y+=v.y*dt*speed
 return
 }
 let v=dir(a,p)
 if(d>65){
 a.x+=v.x*dt*177;a.y+=v.y*dt*177;a.face=v.x<0?-1:1
 }else if(d<32){
 a.x-=v.x*dt*80;a.y-=v.y*dt*80
 }
 a.run=d>65?Math.floor(g.t*10)%4:0
}
