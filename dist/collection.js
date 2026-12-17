import {drawCabin,drawFind} from './cabin.js'
import {finds,boxes,cabinBits} from './salvage.js'
import {audio} from './sound.js'

export function cabinBody(){
 return '<div class="book"><canvas class="room" width="336" height="168" aria-label="The wheelhouse of the ferry"></canvas><div class="shelf">'+finds.map((f,i)=>'<button data-index="'+i+'"><canvas width="32" height="32"></canvas></button>').join('')+'</div><div class="page"><h3></h3><p></p><div class="grant"></div></div></div>'
}
export function wheelhouse(root,progress){
 const book=root.querySelector('.book')
 const room=book.querySelector('.room')
 const g=room.getContext('2d')
 const buttons=[...book.querySelectorAll('button')]
 const slots=buttons.map(b=>b.firstChild.getContext('2d'))
 let focus=Math.max(0,boxes.findIndex(b=>b.id===progress().open.at(-1)))
 let bits=-1
 function show(i,sound=true){
   if(sound)audio.play('select')
   const p=progress()
   bits=cabinBits(p)
   focus=(i+finds.length)%finds.length
   for(const [j,c] of slots.entries()){
     const known=bits&1<<j,b=buttons[j]
     b.classList.toggle('chosen',j===focus)
     b.setAttribute('aria-label',known?finds[j].name:finds[j].place)
     b.setAttribute('aria-pressed',j===focus)
     c.clearRect(0,0,32,32)
     if(known)drawFind(c,j,16,16,0)
     else{
       c.fillStyle='#aa945c'
       for(let k=-5;k<=5;k++)for(const d of [-1,1])c.fillRect(16+k,16+d*(5-Math.abs(k)),1,1)
     }
   }
   const f=finds[focus],have=bits&1<<focus,all=bits===511
   book.querySelector('h3').textContent=have?f.name:f.place
   book.querySelector('.page p').textContent=have?f.line:'Look for a brass-bound box on '+f.place+'. A gold square on the chart marks salvage on islands you’ve visited.'
   book.querySelector('.grant').textContent=all?'9 / 9 · Anchor charm ready in your pack':have?f.place+'  ·  '+f.brass+' brass  ·  '+f.grant:p.open.length+' / 9  ·  Complete the cabin to unlock the Anchor charm'
   if(all)book.querySelector('.grant').textContent=f.grant+'  ·  9 / 9  ·  Anchor charm unlocked'
 }
 const turn=d=>show(focus+d)
 book.turn=turn
 buttons.forEach((b,i)=>b.onclick=()=>show(i))
 show(focus,false)
 let last=-Infinity
 function frame(t){
   if(!book.isConnected)return
   if(t-last>=50){
     if(cabinBits(progress())!==bits)show(focus,false)
     drawCabin(g,t*.001,bits,focus)
     last=t
   }
   requestAnimationFrame(frame)
 }
 frame(performance.now())
 return turn
}
