"""Take the signal boat to the foundry, fight the pack, temper and retrieve the blade."""
from browser import *
pilot=Path(__file__).with_name('pilot.js').read_text().split(' try{')[0]+"""
 window.yard={tap,hold,walk,me,nearest,combat,watch,sleep}
}"""
driver=Path(__file__).with_name('controller.js').read_text()
def run(mode,w,h):
 mobile=mode=='touch'
 p=connect(w,h,mobile,True)
 p.on('pageerror',lambda e:print('ERROR',e.stack))
 cdp=p.context.new_cdp_session(p)
 if mobile:
  p.expose_function('sendContacts',lambda event,contacts:cdp.send('Input.dispatchTouchEvent',{'type':event,'touchPoints':contacts}))
 if mode!='keys':p.evaluate(driver,mode)
 p.evaluate(pilot,dict())
 def tap(key,d=180):
  p.evaluate('k=>yard.tap(k)',key);p.wait_for_timeout(d)
 def status():return p.evaluate('yard.watch()')
 def wait(cond,t=3200):
  p.wait_for_function('()=>{const v=yard.watch(),f=v.foundry,a=yard.me();return '+cond+'}',timeout=t)
 def walk(obj,r=25):p.evaluate('([o,r])=>yard.walk(o,r)',[obj,r])
 tap('Enter',450)
 p.evaluate("""()=>{
  let {s}=testing
  Object.assign(s.p,{tide:2,east:true,west:true,works:2,visited:[0,11],arms:1,glass:1})
  document.querySelector('#prologue').hidden=true
 }""")
 tap('KeyM',350)
 for i in range(5):
  if mobile and i==2:break
  if not mobile and status()['selected'].startswith('Hail'):break
  tap('ArrowDown')
 tap('Enter')
 wait("v.screen==='passages'")
 tap('Enter')
 wait("a.area==='West Narrows'")
 print('Landed',mode,w,status()['players'][0],flush=True)
 p.evaluate('()=>yard.combat(()=>!yard.nearest())')
 assert status()['players'][0]['hp']>0
 wait("f.mode==='rest'")
 f=status()['foundry']
 walk(f['hammer'],54)
 wait("a.interact==='Temper blades'")
 snap(p,'valve'+str(w))
 tap('KeyE')
 wait("f.mode==='tempering'")
 for i,grate in enumerate(f['grates']):
  walk(grate)
  wait('f.gold')
  tap('KeyJ',20)
  wait('f.grates['+str(i)+'].done')
  snap(p,'hot'+str(w)+'-'+str(i),145)
 wait('a.bladeReady')
 tap('KeyJ')
 p.wait_for_function('testing.s.cuts?.some(c=>c.back)',timeout=2000)
 snap(p,'return'+str(w),65)
 p.wait_for_timeout(400)
 assert status()['foundry']['tempered']
 print('Tempered and recalled the crescent.',status()['clock'])
 if mode!='keys':
  metrics=p.evaluate("deviceRun")
  assert metrics['unintendedKeys']==0 and not metrics['failures']
  print(metrics)
 p.reload()
 p.wait_for_selector('#mainMenu button')
 p.keyboard.press('Enter')
 p.wait_for_timeout(320)
 assert p.evaluate("window['brinewake:status']().foundry.tempered")
 p.close()
for mode,w,h in [('keys',1280,720),('touch',390,844),('pad',1920,1080)]:
 if len(sys.argv)<2 or mode in sys.argv:run(mode,w,h)
browser.close();pw.stop()
assert not errors,errors
