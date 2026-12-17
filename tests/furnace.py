"""Two keepers in different Chrome tabs share one stroke of the hammer."""
from link import *
h=connect(debug=True)
g=connect(844,390,debug=True)
pair(h,g)
def state(p=h):return p.evaluate('window["brinewake:status"]()')
def wait(p,check):
 p.wait_for_function('()=>{const s=window["brinewake:status"](),f=s.foundry;return '+check+'}',timeout=4600)
def both(check):
 for p in (h,g):wait(p,check)
h.evaluate("""()=>{
 const {s,view}=testing
 Object.assign(s.p,{west:true,east:true,tide:2})
 s.mobs=s.mobs.filter(m=>m.zone!==11)
 s.players.forEach((a,j)=>Object.assign(a,{x:-600+j*27,y:-1289,zone:11}))
 view.init=false
}""")
both("s.players.every(p=>p.interact==='Temper blades')")
g.keyboard.press('e')
both("f.mode==='tempering'")
h.evaluate('()=>testing.s.players.forEach((a,i)=>Object.assign(a,window["brinewake:status"]().foundry.grates[i]))')
wait(g,'f.gold')
for p in (g,h):p.keyboard.press('j')
both('f.grates[0].done&&f.grates[1].done&&!f.grates[2].done')
snap(h,'heatcrew',100)
h.evaluate('()=>Object.assign(testing.s.players[1],window["brinewake:status"]().foundry.grates[2])')
wait(g,'f.gold')
g.keyboard.press('j')
both('f.tempered&&s.players.every(p=>p.bladeReady)')
for p in (g,h):p.keyboard.press('j')
both('s.players.every(p=>!p.bladeReady)')
snap(g,'heatguest',500)
h.wait_for_timeout(1220)
assert h.evaluate("JSON.parse(localStorage['brinewake:save']).steel===7")
assert g.evaluate("localStorage.getItem('brinewake:save')===null")
browser.close();pw.stop()
assert not errors,errors
print('Two simultaneous strikes then a third from the guest. Shared reward, only host persists.')
