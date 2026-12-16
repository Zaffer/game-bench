from browser import *
p=connect(debug=True)
p.keyboard.press('Enter')
p.keyboard.press('Enter',delay=680)
p.evaluate("""()=>{
  const {s}=testing
  s.mobs=[];s.east=1;s.beat=4;s.west=1;s.waveTime=17
  document.getElementById('prologue').hidden=true
  Object.assign(s.players[0],{x:-855,y:-738,zone:2})
  Object.assign(s.players[1],{x:855,y:-746,zone:4})
  document.querySelector('#notice').classList.remove('show')
}""")
p.wait_for_function('testing.view.split')
for w,h in [(1280,720),(928,522),(844,390),(390,844),(2560,1080),(1024,768)]:
 p.set_viewport_size(dict(width=w,height=h))
 p.evaluate("""()=>{
   const {s,events}=testing
   events([{type:'message',text:'Defend the watch!',x:-915,y:-735},{type:'message',text:'Repeat the four tones.',x:820,y:-730}])
 }""")
 snap(p,'parallel'+str(w))
 panels=p.locator('.task').all_text_contents()
 assert len(panels)==2 and 'Defend' in panels[0] and 'chimes' in panels[1] and 'Low' in panels[1],panels
 assert len(p.locator('.news').all_text_contents())==2
 print(w,panels)
browser.close();pw.stop();assert not errors,errors
