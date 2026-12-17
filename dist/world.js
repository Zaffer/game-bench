// Coordinates are in ground pixels. Only the renderer foreshortens the north axis.
export const Y=.56
export const D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v))
export const mix=(a,b,t)=>a+(b-a)*t
export const angle=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x)
export function rng(seed) {
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
export const islands=[
  // x y radius name biome
  [0,0,292,'Gullhaven',0],
  [-430,-375,201,'Foxwood',1],[-855,-735,245,'Ember Watch',1],
  [430,-375,207,'The Wash',2],[855,-735,245,'Chime Abbey',2],
  [0,-815,181,'The Breakwater',3],[0,-1420,294,'Drowned Court',3],
  [-425,380,175,'Lantern Reach',0],[425,380,175,'Widow’s Strand',2],
  [-1100,-255,152,'Cinder Hollow',1],[1100,-255,152,'Salt Garden',2],
  [-550,-1210,155,'The Narrows',3],[550,-1210,155,'The Narrows',3],
]
export const routes=[
  [0,1,60],[1,2,54],[0,3,60],[3,4,54],
  [0,7,43],[0,8,43],[2,9,45],[4,10,45],
  [0,5,70,1],[5,6,69,2],[2,11,51,2],[4,12,51,2],[11,6,44,2],[12,6,44,2]
].map(([a,b,w,level=0])=>{
  let [x,y]=islands[a],[u,v]=islands[b],dx=u-x,dy=v-y
  return {x,y,dx,dy,den:1/(dx*dx+dy*dy),w,level}
})
export const features=[]
export const props=[]
function place(kind,x,y,size,r=0,flip=false){props.push({kind,x,y,size,r,flip})}
function feature(type,name,x,y,sprite,size,r=0){
 const f={type,name,x,y,id:features.length}
 features.push(f)
 if(sprite!=null)place(sprite,x,y,size,r)
 return f
}
feature('home','Gullhaven Light',0,-161,1,159,33)
feature('forge','Mara’s forge',124,-48,2,106,39)
feature('pier','Fish the shallows',-27,268)
feature('west','Ember bell',-855,-795,3,99,31)
feature('east','Glass bell',855,-795,3,99,31)
feature('anchor','The chained anchor',0,-1510,11,88,27)
feature('crystal','Low chime',731,-733,9,53,12).tone=1
feature('crystal','Middle chime',970,-726,9,53,12).tone=2
feature('crystal','High chime',856,-622,9,53,12).tone=3
for(let [x,y] of [[-450,-410],[450,-410],[0,-865],[-435,323],[470,345],[-1120,-307],[1120,-307],[-530,-1240],[530,-1240]]){
 feature('chest','Salvage',x,y,15,27,7)
}
feature('pier','Fish by the lanterns',-482,490)
feature('pier','Fish the wreck',511,465)
feature('pier','Fish in the salt pools',1190,-192)
feature('stone','Read the memorial',0,-770,8,64,18)
place(0,-128,-52,106,36)
place(0,-238,39,83,30,true)
place(0,223,65,85,30)
place(12,-90,-10,33,9)
place(12,181,-18,40,12,true)
place(12,37,181,32,9)
place(10,407,304,107,32)
place(10,149,-1443,100,32,true)
place(10,518,-323,84,26)
place(8,1003,-801,84,24)
place(8,752,-850,94,25,true)
place(8,-970,-840,77,25)
place(8,-1101,-222,67,19)
place(8,1120,-220,67,19)
place(8,-145,-1430,80,23,true)
place(8,0,-1665,103,32)
for(let [x,y] of [[-72,18],[76,8],[-90,145],[113,129],[-57,232],[-158,-185],[158,-185],[52,-227],[-52,-227],[-399,-445],[399,-445],[-785,-778],[785,-778],[-489,447],[-360,433],[519,421]]){
 place(13,x,y,42,4,x>0)
}
place(5,-216,-57,115,14)
place(5,207,-39,111,13,true)
place(6,-162,113,90,12)
place(4,167,117,82,12)
place(4,-75,-175,93,13)
place(4,102,-169,99,11,true)
place(4,78,-158,75,8)
const rand=rng(112347)
for(let i=0;i<islands.length;i++){
  let [cx,cy,r,,zone]=islands[i]
  for(let j=0;j<95;j++){
    const a=rand()*6.283,b=(.46+rand()*.51)*r
    const x=Math.round(cx+b*Math.cos(a)),y=Math.round(cy+b*Math.sin(a))
    if(!i&&b<216||minPath(x,y,2)<62||Math.abs(x)<47&&i===0)continue
    if(features.some(f=>Math.hypot(f.x-x,f.y-y)<50))continue
    let kind=rand()<.37?14:[[4,6,5],[5,5,4],[6,7,7],[7,14,14]][zone][Math.floor(rand()*3)]
    let size=kind===14?22+rand()*33:55+rand()*51
    if(props.some(p=>Math.hypot(p.x-x,p.y-y)<Math.max(p.r*1.6+10,size*.38)))continue
    place(kind,x,y,Math.floor(size),Math.round(size*(kind===14?.26:.105)),rand()<.5)
  }
}
for(let i=1;i<13;i++){
  const [cx,cy,r]=islands[i]
  for(let j=0;j<3;j++){
    const a=rand()*6.28, x=Math.round(cx+r*.59*Math.cos(a)),y=Math.round(cy+r*.59*Math.sin(a))
    if(props.some(p=>Math.hypot(p.x-x,p.y-y)<p.r+15)||features.some(f=>Math.hypot(f.x-x,f.y-y)<32))continue
    feature('herb','Pick tidewort',x,y)
  }
}
function pathSq(x,y,r){
 const dx=x-r.x,dy=y-r.y
 let t=(dx*r.dx+dy*r.dy)*r.den
 t=t<0?0:t>1?1:t
 return (dx-t*r.dx)**2+(dy-t*r.dy)**2
}
export function minPath(x,y,tide){
 let d=1e9
 for(const r of routes)if(tide>=r.level)d=Math.min(d,pathSq(x,y,r))
 return Math.sqrt(d)
}
export function region(x,y){
 let best=1e10,idx=0
 for(let i=0;i<islands.length;i++){
   const a=islands[i],d=(x-a[0])**2+(y-a[1])**2
   if(d<best){best=d;idx=i}
 }
 return idx
}
export function coast(x,y,tide){
 let d=-1e6
 for(let i=0;i<islands.length;i++){
   if((i===5&&tide<1)||((i===6||i===11||i===12)&&tide<2))continue
   const a=islands[i],u=Math.abs(a[0]-x),v=Math.abs(a[1]-y)
   if(u>470||v>470)continue
   d=Math.max(d,a[2]-Math.max(u*.94+v*.32,v*.94+u*.32,(u+v)*.75))
 }
 for(let i=0;i<routes.length;i++){
   const r=routes[i]
   if(tide>=r.level){
    const next=r.w-Math.sqrt(pathSq(x,y,r))
    // Round concave joins where a road meets an island. A sharp V can catch
    // digital movement even if the path itself is wider than the keeper.
    const smoothing=Math.max(0,36-Math.abs(d-next))
    d=Math.max(d,next)+smoothing*smoothing/144
  }
 }
 if(d<-55||d>58)return d
 return d+Math.sin(x*.039+y*.026)*6+Math.cos(y*.055-x*.012)*4+Math.sin(x*.14-y*.08)*2
}
export function obstacle(x,y,r){
 const objects=r<=32?buckets.get(cell(x,y)):props
 if(!objects)return
 for(const p of objects)if(p.r&&Math.abs(x-p.x)<r+p.r&&((x-p.x)**2+(y-p.y+p.r*.38)**2)<(p.r+r)**2)return p
}
export const walkable=(x,y,tide,r=5)=>coast(x,y,tide)>r&&!obstacle(x,y,r)
export function move(actor,dx,dy,tide,r=5){
 // Axis sliding and overlapping-prop escape prevent a corner from catching a dash.
 const len=Math.hypot(dx,dy)
 if(!len)return
 let x=actor.x+dx,y=actor.y+dy
 const p=obstacle(x,y,r)
 if(p){
   const a=Math.atan2(y-p.y+p.r*.38,x-p.x)
   x=p.x+Math.cos(a)*(p.r+r+.01)
   y=p.y-p.r*.38+Math.sin(a)*(p.r+r+.01)
 }
 if(walkable(x,y,tide,r)){actor.x=x;actor.y=y}
 else if(dx&&walkable(actor.x+dx,actor.y,tide,r))actor.x+=dx
 else if(dy&&walkable(actor.x,actor.y+dy,tide,r))actor.y+=dy
 else{
   // A shallow input against a sloped boundary should follow its tangent.
   const angle=Math.atan2(dy,dx)
   for(const turn of [.44,-.44,.89,-.89,1.25,-1.25]){
     const u=actor.x+Math.cos(angle+turn)*len,v=actor.y+Math.sin(angle+turn)*len
     if(walkable(u,v,tide,r)){
       actor.x=u;actor.y=v;break
     }
   }
 }
}

export const braziers=[
 feature('brazier','Light the west fire',-960,-728),
 feature('brazier','Light the east fire',-750,-728)
]

// Landmark overrides come after scattering so adding one cannot reshuffle an
// unrelated island, change a forage spot or invalidate a saved cache ID.
function landmark(oldX,oldY,kind,size,r,x=oldX,y=oldY){
 const p=props.find(o=>o.x===oldX&&o.y===oldY)
 if(!p)throw Error('Missing scenery at '+oldX+','+oldY)
 Object.assign(p,{kind,size,r,x,y})
}
// Low windblown trees on the bay keep the passing dory in view.
landmark(-147,-233,4,43,0)
landmark(-99,-258,4,57,0,-81,-203)
landmark(-238,39,19,108,33)
landmark(223,65,16,80,26)
landmark(-90,-10,30,35,10)
landmark(207,-39,20,106,13)
landmark(-75,-175,25,69,5)
landmark(-970,-840,22,103,24)
landmark(1003,-801,22,107,26)
landmark(0,-770,23,83,17)
landmark(-145,-1430,22,111,27)
landmark(-1101,-222,18,99,26,-1170,-297)
landmark(1120,-220,23,81,18,1030,-232)
landmark(407,304,17,88,27,416,293)
landmark(-501,336,16,84,24,-503,329)
landmark(-503,-311,20,90,10)
place(31,-53,258,30,4)
place(24,-106,289,48,0)
place(31,492,460,30,3)
place(25,144,-136,60,6)
place(28,469,-326,45,10)
place(23,-608,-1265,89,18)
place(22,629,-1285,105,24)
for(const p of props){
 if(p.kind===14&&p.x>260&&p.y<-280&&p.y>-590&&p.size>30)p.kind=26
 if(p.kind===14&&p.x>960&&p.y>-440)p.kind=p.x%2?27:26
 if(p.kind===14&&p.y<-1080&&Math.abs(p.x)>339&&p.size>32)p.kind=p.y%2?21:27
 if(p.kind===14&&p.x<-970&&p.y>-450)p.kind=p.x%2?20:21
 if(p.kind===7&&p.x>940&&p.y>-440){p.kind=27;p.size=32;p.r=6}
}

// The mine lies below the coast. The gap between the two coordinate ranges is
// impassable and a shaft transfers the local crew between the landings.
export const below=p=>p.y<-2700
export const cellarStart=islands.length
islands.push(
 [0,-3240,185,'Smuggler’s Stair',4],[-440,-3690,202,'Glowcap Hall',4],
 [440,-3690,202,'The Ossuary',4],[0,-4140,250,'The Lensworks',4],
 [0,-4720,286,'The Black Pool',4],
)
for(const [a,b,w] of [[13,14,46],[13,15,46],[14,16,46],[15,16,46],[16,17,62]]){
 const [x,y]=islands[a],[u,v]=islands[b],dx=u-x,dy=v-y
 routes.push({x,y,dx,dy,den:1/(dx*dx+dy*dy),w,level:0})
}
export const shaft=feature('shaft','Descend into the sea cave',-1170,-297)
export const exitShaft=feature('exitShaft','Climb to Cinder Hollow',0,-3150,18,91,26)
export const lamps=[[-108,66],[-108,-84],[108,-84],[108,66]].map(([x,y],i)=>{
 const f=feature('mirror','Turn the lens',x,-4140+y,9,46,11)
 f.order=i
 return f
})
export const pool=feature('pool','Disturb the lure',0,-4789,17,99,32)
export const ore=[
 feature('ore','Take the sunstone',-504,-3754,21,55,14),
 feature('ore','Take the moonstone',510,-3762,21,55,14),
]
place(17,363,-3774,86,24)
place(22,-75,-3338,93,23)
place(23,82,-3352,83,19)
place(28,0,-4074,48,11)
place(8,0,-4392,90,19)
place(22,-145,-4816,132,32)
place(8,142,-4760,100,23)
const caveRandom=rng(1771)
for(const [x,y,r] of islands.slice(cellarStart))for(let j=0;j<110;j++){
 const a=j*2.4,rho=r*(.61+caveRandom()*.38),u=Math.round(x+rho*Math.cos(a)),v=Math.round(y+rho*Math.sin(a))
 if(minPath(u,v,2)<62||props.some(p=>Math.abs(p.x-u)<80&&Math.hypot(u-p.x,v-p.y)<p.r+22))continue
 const k=[14,21,27,27,14,26,21][Math.floor(caveRandom()*7)]
 const size=Math.floor(25+caveRandom()*(k===21?52:28))
 const flip=caveRandom()<.5
 if(lamps.some(f=>Math.hypot(u-f.x,v-f.y)<67))continue
 place(k,u,v,size,Math.floor(size*.19),flip)
}

// The crew of the last ferry disembark on the east side of the pier.
export const lio=feature('lio','Talk to Lio',36,226)
export const board=feature('board','Harbour works',-46,-96,35,37,9)
export const garden=feature('garden','Choose an infusion',167,117)
export const capstan=feature('capstan','Secure the ferry',46,-1034)

// Preserve the original scattering sequence and durable item IDs while
// pulling high silhouettes back from the two ends of the ferry chain.
for(const p of props){
 if(p.x===149&&p.y===-1443){p.x=190;p.y=-1480}
 else if(p.x===-145&&p.y===-1430){p.x=-196;p.y=-1480}
 else if(p.x===92&&p.y===-1318){p.x=73;p.y=-1203}
 if(p.kind===15){
   const box=features.find(f=>f.type==='chest'&&f.x===p.x&&f.y===p.y)
   p.box=box.id
   // Keep each case clear of foreground ruins and overhanging boughs.
   if(p.x===0){p.x=34;p.y=-932}
   if(p.x===470){p.x=441;p.y=342}
   if(p.x===-1120){p.x=-1088;p.y=-339}
   box.x=p.x;box.y=p.y
 }
}

// Beyond the crossing there are no raised roads. The rim is navigable from
// the water all the way around each island. Keep the inner arenas clear.
export const outerStart=islands.length
islands.push(
 [1560,1740,256,'Bellglass Reef',5],
 [-1560,1945,275,'Gloam Bluff',6],
 [0,3300,345,'Tempest Crown',7],
 [-865,1115,188,'Needle Rock',6],
 [974,2660,177,'Pearl Cay',5],
)
export const boathouse=feature('shed','Cast off',-125,219)
export const lagoon=feature('lagoon','Call the seals',1638,1686,51,99,35)
export const dome=feature('dome','Read the stars',-1560,1800,53,147,44)
export const shrine=feature('shrine','Enter the storm',0,3107,57,146,44)
export const pearl=feature('pearl','Tide shell',974,2572,50,57,16)
export const dial=feature('dial','Read the orrery',-865,1031,54,74,18)
export const mill=feature('mill','Tide pump',1070,2603,'mill',62,16)
export const beds=[
 feature('bed','Windmint',882,2637,'bed',35,8),
 feature('bed','Frost fern',929,2725,'bed',35,8),
 feature('bed','Starglass',1026,2725,'bed',35,8)
]
export const drums=[
 feature('drum','Sun',-964,1128,'drum',41,13),
 feature('drum','Moon',-865,1217,'drum',41,13),
 feature('drum','Star',-766,1128,'drum',41,13)
]
place(48,1705,1678,124,14)
place(48,1542,1592,116,14,true)
place(49,1422,1638,69,13)
place(49,1697,1851,55,12,true)
place(35,1593,1692,31,5)
place(55,-1641,1815,88,6)
place(55,-1479,1815,88,6,true)
place(52,-1730,1839,119,16,true)
place(52,-1387,2002,107,16)
place(58,-164,3105,152,18)
place(58,177,3150,147,18,true)
place(56,-104,3113,91,15)
place(56,104,3113,91,15,true)
place(48,890,2555,95,11)
place(48,1031,2536,86,10,true)
place(49,1105,2711,48,8,true)
place(49,846,2705,50,9)
place(52,-754,1024,117,13)
place(52,-997,1046,77,9,true)
place(55,-928,986,65,9)
place(55,-820,997,73,9,true)
const southern=rng(8483813)
for(let i=outerStart;i<islands.length;i++){
 const [cx,cy,r,,z]=islands[i]
 for(let j=0;j<112;j++){
   const a=southern()*6.283,b=r*(.70+southern()*.17)
   const x=Math.round(cx+Math.cos(a)*b),y=Math.round(cy+Math.sin(a)*b)
   // Wide landings. Larger silhouettes stay along the horizon.
   if(Math.abs(x-cx)<48||Math.abs(y-cy)<25)continue
   const tall=i<21&&y<cy+47&&southern()<.32
   const k=tall?[48,52,59][z-5]:[[49,62,62,26],[14,61,14,13],[59,59,14,27]][z-5][Math.floor(southern()*4)]
   const size=Math.round(tall?72+southern()*47:i>=21||k===62?15+southern()*13:23+southern()*22)
   const n=Math.ceil(size*(tall?.14:.19))
   if(coast(x,y,2)<n+18||props.some(p=>Math.abs(p.x-x)<92&&Math.hypot(x-p.x,y-p.y)<n+p.r+20))continue
   place(k,x,y,size,n,southern()<.5)
 }
}

// Shape the Narrows after the seeded scatter to preserve every feature
// number and the rest of the coast across older saved crossings.
function clearGlade(x,y,r){
 for(let j=props.length-1;j>=0;j--){
   const o=props[j]
   if(o.box==null&&Math.hypot(o.x-x,o.y-y)<r)props.splice(j,1)
 }
}
function relocate(id,x,y){
 const f=features[id],o=props.find(o=>o.x===f.x&&o.y===f.y)
 Object.assign(f,{x,y})
 if(o)Object.assign(o,{x,y})
}
export const glade={x:550,y:-1210}
islands[12]=[550,-1210,222,'East Narrows',8]
clearGlade(glade.x,glade.y,184)
relocate(17,703,-1248)
relocate(34,389,-1160)
place('plum',531,-1376,166,17)
export const rack=feature('rack','Cross blades',550,-1342,'rack',50,7)
for(const [x,y] of [[426,-1139],[646,-1315],[465,-1058],[734,-1267]])place('lantern',x,y,34,6)
for(const [x,y,n] of [[385,-1139,50],[598,-1040,38],[718,-1179,33],[643,-1314,46],[451,-1342,54],[462,-1060,38],[401,-1127,46],[577,-1381,39]])place(14,x,y,n)
for(const [x,y] of [[403,-1177],[360,-1162],[468,-1054],[738,-1214],[646,-1087],[688,-1303],[429,-1344]])place(27,x,y,46)

// Mara's old chain foundry. Keep the paths open through the three
// trip plates. Only the stone seat of the hammer is solid.
islands[11]=[-550,-1210,217,'West Narrows',9]
clearGlade(-550,-1210,196)
relocate(16,-703,-1194)
relocate(9,-386,-412)
relocate(10,386,-412)
export const worksYard={x:-550,y:-1210}
export const hammer=feature('hammer','Run the hammer',-603,-1331,'hammer',128,29)
export const grates=[{x:-592,y:-1197},{x:-495,y:-1123},{x:-443,y:-1248}]
for(const [x,y,size] of [[-690,-1114,42],[-667,-1334,57],[-693,-1311,48],[-736,-1259,53],[-537,-1393,49],[-516,-1377,39],[-405,-1126,52],[-388,-1151,44],[-491,-1042,34],[-362,-1177,39],[-640,-1076,46],[-591,-1025,42]])place('orePile',x,y,size)
for(const [x,y] of [[-656,-1145],[-481,-1331],[-561,-1040]])place('chain',x,y,47,6)
for(const [x,y] of [[-693,-1270],[-533,-1350],[-436,-1083]])place('bowl',x,y,46,8)

// Broad phase for the 120 Hz simulation. Store every obstacle in each
// 96-unit tile its inflated footprint touches, in original collision order.
const buckets=new Map()
const cell=(x,y)=>Math.floor(x/96)+Math.floor(y/96)*1024
for(const p of props){
 // Leaf canopy and loose stones reach much farther than solid wood.
 // Keep the edge clear of tiny colliders between the road and the surf.
 if([4,5,6,7,14,20,21,26,27].includes(p.kind)&&!ore.some(f=>p.x===f.x&&p.y===f.y)){
   if(p.size<34||coast(p.x,p.y,2)<p.r+21)p.r=0
   else p.r=Math.ceil(p.r*.68)
 }
 if(!p.r)continue
 const radius=p.r+32,y=p.y-p.r*.38
 const left=Math.floor((p.x-radius)/96),right=Math.floor((p.x+radius)/96)
 const top=Math.floor((y-radius)/96),bottom=Math.floor((y+radius)/96)
 for(let i=left;i<=right;i++)for(let j=top;j<=bottom;j++){
   const key=i+j*1024
   if(!buckets.has(key))buckets.set(key,[])
   buckets.get(key).push(p)
 }
}
// A keeper can sidestep around the trunk of a tree or follow a bank
// onto a causeway. Never steer a clear step or a forced knockback.
function bank(a,x,y,tide){
 let best=-Infinity,heading
 for(const r of routes){
   if(r.level>tide)continue
   const u=a.x-r.x,v=a.y-r.y
   const t=(u*r.dx+v*r.dy)*r.den
   if(t<0||t>1)continue
   const d=Math.sqrt(r.den),vx=r.dx*d,vy=r.dy*d
   const ahead=x*vx+y*vy,side=v*vx-u*vy
   if(Math.abs(ahead)<.62||Math.abs(side)>r.w+79)continue
   const weight=Math.abs(ahead)-Math.abs(side)*.0035
   if(weight<=best)continue
   best=weight
   const k=clamp(side/(r.w+6),-1.6,1.6)
   const dir=Math.sign(ahead)
   heading=Math.atan2(vy*dir-vx*k,vx*dir+vy*k)
 }
 return heading
}
export function stride(a,dx,dy,tide){
 const x=a.x+dx,y=a.y+dy
 if(walkable(x,y,tide)){a.x=x;a.y=y;return}
 const len=Math.hypot(dx,dy)
 if(!len)return
 const p=obstacle(x,y,5)
 let theta
 if(p){
   const u=a.x-p.x,v=a.y-p.y+p.r*.38
   const offset=Math.atan2(v,u)
   const dir=u*dy>v*dx?1:-1
   theta=offset+dir*1.54
 }else theta=bank(a,dx/len,dy/len,tide)
 if(theta==null)return move(a,dx,dy,tide)
 // Round a corner with a small lateral step toward the road.
 const min=p?-.08:-.34
 for(const d of [0,.23,-.23,.45,-.45,.65,-.65,.8,-.8,.96,-.96,1.16,-1.16,1.41,-1.41]){
   const u=Math.cos(theta+d),v=Math.sin(theta+d)
   if(u*dx+v*dy<min*len)continue
   const i=a.x+u*len,j=a.y+v*len
   if(walkable(i,j,tide)){a.x=i;a.y=j;return}
 }
 move(a,dx,dy,tide)
}
