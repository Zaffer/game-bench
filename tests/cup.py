"""An isolated local crew, online rivals or a single skipper against Lio."""
from link import *
import argparse
args=argparse.ArgumentParser()
args.add_argument('--width',type=int,default=1280)
args.add_argument('--height',type=int,default=720)
args.add_argument('--guest',type=int,default=0)
args.add_argument('--couch',action='store_true')
args.add_argument('--hard',action='store_true')
args.add_argument('--delay',type=int,default=85)
args.add_argument('--slow',action='store_true')
args.add_argument('--even',action='store_true')
args.add_argument('--device',default='keys')
args.add_argument('--name',default='cup')
opt=args.parse_args()
p=connect(opt.width,opt.height,opt.device=='touch')
skippers=Path(__file__).with_name('skippers.js').read_text()
def state(p):return p.evaluate('window["brinewake:status"]()')
def step(name):
 snap(p,opt.name+name,110)
def tap(page,key):
 if opt.device=='keys' or page!=p:
  page.keyboard.press(dict(KeyM='m',KeyE='e').get(key,key))
 else:
  page.evaluate('(k)=>padDriver.tap(k)',key)
 page.wait_for_timeout(175)
def choose(page,text):
 el=page.locator('#modal nav').get_by_text(text)
 if opt.device=='keys' or page!=p:el.click()
 else:el.evaluate('(el)=>padDriver.choose(el)')
 page.wait_for_timeout(180)
def prepare(p):
 p.evaluate("""localStorage.setItem('brinewake:save',JSON.stringify({version:1,open:[],won:true,lantern:true,depth:1,follows:true,pip:3}))""")
 p.reload()
 p.wait_for_selector('#mainMenu button')
 if opt.device!='keys':
  if opt.device=='touch':
   cdp=p.context.new_cdp_session(p)
   def touch(event,contacts):cdp.send('Input.dispatchTouchEvent',dict(type=event,touchPoints=contacts))
   p.expose_function('sendContacts',touch)
  p.evaluate(Path(__file__).with_name('controller.js').read_text(),opt.device)
 tap(p,'Enter')
 p.wait_for_timeout(700)
def join(p,label):
 if opt.couch and p==people[0]:
  tap(p,'Escape')
  choose(p,'Sea chart')
 else:tap(p,'KeyM')
 choose(p,'Lantern Cup')
 if label!='Join the race':step('menu')
 choose(p,label)
prepare(p)
people=[p]
if opt.couch:
 p.keyboard.press('Enter',delay=680)
 people.append(p)
for i in range(opt.guest):
 g=connect(1152,648);pair(p,g)
 people.append(g)
try:
 join(p,'Full sail' if opt.hard else 'Easy wind')
 for g in people[1:]:
  if g!=p:
   g.wait_for_function('window["brinewake:status"]().cup')
   join(g,'Join the race')
 p.wait_for_function('window["brinewake:status"]().cup?.seats.length==='+str(len(people)),timeout=4000)
 step('line')
 tap(p,'KeyE')
 for i,g in enumerate(people):
  g.evaluate(skippers,dict(local=p==g,id=i,delay=opt.delay+(0 if opt.even else 9*i),slow=opt.slow))
 p.wait_for_timeout(1120)
 step('count')
 p.wait_for_timeout(3210)
 step('go')
 start=time.time();leg=0
 while state(p).get('cup'):
  info=state(p)
  if not info.get('cup'):break
  n=info['players'][0]['race']['passed']
  if n!=leg:
   leg=n
   print('Leg',n,'elapsed',round(info['cup']['time'],1),'scores',[(b['race']['passed'],b['race']['cores']) for b in info['players']],flush=True)
  if n in (0,2,6,9,10,16,18) and n not in globals().setdefault('taken',set()) and n<19:
   b=info['players'][0]
   dest=b['race']['next']
   if abs(dest['x']-b['x'])+abs(dest['y']-b['y'])<305:
    step(str(n))
    taken.add(n)
  if time.time()-start>120:raise Exception('Failed to finish in 2 minutes')
  p.wait_for_timeout(105)
 step('podium')
 for i,g in enumerate(people):
  g.wait_for_function("window['brinewake:status']().screen==='podium'",timeout=4000)
  report=state(g)
  print(i,report['podium'],flush=True)
  assert len(report['podium'])==len(people)+1
  assert all(b['time'] is not None or b['id']==4 and b['passed']>0 for b in report['podium'])
  assert report['bestTime']>25
 if opt.device!='keys':
  run=p.evaluate('deviceRun')
  print(run)
  assert not run['failures'] and not run['unintendedKeys']
 for g in people[1:]:
  if g!=p:assert g.evaluate("localStorage.getItem('brinewake:save')===null")
 p.wait_for_timeout(430)
 p.reload()
 p.wait_for_selector('#mainMenu button')
 p.keyboard.press('Enter')
 assert state(p)['bestTime']==report['bestTime']
 print('Finish and saved record confirmed.')
except:
 print('Error details',state(p),errors,flush=True)
 snap(p,'cupfail')
 raise
browser.close();pw.stop();assert not errors,errors
