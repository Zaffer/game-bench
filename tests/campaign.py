from browser import *
import argparse,json
parser=argparse.ArgumentParser()
parser.add_argument('--count',type=int,default=1)
parser.add_argument('--slow',type=float,default=1)
parser.add_argument('--echoes',type=int,default=0)
parser.add_argument('--fish',type=int,default=0)
parser.add_argument('--detour',action='store_true')
parser.add_argument('--cave',action='store_true')
parser.add_argument('--rope',action='store_true')
parser.add_argument('--east',action='store_true')
args=parser.parse_args()
driver=Path(__file__).with_name('pilot.js').read_text()
runs=[]
for i in range(args.count):
 w,h=[(1280,720),(1600,900),(1024,768),(1920,1080),(2560,1080)][i%5]
 p=connect(w,h)
 p.on('console',lambda m:print(m.text.split('{')[0],json.loads(m.text[m.text.index('{'):])['clock'],flush=True) if m.text.startswith('Pilot') else None)
 if args.slow>1:p.context.new_cdp_session(p).send('Emulation.setCPUThrottlingRate',{'rate':args.slow})
 try:
  result=p.evaluate(driver,dict(eastFirst=bool(i%2)^args.east,echoes=args.echoes,fish=args.fish,sightsee=args.detour,cave=args.cave,rope=args.rope))
  assert result['mainStoryComplete']
  p.reload();p.wait_for_selector('#mainMenu button')
  assert p.evaluate("window['brinewake:status']().mainStoryComplete")
  runs.append(round(result['clock'],1))
 except Exception as e:
  runs.append(str(e))
  print('FAIL',e,flush=True)
  snap(p,'campaign_fail'+str(i))
 p.close()
 print('Runs',runs,flush=True)
browser.close();pw.stop()
print('Errors',errors)
assert all(isinstance(x,float) for x in runs) and not errors
