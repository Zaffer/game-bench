"""One use tap opens the shop. Its release must never spend brass or dismiss it."""
from browser import *
p=connect(844,390,True,True)
p.locator('#mainMenu button').first.tap()
p.wait_for_timeout(270)
p.evaluate("""()=>{
 const {s}=testing
 s.p.scrap=100
 document.querySelector('#prologue').hidden=true
 window.compatClicks=0
 document.addEventListener('click',()=>window.compatClicks++,true)
}""")
cdp=p.context.new_cdp_session(p)
for w,h in [(844,390),(390,844),(568,320),(667,375),(640,360),(854,400),(768,1024),(820,1180),(932,430),(320,568)]:
 p.set_viewport_size(dict(width=w,height=h))
 for key,x,y in [('forge',74,-32),('board',-46,-70)]:
  p.evaluate("""([x,y])=>{
    window.compatClicks=0
    Object.assign(testing.s.players[0],{x,y})
  }""",[x,y])
  p.wait_for_timeout(64)
  box=p.locator('#tuse').bounding_box()
  pts=[dict(x=box['x']+box['width']/2,y=box['y']+box['height']/2,id=2)]
  cdp.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=pts))
  p.wait_for_function('k=>testing.screen===k',arg=key,timeout=1300)
  p.wait_for_timeout(90)
  cdp.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
  p.wait_for_timeout(100)
  state=p.evaluate('[testing.screen,compatClicks,testing.s.p.scrap]')
  assert state==[key,0,100],(w,h,state)
  p.locator('#modal button.row').last.tap(timeout=1300)
  p.wait_for_function('!testing.screen',timeout=1200)
 print(w,h,'No extra tap. Deliberate exit works.',flush=True)
browser.close();pw.stop()
assert not errors,errors
