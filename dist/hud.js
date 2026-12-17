import {racing,startLine,track,places} from './regatta.js'
import {found} from './salvage.js'
import {ore} from './world.js'
import {atCrown,tempestTask} from './tempest.js'
import {boostTime,ports,course,outer,locationName} from './sail.js'
import {Y,D,features,routes,islands,region,below} from './world.js'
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
 update(s,view,id,mode,slots){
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
     const title=atSea?b.place?places[b.place-1]:b.boost?'Full sail':b.roll?'Tacking':'Boost ready':b.down?'Down':Math.ceil(b.hp)+' / '+maxHP(p)
     const charge=100-(b.roll||0)*100/(entered?1.64:boostTime(p))
     const meters=atSea?bar(charge,'wind')+(entered?bar(b.lap/track.length*100,'mp'):''):
       bar(Math.min(100,Math.ceil(b.hp/maxHP(p)*100)))+bar(b.mp,'mp')
     const extra=entered?'<div class="cores">◆ '+b.cores+'</div>':atSea?'':'<div class="vial">'+icon('heal')+b.vials+'</div>'+(b.ward?'<span class="ward">+'+b.ward+'</span>':'')
     return '<div class="vital" style="'+anchor(b)+'"><span class="badge" style="color:'+colors[b.id]+'">'+(team.length>1?'P'+(b.id+1):icon('anchor'))+'</span><div class="meters"><div class="titleLine">'+names[b.id]+'<span>'+title+'</span></div>'+meters+'</div>'+extra+(pane?'<div class="location">'+locationName(b)+'</div>':'')+'</div>'
   }).join(''))
   const local=view.split?team.filter(panelFor):[a]
   const pin=mooring(s)
   function threat(b){
     return s.mobs.find(m=>m.hp>0&&(
       m.kind==='ray'&&atCrown(b)||m.kind==='maw'&&b.zone===17||
       m.kind==='warden'&&D(m,b)<380))
   }
   const boss=threat(a)
   const display=(b,split)=>{
     const pane=panelFor(b)
     const style=pane?'style="--left:'+pane.x+'vw;--top:'+pane.y+'vh;--width:'+pane.w+'vw;"':''
     const m=threat(b)
     let title='',message='',bar='',tip=''
     if(m){
       const angler=m.kind==='maw',storm=m.kind==='ray'
       title=storm?'Nacre · Storm '+(p.squalls+1):angler?'The Hollow Angler':
         p.won?'Edda · Echo '+(p.depth+1):s.lifeline?'Edda · Lifeline ready':'Edda, the Drowned Warden'
       bar='<div class="bar '+(m.locked||m.charged?'mp':'')+'"><i style="width:'+m.hp/m.max*100+'%"></i></div>'
       if(storm)tip=tempestTask(s,b)
       else if(angler)tip=m.state==='submerge'?'Watch the water':m.state==='stun'?'Exposed · Strike now!':m.state==='lure'||m.action==='bite'?'Dodge or counter the bite':'Strike the green flank'
       else if(m.locked)tip=objective(s,b)
     }else{
       const singing=s.east&&D(b,features[4])<365
       title=racing(b)?'Lantern Cup':below(b)?'The Lensworks':outer(b)?'Free sail':p.won?'Crossing complete':'The last crossing'
       message=objective(s,b)
       if(singing)tip=tones.map((n,i)=>i<s.east-1?'✓':['','Low','Mid','High'][n]).join('  ·  ')
     }
     const key=split?'class="task" data-seat="'+b.id+'" '+style:'id="'+(m?'boss':'objective')+'"'
     const note=this.notes?.[b.id]
     const active=note&&note.end>performance.now()
     const news=active?'<div class="news" style="left:'+(pane.x+pane.w/2)+'%;top:'+(pane.y+pane.h*.27)+'%;max-width:'+pane.w*.8+'vw">'+note.text+'</div>':''
     return '<div '+key+'>'+(split&&!m?'':'<strong>'+title+'</strong>')+bar+message+(tip?'<small>'+tip+'</small>':'')+'</div>'+news
   }
   this.set('#quest',local.map(b=>display(b,view.split)).join(''))
   this.set('#area',icon('compass')+locationName(a))
   const moves=[['move','Move'],['hit','Strike'],['flare','Flare'],['dash','Dash'],['heal','Heal'],['use','Use']]
   const helm=boat=>[['move','Steer'],['dash','Boost'],['hit','Slow'],['flare','Signal'],
     ...(!racing(boat)?[['use','Land']]:startLine(s.cup,boat.id)?[['use','Start']]:[]),['map',racing(boat)?'Race':'Chart']]
   const bindings=(b,seats)=>{
     const a=s.players[seats[0]??id]
     return '<div class="keys">'+seats.map(i=>'<b style="color:'+colors[i]+'">P'+(i+1)+'</b>').join('')+entries(b,a?.boat?helm(a):moves)+'</div>'
   }
   const keys=slots.second
   const pads=Object.keys(slots).filter(k=>k.startsWith('pad')&&slots[k]).map(k=>slots[k])
   if(mode==='pad')pads.unshift(id)
   const padHints=[false,true].map(boat=>pads.filter(i=>!!s.players[i]?.boat===boat)).filter(v=>v.length).map(ids=>bindings(binds.pad,ids)).join('')
   this.set('#hints',(!keys&&!pads.length||mode==='pad'&&pads.length===1&&!keys)?bindings(bind,[]):
     (mode!=='pad'?bindings(bind,[id]):'')+(keys?bindings(binds.second,[keys]):'')+padHints)
   let prompt=f?.name
   if(a.down)prompt=team.every(b=>b.down)?'Returning to the light…':'Down · '+Math.ceil(a.down)+'s'
   if(a.fish)prompt=a.fish.time>=a.fish.wait?'Reel now!':'Watch the float…'
   let prompts=prompt?'<button id="prompt" data-do="use" style="'+anchor(a,true)+'">'+(a.down?'':'<kbd>'+bind.use+'</kbd>')+prompt+'</button>':''
   for(let device in slots){
     const seat=slots[device],player=s.players[seat]
     if(!seat||!player||seat===id)continue
     const other=target(s,player)
     if(other){
       const label=player.fish?player.fish.time>=player.fish.wait?'Reel now!':'Watch the float…':other.name
       prompts+='<div class="otherPrompt" style="'+anchor(player,true)+'color:'+colors[seat]+'">P'+(seat+1)+' <kbd>'+(device==='second'?binds.second.use:binds.pad.use)+'</kbd> '+label+'</div>'
     }
   }
   this.set('#context',prompts)
   const guide=this.el.querySelector('#guide')
   const dest=waypoint(s,a)
   const dx=dest.x-a.x,dy=(dest.y-a.y)*Y,r=Math.atan2(dy,dx)
   guide.hidden=racing(a)||view.split||Math.hypot(dx,dy)<134||boss&&!pin&&boss.kind!=='ray'||p.won&&p.lantern&&!below(a)&&!pin&&!outer(a)&&p.visited.some(i=>i>=18)
   if(!guide.hidden){
     const shape=[innerWidth,innerHeight,mode,team.length,this['#hints'],this['#area'],this['#context'],this['#quest'],team.some(b=>b.ward)].join('/')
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
function chartArt(p){
 // A printed coastal survey. Tidal lanes become solid as the sea falls.
 const point=(x,y)=>[330+x*.235,341+y*.19]
 const text=(x,y,label,color='#ffeecc',size=16)=>'<text x="'+x+'" y="'+y+'" fill="'+color+'" stroke="#081320" stroke-width="4" paint-order="stroke" stroke-linejoin="round" text-anchor="middle" font-size="'+size+'">'+label+'</text>'
 let art='<rect width="660" height="476" fill="#0c273b"/>'
 for(let i=0;i<26;i++)art+='<path d="M0 '+i*30+'h660M'+i*30+' 0v476" stroke="#173448"/>'
 art+='<path d="M12 12H648V464H12Z" fill="none" stroke="#bc975f70"/>'
 for(let i=0;i<48;i++){
   const x=25+i*159%593,y=30+i*87%410
   art+='<path d="M'+x+' '+y+'q5 5 10 0q5 5 10 0m-17 5q4 4 8 0q4 4 8 0" stroke="#285064" fill="none"/>'
 }
 art+='<g transform="translate(65 73)" fill="none" stroke="#d4b06e"><circle r="28"/><circle r="23"/>'
 for(let i=0;i<8;i++)art+='<g transform="rotate('+i*45+')"><path d="M-6 0 0 -'+(i%2?19:34)+' 6 0Z" fill="#193144"/><path d="M0 0 0 -'+(i%2?18:33)+' 5 0Z" fill="#d4b06e"/></g>'
 art+='</g>'+text(65,34,'N','#ffd993',14)
 for(const r of routes){
  if(below(r))continue
  const [x,y]=point(r.x,r.y),flood=p.tide<r.level
  art+='<path d="M'+x+' '+y+'l'+r.dx*.235+' '+r.dy*.19+'" stroke="'+(flood?'#418199':'#817754')+'" stroke-width="'+(flood?4:13)+'" '+(flood?'stroke-dasharray="5 6"':'')+'/>'
 }
 for(let i=0;i<13;i++){
  const [u,v,r,name,z]=islands[i],[x,y]=point(u,v)
  const flood=(i===5&&!p.tide)||(i===6||i>10)&&p.tide<2
  let pts=[]
  for(let j=0;j<28;j++){
   const a=j*Math.PI/14,dr=r*(1+.08*Math.sin(i+j*1.6)+.03*Math.cos(j*4.1))
   pts.push(point(u+dr*Math.cos(a),v+dr*Math.sin(a)).map(Math.round).join(','))
  }
  art+='<polygon points="'+pts.join(' ')+'" fill="'+(flood?'#123448':['#3d6b51','#974f36','#2e6e6d','#344155'][z])+'" stroke="'+(flood?'#3a6578':'#bfb176')+'" stroke-width="2"/>'
 }
 // Defer lettering to keep the outer coast from covering its neighbours.
 for(let i=0;i<13;i++){
  const [u,v,r,name]=islands[i],[x,y]=point(u,v)
  const flood=i===5&&!p.tide||(i===6||i>10)&&p.tide<2
  const labelY=y+(i===6?31:i===0?-31:-15)
  art+=text(x,labelY,name,flood?'#9cc3d1':'#fff1d0',i===0?20:17)
  if(i===2||i===4){
   const on=i===2?p.west:p.east
   art+=text(x,y+20,on?'Bell lit':'Bell',on?'#90ffe2':'#ffc267',16)
  }
  if(i===6)art+=text(x,y-14,p.won?'Echo':'Anchor','#ffc267',16)
  if(i===5&&p.tide&&!p.won)art+=text(x+51,y-42,p.tow===3?'Tied':'Ferry','#ffd993',15)
  if(i===9)art+=text(x,y+16,'Cave','#8cfff3',14)
  if(i===0)art+=text(x+33,y+10,'Forge','#ffd38d',14)+text(x,y+43,'Pier','#aee7e1',14)
 }
 for(let f of features)if(f.type==='chest'&&!p.open.includes(f.id)&&(found(p,7)||p.visited.includes(region(f.x,f.y)))){
   const [x,y]=point(f.x,f.y)
   art+='<rect x="'+(x-4)+'" y="'+(y-4)+'" width="8" height="8" stroke="#031225" stroke-width="2" fill="#ffc471"/>'
 }
 return art
}
export function chart(s,id=0,south=false){
 if(south)return outerChart(s,s.players[id])
 if(below(s.players[id])){
   const point=(x,y)=>[290+x*.35,214+(y+4000)*.23]
   let cave='<rect width="580" height="440" fill="#100f21"/>'
   for(let r of routes)if(below(r)){
     const [x,y]=point(r.x,r.y)
     cave+='<path d="M'+x+' '+y+'l'+r.dx*.35+' '+r.dy*.23+'" stroke="#574771" stroke-width="19"/>'
   }
   for(let [u,v,r,name] of islands.slice(13,18)){
     const [x,y]=point(u,v)
     cave+='<ellipse cx="'+x+'" cy="'+y+'" rx="78" ry="36" fill="#32294a" stroke="#8965aa"/><text x="'+x+'" y="'+(y-9)+'" fill="#ffe8c0" text-anchor="middle" font-size="18">'+name+'</text>'
   }
   if(found(s.p,5))for(const [i,f] of ore.entries()){
     if(s.p.gems&1<<i)continue
     const [x,y]=point(f.x,f.y)
     cave+='<path transform="translate('+x+' '+y+')" d="M0 -10L7 0L0 10L-7 0Z" fill="'+(i?'#bfeeff':'#ffcd6f')+'" stroke="#220b35" stroke-width="2"/>'
   }
   for(let a of party(s))if(below(a)){
     const [x,y]=point(a.x,a.y)
     cave+='<circle cx="'+x+'" cy="'+y+'" r="6" fill="'+colors[a.id]+'" stroke="white" stroke-width="2"/>'
   }
   return '<svg class="chart" viewBox="0 0 580 440" style="width:100%;height:auto">'+cave+'</svg>'
 }
 let art=chartArt(s.p)
 for(let a of party(s)){
   if(below(a))continue
   const x=330+a.x*.235,y=341+a.y*.19
   art+='<g transform="translate('+x+' '+y+') rotate('+a.face*180/Math.PI+')"><path d="M11 0-7-7-4 0-7 7Z" stroke="#02111d" stroke-width="4"/><path d="M11 0-7-7-4 0-7 7Z" fill="'+colors[a.id]+'" stroke="white" stroke-width="1.4"/></g>'
 }
 return '<svg class="chart" viewBox="0 0 660 476" style="width:100%;height:auto" aria-label="Map of the crossing">'+art+'</svg>'
}

function outerChart(s,a){
 const pt=(x,y)=>[330+.127*x,34+.103*y]
 const label=(x,y,v,c='#fff1cc',size=18)=>'<text x="'+x+'" y="'+y+'" fill="'+c+'" paint-order="stroke" stroke-width="4" stroke="#061c2d" text-anchor="middle" font-size="'+size+'">'+v+'</text>'
 let art='<rect width="660" height="476" fill="#0a2b41"/>'
 for(let i=0;i<24;i++)art+='<path d="M0 '+i*34+'h660M'+i*34+' 0v476" stroke="#143952"/>'
 for(let j=0;j<70;j++){
   const x=32+(j*593)%594,y=29+j*67%418
   art+='<path d="M'+x+' '+y+'q4 5 8 0q4 5 8 0m-14 4q4 4 8 0q4 4 8 0" stroke="#305970" fill="none"/>'
 }
 art+='<path d="M13 12H647V464H13Z" stroke="#b39360" fill="none"/>'
 art+='<path d="M55 52L42 89L55 80L68 89Z" stroke="#e7bc79" fill="#d69444"/>'+label(55,44,'N')
 const to=course(s.p,a)
 if(a.boat)art+='<path d="M'+pt(a.x,a.y)+'L'+pt(to.x,to.y)+'" stroke-dasharray="6 6" stroke="#fbc978" stroke-width="2"/>'
 const selected=h=>h===to&&(a.boat||a.course!=null)
 for(const i of [7,8,0,18,19,20,21,22]){
   const [u,v,r,name,z]=islands[i]
   const pts=[]
   for(let j=0;j<28;j++){
     const d=r*(.97+Math.cos(j*13+i*137)*.085+Math.sin(3*j)*.075)
     pts.push(pt(u+Math.cos(j*Math.PI/14)*d,v+Math.sin(j*Math.PI/14)*d).map(Math.round).join(','))
   }
   const color=z===5?'#edb97a':z===6?'#bd733e':z===7?'#3d588b':'#427563'
   art+='<polygon points="'+pts.join(' ')+'" fill="'+color+'" stroke="#f6d484" stroke-width="1.4"/>'
 }
 for(const h of ports){
   const [x,y]=pt(h.x,h.y)
   const active=selected(h)
   const u=h.zone?y-h.r*.1-9:y+33
   art+=label(x,u,h.name,active?'#ffcc67':'#fff3d2',active?21:19)
   if(h.zone&&s.p.visited.includes(h.zone))art+=label(x,y+h.r*.1+19,'Landed','#9ffff3',14)
   if(active)art+='<ellipse cx="'+x+'" cy="'+y+'" rx="'+(h.zone?h.r*.13+6:28)+'" ry="'+(h.zone?h.r*.1+6:14)+'" stroke="#ffbf42" stroke-width="2" fill="none"/>'
 }
 for(const b of party(s)){
   if(b.y<0)continue
   const [x,y]=pt(b.x,b.y)
   art+='<g transform="translate('+x+' '+y+') rotate('+b.face*180/Math.PI+')"><path d="M11 0-8-8-4 0-8 8Z" stroke="#051220" stroke-width="4"/><path d="M11 0-8-8-4 0-8 8Z" fill="'+colors[b.id]+'" stroke="white" stroke-width="1.4"/></g>'
 }
 return '<svg class="chart" viewBox="0 0 660 476" style="width:100%;height:auto" aria-label="Outer sea chart">'+art+'</svg>'
}
