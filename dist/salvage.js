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
