import type { Loadout } from '../game/equipment'
import { Kit } from './geometry'

// The display models are built around a common stylized grip and chassis.
// Unitless sizes here are chosen for readability at small preview sizes.
const black=0x111923, rubber=0x21252c, dark=0x2c3642, steel=0x424e58, highlight=0x93a5a5
const sand=0xb68b59, tan=0xe0b680, brown=0x785240, ivory=0xefddad, orange=0xfa6a23
const sides=[-1,1]

function pin(k:Kit,x:number,y:number,z:number,r=.044) {
  k.beam([x,y,-z],[x,y,z],r*2,0,black,8)
  k.beam([x,y,-z-.008],[x,y,z+.008],r,0,highlight,6)
}

function handle(k:Kit,base:number,paint:number) {
  k.plate([[base-.212,-.21],[base+.203,-.21],[base+.158,-.57],[base-.092,-1.193],[base-.561,-1.217]],0,.393,rubber)
  k.plate([[base-.577,-1.143],[base-.089,-1.148],[base-.071,-1.303],[base-.643,-1.303]],0,.422,black)
  for(const s of sides) {
    k.plate([[base-.19,-.379],[base+.07,-.406],[base-.174,-1.068],[base-.444,-1.067]],s*.192,.062,paint)
    for(let i=0;i<5;i++){
      k.box(base-.132-i*.042,-.526-i*.109,s*.224,.19,.035,.025,dark)
    }
  }
  pin(k,base-.299,-.995,.237,.042)
  k.box(base+.344,-.654,0,.597,.068,.187,steel)
  k.beam([base+.608,-.65,0],[base+.773,-.266,0],.094,.173,steel)
  k.beam([base+.385,-.24,0],[base+.327,-.432,0],.084,.092,black)
  k.beam([base+.327,-.432,0],[base+.377,-.558,0],.078,.093,black)
}

function tube(k:Kit,x:number,end:number,y:number,d:number,paint:number) {
  k.beam([x,y,0],[end,y,0],d,0,paint,12)
}

function rail(k:Kit,x:number,n:number,y:number) {
  k.box(x+(n-1)*.055,y,0,n*.11,.059,.334,black)
  for(let i=0;i<n;i++) k.box(x+i*.11,y+.059,0,.077,.082,.416,steel,.015)
}

function stock(k:Kit,x:number,y:number,paint:number,trim:number) {
  tube(k,x-2.038,x+.45,y,.323,dark)
  for(let i=0;i<3;i++) tube(k,x+.068*i,x+.068*i+.04,y,.341,black)
  k.transform([x,y,0],[0,0,0],()=>{
    k.plate([[-2.318,.279],[-.433,.224],[-.392,-.16],[-1.988,-.696],[-2.232,-.697]],0,.509,paint)
    k.plate([[-2.304,.277],[-2.184,.277],[-2.103,-.784],[-2.235,-.784]],0,.572,rubber)
    k.plate([[-2.096,.286],[-1.071,.373],[-.457,.227],[-.529,.04],[-2.049,.04]],0,.573,trim)
    for(const s of sides){
      k.plate([[-1.979,-.038],[-1.041,-.044],[-1.919,-.406]],s*.251,.064,dark)
      k.box(-.734,.141,s*.289,.208,.164,.032,orange)
    }
    pin(k,-2.018,-.524,.277,.064)
    pin(k,-.592,-.097,.27)
  })
}

function sight(k:Kit,x:number,y:number) {
  k.box(x,y+.042,0,.631,.113,.468,dark,.044)
  k.box(x-.084,y+.11,0,.324,.123,.385,black)
  tube(k,x-.286,x+.207,y+.236,.369,steel)
  tube(k,x-.101,x+.062,y+.236,.433,dark)
  tube(k,x+.184,x+.333,y+.236,.416,black)
  tube(k,x+.299,x+.34,y+.236,.316,0x31b1c9)
  k.drum(x,y+.44,0,.084,.093,dark,8)
  pin(k,x-.16,y+.017,.253)
  pin(k,x+.165,y+.017,.253)
}

function magazine(k:Kit,x:number,paint:number,line:number) {
  k.transform([x,-.216,0],[0,0,.18],()=>{
    k.plate([[-.292,.224],[.268,.223],[.276,-.549],[.378,-1.029],[-.202,-1.117],[-.29,-.527]],0,.421,paint)
    for(const s of sides){
      for(let i=0;i<3;i++) {
        const u=-.167+i*.155
        k.box(u,-.388,.206*s,.044,.386,.029,black)
        k.beam([u,-.564,.212*s],[u+.048,-.836,.212*s],.04,.028,black)
      }
    }
    k.box(.073,-1.042,0,.628,.127,.468,rubber,.031)
    k.box(.053,-.904,0,.604,.096,.443,line)
  })
}

function carbine(k:Kit) {
  stock(k,-1.281,.191,sand,tan)
  handle(k,-.979,brown)
  magazine(k,.122,dark,sand)
  k.plate([[-1.395,.454],[.55,.45],[.526,-.29],[-.054,-.34],[-1.107,-.319],[-1.395,-.156]],0,.516,sand)
  k.box(-.477,.317,0,2.056,.184,.606,tan,.049)
  k.plate([[-.215,-.059],[.409,-.118],[.484,-.49],[-.11,-.443]],0,.511,brown)
  tube(k,.421,3.39,.151,.248,dark)
  k.box(1.417,.127,0,1.905,.58,.539,steel,.097,.87)
  k.box(1.372,.263,0,1.862,.273,.579,tan,.053,.913)
  k.box(1.527,-.055,0,1.657,.269,.58,sand,.075,.929)
  rail(k,-1.29,33,.467)
  rail(k,2.218,3,.457)
  sight(k,-.533,.571)
  k.box(2.381,.426,0,.171,.793,.234,dark,.034,.817)
  k.box(2.381,.801,0,.178,.068,.204,orange)
  for(const s of sides){
    k.box(-.612,.141,s*.264,.916,.173,.081,dark,.052)
    k.box(-.747,.143,s*.304,.534,.112,.057,black,.017)
    k.box(-.39,.145,s*.317,.153,.086,.062,steel)
    for(let i=0;i<7;i++){
      k.box(.642+i*.238,.264,s*.28,.146,.091,.057,dark,.026)
      k.box(.633+i*.238,-.038,s*.287,.097,.114,.052,brown,.015)
    }
    for(let j=0;j<3;j++) k.box(-1.277+j*.105,.309,s*.308,.054,.158,.03,orange)
    k.box(.106,.071,.265*s,.258,.111,.05,ivory)
  }
  pin(k,-1.157,-.116,.289,.074)
  pin(k,-.227,-.154,.277)
  pin(k,.433,.099,.294)
  tube(k,2.558,2.839,.151,.287,steel)
  tube(k,3.092,3.27,.151,.341,black)
  tube(k,3.249,3.381,.151,.339,orange)
  tube(k,3.361,3.836,.151,.42,dark)
  for(let i=0;i<3;i++) k.box(3.448+i*.13,.151,0,.061,.211,.418,black)
  tube(k,3.82,3.864,.151,.283,black)
}

function shotgun(k:Kit) {
  const crimson=0xcd412d
  const wood=0x99482f
  k.plate([[-3.73,.297],[-2.071,.244],[-1.347,.147],[-1.274,-.12],[-3.591,-.894]],0,.558,wood)
  k.plate([[-3.863,.315],[-3.694,.301],[-3.539,-.921],[-3.71,-.919]],0,.62,black)
  k.plate([[-3.607,.306],[-2.358,.324],[-2.117,.119],[-3.494,.08]],0,.617,dark)
  handle(k,-1.573,wood)
  tube(k,-.124,3.77,.25,.363,steel)
  tube(k,-.154,3.414,-.173,.289,dark)
  k.plate([[-1.836,.3],[-1.586,.47],[.245,.438],[.197,-.295],[-1.639,-.355],[-1.849,-.187]],0,.597,dark)
  k.box(-.614,.365,0,1.589,.216,.563,steel,.06)
  k.box(-.342,-.15,0,1.172,.29,.632,steel,.084)
  rail(k,-1.461,13,.479)
  k.box(-1.423,.641,0,.144,.241,.353,black)
  k.box(1.548,-.144,0,1.75,.498,.649,rubber,.061,.911)
  k.box(1.548,-.152,0,1.581,.469,.661,wood,.063)
  for(let i=0;i<9;i++) k.box(.89+i*.164,-.151,0,.079,.546,.693,brown,.034,.854)
  k.box(.741,-.162,0,.162,.529,.685,crimson,.023)
  k.box(3.058,.064,0,.213,.859,.46,dark,.045)
  k.box(3.058,.549,0,.08,.156,.193,crimson)
  tube(k,3.531,3.872,.25,.449,dark)
  tube(k,3.729,3.842,.25,.472,crimson)
  tube(k,3.87,3.896,.25,.338,black)
  tube(k,3.217,3.514,-.173,.321,rubber)
  for(const s of sides){
    k.box(-.548,.165,s*.299,.924,.207,.083,black,.027)
    k.box(-.37,.154,s*.349,.457,.18,.054,highlight)
    k.box(-.627,.16,s*.406,.234,.092,.219,black)
    k.box(-2.718,-.211,s*.299,1.283,.246,.113,rubber)
    for(let j=0;j<5;j++){
      const x=-3.187+j*.219
      const z=s*.397
      k.drum(x,-.179,z,.094,.569,crimson,10)
      k.drum(x,.065,z,.1,.105,0xf3ac45,10)
      k.drum(x,-.213,z,.102,.126,black,10)
    }
  }
  pin(k,-1.416,-.118,.332,.071)
  pin(k,-.014,-.099,.339)
}

function viper(k:Kit) {
  const turf=0x738674, olive=0x516455, acid=0xe1c14e
  k.box(-1.839,.288,0,1.491,.116,.274,steel,.034)
  k.beam([-2.435,-.314,0],[-1.162,.019,0],.136,.219,steel)
  k.plate([[-2.644,.426],[-2.432,.426],[-2.42,-.537],[-2.633,-.49]],0,.385,dark)
  k.box(-1.793,.34,0,.711,.179,.38,rubber,.032)
  k.box(-1.226,.038,0,.234,.767,.414,olive,.07)
  handle(k,-.915,olive)
  k.plate([[-1.107,.345],[-.971,.498],[1.014,.474],[1.138,.169],[1.016,-.294],[-.948,-.303],[-1.101,-.131]],0,.53,turf)
  k.box(.02,.41,0,2.079,.186,.511,olive,.078,.89)
  k.box(.523,.03,0,1.143,.583,.59,dark,.069)
  k.box(.55,.102,0,1.151,.38,.623,olive,.047)
  rail(k,-.873,18,.506)
  sight(k,-.445,.616)
  k.transform([.225,-.188,0],[0,0,-.105],()=>{
    k.box(0,-.5,0,.39,1.152,.345,rubber,.049)
    k.box(0,-.67,0,.405,.14,.369,acid)
    k.box(0,-1.112,0,.473,.166,.39,black,.036)
    for(let i=0;i<3;i++) k.box(0,-.806-i*.087,0,.408,.036,.37,steel)
  })
  k.plate([[.568,-.171],[1.017,-.168],[1.059,-.387],[.694,-.841],[.517,-.781]],0,.406,dark)
  for(const s of sides){
    k.box(-.573,.207,s*.244,.734,.156,.092,black)
    k.box(-.717,.206,s*.288,.308,.117,.059,steel)
    k.box(-.606,.214,s*.358,.094,.081,.177,acid)
    for(let i=0;i<6;i++){
      k.box(.128+i*.168,.119,s*.311,.083,.178,.022,black)
    }
    k.box(-.16,.052,s*.268,.133,.062,.017,acid)
  }
  pin(k,-1.226,.167,.224,.067)
  pin(k,-.883,-.137,.288,.045)
  tube(k,.945,1.294,.152,.29,black)
  tube(k,1.192,1.359,.152,.412,acid)
  tube(k,1.349,2.587,.152,.509,dark)
  tube(k,2.556,2.688,.152,.469,rubber)
  tube(k,2.684,2.697,.152,.259,black)
  for(const x of [1.44,1.571,2.301,2.425]) tube(k,x,x+.05,.152,.494,steel)
}

function marksman(k:Kit) {
  const slate=0x486074, ice=0xb4ced4, lens=0x34c7f1
  stock(k,-2.168,.142,slate,ice)
  handle(k,-1.648,dark)
  k.plate([[-2.105,.388],[.314,.407],[.392,-.285],[-1.891,-.298],[-2.14,-.15]],0,.536,slate)
  k.box(-.891,.262,0,2.466,.367,.564,ice,.077)
  k.box(-.383,-.488,0,.788,.876,.46,dark,.059,.961)
  k.box(-.381,-.902,0,.833,.175,.51,steel,.061)
  k.box(-.381,-.806,0,.797,.073,.471,lens)
  for(let j=0;j<4;j++) k.box(-.621+.165*j,-.547,0,.072,.324,.484,black)
  rail(k,-1.965,20,.479)
  for(const x of [-1.517,-.324]) k.box(x,.681,0,.319,.316,.429,dark,.043)
  tube(k,-2.341,.431,1.003,.387,black)
  tube(k,-1.534,-1.249,1.003,.46,slate)
  tube(k,-.541,-.164,1.003,.453,slate)
  tube(k,-2.546,-1.902,1.003,.574,dark)
  tube(k,-2.327,-2.279,1.003,.581,highlight)
  tube(k,-2.568,-2.541,1.003,.446,lens)
  k.drum(-.884,1.248,0,.192,.25,steel)
  k.drum(-.884,1.339,0,.216,.118,black)
  k.beam([-.883,1.018,-.292],[-.883,1.018,.292],.337,0,steel,12)
  k.transform([.067,1.003,0],[0,0,-Math.PI/2],()=>k.drum(0,0,0,.215,.461,dark,12,1.52))
  tube(k,.259,.737,1.003,.675,steel)
  tube(k,.553,.629,1.003,.683,lens)
  tube(k,.645,.773,1.003,.691,black)
  tube(k,.752,.783,1.003,.529,lens)
  tube(k,.157,4.51,.176,.25,dark)
  k.box(1.134,.104,0,2.065,.536,.47,slate,.068)
  k.box(1.18,.24,0,2.063,.283,.537,ice,.055)
  rail(k,.371,15,.416)
  for (const s of sides){
    k.box(-.889,.227,s*.274,1.218,.149,.088,dark,.032)
    k.box(-.66,.22,s*.318,.712,.085,.036,highlight)
    k.beam([-1.306,.259,.299*s],[-1.151,-.093,.558*s],.096,.082,steel)
    k.beam([-1.212,-.115,.541*s],[-1.064,-.132,.595*s],.189,0,black,8)
    for(let j=0;j<8;j++){
      k.box(.394+j*.221,.211,s*.261,.124,.109,.052,slate,.023)
    }
    k.beam([1.855,-.12,s*.181],[2.96,-.141,s*.269],.118,.096,steel)
    k.box(2.99,-.143,s*.256,.12,.152,.212,rubber)
  }
  pin(k,-1.859,-.079,.291,.062)
  pin(k,-.256,-.109,.286)
  tube(k,2.171,2.335,.176,.33,steel)
  tube(k,3.824,4.034,.176,.323,black)
  tube(k,4.022,4.146,.176,.337,orange)
  k.box(4.543,.176,0,.799,.463,.521,steel,.078,.86)
  tube(k,4.874,5.024,.176,.33,black)
  for(let i=0;i<3;i++) k.box(4.324+i*.214,.176,0,.104,.285,.526,black)
}

const designs={carbine,shotgun,smg:viper,marksman}

export function displayWeapon(kind:Loadout) {
  const k=new Kit()
  designs[kind](k)
  return k.build().center()
}

/** Match the armory silhouette on the operator, including the equipped
 * optic and paint. The supporting hand stays at the same rig attachment. */
export function carriedWeapon(kind:Loadout) {
  const mesh=displayWeapon(kind)
  const extent=mesh.boundingBox!
  const length={smg:1.233,shotgun:1.507,carbine:1.539,marksman:1.807}[kind]
  const scale=length/(extent.max.x-extent.min.x)
  mesh.scale(scale,scale*1.211,scale*1.446)
  mesh.rotateY(-Math.PI/2)
  const rise={smg:.088,shotgun:.119,carbine:.095,marksman:.031}[kind]
  return mesh.translate(0,-rise,length*.5)
}
