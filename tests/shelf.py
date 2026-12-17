"""Inspect full-progress personal menus, all selections, rotation and live trade."""
from browser import *
p=connect(1280,720,False,True)
def hook(route):
 r=route.fetch()
 route.fulfill(response=r,body=r.text()+"""
 window.setupPersonal=()=>{
    const P=s.p
    Object.assign(P,{won:true,tide:2,east:true,west:true,open:[9,10,11,12,13,14,15,16,17],rune:3,
       scrap:285,fish:15,herbs:112,prism:true,gems:3,steel:7,works:7,pip:7,follows:true,depth:4,lantern:true,arms:3,coat:3,glass:3,
       visited:Array.from({length:23},(_,i)=>i),relics:31,cloth:30,cups:3,dress:[6,0,0,0],equipped:{0:3},kills:1245})
    s.podium={results:[0,4,1,2,3].map((id,i)=>({id,time:57+i,cores:15+i})),hard:true,ids:[0,1,2,3]}
    s.mobs=[]
    controls.api.join('second')
    field(1,()=>pack())
    window.layoutCheck=()=>{
      let outcomes={}
      const actions={cup:()=>cupMenu(0),podium:()=>podium(0),map,south:()=>map(true),courses:()=>courses(0),passages:()=>passages(0),
         works:()=>works(0),dome:()=>observatory(0),glass:()=>greenhouse(0),fox:()=>companion(0),catches,
         relics:()=>relicMenu(0),loft:()=>loft(0),cloth:()=>tryCloth(0,6),cabin:()=>cabin(pack),pack,
         spar:()=>practice(0),forge:()=>forge(0),signal:()=>signal('east'),reunion:()=>reunion(0)}
      for(let [key,fn] of Object.entries(actions)){
        field(0,fn)
        const p=panels.get(0),el=p.el.firstChild
        let wrong=0,clipped=0,tooWide=0,miss=0
        const pass=()=>panels.update(s,view,performance.now())
        pass()
        for(let i=0;i<p.rows.length;i++){
          panels.select(p,i,false);pass()
          const sel=p.rows[i],r=sel.getBoundingClientRect(),f=p.nav.getBoundingClientRect()
          if(r.top<f.top-1||r.bottom>f.bottom+1)clipped++
          if(sel.scrollWidth-sel.clientWidth>2)tooWide++
          if((p.nav.scrollHeight-p.nav.clientHeight>2)&&!p.counter.textContent.includes(i+1+' / '+p.items.length))wrong++
          if(r.height<20)miss++
        }
        const d=[el.scrollHeight-el.clientHeight,el.scrollWidth-el.clientWidth,clipped,tooWide,wrong,miss]
        if(d.some((x,i)=>x>(i<2?1:0)))outcomes[key]=d
      }
      field(0,()=>passages(0))
      return outcomes
    }
 }
 """)
p.route('**/main.js',hook)
p.reload()
p.wait_for_selector('#mainMenu button')
p.keyboard.press('Enter')
p.evaluate('setupPersonal()')
p.wait_for_selector('.personal .pack')
bad=[]
for w,h in [(1280,720),(928,522),(768,1024),(390,844),(320,568),(360,640),(844,390),(667,375),(1024,768),(1920,1080),(2560,1080),(3840,2160),(740,360),(540,720),(640,360),(568,320)]:
 p.set_viewport_size(dict(width=w,height=h))
 p.wait_for_timeout(115)
 results=p.evaluate('layoutCheck()')
 if results:
  bad.append((w,results))
  print(w,results,flush=True)
 if w in [1280,390,844,320,667,568]:
  snap(p,'shelf'+str(w),80)
p.keyboard.press('w')
p.wait_for_timeout(160)
assert '↑' in p.locator('[data-player="0"] .badgeLine small').inner_text()
p.keyboard.press('s')
p.wait_for_timeout(160)
assert '↓' in p.locator('[data-player="0"] .badgeLine small').inner_text()
browser.close();pw.stop()
print('Menu geometries with violations',len(bad),errors)
assert not errors
if '--strict' in sys.argv:assert not bad,bad[:2]
