"""The last local skipper inherits the full screen until someone opens a chart."""
from browser import *
p=connect(debug=True)
k=p.keyboard.press
k('Enter')
k('Enter',delay=675)
p.evaluate("""async()=>{
 const {s,action,view}=testing
 Object.assign(s.p,{tide:2,won:true,east:true,west:true,depth:1,lantern:true})
 action(s,s.players[0],'cup0')
 action(s,s.players[1],'cupJoin')
 action(s,s.players[0],'use')
 document.querySelector("#prologue").hidden=true
 document.querySelector('#notice').classList.remove('show')
 s.cup.t=84
 Object.assign(s.players[0],{x:28,y:742,lap:18})
 Object.assign(s.players[1],{x:-340,y:3085,lap:9})
 view.init=false
}""")
p.wait_for_function("testing.view.split")
snap(p,'cupwaiting',450)
p.wait_for_function("!testing.view.split&&testing.view.watching===1",timeout=3000)
snap(p,'cupfinalboat',200)
assert 'P2' in p.locator('#objective').inner_text()
k('m')
p.wait_for_function("testing.view.split&&document.querySelector('.personal')",timeout=1800)
k('Space')
p.wait_for_function("!testing.view.split",timeout=1500)
p.keyboard.down('ArrowDown')
p.wait_for_function("testing.s.players[1].lap===10",timeout=4900)
p.keyboard.up('ArrowDown')
p.evaluate("Object.assign(testing.s.players[1],{x:-56,y:779,vx:0,vy:0,lap:18})")
p.wait_for_function("testing.s.players[1].place===2",timeout=1900)
p.wait_for_function("testing.screen==='podium'",timeout=3600)
print('Merged spectator, personal map, south steering and parked finish passed.')
browser.close();pw.stop();assert not errors,errors
