import {chromium} from 'playwright-core'
import {policy} from './route.js'
import {mkdirSync,writeFileSync,existsSync,readFileSync} from 'node:fs'
import {random} from '../dist/world.js'
mkdirSync('.playtest',{recursive:true})
const serve=Bun.serve({hostname:'127.0.0.1',port:0,fetch(req){let name=new URL(req.url).pathname.slice(1);return name.includes('..')?new Response('',{status:400}):new Response(Bun.file('dist/'+(name||'index.html')))}})
async function expedition(){
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
const p=await browser.newPage({viewport:{width:1280,height:720}})
p.on('pageerror',console.error)
p.on('console',m=>{if(m.type()=='error')console.error(m.text())})
let prev='',last=-1,shots=0,begin=Date.now()
const drive=policy(),name=process.argv[2]||'run'
const checkpoint='.playtest/'+name+'-save.json'
if(existsSync(checkpoint)){
 const data=JSON.parse(readFileSync(checkpoint))
 shots=data.shots
 await p.addInitScript(save=>localStorage.setItem('emberwake-vale:journey',JSON.stringify(save)),data.world)
}
try{
 await p.goto('http://127.0.0.1:'+serve.port+'/')
 await p.waitForFunction(()=>window.emberwake)
 await p.mouse.click(643,456)
 let count=0
 for(;;){
 let s=await p.evaluate(()=>emberwake.read())
 if(count%55==0||s.menu){
 let world=s.world
 if(s.player.hp>0)world.hero=[s.player.x,s.player.y,s.player.hp]
 writeFileSync(checkpoint,JSON.stringify({world,shots}))
 }
 let stamp=s.world.stage.join('')+' '+(s.menu||s.trial?.stage?.toString()||'walk')
 if(prev!=stamp){
 console.log(stamp,Math.round(s.world.time),Math.round(s.player.x),Math.round(s.player.y),'ms',Date.now()-begin)
 prev=stamp
 last=-1
 }
 let t=Math.round(s.trial?.elapsed||0)
 if(t!=last&&(s.trial&&t%5==3||s.menu=='complete'||s.menu=='choice'||s.menu=='memory')){
 last=t;let filename='.playtest/'+name+'-'+String(shots++).padStart(3,'0')+'-'+s.world.stage.join('')+'.png'
 await p.screenshot({path:filename})
 }
 if(s.mainStoryCompleted){console.log('Main story complete',name,s.world.time,s.world.kills,s.world.ending);break}
 const i=drive(s)
 if(typeof i=='string'){
 await p.evaluate(k=>emberwake.choose(k=='resume'&&!emberwake.read().actions.some(a=>a[0]=='resume')?'back':k),i)
 }else await p.evaluate(i=>emberwake.run(i,180),i)
 await Bun.sleep(62)
 if(++count%500==0)console.log('position',s.player.x,s.player.y,s.world.time,s.trial?.text)
 if(s.world.time>2300||count>26000)throw Error('Expedition timeout')
 }
 }finally{await browser.close()}
}
try{
 for(let i=0;i<30;i++){
 try{await expedition();break}
 catch(e){if(!String(e).includes('closed'))throw e;console.log('Chrome closed externally. Restoring checkpoint',i)}
 }
}finally{serve.stop()}
