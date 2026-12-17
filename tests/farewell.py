from browser import *
for size,(w,h,skip) in enumerate([(1280,720,False),(390,844,False),(1920,1080,False),(960,540,True),(2560,1080,True)]):
 p=connect(w,h,w<600,True)
 p.keyboard.press('Enter')
 p.wait_for_timeout(280)
 p.evaluate("""async n=>{
   const {view,s}=testing
   Object.assign(s.p,{west:true,east:true,tide:2})
   Object.assign(s.players[0],{x:0,y:-1461})
   const {player}=await import('./sim.js')
   for(let j=1;j<n;j++)s.players[j]=player(j,s.p,{x:j*29,y:-1461})
   if(n>1)Object.assign(s.p,{follows:true,pip:1})
   view.init=false
 }""",[2,1,4,1,1][size])
 p.keyboard.press('e')
 p.wait_for_function('testing.s.trial===1')
 p.evaluate("""()=>{
  const boss=testing.s.mobs.find(m=>m.kind==='warden')
  Object.assign(boss,{x:0,y:-1421,hp:1,freed:2,state:'stun',timer:2,total:2,phase:2})
 }""")
 p.keyboard.press('j')
 p.wait_for_function("testing.screen==='farewell'",timeout=3000)
 assert p.evaluate("window['brinewake:status']().mainStoryComplete")
 assert p.evaluate("JSON.parse(localStorage['brinewake:save']).won")
 if skip:
  p.wait_for_timeout(650)
  if size==3:p.locator('#skip').click()
  else:p.keyboard.press('Escape')
 else:
  p.evaluate('window.deathStart=performance.now()')
  for i,ms in enumerate([330,1110,1520,2260,3600,4750,5570]):
   p.wait_for_function('ms=>performance.now()-window.deathStart>=ms',arg=ms)
   snap(p,f'depart{size}-{i}',0)
 p.wait_for_function("testing.screen==='ending'",timeout=1800)
 assert p.get_by_text('Main story complete',exact=True).is_visible()
 assert not p.locator('#hud').is_visible()
 snap(p,'after'+str(size))
 p.keyboard.press('Enter')
 p.wait_for_function("window['brinewake:status']().players[0].interact==='Talk to Lio'",timeout=2800)
 assert p.locator('#hud').is_visible()
 p.close()
 print('Finale at',w,h,skip)
browser.close();pw.stop();assert not errors,errors
