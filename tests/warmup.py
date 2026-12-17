"""Measure cold startup and the first view of the returned ferry at 3x slowdown."""
from browser import *

def trial(w,h):
 p=connect(w,h,False,True)
 cdp=p.context.new_cdp_session(p)
 cdp.send('Emulation.setCPUThrottlingRate',{'rate':3})
 def marks(route):
  resp=route.fetch()
  source=resp.text().replace("   const g=this.g,c=this.canvas","   window.segment=performance.now(); window.flush=label=>{let t=performance.now();if(t-segment>1)window.slow.push([label,+(t-segment).toFixed(1)]);window.segment=t}; const g=this.g,c=this.canvas")
  for before,label in [('   const X=p=>','terrain'),('   const front=[]','stage'),('    const x=X(p),y=Z(p),k=p.kind','sprite'),('   if(below(a))drawCave','lastActor'),('   for(let j=0;j<34;j++){','lights')]:
   source=source.replace(before,"   window.flush('"+label+"');\n"+before)
  source=source.replace("   c.drawImage(image,a,b,w,h,0,0,sprite.width,size)","   {let start=performance.now(); c.drawImage(image,a,b,w,h,0,0,sprite.width,size); let delta=performance.now()-start;if(delta>1)window.slow.push(['sprite#'+id,+delta.toFixed(1)])}")
  source+="\nwindow.slow=[];"
  route.fulfill(response=resp,body=source)
 p.route('**/render.js',marks)
 p.reload()
 p.wait_for_selector('#mainMenu button')
 p.wait_for_timeout(950)
 results=p.evaluate("""async()=>{
   const awaitFrame=()=>new Promise(r=>requestAnimationFrame(r))
   const pause=ms=>new Promise(r=>setTimeout(r,ms))
   let metrics=[],label='New game'
   let view=testing.view
   const draw=view.frame.bind(view)
   view.frame=(...args)=>{
     let t=performance.now()
     window.slow.length=0
     draw(...args)
     metrics.push([label,Math.round((performance.now()-t)*10)/10,window.slow.slice()])
   }
   testing.begin()
   const {s}=testing,a=s.players[0]
   await pause(530)
   label='Court';Object.assign(s.p,{east:true,west:true,tide:2})
   Object.assign(a,{x:0,y:-1370})
   await pause(1840)
   label='Release';s.p.won=true
   testing.events([{type:'win',x:0,y:-1370,first:true}])
   await pause(730)
   testing.ending()
   await pause(290)
   label='Travel'
   testing.resume();testing.sendAction('home')
   await pause(530)
   label='Pier'
   Object.assign(a,{x:-114,y:219})
   await pause(630)
   return metrics
 }""")
 p.close()
 return [max([m for m in results if m[0]==name],key=lambda m:m[1]) for name in ['New game','Release','Travel','Pier']]
for i in range(3):print(i,trial(1920,1080),flush=True)
browser.close();pw.stop();assert not errors,errors
