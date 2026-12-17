import assert from 'node:assert/strict'
import {heart,beginCall} from '../dist/calling.js'
import {castLoose,gilded,turnReel,sheltered,approach,sever} from '../dist/reel.js'
import {create,player,action,tick,fresh} from '../dist/sim.js'
const {sin,cos,PI,abs}=Math
const noop=()=>{}
const point=(d,a,id=0)=>({x:heart.x+d*cos(a),y:heart.y+d*sin(a),id,precise:true,poised:true,mp:0})
let cases=0,cuts=0
for(let depth of [0,1,2,3,4,5,7,11]){
 for(let i=0;i<36;i++){
   const s={p:{depth}}
   castLoose(s,point(100,i))
   if(!depth){assert(!s.reel);continue}
   const r=s.reel
   const gap=(r.near+r.far)*.5
   const keeper=point(i%2?39:223,i*2.14,0)
   const team=[keeper,point(gap,i*2.14,1),point(5,i*2.14,2),point(251,i*2.14,3)]
   assert(!sheltered(r,team[0].x<0?39:223))
   const hits=[]
   for(let j=0;j<5*120;j++){
     turnReel(s,team,1/120,(_,b,n)=>hits.push([b.id,r.age,n]),noop)
     if(gilded(r,keeper)){
       if(approach(r,keeper)>.17)continue
       const shadow={...s,reel:{...s.reel,age:r.age+.075}}
       assert(!sever(shadow,{...keeper,precise:false},noop))
       assert(!sever(shadow,{...keeper,poised:false},noop))
       assert(sever(shadow,{...keeper},noop))
       assert(!shadow.reel)
       cuts++
     }
   }
   assert(hits.length>=1&&hits.length<=3)
   for(let j=0;j<hits.length;j++){
     const [id,age,n]=hits[j]
     assert.equal(id,0)
     assert(age>=0&&n>=36)
     if(j&&hits[j-1][1]>.01)assert(abs(age-hits[j-1][1]-PI/abs(r.speed))<.01)
   }
   cases++
 }
}
assert(cuts>cases*6)
for(const depth of [1,2,7]){
 const ready=()=>{
   const s=create({...fresh(),depth,won:true,east:true,west:true,tide:2})
   const a=s.players[0]=player(0,s.p,{x:0,y:-1464})
   action(s,a,'use')
   const b=s.mobs.find(b=>b.kind==='warden')
   Object.assign(b,{x:115,y:-1327,freed:1,hp:b.max*.65,timer:24,total:24,state:'stun'})
   Object.assign(a,point(199,1.6))
   s.mobs=[b]
   castLoose(s,b)
   return {s,a,b}
 }
 for(let way of ['tap','hold','leave','finish','evade']){
   const {s,a,b}=ready()
   a.inv=0
   let tapped=false
   const hp=a.hp
   for(let i=0;i<600;i++){
     const cue=gilded(s.reel,a)
     if(way==='leave')a.y=0
     if(way==='finish'){beginCall(s,b);break}
     const tap=!tapped&&cue&&approach(s.reel,a)<.16
     tick(s,[{hit:way==='hold'||way==='tap'&&tap,dash:way==='evade'&&tap,aim:s.reel.speed>0?0:PI}],1/120)
     if(tap)tapped=true
     if(way==="hold"&&a.hp<hp)break
     if(!s.reel||way==='evade'&&s.events.some(e=>e.type==='perfect'))break
   }
   if(way==='hold'){assert(s.reel);assert(a.hp<hp)}
   else if(way==='evade'){assert(s.reel);assert(s.events.some(e=>e.type==='perfect'),JSON.stringify({depth,tapped,hp:a.hp,events:s.events}));assert.equal(a.hp,hp)}
   else if(way==='tap'){assert(!s.reel);assert(a.empower);assert(a.hp===hp)}
   else assert(!s.reel)
 }
}
console.log({cases,cuts})
