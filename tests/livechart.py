"""The live map follows allies, new salvage and map switching without losing focus."""
from browser import *
p=connect(debug=True)
key=p.keyboard.press
key('Enter')
key('Enter',delay=680)
p.evaluate("""()=>{
 const {s,opt}=testing
 s.mobs=[]
 Object.assign(s.p,{tide:2,west:true,east:true,won:true,depth:1,lantern:true,visited:[0,1,2,3,4],works:7})
 Object.assign(s.players[1],{x:-386,y:-360,zone:1})
 opt.split=true
}""")
p.wait_for_function("testing.view.split")
key('m')
local=p.locator('.personal')
p.wait_for_selector('.personal .chart')
pins=local.locator('.pins g')
assert pins.count()==2
before=pins.first.get_attribute('transform')
p.keyboard.down('ArrowUp');p.wait_for_timeout(180);p.keyboard.up('ArrowUp')
p.wait_for_timeout(135)
assert pins.first.get_attribute('transform')!=before
count=local.locator('.symbol').count()
key('Enter')
p.wait_for_timeout(235)
print('collected',p.evaluate('testing.s.p.open'))
assert local.locator('.symbol').count()==count-1
assert local.locator('.sel').first.inner_text().startswith('Return')
snap(p,'livechart')
key('m')
p.evaluate('testing.opt.split=false;Object.assign(testing.s.players[1],{x:0,y:23,zone:0})')
p.wait_for_function("!testing.view.split")
for w,h in [(1280,720),(390,844),(844,390),(667,375),(2560,1080),(1024,768)]:
 p.set_viewport_size(dict(width=w,height=h))
 key('Escape');p.locator('#modal').get_by_text('Sea chart',exact=True).click()
 snap(p,'chartend'+str(w),140)
 sheet=p.locator('#modal .map')
 print(w,sheet.evaluate('el=>[el.scrollHeight,el.clientHeight,el.scrollTop]'))
 assert sheet.evaluate('el=>el.scrollWidth-el.clientWidth<2')
 p.locator('#modal').get_by_text('Outer sea chart').click()
 snap(p,'chartouter'+str(w),160)
 assert sheet.evaluate('el=>el.scrollWidth-el.clientWidth<2')
 key('Escape')
browser.close();pw.stop();assert not errors,errors
