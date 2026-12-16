import {Y,D,features,routes,islands} from './world.js'
import {target,objective,waypoint,party,colors,names,maxHP,tones} from './sim.js'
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
 update(s,view,id,mode){
   const team=party(s),a=s.players[id],p=s.p
   if(!a)return
   const f=target(s,a),bind=binds[mode]
   this.el.classList.toggle('mobile',mode==='touch')
   this.el.classList.toggle('multi',team.length>1)
   this.set('.roster',team.map(b=>'<div class="vital"><span class="badge" style="color:'+colors[b.id]+'">'+(team.length>1?'P'+(b.id+1):icon('anchor'))+'</span><div class="meters"><div class="titleLine">'+names[b.id]+'<span>'+(b.down?'Down':Math.ceil(b.hp)+' / '+maxHP(p))+'</span></div><div class="bar"><i style="width:'+b.hp/maxHP(p)*100+'%"></i></div><div class="bar mp"><i style="width:'+b.mp+'%"></i></div></div><div class="vial">'+icon('heal')+b.vials+'</div></div>').join(''))
   const boss=s.mobs.find(m=>m.kind==='warden')
   const puzzle=s.east&&D(a,features[4])<365
   const sub=puzzle?'<small>'+tones.map((n,i)=>i<s.east-1?'✓':['','Low','Mid','High'][n]).join('  ·  ')+'</small>':''
   this.set('#quest',boss?'<div id="boss"><strong>Edda, the Drowned Warden</strong><div class="bar"><i style="width:'+boss.hp/boss.max*100+'%"></i></div></div>':'<div id="objective"><strong>'+(p.won?'Crossing complete':'The last crossing')+'</strong>'+objective(s)+sub+'</div>')
   this.set('#area',icon('compass')+islands[a.zone][3])
   this.set('#hints',entries(bind,[['move','Move'],['hit','Strike'],['flare','Flare'],['dash','Dash'],['heal','Heal'],['use','Use']]))
   let prompt=f?.name
   if(a.down)prompt=team.every(b=>b.down)?'Returning to the light…':'Down · '+Math.ceil(a.down)+'s'
   if(a.fish)prompt=a.fish.time>=a.fish.wait?'Reel now!':'Watch the float…'
   this.set('#context',prompt?'<button id="prompt" data-do="use">'+(a.down?'':'<kbd>'+bind.use+'</kbd>')+prompt+'</button>':'')
   const guide=this.el.querySelector('#guide')
   const dest=waypoint(s,a)
   const dx=dest.x-a.x,dy=(dest.y-a.y)*Y,r=Math.atan2(dy,dx)
   guide.hidden=Math.hypot(dx,dy)<134||s.trial||p.won
   if(!guide.hidden){
     const l=Math.min(.42*innerWidth/(Math.abs(Math.cos(r))||.001),.31*innerHeight/(Math.abs(Math.sin(r))||.001))
     guide.style.left=50+l*Math.cos(r)/innerWidth*100+'%'
     guide.style.top=50+l*Math.sin(r)/innerHeight*100+'%'
     guide.style.transform='translate(-50%,-50%) rotate('+r+'rad)'
   }
 }
}
export function chart(s){
 const p=s.p,screen=(x,y)=>[280+x*.2,308+y*.177]
 let body='<rect width="560" height="440" fill="#091e31"/>'
 for(let i=0;i<20;i++)body+='<path d="M0 '+i*25+'h560M'+i*30+' 0v440" stroke="#132e43"/>'
 for(const r of routes){
   const [x,y]=screen(r.x,r.y)
   body+='<path d="M'+x+' '+y+'l'+r.dx*.2+' '+r.dy*.177+'" stroke="'+(p.tide>=r.level?'#97875b':'#356079')+'" stroke-width="10" '+(p.tide<r.level?'stroke-dasharray="3 6"':'')+'/>'
 }
 for(let i=0;i<islands.length;i++){
  const [u,v,r,name,z]=islands[i],[x,y]=screen(u,v)
  const flood=(i===5&&!p.tide)||(i===6||i>10)&&p.tide<2
  body+='<ellipse cx="'+x+'" cy="'+y+'" rx="'+r*.2+'" ry="'+r*.16+'" fill="'+(flood?'#153149':['#446c54','#9a523b','#317277','#334052'][z])+'" stroke="'+(flood?'#28516b':'#ae9864')+'" stroke-width="2"/>'
  body+='<text x="'+x+'" y="'+(y+(i===6?17:-12))+'" fill="'+(flood?'#86adbb':'#ffedbb')+'" font-size="16" text-anchor="middle">'+name+'</text>'
 }
 for(const f of features.slice(0,6)){
  const [x,y]=screen(f.x,f.y)
  if(f.type==='home'||f.type==='pier'||f.type==='forge')continue
  body+='<text x="'+x+'" y="'+(y+26)+'" text-anchor="middle" font-size="17" fill="#ffe390">'+(p[f.type]?'✓':f.type==='anchor'?'Anchor':'Bell')+'</text>'
 }
 for(let a of party(s)){
  const [x,y]=screen(a.x,a.y)
  body+='<circle cx="'+x+'" cy="'+y+'" r="6" fill="'+colors[a.id]+'" stroke="white" stroke-width="2"/>'
 }
 return '<svg class="chart" viewBox="0 0 560 440" style="width:100%;height:auto">'+body+'</svg>'
}
