import {chromium} from 'playwright-core'
import {serve} from './server.js'
import {fresh} from '../dist/game.js'
import assert from 'node:assert/strict'
const {server,url}=serve()
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
let errors=[]
async function start(data){
 const p=await browser.newPage({viewport:{width:1080,height:640}})
 p.on('pageerror',e=>{console.error(e);errors.push(e)})
 p.setDefaultTimeout(6500)
 await p.addInitScript(data=>localStorage.setItem('emberwake-vale:journey',JSON.stringify(data)),{...fresh(),...data})
 await p.goto(url)
 await p.waitForFunction(()=>!!window.emberwake)
 return p
}
const click=(p,k)=>p.locator('[data-action="'+k+'"]').first().click()
const state=p=>p.evaluate(()=>emberwake.read())
const wait=(p,k)=>p.waitForFunction(k)
async function join(h,q,idx){
 await h.keyboard.press('p')
 await click(h,'host')
 await q.keyboard.press('p')
 await click(q,'join')
 await q.fill('#incoming',await h.inputValue('#out'))
 await click(q,'connect')
 await h.fill('#incoming',await q.inputValue('#out'))
 await click(h,'connect')
 await q.waitForFunction(i=>emberwake.read().player.slot===i,idx)
}
try{
 const h=await start({coins:221,hero:[-37,-11,92]}),q=await start({coins:6}),r=await start({coins:9})
 await join(h,q,1);await join(h,r,2)
 await wait(q,()=>emberwake.read().players.length===3)
 await q.keyboard.press('e')
 await wait(q,()=>emberwake.read().menu==='camp')
 await click(q,'forge')
 await wait(h,()=>emberwake.read().world.forge==1)
 await wait(r,()=>emberwake.read().world.forge==1)
 await q.keyboard.press('Escape')
 console.log('PASS 3 players, remote context menu, shared forge')
 await q.keyboard.down('s');await r.keyboard.down('d')
 await wait(h,()=>{let a=emberwake.read().players;return a[1]?.y>36&&a[2]?.x>0})
 await q.keyboard.up('s');await r.keyboard.up('d')
 await q.keyboard.press('Space');await r.keyboard.press('q')
 await wait(h,()=>{let a=emberwake.read().players;return a[1].roll>0&&a[2].pulse>0})
 await q.keyboard.down('j')
 await wait(h,()=>emberwake.read().players[1].chain>0)
 await q.keyboard.up('j')
 await q.waitForTimeout(360)
 let a=(await state(h)).players[1],b=(await state(q)).player
 let error=Math.hypot(a.x-b.x,a.y-b.y)
 console.log('PASS simultaneous actions. Position delta after settling',error)
 assert(error<4)
 await h.screenshot({path:'.playtest/trio.png'})
 await q.keyboard.press('p');await click(q,'disconnect')
 await wait(h,()=>emberwake.read().players.length===2)
 await wait(r,()=>emberwake.read().players.length===2)
 assert.equal((await state(q)).world.coins,6)
 await r.keyboard.down('w');await wait(h,()=>emberwake.read().players[1].y<-32)
 await r.keyboard.up('w');await h.keyboard.press('p')
 await click(h,'disconnect')
 await wait(r,()=>emberwake.read().players.length===1)
 assert.equal((await state(r)).world.coins,9)
 assert.equal((await state(h)).world.coins,176)
 console.log('PASS disconnections and separate local saves')
 assert(!errors.length)
}finally{await browser.close();server.stop()}
