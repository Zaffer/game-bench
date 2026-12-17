// Salvage has two uses. Equipment travels with the crew. These repairs
// change what the islanders can do for everyone in a saved crossing.
import {D,board,garden,islands,walkable} from './world.js'
export const prices=[2,5,14]
export const projects=[
 {name:'Fish market',key:'market',cost:8,icon:'fish',x:-162,y:113,kind:32,size:70,hint:'Cooking one fish protects every keeper from 32 damage.'},
 {name:'Signal mast',key:'mast',cost:12,icon:'anchor',x:106,y:199,kind:33,size:95,hint:'Hail a boat from the chart to revisit islands you have reached.'},
 {name:'Glasshouse',key:'glasshouse',cost:10,icon:'heal',x:garden.x,y:garden.y,kind:39,size:76,hint:'Choose one of three flask infusions for each keeper.'}
]
export const blends=[
 ['Starglass','Restore all lantern charge.'],
 ['Windmint','Run 30% faster for 8 seconds.'],
 ['Frost fern','Chill every enemy within flare range for 4 seconds.']
]
export const repaired=(p,i)=>!!(p.works&(1<<i))
export const teaOf=(p,id)=>p.tea?.[id]||0
export const harbours=[
 [2,-728,-609],[4,982,-609],[5,0,-683],[6,0,-1205],
 [7,-425,508],[8,516,470],[9,-1023,-335],[10,1179,-177],
 [18,1560,1894],[19,-1560,2115],[20,0,3510],[21,-816,1215],[22,974,2772],[12,550,-1140],[11,-559,-1128],
 [1,-392,-207],[3,554,-495]
].map(([zone,x,y])=>({zone,x,y,name:islands[zone][3],key:'passage'+zone}))
export const destinations=p=>repaired(p,1)?harbours.filter(h=>p.visited.includes(h.zone)&&walkable(h.x,h.y,p.tide)):[]
export function unsafe(s,a){
 if(a.fence)return true
 if(a.boat)return false
 return s.storm&&a.zone===20||s.watch?.live&&a.zone===19||s.trial&&a.zone===6||s.angler&&a.zone===17||s.west&&a.zone===2||
   s.mobs.some(m=>m.state!=='idle'&&D(a,m)<190)
}
export const workCommands=[...projects.map(p=>p.key),...harbours.map(h=>h.key),'tea0','tea1','tea2']
export function improve(s,a,cmd){
 const p=s.p
 const fx=(type,at,extra)=>s.events.push({type,x:at.x,y:at.y,...extra})
 const message=text=>fx('message',a,{text})
 const i=projects.findIndex(w=>w.key===cmd)
 if(i!==-1){
   if(repaired(p,i)||D(a,board)>65)return
   const w=projects[i]
   if(p.scrap<w.cost){message('Not enough brass');return}
   p.scrap-=w.cost;p.works|=1<<i
   fx('craft',a);fx('built',w,{index:i,player:a.id})
   return
 }
 if(cmd.startsWith('tea')){
   const tea=Number(cmd.slice(3))
   if(!repaired(p,2)||D(a,garden)>74||!blends[tea])return
   p.tea??={};p.tea[a.id]=tea
   fx('craft',a);message(blends[tea][0]+' added to '+(a.id+1===1?'your':'P'+(a.id+1)+'’s')+' flasks')
   return
 }
 const h=destinations(p).find(h=>h.key===cmd)
 if(!h)return
 if(unsafe(s,a)){message('Shake off your pursuers before sailing.');return}
 // Check a small arc for a free spot when the crew arrives together.
 for(let i=0;i<12;i++){
   let x=h.x+Math.sin(i*2.4)*Math.sqrt(i)*16,y=h.y+Math.cos(i*2.4)*Math.sqrt(i)*16
   if(!walkable(x,y,p.tide,7)||s.players.some(b=>b&&b!==a&&D(b,{x,y})<22))continue
   Object.assign(a,{x,y,zone:h.zone,inv:2,dash:0,landing:null,fish:null,boat:false,boost:0,course:null})
   fx('ferry',a);message('Landed at '+h.name);return
 }
}
