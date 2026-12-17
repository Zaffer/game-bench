import {tally} from './fencing.js'
import {callTip} from './calling.js'
import {racing,startLine,track,places} from './regatta.js'
import {atCrown,tempestTask} from './tempest.js'
import {boostTime,outer,locationName} from './sail.js'
import {Y,D,features,below} from './world.js'
import {target,objective,waypoint,party,colors,names,maxHP,tones,mooring} from './sim.js'
import {icon} from './icons.js'
import {binds} from './input.js'

export const button=(k,label)=>'<button title="'+label+'" aria-label="'+label+'" data-do="'+k+'" class="small">'+icon(k)+'</button>'
const entries=(bind,list)=>list.map(([k,v])=>'<span class="key"><kbd>'+bind[k]+'</kbd>'+v+'</span>').join('')
export class Hud{
 constructor(el,callback){
   this.el=el
   el.addEventListener('click',e=>{
     const act=e.target.closest('button')?.dataset.do
     if(act)callback(act)
   })
   el.innerHTML='<div id="topbar"><div class="roster"></div><div id="tools">'+button('map','Sea chart')+button('bag','Pack')+button('menu','Pause')+'</div></div><div id="quest"></div><div id="area"></div><div id="hints"></div><div id="context"></div><div id="guide"><svg viewBox="0 0 24 24"><path d="M20 12 3 4l4 8-4 8Z" stroke="currentColor" stroke-width="2"/></svg></div>'
 }
 set(q,html){
  if(this[q]!==html){
    this.el.querySelector(q).innerHTML=html;this[q]=html
  }
 }
 message(s,view,e,duration=3900){
   if(!view.split)return false
   const nearby=party(s).filter(a=>view.frames[a.id]).sort((a,b)=>D(a,e)-D(b,e))
   const owner=nearby.find(b=>b.id===(e.player??e.owner))||nearby[0]
   if(!owner||D(owner,e)>625)return false
   this.notes??={}
   const clean=e.text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
   this.notes[owner.id]={text:clean,end:performance.now()+duration}
   return true
 }
 update(s,view,id,mode,slots,showGuide=true){
   const team=party(s),a=s.players[id],p=s.p
   if(!a)return
   const f=target(s,a),bind=binds[mode]
   this.el.classList.toggle('mobile',mode==='touch')
   this.el.classList.toggle('abbey',D(a,features[4])<141)
   this.el.classList.toggle('split',view.split)
   this.el.classList.toggle('multi',team.length>1)
   if(!view.split)this.notes=null
   const panelFor=b=>view.frames?.[b.id]
   const anchor=(b,isPrompt=false)=>{
     const pane=panelFor(b)
     if(!pane)return ''
     return isPrompt?'position:fixed;left:'+(pane.x+pane.w/2)+'%;top:'+(pane.y+pane.h*.67)+'%;transform:translateX(-50%);bottom:auto;':
       'position:fixed;left:calc('+pane.x+'% + var(--edge));top:calc('+pane.y+'% + var(--edge)'+(pane.x&&pane.y===0?' + var(--offset)':'')+');'
   }
   this.set('.roster',team.map(b=>{
     const pane=panelFor(b)
     const atSea=b.boat,entered=racing(b)
     const bar=(n,cls='')=>'<div class="bar '+cls+'"><i style="width:'+Math.round(n)+'%"></i></div>'
     const title=b.fence?(b.dash?'Evading':b.fence.rest?'Recovering':b.fence.left?b.fence.long?'Thrust':'Cut':b.roll?'Dash charging':'Ready'):atSea?b.place?places[b.place-1]:b.boost?'Full sail':b.roll?'Tacking':'Boost ready':b.down?'Down':Math.ceil(b.hp)+' / '+maxHP(p)
     const charge=100-(b.roll||0)*100/(entered?1.64:boostTime(p))
     const meters=b.fence?bar(100-b.roll*100/.92,'wind')+bar(100-b.fence.rest*100/(b.fence.long?.62:.48),'mp'):atSea?bar(charge,'wind')+(entered?bar(b.lap/track.length*100,'mp'):''):
       bar(Math.min(100,Math.ceil(b.hp/maxHP(p)*100)))+bar(b.mp,'mp')
     const extra=b.fence?'':entered?'<div class="cores">◆ '+b.cores+'</div>':atSea?'':'<div class="vial">'+icon('heal')+b.vials+'</div>'+(b.ward?'<span class="ward">+'+b.ward+'</span>':'')
     return '<div class="vital" style="'+anchor(b)+'"><span class="badge" style="color:'+colors[b.id]+'">'+(team.length>1?'P'+(b.id+1):icon('anchor'))+'</span><div class="meters"><div class="titleLine">'+names[b.id]+'<span>'+title+'</span></div>'+meters+'</div>'+extra+(pane?'<div class="location">'+locationName(b)+'</div>':'')+'</div>'
   }).join(''))
   const watching=s.players[view.watching]
   const local=view.split?team.filter(panelFor):[watching||a]
   const pin=mooring(s)
   function threat(b){
     return s.mobs.find(m=>m.hp>0&&(
       m.kind==='ray'&&atCrown(b)||m.kind==='maw'&&b.zone===17||
       m.kind==='siren'&&D(m,b)<315||m.kind==='warden'&&D(m,b)<380))
   }
   const boss=threat(a)
   const display=(b,split)=>{
     const pane=panelFor(b)
     const style=pane?'style="--left:'+pane.x+'vw;--top:'+pane.y+'vh;--width:'+pane.w+'vw;"':''
     const m=threat(b)
     let title='',message='',bar='',tip=''
     if(b.fence){
       title=tally(s.bout)
       message=objective(s,b)
     }else if(m){
       const angler=m.kind==='maw',storm=m.kind==='ray'
       title=m.kind==='siren'?'Siren of the watch':storm?'Nacre · Storm '+(p.squalls+1):angler?'The Hollow Angler':
         p.won?'Edda · Echo '+(p.depth+1):s.lifeline?'Edda · Lifeline ready':'Edda, the Drowned Warden'
       bar='<div class="bar '+(m.locked||m.charged||m.state==='sing'?'mp':'')+'"><i style="width:'+m.hp/m.max*100+'%"></i></div>'
       if(m.state==='listen'&&s.call){
         title='Call Edda home · '+s.call.index+' / 4'
         bar='<div class="bar call"><i style="width:'+s.call.index*25+'%"></i></div>'
         tip=callTip(s,b)
       }else if(storm)tip=tempestTask(s,b)
       else if(angler)tip=m.state==='submerge'?'Watch the water':m.state==='stun'?'Exposed · Strike now!':m.state==='lure'||m.action==='bite'?'Dodge or counter the bite':'Strike the green flank'
       else if(m.locked||m.kind==='siren'||s.reel)tip=objective(s,b)
     }else{
       const singing=s.east&&D(b,features[4])<365
       title=racing(b)?'Lantern Cup':below(b)?'The Lensworks':outer(b)?'Free sail':p.won?'Crossing complete':'The last crossing'
       if(b.boat&&!racing(b)&&p.sky.wind)title='Tailwind · '+Math.ceil(p.sky.wind)+'s'
       if(watching&&racing(b))title='Lantern Cup · P'+(b.id+1)
       message=objective(s,b)
       if(singing)tip=tones.map((n,i)=>i<s.east-1?'✓':['','Low','Mid','High'][n]).join('  ·  ')
     }
     const key=split?'class="task" data-seat="'+b.id+'" '+style:'id="'+(m?'boss':'objective')+'"'
     const note=this.notes?.[b.id]
     const active=note&&note.end>performance.now()
     const news=active?'<div class="news" style="left:'+(pane.x+pane.w/2)+'%;top:'+(pane.y+pane.h*.27)+'%;max-width:'+pane.w*.8+'vw">'+note.text+'</div>':''
     return '<div '+key+'>'+(split&&!m&&!b.fence?'':'<strong>'+title+'</strong>')+bar+message+(tip?'<small>'+tip+'</small>':'')+'</div>'+news
   }
   this.set('#quest',local.map(b=>display(b,view.split)).join(''))
   this.set('#area',icon('compass')+locationName(watching||a))
   const moves=[['move','Move'],['hit','Strike'],['flare','Flare'],['dash','Dash'],['heal','Heal'],['use','Use']]
   const helm=boat=>[['move','Steer'],['dash','Boost'],['hit','Slow'],['flare','Signal'],
     ...(!racing(boat)?[['use','Land']]:startLine(s.cup,boat.id)?[['use','Start']]:[]),['map',racing(boat)?'Race':'Chart']]
   const bindings=(b,seats)=>{
     const a=s.players[seats[0]??id]
     return '<div class="keys">'+seats.map(i=>'<b style="color:'+colors[i]+'">P'+(i+1)+'</b>').join('')+entries(b,a?.fence?[['move','Move'],['hit','Cut'],['flare','Thrust'],['dash','Dash'],['use','Rules']]:a?.boat?helm(a):moves)+'</div>'
   }
   const keys=slots.second
   const pads=Object.keys(slots).filter(k=>k.startsWith('pad')&&slots[k]).map(k=>slots[k])
   if(mode==='pad')pads.unshift(id)
   const padHints=[false,true].map(boat=>pads.filter(i=>!!s.players[i]?.boat===boat)).filter(v=>v.length).map(ids=>bindings(binds.pad,ids)).join('')
   if(showGuide!==this.guideShown){
     this.guideShown=showGuide
     this.el.querySelector('#hints').hidden=!showGuide
   }
   if(showGuide)this.set('#hints',(!keys&&!pads.length||mode==='pad'&&pads.length===1&&!keys)?bindings(bind,[]):
     (mode!=='pad'?bindings(bind,[id]):'')+(keys?bindings(binds.second,[keys]):'')+padHints)
   let prompt=f?.name
   if(a.down)prompt=team.every(b=>b.down)?'Returning to the light…':'Down · '+Math.ceil(a.down)+'s'
   if(a.fish)prompt=a.fish.time>=a.fish.wait?'Reel now!':'Watch the float…'
   const shared=!view.split&&mode!=='touch'&&Object.values(slots).some(i=>i!==0)
   const side=i=>shared?'grid-column:'+(i%2+1)+';grid-row:'+(i>1?1:2)+';justify-self:'+(i%2?'end':'start')+';':''
   const playerTag=shared?'<span style="color:'+colors[a.id]+'">P'+(a.id+1)+'</span>':''
   let prompts=prompt?'<button id="prompt" data-do="use" style="'+anchor(a,true)+side(a.id)+'">'+playerTag+(a.down?'':'<kbd>'+bind.use+'</kbd>')+prompt+'</button>':''
   for(let device in slots){
     const seat=slots[device],player=s.players[seat]
     if(!seat||!player||seat===id)continue
     const other=target(s,player)
     if(other){
       const label=player.fish?player.fish.time>=player.fish.wait?'Reel now!':'Watch the float…':other.name
       prompts+='<div class="otherPrompt" style="'+anchor(player,true)+side(seat)+'color:'+colors[seat]+'">P'+(seat+1)+' <kbd>'+(device==='second'?binds.second.use:binds.pad.use)+'</kbd> '+label+'</div>'
     }
   }
   this.el.classList.toggle('pairedPrompts',shared&&!!prompts)
   this.set('#context',prompts)
   const guide=this.el.querySelector('#guide')
   const dest=waypoint(s,a)
   const dx=dest.x-a.x,dy=(dest.y-a.y)*Y,r=Math.atan2(dy,dx)
   guide.hidden=!!a.fence||racing(a)||view.split||Math.hypot(dx,dy)<134||!s.call&&boss&&!pin&&boss.kind!=='ray'||p.won&&p.lantern&&!below(a)&&!pin&&!s.call&&!outer(a)&&p.visited.some(i=>i>=18)
   if(!guide.hidden){
     const shape=[showGuide,innerWidth,innerHeight,mode,team.length,this['#hints'],this['#area'],this['#context'],this['#quest'],team.some(b=>b.ward)].join('/')
     if(shape!==this.shape){
       this.shape=shape
       this.panels=[...this.el.querySelectorAll('.vital,#objective,#boss,#tools,#area,#hints,#prompt,.otherPrompt')].map(el=>el.getBoundingClientRect()).filter(b=>b.width&&b.height)
       this.inset=Math.max(guide.offsetWidth,guide.offsetHeight)*.75+3
     }
     const u=Math.cos(r),v=Math.sin(r)
     let length=Math.min(.42*innerWidth/(Math.abs(u)||.001),.31*innerHeight/(Math.abs(v)||.001))
     const margin=this.inset
     let x,y
     for(;length>Math.min(innerWidth,innerHeight)*.17;length-=8){
       x=innerWidth/2+length*u;y=innerHeight/2+length*v
       if(!this.panels.some(b=>x+margin>b.left&&x-margin<b.right&&y+margin>b.top&&y-margin<b.bottom))break
     }
     guide.hidden=length<=Math.min(innerWidth,innerHeight)*.17
     if(!guide.hidden){
       guide.style.left=x+'px';guide.style.top=y+'px'
       guide.style.transform='translate(-50%,-50%) rotate('+r+'rad)'
     }
   }
 }
}
