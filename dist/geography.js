import {below} from './depths.js'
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
export const roads=[]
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

// When the trail changes banks, first aim for the approach, then the far end.
// The map keeps the actual objective while the compass guides the crossing.
export function crossing(p,goal){
 if(!goal||p.x>R||goal.x>R)return
 const side=Math.sign(goal.x-river(goal.y))
 const on=bridge(p.x,p.y)
 if((p.x-river(p.y))*side>0&&(!on||bank(p.x,p.y)>9))return
 let route,score=Infinity
 for(const b of on?[on]:bridges){
 const approach=pt(b.x-88*side,b.y-67*side)
 const exit=pt(b.x+88*side,b.y+67*side)
 const cost=dist(p,approach)+dist(exit,goal)
 if(cost>=score)continue
 score=cost
 route=on||dist(p,approach)<35?exit:approach
 }
 return route
}
