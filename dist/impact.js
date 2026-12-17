// Drive the arm and the trail from the same stroke. The return stroke
// reverses the arc. Only the finisher sweeps behind the keeper.
import {clamp,Y} from './world.js'
const {sin,cos,round,floor,PI}=Math
const tau=PI*2
export function swordPose(p,pose){
 if(!p.swing)return
 if(p.combo===2)pose.attack=1-pose.attack
 if(p.combo!==3)return
 const t=clamp((pose.attack-.09)*1.26,0,1)
 const f=t*t*(3-2*t)
 const angle=p.face+(cos(p.face)<0?-1:1)*tau*f
 pose.face=Math.atan2(sin(angle)*Y,cos(angle))
 pose.attack=.25+.32*Math.sin(PI*pose.attack)
}
const heat=['#9d3925aa','#ed5928','#ffb45b','#fff5bf']
const cleave=['#844a2a9c','#ffb83e','#ffdc75','#fffee5']
const silver=['#38508e8a','#5698ca','#8eecf4','#f0ffff']
const blue=['#205da9ba','#30ccdd','#8bffff','#fffdee']
export function trail(g,f,x,y,k){
 const turn=(cos(f.face)<0?-1:1)*(f.reverse?-1:1)
 const colors=f.enemy?heat:f.wave?blue:f.heavy?cleave:silver
 const sweep=f.heavy?tau:2.9,reach=f.heavy?47:38
 const arc=f.heavy?Math.min(1,k*1.26):1-(1-k)**2
 const end=f.face+turn*(f.heavy?arc*sweep:(arc-.42)*sweep)
 const length=sweep*(f.heavy?.34:.79)*(.63+.37*sin(PI*k))
 const n=f.heavy?79:58
 // Foreshorten the actual arc into the ground plane. Extra fine threads
 // and spray trail the leading edge, which is almost white on contact.
 for(let j=0;j<n;j++){
   const u=j/n,amount=sin(u*PI)
   const heading=end-length*u*turn
   const dx=cos(heading),dy=sin(heading)*Y
   const r=reach-4*u-3*(k-.5)**2
   const w=round(amount*(f.heavy?6:4))
   for(let layer=0;layer<4;layer++){
     const d=r-w*(3-layer)*.47
     g.fillStyle=colors[layer]
     g.fillRect(round(x+dx*d),round(y+dy*d)-1,2,2)
   }
   if(j%6===0&&j>5){
     const d=r+3+sin(j*2.7+k*4)*3
     g.fillStyle=colors[j%4+1];g.fillRect(round(x+dx*d),round(y+dy*d),2,1)
   }
 }
}
export function impact(g,f,x,y,k,glow){
 const heavy=f.n>=38,kill=f.type==='kill'
 const spread=kill?18:heavy?12:7
 const h=1-(1-k)**3
 const dir=f.dir||0
 if(k<.37)glow(g,x,y,heavy?30:17,'255,214,121',.62*(1-k*2))
 for(let j=0;j<spread;j++){
   const a=dir+(kill?j*2.4:sin(j*6.98)*1.49)
   const r=h*(11+(j*13)%17)*(kill?1.33:1)
   const u=round(x+cos(a)*r)
   const v=round(y+sin(a)*r*Y-17*sin(k*PI*.86)*(j%3===1?1:.42)+10*k*k)
   g.fillStyle=['#fffad0','#ed8031','#ffdc78'][j%3]
   const l=1+floor((1-k)*(heavy?3:2))
   g.fillRect(u,v,j%2?l:2,j%2?1:l)
 }
}
export function readHit(g,f,x,y,k){
 const heavy=f.n>=38,side=cos(f.dir||0)<0?-1:1
 const h=1-(1-k)**3
 const xx=x+side*round(15+9*h)
 const yy=round(y-12-h*16)
 g.font='bold '+(heavy?12:10)+'px Harbor';g.textAlign='center'
 g.lineWidth=2.8;g.strokeStyle='#201628'
 g.strokeText(f.n,xx,yy)
 g.fillStyle=heavy?'#ffe49e':'#fff9d8';g.fillText(f.n,xx,yy)
}
