import {chromium} from 'playwright-core'
import {serve} from './server.js'
import {fresh} from '../dist/game.js'
import {camps,sites,walkable} from '../dist/world.js'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
mkdirSync('.playtest',{recursive:true})
const errors=[],{server,url}=serve()
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']})
async function create(data={},settings={},viewport={width:1280,height:720}){
 const p=await browser.newPage({viewport,...settings})
 p.setDefaultTimeout(4200)
 p.on('pageerror',e=>{console.error(e);errors.push(e)})
 await p.addInitScript(data=>{
 if(!sessionStorage.getItem('emberwake-vale:fixture')){
 sessionStorage.setItem('emberwake-vale:fixture','1')
 localStorage.setItem('emberwake-vale:journey',JSON.stringify(data))
 }
 window.pads=[0,1].map(index=>({index,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))}))
 Object.defineProperty(navigator,'getGamepads',{value:()=>window.pads})
 },{...fresh(),...data})
 await p.goto(url);await p.waitForFunction(()=>!!window.emberwake)
 return p
}
const click=(p,k)=>p.locator('[data-action="'+k+'"]:visible').first().click()
const read=p=>p.evaluate(()=>emberwake.read())
const wait=(p,k)=>p.waitForFunction(k)
const shot=(p,name)=>p.screenshot({path:'.playtest/'+name+'.png'})
async function pad(p,idx,n,duration=70){
 await p.evaluate(([idx,n])=>pads[idx].buttons[n].pressed=true,[idx,n])
 await p.waitForTimeout(duration)
 await p.evaluate(([idx,n])=>pads[idx].buttons[n].pressed=false,[idx,n])
 await p.waitForTimeout(55)
}
try{
let p=await create()
await p.evaluate(()=>pads[0].axes=[.95,0,0,-.9])
await p.waitForTimeout(250)
let st=await read(p)
assert(st.player.x>10&&st.player.aim.y<-.5)
await p.evaluate(()=>pads[0].axes=[0,0,0,0])
await pad(p,0,2)
assert((await read(p)).player.chain>0)
await pad(p,0,7)
await pad(p,0,1);assert((await read(p)).player.roll>0)
await pad(p,0,3);assert((await read(p)).player.pulse>0)
await pad(p,1,9)
const joined=await read(p)
assert.equal(joined.players.length,2)
assert(Math.abs(joined.players[1].x-joined.player.x)>25)
await p.evaluate(()=>pads[1].axes=[-.82,0,0,0])
await p.waitForTimeout(240)
await p.evaluate(()=>pads[1].axes=[0,0,0,0])
st=await read(p)
assert(st.players[1].x<joined.players[1].x-20)
assert(Math.abs(st.player.x-joined.player.x)<1)
await pad(p,0,9);assert.equal((await read(p)).menu,'pause')
await pad(p,0,13);await pad(p,0,0)
assert.equal((await read(p)).menu,'journal')
await pad(p,0,1);await pad(p,0,1)
assert.equal((await read(p)).menu,'')
await pad(p,0,8);await shot(p,'controller');await pad(p,0,1)
console.log('PASS twin sticks, buttons, second pad, menu navigation')
await p.close()
const camp={hero:[-33,-4,20],coins:500,level:8,bag:[5,5,4,4],fish:[4,2,1,1,0],known:[0,1]}
p=await create(camp)
await p.keyboard.press('e')
await click(p,'forge');await click(p,'forge');await click(p,'brew')
await click(p,'cook');await click(p,'pip')
await click(p,'train0');await click(p,'train1');await click(p,'train2')
await shot(p,'trained');await p.keyboard.press('Escape')
await click(p,'gifts');await click(p,'skill0');await click(p,'skill1');await p.keyboard.press('Escape')
await click(p,'respec');await click(p,'travel');await click(p,'travel1')
st=await read(p)
assert.equal(st.world.forge,2);assert.equal(st.world.skills.length,0)
assert.equal(st.world.trick,2);assert.equal(st.world.lastCamp,1);assert(st.world.food>0)
await p.reload();await wait(p,()=>window.emberwake)
assert.deepEqual((await read(p)).world.trained,[true,true,true])
console.log('PASS camp, skills, pet, travel, reload')
await p.keyboard.press('Escape')
await click(p,'fullscreen');await wait(p,()=>document.fullscreenElement!=null)
await click(p,'fullscreen');await wait(p,()=>document.fullscreenElement==null)
await click(p,'settings');await click(p,'reset');await click(p,'erase')
await p.waitForLoadState('domcontentloaded')
await wait(p,()=>window.emberwake?.read().world.level===1)
assert.equal((await read(p)).world.trick,null)
console.log('PASS fullscreen, windowed, erase')
await p.close()
let a=sites.find(b=>b.type=='fish')
let pos
for(let x=a.x-34;x<a.x+30;x++)for(let y=a.y-27;y<a.y+31;y++)if(!pos&&walkable(x,y))pos=[x,y,100]
p=await create({hero:pos})
await p.keyboard.press('e')
await shot(p,'fishing')
assert.equal((await read(p)).menu,'fish')
for(let i=0;i<2;i++){
 await wait(p,()=>{
  let f=parseFloat(document.querySelector('#float').style.left)
  let z=parseFloat(document.querySelector('#zone').style.left)
  return f>=z+3&&f<=z+18
 })
 await p.keyboard.press('e')
}
assert.equal((await read(p)).world.fish.reduce((a,b)=>a+b),1)
await shot(p,'catch')
await p.close()
console.log('PASS fishing')
for(let [width,height] of [[2560,1080],[1920,1080],[360,800],[844,390]]){
 let mobile=width<900
 p=await create({},mobile?{isMobile:true,hasTouch:true}:{},{width,height})
 await p.waitForTimeout(180)
 await shot(p,'display'+width)
 assert(await p.evaluate(()=>document.querySelector('#hud').width>=innerWidth))
 if(mobile){
 const c=await p.context().newCDPSession(p)
 async function touch(type,xy=[]){await c.send('Input.dispatchTouchEvent',{type,touchPoints:xy.map(([x,y],id)=>({x,y,id}))})}
 const right=[width-(width<620?64:46),height-(width<620?62:45)]
 await touch('touchStart',[[70,height-84],right])
 await touch('touchMove',[[112,height-91],right])
 await p.waitForTimeout(180)
 let s=await read(p);assert(s.player.chain>0&&s.player.x>0)
 await touch('touchEnd')
 }
 await p.close()
}
console.log('PASS ultrawide, TV dimensions, multi-touch portrait and landscape')
assert.equal(errors.length,0)
}finally{await browser.close();server.stop()}
