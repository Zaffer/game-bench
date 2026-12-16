from browser import *
import json
# Reuse the field loop with an active camera path and actual keyboard input.
def profile(w,h,viewport,secs=15):
 p=connect(w,h,w<900,True)
 p.keyboard.press('Enter')
 p.wait_for_timeout(300)
 p.evaluate("""()=>{
 let total=[],draws=[],sims=[],long=[],decay=[],previous
 const view=testing.view,draw=view.frame.bind(view)
 view.frame=(...args)=>{
  let before=performance.now()
  draw(...args);draws.push(performance.now()-before)
 }
 let cur=testing.s.t
 function f(now){
   if(previous){
    total.push(now-previous)
    sims.push(1000*(testing.s.t-cur))
   }
   previous=now
   cur=testing.s.t
   requestAnimationFrame(f)
 }
 new PerformanceObserver(list=>long.push(...list.getEntries().map(e=>e.duration))).observe({entryTypes:['longtask']})
 requestAnimationFrame(f)
 window.perf=()=>{
  const stats=a=>{
    a.sort((a,b)=>a-b)
    return [a.length,...[0.5,.95,.99,1].map(q=>Math.round((a[Math.floor((a.length-1)*q)]||0)*100)/100)]
  }
  const duration=total.reduce((s,v)=>s+v,0)
  return {frame:stats(total),draw:stats(draws),long:stats(long),fps:Math.round(total.length*1000/duration),speed:+(sims.reduce((s,v)=>s+v,0)/duration).toFixed(3)}
 }
}""")
 if viewport=='couch':p.keyboard.press('Enter',delay=700)
 if viewport!='idle':
  for k in ['w','a','j','k']:p.keyboard.down(k)
  if viewport=='couch':
   for k in ['ArrowUp','ArrowLeft','Slash','Period']:p.keyboard.down(k)
 p.wait_for_timeout(secs*1000)
 res=p.evaluate("perf()")
 print(w,h,viewport,res,flush=True)
 p.close()
 return res
if __name__=='__main__':
 for w,h,k in [(1280,720,'travel'),(390,844,'travel'),(2560,1080,'couch'),(1280,720,'idle')]:
  profile(w,h,k)
 print('Errors',errors)
 browser.close()
