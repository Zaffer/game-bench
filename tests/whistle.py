from browser import *
p=connect(390,844,True,True)
p.locator('#mainMenu button').first.tap()
p.wait_for_timeout(710)
total=0
p.evaluate("""()=>{
  window.getCollision=()=>{
    const el=document.querySelector('#prologue')
    el.hidden=false
    el.style.animation='none'
    const area=el.getBoundingClientRect()
    const boxes=[...document.querySelectorAll('#touch button,#stick,.vital,#tools,#objective')].filter(b=>getComputedStyle(b).visibility!=='hidden')
    const data=boxes.filter(b=>{
      const r=b.getBoundingClientRect()
      return r.left<area.right&&r.top<area.bottom&&r.right>area.left&&r.bottom>area.top
    }).map(b=>b.id||b.className)
    const {width,height}=document.documentElement.getBoundingClientRect()
    if(area.bottom>innerHeight||area.top<0||area.left<0||area.right>innerWidth)data.push('outside')
    if(area.top<innerHeight*.54&&area.bottom>innerHeight*.39)data.push('keeper')
    if(el.scrollWidth-el.clientWidth>1||el.scrollHeight-el.clientHeight>1)data.push('text')
    return data
  }
}""")
for x,y in [(320,568),(360,640),(375,667),(390,844),(393,852),(412,915),(420,880),(430,932),(414,896),(360,720),(600,900),(700,900),(820,1180),(768,1024),(834,1112),(430,740),(430,780),(412,800),(412,764),(540,720)]:
 for w,h in ((x,y),(y,x)):
  p.set_viewport_size(dict(width=w,height=h))
  issues=p.evaluate("getCollision()")
  if issues:print(w,h,issues)
  if issues or w in [390,568,320,844]:
   snap(p,'mopen'+str(w),75)
  total+=len(issues)
print(total,'collisions')
browser.close();pw.stop();assert not total and not errors,errors
