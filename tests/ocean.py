from browser import *
def staged(p):
 p.keyboard.press('Enter')
 p.evaluate("""()=>{const {s}=testing;Object.assign(s.p,{east:true,west:true,tide:2,won:true,lantern:true,pip:7,depth:1,follows:true})
 Object.assign(s.players[0],{x:-108,y:206})
 document.getElementById("prologue").hidden=true
 }""")
def places():
 p=connect(debug=True)
 staged(p)
 snap(p,'dock',500)
 p.keyboard.press('e')
 snap(p,'castoff',500)
 p.keyboard.press('m')
 snap(p,'archipelago')
 p.keyboard.press('ArrowDown')
 p.keyboard.press('Enter')
 snap(p,'sailcourses')
 p.keyboard.press('Enter')
 p.keyboard.down('s')
 p.keyboard.press('Space')
 snap(p,'boost',350)
 p.wait_for_timeout(1000)
 p.keyboard.down('d')
 p.keyboard.press('k')
 snap(p,'gullsea',670)
 p.keyboard.up('s')
 p.keyboard.up('d')
 for i,(x,y) in enumerate([(1560,1740),(-1560,1920),(0,3260),(-865,1135),(974,2670)]):
  p.evaluate("""([x,y])=>{const {s,view}=testing;Object.assign(s.players[0],{x,y,boat:false,boost:0,walk:0});view.init=false}""",[x,y+34])
  snap(p,'island'+str(i),500)
 p.close()
def charts():
 for w,h in [(844,390),(390,844),(1280,720),(2560,1080)]:
  p=connect(w,h,w<900,True)
  staged(p)
  p.evaluate("""()=>{testing.s.p.works=7;testing.sendAction('use');testing.s.p.visited.push(18,19)}""")
  snap(p,'fleet'+str(w))
  p.keyboard.press('m')
  snap(p,'south'+str(w))
  p.keyboard.press('ArrowDown');p.keyboard.press('Enter')
  snap(p,'choose'+str(w))
  p.close()
if __name__=='__main__':
 for name in sys.argv[1:]:globals()[name]()
 print(errors)
 browser.close();pw.stop();assert not errors
