import {chromium} from 'playwright-core'
import {serve} from './server.js'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('.playtest',{recursive:true})
const {server,url}=serve()
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']})
let errors=[],count=0
try{
for(let [width,height] of [[320,568],[640,360],[390,844],[3840,2160]]){
 const mobile=width<700
 let p=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile})
 p.setDefaultTimeout(3800)
 p.on('pageerror',e=>errors.push(e))
 await p.goto(url)
 await p.waitForFunction(()=>window.emberwake)
 async function panel(k){
 await p.waitForFunction(k=>emberwake.read().menu==k,k)
 let r=await p.evaluate(()=>{
 const s=document.querySelector('section')
 const b=s.getBoundingClientRect()
 return [b.x,b.y,innerWidth-b.right,innerHeight-b.bottom,s.clientWidth-s.scrollWidth,b.width/innerWidth]
 })
 if(r.slice(0,5).some(n=>n< -2))errors.push(width+' '+k+' '+JSON.stringify(r))
 if(width>3000)assert(r[5]>.39)
 if(['journal','pause','bag','map','help'].includes(k))await p.screenshot({path:'.playtest/menu'+width+k+'.jpg'})
 count++
 }
 async function click(k){
 let b=p.locator('[data-action="'+k+'"]:not(.close)').first()
 if(mobile)await b.tap()
 else await b.click()
 if(!['back','resume','connect'].includes(k))await panel(k)
 }
 await p.keyboard.press('Escape')
 await panel('pause')
 await click('journal')
 for(let k of ['story','gifts','songs']){await click(k);await click('back')}
 await click('map');await click('bag');await click('pip');await click('back')
 await p.keyboard.press('Escape')
 await click('settings');await click('reset');await click('back');await click('back')
 await click('help');await click('back');await click('party')
 await click('join')
 await p.fill('#incoming','invalid')
 await click('connect')
 await p.waitForFunction(()=>document.querySelector('#netstatus').textContent.includes('Invalid invitation'))
 await click('back');await click('back')
 await click('resume')
 assert.equal(await p.evaluate(()=>emberwake.read().menu),'')
 await p.close()
}
console.log('Checked',count,'menu layouts across four screen shapes')
assert.deepEqual(errors,[])
}finally{await browser.close();server.stop()}
