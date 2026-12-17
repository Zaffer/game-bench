from browser import *
p=connect(debug=True)
p.keyboard.press('Enter')
p.wait_for_timeout(650)
p.evaluate("""async()=>{
const {s}=testing, {player}=await import('./sim.js')
window.setParty=(pos,gear=0)=>{
 s.p.arms=s.p.glass=s.p.coat=gear
 s.players=pos.map(([x,y,face],i)=>({...player(i,s.p,{x,y}),face}))
 testing.controls.slots=pos.length>1?{second:1}:{}
 testing.view.init=false
 document.querySelector('#prologue').hidden=true;document.querySelector('#notice').classList.remove('show')
}
}""")
def capture(name):
 p.screenshot(path=SCREEN/(name+'.jpg'),type='jpeg',quality=96)
def close_announce():
 p.evaluate("document.querySelector('#prologue').hidden=true;document.querySelector('#notice').classList.remove('show')")
p.evaluate("setParty([[0,26,1.55]])")
p.wait_for_timeout(250)
capture('village')
p.evaluate("setParty([[-95,-74,2.7],[30,-68,1.6]],1)")
p.wait_for_timeout(500)
capture('keepers')
p.evaluate("setParty([[-66,-48,.71]],0)")
p.wait_for_timeout(250)
capture('port')
p.evaluate("setParty([[-169,-151,-1.6],[-215,-181,-1.28]])")
p.wait_for_function("testing.s.dory?.age>1.38")
close_announce()
capture('fog')
p.keyboard.press('k')
for i in range(5):
 p.wait_for_timeout(112)
 close_announce()
 capture('reply'+str(i))
p.wait_for_timeout(1450)
p.evaluate("setParty([[-361,-344,3],[-385,-300,-2]],1)")
for i in range(6):
 p.wait_for_timeout(206)
 if i==2:p.keyboard.down('j');p.keyboard.down('Period')
 capture('ember'+str(i))
p.keyboard.up('j');p.keyboard.up('Period')
p.evaluate("setParty([[815,-685,-1.56],[890,-640,3.1]],1)")
for i in range(6):
 p.wait_for_timeout(214)
 if i==2:p.keyboard.down('j');p.keyboard.down('Slash')
 capture('chime'+str(i))
p.keyboard.up('j');p.keyboard.up('Slash')
p.evaluate("""()=>{
 const {s}=testing
 s.p.tide=2;s.p.west=s.p.east=true
 setParty([[-15,-1462,1.12],[66,-1427,2.57]],2)
 testing.sendAction('use')
}""")
for i in range(12):
 p.wait_for_timeout(268)
 if i==2:p.keyboard.down('j');p.keyboard.down('Period')
 close_announce()
 capture('boss'+str(i))
p.keyboard.up('j');p.keyboard.up('Period')
p.evaluate("""async()=>{
 const {s,view,opt}=testing
 const {takeStrain,pins}=await import('./court.js')
 const m=s.mobs.find(m=>m.kind==='warden')
 m.freed=0;m.hp=Math.round(m.max*.66)
 takeStrain(s,m,pins[0])
 Object.assign(s.players[0],{x:-80,y:-1354,face:3.0})
 Object.assign(s.players[1],{x:44,y:-1344,face:0.2})
 view.init=false;opt.zoom=1.2;opt.guide=false
}""")
for i in range(11):
 if i==5:p.keyboard.press('k');p.keyboard.press('Slash')
 if i==8:p.keyboard.down('j');p.keyboard.down('Period')
 p.wait_for_timeout(162)
 close_announce()
 capture('chain'+str(i))
p.close()
p=connect(debug=True)
p.keyboard.press('Enter')
p.wait_for_timeout(450)
p.evaluate("""async()=>{
 const {s,view,opt}=testing
 const {player}=await import('./sim.js')
 Object.assign(s.p,{tide:2,west:true,east:true,depth:1,won:true,lantern:true,pip:7,follows:true,arms:2,glass:2,coat:2})
 s.players[1]=player(1,s.p)
 testing.controls.slots={second:1}
 Object.assign(s.players[0],{x:0,y:3158,zone:20})
 Object.assign(s.players[1],{x:16,y:3158,zone:20})
 testing.sendAction('use')
 testing.opt.guide=false;testing.opt.zoom=1.2;Object.assign(s.players[0],{x:114,y:3256})
 Object.assign(s.players[1],{x:-112,y:3295})
 view.init=false
}""")
for i in range(20):
 p.wait_for_timeout(257)
 close_announce()
 if i==14:
  p.keyboard.down('a');p.keyboard.press('Space')
 if i==15:p.keyboard.up('a')
 if i in [8,10,16,18]:
  p.keyboard.press('k')
  p.keyboard.press('Slash')
 capture('squall'+str(i))
print(errors)
assert not errors,errors
browser.close()
