"""A short attack tap during the dash should issue exactly one attack on landing."""
from link import *
driver=Path(__file__).with_name('controller.js').read_text()
for mode in sys.argv[1:] or ['keyboard','mouse','pad','touch','guest']:
 p=connect(960,540,mode=='touch',True)
 host=p
 if mode=='guest':
  host=connect(960,540,False,True)
  pair(host,p)
  host.evaluate("Object.assign(testing.s.players[0],{x:-100,y:36})")
 elif mode=='touch':p.locator('#mainMenu button').first.tap()
 else:p.keyboard.press('Enter')
 if mode=='touch':
  cdp=p.context.new_cdp_session(p)
  p.expose_function('sendContacts',lambda event,contacts:cdp.send('Input.dispatchTouchEvent',{'type':event,'touchPoints':contacts}))
 if mode in ('pad','touch'):p.evaluate(driver,mode)
 ident=1 if mode=='guest' else 0
 for page in ([host,p] if host!=p else [host]):
  page.evaluate("""id=>{
    const v=testing.view,f=v.dispatch.bind(v)
    window.strokes=[]
    v.dispatch=e=>{
     if(['swing','dash','cast'].includes(e.type)&&e.owner===id)strokes.push([e.type,e.x,e.y,e.face,testing.s.t])
     return f(e)
    }
  }""",ident)
 def tap(code):
  if mode in ('pad','touch'): p.evaluate('k=>padDriver.tap(k)',code)
  elif mode=='mouse' and code!='Space':p.mouse.click(748,260,button='left' if code=='KeyJ' else 'right')
  else:p.keyboard.press(code)
 for j in range(6):
  host.evaluate('id=>Object.assign(testing.s.players[id],{mp:100,x:0,y:20,face:0})',ident)
  p.wait_for_timeout(210)
  tap('Space')
  p.wait_for_timeout(24+(j%3)*22)
  tap('KeyJ' if j%2==0 else 'KeyK')
  p.wait_for_timeout(580)
 for page in ([host,p] if host!=p else [host]):
  events=page.evaluate('strokes')
  print(mode,'predicted' if host!=page else 'host',len(events))
  assert len(events)==12,events
  for j in range(6):
   dash,hit=events[2*j:2*j+2]
   assert dash[0]=='dash' and hit[0]==('swing' if j%2==0 else 'cast'),events
   assert .06<hit[4]-dash[4]<.37,events
 if mode=='touch':assert not p.evaluate('deviceRun.failures')
 p.close()
 if host!=p:host.close()
browser.close();pw.stop();assert not errors,errors
