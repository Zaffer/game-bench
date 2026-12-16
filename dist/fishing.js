import {features,Y} from './world.js'

// Each pier is home to its own shoal. Stored lengths are in centimetres.
export const species=[
 {id:2,name:'Sun bass',place:'Gullhaven',low:17,high:58,colors:'e35c27 ffab31 ffe590 fff9da'},
 {id:18,name:'Lantern ray',place:'Lantern Reach',low:32,high:114,colors:'5651ae 9089eb 7efcdf f9e2ff'},
 {id:19,name:'Rustfin',place:'Widow’s Strand',low:24,high:74,colors:'983641 e45c44 fca866 ffe4b7'},
 {id:20,name:'Glass eel',place:'Salt Garden',low:41,high:130,colors:'11788c 2dbcb6 8deadb d5fcff'}
]
export const indexFish=spot=>species.find(f=>f.id===spot)
export const album=p=>species.filter(f=>p.records[f.id]).length
export function land(p,id,time){
 const fish=indexFish(id),prior=p.records[id]||0
 const precision=Math.max(0,1-time/1.3)
 const length=Math.round(fish.low+(fish.high-fish.low)*(.49*Math.random()+.51*precision))
 const record=length>prior
 const gold=length>fish.high*.86
 const brass=gold?4:2
 p.fish++;p.scrap+=brass
 p.records[id]=Math.max(length,prior)
 return {spot:id,length,record,gold,brass,complete:!prior&&album(p)===4}
}
const pictures=[
 [
 '             1111',
 '          112332111',
 '   1    11123222332111',
 '   21  12232322233333221',
 '    3212333322232323333221',
 '    23233333223332322323321',
 '   132323333233333332332#41',
 '    21323222333333233333441',
 '   21 12333443333333344421',
 '   1    1134444444444441',
 '          1112244444111',
 '             2111111'
 ],
 [
 '             2',
 '           1221',
 '         122321',
 '        1223221',
 '     22222223222114',
 '   22   12222233332221',
 '  2    1223332333332121',
 ' 2    12232332223333#411',
 ' 2       12233222322221',
 '          12222222111',
 '           12223221',
 '             12321',
 '              121',
 '               2'
 ],
 [
 '  21       1 11  1',
 ' 121      12123121',
 ' 1221    12333222221',
 ' 12232112213232133222111',
 '  11332333223221333223221',
 '   11223332233123233323#41',
 '  112321322231223333223331',
 ' 12321 112433334433334441',
 ' 121      11444444444111',
 ' 1          12322111',
 '             1211'
 ],
 [
 '                     44',
 '              12222223',
 '             12233333221',
 '            12334444333#41',
 '  1         12321  111111',
 '  21       12321',
 '  1221    123321',
 '   123221223321',
 '    1233333321',
 '     11222211'
 ]
]
export function drawFish(g,spot,x,y,t,locked=false){
 const n=species.findIndex(f=>f.id===spot)
 if(n<0)return
 const colors=['#101b32',...species[n].colors.split(' ').map(c=>'#'+c)]
 const lines=pictures[n]
 for(let pass=0;pass<2;pass++){
  for(let j=0;j<lines.length;j++){
   const line=lines[j]
   for(let i=0;i<line.length;i++){
    const k=line[i]
    if(k===' ')continue
    const sway=Math.round(Math.sin(t*5+i*.28)*(i<9?(9-i)*.23:0))
    g.fillStyle=pass===0?'#081325':locked?'#32495f':colors[Number(k)||0]
    const a=x+i-14,b=y+j-Math.floor(lines.length/2)+sway
    g.fillRect(a+pass-1,b+pass-1,3-pass*2,3-pass*2)
   }
  }
 }
}
export function fishingLine(g,p,x,y,t,oval){
 const f=p.fish
 const pier=features[f.spot]
 const cast=Math.min(1,f.time/.4)
 const pulling=f.time>=f.wait
 const toX=x+Math.round(pier.x-p.x)+28+p.id*11
 const toY=y+Math.round((pier.y-p.y)*Y)+56+p.id*3
 const fx=Math.round(x+25+(toX-x-25)*cast),fy=Math.round(y-23+(toY-y+23)*cast-24*Math.sin(cast*Math.PI)+Math.sin(t*(pulling?22:4))*(pulling?4:1.5))
 g.strokeStyle='#fff4cfb8';g.lineWidth=1;g.beginPath()
 g.moveTo(x+25,y-23);g.quadraticCurveTo(fx+3,y-14+(pulling?9:0),fx,fy);g.stroke()
 if(cast===1){
   oval(g,fx,fy,4+8*(t%1),'#c7ffffad',Y,1)
   const amt=Math.min(1,Math.max(0,1-(f.wait-f.time)/1.5))
   if(amt>0){
     const fishX=fx+Math.round(43*(1-amt)+6*Math.sin(t*4))
     oval(g,fishX,fy+4,8,'#031f38af',.37)
     if(pulling){
       oval(g,fx,fy,14+5*Math.sin(t*13),'#e4ffed',Y,1.5)
       g.fillStyle='#b1fff4'
       for(let i=0;i<10;i++)g.fillRect(fx+Math.round(Math.cos(i*4.6)*13),fy-Math.round(Math.abs(Math.sin(i+t*7))*13),2,2)
       g.fillStyle='#fff3aa';g.fillRect(fx-2,fy-24,4,10);g.fillRect(fx-2,fy-12,4,3)
     }
   }
 }
 g.fillStyle='#ff6d44';g.fillRect(fx-2,fy-4,4,4)
 g.fillStyle='#ffe8c7';g.fillRect(fx-2,fy-2,4,2)
}
