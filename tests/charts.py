"""Cartography reference images for eight layouts, labels and discovery states."""
from browser import *
p=connect(debug=True)
p.keyboard.press('Enter')
p.wait_for_timeout(500)
p.evaluate("""async()=>{
 const {s,view}=testing
 const {boxes}=await import('./salvage.js')
 s.mobs=[]
 window.go=(x,y)=>{Object.assign(s.players[0],{x,y});view.init=false}
 Object.assign(s.p,{tide:2,east:true,west:true,visited:Array.from({length:13},(_,i)=>i)})
 window.locate=i=>{
   let f=boxes[i]
   go(f.x+52,f.y+91)
 }
}""")
prefix=sys.argv[1] if len(sys.argv)>1 else 'chart'
if '--boxes' in sys.argv:
 for i in range(9):
  p.evaluate(f'locate({i})')
  snap(p,prefix+'box'+str(i),360)
def check(id,stage):
 p.keyboard.press('m')
 p.wait_for_timeout(125)
 labels=p.evaluate("""()=>{
  const map=document.querySelector('#modal .chart')
  const rows=[...map.querySelectorAll('text,.symbol')]
  const overlapping=[]
  const M=map.getBoundingClientRect()
  const size=[]
  for(let i=0;i<rows.length;i++){
    const a=rows[i].getBoundingClientRect()
    const title=k=>rows[k].textContent||rows[k].getAttribute('class')
    if(a.left<M.left||a.top<M.top||a.right>M.right||a.bottom>M.bottom)overlapping.push(['edge',title(i)])
    if(rows[i].textContent)size.push(a.height)
    for(let j=0;j<i;j++){
      const b=rows[j].getBoundingClientRect()
      if(b.left<a.right&&b.right>a.left&&b.bottom>a.top&&b.top<a.bottom)overlapping.push([title(j),title(i)])
    }
  }
  return [Math.round(Math.min(...size)*10)/10,overlapping]
 }""")
 print(id,stage,labels)
 snap(p,prefix+str(id)+stage,40)
 p.keyboard.press('Escape')
 if '--strict' in sys.argv:assert not labels[1]
for w,h in [(1280,720),(390,844),(844,390),(360,640),(2560,1080),(3840,2160),(768,1024),(1024,768)]:
 p.set_viewport_size(dict(width=w,height=h))
 p.evaluate('go(0,45);testing.s.p.open=[]')
 check(w,'coast')
 p.evaluate('go(0,-3240);testing.s.p.open=[14];testing.s.p.gems=0;testing.s.p.prism=false;testing.s.p.beams=[2,3,3,0]')
 check(w,'cave')
 if w==1280:
  p.evaluate('go(0,-4180);testing.s.p.gems=1;testing.s.p.beams=[3,0,3,0]')
  check(w,'half')
  p.evaluate('go(0,-4595);testing.s.p.gems=3;testing.s.p.prism=true;testing.s.p.beams=[3,0,2,3]')
  check(w,'full')
 if '--brief' in sys.argv:break
browser.close();pw.stop();assert not errors,errors
