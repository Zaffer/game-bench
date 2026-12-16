import {icon} from './icons.js'
import {Y} from './world.js'

const one={KeyW:'up',KeyA:'left',KeyS:'down',KeyD:'right',KeyJ:'hit',KeyK:'flare',KeyE:'use',Space:'dash',ShiftLeft:'dash',KeyQ:'heal'}
const two={ArrowUp:'up',ArrowLeft:'left',ArrowDown:'down',ArrowRight:'right',Numpad1:'hit',Numpad2:'flare',Numpad3:'dash',Numpad0:'use',Numpad4:'heal',Slash:'hit',Period:'flare',Comma:'dash',Enter:'use',ShiftRight:'heal'}
const otherMenu={KeyO:'pack',KeyP:'map',Numpad5:'pack',Numpad6:'map'}
const nav={ArrowLeft:'left',ArrowRight:'right',KeyA:'left',KeyD:'right',KeyW:'up',KeyS:'down',ArrowUp:'up',ArrowDown:'down',Enter:'accept',Space:'accept',KeyJ:'accept',Escape:'back',Backspace:'back',KeyM:'map',KeyI:'pack',Tab:'pack'}
const names={hit:'Strike',dash:'Dash',flare:'Flare',use:'Use',heal:'Heal'}
export const binds={
 keyboard:{move:'WASD',aim:'Mouse',hit:'J',dash:'Space',flare:'K',use:'E',heal:'Q',map:'M',pack:'I',menu:'Esc'},
 second:{move:'Arrows',aim:'Auto',hit:'/',dash:',',flare:'.',use:'Enter',heal:'R Shift'},
 pad:{move:'L stick',aim:'R stick',hit:'X / RT',dash:'B',flare:'Y / LT',use:'A',heal:'LB',map:'View',pack:'D-pad ↑',menu:'Start'},
 touch:{move:'Left thumb',aim:'Auto',hit:'Sword',dash:'Chevrons',flare:'Star',use:'Diamond',heal:'Flask',map:'Map',pack:'Pack',menu:'Menu'}
}
export class Controls{
 constructor(api){
   this.api=api
   this.mode=matchMedia('(pointer: coarse)').matches?'touch':'keyboard'
   this.held={keyboard:{},second:{},touch:{}}
   this.pending={};this.slots={};this.prev={}
   this.mouse={x:0,y:0,hit:false,flare:false}
   this.stick={x:0,y:0}
   this.ignore=new Set()
   window.addEventListener('keydown',e=>{
    if(api.online()||e.ctrlKey||e.metaKey||e.altKey)return
    const k=e.code
    if(e.repeat)return
    if(!nav[k]&&!one[k]&&!two[k]&&!otherMenu[k]&&k!=='KeyF')return
    e.preventDefault();api.unlock()
    if(!two[k]||!this.slots.second||api.menu())this.selectMode('keyboard')
    if(otherMenu[k]&&this.slots.second){api.nav(otherMenu[k],this.slots.second);return}
    if(k==='KeyF'){api.nav('full');return}
    if(api.menu()){if(nav[k])api.nav(nav[k]);return}
    if(nav[k]&&['map','pack','back'].includes(nav[k])){api.nav(nav[k]);return}
    const device=one[k]?'keyboard':'second'
    const what=one[k]||two[k]
    if(device==='second'&&this.slots.second==null){
      if(k==='Enter'){
        this.joinKey=setTimeout(()=>{
          if(!api.menu()&&this.slots.second==null)api.join('second')
          this.joinKey=null
        },560)
        return
      }
      if(what&&['left','right','up','down'].includes(what)){
        this.held.keyboard[what]=true
      }
      return
    }
    if(what)this.press(device,what)
   })
   window.addEventListener('keyup',e=>{
    const k=e.code
    if(k==='Enter'&&this.joinKey!=null){
      clearTimeout(this.joinKey);this.joinKey=null
      if(!api.menu())api.inviteHint()
    }
    if(one[k])delete this.held.keyboard[one[k]]
    if(two[k]){
      delete this.held.second[two[k]]
      if(k.startsWith('Arrow')&&this.slots.second==null)delete this.held.keyboard[two[k]]
    }
   })
   const canvas=document.querySelector('#sea')
   canvas.oncontextmenu=e=>e.preventDefault()
   canvas.onpointerdown=e=>{
    if(api.menu()||e.pointerType==='touch')return
    api.unlock();this.selectMode('keyboard')
    this.mouse.x=e.clientX;this.mouse.y=e.clientY
    if(e.button===0)this.mouse.hit=true
    if(e.button===2)this.mouse.flare=true
    this.buffer('keyboard',e.button===2?'flare':'hit')
   }
   window.addEventListener('pointermove',e=>{
    if(e.pointerType==='mouse'){this.mouse.x=e.clientX;this.mouse.y=e.clientY}
   })
   window.addEventListener('pointerup',e=>{
    if(e.button===0)this.mouse.hit=false
    if(e.button===2)this.mouse.flare=false
   })
   window.addEventListener('pointerdown',e=>{
     api.unlock();if(e.pointerType==='touch')this.selectMode('touch')
   },true)
   window.addEventListener('blur',()=>{this.clear();api.blur()})
   this.touchUI()
 }
 selectMode(mode){if(this.mode!==mode){this.mode=mode;this.api.mode(mode)}}
 buffer(d,k){
  if(!this.pending[d])this.pending[d]={}
  this.pending[d][k]=performance.now()+145
 }
 press(d,k){
   this.held[d][k]=true
   if(k in names)this.buffer(d,k)
 }
 clear(){
   clearTimeout(this.joinKey);this.joinKey=null
   this.held={keyboard:{},second:{},touch:{}}
   this.mouse.hit=this.mouse.flare=false
   this.pending={}
   this.stick={x:0,y:0}
   document.querySelectorAll('#touch .pressed').forEach(el=>el.classList.remove('pressed'))
   document.querySelector('#knob').style.transform=''
 }
 touchUI(){
   const panel=document.querySelector('#touch')
   panel.innerHTML='<div id="stick"><i id="knob"></i></div>'+Object.entries(names).map(([k,v])=>'<button aria-label="'+v+'" id="t'+k+'">'+icon(k==='hit'?'sword':k)+'</button>').join('')
   for(const k in names){
    const b=document.querySelector('#t'+k)
    b.onpointerdown=e=>{
      e.preventDefault();if(this.api.menu())return
      b.setPointerCapture(e.pointerId);this.press('touch',k);b.classList.add('pressed')
    }
    b.onlostpointercapture=()=>{delete this.held.touch[k];b.classList.remove('pressed')}
   }
   const base=document.querySelector('#stick')
   const drag=e=>{
    if(!base.hasPointerCapture(e.pointerId))return
    let r=base.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2
    let l=Math.max(r.width*.36,Math.hypot(dx,dy))
    this.stick={x:dx/l,y:dy/l}
    document.querySelector('#knob').style.transform='translate('+dx*r.width*.32/l+'px,'+dy*r.width*.32/l+'px)'
   }
   base.onpointerdown=e=>{base.setPointerCapture(e.pointerId);drag(e)}
   base.onpointermove=drag
   base.onlostpointercapture=()=>{
     this.stick={x:0,y:0}
     document.querySelector('#knob').style.transform=''
   }
 }
 poll(){
   const pads=navigator.getGamepads?.()||[]
   for(const device in this.slots)if(device.startsWith('pad')&&!pads[+device.slice(3)]){
     this.api.leave(device);delete this.slots[device];delete this.prev[device]
   }
   for(const pad of pads){
    if(!pad?.connected)continue
    const d='pad'+pad.index,[x=0,y=0,u=0,v=0]=pad.axes
    const b=pad.buttons.map(b=>b.pressed)
    b[12]||=y<-.58;b[13]||=y>.58
    if(this.api.menu()){b[14]||=x<-.58;b[15]||=x>.58}
    const old=this.prev[d]||[]
    const tap=j=>b[j]&&!old[j]
    const menu=this.api.menu()
    if(b.some((p,j)=>p&&!old[j])||Math.hypot(x,y)>.45){
      this.api.unlock()
      if(!Object.keys(this.slots).some(id=>id.startsWith('pad'))&&(menu||!b[9]||this.api.guest()))this.slots[d]=0
      if(this.slots[d]===0||menu)this.selectMode('pad')
    }
    if(menu){
      const key=tap(12)?'up':tap(13)?'down':tap(14)?'left':tap(15)?'right':tap(0)?'accept':tap(1)||tap(9)?'back':null
      if(key)this.api.nav(key)
    }else if(this.slots[d]==null){
      if(tap(9))this.api.join(d)
    }else{
      if(tap(9))this.api.nav('back',this.slots[d])
      if(tap(8))this.api.nav('map',this.slots[d])
      if(tap(12)&&pad.buttons[12]?.pressed)this.api.nav('pack',this.slots[d])
      const h=this.held[d]={}
      for(let [j,k] of [[0,'use'],[1,'dash'],[2,'hit'],[3,'flare'],[4,'heal'],[5,'dash'],[6,'flare'],[7,'hit']]){
        if(tap(j))this.press(d,k)
        else if(b[j]&&(k==='hit'||k==='flare'))h[k]=true
      }
      h.x=Math.abs(x)>.16?x:(+!!b[15]- +!!b[14])
      h.y=Math.abs(y)>.16?y:(+!!pad.buttons[13]?.pressed- +!!pad.buttons[12]?.pressed)
      if(Math.hypot(u,v)>.32)h.aim=Math.atan2(v/Y,u)
    }
    this.prev[d]=b
   }
 }
 read(id,a,view){
   const result={x:0,y:0}
   for(const d of ['keyboard','touch',...Object.keys(this.slots)]){
    if((this.slots[d]??0)!==id)continue
    const h=this.held[d]||{}
    let x=h.x||(+!!h.right- +!!h.left),y=h.y||(+!!h.down- +!!h.up)
    if(d==='touch'){x=this.stick.x;y=this.stick.y}
    if(x||y){
     const digital=d==='keyboard'||d==='second'
     y*=digital?.87:1/Y
     const l=digital?1:Math.min(1,Math.hypot(x,y*Y)),scale=l/Math.hypot(x,y)
     result.x=x*scale;result.y=y*scale
    }
    if(h.aim!=null)result.aim=h.aim
    for(const k of ['hit','flare'])if(h[k])result[k]=true
    if(d==='keyboard'&&(this.mouse.hit||this.mouse.flare)){
      result.aim=view.aim(a,this.mouse.x,this.mouse.y)
      if(this.mouse.hit)result.hit=true
      if(this.mouse.flare)result.flare=true
    }
    for(let k in this.pending[d]){
     if(this.pending[d][k]>=performance.now()){
      result[k]=true
      if(k==='dash'&&a.roll>0||k==='hit'&&a.delay>0||k==='flare'&&a.cast>0)continue
     }
     delete this.pending[d][k]
    }
   }
   return result
 }
}
