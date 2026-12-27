import { signal } from './terminal'
import { target } from './range'
import { carriage } from './rail'
import { tent } from './delta'
import { hull } from './tank'
import { pine, glacier } from './summit'
import type { Cover } from '../game/level'
import { Random } from '../game/math'
import { barricade, carrier, patrolTruck } from './vehicles'
import { palm } from './planting'
import { Kit } from './geometry'

const coal = 0x212933, iron = 0x485560, edge = 0x728083, stripe = 0xffb029, ivory = 0xffe3b0

function sandbags(k: Kit, length: number, rng: Random) {
  const count = Math.max(2, Math.round(length / 1.16))
  const width = length / count
  for (let row = 0; row < 3; row++) {
    const start = row === 1 ? .5 : 0
    for (let i = -start; i < count; i++) {
      const w = (i < 0 || i > count - 1) ? width / 2 : width
      const x = i < 0 ? w / 2 : i * width + w / 2
      k.transform([x - length / 2, row * .342, rng.range(-.035, .035)],
        [rng.range(-.06,.06), rng.range(-.08, .08), rng.range(-.025, .025)], () => {
          const color = rng.pick([0xbd9964, 0x9a8055, 0xad8c5d, 0xb6956a])
          k.box(0, .16, 0, w, .32, .91, color, .143, .95, .55)
          k.box(0, .19, 0, w + .015, .034, .931, 0x8e7350, .139)
          k.box(0, .328, 0, w * .96, .104, .77, color, .119, .81)
        })
    }
  }
}

function crate(k: Kit) {
  k.box(0, .61, 0, 1.297, 1.22, 1.297, 0x513c2d, .043)
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * .25
    const wood = i % 2 ? 0xb8753c : 0xcb8d4c
    k.box(x, 1.246, 0, .24, .062, 1.26, wood)
    k.box(x, .638, .652, .24, 1.2, .035, wood)
  }
  for (const s of [-1, 1]) {
    k.box(0, .195, s * .646, 1.352, .188, .082, 0x9d602f)
    k.box(0, 1.13, s * .646, 1.352, .181, .082, 0xd49959)
    k.box(s * .544, .648, 0, .137, 1.32, 1.39, steelBand)
    k.box(s * .544, 1.34, .484, .18, .063, .152, iron)
  }
  k.box(.074, 1.29, .21, .516, .032, .34, 0x66462e)
  k.box(.074, 1.316, .21, .397, .019, .084, ivory)
  k.box(.074, 1.316, .094, .255, .019, .05, ivory)
}
const steelBand = 0x414341

function barrel(k: Kit) {
  k.drum(0, .612, 0, .443, 1.214, 0xda3822, 12)
  for (const y of [.056,.36,.87,1.205]) k.drum(0, y, 0, .46, .061, coal, 12)
  k.drum(0, 1.243, 0, .408, .022, 0xed4722, 12)
  k.drum(.239, 1.265, .076, .079, .043, iron)
  k.drum(0, .659, 0, .448, .115, ivory, 12)
  k.transform([0,1.26,0],[0,.76,0], () => {
    k.box(0,0,0,.445,.016,.445, stripe)
    k.box(0,.012,0,.257,.014,.257, coal)
  })
}

function container(k: Kit, length: number, width: number, rng: Random) {
  const [paint, rib, trim] = rng.pick([
    [0x48606a,0x66818b,0x293843], [0xa2472c,0xb95831,0x562922], [0x65674c,0x848566,0x363b31],
  ])
  k.box(0, 1.178, 0, length, 2.345, width, paint, .035, 1, .45)
  const n = Math.round(length / .32)
  for (let i = 1; i < n; i++) {
    const x = -length / 2 + length * i / n
    k.box(x, 2.362, 0, .13, .05, width * .91, rib)
    k.box(x, 1.18, width * .5, .131, 2.09, .098, rib)
  }
  for (const s of [-1,1]) {
    for (const t of [-1,1]) {
      k.box(s * (length / 2 - .055), 1.186, t * (width / 2 - .055), .217, 2.402, .217, trim)
      k.box(s * (length / 2 - .055), 2.38, t * (width / 2 - .055), .112, .074, .112, edge)
      k.box(s * length / 2, 1.176, t * width / 4, .079, 2.124, width * .455, rib)
      k.box(s * (length / 2 + .061), 1.176, t * width / 5, .07, 2.16, .062, iron)
    }
    k.box(s * (length * .5 - .044), 2.328, 0, .149, .135, width, trim)
    k.box(0, 2.328, s * (width * .5 - .044), length, .135, .149, trim)
    k.box(0, .113, s * (width * .5 - .044), length, .184, .149, trim)
  }
  k.box(1.748, 1.531, width * .5 + .054, .684, .32, .027, ivory)
  k.box(-.725, 2.391, .18, 1.145, .031, .513, paint)
  for (let i = 0; i < 3; i++) {
    k.transform([-.997 + i * .267, 2.42, .18], [0,-.35,0], () => k.box(0,0,0,.154,.034,.353,ivory))
  }
}

function hut(k: Kit, w: number, d: number, rng: Random) {
  const wall = 0xc19568, cap = 0xe7bd88, base = 0x936345
  k.box(0, 1.428, 0, w, 2.856, d, wall, .079, 1, .66)
  k.box(0, .259, 0, w + .085, .518, d + .085, base)
  k.box(0, 2.759, 0, w + .169, .138, d + .169, base)
  for (const s of [-1,1]) {
    k.box((w * .5 - .085) * s, 2.93, 0, .236, .38, d, cap)
    k.box(0, 2.93, (d * .5 - .085) * s, w, .38, .236, cap)
    k.box(s * w * .322, 1.476, d / 2, 1.049, 1.178, .128, base)
    k.box(s * w * .322, 1.476, d / 2 + .07, .885, 1, .064, coal)
    k.box(s * w * .322, 1.007, d / 2 + .089, 1.137, .124, .194, cap)
    k.box(s * w * .322, 1.476, d / 2 + .114, .065, 1, .041, base)
  }
  k.box(0, 1.078, d / 2, 1.391, 2.158, .076, base)
  k.box(0, 1.025, d / 2 + .059, 1.187, 2.049, .068, 0x384446)
  k.box(0, 2.18, d / 2 + .208, 1.773, .146, .569, 0x846046)
  // Rooftop vents, conduit, patched sunshade
  k.box(.95, 2.872, .861, 1.971, .028, .161, iron)
  k.box(-1.015, 3.15, .624, 2.021, .58, 1.25, 0x82765e, .045)
  for (let i = 0; i < 2; i++) {
    const x = -1.493 + i * .938
    k.drum(x, 3.458, .624, .443, .071, iron)
    k.drum(x, 3.502, .624, .373, .041, coal)
    k.drum(x, 3.534, .624, .087, .048, steelBand)
    for (let j = 0; j < 4; j++) k.box(x, 3.537, .4 + j * .146, .584, .041, .036, edge)
  }
  for (let i = 0; i < 11; i++) {
    k.box(rng.range(-1.8,1.8), 2.859, rng.range(-2,-.66), rng.range(.08,.489), .008, rng.range(.08,.42), 0xb3835e)
  }
  k.drum(1.312, 3.329, -1.017, .819, .972, 0x6b7874, 14)
  k.drum(1.312, 3.808, -1.017, .836, .089, iron, 14)
  k.drum(1.312, 3.895, -1.017, .26, .101, edge)
}

function relay(k: Kit) {
  k.box(0, .305, 0, 2.688, .601, 2.688, iron, .25)
  k.box(0, 1.105, 0, 2.39, 1.05, 2.39, coal, .143)
  k.box(0, 1.601, 0, 2.5, .191, 2.5, edge, .19)
  for (const s of [-1,1]) {
    for (const t of [-1,1]) {
      k.box(s * 1.053, 1.086, t * 1.061, .313, 1.206, .316, stripe, .043)
      k.drum(s * .987, 1.779, t * .991, .138, .286, coal)
      k.drum(s * .987, 1.963, t * .991, .117, .189, 0xff321b)
    }
    k.box(s * .484, 1.014, 1.223, .721, .697, .083, iron)
    for (let j = 0; j < 4; j++) k.box(s * .484,.79 + j * .143,1.278,.581,.065,.06,coal)
  }
  k.drum(0, 1.827, 0, .825, .32, iron)
  k.drum(0, 2.132, 0, .308, .609, steelBand)
  k.transform([0, 2.461, 0],[.512,-.591,0], () => {
    k.lathe(0,0,0,0xb3aaa1,[[-.206,.308,.63],[-.101,.73,.75],[.147,1.121,.86],
      [.281,1.327,1],[.387,1.317,1],[.236,1.096,1],[.013,.672,.85],[-.071,.196,.81]], 16)
    for (const s of [-1,1]) {
      k.beam([s * 1.183,.349,0],[0,1.187,0],.049,.049,iron)
      k.beam([0,.349,s * 1.183],[0,1.187,0],.049,.049,iron)
    }
    k.drum(0, 1.171, 0, .158, .417, coal)
    k.drum(0, 1.391, 0, .169, .103, 0xff5627)
  })
}

export function boulder(k: Kit, rng: Random, w: number, d: number, h: number) {
  const n = rng.pick([6,7,8])
  const base = rng.pick([0x955638,0xad633e,0xbb7845,0xa25e38])
  const ledge = rng.pick([0xd39667,0xd38a52,0xc67849])
  k.transform([0,-.12,0],[rng.range(-.081,.091),0,rng.range(-.062,.064)],()=>{
    k.lathe(0,0,0,base,[[-.21,w*.522,.581],[h*.341,w*.501,.758],[h*.49,w*.462,.971]],n,d/w)
    k.lathe(.002*w,0,.027*d,ledge,[[h*.4,w*.467,.55],[h*.585,w*.479,.844],[h*.681,w*.436,1]],n,d/w)
    k.lathe(.02*w,0,.018*d,base,[[h*.626,w*.41,.581],[h*.789,w*.428,.981],[h*.852,w*.391,1]],n,d/w)
    k.lathe(.014*w,0,.036*d,ledge,[[h*.8,w*.414,.61],[h*.942,w*.414,.92],[h,w*.346,1]],n,d/w)
  })
}

function mast(k:Kit) {
  k.box(0,.78,0,1.65,1.56,1.65,iron,.121)
  k.box(0,1.52,0,1.74,.19,1.74,stripe,.121)
  k.box(0,1.12,.855,1.125,.621,.093,coal)
  k.box(0,1.12,.903,.881,.431,.048,0x35e5df)
  k.drum(0,1.693,0,.628,.284,coal)
  k.drum(0,3.058,0,.181,2.74,edge)
  for(const s of [-1,1]) {
    k.beam([0,2.977,0],[s*.756,3.938,0],.068,.073,iron)
    k.box(s*.744,4.031,0,.268,1.433,.186,ivory,.031)
    k.box(s*.744,3.462,0,.284,.097,.197,stripe)
  }
  k.drum(0,4.491,0,.166,.191,coal)
  k.drum(0,4.683,0,.122,.241,0xff5634)
}

export function buildCover(b: Cover, rng: Random, site='relay') {
  const k = new Kit()
  const winter=site==='summit'
  switch (b.kind) {
    case 'plate': target(k); break
    case 'crate': crate(k); break
    case 'sandbags':
    case 'container':
      k.transform([0,0,0],[0,b.w < b.d ? Math.PI / 2 : 0,0], () => {
        const length = Math.max(b.w,b.d)
        if (b.kind === 'sandbags') sandbags(k, length, rng)
        else container(k, length, Math.min(b.w,b.d), rng)
      })
      break
    case 'barrel': barrel(k); break
    case 'hut':
      if(site==='delta') { tent(k,b.w,b.d); break }
      hut(k,b.w,b.d,rng)
      if(winter) {
        k.box(0,2.912,0,b.w-.1,.071,b.d-.093,0xd1e4f6,.131)
        k.box(0,3.121,b.d/2-.077,b.w,.084,.257,0xe9ffff,.071)
      }
      break
    case 'railgun':
    case 'wreck':
    case 'engine': carriage(k,b.kind==='engine'); break
    case 'tank': hull(k); break
    case 'pine': pine(k,rng,rng.range(4.243,5.4)); break
    case 'rock':
      if(winter) { glacier(k,rng,b.w,b.d,2.49); break }
      boulder(k,rng,b.w,b.d,2.062)
      k.transform([b.w*.32,0,b.d*.281],[0,.6,0],()=>boulder(k,rng,b.w*.568,b.d*.471,1.338))
      k.transform([-b.w*.326,0,-b.d*.214],[0,-.5,0],()=>boulder(k,rng,b.w*.5,b.d*.521,1.729))
      break
    case 'truck':
      k.transform([0,0,0],[0,b.z>12 ? 2.926 : -.095,0],()=>patrolTruck(k))
      break
    case 'palm': palm(k,rng,rng.range(4.557,5.43)); break
    case 'carrier': carrier(k); break
    case 'gate': barricade(k); break
    case 'mast': if(site==='terminal') signal(k); else mast(k); break
    case 'relay': relay(k); break
  }
  return k.build()
}
