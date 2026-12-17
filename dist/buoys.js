import {track,core,ring,raceGoal,racing} from './regatta.js'
import {ports} from './sail.js'
import {D,Y,angle} from './world.js'

const {sin,cos,atan2,round,abs,PI}=Math
const tau=2*PI
function chevron(g,x,y,dir,size,fill){
 g.save()
 g.translate(round(x),round(y));g.rotate(dir)
 g.beginPath()
 g.moveTo(size,0);g.lineTo(-size*.63,-size);g.lineTo(-size*.2,0);g.lineTo(-size*.63,size)
 g.closePath()
 g.lineWidth=2.4;g.strokeStyle='#0b2c45';g.stroke()
 g.fillStyle=fill;g.fill()
 g.restore()
}
export function routeLights(g,s,a,L,T,sprite,oval,glow){
 if(!s.cup)return
 const h=raceGoal(a),t=s.t
 const w=g.canvas.width,H=g.canvas.height
 const x=v=>round(v.x-L),y=v=>round(v.y*Y-T)
 const leg=(hue,from,to,fade=1)=>{
   const u=x(from),v=y(from),len=D(from,to)
   const dx=(to.x-from.x)/len,dy=(to.y-from.y)*Y/len
   const theta=atan2(dy,dx)
   g.globalAlpha=fade
   for(let i=56+(t*65)%48;i<len-76;i+=48){
     const px=u+dx*i,py=v+dy*i
     if(px<0||py<0||px>w||py>H)continue
     chevron(g,px,py,theta,6,hue)
   }
   g.globalAlpha=1
 }
 if(racing(a)&&!a.place){
   if(s.cup.t>.56&&s.cup.phase==='run')leg('#ffd66c',a,h,.93)
   const next=track[a.lap+1]
   if(next&&D(a,h)<580)leg('#8aeeda',h,next,.68)
 }
 for(const [i,b] of track.entries()){
   const px=x(b),py=y(b)
   if(px< -150||py< -95||px>w+150||py>H+145)continue
   const live=a.lap===i
   const end=i===track.length-1
   const prev=i?track[i-1]:track.at(-1),dir=angle(prev,b)+PI/2
   const u=round(cos(dir)*ring),v=round(sin(dir)*ring*Y)
   if(live){
     oval(g,px,py,ring,'#ffc9511a')
     oval(g,px,py,ring,'#ffdb78',Y,2)
     oval(g,px,py,core,'#59ffdc54')
     oval(g,px,py,core,'#adfff2',Y,1.7)
     for(let j=0;j<20;j++){
       const d=j*tau/20+t*.62
       g.fillStyle=j%2?'#ffa738':'#fff4bb'
       g.fillRect(round(px+cos(d)*ring)-2,round(py+sin(d)*ring*Y)-1,5,3)
     }
     for(let j=0;j<4;j++){
       const e=j*PI/2
       chevron(g,px+cos(e)*29,py+sin(e)*Y*29,e+PI,4+sin(t*6),'#beffff')
     }
     glow(g,px,py,26,'134,255,217',.52)
     g.fillStyle='#10213b';g.fillRect(px-10,py-7,21,15)
     g.textAlign='center';g.fillStyle='#fff3bd';g.font='bold 13px Harbor';g.fillText(b.no,px,py+4)
   }
   for(let side of [-1,1]){
     const r=live||end?40:30,xx=px+u*side,yy=py+v*side+round(sin(t*2.71+side*3+i*1.3)*2)
     oval(g,xx,yy+2,17,'#08213281')
     oval(g,xx,yy+3,16+2*sin(t*4),'#94fff180',.36,1)
     if(end)sprite(g,55,xx+side*11,yy-8,48,side>0)
     sprite(g,60,xx,yy+3,r)
     if(live||end){
       glow(g,xx,yy-26,33,'255,181,50',.62+sin(t*6)*.07)
       for(let j=0;j<6;j++){
         g.fillStyle='#ffcf6492'
         g.fillRect(xx-4+round(3*sin(j+t*6)),yy+6+j*3,5,1)
       }
     }
   }
 }
}
// A local bearing wheel shows the direction of the turn even as the
// current lantern passes beneath the bow. The same scale fits all seats.
export function bearing(g,s,a,x,y){
 const c=s.cup
 if(!c||!racing(a))return
 const hot=a.breeze>0
 if(c.phase==='run'&&c.t>-3.2&&c.t<.76){
   const label=c.t<=0?Math.min(3,Math.ceil(-c.t)):'GO'
   g.textAlign='center';g.font='bold 36px Harbor';g.lineWidth=5;g.strokeStyle='#061632'
   g.strokeText(label,x,y+54)
   g.fillStyle=c.t<0?'#ffe198':'#a2fff6'
   g.fillText(label,x,y+54)
 }
 if(a.place){
   g.textAlign='center';g.fillStyle='#071429e0';g.fillRect(x-54,y+22,109,18)
   g.font='bold 12px Harbor';g.fillStyle='#ffe692';g.fillText('Finished  ·  '+a.finish.toFixed(2)+'s',x,y+35)
   return
 }
 const h=raceGoal(a),next=track[a.lap+1]
 const d=D(a,h)
 if(d<ring+55){
   // Mark the registering point on the hull against the scoring rings.
   g.fillStyle='#081c2f';g.fillRect(x-4,y-4,9,9)
   g.fillStyle=d<=ring?'#fff7a9':'#fff'
   g.fillRect(x-2,y-2,5,5)
 }
 const u=atan2((h.y-a.y)*Y,h.x-a.x)
 const v=next?atan2((next.y-h.y)*Y,next.x-h.x):0
 if(next&&d<330){
   g.beginPath();g.arc(x,y+31,14,0,tau)
   g.fillStyle='#051734c9';g.fill()
   g.lineWidth=1;g.strokeStyle='#71c8c3';g.stroke()
   chevron(g,x,y+31,v,9,'#8fffef')
 }
 if(d>ring&&c.phase==='run'&&c.t>.76)chevron(g,x+cos(u)*72,y+sin(u)*58,u,10,'#ffdd75')
 if(hot){
   g.fillStyle='#9ef9e7'
   for(let j=0;j<7;j++){
     const f=(s.t*2.9+j*.618)%1
     g.fillRect(x+round(28*sin(j*1.57+1.4)),y-17-round(f*50),1,4)
   }
 }
}
export function raceChart(){
 const x=h=>round(159+h.x*.061),y=h=>round(4+h.y*.047)
 let art='<svg viewBox="0 0 318 200" class="raceChart" role="img" aria-label="Race south, go west around Gloam Bluff, then past the Crown and north to the line."><rect width="318" height="200" fill="#0b2d43"/>'
 for(let j=0;j<21;j++)art+='<path stroke="#153954" d="M0 '+j*16+'h318M'+j*16+' 0v200"/>'
 for(const [j,h] of ports.entries()){
   art+='<ellipse cx="'+x(h)+'" cy="'+y(h)+'" rx="'+h.r*.056+'" ry="'+h.r*.042+'" fill="'+['#5b834f','#bb9864','#936042','#595589','#578271','#c4904e'][j]+'" stroke="#edca84"/>'
 }
 const pts=track.map(h=>x(h)+' '+y(h)).join(' ')
 art+='<polygon points="'+pts+'" fill="none" stroke="#eeaf56" stroke-width="1.5"/>'
 for(let h of track)art+='<circle cx="'+x(h)+'" cy="'+y(h)+'" r="3" stroke="#092945" fill="#ffdc86"/>'
 art+='<path d="M153 47L159 56L165 47" stroke="#fff4cb" stroke-width="3" fill="none"/><text x="172" y="35" font-size="11" fill="#fff3cc">Start</text></svg>'
 return art
}
