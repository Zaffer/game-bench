from link import *
host=connect(debug=True)
guest=connect(debug=True)
pair(host,guest)
host.evaluate("""()=>{
 const {s}=testing
 Object.assign(s.p,{won:true,west:true,east:true,tide:2,depth:1,scrap:14})
}""")
for p in [host,guest]:
 p.wait_for_function("testing.s.p.scrap===14")
 p.keyboard.press('i')
 p.locator('#modal nav').get_by_text('Sail loft').click()
 p.locator('#modal nav').get_by_text('Foxfire').click()
guest.keyboard.press('Enter')
guest.wait_for_function("testing.screen==='loft'")
assert host.evaluate("testing.s.p.scrap===0 && testing.s.p.dress[1]===4")
host.wait_for_function("document.querySelector('#modal .row')?.textContent.includes('Wear this set')",timeout=3000)
print('Guest purchase',host.locator('#modal .row').first.inner_text())
host.keyboard.press('Enter')
guest.wait_for_function("testing.s.p.dress[0]===4")
assert guest.evaluate("testing.s.p.scrap===0 && testing.s.p.cloth===16")
for p in [host,guest]:
 p.keyboard.press('Escape')
 p.locator('#modal nav').get_by_text('Lio’s cabin').click()
 p.locator('#modal .shelf button').nth(3).click()
# A player can see a find appear while reading the cabin page.
host.keyboard.press('Escape');host.keyboard.press('Escape')
host.evaluate("Object.assign(testing.s.players[0],{x:-435,y:350})")
host.keyboard.press('e')
guest.wait_for_function("document.querySelector('#modal h3').textContent.includes('Our first summer')", timeout=3000)
assert guest.evaluate("localStorage.getItem('brinewake:save')===null")
snap(guest,'guestbook')
print('Both seats matched, paid once, found the photo with a guest reading the cabin')
browser.close();pw.stop()
assert not errors,errors
