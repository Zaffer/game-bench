import {serve} from './server.js'
const {server,url}=serve()
import {chromium} from 'playwright-core'
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']})
const p=await browser.newPage({viewport:{width:1280,height:720}})
p.on('pageerror',console.error)
await p.goto(url)
await p.waitForFunction(()=>window.emberwake)
await p.waitForTimeout(700)
let frames=await p.evaluate(async()=>{
 const start=performance.now(),d=[]
 let prev=start
 return await new Promise(resolve=>{
 function f(t){
 if(t-start>1100)emberwake.run({x:-1,y:-.7,atk:true},200)
 d.push([Math.round(t-start),Math.round(t-prev),Math.round(emberwake.read().player.x)])
 prev=t
 if(t-start>6200)resolve(d)
 else requestAnimationFrame(f)
 }
 requestAnimationFrame(f)
 })
})
for(let group of [frames.filter(f=>f[0]<1100),frames.filter(f=>f[0]>1100)]){
 let samples=group.map(a=>a[1]).sort((a,b)=>a-b)
 console.log('frames',samples.length,'median',samples[Math.floor(samples.length*.5)],'95th',samples[Math.ceil(samples.length*.95)-1],'peak',samples.at(-1), 'endX',group.at(-1)[2])
}
await p.screenshot({path:'.playtest/road.png'})
await browser.close();server.stop()
