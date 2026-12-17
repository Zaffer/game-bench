from link import *
host=connect(960,540,debug=True)
guest=connect(960,540,debug=True)
def status(p):
 return p.evaluate("window['brinewake:status']().cards")
def choose(p,k):
 p.locator('[data-go="'+k+'"]').click(timeout=2600)
def play():
 for i in range(8):
  for p in [host,guest]:
   p.wait_for_function("i=>window['brinewake:status']().cards?.match?.ply===i",arg=i,timeout=3500)
  a,b=[status(p)['match'] for p in [host,guest]]
  assert a['scores']==b['scores'] and a['hands']==b['hands'] and a['side']!=b['side']
  p=guest if a['turn']==b['side'] else host
  other=host if p==guest else guest
  k=next(c['slot'] for c in a['hands'] if c['buoy']==-1 and c['slot']//4==a['turn'])
  choose(other,'card'+str(k))
  assert status(other)['match']['pick']==-1
  choose(p,'card'+str(k))
  z=p.locator('[data-go^=lane]').last.get_attribute('data-go')
  choose(p,z)
 for p in [host,guest]:
  p.wait_for_function("window['brinewake:status']().cards?.match?.ply===8")
  assert status(p)['selected']=='back',status(p)
 print('Winner',status(host)['match']['result'],'·',status(guest)['match']['scores'])
def table():
 host.keyboard.press('Enter')
 pair(host,guest)
 host.evaluate("()=>{for(const a of testing.s.players)Object.assign(a,{x:44+32*a.id,y:80})}")
 host.wait_for_timeout(310)
 for p in [host,guest]:
  p.keyboard.press('e')
  p.wait_for_function("window['brinewake:status']().cards?.page==='lobby'",timeout=2700)
 snap(guest,'tableOnline')
 choose(guest,'album')
 choose(guest,'print11')
 choose(guest,'exchange')
 choose(guest,'use0')
 for p in [host,guest]:
  p.wait_for_function("window['brinewake:status']().cards?.prints?.includes('Nacre')")
 choose(guest,'print11');choose(guest,'replace');choose(guest,'use4')
 guest.wait_for_function("window['brinewake:status']().cards.deck.includes('Nacre')")
 choose(guest,'back')
 assert 'Nacre' not in status(host)['deck']
 for i in range(3):
  invite,accept=(guest,host) if i%2 else (host,guest)
  choose(invite,'room');choose(invite,'deal4')
  invite.wait_for_function("window['brinewake:status']().cards.page==='waiting'")
  choose(accept,'room')
  choose(accept,'join'+str(i+1))
  if i==2:
   host.wait_for_function("window['brinewake:status']().cards?.match?.ply===0")
   break
  play()
  if i==0:
   snap(host,'tableHost');snap(guest,'tableGuest')
  choose(invite,'back')
  invite.wait_for_timeout(350)
  assert status(accept)['match']['ply']==8
  choose(accept,'back')
  accept.wait_for_function("window['brinewake:status']().cards.page==='lobby'")
 departed=time.monotonic()
 guest.close()
 host.wait_for_function("window['brinewake:status']().cards?.page==='lobby'",timeout=25500)
 print('Disconnection resolved in',round(time.monotonic()-departed,3))
 host.keyboard.press('Escape')
 assert host.evaluate('testing.s.tables.length')==0
 host.reload()
 host.wait_for_selector('#mainMenu button')
 host.keyboard.press('Enter')
 assert host.evaluate("testing.s.p.cards.decks[1].includes(11)")
 assert guest.is_closed()
 print('Shared trading, private decks, opposite roles, closed seats and host save passed')
try:table()
finally:
 print(errors)
 browser.close();pw.stop()
assert not errors
