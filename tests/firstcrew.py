from link import *
h=connect()
g=connect(844,390)
pair(h,g)
obs="window['brinewake:status']()"
for p in [g,h]:
 p.keyboard.down('w')
 p.keyboard.down('a')
g.wait_for_function(obs+'.dory?.age>1.08',timeout=3400)
for p in [g,h]:
 p.keyboard.up('w')
 p.keyboard.up('a')
 assert "Answer" in p.locator('#notice').inner_text()
g.keyboard.press("k")
for p in [g,h]:
 p.wait_for_function('()=>{const s='+obs+';return s.dory?.answered&&s.players.every(a=>a.guard===24)}',timeout=1900)
p.wait_for_function(obs+'.dory?.age>2.08',timeout=1600)
snap(h,'ourcoats',0)
h.wait_for_function('!'+obs+'.dory',timeout=3200)
h.wait_for_function("JSON.parse(localStorage['brinewake:save']).sighting===2",timeout=3200)
assert g.evaluate('localStorage.getItem("brinewake:save")===null')
print('Guest answered the lamp, guard on both sides and a single log entry.')
browser.close();pw.stop();assert not errors,errors
