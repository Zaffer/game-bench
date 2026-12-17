from browser import *
p=connect(debug=True)
p.keyboard.press('Enter')
p.wait_for_timeout(300)
def siren(props,w,h):
 p.set_viewport_size(dict(width=w,height=h))
 p.evaluate("""async fire=>{
  const {s,action,tick}=testing,a=s.players[0]
  const {braziers}=await import('./world.js')
  if(testing.screen)testing.resume()
  s.west=0;s.events=[];s.bolts=[];s.waves=[];s.surges=[];s.mobs=[]
  const p=s.p
  Object.assign(p,{watch:3,west:false,fires:braziers.map(f=>f.id),glass:1,arms:2,coat:1})
  Object.assign(a,{x:-861,y:-750,zone:2,hp:112,mp:100,down:0,cast:0,delay:0,face:1.27,roll:0,inv:0})
  action(s,a,'use')
  while(s.waveTime>0)tick(s,[],1/120)
  const m=s.mobs[0]
  Object.assign(a,fire?{x:-786,y:-700}:{x:-878,y:-644})
  m.hp=560
  tick(s,[{flare:true}],1/120)
  testing.view.init=false
  window.events=[]
  if(!window.listen){
   window.listen=true
   const dispatch=testing.view.dispatch.bind(testing.view)
   testing.view.dispatch=e=>{window.events.push(e.type);return dispatch(e)}
  }
 }""",props=='fire')
 p.wait_for_function("testing.s.mobs[0]?.state==='sing'",timeout=3600)
 if props=='fire':
  p.wait_for_timeout(760)
  snap(p,'sirenFire'+str(w),0)
  p.keyboard.press('k')
 else:
  snap(p,'sirenSong'+str(w),740)
  p.wait_for_function("()=>{const s=testing.s,w=s.waves.find(w=>w.voice),a=s.players[0];return w&&Math.hypot(w.x-a.x,w.y-a.y)-w.r<25}",timeout=3700)
  p.keyboard.down('w');p.keyboard.press('Space');p.keyboard.up('w')
 p.wait_for_function("events.includes('silence')",timeout=3000)
 snap(p,'hush'+props+str(w),60)
 assert p.evaluate("testing.s.mobs[0].state==='stun'")
 print(props,w,h,p.evaluate("events.slice(-12)"))
for args in [('dash',1280,720),('fire',1280,720),('dash',844,390),('fire',390,844)]:siren(*args)
browser.close();pw.stop()
assert not errors,errors
