// Relics of the outer sea are shared discoveries. Each keeper can carry
// one and independently change it without using up the original object.
export const relics=[
 {key:'pearl',name:'Tide pearl',place:'Pearl Cay',icon:'heart',hint:'Counters and perfect dodges heal you for 10.'},
 {key:'dial',name:'Sun wheel',place:'Needle Rock',icon:'compass',hint:'A dash primes your next flare to cost half as much charge.'},
 {key:'lagoon',name:'Sea glass',place:'Bellglass Reef',icon:'heal',hint:'Drinking a flask grants 20 guard to you and nearby friends.'},
 {key:'dome',name:'Star chart',place:'Gloam Bluff',icon:'flare',hint:'The third strike of a combo sends out three shooting stars.'},
 {key:'shrine',name:'Storm scale',place:'Tempest Crown',icon:'dash',hint:'A perfect dodge calls lightning on nearby foes for 48 damage.'},
]
export const known=(p,i)=>!!(p.relics&1<<i)
export const worn=(p,id)=>relics[p.equipped?.[id]]
export const wears=(p,id,key)=>worn(p,id)?.key===key
export function equip(p,id,i){
 if(known(p,i))p.equipped[id]=i
}
export function discover(s,a,key){
 const p=s.p,i=relics.findIndex(r=>r.key===key)
 if(i===-1||known(p,i))return
 const first=!p.relics
 p.relics|=1<<i
 if(first)for(let j=0;j<4;j++)equip(p,j,i)
 s.events.push({type:'treasure',x:a.x,y:a.y,index:i,first,player:a.id})
}
export function mend(s,a,max){
 if(!wears(s.p,a.id,'pearl')||a.hp>=max||a.mended===s.t)return
 a.mended=s.t;a.hp=Math.min(a.hp+10,max)
 s.events.push({type:'heal',x:a.x,y:a.y})
}
