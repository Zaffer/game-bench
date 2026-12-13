// World y is already projected. Keep distance and motion on the same ground plane.
export const Y = 0.68,
  TAU = Math.PI * 2,
  clamp = (x, a, b) => Math.max(a, Math.min(x, b))
export const dist = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) / Y)
export function rng(s) {
  return () => (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296
}
export const sites = [
  {
    x: 716,
    y: -400,
    name: 'Sunfall Wood',
    gift: 'Courage',
    line: 'A little boy stood guard at the door all night, with a pot for a helm.',
  },
  {
    x: -775,
    y: -450,
    name: 'Frostpine Vale',
    gift: 'Mercy',
    line: 'The king gave his winter cloak to a stranger. He walked home in the snow.',
  },
  {
    x: 795,
    y: 440,
    name: 'Violet Ruins',
    gift: 'Joy',
    line: 'Someone played a fiddle in the market. Even the king danced.',
  },
  { x: -740, y: 466, name: 'The Ashen Gate' },
  { x: 0, y: 0, name: 'Briar Glen' },
]
export const roads = sites.slice(0, 4).map(({ x, y }, i) => [
  [0, 0],
  [x * 0.24, y * 0.24],
  [x * 0.45, y * 0.33],
  [x * 0.69, y * 0.78],
  [x, y],
])
roads.push(
  [
    [-740, 466],
    [-320, 514],
    [81, 411],
    [475, 477],
    [795, 440],
  ],
  [
    [716, -400],
    [768, 30],
    [795, 440],
  ],
  [
    [-775, -450],
    [-360, -534],
    [0, -472],
    [405, -490],
    [716, -400],
  ],
  [
    [-775, -450],
    [-829, -11],
    [-740, 466],
  ],
  [
    [0, 0],
    [62, 34],
    [201, 102],
  ],
)
export const objs = []
export const add = (kind, x, y, h, act = '', id = -1, flip = false) => {
  let o = { kind, x, y, h, act, id, flip }
  objs.push(o)
  return o
}
add('house', -137, -22, 131, 'home')
add('fire', 53, 32, 36, 'fire')
add('sign', -64, 26, 32, 'sign')
add('lamp', -42, -48, 47)
add('ranger', 91, -19, 36, 'ranger', -1, true)
add('crystal', 170, -47, 82, 'well')
add('market', -327, -8, 85, 'market')
add('well', 329, 24, 57, 'well')
add('chest', -191, 1, 24, 'chest', 0)
add('plot', 144, 91, 16, 'farm')
add('lamp', 207, 79, 47, '', -1, true)
add('lamp', -219, 78, 43)
add('berries', -105, 53, 23, 'berries', 0)
add('flowers', -174, -8, 20)
add('flowers', 108, -83, 21)
add('mush', -55, -54, 11)
add('stone', 128, -45, 22)
add('stone', 187, -24, 20)
add('flowers', 171, -25, 14)
add('flowers', -112, -10, 15)
add('flowers', 52, -50, 17)
add('stone', -18, 83, 22)
add('mush', -30, 86, 13)
add('oak', -251, 19, 122)
add('gold', 234, 14, 124)
add('oak', 284, 55, 112)
add('gold', -216, -59, 94)
add('oak', -9, -97, 124)
add('pine', -82, -98, 102)
add('oak', 102, -113, 105)
add('oak', -244, 166, 136)
add('pine', -171, 205, 133)
add('oak', 243, 201, 136)
add('pine', 306, 130, 133)
for (let i = 0; i < 4; i++) {
  let { x, y } = sites[i]
  add(i === 3 ? 'gate' : 'crystal', x, y, i === 3 ? 119 : 81, 'altar', i)
  for (let j = -1; j <= 1; j += 2) {
    add('pillar', x + j * 90, y - 50, 60)
    add('pillar', x + j * 145, y + 53, 40)
    add('lamp', x + j * 56, y - 6, 44, '', -1, j < 0)
  }
  add('chest', x + 195 * (x > 0 ? 1 : -1), y - 34, 26, 'chest', i + 1)
}
export function zone(x, y) {
  if (Math.abs(x) + Math.abs(y) * 1.45 < 335) return 4
  return x > 0 ? (y > 0 ? 2 : 0) : y > 0 ? 3 : 1
}
export const river = (x, y) => Math.abs(y - 178 - 0.38 * x - 22 * Math.sin(x * 0.021)) - 36
export const bridge = (x, y) =>
  Math.abs(x + 187 + (y - 109) * 0.65) < 39 || Math.abs(x - 712 + (y - 448) * 0.53) < 44
export const wet = (x, y) => river(x, y) < 1 && !bridge(x, y)
const paths = roads.flatMap((r) =>
  r.slice(1).map(([a, b], i) => {
    let [x, y] = r[i],
      dx = a - x,
      dy = b - y
    return { x, y, dx, dy, l: dx * dx + dy * dy }
  }),
)
function trail(x, y, segs = paths) {
  let d = 1e7
  for (const a of segs) {
    let u = x - a.x,
      v = y - a.y,
      t = clamp((u * a.dx + v * a.dy) / a.l, 0, 1)
    d = Math.min(d, (u - t * a.dx) ** 2 + (v - t * a.dy) ** 2)
  }
  return Math.min(Math.sqrt(d) - 16, Math.hypot(x, y * 1.42) - 45)
}
let seed = rng(2001)
for (let i = 0; i < 3200; i++) {
  let x = Math.round(seed() * 2540 - 1270),
    y = Math.round(seed() * 1700 - 850),
    z = zone(x, y)
  if (
    (Math.abs(x) < 310 && y > -144 && y < 189) ||
    river(x, y) < 6 ||
    trail(x, y) < 30 ||
    sites.some((s) => dist(s, { x, y }) < 192)
  )
    continue
  let big = seed() < 0.47
  if (big && objs.some((o) => Math.abs(o.x - x) < 42 && Math.abs(o.y - y) < 32)) continue
  let kind = big
    ? ['gold', 'pine', 'oak', 'pine', 'oak'][z]
    : ['flowers', 'stone', 'mush', 'flowers', 'berries', 'stone'][i % 6]
  if (big && seed() < 0.24) kind = seed() < 0.5 ? 'oak' : 'pine'
  if (!big && seed() < 0.13) kind = 'pillar'
  add(
    kind,
    x,
    y,
    Math.round(big ? 81 + seed() * 55 : kind === 'pillar' ? 52 : 12 + seed() * 15),
    kind === 'berries' ? 'berries' : '',
    i + 1,
    seed() < 0.5,
  )
}
const hash = (x, y) => {
  let v = Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801)
  v = Math.imul(v ^ (v >>> 16), 2246822519)
  return ((v ^ (v >>> 13)) >>> 0) / 4294967296
}
function noise(x, y, s) {
  x /= s
  y /= s
  let a = Math.floor(x),
    b = Math.floor(y),
    f = x - a,
    g = y - b
  return (
    ((1 - f) * hash(a, b) + f * hash(a + 1, b)) * (1 - g) +
    ((1 - f) * hash(a, b + 1) + f * hash(a + 1, b + 1)) * g
  )
}
const palettes = [
  ['645435', '907134', 'ad873e', 'c29843', 'dba84b', 'edb951', 'f9d273'],
  ['37566a', '427184', '589099', '73a2a8', '9abab8', 'afd2d3', 'c5e5e7'],
  ['293951', '345669', '416975', '4b7b78', '569284', '71a783', '85bb80'],
  ['392e50', '4b395c', '5b4764', '6a516a', '835770', '99616d', 'ae6b68'],
  ['245740', '306939', '438337', '579b39', '6aaf39', '87c643', 'a1d950'],
  ['956339', 'ad7542', 'bc884d', 'cf9e5c', 'dbaf68', 'e7bb78', 'f0cf90'],
  ['235368', '206886', '23869a', '299ba5', '3abcd0', '67d8cc', 'b8f5d5'],
].map((row) => row.map((v) => parseInt(v, 16)))
const cache = new Map(),
  size = 240
function chunk(cx, cy) {
  let key = cx + ',' + cy
  if (cache.has(key)) return cache.get(key)
  let x0 = cx * size,
    y0 = cy * size,
    c = document.createElement('canvas')
  c.width = c.height = size
  let g = c.getContext('2d'),
    im = g.createImageData(size, size),
    data = im.data,
    r = rng(7321 + cx * 145 + cy * 735)
  let segs = paths.filter(
    (a) =>
      Math.min(a.x, a.x + a.dx) < x0 + size + 50 &&
      Math.max(a.x, a.x + a.dx) > x0 - 50 &&
      Math.min(a.y, a.y + a.dy) < y0 + size + 50 &&
      Math.max(a.y, a.y + a.dy) > y0 - 50,
  )
  for (let j = 0, k = 0; j < size; j++)
    for (let i = 0; i < size; i++, k += 4) {
      let x = i + x0,
        y = j + y0,
        n = noise(x, y * 1.45, 32),
        m = noise(x, y * 1.7, 8),
        q = noise(x, y * 2, 3),
        h = r()
      let t = n * 0.4 + m * 0.3 + q * 0.21 + h * 0.09,
        shade = clamp(Math.floor(t * 10) - 2, 0, 6)
      let a = x + 62 * n - 31,
        b = y + 50 * m - 25,
        z = zone(a, b)
      if (Math.abs(a) + Math.abs(b) * 1.45 < 398 + 94 * n) z = 4
      let rd = trail(x, y, segs) + 14 * (m - 0.5) + 8 * (q - 0.5) + 4 * (h - 0.5)
      let w = river(x, y) + 5 * (m - 0.5) + 2 * q
      if (rd < 0) {
        z = 5
        shade = clamp(Math.floor(t * 7) - Math.max(0, Math.floor(rd / 3 + 2)), 0, 6)
      } else if (rd < 2) shade = Math.max(0, shade - 2)
      if (w < 0) {
        z = 6
        shade = clamp(Math.floor(t * 4) + Math.max(0, Math.floor(w / 4 + 4)), 0, 6)
        if (w > -4) shade = y > 178 + 0.38 * x + 22 * Math.sin(x * 0.021) ? 6 : 0
        if (bridge(x, y)) {
          let u = (y + x * 0.36 + 4000) % 6
          z = 5
          shade = u < 1 ? 0 : u < 2 ? 5 : (shade % 3) + 1
        }
      } else if (w < 4) shade = 1
      let color = palettes[z][shade]
      data[k] = color >> 16
      data[k + 1] = (color >> 8) & 255
      data[k + 2] = color & 255
      data[k + 3] = 255
    }
  g.putImageData(im, 0, 0)
  for (let n = 0; n < 1060; n++) {
    let i = (r() * size) | 0,
      j = (r() * size) | 0,
      x = x0 + i,
      y = y0 + j,
      d = trail(x, y, segs)
    if (river(x, y) < 0) {
      if (!bridge(x, y) && r() < 0.32) {
        g.fillStyle = '#bbfff566'
        g.fillRect(i, j, (1 + r() * 9) | 0, 1)
      }
    } else if (d < 0) {
      let s = r() < 0.12 ? (4 + r() * 6) | 0 : (1 + r() * 3) | 0
      g.fillStyle = '#8051297a'
      g.fillRect(i, j, s, Math.ceil(s * 0.49))
      g.fillStyle = r() < 0.48 ? '#f3d897b5' : '#dbaf74'
      g.fillRect(i, j - 1, s, Math.ceil(s * 0.43))
    } else {
      g.fillStyle = '#142d3644'
      g.fillRect(i - 2, j, 5, 1)
      g.fillStyle = r() < 0.65 ? '#1c472d66' : '#e2fb7666'
      g.fillRect(i, j - 3, 1, 3)
      g.fillRect(i - 2, j - 2, 1, 2)
      g.fillRect(i + 1, j - 1, 1, 1)
      if (r() < 0.073) {
        g.fillStyle = ['#ffde53', '#fffcc4', '#eb9aff'][n % 3]
        for (let k = 0; k < 3; k++) g.fillRect(i + ((r() * 8) | 0), j - ((r() * 6) | 0), 2, 2)
      }
    }
  }
  if (cache.size > 72) cache.delete(cache.keys().next().value)
  cache.set(key, c)
  return c
}
export function terrain(g, x, y, w, h) {
  for (let i = Math.floor(x / size); i * size < x + w; i++)
    for (let j = Math.floor(y / size); j * size < y + h; j++) g.drawImage(chunk(i, j), i * size, j * size)
}
export const sprites = {}
export async function loadArt() {
  await Promise.all(
    ['scenery', 'units', 'props'].map(async (name, k) => {
      let a = new Image()
      a.src = './art/' + name + '.png'
      await a.decode()
      let keys = [
        ['house', 'oak', 'gold', 'pine', 'crystal', 'gate'],
        ['hero', 'back', 'fox', 'wolf', 'mage', 'king'],
        [
          'fire',
          'sign',
          'chest',
          'lamp',
          'stone',
          'berries',
          'flowers',
          'mush',
          'ranger',
          'market',
          'well',
          'pillar',
          'bag',
          'map',
          'bottle',
          'coin',
        ],
      ][k]
      let n = k === 2 ? 4 : 3,
        s = a.width / n
      keys.forEach((v, i) => {
        let c = document.createElement('canvas'),
          g = c.getContext('2d'),
          x = (i % n) * s,
          y = Math.floor(i / n) * s,
          h = s
        if (k === 1) {
          y = i < 3 ? 0 : 231
          h = i < 3 ? 231 : 281
        }
        c.width = s
        c.height = h
        g.drawImage(a, -x, -y)
        let im = g.getImageData(0, 0, s, h),
          d = im.data,
          left = s,
          top = h,
          right = 0,
          bottom = 0
        for (let j = 0; j < h; j++)
          for (let l = 0; l < s; l++) {
            let ix = (j * s + l) * 4 + 3
            if (d[ix] < 96) {
              d[ix] = 0
              continue
            }
            left = Math.min(left, l)
            top = Math.min(top, j)
            right = Math.max(right, l)
            bottom = Math.max(bottom, j)
          }
        c.width = right - left + 1
        c.height = bottom - top + 1
        g.putImageData(im, -left, -top)
        sprites[v] = c
      })
    }),
  )
}
