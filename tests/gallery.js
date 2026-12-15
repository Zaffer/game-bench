import {chromium} from 'playwright-core'
import {underways,places,sites} from '../dist/world.js'
import {fresh} from '../dist/game.js'
import {mkdirSync} from 'node:fs'
mkdirSync('.playtest',{recursive:true})
const server=Bun.serve({hostname:'127.0.0.1',port:0,fetch(req){let f=new URL(req.url).pathname.slice(1);return f.includes('..')?new Response('',{status:400}):new Response(Bun.file('dist/'+(f||'index.html')))}})
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']})
let url='http://127.0.0.1:'+server.port+'/'
const errors=[]
const noteError=e=>{errors.push(e);console.error(e)}
let p=await browser.newPage()
p.on('pageerror',noteError)
await p.goto(url)
await p.waitForFunction(()=>window.emberwake)
async function snap(k){await p.waitForTimeout(240);await p.screenshot({path:'.playtest/'+k+'.png'})}
async function setup(i,a,d,locks=0){
 let data=fresh()
 if(i==4)data.stage=[4,4,4,3];data.stage[i-1]=3
 data.goal=i-1;data.level=i*4+1;data.hero=[a.x,a.y+39,100+i*20]
 data.depth=d?i:0;data.locks[i]=locks
 await p.close();p=await browser.newPage();p.on('pageerror',noteError);await p.addInitScript(s=>localStorage.setItem('emberwake-vale:journey',JSON.stringify(s)),data)
 await p.goto(url)
 await p.waitForFunction(()=>window.emberwake)
}
try{
 await snap('start')
 for(let i=1;i<=4;i++){
 let d=underways[i]
 await setup(i,d.locks[(i-1)%3],true)
 await p.keyboard.press('e')
 await snap('under'+i)
 if(i==1){await p.keyboard.press('m');await snap('depthmap')}
 await setup(i,places[i],false,7)
 await p.keyboard.press('e');await snap('king'+i)
 const v=sites.find(a=>a.type=='vault'&&a.id%4==i-1)
 await setup(i,v,false,7)
 await p.keyboard.press('e')
 await p.waitForFunction(()=>emberwake.read().trial?.sign,null,{timeout:3800})
 await p.waitForTimeout(620)
 await snap('sign'+i)
 }
 if(errors.length)throw errors[0]
}finally{await browser.close();server.stop()}
