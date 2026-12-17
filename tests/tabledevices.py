from browser import *
def test(device,w,h):
 p=connect(w,h,device=='touch',debug=True)
 p.on('pageerror',lambda e:print('ERROR',e.stack))
 script="""()=>{
  window.pad={mapping:'standard',connected:true,index:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))}
  window.tap=async b=>{
   const frame=()=>new Promise(r=>requestAnimationFrame(r))
   pad.buttons[b].pressed=true
   await frame();await frame()
   pad.buttons[b].pressed=false
   await frame();await frame()
  }
  window.untouched=true
  addEventListener('keydown',()=>window.untouched=false)
 """
 if device=='pad':script+="Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]})"
 script="("+script+"})()"
 p.evaluate(script)
 p.add_init_script(script)
 def status():return p.evaluate("window['brinewake:status']().cards")
 def sel():return status()['selected']
 def loc(k):return p.locator('[data-go="'+k+'"]')
 def press(b):
  if device=='pad':p.evaluate('b=>tap(b)',b)
  else:p.keyboard.press({13:'ArrowDown',12:'ArrowUp',14:'ArrowLeft',15:'ArrowRight',0:'Enter',1:'Escape'}[b])
 def choose(k):
  if device=='touch':
   loc(k).tap(timeout=2500)
   return
  for _ in range(20):
   if sel()==k:
    press(0)
    return
   current,target=[loc(key).get_attribute('data-row',timeout=1000) for key in [sel(),k]]
   press(13 if current!=target else 15)
  raise AssertionError((k,sel(),status()))
 def back():
  if device=='touch':choose('back')
  else:press(1)
 def openup():
  if device=='touch':p.locator('#mainMenu button').first.tap()
  else:press(0)
  p.wait_for_timeout(270)
  if device=='pad':
   p.evaluate("pad.axes=[.91,.46,0,0]")
   p.wait_for_function('testing.s.players[0].x>46',timeout=2200)
   p.evaluate("pad.axes=[0,0,0,0]")
  else:p.evaluate("Object.assign(testing.s.players[0],{x:37,y:80})")
  log(p)
  p.wait_for_function("document.querySelector('#prompt')?.textContent.includes('Three Tides')",timeout=1900)
  if device=='touch':p.locator('#prompt').tap()
  elif device=='pad':press(0)
  else:p.keyboard.press('e')
  p.wait_for_function("window['brinewake:status']().cards?.page==='lobby'",timeout=2000)
 openup()
 choose('rules');choose('back')
 choose('deal2');assert status()['page']=='locked';back()
 choose('album');choose('print3');choose('exchange');choose('use6')
 assert 'Mara' in status()['prints']
 choose('print3');choose('replace');choose('use7')
 assert 'Mara' in status()['deck']
 choose('print0');choose('exchange');choose('use0')
 assert p.evaluate("testing.s.p.cards.gilt===1")
 snap(p,'ttbinder'+device)
 back()
 choose('deal3')
 for i in range(8):
  st=status()['match']
  own=st['hands'][st['turn']*4:st['turn']*4+4]
  slot=next(c['slot'] for c in own if c['buoy']==-1)
  choose('card'+str(slot))
  lane=next(n for n in [(i+1)%3,i%3,(i+2)%3] if sum(1 for c in own if c['buoy']==n)<2)
  if i==1:
   back();assert status()['match']['pick']==-1
   choose('card'+str(slot))
  choose('lane'+str(lane))
  if device=='touch':
   assert status()['match']['ply']==i and status()['match']['lane']==lane
   if i==5:snap(p,'ttaction'+str(w))
   choose('place' if i%2 else 'lane'+str(lane))
  assert status()['match']['ply']==i+1
 snap(p,'ttfinal'+str(w))
 back();choose('deal0')
 for i in range(8):
  p.wait_for_function('n=>window["brinewake:status"]().cards.match.ply>=n',arg=i,timeout=3200)
  m=status()['match']
  if m['turn']!=0:continue
  slot=next(c['slot'] for c in m['hands'][:4] if c['buoy']==-1)
  choose('card'+str(slot))
  lane=p.locator('[data-go^=lane]').first.get_attribute('data-go')
  choose(lane)
  if device=='touch':choose('place')
 p.wait_for_function('window["brinewake:status"]().cards.match.ply===8',timeout=3000)
 snap(p,'ttpip'+device)
 print(device,w,h,'result',status()['match']['result'],'wins',status()['wins'])
 choose('again')
 back();choose('resign');choose('exit')
 assert not status()
 if device!='keyboard':assert p.evaluate('untouched')
 p.reload()
 p.wait_for_selector('#mainMenu button')
 openup()
 assert 'Mara' in status()['deck'] and p.evaluate("testing.s.p.cards.gilt===1")
 p.close()
 print(device,'trading, deck, gold, pass and play, CPU, replay, quit and reload passed')
try:
 for opt in sys.argv[1:] or ['pad','keyboard','touch','wide','small']:
  test(*{'pad':('pad',1280,720),'keyboard':('keyboard',960,540),'touch':('touch',390,844),'wide':('touch',844,390),'small':('touch',320,568)}[opt])
finally:
 browser.close();pw.stop()
 print(errors)
assert not errors
