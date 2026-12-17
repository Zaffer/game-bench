from browser import *
import argparse,json
ap=argparse.ArgumentParser()
ap.add_argument('--stages',default='reef,keepsakes,bluff')
ap.add_argument('--device',choices=['touch','pad','keys'],default='keys')
ap.add_argument('--all',action='store_true')
ap.add_argument('--campaign',action='store_true')
ap.add_argument('--width',default=1280,type=int)
ap.add_argument('--height',default=720,type=int)
ap.add_argument('--gear',default=1,type=int)
args=ap.parse_args()
p=connect(args.width,args.height,args.device=='touch')
p.on('console',lambda m: print(m.text.split('{')[0],json.loads(m.text[m.text.index('{'):])['clock'],flush=True) if m.text.startswith(('Sea','Pilot')) else None)
def script(name):return Path(__file__).with_name(name+'.js').read_text()
def setup():
 if args.device=='keys':return
 if args.device=='touch':
  client=p.context.new_cdp_session(p)
  def touch(event,contacts):
   client.send('Input.dispatchTouchEvent',{'type':event,'touchPoints':contacts})
  p.expose_function('sendContacts',touch)
 p.evaluate(script('controller'),args.device)
if args.campaign:
 setup()
 result=p.evaluate(script('pilot'),dict(rope=True,cave=True,sightsee=args.all))
 assert result['mainStoryComplete']
else:
 p.evaluate('''([n,all])=>localStorage.setItem('brinewake:save',JSON.stringify({version:1,open:all?[9,10,11,12,13,14,15,16,17]:[],arms:n,glass:n,coat:n,won:true,lantern:true,depth:1,tide:2}))''',[args.gear,args.all])
 p.reload();p.wait_for_selector('#mainMenu button')
 setup()
 if args.device=='keys':p.keyboard.press('Enter')
 else:p.evaluate("padDriver.tap('Enter')")
 p.wait_for_function('window["brinewake:status"]().screen==="field"')
 p.wait_for_timeout(600)
try:
 result=p.evaluate(script('voyage'),dict(stages=args.stages.split(',')))
 if args.device!='keys':
  print(p.evaluate('deviceRun'))
  assert p.evaluate('deviceRun.unintendedKeys===0&&!deviceRun.failures.length')
 print('Finished voyage',result['clock'],flush=True)
except:
 snap(p,'voyagefail')
 print(p.evaluate('window["brinewake:status"]()'),errors)
 raise
p.close()
browser.close();pw.stop();assert not errors,errors
