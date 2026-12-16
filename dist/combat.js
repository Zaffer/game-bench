// Simulation and ground marks share the same dimensions and timings.
export const healTime=.65,flareTime=.5,flareCost=32
export const dashTime=p=>p.east?.53:.74
export const impactDelay=.07,counterTime=.19
export const chill=m=>m.slow>0?(m.kind==='warden'?.83:.56):1
export const canCounter=m=>m.action!=='tide'&&(!m.locked||m.action==='sweep')
export const counterWindow=m=>{
 if(!canCounter(m))return false
 const impact=impactDelay*chill(m)
 return m.timer>=impact&&m.timer<counterTime+impact
}
export const reach=m=>m.kind==='warden'?78:m.kind==='maw'?74:m.elite?54:42
export const halfArc=m=>m.action==='claw'?Math.acos(-.1):m.action==='bite'?Math.PI*.45:Math.PI
export const volley=m=>m.kind==='siren'?(m.hp<m.max*.5?3:2):m.elite?1:0
export const shotSpeed=m=>m.kind==='siren'?146:125
export const shotGap=.26,shotRadius=11,shotLife=1.8
export const spokes=m=>m.hp<m.max*.5?12:8
export const rushSpeed=m=>m.kind==='warden'?314:365
export const rushTime=m=>m.kind==='warden'?.42:.32
export const rushRadius=m=>m.kind==='warden'||m.kind==='maw'?35:23
export const diveRadius=36

// The rim of the shell covers the front and sides. Hitting the rear,
// dodging a committed bite or interrupting an attack opens the Angler.
export const shellArc=Math.PI*.56
export const softSide=(m,dir)=>m.state==='stun'||Math.cos(dir-m.face)>-Math.cos(shellArc)
