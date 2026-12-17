"""Sample each pose in motion while the actual combat input is held."""
from browser import *
from base64 import b64decode
p=connect(1280,720,False,True)
p.keyboard.press('Enter')
p.evaluate("""()=>{
 const {s,view}=testing
 s.mobs=[]
 document.querySelector('#prologue').hidden=true
 const original=view.draw.bind(view)
 const sheet=document.createElement('canvas')
 sheet.width=7*142;sheet.height=5*100
 let n=0,prev=-1
 const g=sheet.getContext('2d')
 window.sheet=sheet
 view.draw=(s,ids,dt,opt)=>{
   original(s,ids,dt,opt)
   let a=s.players[0],phase=1-a.swing/.23
   if(!a.swing&&!n||n>=35||a.swing&&s.t-prev<.017)return
   prev=s.t
   g.drawImage(view.canvas,Math.round(a.x-view.left)-71,Math.round(a.y*.56-view.top)-54,142,100,n%7*142,Math.floor(n/7)*100,142,100)
   n++
   window.captures=n
 }
}""")
p.wait_for_timeout(330)
p.mouse.move(1060,360);p.mouse.down()
p.wait_for_function('window.captures===35',timeout=2000)
p.mouse.up()
(SCREEN/'strokes.png').write_bytes(b64decode(p.evaluate("sheet.toDataURL().split(',')[1]")))
p.wait_for_timeout(300)
p.evaluate("""()=>{
 const {s,view}=testing
 Object.assign(s.p,{west:true,prism:true,arms:3,glass:3})
 const a=s.players[0]
 const m={id:900,kind:'crab',x:a.x+42,y:a.y,homeX:a.x,homeY:a.y,elite:true,hp:570,max:570,base:570,zone:0,state:'stun',timer:99,speed:48,face:0}
 s.mobs=[m]
}""")
p.keyboard.press('k')
snap(p,'tripled',154)
p.keyboard.down('j')
snap(p,'double',447)
snap(p,'heavy',268)
browser.close();pw.stop();assert not errors,errors
