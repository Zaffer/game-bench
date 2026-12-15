import {below,grid,room,worldPoint,TILE,PITCH,chambers,floor} from './depths.js'
// Horizontal distances are measured in ground pixels. The renderer foreshortens Y.
export const Z=.61, R=4650, TAU=Math.PI*2
export const clamp=(x,min,max)=>Math.max(min,Math.min(max,x))
export const len=(x,y)=>Math.hypot(x,y)
export const dist=(a,b)=>len(a.x-b.x,a.y-b.y)
export const pt=(x,y)=>({x,y})
export function random(seed){
 return ()=>{seed|=0;seed=seed+0x6D2B79F5|0;let a=Math.imul(seed^seed>>>15,1|seed);a=a+Math.imul(a^a>>>7,61|a)^a;return ((a^a>>>14)>>>0)/4294967296}
}
export const names=['Hearthwood','Cinder Orchard','Glasswater Fen','Violet Reach','The Sunken Choir']
export const bells=['Ash','Tide','Thorn','Hollow']
export const places=[pt(0,0),pt(-3220,-1680),pt(3300,1550),pt(1840,-3450),pt(-1950,3440)]
export const terrain=(x,y)=>x>10000?below(x):y>1600-x*.25&&x<700?4:y<-1780+x*.34&&x>-850?3:x>1270?2:x<-1300?1:0
export function river(y){return 179-y*.82+47*Math.sin(y/108)+110*Math.sin(y/270)-98*Math.sin(y/170)}
export const crossings=[-3530,-2140,-970,68,920,2160,3650]
export const bridges=crossings.map(y=>pt(river(y),y))
export function bank(x,y){return Math.abs(x-river(y))-56-5*Math.sin(y/38)}
export function bridge(x,y){return bridges.find(b=>Math.abs(y-b.y-(x-b.x)*.76)<48&&Math.abs(x-b.x)<106)}
export function water(x,y){return bank(x,y)<0&&!bridge(x,y)}
export const roads=[],props=[],sites=[],packs=[],cells=new Map()
function road(...points){
 for(let i=1;i<points.length;i++){
 const a=points[i-1],b=points[i],u=b.x-a.x,v=b.y-a.y
 roads.push({x:a.x,y:a.y,u,v,k:1/(u*u+v*v)})}
}
const path=(...a)=>road(...a.map(([x,y])=>pt(x,y)))
export function nearRoad(x,y,list=roads){
 let m=1e10
 for(let a of list){
  let dx=x-a.x,dy=y-a.y,t=clamp((a.u*dx+a.v*dy)*a.k,0,1)
  m=Math.min(m,(dx-t*a.u)**2+(dy-t*a.v)**2)
 }
 return Math.sqrt(m)
}
path([-3650,-2400],[-3220,-1680],[-2500,-1040],[-1760,-1370],[-1050,-710],[-500,-460],[0,0],[530,450],[1110,730],[1690,1290],[2430,960],[3300,1550],[3970,2410])
path([-2700,4000],[-1950,3440],[-1370,2640],[-1730,1900],[-930,1190],[-610,570],[0,0],[400,-358],[950,-630],[1060,-1540],[1680,-2200],[1340,-2820],[1840,-3450],[2690,-3910])
path([-3220,-1680],[-2960,-2630],[-1980,-3110],[-790,-2670],[420,-3450],[1840,-3450],[3020,-2350],[2690,-1300],[3750,-690],[3370,340],[3300,1550],[2160,2500],[1250,3040],[90,2490],[-1950,3440],[-3290,2210],[-2780,1340],[-3680,280],[-3220,-1680])
for(let {x,y} of bridges)path([x-210,y-160],[x+210,y+160])
function index(x,y){return (Math.floor(x/192)+100)*256+Math.floor(y/192)}
export function nearby(x,y,w,h=w){
 let out=[]
 for(let i=index(x-w,y-h);i<=index(x+w,y-h);i+=256)
 for(let j=i;j<=i+Math.floor((y+h)/192)-Math.floor((y-h)/192);j++){
  let a=cells.get(j);if(a)out.push(...a)
 }
 return out
}
export function add(s,x,y,r=0,extra={}){
 const a={s,x:Math.round(x),y:Math.round(y),r,...extra}
 let i=index(x,y)
 if(!cells.has(i))cells.set(i,[])
 cells.get(i).push(a);props.push(a)
 if(a.type){a.id=sites.length;sites.push(a)}
 return a
}
function site(type,s,x,y,r=0,data={}){return add(s,x,y,r,{type,...data})}
export const camps=[site('camp','fire',-67,-4,11,{region:0})]
add('house0',-172,-103,65);add('oak1',-65,-146,14);add('fir1',-126,-192,12)
add('crate1',-116,-72,13);add('lamp',-120,-41,5)
site('sign','sign',79,-94,8)
add('oak6',-207,95,16);add('bush2',-220,83);add('rock2',-177,111,16)
add('fir2',-270,128,12);add('fir3',-234,192,13);add('bush0',-142,175)
add('fir4',-89,277,12);add('oak2',-196,289,15);add('fir0',-8,339,12)
add('fir5',-290,-44,15);add('fir2',-275,41,13);add('bush1',-248,42)
add('fir3',22,-196,14);add('fir1',53,-210,12);add('oak5',123,-261,13)
add('bush4',20,-157);add('rock3',61,-168,13);add('fir5',-40,-240,14)
add('pillar1',133,314,12);add('rock1',141,295,18)
site('plant','plant0',-105,54,0,{item:0})
site('plant','plant3',32,-114,0,{item:3})
site('fish','',8,200)
site('chest','chest0',-275,-128,13)
const rand=random(1142),num=n=>Math.floor(rand()*n)
export const chapters=[
 [[-1020,-710],[-1740,-1340],[-2480,-1060]],
 [[1130,710],[1680,1280],[2430,960]],
 [[970,-645],[1040,-1540],[1670,-2180]],
 [[-1090,1120],[-1720,1890],[-1370,2650]]
]
for(let i=1;i<=4;i++){
 let {x,y}=places[i]
 site('bell','bell'+(i-1),x,y,25,{region:i})
 for(let j of [-1,1])for(let k of [-1,1]){
 add('pillar'+num(4),x+180*j,y+120*k,14);add('rock3',x+207*j,y+115*k,14)
 }
 for(const [stage,[u,v]] of chapters[i-1].entries()){
 let a=site('trial',stage==0?'gate'+(i-1):stage==1?'pillar3':'bell'+(i-1),u,v,stage?14:0,{region:i,stage})
 if(!stage)for(const t of [-1,1])add('',u+33*t,v,12)
 if(stage==1)for(let k=0;k<3;k++){
  let q=k*TAU/3
  site('rune','pillar0',u+Math.cos(q)*128,v+Math.sin(q)*128,12,{region:i,order:k,parent:a.id})
 }
 if(stage==2){
  camps.push(site('camp','fire',u+240,v+180,10,{region:i}))
  add('house'+(i%2),u+312,v+100,66)
  add('lamp',u+250,v+110,6)
 }
 }
}
export const shrines=[]
for(let [x,y] of [[-2960,-2630],[-1980,-3110],[-790,-2670],[420,-3450],[3020,-2350],[2690,-1300],[3750,-690],[3370,340],[2160,2500],[1250,3040],[90,2490],[-3290,2210],[-2780,1340],[-3680,280]]){
 if(bank(x,y)<150)x+=320
 shrines.push(site('vault','gate'+num(4),x,y,0))
 for(const t of [-1,1]){add('',x+33*t,y,12);add('pillar'+num(4),x+130*t,y+80,13)}
}
for(let {x,y} of bridges){
 for(let j of [-1,1]){
 add('lamp',x+58*j+23,y+44*j-23,5)
 add('post',x+58*j-23,y+44*j+23,5)
 }
 if(y==68){
 add('oak0',x+183,y+109,13)
 add('bush0',x+140,y+120)
 add('rock6',x+113,y+102,12)
 add('bush2',x+93,y+9)
 add('rock0',x+94,y+4,12)
 add('bush3',x+22,y-83)
 }
 if(y!=68)site('fish','',x-53,y+8)
}
for(let i=0;i<470;i++){
 let x=num(8800)-4400,y=num(8800)-4400
 if(bank(x,y)<45||len(x,y)<380||nearby(x,y,66).some(a=>dist(a,{x,y})<60))continue
 let item=num(4)
 if(i%6==0)site('chest','chest0',x,y,13);else site('plant','plant'+item,x,y,0,{item})
}
for(let i=0;i<700;i++){
 let x=num(8500)-4250,y=num(8500)-4250
 if(nearRoad(x,y)>340||bank(x,y)<92||len(x,y)<535||sites.some(a=>a.type!='plant'&&a.type!='chest'&&dist(a,{x,y})<240)||packs.some(a=>dist(a,{x,y})<390))continue
 packs.push({x,y,region:terrain(x,y)})
}
packs.unshift({x:-455,y:-401,region:0},{x:-417,y:392,region:0},{x:451,y:394,region:0},{x:451,y:-390,region:0})
for(let i=0;i<18400;i++){
 let x=num(R*2)-R,y=num(R*2)-R
 if((Math.abs(x)<330&&Math.abs(y)<318)||bank(x,y)<13||nearRoad(x,y)<56||bridge(x,y))continue
 let near=nearby(x,y,210)
 if(near.some(a=>dist({x,y},a)<(a.region||a.type=='vault'?175:a.type?60:33)))continue
 let zone=terrain(x,y),t=num(100)
 const tree= t<39?'fir'+(num(5)+[0,0,5,10,5][zone]):'oak'+(num(4)+[num(3)*4,num(2)*4,8,12,0][zone])
 const s=t<60?tree:t<80?'bush'+num(16):t<97?'rock'+num(8):'pillar'+num(4)
 add(s,x,y,t<60?12:t<80?0:15)
}
export function walkable(x,y,r=7){
 if(below(x)?!floor(below(x),x,y):Math.abs(x)>R||Math.abs(y)>R||water(x,y))return false
 for(let a of nearby(x,y,80))if(a.r&&(x-a.x)**2+(y-a.y)**2<(a.r+r)**2)return false
 return true
}
export const underways=[null]
for(let i=1;i<=4;i++){
 const locks=[],pads=[],lamps=[],towers=[],traps=[]
 const entry=room(i,0),exit=room(i,chambers[i][3])
 const door=site('up','gate'+(i-1),entry.x,entry.y,0,{region:i})
 const end=site('ascent','bell'+(i-1),exit.x,exit.y,20,{region:i})
 for(let n=0;n<16;n++){
 let {x,y}=room(i,n),c=chambers[i].indexOf(n)
 let u=(n%4)*PITCH,v=Math.floor(n/4)*PITCH
 for(let k of [-1,1])for(let j of [-1,1]){
 let q=worldPoint(i,u+k*7,v+j*7)
 let a=add(j==k?'banner'+(i-1):'pillar'+((n+i+k+j+4)%3),q.x,q.y,12)
 add('candles'+(n%3),q.x-k*30,q.y-18*j)
 if(c>=0){
 let at=worldPoint(i,u+k*5,v+j*5)
 if(k!=j)add('candles'+(n%3),at.x,at.y)
 }
 if(j<0)lamps.push(add('lamp',q.x+20,q.y,4))
 if((n+j+k)%3==0)add('rock3',q.x-25,q.y-10,12)
 }
 if(c>=0&&c<3){
 let type=['furnace','cipher','watch'][c]
 let a=site(type,c==1?'pillar1':'fire',x,y,c==1?14:10,{region:i,order:c})
 locks.push(a)
 if(c==1)for(let j=0;j<5;j++){
 let t=TAU*j/5-Math.PI*.5
 pads.push(site('dial','brazier',x+Math.cos(t)*154,y+Math.sin(t)*154,11,{region:i,order:j}))
 }
 if(c==0)for(let j=0;j<4;j++){
 let t=TAU*j/4
 towers.push(site('coal','brazier',x+Math.cos(t)*173,y+Math.sin(t)*173,11,{region:i,order:j}))
 }
 }else if(c==4){
 site('relic','chest0',x,y,10,{region:i})
 }else if(n&&c<0){
 if(n%3==0)site('chest','chest0',x-97,y-55,13)
 if(n%2==0)add('gate'+(i-1),x,y-85)
 for(let k=0;k<5;k++){
 let t=k*TAU/5
 if((k+n)%3)add(k%2?'crate2':'rock5',x+Math.cos(t)*205,y+Math.sin(t)*205,14)
 }
 packs.push({x,y,region:i})
 }
 }
 for(let [a,b] of grid[i].edges){
 let A=room(i,a),B=room(i,b)
 let x=(A.x+B.x)/2,y=(A.y+B.y)/2
 traps.push({x,y,off:rand()*3,angle:B.x>A.x?1:-1})
 for(let k of [-1,1])add('post',x+43*k,y-43*k*(B.x>A.x?1:-1),4)
 }
 underways.push({door,end,pads,towers,traps,locks:locks.sort((a,b)=>a.order-b.order)})
}
// Refuge inhabitants return as their bells fall silent. Keep permanent site IDs stable.
export const villagers=[[-79,-74],[33,108],[-145,62],[-23,-74]].map(([x,y],i)=>site('folk','folk'+i+'0',x,y,0,{region:i+1}))
