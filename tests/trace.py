from browser import *
import argparse,json,statistics
from collections import Counter
args=argparse.ArgumentParser()
args.add_argument('--cpu',type=float,default=1)
args.add_argument('--width',type=int,default=1280)
args.add_argument('--height',type=int,default=720)
args.add_argument('--cave',action='store_true')
args.add_argument('--sea',action='store_true')
args.add_argument('--rope',action='store_true')
args.add_argument('--echoes',type=int,default=0)
args.add_argument('--cycles',type=int,default=1)
args.add_argument('--continuous',action='store_true')
args.add_argument('--label',default='profile')
opt=args.parse_args()
page=connect(opt.width,opt.height,False,True)
page.on('console',lambda m:print(m.text.split('{')[0],json.loads(m.text[m.text.index('{'):])['clock'],flush=True) if m.text.startswith(('Pilot','Sea')) else None)
cdp=page.context.new_cdp_session(page)
if opt.cpu>1:cdp.send('Emulation.setCPUThrottlingRate',dict(rate=opt.cpu))
pilot=Path(__file__).with_name('pilot.js').read_text()
voyage=Path(__file__).with_name('voyage.js').read_text()
def monitor():
 page.evaluate("""()=>{
 if(window.samples){window.samples.length=window.delays.length=0;return}
 const view=testing.view,draw=view.frame.bind(view)
 const records=window.samples=[],pending=[],delays=window.delays=[]
 let last=0,tide,old={},before=0,current=0
 window.addEventListener('keydown',e=>{
  if(testing.screen||!testing.s)return
  const p=testing.s.players[0]
  if(['KeyW','KeyS','KeyA','KeyD'].includes(e.code)&&!p.dash)pending.push({x:p.x,y:p.y,t:performance.now()})
 })
 view.frame=(s,ids,dt,opt)=>{
   before=performance.now()
   let x=s.players[0].x,y=s.players[0].y
   const moved=Math.hypot(x-old.x,y-old.y)
   const event=!last?'first':tide!==s.p.tide?'tide':moved>200?'travel':s.storm?'ray':s.watch?'moths':s.players[0].boat?'sailing':s.beach?'reef':s.trial?'warden':s.angler?'angler':s.west?'watch':s.mobs.some(m=>m.state!=='idle')?'combat':moved>0?'walk':'idle'
   draw(s,ids,dt,opt)
   const done=performance.now()
   if(last)records.push([Math.round(s.t*100)/100,+((done-before).toFixed(2)),Math.round((before-last)*10)/10,event,Math.round(x),Math.round(y)])
   while(pending.length>0){
     const press=pending[0]
     if(press.x===x&&press.y===y&&done-press.t<80)break
     pending.shift()
     if(done-press.t<250&&moved>0)delays.push(done-press.t)
   }
   tide=s.p.tide;last=before;old={x,y}
 }
}""")
def stats(data):
 if not data:return []
 data=sorted(data)
 return [len(data)]+[round(data[int(f*(len(data)-1))],1) for f in [.5,.95,.99,1]]
def report(iteration):
 data=page.evaluate("samples")
 times=page.evaluate("delays")
 print('Count, median, P95, P99, max ms')
 print('Draw',stats([a[1] for a in data]),' input to next moving draw',stats(times))
 gaps=[a[2] for a in data if a[2]<200]
 print('Active interval (<200ms)',stats(gaps),'fps',round(1000/statistics.mean(gaps),1))
 print('Draws over 12ms',Counter(a[3] for a in data if a[1]>12))
 print('Slowest draws',sorted(data,key=lambda a:a[1])[-5:])
 cdp.send('HeapProfiler.collectGarbage')
 page.evaluate("samples.length=delays.length=0")
 cdp.send('HeapProfiler.collectGarbage')
 print('After GC',cdp.send('Runtime.getHeapUsage'),'DOM',cdp.send('Memory.getDOMCounters'),flush=True)
 path=Path('/tmp')/('brine-'+opt.label+'-'+str(iteration)+'.json')
 path.write_text(json.dumps([data,times]))
for i in range(opt.cycles):
 monitor()
 if i:
  page.locator('#mainMenu').get_by_text('Settings',exact=True).click()
  page.get_by_text('New journey',exact=True).click()
  page.get_by_text('Erase & begin',exact=False).click()
 try:
  result=page.evaluate(pilot,dict(eastFirst=bool(i%2),cave=opt.cave,rope=opt.rope,echoes=opt.echoes))
  print('Chapter complete',i+1,result['clock'],flush=True)
  assert result['mainStoryComplete']
  if opt.sea:
   report(str(i)+'-chapter')
   result=page.evaluate(voyage,dict(stages=['reef','keepsakes','bluff','tempest']))
   assert result['mainStoryComplete']
   print('All islands',result['clock'],flush=True)
 finally:report(i)
 if i+1<opt.cycles:
  if opt.continuous:
   page.keyboard.press('Escape')
   page.get_by_text('Save & title',exact=True).click()
  else:page.reload()
  page.wait_for_selector('#mainMenu button')
browser.close();pw.stop();assert not errors,errors
