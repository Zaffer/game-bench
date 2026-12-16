from browser import *
import argparse,json
p=connect(debug=True)
p.keyboard.press('Enter')
p.keyboard.press('Enter',delay=680)
p.keyboard.press('Escape')
driver="""count=>{
 const {s,hud,view,controls,opt}=testing
 s.mobs=[];s.p.tide=2;s.p.west=s.p.east=true
 const ids=Array.from({length:count},(_,i)=>i)
 s.players.length=count
 controls.slots={second:1}
 if(count>2){
   for(let i=2;i<count;i++){
     s.players[i]={...s.players[1],id:i}
     controls.slots['pad'+i]=i
   }
 }
 const collision=(a,b)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom
 const stats={cases:0,obscured:0,arrow:0,split:0,tags:{},worst:null}
 const bounds=el=>el.getBoundingClientRect()
 const query=selector=>Array.from(document.querySelectorAll(selector))
 const tag=el=>el.id||el.className
 for(let angle=0;angle<16;angle++){
   const dir=angle*Math.PI/8
   view.layout(1);view.scale=1
   for(let r=0;r<=700;r+=40){
     for(const a of s.players){
       const f=a.id===1?1:a.id===0?-1:a.id===2?-.15:.15
       a.x=390+f*.5*r*Math.cos(dir)
       a.y=-390+f*.5*r*Math.sin(dir)
     }
     view.init=false
     view.frame(s,ids,1/60,opt)
     hud.update(s,view,0,'keyboard',controls.slots)
     stats.cases++
     if(view.split)stats.split++
     const guide=document.querySelector('#guide')
     const panels=query('.vital,.task,#objective,#boss,#area,#tools,#hints,#prompt,.otherPrompt,.location')
     if(!guide.hidden&&panels.some(el=>collision(bounds(guide),bounds(el))))stats.arrow++
     for(let [i,a] of s.players.entries()){
       const camera=view.split&&i?view.others[i-1]:view
       const rect=bounds(camera.canvas),sx=rect.width/camera.canvas.width,sy=rect.height/camera.canvas.height
       const x=rect.x+sx*(a.x-camera.left),y=rect.y+sy*(a.y*.56-camera.top)
       const player={left:x-sx*9,right:x+sx*9,top:y-sy*29,bottom:y}
       const obstacles=panels.filter(el=>collision(player,bounds(el)))
       if(obstacles.length){
         stats.obscured++
         for(let item of obstacles)stats.tags[tag(item)]=(stats.tags[tag(item)]||0)+1
         if(!stats.worst)stats.worst={i,x:x|0,y:y|0,angle,r,split:view.split,tags:obstacles.map(tag)}
       }
     }
   }
 }
 return stats
}"""
for w,h in [(928,522),(1280,720),(1920,1080),(844,390),(2560,1080),(390,844),(3840,2160),(3440,1440)]:
 p.set_viewport_size(dict(width=w,height=h))
 for count in [2,4]:
  m=p.evaluate(driver,count)
  print((w,h,count),m,flush=True)
  assert not m["obscured"] and not m["arrow"],m
browser.close();pw.stop()
assert not errors,errors
