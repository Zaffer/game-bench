// Recreate the framing using ordinary controls and saved positions. No debug rendering.
import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
import {fresh} from '../dist/game.js'
import {places,underways} from '../dist/world.js'
import {serve} from './server.js'
const {server,url}=serve()
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']})
mkdirSync('.playtest',{recursive:true})
async function scene(data){
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 p.on('pageerror',console.error)
 await p.addInitScript(state=>localStorage.setItem('emberwake-vale:journey',JSON.stringify(state)),{...fresh(),...data})
 await p.goto(url)
 await p.waitForFunction(()=>window.emberwake)
 return p
}
async function photo(p,k,ms=190){
 await p.waitForTimeout(ms)
 await p.screenshot({path:'.playtest/photo-'+k+'.jpg',quality:96})
}
try{
 let p=await scene()
 await photo(p,'camp',900);await p.close()
 let a=places[3]
 const story={time:610,stage:[4,4,3,0],locks:[0,7,7,7,0],goal:2,level:14,skills:[0,1,2,4,5,3],songs:[1,2,0,0]}
 p=await scene({...story,hero:[a.x-6,a.y+41,205]})
 await p.keyboard.press('Enter')
 await p.keyboard.press('e')
 await p.keyboard.down('a');await p.keyboard.down('ArrowDown')
 await p.waitForTimeout(380)
 await p.keyboard.up('ArrowDown');await p.keyboard.up('a')
 await p.keyboard.down('k');await p.keyboard.down('m')
 await photo(p,'choir1',210)
 await p.keyboard.press('q');await photo(p,'choir2',132)
 await photo(p,'choir3',228)
 await p.keyboard.down('s');await photo(p,'choir4',372)
 await p.keyboard.up('s')
 await photo(p,'choir5',450)
 await p.close()
 let d=underways[2].locks[2]
 p=await scene({...story,depth:2,stage:[4,3,0,0],locks:[0,7,3,0,0],goal:1,hero:[d.x-26,d.y+34,205]})
 await p.keyboard.press('e');await p.keyboard.down('d')
 await p.waitForTimeout(815);await p.keyboard.up('d')
 await p.keyboard.down('k')
 for(let i=0;i<7;i++)await photo(p,'watch'+i,411)
 await p.close()
 a=places[1]
 p=await scene({...story,goal:0,hero:[a.x-8,a.y+39,205],stage:[3,4,4,0]})
 await p.keyboard.press('e');await p.keyboard.down('s')
 await p.waitForTimeout(330);await p.keyboard.up('s')
 await p.keyboard.down('k')
 await photo(p,'hart1',190)
 await p.keyboard.press('q');await photo(p,'hart2',122);await photo(p,'hart3',265)
 await p.close()
}finally{await browser.close();server.stop()}
