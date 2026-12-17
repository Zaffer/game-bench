"""Exercise the whole collection, in-screen item inspection and saved reward."""
from browser import *
p=connect(debug=True)
key=p.keyboard.press
status=lambda:p.evaluate("window['brinewake:status']()")
def openbook():
 key('i')
 p.locator('#modal').get_by_text("Lio’s cabin").click()
 assert status()['screen']=='cabin'
key('Enter')
openbook()
snap(p,'bookstart')
assert 'Foxwood' in p.locator('#modal h3').inner_text()
key('Escape');key('Escape')
p.evaluate("""async()=>{
 let {s}=testing
 const {boxes}=await import('./salvage.js')
 window.boxes=boxes
 s.mobs=[];Object.assign(s.p,{west:true,east:true,tide:2})
}""")
for i in range(9):
 p.evaluate("""i=>{const {x,y}=boxes[i];Object.assign(testing.s.players[0],{x,y:y+24})}""",i)
 p.wait_for_timeout(180)
 key('e')
 snap(p,'find'+str(i),350)
 assert len(status()['finds'])==i+1
 if i==3:
  openbook()
  snap(p,'bookhalf')
  assert 'Our first summer' in p.locator('#modal h3').inner_text()
  key('Escape');key('Escape')
openbook()
assert 'Edda' in p.locator('#modal h3').inner_text()
key('ArrowRight')
assert 'Red mitten' in p.locator('#modal h3').inner_text()
for i in range(9):
 label=p.locator('#modal h3').inner_text()
 assert label==status()['finds'][i]
 key('Enter')
for w,h in [(1280,720),(390,844),(844,390),(360,640),(1366,768),(1920,1080),(1600,660),(740,370),(960,540),(1024,768),(3840,2160)]:
 p.set_viewport_size(dict(width=w,height=h))
 p.locator('#modal .shelf button').nth(7).click()
 key('ArrowRight')
 snap(p,'cabin-ui'+str(w),220)
 dims=p.evaluate("""()=>{
   const sheet=document.querySelector('.sheet.cabin'),item=sheet.querySelector('nav button')
   return [sheet.scrollWidth-sheet.clientWidth,sheet.scrollHeight-sheet.clientHeight,Math.round(item.getBoundingClientRect().height)]
 }""")
 print(w,h,dims)
 assert dims[0]<2 and dims[2]>=23
 assert 'Edda' in p.locator('#modal h3').inner_text()
p.set_viewport_size(dict(width=1280,height=720))
key('Escape')
for i in range(3):key('Enter')
assert status()['players'][0]['charm']=='Anchor'
key('Escape')
p.reload()
p.wait_for_selector('#mainMenu button')
key('Enter')
assert len(status()['finds'])==9
assert status()['players'][0]['charm']=='Anchor'
p.evaluate("""()=>{
 let {s}=testing
 s.mobs=s.mobs.slice(0,3)
 for(const [j,m] of s.mobs.entries()){
   const x=101+j*8,y=16+j*51
   Object.assign(m,{x,y,homeX:x,homeY:y,state:'stun',timer:10})
 }
}""")
key('k')
p.wait_for_function('testing.s.eddies?.length===1',timeout=3000)
snap(p,'dropanchor',410)
p.wait_for_timeout(1400)
assert not p.evaluate('testing.s.eddies.length')
p.evaluate("""()=>{testing.s.mobs=[];testing.opt.split=true}""")
key('Enter',delay=690)
key('o');key('i')
for i in range(2):p.locator(f'[data-player="{i}"]').get_by_text('Lio’s cabin').click()
key('e');key('Enter');key('Enter')
for w,h in [(1280,720),(768,1024),(740,370),(390,844)]:
 p.set_viewport_size(dict(width=w,height=h))
 snap(p,'twocabins'+str(w))
 assert len(set(p.locator('.personal h3').all_text_contents()))==2
 assert p.evaluate('''()=>[...document.querySelectorAll('.personal')].every(p=>{
    const r=p.getBoundingClientRect(),q=p.querySelector('.sheet').getBoundingClientRect()
    return r.left<=q.left&&r.right>=q.right&&r.top<=q.top&&r.bottom>=q.bottom
 })'''),w
key('Space');key('Comma')
assert all(a['menu']=='pack' for a in status()['players'])
browser.close();pw.stop();assert not errors,errors
