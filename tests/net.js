// Deterministic simulated wireless conditions for prediction and host authority.
import {create,player,tick,projectKeeper} from '../dist/sim.js'
import {D,rng,walkable} from '../dist/world.js'
import {Seat,Predictor} from '../dist/net.js'
import assert from 'node:assert/strict'
const dt=1/120
for(const [latency,jitter,loss] of [[0,0,0],[30,10,.035],[60,25,.1],[95,45,.18],[150,50,.3]]){
 const random=rng(181)
 let s=create()
 s.players.push(player(1,s.p))
 const host=new Seat(),client=new Predictor()
 let local=structuredClone(s),packets=[],snaps=[],delivered=0,lastUpdate=0,total=0,peak=0,corrections=[]
 function deliver(t){return t+Math.round((latency+jitter*(random()*2-1))*.12)}
 const send=(t,packet)=>{
   if(random()>=loss)packets.push({t:deliver(t),packet})
 }
 let dashCount=0
 for(let t=0;t<3600;t++){
   const elapsed=t*dt
   const r=2.2*elapsed
   const input=t<3300?{x:Math.cos(r),y:Math.sin(r),dash:t%180===12,hit:t%39<12,flare:t%100===3}:{}
   const cmd=client.push(input,elapsed*1000,packet=>send(t,packet))
   projectKeeper(local,local.players[1],cmd)
   for(let p of packets)if(p.t<=t&&p.packet.last>delivered){
     delivered=p.packet.last
     host.receive(p.packet)
   }
   packets=packets.filter(p=>p.t>t)
   tick(s,[{},host.tick()],dt)
   dashCount+=s.events.filter(e=>e.type==='dash').length
   s.events=[]
   if(t%6===0&&random()>=loss)snaps.push({when:deliver(t),t,s:structuredClone(s),ack:host.ack})
   for(const p of snaps)if(p.when<=t&&p.t>lastUpdate){
     lastUpdate=p.t
     const old=local.players[1]
     local=client.reconcile(p.s,1,p.ack,local)
     const error=D(old,local.players[1])
     total+=error
     peak=Math.max(peak,error);corrections.push(error)
   }
   snaps=snaps.filter(p=>p.when>t)
   assert.ok(Number.isFinite(local.players[1].x))
   assert.ok(client.pending.length<=48)
 }
 const distance=D(local.players[1],s.players[1])
 const p95=corrections.sort((a,b)=>a-b)[Math.floor(corrections.length*.95)]
 const summary={latency,jitter,loss,dashCount,avg:+(total/corrections.length).toFixed(3),p95:+p95.toFixed(3),peak:+peak.toFixed(3),distance}
 console.log(JSON.stringify(summary))
 assert.ok(distance<.1)
 if(latency<=60)assert.ok(dashCount>=18&&p95<1)
}
