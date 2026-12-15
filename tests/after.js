import {chromium} from 'playwright-core'
import {serve} from './server.js'
import {fresh} from '../dist/game.js'
import {places,villagers} from '../dist/world.js'
import assert from 'node:assert/strict'
const {server,url}=serve()
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']})
let errors=[],p
async function visit(pos,ending='dawn',profile={}){
 if(p)await p.close()
 p=await browser.newPage({viewport:{width:1280,height:720},...profile})
 p.setDefaultTimeout(4500);p.on('pageerror',e=>{errors.push(e);console.error(e)})
 let s={...fresh(),hero:[pos.x,pos.y+37,188],stage:[4,4,4,4],level:20,locks:[0,7,7,7,7],goal:3,ending}
 await p.addInitScript(s=>localStorage.setItem('emberwake-vale:journey',JSON.stringify(s)),s)
 await p.goto(url)
 await p.waitForFunction(()=>!!window.emberwake)
 await p.waitForTimeout(90)
}
const use=async()=>{await p.keyboard.press('e');await p.waitForTimeout(110)}
const click=k=>p.locator('[data-action="'+k+'"]').first().click()
const read=()=>p.evaluate(()=>emberwake.read())
const shot=name=>p.screenshot({path:'.playtest/'+name+'.png'})
try{
 await visit({x:0,y:-37})
 await shot('town')
 await p.keyboard.press('Enter')
 await p.keyboard.press('Tab');await click('songs');await click('song2')
 await click('songs2');await click('song12')
 assert.deepEqual((await read()).world.songs,[2,4,0,0])
 await shot('songs')
 for(let [i,a] of villagers.entries()){
 await visit({x:a.x,y:a.y-31})
 await use()
 let s=await read()
 assert.equal(s.menu,'folk'+i)
 assert(s.world.discover[i])
 await shot('folk'+i)
 await p.keyboard.press('Escape')
 await use()
 assert.deepEqual((await read()).world.fish,s.world.fish)
 }
 console.log('PASS residents, one-time rewards and per-player loadouts')
 await visit(places[4],'')
 await use()
 assert.equal((await read()).menu,'choice')
 await click('ending1')
 let s=await read()
 assert(s.mainStoryCompleted&&s.world.ending=='keeper')
 await shot('ending')
 await click('resume');await use();await shot('echo')
 await click('revisit')
 assert.equal((await read()).world.depth,4)
 await use()
 assert.equal((await read()).world.depth,0)
 await use();await click('rematch')
 assert.equal((await read()).trial.stage,5)
 await shot('rematch')
 console.log('PASS keeper ending, completion flag, revisit, exit and rematch')
 await visit(places[4],'',{viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 await use();await click('ending0');await shot('phoneDawn')
 assert.equal((await read()).world.ending,'dawn')
 await click('resume')
 await p.keyboard.press('Escape');await click('recall')
 assert(Math.abs((await read()).player.x)<110)
 console.log('PASS mobile dawn ending and hearth return')
 assert.equal(errors.length,0)
}finally{await browser.close();server.stop()}
