from browser import *
p=connect(960,540,debug=True)
p.keyboard.press('Enter')
p.wait_for_timeout(400)
p.keyboard.press('Enter',delay=650)
p.keyboard.press('Escape');p.keyboard.press('Escape')
p.evaluate("""()=>{
 const {s,view}=testing
 s.mobs=[]
 Object.assign(s.players[0],{x:850,y:-750})
 Object.assign(s.players[1],{x:881,y:-750})
 view.init=false
}""")
p.keyboard.press('e')
snap(p,'twoPipes',800)
p.evaluate("""()=>{
 const {s,view}=testing
 Object.assign(s.p,{tide:2,east:true,west:true,won:true,depth:3,coat:3})
 s.east=0
 Object.assign(s.players[0],{x:0,y:-1460})
 Object.assign(s.players[1],{x:-37,y:-1452,hp:77,mp:20,vials:1})
 view.init=false
}""")
p.keyboard.press('e')
p.wait_for_function('testing.s.trial===1')
def rejoin():
 p.keyboard.press('Escape')
 p.get_by_text('Play together',exact=True).click()
 p.get_by_text('Remove P2',exact=True).click()
 assert p.evaluate('testing.s.players[1]===null')
 p.get_by_text('Two on keyboard',exact=True).click()
 a=p.evaluate('testing.s.players[1]')
 assert p.evaluate('testing.s.trial===1')
 return a
a=rejoin()
assert a['hp']==77 and a['vials']==1 and a['mp']<45 and a['x']==-37,a
p.evaluate('Object.assign(testing.s.players[1],{hp:0,down:11})')
b=rejoin()
assert b['down'] and not b['hp'],b
snap(p,'stilldown',240)
p.close()
browser.close();pw.stop()
assert not errors,errors
print('Retained health, charges, position, down state across rejoin at Echo 4')
