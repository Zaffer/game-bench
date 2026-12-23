import {joinRoom,selfId} from './rtc/torrent.js'
export function connect(code,ship,receive){
 const guest=!!code
 code=code||Array.from(crypto.getRandomValues(new Uint8Array(6)),v=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[v%32]).join('')
 const key='wakefall:'+code,peers={},local={},ids=[],inputs={},ships={}
 let room,sendRemote,closed=false
 const bc=new BroadcastChannel(key)
 const send=(data,to=ids)=>{
  for(let id of (Array.isArray(to)?to:[to])){
   if(local[id]?.readyState==='open'){
    if(local[id].bufferedAmount<256000||data.type!=='state')local[id].send(JSON.stringify(data))
   }else sendRemote?.(data,id).catch(()=>{})
  }
 }
 function onMessage(data,id){
  if(closed||!data||typeof data!=='object')return
  if(!guest&&data.type==='join'&&ids.length<3&&!ids.includes(id)){
   let b=data.ship
   if(!Array.isArray(b?.mods)||b.mods.length!==5||!b.mods.every(v=>Number.isInteger(v)&&v>=0&&v<=4)||![0,1,2].includes(b.weapon))return
   ids.push(id);ships[id]=b;send({type:'accepted'},id)
  }
  if(guest&&data.type==='accepted'&&!ids.length)ids.push(id)
  if(!ids.includes(id))return
  if(!guest&&data.type==='input'){
   let v=data.input
   if(v&&[v.x,v.y,v.aim??0].every(Number.isFinite))inputs[id]=v
  }else if(guest)receive(data,id)
 }
 function lost(id){
  if(closed||!ids.includes(id))return
  ids.splice(ids.indexOf(id),1);delete inputs[id];delete ships[id];receive({type:'left'},id)
 }
 function link(id,channel){
  local[id]=channel
  channel.onopen=()=>{if(guest)send({type:'join',ship},id)}
  channel.onmessage=e=>onMessage(JSON.parse(e.data),id)
  channel.onclose=()=>lost(id)
 }
 function signal(data,to){if(!closed)bc.postMessage({data,to,id:selfId})}
 bc.onmessage=async ({data:{data,to,id}})=>{
  if(closed||to&&to!==selfId)return
  if(!guest&&data==='hello'&&!peers[id]&&ids.length<3){
   let pc=peer(id);link(id,pc.createDataChannel(key))
   await pc.setLocalDescription(await pc.createOffer());signal(pc.localDescription.toJSON(),id)
  }else if(guest&&data.type==='offer'&&!ids.length){
   let pc=peer(id);pc.ondatachannel=e=>link(id,e.channel)
   await pc.setRemoteDescription(data);await pc.setLocalDescription(await pc.createAnswer());signal(pc.localDescription.toJSON(),id)
  }else if(data.type==='answer')await peers[id]?.setRemoteDescription(data)
  else if(data.candidate)await peers[id]?.addIceCandidate(data)
 }
 function peer(id){
  let pc=peers[id]=new RTCPeerConnection()
  pc.onicecandidate=({candidate})=>{if(candidate)signal(candidate.toJSON(),id)}
  return pc
 }
 if(guest)signal('hello')
 const timer=setTimeout(()=>{
  if(closed||guest&&ids.length)return
  room=joinRoom({appId:'wakefall:wing',password:key},key)
  const [tx,rx]=room.makeAction('wakefall:msg')
  sendRemote=tx;rx(onMessage)
  room.onPeerJoin(id=>{if(guest&&!local[id])send({type:'join',ship},id)})
  room.onPeerLeave(id=>{if(!local[id])lost(id)})
 },1500)
 function close(){
  closed=true;clearTimeout(timer);bc.close();room?.leave()
  for(let pc of Object.values(peers))pc.close()
 }
 return {ids,ships,inputs,send,close,code}
}
