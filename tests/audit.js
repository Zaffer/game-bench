// Browser-only probes using the deployed directory. No game-source imports.
import {chromium} from 'playwright-core'
import {serve} from './server.js'
import {mkdirSync,writeFileSync} from 'node:fs'
const {server,url}=serve()
mkdirSync('.playtest',{recursive:true})
let out={errors:[]}
const browser=await chromium.launchPersistentContext('',{viewport:{width:1280,height:720},executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']})
const p=browser.pages()[0]
p.on('pageerror',e=>out.errors.push(e.message))
p.on('console',m=>{if(m.type()=='error')out.errors.push(m.text())})
p.setDefaultTimeout(6200)
try{
 await p.addInitScript(()=>{
 let original=AudioContext.prototype.createOscillator
 window.sounds=0
 AudioContext.prototype.createOscillator=function(){window.sounds++;return original.call(this)}
 })
 await p.goto(url)
 await p.waitForFunction(()=>window.emberwake)
 await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
 let session=await p.context().newCDPSession(p)
 await session.send('Page.enable')
 out.installable=(await session.send('Page.getInstallabilityErrors')).installabilityErrors
 await p.waitForTimeout(450)
 // Probe input immediately after a frame boundary to capture the slow case.
 out.input=await p.evaluate(async()=>{
 const frame=()=>new Promise(requestAnimationFrame)
 let samples=[]
 for(let i=0;i<20;i++){
 await frame()
 let code=i%2?'KeyD':'KeyA',start=performance.now(),x=emberwake.read().player.x,n=0
 dispatchEvent(new KeyboardEvent('keydown',{code}))
 do{await frame();n++}while(emberwake.read().player.x==x&&n<8)
 dispatchEvent(new KeyboardEvent('keyup',{code}))
 samples.push([n,Math.round(performance.now()-start)])
 }
 return samples
 })
 await p.keyboard.down('w');await p.keyboard.down('a')
 await p.keyboard.down('j')
 out.motion=await p.evaluate(async()=>{
 let d=[],s=performance.now(),last=s
 while(last-s<4700){
 let t=await new Promise(requestAnimationFrame)
 d.push(t-last);last=t
 }
 let f=d.sort((a,b)=>a-b)
 return {count:d.length,median:Math.round(f[f.length>>1]),p95:Math.round(f[Math.floor(f.length*.95)]),peak:Math.round(f.at(-1))}
 })
 for(let k of ['w','a','j'])await p.keyboard.up(k)
 out.sounds=await p.evaluate(()=>window.sounds)
 out.offline=await p.evaluate(async()=>{
 const keys=await caches.keys(),store=Object.keys(localStorage),data=JSON.stringify(localStorage)
 return {keys,store,bytes:data.length*2,worker:!!navigator.serviceWorker.controller}
 })
 await p.context().setOffline(true);await p.reload()
 await p.waitForFunction(()=>window.emberwake)
 out.resume=(await p.evaluate(()=>emberwake.read().world.time))>0
 await p.context().setOffline(false)
 await p.keyboard.press('Escape')
 await p.locator('[data-action="exit"]').click()
 out.exit=p.url()==url
}finally{
 await browser.close();server.stop()
 writeFileSync('.playtest/audit.json',JSON.stringify(out,null,2))
 console.log(out)
}
