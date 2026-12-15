import {chromium} from 'playwright-core'
import {serve} from './server.js'
import {writeFileSync} from 'node:fs'
const {server,url}=serve()
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']})
const results={}
try{
for(const [name,width,height,dpr] of [['desktop',1280,720,1],['phone',390,844,3],['ultrawide',2560,1080,1],['TV',3840,2160,1]]){
 let page=await browser.newPage({viewport:{width,height},deviceScaleFactor:dpr,hasTouch:name=='phone'})
 page.on('pageerror',console.error)
 await page.addInitScript(()=>{
 const raf=requestAnimationFrame
 window.profile=[]
 window.requestAnimationFrame=f=>raf(t=>{
 let a=performance.now()
 f(t)
 if(f.name=='frame')profile.push([performance.now()-a,t])
 })
 })
 await page.goto(url)
 await page.waitForFunction(()=>window.emberwake)
 await page.keyboard.down('w');await page.keyboard.down('a');await page.keyboard.down('j')
 await page.waitForTimeout(5700)
 await page.keyboard.press('Escape')
 let scene=await page.evaluate(()=>profile.splice(0))
 await page.waitForTimeout(1000)
 let menu=await page.evaluate(()=>profile)
 let stats=a=>{
 let cpu=a.map(([dt])=>dt).sort((a,b)=>a-b)
 let motion=a.slice(1).map(([,t],i)=>t-a[i][1]).sort((a,b)=>a-b)
 let p=(a,q)=>Math.round(a[Math.floor((a.length-1)*q)]*10)/10
 return {samples:a.length,cpu50:p(cpu,.5),cpu95:p(cpu,.95),cpuMax:p(cpu,1),gap95:p(motion,.95),gapMax:p(motion,1),over24:motion.filter(v=>v>=24).length}
 }
 results[name]={play:stats(scene.slice(4)),first:scene[0][0],menuMs:Math.round(menu.reduce((m,[t])=>m+t,0))}
 console.log(name,results[name])
 await page.close()
}
writeFileSync('.playtest/'+(process.argv[2]||'profile')+'.json',JSON.stringify(results))
}finally{await browser.close();server.stop()}
