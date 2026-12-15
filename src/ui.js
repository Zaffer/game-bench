import {depths,chart,hint} from './depths.js'
import {lockNames,full} from './locks.js'
import {crossing,Z,TAU,nearby,terrain,dist,river,roads,sites,places,bridges,names,clamp,R} from './world.js'
import {omens,residents,maxHp,points,need,target,tasks,labels,near,bosses,available} from './game.js'
import {W,H,X,Y,atlas,sprite} from './render.js'
const hud=document.querySelector('#hud'),c=hud.getContext('2d')
export const buttons=[]
const ink='#0b111a',gold='#e3b565',ivory='#fff0c9',dim='#896338'
let w,h,small,touch
const capes=['#ff8264','#73e7fc','#efa0ff','#ffd477']
export function fitHud(isTouch){
 touch=isTouch
 let scale=Math.max(.56,Math.min(innerWidth/1170,innerHeight/700))
 if(innerWidth<620&&innerHeight>=innerWidth)scale=.78
 if(touch&&innerWidth>innerHeight)scale=Math.max(scale,Math.min(.78,innerHeight/545,innerWidth/920))
 small=innerWidth/scale<960
 w=innerWidth/scale;h=innerHeight/scale
 const d=Math.min(2,devicePixelRatio)
 hud.width=innerWidth*d;hud.height=innerHeight*d;c.scale(d*scale,d*scale);c.imageSmoothingEnabled=false
}
export function at(x,y){
 x*=w/innerWidth;y*=h/innerHeight
 return buttons.find(b=>Math.abs(b.x-x)<b.r&&Math.abs(b.y-y)<b.r)
}
function button(k,x,y,r){buttons.push({k,x,y,r})}
function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
function line(x,y,u,v,color,r=1){
 c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=color;c.lineWidth=r;c.stroke()
}
function circle(x,y,r,color,z=0){
 c.beginPath();c.arc(x,y,r,0,TAU)
 if(z){c.strokeStyle=color;c.lineWidth=z;c.stroke()}
 else{c.fillStyle=color;c.fill()}
}
function words(msg,x,y,size=22,color=ivory,align='center',title=false){
 c.textBaseline='middle';c.textAlign=align;c.font=size+'px '+(title?'Title':'Pixel')
 c.lineJoin='round';c.strokeStyle='#060a12d9';c.lineWidth=title?3:4;c.strokeText(msg,x,y+1);c.fillStyle=color;c.fillText(msg,x,y)
}
function diamond(x,y,r,color,stroke=0){
 c.save();c.translate(x,y);c.rotate(.785)
 if(stroke){c.strokeStyle=color;c.lineWidth=stroke;c.strokeRect(-r*.7,-r*.7,r*1.4,r*1.4)}
 else rect(-r*.7,-r*.7,1.4*r,1.4*r,color)
 c.restore()
}
function frame(x,y,d,on){
 let l=d/2
 let grad=c.createLinearGradient(x,y-l,x,y+l)
 grad.addColorStop(0,'#364352');grad.addColorStop(.52,'#16212c');grad.addColorStop(1,'#0a1119')
 for(let [k,color] of [[0,ink],[2,'#815432'],[3,on?'#ffea94':'#d5a85e'],[4,'#4d352b'],[6,ink],[8,grad]]){
 let z=l-k
 c.fillStyle=color;c.beginPath();c.moveTo(x-z+6,y-z)
 for(let [a,b] of [[z-6,-z],[z,-z+6],[z,z-6],[z-6,z],[-z+6,z],[-z,z-6],[-z,-z+6],[-z+6,-z]])c.lineTo(x+a,y+b)
 c.fill()
 }
 for(let i of [-1,1])for(let j of [-1,1])diamond(x+(l-5)*i,y+(l-5)*j,1.7,ivory)
}
function bar(x,y,d,h,p,colors){
 for(let [z,color] of [[0,ink],[2,dim],[3,gold],[4,ink],[6,'#1f1820']])rect(x+z,y+z,d-z*2,h-z*2,color)
 let width=(d-12)*clamp(p,0,1)
 let grad=c.createLinearGradient(x,y+6,x,y+h-6)
 grad.addColorStop(0,colors[0]);grad.addColorStop(.5,colors[1]);grad.addColorStop(1,colors[2])
 rect(x+6,y+6,width,h-12,grad);rect(x+6,y+6,width,2,'#ffffff77')
}
function status(s,a,t){
 c.save();c.translate(small?5:18,small?9:20)
 if(small)c.scale(.79,.79)
 let m=maxHp(s)
 bar(54,7,209,32,a.hp/m,['#ff5740','#d72c35','#8b182c'])
 bar(56,39,183,23,a.mp/100,['#68f8ed','#219fbb','#155c85'])
 rect(77,66,142,5,ink);rect(78,67,s.xp/need(s)*140,3,'#ffbd4e')
 words(Math.ceil(a.hp)+' / '+m,172,23,21)
 for(let [r,color] of [[43,ink],[41,gold],[39,'#82502c'],[36,'#ffe092'],[35,ink]])circle(44,36,r,color)
 c.save();circle(44,36,32,ink);c.clip();if(a.slot)c.filter='hue-rotate('+[0,182,285,38][a.slot]+'deg)';sprite(c,'face',44,68,1.13);c.restore()
 for(let i of [-1,1])diamond(44+i*40,36,4,ivory)
 diamond(44,77,17,ink);diamond(44,77,15,gold,2);words(s.level,44,77,21)
 if(s.food>0)words('Feast   '+Math.ceil(s.food)+'s',91,83,19,'#94faba','left')
 c.restore()
}
function mini(g,p,goal,t){
 let r=small?57:76,x=w-r-(small?13:26),y=r+(small?17:28)
 button('map',x,y,r)
 for(let [d,k] of [[9,ink],[7,'#b98a4a'],[5,'#4c342b'],[3,'#edc379'],[1,ink]])circle(x,y,r+d,k)
 c.save();circle(x,y,r-2,'#233734');c.clip()
 const u=r/552
 c.translate(x-p.x*u,y-p.y*u)
 if(g.s.depth)chart(c,g.s.depth,g.s,u);else{
 for(let a of nearby(p.x,p.y,620))if(a.r>0)circle(a.x*u,a.y*u,a.r*u+2.2,a.s.startsWith('oak')?'#6b5432':'#132829')
 for(let a of roads)line(a.x*u,a.y*u,(a.x+a.u)*u,(a.y+a.v)*u,'#93784a',6)
 for(let v=Math.floor((p.y-610)/32)*32;v<p.y+610;v+=32)line(river(v)*u,v*u,river(v+33)*u,(v+33)*u,'#318792',13)
 for(let a of bridges)line((a.x-69)*u,(a.y-50)*u,(a.x+69)*u,(a.y+50)*u,'#d39e57',6)
 for(let a of sites)if(available(g.s,a)&&dist(a,p)<610){
 if(a.type=='camp')sprite(c,'flame0',a.x*u,a.y*u,.49)
 else if(a.type=='chest'||a.type=='fish')diamond(a.x*u,a.y*u,3.6,a.type=='fish'?'#78e5ff':gold)
 }
 }
 for(let a of g.foes)circle(a.x*u,a.y*u,3,'#fd5347')
 for(let a of g.players)if(a!=p)circle(a.x*u,a.y*u,4,capes[a.slot])
 c.restore()
 for(let i=0;i<8;i++){
 let a=i*TAU/8;diamond(x+Math.sin(a)*(r+5),y+Math.cos(a)*(r+5),i%2?2.5:4,ivory)
 }
 words('N',x,y-r-6,18,ivory,'center',true)
 if(goal){
 let d=Math.max(1,dist(goal,p)),m=Math.min(u,(r-6)/d)
 let a=x+(goal.x-p.x)*m,b=y+(goal.y-p.y)*m
 diamond(a,b,10,ink);diamond(a,b,8,'#ffd052',2);diamond(a,b,4,'#ffdc68')
 }
 c.save();c.translate(x,y);c.rotate(Math.atan2(p.aim.y,p.aim.x))
 c.beginPath();c.moveTo(10,0);c.lineTo(-7,7);c.lineTo(-4,0);c.lineTo(-7,-7);c.closePath()
 c.lineWidth=3;c.strokeStyle=ink;c.stroke();c.fillStyle=ivory;c.fill();c.restore()
}
function slot(k,x,y,d,j,key,cd,label){
 button(k,x,y,d*.5)
 frame(x,y,d,false);sprite(c,'icon'+j,x,y,(d-19)/36)
 if(cd>0){rect(x-d/2+6,y-d/2+6,d-12,d-12,'#030815bf');words(cd>=1?Math.ceil(cd):cd.toFixed(1),x,y,24)}
 if(label!=null)words(label,x+d*.29,y+d*.2,22)
 if(key){
 let u=key.length>2?42:24
 rect(x-u/2-1,y+d*.5-10,u+2,21,dim);rect(x-u/2,y+d*.5-9,u,19,ink)
 words(key,x,y+d*.5,18)
 }
}
// Pair sound and color with a numbered symbol, including when a player is out of view.
function refrain(g,p,small){
 const e=g.event,swatches=['#ffc34a','#64eff4','#ff9bff']
 function symbol(x,y,n,on,r=13){
 diamond(x,y,r+3,ink)
 diamond(x,y,r,on?swatches[n]:'#514b48',2)
 if(n!=null)words(n+1,x,y,20,on?swatches[n]:ivory)
 }
 let y=small?(h<580?62:180):99
 let done=e.preview>0?e.raw.length-Math.floor(e.preview/.86):e.raw.length
 let show=e.preview>0||g.s.mode==0
 if(show){
 let gap=small?29:35
 for(let j=0;j<e.raw.length;j++){
 let n=j<done?e.raw[j]:null
 symbol(w/2+(j-(e.raw.length-1)*.5)*gap,y,n,n!=null,j==done-1&&e.preview>0?15:11)
 }
 }
 for(let a of sites)if(a.type=='rune'&&a.parent==e.site.id){
 let x=(a.x-X)*w/W,v=(a.y*Z-Y-38)*h/H
 if(x<0||x>w||v<0||v>h)continue
 symbol(x,v,a.order,true,e.active==a.order?20:13)
 }
}
export function ui(g,p,t,o){
 c.clearRect(0,0,w,h);buttons.length=0
 const {s}=g,goal=target(s),cx=w*.5,keys=o.pad?['X','RT','B','Y','LB']:['J','K','Space','Q','F']
 let bg=c.createLinearGradient(0,0,0,119)
 bg.addColorStop(0,'#04091494');bg.addColorStop(1,'#0a110e00');rect(0,0,w,119,bg)
 let boss=g.foes.find(a=>a.boss)
 if(boss){
 let y=small&&h>=580?199:53
 words(bosses[boss.boss-1],cx,y-19,small?16:21,ivory,'center',true)
 bar(cx-141,y,282,22,boss.hp/boss.max,['#ff7540','#ce2f36','#761536'])
 }else if(!small){
 let title=depths[s.depth]||names[g.event?.region||terrain(p.x,p.y)]
 c.letterSpacing='2px';words(title,cx,39,24,ivory,'center',true);c.letterSpacing='0px'
 for(let i of [-1,1]){
 line(cx+i*10,62,cx+i*100,62,'#d2a660',1.5)
 diamond(cx+i*105,62,2,gold)
 diamond(cx+i*16,62,3,gold)
 }
 diamond(cx,62,5,gold,2)
 }
 if(g.event?.stage==1)refrain(g,p,small)
 const bridgeTarget=!s.depth&&!g.event&&crossing(p,goal)
 mini(g,p,bridgeTarget||hint(s.depth,p,goal),t)
 status(s,p,t)
 let qx=small?15:32,qy=small?101:139
 let quest=goal?tasks[goal.region-1][goal.stage??3]:'Hunt echoes in the ruins'
 if(s.depth)quest=lockNames[goal.order]||'Find the ascent'
 else if(goal?.type=='bell'&&!full(s,goal.region))quest='Descend beneath the bell'
 if(g.event)quest=g.event.text||quest
 const shade=c.createLinearGradient(0,qy,285,qy);shade.addColorStop(0,'#07111aca');shade.addColorStop(1,'#07111a00')
 rect(0,qy-19,285,65,shade)
 diamond(qx,qy,8,gold,2);diamond(qx,qy,3,gold)
 words(s.ending?'After the Bell':'The Hollow Bell',qx+18,qy+1,small?17:19,'#ffd383','left',true)
 words(quest,qx+18,qy+28,small?20:23,ivory,'left')
 if(bridgeTarget)words('Cross the bridge',qx+18,qy+50,18,'#8fe3f1','left')
 else if(goal&&!g.event&&dist(goal,p)>160)words(Math.ceil(dist(p,goal)/10)+' m',qx+18,qy+50,18,'#ebcb90','left')
 button('journal',qx+112,qy+10,36)
 let py=qy+(small&&boss?145:small&&h>=580&&g.event?.stage==1?117:84)
 for(let a of g.players)if(a!==p){
 let co=!a.remote&&!p.remote
 words('P'+(a.slot+1),qx,py,21,capes[a.slot],'left')
 bar(qx+26,py-10,119,20,a.hp/maxHp(s),['#ff7043','#df2847','#9e1827'])
 rect(qx+31,py+11,109,4,ink);rect(qx+31,py+11,109*a.mp/100,3,'#4ddcd8')
 if(co){
 sprite(c,'icon3',qx+166,py,.65)
 if(a.pulse>0)words(Math.ceil(a.pulse),qx+166,py,20)
 if(near(g,a)&&!near(g,p))words((o.pad?'A':'/')+'   '+labels[near(g,a).type],qx+32,py+30,20,ivory,'left')
 }
 py+=co?57:34
 }
 if(g.players.length>1)for(let a of g.players){
 let x=(a.x-X)*w/W,y=(a.y*Z-Y-52)*h/H
 if(a.down)words('Revive  '+Math.ceil(a.down),x,y,22,'#ff9179')
 else if(g.foes.some(b=>dist(a,b)<90)){diamond(x,y,7,ink);diamond(x,y,4,capes[a.slot])}
 else words('P'+(a.slot+1),x,y,18,capes[a.slot])
 }
 for(let a of g.fx)if(a.k=='text'){
 c.globalAlpha=clamp(a.d*4,0,1)
 words(a.msg,(a.x-X)*w/W,(a.y*Z-Y-a.z)*h/H,24,a.c);c.globalAlpha=1
 }
 let actions=['atk','bow','roll','pulse','heal']
 let cds=[0,p.mp<(s.relics[1]?9:13)?.1:0,p.roll,p.pulse,p.heal]
 if(!touch){
 let size=small?51:64,stride=size+6,y=h-(small?48:62)
 let width=stride*5+17
 rect(cx-width/2,y-size/2-6,width,size+12,'#090f19bc')
 for(let i of [-1,1]){
 let a=cx+i*width/2
 line(a,y-2,a+i*45,y-2,ink,4);line(a,y-2,a+i*45,y-2,gold)
 diamond(a+i*17,y-2,8,ink);diamond(a+i*17,y-2,6,gold,2);diamond(a+i*45,y-2,2,ivory)
 }
 actions.forEach((k,i)=>slot(k,cx+(i-2)*stride,y,size,i,keys[i],cds[i],i==4?s.potions:null))
 }else{
 let x=w-82,y=h-80
 ;[[0,0,91],[-8,-111,71],[-103,-6,74],[-93,-92,66],[-173,-53,57]].forEach(([a,b,d],i)=>slot(actions[i],x+a,y+b,d,i,null,cds[i],i==4?s.potions:null))
 let mx=o.stick?o.stick.x*w/innerWidth:107,my=o.stick?o.stick.y*h/innerHeight:h-105
 circle(mx,my,67,'#08152155');circle(mx,my,67,'#ffe3ada0',3);circle(mx+(o.stick?.u||0)*50,my+(o.stick?.v||0)*50,31,'#f6d9949c')
 }
 let navY=touch?(small?170:223):h-55
 for(let i=0;i<3;i++){
 let x=w-46-(2-i)*58,y=navY
 if(touch&&small&&h>=580){x=w-36;y=navY+i*56}
 slot(['journal','party','pause'][i],x,y,48,i+5,null)
 if(!touch)words((o.pad?['View','Co-op','Start']:['Tab','P','Esc'])[i],x,y+36,17)
 if(!i&&points(s)>0)circle(x+18,y-19,6,'#ff6434')
 }
 let a=near(g,p)
 if(a&&(!g.event||a.type=='revive'||a.type=='dial'||a.type=='coal'||a.type=='furnace'||a.type=='trial'&&a.stage==1&&!g.event.preview||a.type=='rune'&&!g.event.preview)){
 let name=a.type=='vault'?omens[a.id%4][0]:a.type=='folk'?residents[a.region-1][0]:a.type=='bell'&&s.stage[a.region-1]==3&&!full(s,a.region)?'Descend':a.type=='trial'&&a.stage==1&&g.event?'Replay notes':labels[a.type]
 let x=touch?w-255:cx,y=touch?h-218:h-143
 if(touch){frame(x,y,69,true);words('Use',x,y,24);button('act',x,y,42)}
 let msg=touch?name:(o.pad?'A':'E')+'   '+name
 if(touch){x=cx;y=h*.62}
 rect(x-91,y-16,182,33,'#081019db');words(msg,x,y+1,23)
 button('act',x,y,55)
 }
 if(o.note){
 let size=small?21:23,limit=Math.min(w-62,touch&&w>840?w-580:760,760)
 c.font=size+'px Pixel'
 let lines=['']
 for(let k of o.note.split(' ')){
 let v=lines.at(-1)+' '+k
 if(c.measureText(v).width>limit)lines.push(k)
 else lines[lines.length-1]=v.trimStart()
 }
 let width=Math.max(...lines.map(l=>c.measureText(l).width))+38
 let y=small?h*.73:h-174
 if(touch)y=small&&h>=580?Math.min(h*.73,h-278):h-91
 let top=y-(lines.length-1)*size
 rect(cx-width*.5,top-16,width,32+(lines.length-1)*size,'#09131ce6')
 lines.forEach((l,i)=>words(l,cx,top+i*size,size,'#ffe39a'))
 }
 if(!touch&&!small&&s.time<35&&!o.note&&!s.kills&&g.players.length==1){
 let line1=o.pad?'Left stick   Move':'W A S D   Move'
 let line2=o.pad?'Hold X   Combo':'Hold J   Combo'
 words(line1,32,h-71,21,ivory,'left')
 words(line2,32,h-44,21,'#ecc78b','left')
 }
 
}
