from browser import *
import json
p=connect(debug=True)
cdp=p.context.new_cdp_session(p)
def report(i):
 for _ in range(2):cdp.send('HeapProfiler.collectGarbage')
 dom=cdp.send('Memory.getDOMCounters')
 heap=cdp.send('Runtime.getHeapUsage')
 print(i,dom,heap['usedSize'],flush=True)
 return dom
p.keyboard.press('Enter')
p.wait_for_timeout(400)
reports=[report(0)]
for i in range(32):
 if 'mouse' in sys.argv:
  p.keyboard.press('Escape')
  p.get_by_text('Save & title',exact=True).click()
  p.locator('#mainMenu').get_by_text('Settings',exact=True).click()
  p.get_by_text('New journey',exact=True).click()
  p.get_by_text('Erase & begin').click()
 else:
  p.evaluate("""()=>{testing.pause();testing.nav('up');testing.nav('accept')
  const click=(sel,match)=>Array.from(document.querySelectorAll(sel+' button')).find(b=>b.textContent.includes(match)).click()
  click('#mainMenu','Settings')
  click('#modal','New journey')
  click('#modal','Erase & begin')
  }""")
 p.wait_for_timeout(150)
 if i in [0,1,3,7,15,31]:reports.append(report(i+1))
assert p.evaluate("testing.screen===''")
print('listener growth',reports[-1]['jsEventListeners']-reports[0]['jsEventListeners'])
browser.close();pw.stop();assert not errors,errors
