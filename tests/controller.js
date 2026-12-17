// The test pilot only receives read-only gameplay observations. Translate its
// movement intentions to hardware samples or Chrome touchscreen contacts.
mode=>{
 const screen=()=>window['brinewake:status']().screen
 const metrics=window.deviceRun={moves:0,frames:0,actions:0,failures:[],unintendedKeys:0}
 window.addEventListener('keydown',()=>metrics.unintendedKeys++)
 const buttons={KeyE:0,Enter:0,Space:1,Escape:1,KeyJ:2,KeyK:3,KeyQ:4,KeyM:8,KeyI:12,ArrowRight:15,ArrowDown:13}
 const input=new Set()
 const dir=()=>{
   const x=Number(input.has('KeyD'))-Number(input.has('KeyA'))
   const y=(Number(input.has('KeyS'))-Number(input.has('KeyW')))*.87*.56
   const len=Math.hypot(x,y)||1
   return [x/len,y/len]
 }
 if(mode==='pad'){
   const pad={mapping:'standard',connected:true,index:0,axes:[0,0,0,0],
     buttons:Array.from({length:17},()=>({value:0,pressed:false}))}
   const pressed=new Set()
   const edges=[]
   Object.defineProperty(navigator,'getGamepads',{value:()=>{
     const [x,y]=dir()
     pad.axes[0]=x;pad.axes[1]=y
     const now=performance.now()
     const extras=new Set()
     for(const p of edges){
       if(p.end>now||!p.seen){extras.add(p.key);p.seen=true}
     }
     while(edges.length&&edges[0].end<=now&&edges[0].seen)edges.shift()
     pad.buttons.forEach((b,i)=>{
       b.pressed=pressed.has(i)||extras.has(i)
       b.value=b.pressed?1:0
     })
     metrics.frames++
     return [pad]
   }})
   window.padDriver={
     async choose(el){
       const two=getComputedStyle(el.parentNode).display==='grid'
       for(let i=0;i<el.parentNode.childElementCount+1;i++){
         if(el.classList.contains('sel')){this.tap('Enter');return}
         this.tap(two?'ArrowRight':'ArrowDown')
         await new Promise(r=>setTimeout(r,102))
       }
       throw Error('Gamepad navigation failed to reach '+el.textContent)
     },
     hold(keys){
       metrics.moves++
       input.clear();pressed.clear()
       for(const key of keys){
         if(key in buttons)pressed.add(buttons[key])
         else input.add(key)
       }
     },
     tap(key){
       metrics.actions++
       edges.push({key:buttons[key],end:performance.now()+43})
     }
   }
   return
 }
 // Use the real stick, button bounds and menu rows. Reposition contacts
 // through the Chrome DevTools Protocol, leaving pointer capture intact.
 let index=0,before='',prev='',queue=Promise.resolve(),ids=[]
 function point(el,id,dx=0,dy=0){
   const r=el.getBoundingClientRect()
   const x=r.left+r.width*(.5+dx),y=r.top+r.height*(.5+dy)
   if(!r.width||!r.height||x<0||y<0||x>innerWidth||y>innerHeight){
     throw Error('Touch target not visible '+el.id+' '+x+','+y)
   }
   return {x,y,id}
 }
 function dispatch(points){
   const next=points.map(p=>p.id)
   const lift=ids.some(id=>!next.includes(id))
   const change=lift||next.some(id=>!ids.includes(id))
   ids=next
   queue=queue.then(async()=>{
     if(lift)await sendContacts('touchEnd',[])
     if(points.length)await sendContacts(change?'touchStart':'touchMove',points)
     metrics.frames++
   }).catch(e=>metrics.failures.push(String(e)))
 }
 function menuTap(el){
   el.scrollIntoView({block:'nearest'})
   dispatch([point(el,18)])
   dispatch([])
 }
 const map={KeyJ:'hit',KeyK:'flare',Space:'dash',KeyE:'use',KeyQ:'heal'}
 const keys=Object.keys(map)
 const taps=new Set()
 function submit(){
   const [x,y]=dir()
   const points=[]
   if(x||y)points.push(point(document.querySelector('#stick'),1,x*.4,y*.4))
   for(const [i,k] of keys.entries()){
     if(input.has(k)||taps.has(k))points.push(point(document.querySelector('#t'+map[k]),i+2))
   }
   const serialized=JSON.stringify(points)
   if(serialized===prev)return
   prev=serialized
   dispatch(points)
 }
 window.padDriver={
   choose:menuTap,
   hold(keys){
     metrics.moves++
     input.clear()
     if(screen()==='field')for(const k of keys)input.add(k)
     submit()
   },
   tap(key){
     metrics.actions++
     const page=screen()
     if(page==='field'){
       before=''
       if(key==='KeyM'||key==='KeyI'){
         menuTap(document.querySelector(key==='KeyM'?'[data-do="map"]':'[data-do="bag"]'));return
       }
       taps.add(key)
       submit()
       setTimeout(()=>{taps.delete(key);submit()},38)
       return
     }
     const rows=document.querySelectorAll(page==='title'?'#mainMenu .row':'#modal .row')
     if(before!==page){index=0;before=page}
     if(key==='ArrowDown'){index=(index+1)%rows.length;return}
     if(key==='Escape'){
       const back=[...rows].findIndex(r=>/^(Back|Return to|Keep going|Continue)/.test(r.textContent))
       index=back<0?rows.length-1:back
     }
     menuTap(rows[index])
   }
 }
}
