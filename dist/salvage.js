// Wreck boxes keep their original feature IDs so journeys started before the
// wheelhouse opened still contain every piece the crew brought home.
import {features} from './world.js'

export const boxes=features.filter(f=>f.type==='chest')
export const finds=[
 {name:'Red mitten',place:'Foxwood',brass:4,grant:'2 tidewort',
  line:'Lio learned to knit in a gale. She counted my thumb twice. She kept the spare one for luck.'},
 {name:'Silver whistle',place:'The Wash',brass:4,grant:'Pip recovers faster',
  line:'Two short blasts meant a child was lost in the fog. We tried it once on a clear day. Edda still came running.'},
 {name:'Enamel mug',place:'The Breakwater',brass:2,grant:'Quicker sips',
  line:'Tea to the chip for me. To the brim for Lio. On her first day at the helm she took it black, like Edda.'},
 {name:'Our first summer',place:'Lantern Reach',brass:3,grant:'A story from Lio at the pier',
  line:'Edda paid the painter in fresh mackerel. Lio stood on a box so we’d look the same height.'},
 {name:'Toy ferry',place:'Widow’s Strand',brass:2,grant:'Boat boost recharges faster',
  line:'Lio carved the hull. I supplied two buttons for wheels. Edda made us sew them back on her coat.'},
 {name:'Tin lantern',place:'Cinder Hollow',brass:3,grant:'Gems on the cave chart',
  line:'Mara punched the night sky into the shade. Down in the mine we’d put out the other lamps to see the stars.'},
 {name:'Salt daisies',place:'Salt Garden',brass:2,grant:'Flasks heal 6 more',
  line:'You can press these in a book all winter. A drop of seawater on the stem and they open right up.'},
 {name:'Brass spyglass',place:'West Narrows',brass:3,grant:'All caches on the chart',
  line:'Edda said the scratch spoiled it, so we could play lookout. Took us years to realise it was a hair.'},
 {name:'Edda’s portrait',place:'East Narrows',brass:7,grant:'A name on the back',
  line:'“Edda Vale, first captain.” The little round frame is cut from a porthole. There’s still salt in the hinge.'}
]
export const found=(p,i)=>p.open?.includes(boxes[i].id)
export const cabinBits=p=>boxes.reduce((n,_,i)=>found(p,i)?n|1<<i:n,0)
export const hasAnchor=p=>p.open.length===boxes.length
export function salvage(s,a,f){
 const p=s.p,i=boxes.indexOf(f)
 if(i===-1||found(p,i))return
 const v=finds[i]
 p.open.push(f.id)
 p.scrap+=v.brass
 if(i===0)p.herbs+=2
 if(i===1)s.fox.recover=Math.min(s.fox.recover,30)
 s.events.push({type:'find',x:f.x,y:f.y,player:a.id,index:i,count:p.open.length})
}

// Enamel on the lid and a brass strap with a ferryman's star. Leaving
// the chest in the world also keeps its small footprint visible.
const trim={
 '#':'#161326',n:'#233044',u:'#295571',d:'#38546a',c:'#43a7ac',l:'#96e7cb',
 f:'#fef9d7',y:'#ffe883',g:'#eca44b',o:'#b46f39',r:'#64333a',w:'#864d37',b:'#45253a',
 k:'#201927',m:'#bd7356',a:'#5b3643'
}
const shut=`       ###############
     ##yyggccccccyygyy##
   ##yfglcccccclyygcgygo#
  #yffglcllllllyyglcggooo#
 #ffygfcclllclyyglggorooor#
#yfyyggggggggyyyggornnuuug#
#gglocccclllgygocrnndduugg#
#ygoocccccccggocornuuudugg#
#ggouunuuuuuggoounccudnngg#
#ogoygggfgyyogogggoooggggg#
#rrrrooyfgoorrrrrrroorrrrg#`
const lifted=`       #################
      #ggggggggggggggggy#
      #grooorrrooggoorog#
      #goabbbaabbbbbaorg#
      #grabbakbbbbbbbbrg#
      #grbbbbbbbabbbabrg#
      #orrrraaaaarababro#
      #rrrrrrrrrrrrrrrrr#
      #rbbbbbbbbbbbbbbgg#
     #rkkkkkkkkkkkkkkggg#
   ##rkkkkkkkkkkkkkkggor#
  #grkkkkkkkkkkkkkggoroor#
 #grkkkkkkkkkkkkkggoroooor#
#ggggggggggggggggorrrrrrrr#
#rrrrrrrrrrrrrrrrrrrrrrrrr#`
const body=`#yggwwogygoowwggomwoorrrgo#
#yggwmwogoowmmggomwwoorrgo#
#ggowwwbrbrwwwggowwwwwwrgo#
#ggorrrrrrrrrrygorrrrrrrgo#
#ogowmmwwwmwmmggowwwworgo#
#ggowwwwwwwwwwggowwrrgoo#
#ggorrrrrrrrrrggrrrgoo##
#gfgygggggggggygygoo##
#roogooooooooororo##
 #################`
const cases=[]
function paint(open){
 const canvas=document.createElement('canvas')
 canvas.width=27
 const lines=((open?lifted:shut)+'\n'+body).split('\n')
 canvas.height=lines.length
 const g=canvas.getContext('2d')
 for(const [j,row] of lines.entries())for(let i=0;i<row.length;i++){
   if(row[i]===' ')continue
   g.fillStyle=trim[row[i]]
   g.fillRect(i,j,1,1)
 }
 return canvas
}
export function chest(g,x,y,t,open,glow){
 const i=+open
 const img=cases[i]??=paint(open)
 if(open){
   g.drawImage(img,x-13,y-img.height)
   return
 }
 const beat=Math.sin(t*3.7+x)
 glow(g,x,y-10,28,'255,179,57',.33+.08*beat)
 g.drawImage(img,x-13,y-img.height)
 // A moving glint across the lid, visible against dark and light sand.
 const phase=(t*1.3+x*.3+500)%2
 const u=x+(phase<1?-8:3),v=y-(phase<1?17:13)
 const r=Math.round(Math.pow(Math.abs(Math.sin(Math.PI*phase)),5)*4)
 if(r){
   glow(g,u,v,10,'255,246,167',.68)
   g.fillStyle='#ffffd8';g.fillRect(u,v-r,1,r*2+1);g.fillRect(u-r,v,r*2+1,1)
 }
}
