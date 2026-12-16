from browser import *
p=connect(debug=True)
p.keyboard.press('Enter');p.wait_for_timeout(320)
p.keyboard.press('Escape');p.keyboard.press('Escape')
p.evaluate("""()=>{
 const {s,view}=testing,a=s.players[0]
 const w=s.mobs.find(m=>m.kind==='wisp'),b=s.mobs.find(m=>m.kind==='crab')
 s.mobs=[w,b]
 for(const [i,m] of s.mobs.entries()){
   m.zone=3;m.x=m.homeX=430+67*(i?1:-1);m.y=m.homeY=-340
 }
 a.x=430;a.y=-300;a.mp=30;view.init=false
}""")
p.wait_for_function("testing.s.mobs.some(m=>m.tether)",timeout=2500)
snap(p,'shield',380)
p.keyboard.down('w')
p.keyboard.press('Space')
p.wait_for_function("testing.s.mobs.every(m=>m.state==='stun')",timeout=1200)
p.keyboard.up('w')
assert p.evaluate('testing.s.players[0].mp>53')
snap(p,'severed',100)
snap(p,'stunned',440)
print('Moved through a wisp thread in Chrome and stunned both enemies')
browser.close();pw.stop();assert not errors,errors
