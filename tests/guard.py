from browser import *
p=connect(debug=True)
p.keyboard.press('Enter')
p.keyboard.press('Enter',delay=680)
p.evaluate("Object.assign(testing.s.p,{fish:1,works:1})")
p.keyboard.press('i')
p.locator('.personal nav button').nth(2).click()
p.keyboard.press('Escape')
def status():
 return p.evaluate("()=>({fish:testing.s.p.fish,ward:testing.s.players.filter(Boolean).map(b=>b.ward)})")
def reload():
 p.keyboard.press('Escape')
 p.locator('#modal button').last.click()
 p.reload()
 p.wait_for_selector('#mainMenu button')
 p.keyboard.press('Enter')
 p.keyboard.press('Enter',delay=680)
print('After cooking',status())
assert status()=={'fish':0,'ward':[32,32]}
reload()
print('After reload',status())
assert status()=={'fish':0,'ward':[32,32]}
p.evaluate("""()=>{
 const {s}=testing
 for(const a of s.players){
   a.x=a.id*75
   s.bolts.push({x:a.x,y:a.y,n:a.id?51:9,vx:0,vy:0,side:false,time:.21})
 }
}""")
p.wait_for_timeout(150)
assert status()=={'fish':0,'ward':[23,0]}
reload()
print('After hits and reload',status())
assert status()=={'fish':0,'ward':[23,0]}
browser.close();pw.stop();assert not errors,errors
