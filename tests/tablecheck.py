from browser import *
sizes=[(1280,720),(390,844),(844,390),(320,568),(568,320),(1024,768),(800,800),(720,540),(3440,1440),(1280,800),(1920,1080),(412,915),(360,640),(915,412),(667,375),(700,740),(375,667),(540,720),(690,512),(540,350),(640,360),(3840,2160),(768,1024),(852,393),(812,375),(740,360),(854,400),(820,520),(820,583),(700,700),(520,318),(1024,576)]
p=connect(debug=True)
pressed=p.keyboard.press
state=lambda:p.evaluate("window['brinewake:status']().cards")
p.on('pageerror',lambda e:print('ERROR',e.stack))
pressed('Enter')
p.evaluate("()=>{let {s}=testing;Object.assign(s.players[0],{x:41,y:80});s.p.cards={wins:[4,0,0],extra:65,gilt:0,keys:2,decks:{}}}")
snap(p,'atTable')
pressed('e')
p.wait_for_timeout(160)
print(state()['page'])
def choose(key):
 b=p.locator('[data-go="'+key+'"]')
 if not b.count():raise Exception(str((key,state())))
 b.click(timeout=2000)
failures=[]
def show(screen):
 for w,h in sizes[:int(sys.argv[1]) if len(sys.argv)>1 else 3]:
  p.set_viewport_size(dict(width=w,height=h))
  p.wait_for_timeout(20)
  overflow=p.evaluate("""()=>[...document.querySelectorAll('.tearoom *')].map(e=>{
   const {width:w,height:h,x,y}=e.getBoundingClientRect(),k=e.className||e.tagName
   if(w===0||h===0||e.matches('canvas,.tt-portrait,.tt-crest,.tt-crest i,.tt-result'))return
   const space=Math.max(3,.16*parseFloat(getComputedStyle(e).fontSize))
   return x<0||y<0||x+w>innerWidth||y+h>innerHeight||e.scrollHeight>e.clientHeight+space||e.scrollWidth>e.clientWidth+space?[k,x|0,y|0,w|0,h|0,e.scrollWidth,e.scrollHeight]:null
  }).filter(Boolean)""")
  if overflow:print(screen,w,h,overflow[:6]);failures.append([screen,w,h])
  if '--save' in sys.argv:snap(p,'tt'+screen+str(w),10)
show('choice')
choose('rules');show('rules');pressed('Escape');choose('album')
show('binder');choose('print0');show('binderSelect');choose('exchange');show('pick')
pressed('Escape');pressed('Escape')
p.evaluate("Object.assign(testing.s.p.cards,{keys:65535,extra:65535});testing.s.p.won=true")
p.wait_for_timeout(120)
choose('print13');choose('exchange');show('allTrades')
pressed('Escape');pressed('Escape');pressed('Escape')
choose('deal3')
print(state()['page'])
show('open')
pressed('Escape');show('resign');pressed('Escape')
for i in range(8):
 st=state()['match']
 hand=st['hands'][4*st['turn']:4*st['turn']+4]
 k=next(c['slot'] for c in hand if c['buoy']<0)
 choose('card'+str(k))
 lane=next(n for n in [(i+1)%3,i%3,(i+2)%3] if sum(1 for c in hand if c['buoy']==n)<2)
 if i==5:
  p.locator('[data-go="lane'+str(lane)+'"]').hover()
  show('choose')
 choose('lane'+str(lane))
 if i==4:
  p.wait_for_timeout(250);show('mid')
p.wait_for_timeout(270)
show('end')
print(state()['page'])
pressed('Enter')
print(state()['page'])
pressed('Escape');choose('resign');pressed('Escape')
assert not state()
browser.close()
pw.stop()
assert not errors,errors
if '--strict' in sys.argv:assert not failures,failures
