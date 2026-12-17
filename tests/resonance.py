"""See the crab's guard, tap on gold, then send a pair of wave crests."""
from link import *
h=connect(debug=True)
g=connect(debug=True)
pair(h,g)
h.evaluate("""()=>{
 const {s,view}=testing
 document.querySelector('#prologue').hidden=true
 window.stage=(id)=>{
   const crab=s.mobs.find(m=>m.kind==='crab')
   const hound=s.mobs.find(m=>m.kind==='hound')
   Object.assign(crab,{x:-430,y:-375,zone:1,homeX:-430,homeY:-375,face:Math.PI*.5,action:'claw',state:'wind',total:2.5,timer:2.5,hp:crab.max})
   Object.assign(hound,{x:-357,y:-358,zone:1,homeX:-357,homeY:-358,state:'rest',timer:5,total:5})
   s.mobs=[crab,hound]
   s.players.forEach((a,i)=>Object.assign(a,{x:i===id?-430:-354,y:i===id?-341:-282,zone:1,empower:0}))
   view.init=false
 }
 stage(1)
}""")
def wait(p,expr):
 p.wait_for_function('()=>{const {players:p,enemies:m}=window["brinewake:status"]();return '+expr+'}',timeout=4200)
def both(expr):
 for p in (h,g):wait(p,expr)
for i in (1,0):
 if i==0:
  h.evaluate('stage(0)')
 actor=(h,g)[i]
 both('m[0]?.shell')
 snap(actor,'guard'+str(i),740)
 wait(actor,'m[0]?.counter')
 actor.keyboard.press('j')
 snap(actor,'peal'+str(i),210)
 both('p.every(a=>a.bladeReady)&&m[1]?.intent==="stun"')
 for p in (h,g):p.keyboard.press('j')
 both('p.every(a=>!a.bladeReady)')
 snap(h,'twocrests'+str(i),75)
 if i:
  both('p.every(a=>!a.bladeReady)')
  # Reset pack from a new fixture before the other player counters.
  h.evaluate("""async()=>{
    const {create}=await import('./sim.js')
    testing.s.mobs=create().mobs
  }""")
print('WebRTC parries from both ends, staggers and both waves passed.')
browser.close();pw.stop()
assert not errors,errors
