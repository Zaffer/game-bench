import {underways} from './world.js'
import {tones} from './depths.js'
import {state} from './locks.js'
import {sprites} from './atlas.js'
import {drawGround} from './ground.js'
import {Z,TAU,nearby,river,bank,bridges,bridge,terrain,dist,random,clamp,names} from './world.js'
import {available,maxHp,near} from './game.js'
const canvas=document.querySelector('#scene')
export const ctx=canvas.getContext('2d',{alpha:false}),atlas=new Image()
atlas.src='./atlas.png'
export let W,H,X=0,Y=0,zoom=1
export function resize(mult=1){
 zoom=Math.max(.9,Math.min(innerHeight/322,innerWidth/542)*mult)
 if(innerHeight>innerWidth)zoom=innerWidth/327*mult
 W=canvas.width=Math.round(innerWidth/zoom);H=canvas.height=Math.round(innerHeight/zoom)
 ctx.imageSmoothingEnabled=false
}
export function sprite(c,s,x,y,scale=1,flip=1,angle=0){
 const [u,v,w,h,ax,ay]=sprites[s]
 x=Math.round(x);y=Math.round(y)
 if(flip===1&&!angle&&scale===1){c.drawImage(atlas,u,v,w,h,x-ax,y-ay,w,h);return}
 c.save();c.translate(x,y);c.rotate(angle);c.scale(scale*flip,scale);c.drawImage(atlas,u,v,w,h,-ax,-ay,w,h);c.restore()
}
const rand=random(143)
const motes=Array.from({length:135},()=>[rand(),rand(),rand(),rand()])
function ellipse(x,y,w,h,c,stroke=false){
 ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,TAU)
 if(stroke){ctx.strokeStyle=c;ctx.stroke()}else{ctx.fillStyle=c;ctx.fill()}
}
const lights=new Map()
function glow(x,y,r,c='255,127,26',power=.65){
 if(!lights.has(c)){
 let can=document.createElement('canvas');can.width=can.height=128
 let g=can.getContext('2d'),grad=g.createRadialGradient(64,64,0,64,64,64)
 for(let [v,a] of [[0,.99],[.22,.56],[.52,.22],[1,0]])grad.addColorStop(v,'rgba('+c+','+a+')')
 g.fillStyle=grad;g.fillRect(0,0,128,128);lights.set(c,can)
 }
 ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=power;ctx.drawImage(lights.get(c),x-r,y-r,2*r,2*r);ctx.restore()
}
function line(x,y,u,v,c,w=1){
 ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();ctx.lineWidth=1
}
function hero(p,x,y,t,single){
 let step=p.run?Math.floor(p.run)%8:Math.floor(t*3)%2
 let face=p.face,up=p.aim.y<-.4?1:0
 let a=Math.atan2(p.aim.y*Z,p.aim.x)
 let k=1-p.swing/.19
 if(single)ellipse(x,y,18,8,'#ffe496a0',true)
 else ellipse(x,y,18,8,['#ff6b4e','#4cfafa','#ea88ff','#ffc545'][p.slot],true)
 if(p.localPulse){
 const r=24+295*p.localPulse
 ellipse(x,y,r,r*Z,'#97edff8a',true)
 glow(x,y-10,57,'80,239,255',.52)
 }
 if(p.shield>0){
 ellipse(x,y-19,26,29,'#76f6ff94',true);ellipse(x,y-19,26,29,'#76f6ff22')
 }
 if(p.down){sprite(ctx,'hero'+p.slot+'00',x,y-7,.8,1,Math.PI/2);return}
 if(p.inv>0&&Math.sin(t*32)<0)ctx.globalAlpha=.65
 let angle=p.dash?(1-p.dash/.155)*TAU*face:0
 if(p.dash)y-=6
 let rot=face==1?-.43:Math.PI+.43
 if(p.swing&&!p.weapon){
 let span=p.combo==2?TAU:2.9
 let v=(p.combo==1?-1:1)*face
 rot=a+(k-.5)*span*v
 ctx.save();ctx.translate(x,y-15);ctx.scale(1,Z)
 for(let j=0;j<6;j++){
 ctx.beginPath();ctx.arc(0,0,p.combo==2?57:47,rot-v*(j+1)*.26,rot-v*j*.26,v<0)
 ctx.lineWidth=9-j;ctx.strokeStyle=['#fff8ca','#fff1a6','#ffc451ce','#ffac347f','#ff97234d','#ffaa3333'][j];ctx.stroke()
 }
 ctx.restore()
 }
 const blade=()=>{
 if(p.swing&&p.weapon)sprite(ctx,'icon1',x+Math.cos(a)*16,y-18+Math.sin(a)*10,.8,1,a+Math.PI*.8)
 else if(!p.dash)sprite(ctx,'blade',x+Math.cos(rot)*10,y-12+Math.sin(rot)*8,p.swing?.99:.84,1,rot+.78)
 }
 if(up&&p.swing)blade()
 sprite(ctx,'hero'+p.slot+up+step,x,y,1.1,face,angle)
 if(!(up&&p.swing))blade()
 ctx.globalAlpha=1
}
export function render(g,p,t,opts){
 const team=p.remote?[p]:g.players.filter(b=>!b.remote)
 const cam=team.reduce((m,a)=>({x:m.x+a.x/team.length,y:m.y+a.y/team.length}),{x:0,y:0})
 if(g.event?.stage==1&&g.event.preview>0&&dist(cam,g.event.site)<190){
 let mix=clamp(g.event.preview*3,0,1)
 cam.x+=(g.event.site.x-cam.x)*mix
 cam.y+=(g.event.site.y-cam.y)*mix
 }
 let shake=opts.shake?g.shake:0
 X=Math.round(cam.x-W*.5+shake*(Math.random()-.5));Y=Math.round(cam.y*Z-H*.53+shake*(Math.random()-.5))
 drawGround(ctx,X,Y,W,H)
 for(let i=0;i<150;i++){
 let [u,v,f]=motes[i%135],y=(v*H+t*6)%H
 let x=river((Y+y-7)/Z)-X+(u-.5)*89
 if(x<-10||x>W||bridge(x+X,(y+Y)/Z))continue
 ctx.fillStyle='rgba(148,255,234,'+(.23+.23*Math.sin(t*3+v*92))+')';ctx.fillRect(Math.round(x),Math.round(y),Math.round(f*9)+1,1)
 }
 let objects=nearby(X+W/2,(Y+H/2)/Z,W/2+104,H/(2*Z)+280).filter(a=>a.x>X-110&&a.x<X+W+110&&a.y*Z>Y-38&&a.y*Z<Y+H+180)
 let light=[]
 const sub=g.s.depth
 if(sub){
 const C=tones[sub]
 for(let a of underways[sub].traps){
 let k=(g.s.time+a.off)%3.3,x=a.x-X,y=a.y*Z-Y
 if(x<-90||x>W+90||y<-80||y>H+80)continue
 let z=k<1.86?'#0c131d':k<2.83?'#ef5428':'#ffefa2'
 line(x-45,y+45*Z*a.angle,x+45,y-45*Z*a.angle,'#170d20',12)
 line(x-45,y+45*Z*a.angle,x+45,y-45*Z*a.angle,z,k>=2.83?9:3)
 if(k>=2.83)glow(x,y,73,'255,82,36')
 }
 }
 
 if(g.event){
 const e=g.event,a=e.site
 if(e.sign){
 const {x:u,y:v,r,begin,span}=e.sign
 const x=u-X,y=v*Z-Y,q=clamp((e.elapsed-begin)/span,0,1)
 const hue=['#ff5829','#4be7ff','#e57dff','#ffcc5e'][e.region-1]
 ellipse(x,y,r,r*Z,hue+'55')
 ellipse(x,y,r,r*Z,hue,true)
 ellipse(x,y,q*r,q*r*Z,'#fff6d2',true)
 for(let j=0;j<12;j++){
 const theta=j*TAU/12+q*3
 ellipse(x+r*Math.cos(theta),y+r*Z*Math.sin(theta),2,1.5,hue)
 }
 sprite(ctx,'crest'+(e.region-1),x,y,.87)
 }
 ellipse(a.x-X,a.y*Z-Y,433,433*Z,'#ffd787aa',true)
 for(let l of e.lights){
 let x=l.x-X,y=l.y*Z-Y-15+Math.sin(t*6+l.x)*3
 let c=l.bad?'255,38,25':e.region==1?'255,169,32':'37,218,255'
 glow(x,y,28,c);ellipse(x,y,7,9,'rgb('+c+')');ellipse(x-1,y-1,4,6,'#fffdd7')
 }
 }
 objects.push(...g.players,...g.foes,g.fox)
 objects.sort((a,b)=>a.y-b.y)
 for(let a of objects){
 let x=a.x-X,y=a.y*Z-Y
 if((a.type=='plant'||a.type=='folk')&&!available(g.s,a)||a.type=='fish'||a.s=='')continue
 let r=a.boss?42:a.r||13
 if(a.s?.startsWith('fir')||a.s?.startsWith('oak'))r=36
 if(a.s?.startsWith('bush'))r=20
 ellipse(x+r*.24,y+1,r*1.3,r*.46,'#05162358')
 ellipse(x,y,r,r*.37,'#060f2280')
 if(a.type=='dial'||a.type=='coal'||a.type=='rune')sprite(ctx,'crest'+(a.region-1),x,y,.74)
 if(a.phase=='wind'){
 let k=1-a.wait/a.wind
 if(a.kind=='charge'||a.kind=='shoot'){
 let u=a.v.x*(a.range||160),v=a.v.y*Z*(a.range||160)
 line(x,y,x+u,y+v,'#ff321f66',14);line(x,y,x+u*k,y+v*k,'#ffbb62',2)
 }else for(let q of a.kind=='mark'?a.marks:[a]){
 let r=a.kind=='mark'?47:a.boss?101:a.type==3||a.captain?74:46
 let u=q.x-X,v=q.y*Z-Y
 ellipse(u,v,r,r*Z,'#f124333b');ellipse(u,v,r,r*Z,'#ff6946',true);ellipse(u,v,k*r,k*r*Z,'#ffdf86',true)
 }
 }
 }
 for(let a of g.fx)if(a.k=='after'){
 ctx.globalAlpha=a.d*2;sprite(ctx,'hero'+a.slot+'00',a.x-X,a.y*Z-Y,1,a.face);ctx.globalAlpha=1
 }
 for(let a of objects){
 let x=Math.round(a.x-X),y=Math.round(a.y*Z-Y),s=a.s
 if(a.slot!=null){hero(a,x,y,t,g.players.length==1);continue}
 if(a==g.fox){
 if(a.lock||a.run)sprite(ctx,'leap'+Math.floor(t*17)%8,x,y-Math.round(2+Math.cos(t*15)*2),.8,a.face||-1)
 else sprite(ctx,'fox'+(a.run||0),x,y,.86,a.face||-1)
 if(a.joy>0)sprite(ctx,'heart',x,y-36+(a.joy-1)*13,.53)
 continue
 }
 if(a.phase){
 let sc=a.boss?.94:a.captain?1.5:a.elite?1.19:1
 if(a.hit>0)ctx.filter=a.boss?'brightness(147%)':'brightness(224%)'
 if(!a.boss&&g.players.some(p=>p.y<=a.y&&p.y>a.y-(a.seal?144:68)*sc&&Math.abs(p.x-a.x)<22*sc))ctx.globalAlpha=.42
 if(a.boss){
 if(g.players.some(p=>p.y<a.y&&p.y>a.y-202&&Math.abs(p.x-a.x)<52))ctx.globalAlpha=.36
 if(a.ward)ctx.globalAlpha=.34
 sprite(ctx,'boss'+a.boss+Math.floor(t*5)%4,x,y,sc,a.face)
 ctx.globalAlpha=1
 if(a.ward){ellipse(x,y-53,70,72,'#72faff',true);glow(x,y-57,90,'37,167,255',.35)}
 }else if(a.seal){
 sprite(ctx,'pillar1',x,y)
 glow(x,y-58,45,'24,192,255')
 ellipse(x,y-58,8,12,'#56eeff');ellipse(x,y-58,4,8,'#ecfffe')
 }else sprite(ctx,'foe'+a.type+Math.floor(t*6)%4,x,y,sc,a.face)
 ctx.globalAlpha=1
 if(a.hit>0)ctx.filter='none'
 if(a.hp<a.max&&!a.boss){
 ctx.fillStyle='#141023';ctx.fillRect(x-15,y-49,30,4);ctx.fillStyle='#ff5142';ctx.fillRect(x-14,y-48,Math.ceil(28*a.hp/a.max),2)
 }
 if(a.phase=='wind')glow(x,y-22,36,'255,66,16',.44)
 continue
 }
 if((a.type=='plant'||a.type=='folk')&&!available(g.s,a))continue
 if((a.type=='chest'||a.type=='relic')&&!available(g.s,a))s='chest1'
 if(a.type=='folk'){
 let j=a.region-1
 sprite(ctx,'folk'+j+Math.floor(t*2+j)%2,x,y,1,j==1?-1:1)
 if(!g.s.discover[j]){
 let v=y-65+Math.sin(t*3)*2
 ellipse(x,v,3,5,'#ffd55b');glow(x,v,15,'255,187,45',.6)
 }
 continue
 }
 if(a.type=='bell'&&g.s.stage[a.region-1]>=4)s='bell4'
 if(a.type=='fish'){
 ellipse(x,y,13+Math.sin(t*3)*2,5,'#9afff0',true);sprite(ctx,'icon10',x,y-9+Math.sin(t*3)*2,.54);continue
 }
 if(!s)continue
 if(a.type=='gate'||a.type=='vault'||s.startsWith('gate')){
 light.push([x-36,y-80,29,'255,137,52',.51],[x+32,y-80,29,'255,137,52',.51])
 }
 let size=sprites[s]
 if(g.players.some(b=>a.y>b.y&&Math.abs(a.x-b.x)<size[2]*.43&&(a.y-b.y)*Z<size[5]+3)&&size[3]>60)ctx.globalAlpha=g.foes.length?.22:.36
 sprite(ctx,s,x,y)
 if(a.type=='rune'&&g.event?.active==a.order&&g.event.site.id==a.parent){
 glow(x,y-41,62,['255,195,42','36,236,255','255,116,253'][a.order])
 ellipse(x,y-41,7,10,'#fff8b3')
 }
 ctx.globalAlpha=1
 if(sub){
 if(s.startsWith('candles'))light.push([x,y-17,40,'255,154,46',.62])
 if(s.startsWith('banner'))light.push([x,y-106,56,'255,171,45',.48])
 let e=g.event,k=a.order,f=g.s.locks[sub]
 if(a.type=='dial'||a.type=='coal'){
 let on=a.type=='dial'?(f&2||e?.site.type=='cipher'&&e.mask&(1<<k)):(f&1||e?.site.type=='furnace'&&e.progress&(1<<k))
 let u=y-28
 if(on){
 sprite(ctx,'flame'+Math.floor(t*11)%6,x,u)
 light.push([x,u-17,54,'255,146,37',.85])
 }else{ellipse(x,u-4,7,3,'#100f21');ellipse(x,u-4,7,3,'#6acafa',true)}
 }
 if(['watch','cipher','furnace'].includes(a.type)&&state(g.s,a))light.push([x,y-20,70,'81,255,185',.72])
 if(['up','ascent'].includes(a.type))light.push([x,y-42,98,'63,192,255',.5])
 }
 if(a.type=='camp'||a.type=='furnace'||a.type=='watch'){
 sprite(ctx,'flame'+Math.floor(t*11)%6,x,y-2)
 light.push([x,y-14,83+Math.sin(t*8)*4,'255,97,12',.72])
 for(let j=0;j<9;j++){
 let k=(t*22+j*11)%48;ctx.fillStyle=j%2?'#ffe758':'#ff9518';ctx.fillRect(Math.round(x+Math.sin(k*.2+j*42)*8),Math.floor(y-k-13),1,2)
 }
 }else if(s=='lamp')light.push([x+23,y-38,40,'255,115,23',.84])
 else if(s.startsWith('house'))for(let [u,v] of [[-3,-1],[20,-10],[60,-30],[-60,-30],[40,-75]])light.push([x+u,y+v,37,'255,123,26',.5])
 else if(s=='chest0'||a.type=='plant'||a.type=='rune'){
 let k=Math.sin(t*3+a.x),v=y-(a.type=='rune'?42:size[5])-k*3
 ctx.fillStyle='#fffcb2';ctx.fillRect(x-2,v,5,1);ctx.fillRect(x,v-2,1,5)
 glow(x,v,13,'255,206,76',.61)
 }
 }
 let zone=terrain(p.x,p.y)
 ctx.fillStyle=['#07263528','#40112726','#101c3d34','#33154630','#0e193a59'][zone];ctx.fillRect(0,0,W,H)
 for(let l of light)glow(...l)
 glow(p.x-X,p.y*Z-Y-13,85,'255,177,82',.14)
 if(sub){
 glow(p.x-X,p.y*Z-Y-12,153,'255,170,95',.16)
 const e=g.event
 if(e?.rays){
 for(let [a,b] of e.rays){
 line(a.x-X,a.y*Z-Y,b.x-X,b.y*Z-Y,'#ff662378',12)
 line(a.x-X,a.y*Z-Y,b.x-X,b.y*Z-Y,'#ffcc50',3)
 }
 for(let b of g.players)if(e.carriers[b.slot]){sprite(ctx,'flame'+Math.floor(t*11)%6,b.x-X,b.y*Z-Y-43,.62);glow(b.x-X,b.y*Z-Y-52,31)}
 }
 if(e?.safe){
 let x=e.safe.x-X,y=e.safe.y*Z-Y
 ellipse(x,y,68,68*Z,'#32c7fc5f');ellipse(x,y,68,68*Z,'#8effff',true)
 glow(x,y,60,'55,195,255',.42)
 }
 }
 for(let a of g.shots){
 let x=a.x-X,y=a.y*Z-Y-14
 let c=a.thorn?'#ffaaff':a.ember?'#ffb035':a.own?'#9affff':'#ff5737'
 if(a.fire)sprite(ctx,'flame0',x,y+15,.5)
 else if(a.wave)ellipse(x,y,18,12,c,true)
 else line(x,y,x-a.vx*.063,y-a.vy*Z*.063,c,3)
 glow(x,y,17,a.own?'54,201,255':'255,61,28')
 ellipse(x,y,a.own?2:4,a.own?2:4,'#fff5cc')
 }
 for(let a of g.fx){
 let x=a.x-X,y=a.y*Z-Y
 if(a.k=='briar'){
 sprite(ctx,'plant2',x,y,1.3);glow(x,y-25,36,'230,75,255')
 }else if(a.k=='echo'){
 ellipse(x,y,132,132*Z,'#ffc54b8a',true)
 ellipse(x,y,132*a.d,132*Z*a.d,'#fff3ad',true)
 }else if(a.k=='ring'){
 let r=a.r*(1-(a.d/a.life)**2);ctx.globalAlpha=clamp(a.d*5,0,1);ctx.lineWidth=3;ellipse(x,y,r,r*Z,a.c,true);ctx.lineWidth=1;ctx.globalAlpha=1
 }else if(a.k=='spark'){ctx.fillStyle=a.c;ctx.fillRect(Math.floor(x),Math.floor(y-a.z),2,2)}
 }
 for(let [u,v,f,l] of motes){
 let x=Math.floor((u*W*4+t*(3+6*f)-X*.8+Math.cos(t+v*15)*5+W*100)%W)
 let y=Math.floor((v*H*4+t*(l>.79?11:2)-Y*.8+H*100)%H)
 if(l>.79){
 ctx.fillStyle=sub?tones[sub][7]:['#ffad3b','#ff9528','#87e5f8','#ef8cde','#b3d9ff'][zone];ctx.fillRect(x,y,3,1);ctx.fillStyle=sub?tones[sub][5]:['#c45222','#d84419','#4dafc2','#af6293','#87b4ef'][zone];ctx.fillRect(x+1,y+1,2,1)
 }else{
 ctx.globalAlpha=.55+.42*Math.sin(t*2+u*26)
 ctx.fillStyle=f>.5?'#ffe96d':'#cbffaf';ctx.fillRect(x,y,1,1);ctx.globalAlpha=1
 }
 }
 let gr=ctx.createRadialGradient(W/2,H/2,H*.22,W/2,H/2,Math.max(W*.57,H*.64))
 gr.addColorStop(0,'#05132200');gr.addColorStop(1,'#020718b8');ctx.fillStyle=gr;ctx.fillRect(0,0,W,H)
}
