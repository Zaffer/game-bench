"""Counter a physical link with a single press after reading the floor."""
from browser import *
p=connect(debug=True)
p.keyboard.press("Enter")
p.wait_for_timeout(260)
p.evaluate("""async()=>{
 const {s,view}=testing
 const {castLoose}=await import('./reel.js')
 Object.assign(s.p,{east:true,west:true,tide:2,won:true,depth:1})
 const a=s.players[0]
 document.querySelector('#prologue').hidden=true
 Object.assign(a,{x:0,y:-1464,inv:12})
 testing.action(s,a,'use')
 const b=s.mobs.find(m=>m.kind==='warden')
 Object.assign(b,{x:115,y:-1327,freed:1,hp:b.max*.65,timer:24,total:24,state:'stun'})
 s.mobs=[b]
 window.place=(d=1,x=63,y=-1414)=>{
   Object.assign(a,{x,y})
   s.p.depth=d
   castLoose(s,b);view.init=false
 }
 place()
}""")
snap(p,'reelphone0',540)
snap(p,'reel0',710)
p.wait_for_function("window['brinewake:status']()?.reel?.counter",timeout=4000)
snap(p,'reel1',0)
p.wait_for_function("!window['brinewake:status']()?.reel?.counter")
p.wait_for_function("window['brinewake:status']()?.reel?.counter",timeout=4000)
p.keyboard.press('j')
snap(p,'reel2',150)
assert p.evaluate("!testing.s.reel&&!!testing.s.players[0].empower"),errors
p.set_viewport_size({'width':390,'height':844})
p.evaluate('place(2,-151,-1414)')
snap(p,'reelphone',1650)
p.set_viewport_size({'width':844,'height':390})
snap(p,'reelsmall',360)
print('One fresh press stopped the chain and empowered a crescent.')
p.close();browser.close();pw.stop()
assert not errors,errors
