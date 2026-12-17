"""Only nearby, available couch players take the stairs with the leader."""
from browser import *
p=connect(3440,1440,debug=True)
p.keyboard.press("Enter")
p.keyboard.press("Enter",delay=670)
p.wait_for_function("!!testing.s.players[1]")
p.evaluate("""async()=>{
 const {shaft,exitShaft}=await import('./world.js')
 const {s,view}=testing
 s.mobs=[];s.p.tide=2
 window.stage=(mode)=>{
  const [a,b]=s.players,up=mode==='up',f=up?exitShaft:shaft
  testing.opt.split=mode==='apart'
  Object.assign(a,{x:f.x,y:f.y+(up?-54:42)})
  Object.assign(b,mode==='away'?{x:-962,y:-519}:{x:f.x+41,y:a.y})
  view.init=false
 }
}""")
for mode in ['away','near','up','apart','pack','near']:
 p.evaluate('stage',mode)
 if mode=='pack':p.keyboard.press('o')
 p.wait_for_timeout(230)
 before=p.evaluate("testing.view.split")
 assert before==(mode in ('apart','pack')),(mode,before)
 p.keyboard.press('e')
 p.wait_for_timeout(320)
 a,b=p.evaluate("testing.s.players.slice(0,2).map(p=>[p.x,p.y,p.zone])")
 print(mode,a,b,flush=True)
 assert (a[1]<-3000)==(mode!='up')
 assert (b[1]<-3000)==(mode=='near')
 if mode=='up':assert b[2]==9
 if mode=='pack':
  assert p.evaluate("window['brinewake:status']().players[1].menu==='pack'")
  p.keyboard.press(',')
  p.wait_for_timeout(210)
p.evaluate("""async()=>{
 const {shaft,exitShaft,walkable}=await import('./world.js')
 const {s,controls}=testing,{player}=await import('./sim.js')
 controls.slots={second:1,7:2,8:3}
 for(let i=2;i<=3;i++)s.players[i]=player(i,s.p)
 window.traverse=(lead,up)=>{
  const stair=up?exitShaft:shaft
  s.players.forEach((b,i)=>Object.assign(b,{x:stair.x+[0,-25,25,50][(i-lead+4)%4],y:stair.y+(up?-54:40)}))
  testing.sendAction('use',lead)
 }
 window.valid=(up)=>s.players.every(b=>walkable(b.x,b.y,s.p.tide)&&(b.y<-3000)===!up)
}""")
for lead in range(4):
 for up in [False,True]:
  p.evaluate('args=>traverse(...args)',[lead,up])
  p.wait_for_timeout(145)
  assert p.evaluate('valid',up),(lead,up,p.evaluate("testing.s.players.map(p=>[p.x,p.y,p.zone])"))
print('Four keepers walked both ways with every leader')
browser.close();pw.stop();assert not errors,errors
