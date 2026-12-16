from browser import *
import argparse
args=argparse.ArgumentParser()
args.add_argument('--resolution',default='3840x2160')
args.add_argument('--test',default='live')
args.add_argument('--rounds',default=5,type=int)
args.add_argument('--interval',default=100,type=int)
opt=args.parse_args()
driver=Path(__file__).with_name('controller.js').read_text()
results=[]
for resolution in opt.resolution.split(','):
 w,h=map(int,resolution.split('x'))
 for css in opt.test.split(','):
  p=connect(w,h,False,True)
  if css=='flat':p.add_style_tag(content='#modal{backdrop-filter:none!important}')
  if css=='blur':p.add_style_tag(content='#modal{backdrop-filter:blur(4px)!important}')
  p.evaluate(driver,'pad')
  p.evaluate("padDriver.tap('Enter')")
  p.wait_for_function('!!testing.s')
  p.wait_for_timeout(800)
  stats=p.evaluate("""async config=>{
    const {s,view}=testing,pad=padDriver
    Object.assign(s.players[0],{x:67,y:-48})
    view.init=false
    const timeout=ms=>new Promise(res=>setTimeout(res,ms))
    await timeout(260)
    const controls=testing.controls, poll=controls.poll.bind(controls)
    let times=[],stamps=[],outstanding=[],delays=[],attempts=[],misses=0
    controls.poll=()=>{
      const t=performance.now()
      poll()
      if(!outstanding.length)return
      const action=outstanding.shift(),last=performance.now()
      attempts.push([action.key,Math.round(last-action.t),testing.screen,document.querySelector('#modal .sel')?.textContent])
      delays.push(last-action.t)
      if(outstanding.length){misses+=outstanding.length;outstanding=[]}
    }
    let frameTime=performance.now()
    const raf=()=>{
      const t=performance.now()
      times.push(t-frameTime)
      frameTime=t
      requestAnimationFrame(raf)
    }
    requestAnimationFrame(raf)
    const tap=async (key,ms=config.interval)=>{
      outstanding.push({key,t:performance.now()})
      pad.tap(key);await timeout(ms)
    }
    let lost=0
    for(let j=0;j<config.rounds;j++){
      s.p.scrap=100;s.p.arms=0;s.p.glass=0;s.p.coat=0
      await tap('KeyE',245)
      if(testing.screen!=='forge'){lost++;testing.resume();await timeout(320);continue}
      for(let rank=0;rank<3;rank++){
        for(let slot=0;slot<3;slot++){
          await tap('Enter',140)
          await tap('ArrowDown')
        }
        await tap('ArrowDown')
      }
      await tap('Escape',280)
      if(testing.screen||s.p.arms+s.p.coat+s.p.glass!==9){
        lost++
        stamps.push([s.p.arms,s.p.coat,s.p.glass,testing.screen])
        testing.resume()
        await timeout(320)
      }
    }
    function pct(list){
      list.sort((a,b)=>a-b)
      return [list.length,...[.5,.95,.99,1].map(p=>Math.round(list[Math.floor((list.length-1)*p)]*10)*.1).map(n=>+n.toFixed(1))]
    }
    return {lost,misses,stamps,frame:pct(times),poll:pct(delays),long:attempts.filter(a=>a[1]>85).slice(0,3)}
  }""",dict(rounds=opt.rounds,interval=opt.interval))
  print(resolution,css,stats,flush=True)
  if css=="live":assert not stats["lost"] and not stats["misses"],stats
  results.append(stats)
  p.close()
browser.close();pw.stop()
assert not errors,errors
