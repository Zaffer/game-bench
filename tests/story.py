"""First-play whistle, both bell panels and the ending at common extremes."""
from browser import *
for w,h in [(1280,720),(390,844),(844,390),(568,320),(960,540),(320,568),(3440,1440),(1024,768)]:
 mobile=w<900
 p=connect(w,h,mobile,True)
 if mobile:p.locator('#mainMenu button').first.tap()
 else:p.keyboard.press('Enter')
 snap(p,'whistle'+str(w),750)
 def check_scene(scene):
  el=p.locator('canvas[data-story="'+str(scene)+'"]:visible')
  assert el.count()==1,(w,h,scene,p.locator('#modal').inner_text())
  a=el.evaluate("el=>el.toDataURL()")
  p.wait_for_timeout(162)
  assert a!=el.evaluate("el=>el.toDataURL()")
  assert el.evaluate("el=>{const r=el.getBoundingClientRect();return r.width>=70&&r.height>=52&&r.top>0&&r.bottom<innerHeight}")
 check_scene(0)
 p.evaluate('testing.s.p.tide=1;testing.signal("east")')
 snap(p,'ferryhorn'+str(w))
 p.evaluate('testing.s.p.tide=2;testing.signal("west")')
 snap(p,'drowned'+str(w))
 check_scene(1)
 p.evaluate('testing.s.p.won=true;testing.ending()')
 snap(p,'family'+str(w))
 check_scene(2)
 assert p.get_by_text('Main story complete',exact=True).is_visible()
 p.close()
 print(w,'three moving scenes')
browser.close();pw.stop();assert not errors,errors
