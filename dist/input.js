import {icon} from './icons.js'
import {Y} from './world.js'

import {fromSave,configured,describe,assign} from './bindings.js'
export {binds} from './bindings.js'
const nav={ArrowLeft:'left',ArrowRight:'right',KeyA:'left',KeyD:'right',KeyW:'up',KeyS:'down',ArrowUp:'up',ArrowDown:'down',Enter:'accept',Space:'accept',KeyJ:'accept',Escape:'back',Backspace:'back',Tab:'pack'}
const pulses={crescent:[85,.26,.38],perfect:[65,.1,.65],parry:[85,.21,.6],hurt:[105,.42,.2],down:[220,.56,.16],catch:[150,.25,.42],swing:[42,.15,.18],dash:[35,0,.24],fish:[56,0,.5],canvas:[65,.16,.35],buoy:[35,0,.21],post:[150,.21,.5]}
const names={hit:'Strike',dash:'Dash',flare:'Flare',use:'Use',heal:'Heal'}
const ship={hit:'Slow',dash:'Boost',flare:'Sound horn',use:'Land'}
const marks={hit:'anchor',dash:'dash',flare:'sound',use:'use'}
export class Controls{
 constructor(api){
   this.api=api
   this.mode=matchMedia('(pointer: coarse)').matches?'touch':'keyboard'
   this.held={keyboard:{},second:{},touch:{}}
   this.pending={};this.slots={};this.prev={}
   this.clicks={}
   this.mouse={x:0,y:0,hit:false,flare:false}
   this.stick={x:0,y:0}
   this.profile=fromSave(api.layout)
   this.deadzone=api.deadzone||.16
   this.setup()
   this.keys=new Map()
   window.addEventListener('keydown',e=>{
    if(api.online()||e.ctrlKey||e.metaKey||e.altKey)return
    const k=e.code
    if(e.repeat)return
    if(this.capture){
      e.preventDefault()
      if(k==='Escape')api.nav('back')
      else if(this.capture.device!=='pad')this.capture.apply(k)
      return
    }
    const binding=this.bindings.get(k)
    if(!binding&&!nav[k]&&k!=='KeyF')return
    e.preventDefault();api.unlock()
    const [device,what]=binding||[]
    if(device!=='second'||!this.slots.second||api.menu())this.selectMode('keyboard')
    if(k==='KeyF'){api.nav('full');return}
    if(api.menu()){
      const command=nav[k]||(what==='use'&&api.atCards?.()?'accept':['map','pack'].includes(what)?what:null)
      if(command)api.nav(command)
      return
    }
    const seat=this.slots[device]??0
    if(api.panel(0)&&this.slots.second==null&&device==='second'&&nav[k]){
      api.panelKey(0,nav[k])
      return
    }
    if(api.panel(seat)&&device&&(device!=='second'||this.slots.second!=null)){
      const cmd=what==='hit'||what==='use'?'accept':what==='dash'?'back':what
      api.panelKey(seat,cmd)
      return
    }
    if(nav[k]==='back'){api.nav('back');return}
    if(k==='Enter'&&this.slots.second==null){
      this.joinKey=setTimeout(()=>{
        if(!api.menu()&&this.slots.second==null)api.join('second')
        this.joinKey=null
      },560)
      return
    }
    if(device==='second'&&this.slots.second==null){
      if(k.startsWith('Arrow'))this.keyDown(k,'keyboard',nav[k])
      return
    }
    if(['map','pack'].includes(what)){api.nav(what,this.slots[device]||0);return}
    if(what)this.keyDown(k,device,what)
   })
   window.addEventListener('keyup',e=>{
    const k=e.code
    if(k==='Enter'&&this.joinKey!=null){
      clearTimeout(this.joinKey);this.joinKey=null
      if(!api.menu())api.inviteHint()
    }
    const mapping=this.keys.get(k)
    if(!mapping)return
    this.keys.delete(k)
    const [device,action]=mapping
    for(const [d,a] of this.keys.values())if(d===device&&a===action)return
    delete this.held[device][action]
   })
   const canvas=document.querySelector('#sea')
   canvas.oncontextmenu=e=>e.preventDefault()
   canvas.onpointerdown=e=>{
    if(api.menu()||api.panel(0)||e.pointerType==='touch')return
    api.unlock();this.selectMode('keyboard')
    this.mouse.x=e.clientX;this.mouse.y=e.clientY
    if(e.button===0)this.mouse.hit=true
    if(e.button===2)this.mouse.flare=true
    if(e.button===0||e.button===2){
      const key=e.button===2?'flare':'hit'
      this.buffer('keyboard',key)
      this.clicks[key]={x:e.clientX,y:e.clientY}
    }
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
 keyDown(code,device,action){
   this.keys.set(code,[device,action])
   this.press(device,action)
 }
 setup(){
   this.bindings=configured(this.profile)
   this.pad=Object.entries(this.profile.pad).map(([action,j])=>[j,action.replace('2','')])
   describe(this.profile)
 }
 rebind(device,action,code){
   const problem=assign(this.profile,device,action,code)
   if(!problem)this.setup()
   return problem
 }
 reset(){
   this.profile=fromSave(null);this.setup()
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
 release(id){
   for(const [key,[d]] of this.keys)if((this.slots[d]??0)===id)this.keys.delete(key)
   for(const d of ['keyboard','touch',...Object.keys(this.slots)]){
     if((this.slots[d]??0)!==id)continue
     this.held[d]={}
     delete this.pending[d]
   }
   if(id===0){this.mouse.hit=this.mouse.flare=false;this.clicks={};this.stick={x:0,y:0}}
 }
 clear(){
   this.keys.clear()
   clearTimeout(this.joinKey);this.joinKey=null
   this.held={keyboard:{},second:{},touch:{}}
   this.mouse.hit=this.mouse.flare=false
   this.pending={};this.clicks={}
   this.stick={x:0,y:0}
   document.querySelectorAll('#touch .pressed').forEach(el=>el.classList.remove('pressed'))
   document.querySelector('#knob').style.transform=''
 }
 helm(a,lead){
   const state=a?.fence?'duel':!a?.boat?'shore':a.lap==null?'helm':lead?'start':'race'
   if(state===this.deck)return
   this.deck=state
   const duel=state==='duel',boat=!duel&&state!=='shore'
   const panel=document.querySelector('#touch')
   panel.classList.toggle('boat',boat)
   for(const k in names){
     const b=panel.querySelector('#t'+k)
     b.hidden=duel&&k==='heal'||boat&&(k==='heal'||k==='use'&&state==='race')
     if(b.hidden)continue
     const start=k==='use'&&state==='start'
     const label=duel?({hit:'Cut',flare:'Thrust',use:'Rules'}[k]||names[k]):start?'Start race':boat?ship[k]:names[k]
     b.setAttribute('aria-label',label)
     b.innerHTML=icon(boat?marks[k]:k==='hit'?'sword':k)
   }
 }
 touchUI(){
   const panel=document.querySelector('#touch')
   // The field buttons act on pointerdown. A tap can open a menu
   // underneath the finger before Chrome sends its compatibility click.
   // Only suppress those clicks for contacts begun on the field pad.
   panel.addEventListener('touchstart',e=>e.preventDefault(),{passive:false})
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
 vibrate(seat,event){
   const pulse=pulses[event.type]
   if(!pulse||event.type==='swing'&&!event.heavy||document.hidden)return
   const [duration,strongMagnitude,weakMagnitude]=pulse
   for(const key in this.slots){
     if(this.slots[key]!==seat||!key.startsWith('pad'))continue
     const motor=navigator.getGamepads?.()[Number(key.slice(3))]?.vibrationActuator
     if(!motor?.playEffect)continue
     try{motor.playEffect('dual-rumble',{duration,startDelay:0,strongMagnitude,weakMagnitude})?.catch(()=>{})}catch{}
   }
 }
 poll(){
   const pads=navigator.getGamepads?.()||[]
   for(const device in this.slots)if(device.startsWith('pad')&&!pads[+device.slice(3)]){
     this.api.leave(device);delete this.slots[device];delete this.prev[device];delete this.pending[device];delete this.held[device]
   }
   for(const pad of pads){
    if(!pad?.connected)continue
    const d='pad'+pad.index,[x=0,y=0,u=0,v=0]=pad.axes
    const b=pad.buttons.map(b=>b.pressed)
    b[12]||=y<-.58;b[13]||=y>.58
    const personal=!this.api.menu()&&this.api.panel(this.slots[d])
    if(this.api.menu()||personal){b[14]||=x<-.58;b[15]||=x>.58}
    const old=this.prev[d]||[]
    const tap=j=>b[j]&&!old[j]
    const menu=this.api.menu()
    if(b.some((p,j)=>p&&!old[j])||Math.hypot(x,y)>.45){
      this.api.unlock()
      if(!Object.keys(this.slots).some(id=>id.startsWith('pad'))&&(menu||!b[9]||this.api.guest()))this.slots[d]=0
      if(this.slots[d]===0||menu)this.selectMode('pad')
    }
    if(this.capture){
      this.prev[d]=b
      if(tap(9)||tap(1)&&this.capture.device!=='pad')this.api.nav('back')
      else if(this.capture.device==='pad'){
        const j=pad.buttons.findIndex((button,i)=>button.pressed&&tap(i))
        if(j!==-1)this.capture.apply(j)
      }
      continue
    }
    if(menu||personal){
      const key=tap(12)?'up':tap(13)?'down':tap(14)?'left':tap(15)?'right':tap(0)?'accept':tap(1)||tap(9)?'back':null
      if(key||personal&&tap(8)){
        if(personal)this.api.panelKey(this.slots[d],key||'back')
        else this.api.nav(key)
      }
    }else if(this.slots[d]==null){
      if(tap(9))this.api.join(d)
    }else{
      if(tap(9))this.api.nav('back',this.slots[d])
      if(tap(8))this.api.nav('map',this.slots[d])
      if(tap(12)&&pad.buttons[12]?.pressed)this.api.nav('pack',this.slots[d])
      if(this.api.menu()||this.api.panel(this.slots[d])){this.prev[d]=b;continue}
      const h=this.held[d]={}
      for(let [j,k] of this.pad){
        if(tap(j))this.press(d,k)
        else if(b[j]&&(k==='hit'||k==='flare'))h[k]=true
      }
      h.x=Math.abs(x)>this.deadzone?x:(+!!b[15]- +!!b[14])
      h.y=Math.abs(y)>this.deadzone?y:(+!!pad.buttons[13]?.pressed- +!!pad.buttons[12]?.pressed)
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
      const click=d==='keyboard'&&this.clicks[k]
      if(click&&!this.mouse[k])result.aim=view.aim(a,click.x,click.y)
      if(k==='dash'&&a.roll>0||k==='hit'&&a.delay>0||k==='flare'&&a.cast>0)continue
     }
     if(d==='keyboard')delete this.clicks[k]
     delete this.pending[d][k]
    }
   }
   return result
 }
}
