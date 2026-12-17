"""Render the game's own effects to a stereo stem with offline Web Audio."""
import sys,base64,json
from pathlib import Path
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'tests'))
from browser import *
out=Path('/tmp/wake')
shots=dict(lost=4,edda=4,road=2,fox=2,bell=2,chime=2,cup=2,fishing=2,duel=2,ray=4,forge=2,abbey=2,boss=2,chain=3,lights=3)
p=browser.new_page(service_workers='block')
p.route('**/main.js',lambda r:r.fulfill(body='',content_type='text/javascript'))
p.goto(BASE)
js=(here.parent/'dist/sound.js').read_text()
js=js.replace('export const audio','const audio').replace('const t=ctx.currentTime;','const t=clock;').replace('  schedule();\n  setInterval(schedule,55);','  lowpass.frequency.value=16000;').replace('if(window.requestIdleCallback) window.requestIdleCallback(addReverb,{timeout:450});','if(true) addReverb();')
events=[[.27,'whistle',.16],[2.25,'ferry',-.25],[4.02,'bellLight',0],[8.3,'yip',-.35],[16.04,'canvas',-.45],[17.3,'signalHorn',.49],[22,'thunder',-.3],[25.1,'thunder',.3],[33.98,'release',0],[35.13,'whistle',-.18],[36.4,'reply',.15],[38,'bell',0],[40,'gull',.37]]
t=0
for name,duration in shots.items():
 for f,k,x in json.loads((out/(name+'.json')).read_text()):
  if k in ('danger','step','hurt','thunder') and name!='boss':continue
  events.append([t+f/60,k,x])
 t+=duration
p.evaluate('async events=>{let clock=0;'+js+"""
ctx=new OfflineAudioContext(2,44*48000,48000)
initialize()
for(let [t,k,x] of events){clock=t;play(k,x)}
let b=await ctx.startRendering()
let pcm=new Float32Array(b.length*2)
for(let j=0;j<2;j++){
const c=b.getChannelData(j)
for(let i=0;i<b.length;i++)pcm[2*i+j]=c[i]
}
window.pcm=new Uint8Array(pcm.buffer)
}""",sorted(events))
with (out/'fx.f32').open('wb') as h:
 for n in range(0,44*48000*8,32768):
  h.write(base64.b64decode(p.evaluate('n=>btoa(String.fromCharCode(...pcm.subarray(n,n+32768)))',n)))
browser.close()
pw.stop()
