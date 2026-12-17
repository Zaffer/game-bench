"""Warm a full inventory and measure every sheet on screens from 320p to 4K."""
from browser import *
p=connect(960,540,False,True)
key=p.keyboard.press
def hook(route):
 r=route.fetch()
 route.fulfill(response=r,body=r.text()+"""
  window.menuCheck=()=>{const P=s.p
   Object.assign(P,{sighting:2,won:true,tide:2,east:true,west:true,open:[9,10,11,12,13,14,15,16,17],rune:3,
     scrap:285,fish:15,herbs:112,prism:true,gems:3,steel:7,lesson:2,tow:3,works:7,pip:7,follows:true,depth:4,lantern:true,arms:3,coat:3,glass:3,
     visited:Array.from({length:23},(_,i)=>i),relics:31,cloth:30,cups:3,dress:[6,0,0,0],equipped:{0:3},kills:1245})
   s.podium={results:[0,4,1,2,3].map((id,i)=>({id,time:57+i,cores:15+i})),hard:true,ids:[0,1,2,3]}
   const actions={pause,settings,reset,help:()=>help(pause),keyboard:()=>remap('keyboard',pause),pad:()=>remap('pad',pause),
     couch:()=>{const stored=controls.slots;controls.slots={pad0:0,pad1:1,pad2:2,pad3:3};together();controls.slots=stored},
     shared:()=>{const stored=controls.slots;controls.slots={second:1};map();controls.slots=stored},
     together,cup:()=>cupMenu(0),podium:()=>podium(0),map,south:()=>map(true),courses:()=>courses(0),passages:()=>passages(0),
     works:()=>works(0),dome:()=>observatory(0),glass:()=>greenhouse(0),journal,fox:()=>companion(0),catches,
     relics:()=>relicMenu(0),loft:()=>loft(0),cloth:()=>tryCloth(0,6),cabin:()=>cabin(pack),pack,
     spar:()=>practice(0),forge:()=>forge(0),signal:()=>signal('east'),ending,reunion:()=>reunion(0)}
   for(let [i,k] of entries(P).entries())actions['log'+i]=()=>{journal(i);navAction()}
   window.sheetTests=actions
   return Object.keys(actions)
  }
 """)
p.route('**/main.js',hook)
p.reload()
p.wait_for_selector('#mainMenu button')
key('Enter')
names=p.evaluate('menuCheck()')
print(len(names),'sheets')
sizes=[(960,540),(1280,720),(390,844),(844,390),(360,640),(768,1024),(640,360),(932,430),(812,375),(820,1180),(1440,900),(2560,1080),(3840,2160),(320,568),(568,320),(667,375),(915,412),(1024,576),(1180,820),(375,667),(430,932),(853,480),(740,360),(854,400),(820,520),(820,583),(700,700),(540,720)]
failure=0
for w,h in sizes:
 p.set_viewport_size(dict(width=w,height=h))
 checks=p.evaluate("""()=>{
 const result={}
 for(const [name,run] of Object.entries(sheetTests)){
   run()
   const el=document.querySelector('#modal .sheet')
   const rows=[...el.querySelectorAll('nav .row')]
   const horizontal=el.scrollWidth-el.clientWidth
   const vertical=el.scrollHeight-el.clientHeight
   const r=el.getBoundingClientRect()
   const clipped=rows.filter(b=>b.getBoundingClientRect().top<r.top||b.getBoundingClientRect().bottom>r.bottom+1)
   const overlap=rows.some(b=>b.scrollWidth-b.clientWidth>Math.max(2,innerHeight*.003))
   const small=rows.some(b=>b.getBoundingClientRect().height<27)
   const hidden=el.scrollTop>1
   if(horizontal>1||vertical>1||overlap||small||hidden)
     result[name]=[vertical,horizontal,clipped.length,Number(overlap),Number(small),Math.ceil(el.scrollTop)]
 }
 return result
}""")
 print(w,' '.join(n+'·'+str(d[0])+('x'+str(d[1]) if d[1]>1 else '')+('r'+str(d[2]) if d[2] else '')+('!' if any(d[3:]) else '') for n,d in checks.items()),flush=True)
 if '--passages' in sys.argv and w in (320,568,390):
  p.evaluate('sheetTests.passages()')
  snap(p,'routes'+str(w),120)
 for n,d in checks.items():
  if max(d)>1 or d[3] or d[4]:failure+=1
  if '--snap' in sys.argv and w in (320,568):
   p.evaluate('k=>sheetTests[k]()',n)
   snap(p,'bounds'+str(w)+n,70)
browser.close();pw.stop();assert not errors,errors
if '--strict' in sys.argv:assert not failure
