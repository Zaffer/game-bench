import {follow,train} from './pip.js'
import {enter,relocate,full,underground,tickDepth,useDepth,tickTraps} from './locks.js'
import {underways} from './world.js'
import {random,walkable,terrain,nearby,dist,len,clamp,pt,TAU,sites,camps,packs,places,chapters,bells,names,river,bank} from './world.js'
export const id='emberwake-vale:'
export const one=(x,y)=>{let n=len(x,y)||1;return pt(x/n,y/n)}
export const dir=(a,b)=>one(b.x-a.x,b.y-a.y)
export const polar=(a,d,t)=>pt(a.x+Math.cos(t)*d,a.y+Math.sin(t)*d)
export const foeNames=['Needleback','Lantern wisp','Iron tusk','Cairn','Sentry','Choirmother']
export const bosses=['The Kiln Hart','Ferryman Orin','Mother of Thorns','The Hollow Keeper']
export const residents=[
 ['Bram','The bell was the only thing keeping my forge hot. Now I can hear the birds.','His old striker gives you one free temper.'],
 ['Nell','Every name on my passenger list has a face again.','The ferrymen leave two fresh fish.'],
 ['Idra','I planted the first of those thorns. Little thing, hardly taller than your fox.','She packs sunwort and dewbells for four tonics.'],
 ['Mara','That was my mother singing. I have been humming the other half for sixty years.','Mara teaches Pip a new trick and knots a golden thread around your wrist.']
]
export const herbs=['Fireberry','Amber cap','Dewbell','Sunwort']
export const skills=[
 ['Red edge','Every third cut sends a wave through the pack.'],
 ['Starfall','Loose two flanking arrows with each shot.'],
 ['High water','Pulse heals the party and returns sooner.'],
 ['Slipstream','Leave a burning wake behind every roll.'],
 ['Heartwood','Gain 40 maximum health and resist hits during combos.'],
 ['Night harvest','Recover life on every kill. Perfect rolls fill your focus.']]
export const songs=[
 ['Unbound','The original pulse.'],
 ['Ash · Wildfire','Your pulse charges the next three arrows. Each explodes into sparks on impact.'],
 ['Tide · Haven','Your pulse protects nearby friends and yourself from the next blow.'],
 ['Thorn · Wild growth','A pulse plants a briar that shoots nearby enemies for six seconds.'],
 ['Hollow · Reprise','After one second your pulse echoes, striking every enemy in its original circle.']]
export const songColors=['#6effff','#ff9f35','#67e4ff','#e38aff','#ffe792']
export const tasks=[
 ['Break the hunters’ siege','Read the cinder stones','Keep the kiln alive','Silence the Kiln Hart'],
 ['Ambush the ferry guard','Follow the rising tide','Catch the river lights','Face the Ferryman'],
 ['Cut through the briars','Trace the thorn pattern','Shatter the thorn nests','Free the Choirmother'],
 ['Cross the flooded gate','Sound the last refrain','Shelter the lost voices','Enter the belfry']]
export const narratives=[
 ['The hunters wore the keeper’s mark. Their arrows pointed home.','The first note is a warning. Someone opened the sluices.','A child’s voice in the coals. “She said I could sleep through it.”','The Hart falls to ash. In its ribs, a bell still warming a pair of tiny mittens.'],
 ['The ferrymen carried no coin. Every boat was tied to the village side.','The water remembers an order. “Take the children first.”','Lanterns draw an old shoreline under your feet.','Orin lays down his oar. “We took them all. She never heard us leave.”'],
 ['The thorns have grown around an empty cradle.','A lullaby, played backwards. It sounds like a call for help.','The last vine snaps. Air rushes into a room sealed for years.','A name blooms in the hush. The keeper’s daughter, Mara, survived.'],
 ['Below the flood line, the towers still shine.','Three voices unlock the sluice. A fourth is still singing.','The villagers walk into the light. Only the keeper remains.','The keeper lowers her crown. “Is my little girl still out there?”']]
export function fresh(){
 return {time:0,songs:[0,0,0,0],depth:0,bond:0,trained:[false,false,false],caught:[0,0,0,0,0],trick:null,locks:[0,0,0,0,0],relics:[false,false,false,false],stage:[0,0,0,0],bag:[1,1,0,1],fish:[0,0,0,0,0],coins:0,xp:0,level:1,kills:0,known:[0],taken:{},skills:[],forge:0,potions:3,food:0,ending:'',rank:0,goal:0,mode:1,discover:{},history:[],lastCamp:0,hero:[0,0,100],visits:0}
}
export function makePlayer(slot,x=0,y=0,hp=100){
 return {x,y,slot,hp,face:1,aim:pt(1,0),cd:0,roll:0,inv:0,dash:0,pulse:0,heal:0,combo:0,chain:0,mp:100,run:0,move:pt(0,0),swing:0,down:0}
}
export function target(s){
 if(s.depth)return underground(s)
 if(s.ending)return null
 let i=s.goal
 if(s.stage[i]>=4)i=s.stage.findIndex(n=>n<4)
 if(i<0)return sites.find(a=>a.type=='bell'&&a.region==4)
 return sites.find(a=>a.region==i+1&&(s.stage[i]==3?a.type=='bell':a.type=='trial'&&a.stage==s.stage[i]))
}
export const maxHp=s=>100+(s.level-1)*5+(s.skills.includes(4)?40:0)
export const points=s=>Math.max(0,Math.min(6,Math.floor((s.level+1)/3)+s.stage.filter(n=>n==4).length)-s.skills.length)
export const need=s=>50+25*s.level
export const cap=s=>3+(s.forge>=2?1:0)
const baseHP=[86,68,152,265,210,145]
export function makeGame(s=fresh()){
 let [x,y,hp]=s.hero
 const g={s,players:[makePlayer(0,x,y,hp)],foes:[],shots:[],fx:[],fox:pt(x+29,y+61),packs:{},event:null,t:0,shake:0,stop:0,next:1,send:()=>{},sound:()=>{},menu:()=>{},save:()=>{}}
 return g
}
function scatter(g,a,c,count=8){
 for(let i=0;i<count;i++)g.fx.push({...pt(a.x,a.y),c,d:.22+Math.random()*.33,k:'spark',vx:(Math.random()-.5)*136,vy:-Math.random()*115,z:6})
}
export function ring(g,a,c,r,d=.35){g.fx.push({x:a.x,y:a.y,c,r,d,life:d,k:'ring'})}
function float(g,a,msg,c='#ffecae'){g.fx.push({x:a.x,y:a.y,z:30,c,msg,k:'text',d:.78})}
export function burst(g,a,c='#ffd45a'){scatter(g,a,c,18);ring(g,a,c,63);g.sound('find')}
export function earn(g,xp,coins){
 const {s}=g;s.xp+=xp;s.coins+=coins
 while(s.xp>=need(s)){
 s.xp-=need(s);s.level++
 for(let a of g.players){a.hp=maxHp(s);a.down=0;burst(g,a)}
 g.send('Level '+s.level+(points(s)>0?'  ·  Choose a gift in your journal':'  ·  Vitality restored'))
 }
}
export function move(a,x,y,r=7){
 if(walkable(a.x+x,a.y+y,r)){a.x+=x;a.y+=y;return}
 const speed=len(x,y)
 if(speed<.0001)return
 // Slide parallel to a trunk or wall, keeping a slight bias on head-on contact.
 for(let o of nearby(a.x,a.y,78)){
 if(!o.r||dist(o,{x:a.x+x,y:a.y+y})>=o.r+r)continue
 let v=dir(o,a),side=Math.sign(x*v.y-y*v.x)||1
 let u=(v.y*side+.1*v.x)*speed,w=(-v.x*side+.1*v.y)*speed
 if(walkable(a.x+u,a.y+w,r)){a.x+=u;a.y+=w;return}
 }
 if(Math.abs(x)>.01&&walkable(a.x+x,a.y,r))a.x+=x
 else if(Math.abs(y)>.01&&walkable(a.x,a.y+y,r))a.y+=y
 else for(let i of [1,-1])if(walkable(a.x+y*i,a.y-x*i,r)){a.x+=y*i;a.y-=x*i;break}
}
export function freePoint(a){
 if(walkable(a.x,a.y,10))return pt(a.x,a.y)
 for(let r=8;r<300;r+=10)for(let i=0;i<16;i++){
 let p=polar(a,r,i*TAU/16);if(walkable(p.x,p.y,10))return p
 }
 return pt(0,0)
}
export function spawn(g,type,pos,data={}){
 const boss=data.boss||0,difficulty=g.s.mode
 let hp=Math.round((boss?3000+boss*1170+g.s.rank*320:baseHP[type]*(data.anchor?2:data.event?1.25:1))*(1+(g.players.length-1)*.72)*(difficulty==2?1.23:difficulty==0?.8:1)*(data.elite?2:1))
 let a={...freePoint(pos),type,id:g.next++,hp,max:hp,face:1,phase:'hunt',wait:.4+Math.random()*.75,hit:0,stun:0,age:0,atk:0,v:pt(0,0),home:pt(pos.x,pos.y),...data}
 g.foes.push(a)
 return a
}
function shot(g,a,v,speed,dmg,own=false,extra={}){
 g.shots.push({x:a.x,y:a.y,vx:v.x*speed,vy:v.y*speed,dmg,own,life:1.7,...extra})
}
export function fan(g,a,v,n,angle,speed,dmg,own=false,extra){
 let t=Math.atan2(v.y,v.x)
 for(let i=0;i<n;i++)shot(g,a,polar(pt(0,0),1,t+(i-(n-1)*.5)*angle),speed,dmg,own,extra)
}
export function hit(g,a,dmg,v=pt(0,0),force=3){
 if(a.hp<=0)return
 if(a.ward)return
 let damage=Math.round(dmg*(a.phase=='rest'&&a.boss?1.28:1))
 if(a.boss&&g.event&&g.event.wave<2){
 const limit=Math.ceil(a.max*(.68-g.event.wave*.35))
 damage=Math.min(damage,Math.max(0,a.hp-limit))
 if(!damage)return
 }
 a.hp-=damage;a.hit=.068
 if(!a.boss&&!a.anchor)move(a,v.x*force,v.y*force,9)
 scatter(g,a,'#ff9855',4);float(g,a,damage)
 g.sound('hit')
 if(a.hp>0)return
 burst(g,a,a.boss?'#fff3a9':'#85ffe1')
 if(a.boss)g.shake=6
 g.s.kills++;earn(g,a.boss?110:a.elite?30:9,a.boss?45:a.elite?12:3)
 for(let p of g.players)if(p.hp>0){
 p.hp=Math.min(maxHp(g.s),p.hp+(g.s.skills.includes(5)?8:1));p.mp=Math.min(100,p.mp+10)
 }
}
export function hurt(g,p,amount,v){
 if(p.hp<=0)return
 if(!p.inv&&p.shield>0){
 p.shield=0;p.inv=.46;ring(g,p,'#9befff',53);float(g,p,'Guard','#9befff');g.sound('heal');return
 }
 if(p.inv>0){
 if(p.dash>.045&&!p.perfect){
 p.perfect=true;p.roll=.14;p.mp=g.s.skills.includes(5)?100:Math.min(100,p.mp+33)
 float(g,p,'Perfect','#78fff1');ring(g,p,'#78fff1',65);g.sound('find')
 }
 return
 }
 let n=Math.ceil(amount*[.47,1,1.43][g.s.mode]*(g.s.skills.includes(4)&&p.chain>0?.74:1))
 p.hp=Math.max(0,p.hp-n)
 p.inv=.57;p.hurt=.22
 g.shake=3;g.sound('hurt');float(g,p,'−'+n,'#ff6352');scatter(g,p,'#ff3c32')
 move(p,v.x*7,v.y*7)
 if(!p.hp){p.down=g.players.length==1?2.8:9;g.send(g.players.length==1?'Fallen  ·  Returning to safety':'Fallen  ·  A friend can revive you')}
}
function closest(a,arr,max=1e6){
 let best=null
 for(let b of arr){let d=dist(a,b);if(d<max){max=d;best=b}}
 return best
}
// Purely player-side state, also used when replaying a guest's unacknowledged controls.
export function attackAim(p,i,foes,speed,m){
 let auto=closest(p,foes.filter(a=>a.hp>0&&!a.ward),i.bow?330:108)
 return i.aim?one(i.aim.x,i.aim.y):auto?dir(p,auto):speed?m:p.aim
}
export function beginSwing(p,i,aim,s,dt){
 if(i.atk||i.bow){p.bufferAttack=.108;p.shoot=!!i.bow}
 else p.bufferAttack=Math.max(0,(p.bufferAttack||0)-dt)
 if(p.dash||p.cd>0||!p.bufferAttack)return false
 p.bufferAttack=0
 const cost=s.relics[1]?9:13
 if(p.shoot&&p.mp>=cost){
 p.mp-=cost;p.cd=.245;p.aim=aim;p.swing=.16;p.weapon=1
 }else if(!p.shoot||i.atk){
 p.combo=p.chain?(p.combo+1)%3:0;p.chain=.72;p.weapon=0;p.aim=aim
 p.swing=.19;p.cd=p.combo==2?.34:.22
 }else return false
 return true
}
function tickHero(g,p,i,dt){
 let {s}=g,song=s.songs[p.slot]
 for(let k of ['cd','roll','inv','dash','pulse','heal','chain','swing','hurt','down','buffer','shield'])p[k]=Math.max(0,(p[k]||0)-dt)
 if(p.hp<=0){
 if(!p.down){
 let ally=g.players.find(o=>o.hp>0)
 if(ally){Object.assign(p,freePoint(ally));p.hp=Math.round(maxHp(s)*.5);p.inv=2}
 else recover(g)
 }
 return
 }
 p.mp=Math.min(100,p.mp+dt*(s.food>0?23:14))
 if(i.act)interact(g,p)
 if(i.heal&&p.heal<=0&&s.potions>0&&p.hp<maxHp(s)){
 s.potions--;p.heal=1;p.hp=Math.min(maxHp(s),p.hp+65);ring(g,p,'#64ffc6',33);float(g,p,'Mend','#64ffc6');g.sound('heal')
 }
 let m=pt(i.x||0,i.y||0),speed=Math.min(1,len(m.x,m.y))
 if(speed)m=one(m.x,m.y)
 p.move=m
 let aim=attackAim(p,i,g.foes,speed,m)
 if(!p.swing&&len(aim.x,aim.y)>.1)p.aim=aim
 if(i.roll)p.buffer=.15
 if(p.buffer>0&&!p.roll){
 p.buffer=0;p.roll=s.relics[3]?.61:.87;p.inv=.28;p.dash=.155;p.perfect=false;p.dashV=speed?m:p.aim;p.swing=0
 g.sound('roll')
 }
 if(p.dash>0){
 let v=p.dashV
 move(p,v.x*455*dt,v.y*455*dt)
 if(!p.trail||g.t-p.trail>.028){
 p.trail=g.t;g.fx.push({x:p.x,y:p.y,k:'after',d:.19,slot:p.slot,face:p.face})
 if(s.skills.includes(3))g.shots.push({x:p.x,y:p.y,vx:0,vy:0,dmg:9,own:true,life:1.6,fire:true})
 }
 }else{
 let step=dt*(p.swing>0?101:151)*speed
 move(p,m.x*step,m.y*step)
 if(speed)p.run+=step*.095
 else p.run=0
 }
 if(beginSwing(p,i,aim,s,dt)){
 let power=(1+s.forge*.105+(s.level-1)*.022)*(s.food>0?1.2:1)
 if(p.weapon){
 shot(g,p,aim,418,23*power,true,{life:.94,ember:p.hot>0})
 if(p.hot>0)p.hot--
 if(s.skills.includes(1))fan(g,p,aim,2,.42,401,15*power,true,{life:.91})
 g.sound('bow')
 }else{
 let heavy=p.combo==2
 let struck=false
 for(let a of g.foes){
 let v=dir(p,a)
 if(dist(a,p)<(heavy?67:57)+(a.boss?15:0)&&(heavy||aim.x*v.x+aim.y*v.y>-.05)){
 hit(g,a,(heavy?40:23)*power*(s.relics[0]?1.18:1),v,heavy?12:4);struck=true
 if(heavy&&!a.boss&&!a.anchor)a.stun=.35
 }}
 if(struck){g.stop=heavy?.044:.019;g.shake=heavy?2:1;p.mp=Math.min(100,p.mp+14)}
 if(heavy&&s.skills.includes(0))shot(g,p,aim,330,59*power,true,{wave:true,life:.9,hits:[]})
 g.sound(heavy?'heavy':'cut')
 }}
 if(i.pulse&&p.pulse<=0){
 p.pulse=s.skills.includes(2)?4:6;p.mp=100
 if(song==1)p.hot=3
 if(song==2)for(let a of g.players)if(a.hp>0&&dist(p,a)<225){a.shield=9;ring(g,a,'#a3ffff',37)}
 if(song==3)g.fx.push({k:'briar',x:p.x,y:p.y,d:6,next:0})
 if(song==4)g.fx.push({k:'echo',x:p.x,y:p.y,d:1})
 ring(g,p,songColors[song],132,.42);ring(g,p,'#fff7cc',120,.28);scatter(g,p,'#95ffff',26)
 for(let a of g.foes)if(dist(p,a)<132){
 hit(g,a,42+s.forge*6,dir(p,a),20)
 if(!a.boss)a.stun=1.1
 }
 for(let a of g.shots)if(!a.own&&dist(p,a)<152){a.own=true;a.vx*=-1.9;a.vy*=-1.9;a.dmg=38;a.life=1.3}
 if(s.relics[2])p.hp=Math.min(maxHp(s),p.hp+25)
 if(s.skills.includes(2))for(let a of g.players)if(a.hp>0&&dist(a,p)<230)a.hp=Math.min(maxHp(s),a.hp+24)
 g.shake=3;g.sound('pulse')
 }
 if(Math.abs(p.aim.x)>.1)p.face=Math.sign(p.aim.x)
}
function tickFoe(g,a,dt,heroes){
 const t=a.type
 a.hit=Math.max(0,a.hit-dt);a.stun=Math.max(0,a.stun-dt);a.age+=dt
 if(a.stun>0||!heroes.length||a.anchor||a.ward)return
 const p=closest(a,heroes)
 let d=dist(a,p),v=dir(a,p)
 if(!a.event&&d>300){
 if(dist(a,a.home)>15){let k=dir(a,a.home);move(a,k.x*60*dt,k.y*60*dt)}
 a.phase='hunt';a.wait=.6;return
 }
 a.wait-=dt
 let rage=a.boss&&a.hp<a.max*.5
 if(a.phase=='wind'){
 if(a.wait>0)return
 a.phase='rest';a.wait=rage?.48:.85
 let v=a.v
 if(a.kind=='charge'){a.phase='rush';a.wait=a.range/323;a.struck=[]}
 if(a.kind=='smash'){
 let radius=a.boss?101:t==3||a.captain?74:46
 ring(g,a,'#ff7046',radius);g.shake=3
 for(let b of heroes)if(dist(a,b)<radius)hurt(g,b,a.boss?28:t==3?24:14,dir(a,b))
 }
 if(a.kind=='shoot')fan(g,a,v,t==5?5:3,.26,t==1?159:144,12)
 if(a.kind=='summon'){
 for(let i of [-1,1])spawn(g,0,polar(a,45,i*1.5),{event:a.event})
 }
 if(a.kind=='burst'){
 let n=rage?18:13
 fan(g,a,v,n,TAU/n,115,13)
 if(rage)fan(g,a,v,4,.24,194,11)
 }
 if(a.kind=='mark'){
 for(let u of a.marks){
 ring(g,u,'#ff5242',47);scatter(g,u,'#ff8053',14)
 for(let b of heroes)if(dist(b,u)<47)hurt(g,b,24,dir(u,b))
 }
 }
 if(a.boss||d<240)g.sound('enemy')
 return
 }
 if(a.phase=='rush'){
 move(a,a.v.x*323*dt,a.v.y*323*dt,9)
 for(let b of heroes)if(!a.struck.includes(b.slot)&&dist(a,b)<33){
 hurt(g,b,a.boss?26:19,a.v);a.struck.push(b.slot)}
 if(a.wait<=0){a.phase='rest';a.wait=1.12}
 return
 }
 if(a.phase=='rest'&&a.wait>0)return
 a.phase='hunt'
 if(a.event&&g.event&&dist(g.event.site,a)>274){
 let back=dir(a,g.event.site)
 move(a,back.x*110*dt,back.y*110*dt,9);return
 }
 a.face=v.x>0?1:-1
 let ranged=!a.boss&&(t==1||t==5),charge=t==2,reach=ranged?245:charge?185:t==3||a.captain?60:37
 if(a.wait<=0&&d<(a.boss?270:reach)){
 a.v=dir(a,{x:p.x+p.move.x*19,y:p.y+p.move.y*19});a.atk++
 a.kind=a.captain?(a.atk%2?'burst':'smash'):a.boss?([
 [],['charge','smash','burst','charge','mark'],['burst','shoot','mark','charge'],['mark','summon','burst','smash'],['charge','mark','burst','summon','smash','burst']
 ][a.boss])[ (a.atk-1)%[0,5,4,4,6][a.boss] ]:charge?'charge':t==5&&a.atk%4==0?'summon':ranged?'shoot':'smash'
 if(a.kind=='summon'&&g.foes.length>12)a.kind='burst'
 if(a.kind=='smash'&&a.boss&&d>112)a.kind='charge'
 a.range=clamp(d+46,95,252)
 a.marks=heroes.flatMap(b=>[pt(b.x,b.y),pt(b.x+b.move.x*73,b.y+b.move.y*73)])
 a.phase='wind';a.wait=a.wind=(t==0?.41:a.boss?.91:.7)*(rage?.75:1)
 return
 }
 let speed=([86,71,69,55,77,62][t]+(rage?26:0))*dt
 let side=a.id%2?1:-1
 let k=(t==0&&d>75?.74:ranged?.58:.17)*side
 let f=ranged&&d<130?-.84:ranged&&d<180?.15:.94
 let dx=v.x*f-v.y*k,dy=v.y*f+v.x*k
 for(let b of g.foes)if(a!=b&&dist(a,b)<30){let u=dir(b,a);dx+=u.x*.83;dy+=u.y*.83}
 let u=one(dx,dy)
 move(a,u.x*speed,u.y*speed,9)
}
export const labels={camp:'Rest by fire',sign:'Read sign',fish:'Cast line',chest:'Open cache',plant:'Gather',vault:'Challenge',trial:'Enter trial',rune:'Strike stone',bell:'Ring bell',revive:'Revive',up:'Leave passage',ascent:'Ascend',coal:'Kindle column',dial:'Turn stone',watch:'Begin watch',furnace:'Take fire',cipher:'Read cipher',relic:'Claim relic',folk:'Talk'}
export function available(s,a){
 if(a.type=='folk')return a.region==4?!!s.ending:s.stage[a.region-1]==4
 return a.type&&(!(a.id in s.taken)||a.type=='plant'&&s.time-s.taken[a.id]>200)
}
export function near(g,p){
 let friend=g.players.find(a=>a.hp<=0&&dist(a,p)<57)
 if(friend)return {...friend,type:'revive'}
 return closest(p,nearby(p.x,p.y,60).filter(a=>available(g.s,a)),52)
}
export function interact(g,p){
 const {s}=g,a=near(g,p)
 if(!a)return
 if(a.type=='revive'){
 let b=g.players.find(b=>b.slot==a.slot);b.hp=Math.floor(maxHp(s)*.65);b.inv=2;b.down=0;burst(g,b);return
 }
 if(a.type=='plant'){s.bag[a.item]++;s.taken[a.id]=s.time;burst(g,a);float(g,a,'+1 '+herbs[a.item]);earn(g,4,0)}
 else if(a.type=='chest'){s.taken[a.id]=s.time;burst(g,a);earn(g,34,22);g.send('Old cache  ·  22 crowns and 34 XP')}
 else if(a.type=='folk'){
 const i=a.region-1
 if(!s.discover[i]){
 s.discover[i]=true
 if(i==0){if(s.forge<8)s.forge++;else s.coins+=100}
 if(i==1){s.fish[2]++;s.fish[4]++}
 if(i==2){s.bag[2]+=4;s.bag[3]+=4}
 if(i==3){
 let j=s.trained.indexOf(false)
 if(j>=0){s.trained[j]=true;s.trick=j}
 s.bond=Math.max(20,s.bond)
 }
 burst(g,a)
 }
 g.menu('folk'+i,p.slot)
 }
 else if(a.type=='camp'){
 if(g.event)return g.send('Leave the trial before resting')
 s.lastCamp=a.region
 if(!s.known.includes(a.region)){s.known.push(a.region);earn(g,40,10)}
 for(let b of g.players){b.hp=maxHp(s);b.mp=100;b.down=0}
 s.potions=Math.max(s.potions,cap(s));g.menu('camp',p.slot)
 }
 else if(a.type=='sign')g.menu('map',p.slot)
 else if(a.type=='fish')g.menu('fish',p.slot)
 else if(s.depth)useDepth(g,p,a)
 else trial(g,p,a)
 g.save()
}
function recover(g){
 const {s}=g
 if(s.depth){relocate(g,underways[s.depth].door);g.send('The arch brings you back');return}
 g.event=null;g.foes=[];g.shots=[];g.packs={}
 for(let b of g.players){Object.assign(b,freePoint(pt(camps[s.lastCamp].x+50+b.slot*24,camps[s.lastCamp].y+30)));b.hp=maxHp(s);b.down=0}
 s.potions=Math.max(s.potions,cap(s))
 g.send('The fire called you home  ·  Progress kept');g.save()
}
export function tick(g,inputs,dt){
 const {s}=g
 g.shake=Math.max(0,g.shake-19*dt)
 if(g.stop>0&&g.players.length==1){
 g.stop-=dt
 for(let k of ['atk','bow','act','heal','roll','pulse'])if(inputs[0]?.[k])(g.pending??={})[k]=true
 return
 }
 if(g.pending){Object.assign(inputs[0]??={},g.pending);g.pending=null}
 g.stop=0
 g.t+=dt;s.time+=dt;s.food=Math.max(0,s.food-dt)
 let p=g.players[0]
 for(let a of g.players)tickHero(g,a,inputs[a.slot]||{},dt)
 for(let a of g.players.slice(1))if(!a.remote&&dist(a,p)>315){
 let v=dir(p,a)
 Object.assign(a,freePoint(pt(p.x+v.x*74,p.y+v.y*74)));ring(g,a,'#87eaff',30)
 }
 follow(g,dt)
 let heroes=g.players.filter(a=>a.hp>0)
 for(let a of heroes)for(let [i,b] of packs.entries())if(dist(a,b)<372&&!(i in g.packs)){
 g.packs[i]=s.time
 let kinds=[[0,0,1],[2,0,1,0],[1,1,3],[5,0,0],[3,1,2,0]][b.region]
 kinds.forEach((t,j)=>spawn(g,t,polar(b,51,j*2.4),{pack:i}))
 }
 for(let a of g.foes)if(a.hp>0)tickFoe(g,a,dt,heroes)
 for(let a of g.shots){
 a.life-=dt;a.x+=a.vx*dt;a.y+=a.vy*dt
 for(let b of a.own?g.foes:heroes)if(!b.ward&&dist(a,b)<(a.wave?28:a.fire?22:b.boss?30:16)&&!a.hits?.includes(b.id)){
 let v=one(a.vx,a.vy)
 if(a.own){
 hit(g,b,a.dmg,v)
 if(a.ember){
 ring(g,b,'#ff973c',83);scatter(g,b,'#ffba62',12)
 for(let q of g.foes)if(dist(q,b)<83)hit(g,q,24,dir(b,q))
 }
 }
 else hurt(g,b,a.dmg,v)
 if(a.wave)a.hits.push(b.id)
 else{a.life=0;break}
 }}
 g.shots=g.shots.filter(a=>a.life>0)
 g.foes=g.foes.filter(a=>a.hp>0&&(a.event||g.players.some(b=>dist(a,b)<620)))
 for(let i in g.packs)if((s.ending||s.time-g.packs[i]>360)&&!g.foes.some(a=>a.pack==i)&&heroes.every(b=>dist(b,packs[i])>650))delete g.packs[i]
 for(let a of g.fx){
 a.d-=dt
 if(a.k=='briar'&&a.next<g.t){
 const b=closest(a,g.foes.filter(b=>b.hp>0&&!b.ward),240)
 if(b){shot(g,a,dir(a,b),312,21,true,{thorn:true});a.next=g.t+.56}
 }
 if(a.k=='echo'&&a.d<=0){
 ring(g,a,'#ffe792',132)
 for(let q of g.foes)if(dist(a,q)<132)hit(g,q,79,dir(a,q))
 g.sound('pulse')
 }
 if(a.k=='spark'){a.x+=a.vx*dt;a.z-=a.vy*dt;a.vy+=295*dt}
 if(a.k=='text')a.z+=dt*30
 }
 g.fx=g.fx.filter(a=>a.d>0)
 if(s.depth)tickTraps(g)
 if(g.event)tickEvent(g,dt)
}
export const trialHelp=[
 ['The hunters return in packs. Stand your ground beneath the arch.','Watch the numbered stones. Play them back in order. Use the tall stone to replay.','The kiln is fading. Carry sparks back to the bell before its heat runs out.','Dodge across the charge. Strike while the Hart is catching its breath.'],
 ['The ferry guard can shoot from safety. Use a pulse to send their bolts back.','The tide reverses. Watch the lights and play each sequence backwards.','Walk through the blue wisps before they drift away. Avoid the red ones.','Turn the Ferryman’s volleys back against him.'],
 ['A choir of summoners feeds the vines. Hunt their conductors first.','The thorn song skips a beat. Copy the sequence, leaving out the middle note.','Destroy the four thorn nests. They shed needlebacks as long as they stand.','Hunt the brood before it surrounds you. Roll out of the red circles.'],
 ['A last patrol guards the drowned stair. Beware their charging boars.','The final refrain is long. Watch and repeat it from the first note.','Draw the lost voices to safety. Lead each spirit back to the bell.','The keeper sings every song you’ve heard. Time your pulse to catch her volleys.']]
export const omens=[
 ['Cinderfall','Lead foes into the red circle, then roll clear before the fire lands.'],
 ['High tide','Stand in the blue pool when it crests to heal. It also mends enemies.'],
 ['Thorn snare','Draw enemies into the violet ring. When it blooms the thorns hold them still.'],
 ['Chorus','Meet inside the golden circle when it rings to recharge your pulse and focus.']
]
// The four old workings of the bells still haunt their vaults and echoes.
function omen(g,e,team){
 const k=e.region,age=e.elapsed
 if(age<(e.nextSign??1))return
 if(!e.sign){
 const count=e.beat=(e.beat||0)+1
 const p=team[(count-1)%team.length]
 const start=k==1?pt(p.x+p.move.x*54,p.y+p.move.y*54):
 k==3?polar(p,65,count*2.4):polar(e.site,108,count*2.4)
 e.sign={...freePoint(start),r:k==1?76:85,begin:age,span:k==1?1.7:2.65}
 g.sound('note'+(k-1)%3)
 }
 const a=e.sign
 if(age<a.begin+a.span)return
 const color=['#ff6732','#5de8ff','#ef91ff','#ffd269'][k-1]
 ring(g,a,color,a.r,.62);scatter(g,a,color,24)
 for(const p of team)if(dist(p,a)<a.r){
 if(k==1)hurt(g,p,20,dir(a,p))
 if(k==2){p.hp=Math.min(maxHp(g.s),p.hp+42);float(g,p,'Mend',color)}
 if(k==4){p.pulse=0;p.mp=100;float(g,p,'Recharged',color)}
 }
 for(const b of g.foes)if(!b.ward&&b.hp>0&&dist(b,a)<a.r){
 if(k==1)hit(g,b,b.boss?420:175,dir(a,b),12)
 if(k==2){b.hp=Math.min(b.max,b.hp+42);float(g,b,'Mend',color)}
 if(k==3){
 b.stun=b.boss?1.65:3.1;b.phase='rest';b.wait=.32
 hit(g,b,72);float(g,b,'Bound',color)
 }
 }
 g.sound(k==1?'enemy':'bell')
 e.nextSign=age+2.65;e.sign=null
}
const groups=[[2,0,0,1],[1,3,1,2],[5,0,0,1],[2,3,1,5]]
export const completed=s=>s.stage.slice(0,3).every(n=>n==4)
function trial(g,p,a,rematch=false){
 const {s}=g
 let region=a.region,idx=region-1,stage=a.stage??3
 if(g.event){
 const e=g.event
 if(e.stage==1&&a.type=='rune'&&a.parent==e.site.id){
 if(e.preview>0)return g.send('Wait for the last note')
 if(e.seq[e.progress]===a.order){
 burst(g,a);g.sound('note'+a.order);e.progress++
 if(e.progress==e.seq.length){
 if(e.round==(s.mode==0?2:3))return victory(g)
 e.round++;sequence(g)
 }
 }else{e.progress=0;e.preview=e.raw.length*.86+.7;g.send('Listen again  ·  '+e.rule);g.sound('hurt')}
 }else if(a.id==e.site.id&&e.stage==1){e.progress=0;e.preview=e.raw.length*.86+.7}
 return
 }
 if(a.type=='rune')return g.send('Start at the tall stone in the center')
 if(a.type=='vault'){
 region=(a.id%4)+1;idx=region-1;stage=4
 }else{
 if(region==4&&!completed(s))return g.send('First free Ash, Tide and Thorn')
 if(s.stage[idx]==4&&stage==3){
 if(region==4&&!s.ending)return g.menu('choice',0)
 if(!rematch)return g.menu('echo'+region,p.slot)
 if(s.ending)stage=5;else return
 }
 if(stage<4&&s.stage[idx]!=stage){
 if(s.stage[idx]>stage)return g.send('This voice is free')
 s.goal=idx;return g.send('Follow the gold diamond  ·  '+tasks[idx][s.stage[idx]])
 }
 if(stage==3&&!full(s,region))return enter(g,region)
 if(stage<4)s.goal=idx
 }
 let e=g.event={site:a,stage,region,elapsed:0,clock:0,wave:0,round:1,progress:0,lights:[],text:'Hold the arch',quota:0,rule:''}
 if(stage==1)sequence(g)
 if(stage==2){
 e.heat=100
 e.quota=[0,10,20,4,9][region]
 if(region==3){
 for(let j=0;j<4;j++)spawn(g,5,polar(a,160,j*TAU/4+.46),{anchor:true,event:true,elite:true})
 }
 }
 if(stage==3||stage==5){
 let b=spawn(g,[0,2,1,5,3][region],polar(a,138,.37),{boss:region,event:true})
 b.face=-1;b.wait=1.15
 if(stage==5){b.hp=b.max=Math.round(b.max*(1.24+s.rank*.08))}
 e.text=bosses[idx]
 }
 if(stage>=4){
 const [name,rule]=omens[idx]
 if(stage==4)e.text='Clear the ruin'
 g.send(name+'  ·  '+rule)
 }else if(stage!=1)g.send(trialHelp[idx][stage])
 g.sound('bell')
}
function sequence(g){
 const e=g.event
 const n=(e.region>=3?5:3)+Math.floor(e.round*.67)
 e.rule=['','Repeat the melody','Reverse the melody','Skip the middle note','Repeat the melody'][e.region]
 e.raw=[]
 for(let i=0;i<n+(e.region==3&&n%2==0?1:0);i++){
 let q=Math.floor(Math.random()*3)
 if(q==e.raw[i-1])q=(q+1)%3
 e.raw.push(q)
 }
 e.seq=e.raw.slice()
 if(e.region==2)e.seq.reverse()
 if(e.region==3)e.seq.splice(Math.floor(e.seq.length/2),1)
 e.progress=0;e.preview=e.raw.length*.86+.7;e.last=-1
 e.text=e.rule;g.send('Verse '+e.round+'   ·   '+e.rule)
}
function victory(g){
 let e=g.event,{s}=g,{site,stage,region}=e
 g.event=null;g.foes=g.foes.filter(a=>!a.event);g.shots=[]
 burst(g,site);g.sound('win')
 s.potions=Math.max(s.potions,cap(s))
 for(let a of g.players){a.hp=maxHp(s);a.mp=100;a.down=0}
 if(stage==4||stage==5){
 if(stage==4)s.taken[site.id]=s.time
 if(s.ending)s.rank++
 earn(g,110,65)
 g.send((s.ending?'Echo rank '+s.rank:'Vault cleared')+'  ·  65 crowns')
 }else{
 s.stage[region-1]++
 s.history.push([region,stage])
 earn(g,60+stage*20,18+stage*6)
 if(stage==3)for(let a of g.players)if(!s.songs[a.slot])s.songs[a.slot]=region
 if(stage==3&&region<4)s.goal=s.stage.findIndex(n=>n<4)
 g.menu(region==4&&stage==3?'choice':'memory',0)
 }
 g.save()
}
function fail(g,msg){
 g.foes=g.foes.filter(a=>!a.event);g.shots=[];g.event=null
 g.send(msg+'  ·  Interact to retry')
}
function tickEvent(g,dt){
 const {s,event:e}=g
 const {region:r,stage:k,site:a}=e
 const team=g.players.filter(b=>b.hp>0&&dist(b,a)<435)
 if(!team.length&&g.players.some(b=>b.hp>0))return fail(g,'Trial left')
 if(!team.length)return
 e.elapsed+=dt;e.clock-=dt
 if(k==6)return tickDepth(g,e,team,dt)
 if(k==4||k==5)omen(g,e,team)
 const live=g.foes.filter(a=>a.event&&a.hp>0)
 function wave(n){
 for(let i=0;i<n;i++){
 let t=(e.wave*2.1+i*TAU/n)
 let pos=freePoint(polar(a,184,t))
 let kind=groups[r-1][(i+e.wave)%4]
 spawn(g,kind,pos,{event:true,elite:e.wave>=2&&i==0})
 ring(g,pos,'#ff742a',42,.65)
 }
 e.wave++
 }
 if(k==3||k==5){
 let b=live.find(a=>a.boss)
 if(!b)return victory(g)
 if(e.wave<2&&b.hp<=Math.ceil(b.max*(.68-e.wave*.35))){
 b.ward=true;b.phase='rest';b.wait=1.5
 for(let i=0;i<3;i++){
 let spot=freePoint(polar(a,175,i*TAU/3+e.wave*1.2))
 spawn(g,i==1?5:1,spot,{event:true,seal:true,anchor:true})
 ring(g,spot,'#82f0ff',44,.8)
 }
 e.wave++;e.clock=.4
 g.send('Break the three blue seals');g.sound('bell')
 }
 if(b.ward){
 let seals=live.filter(a=>a.seal)
 if(!seals.length&&e.clock<=0){
 b.ward=false;b.wait=2.1;burst(g,b);g.send('Guard broken  ·  Strike now')
 g.shots=g.shots.filter(a=>a.own)
 for(let a of team){a.hp=Math.min(maxHp(s),a.hp+25);a.mp=100}
 }else{
 e.text='Break the seals  ·  '+(seals.length||3)+' left'
 if(e.clock<0){
 let n=8+2*r
 fan(g,b,dir(b,team[0]),n,TAU/n,115,10)
 e.clock=2.1
 }
 }
 }else e.text=bosses[r-1]+'   ·   '+(e.wave+1)+' / 3'
 
 }
 if(k==0||k==4){
 const total=4
 if(!live.length){
 if(e.wave>=total)return victory(g)
 if(e.clock<0){
 wave((k==4?4:3)+Math.min(2,e.wave));e.clock=7
 if(e.wave==total){
 let guard=spawn(g,4,polar(a,143,3.1),{event:true,elite:true,captain:true})
 guard.hp=guard.max*=2
 g.send('The last sentinel  ·  Roll through its shockwave')
 }
 }
 }
 e.text='Wave '+e.wave+' / '+total+'   ·   '+g.foes.filter(a=>a.event).length+' left'
 }
 if(k==1){
 let previous=e.preview
 e.preview=Math.max(0,e.preview-dt)
 let note=e.raw.length-1-Math.floor(e.preview/.86)
 if(e.preview>0&&note>=0&&note!==e.last){
 let i=e.raw[note],stone=sites.find(b=>b.type=='rune'&&b.parent==a.id&&b.order==i)
 ring(g,stone,['#ffc042','#67efff','#ff92ed'][i],52,.7);g.sound('note'+i);e.last=note
 }
 e.active=e.preview>0&&note>=0?e.raw[note]:-1
 e.text=e.preview>0?'Listen   '+(note+1)+' / '+e.raw.length:e.rule+'   '+e.progress+' / '+e.seq.length
 if(previous>0&&!e.preview){e.last=-1;g.send(e.rule+'  ·  Use the numbered stones')}
 }
 if(k==2){
 if(r==3){
 e.progress=4-live.filter(b=>b.anchor).length
 if(e.clock<0&&live.length<9){wave(2);e.clock=6}
 }else{
 if(e.clock<0){
 const n=r==2?1:2
 for(let j=0;j<n&&e.lights.length<9;j++){
 let pos=freePoint(polar(a,102+Math.random()*96,Math.random()*TAU))
 e.lights.push({...pos,life:r==2?7:18,bad:r==2&&Math.random()<.23,angle:Math.random()*TAU})
 }
 e.clock=r==2?1.06:6
 }
 if(r==1){
 e.heat-=dt*3.8
 if(e.heat<0)return fail(g,'The kiln went cold')
 }
 if(r!=2&&e.elapsed>e.wave*9+4&&live.length<5)wave(2)
 for(let l of e.lights){
 l.life-=dt
 if(r==2){l.x+=Math.cos(l.angle)*12*dt;l.y+=Math.sin(l.angle)*12*dt}
 let carrier=team.find(b=>b.slot==l.owner)
 if(!carrier){
 let b=closest(l,team,30)
 if(!b)continue
 if(l.bad){hurt(g,b,16,dir(a,b));l.life=0;continue}
 if(r!=2){l.owner=b.slot;l.life=20;g.sound('find');continue}
 }else{
 let v=dir(l,carrier)
 if(dist(l,carrier)>16){l.x+=v.x*155*dt;l.y+=v.y*155*dt}
 if(dist(l,a)>54)continue
 }
 l.life=0;burst(g,l);e.progress++;e.heat=Math.min(100,e.heat+18)
 }
 e.lights=e.lights.filter(l=>l.life>0)
 }
 e.text=['','Heat '+Math.ceil(e.heat)+'%','River lights','Nests','Spirits'][r]+'   ·   '+e.progress+' / '+e.quota
 if(e.progress>=e.quota)victory(g)
 }
}
export function command(g,p,k,arg){
 const {s}=g
 if(!Number.isInteger(arg))arg=0
 if(k=='revisit'||k=='rematch'){
 let a=near(g,p)
 if(g.event||!a||a.type!='bell'||s.stage[a.region-1]!=4)return
 if(k=='revisit')enter(g,a.region)
 else if(s.ending)trial(g,p,a,true)
 }
 else if(k=='goal'&&!g.event&&!s.depth&&arg>=0&&arg<4&&s.stage[arg]<4&&(arg<3||completed(s)))s.goal=arg
 else if(k=='song'&&arg>=0&&arg<40){
 let slot=arg>>3,n=arg%8
 let member=g.players.find(b=>b.slot==slot)
 if(member&&(member===p||p.slot==0&&!member.remote)&&(n==0||s.stage[n-1]==4)){
 s.songs[slot]=n;member.hot=0;g.sound('note'+(n%3))
 }
 }
 else if(k=='skill'&&arg>=0&&arg<skills.length&&points(s)>0&&!s.skills.includes(arg)){
 s.skills.push(arg);if(arg==4)for(let b of g.players)b.hp+=40;g.sound('win')
 }
 else if(k=='recall'&&!g.event){s.depth=0;recover(g)}
 else if(k=='ending'&&!s.ending&&s.stage[3]==4){
 s.ending=arg==1?'keeper':'dawn'
 if(s.ending=='keeper')s.forge+=2
 else s.level+=5
 g.send('Main story complete  ·  The Hollow Bell')
 g.sound('win');g.menu('complete',0)
 }
 else if(k=='catch'&&near(g,p)?.type=='fish'&&arg>=0&&arg<5){
 s.fish[arg]++;s.caught[arg]++;earn(g,s.caught[arg]==1?40:7,6+arg*2);burst(g,p)
 }
 else if(k=='train'&&(s.trained[arg]||camps.some(a=>dist(p,a)<60)))train(g,arg)
 else if(camps.some(a=>dist(p,a)<60)){
 if(k=='travel'&&s.known.includes(arg)){
 s.lastCamp=arg;recover(g)
 }
 if(k=='cook'){
 let have=s.bag.findIndex(n=>n>0),fish=s.fish.findIndex(n=>n>0)
 if(have!=-1&&fish!=-1){s.bag[have]--;s.fish[fish]--;s.food+=360;g.sound('heal')}
 else if(s.bag[0]&&s.bag[1]){s.bag[0]--;s.bag[1]--;s.food+=180;g.sound('heal')}
 }
 if(k=='forge'&&s.coins>=price(s)&&s.forge<8){
 s.coins-=price(s);s.forge++;g.sound('win')
 }
 if(k=='respec'&&s.skills.length){
 s.skills=[];for(let a of g.players)a.hp=Math.min(a.hp,maxHp(s))
 }
 if(k=='brew'&&s.bag[2]&&s.bag[3]){s.bag[2]--;s.bag[3]--;s.potions+=2;g.sound('heal')}
 }
 g.save()
}
export const price=s=>45+s.forge*27
