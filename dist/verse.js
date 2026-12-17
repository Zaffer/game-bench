// The Siren's voice has a body. Interrupt a chorus at its source with
// the heat of either watch fire, or answer an outward wave with a dash.
import {angle,D,features,braziers,walkable,Y} from './world.js'

const {sin,cos,round,PI}=Math
export const singing=m=>m?.state==='sing'
export const warm=(s,a)=>s.west===3&&braziers.find(f=>s.fires.includes(f.id)&&D(a,f)<53)
export const nextVerse=m=>m.kind==='siren'&&!singing(m)&&(m.verse||0)<2&&m.hp<m.max*(m.verse?.4:.82)
export const songTip=(s,m,a)=>singing(m)?
 warm(s,a)?'Flare from the firelight!':s.fires.length===1?'Dash through the song or use the last fire':'Dash through a wave or flare from a fire':
 m.state==='stun'?'Silent · Strike now!':'Silence the siren'
const duration=5.1
const pulses=[.93,2.48,3.94]
const fx=(s,m,type)=>s.events.push({type,x:m.x,y:m.y})
export function verse(s,m){
 m.verse=(m.verse||0)+1
 m.state='sing';m.action='sing';m.timer=m.total=duration;m.note=0
 m.slow=0
 // Choose a clear route away from the pressure without leaving the bell.
 const bell=features[3]
 m.flight=angle(m,bell)
 const team=s.players.filter(p=>p&&!p.down)
 let best=-Infinity
 for(let j=0;j<16;j++){
   const a=PI*j/8
   const end={x:m.x+cos(a)*81,y:m.y+sin(a)*81}
   if(D(bell,end)>177||!walkable(end.x,end.y,s.p.tide,12))continue
   if(!walkable((m.x+end.x)/2,(m.y+end.y)/2,s.p.tide,9))continue
   const safety=Math.min(...team.map(p=>D(end,p)))
   const score=Math.min(250,safety)-D(end,bell)*.37
   if(score>best){best=score;m.flight=a}
 }
 fx(s,m,'chant')
}
export function sing(s,m,target,drift){
 const time=duration-m.timer
 m.face=angle(m,target)
 m.attack=.52+.18*sin(time*4.1)
 if(time<.65)drift(m.flight??m.face,202*(1-(time/.65)**2))
 if(time>=pulses[m.note]){
   m.note++
   s.waves.push({x:m.x,y:m.y,r:7,voice:m.id,verse:m.verse})
   fx(s,m,'sing'+m.note)
 }
 if(m.timer<=0){m.state='hunt';m.timer=m.total=.09;m.turn=1}
}
// Only a direct hit on a singing Siren spends the borrowed flame.
// Two keepers may fire from one bowl, but its heat can only break one song.
export function fireAnswer(s,m,id,damage){
 if(!singing(m)||!s.fires.includes(id))return
 s.fires=s.fires.filter(f=>f!==id)
 const f=features[id]
 fx(s,f,'steam')
 s.events.push({type:'message',x:f.x,y:f.y,text:s.fires.length?'One fire spent. Dash through the next song or use the other.':'Both fires spent. Strike now!'})
 silence(s,m,damage)
}
function silence(s,m,damage){
 if(!singing(m))return
 m.state='stun';m.timer=m.total=1.43
 for(const w of s.waves)if(w.voice===m.id)w.fade=true
 fx(s,m,'silence')
 damage(s,m,Math.round(m.max*.085),m.face,0)
}
export function answerWave(s,w,a,damage){
 if(!w.voice||!a.dash||a.down)return
 const m=s.mobs.find(m=>m.id===w.voice)
 if(m?.verse===w.verse)silence(s,m,damage)
}
export function harmonics(g,m,x,y,t,glow,oval){
 const until=pulses[m.note]-(duration-m.timer)
 const r=round(29+29*Math.max(0,until||0))
 glow(g,x,y-22,49,'143,72,255',.7)
 oval(g,x,y,r,'#ac52fd30')
 oval(g,x,y,r,'#ff9af2dd',Y,1.7)
 for(let j=0;j<3;j++){
   const dir=t*4.15+j*PI*2/3
   for(let k=0;k<7;k++){
     const a=dir-.11*k,dx=x+round(34*cos(a)),dy=y+round(16*sin(a)+3*sin(t*5+.34*k))-4
     g.fillStyle=k>3?'#de79ef':k?'#ffabf6':'#fff3ff'
     g.fillRect(dx,dy,4,3)
     if(!k)g.fillRect(dx+3,dy-5,1,5)
   }
 }
}
export function voice(g,w,x,y,t,oval){
 const {r}=w
 oval(g,x,y,r-2,'#491c54ca',Y,7)
 oval(g,x,y,r,'#ff677c',Y,4)
 oval(g,x,y,r+2,'#ffdfbf',Y,1.5)
 for(let j=0;j<24;j++){
   const a=j*PI/12+t*.47
   g.fillStyle=j%2?'#ffbddd':'#fffddd'
   g.fillRect(x+round(r*cos(a))-1,y+round(Y*r*sin(a))-2,3,4)
 }
}
