// The crew owns the binder. Each seat keeps a six-card selection.
// Adventure prints are derived from durable discoveries, even on older saves.
import {D} from './world.js'
import {choose,deal,four,outcome,play,rivals,starters,turn} from './tides.js'
export const table={type:'table',x:72,y:97,name:'Play Three Tides'}
export const nearby=a=>!!a&&!a.boat&&!a.down&&!a.fish&&a.lap==null&&D(table,a)<64
export const sources=[
 '', 'Release a lantern with Lio', 'Bring the ferry home', 'Repair a harbour work',
 '', 'Recover the storm lens', '', '', 'Ring the glass bell', '', 'Ring the ember bell',
 'Calm the storm', 'Reunite the three seals', '', 'Secure the ferry line', 'Keep a night watch'
]
const mask=starters.reduce((m,i)=>m|1<<i,0)
export function owned(p){
 return mask|p.cards?.keys|p.lantern<<1|p.won<<2|!!p.works<<3|p.prism<<5|
  p.east<<8|p.west<<10|!!p.squalls<<11|(p.seals===7)<<12|(p.tow===3)<<14|!!p.nights<<15
}
export const spare=p=>p.cards?.extra??65
export const deck=(p,id)=>p.cards?.decks[id]||starters
export const playingAt=(s,id)=>s.tables?.find(t=>(id===t.owner||id===t.rival)&&!(t.left&1<<id))
export const openTables=s=>s.tables?.filter(t=>!t.m)||[]
const isCard=n=>Number.isInteger(n)&&n>=0&&n<16
const count=(n,cap=65535,fallback=0)=>Number.isSafeInteger(n)&&n>=0&&n<=cap?n:fallback
export function readCards(p,raw){
 const keys=count(raw?.keys)
 const all=owned(p)|keys
 const decks={}
 for(let i=0;i<4;i++){
   const d=raw?.decks?.[i]
   if(Array.isArray(d)&&d.length===6&&new Set(d).size===6&&d.every(c=>isCard(c)&&(all&1<<c)))decks[i]=d.slice()
 }
 return {keys,extra:count(raw?.extra,65535,65)&all,gilt:count(raw?.gilt)&all,
  wins:rivals.map((_,i)=>count(raw?.wins?.[i],1e9)),decks}
}
function prize(p,t,random){
 const c=p.cards??=readCards(p)
 c.wins[t.kind]++
 const hand=t.m.cards.slice(4)
 for(const type of ['keys','extra']){
   const available=hand.filter(i=>!((type==='keys'?owned(p):c.extra)&1<<i))
   if(!available.length)continue
   const index=available[Math.floor(random()*available.length)]
   c[type]|=1<<index
   t.gift={type,index}
   return
 }
 p.scrap++
 t.gift={type:'brass'}
}
function leave(t,id){
 if(t.m?.ply===8)t.left|=1<<id
 else t.left=15
}
export function pruneTables(s){
 if(!s.tables?.length)return
 for(let j=s.tables.length-1;j>=0;j--){
   const t=s.tables[j]
   if(!nearby(s.players[t.owner]))leave(t,t.owner)
   if(t.rival>=0&&!nearby(s.players[t.rival]))leave(t,t.rival)
   if((t.left&1<<t.owner)&&(t.rival<0||(t.left&1<<t.rival)))s.tables.splice(j,1)
 }
}
// Browser peers only request a move. The authority checks identity,
// exact ply, range and ownership, and calculates the hands and reward.
export function cardAction(s,a,cmd,random=Math.random){
 if(!a||cmd.length>54||!/^cards\/[a-z]+(?:\/(?:0|[1-9]\d{0,9})){1,4}$/.test(cmd))return false
 const [,key,...raw]=cmd.split('/')
 const [i,j,k,l]=raw.map(Number)
 const p=s.p,id=a.id,t=playingAt(s,id)
 if(key==='leave'&&t?.serial===i){
   leave(t,id);pruneTables(s)
   return true
 }
 if(!nearby(a))return false
 if(!t){
   if(key==='trade'&&raw.length===3&&isCard(i)&&isCard(j)&&(spare(p)&1<<i)){
     const have=!!(owned(p)&1<<j)
     if(k!==+have||(p.cards?.gilt&1<<j))return false
     const c=p.cards??=readCards(p)
     c.extra&=~(1<<i)
     c[k?'gilt':'keys']|=1<<j
     return true
   }
   if(key==='swap'&&raw.length===2&&isCard(i)&&isCard(j)&&(owned(p)&1<<j)){
     const d=deck(p,id)
     if(!d.includes(i)||d.includes(j))return false
     const c=p.cards??=readCards(p)
     c.decks[id]=d.map(n=>n===i?j:n)
     return true
   }
   if(key==='deal'&&raw.length===1&&i<=4&&(i!==2||p.won)){
     const bot=rivals[i]
     const m=i===4?null:deal(four(deck(p,id),random),four(bot?.deck||deck(p,id===0?1:0),random),+(random()<.5))
     s.tableSeq=(s.tableSeq||0)+1
     ;(s.tables??=[]).push({owner:id,rival:-1,serial:s.tableSeq,kind:i,m,left:0})
     return true
   }
   if(key==='join'&&raw.length===1){
     const wait=openTables(s).find(q=>q.serial===i)
     if(!wait||!nearby(s.players[wait.owner]))return false
     wait.rival=id
     wait.m=deal(four(deck(p,wait.owner),random),four(deck(p,id),random),+(random()<.5))
     return true
   }
   return false
 }
 const m=t.m
 if(!m||i!==t.serial||j!==m.ply||m.ply>=8)return false
 const ai=t.kind<3&&turn(m)===1
 if(ai&&(key!=='bot'||raw.length!==2))return false
 if(!ai&&(key!=='play'||raw.length!==4||t.kind===4&&id!==(turn(m)?t.rival:t.owner)))return false
 const move=ai?choose(m,t.kind,random):{k,lane:l}
 if(!play(m,move.k,move.lane))return false
 t.last=move.k
 if(m.ply===8&&t.kind<3&&outcome(m)>0)prize(p,t,random)
 return true
}
