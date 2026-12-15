import {id,makePlayer,makeGame,command,freePoint} from './game.js'
async function pack(desc){
 let bytes=new Uint8Array(await new Response(new Blob([JSON.stringify(desc)]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer())
 return 'EV1-'+btoa(String.fromCharCode(...bytes))
}
async function unpack(code,type){
 try{
 if(!code.startsWith('EV1-')||code.length>16000)throw Error()
 let bytes=Uint8Array.from(atob(code.slice(4)),c=>c.charCodeAt(0))
 let desc=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'))).json()
 if(desc.type==type&&typeof desc.sdp=='string')return desc
 }catch{}
 throw Error('Invalid '+(type=='offer'?'invitation':'reply')+' code')
}
export function network(api){
 let guest=false,pending=null,peers=[],shared=null,seq=0,serial=0
 const send=(peer,data)=>{
 if(peer.dc.readyState=='open'&&peer.dc.bufferedAmount<64000)peer.dc.send(JSON.stringify(data))
 }
 function remove(peer){
 if(peer.closed)return
 peer.closed=true;peer.pc.close()
 if(pending==peer)pending=null
 if(!peers.includes(peer))return
 peers=peers.filter(p=>p!=peer)
 if(guest){guest=false;api.restore();shared=null}
 else api.game().players=api.game().players.filter(p=>p.slot!=peer.slot)
 api.notice('Friend disconnected')
 }
 function bind(peer,dc){
 peer.dc=dc
 dc.onopen=()=>{
 if(peer.closed)return
 if(pending===peer)pending=null
 peer.last=performance.now()
 if(peer.host){
 const g=api.game()
 let slot=[1,2,3].find(i=>!g.players.some(p=>p.slot==i))
 if(slot==null){remove(peer);return}
 let p=makePlayer(slot,g.players[0].x,g.players[0].y)
 p.hp=g.players[0].hp||100;p.remote=true;peer.slot=slot;g.players.push(p)
 }else guest=true
 peers.push(peer)
 api.online()
 }
 dc.onclose=()=>remove(peer)
 dc.onmessage=e=>{
 try{
 if(typeof e.data!='string'||e.data.length>65535)return
 let data=JSON.parse(e.data)
 if(peer.host){
 let g=api.game(),p=g.players.find(p=>p.slot==peer.slot)
 if(!p)return
 if(data.input){
 const i=data.input,t=peer.input||{}
 const axis=n=>Number.isFinite(n)?Math.max(-1,Math.min(1,n)):0
 // Preserve an attack tap when two input packets arrive between host frames.
 peer.cut=!!(peer.cut||i.atk);peer.shot=!!(peer.shot||i.bow)
 let next={x:axis(i.x),y:axis(i.y),atk:peer.cut,bow:peer.shot}
 if(i.aim)next.aim={x:axis(i.aim.x),y:axis(i.aim.y)}
 for(let k of ['act','pulse','heal','roll'])next[k]=!!(t[k]||i[k])
 peer.input=next;peer.last=performance.now();peer.serial=Number(data.serial)||0
 }
 if(['forge','brew','cook','respec','skill','catch','train','song','revisit','rematch','goal'].includes(data.cmd)){
 command(g,p,data.cmd,data.arg)
 peer.refresh=true
 }
 }else if(data.world){
 const a=data.world
 if(!shared)shared=makeGame(a.s)
 let previous=shared.t
 Object.assign(shared,a)
 peer.slot=data.slot
 api.receive(shared,data.slot,previous,data.ack||0)
 if(data.menu)api.screen(data.menu)
 else if(data.refresh)api.refresh()
 }else if(data.note)api.notice(String(data.note).slice(0,130))
 else if(data.menu)api.screen(data.menu)
 else if(data.refresh)api.refresh()
 }catch{}
 }
 }
 function create(host){
 if(pending)remove(pending)
 const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]})
 let peer=pending={pc,host,slot:-1}
 pc.onconnectionstatechange=()=>{
 if(['closed','failed'].includes(pc.connectionState)){
 if(!peers.includes(peer)&&!peer.closed)api.notice('Connection failed. Try another network.')
 remove(peer)
 }
 }
 if(host)bind(peer,pc.createDataChannel(id+'party',{ordered:true}))
 else pc.ondatachannel=e=>{if(e.channel.label==id+'party')bind(peer,e.channel)}
 return peer
 }
 async function local(p,desc){
 await p.pc.setLocalDescription(desc)
 if(p.pc.iceGatheringState!=='complete')await new Promise(resolve=>{
 p.pc.onicegatheringstatechange=()=>{if(p.pc.iceGatheringState==='complete')resolve()}
 setTimeout(resolve,3200)
 })
 if(p.closed)throw Error('Invitation cancelled')
 return pack(p.pc.localDescription)
 }
 return {
 get live(){return !!peers.length},get guest(){return guest},
 invite:async()=>{let p=create(true);return local(p,await p.pc.createOffer())},
 accept:async code=>{
 if(!pending?.host)throw Error('Create an invitation first')
 await pending.pc.setRemoteDescription(await unpack(code,'answer'))
 },
 join:async code=>{
 let desc=await unpack(code,'offer'),p=create(false);await p.pc.setRemoteDescription(desc)
 return local(p,await p.pc.createAnswer())
 },
 input(i){if(guest&&peers[0])send(peers[0],{input:i,serial:++serial});return serial},
 command(cmd,arg){if(guest)send(peers[0],{cmd,arg})},
 read(inputs){
 for(let p of peers)if(p.host&&p.input&&performance.now()-p.last<270){
 inputs[p.slot]=p.input;p.ack=p.serial;p.cut=p.shot=false
 p.input={...p.input,roll:false,act:false,pulse:false,heal:false}
 }
 },
 snapshot(g,t){
 if(guest||!peers.length||t<seq+31)return
 seq=t
 const {s,players,foes,fx,fox,t:time,event,shots,shake}=g
 const world={s,players,foes,fox,t:time,event,shots,shake,fx:fx.slice(-54)}
 for(let p of peers){
 if(p.dc.bufferedAmount>47000||p.dc.readyState!='open')continue
 let state={...world}
 let member=players.find(a=>a.slot==p.slot)
 const close=a=>Math.abs(a.x-member.x)<1100&&Math.abs(a.y-member.y)<980
 state.foes=foes.filter(close).slice(-44)
 state.shots=shots.filter(close).slice(-115)
 state.fx=state.fx.filter(close)
 const data={world:state,slot:p.slot,menu:p.menu,ack:p.ack,refresh:p.refresh}
 let msg=JSON.stringify(data,(_,x)=>typeof x=='number'?Math.round(x*1000)/1000:x)
 if(msg.length>60000){state.fx=[];state.shots=state.shots.slice(0,60);msg=JSON.stringify(data)}
 if(msg.length<64000){p.dc.send(msg);p.menu=null;p.refresh=false}
 }
 },
 broadcast(data,slot){if(!guest)for(let p of peers)if(slot==null||p.slot==slot){if(data.menu)p.menu=data.menu;else send(p,data)}},
 disconnect(){for(let p of [...peers])remove(p);if(pending)remove(pending)}
 }
}
