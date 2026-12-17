"""Orient the stars, revisit a saved reading and check the tailwind at sea."""
from browser import *
p=connect(debug=True)
status=lambda:p.evaluate('window["brinewake:status"]()')
sky=lambda:status()['orrery']
key=p.keyboard.press
key('Enter')
p.wait_for_timeout(250)
p.evaluate("""()=>{
 const {s,view}=testing
 Object.assign(s.p,{won:true,lantern:true,east:true,west:true,tide:2,depth:1,works:7,visited:[0,21]})
 document.querySelector('#prologue').hidden=true
 document.querySelector('#notice').classList.remove('show')
}""")
def go(f=None):
 v=f or dict(x=-865,y=1103)
 p.evaluate("""v=>{
 const {s,view}=testing
 Object.assign(s.players[0],{x:v.x,y:v.y+28,zone:21})
 view.init=false
 }""",v)
 p.wait_for_timeout(140)
go()
snap(p,'needle',400)
def turn(i,shot=None):
 f=sky()['dials'][i]
 go(f)
 for j in range(3):
  d=sky()['dials'][i]
  if d['facing']==d['target']:break
  assert 'Turn' in status()['players'][0]['interact'],status()
  key('e')
  p.wait_for_function('([i,before])=>window["brinewake:status"]().orrery.dials[i].facing!==before',arg=[i,d['facing']],timeout=1100)
  if shot:snap(p,'needle'+str(shot)+str(j),120 if not j else 232)
go(sky()['hub'])
key('e')
snap(p,'clue')
turn(0,'sun')
p.reload()
p.wait_for_selector('#mainMenu button')
key('Enter')
p.wait_for_timeout(250)
assert sky()['turns']==2
go()
for w,h in [(1280,720),(844,390),(390,844),(2560,1080)]:
 p.set_viewport_size(dict(width=w,height=h))
 snap(p,'needle'+str(w),280)
p.set_viewport_size(dict(width=1280,height=720))
turn(1,'moon')
turn(2,'star')
assert sky()['complete'] and sky()['turns']==7
go()
snap(p,'fall',460)
snap(p,'fall2',1750)
assert status()['players'][0]['keepsake']=='Sun wheel'
go(sky()['hub'])
key('e')
p.wait_for_function('!window["brinewake:status"]().orrery.complete',timeout=1800)
go()
snap(p,'reading2')
print('Second reading',sky(),flush=True)
for i in [0,1,2]:turn(i)
assert sky()['complete'] and sky()['par']==sky()['turns']
assert status()['brass']==4
go(dict(x=-863,y=1248))
key('e')
p.wait_for_function('testing.s.players[0].boat',timeout=900)
p.keyboard.down('s')
p.keyboard.down('d')
snap(p,'starboat',1102)
print("Speed in tailwind",p.evaluate("testing.s.players[0].move"),flush=True)
snap(p,"starsfar",1100)
p.keyboard.up('s');p.keyboard.up('d')
assert 'tailwind' in p.locator('#quest').inner_text().lower()
browser.close();pw.stop()
print('Verified two solutions, saved gears, true reading bonus and fair wind')
assert not errors,errors
