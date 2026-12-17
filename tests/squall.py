from ocean import *
import json
for w,h in [(1280,720),(390,844),(844,390)]:
 p=connect(w,h,w<900,True)
 staged(p)
 p.evaluate("""()=>{
 const {s,view}=testing
 Object.assign(s.players[0],{x:0,y:3158,zone:20})
 testing.sendAction('use')
 Object.assign(s.players[0],{x:110,y:3254})
 view.init=false
 }""")
 shots=[('soar',2.4),('tracking',1),('strike',.38),('stun',2),('blade',.34),('spin',.46)]
 for state,remaining in shots:
  p.wait_for_function('''([intent,n])=>testing.s.mobs.some(m=>m.kind==='ray'&&m.state===intent&&m.timer<n)''',arg=[state,remaining],timeout=9000)
  snap(p,'storm'+str(w)+state,0)
  if state=='strike':
   p.keyboard.down('a')
   p.keyboard.press('Space')
   p.wait_for_timeout(290)
   p.keyboard.up('a')
 p.close()
print(errors)
browser.close();pw.stop();assert not errors,errors
