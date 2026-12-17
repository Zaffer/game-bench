// Browser playtester. Read the same observation provided to agents and send keys.
async ({eastFirst=false,echoes=0,fish=0,sightsee=false,cave=false,mouse=false,rope=false})=>{
 const {features,walkable,D,braziers,shaft,ore,lamps,pool,capstan}=await import('./world.js')
 const {prices}=await import("./works.js")
 const watch=window['brinewake:status']
 let held=new Set()
 const key=(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true,cancelable:true}))
 const hold=window.padDriver?.hold||(list=>{
  for(let code of held)if(!list.includes(code))key(code,false)
  for(let code of list)if(!held.has(code))key(code,true)
  held=new Set(list)
 })
 const tap=window.padDriver?.tap||(code=>{key(code,true);key(code,false)})
 const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
 const report=msg=>console.log('Pilot',msg,JSON.stringify(watch()))
 const me=()=>watch().players[0]
 const coast=()=>Number(watch().east)+Number(watch().west)
 function nav(start,dest,r){
   const tide=coast()
   const q=[],seen=new Map(),steps=10
   function add(x,y,cost,prev){
     const k=y*10000+x
     if(seen.has(k)&&seen.get(k)<=cost||!walkable(x,y,tide,7))return
     seen.set(k,cost)
     const dist=D({x,y},dest)
     q.push({x,y,cost,prev,dist,priority:dist*1.18+cost})
   }
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
    add(Math.round(start.x/steps)*steps+i*steps,Math.round(start.y/steps)*steps+j*steps,0)
   while(q.length&&seen.size<14000){
     let index=0
     for(let i=1;i<q.length;i++)if(q[i].priority<q[index].priority)index=i
     const pt=q[index],tail=q.pop()
     if(index<q.length)q[index]=tail
     if(pt.dist<r){
       const points=[]
       for(let p=pt;p;p=p.prev)points.unshift({x:p.x,y:p.y})
       return points
     }
     for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
      if(i||j)add(pt.x+steps*i,pt.y+steps*j,pt.cost+steps*Math.hypot(i,j),pt)
   }
   throw Error('No available route to '+dest.name+' at '+[start.x,start.y])
 }
 function stepToward(target,opts={}){
   const a=me(),keys=[]
   if(target){
    const dx=target.x-a.x,dy=target.y-a.y
    if(Math.abs(dx)>Math.abs(dy)*.45)keys.push(dx>0?'KeyD':'KeyA')
    if(Math.abs(dy)>Math.abs(dx)*.36)keys.push(dy>0?'KeyS':'KeyW')
   }
   const state=watch(),enemy=state.enemies.sort((b,c)=>D(a,b)-D(a,c))[0]
   if(!opts.calm&&enemy){
    const d=D(a,enemy)
    if(enemy.kind==='maw'&&d<55&&enemy.intent!=='stun'){
      const dir=Math.atan2(enemy.y-a.y,enemy.x-a.x)+Math.PI*.45
      keys.length=0
      if(Math.abs(Math.cos(dir))>.38)keys.push(Math.cos(dir)>0?'KeyD':'KeyA')
      if(Math.abs(Math.sin(dir))>.39)keys.push(Math.sin(dir)>0?'KeyS':'KeyW')
    }
    if(d<57||state.chain&&D(state.chain,a)<48)keys.push('KeyJ')
    if(d<157&&a.lantern>=32)keys.push('KeyK')
    if(a.hp<52&&a.flasks)tap('KeyQ')
    if(opts.evade&&enemy.intent==='wind'&&enemy.remaining<.17&&enemy.remaining>.05&&d<80&&a.readyToDash){
      keys.unshift(a.x<enemy.x?'KeyA':'KeyD')
      keys.push('Space')
    }
   }
   hold(keys)
 }
 async function walk(dest,r=30,opts={}){
   let lastRoute=0,path=[],now=performance.now(),start=now,stuck=0,prev=me()
   while(D(me(),dest)>r){
     if(watch().screen!=='field')throw Error('Interrupted journey to '+dest.name)
     now=performance.now()
     if(now-start>40000)throw Error('Timed out reaching '+dest.name)
     if(!path.length||now-lastRoute>800){
       path=nav(me(),dest,r)
       if(D(prev,me())<5)stuck++;else stuck=0
       prev=me();lastRoute=now
       if(stuck>=2){
        hold([['KeyA','KeyW','KeyD','KeyS'][stuck%4]])
        await sleep(175);path=[];continue
       }
     }
     while(path.length>1&&D(me(),path[0])<13)path.shift()
     stepToward(path[0]||dest,opts)
     await sleep(39)
   }
   hold([])
   await sleep(80)
 }
 async function reach(f){
   const r=({home:63,west:53,east:53,forge:60,anchor:46})[f.type]||30
   for(let i=0;i<2;i++){
    await walk(f,r-5*i)
    if(me().interact===f.name)return
   }
   throw Error('No prompt for '+f.name)
 }
 async function interact(f){
   await reach(f)
   tap('KeyE');await sleep(210)
 }
 function nearest(){
   const a=me()
   return watch().enemies.filter(m=>D(m,a)<230).sort((b,c)=>D(a,b)-D(a,c))[0]
 }
 async function combat(done,timeout=55000){
   const start=performance.now()
   while(!done()){
     if(performance.now()-start>timeout)throw Error('Combat timeout')
     if(me().down)throw Error('Player down')
     if(watch().screen!=='field')throw Error('Unexpected screen '+watch().screen)
     const m=watch().call||watch().chain||nearest()
     stepToward(m&&D(m,me())>25?m:null,{evade:true})
     await sleep(49)
   }
   hold([]);await sleep(340)
 }
 async function travelHome(){
   if(watch().screen!=='field'||me().menu)tap('Escape')
   await sleep(250)
   tap('KeyM');await sleep(180)
   const group=Array.from(document.querySelectorAll('#modal nav button')).find(b=>b.textContent.includes('Return together'))
   if(group)group.click()
   else {tap(me().menu?'KeyS':'ArrowDown');await sleep(150);tap(me().menu?'KeyE':'Enter')}
   await sleep(420)
   if(D(me(),features[1])>250)await walk({x:0,y:30,name:'village'})
 }
 async function upgrade(){
   await travelHome()
   await interact(features[1])
   if(watch().screen!=='forge'&&me().menu!=='forge')throw Error('Cannot enter forge')
   for(let tier=0;tier<3;tier++){
     for(let i=0;i<3;i++){
       if(watch().brass>=prices[tier]){
         tap(me().menu?'KeyE':'Enter');await sleep(139)
       }
       tap(me().menu?'KeyS':'ArrowDown');await sleep(95)
     }
     tap(me().menu?'KeyS':'ArrowDown');await sleep(105)
   }
   tap('Escape');await sleep(220)
 }
 async function east(){
   report('east')
   await walk(features[10])
   if(me().interact===features[10].name)tap('KeyE')
   await walk(features[4],75)
   await combat(()=>!nearest())
   await interact(features[4])
   for(let i of [6,8,7,8])await interact(features[i])
   if(!watch().east)throw Error('Chimes incomplete')
   report('chimes')
   await upgrade()
 }
 async function west(){
   report('west')
   await walk(features[9])
   if(me().interact===features[9].name)tap('KeyE')
   await walk(features[3],80)
   await combat(()=>!nearest())
   await interact(features[3])
   await combat(()=>watch().objective.includes('braziers'))
   for(const f of braziers)await interact(f)
   await combat(()=>watch().west)
   report('siren')
   await upgrade()
 }
 async function fishOnce(){
   await interact(features[2])
   for(let i=0;i<130;i++){
    if(me().fishBite){tap('KeyE');await sleep(500);return}
    await sleep(50)
   }
   throw Error('No bite')
 }
 try{
   if(watch().screen==='title')tap('Enter')
   await sleep(630)
   report('start')
   for(let i=0;i<fish;i++)await fishOnce()
   if(fish)await upgrade()
   for(const fn of eastFirst?[east,west]:[west,east]){
     if(watch()[fn.name])continue
     await fn()
   }
   if(cave){
     await walk(shaft,90)
     await combat(()=>!nearest())
     await interact(shaft)
     report('mine')
     await walk(ore[0],56)
     await combat(()=>!nearest())
     await interact(ore[0])
     await walk(lamps[0],56)
     await combat(()=>!nearest())
     for(let i of [0,1,3,2]){
       const f=lamps[i],name=['north','east','west','north'][i]
       await walk({x:f.x+[0,-32,32,0][i],y:f.y+[31,0,0,31][i],name},11)
       if(!me().interact?.endsWith(name))throw Error('Misaligned lens at '+i+' '+me().interact)
       tap('KeyE');await sleep(350)
       report('lens '+i)
     }
     await walk(ore[1],56)
     await combat(()=>!nearest())
     await interact(ore[1])
     await interact(pool)
     await combat(()=>watch().stormLens,68000)
     report('lens recovered')
     await upgrade()
   }
   if(sightsee){
     for(let i of [12,13,14,15,16,17]){
       await walk(features[i]);if(me().interact===features[i].name)tap('KeyE')
       await combat(()=>!nearest())
       report('detour '+i)
     }
     await upgrade()
   }
   await walk(features[21],48)
   await combat(()=>!nearest())
   await interact(features[21])
   if(sightsee){
     await interact(features[11])
     report('cabin '+watch().finds.length)
     if(watch().finds.length!==9)throw Error('Missed a cache '+JSON.stringify(watch().finds))
   }
   if(rope&&watch().rope<3){
     await walk(capstan,48)
     await combat(()=>!nearest())
     await interact(capstan)
     const until=performance.now()+16000
     while(watch().rope<3){
       if(performance.now()>until)throw Error('No rope')
       if(watch().crest){tap('KeyE');await sleep(150)}
       await sleep(48)
     }
     report('secured')
   }
   for(let i=0;i<=echoes;i++){
     const depth=watch().depth
     await interact(features[5])
     await combat(()=>watch().depth>depth)
     while(watch().screen==='farewell')await sleep(80)
     report('victory')
     if(watch().screen==='ending'){tap('Escape');await sleep(180)}
   }
   if(!watch().mainStoryComplete)throw Error('No ending')
   return watch()
 }finally{hold([]);report('finish')}
}
