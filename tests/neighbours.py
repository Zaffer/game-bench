"""Two Chrome contexts in a shared world, tending different beds."""
from link import *
h=connect(debug=True)
g=connect(844,390,debug=True)
pair(h,g)
def status(p=h):return p.evaluate('window["brinewake:status"]()')
def move(p,f,word):
 id=int(p==g)
 h.evaluate("""([id,f])=>{
   const a=testing.s.players[id]
   Object.assign(a,{x:f.x,y:f.y+24,zone:f.x>0?22:21,dash:0,roll:0})
 }""",[id,f])
 p.wait_for_function('([id,word])=>window["brinewake:status"]().players[id].interact?.includes(word)',arg=[id,word],timeout=2300)
def both(js):
 for p in (h,g):p.wait_for_function('()=>{const s=window["brinewake:status"]();return '+js+'}',timeout=3700)
h.evaluate("""()=>{const {s,view}=testing
 Object.assign(s.p,{depth:1,east:true,west:true,tide:2,won:true,lantern:true,visited:[0,22,21]})
 Object.assign(s.players[0],{x:974,y:2660,zone:22})
 Object.assign(s.players[1],{x:1033,y:2660,zone:22})
 view.init=false
}""")
both('s.mainStoryComplete&&s.players[1].area==="Pearl Cay"')
farm=status()['garden']
b=farm['beds']
move(h,b[1],'Sow')
move(g,farm['pump'],'Start')
h.keyboard.press('e')
g.keyboard.press('e')
both("s.garden.running&&s.garden.beds[1].stage==='seed'")
move(h,b[0],'Sow')
move(g,b[2],'Sow')
for p in [h,g]:p.keyboard.press('e')
both("s.garden.beds.every(b=>b.stage!=='empty')")
h.keyboard.press('Space')
g.keyboard.press('k')
both("s.garden.beds[0].stage==='ripe'&&s.garden.beds[2].stage==='ripe'")
h.wait_for_timeout(450)
snap(g,'gardenfriend')
for p,f in [(h,b[0]),(g,b[2]),(g,b[1])]:
 if f==b[1]:h.wait_for_function("window['brinewake:status']().garden.beds[1].stage==='ripe'",timeout=8000)
 move(p,f,'Harvest')
 p.keyboard.press('e')
 both("s.garden.beds["+str(b.index(f))+"].stage==='cut'")
move(g,farm['shell'],'Lift')
g.keyboard.press('e')
both("s.garden.brews.every(n=>n===2)&&s.players.every(p=>p.keepsake==='Tide pearl')")
assert g.evaluate("localStorage.getItem('brinewake:save')===null")
assert h.evaluate("JSON.parse(localStorage['brinewake:save']).relics===1")
snap(h,'gardencaptain')
print('Both seafarers contributed and both received tea. Only the host saved the pearl.')
gears=status()['orrery']['dials']
turns=0
for i,p in enumerate([g,h,g]):
 move(p,gears[i],'Turn')
 for _ in range([2,3,2][i]):
  p.keyboard.press('e')
  turns+=1
  both('s.orrery.turns==='+str(turns))
both('s.orrery.complete&&s.orrery.tailwind>115')
snap(g,'starguest')
snap(h,'starhost')
assert g.evaluate("localStorage.getItem('brinewake:save')===null")
assert h.evaluate("JSON.parse(localStorage['brinewake:save']).relics===3")
print('Seven linked turns accepted from two Chrome contexts over WebRTC. Both have fair wind.')
browser.close();pw.stop()
assert not errors,errors
