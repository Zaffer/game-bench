"""Readability on the shared screen and in small menus at full progress."""
from browser import *
p=connect(960,540,False,True)
key=p.keyboard.press
key('Enter')
key('Escape');key('Escape')
p.wait_for_timeout(500)
p.evaluate("""async()=>{
 const {s,view}=testing
 Object.defineProperty(navigator,"getGamepads",{value:()=>Array.from({length:4},(_,index)=>({index,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false})),connected:true,mapping:"standard"}))})
 const {ore,dome}=await import('./world.js')
 const {columns,sun,stargaze}=await import('./watch.js')
 s.mobs=[]
 const a=s.players[0]
 Object.assign(s.p,{won:true,tide:2,west:true,east:true,depth:1,arms:3,coat:3,glass:3,pip:7,follows:true,lantern:true,works:7,dress:[6,0,0,0],cups:1,open:[9,10,11,12,13,14,15,16,17],rune:3,equipped:{0:3},visited:[0,1,2,4,5,6,19],relics:31})
 window.gem=i=>{Object.assign(a,{x:ore[i].x+55,y:ore[i].y+73});view.init=false}
 window.bluff=n=>{
   const {s,opt,controls}=testing
   Object.assign(a,{x:dome.x,y:dome.y+51,zone:19})
   s.watch=null
   stargaze(s,a)
   Object.assign(s.watch,{live:1,swarm:[{at:s.t+99,x:-1540,y:2190}],slots:[1,2,1,2,0],empty:0})
   controls.slots={second:1}
   for(let i=0;i<n;i++){
     const {x,y}=columns[i]
     s.players[i]={...a,x,y,id:i,zone:19}
     if(i>=2)controls.slots['pad'+i]=i
   }
   s.players.length=n
   view.init=false
   s.events=[]
 }
}""")
prefix=sys.argv[1] if len(sys.argv)>1 else 'fld'
def image(name):snap(p,prefix+name,300)
for i in range(2):
 p.evaluate(f'gem({i})')
 image('gem'+str(i))
p.evaluate('testing.s.p.gems=3;testing.s.p.prism=true')
image('geode')
p.evaluate("Object.assign(testing.s.players[0],{x:0,y:35,zone:0});testing.view.init=false")
for w,h in [(960,540),(1280,720),(390,844),(375,812),(412,750),(412,860),(412,729),(844,390),(667,375),(740,360),(932,430),(812,375),(360,640),(768,1024),(2560,1080),(3840,2160)]:
 p.set_viewport_size(dict(width=w,height=h))
 for k,name in [('i','pack'),('m','map')]:
  key(k)
  p.wait_for_timeout(135)
  dims=p.locator('#modal .sheet').evaluate('el=>[el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight,el.scrollTop]')
  print(name,w,dims)
  if '--strict' in sys.argv or name=='map':assert max(dims)<=2
  if w in [960,390,844] or max(dims)>2:image(name+str(w))
  key('Escape')
p.set_viewport_size(dict(width=960,height=540))
key('Enter',delay=660)
for n in [2,4]:
 for w,h in [(960,540),(1280,720),(844,390)]:
  p.set_viewport_size(dict(width=w,height=h))
  p.evaluate(f'bluff({n})')
  image('bluff'+str(n)+'_'+str(w))
print(errors[:2])
browser.close();pw.stop();assert not errors,errors
