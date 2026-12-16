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
 guest.wait_for_function("window['brinewake:status']().seat>0")
 print('paired',guest.evaluate("window['brinewake:status']().seat"),flush=True)
 guest.wait_for_timeout(650)
