import type { Outfit } from '../progress'
import type { Kit, XYZ } from './geometry'

export interface Uniform {
  jacket: number
  pants: number
  vest: number
  helmet: number
  strap: number
  id: number
}

export const wardrobe:Record<Outfit,Uniform>={
  dune:   {jacket:0x85765a,pants:0x645647,vest:0x34393a,helmet:0xf6dea8,strap:0xc09862,id:0xff6b16},
  canopy: {jacket:0x758044,pants:0x475034,vest:0x253835,helmet:0x93a755,strap:0x9e8e57,id:0xffc332},
  frost:  {jacket:0xdce5e8,pants:0x758795,vest:0x405965,helmet:0xf3f7ff,strap:0x8ea8bb,id:0x34ceff},
  flight: {jacket:0x396892,pants:0x385075,vest:0x233449,helmet:0xf8f5df,strap:0xb0b5ba,id:0xffad31},
  night:  {jacket:0x474359,pants:0x222535,vest:0x151b25,helmet:0x3d3a55,strap:0x626182,id:0x9bff58},
  honor:  {jacket:0x1e303e,pants:0x151c2c,vest:0x272737,helmet:0xffc248,strap:0xc38634,id:0xffdb56},
}

const black=0x131925,rubber=0x252832,grey=0x49535d,white=0xfffce1
const brass=0xd28c31,gold=0xffcb43

function boonie(k:Kit,u:Uniform) {
  k.lathe(0,1.909,.107,u.helmet,[[-.079,.568,.63],[-.039,.59,.93],[.001,.57,1],[.065,.397,.92],[.237,.345,1]],12,1.1)
  k.drum(0,2.013,.107,.389,.087,u.vest,12,.941)
  for(let i=0;i<12;i++) {
    k.transform([0,2,.107],[0,i*Math.PI/6,0],()=>{
      const patch=i%3===0?u.pants:i%3===1?u.strap:u.jacket
      k.box(0,.013,.409,.091,.114,.069,patch,.012)
      k.box(0,.156,.287,.174,.022,.111,patch,.022)
      if(i%2===0) k.box(.041,-.052,.511,.147,.027,.101,patch,.036)
    })
  }
  // Folded canvas roll strapped to the rucksack.
  k.beam([-.448,1.581,-.426],[.448,1.581,-.426],.307,0,u.pants,9)
  for(const s of [-1,1]) {
    k.beam([s*.19,1.581,-.426],[s*.256,1.581,-.426],.336,0,u.strap,9)
    k.box(.53*s,1.532,.123,.234,.101,.337,u.pants,.057)
    k.box(.53*s,1.592,.123,.189,.039,.126,u.id,.017)
  }
}

function hood(k:Kit,u:Uniform) {
  k.lathe(0,1.901,-.015,u.helmet,[[-.36,.487,.614],[-.063,.503,.818],[.11,.467,1],[.269,.328,1],[.31,.18,1]],11)
  k.lathe(0,1.904,.141,u.helmet,[[-.093,.458,.893],[.067,.448,1],[.247,.287,1]],10,1.12)
  for(const s of [-1,1]) {
    // Fur-lined ear flaps and padded sleeves.
    k.box(.382*s,1.713,.222,.202,.382,.417,u.strap,.096,1.07)
    k.box(.381*s,1.714,.266,.224,.307,.347,u.helmet,.092,1.09)
    k.box(.502*s,1.428,.114,.325,.305,.469,u.helmet,.067,.869)
    k.box(.516*s,1.591,.114,.207,.038,.308,u.strap,.042)
    k.box(.52*s,1.616,.117,.144,.021,.079,u.id)
  }
  k.box(0,1.754,.522,.687,.261,.184,black,.057,.944)
  k.box(0,1.764,.552,.618,.176,.144,u.id,.037)
  k.box(-.118,1.81,.628,.278,.031,.019,white)
  k.box(.031,2.114,.511,.342,.143,.096,u.strap,.045)
  k.box(.027,2.13,.568,.157,.062,.037,white)
}

function pilot(k:Kit,u:Uniform) {
  k.lathe(0,1.908,.096,u.helmet,[[-.146,.402,.68],[.042,.449,1],[.216,.364,1],[.299,.242,1],[.333,.131,1]],12,1.13)
  k.box(0,1.829,.467,.748,.339,.316,black,.127,1.063)
  k.box(0,1.839,.529,.681,.206,.222,0x1e4e66,.084)
  k.box(-.104,1.887,.647,.247,.052,.034,0x79c2dd)
  k.box(0,1.593,.546,.329,.236,.264,rubber,.081,.787)
  for(const s of [-1,1]) {
    k.beam([.343*s,1.799,.137],[.478*s,1.799,.137],.436,0,grey,9)
    k.beam([.467*s,1.799,.137],[.5*s,1.799,.137],.329,0,u.helmet,9)
    k.beam([.5*s,1.799,.137],[.517*s,1.799,.137],.211,0,u.jacket,9)
    k.beam([.062*s,1.987,.604],[.062*s,2.215,.286],.082,.05,u.jacket)
    k.beam([.062*s,2.215,.29],[.062*s,2.229,-.067],.082,.053,u.jacket)
    k.beam([.062*s,2.219,-.062],[.062*s,2.033,-.34],.082,.064,u.jacket)
    k.box(.257*s,1.337,.327,.146,.418,.148,u.id,.042)
  }
  // Ribbed breathing hose from mask to the shoulder coupling.
  let start:XYZ=[0,1.601,.665]
  for(let i=1;i<=12;i++) {
    const t=i/12
    const p:XYZ=[.412*t,1.601-.329*t-.138*Math.sin(t*Math.PI),.665+.093*Math.sin(t*Math.PI)-.267*t*t]
    k.beam(start,p,i%2?.117:.129,0,i%2?grey:black,7)
    start=p
  }
}

function optics(k:Kit,u:Uniform) {
  k.drum(0,1.995,.078,.448,.14,black,10,.945)
  k.box(0,2.098,.37,.278,.189,.257,grey,.043)
  k.box(0,2.063,.596,.716,.108,.181,black,.039)
  for(const s of [-1,1]) {
    k.box(.382*s,1.858,.092,.129,.351,.364,rubber,.046)
    k.box(.413*s,1.858,.112,.126,.169,.223,grey,.046)
    k.box(.413*s,1.95,.112,.093,.041,.173,u.id,.02)
    for(const i of [0,1]) {
      const x=(.106+.213*i)*s,y=2.134-.062*i
      const barrel=(from:number,to:number,width:number,color:number)=>
        k.beam([x,y,from],[x,y,to],width,0,color,9)
      barrel(.411,.789,.204,black)
      barrel(.48,.611,.218,grey)
      barrel(.709,.818,.225,rubber)
      barrel(.816,.831,.164,0x49c723)
      barrel(.831,.836,.104,u.id)
    }
  }
}

function dress(k:Kit,u:Uniform) {
  k.drum(0,1.939,.121,.462,.115,black,12)
  k.drum(0,1.99,.125,.469,.041,u.id,12)
  k.lathe(0,2.049,.108,u.helmet,[[-.061,.446,.75],[.086,.516,1],[.158,.464,1],[.184,.323,.9]],12,1.089)
  k.box(0,1.917,.531,.631,.076,.381,black,.115)
  k.box(0,1.925,.698,.487,.039,.067,gold,.031)
  k.box(0,2.037,.6,.3,.245,.084,black,.026)
  for(const s of [-1,1]) {
    k.beam([0,1.976,.649],[s*.109,2.092,.649],.051,.029,gold)
    k.box(.514*s,1.576,.093,.352,.134,.495,brass,.051,.916)
    k.box(.514*s,1.654,.093,.307,.063,.436,gold,.042)
    for(let j=-1;j<2;j++) k.box(.521*s,1.693,.085+j*.109,.176,.04,.048,white)
    k.box(.28*s,1.337,.337,.096,.41,.115,gold,.013)
  }
  k.drum(0,2.242,.118,.254,.061,black,10)
  const point=(i:number):XYZ=>{
    const angle=i*Math.PI/5
    const r=i%2?.091:.204
    return [r*Math.sin(angle),2.277,.118+r*Math.cos(angle)]
  }
  for(let i=0;i<10;i++) k.face(point(i),point(i+1),[0,2.31,.118],i%2?gold:brass)
}

export function insignia(k:Kit,outfit:Outfit) {
  const u=wardrobe[outfit]
  if(outfit==='canopy') boonie(k,u)
  if(outfit==='frost') hood(k,u)
  if(outfit==='flight') pilot(k,u)
  if(outfit==='night') optics(k,u)
  if(outfit==='honor') dress(k,u)
}
