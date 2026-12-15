import {serve} from './server.js'
const {server,url}=serve()
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
mkdirSync('.playtest',{recursive:true})
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const errors=[]
async function start(opts={}){
 const page=await browser.newPage({viewport:{width:1280,height:720},...opts})
 page.setDefaultTimeout(5500)
 page.on('pageerror',e=>{console.error('pageerror',e);errors.push(e)})
 page.on('console',e=>{if(e.type()=='error')console.error(e.text())})
 await page.goto(url)
 await page.waitForFunction(()=>window.emberwake)
 await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
 return page
}
const read=p=>p.evaluate(()=>emberwake.read())
const press=(p,k)=>p.keyboard.press(k)
const click=(p,k)=>p.locator('[data-action="'+k+'"]:visible').first().click()
const shot=(p,k)=>p.screenshot({path:'.playtest/'+k+'.png'})
try{
let p=await start()
console.log('Ready')
await press(p,'Escape')
await shot(p,'pause')
for(let k of ['settings','help','map','journal','party']){
 await click(p,k)
 await shot(p,k)
 if(k=='settings'){
 for(let a of ['sound','music','touch','shake']){await click(p,a);await click(p,a)}
 for(let a of ['difficulty','zoom'])for(let i=0;i<3;i++)await click(p,a)
 await click(p,'reset');await press(p,'Escape')
 }
 if(k=='journal'){
 for(let a of ['story','gifts']){await click(p,a);await shot(p,a);await press(p,'Escape')}
 }
 if(k=='journal'){await click(p,'bag');await shot(p,'bag');await click(p,'pip');await shot(p,'pip');await press(p,'Escape')}
 await press(p,'Escape')
 assert.equal((await read(p)).menu,'pause')
}
await click(p,'resume')
await p.keyboard.down('a')
await p.waitForFunction(()=>emberwake.read().near?.type=='camp')
await p.keyboard.up('a')
await press(p,'e')
await shot(p,'camp')
await click(p,'cook')
assert((await read(p)).world.food>0)
await press(p,'Escape')
await press(p,'Enter')
assert.equal((await read(p)).players.length,2)
await p.keyboard.down('ArrowUp')
await p.waitForTimeout(210);await p.keyboard.up('ArrowUp')
assert((await read(p)).players[1].y<0)
await press(p,'Enter')
await press(p,'p')
await click(p,'host')
let q=await start()
await press(q,'p');await click(q,'join')
let offer=await p.locator('#out').inputValue()
console.log('offer',offer.length)
await q.fill('#incoming',offer);await click(q,'connect')
let reply=await q.locator('#out').inputValue()
await p.fill('#incoming',reply);await click(p,'connect')
await p.waitForFunction(()=>emberwake.read().players.length==2)
await q.waitForFunction(()=>emberwake.read().player.slot==1)
await q.keyboard.down('s')
await p.waitForFunction(()=>emberwake.read().players[1].y>50)
await q.keyboard.up('s')
console.log('WebRTC motion', (await read(p)).players[1].y)
await shot(p,'host');await shot(q,'guest')
await press(q,'p');await click(q,'disconnect')
await p.waitForFunction(()=>emberwake.read().players.length==1)
await q.close()
await p.reload();await p.waitForFunction(()=>window.emberwake)
assert((await read(p)).world.food>0)
await p.context().setOffline(true);await p.reload()
await p.waitForFunction(()=>window.emberwake)
console.log('Offline reload')
await p.context().setOffline(false)
await p.close()
p=await start({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
const client=await p.context().newCDPSession(p)
const touch=(type,xy=[])=>client.send('Input.dispatchTouchEvent',{type,touchPoints:xy.map(([x,y])=>({x,y}))})
await touch('touchStart',[[85,757]]);await touch('touchMove',[[117,736]])
await p.waitForTimeout(300);await touch('touchEnd')
assert((await read(p)).player.x>0)
await shot(p,'mobile')
await p.touchscreen.tap(361,219)
assert.equal((await read(p)).menu,'pause')
await shot(p,'mobilePause')
await p.close()
assert.equal(errors.length,0)
console.log('PASS')
}finally{await browser.close();server.stop()}
