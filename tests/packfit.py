"""Whole pack under resize with completed inventory."""
from browser import *
p=connect(1280,720,False,True)
key=p.keyboard.press
key('Enter')
p.evaluate("""()=>{
 const {s}=testing
 Object.assign(s.p,{won:true,tide:2,east:true,west:true,open:[9,10,11,12,13,14,15,16,17],rune:3,
  scrap:285,fish:15,herbs:112,prism:true,gems:3,steel:7,works:7,pip:7,follows:true,depth:4,lantern:true,arms:3,coat:3,glass:3,
  visited:[0,1,2,4,5,6,19],relics:31,cloth:30,cups:3,dress:[6,0,0,0],equipped:{0:3},kills:1245})
}""")
key('i')
p.wait_for_timeout(160)
el=p.locator('#modal .pack')
assert p.locator('#modal .row').count()==9
sizes=[(w,h) for w,h in [(320,568),(360,640),(375,667),(390,844),(424,910),(393,873),(480,854),(540,720),
 (568,320),(640,360),(720,405),(812,375),(1024,514),(932,430),(1280,540),(1920,1080),(1024,768),(1366,768),
 (768,1024),(820,1180),(860,430),(900,900),(960,540),(1280,720),(3440,1440),(3840,2160)]]
sizes+=[(w,h) for w in [360,405,572] for h in range(640,900,16)]
sizes+=[(int(h*1.8),h) for h in range(360,651,12)]
sizes+=[(w,800) for w in range(576,900,24)]
fail=[]
for i,(w,h) in enumerate(sizes):
 p.set_viewport_size(dict(width=w,height=h))
 bounds=el.evaluate("""el=>{
  const r=el.getBoundingClientRect()
  const rows=[...el.querySelectorAll('.row')].map(b=>b.getBoundingClientRect())
  const img=el.querySelector('canvas').getBoundingClientRect()
  return {left:r.x,right:innerWidth-r.right,fromTop:r.y,under:innerHeight-r.bottom,
    clipped:Math.round(el.scrollHeight-el.clientHeight),lost:Math.round(el.scrollWidth-el.clientWidth),
    button:Math.round(Math.min(...rows.map(r=>r.height))),img:Math.round(img.height)}
 }""")
 if max(bounds['clipped'],bounds['lost'])>1 or min(bounds.values())<-1 or bounds['button']<28:
  fail.append((w,h,bounds['clipped'],bounds['lost'],bounds['button']))
 if i<26 or fail and fail[-1][:2]==(w,h) and len(fail)<5:snap(p,'fit'+str(w)+'x'+str(h),40)
print(len(sizes),'sizes. Exceptions',len(fail),fail[:40])
browser.close();pw.stop();assert not errors,errors
assert not fail
