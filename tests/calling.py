"""Stage the second break, then play through the call using keyboard input."""
from browser import *
p=connect(1280,720,False,True)
p.keyboard.press('Enter')
p.evaluate("""async()=>{
 const {s,view}=testing
 Object.assign(s.p,{tide:2,west:true,east:true,arms:2,coat:2,glass:2})
 Object.assign(s.players[0],{x:0,y:-1465,zone:6,hp:140,vials:5})
 view.init=false
}""")
p.keyboard.press('e')
p.wait_for_function("testing.s.trial")
p.evaluate("""async()=>{
 const {s}=testing
 const {takeStrain,pins}=await import('./court.js')
 const m=s.mobs.find(m=>m.kind==='warden')
 m.freed=1;m.phase=2;m.hp=580
 const pin=pins[1]
 takeStrain(s,m,pin)
 Object.assign(s.players[0],{x:pin.x+16,y:pin.y})
}""")
p.keyboard.down('j')
p.wait_for_function('testing.s.call',timeout=5000)
p.keyboard.up('j')
for i,(w,h) in enumerate([(1280,720),(960,540),(390,844),(844,390),(2560,1080),(1920,1080),(320,568)]):
 p.set_viewport_size(dict(width=w,height=h))
 p.evaluate("""async i=>{
   const {s}=testing
   const {lamp}=await import('./calling.js')
   Object.assign(s.call,{left:3.5,total:4.3,index:i%4})
   const pt=lamp(s.call)
   Object.assign(s.players[0],i%2?{x:pt.x+8,y:pt.y+12}:{x:57,y:-1366})
   document.querySelector('#notice').classList.remove('show')
 }""",i)
 snap(p,'lights'+str(w),1050 if i==0 else 510)
 p.evaluate('testing.s.call.left=1.28')
 snap(p,'lightbeat'+str(w),130)
p.set_viewport_size(dict(width=1280,height=720))
p.evaluate("""()=>{
 const {s}=testing
 Object.assign(s.call,{left:2.8,total:2.8,index:0})
 Object.assign(s.players[0],{x:0,y:-1374})
}""")
p.wait_for_function('window["brinewake:status"]().call.counter',timeout=4000)
p.keyboard.press('j')
p.wait_for_function('testing.s.call.index===1',timeout=1000)
p.keyboard.down('s')
p.wait_for_function('testing.s.players[0].y>-1323')
p.keyboard.up('s')
p.wait_for_timeout(180)
p.keyboard.press('k')
p.wait_for_function('testing.s.call.index===2',timeout=1000)
p.keyboard.down('d')
p.keyboard.down('w')
p.wait_for_function('testing.s.players[0].x>93')
p.keyboard.up('d')
p.keyboard.up('w')
snap(p,'answer2',125)
p.wait_for_function('testing.s.call.index===3',timeout=3000)
p.keyboard.down('a')
p.keyboard.down('s')
p.wait_for_function('testing.s.players[0].x<11')
p.keyboard.up('a');p.keyboard.up('s')
snap(p,'answer3',380)
p.wait_for_function("testing.screen==='farewell'",timeout=3700)
assert p.evaluate('window["brinewake:status"]().mainStoryComplete')
p.wait_for_function("testing.screen==='ending'",timeout=7500)
assert p.get_by_text('Main story complete',exact=True).is_visible()
print('One counter, one flare, two held notes and the farewell passed.')
browser.close();pw.stop();assert not errors,errors
