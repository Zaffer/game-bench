"""Four virtual controllers simultaneously manipulating real menus."""
from browser import *
p=connect(1920,1080,False,True)
p.evaluate("""()=>{
 const pads=window.pads=[]
 for(let i=0;i<4;i++)pads.push({mapping:'standard',index:i,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false})),connected:true})
 Object.defineProperty(navigator,'getGamepads',{value:()=>pads})
}""")
def tap(*ids):
 p.evaluate('(ids)=>ids.forEach((b,i)=>{if(b>=0)pads[i].buttons[b].pressed=true})',ids)
 p.wait_for_timeout(125)
 p.evaluate('pads.forEach(d=>d.buttons.forEach(b=>b.pressed=false))')
 p.wait_for_timeout(100)
def players():
 return p.evaluate("window['brinewake:status']().players")
tap(0)
tap(-1,9,9,9)
assert len(players())==4
p.evaluate("""()=>{
 testing.opt.split=true
 Object.assign(testing.s.p,{works:7,fish:1,scrap:12,visited:[0,2,4,7,8,9,10],pip:7})
 document.querySelector('#notice').classList.remove('show')
}""")
tap(12,8,12,8)
assert [b.get('menu') for b in players()]==['pack','map','pack','map']
tap(0,13,13,12)
tap(0,13,13,0)
assert players()[0]['charm']=='Briar'
assert players()[3]['menu']=='passages'
p.evaluate('pads[2].axes[1]=1')
p.wait_for_timeout(420)
assert players()[2]['selected'].startswith('Fishing')
p.evaluate('pads[2].axes[1]=0')
tap(13,0,0,13)
assert players()[1]['menu']=='passages' and players()[2]['menu']=='catches'
for w,h in [(1920,1080),(3840,2160),(1280,720),(928,522),(768,1024),(3440,1440)]:
 p.set_viewport_size(dict(width=w,height=h))
 snap(p,'quadpanels'+str(w),320)
 for i in range(4):
  rect=p.evaluate("""i=>{
  const el=document.querySelector('[data-player="'+i+'"]')
  const sheet=el.firstChild,nav=el.querySelector('nav'),b=el.querySelector('.sel').getBoundingClientRect(),r=nav.getBoundingClientRect()
  return [nav.clientHeight,sheet.scrollWidth-sheet.clientWidth,sheet.scrollHeight-sheet.clientHeight,r.bottom-b.bottom,b.top-r.top]
 }""",i)
  assert rect[0]>=22 and max(rect[1:3])<=1 and min(rect[3:])>=-1,(i,w,rect)
tap(1,1,1,1)
tap(-1,1,1,1)
assert not any(b.get('menu') for b in players())
p.evaluate('pads.forEach((a,i)=>a.axes[0]=.9)')
p.wait_for_timeout(380)
assert all(b['x']>12 for b in players())
p.evaluate('pads.forEach(a=>a.axes[0]=0)')
tap(8,8,8,8)
p.evaluate('pads.pop()')
p.wait_for_timeout(250)
assert len(players())==3 and all(b.get('menu')=='map' for b in players())
print('Three left after a disconnect',[(b['menu'] if 'menu' in b else '-') for b in players()])
print('Passed through 4 player controller menus and stick inputs')
browser.close();pw.stop();assert not errors,errors
