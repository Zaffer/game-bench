import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const sub='/arcade/emberwake-vale/',prefix='emberwake-vale:'
let old=true
const server=Bun.serve({hostname:'127.0.0.1',port:0,fetch(req){
 const path=new URL(req.url).pathname
 if(path=='/')return new Response('<title>Arcade</title>',{headers:{'Content-Type':'text/html'}})
 if(!path.startsWith(sub))return new Response('',{status:404})
 const file=path.slice(sub.length)||'index.html'
 if(file=='sw.js'&&old)return new Response(readFileSync('dist/sw.js','utf8').replace(/emberwake-vale:[a-f0-9]+/,'emberwake-vale:previous'),{headers:{'Content-Type':'text/javascript'}})
 return new Response(Bun.file('dist/'+file))
}})
const root='http://127.0.0.1:'+server.port+'/'
const url=root+sub.slice(1)
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']})
let errors=[]
try{
 const p=await browser.newPage()
 p.setDefaultTimeout(6000)
 p.on('pageerror',e=>errors.push(e))
 await p.goto(root)
 // A synthetic neighbor in a new, isolated browser profile checks ownership boundaries.
 await p.evaluate(async()=>{
 localStorage.setItem('neighbor-fixture','intact')
 const c=await caches.open('neighbor-fixture')
 await c.put('./test',new Response('intact'))
 })
 await p.goto(url+'index.html?launch=promo')
 await p.waitForFunction(()=>window.emberwake&&navigator.serviceWorker.controller)
 assert.equal(await p.evaluate(async()=>(await navigator.serviceWorker.ready).scope),url)
 await p.keyboard.down('a')
 await p.waitForFunction(()=>emberwake.read().player.x< -20)
 await p.keyboard.up('a')
 await p.keyboard.press('e')
 await p.waitForFunction(()=>emberwake.read().menu=='camp')
 await p.locator('[data-action=cook]').click()
 await p.keyboard.press('Escape')
 assert((await p.evaluate(()=>caches.keys())).includes(prefix+'previous'))
 old=false
 await p.evaluate(async()=>{await (await navigator.serviceWorker.ready).update()})
 await p.waitForFunction(async()=>!(await caches.keys()).includes('emberwake-vale:previous'))
 await p.context().setOffline(true)
 for(let suffix of ['', 'index.html?from=home']){
 await p.goto(url+suffix)
 await p.waitForFunction(()=>window.emberwake?.read().world.food>0)
 }
 await p.context().setOffline(false)
 await p.keyboard.press('Escape')
 await p.locator('[data-action=settings]').click()
 await p.locator('[data-action=reset]').click()
 await p.locator('[data-action=erase]').click()
 await p.waitForFunction(()=>window.emberwake?.read().world.food===0)
 await p.keyboard.press('Escape')
 await p.locator('[data-action=exit]').click()
 await p.waitForURL(root)
 const result=await p.evaluate(async()=>[localStorage.getItem('neighbor-fixture'),await (await (await caches.open('neighbor-fixture')).match('./test')).text(),!!navigator.serviceWorker.controller])
 assert.deepEqual(result,['intact','intact',false])
 assert.deepEqual(errors,[])
 console.log('PASS nested scope, cache upgrade, offline, reset, site root and isolated storage')
}finally{await browser.close();server.stop()}
