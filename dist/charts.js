import {ore,features,islands,routes,lamps,below,region} from './world.js'
import {party,colors} from './sim.js'
import {found} from './salvage.js'
import {aligned,links} from './mine.js'
import {course,ports} from './sail.js'

function chartArt(p){
 // A printed coastal survey. Tidal lanes become solid as the sea falls.
 const point=plots.coast
 const text=(x,y,label,color='#ffeecc',size=20)=>'<text x="'+x+'" y="'+y+'" fill="'+color+'" stroke="#081320" stroke-width="4" paint-order="stroke" stroke-linejoin="round" text-anchor="middle" font-size="'+size+'">'+label+'</text>'
 let art='<rect width="660" height="476" fill="#0c273b"/>'
 for(let i=0;i<26;i++)art+='<path d="M0 '+i*30+'h660M'+i*30+' 0v476" stroke="#173448"/>'
 art+='<path d="M12 12H648V464H12Z" fill="none" stroke="#bc975f70"/>'
 for(let i=0;i<48;i++){
   const x=25+i*159%593,y=30+i*87%410
   art+='<path d="M'+x+' '+y+'q5 5 10 0q5 5 10 0m-17 5q4 4 8 0q4 4 8 0" stroke="#285064" fill="none"/>'
 }
 art+='<g transform="translate(65 73)" fill="none" stroke="#d4b06e"><circle r="28"/><circle r="23"/>'
 for(let i=0;i<8;i++)art+='<g transform="rotate('+i*45+')"><path d="M-6 0 0 -'+(i%2?19:34)+' 6 0Z" fill="#193144"/><path d="M0 0 0 -'+(i%2?18:33)+' 5 0Z" fill="#d4b06e"/></g>'
 art+='</g>'+text(65,34,'N','#ffd993',14)
 for(const r of routes){
  if(below(r))continue
  const [x,y]=point(r.x,r.y),flood=p.tide<r.level
  art+='<path d="M'+x+' '+y+'l'+r.dx*.235+' '+r.dy*.19+'" stroke="'+(flood?'#418199':'#817754')+'" stroke-width="'+(flood?4:13)+'" '+(flood?'stroke-dasharray="5 6"':'')+'/>'
 }
 for(let i=0;i<13;i++){
  const [u,v,r,name,z]=islands[i],[x,y]=point(u,v)
  const flood=(i===5&&!p.tide)||(i===6||i>10)&&p.tide<2
  let pts=[]
  for(let j=0;j<28;j++){
   const a=j*Math.PI/14,dr=r*(1+.08*Math.sin(i+j*1.6)+.03*Math.cos(j*4.1))
   pts.push(point(u+dr*Math.cos(a),v+dr*Math.sin(a)).map(Math.round).join(','))
  }
  art+='<polygon points="'+pts.join(' ')+'" fill="'+(flood?'#123448':['#3d6b51','#974f36','#2e6e6d','#344155',,,,,'#3d7761','#804642'][z])+'" stroke="'+(flood?'#3a6578':'#bfb176')+'" stroke-width="2"/>'
 }
 // Defer lettering to keep the outer coast from covering its neighbours.
 for(let i=0;i<13;i++){
  const [u,v,r,name]=islands[i],[x,y]=point(u,v)
  const flood=i===5&&!p.tide||(i===6||i>10)&&p.tide<2
  const labels=[[330,305],[222,314],[119,154],[438,314],[541,154],[330,235],[330,42],[222,453],[438,453],[77,341],[583,341],[185,78],[475,78]]
  const [tx,ty]=labels[i]
  art+=text(tx,ty,i===11?'West Narrows':i===12?'East Narrows':name,flood?'#9cc3d1':'#fff1d0',i===0?23:21)
  if(i===11&&!flood)art+=text(tx+31,ty+51,'Foundry','#ffb467',18)
  if(i===12&&!flood)art+=text(tx-31,ty+51,'Duels','#ffbcde',18)
  if(i===2||i===4){
   const on=i===2?p.west:p.east
   art+=text(x,y+17,on?'Bell lit':'Bell',on?'#90ffe2':'#ffce79',19)
  }
  if(i===6)art+=text(x,y+28,p.won?'Echo':'Anchor','#ffc267',19)
  if(i===5&&p.tide&&!p.won)art+=text(x+54,y-42,p.tow===3?'Tied':'Ferry','#ffd993',18)
  if(i===9)art+=text(x,y+17,'Cave','#8cfff3',18)
  if(i===0)art+=text(x+48,y+3,'Forge','#ffd38d',18)+text(x,y+55,'Pier','#aee7e1',18)
 }
 for(let f of features)if(f.type==='chest'&&!p.open.includes(f.id)&&(found(p,7)||p.visited.includes(region(f.x,f.y)))){
   const [x,y]=point(f.x,f.y)
   art+='<g class="symbol" transform="translate('+x+' '+y+')" stroke-linejoin="round" stroke="#130d1e"><path d="M-11 8V-4Q-11-9-7-9H7Q11-9 11-4V8Z" fill="#e9a74c" stroke-width="3"/><path d="M-9-4V-7H9V-4Z" fill="#fce7a1" stroke="none"/><path d="M-10-1H10M-5-8V8M5-8V8" stroke-width="2"/><rect x="-2" y="-2" width="4" height="4" fill="#ffebac"/></g>'
 }
 return art
}
const plots={
 coast:(x,y)=>[330+x*.235,341+y*.19],
 cave:(x,y)=>[330+x*.424,229+(y+4000)*.224],
 south:(x,y)=>[330+.127*x,34+.103*y]
}
function crewPins(s,id,zone){
 let art=''
 for(const b of party(s).sort((a,b)=>(a.id===id)-(b.id===id))){
   if(zone==='cave'?!below(b):zone==='south'?b.y<0:below(b)||b.y>680)continue
   const [x,y]=plots[zone](b.x,b.y)
   art+='<g transform="translate('+Math.round(x)+' '+Math.round(y)+') rotate('+Math.round(b.face*180/Math.PI)+')"><path d="M14 0-10-10-6 0-10 10Z" stroke="#02111d" stroke-width="5"/><path d="M14 0-10-10-6 0-10 10Z" fill="'+colors[b.id]+'" stroke="white" stroke-width="1.4"/></g>'
 }
 return art
}
const survey=(p,c)=>[p.tide,p.tow,p.open.length,p.visited.length,p.gems,p.won,...p.beams,c?.phase].join('-')
export function chart(s,id=0,south=false){
 const zone=south?'south':below(s.players[id])?'cave':'coast'
 const name=south?'Outer sea chart':zone==='cave'?'Survey of the Lensworks':'Map of the crossing'
 const art=south?outerChart(s,s.players[id]):zone==='cave'?caveChart(s):chartArt(s.p)
 return '<svg class="chart" viewBox="0 0 660 476" style="width:100%;height:auto" aria-label="'+name+'" data-keeper="'+id+'" data-chart="'+zone+'" data-landmarks="'+survey(s.p,s.cup)+'">'+art+'<g class="pins">'+crewPins(s,id,zone)+'</g></svg>'
}

// Personal charts stay open while other keepers explore. Refresh the
// background only when discoveries change. Move just the arrows otherwise.
let last=0
export function updateCharts(s,t){
 if(t-last<100)return
 last=t
 for(const map of document.querySelectorAll('svg[data-chart]')){
   const {chart:zone,keeper,landmarks}=map.dataset,id=Number(keeper)
   if(!s.players[id])continue
   if(landmarks!==survey(s.p,s.cup)){
     map.outerHTML=chart(s,id,zone==='south')
     continue
   }
   const pins=map.querySelector('.pins'),drawing=crewPins(s,id,zone)
   if(pins.previous!==drawing){
     pins.innerHTML=drawing
     pins.previous=drawing
   }
 }
}

function outerChart(s,a){
 const pt=plots.south
 const label=(x,y,v,c='#fff1cc',size=18)=>'<text x="'+x+'" y="'+y+'" fill="'+c+'" paint-order="stroke" stroke-width="4" stroke="#061c2d" text-anchor="middle" font-size="'+size+'">'+v+'</text>'
 let art='<rect width="660" height="476" fill="#0a2b41"/>'
 for(let i=0;i<24;i++)art+='<path d="M0 '+i*34+'h660M'+i*34+' 0v476" stroke="#143952"/>'
 for(let j=0;j<70;j++){
   const x=32+(j*593)%594,y=29+j*67%418
   art+='<path d="M'+x+' '+y+'q4 5 8 0q4 5 8 0m-14 4q4 4 8 0q4 4 8 0" stroke="#305970" fill="none"/>'
 }
 art+='<path d="M13 12H647V464H13Z" stroke="#b39360" fill="none"/>'
 art+='<path d="M55 52L42 89L55 80L68 89Z" stroke="#e7bc79" fill="#d69444"/>'+label(55,44,'N')
 const to=course(s.p,a)
 if(a.boat)art+='<path d="M'+pt(a.x,a.y)+'L'+pt(to.x,to.y)+'" stroke-dasharray="6 6" stroke="#fbc978" stroke-width="2"/>'
 const selected=h=>h===to&&(a.boat||a.course!=null)
 for(const i of [7,8,0,18,19,20,21,22]){
   const [u,v,r,name,z]=islands[i]
   const pts=[]
   for(let j=0;j<28;j++){
     const d=r*(.97+Math.cos(j*13+i*137)*.085+Math.sin(3*j)*.075)
     pts.push(pt(u+Math.cos(j*Math.PI/14)*d,v+Math.sin(j*Math.PI/14)*d).map(Math.round).join(','))
   }
   const color=z===5?'#edb97a':z===6?'#bd733e':z===7?'#3d588b':'#427563'
   art+='<polygon points="'+pts.join(' ')+'" fill="'+color+'" stroke="#f6d484" stroke-width="1.4"/>'
 }
 for(const h of ports){
   const [x,y]=pt(h.x,h.y)
   const active=selected(h)
   const u=h.zone?y-h.r*.1-9:y+33
   art+=label(x,u,h.name,active?'#ffcc67':'#fff3d2',active?21:19)
   if(h.zone&&s.p.visited.includes(h.zone))art+=label(x,y+h.r*.1+19,'Landed','#9ffff3',14)
   if(active)art+='<ellipse cx="'+x+'" cy="'+y+'" rx="'+(h.zone?h.r*.13+6:28)+'" ry="'+(h.zone?h.r*.1+6:14)+'" stroke="#ffbf42" stroke-width="2" fill="none"/>'
 }
 return art
}

// Underground, the drawn survey shows where the crew has directed light.
// Keep chamber names outside the rooms to leave space for moving players.
function caveChart(s){
 const pt=(x,y)=>plots.cave(x,y).map(Math.round)
 const paper='#100f21',ink='#ffe6b2',flame='#ffce72',light='#85fbed'
 const text=(x,y,t,c=ink,size=23)=>'<text text-anchor="middle" stroke-linejoin="round" paint-order="stroke" stroke="'+paper+'" stroke-width="5" fill="'+c+'" x="'+x+'" y="'+y+'" font-size="'+size+'">'+t+'</text>'
 let art='<rect width="660" height="476" fill="'+paper+'"/>'
 art+='<path d="M10 10H650V466H10Z" stroke="#bc9b76" opacity=".45" fill="none"/>'
 for(let j=0;j<22;j++)art+='<path d="M0 '+j*33+'h660M'+j*33+' 0v476" stroke="#302540" opacity=".57"/>'
 for(let j=0;j<54;j++){
   const x=22+j*119%602,y=26+j*83%427
   art+='<path d="M'+x+' '+y+'l5-7m0 7l5-7m0 7l5-7" stroke="#382956" stroke-width="2"/>'
 }
 const tracks=routes.filter(below).map(r=>'M'+pt(r.x,r.y)+'L'+pt(r.x+r.dx,r.y+r.dy)).join('')
 const rooms=islands.slice(13,18).map(([x,y,r],i)=>{
   let pts=[]
   for(let j=0;j<34;j++){
     const a=Math.PI*j/17,R=r*(1+.07*Math.sin(3*j+i)+.046*Math.cos(1.7*j*i))
     pts.push(pt(x+Math.cos(a)*R,y+Math.sin(a)*R))
   }
   return 'M'+pts.join('L')+'Z'
 }).join('')
 for(const [c,w] of [['#433051',39],['#bd8dbb',28],['#392d56',23]]){
   art+='<path d="'+tracks+'" stroke="'+c+'" stroke-width="'+w+'"/>'
   art+='<path d="'+rooms+'" fill="'+c+'" stroke="'+c+'" stroke-linejoin="round" stroke-width="'+(w-23)+'"/>'
 }
 art+='<path d="'+tracks+'" stroke="#836580" stroke-dasharray="6 6" stroke-width="2"/>'
 // Salt crystals in the margin echo the walls of the actual cave.
 for(const [x,y,sign] of [[72,81,1],[578,422,-1],[236,105,-1],[434,306,1]]){
   art+='<g transform="translate('+x+' '+y+') scale('+sign+' 1)" stroke="#9771c3" fill="#463875" stroke-linejoin="round"><path d="M-3 0L-10-27L-4-41L5-29L8 0ZM-12 1L-24-13L-24-22L-14-18L-7 1ZM9 0L15-20L24-25L22-12L13 0Z"/><path d="M-4-40L2-25L3-3M-22-20L-16-13M22-23L17-12" fill="none"/></g>'
 }
 art+='<g fill="none" stroke="#6eb0c6" stroke-width="2"><ellipse cx="330" cy="68" rx="88" ry="37" fill="#183c54"/><ellipse cx="330" cy="68" rx="67" ry="25" stroke-dasharray="13 11"/><ellipse cx="330" cy="68" rx="21" ry="9"/></g>'
 const open=links(s.p)===4
 art+='<path d="M310 135h40" stroke="'+(open?light:'#ff9868')+'" stroke-width="6" '+(open?'stroke-dasharray="6 5"':'')+'/>'
 art+=text(531,73,islands[17][3])+text(405,139,open?'Open':'Sealed',open?light:'#ffa68b',19)
 art+=text(134,187,islands[16][3])
 art+=text(130,377,islands[14][3])+text(530,377,islands[15][3])
 art+=text(332,462,islands[13][3])
 art+='<path d="M319 411V435M341 411V435M319 415H341M319 423H341M319 431H341" stroke="#daaa85" stroke-width="3"/>'
 for(const [i,f] of lamps.entries()){
   const [x,y]=pt(f.x,f.y)
   const dir=s.p.beams[i]*90
   const visible=i===0||i===3||aligned(s.p,i===1?0:3)
   const color=aligned(s.p,i)?light:visible?flame:'#937aaa'
   const length=aligned(s.p,i)?i===0||i===3?34:46:21
   art+='<g transform="translate('+x+' '+y+') rotate('+dir+')" fill="'+color+'"><path d="M0 0H'+length+'" stroke="'+color+'" stroke-width="4"/><path d="M'+length+' 0l-8 6v-12z"/><circle r="8" stroke="#190e31" stroke-width="3"/></g>'
 }
 art+='<path d="M330 167l10 12-10 12-10-12z" fill="'+(open?light:'#997bad')+'" stroke="'+paper+'" stroke-width="3"/>'
 if(found(s.p,5))for(const [i,f] of ore.entries()){
   if(s.p.gems&1<<i)continue
   const [x,y]=pt(f.x,f.y),color=i?'#b6faff':flame
   art+='<path d="M'+x+' '+y+'v-40" stroke="'+color+'" stroke-dasharray="4 3" stroke-width="2"/>'
   art+=text(x,y-50,i?'Moonstone':'Sunstone',color,21)
   art+='<g class="symbol" transform="translate('+x+' '+y+')"><path d="M0 -18L14 0L0 18L-14 0Z" fill="'+color+'" stroke="#150c26" stroke-width="4"/><path d="M0 -13L8 0H-9Z" fill="#fffce4"/><path d="M0 0H10L0 12Z" fill="'+(i?'#4092ba':'#d2783e')+'"/></g>'
 }
 return art
}
