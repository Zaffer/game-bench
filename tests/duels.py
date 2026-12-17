"""Human challenge and rematch in two isolated Chrome tabs over WebRTC."""
from link import *
host=connect(1280,720,debug=True)
guest=connect(844,390,debug=True)
pair(host,guest)
def status(p=host):return p.evaluate('window["brinewake:status"]()')
def wait(p,s,t=4000):
 p.wait_for_function("()=>{const v=window['brinewake:status']();const b=v.duel?.active;return "+s+"}",timeout=t)
def both(s,t=4000):
 for page in [host,guest]:wait(page,s,t)
def request(first,second):
 host.evaluate("""()=>{
   let {s,view}=testing
   Object.assign(s.p,{east:true,west:true,tide:2})
   s.mobs=s.mobs.filter(m=>m.zone!==12)
   s.players.forEach((a,i)=>Object.assign(a,{x:536+28*i,y:-1317,zone:12,hp:78}))
   document.querySelector('#prologue').hidden=true
   view.init=false
 }""")
 both("!b&&v.players.every(a=>a.interact==='Cross blades')")
 for p in [first,second]:
  p.keyboard.press('e')
  wait(p,"v.screen==='spar'")
 first.locator('#modal').get_by_text('Offer a duel').click()
 both("v.duel.offer==="+str(int(first==guest)))
 second.locator('#modal').get_by_text('Duel '+('Briar' if first==guest else 'Rowan')).click(timeout=2600)
 both("b&&b.elapsed>-.7")
for p in [host,guest]:p.on('pageerror',lambda e:print('ERROR',e.stack))
request(host,guest)
snap(guest,'duelguest')
for i in range(3):
 both("b.round==="+str(i+1)+"&&b.elapsed>0")
 host.keyboard.down('d')
 wait(host,'b.fencers[0].x>=570')
 host.keyboard.up('d')
 host.keyboard.press('j')
 wait(guest,"b.fencers[0].gold")
 guest.keyboard.press('j')
 both("b.result.length>0")
 a,b=[status(p)['duel']['active'] for p in [host,guest]]
 print(a['round'],a['score'],b['score'],a['result'])
 assert a['score']==b['score']
 if not i:snap(guest,'duelparry')
if max(a['score'])!=3:
 guest.keyboard.press('e')
 wait(guest,"v.screen==='spar'")
 guest.locator('#modal').get_by_text('Concede').click()
both('!b')
assert all(a['hp']==78 for a in status()['players'])
assert not status()['duel']['lesson']
print('PvP · Both see every point and keep health.')
request(guest,host)
guest.keyboard.down('d')
guest.keyboard.down('k')
wait(host,'b.fencers[0].move==="thrust"')
guest.keyboard.up('k')
guest.keyboard.up('d')
guest.keyboard.press('Space')
wait(host,'b.fencers[0].roll>0')
guest.keyboard.press('e')
wait(guest,"v.screen==='spar'")
guest.locator('#modal').get_by_text('Concede').click()
both('!b')
request(host,guest)
guest.close()
wait(host,'!b&&v.players.length===1',12000)
print('Guest offer, thrust, dash, concede, rematch, cleanup on disconnect passed.')
browser.close();pw.stop()
assert not errors,errors
