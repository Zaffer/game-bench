from browser import *
def open_panel(p):
 if p.locator('section#title').is_visible():
  p.get_by_text('Play Together',exact=True).click()
 else:
  p.keyboard.press('Escape')
  p.locator('#modal').get_by_text('Play together',exact=True).click()
 p.locator('#modal').get_by_text('Online crew',exact=True).click()
def pair(host,guest):
 open_panel(host)
 open_panel(guest)
 host.locator('[data-do=invite]').click()
 offer=host.locator('#code').input_value(timeout=9000)
 guest.locator('#input').fill(offer)
 guest.locator('[data-do=reply]').click()
 reply=guest.locator('#code').input_value(timeout=9000)
 host.locator('#input').fill(reply)
 host.get_by_text('Connect friend').click()
 guest.wait_for_function('testing.s && testing.crew.role==="guest"')
 print('pair',host.evaluate('testing.s.players.length'),guest.evaluate('testing.crew.id'))
 guest.wait_for_timeout(800)
 guest.keyboard.down('s');guest.wait_for_timeout(700);guest.keyboard.up('s')
 guest.wait_for_timeout(200)
 i=guest.evaluate('testing.crew.id')
 for p in [guest,host]:
  print('seat',i,'on',p.evaluate('testing.crew.role'),p.evaluate(f'testing.s.players[{i}].y'))
  assert p.evaluate(f'testing.s.players[{i}].y>50')
 snap(guest,'guest'+str(i));snap(host,'host'+str(i))
host=connect(debug=True)
guests=[connect(debug=True) for _ in range(3)]
for g in guests:pair(host,g)
# Test the menu event on one guest and ensure the other screens stay in the field.
g=guests[0]
host.evaluate('Object.assign(testing.s.players[1],{x:-52,y:72})')
g.wait_for_function('window["brinewake:status"]().players[1].interact==="Befriend Pip"',timeout=4000)
g.keyboard.press('e')
g.wait_for_function('testing.screen==="fox"',timeout=5000)
assert g.evaluate('testing.s.p.pip===1')
assert host.evaluate("testing.screen===''")
assert guests[1].evaluate("testing.screen===''")
g.keyboard.press('Escape')
for g in guests:
 assert g.evaluate('localStorage.getItem("brinewake:save")===null')
 g.evaluate('testing.crew.close()')
 g.wait_for_function('testing.screen==="title"')
host.wait_for_function('testing.s.players.filter(Boolean).length===1')
browser.close();pw.stop();print('Errors',errors);assert not errors
