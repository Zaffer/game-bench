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
for i in range(4):
 p.evaluate(f'go(mirrors[{i}].x,mirrors[{i}].y+27)')
 snap(p,'mirror'+str(i))
 for _ in range([2,1,2,3][i]):key()
p.evaluate('go(0,-4140)')
snap(p,'circuit')
p.evaluate('go(0,-4738)')
key()
snap(p,'angler1')
p.wait_for_timeout(700);snap(p,'angler2')
print(errors);assert not errors
browser.close()
