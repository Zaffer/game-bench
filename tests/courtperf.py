"""Run a real first fight in three new contexts. Flag individual slow draw passes."""
from browser import *
def test():
 p=connect(1280,720,False,True)
 cdp=p.context.new_cdp_session(p)
 cdp.send('Emulation.setCPUThrottlingRate',{'rate':3})
 def timeparts(route):
  r=route.fetch()
  source=r.text().replace('   const g=this.g,c=this.canvas',"""   let start=performance.now(),part=start
   const markTime=label=>{
     const now=performance.now(),elapsed=now-part
     if(elapsed>5&&s.trial)window.lags.push([label,+elapsed.toFixed(1),s.t.toFixed(2),s.call?.index])
     part=now
   }
   const g=this.g,c=this.canvas""")
  for before,label in [('   const X=p=>','terrain'),('   drawSurf(g,','world'),('   if(hearing)soundings','sea'),('   const front=[]','warnings'),('    const x=X(p),y=Z(p),k=p.kind','sprite'),('   if(below(a))drawCave','lastActor'),('   for(let j=0;j<34;j++){','fx')]:
   source=source.replace(before,"   markTime('"+label+"');\n"+before)
  source+='\nwindow.lags=[];'
  route.fulfill(response=r,body=source)
 p.route('**/render.js',timeparts)
 p.reload()
 p.wait_for_selector('#mainMenu button')
 p.keyboard.press('Enter')
 p.wait_for_timeout(1050)
 p.evaluate("""()=>{
 const {s,view}=testing
 Object.assign(s.p,{tide:2,west:true,east:true,tow:3,prism:true,glass:2,arms:2,coat:2,gems:3})
 Object.assign(s.players[0],{x:0,y:-1360,zone:6,inv:30})
 document.querySelector('#prologue').hidden=true
 s.mobs=[]
 view.init=false
 window.times=[]
 const draw=view.frame.bind(view)
 view.frame=(...args)=>{
  const before=performance.now()
  draw(...args)
  if(s.trial)times.push(performance.now()-before)
 }
 }""")
 p.wait_for_timeout(950)
 pilot=Path(__file__).with_name('pilot.js').read_text()
 pilot=pilot[:pilot.index(' try{')]+' try{\n'+pilot[pilot.index('   for(let i=0;i<=echoes;i++){'):]
 result=p.evaluate(pilot,dict())
 assert result['mainStoryComplete']
 print(p.evaluate('''()=>{
 times.sort((a,b)=>a-b)
 return {draws:times.length,p99:+times[Math.floor(times.length*.99)].toFixed(2),slowest:times.slice(-4),lags}
 }'''),flush=True)
 p.close()
for i in range(int(sys.argv[1]) if len(sys.argv)>1 else 3):test()
browser.close();pw.stop();assert not errors,errors
