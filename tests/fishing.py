from browser import *
p=connect(debug=True)
p.keyboard.press('Enter')
p.wait_for_timeout(500)
p.evaluate('''async()=>{
 const {features}=await import('./world.js')
 window.pier=id=>{
  const {s,view}=testing
  s.mobs=[];view.init=false
  Object.assign(s.players[0],{x:features[id].x,y:features[id].y})
 }
}''')
for i in [2,18,19,20]:
 p.evaluate('pier('+str(i)+')')
 p.wait_for_timeout(250)
 p.keyboard.press('e')
 p.wait_for_timeout(140)
 p.keyboard.press('e')
 p.wait_for_function('!testing.s.players[0].fish',timeout=1000)
 p.wait_for_timeout(320)
 p.keyboard.press('e')
 snap(p,'pier'+str(i),900)
 p.wait_for_function('window["brinewake:status"]().players[0].fishBite',timeout=5500)
 p.keyboard.press('e')
 snap(p,'catch'+str(i),420)
 print(i,p.evaluate('testing.s.p.records'))
assert p.evaluate('testing.s.players[0].hp===120&&testing.s.p.fish===4')
p.evaluate('testing.save()')
p.reload()
p.wait_for_selector('#mainMenu button')
p.keyboard.press('Enter')
assert p.evaluate('testing.s.players[0].hp===120&&testing.s.p.fish===4')
p.keyboard.press('i')
p.get_by_text('Fishing log').click()
for w,h in [(1280,720),(360,640),(844,390)]:
 p.set_viewport_size(dict(width=w,height=h))
 snap(p,'book'+str(w))
print(errors)
browser.close()
assert not errors
