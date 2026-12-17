import {shelled} from './resonance.js'
import {counterWindow} from './combat.js'
import {bearing,gilded} from './reel.js'
import {foundryStatus} from './foundry.js'
import {endBout,fenceCommands,boutStatus,tally} from './fencing.js'
import {Tearoom} from './tearoom.js'
import {plotStatus} from './garden.js'
import {skyStatus} from './orrery.js'
import {table,nearby as atTable,pruneTables} from './cardtable.js'
import {drawVignette} from './vignettes.js'
import {shining} from './crescent.js'
import {heart,lamp,flash} from './calling.js'
import {smithy} from './forge.js'
import {cargo} from './satchel.js'
import {drawPack} from './wharf.js'
import {raceCommands,track,core,ring,racing,raceGoal,startLine,withdraw,timeText,places} from './regatta.js'
import {raceChart} from './buoys.js'
import {patterns,available,fabric,fabrics,tailorReason} from './loom.js'
import {preview} from './atelier.js'
import {boxes,finds,found} from './salvage.js'
import {cabinBody,wheelhouse} from './collection.js'
import {ray,spires} from './tempest.js'
import {sun,columns,beams} from './watch.js'
import {relics,worn,known} from './tokens.js'
import {ports,course,outer,locationName,underway} from './sail.js'
import {boathouse,shaft,exitShaft} from './world.js'
import {horn,canHaul} from './ferry.js'
import {bindingNames,pretty} from './bindings.js'
import {prime} from './terrain.js'
import {unsafe,prices,projects,repaired,workCommands,destinations,blends,teaOf} from './works.js'
import {restoreProgress,options} from './storage.js'
import {Seat,Predictor} from './net.js'
import {species,drawFish,indexFish,album} from './fishing.js'
import {tricks,trait,lessons} from './pip.js'
import {drawActor,drawFerry} from './actors.js'
import {story,intro,entries,page} from './story.js'
import {audio} from './sound.js'
import {Crew} from './rtc.js'
import {View} from './render.js'
import {Controls,binds} from './input.js'
import {Hud,button} from './hud.js'
import {chart,updateCharts} from './charts.js'
import {rows,Panels} from './panels.js'
import {D,clamp,features,walkable,Y,below} from './world.js'
import {hungry,fresh,create,tick,player,projectKeeper,action,party,names,objective,mooring,target,active,maxHeal,runeNames,runeOf} from './sim.js'

const $=sel=>document.querySelector(sel)
const prefix='brinewake:'
function read(key){
 try{return JSON.parse(localStorage.getItem(prefix+key))}catch{return null}
}
function write(key,data){
 try{localStorage.setItem(prefix+key,JSON.stringify(data))}
 catch{notice('Storage unavailable. Keep this tab open to play.')}
}
const opt=options(read('options'))
let progress=restoreProgress(read('save'))
let s=null,screen='title',selection=0,actions=[],back,playing=false,guest=false,timeout
let farewell=null,room=null,cardReceipt=null
let remote={},lastSync=0,predictor=null,now=0,quit=false
const view=new View($('#sea'))
const hud=new Hud($('#hud'),k=>k==='use'?sendAction('use'):nav(({bag:'pack',menu:'back'})[k]||k))
const crew=new Crew({
 canInvite:id=>!s?.players[id],
 onPanel:()=>controls.clear(),
 onJoin:id=>{
   if(id){
     if(!playing)begin()
     resume()
     remote[id]=new Seat();add(id);crew.send(id,{state:s,acks:{}})
   }else{
     guest=true;controls.clear();controls.slots={};predictor=new Predictor()
   }
 },
 onLeave:id=>{if(s){leaveSeat(id);room?.update(performance.now());delete remote[id];notice('P'+(id+1)+' left the crew')}},
 onClose:reason=>{
   if(!guest)return
   guest=false
   if(!quit)title()
   if(reason)notice(reason)
 },
 onData(id,msg){
   if(guest){
     if(msg.state&&(!viewingGuest||msg.state.t>=s.t)){
       s=predictor.reconcile(msg.state,crew.id,msg.acks?.[crew.id]||0,viewingGuest?s:null)
       if(!playing||!viewingGuest){viewingGuest=true;showGame();resume();if(!s.p.tide)prologue();else notice('Joined the crew as '+names[crew.id])}
     }
     if(msg.receipt&&msg.receipt===receipt&&s){
       if(screen==='cards'&&cardReceipt){
         const done=cardReceipt;cardReceipt=null
         done(msg.accepted)
       }
       if(screen==='fox')companion(crew.id,selection)
       if(screen==='pack')pack(selection)
       if(screen==='tryCloth')loft(crew.id)
       if(screen==='relics')relicMenu(crew.id,selection)
       if(screen==='board')works(crew.id,selection)
       if(screen==='forge')forge(crew.id,selection)
     }
     if(msg.fx&&s)events(msg.fx.filter(e=>e.owner!==crew.id))
     if(msg.state&&room)room.update(performance.now())
   }else if(s&&id&&s.players[id]){
     if(msg.rows)remote[id]?.receive(msg)
     if(typeof msg.cmd==='string'&&msg.cmd.startsWith('cards/')){
       const accepted=action(s,s.players[id],msg.cmd)
       if(accepted){save();room?.update(performance.now())}
       crew.send(id,{...snapshot(),receipt:msg.receipt,accepted:!!accepted})
     }else if([...fenceCommands,...raceCommands,...fabrics,...relics.map(r=>'equip'+r.key),...ports.map(h=>h.key),...workCommands,'arms','coat','glass','cycle','stargaze','aid','meal','home','pier','lantern','use','pet','share','recall','lesson0','lesson1','lesson2'].includes(msg.cmd)){
       action(s,s.players[id],msg.cmd)
       crew.send(id,{...snapshot(),receipt:msg.receipt})
     }
   }
 }
})
let viewingGuest=false,menuSeat=0,receipt=0
const controls=new Controls({
 panel:id=>panels.get(id),panelKey:(id,k)=>panels.nav(id,k),
 layout:read('keys'),deadzone:opt.deadzone,
 menu:()=>!!screen||crew.visible,atCards:()=>screen==='cards',guest:()=>guest,
 inviteHint:()=>notice(guest?'Host manages local seats':'Hold Enter to add a keyboard player',1800),
 online:()=>crew.visible,nav,unlock:()=>audio.unlock(),mode:legend,
 blur:()=>{if(playing&&!screen&&crew.role==='solo'&&!crew.visible)pause()},
 join:device=>{
   if(guest){notice('Local seats are managed by the host');return}
   const id=[1,2,3].find(i=>crew.available(i)&&!s.players[i])
   if(!id){notice('Crew is full');return}
   controls.slots[device]=id;add(id)
 },
 leave:device=>{
   const id=controls.slots[device]
   if(id&&s){leaveSeat(id);if(menuSeat===id){menuSeat=0;if(screen)pause()}}
   if(!id&&playing&&!screen)pause()
   notice('Controller disconnected')
 }
})
let activePanel=null
const panels=new Panels(controls,(id,fn)=>{
 const previous=activePanel,prevSeat=menuSeat
 activePanel=menuSeat=id
 try{return fn()}finally{activePanel=previous;menuSeat=prevSeat}
})
function field(id,fn){
 // The same shortcut has the same owner regardless of distance to
 // friends or enemies. Use Pause for the shared version of the chart.
 if(!screen&&localIds().length>1)return panels.run(id,fn)
 menuSeat=id
 return fn()
}
// Refresh open counters when a different keeper spends brass, equips
// gear or takes a catch. A request is still validated on the host.
let seenStock='',seenRace=''
const boltBySeat={}
function checkStock(){
 const p=s.p
 const stock=[s.request,s.bout?.ids,p.scrap,p.herbs,p.fish,p.works,p.arms,p.coat,p.glass,p.kills,p.pip,p.follows,p.trick,p.open.length,p.prism,p.gems,p.relics,p.visited.length,p.cloth,...p.plot.doses,...p.dress].join('/')
 const race=[s.cup?.phase,s.cup?.ids,s.cup?.results.length,p.best,p.cups].join('/')
 const changed=seenRace!==race
 if(seenStock===stock&&!changed)return
 seenRace=race
 seenStock=stock
 function refresh(id,key,index){
   if(key==='spar')practice(id,index)
   if(key==='cup'&&changed)cupMenu(id,index)
   if(key==='pack')pack(index)
   if(key==='board')works(id,index)
   if(key==='forge')forge(id,index)
   if(key==='fox')companion(id,index)
   if(key==='relics')relicMenu(id,index)
   if(key==='catches')catches()
   if(key==='loft')loft(id,index)
   if(key==='tryCloth')tryCloth(id,boltBySeat[id])
 }
 for(const [id,{key,index}] of panels.opened)panels.run(id,()=>refresh(id,key,index))
 if(screen&&crew.role!=='solo'&&s.players[menuSeat])refresh(menuSeat,screen,selection)
}
function panelRoot(){return activePanel==null?$('#modal'):panels.get(activePanel).el}
const localIds=()=>guest?[crew.id]:[...new Set([0,...Object.values(controls.slots)])]
// Preserve a seat through input device changes and network interruptions
// in this session. A controller reconnect cannot heal a downed keeper.
const reserves=new WeakMap()
function leaveSeat(id){
 panels.close(id)
 const a=s.players[id]
 if(!a)return
 endBout(s,a)
 withdraw(s,a)
 const seats=reserves.get(s)||{}
 seats[id]={...a,fish:null,move:0}
 reserves.set(s,seats)
 s.players[id]=null
 pruneTables(s)
}
function add(id){
 const prev=reserves.get(s)?.[id]
 if(prev){
   delete reserves.get(s)[id]
   if(s.trial||s.angler||s.west||party(s).some(a=>unsafe(s,a))){
     s.players[id]=prev
     notice('P'+(id+1)+' · '+names[id]+' returned to the fight')
     return
   }
 }

 const lead=s.players[0]
 const b=s.players[id]=player(id,s.p,lead)
 if(prev&&!prev.down&&lead.zone!==0)Object.assign(b,{hp:prev.hp,vials:prev.vials,mp:prev.mp,ward:prev.ward})
 for(let j=0;j<16;j++){
   const dir=j*Math.PI/8
   let x=lead.x+Math.cos(dir)*33,y=lead.y+Math.sin(dir)*33
   if((lead.boat?underway(x,y):walkable(x,y,s.p.tide))&&party(s).every(a=>a===b||D(a,{x,y})>25)){b.x=x;b.y=y;break}
 }
 notice('P'+(id+1)+' · '+names[id]+' joined the crew')
}
function save(){
 if(!s||guest||viewingGuest)return
 progress=s.p
 write('save',progress)
}
function mix(){
 audio.mix(opt.mute?0:opt.music,opt.mute?0:opt.sfx)
 write('options',opt)
 $('#quick').innerHTML=button(opt.mute?'muted':'sound',opt.mute?'Unmute':'Mute')+button('full','Fullscreen')
}
function notice(text,duration=3200){
 if(activePanel!=null)return panels.notify(activePanel,text,duration)
 clearTimeout(timeout)
 $('#notice').textContent=text;$('#notice').classList.add('show')
 timeout=setTimeout(()=>$('#notice').classList.remove('show'),duration)
}
function legend(mode=controls.mode){
 $('#hud').hidden=!playing||screen==='farewell'||screen==='ending'
 $('#legend').innerHTML=mode==='touch'?'':mode==='pad'?'<span class="key"><kbd>↑ ↓</kbd> Navigate</span><span class="key"><kbd>A</kbd> Select</span>':'<span class="key"><kbd>↑ ↓</kbd> Navigate</span><span class="key"><kbd>Enter</kbd> Select</span>'
 $('#touch').hidden=!playing||mode!=='touch'||!!screen
}
async function full(){
 try{
   if(document.fullscreenElement)await document.exitFullscreen()
   else await document.documentElement.requestFullscreen({navigationUI:'hide'})
 }catch{notice('Fullscreen is unavailable in this window')}
}
$('#quick').onclick=e=>{
 const k=e.target.closest('button')?.dataset.do
 if(k==='full')full()
 else if(k){opt.mute=!opt.mute;mix()}
}
for(let i=0;i<56;i++){
 const m=document.createElement('i')
 m.style.cssText='left:'+Math.random()*100+'%;top:'+Math.random()*110+'%;animation-delay:-'+Math.random()*18+'s;animation-duration:'+(8+Math.random()*11)+'s'
 $('#motes').append(m)
}
function select(i,sound=true){
 const rows=document.querySelectorAll(screen==='title'?'#mainMenu .row':'#modal .row')
 if(!rows.length)return
 selection=(i+rows.length)%rows.length
 rows.forEach((r,j)=>r.classList.toggle('sel',j===selection))
 if(screen!=='title')rows[selection].scrollIntoView({block:'nearest'})
 if(sound)audio.play('select')
}
function buttons(nav,items,start){
 actions=items.map(it=>it[1])
 nav.innerHTML=rows(items)
 select(start,false)
}
for(const panel of [$('#mainMenu'),$('#modal')]){
 const rowIndex=e=>{
   const row=e.target.closest('button.row')
   return row&&row.isConnected?[...row.parentElement.children].indexOf(row):-1
 }
 panel.addEventListener('pointermove',e=>{
   if(e.pointerType!=='mouse')return
   const i=rowIndex(e)
   if(i!==-1&&i!==selection)select(i)
 })
 panel.addEventListener('click',e=>{
   const i=rowIndex(e)
   if(i!==-1){select(i,false);navAction()}
 })
}
function navAction(){
 audio.play('open')
 actions[selection]?.()
}
function paintStory(root,id){
 const art=root.querySelector('canvas[data-story]')
 if(art)drawVignette(art,Number(art.dataset.story),id)
}
function closeRoom(){
 if(!room)return
 if(!viewingGuest||guest)room.close()
 room=null;cardReceipt=null
}
function openRoom(id,agreed=false){
 if(room||screen||!atTable(s.players[id]))return
 if(localIds().some(i=>unsafe(s,s.players[i])||racing(s.players[i]))){
   notice('Wait for the other keepers to reach safety first.')
   return
 }
 if(!agreed&&localIds().length>1){
   field(id,()=>sheet('shareCards','Three Tides',
     '<p>Cards take the whole screen. '+(crew.role==='solo'?'The adventure pauses for everyone.':'Online play continues.')+'</p><p>Ready to share the table? Either player can take a turn.</p>',
     [['Share the screen',()=>openRoom(id,true),'crew'],['Stay in the field',resume,'back']],resume))
   return
 }
 panels.reset();controls.clear()
 screen='cards';menuSeat=id;back=null;actions=[]
 $('#modal').hidden=false;$('#prologue').hidden=true
 $('#notice').classList.remove('show')
 legend()
 room=new Tearoom($('#modal'),id,{
   state:()=>s,names,online:()=>crew.role!=='solo',notice,exit:resume,
   request:(cmd,done)=>{
     if(guest){
       cardReceipt=done
       crew.send(0,{cmd,receipt:++receipt})
     }else{
       const ok=action(s,s.players[id],cmd)
       save();done?.(ok)
     }
   }
 })
}
function sheet(key,heading,body,items,exit,start=0){
 if(activePanel!=null){
   $('#prologue').hidden=true
   const el=panels.show(activePanel,key,heading,body,items,exit,start)
   paintStory(el,activePanel)
   return el
 }
 closeRoom()
 panels.reset()
 clearFarewell()
 controls.capture=null
 screen=key;back=exit;$('#prologue').hidden=true
 $('#notice').classList.remove('show')
 controls.clear()
 $('#modal').hidden=false
 $('#modal').innerHTML='<div class="sheet '+key+'"><h2>'+heading+'</h2>'+body+'<nav></nav></div>'
 buttons($('#modal nav'),items,start)
 paintStory($('#modal'),crew.id)
 legend()
}
function nav(k,seat=0){
 if(screen==='farewell'){
   if(k==='back'&&farewell.age>.45||k==='accept'&&farewell.age>1.65)ending()
   if(k==='full')full()
   return
 }
 if(crew.visible){crew.navigate(k);return}
 if(k==='full'){full();return}
 if(screen==='cards'){room?.nav(k);return}
 if(!screen){
  menuSeat=guest?crew.id:seat
  if(panels.get(menuSeat)){panels.nav(menuSeat,k);return}
  if(k==='back')pause()
  if(k==='map')field(menuSeat,map)
  if(k==='pack')field(menuSeat,racing(s.players[menuSeat])?map:pack)
  return
 }
 if(screen==='cabin'&&(k==='left'||k==='right')){
   $('#modal .book').turn(k==='left'?-1:1)
   return
 }
 if(k==='back'||(screen==='map'||screen==='cup')&&k==='map'||screen==='pack'&&k==='pack')back?.()
 if(['up','down','left','right'].includes(k)){
   const rows=$('#modal nav')
   const two=screen!=='title'&&rows&&getComputedStyle(rows).display==='grid'
   if(k==='left'||k==='right'){
     if(two)select(selection+(k==='right'?1:-1))
   }else if(!two)select(selection+(k==='up'?-1:1))
   else{
     const columns=Math.ceil(actions.length/2)
     const row=(Math.floor(selection/2)+(k==='up'?-1:1)+columns)%columns
     select(Math.min(row*2+selection%2,actions.length-1))
   }
 }
 if(k==='accept')navAction()
}
function title(){
 closeRoom()
 panels.reset()
 clearFarewell()
 controls.capture=null
 prime(progress?.tide||0,opt.zoom)
 if(progress?.tide)prime(0,opt.zoom)
 if(playing)save()
 quit=true;crew.close();quit=false
 view.layout(1);playing=false;screen='title';s=null;back=null;remote={};viewingGuest=false
 for(let k in controls.slots)if(controls.slots[k])delete controls.slots[k]
 $('#title').hidden=false;$('#prologue').hidden=true
 $('#sea').hidden=$('#hud').hidden=$('#modal').hidden=true;$('#modal').replaceChildren()
 $('#notice').classList.remove('show')
 controls.clear();legend()
 buttons($('#mainMenu'),[
   [progress?'Continue':'Begin Journey',begin,progress?'play':'sword'],
   ['Play Together',together,'crew'],['Settings',settings,'settings'],['Exit',()=>location.assign('/'),'exit']
 ],0)
}
let introTimer
function prologue(){
 clearTimeout(introTimer)
 $('#prologue').innerHTML=intro()
 $('#prologue').hidden=false
 paintStory($('#prologue'),crew.id)
 introTimer=setTimeout(()=>$('#prologue').hidden=true,7400)
 audio.play('whistle')
}
function showGame(){
 playing=true;view.init=false;view.fx=[]
 $('#title').hidden=true
 $('#sea').hidden=$('#hud').hidden=false
}
function begin(){
 const first=!progress
 s=create(progress||fresh())
 showGame();resume();save()
 if(first)prologue()
}
function resume(){
 if(activePanel!=null)return panels.close(activePanel)
 closeRoom()
 panels.reset()
 clearFarewell()
 controls.capture=null
 menuSeat=crew.id
 screen='';back=null;actions=[];$('#modal').hidden=true;$('#modal').replaceChildren()
 controls.clear();legend()
}
function pause(){
 sheet('pause',crew.role==='solo'?'Paused':'Crew menu',crew.role==='solo'?'':'<p class="tip">Online play continues.</p>',[
  ['Resume',resume,'play'],['Sea chart',map,'map'],['Keeper’s pack',pack,'bag'],['Keeper’s log',journal,'anchor'],['Play together',together,'crew'],['Controls',()=>help(pause),'gamepad'],['Settings',settings,'settings'],['Save & title',title,'exit']
 ],resume)
}
function settings(index=0){
 const exit=playing?pause:title
 const volume=(key,i)=>()=>{
   opt[key]=opt[key]>=.99?0:Math.round(opt[key]*5+1)/5;opt.mute=false;mix();settings(i)
 }
 const items=[
  ['Music',volume('music',0),'sound',opt.mute?'Muted':Math.round(100*opt.music)+'%'],
  ['Effects',volume('sfx',1),'sound',opt.mute?'Muted':Math.round(100*opt.sfx)+'%'],
  ['Camera shake',()=>{opt.shake=!opt.shake;mix();settings(2)},'dash',opt.shake?'On':'Off'],
  ['View scale',()=>{opt.zoom=opt.zoom===1?1.2:opt.zoom===1.2?.84:1;mix();settings(3)},'compass',Math.round(opt.zoom*100)+'%'],
  ['Fullscreen',full,'full'],['Controls',()=>help(settings),'gamepad'],
  ['Control guide',()=>{opt.guide=!opt.guide;mix();settings(6)},'gamepad',opt.guide?'On':'Off']
 ]
 if(!playing&&progress)items.push(['New journey',reset,'sword'])
 items.push(['Back',exit,'back'])
 sheet('settings','Settings','',items,exit,index)
}
function reset(){
 prime(0,opt.zoom)
 sheet('reset','New journey','<p>Replace the saved crossing on this device? This will erase your progress.</p>',[
  ['Keep my save',settings,'back'],['Erase & begin',()=>{progress=null;begin()},'sword']
 ],settings)
}
const deviceNames={keyboard:'Player one keys',second:'Player two keys',pad:'Controller'}
function remap(device,exit,idx=0){
 const pad=device==='pad'
 const items=Object.keys(controls.profile[device]).map((action,i)=>{
   const val=pretty(controls.profile[device][action])
   return [bindingNames[action],()=>{
     const cancel=()=>remap(device,exit,i)
     const text=pad?'Press a face button, shoulder button, trigger or stick click. Start cancels.':'Press a new key. Escape cancels.'
     sheet('listen',bindingNames[action],'<p>'+text+'</p><p class="tip">If already assigned to this player, the two actions swap.</p>',[['Cancel',cancel,'back']],cancel)
     controls.capture={device,apply:code=>{
       const problem=controls.rebind(device,action,code)
       if(problem){notice(problem);return}
       write('keys',controls.profile)
       cancel()
     }}
   },null,val]
 })
 if(pad)items.push(['Stick dead zone',()=>{
    const levels=[.1,.16,.23,.3]
    controls.deadzone=opt.deadzone=levels[(levels.indexOf(controls.deadzone)+1)%levels.length]
    mix();remap(device,exit,8)
 },null,Math.round(controls.deadzone*100)+'%'])
 if(pad)items.push(['Vibration',()=>{
    opt.vibration=!opt.vibration
    mix()
    if(opt.vibration)controls.vibrate(0,{type:'parry'})
    remap(device,exit,9)
 },null,opt.vibration?'On':'Off'])
 const reset=()=>sheet('reset','Default controls','<p>Restore both keyboard layouts, controller buttons and stick sensitivity?</p>',[
   ['Keep my controls',()=>remap(device,exit),'back'],
   ['Reset controls',()=>{
     controls.reset();opt.vibration=true;opt.deadzone=controls.deadzone=.16;mix()
     write('keys',controls.profile);remap(device,exit)
   },'settings']
 ],()=>remap(device,exit))
 items.push(['Reset all controls',reset,'settings'],['Back',exit,'back'])
 const text=pad?'Button names use the standard layout. Start, View and D-pad shortcuts stay fixed.':'Pick a field action to change its key. Arrow keys, Enter and Escape always navigate menus.'
 sheet('bindings',deviceNames[device],'<p class="tip">'+text+'</p>',items,exit,idx)
}
function help(exit){
 const rows=Object.keys(binds.keyboard).map(key=>'<span>'+key.toUpperCase()+'</span><span>'+binds.keyboard[key]+'</span><span>'+binds.pad[key]+'</span>').join('')
 sheet('controls','Controls','<div class="bindingGrid"><span></span><span>Keys</span><span>Pad</span>'+rows+'</div><p>Hold strike or flare to auto-aim. Mouse buttons aim and fire. Tap strike on gold to stagger the pack. Strike on blue to send a wave.</p><p>Touch the left stick to run. Sword strikes, star fires, chevrons dash, diamond interacts and flask heals.</p>',[
   ...Object.entries(deviceNames).map(([device,name])=>[name,()=>remap(device,()=>help(exit)),'settings']),
   ['Back',exit,'back']
 ],exit)
}
function together(){
 const exit=playing?pause:title
 let items=[]
 if(!guest){
  if(controls.slots.second==null&&(!playing||party(s).length<4))items.push(['Two on keyboard',()=>{
    if(!playing)begin()
    resume();controls.api.join('second')
  },'crew'])
  if(!playing)items.push(['Start with gamepads',begin,'gamepad'])
  if(playing&&localIds().length>1)items.push(['Split screen',()=>{opt.split=!opt.split;mix();together()},'gamepad',opt.split?'Always':'Auto'])
  for(const d in controls.slots)if(controls.slots[d])items.push(['Remove P'+(controls.slots[d]+1),()=>{
    leaveSeat(controls.slots[d]);delete controls.slots[d];menuSeat=0;together()
  },'exit'])
 }
 items.push(['Online crew',()=>crew.open(),'anchor'],['Back',exit,'back'])
 sheet('together','Play Together','<p><em>Couch</em> · Join with Start on another controller or hold Enter.</p><p>P2 · '+binds.second.move+' to move, '+binds.second.hit+' to strike, '+binds.second.flare+' to flare, '+binds.second.dash+' to dash, '+binds.second.use+' to interact and '+binds.second.heal+' to heal. Pack on '+binds.second.pack+', chart on '+binds.second.map+'.</p><p>Live menus · Move to browse, interact to select, dash to close. <em>Pause</em> shares the chart.</p><p><em>Online</em> · Up to four share the host’s world and progress.</p>',items,exit)
}
function sendAction(cmd,id=crew.id){
 if(guest)crew.send(0,{cmd,receipt:++receipt})
 else action(s,s.players[id],cmd)
 save()
}
function practice(id,index=0){
 const a=s.players[id],b=s.bout,items=[]
 const beat=cmd=>()=>{sendAction(cmd,id);resume()}
 let line='<p>Two wooden swords. First to <em>three touches</em>. No wounds or supplies spent. After 12 seconds the centre wins the touch.</p>'
 if(!b){
   if(s.request===id)items.push(['Withdraw challenge',beat('sparStop'),'back'])
   else if(s.request!=null)items.push(['Duel '+names[s.request],beat('sparAccept'),'sword'])
   else{
     items.push(['Edda’s memory',beat('sparEdda'),'sword','Practice'],['The captain',beat('sparCaptain'),'anchor','Expert'])
     if(party(s).length>1)items.push(['Offer a duel',beat('sparOffer'),'crew'])
   }
   line+='<p>'+(s.request!=null?'Both keepers must stay by the rack to begin.':s.p.lesson?'Edda’s lesson · The lights shine wider at the Court.':'“Feet first. Sword second.” Beat Edda’s memory to widen the lights at the Court.')+'</p>'
 }else{
   line='<p><em>'+tally(b)+'</em> · First to three. The bout continues in live play.</p>'
   if(a.fence)items.push(['Keep fencing',resume,'sword'],['Concede',beat('sparStop'),'back'])
 }
 if(!a.fence)items.push(['Step away',resume,'back'])
 sheet('spar','Plum circle',line+'<p><em>Strike</em> cuts wide. <em>Flare</em> becomes a long thrust. Tap strike on gold to counter. Dash to evade or feint before gold. Interact for rules.</p>',items,resume,index)
}
function cupMenu(id,index=0){
 const c=s.cup,a=s.players[id],entered=racing(a)
 const whole=activePanel==null&&localIds().length>1
 const back=entered?resume:map
 const line=cmd=>{
   sendAction(cmd,id)
   if(whole)for(let i of localIds())if(i!==id)sendAction('cupJoin',i)
   resume()
 }
 const items=[]
 let tip=''
 if(entered){
   items.push(['Resume',resume,'play'])
   if(startLine(c,id))items.push(['Start the race',()=>{sendAction('cupStart',id);resume()},'journey'])
   items.push(['Leave the race',()=>{sendAction('cupWithdraw',id);resume()},'exit',names[id]])
 }else{
   if(!c){
     items.push(['Easy wind',()=>line('cup0'),'journey','Leisurely'],['Full sail',()=>line('cup1'),'flare','Expert'])
     tip=whole?'Enter together.':'Join at the line. Friends can enter from their own charts.'
   }else if(c.phase==='line'){
     items.push(['Join the race',()=>line('cupJoin'),'crew',names[c.lead]])
   }else tip='A race is in progress. Wait for the crew to return.'
   if(s.podium)items.push(['Last results',()=>podium(id),'anchor'])
   items.push(['Back to chart',map,'back'])
 }
 const record=s.p.best?'Best time '+timeText(s.p.best)+' · '+s.p.cups+' wins':'Win the Pennant of dawn for your crew.'
 if(c)tip=c.phase==='line'?'At the line · '+c.ids.map(i=>names[i]).join(', ')+' and Lio':c.results.length+' / '+(c.ids.length+1)+' across the line.'
 sheet('cup','Lantern Cup',raceChart()+'<p>Race Lio around 19 lanterns. Follow <em>gold arrows</em>. Blue shows the next turn. Sail the white dot into each ring. Centre hits recharge boost.</p><p>'+tip+'</p><p class="tip">'+record+'</p>',items,back,Math.min(index,items.length-1))
}
function podium(id){
 const {results,hard}=s.podium
 const list=results.map((r,i)=>'<div class="finishLine"><b>'+(r.time?places[i]:'—')+'</b><span>'+(r.id===4?'Lio':names[r.id])+'</span><small>'+r.cores+' cores</small><strong>'+(r.time?timeText(r.time):r.passed+' / '+track.length)+'</strong></div>').join('')
 const win=results[0]?.id!==4&&results[0]?.time
 const reward=win?'Crew prize · 6 brass'+(s.p.cups===1?' · Pennant of dawn unlocked':''):'Try cutting the corner at a tight turn.'
 const best=s.p.best?' · Crew best '+timeText(s.p.best):''
 sheet('podium','Lantern Cup','<p class="tip">'+(hard?'Full sail':'Easy wind')+best+'</p>'+list+'<p>'+reward+'</p>',[
  ['Keep sailing',resume,'play'],['New race',()=>cupMenu(id),'journey'],['Return to Gullhaven',()=>{
    const ids=activePanel==null?localIds().filter(i=>s.podium.ids.includes(i)):[id]
    for(const i of ids)sendAction('home',i)
    resume()
  },'anchor']
 ],resume)
}
function map(south=outer(s.players[menuSeat])){
 const id=menuSeat,a=s.players[id],mine=below(a)
 if(a.fence)return practice(id)
 if(racing(a))return cupMenu(id)
 const contest=['Lantern Cup',()=>cupMenu(id),'journey',s.cup?.phase==='line'?'Join':s.cup?'Racing':s.p.best?timeText(s.p.best):'Race Lio']
 if(south&&s.p.won){
   const tip=a.boat?'Dash to boost. Hold strike to slow down. Flare sounds your horn. Use near a shore to land.':'Cast off west of the ferry pier, or from the edge of any outer island.'
   sheet('map','The outer sea',chart(s,id,true)+'<p class="tip">'+tip+'</p>',[
     ['Return to the field',resume,'back'],
     ['Set course',()=>courses(id),'compass',course(s.p,a).name],
     contest,
     ['Crossing chart',()=>map(false),'map'],
     ['Travel to Gullhaven',()=>{sendAction('home',id);resume()},'anchor'],
     ...(repaired(s.p,1)?[['Hail a boat',()=>passages(id),'journey']]:[])
   ],resume)
   return
 }
 sheet('map',mine?'Sea cave':'Sea chart',chart(s,id)+'<p class="tip">'+objective(s,s.players[id])+'</p><p class="tip">'+(mine?s.p.prism?'The gate stands open. Take the southern stair out, or travel home from here.':'Stand behind a lens and push. Aim each beam north, then in toward the diamond.':'Dashes mark submerged roads. The works board is west of the light. The card table is south of the forge.')+'</p>',[
  ['Return to the field',resume,'back'],[(localIds().length>1?names[id]+' · ':'')+'Travel to Gullhaven',()=>{sendAction('home',id);resume()},'anchor'],
  ...(s.p.won&&!mine?[['Outer sea chart',()=>map(true),'map'],contest]:[]),
  ...(repaired(s.p,1)&&!mine?[['Hail a boat',()=>passages(id),'journey']]:[]),
  ...(localIds().length>1&&activePanel==null?[['Return together',()=>{
    for(const i of localIds())sendAction('home',i)
    resume()
  },'crew']]:[])
 ],resume)
}
function courses(id){
 const a=s.players[id]
 const current=course(s.p,a)
 const targets=ports.slice(1).concat(ports[0])
 const items=targets.map(h=>[h.name,()=>{sendAction(h.key,id);resume()},'compass',s.p.visited.includes(h.zone)?'Landed':''])
 const back=()=>map(true)
 items.push(['Back to chart',back,'back'])
 sheet('courses','Set course','<p>The brass arrow guides '+names[id]+' while at sea. Choose a shore.</p>',items,back,targets.indexOf(current))
}
function passages(id){
 const items=destinations(s.p).map(h=>[h.name,()=>{
   sendAction(h.key,id);resume()
 },'anchor',s.players[id].zone===h.zone?'Here':''])
 items.push(['Back to chart',map,'back'])
 sheet('passages','Signal mast','<p>Take a boat to an island you’ve visited. Signal from the coast outside combat.</p>',items,map)
}
function works(id,index=0){
 const p=s.p
 const items=projects.map((w,i)=>[w.name,()=>{
   if(repaired(s.p,i))notice(w.hint,4500)
   else if(s.p.scrap<w.cost)notice('Salvage brass from wrecks and monsters.')
   else{
     sendAction(w.key,id)
     if(!guest)works(id,i)
   }
 },w.icon,repaired(p,i)?'Built':w.cost+' brass'])
 if(p.won)items.push(['Sail loft',()=>loft(id),'journey',patterns[fabric(p,id)].name])
 items.push(['Leave the board',resume,'back'])
 const details=projects.map(w=>'<p><em>'+w.name+'</em> · '+w.hint+'</p>').join('')
 sheet('board','Harbour works','<p class="tip">'+p.scrap+' brass in the crew purse</p>'+details,items,resume,index)
}
function observatory(id){
 const text='<p>The chart lamp will draw salt moths. Keep its light burning for three waves.</p><p>Place two prisms on the round bases. Use a prism again to cycle between <em>Flame</em> for power, <em>Frost</em> for slow, <em>Fork</em> for groups and taking it back.</p><p>Signal at the central lamp when ready. Fight alongside the prisms.</p>'
 sheet('observatory','Night watch',text,[
   ['Take the watch',()=>{sendAction('stargaze',id);resume()},'flare','Night '+(s.p.nights+1)],
   ['Leave the dome',resume,'back']
 ],resume)
}
function greenhouse(id){
 const items=blends.map(([name],i)=>[name,()=>{
   sendAction('tea'+i,id);resume()
 },'heal',teaOf(s.p,id)===i?'Selected':''])
 items.push(['Leave glasshouse',resume,'back'])
 const details=blends.map(([name,hint])=>'<p><em>'+name+'</em> · '+hint+'</p>').join('')
 sheet('garden','Flask infusions','<p class="tip">'+names[id]+' · Choose an extra effect when healing.</p>'+details,items,resume,teaOf(s.p,id))
}
function journal(index=0){
 const keys=entries(s.p)
 const items=keys.map((key,i)=>[key,()=>sheet('log',key,page(s.p,key),[['Back to log',()=>journal(i),'back']],()=>journal(i)),'anchor'])
 items.push(['Back',pause,'back'])
 sheet('journal','Keeper’s log','<p class="tip">'+objective(s)+'</p>',items,pause,index)
}
function companion(id=crew.id,index=0){
 const p=s.p
 const items=[]
 const update=(cmd,i)=>{
   sendAction(cmd,id)
   if(!guest)companion(id,i)

 }
 for(let i=0;i<3;i++){
   const known=p.pip&(1<<i)
   const label=known?tricks[i]:i===1?'Learn Pounce':'Teach Rescue'
   const use=()=>{
     if(known)update('lesson'+i,i)
     else if(i===2&&p.fish)update('share',i)
     else notice(i===1?lessons[1]:'Catch a fish at the south pier.')
   }
   items.push([label,use,['compass','sword','heal'][i],!known?(i===1?'Third strike':'1 fish'):p.trick===i&&p.follows?'Active':'Equip'])
 }
 const mine=p.follows&&s.fox.owner===id
 items.push([mine?'Rest at Gullhaven':'Call Pip',()=>update('recall',3),'anchor'])
 items.push(['Pet Pip',()=>{sendAction('pet',id);resume()},'heart'])
 items.push(['Back to the field',resume,'back'])
 const progress=tricks.filter((_,i)=>p.pip&(1<<i)).length
 const name=p.follows?'With '+names[s.fox.owner]:'At Gullhaven'
 const status=p.trick===2?' · '+(s.fox.recover>0?Math.ceil(s.fox.recover)+'s':'Ready'):''
 sheet('fox','Pip, the shore fox','<div class="pet"><canvas width="50" height="36"></canvas><p><em>'+name+'</em> · '+progress+' / 3 tricks<br>'+trait[p.trick]+status+'</p></div>',items,resume,index)
 const canvas=panelRoot().querySelector('.pet canvas')
 function animate(t){
   if(!canvas.isConnected)return
   const g=canvas.getContext('2d')
   g.clearRect(0,0,50,36)
   drawActor(g,'fox',25,28,t/1000,{face:.95,move:0})
   requestAnimationFrame(animate)
 }
 animate(performance.now())
}
function catches(){
 const p=s.p
 const book=species.map(f=>'<div class="entry"><canvas width="40" height="24"></canvas><div><em>'+f.place+'</em><br>'+(p.records[f.id]?f.name:'Uncharted')+'</div><b>'+(p.records[f.id]?p.records[f.id]+' cm':'—')+'</b></div>').join('')
 sheet('catches','Fishing log','<div class="catches">'+book+'</div><p class="tip">'+(album(p)===4?'All four species found · Crew health increased by 20':'Fish every pier for +20 crew health. Reel at the first splash for a bigger catch.')+'</p>',[['Back to pack',pack,'back']],pack)
 const cards=panelRoot().querySelectorAll('.catches canvas')
 function animate(t){
   if(!cards[0]?.isConnected)return
   cards.forEach((canvas,i)=>{
      const g=canvas.getContext('2d')
      g.clearRect(0,0,40,24)
      drawFish(g,species[i].id,20,12,t/1000,!p.records[species[i].id])
   })
   requestAnimationFrame(animate)
 }
 animate(performance.now())
}
function relicMenu(id,index=0){
 const p=s.p
 const items=[]
 const owned=relics.filter((r,i)=>known(p,i))
 for(const [i,r] of owned.entries())items.push(['<span class="itemHint">'+r.name+'<small>'+r.hint+'</small></span>',()=>{
    sendAction('equip'+r.key,id)
    if(!guest)relicMenu(id,i)
 },r.icon,worn(p,id)===r?'Worn':'Equip'])
 const unknown=relics.filter((r,i)=>!known(p,i)).map(r=>r.place)
 if(unknown.length)items.push(['Other keepsakes',()=>notice('Look on '+unknown.join(', ')+'.',5000),'compass'])
 items.push(['Back to pack',pack,'back'])
 sheet('relics','Keepsakes','<p class="tip">'+names[id]+' can carry one at a time.</p>',items,pack,index)
}
function loft(id,start=fabric(s.p,id)){
 const p=s.p
 const items=patterns.map((f,i)=>[f.name,()=>tryCloth(id,i),'journey',fabric(p,id)===i?'Worn':available(p,i)?'Owned':f.requires?'Award':f.price+' brass'])
 items.push(['Back to pack',pack,'back'])
 sheet('loft','Sail loft','<p class="tip">'+names[id]+' · '+p.scrap+' brass</p><p>Buy sets for the crew in Gullhaven. Wear them anywhere.</p>',items,pack,start)
}
function tryCloth(id,i){
 boltBySeat[id]=i
 const p=s.p,f=patterns[i],owned=available(p,i)
 const exit=()=>loft(id,i)
 const note=tailorReason(p,s.players[id],i)
 const items=[]
 if(!note)items.push([owned?'Wear this set':'Buy and wear',()=>{
   const reason=tailorReason(s.p,s.players[id],i)
   if(reason){notice(reason);return}
   sendAction(fabrics[i],id)
   if(!guest)exit()
 },'journey',owned?names[id]:f.price+' brass'])
 items.push(['Back to loft',exit,'back'])
 sheet('tryCloth',f.name,'<canvas class="swatch" width="256" height="102"></canvas><p class="tip">'+(note||names[id]+' · '+p.scrap+' brass')+'</p>',items,exit)
 preview(panelRoot().querySelector('.swatch'),p,id,i,runeOf(p,id))
}
function cabin(exit){
 let turn
 sheet('cabin','Lio’s cabin',cabinBody(),[
   ['Next',()=>turn(1),'journey'],['Previous',()=>turn(-1),'back'],['Back',exit,'exit']
 ],exit)
 turn=wheelhouse(panelRoot(),()=>s.p)
}
function pack(index=0){
 const id=menuSeat,p=s.p,a=s.players[id],rune=runeOf(p,id)
 if(a.fence)return practice(id)
 sheet('pack',party(s).length>1?names[id]+'’s pack':'Keeper’s pack',cargo(p,id),[
  ['Change charm',()=>{sendAction('cycle',id);if(!guest)pack(0)},'flare',runeNames[rune]],
  ['Brew a flask',()=>{if(a.vials>=maxHeal(p))notice('Flasks full');else if(!p.herbs)notice('Find tidewort first');else {sendAction('aid',id);if(!guest)pack(1)}},'heal',a.vials+' / '+maxHeal(p)],
  [repaired(p,0)?'Cook · +32 guard':'Cook for the crew',()=>{if(!p.fish)notice('Fish at the south pier first');else if(!hungry(s))notice('The whole crew is already full.');else {sendAction('meal',id);if(!guest)pack(2)}},'crew','1 fish'],
  ['Fishing log',catches,'fish',album(p)+' / 4'],
  ...(p.relics?[['Keepsakes',()=>relicMenu(id),'compass',worn(p,id)?.name]]:[]),
  ...(p.pip?[['Pip’s training',()=>companion(id),'heart',tricks[p.trick]]]:[]),
  ...(p.won?[['Sail loft',()=>loft(id),'journey',patterns[fabric(p,id)].name]]:[]),
  ['Lio’s cabin',()=>cabin(pack),'anchor',p.open.length+' / 9'],
  ['Back',resume,'back']
 ],resume,index)
 drawPack(panelRoot().querySelector('.wharf'),p,id,rune)
}
function forge(id,index=0){
 const p=s.p
 const items=['arms','coat','glass'].map((k,i)=>{
   let cost=prices[p[k]]
   return [['Blade','Coat','Lens'][i]+' · '+p[k],()=>{
    if(p[k]>=3)notice('Fully upgraded')
    else if(cost>p.scrap)notice('Not enough brass')
    else {sendAction(k,id);if(!guest)forge(id,i)}
   },['sword','anchor','flare'][i],p[k]>=3?'Max':cost+' brass']
 })
 items.push(['Leave forge',resume,'back'])
 sheet('forge','Mara’s forge','<canvas class="smithy" width="192" height="60" aria-label="Mara and '+names[id]+' in the workshop"></canvas><p class="purse"><em>'+p.scrap+' brass</em> · Upgrades benefit the whole crew.</p><p>Blade adds 5 damage. Coat adds 20 health and a flask. Lens adds 8 flare damage and faster recharge.</p>',items,resume,index)
 smithy(panelRoot().querySelector('.smithy'),p,id)
}
function signal(side){
 const west=side==='west'
 const answer=s.p.sighting===2?'The ferry horn answers. I look down at my sleeve. Two grains of salt, still glowing where Edda’s light caught me. One bell to go.':'The ferry horn answers. Two whistles always brought Edda running. Now her name’s on the stone north of Gullhaven. One bell to go.'
 sheet('signal',west?'Ember Watch':'Chime Abbey',(s.p.tide===2?story(1):'<canvas id="horn" class="storyArt" width="340" height="112" aria-label="Lio raises a lamp on the ferry."></canvas>')+'<p>'+(west?'A low note rolls over the water. Your lantern catches a spark. <em>Flares gain 10 damage.</em>':'The glass sings. The salt wind lifts your cloak. <em>Dash recharges faster.</em>')+'</p><p>'+(s.p.tide===2?'Go north past the light. Steady the ferry at the wheel if you can.':answer)+'</p>',[['Keep going',resume,'play'],['Sea chart',map,'map']],resume)
}
function seeEdda(e){
  closeRoom()
  panels.reset()
  if(!playing)return
  controls.clear()
  screen='farewell';back=ending
  farewell={x:e.x,y:e.y,from:now,age:0}
  $('#skip').hidden=false
  $('#modal').hidden=$('#hud').hidden=$('#prologue').hidden=true
  $('#notice').classList.remove('show')
  view.fx=[];view.init=false
  legend()
  audio.play('release')
}
$('#skip').onclick=()=>{if(screen==='farewell')ending()}
function clearFarewell(){
  if(!farewell)return
  farewell=null
  $('#skip').hidden=true
  view.init=false
}
function ending(){
 sheet('ending','The Last Crossing',story(2)+'<p class="completed">Main story complete</p><p><em>Free sail unlocked</em> · The ferry is home. Cast off just west of the pier to explore the outer sea, or face a stronger echo at the anchor.</p>',[
  ['Meet Lio at the pier',()=>{for(const id of localIds())sendAction('pier',id);resume()},'anchor'],['Stay at the court',resume,'sword']
 ],resume)
}
function reunion(id){
 const lit=s.t-s.ceremony<29
 const body=s.p.lantern?'“We still light them every time a boat makes it back.”':'Lio holds a paper lantern out to you. The handle is a link from the old chain.<br><em>“One for Edda?”</em>'
 const picture=found(s.p,3)?'<p>Lio turns the little portrait over. <em>“You stood on tiptoe. Even with the box, I couldn’t catch you.”</em></p>':''
 sheet('reunion','At the ferry',picture+'<p>'+body+'</p>',[
   ...(!lit?[['Release a lantern',()=>{sendAction('lantern',id);resume()},'flare']]:[]),
   ['Lio’s cabin',()=>cabin(()=>reunion(id)),'anchor',s.p.open.length+' / 9'],
   ['Stay on the pier',resume,'back']
 ],resume)
}
function closestLocal(e){
 return localIds().map(i=>s.players[i]).filter(Boolean).sort((a,b)=>D(a,e)-D(b,e))[0]
}
function events(list){
 for(const e of list){
   const seat=e.owner??e.player
   if(opt.vibration&&seat!=null&&(!guest||seat===crew.id))controls.vibrate(guest?0:seat,e)
   const x=(e.x-view.cx)/240,near=view.dispatch(e)
   if(e.type==='lookout'){
     if(!near)continue
     $('#prologue').hidden=true
     if(!hud.message(s,view,e,2850))notice(e.text,2850)
   }else if(e.type==='message'){if(!hud.message(s,view,e))notice(e.text,3900)}
   else if(e.type==='descent'&&localIds().includes(e.player)){
     if(!guest&&!opt.split){
       const stair=e.exiting?exitShaft:shaft
       for(const i of localIds()){
         const b=s.players[i]
         if(!b||i===e.player||panels.get(i)||b.down||b.boat||b.fish||D(b,stair)>116||unsafe(s,b))continue
         Object.assign(b,{x:e.x+[0,-23,23,46][(i-e.player+4)%4],y:e.y,zone:e.exiting?9:13,inv:1.5,dash:0,landing:null})
       }
     }
     view.init=false;audio.play('open')
     notice(e.exiting?'Cinder Hollow':'Follow either tunnel to the wheel that splits the light.',4800)
   }else if(e.type==='prism'){
     save();audio.play('win')
     const at=closestLocal(e)
     if(at&&below(at))field(at.id,()=>sheet('prism','The storm lens','<p>Behind the Angler’s lure, you find the first lighthouse lens. Its three facets still hold a charge.</p><p><em>Each flare now splits into three bolts.</em> The whole crew shares the lens.</p>',[['Return to the field',resume,'back'],['Travel to Gullhaven',()=>{sendAction('home',at.id);resume()},'anchor']],resume))
   }
   else if(e.type==='sever'&&near){
     audio.play('parry')
     notice(e.player!=null?'Thread cut · Your next strike is stronger':'The wisp’s shield breaks!',1850)
   }
   else if(e.type==='secured'){save();audio.play('win')}
   else if(e.type==='catch'){
     const label=indexFish(e.spot).name
     const text=(e.complete?'All four species · +20 crew health! · ':e.gold?'Trophy · ':e.record?'New record · ':'')+label+' · '+e.length+' cm · +'+e.brass+' brass'
     if(!hud.message(s,view,{...e,text}))notice(text)
   }
   else if(e.type==='find'){
     save()
     const f=finds[e.index],all=e.count===boxes.length
     const text=f.name+' · +'+f.brass+' brass · '+(all?'9 / 9 · Anchor charm unlocked!':f.grant+' · Pack › Lio’s cabin')
     if(!hud.message(s,view,{...e,text},5500))notice(text,5500)
     audio.play(all?'win':'pick')
   }
   else if(e.type==='gear'||e.type==='zenith'){
     save()
     if(near)audio.play(e.type==='zenith'?'starfall':e.good?'crystal'+(e.i+1):'gear',clamp(x,-1,1))
   }
   else if(e.type==='cultivate'){
     save()
     if(near)audio.play(({brew:'craft',cut:'pick',water:'pump',plant:'plant'})[e.step]||'crystal'+(1+e.crop),clamp(x,-1,1))
   }
   else if(e.type==='treasure'){
     save();audio.play('win')
     const r=relics[e.index]
     const bonus=[' Two flasks each with all three infusions.',' Two minutes of tailwind at sea.'][e.index]||''
     notice(r.name+(e.first?' equipped · ':' · Equip from your pack · ')+r.hint+bonus,6100)
     view.dispatch({...e,type:'bell'})
   }
   else if(e.type==='friend'&&localIds().includes(e.player))field(e.player,()=>companion(e.player))
   else if(e.type==='lio'&&localIds().includes(e.player))field(e.player,()=>reunion(e.player))
   else if(e.type==='board'&&localIds().includes(e.player))field(e.player,()=>works(e.player))
   else if(e.type==='dome'&&localIds().includes(e.player))field(e.player,()=>observatory(e.player))
   else if(e.type==='garden'&&localIds().includes(e.player))field(e.player,()=>greenhouse(e.player))
   else if(e.type==='built'){
     save()
     notice(projects[e.index].name+' restored · '+projects[e.index].hint,4600)
   }
   else if(e.type==='table'&&localIds().includes(e.player))openRoom(e.player)
   else if(e.type==='spar'&&localIds().includes(e.player))field(e.player,()=>practice(e.player))
   else if(e.type==='forge'&&localIds().includes(e.player))field(e.player,()=>forge(e.player))
   else if(e.type==='signal'){
     save()
     const at=closestLocal(e)
     if(at&&D(at,e)<520&&!screen&&!panels.get(at.id)){
       field(at.id,()=>signal(e.side))
       if(localIds().length>1)notice((e.side==='west'?'Ember Watch':'Chime Abbey')+' · New entry in the keeper’s log')
     }
     else notice(e.side==='west'?'Ember Watch rings · Flares gain 10 damage':'Chime Abbey rings · Dash recharges faster')
     setTimeout(()=>audio.play('ferry'),750)
   }
   else if(e.type==='invitation'){
     if(!localIds().some(i=>racing(s.players[i])))notice(names[e.player]+' is at the line · Join the Lantern Cup from your chart',5300)
   }
   else if(e.type==='post'){
     if(localIds().includes(e.player)){
       save();audio.play('win')
     }
   }
   else if(e.type==='podium'&&s.podium){
     const ids=localIds().filter(i=>s.podium.ids.includes(i))
     if(ids.length){
       audio.play('win');save()
       if(ids.length===localIds().length){menuSeat=ids[0];podium(ids[0])}
       else for(const id of ids)panels.run(id,()=>podium(id))
     }
   }
   else if(e.type==='win'){
    save()
    if(e.first)seeEdda(e)
    else{notice('Echo defeated · Depth '+s.p.depth);audio.play('win')}
   }else if(near&&e.type==='parry'&&e.call)audio.play(e.call==='RIPOSTE'?'riposte':'wood',clamp(x,-1,1))
   else if(near||e.type==='bell')audio.play(({moored:'breaker',pin:'crystal3',lightning:'thunder',weave:'crystal2',crash:'hurt',perfect:'parry',thaw:'parry',breaker:'fish',snap:'thunder',lock:'block'})[e.type]||e.type,clamp(x,-1,1))
 }
}
function snapshot(){
 return {state:s,acks:Object.fromEntries(Object.entries(remote).map(([id,seat])=>[id,seat.ack]))}
}
function step(dt){
 const inputs={}
 if(!screen&&!crew.visible)for(const id of localIds()){
   if(s.players[id]&&!panels.get(id))inputs[id]=controls.read(guest?0:id,s.players[id],view)
 }
 if(guest){
   if(!predictor||!s.players[crew.id])return
   const command=predictor.push(inputs[crew.id]||{},now,packet=>crew.send(0,packet,false))
   events(projectKeeper(s,s.players[crew.id],command).filter(e=>e.owner===crew.id))
   return
 }
 for(const id in remote)inputs[id]=remote[id].tick()
 tick(s,inputs,dt)
 if(s.events.length){
   const fx=s.events.splice(0)
   if(crew.role==='host'){
     // Any event that opens a menu must carry the progression it describes.
     const ui=fx.some(e=>['spar','forge','friend','lio','table','board','garden','dome','built','signal','win','prism','descent','treasure','find','invitation','podium','post'].includes(e.type))
     crew.broadcast(ui?{...snapshot(),fx}:{fx},true)
   }
   events(fx)
 }
 if(crew.role==='host'&&now-lastSync>=48){crew.broadcast(snapshot());lastSync=now}
}
let last=performance.now(),acc=0,lastSave=0
function frame(time){
 const dt=Math.min(.08,Math.max(.001,(time-last)*.001))
 last=time;now=time
 controls.poll()
 if(playing&&s){
   if(room)room.update(time)
   if(screen==='signal'||panels.size){
     const canvas=$('#horn')
     if(canvas)horn(canvas,time,drawFerry)
   }
   const freeze=(screen||crew.visible)&&crew.role==='solo'
   if(!freeze){
    acc+=dt
    while(acc>=1/120){
     step(1/120);acc-=1/120
     if(screen&&crew.role==='solo'){acc=0;break}
    }
    if(!farewell){
      view.isolate=opt.split||panels.size>0||!!s.cup&&localIds().some(i=>racing(s.players[i]))
      view.personal=panels.size>0
      view.frame(guest?predictor.visual(s,crew.id,dt):s,localIds(),dt,opt)
      if(controls.mode==='touch')controls.helm(s.players[crew.id],startLine(s.cup,crew.id))
      hud.update(s,view,crew.id,controls.mode,controls.slots,opt.guide)
      if(panels.size||screen&&crew.role!=='solo')checkStock()
      if(screen==='map'||panels.size)updateCharts(s,time)
      if(panels.size)panels.update(s,view,time)
    }
    if(time-lastSave>2000){lastSave=time;save()}
   }else if(!view.init&&!farewell)view.frame(s,localIds(),dt,opt)
   if(farewell){
     farewell.age=(time-farewell.from)*.001
     if(farewell.age>=4.28&&!farewell.replied){
       audio.play('reply')
       farewell.replied=true
     }
     if(farewell.age>=5.9)ending()
     else view.frame({...s,t:freeze?s.t+farewell.age:s.t,finale:farewell},localIds(),dt,opt)
   }
   const a=s.players[crew.id]
   const danger=localIds().some(i=>s.players[i]&&s.mobs.some(m=>m.state!=='idle'&&D(s.players[i],m)<210))
   if(danger||a?.fish||a&&!$('#prologue').hidden&&target(s,a))$('#prologue').hidden=true
   audio.scene(farewell?'pause':freeze?'pause':s.cup&&localIds().some(i=>racing(s.players[i]))?'race':s.call&&danger?'calling':s.trial||s.angler||s.storm&&a.zone===20?'boss':danger||s.watch?.live&&a.zone===19?'battle':a?.boat||a?.zone===18||a?.zone===22?'sail':s.p.won?'dawn':a?.zone?'wild':'harbor')
 }else audio.scene('harbor')
 requestAnimationFrame(frame)
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)save()})
window.addEventListener('pagehide',()=>{
 save()
 if(crew.peers.size||crew.pending)crew.close()
})
// Plain observation for assistive clients and black-box runners. Input still follows the normal controls.
window['brinewake:status']=()=>{
 const mainStoryComplete=!!(s?.p||progress)?.won
 const info={cards:room?.status(),screen:crew.visible?'online':screen||'field',mainStoryComplete,
   selected:document.querySelector('#modal:not([hidden]) .sel,#title:not([hidden]) .sel')?.textContent,
   notice:document.querySelector('#notice.show')?.textContent}
 if(!s||!s.players[crew.id])return info
 const a=s.players[crew.id],xy=b=>({x:Math.round(b.x),y:Math.round(b.y)})
 return {...info,splitScreen:view.split,stormLens:s.p.prism,seat:crew.id,objective:objective(s,a),west:s.p.west,east:s.p.east,chain:mooring(s)?xy(mooring(s)):null,
   dory:s.dory?{...xy(s.dory),answered:!!s.dory.answer,age:s.dory.age}:undefined,
   reel:s.reel?{...xy(heart),angle:bearing(s.reel),speed:s.reel.speed,ready:Math.max(0,-s.reel.age),inner:s.reel.near,outer:s.reel.far,counter:gilded(s.reel,a)}:undefined,
   call:s.call?{...xy(lamp(s.call)),notes:s.call.index,remaining:s.call.left,radius:s.call.radius,counter:flash(s.call)}:undefined,
   fox:{...xy(s.fox),joined:!!s.p.pip,tricks:s.p.pip||0,active:s.p.follows?tricks[s.p.trick]:null},
   cup:s.cup?{phase:s.cup.phase,hard:s.cup.hard,host:s.cup.lead,seats:[...s.cup.ids],time:s.cup.t,ring,core,lio:{...xy(s.cup.lio),passed:s.cup.lio.lap}}:undefined,
   podium:s.podium?.results.map(r=>({...r})),bestTime:s.p.best,wins:s.p.cups,
   clock:Math.round(s.t*100)/100,finds:finds.filter((f,i)=>found(s.p,i)).map(f=>f.name),depth:s.p.depth,brass:s.p.scrap,rope:s.p.tow,crest:canHaul(s),lifeline:!!s.lifeline&&!!s.trial,works:projects.filter((w,i)=>repaired(s.p,i)).map(w=>w.name),
   players:party(s).map(b=>({...xy(b),seat:b.id,menu:panels.get(b.id)?.key,selected:panels.get(b.id)?.rows[panels.get(b.id).index].textContent,area:locationName(b),outfit:patterns[fabric(s.p,b.id)].name,keepsake:worn(s.p,b.id)?.name,sailing:!!b.boat,race:racing(b)?{passed:b.lap,place:b.place,cores:b.cores,next:b.place?null:xy(raceGoal(b))}:undefined,course:b.boat&&!racing(b)?{name:course(s.p,b).name,...xy(course(s.p,b))}:undefined,guard:b.ward,charm:runeNames[runeOf(s.p,b.id)],hp:b.hp,lantern:Math.floor(b.mp),flasks:b.vials,
     bladeReady:!!b.empower||shining(b),readyToDash:!b.roll,down:!!b.down,interact:target(s,b)?.name,fishBite:b.fish?.time>b.fish?.wait})),
   song:s.west===3?{waves:s.waves.filter(w=>w.voice).map(w=>({...xy(w),radius:w.r})),fires:s.fires.map(id=>xy(features[id]))}:undefined,
   storm:ray(s)?{target:ray(s).victim,charged:ray(s).charged,rods:spires.filter((c,i)=>!(ray(s).bits&1<<i)).map(xy),aim:ray(s).focus?xy(ray(s).focus):null}:undefined,
   watch:s.watch?{light:s.watch.hp,at:xy(sun),wave:s.watch.wave,active:s.watch.live,prisms:columns.map((c,i)=>({...xy(c),lens:beams[s.watch.slots[i]]}))}:undefined,
   seals:s.beach?.pups.map(b=>({...xy(b),trust:Math.floor(b.trust*100),following:b.lead,home:!!b.happy})),
   garden:s.p.won?plotStatus(s.p):undefined,
   foundry:s.p.tide===2?foundryStatus(s):undefined,
   duel:s.p.tide===2?boutStatus(s):undefined,
   orrery:s.p.won?skyStatus(s.p):undefined,
   enemies:s.mobs.filter(m=>active(s,m)&&D(a,m)<(m.kind==='ray'?600:300)).map(m=>({...xy(m),kind:m.kind,hp:Math.ceil(m.hp),
     intent:m.state,facing:m.face,shell:shelled(m),counter:m.state==='wind'&&counterWindow(m),shielded:!!m.guardedBy||m.state==='sing',action:m.state==='wind'?m.action:undefined,remaining:Math.max(0,m.timer)})),
   nearby:[table,...features].filter(f=>D(a,f)<185&&!a.boat&&(s.p.won||f.id<boathouse.id||f.type==='rack'||f.type==='hammer'||f===table)&&(f.type!=='capstan'||s.p.tide===2&&!s.p.won&&s.p.tow<3)&&(f.type!=='lio'||s.p.won)&&(f.type!=='garden'||repaired(s.p,2))&&!(f.type==='chest'&&s.p.open.includes(f.id))&&
     !(f.type==='herb'&&s.p.picked[f.id]>s.t)&&!(f.type==='brazier'&&s.west!==2)).map(f=>({...xy(f),name:f.name}))}
}
mix();title();requestAnimationFrame(frame)
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>notice('Offline play unavailable'))
