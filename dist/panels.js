// A field menu belongs to the keeper who opened it. Global pause, crew
// management and the finale still have a single owner and stop local play.
import {icon} from './icons.js'
import {audio} from './sound.js'
import {names,colors} from './sim.js'
import {binds} from './input.js'
import {pretty} from './bindings.js'
import {unsafe} from './works.js'

export function rows(items){
 return items.map(([label,_,ic,val])=>'<button class="row">'+(ic?icon(ic):'')+label+(val!=null?'<b>'+val+'</b>':'')+'</button>').join('')
}
export class Panels{
 constructor(controls,run){
   this.controls=controls
   this.run=run
   this.opened=new Map()
   this.layer=document.createElement('div')
   this.layer.id='panels'
   document.querySelector('#modal').before(this.layer)
 }
 get size(){return this.opened.size}
 get(id){return this.opened.get(id)}
 close(id){
   const p=this.get(id)
   if(!p)return
   this.controls.release(id)
   p.el.remove()
   this.opened.delete(id)
 }
 reset(){
   for(const id of this.opened.keys())this.close(id)
 }
 show(id,key,heading,body,items,back,index){
   let p=this.get(id)
   if(!p){
     const el=document.createElement('aside')
     el.className='personal'
     el.dataset.player=id
     el.style.setProperty('--keeper',colors[id])
     el.addEventListener('pointermove',e=>{
       if(e.pointerType!=='mouse')return
       const i=p.rows.indexOf(e.target.closest('.row'))
       if(i>=0&&i!==p.index)this.select(p,i)
     })
     el.onclick=e=>{
       if(e.target.closest('.fold'))this.nav(id,'back')
       const i=p.rows.indexOf(e.target.closest('.row'))
       if(i>=0){this.select(p,i,false);this.nav(id,'accept')}
     }
     this.layer.append(el)
     p={el,id}
     this.opened.set(id,p)
   }
   this.controls.release(id)
   const scroll=p.key===key?p.details.scrollTop:0
   p.key=key;p.items=items;p.back=back
   p.el.innerHTML='<div class="sheet '+key+'"><div class="badgeLine"><strong>P'+(id+1)+' · '+names[id]+'</strong><small></small><span></span><button class="fold" aria-label="Back">×</button></div><div class="details"><h2>'+heading+'</h2>'+body+'</div><nav>'+rows(items)+'</nav><div class="keyLine"></div></div>'
   p.rows=[...p.el.querySelectorAll('.row')]
   p.details=p.el.querySelector('.details')
   p.details.scrollTop=scroll
   p.health=p.el.querySelector('.badgeLine span')
   p.counter=p.el.querySelector('.badgeLine small')
   p.nav=p.el.querySelector('nav')
   p.box=null
   p.caption=p.el.querySelector('.keyLine')
   this.select(p,index,false)
   return p.el
 }
 select(p,i,sound=true){
   const n=p.items.length
   p.index=(i+n)%n
   p.rows.forEach((r,j)=>r.classList.toggle('sel',j===p.index))
   p.rows[p.index].scrollIntoView({block:'nearest'})
   if(sound)audio.play('select')
 }
 notify(id,text,duration){
   const p=this.get(id)
   if(p){p.text=text;p.until=performance.now()+duration}
 }
 nav(id,k){
   const p=this.get(id)
   if(!p)return
   if(k==='up'||k==='down')this.select(p,p.index+(k==='up'?-1:1))
   if(k==='left'||k==='right'){
     if(p.key==='cabin'&&p.details.scrollHeight<=p.details.clientHeight+1){
       p.el.querySelector('.book').turn(k==='left'?-1:1)
       return
     }
     const d=p.details
     if(d.scrollHeight>d.clientHeight+1)d.scrollTop+=(k==='right'?1:-1)*d.clientHeight*.78
     else this.select(p,p.index+(k==='left'?-1:1))
   }
   if(k==='accept'){
     audio.play('open')
     this.run(id,p.items[p.index][1])
   }else if(k==='back'||k==='map'||k==='pack')this.run(id,p.back)
 }
 update(s,view,time){
   for(const [id,p] of this.opened){
     const f=view.frames?.[id],a=s.players[id]
     if(!f||!a||a.down){this.close(id);continue}
     const box=[f.x,f.y,f.w,f.h,innerWidth,innerHeight].join('/')
     if(p.box!==box){
       p.box=box
       Object.assign(p.el.style,{left:f.x+'%',top:f.y+'%',width:f.w+'%',height:f.h+'%'})
       this.select(p,p.index,false)
     }
     const danger=unsafe(s,a)
     const status=a.fence?'Fencing · Live':Math.ceil(a.hp)+' hp · '+(danger?'In danger':'Live')
     if(p.health.textContent!==status){
       p.health.textContent=status
       p.health.classList.toggle('danger',!!danger)
     }
     const top=p.nav.scrollTop>1,bottom=p.nav.scrollHeight-p.nav.clientHeight-p.nav.scrollTop>1
     const count=top||bottom?(top?'↑ ':'')+(p.index+1)+' / '+p.items.length+(bottom?' ↓':''):''
     if(p.counter.textContent!==count)p.counter.textContent=count
     const mode=id===0?this.controls.mode:this.controls.slots.second===id?'second':'pad'
     const b=binds[mode]
     const pad=mode==='pad'
     const keys=this.controls.profile[mode]
     const read=pad?'← →':keys?pretty(keys.left)+' '+pretty(keys.right):''
     const caption=time<p.until?p.text:mode==='touch'?'Tap a row to choose':
       (pad?'A':b.use)+' Choose   ·   '+(pad?'B':b.dash)+' Back'+(p.details.scrollHeight>p.details.clientHeight+1?'   ·   '+read+' Read':'')
     if(p.caption.textContent!==caption)p.caption.textContent=caption
   }
 }
}
