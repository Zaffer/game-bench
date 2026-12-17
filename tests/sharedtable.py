"""P2 can ask for the shared screen without swallowing P1's field inputs."""
from browser import *
p=connect(debug=True)
k=p.keyboard.press
def read():return p.evaluate("window['brinewake:status']()")
k('Enter')
k('Enter',delay=670)
p.evaluate("Object.assign(testing.s.players[1],{x:50,y:75})")
p.wait_for_timeout(160)
k('Enter');p.wait_for_selector('.shareCards',timeout=1800)
p.keyboard.down('a');k('Space')
snap(p,'asktable',230)
p.keyboard.up('a')
s=read()
assert s['screen']=='field' and s['players'][0]['x']<-8 and s['players'][1]['menu']=='shareCards',s
k(',');p.wait_for_timeout(260)
assert read()['players'][1]['menu']==None
k('Enter');p.wait_for_selector('.shareCards',timeout=1800)
k('Enter');p.wait_for_selector('.tearoom',timeout=1800)
p.locator('[data-go=deal3]').click(timeout=2500)
for i in range(8):
 c=read()['cards']
 m=c['match']
 assert m['ply']==i
 slot=int(c['selected'][4:])
 assert slot//4==m['turn'] and m['hands'][slot]['buoy']==-1,c
 if not i:
  snap(p,'defaultcard',80)
  k('ArrowUp' if m['turn']==0 else 'ArrowDown')
  c=read()['cards']
  assert c['selected'].startswith('card') and int(c['selected'][4:])//4!=m['turn'],c
  k('e')
  assert read()['cards']['selected']=='card'+str(slot)
 k('e')
 assert read()['cards']['match']['pick']==slot
 k('Enter')
assert read()['cards']['match']['ply']==8
k('Escape');k('Escape')
assert read()['screen']=='field'
print('Live request, decline, accept, active hands and all eight card placements passed')
browser.close();pw.stop();assert not errors,errors
