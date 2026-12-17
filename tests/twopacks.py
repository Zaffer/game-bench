"""Shared pack descriptions and boosts should stay visible together on couch screens."""
from browser import *
p=connect(1280,720,False,True)
key=p.keyboard.press
key('Enter')
key('Enter',delay=680)
p.evaluate("""()=>{
 const {s}=testing
 s.mobs=[]
 Object.assign(s.p,{west:true,tide:1,open:[9,10],scrap:42,fish:0,prism:true,gems:1,
    pip:7,arms:2,coat:1,glass:1,visited:[0,2,4,7],kills:24})
}""")
key('i');key('o')
p.wait_for_timeout(220)
key('e');key('s')
p.wait_for_timeout(160)
assert 'Rime' in p.locator('[data-player="0"] .runeLine').inner_text()
assert 'Brew' in p.locator('[data-player="0"] .row.sel').inner_text()
bad=[]
def inspect(mode):
 for w,h in [(1280,720),(960,540),(1024,768),(1440,900),(1366,768),(1920,1080),(3440,1440),(3840,2160),(820,1180),(768,1024),(900,900),(928,522),(1250,590),(844,390),(390,844),(360,640),(640,360)]:
  p.set_viewport_size(dict(width=w,height=h))
  p.wait_for_timeout(85)
  pairs=p.evaluate("""()=>[...document.querySelectorAll('.personal')].map(section=>{
   const d=section.querySelector('.details'),n=section.querySelector('nav'),r=d.querySelector('.runeLine')
   const cap=section.querySelector('.keyLine')
   return [d.scrollHeight-d.clientHeight,n.scrollHeight-n.clientHeight,Math.ceil(r.getBoundingClientRect().bottom-d.getBoundingClientRect().bottom),cap.innerText.includes('Read')]
  })""")
  if any(max(row[0],row[2])>1 or h>=500 and w>=760 and row[1]>1 for row in pairs):
   print(w,h,mode,pairs,flush=True)
   bad.append([w,h,mode,pairs])
  if w in [1280,768,844,390,960]:snap(p,mode+'pair'+str(w),50)
inspect('lens')
key('Space');key(',');p.wait_for_timeout(150)
p.evaluate("""()=>{Object.assign(testing.s.p,{won:true,tide:2,east:true,relics:31,gems:3,steel:7,works:7,lantern:true,
    equipped:{0:3,1:4},open:[9,10,11,12,13,14,15,16,17],scrap:285,fish:15,herbs:112,dress:[6,0,0,0]})}""")
key('i');key('o')
p.wait_for_timeout(210)
inspect('full')
browser.close();pw.stop()
print('Cropped pack pairs',len(bad),errors)
assert not errors,errors
if '--strict' in sys.argv:assert not bad,bad[:2]
