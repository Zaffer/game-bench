// An in-browser helm and defense pilot. No state mutation. For optional
// scenarios see voyage.py. The campaign can run from a fresh origin.
async ({stages=['reef','keepsakes','bluff'],seat=0})=>{
 const {D,walkable,coast,angle}=await import('./world.js')
 const held=new Set(),delay=ms=>new Promise(r=>setTimeout(r,ms))
 const state=window['brinewake:status']
 const me=()=>state().players.find(b=>b.seat===seat)
 const report=message=>console.log('Sea',message,JSON.stringify(state()))
 const key=(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true,cancelable:true}))
 const hold=window.padDriver?.hold||(codes=>{
   for(const code of held)if(!codes.includes(code)){key(code,false);held.delete(code)}
   for(const code of codes)if(!held.has(code)){key(code,true);held.add(code)}
 })
 const tap=window.padDriver?.tap||(code=>{key(code,true);key(code,false)})
 const press=async code=>{tap(code);await delay(155)}
 const click=async label=>{
   const buttons=[...document.querySelectorAll('#modal button')]
   const b=buttons.find(b=>b.textContent.includes(label))
   if(!b)throw Error('No '+label+' on '+state().screen)
   if(window.padDriver)await window.padDriver.choose(b)
   else b.click()
   await delay(210)
 }
 function keys(a,dest){
   const dx=dest.x-a.x,dy=dest.y-a.y,list=[]
   if(Math.abs(dx)>Math.abs(dy)*.38)list.push(dx>0?'KeyD':'KeyA')
   if(Math.abs(dy)>Math.abs(dx)*.34)list.push(dy>0?'KeyS':'KeyW')
   return list
 }
 function around(a,b){
   // If the approach is blocked by a tree or pier, find a two-leg detour.
   const len=D(a,b)
   if(len<40)return b
   const dir=angle(a,b)
   for(const d of [0,.35,-.35,.7,-.7,1.2,-1.2,1.6,-1.6]){
     const x=a.x+Math.cos(dir+d)*36,y=a.y+Math.sin(dir+d)*36
     if(walkable(x,y,2)&&walkable((x+a.x)/2,(y+a.y)/2,2))return {x,y}
   }
   return b
 }
 const walk=async (x,y,reach=22)=>{
   const dest={x,y}
   const until=performance.now()+7000
   while(D(me(),dest)>reach){
     if(performance.now()>until)throw Error('Walk stuck at '+JSON.stringify(me())+' heading to '+[x,y])
     hold(keys(me(),around(me(),dest)))
     await delay(38)
   }
   hold([]);await delay(125)
 }
 const use=async word=>{
   if(!me().interact?.includes(word))throw Error('Cannot '+word+' now at '+JSON.stringify(me()))
   await press('KeyE')
 }
 const home=async ()=>{
   hold([])
   await press('KeyM');await click('Travel to Gullhaven')
   await walk(-122,212,30)
   await use('Cast off')
   if(!me().sailing)throw Error('No boat')
 }
 const sail=async (name,via=[])=>{
   if(!me().sailing)await home()
   if(me().course.name!==name){
     await press('KeyM');await click('Set course');await click(name)
   }
   await press('KeyK')
   if(me().y<600)via.unshift([-75,666])
   const until=performance.now()+38000
   const to=me().course
   if(!to||to.name!==name)throw Error('No course for '+name)
   while(!me().interact?.includes(name)){
     const a=me()
     if(performance.now()>until)throw Error('Lost at sea '+JSON.stringify(a))
     const dest=via.length?{x:via[0][0],y:via[0][1]}:to
     const d=D(a,dest)
     if(via.length&&d<83){via.shift();continue}
     hold(keys(a,dest))
     if(a.readyToDash&&d>330)tap('Space')
     await delay(42)
   }
   hold([]);await use('Land at '+name)
   report('landed '+name)
 }
 async function reef(){
   await sail('Bellglass Reef')
   for(let i=0;i<3;i++){
     const b=state().seals[i]
     if(!b.home){
       await walk(b.x,b.y,42)
       await delay(1600)
       if(state().seals[i].trust<100)throw Error('No trust at '+i)
     }
     await walk(1562,1919,19)
     await delay(1500)
     if(!state().seals[i].home)throw Error('Lost pup '+i)
     report('pup '+i)
   }
   await walk(1561,1962,12)
   await use('Cast off')
 }
 async function collect(){
   await sail('Pearl Cay')
   const {beds,pump,shell}=state().garden
   for(const f of beds){
     await walk(f.x,f.y,30);await use('Sow')
   }
   await walk(pump.x,pump.y,31)
   await use('Start the tide pump')
   await walk(beds[2].x,beds[2].y,31)
   await press('KeyK')
   await walk(beds[0].x,beds[0].y,30)
   await press('Space')
   for(const i of [0,1,2]){
     await walk(beds[i].x,beds[i].y,31)
     const until=performance.now()+22000
     while(!me().interact?.includes('Harvest')&&performance.now()<until)await delay(90)
     await use('Harvest')
   }
   await walk(shell.x,shell.y,33)
   await use('Lift')
   if(state().garden.brews[seat]!==2)throw Error('No tea')
   report('harvest')
   await home()
   await sail('Needle Rock')
   for(let j=0;j<3;j++){
     const f=state().orrery.dials[j]
     await walk(f.x,f.y,32)
     for(let i=0;i<4;i++){
       const d=state().orrery.dials[j]
       if(d.facing===d.target)break
       await use('Turn')
     }
   }
   if(!state().orrery.complete)throw Error('Dial slipped')
   report('orrery')
   await press('KeyI');await click('Keepsakes');await click('Tide pearl')
   await press('Escape');await press('Escape')
   if(me().keepsake!=='Tide pearl')throw Error('No pearl')
   report('equipped')
 }
 async function watch(){
   await home()
   await sail('Gloam Bluff',[[-418,1050],[-656,1444]])
   await walk(-1560,1970,45)
   await walk(-1560,1860,12)
   await use('Read the stars');await click('Take the watch')
   for(let wave=0;wave<3;wave++){
      if(!state().watch)throw Error('The light went out')
      const at=state().watch.at,sites=state().watch.prisms
      for(const [idx,count] of wave===0?[[0,2],[1,1]]:wave===1?[[3,3]]:[[2,1]]){
        await walk(sites[idx].x,sites[idx].y,29)
        for(let k=0;k<count;k++)await press('KeyE')
      }
      await walk(at.x,at.y,30);await use('Signal wave')
      report('signal '+wave)
      const until=performance.now()+49000
      while(state().watch?.active){
        const a=me()
        const candidates=state().enemies.filter(m=>m.kind==='moth').sort((b,c)=>D(b,at)-D(c,at))
        const first=candidates[0]
        const target=first&&D(first,at)<160?first:at
        const list=D(a,target)>28?keys(a,target):[]
        if(first&&D(a,first)<52)list.push('KeyJ')
        if(first&&D(a,first)<185&&a.lantern>=32)list.push('KeyK')
        if(a.hp<54&&a.flasks)tap('KeyQ')
        hold(list)
        if(performance.now()>until)throw Error('Moths failed to clear')
        await delay(40)
      }
      hold([]);report('done '+wave)
   }
   if(!state().notice?.includes('Star chart'))throw Error('Failed to guard lamp')
 }
 async function tempest(){
   await home()
   await sail('Tempest Crown')
   if(me().y<3105){
     const x=me().x<0?-57:57
     await walk(x,3105,16)
     await walk(x,3160,14)
   }
   await walk(0,3164,16)
   await use('Enter the storm')
   let last='',count=0
   const until=performance.now()+128000
   while(state().storm){
     const {storm,enemies}=state(),a=me()
     const m=enemies.find(m=>m.kind==='ray')
     if(!m)throw Error('Cannot see ray')
     if(m.intent!==last){
       last=m.intent;count++
       report('Nacre '+last+' hp '+m.hp+' player '+a.hp)
     }
     if(performance.now()>until)throw Error('Squall timeout')
     const spot=storm.rods.sort((b,c)=>D(a,b)-D(a,c))[0]
     const strike=m.intent==='strike',danger=storm.aim&&D(a,storm.aim)<65
     const chase=storm.charged&&spot
     const goal=strike&&danger?{x:0,y:3325}:chase?spot:m
     const moves=D(a,goal)>(strike?7:chase?25:47)?keys(a,goal):[]
     if(!storm.charged&&m.intent!=='fall'){
       if(D(a,m)<64)moves.push('KeyJ')
       if(D(a,m)<204)moves.push('KeyK')
     }
     hold(moves)
     if(strike&&danger&&m.remaining<.56&&a.readyToDash)tap('Space')
     if(chase&&!strike&&D(a,chase)>141&&a.readyToDash)tap('Space')
     if(a.hp<66&&a.flasks)tap('KeyQ')
     await delay(37)
   }
   hold([]);await delay(350)
   if(!state().notice?.includes('Storm scale')&&!state().notice?.includes('Squall'))throw Error('Lost to Nacre')
   report('storm complete')
 }
 try{
   for(const stage of stages){
     if(stage==='reef')await reef()
     if(stage==='keepsakes')await collect()
     if(stage==='bluff')await watch()
     if(stage==='tempest')await tempest()
   }
   return state()
 }finally{hold([]);report('end')}
}
