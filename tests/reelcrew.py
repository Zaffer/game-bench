"""Both sides of a WebRTC crew can stop the loose chain for each other."""
from link import *
h=connect(debug=True)
g=connect(844,390,debug=True)
pair(h,g)
h.evaluate("""async()=>{
 const {s,view}=testing
 const {castLoose}=await import('./reel.js')
 Object.assign(s.p,{west:true,east:true,tide:2,won:true,depth:1})
 s.mobs=[]
 s.players.forEach((a,j)=>Object.assign(a,{x:0,y:-1464,zone:6,inv:60}))
 testing.action(s,s.players[0],'use')
 const b=s.mobs.find(m=>m.kind==='warden')
 Object.assign(b,{x:115,y:-1327,freed:1,hp:b.max*.65,timer:80,total:80,state:'stun'})
 window.start=(index)=>{
   s.players.forEach((a,i)=>Object.assign(a,{x:i===index?63:-105,y:-1414,empower:0}))
   castLoose(s,b)
 }
 view.init=false
}""")
def wait(p,check):
 p.wait_for_function('()=>{const s=window["brinewake:status"](),r=s.reel;return '+check+'}',timeout=4200)
for i in (1,0,1):
 actor=(h,g)[i]
 h.evaluate('i=>start(i)',i)
 for p in (h,g):wait(p,"r&&r.ready>0")
 wait(actor,"r&&r.counter")
 actor.keyboard.press('j')
 for p in (h,g):wait(p,'!r&&s.players[%d].bladeReady'%i)
 snap(actor,'reelcrew'+str(i),60)
print("Two guest counters and a host counter. Both tabs agreed on every cut.")
browser.close();pw.stop()
assert not errors,errors
