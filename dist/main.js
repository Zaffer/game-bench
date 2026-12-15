import {prediction} from './predict.js'
const predict=prediction()
import {Z,dist,terrain,camps,bank,clamp} from './world.js'
import {id,fresh,makeGame,makePlayer,tick,command,maxHp,target,near,one,freePoint} from './game.js'
import {render,resize,atlas,X,Y,W,H} from './render.js'
import {fitHud,ui,at} from './ui.js'
import {menus} from './menu.js'
import {network} from './net.js'
import {unlock,score,sound,listen} from './audio.js'
const read=k=>{try{return JSON.parse(localStorage.getItem(id+k))}catch{return null}}
let o={sound:true,music:true,touch:matchMedia('(pointer: coarse)').matches,shake:true,zoom:0,...read('settings'),pad:false,stick:null,note:''}
let resetting=false
let local=makeGame(Object.assign(fresh(),read('journey'))),g=local,p=g.players[0]
let keys={},pressed={},held={},pointers=new Map(),padKeys={},padSlots={},keyboardUsed=false,installEvent,noticeUntil=0,dirty=0
const online=network({
 game:()=>local,
 notice:notify,
 online(){menu.close(true);clear();notify('Party connected')},
 receive(shared,slot,last,ack){
 const prior=p
 g=shared;p=g.players.find(a=>a.slot==slot)||g.players[0]
 predict.receive(p,ack,prior.remote?prior:null,g)
 g.sound=sound;g.send=notify
 if(g.s.ending&&g.s.ending!=previousEnd){previousEnd=g.s.ending;menu.open('complete',false)}
 if(p.swing>0&&lastSwing<=0)sound(p.weapon?'bow':'cut')
 if(p.hurt>0&&lastHurt<=0)sound('hurt')
 lastSwing=p.swing;lastHurt=p.hurt
 },
 restore(){predict.clear();g=local;p=g.players[0];menu.close(true);previousEnd=''},
 refresh(){if(menu.page&&!['host','join','fish'].includes(menu.page))menu.draw()},
 screen(name){if(['camp','map','fish','memory','complete'].includes(name)||/^(folk[0-3]|echo[1-4])$/.test(name))menu.open(name,false)}
})
let previousEnd='',lastSwing=0,lastHurt=0
function notify(t){
 o.note=String(t);noticeUntil=performance.now()+(t.length>55?4900:2900)
 document.querySelector('#live').textContent=t
}
function save(){
 if(resetting)return
 try{
 let {s}=local
 const a=local.players[0]
 if(a.hp>0)s.hero=[Math.round(a.x),Math.round(a.y),a.hp]
 let data=JSON.stringify(s)
 if(data.length<220000)localStorage.setItem(id+'journey',data)
 let {sound,music,touch,shake,zoom}=o
 localStorage.setItem(id+'settings',JSON.stringify({sound,music,touch,shake,zoom}))
 }catch{notify('Save unavailable  ·  Check browser storage')}
}
let repaint=true
function apply(){
 repaint=true;resize([1,1.2,.84][o.zoom]);fitHud(o.touch)
 const scale=Math.max(1,Math.min(innerWidth/1170,innerHeight/765))
 document.querySelector('#screen').style.setProperty('--menuScale',scale)
}
function clear(){keys={};held={};pressed={};o.stick=null;pointers.clear()}
function couch(){
 if(online.guest)return
 const i=local.players.findIndex(a=>a.slot==1)
 if(i>=0&&!local.players[i].remote){
 local.players.splice(i,1)
 for(let k in padSlots)if(padSlots[k]==1)delete padSlots[k]
 notify('Player two left')
 }else if(i==-1){
 const start=freePoint({x:p.x+34,y:p.y+6})
 local.players.push(makePlayer(1,start.x,start.y,maxHp(g.s)))
 notify('Player two joined  ·  Arrows or controller')
 }
}
let menu=menus({
 get:()=>({g,p,o,net:online}),clear,save,couch,apply,
 reset(){resetting=true;localStorage.removeItem(id+'journey');location.reload()},
 command(k,n){if(online.guest)online.command(k,n);else command(g,p,k,n)},
 installable:()=>!!installEvent,
 async install(){if(installEvent){await installEvent.prompt();installEvent=null;menu.draw()}}
})
local.send=t=>{notify(t);online.broadcast({note:t})}
local.menu=(name,slot)=>{
 let a=g.players.find(b=>b.slot==slot)
 if(a?.remote){online.broadcast({menu:name},slot);return}
 if(['memory','complete'].includes(name))online.broadcast({menu:name})
 menu.open(name,false)
}
local.save=save;local.sound=sound
onresize=apply;apply()
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e})
addEventListener('pagehide',save)
addEventListener('blur',()=>clear())
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){clear();save();if(!online.live&&!menu.page)menu.open('pause',false)}
})
function action(k){
 if(!k)return
 if(['pause','journal','map','party','help'].includes(k)){menu.open(k,false);return}
 pressed[k]=true
}
const binds={KeyJ:'atk',KeyK:'bow',Space:'roll',ShiftLeft:'roll',KeyQ:'pulse',KeyF:'heal',KeyE:'act',Escape:'pause',KeyP:'party',KeyH:'help',Tab:'journal',KeyM:'map'}
const dual={KeyN:'atk2',KeyM:'bow2',Comma:'roll2',Period:'pulse2',Slash:'act2',KeyL:'heal2'}
const second=()=>g.players.some(a=>a.slot==1&&!a.remote)&&!online.guest
onkeydown=e=>{
 if(e.target.tagName=='TEXTAREA'&&e.code!='Escape'||e.ctrlKey||e.metaKey||e.altKey)return
 unlock(o)
 const code=e.code
 if(e.repeat)return
 o.pad=false
 if(menu.page){
 if(code=='Escape'||code=='Tab'||code=='KeyM'&&menu.page=='map'||code=='KeyP'&&menu.page=='party'){e.preventDefault();menu.key('back');return}
 let k=({ArrowUp:'up',ArrowLeft:'up',ArrowRight:'down',ArrowDown:'down',Space:'ok',Enter:'ok',KeyE:'use'})[code]
 if(k){e.preventDefault();menu.key(k)}
 return
 }
 keyboardUsed=true
 if(code=='Enter'&&!online.guest){couch();return}
 let k=(second()&&dual[code])||binds[code]
 if(k||code.startsWith('Arrow'))e.preventDefault()
 keys[code]=true
 if(k)action(k)
}
onkeyup=e=>{delete keys[e.code]}
const hud=document.querySelector('#hud')
oncontextmenu=e=>e.preventDefault()
addEventListener('pointerdown',()=>unlock(o),{capture:true})
hud.onpointerdown=e=>{
 o.pad=false
 if(e.pointerType=='touch'&&!o.touch){o.touch=true;apply()}
 hud.setPointerCapture(e.pointerId)
 e.preventDefault()
 let {clientX:x,clientY:y,pointerId:id}=e
 let button=at(x,y)
 if(button){
 action(button.k)
 if(!menu.page)pointers.set(id,{x,y,k:button.k})
 return
 }
 if(o.touch&&e.pointerType!='mouse'){
 if(x<innerWidth*.57&&!o.stick)o.stick={id,x,y,u:0,v:0}
 return
 }
 let k=e.button==2?'bow':'atk'
 pointers.set(id,{x,y,k,mouse:true})
 action(k)
}
hud.onpointermove=e=>{
 let a=o.stick?.id==e.pointerId?o.stick:pointers.get(e.pointerId)
 if(!a)return
 let dx=e.clientX-a.x,dy=e.clientY-a.y,d=Math.hypot(dx,dy)
 if(a==o.stick){let r=Math.max(37,d);a.u=dx/r;a.v=dy/r}
 else if(a.mouse){a.x=e.clientX;a.y=e.clientY}
 else a.aim=d>14?one(dx,dy/Z):null
}
hud.onpointerup=hud.onpointercancel=hud.onlostpointercapture=e=>{
 if(o.stick?.id==e.pointerId)o.stick=null
 let a=pointers.get(e.pointerId)
 if(a?.mouse&&pressed[a.k])pressed.aim=one(e.clientX/innerWidth*W+X-p.x,(e.clientY/innerHeight*H+Y+14)/Z-p.y)
 pointers.delete(e.pointerId)
}
function keyboard(){
 let h=k=>keys[k]?1:0
 let arrows={x:h('ArrowRight')-h('ArrowLeft'),y:h('ArrowDown')-h('ArrowUp')}
 let i={x:h('KeyD')-h('KeyA')+(o.stick?.u||0),y:h('KeyS')-h('KeyW')+(o.stick?.v||0)}
 let j={...arrows}
 if(pressed.aim)i.aim=pressed.aim
 if(!second()){i.x+=j.x;i.y+=j.y}
 for(let [code,k] of Object.entries(binds))if(!(second()&&dual[code]))i[k]=!!(i[k]||(['atk','bow'].includes(k)&&keys[code])||pressed[k])
 if(second())for(let [code,k] of Object.entries(dual))j[k.slice(0,-1)]=!!((['atk2','bow2'].includes(k)&&keys[code])||pressed[k])
 for(let a of pointers.values()){
 if(a.k=='atk'||a.k=='bow')i[a.k]=true
 if(a.mouse)i.aim=one(a.x/innerWidth*W+X-p.x,(a.y/innerHeight*H+Y+14)/Z-p.y)
 else if(a.aim)i.aim=a.aim
 }
 pressed={}
 return [i,j]
}
function pads(inputs){
 let arr=Array.from(navigator.getGamepads?.()||[]).filter(Boolean)
 for(let [id,slot] of Object.entries(padSlots))if(!arr.some(a=>a.index==id)){delete padSlots[id];delete padKeys[id]}
 for(let a of arr){
 let down=a.buttons.map(b=>b.pressed),prev=padKeys[a.index]||[],edge=k=>down[k]&&!prev[k]
 padKeys[a.index]=down
 const axis=k=>Math.abs(a.axes[k])>.19?a.axes[k]:0
 let mx=axis(0),my=axis(1),rx=axis(2),ry=axis(3)
 if(!down.some(Boolean)&&!mx&&!my&&!rx&&!ry)continue
 if(!o.pad)unlock(o)
 o.pad=true
 let slot=padSlots[a.index]
 if(slot==null){
 if(second()&&!Object.values(padSlots).length&&keyboardUsed)slot=1
 else if(!Object.values(padSlots).includes(0))slot=0
 else if(!online.guest&&!Object.values(padSlots).includes(1)){
 if(!second()){
 if(edge(9)){couch();padSlots[a.index]=1}
 continue
 }
 slot=1
 }else continue
 padSlots[a.index]=slot
 }
 if(menu.page){
 if(edge(1)||edge(9)||edge(8))menu.key('back')
 else if(edge(0))menu.key('ok')
 else if(edge(12)||edge(14)||my<-.6&&!prev.up)menu.key('up')
 else if(edge(13)||edge(15)||my>.6&&!prev.down)menu.key('down')
 down.up=my<-.6;down.down=my>.6
 continue
 }
 if(edge(9)||edge(8)){menu.open(edge(9)?'pause':'journal',false);return}
 let i=inputs[slot]
 if(mx||my){i.x=mx;i.y=my}
 if(rx||ry)i.aim=one(rx,ry/Z)
 i.atk||=down[2]||down[5];i.bow||=down[7];i.act||=edge(0);i.roll||=edge(1)||edge(6);i.heal||=edge(4);i.pulse||=edge(3)
 }
}
import {observe,tools} from './agent.js'
let external=null
tools(()=>observe(g,p,menu,o), (input={},ms=100)=>{
 const i={}
 for(let k of ['x','y'])i[k]=clamp(Number(input[k])||0,-1,1)
 for(let k of ['atk','bow','act','pulse','roll','heal'])i[k]=!!input[k]
 external={i,until:performance.now()+clamp(ms,0,3000)}
})
let last=0
function frame(t){
 let dt=clamp((t-last)*.001,.001,.066);last=t
 if(t>noticeUntil)o.note=''
 let inputs=menu.page?[{},{}]:keyboard()
 pads(inputs)
 if(!menu.page&&external&&external.until>=t)inputs[0]=external.i
 if(online.guest){
 const serial=online.input(inputs[0])
 if(p.remote){
 predict.frame(p,inputs[0],dt,serial,g)
 lastSwing=p.swing
 }
 }else if(!menu.page||online.live){
 online.read(inputs)
 let steps=Math.ceil(dt*90)
 for(let n=0;n<steps;n++){
 tick(g,inputs,dt/steps)
 for(let a of inputs)if(a)a.act=a.roll=a.heal=a.pulse=false
 if(menu.page&&!online.live)break
 }
 online.snapshot(g,t)
 if(t-dirty>4000){dirty=t;save()}
 }
 let region=terrain(p.x,p.y)
 score(o,g.foes.some(b=>dist(b,p)<260),region)
 listen(o,g.s.depth,region,p.run,Math.max(0,1-Math.min(...camps.map(a=>dist(a,p)))/150),clamp(1-bank(p.x,p.y)/160,0,1),!menu.page)
 if(!menu.page||online.live||repaint){
 render(g,p,t*.001,o);ui(g,p,t*.001,o)
 repaint=false
 }
 menu.update(t)
 requestAnimationFrame(frame)
}
await Promise.all([atlas.decode(),document.fonts.load('22px Pixel'),document.fonts.load('21px Title')])
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>notify('Offline mode unavailable'))
requestAnimationFrame(frame)
