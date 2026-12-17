// Each input represents one fixed simulation tick. A small sliding window
// recovers lost motion packets without stalling discrete controls behind them.
import {clamp} from './world.js'
import {projectKeeper} from './sim.js'

const windowSize=48
const flags=['hit','flare','dash','use','heal']
function encode(input){
 const {x=0,y=0,aim}=input
 const buttons=flags.reduce((bits,k,i)=>bits|(input[k]?1<<i:0),0)
 return [Math.round(x*1000),Math.round(y*1000),aim==null?null:Math.round(aim*1000),buttons]
}
function decode([x,y,aim,bits]){
 const input={x:clamp(x,-1000,1000)*.001,y:clamp(y,-1000,1000)*.001}
 if(aim!==null)input.aim=clamp(aim,-3142,3142)*.001
 for(let i=0;i<flags.length;i++)if(bits&(1<<i))input[flags[i]]=true
 return input
}
function valid(row){
 return Array.isArray(row)&&row.length===4&&row.every((n,i)=>Number.isFinite(n)||i===2&&n===null)
}
export class Seat{
 ack=0
 first=0
 rows=[]
 receive({last,rows}){
   if(!Number.isSafeInteger(last)||last<=this.ack||!Array.isArray(rows)||rows.length>windowSize||!rows.length||!rows.every(valid))return
   this.first=last-rows.length+1
   this.rows=rows
 }
 tick(){
   // Never advance a remote keeper faster than the host. Trim a long
   // backlog after the browser wakes up or the link recovers.
   const end=this.first+this.rows.length-1
   if(!end||end<=this.ack)return {}
   if(end-this.ack>18)this.ack=end-6
   const next=Math.max(this.first,this.ack+1)
   this.ack=next
   return decode(this.rows[next-this.first])
 }
}
export class Predictor{
 constructor(){
   this.pending=[];this.serial=0;this.sentAt=0;this.last=null
   this.prev=null;this.elapsed=.05;this.period=.05
 }
 push(input,now,send){
   const row=encode(input)
   this.pending.push(row);this.serial++
   if(this.pending.length>windowSize)this.pending.shift()
   const changed=!this.last||row.some((v,i)=>this.last[i]!==v)
   if(changed||now-this.sentAt>=24){
     send({rows:this.pending.slice(),last:this.serial})
     this.sentAt=now
   }
   this.last=row
   return decode(row)
 }
 reconcile(next,id,ack,prev){
   // The authoritative snapshot has already applied the acknowledged
   // prefix. Replaying just the tail avoids duplicating a dash.
   const remain=clamp(this.serial-ack,0,this.pending.length)
   if(remain!==this.pending.length)this.pending.splice(0,this.pending.length-remain)
   const a=next.players[id]
   if(a)for(const row of this.pending)projectKeeper(next,a,decode(row))
   if(prev){
     this.period=clamp(next.t-prev.t,.024,.12)
     this.prev=this.visual(prev,id,0)
     this.elapsed=0
   }
   return next
 }
 visual(s,id,dt){
   this.elapsed+=dt
   if(!this.prev||this.elapsed>=this.period)return s
   const t=this.elapsed/this.period
   function interpolate(a,b){
     if(!a||!b||Math.abs(b.x-a.x)+Math.abs(b.y-a.y)>80)return b
     return {...b,x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t}
   }
   const old=this.prev
   const players=s.players.map((b,i)=>i===id?b:interpolate(old.players[i],b))
   const lookup=new Map(old.mobs.map(m=>[m.id,m]))
   const mobs=s.mobs.map(b=>interpolate(lookup.get(b.id),b))
   const bolts=s.bolts.map(b=>({...b,x:b.x-b.vx*(this.period-this.elapsed),y:b.y-b.vy*(this.period-this.elapsed)}))
   const cup=s.cup&&old.cup?{...s.cup,lio:interpolate(old.cup.lio,s.cup.lio)}:s.cup
   return {...s,t:s.t+this.elapsed,players,mobs,bolts,cup}
 }
}
