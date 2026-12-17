from browser import *
p=connect(1280,720,False,True)
p.keyboard.press('Enter')
p.evaluate('()=>{testing.s.p.scrap=63; Object.assign(testing.s.players[0],{x:112,y:-30})}')
p.keyboard.press('e')
p.wait_for_function("testing.screen==='forge'")
for i in range(3):
 for j in range(3):
  p.locator('#modal nav button').nth(j).click()
  if j==1:snap(p,'smithGear'+str(i))
assert p.evaluate("['arms','coat','glass'].every(k=>testing.s.p[k]===3)&&!testing.s.p.scrap")
for w,h in [(1280,720),(960,540),(568,320),(844,390),(390,844),(320,568),(2560,1080)]:
 p.set_viewport_size(dict(width=w,height=h))
 snap(p,'smithy'+str(w))
 assert p.evaluate("()=>document.querySelector('.smithy').getBoundingClientRect().bottom<=document.querySelector('.purse').getBoundingClientRect().top"), w
 assert p.evaluate("()=>{let el=document.querySelector('.sheet');return el.scrollHeight<=el.clientHeight+1&&el.scrollWidth<=el.clientWidth+1}"),w
browser.close();pw.stop();assert not errors,errors
