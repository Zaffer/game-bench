from link import *
import argparse,json
parser=argparse.ArgumentParser()
parser.add_argument('--guests',type=int,default=0)
parser.add_argument('--east',action='store_true')
parser.add_argument('--rope',action='store_true')
parser.add_argument('--split',action='store_true')
parser.add_argument('--cave',action='store_true')
parser.add_argument('--echoes',type=int,default=0)
parser.add_argument('--width',type=int,default=1280)
parser.add_argument('--height',type=int,default=720)
args=parser.parse_args()
pilot=Path(__file__).with_name('pilot.js').read_text()
escort=Path(__file__).with_name('escort.js').read_text()
p=connect(args.width,args.height)
seats=[]
p.on('console',lambda m:print(m.text.split('{')[0],json.loads(m.text[m.text.index('{'):])['clock'],flush=True) if m.text.startswith('Pilot') else None)
if args.guests:
 for i in range(args.guests):
  g=connect(1024,768)
  pair(p,g)
  seats.append(g)
else:
 p.keyboard.press('Enter')
 p.wait_for_timeout(600)
 p.keyboard.press('Enter',delay=700)
 seats.append(p)
for i,g in enumerate(seats):
 if i==0:
  g.keyboard.press('o' if g==p else 'i')
  g.keyboard.press('Enter')
  g.wait_for_timeout(300)
  g.keyboard.press('Comma' if g==p else 'Escape')
 if g==p and args.split:
  p.keyboard.press('Escape')
  p.locator('#modal').get_by_text('Play together',exact=True).click()
  p.locator('#modal').get_by_text('Split screen').click()
  p.keyboard.press('Escape')
  p.keyboard.press('Escape')
  p.wait_for_function("window['brinewake:status']().splitScreen")
 g.evaluate(escort,dict(local=g==p,seat=i+1,delay=50+6*i))
try:
 state=p.evaluate(pilot,dict(eastFirst=args.east,echoes=args.echoes,cave=args.cave,rope=args.rope,fish=1))
 assert state['mainStoryComplete']
 print('Finished',state['clock'],flush=True)
finally:
 for i,g in enumerate(seats):
  counters=g.evaluate('window.endSupport()')
  print(i+1,counters)
  print(g.evaluate("window['brinewake:status']().players"),flush=True)
  snap(g,'party'+str(i))
 snap(p,'party')
assert counters['boss']>40 and counters['attacking']>100 and counters['errors']==0
for g in seats:
 assert g.evaluate("window['brinewake:status']().mainStoryComplete")
 if g!=p:assert g.evaluate("localStorage.getItem('brinewake:save')===null")
browser.close();pw.stop();assert not errors,errors
