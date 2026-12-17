"""Fight the memory with three input methods. Join a couch duel with both keyboards."""
from browser import *
def test(mode,w,h):
 p=connect(w,h,mode=='touch',True)
 p.on('pageerror',lambda e:print('ERROR',e.stack))
 status=lambda:p.evaluate("window['brinewake:status']()")
 key=p.keyboard.press
 def wait(js,t=2500):
  p.wait_for_function("()=>{const v=window['brinewake:status']();const b=v.duel?.active;return "+js+"}",timeout=t)
 if mode=='pad':
  p.evaluate("""()=>{
   window.pad={mapping:'standard',connected:true,index:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))}
   window.tap=async b=>{
    const frame=()=>new Promise(r=>requestAnimationFrame(r))
    pad.buttons[b].pressed=true
    await frame();await frame()
    pad.buttons[b].pressed=false
    await frame();await frame()
   }
   Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]})
  }""")
 def act(k):
  if mode=='pad':p.evaluate('b=>tap(b)',dict(use=0,hit=2,dash=1,flare=3,accept=0)[k])
  elif mode=='touch':
   p.locator('#modal .sel' if k=='accept' else '#t'+k).tap(timeout=1600)
  else:key(dict(use='e',hit='j',dash='Space',flare='k',accept='Enter')[k])
 if mode=='touch':p.locator('#mainMenu button').first.tap()
 else:act('accept')
 p.wait_for_timeout(180)
 if mode=='couch':
  key('Enter',delay=665)
  wait('v.players.length===2')
 p.evaluate("""()=>{
  const {s,view}=testing
  Object.assign(s.p,{tide:2,east:true,west:true,visited:[0,12],works:7})
  s.mobs=s.mobs.filter(m=>m.zone!==12)
  view.init=false
  s.players.forEach((a,i)=>Object.assign(a,{x:536+28*i,y:-1317,zone:12,hp:72,mp:67}))
  document.querySelector('#prologue').hidden=true
  document.querySelector('#notice').classList.remove('show')
 }""")
 wait("v.players[0].interact==='Cross blades'")
 snap(p,'east'+str(w),300)
 act('use')
 if mode=='couch':
  wait("v.players[0].menu==='spar'")
  key('Enter')
  wait("v.players[1].menu==='spar'")
  snap(p,'spar-split')
  key('s');key('s');key('e')
  wait("v.duel?.offer===0&&v.players[1].selected.includes('Rowan')")
  key('Enter')
  wait("b&&b.elapsed>-.7")
  snap(p,'spar-ready')
  for n in range(3):
   wait('b&&b.round==='+str(n+1)+'&&b.elapsed>0',4500)
   p.keyboard.down('d')
   wait('b.fencers[0].x>=568')
   p.keyboard.up('d')
   key('j')
   wait('b.score[0]==='+str(n+1))
   if not n:snap(p,'spar-key',100)
  wait('!b',4500)
  assert all(a['hp']==72 for a in status()['players'])
  assert not status()['duel']['lesson']
  print('Both keepers in live menus, acceptance after update, three touches, safe exit.')
 else:
  wait("v.screen==='spar'")
  snap(p,'spar-'+str(w))
  act('accept')
  wait("b&&b.elapsed>-.8")
  snap(p,'plum-'+str(w))
  if mode=='touch':
   assert not p.locator('#theal').is_visible()
   assert p.locator('#tflare').get_attribute('aria-label')=='Thrust'
  for n in range(5):
   wait("!b||b.round==="+str(n+1)+"&&b.fencers[1].gold",6500)
   if not status()['duel']['active']:break
   act('hit')
   wait('b.result.length>0')
   b=status()['duel']['active']
   print(mode,w,b['round'],b['score'],b['result'])
   if not n:snap(p,'spar-point'+str(w),100)
   if 3 in b['score']:break
  wait('!b',4800)
  assert status()['duel']['lesson']==1,status()
  assert status()['players'][0]['hp']==72
  snap(p,'lesson'+str(w))
  p.reload()
  p.wait_for_selector('#mainMenu button')
  if mode=='touch':p.locator('#mainMenu button').first.tap()
  else:key('Enter')
  wait("v.duel?.lesson===1")
  key('m')
  p.locator('#modal').get_by_text('Hail a boat').click()
  p.locator('#modal').get_by_text('East Narrows').click()
  wait("v.players[0].area==='East Narrows'")
  assert not status()['enemies']
  print('Saved reward, return passage and peaceful rematch verified.')
 p.close()
cases=[('keyboard',1280,720),('pad',1920,1080),('touch',844,390),('touch',390,844),('couch',1280,720)]
for mode,w,h in cases:
 if len(sys.argv)<2 or mode in sys.argv[1:]:test(mode,w,h)
browser.close();pw.stop()
assert not errors,errors
