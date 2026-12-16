from browser import *
for w,h,teams in [(960,540,1),(1280,720,2),(390,844,1),(1920,1080,4)]:
 p=connect(w,h,w==390,True)
 p.keyboard.press('Enter')
 p.wait_for_timeout(280)
 p.evaluate("""async n=>{
    const {view,s}=testing
    const {player}=await import('./sim.js')
    Object.assign(s.p,{west:true,east:true,tide:2,depth:2,won:true,arms:3,glass:2,coat:3,prism:true})
    s.players=Array.from({length:n},(_,id)=>player(id,s.p,{x:[0,44,-45,0][id],y:id===3?-1410:-1466}))
    s.players.forEach(a=>a.inv=45)
    view.init=false
    document.querySelector('#prologue').hidden=true
    window.lock=async side=>{
      const {s,view}=testing
      const m=s.mobs.find(m=>m.kind==='warden')
      const {takeStrain,pins}=await import('./court.js')
      s.sweeps=[];m.freed=side;m.hp=m.max*(side?.31:.68)
      if(side)m.phase=2
      takeStrain(s,m,pins[side])
      s.events.push({...pins[side],type:'lock'})
    }
 }""",teams)
 p.wait_for_timeout(250)
 p.keyboard.press('e')
 p.wait_for_function('testing.s.trial===1')
 for side in range(2):
  p.evaluate('lock('+str(side)+')')
  for i,ms in enumerate([725,850,540]):
   snap(p,'court'+str(w)+'-'+str(side)+'-'+str(i),ms)
 p.close()
browser.close();pw.stop();assert not errors,errors
