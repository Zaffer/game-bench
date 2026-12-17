// Cooperating test player. Uses public observations and actual keyboard mappings.
async ({local=false,seat=1,delay=50})=>{
 const {D,walkable}=await import('./world.js')
 const watch=window['brinewake:status']
 const key=(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true,cancelable:true}))
 const tap=code=>{key(code,true);key(code,false)}
 const k=local?['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Slash','Period','Comma','ShiftRight','Enter']:['KeyA','KeyD','KeyW','KeyS','KeyJ','KeyK','Space','KeyQ','KeyE']
 let held=[],trail=[],goal=null,last=null,hitch=0,lastRoute=-1
 const counters=window.support={ticks:0,near:0,attacking:0,down:0,boss:0,revive:0,errors:0,waiting:0}
 function hold(list){
   for(const code of held)if(!list.includes(code))key(code,false)
   for(const code of list)if(!held.includes(code))key(code,true)
   held=list
 }
 function route(a,b,tide){
   const q=[],seen=new Set(),step=14
   function visit(x,y,cost,prev){
     const key=y*6000+x
     if(seen.has(key)||!walkable(x,y,tide,6))return
     seen.add(key)
     const dist=D({x,y},b)
     q.push({x,y,prev,cost,dist,total:dist*1.23+cost})
   }
   for(let dx of [-1,0,1])for(let dy of [-1,0,1])visit((Math.round(a.x/step)+dx)*step,(Math.round(a.y/step)+dy)*step,0,null)
   while(q.length&&seen.size<4500){
     let best=0
     for(let i=1;i<q.length;i++)if(q[i].total<q[best].total)best=i
     const u=q[best];q[best]=q.at(-1);q.pop()
     if(u.dist<22){
       const path=[]
       for(let v=u;v;v=v.prev)path.unshift({x:v.x,y:v.y})
       return path
     }
     for(let i of [-1,0,1])for(let j of [-1,0,1])if(i||j)visit(u.x+i*step,u.y+j*step,u.cost+step*Math.hypot(i,j),u)
   }
   return []
 }
 function decide(){
   const state=watch()
   if(state.screen!=='field'){
     hold([]);counters.waiting++
     if(!local&&['signal','ending','prism'].includes(state.screen))tap('Escape')
     return
   }
   const a=state.players.find(p=>p.seat===seat),lead=state.players[0]
   if(!a||!lead)return
   if(local&&a.menu){hold([]);tap('Comma');return}
   if(a.down){hold([]);counters.down++;return}
   counters.ticks++
   let gap=D(a,lead)
   if(gap<150)counters.near++
   const enemy=state.enemies.sort((b,c)=>D(a,b)-D(a,c))[0]
   const danger=enemy&&D(a,enemy)<174
   if((!local||state.splitScreen)&&!danger&&Math.hypot(lead.x,lead.y)<148&&gap>480){
     hold([]);tap(local?'KeyP':'KeyM');tap('ArrowDown');tap('Enter')
     trail=[];return
   }
   if(lead.y<-3000&&a.y>-2700){
     if(a.interact==='Descend into the sea cave'){tap(k[8]);hold([]);return}
     goal={x:-1170,y:-297}
   }else if(a.interact?.startsWith('Revive ')){
     tap(k[8]);counters.revive++;goal=lead
   }else if(state.call&&D(a,state.call)<345)goal=state.call
   else if(lead.down||gap>130)goal=lead
   else if(state.chain&&D(a,state.chain)<340)goal=state.chain
   else if(danger)goal=enemy
   else goal=lead
   const distance=D(a,goal),keys=[]
   if(distance>(goal===lead?32:25)){
     if(!trail.length||state.clock-lastRoute>.53||D(trail.at(-1),goal)>55){
       trail=distance>60?route(a,goal,Number(state.east)+Number(state.west)):[]
       lastRoute=state.clock
     }
     while(trail.length>1&&D(a,trail[0])<13)trail.shift()
     const dest=trail.length>1?trail[0]:goal
     let dx=dest.x-a.x,dy=dest.y-a.y
     if(Math.abs(dx)>Math.abs(dy)*.47)keys.push(k[dx>0?1:0])
     if(Math.abs(dy)>Math.abs(dx)*.42)keys.push(k[dy>0?3:2])
     if(last&&D(last,a)<2)hitch++
     else hitch=0
     if(hitch>8&&a.readyToDash){tap(k[6]);hitch=0;trail=[]}
   }
   if(enemy?.kind==='maw'&&D(a,enemy)<55&&enemy.intent!=='stun'){
     const dir=Math.atan2(enemy.y-a.y,enemy.x-a.x)+Math.PI*.45*(seat%2?1:-1)
     keys.length=0
     if(Math.abs(Math.cos(dir))>.38)keys.push(k[Math.cos(dir)>0?1:0])
     if(Math.abs(Math.sin(dir))>.39)keys.push(k[Math.sin(dir)>0?3:2])
   }
   if(danger||state.chain&&D(a,state.chain)<45){
     if(danger&&D(a,enemy)<58||state.chain&&D(a,state.chain)<48)keys.push(k[4])
     if(danger&&a.lantern>=32)keys.push(k[5])
     if(keys.includes(k[4])||keys.includes(k[5]))counters.attacking++
     if(enemy?.kind==='warden')counters.boss++
     if(enemy?.intent==='wind'&&enemy.remaining<.2&&D(a,enemy)<76&&a.readyToDash)tap(k[6])
   }
   if(a.hp<58&&a.flasks)tap(k[7])
   last=a
   hold(keys)
 }
 const timer=setInterval(()=>{
   try{decide()}catch(e){counters.errors++;clearInterval(timer);throw e}
 },delay)
 window.endSupport=()=>{clearInterval(timer);hold([]);return counters}
}
