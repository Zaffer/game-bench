from browser import *
p=connect(debug=True)
p.keyboard.press('Enter')
def checkpoint(progress):
 p.evaluate("""value=>{
    const {s,view}=testing
    Object.assign(s.p,{east:true,west:true,tide:2})
    if(s.p.tow!==value)throw Error('Rope mismatch')
    Object.assign(s.players[0],{x:20,y:-1010,inv:10})
    view.init=false
 }""",progress)
 p.wait_for_function("window['brinewake:status']().players[0].interact==='Secure the ferry'")
p.evaluate('()=>{testing.s.p.tide=1;testing.signal("east")}')
snap(p,'horn',1100)
p.keyboard.press('Enter')
checkpoint(0)
snap(p,'shore',1000)
for count in [0,1,2]:
 if count==1:
  p.reload();p.wait_for_selector('#mainMenu button');p.keyboard.press('Enter')
  checkpoint(1)
 if count!=2:p.keyboard.press('e')
 p.wait_for_function('window["brinewake:status"]().crest',timeout=6000)
 if count==1:snap(p,'crest',20)
 p.keyboard.press('e')
 p.wait_for_function('n=>window["brinewake:status"]().rope===n',arg=count+1,timeout=1500)
 if count==0:p.evaluate('testing.save()')
snap(p,'savedcrew')
p.evaluate("""()=>{const {s,view}=testing
 Object.assign(s.players[0],{x:0,y:-1465})
 view.init=false
}""")
p.wait_for_timeout(200)
p.keyboard.press('e')
p.wait_for_function("window['brinewake:status']().lifeline",timeout=1800)
p.evaluate('Object.assign(testing.s.players[0],{hp:0,down:10})')
p.wait_for_function("!window['brinewake:status']().lifeline&&testing.s.trial===1&&testing.s.players[0].hp>0",timeout=1800)
snap(p,'pulledback')
p.close()
browser.close();pw.stop()
assert not errors,errors
print('Rescue from wheel to recovery with a mid-pull save passed')
