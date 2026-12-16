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
print(errors)
browser.close()
