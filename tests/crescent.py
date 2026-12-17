from link import *
driver=Path(__file__).with_name('controller.js').read_text()
for mode in sys.argv[1:] or ['keyboard','pad','touch','guest']:
 p=connect(*((390,844) if mode=='touch' else (1280,720)),mode=='touch',True)
 host=p
 if mode=='guest':
  host=connect(1280,720,False,True)
  pair(host,p)
  host.evaluate("Object.assign(testing.s.players[0],{x:-83,y:30})")
 elif mode=='touch':p.locator('#mainMenu button').first.tap()
 else:p.keyboard.press('Enter')
 if mode=='touch':
  cdp=p.context.new_cdp_session(p)
  p.expose_function('sendContacts',lambda event,contacts:cdp.send('Input.dispatchTouchEvent',{'type':event,'touchPoints':contacts}))
 if mode in ('pad','touch'):p.evaluate(driver,mode)
 host.evaluate("""()=>{
  const {s,view}=testing,m=s.mobs[0]
  const id=s.players.length-1
  Object.assign(s.players[id],{x:-125,y:32,face:0})
  s.mobs=[100,139,155].map((d,i)=>({...m,id:i+10,state:'stun',timer:60,zone:0,x:d-125,homeX:d-125,y:[32,17,48][i],homeY:32}))
  view.init=false
  window.countCuts=0
  const f=view.dispatch.bind(view)
  view.dispatch=e=>{
    if(e.type==='crescent')countCuts++
    return f(e)
  }
 }""")
 p.wait_for_timeout(425)
 def tap():
  if mode in ('pad','touch'):p.evaluate("padDriver.tap('KeyJ')")
  else:p.keyboard.press('j')
 tap()
 p.wait_for_timeout(349)
 tap()
 p.wait_for_function("window['brinewake:status']().players[testing.crew.id].bladeReady",timeout=2000)
 snap(p,'glint'+mode,68)
 tap()
 p.wait_for_function("testing.s.cuts?.length>0",timeout=1500)
 snap(p,'wave'+mode,111)
 snap(p,'crest'+mode,65)
 host.wait_for_timeout(220)
 data=host.evaluate('[countCuts,testing.s.mobs.map(m=>m.max-m.hp)]')
 print(mode,data)
 assert data==[1,[38,38,38]]
 if mode=='touch':assert not p.evaluate('deviceRun.failures')
 p.close()
 if host!=p:host.close()
browser.close();pw.stop();assert not errors,errors
