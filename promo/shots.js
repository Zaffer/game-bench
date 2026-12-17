// Run the shipped simulation at 120 Hz. Times below are frames at 60 Hz.
async () => {
const {fresh,create,player,action,tick}=await import('./sim.js')
const {View}=await import('./render.js')
const {takeStrain,pins}=await import('./court.js')
const {pilot}=await import('./regatta.js')
const {rng}=await import('./world.js')
const late={tide:2,west:true,east:true,arms:2,glass:2,coat:2,charms:[0,1,2,0]}
const dawn={...late,depth:1,won:true,lantern:true}
let v,s,cast,view,play,preroll,f,canvas
window.foley=[]
window.shot=(name)=>{
  Math.random=rng(513)
  view=null;play=()=>({});preroll=0
  canvas=document.createElement('canvas');v=new View(canvas)
  function start(width,positions,state={},camera){
    s=create({...fresh(),...state})
    cast=s.players=positions.map(([x,y,face=1.57,zone=0],id)=>({...player(id,s.p,{x,y,zone}),face}))
    view=camera
    window.width=width
  }
  const use=(id=0,cmd='use')=>action(s,cast[id],cmd)
  switch(name){
    case 'lost':
      start(331,[[0,0]],{west:true,tide:1},t=>[223-9*t,-614-2*t])
      break
    case 'edda':
      start(320,[[-169,-151,-1.6],[-215,-181,-1.28]],{},t=>[-129-7*t,-154+3*t])
      preroll=9
      break
    case 'road':
      start(455,[[-119,-97],[-85,-85],[-127,-58],[-60,-48]],{pip:7,follows:true,sighting:2,arms:1})
      play=(t,i)=>({x:-.71,y:-.71,dash:t===48+i*13})
      break
    case 'fox':
      start(338,[[-361,-344,3],[-385,-300,-2]],{arms:1,glass:1,charms:[0,1]},t=>[-402-12*t,-222])
      play=(t,i)=>({x:t<35?-.66:0,y:t<36?-.7:0,hit:!i&&t>=8||t>55,flare:i&&t<54||t===91})
      break
    case 'bell':
      start(319,[[-813,-769,3],[-890,-741,-.8]],{arms:1},t=>[-855,-464+6*t])
      s.mobs=s.mobs.filter(m=>m.zone!==2)
      play=(t,i)=>({use:!i&&t===17})
      break
    case 'chime':
      start(405,[[814,-758,.3],[904,-742,2.9]],{west:true,tide:1},t=>[863,-432+11*t])
      s.mobs=s.mobs.filter(m=>m.zone!==4)
      play=(t,i)=>({use:!i&&t===2&&s.east===0,x:t<63?(i?1:-1)*.66:0,y:t<60?.74:0,flare:t===80})
      break
    case 'cup':
      start(460,[[0,0],[0,0]],dawn)
      use(0,'cup1');use(1,'cupJoin');use(0,'cupStart')
      s.cup.t=0;preroll=151
      play=(t,i,a)=>{const o=pilot(s.cup,a);return {...o,x:o.x+(i?.14:-.12),dash:o.dash&&t> -107+i*9}}
      break
    case 'fishing':
      start(283,[[-32,259]],{pip:3,follows:true},t=>[-10+6*t,139])
      use();cast[0].fish.wait=1.5;preroll=48
      play=t=>({use:t===54})
      break
    case 'duel':
      start(315,[[536,-1317,0,12],[564,-1317,3,12]],late)
      s.mobs=s.mobs.filter(m=>m.zone!==12)
      use(0,'sparOffer');use(1,'sparAccept')
      s.bout.time=-.1
      play=(t,i)=>({x:t<40?(i?-.75:.78):0,hit:i?t===57:t===40})
      break
    case 'ray':
      start(488,[[0,3158,0,20],[16,3158,0,20]],dawn,t=>[Math.max(0,t-2)*24,1843-12*t])
      use()
      Object.assign(cast[0],{x:114,y:3256})
      Object.assign(cast[1],{x:-112,y:3295})
      preroll=127
      play=(t,i)=>({flare:t%40===12,x:!i&&s.mobs.find(m=>m.kind==='ray')?.state==='strike'?-1:0,
        dash:!i&&s.mobs.find(m=>m.kind==='ray')?.state==='strike'&&!cast[0].roll})
      break
    case 'forge':
      start(361,[[-592,-1197,-1.5,11],[-495,-1123,-1.5,11]],late,t=>[-550,-678+9*t])
      s.mobs=s.mobs.filter(m=>m.zone!==11)
      s.press={age:-.05,combat:false,lit:0,ready:0}
      play=(t,i)=>({hit:t===54})
      break
    case 'abbey':
      start(419,[[810,-686,-1.56],[890,-640,3.1],[928,-685,3.4],[746,-657,-.7]],{...late,tide:1,east:false},t=>[850,-424+8*t])
      play=(t,i)=>({x:t<43?(i===2?-.69:i===3?.82:0):0,y:t<24?-.72:0,hit:t>36+i*4,flare:t===3+i*7||t===91})
      break
    case 'boss':
      start(294,[[-15,-1462,1.12,6],[66,-1427,2.57,6]],late,t=>[0,-800+13*t])
      use()
      play=(t,i)=>({x:t<42?(i?.48:-.6):0,y:t<46?.85:0,flare:t===51+i*15||t===108})
      break
    case 'chain':
      start(427,[[-15,-1462,1.12,6],[66,-1427,2.57,6]],late,t=>[0,-785+10*t])
      use()
      const m=s.mobs.find(m=>m.kind==='warden')
      m.freed=0;m.hp=Math.round(m.max*.66)
      takeStrain(s,m,pins[0])
      Object.assign(cast[0],{x:-33,y:-1354,face:3})
      Object.assign(cast[1],{x:44,y:-1344,face:.2})
      play=(t,i)=>({x:!i&&t>65&&t<103?-1:0,hit:i?t>64:t>114,flare:t===52})
      break
    case 'lights':
      start(408,[[5,239,-.42],[61,233,-2.83]],{...dawn,time:10,pip:7,follows:true},t=>[17,142-14*t])
      s.ceremony=0
      break
  }
  f=-preroll
}
window.nextFrames=(count,skip)=>Array.from({length:count},()=>{
  while(true){
    for(let j=0;j<2;j++){
      tick(s,cast.map((a,i)=>play(f,i,a)),1/120)
      for(const e of s.events.splice(0)){
        v.effect(e)
        if(f>=0&&e.type!=='message')foley.push([f,e.type,Math.max(-.85,Math.min(.85,(e.x-v.cx)/220))||0])
      }
    }
    window.camera=view?.(f/60)
    v.draw(s,cast.map(a=>a.id),1/60,{shake:true,zoom:1})
    if(f++>=0&&(f-1)%skip===0)return canvas.toDataURL().split(',')[1]
  }
})
}
