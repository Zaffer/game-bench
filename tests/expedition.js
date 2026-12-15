import {chromium} from 'playwright-core'
import {itinerary} from './tour.js'
import {policy} from './route.js'
import {mkdirSync,writeFileSync,existsSync,readFileSync} from 'node:fs'
import {fresh} from '../dist/game.js'
import {readdirSync,appendFileSync} from 'node:fs'
const assets=new Map(readdirSync('dist').map(f=>[f,new Blob([readFileSync('dist/'+f)],{type:Bun.file(f).type})]))
const profiles={
 desktop:{width:1280,height:720,mode:1},
 phone:{width:390,height:844,mode:0,mobile:true},
 wide:{width:2160,height:900,mode:1},
 couch:{width:1600,height:900,mode:0,pad:true,duo:true},
 gamepad:{width:1366,height:768,mode:1,pad:true}
}
const profile=profiles[process.argv[3]]||profiles.desktop
const long=!!process.argv[3]
const log=(...args)=>{
 if(long)appendFileSync('.playtest/soak.log',new Date().toISOString()+' '+process.argv[2]+' '+args.join(' ')+'\n')
 else console.log(...args)
}
mkdirSync('.playtest',{recursive:true})
const serve=Bun.serve({hostname:'127.0.0.1',port:0,fetch(req){let name=new URL(req.url).pathname.slice(1);return name.includes('..')?new Response('',{status:400}):new Response(assets.get(name||'index.html'))}})
async function expedition(){
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const {width,height}=profile
const p=await browser.newPage({viewport:{width,height},isMobile:!!profile.mobile,hasTouch:!!profile.mobile})
if(profile.pad||profile.duo)await p.addInitScript(duo=>{
 window.control=(i={})=>Array.from({length:duo?2:1},(_,index)=>({
 index,connected:true,mapping:'standard',axes:[i.x||0,i.y||0,0,0],
 buttons:Array.from({length:17},(_,k)=>({pressed:!!i[['act','roll','atk','pulse','heal','','','bow'][k]]&&!(index&&k==0)}))
 }))
 window.pads=control()
 Object.defineProperty(navigator,'getGamepads',{value:()=>pads})
},!!profile.duo)
p.on('pageerror',e=>log('ERROR',e.stack))
p.on('console',m=>{if(m.type()=='error')console.error(m.text())})
let prev='',last=-1,shots=0,begin=Date.now()
const tour=process.argv[3]=='desktop',alternate=process.argv[3]=='wide'
const drive=tour||alternate?itinerary(tour):policy(),name=process.argv[2]||'run'
const checkpoint='.playtest/'+name+'-save.json'
if(existsSync(checkpoint)){
 const data=JSON.parse(readFileSync(checkpoint))
 shots=data.shots
 await p.addInitScript(save=>localStorage.setItem('emberwake-vale:journey',JSON.stringify(save)),data.world)
}else{
 const s=fresh();s.mode=profile.mode
 await p.addInitScript(save=>localStorage.setItem('emberwake-vale:journey',JSON.stringify(save)),s)
}
try{
 await p.goto('http://127.0.0.1:'+serve.port+'/')
 await p.waitForFunction(()=>window.emberwake)
 await p.keyboard.press('j')
 if(profile.duo){
 await p.evaluate(()=>pads=control({x:1}))
 await p.waitForTimeout(100)
 await p.keyboard.press('Enter')
 await p.evaluate(()=>pads=control())
 }
 let count=0,announced=false
 for(;;){
 let s=await p.evaluate(()=>emberwake.read())
 if(count%55==0||s.menu){
 let world=s.world
 if(s.player.hp>0)world.hero=[s.player.x,s.player.y,s.player.hp]
 writeFileSync(checkpoint,JSON.stringify({world,shots}))
 }
 let stamp=s.world.stage.join('')+' '+(s.menu||s.trial?.stage?.toString()||'walk')
 if(prev!=stamp){
 log(stamp,Math.round(s.world.time),Math.round(s.player.x),Math.round(s.player.y),'ms',Date.now()-begin)
 prev=stamp
 last=-1
 }
 let t=Math.round(s.trial?.elapsed||0)
 if(t!=last&&(s.trial&&(long?t==5:t%5==3)||s.menu=='complete'||s.menu=='choice'||s.menu=='memory')){
 last=t;let filename='.playtest/'+name+'-'+String(shots++).padStart(3,'0')+'-'+s.world.stage.join('')+'.png'
 await p.screenshot({path:filename.replace('.png',long?'.jpg':'.png')})
 }
 if(s.mainStoryCompleted&&!announced){
 log('Main story complete',name,s.world.time,s.world.kills,s.world.ending)
 announced=true
 if(!tour)break
 }
 const i=drive(s)
 if(i=='finished'){
 const w=s.world
 if(w.rank!=2||w.known.length!=5||!w.relics.every(Boolean)||!w.trained.every(Boolean))throw Error('Tour missed optional progress')
 writeFileSync(checkpoint,JSON.stringify({world:{...w,hero:[s.player.x,s.player.y,s.player.hp]},shots}))
 log('Tour complete',name,w.time,w.kills,w.rank,w.bond)
 await p.screenshot({path:'.playtest/'+name+'-home.jpg'})
 break
 }
 if(i=='cast'){
 await p.waitForFunction(()=>{
 const x=parseFloat(document.querySelector('#float').style.left)
 const z=parseFloat(document.querySelector('#zone').style.left)
 return x>=z+3&&x<=z+19
 },null,{timeout:4800})
 await p.keyboard.press('e')
 }else if(i=='Tab')await p.keyboard.press('Tab')
 else if(typeof i=='string'){
 if(profile.pad)await p.evaluate(()=>pads=control())
 if(i=='ending0'&&profile.mode==0){await p.evaluate(()=>emberwake.choose('ending1'));continue}
 await p.evaluate(k=>emberwake.choose(k=='resume'&&!emberwake.read().actions.some(a=>a[0]=='resume')?'back':k),i)
 }else if(profile.pad){
 await p.evaluate(i=>pads=control(i),i)
 if(i.act){await Bun.sleep(36);await p.evaluate(()=>pads=control())}
 }else await p.evaluate(i=>emberwake.run(i,180),i)
 await Bun.sleep(62)
 if(++count%500==0)log('position',s.player.x,s.player.y,s.world.time,s.trial?.text)
 if(s.world.time>2300||count>30000)throw Error('Expedition timeout')
 }
 }finally{await browser.close()}
}
try{
 for(let i=0;i<30;i++){
 try{await expedition();break}
 catch(e){if(!String(e).includes('closed')){log('STOP',e.message);throw e}log('Chrome closed externally. Restoring checkpoint',i)}
 }
}finally{serve.stop()}
