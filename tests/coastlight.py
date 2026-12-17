"""Observe the light, beam clearance, newly exposed paths and dawn."""
from browser import *
p=connect(debug=True)
p.keyboard.press("Enter")
p.wait_for_timeout(270)
p.evaluate("""()=>{
 const {s,view}=testing
 document.querySelector('#prologue').hidden=true
 s.mobs=[]
 window.place=(x,y,tide=0,won=false,time=1)=>{
    Object.assign(s.p,{tide,won,west:tide>=1,east:tide>=2})
    Object.assign(s.players[0],{x,y,inv:15})
    view.init=false
    s.t=s.p.time=time
    document.querySelector('#notice').classList.remove('show')
 }
}""")
def shot(k,x,y,tide=0,won=False,t=1):
 p.evaluate('args=>place(...args)',[x,y,tide,won,t])
 snap(p,k,260)
shot('harbourstart',0,26)
shot('harbourbeam',-46,-170)
shot('harboursun',-46,-170,2,True)
shot('harbourpier',0,147,2,True)
shot('harbourmill',-169,8)
shot('millbehind',-239,-32)
shot('forgebehind',121,-110)
shot('millwater',-190,41,0,False,6)
shot('harboursmith',114,6)
for i in [0,1]:
 for k,(x,y,tide) in enumerate([(0,-441,1),(0,-1048,2),(-715,-939,2),(-289,-1314,2)]):
  p.evaluate('([x,y,v,a])=>{place(x,y,v,false,42);testing.s.ebb=42-a}',[x,y,tide,4.5 if i else .15])
  snap(p,'ebb'+str(k)+'-'+str(i),180)
shot('leaves',-373,-332)
p.keyboard.down('a')
p.keyboard.down('w')
p.wait_for_timeout(178)
p.keyboard.press('Space')
snap(p,'leafdash',66)
p.keyboard.up('a')
shot('ferryroad',0,-1022,2)
p.keyboard.press('Space')
snap(p,'dampdash',65)
p.keyboard.up('w')
p.close();browser.close();pw.stop()
assert not errors,errors
