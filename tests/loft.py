from browser import *
p=connect(debug=True)
p.keyboard.press('Enter')
p.evaluate("""()=>{
 const {s}=testing
 Object.assign(s.p,{won:true,tide:2,east:true,west:true,scrap:45,depth:1,lantern:true,pip:7,follows:true,relics:31,cups:1,cards:{keys:0,gilt:0,extra:65,wins:[3,2,1],decks:{}}})
 testing.save()
}""")
key=p.keyboard.press
def status():return p.evaluate("window['brinewake:status']()")
def choose(t):
 p.locator('#modal nav').get_by_text(t).click()
key('i');choose('Sail loft')
for i in range(8):
 p.locator('#modal nav button').nth(i).click()
 title=p.locator('#modal h2').inner_text()
 snap(p,'cloth'+str(i))
 key('Enter')
 assert status()['screen']=='loft' and status()['players'][0]['outfit']==title
assert status()['brass']==0
for w,h in [(1280,720),(844,390),(360,640),(3840,2160)]:
 p.set_viewport_size(dict(width=w,height=h))
 snap(p,'loom'+str(w))
 key('Enter')
 snap(p,'bolt'+str(w))
 key('Escape')
p.set_viewport_size(dict(width=1280,height=720))
key('Escape');key('Escape')
p.reload()
p.wait_for_selector('#mainMenu button')
key('Enter')
assert status()['players'][0]['outfit']=='Three Tides'
p.evaluate('testing.opt.split=true')
key('Enter',delay=720)
key('i');key('o')
for i in range(2):
 root=p.locator(f'[data-player="{i}"]')
 root.get_by_text('Sail loft').click()
 root.locator('nav button').nth(i+1).click()
snap(p,'clothcrew')
key('e');key('Enter')
assert [b['outfit'] for b in status()['players']]==['Moonpool','Briar rose']
key('Space');key('Comma');key('Space');key('Comma')
p.evaluate("""()=>{
 const {s,sendAction}=testing
 for(const a of s.players){
  Object.assign(a,{x:-125,y:219})
  sendAction('use',a.id)
 }
}""")
assert all(a['sailing'] for a in status()['players'])
p.keyboard.down('s')
p.keyboard.down('ArrowDown')
p.wait_for_timeout(2080)
p.keyboard.up('s')
p.keyboard.up('ArrowDown')
snap(p,'dyed')
p.evaluate("testing.opt.split=false")
snap(p,'cutters')
print('All outfits, reload, couch selection and sailing passed')
browser.close();pw.stop();assert not errors,errors
