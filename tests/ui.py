from browser import *
def screens(p,w):
 def run(code,label):
  p.evaluate(f"()=>{{const {{s,save,view,controls,resume,signal,pack,ending,forge,settings,together,pause,help,nav,map,title}}=testing;{code}}}")
  snap(p,label+str(w))
 p.locator('#mainMenu button').first.click()
 snap(p,'start'+str(w),600)
 for item in ['pause','pack','map','forge','settings','together','help','signal','ending']:
  run(("s.p.tide=2;" if item=='signal' else '')+item+'(0)',item)
 run('title();','menu')
for w,h in [(1280,720),(390,844),(844,390),(360,640),(1024,768)]:
 p=connect(w,h,w<900,True)
 screens(p,w)
 p.close()
print(errors)
browser.close()
