// Three Tides. The authoritative game fits in a few bytes. Everything
// here (including preview placements) is local to this screen.
import {drawMiniature} from './miniatures.js'
import {turn,at,bonus,place,legal,prints,rivals,points,outcome} from './tides.js'
import {deck,playingAt,openTables,owned,spare,sources,nearby} from './cardtable.js'
import {audio} from './sound.js'

const positions=['Left','Middle','Right']
const indices=prints.map((_,i)=>i)
const count=mask=>indices.filter(i=>mask&1<<i).length
const art=id=>'<canvas data-print="'+id+'" width="64" height="52"></canvas>'
const title=text=>'<div class="tt-title">'+text+'</div>'
const note=text=>'<div class="tt-note">'+text+'</div>'
const label=(i,large=false)=>'<span class="tt-rank">'+prints[i].power+'</span>'+art(i)+(large?'':'<span class="tt-name">'+prints[i].name+'</span>')
const action=(go,text,row,cl='')=>'<button data-go="'+go+'" data-row="'+row+'" class="tt-action '+cl+'">'+text+'</button>'
const sum=(v,b)=>v.reduce((n,k)=>n+k,b)
const tier=(p,i)=>p.cards?.wins[i]||0
function paint(el){
 for(const c of el.querySelectorAll('canvas[data-print]'))drawMiniature(c.getContext('2d'),Number(c.dataset.print),0,0)
}
function card(p,id,cl=''){
 const gilt=p.cards?.gilt&1<<id
 return '<span class="tt-card '+cl+(gilt?' gilt':'')+'">'+label(id)+'</span>'
}
const logo='<div class="tt-crest"><i></i><b></b><i></i></div>'
const rules=[
 ['Win the buoys','Play all eight cards. The higher score at each buoy claims it. Win more buoys than your rival. A tied buoy belongs to neither of you.'],
 ['Two at a time','Each side gets four cards from its deck. Play one to open, then take turns in pairs. The opener plays the last card. Each buoy fits two cards per side.'],
 ['Read both hands','Pick a card to see its rule. Partners share a buoy. A rival faces you across it. Use the printed numbers for abilities. Bonuses update after every play.'],
 ['Break a tie','Equal buoys? Compare total points. The second player adds one extra point to this total only. A tie here is a draw.']
]
export class Tearoom{
 constructor(modal,id,api){
   this.api=api;this.id=id
   this.root=document.createElement('div')
   this.root.className='tearoom'
   modal.replaceChildren(this.root)
   this.root.onpointermove=e=>{
     if(e.pointerType==='mouse'&&(e.movementX||e.movementY)&&!this.pending){
       const b=e.target.closest('[data-go]')
       if(b?.isConnected&&b.dataset.go!==this.focus)this.select(b)
     }
   }
   this.root.onclick=e=>{
     const b=e.target.closest('[data-go]')
     if(!b?.isConnected||this.pending)return
     const old=this.lane
     this.select(b,false)
     this.press(b.dataset.go,e.pointerType,old)
   }
   this.page='lobby'
   this.pick=-1;this.lane=-1;this.seen='';this.inspect=0
   this.botTime=Infinity
   this.update(0)
 }
 get s(){return this.api.state()}
 get p(){return this.s.p}
 get me(){return this.api.names[this.id]}
 get t(){return playingAt(this.s,this.id)}
 get side(){return this.t?.rival===this.id?1:0}
 get active(){
   const t=this.t,m=t?.m
   return m&&m.ply<8&&(t.kind===3||turn(m)===this.side)
 }
 get buttons(){return [...this.root.querySelectorAll('[data-go]')]}
 find(key){return this.root.querySelector('[data-go="'+key+'"]')}
 command(cmd,done){
   if(this.pending)return
   this.pending=true
   this.api.request('cards/'+cmd,ok=>{
     if(!this.root.isConnected)return
     this.pending=false
     this.dialog=null;this.pick=-1;this.lane=-1
     if(ok)done?.()
     else this.api.notice('The table changed. Choose again.')
     this.update(performance.now(),true)
   })
 }
 close(){
   if(this.t)this.api.request('cards/leave/'+this.t.serial)
 }
 show(page,focus){
   this.page=page;this.focus=focus
   this.dialog=null;this.pick=-1;this.lane=-1
   this.render()
 }
 overlay(key,focus){
   if(!this.dialog)this.returnTo=this.focus
   this.dialog=key;this.focus=focus
   this.render()
 }
 dismiss(){
   this.focus=this.returnTo;this.dialog=null;this.render()
 }
 leave(){
   const go=()=>{this.page='lobby';this.focus='deal0'}
   if(this.t)this.command('leave/'+this.t.serial,go)
   else this.show('lobby','deal0')
 }
 update(time,force=false){
   if(!nearby(this.s.players[this.id])){
     this.api.exit()
     return
   }
   if(this.pending)return
   const t=this.t,m=t?.m,p=this.p,serial=t?.serial,ply=m?.ply
   const key=[serial,ply,p.won,owned(p),p.cards?.extra,p.cards?.gilt,deck(p,this.id),p.cards?.wins,
    this.api.online(),openTables(this.s).map(q=>q.serial)].join('/')
   if(key!==this.seen||force){
     this.seen=key
     if(t&&(this.serial!==serial||this.ply!==ply)){
       const start=!!m&&(this.serial!==serial||this.ply==null)
       if(m){
         if(start)audio.play('shuffle')
         else{
           audio.play('card',.25*(at(m.board,t.last)-1))
           if(ply===8)audio.play(t.kind===3||outcome(m)===(this.side?-1:1)?'win':'open')
         }
       }
       this.page=m?'match':'waiting'
       this.pick=-1;this.lane=-1
       if(this.dialog&&ply===8)this.dialog=null
       if(!this.dialog)this.focus=null
       this.botTime=m&&ply<8&&t.kind<3&&turn(m)===1?time+(start?1450:1050):Infinity
       this.animate=!start&&m?t.last:null
       this.inspect=m?(this.active?m.cards.findIndex((_,i)=>i>>2===turn(m)&&at(m.board,i)<0):t.last??0):0
       if(this.active&&!this.dialog)this.focus='card'+this.inspect
     }else if(!t&&this.serial!=null&&(this.page==='match'||this.page==='waiting')){
       this.api.notice('Your rival has left the table.')
       this.page='lobby';this.dialog=null;this.focus=null
     }
     this.serial=serial;this.ply=ply
     this.render()
   }
   if(m&&time>=this.botTime&&!this.dialog&&this.pick===-1){
     this.botTime=Infinity
     this.command('bot/'+t.serial+'/'+ply)
   }
 }
 render(){
   const from=this.animate==null?null:this.find('card'+this.animate)?.getBoundingClientRect()
   const main=this.dialog?this.popup():this[this.page]()
   this.root.innerHTML='<div class="tt-frame '+(this.dialog?'dialog':this.page)+'">'+main+'</div>'
   paint(this.root)
   const b=this.find(this.focus)||(!this.dialog&&this.ply===8&&this.find(this.t.kind===4?'back':'again'))||this.root.querySelector('[data-default]')||this.buttons[0]
   if(b)this.select(b,false)
   if(!this.dialog&&this.page==='match'){
     this.preview()
     const node=this.root.querySelector('.tt-piece.landed')
     if(node&&from&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
       const to=node.getBoundingClientRect()
       node.animate([{transform:'translate('+(from.x-to.x)+'px,'+(from.y-to.y)+'px) scale(1.16) rotate(-4deg)'},{transform:'none'}],{duration:245,easing:'cubic-bezier(.18,.7,.3,1.14)'})
     }
   }
   this.animate=null
 }
 select(b,sound=true){
   if(this.focus!==b.dataset.go&&sound)audio.play('select')
   this.find(this.focus)?.classList.remove('sel')
   this.focus=b.dataset.go;b.classList.add('sel')
   if(this.dialog)return
   if(this.page==='album'&&this.focus.startsWith('print')){
     this.inspect=Number(this.focus.slice(5))
     const bio=this.root.querySelector('.tt-bio')
     bio.innerHTML=this.printInfo(this.inspect)
     paint(bio)
   }
   if(this.page==='match'){
     if(this.focus.startsWith('card')&&this.pick<0){
       this.inspect=Number(this.focus.slice(4))
       this.updateRail()
     }
     if(this.pick>=0&&this.focus.startsWith('lane')){
       const lane=Number(this.focus.slice(4))
       if(lane!==this.lane){this.lane=lane;this.preview()}
     }
   }
 }
 nav(k){
   if(this.pending)return
   if(k==='back'){this.back();return}
   if(k==='accept'){this.press(this.focus);return}
   if(!['up','down','left','right'].includes(k))return
   const current=this.find(this.focus)
   if(!current)return
   const all=this.buttons.filter(b=>this.pick<0||this.dialog||!b.dataset.go.startsWith('card')||b===current||b.classList.contains('ready'))
   const row=b=>Number(b.dataset.row)
   const x=b=>{const r=b.getBoundingClientRect();return r.left+r.width/2}
   const from=row(current)
   if(k==='up'||k==='down'){
     const rows=[...new Set(all.map(row))].sort((a,b)=>a-b)
     const to=rows[(rows.indexOf(from)+(k==='up'?-1:1)+rows.length)%rows.length]
     const distance=b=>Math.abs(x(b)-x(current))
     const closest=all.filter(b=>row(b)===to).sort((a,b)=>distance(a)-distance(b))[0]
     this.select(closest)
   }else{
     const same=all.filter(b=>row(b)===from).sort((a,b)=>x(a)-x(b))
     const i=same.indexOf(current)
     this.select(same[(i+(k==='left'?-1:1)+same.length)%same.length])
   }
 }
 back(){
   audio.play('paper')
   if(this.dialog){
     if(this.dialog==='replace'||this.dialog==='exchange')this.overlay('choices')
     else this.dismiss()
   }else if(this.pick>=0){this.focus='card'+this.pick;this.pick=-1;this.lane=-1;this.render()}
   else if(this.page==='lobby')this.api.exit()
   else if(this.t?.m?.ply===8||this.page==='waiting')this.leave()
   else if(this.page==='match')this.overlay('resign')
   else this.show('lobby',this.page==='album'?'album':'room')
 }
 lobby(){
   const p=this.p,online=this.api.online(),wait=openTables(this.s).length
   const artIds=[4,3,1]
   const rivalsHTML=rivals.map((r,i)=>{
     const locked=i===2&&!p.won,wins=tier(p,i)
     return '<button class="tt-foe '+(locked?'tt-locked':'')+'" data-row="0" data-go="deal'+i+'"><span class="tt-portrait">'+art(artIds[i])+'</span><strong>'+r.name+'</strong><span>'+(locked?'After the rescue':r.level)+'</span><small>'+(locked?'Bring the ferry home':wins?wins+' won':'Play for a print')+'</small></button>'
   }).join('')
   return logo+title('Three Tides')+note('Win more buoys than your rival. Keep a card when you win.')+
    '<div class="tt-foes">'+rivalsHTML+'</div>'+
    '<div class="tt-pairs">'+action('album','Deck & trade <i>'+count(owned(p))+'/16</i>',1)+
    action('deal3','Pass & play',1)+(online?action('room',wait?'Join a table ('+wait+')':'Challenge crew',2):'')+
    action('rules','How to play',2)+action('exit','Leave',2)+'</div>'
 }
 room(){
   return logo+title('Crew tables')+note('The other player must also be at the card table in Gullhaven.')+
   openTables(this.s).map((t,i)=>action('join'+t.serial,'Play '+this.api.names[t.owner],i)).join('')+
   action('deal4','Offer a game',5)+action('back','Back',6)
 }
 waiting(){
   return logo+title('An open seat')+note('Waiting for a crewmate. Ask them to use the card table in Gullhaven and choose Join a table.')+action('back','Cancel offer',0)
 }
 printInfo(i){
   const p=this.p,inDeck=deck(p,this.id).includes(i),extra=spare(p)&1<<i,unlocked=owned(p)&1<<i
   const status=!unlocked?sources[i]+' or trade for it.':(inDeck?'In your deck':'In the binder')+(extra?' · One spare':'')+(p.cards?.gilt&1<<i?' · Gilt':'')
   return this.description(i,status)
 }
 description(i,status){
   const c=prints[i]
   return '<div class="tt-feature">'+card(this.p,i)+'</div><div class="tt-copy"><strong>'+c.name+' · '+c.power+'</strong><div>'+c.rule+'</div><small>'+status+'</small></div>'
 }
 album(){
   const p=this.p,d=deck(p,this.id),all=owned(p),extra=spare(p)
   const collection=prints.map((c,i)=>{
     const inDeck=d.includes(i),known=all&1<<i
     return '<button data-go="print'+i+'" data-row="'+Math.floor(i/4)+'" class="tt-print '+(inDeck?'chosen':known?'':'missing')+'" aria-label="'+c.name+(inDeck?', in deck':known?'':', missing')+'">'+card(p,i)+(inDeck?'<b>✓</b>':'')+(extra&1<<i?'<i>×2</i>':'')+'</button>'
   }).join('')
   return '<div class="tt-gallery">'+collection+'</div><div class="tt-rail"><div class="tt-heading">'+title(this.me+'’s deck')+
    note(count(all)+' / 16 prints · '+count(extra)+' spare')+'</div><div class="tt-bio">'+this.printInfo(this.inspect)+'</div>'+
    '<div class="tt-base">'+note('✓ In deck · ×2 Spare to trade')+action('choices','Manage card',4)+action('back','Back',4)+'</div></div>'
 }
 popup(){
   const d=this.dialog,p=this.p,id=this.inspect
   const wrap=html=>'<div class="tt-pop">'+html+'</div>'
   if(d==='rules')return wrap(title('How to play')+
     '<div class="tt-rules">'+rules.map(([label,info])=>'<div><strong>'+label+'</strong>'+note(info)+'</div>').join('')+'</div>'+
     note('Beat Pip, Mara and Lio to earn the Three Tides cloak and sail.')+action('back','Got it',0))
   if(d==='locked')return wrap(title('Lio is at sea')+note('Bring the ferry home and Lio will be here to play.')+action('back','Back',0))
   if(d==='resign')return wrap(title('Leave this game?')+note('There’s no stake to lose. The cards go back into the deck.')+action('back','Keep playing',0)+action('resign','End game',1))
   const c=prints[id],have=!!(owned(p)&1<<id),inDeck=deck(p,this.id).includes(id)
   if(d==='choices'){
     const gilt=p.cards?.gilt&1<<id
     const swap=have?inDeck?'Swap out of deck':'Add to deck':''
     const canSwap=have&&(!inDeck||count(owned(p))>6)
     const advice=gilt?'Gilt · the crew’s finest copy.':!spare(p)?'Win a spare card to trade.':have?'A gilt border catches the light. Same power.':'Trade any spare for this print.'
     return wrap('<div class="tt-bio">'+this.printInfo(id)+'</div>'+note(advice)+
      (canSwap?action('replace',swap,0):'')+
      (!gilt&&spare(p)?action('exchange',have?'Trade for gilt':'Trade for '+c.name,1):'')+action('back','Back',2))
   }
   const trading=d==='exchange',gilding=have&&trading
   const subset=indices.filter(i=>trading?spare(p)&1<<i:owned(p)&1<<i&&deck(p,this.id).includes(i)!==inDeck)
   const instruction=trading?'Trade a spare':inDeck?'Swap out '+c.name:'Add '+c.name
   const help=trading?'Choose a spare for '+(gilding?'a gilt ':'')+c.name+'. Your last copy stays with you.':
     (inDeck?'Pick a card to put in its place.':'Choose a card to take out of your deck.')
   const cols=subset.length>12?4:subset.length>6?4:3
   return wrap(title(instruction)+note(help)+
    '<div class="tt-subset" style="--cols:'+cols+'">'+subset.map((i,j)=>'<button data-go="use'+i+'" data-row="'+Math.floor(j/cols)+'">'+card(p,i)+'</button>').join('')+'</div>'+
    action('back','Cancel',5))
 }
 name(side){
   const t=this.t
   if(t.kind===3)return side?'Player 2':'Player 1'
   if(!side)return t.owner===this.id?'You':this.api.names[t.owner]
   return t.kind===4?(t.rival===this.id?'You':this.api.names[t.rival]):rivals[t.kind].name
 }
 piece(k,row){
   const {m}=this.t
   const ready=this.active&&k>>2===turn(m)&&at(m.board,k)<0
   const id=m.cards[k]
   const style='tt-piece'+(this.pick===k?' picked':'')+(ready?' ready':'')+(this.animate===k?' landed':'')
   if(m.ply===8)return '<div class="'+style+'">'+card(this.p,id)+'</div>'
   return '<button data-go="card'+k+'" data-row="'+row+'" class="'+style+'" aria-label="'+prints[id].name+' '+prints[id].power+'"'+
     (ready&&this.pick<0?' data-default':'')+'>'+card(this.p,id)+'</button>'
 }
 hand(side,row){
   const {m}=this.t
   let hand=''
   for(let i=side*4;i<side*4+4;i++)hand+=at(m.board,i)<0?this.piece(i,row):'<span class="tt-empty"></span>'
   const bonus=side!==turn(m,0)
   return '<div class="tt-hand '+(side?'coral':'mint')+(turn(m)===side?' active':'')+'"><div class="tt-player">'+this.name(side)+'</div><div class="tt-held">'+hand+'</div><div class="tt-total"><small>Total'+(bonus?' +1':'')+'</small><b data-total="'+side+'"></b></div></div>'
 }
 pair(z,side,row){
   const {m}=this.t
   let pair=''
   let n=0
   for(let i=side*4;i<side*4+4;i++)if(at(m.board,i)===z){pair+=this.piece(i,row);n++}
   while(n++<2)pair+='<span class="tt-spot"></span>'
   return '<div class="tt-pair '+(side?'coral':'mint')+'">'+pair+'</div>'
 }
 buoy(z){
   const {m}=this.t
   const playable=this.pick>=0&&legal(m,this.pick,z)
   return '<div class="tt-buoy'+(playable?' legal':'')+'" data-buoy="'+z+'">'+this.pair(z,1-this.side,1)+
    '<div class="tt-tally"></div>'+this.pair(z,this.side,3)+
    (playable?'<button data-go="lane'+z+'" class="tt-target" data-row="2" aria-label="Play '+positions[z]+'"></button>':'')+'</div>'
 }
 match(){
   const t=this.t,m=t.m,end=m.ply===8
   const hand=turn(m),who=this.name(hand||0)
   const whose=hand===this.side&&t.kind!==3?'Your turn':who+'’s turn'
   const steps=m.order.split('').map((n,i)=>'<i class="'+(+n?'coral':'mint')+(i<m.ply?' used':i===m.ply?' next':'')+'"></i>').join('')
   const result=end?outcome(m):0,winner=result===1?0:1
   const banner=end?(result===0?'Draw':winner===this.side&&t.kind!==3?'You win':this.name(winner)+' wins'):whose
   const choices=end?(t.kind!==4?action('again','Play again',5):'')+action('back','Done',5):action('rules','Rules',5)+action('back',this.pick<0?'Leave':'Undo pick',5)
   return '<div class="tt-play'+(this.pick>=0?' choosing':'')+'">'+this.hand(1-this.side,0)+
     '<div class="tt-buoys">'+[0,1,2].map(z=>this.buoy(z)).join('')+'</div>'+this.hand(this.side,4)+'</div>'+
     '<div class="tt-rail"><div class="tt-heading"><div class="'+((end?winner:hand)?'coral':'mint')+'">'+title(banner)+'</div><div class="tt-pips">'+steps+'</div></div>'+
     '<div class="tt-bio">'+this.bio()+'</div><div class="tt-base"><div class="tt-tip"></div>'+choices+'</div></div>'
 }
 bio(){
   const t=this.t,m=t.m,id=m.cards[this.inspect]
   if(m.ply===8){
     const score=points(m)
     let up=0,down=0
     for(let i=0;i<3;i++){
       const d=score[this.side][i]-score[1-this.side][i]
       if(d>0)up++
       if(d<0)down++
     }
     const prize=t.gift
     const reward=!prize?'':prize.type==='brass'?'+1 brass':(prize.type==='keys'?'New print':'Spare')+' · '+prints[prize.index].name
     const stamp=prize&&tier(this.p,t.kind)===1&&rivals.every((r,i)=>tier(this.p,i))?'Three Tides sail unlocked':''
     return '<div class="tt-result">'+(prize?.index!=null?card(this.p,prize.index):logo)+
       '<div><strong>'+up+' – '+down+' buoys</strong>'+note(up===down?'Tiebreak by total points':reward?'':'Higher scores claim the buoys')+
       '<strong>'+reward+'</strong>'+note(stamp)+'</div></div>'
   }
   const board=this.pick>=0&&legal(m,this.pick,this.lane)?place(m.board,this.pick,this.lane):m.board
   const swing=bonus(m,board,this.inspect)
   const impact=id===6?'In play':!swing?'Ability inactive':id===10?'Rivals −'+swing:'Ability '+(swing>0?'+':'')+swing
   const status=at(board,this.inspect)>=0?impact:this.pick>=0?'Tap a buoy to preview':
     this.inspect>>2===this.side&&t.kind!==3?'Your hand':this.name(this.inspect>>2)+'’s hand'
   return this.description(id,status)
 }
 updateRail(){
   const bio=this.root.querySelector('.tt-bio')
   bio.innerHTML=this.bio()
   paint(bio)
 }
 preview(){
   const t=this.t,m=t.m
   const preview=this.pick>=0&&legal(m,this.pick,this.lane)
   const score=points(m)
   const board=preview?place(m.board,this.pick,this.lane):m.board
   const after=preview?points(m,board):score
   for(const e of this.root.querySelectorAll('.tt-shadow')){
     e.classList.remove('tt-shadow')
     e.replaceChildren()
   }
   if(preview){
     const ghost=this.root.querySelector('[data-buoy="'+this.lane+'"] .tt-pair.'+(turn(m)?'coral':'mint')+' .tt-spot')
     ghost.classList.add('tt-shadow')
     ghost.innerHTML=card(this.p,m.cards[this.pick])
     paint(ghost)
     this.updateRail()
   }
   for(let side=0;side<2;side++){
     const value=sum(after[side],+(turn(m,0)!==side))
     this.root.querySelector('[data-total="'+side+'"]').textContent=value
   }
   for(let z=0;z<3;z++){
     const b=this.root.querySelector('[data-buoy="'+z+'"]')
     const diff=after[0][z]-after[1][z]
     const entry=side=>{
       const old=score[side][z],next=after[side][z]
       return '<span class="'+(side?'coral':'mint')+(diff*(1-2*side)>0?' winning':'')+'">'+(old===next?'':'<small>'+old+'→</small>')+next+'</span>'
     }
     b.classList.toggle('aim',preview&&this.lane===z)
     b.querySelector('.tt-tally').innerHTML=entry(1-this.side)+'<i class="'+(!diff?'':diff>0?'mint':'coral')+'">'+(z+1)+'</i>'+entry(this.side)
   }
   const end=m.ply===8,waiting=t.kind<3?'Thinking…':'Waiting for '+this.name(turn(m)||0)
   const tip=preview?'Play '+prints[m.cards[this.pick]].name+' · '+positions[this.lane]:this.pick>=0?'Choose a buoy':this.active?'Choose a card':waiting
   const text=this.root.querySelector('.tt-tip')
   text.innerHTML=end?'':preview?action('place',tip,4.5,'commit'):note(tip)
 }
 press(key,pointer='',oldLane=this.lane){
   if(!key)return
   audio.play('paper')
   const t=this.t,m=t?.m,n=Number(key.replace(/^[a-z]+/,''))
   if(key==='exit'){this.api.exit();return}
   if(key==='back'){this.back();return}
   if(key==='resign'){this.leave();return}
   if(key==='rules'){this.overlay('rules');return}
   if(key==='album'){this.inspect=0;this.show('album','print0');return}
   if(key==='room'){this.show('room');return}
   if(key.startsWith('deal')){
     if(n===2&&!this.p.won)this.overlay('locked')
     else this.command('deal/'+n)
     return
   }
   if(key.startsWith('join')){this.command('join/'+n);return}
   if(key.startsWith('print')||key==='choices'){
     this.overlay('choices');return
   }
   if(key==='exchange'||key==='replace'){this.overlay(key);return}
   if(key.startsWith('use')){
     const i=this.inspect
     const exchanging=this.dialog==='exchange'
     const cmd=exchanging?'trade/'+n+'/'+i+'/'+Number(!!(owned(this.p)&1<<i)):
       'swap/'+(deck(this.p,this.id).includes(i)?i+'/'+n:n+'/'+i)
     this.command(cmd,()=>{
       this.focus='print'+i
       audio.play('craft')
     })
     return
   }
   if(key==='again'){
     const kind=t.kind
     this.command('leave/'+t.serial,()=>this.command('deal/'+kind))
     return
   }
   if(!m||!this.active)return
   if(key.startsWith('card')){
     if(n>>2!==turn(m)||at(m.board,n)>=0){
       // A card in the other hand can be inspected. Confirming it
       // returns the cursor to a playable card without committing a move.
       if(!pointer&&this.pick<0)this.select(this.root.querySelector('[data-default]'))
       return
     }
     if(this.pick===n){this.back();return}
     this.pick=n;this.inspect=n
     this.lane=pointer?-1:[1,0,2].find(i=>legal(m,n,i))
     this.focus=this.lane>=0?'lane'+this.lane:key
     this.render()
   }else if(key==='place'||key.startsWith('lane')){
     if(pointer==='touch'&&key!=='place'&&oldLane!==n)return
     const k=this.pick,z=this.lane
     if(!legal(m,k,z))return
     this.command('play/'+[t.serial,m.ply,k,z].join('/'))
   }
 }
 status(){
   const t=this.t,m=t?.m
   return {
     page:this.dialog||this.page,player:this.id,selected:this.focus,
     prints:indices.filter(i=>owned(this.p)&1<<i).map(i=>prints[i].name),
     deck:deck(this.p,this.id).map(i=>prints[i].name),
     wins:rivals.map((_,i)=>tier(this.p,i)),
     match:m?{ply:m.ply,side:this.side,turn:m.ply===8?null:turn(m),pick:this.pick,lane:this.lane,
      hands:m.cards.map((id,k)=>({...prints[id],slot:k,buoy:at(m.board,k)})),
      scores:points(m),result:m.ply===8?outcome(m):null}:undefined
   }
 }
}
