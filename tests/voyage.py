from browser import *
import argparse,json
ap=argparse.ArgumentParser()
ap.add_argument('--stages',default='reef,keepsakes,bluff')
ap.add_argument('--campaign',action='store_true')
ap.add_argument('--width',default=1280,type=int)
ap.add_argument('--height',default=720,type=int)
ap.add_argument('--gear',default=1,type=int)
args=ap.parse_args()
p=connect(args.width,args.height)
p.on('console',lambda m: print(m.text.split('{')[0],json.loads(m.text[m.text.index('{'):])['clock'],flush=True) if m.text.startswith(('Sea','Pilot')) else None)
def script(name):return Path(__file__).with_name(name+'.js').read_text()
if args.campaign:
 result=p.evaluate(script('pilot'),dict(rope=True,cave=True))
 assert result['mainStoryComplete']
else:
 p.evaluate('''n=>localStorage.setItem('brinewake:save',JSON.stringify({version:1,open:[],arms:n,glass:n,coat:n,won:true,lantern:true,depth:1,tide:2}))''',args.gear)
 p.reload();p.wait_for_selector('#mainMenu button')
 p.keyboard.press('Enter')
 p.wait_for_function('window["brinewake:status"]().screen==="field"')
 p.wait_for_timeout(600)
try:
 result=p.evaluate(script('voyage'),dict(stages=args.stages.split(',')))
 print('Finished voyage',result['clock'],flush=True)
except:
 snap(p,'voyagefail')
 print(p.evaluate('window["brinewake:status"]()'),errors)
 raise
p.close()
browser.close();pw.stop();assert not errors,errors
