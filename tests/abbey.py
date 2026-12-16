from browser import *
p=connect(debug=True)
p.keyboard.press('Enter')
p.wait_for_timeout(400)
p.evaluate("""async()=>{
 const {features,Y}=await import('./world.js')
 const {s,view}=testing
 s.mobs=[]
 Object.assign(s.players[0],{x:855,y:-744})
 view.init=false
 window.pipe=i=>{
   const f=features[5+i]
   return [(f.x-view.left)*innerWidth/view.canvas.width,(f.y*Y-view.top-36)*innerHeight/view.canvas.height]
 }
}""")
p.wait_for_timeout(250)
p.keyboard.press('e')
p.wait_for_function('testing.s.beat===1')
snap(p,'tuning')
p.wait_for_function('testing.s.beat===4')
snap(p,'abbey',700)
for idx,n in enumerate([1,3,2,3]):
 p.wait_for_function('!testing.s.players[0].cast&&testing.s.players[0].mp>=32')
 x,y=p.evaluate('pipe('+str(n)+')')
 p.mouse.click(x,y,button='right')
 p.wait_for_timeout(90)
 p.wait_for_function('n=>testing.s.east===n',arg=(idx+2)%5,timeout=1400)
p.wait_for_function('testing.screen==="signal"')
p.keyboard.press('Enter')
snap(p,'abbeylit',800)
print('Four notes by mouse passed')
browser.close();pw.stop();assert not errors,errors
