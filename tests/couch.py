from browser import *
p=connect(debug=True)
p.keyboard.press('Enter')
p.wait_for_timeout(200)
def status():
 return p.evaluate("window['brinewake:status']()")
p.keyboard.press('Enter')
p.wait_for_timeout(200)
assert len(status()['players'])==1
p.keyboard.press('Enter',delay=680)
assert len(status()['players'])==2
assert 'Arrows' in p.locator('#hints').inner_text()
p.keyboard.down('d');p.keyboard.press('ArrowRight');p.wait_for_timeout(400);p.keyboard.up('d')
assert status()['players'][0]['x']>30,'P2 released P1 movement'
p.keyboard.press('o')
assert 'Briar’s pack' in p.locator('.personal h2').inner_text()
p.keyboard.press('Enter')
p.keyboard.press('Comma')
assert [a['charm'] for a in status()['players']]==['Ember','Rime']
p.keyboard.press('p')
assert 'Briar' in p.locator('.personal nav').inner_text()
p.keyboard.press('Comma')
p.wait_for_function('!testing.view.split')
p.keyboard.down('ArrowUp');p.keyboard.down('ArrowRight')
p.keyboard.down('w');p.keyboard.down('a')
p.wait_for_function('testing.view.split',timeout=10000)
for key in ['w','a','ArrowUp','ArrowRight']:p.keyboard.up(key)
snap(p,'separate',650)
a,b=status()['players']
assert a["x"]<-150 and b["x"]>180
def panelcount(n):
 assert p.locator('canvas.bordered:visible').count()==n
 assert p.evaluate('''()=>[testing.view,...testing.view.others].every((v,i)=>v.canvas.hidden||
 Math.hypot(v.cx-testing.s.players[i].x,v.cy+8-.56*testing.s.players[i].y)<35)''')
panelcount(2)
p.set_viewport_size(dict(width=760,height=1100))
snap(p,'vertical')
panelcount(2)
p.set_viewport_size(dict(width=1280,height=720))
p.evaluate("""()=>{testing.controls.api.join('pad2');testing.controls.api.join('pad3')
 testing.controls.poll=()=>{}
 Object.assign(testing.s.players[2],{x:0,y:237})
 Object.assign(testing.s.players[3],{x:117,y:0})
}""")
snap(p,'fourcrew')
panelcount(4)
p.evaluate("testing.s.players.forEach((a,i)=>Object.assign(a,{x:i*33,y:30}))")
p.wait_for_function('!testing.view.split')
snap(p,'closecrew')
assert p.locator('canvas:visible').count()==1
p.keyboard.press('Escape');p.locator('#modal button').last.click()
assert p.locator('canvas:visible').count()==0
print('Couch join, auto split in landscape and portrait, 4 views, reunite and hide passed')
browser.close();pw.stop();assert not errors,errors
