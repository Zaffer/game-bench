"""The early clue appears in motion on either road. Use only field controls."""
from browser import *
for w,h,d,reply in [(1280,720,-1,True),(390,844,1,True),(844,390,-1,False),(3440,1440,1,False),(1280,720,1,False)]:
 name='glimpse'+str(w)+('w' if d<0 else 'e')
 p=connect(w,h)
 p.keyboard.press('Enter')
 p.wait_for_timeout(320)
 p.keyboard.down('w')
 p.keyboard.down('a' if d<0 else 'd')
 obs="window['brinewake:status']()"
 p.wait_for_function(obs+".dory?.age>.22",timeout=4500)
 snap(p,name+'begin',50)
 p.wait_for_function(obs+".dory?.age>1.12",timeout=2800)
 snap(p,name+'call',5)
 if reply:
  p.keyboard.press('k')
  snap(p,name+'answer',320)
  p.keyboard.up('w')
  p.keyboard.up('a' if d<0 else 'd')
 p.wait_for_function(obs+".dory?.age>2.02",timeout=1900)
 snap(p,name+'lit',0)
 p.wait_for_function(obs+".dory?.age>2.61",timeout=1700)
 snap(p,name+'last',0)
 if not reply:
  p.keyboard.up('w')
  p.keyboard.up('a' if d<0 else 'd')
 p.wait_for_function("!"+obs+".dory",timeout=3200)
 p.wait_for_function("JSON.parse(localStorage['brinewake:save'])?.sighting>0",timeout=3400)
 record=p.evaluate("JSON.parse(localStorage['brinewake:save'])")
 assert record['sighting']==(2 if reply else 1)
 assert record['guards'][0]==(24 if reply else 0)
 p.keyboard.press('Escape')
 p.locator('#modal').get_by_text('Keeper’s log',exact=True).click(timeout=2000)
 p.locator('#modal').get_by_text('The empty coat',exact=True).click(timeout=2000)
 assert ('still warm' in p.locator('#modal').inner_text())==reply
 snap(p,name+'log',90)
 print(w,d,reply,record['guards'],flush=True)
 p.close()
browser.close();pw.stop()
assert not errors,errors
