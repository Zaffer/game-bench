// The pattern belongs to the crew, the worn set to one seat. The charge
// and ownership change happen in one host action, including in split view.
import {D} from './world.js'
export const patterns=[
 {name:'Lightkeeper',price:0},
 {name:'Moonpool',price:8,colours:'1d174a 26285e 344897 6f83f9 b4edff',mist:'#a7deff',
  clasp:'..pp\n.p\npp..y\npp\n.pp..p\n..ppp',
  seal:`......wwww
....wwppppp...y
...wpppp......w
..wppp.......ywy
.wppp.........y
.wppp
wppp......y
wppp.....ywy
wppp......y
.wppp
.wppp.........p
..wppp.......pp
...wpppp...ppp
....wpppppppp
......wwwww`},
 {name:'Briar rose',price:11,colours:'501b45 98244e e13a6a ff8a87 ffe3ce',mist:'#ffc4d8',
  clasp:'.pp.pp\npppypyp\n.ppypp\n..ppp\n...p',
  seal:`.yy.........yy
.yyy.......yyy
..yy..aaa..yy
....aaPPPaa
...aPPwwwPPa
..aPPwwapwwPa
..aPwappawwPa
..aPwaaaawPPa
...aPPwwwPPa
....aaPPPaa
..yy..aya..yy
.yyyy..y..yyyy
....yy.y.yy
......yyy
.......y`},
 {name:'Kingfisher',price:12,colours:'102e4b 104474 1976a7 38c5d1 c6ffec',mist:'#61e5ff',
  clasp:'.....p\np...pp\n.ppppp\n..pyp\n..p\n.p',
  seal:`..............w
.............ww
...........www
..........wwww
.........wwww
yy......wwwww
.yyy...wwwwww
..www.wwwwww
...wwwwwwww.aa
....wwwwwwawwyy
.....yyyyyww
......ygyy
.....yyy
...yyy
..yy`},
 {name:'Foxfire',price:14,colours:'63223e a23926 dc6425 ff9e38 fff0a5',mist:'#ffbd67',
  clasp:'p.....p\nppy.ypp\n.pypyp\n..ppp\n...a',
  seal:`w.............w
ww...........ww
wyw.........wyw
wayw.......wyaw
wayyyyyyyyyyyaw
.yyggyyyyyggyy
.yggiigyyiiggy
wwy##yyyyy##yww
.wwwyyyyyyywww
..wwwyyyyywww
...wwwyyywww
....wwaaaww
.....wwaww
......www`},
 {name:'Crown of stars',price:0,colours:'301832 542358 843e9e c984db ffe28d',mist:'#ecc1ff',
  clasp:'...p\n..ppp\npppyppp\n..ppp\n...p',
  seal:`.......w
..p....w....p
.......w
......ywy
......ywy
.....yywyy
...yyywwwyyy
wwwwwwwwwwwwwww
...yyywwwyyy
.....yywyy
......ywy
......ywy
..p....w....p
.......w
.......w`,requires:'Find all five keepsakes',earned:p=>(p.relics&31)===31},
 {name:'Pennant of dawn',price:0,colours:'32325d 566c89 8abdd1 e4ffff fff4ca',mist:'#ffeb95',
  clasp:'...y\n..ypy\n.yywyy\n..yny\n..yyy',
  seal:`.......g
......gyg
.....gyyyg
....gyyyg
.ogggggggggggo
..gyyyyyyyygg
...ggyyyyggg
....ggyyggg
.....ggggg
.......g
.....ggggg
......ggg
...ggggggggg
..ggyyyyyyygg
..ggggggggggg`,requires:'Win the Lantern Cup',earned:p=>p.cups>0},
 {name:'Three Tides',price:0,colours:'142639 134353 128679 80d982 ffd15a',mist:'#ffe052',
  clasp:'..y\n.yyy\nyyayy\n.yyy\n..y',
  seal:`.......g
......gog
.....goyog
....goyyyog
...goyyyyyog
..goyyywyyyog
.goyyywwwyyyog
goyyywwwwwyyyog
.goyyywwwyyyog
..goyyywyyyog
...goyyyyyog
....goyyyog
.....goyog
......gog
.......g`,requires:'Beat all three card players',earned:p=>p.won&&!!p.cards?.wins.every(Boolean)}
]
export const fabrics=patterns.map((_,i)=>'tailor'+i)
export const available=(p,i)=>i===0||!!(patterns[i]?.earned?.(p)??(p.cloth&1<<i))
export const fabric=(p,id)=>p.dress?.[id]||0
export function tailorReason(p,a,i){
 if(!patterns[i])return 'Unavailable'
 if(available(p,i))return null
 if(!p.won)return 'The sail loft opens when the ferry comes home.'
 if(patterns[i].requires)return patterns[i].requires
 if(a.boat||D(a,{x:0,y:0})>320)return 'Return to Gullhaven to buy cloth.'
 if(patterns[i].price>p.scrap)return 'Not enough brass.'
 return null
}
export function outfit(s,a,cmd){
 const p=s.p,i=fabrics.indexOf(cmd)
 const reason=tailorReason(p,a,i)
 if(reason){
   s.events.push({type:'message',x:a.x,y:a.y,player:a.id,text:reason})
   return
 }
 if(!available(p,i)){
   p.scrap-=patterns[i].price
   p.cloth|=1<<i
 }
 p.dress[a.id]=i
 s.events.push({type:'craft',x:a.x,y:a.y,player:a.id})
}
