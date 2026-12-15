// Use the private invitation UI and add a fixed delay to both ends of the data channel.
// One-shot input must stay visible to the sender and arrive at the authoritative host.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {serve} from './server.js'
const {server,url}=serve()
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
let errors=[]
async function start(){
 const p=await browser.newPage({viewport:{width:1100,height:720}})
 p.on('pageerror',e=>errors.push(e))
 p.setDefaultTimeout(7000)
 await p.addInitScript(()=>{
 const send=RTCDataChannel.prototype.send
 RTCDataChannel.prototype.send=function(packet){
 setTimeout(()=>{if(this.readyState=='open')send.call(this,packet)},60)
 }
 })
 await p.goto(url)
 await p.waitForFunction(()=>window.emberwake)
 await p.keyboard.press('p')
 return p
}
const click=(p,k)=>p.locator('[data-action="'+k+'"]').first().click()
try{
 const h=await start(),q=await start()
 await click(h,'host');await click(q,'join')
 await q.fill('#incoming',await h.inputValue('#out'))
 await click(q,'connect')
 await h.fill('#incoming',await q.inputValue('#out'))
 await click(h,'connect')
 await q.waitForFunction(()=>emberwake.read().player.slot==1)
 await q.waitForTimeout(400)
 let frames=[]
 for(let [code,flag] of [['KeyJ','swing'],['KeyK','swing'],['Space','dash'],['KeyQ','pulse']]){
 const n=await q.evaluate(async([code,flag])=>{
 const frame=()=>new Promise(requestAnimationFrame)
 await frame()
 dispatchEvent(new KeyboardEvent('keydown',{code}))
 dispatchEvent(new KeyboardEvent('keyup',{code}))
 let n=0
 do{await frame();n++}while(!emberwake.read().player[flag]&&n<24)
 return n
 },[code,flag])
 frames.push(n)
 await h.waitForFunction(flag=>emberwake.read().players[1][flag]>0,flag,{timeout:1000})
 await q.waitForTimeout(490)
 }
 console.log('Frames to local cut, shot, roll and pulse with 120 ms added round trip',frames)
 assert.deepEqual(frames,[1,1,1,1])
 const a=await h.evaluate(()=>emberwake.read().players[1])
 const b=await q.evaluate(()=>emberwake.read().player)
 assert(Math.hypot(a.x-b.x,a.y-b.y)<2)
 assert(!errors.length)
}finally{await browser.close();server.stop()}
