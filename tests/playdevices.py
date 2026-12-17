from browser import *
import argparse,json
args=argparse.ArgumentParser()
args.add_argument('--devices',default='pad,portrait,landscape')
args.add_argument('--cave',action='store_true')
args.add_argument('--sea',action='store_true')
args.add_argument('--echoes',type=int,default=0)
args.add_argument('--fish',type=int,default=1)
args.add_argument('--repeat',type=int,default=1)
args.add_argument('--east',action='store_true')
args.add_argument('--slow',type=float,default=1)
args.add_argument('--detour',action='store_true')
args.add_argument('--checkpoint',type=Path,help='Copy the browser save after completing the chapter')
args.add_argument('--continue-from',type=Path,help='Continue a completed chapter from a previous pilot run')
opt=args.parse_args()
if opt.continue_from:assert opt.sea
pilot=Path(__file__).with_name('pilot.js').read_text()
voyage=Path(__file__).with_name('voyage.js').read_text()
driver=Path(__file__).with_name('controller.js').read_text()
runs={}
for i,device in enumerate(opt.devices.split(',')*opt.repeat):
 w,h={'pad':(1920,1080),'wide':(3440,1440),'tv':(3840,2160),'compact':(360,640),'portrait':(390,844),'landscape':(844,390),'tablet':(820,1180)}[device]
 mobile=device not in ('pad','wide','tv')
 page=connect(w,h,mobile)
 cdp=page.context.new_cdp_session(page)
 if opt.slow>1:cdp.send('Emulation.setCPUThrottlingRate',dict(rate=opt.slow))
 def touch(event,contacts):
  cdp.send('Input.dispatchTouchEvent',{'type':event,'touchPoints':contacts})
 if mobile:page.expose_function('sendContacts',touch)
 def start():
  page.reload()
  page.wait_for_selector('#mainMenu button')
  page.evaluate(driver,'touch' if mobile else 'pad')
  assert page.evaluate("window['brinewake:status']().mainStoryComplete")
  page.evaluate("padDriver.tap('Enter')")
  page.wait_for_function("!!window['brinewake:status']().players",timeout=5000)
  page.wait_for_timeout(350)
 if opt.continue_from:
  page.evaluate("save=>localStorage.setItem('brinewake:save',save)",opt.continue_from.read_text())
  start()
 else:page.evaluate(driver,'touch' if mobile else 'pad')
 name=device+str(i)
 page.on('console',lambda m:print(name,m.text.split('{')[0],json.loads(m.text[m.text.index('{'):])['clock'],flush=True) if m.text.startswith(('Pilot','Sea')) else None)
 try:
  if not opt.continue_from:
   result=page.evaluate(pilot,dict(eastFirst=bool(i%2)^opt.east,cave=opt.cave,echoes=opt.echoes,fish=opt.fish,rope=True,sightsee=opt.detour))
   assert result['mainStoryComplete']
   if opt.checkpoint:opt.checkpoint.write_text(page.evaluate("localStorage.getItem('brinewake:save')"))
  if opt.sea:
   result=page.evaluate(voyage,dict(stages=['reef','keepsakes','bluff','tempest']))
   assert result['mainStoryComplete']
   print('All islands',result['clock'],flush=True)
  metrics=page.evaluate('deviceRun')
  assert metrics['unintendedKeys']==0 and not metrics['failures'] and metrics['actions']>20 and metrics['frames']>300
  runs[name]=round(result['clock'],1)
  page.wait_for_timeout(500)
  start()
  after=page.evaluate("window['brinewake:status']()")
  for key in ['finds','depth','works','brass','stormLens','east','west','rope']:
   assert after[key]==result[key],(key,after[key],result[key])
  if opt.sea:
   assert after['players'][0]['keepsake']==result['players'][0]['keepsake']
   saved=page.evaluate("JSON.parse(localStorage['brinewake:save'])")
   assert saved['relics']==31 and saved['seals']==7 and saved['nights'] and saved['squalls']
   print('Reloaded all five keepsakes, pups and watch and storm wins')
  print(metrics)
 except Exception as e:
  snap(page,'failed'+name)
  print(page.evaluate("window['brinewake:status']()"),page.evaluate("window.deviceRun"))
  print('FAIL',str(e)[:420],flush=True)
  runs[name]=False
 print(runs,flush=True)
 page.close()
browser.close();pw.stop()
assert all(runs.values()) and not errors,errors
