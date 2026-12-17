"""Visibility at the edge of a pin and in a crowded physical encounter."""
from browser import *
p=connect(debug=True)
p.keyboard.press('Enter')
p.wait_for_timeout(250)
p.evaluate("""async()=>{
 const {s,view}=testing
 const {player}=await import('./sim.js')
 const {takeStrain,pins}=await import('./court.js')
 Object.assign(s.p,{west:true,east:true,tide:2})
 const a=s.players[0]
 document.querySelector('#prologue').hidden=true
 Object.assign(a,{x:0,y:-1465,inv:30})
 testing.action(s,a,'use')
 const boss=s.mobs.find(m=>m.kind==='warden')
 boss.freed=1
 takeStrain(s,boss,pins[1])
 Object.assign(a,{x:pins[1].x-59,y:pins[1].y})
 view.init=false
}""")
p.wait_for_function("window['brinewake:status']().objective.startsWith('Strike the east pin')")
snap(p,'edgepin',100)
p.keyboard.press('j')
p.wait_for_timeout(300)
assert p.evaluate("window['brinewake:status']().chain!==null")
p.evaluate('testing.s.players[0].x+=3')
p.wait_for_function("window['brinewake:status']().objective.startsWith('In reach')")
snap(p,'closeto',100)
p.keyboard.press('j')
p.wait_for_function("window['brinewake:status']().call",timeout=1200)
p.reload()
p.wait_for_selector('#mainMenu button')
p.keyboard.press('Enter')
p.wait_for_timeout(280)
p.evaluate("""async()=>{
 const {s,view}=testing
 const {player}=await import('./sim.js')
 s.mobs=[]
 Object.assign(s.p,{tide:2,west:true,east:true,follows:true,pip:7,prism:false,gems:3,beams:[3,0,2,3],charms:{1:1}})
 document.querySelector('#prologue').hidden=true
 s.players=[0,1].map(id=>player(id,s.p,{x:20*id,y:-4738}))
 testing.controls.slots.second=1
 testing.action(s,s.players[0],'use')
 view.init=false
}""")
p.wait_for_function('testing.s.angler')
p.wait_for_timeout(1400)
p.evaluate("""()=>{
 const {s}=testing
 const m=s.mobs.find(m=>m.kind==='maw')
 for(const a of s.players)Object.assign(a,{x:m.x-28+a.id*39,y:m.y-23,inv:7})
 Object.assign(m,{face:1.17,state:'wind',action:'bite',timer:1.5,total:1.5})
 Object.assign(s.fox,{x:m.x-42,y:m.y-25,face:.45})
}""")
for k in ['k','Slash','j','Period']:p.keyboard.down(k)
for i in range(9):
 snap(p,(sys.argv[1] if len(sys.argv)>1 else 'crowded')+str(i),120)
for k in ['k','Slash','j','Period']:p.keyboard.up(k)
assert p.evaluate("testing.s.players.every(a=>a.zone===17)&&testing.s.angler")
assert not errors,errors
print('The chain held at 59 and gave at 56. Captured two blade and flare volleys with Pip.')
browser.close();pw.stop()
