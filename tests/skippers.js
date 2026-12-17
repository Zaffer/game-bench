// Natural movement with imperfect course updates and no world data.
({local=false,id=0,delay=80,lookAhead=.8,slow=false})=>{
 const read=window["brinewake:status"]
 const keyboard=(code,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,bubbles:true,cancelable:true}))
 const held=new Set()
 const second={KeyA:'ArrowLeft',KeyD:'ArrowRight',KeyW:'ArrowUp',KeyS:'ArrowDown',Space:'Comma',KeyJ:'Slash'}
 const changed=(k,on)=>keyboard(local&&id?second[k]:k,on)
 function hold(list){
   if(window.padDriver){window.padDriver.hold(list);return}
   for(const code of held)if(!list.includes(code)){changed(code,false);held.delete(code)}
   for(const code of list)if(!held.has(code)){changed(code,true);held.add(code)}
 }
 const key='skipper'+id
 const log=window[key]={n:0,checks:[],boost:0}
 let last,prior=null
 function decide(){
   const info=read(),c=info.cup,a=info.players?.find(p=>p.seat===id)
   if(!c||info.screen!=='field'||!a?.race?.next){
     hold([]);if(!c||a?.race?.place)clearInterval(timer)
     return
   }
   const {next,passed,cores}=a.race
   if(c.phase!=='run'||c.time<-.035)return
   log.n++
   if(last!==passed){
     last=passed;log.checks.push([passed,cores,Math.round(c.time*10)/10])
   }
   const dx=next.x-a.x,dy=next.y-a.y
   const dist=Math.hypot(dx,dy)
   const x=dx-(a.x-(prior||a).x)*lookAhead
   const y=dy-(a.y-(prior||a).y)*lookAhead
   const keys=[]
   if(Math.abs(x)>Math.abs(y)*.38)keys.push(x>0?'KeyD':'KeyA')
   if(Math.abs(y)>Math.abs(x)*.33)keys.push(y>0?'KeyS':'KeyW')
   hold(keys)
   if(!slow&&a.readyToDash&&dist>154){
     if(window.padDriver)window.padDriver.tap('Space')
     else{changed('Space',true);changed('Space',false)}
     log.boost++
   }
   prior=a
 }
 const timer=setInterval(decide,delay)
}
