from browser import *
p=connect(debug=True)
p.keyboard.press('Enter')
p.wait_for_timeout(400)
p.evaluate("""async()=>{
 const {lamps,pool,shaft}=await import('./world.js')
 const {s,view}=testing
 s.mobs=[]
 s.p.tide=2
 window.go=(x,y)=>{Object.assign(s.players[0],{x,y});view.init=false}
 window.mirrors=lamps
 go(shaft.x,shaft.y+42)
}""")
def key():
 p.keyboard.press('e')
 p.wait_for_timeout(195)
snap(p,'gate')
key();snap(p,'entrance')
p.keyboard.press('m');snap(p,'cavemap')
p.keyboard.press('Escape')
for i in [0,1,3,2]:
 p.evaluate(f'go(mirrors[{i}].x+{[0,-32,32,0][i]},mirrors[{i}].y+{[32,0,0,32][i]})')
 snap(p,'mirror'+str(i))
 key()
p.evaluate('go(0,-4140)')
snap(p,'circuit')
p.evaluate('go(0,-4738)')
key()
snap(p,'angler1')
p.wait_for_timeout(700);snap(p,'angler2')
print(errors);assert not errors
browser.close()
