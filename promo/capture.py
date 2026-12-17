"""Shoot on an isolated temporary stage. All camera edits are in memory."""
import sys,base64,json
from pathlib import Path
from PIL import Image,ImageDraw
from io import BytesIO
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'tests'))
from browser import *
out=Path('/tmp/wake')
out.mkdir(exist_ok=True)
shots=dict(lost=4,edda=4,road=2,fox=2,bell=2,chime=2,cup=2,fishing=2,duel=2,ray=4,forge=2,abbey=2,boss=2,chain=3,lights=3)
p=browser.new_page(viewport={'width':1920,'height':1080},service_workers='block')
p.on('pageerror',lambda e: print(e))
def director(route):
 js=(here.parent/'dist/render.js').read_text()
 js=js.replace("if(racing(a))bearing","if(false)bearing")
 js=js.replace('w=round(w*this.scale);h=round(h*this.scale)','w=window.width;h=round(w*9/16)')
 js=js.replace('const shake=opt.shake','if(window.camera)[this.cx,this.cy]=window.camera;const shake=opt.shake')
 js=js.replace('for(let {x,y,id} of labels)','for(let {x,y,id} of [])').replace('if(!keeper&&p.max','if(false&&p.max').replace("if(f.type==='hit'&&f.n)","if(false)").replace('function mark(g,x,y,t,color){','function mark(g,x,y,t,color){return;')
 route.fulfill(body=js,content_type='text/javascript')
p.route('**/render.js',director)
p.route('**/main.js',lambda r:r.fulfill(body='',content_type='text/javascript'))
p.goto(BASE)
p.evaluate((here/'shots.js').read_text())
p.wait_for_timeout(1100)
crest=p.evaluate("""async()=>{let svg=document.querySelector('#crest').cloneNode(true)
svg.setAttribute('width',1200);svg.setAttribute('height',264)
let im=new Image();im.src='data:image/svg+xml,'+encodeURIComponent(new XMLSerializer().serializeToString(svg).replaceAll('currentColor','#ffd281'))
await im.decode()
let c=document.createElement('canvas');c.width=1200;c.height=264;c.getContext('2d').drawImage(im,0,0)
return c.toDataURL().split(',')[1]}""")
(out/'crest.png').write_bytes(base64.b64decode(crest))
skip=30 if 'preview' in sys.argv else 1
events=[]
for name,length in shots.items():
 if len(sys.argv)>1 and not 'preview' in sys.argv and name not in sys.argv:continue
 print(name,flush=True)
 p.evaluate("name=>{window.foley=[];shot(name)}",name)
 for start in range(0,length*60,30):
  batch=p.evaluate("n=>nextFrames(30/n,n)",skip)
  for i,b in enumerate(batch):
   (out/f'{name}{start+i*skip:03}.png').write_bytes(base64.b64decode(b))
 fx=p.evaluate('foley')
 (out/(name+'.json')).write_text(json.dumps(fx))
 if skip>1:print(' '.join(str(f)+k for f,k,x in fx if k not in ['step','wake','hit']))
board=Image.new('RGB',(320*4,180*len(shots)))
for j,(name,duration) in enumerate(shots.items()):
 for i in range(4):
  im=Image.open(out/f'{name}{30*i*(2 if duration==4 else 1):03}.png')
  board.paste(im.resize((320,180)),(320*i,180*j))
board.save(out/'board.jpg',quality=92)
browser.close()
pw.stop()
