"""Inspect garden states in a running game, including an interrupted harvest."""
from browser import *
p=connect(debug=True)
status=lambda:p.evaluate('window["brinewake:status"]()')
key=p.keyboard.press
key('Enter')
p.wait_for_timeout(310)
p.evaluate("""()=>{
 const {s,view}=testing
 Object.assign(s.p,{won:true,lantern:true,east:true,west:true,tide:2,depth:1,works:7,visited:[0,22]})
 document.querySelector('#prologue').hidden=true
 document.querySelector('#notice').classList.remove('show')
}""")
def go(f=None):
 v=f or dict(x=974,y=2640)
 p.evaluate("""v=>{
 const {s,view}=testing
 Object.assign(s.players[0],{x:v.x,y:v.y+24,zone:22})
 view.init=false
 }""",v)
 p.wait_for_timeout(105)
go()
g=status()['garden']
snap(p,'cayland',480)
for j,f in enumerate(g['beds']):
 go(f)
 assert 'Sow' in status()['players'][0]['interact'],(j,errors[:4],status()['players'][0])
 key('e')
 p.wait_for_function('j=>window["brinewake:status"]().garden.beds[j].stage==="seed"',arg=j,timeout=900)
 if j==0:snap(p,'caysow',135)
go(g['pump'])
key('e')
snap(p,'caypump',410)
go()
p.wait_for_timeout(580)
g=status()['garden']
assert g['running']
p.evaluate('testing.save()')
p.reload()
p.wait_for_selector('#mainMenu button')
key('Enter')
p.wait_for_timeout(200)
p.evaluate("document.querySelector('#prologue').hidden=true")
key('m')
p.locator('#modal').get_by_text('Hail a boat').click()
p.locator('#modal').get_by_text('Pearl Cay').click()
p.wait_for_function("window['brinewake:status']().players[0].area==='Pearl Cay'",timeout=1500)
assert status()['garden']['beds'][0]['water']>=g['beds'][0]['water']
go()
snap(p,'caygrow',225)
p.wait_for_function("window['brinewake:status']().garden.beds[1].stage==='ripe'",timeout=5800)
go(g['beds'][0]);key('Space');p.wait_for_timeout(400)
go(g['beds'][2]);key('k');p.wait_for_timeout(625)
go()
p.evaluate("document.querySelector('#notice').classList.remove('show')")
for w,h in [(1280,720),(844,390),(390,844),(2560,1080)]:
 p.set_viewport_size(dict(width=w,height=h))
 snap(p,'caybloom'+str(w),280)
assert all(b['stage']=='ripe' for b in status()['garden']['beds'])
p.set_viewport_size(dict(width=1280,height=720))
for j,f in enumerate(g['beds']):
 go(f);key('e')
 snap(p,'caypick'+str(j),250)
go(g['shell'])
key('e')
snap(p,'cayreward',500)
assert status()['players'][0]['keepsake']=='Tide pearl'
assert status()['garden']['brews']==[2]*4
key('i')
snap(p,'caypack')
assert 'Tide tea' in p.locator('#modal').inner_text()
print('Brewed from a saved half-watered bed',g['beds'])
browser.close();pw.stop();assert not errors,errors
