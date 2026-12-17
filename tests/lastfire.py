"""Crew shares the two watch fires. The borrowed flame ends only one song."""
from link import *
h=connect(debug=True)
g=connect(844,390,False,True)
pair(h,g)
for page in (h,g):page.evaluate("document.getElementById('prologue').hidden=true")
h.evaluate("""async()=>{
 const {s,view,action,tick}=testing
 const {braziers}=await import('./world.js')
 s.mobs=[]
 Object.assign(s.p,{watch:3,west:false,fires:braziers.map(f=>f.id),glass:1,arms:1,coat:1})
 window.ring=()=>{
   Object.assign(s.players[0],{x:-855,y:-750,zone:2,hp:120,down:0})
   action(s,s.players[0],'use')
   while(s.waveTime>0)tick(s,[],1/120)
 }
 window.stand=(i)=>{
   const f=braziers[i]
   s.players.forEach((a,j)=>Object.assign(a,{x:f.x+(j?13:-13),y:f.y+16,zone:2,hp:120,down:0,cast:0,mp:100,flaring:false}))
   const m=s.mobs[0]
   Object.assign(m,{x:-870,y:-690,hp:m.max*(i?.38:.76)})
 }
 ring()
 stand(0)
 testing.view.init=false
}""")
def waitFor(test):
 for page in (h,g):page.wait_for_function('()=>{const s=window["brinewake:status"]();return '+test+'}',timeout=3500)
waitFor('s.song?.fires.length===2')
h.keyboard.down('k');g.keyboard.down('k')
waitFor('s.song?.fires.length===1')
h.keyboard.up('k');g.keyboard.up('k')
snap(h,'flamegone',130)
h.wait_for_timeout(800)
assert h.evaluate('testing.s.fires.length===1')
h.evaluate('stand(1)')
g.keyboard.down('k')
waitFor('s.song?.fires.length===0')
g.keyboard.up('k')
snap(g,'flamegonenow',130)
assert 'Both fires spent' in g.locator('#notice').inner_text()
h.evaluate("""()=>{
 const {s}=testing
 for(const p of s.players)p.down=12
 testing.tick(s,[],1/120)
 if(s.west!==0||s.p.fires.length!==2||s.players[0].down>2.2)throw Error('Lost checkpoint')
 ring()
}""")
waitFor('s.song?.fires.length===2')
print('Spent one flame per song, both visible on retry.')
browser.close();pw.stop();assert not errors,errors
