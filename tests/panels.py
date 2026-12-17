"""Both keepers can shop, swap, play, sail and travel independently."""
from browser import *
p=connect(debug=True)
status=lambda:p.evaluate("window['brinewake:status']()")
key=p.keyboard.press
key('Enter')
key('Enter',delay=670)
p.evaluate("""()=>{
 const {s}=testing
 s.mobs=[]
 Object.assign(s.players[1],{x:855,y:-790,zone:4})
 Object.assign(s.p,{fish:2,scrap:100,works:7,pip:7})
 document.querySelector('#notice').classList.remove('show')
}""")
p.wait_for_function('testing.view.split')
p.keyboard.down('a')
p.wait_for_timeout(150)
before=status()
key('o')
p.wait_for_timeout(320)
after=status()
assert after['clock']>before['clock']+.18
assert after['players'][0]['x']<before['players'][0]['x']-22
assert after['players'][1]['menu']=='pack' and after['screen']=='field'
p.keyboard.up('a')
key('i')
key('Enter')
assert [b['charm'] for b in status()['players']]==['Ember','Rime']
key('e');key('e')
assert [b['charm'] for b in status()['players']]==['Briar','Rime']
key('s');key('ArrowDown');key('ArrowDown')
print('Independent selections',[(b['menu'],b['selected']) for b in status()['players']])
assert 'Brew' in status()['players'][0]['selected']
assert 'Cook' in status()['players'][1]['selected']
key('Enter')
assert all(b['guard']==32 for b in status()['players'])
p.wait_for_timeout(140)
assert '1 fish' in p.locator('[data-player="0"] .details').inner_text()
key('Enter')
assert p.evaluate('testing.s.p.fish')==1
key('ArrowDown')
key('Enter')
assert status()['players'][1]['menu']=='catches'
key('Space')
key('m')
for w,h in [(1280,720),(844,390),(390,844),(960,540),(2560,1080),(1024,768)]:
 p.set_viewport_size(dict(width=w,height=h))
 snap(p,'panel'+str(w),360)
 assert p.evaluate("""()=>[...document.querySelectorAll('.personal')].every(el=>{
    const rows=el.querySelector('nav'),sheet=el.firstChild
    const selected=el.querySelector('.sel').getBoundingClientRect(),bounds=rows.getBoundingClientRect()
    return selected.height>=24&&selected.top>=bounds.top-1&&selected.bottom<=bounds.bottom+1&&sheet.scrollWidth<=sheet.clientWidth+1&&sheet.scrollHeight<=sheet.clientHeight+1
 })"""),(w,h)
key('Comma')
key('Comma')
assert status()['players'][0]['menu']=='map' and not status()['players'][1].get('menu')
key('m')
p.evaluate("""()=>{
 const {s,events}=testing
 Object.assign(s.players[0],{x:85,y:-21,zone:0})
 events([{type:'signal',x:855,y:-790,side:'east'}])
}""")
key('e');p.wait_for_timeout(230)
assert [b['menu'] for b in status()['players']]==['forge','signal'],status()
key('e')
p.wait_for_timeout(220)
assert status()['brass']==98
snap(p,'splitshop')
key('Enter')
key('Space')
p.wait_for_timeout(180)
assert not p.locator('.personal').count()
p.set_viewport_size(dict(width=1280,height=720))
key('p')
key('ArrowDown')
key('Enter')
p.wait_for_function('!testing.view.split',timeout=3000)
p.keyboard.press('Escape')
assert status()['screen']=='pause'
p.get_by_text('Play together',exact=True).last.click()
p.get_by_text('Split screen',exact=False).last.click()
p.keyboard.press('Escape')
p.keyboard.press('Escape')
p.wait_for_function('testing.view.split',timeout=4000)
key('i')
key('o')
assert len(p.locator('.personal').all())==2
snap(p,'twopacks')
p.evaluate("""()=>{
 const {s}=testing
 s.players[1].down=6
}""")
p.wait_for_timeout(180)
assert p.locator('.personal').count()==1
key('Escape')
assert p.locator('.personal').count()==0
print('Split navigation, independent choices, simultaneous actions, resizing and reunion passed')
browser.close();pw.stop();assert not errors,errors
