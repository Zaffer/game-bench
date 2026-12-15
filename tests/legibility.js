import {mkdirSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {serve} from './server.js'
import {fresh} from '../dist/game.js'
import {sites,places,underways} from '../dist/world.js'
import assert from 'node:assert/strict'
mkdirSync('.playtest',{recursive:true})
const {server,url}=serve()
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']})
let errors=[]
try{
for(const [width,height] of [[360,800],[844,390],[1280,720]]){
 let mobile=width<900,scale=width==360?.78:Math.min(.78,height/545,width/920)
 for(let type of ['verse','echo','arena']){
 let p=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile})
 p.on('pageerror',e=>{console.error(e);errors.push(e)})
 let a=type=='verse'?sites.find(a=>a.region==4&&a.stage==1):type=='arena'?underways[4].locks[0]:places[4]
 let s={...fresh(),mode:0,stage:[4,4,4,type=='verse'?1:3],level:22,depth:type=='arena'?4:0,goal:3,hero:[a.x,a.y+39,200],locks:[0,7,7,7,type=='echo'?7:0]}
 await p.addInitScript(data=>localStorage.setItem('emberwake-vale:journey',JSON.stringify(data)),s)
 await p.goto(url);await p.waitForFunction(()=>!!window.emberwake)
 await p.waitForTimeout(350);if(type=="verse")await p.screenshot({path:".playtest/pre"+width+".jpg"})
 if(!mobile)await p.keyboard.press('Enter')
 if(mobile)await p.touchscreen.tap(width-255*scale,height-218*scale)
 else await p.keyboard.press('e')
 await p.waitForTimeout(type=='verse'?2430:550)
 assert(await p.evaluate(()=>emberwake.read().trial!=null),'Touch use '+width+' '+type)
 await p.screenshot({path:'.playtest/'+type+width+'.jpg',quality:93})
 await p.close()
 }
}
assert(!errors.length)
console.log('PASS touch use and couch framing in nine trial scenes')
}finally{await browser.close();server.stop()}
