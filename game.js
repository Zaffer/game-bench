import {
  Y,
  TAU,
  clamp,
  rng,
  dist,
  sites,
  roads,
  zone,
  objs,
  wet,
  bridge,
  river,
  loadArt,
  sprites,
  terrain,
} from './world.js'
const $ = (id) => document.getElementById(id),
  canvas = $('world'),
  ctx = canvas.getContext('2d', { alpha: false }),
  key = 'emberwake:save'
const { sin, cos, atan2, round, abs, random, hypot } = Math
const xy = (x = 0, y = 0) => ({ x, y }),
  angle = (a, b) => atan2((b.y - a.y) / Y, b.x - a.x)
function move(a, r, n) {
  a.x += cos(r) * n
  a.y += sin(r) * n * Y
}
function fresh() {
  return {
    v: 1,
    x: 0,
    y: 0,
    hp: 100,
    mp: 60,
    gold: 24,
    pots: 3,
    xp: 0,
    lv: 1,
    quest: false,
    lit: [],
    looted: [],
    fruit: 1,
    fox: 1,
    sword: 0,
    ward: 0,
    crop: 0,
    deck: [0, 1, 2],
    wins: 0,
    boons: [],
    cycle: 0,
    ending: '',
    mute: false,
    seed: Math.floor(random() * 100000),
    kills: [],
    deaths: 0,
  }
}
let s = fresh(),
  saveError = false
try {
  let t = JSON.parse(localStorage.getItem(key))
  if (t?.v === 1) s = { ...s, ...t }
} catch {}
const hero = (x, y) => ({
  x,
  y,
  hp: 100,
  mp: 60,
  cd: [0, 0, 0, 0, 0],
  aim: 0,
  face: 1,
  dash: 0,
  ifr: 0,
  walk: 0,
  swing: 0,
  combo: 0,
  chain: 0,
  flash: 0,
})
let p = Object.assign(hero(s.x, s.y), { hp: s.hp, mp: s.mp }),
  ally = null,
  pet = { ...xy(p.x - 32, p.y + 13), cd: 0, face: 1 }
let time = 0,
  dt = 0,
  scene = '',
  toastTime = 0,
  enemies = [],
  shots = [],
  effects = [],
  active = -1,
  shake = 0,
  goal = null,
  near = null,
  duel = false,
  net = null,
  remote = {},
  guest = false
let lastSave = 0,
  cam = xy(p.x, p.y),
  boss = null,
  gamepad = false,
  walked = 0
function save() {
  if (guest || duel) return
  try {
    Object.assign(s, { x: round(p.x), y: round(p.y), hp: Math.max(1, Math.ceil(p.hp)), mp: Math.ceil(p.mp) })
    localStorage.setItem(key, JSON.stringify(s))
  } catch {
    saveError = true
  }
}
window.addEventListener('pagehide', save)
let ac,
  music = 0,
  noteIndex = 0
function unlock() {
  if (!ac) {
    if (!navigator.userActivation?.hasBeenActive) return
    ac = new AudioContext()
  }
  if (ac.state === 'suspended') ac.resume()
}
function tone(freq, duration = 0.15, type = 'sine', vol = 0.06, end = freq, delay = 0) {
  if (!ac || s.mute || document.hidden) return
  let o = ac.createOscillator(),
    g = ac.createGain(),
    t = ac.currentTime + delay
  o.type = type
  o.frequency.value = freq
  o.frequency.exponentialRampToValueAtTime(end, t + duration)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.009)
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  o.connect(g).connect(ac.destination)
  o.start(t)
  o.stop(t + duration + 0.01)
}
function chime() {
  ;[523, 659, 784, 1046].forEach((n, i) => tone(n, 0.65, 'sine', 0.075, n, i * 0.085))
}
function soundtrack() {
  music -= dt
  if (music > 0 || !ac || s.mute) return
  let notes = [293.66, 440, 587.33, 659, 784, 659, 440, 392, 261.63, 392, 523, 587, 659, 587, 392, 330]
  let i = noteIndex++ % 16,
    f = notes[i] * (active >= 0 ? 0.75 : 1)
  tone(f, 0.9, 'sine', 0.022)
  if (i % 4 === 0) tone(notes[i & 8] / 2, 2.4, 'triangle', 0.034)
  music = active >= 0 ? 0.23 : 0.49
}
function toast(t) {
  $('notice').textContent = t
  toastTime = 2.45
}
function fx(kind, o, d, color, extra = {}) {
  effects.push({ kind, x: o.x, y: o.y, t: d, d, color, ...extra })
}
function sparks(o, color, n = 10) {
  for (let i = 0; i < n; i++)
    fx('spark', o, 0.23 + random() * 0.42, color, {
      vx: random() * 80 - 40,
      vy: -random() * 79,
      z: random() * 17,
    })
}
function pop(o, text, color = '#fff6c9') {
  fx('text', o, 0.78, color, { text })
}
const has = (b) => s.boons.includes(b),
  maxHP = () => (duel ? 100 : 100 + 10 * (s.lv - 1) + s.ward * 15 + (has('Oak heart') ? 30 : 0)),
  maxMP = () => (duel ? 60 : 60 + 5 * (s.lv - 1))
const nextXP = () => 36 + 12 * s.lv
function xp(n) {
  s.xp += n
  if (s.xp >= nextXP()) {
    s.xp -= nextXP()
    s.lv++
    p.hp = maxHP()
    p.mp = maxMP()
    chime()
    sparks(p, '#ffcf47', 24)
    toast('Level ' + s.lv + '   ·   Vitality and power increased')
  }
}
function monster(type, x, y, group = -1, id = -1) {
  let hp =
    { wolf: 72, mage: 64, king: 1650 }[type] *
    (group >= 0 && group < 3 ? 1.25 + s.lit.length * 0.18 : 1) *
    (1 + s.cycle * 0.35) *
    (ally ? 1.38 : 1)
  let e = {
    type,
    x,
    y,
    hp,
    max: hp,
    group,
    id,
    cd: 0.55,
    wind: 0,
    freeze: 0,
    flash: 0,
    face: 1,
    home: xy(x, y),
    phase: 0,
    walk: 0,
  }
  enemies.push(e)
  return e
}
function populate() {
  let r = rng(s.seed),
    id = 0
  enemies = []
  shots = []
  effects = []
  active = -1
  for (let road of roads.slice(0, 8)) {
    for (let i = 1; i < road.length - 1; i++) {
      if (i === 1 && road.length === 5 && road[0][0] === 0) continue
      for (let j = 0; j < 2; j++) {
        let x = road[i][0] + r() * 110 - 55,
          y = road[i][1] + r() * 78 - 39,
          type = r() < 0.34 ? 'mage' : 'wolf'
        if (!s.kills.includes(id) && hypot(x, y / Y) > 319 && !sites.some((v) => dist(v, xy(x, y)) < 200))
          monster(type, x, y, -1, id)
        id++
      }
    }
  }
}
function arena(i) {
  active = i
  let o = sites[i]
  s.quest = true
  if (i === 3) {
    let king = monster('king', o.x, o.y + 101, i)
    king.stage = 1
    king.cd = 0.24
    setText($('notice'), '')
  } else {
    let count = 3 + s.lit.length
    for (let k = 0; k < count; k++) {
      let a = (TAU * k) / count + 0.13 * i
      let e = monster(
        k === 0 || (i === 1 && k === 2) ? 'mage' : 'wolf',
        o.x + cos(a) * 137,
        o.y + sin(a) * 90,
        i,
      )
      if (k === (i === 1 ? 0 : 1)) {
        e.elite = true
        e.hp = e.max = round(e.max * 2.2)
      }
    }
    setText($('notice'), '')
  }
  tone(240, 0.7, 'triangle', 0.18, 46)
  save()
}
const boons = {
  Wildfire: 'Fireballs split into three missiles.',
  'Oak heart': 'Gain 30 maximum health.',
  'Blood bloom': 'Heal 7 health with every defeat.',
  'Winter sun': 'Frost Nova reaches farther and recharges twice as fast.',
  Afterimage: 'Your dash leaves a damaging shockwave.',
  'Star edge': 'Every third cut releases a piercing wave.',
}
function cleared() {
  let i = active
  if (i < 0 || enemies.some((e) => e.group === i && e.hp > 0)) return
  active = -1
  shots = []
  s.gold += 18
  p.hp = maxHP()
  p.mp = maxMP()
  s.pots = 3
  chime()
  if (i === 3) {
    s.ending = 'choice'
    save()
    return ending()
  }
  s.lit.push(i)
  let arr = Object.keys(boons).filter((b) => !has(b)),
    r = rng(s.seed + i + s.lit.length * 91)
  s.offers = Array.from({ length: 3 }, () => arr.splice(Math.floor(r() * arr.length), 1)[0])
  save()
  offer()
}
function offer() {
  let site = sites[s.lit.at(-1)]
  menu(
    'gift',
    'Flame of ' + site.gift,
    '<p>“' + site.line + '”</p><p><b>Choose a gift for this journey</b></p>',
    s.offers.map((b) => [
      '<div><b>' + b + '</b><br> ' + boons[b] + '</div>',
      () => {
        s.boons.push(b)
        s.offers = null
        p.hp = maxHP()
        closeMenu()
        toast(s.lit.length === 3 ? 'The Ashen Gate is open' : 'Flame restored  ·  +18 gold')
        save()
      },
    ]),
    true,
  )
}
function ending() {
  menu(
    'ending',
    'The Hollow Crown',
    '<p>The helm falls. Beneath it, the king is asleep. He drew every dream in Briar Glen into his crown to spare his people the pain of winter.</p><p>“I forgot,” he whispers, “what else a dream can hold.”</p>',
    [
      ['Break the crown', () => finish('break')],
      ['Give back the memories', () => finish('return')],
    ],
    true,
  )
}
function finish(v) {
  s.ending = v
  s.gold += 40
  save()
  chime()
  menu(
    'victory',
    'Briar Glen wakes',
    '<p>' +
      (v === 'return'
        ? 'Courage, mercy and joy return. The king wakes first and walks home to light every hearth.'
        : 'Gold turns to fireflies. The king lays down his title and starts the long walk home.') +
      '</p><p>Doors open. A fiddle plays. Pip vanishes beneath a crowd of children. For the first time in a hundred nights, nobody sleeps through dawn.</p><p><b>Chapter complete   ·   +40 gold</b></p>',
    [
      ['Explore the valley', closeMenu],
      ['Start a harder journey', cycle],
    ],
    true,
  )
}
function cycle() {
  s.cycle++
  s.seed += 517
  s.lit = []
  s.looted = []
  s.kills = []
  s.ending = ''
  s.boons = []
  populate()
  home()
  toast('Journey ' + (s.cycle + 1) + '   ·   New patrols and gifts')
}
function home() {
  closeMenu()
  Object.assign(p, hero(0, 0), { hp: maxHP(), mp: maxMP() })
  if (ally) Object.assign(ally, hero(-32, 10), { hp: maxHP() })
  Object.assign(pet, xy(-32, 13))
  cam = xy()
  s.pots = 3
  shots = []
  effects = []
  enemies = enemies.filter((e) => e.group < 0)
  active = -1
  goal = null
  save()
}
function hit(e, n, source, knock = 0) {
  if (e.hp <= 0) return
  if (e === p || e === ally) {
    if (e.ifr > 0) {
      if (e.perfect > 0 && !duel) {
        e.perfect = 0
        e.charged = 2
        e.mp = Math.min(maxMP(), e.mp + 15)
        pop(e, 'Perfect!', '#6affef')
        sparks(e, '#74edff', 18)
        tone(590, 0.28, 'triangle', 0.06, 1030)
      }
      return
    }
    e.ifr = 0.48
    e.flash = 0.19
    e.hp = Math.max(0, e.hp - n)
    shake = 3
    tone(107, 0.25, 'sawtooth', 0.045, 37)
    pop(e, '−' + n, '#ff7566')
    sparks(e, '#ff7355')
    if (e.hp <= 0) {
      if (duel) return endDuel(e === p ? 'Player 2' : 'Kael')
      if (e === ally) {
        ally.down = 7
        toast('Ally revives in 7s')
        return
      }
      s.deaths++
      stopDefense()
      populate()
      home()
      menu(
        'fell',
        'Back at the fire',
        '<p>Pip drags you out of the mist. The forest stirs again, but the flames you saved still burn.</p>',
        [['Rise again', closeMenu]],
      )
    }
    return
  }
  if (e.shield) return
  let frozen = e.freeze > 0
  if (frozen) n = round(n * 1.5)
  e.hp -= n
  e.flash = 0.12
  if (e.type === 'king' && e.stage < 3 && e.hp <= e.max * (1 - e.stage / 3)) {
    e.hp = Math.ceil(e.max * (1 - e.stage / 3))
    e.shield = true
    e.stage++
    e.wind = 0
    e.freeze = 0
    e.cd = 0.35
    for (let j of [-1, 1]) {
      let guard = monster(e.stage === 2 ? 'wolf' : 'mage', e.x + 112 * j, e.y - 30, 3)
      guard.hp = guard.max = round(guard.hp * 2)
      sparks(guard, '#f878ff', 15)
    }
    fx('ring', e, 0.48, '#d3a5ff', { radius: 132 })
    toast('Shatter the shield   ·   Defeat both guards')
  }
  if (knock && e.type !== 'king' && !e.elite) move(e, angle(source, e), knock)
  pop(e, n, frozen ? '#91faff' : '#fff4d2')
  sparks(e, frozen ? '#aafaff' : '#ffbd60', 6)
  tone(157, 0.085, 'triangle', 0.09, 45)
  if (e.hp <= 0) {
    if (e.id >= 0) s.kills.push(e.id)
    sparks(e, '#ed94ff', 18)
    s.gold += 5
    xp(e.type === 'king' ? 72 : 16)
    if (has('Blood bloom')) p.hp = Math.min(maxHP(), p.hp + 7)
    tone(560, 0.22, 'sine', 0.045, 1050)
  }
}
function targets(a) {
  return duel ? [a === p ? ally : p].filter(Boolean) : enemies.filter((e) => e.hp > 0 && !e.shield)
}
function nearest(a, list, d) {
  let found
  for (let b of list) {
    let r = dist(a, b)
    if (r < d && b.hp > 0) {
      d = r
      found = b
    }
  }
  return found
}
function shoot(o, a, speed, n, type, life = 1.5) {
  shots.push({ x: o.x, y: o.y, a, speed, n, type, life, owner: o === p ? 1 : o === ally ? 2 : 0, passed: [] })
}
const costs = [0, 0, 14, 23, 0],
  timers = [0.32, 1.22, 1.04, 5, 0.8]
function cast(a, i, dir) {
  if (!a || a.hp <= 0 || a.cd[i] > 0 || a.mp < costs[i] || a.dash > 0) return
  let list = targets(a),
    target = nearest(a, list, i === 0 ? 75 : 263),
    r = dir ?? (target ? angle(a, target) : a.aim)
  if (i === 4) {
    if (duel || s.pots <= 0 || a.hp >= maxHP()) {
      a.cd[4] = 0.4
      if (a === p) toast(duel ? 'No potions in duels' : s.pots ? 'Health is full' : 'Refill at the campfire')
      return
    }
    s.pots--
    a.hp = Math.min(maxHP(), a.hp + 55)
    sparks(a, '#7fffb0')
    tone(380, 0.34, 'sine', 0.08, 800)
  }
  a.mp -= costs[i]
  a.cd[i] = timers[i]
  if (i < 3) {
    a.aim = r
    a.face = cos(r) < 0 ? -1 : 1
  }
  let power = duel ? 1 : 1 + (s.lv - 1) * 0.045 + s.sword * 0.17
  if (i === 0) {
    a.combo = a.chain > 0 ? (a.combo + 1) % 3 : 0
    a.chain = 0.81
    a.swing = 0.22
    let fin = a.combo === 2
    if (a.charged > 0) {
      power *= 2
      fin = true
      a.charged = 0
    }
    if (fin) a.cd[i] = 0.46
    fx('slash', a, 0.21, fin ? '#ffd26c' : '#a8f6ff', { a: r, rev: a.combo === 1, fin })
    tone(fin ? 350 : 560, 0.15, 'triangle', 0.06, 54)
    if (target && dist(a, target) > 31) move(a, r, 8)
    for (let e of list)
      if (dist(a, e) < (fin ? 66 : 56) && (fin || cos(angle(a, e) - r) > -0.45)) {
        hit(e, round((fin ? 34 : 21) * power), a, fin ? 14 : 3)
        a.mp = Math.min(maxMP(), a.mp + 6)
        shake = fin ? 2 : 1
      }
    if (fin && has('Star edge') && !duel) shoot(a, r, 234, round(29 * power), 'wave')
  }
  if (i === 1) {
    a.dash = 0.16
    a.ifr = 0.33
    a.perfect = 0.21
    tone(310, 0.17, 'sine', 0.07, 68)
    if (has('Afterimage') && !duel) {
      fx('ring', a, 0.34, '#6dfbcc', { radius: 88 })
      for (let e of list) if (dist(a, e) < 88) hit(e, 32, a)
    }
  }
  if (i === 2) {
    for (let q of has('Wildfire') && !duel ? [-0.23, 0, 0.23] : [0])
      shoot(a, r + q, 248, round((q ? 15 : 35) * power), 'fire')
    tone(90, 0.25, 'sawtooth', 0.045, 412)
  }
  if (i === 3) {
    let radius = has('Winter sun') && !duel ? 137 : 102
    if (radius > 102) a.cd[3] /= 2
    fx('ice', a, 0.49, '#a4f5ff', { radius })
    sparks(a, '#9edfff', 30)
    tone(994, 0.42, 'triangle', 0.06, 210)
    for (let e of list)
      if (dist(a, e) < radius) {
        hit(e, round(24 * power), a, 6)
        if (!duel) e.freeze = e.type === 'king' ? 0.24 : e.elite ? 0.72 : 1.55
      }
  }
}
const solids = objs.filter((o) => ['house', 'market', 'oak', 'pine', 'gold'].includes(o.kind))
function drive(a, u) {
  if (a.hp <= 0) {
    if ((a.down -= dt) <= 0) Object.assign(a, hero(p.x - 30, p.y), { hp: maxHP() })
    return
  }
  a.cd = a.cd.map((v) => Math.max(0, v - dt))
  a.perfect = (a.perfect || 0) - dt
  a.charged = (a.charged || 0) - dt
  a.ifr -= dt
  a.flash -= dt
  a.chain -= dt
  a.swing -= dt
  a.mp = Math.min(maxMP(), a.mp + dt * 6)
  let moving = hypot(u.x, u.y) > 0.14,
    r = moving ? atan2(u.y, u.x) : a.aim
  if (moving && a.dash <= 0 && a.swing < 0.08) {
    a.aim = r
    if (abs(u.x) > 0.15) a.face = u.x < 0 ? -1 : 1
  }
  if (u.dash) cast(a, 1, r)
  if (u.ice) cast(a, 3)
  if (u.fire) cast(a, 2, u.aim)
  if (u.hit) cast(a, 0, u.aim)
  if (u.pot) cast(a, 4)
  if (a.dash > 0 || moving) {
    let dash = a.dash > 0
    let step = dt * (dash ? 500 : a.swing > 0.1 ? 63 : 115) * (!dash && wet(a.x, a.y) ? 0.69 : 1)
    if (!dash && Math.floor(a.walk / Math.PI) !== Math.floor((a.walk + 0.151 * step) / Math.PI)) {
      if (wet(a.x, a.y)) fx('ring', a, 0.48, '#adfffe', { radius: 14 })
      else
        for (let n = 0; n < 3; n++)
          fx('spark', a, 0.22, '#ffe4a495', { vx: random() * 34 - 17, vy: -12, z: 1 })
    }
    if (dash) {
      fx('ghost', a, 0.18, '', { face: a.face })
      a.dash -= dt
    }
    let old = xy(a.x, a.y)
    move(a, dash ? a.aim : r, step)
    if (!dash && !duel) {
      for (let o of solids) {
        if (abs(o.x - a.x) > 54 || abs(o.y - a.y) > 64) continue
        let radius = o.kind === 'house' ? 44 : o.kind === 'market' ? 27 : 10
        let root = xy(o.x, o.y - (radius - 4) * 0.54),
          d = dist(a, root)
        if (d < radius) {
          let side = angle(root, a),
            shift = radius - d
          move(a, side, shift)
          if (d < dist(old, root) && shift > 0.5 * step)
            move(a, side + (sin(side - r) > 0 ? -1 : 1) * Math.PI * 0.5, step * 0.75)
          if (goal && !goal.obj && !goal.enemy && dist(goal, root) < radius) goal = null
        }
      }
    }
    a.x = clamp(a.x, -1070, 1070)
    a.y = clamp(a.y, -675, 675)
    if (
      (duel && hypot(a.x, a.y / Y) > 151) ||
      (ally &&
        ally.hp > 0 &&
        dist(a, a === p ? ally : p) > Math.min(263, canvas.width * 0.71, canvas.height * 1.05) &&
        dist(a, a === p ? ally : p) > dist(old, a === p ? ally : p))
    )
      Object.assign(a, old)
    a.walk += step * 0.151
    if (a === p) walked += step
  } else a.walk = 0
}
function ai(e) {
  e.flash -= dt
  if ((e.freeze -= dt) > 0 || e.hp <= 0) return
  if (e.shield) {
    if (enemies.some((v) => v !== e && v.group === 3 && v.hp > 0)) return
    e.shield = false
    e.cd = 0.42
    sparks(e, '#bda5ff', 24)
    chime()
  }
  let king = e.type === 'king',
    mage = e.type === 'mage',
    t = nearest(e, [p, ally].filter(Boolean), e.group >= 0 ? 520 : 211)
  if (e.group === -2 && defense) t = fire
  let d = t ? dist(e, t) : 1e6
  if (!t || (e.group === -1 && dist(e, e.home) > 275)) {
    e.wind = 0
    if (dist(e, e.home) > 4) move(e, angle(e, e.home), dt * 58)
    return
  }
  e.face = t.x < e.x ? -1 : 1
  if (e.wind > 0) {
    e.wind -= dt
    if (e.wind <= 0) {
      if (e.pattern === 'shot') {
        for (let i = e.elite ? -2 : -1; i <= (e.elite ? 2 : 1); i++)
          shoot(e, e.dir + i * 0.24, 107, 12, 'hex', 2.2)
      } else if (e.pattern === 'burst') {
        for (let i = 0; i < 14; i++) shoot(e, (i * TAU) / 14 + e.phase * 0.16, 95, 14, 'hex', 2.2)
      } else {
        if (e.pattern === 'rush') {
          fx('trail', e, 0.2, '#ff6944', { dir: e.dir, reach: e.reach })
          move(e, e.dir, e.reach)
        }
        let rad = king ? (e.pattern === 'rush' ? 58 : 94) : e.elite ? 51 : 34
        fx('ring', e, 0.27, '#ff6457', { radius: rad })
        if (e.group === -2 && defense && dist(e, fire) < rad) {
          defense.hp -= 12
          pop(fire, '−12', '#ff6048')
        }
        for (let a of [p, ally]) if (a && dist(a, e) < rad) hit(a, king ? 36 : e.elite ? 19 : 12, e)
      }
      e.cd = king ? (e.stage === 3 ? 0.32 : 0.57) : e.elite ? 0.6 : mage ? 1.72 : 1.1
    }
  } else if ((e.cd -= dt) <= 0 && d < (king ? 230 : mage ? 172 : e.elite ? 115 : 44)) {
    e.dir = angle(e, t)
    e.phase++
    e.pattern = king ? (e.phase % 3 === 0 ? 'burst' : d < 74 ? 'cleave' : 'rush') : mage ? 'shot' : 'rush'
    e.wind = e.delay = king ? 0.78 : mage ? 0.65 : 0.49
    e.reach = Math.min(d, king ? 160 : e.elite ? 100 : 32)
  } else {
    if (d > (mage ? 116 : king ? 48 : 22)) {
      move(e, angle(e, t), dt * (king ? 68 : mage ? 44 : 73))
      e.walk += dt * 14
    } else e.walk = 0
  }
}
function combat() {
  if (!duel) {
    if (defense) guard()
    let victim = nearest(p, targets(p), 158),
      a = victim || xy(p.x - 31 * p.face, p.y + 12)
    if (dist(pet, a) > 17) {
      pet.walk = (pet.walk || 0) + dt * 20
      pet.face = pet.x < a.x ? 1 : -1
      move(pet, angle(pet, a), Math.min(dist(pet, a), dt * 153))
    } else pet.walk = 0
    if ((pet.cd -= dt) < 0 && victim && dist(pet, a) < 32) {
      pet.cd = 1.28
      hit(a, 5 + s.fox * 4, pet)
      fx('ring', pet, 0.18, '#ffda80', { radius: 19 })
    }
    for (let e of enemies) {
      if (dist(e, p) > 520) continue
      ai(e)
      if (scene) return
      // Leave room to read the next melee windup after a pounce.
      if (!e.wind && !e.shield)
        for (let a of [p, ally]) {
          if (!a || a.dash > 0 || a.hp <= 0) continue
          let gap = (e.type === 'king' ? 36 : 19) - dist(a, e)
          if (gap > 0) move(e, angle(a, e), Math.min(gap, dt * 143))
        }
      for (let b of enemies)
        if (e !== b && abs(e.x - b.x) < 25 && dist(e, b) < 24) move(e, angle(b, e), dt * 22)
    }
    enemies = enemies.filter((e) => e.hp > 0)
  }
  for (let b of shots) {
    b.life -= dt
    move(b, b.a, b.speed * dt)
    let src = b.owner === 1 ? p : ally
    for (let e of b.owner ? targets(src) : [p, ally]) {
      if (!e || dist(b, e) > (e.type === 'king' ? 26 : 16) || b.passed.includes(e)) continue
      if (b.type === 'wave') b.passed.push(e)
      else b.life = 0
      if (b.type === 'fire' && !duel) {
        fx('ring', b, 0.29, '#ffa337', { radius: 44 })
        sparks(b, '#ff941c', 17)
        for (let v of enemies) if (dist(v, b) < 44) hit(v, b.n, b, 6)
      } else hit(e, b.n, b)
      if (scene) return
      if (!b.life) break
    }
  }
  shots = shots.filter((b) => b.life > 0)
  if (active >= 0) {
    if (dist(p, sites[active]) > 354) {
      enemies = enemies.filter((e) => e.group !== active)
      active = -1
      toast('Encounter reset   ·   Return to the shrine')
    } else cleared()
  }
}
// Rendering uses a low-resolution, nearest-neighbor world and a separate scalable HUD.
const g = ctx
function resize() {
  let scale = Math.max(
    1,
    Math.min(innerWidth / 400, innerHeight / 300, Math.max(innerWidth / 660, innerHeight / 329)),
  )
  if (innerWidth < innerHeight) scale = Math.max(1, innerWidth / 333)
  canvas.width = round(innerWidth / scale)
  canvas.height = round(innerHeight / scale)
  g.imageSmoothingEnabled = false
}
addEventListener('resize', resize)
resize()
function oval(x, y, r, h, c, stroke = 0) {
  g.beginPath()
  g.ellipse(round(x), round(y), r, h, 0, 0, TAU)
  if (stroke) {
    g.strokeStyle = c
    g.lineWidth = stroke
    g.stroke()
  } else {
    g.fillStyle = c
    g.fill()
  }
}
const glows = {}
function glow(x, y, r, c) {
  if (!glows[c]) {
    let f = document.createElement('canvas')
    f.width = f.height = 96
    let j = f.getContext('2d'),
      a = j.createRadialGradient(48, 48, 0, 48, 48, 48)
    a.addColorStop(0, c + 'bf')
    a.addColorStop(0.47, c + '55')
    a.addColorStop(1, c + '00')
    j.fillStyle = a
    j.fillRect(0, 0, 96, 96)
    glows[c] = f
  }
  g.save()
  g.globalCompositeOperation = 'lighter'
  g.drawImage(glows[c], x - r, y - r, r * 2, r * 2)
  g.restore()
}
const scales = new Map()
function sprite(name, x, y, h, face = 1, sway = 0, stride = 0, tinted = false) {
  let im = sprites[name],
    w = round((h * im.width) / im.height)
  let id = name + round(h) + (tinted ? 'ash' : '')
  if (!scales.has(id)) {
    let sheet = document.createElement('canvas')
    sheet.width = w
    sheet.height = round(h)
    let j = sheet.getContext('2d')
    j.imageSmoothingQuality = 'high'
    j.drawImage(im, 0, 0, w, round(h))
    // Retain the dark outlines when reducing the original pixel sheets.
    let pixels = j.getImageData(0, 0, w, round(h)),
      data = pixels.data,
      raw = data.slice()
    for (let i = w * 4; i < data.length - w * 4; i += 4) {
      for (let c = i; c < i + 3; c++)
        data[c] = raw[c] * 1.72 - 0.18 * (raw[c - 4] + raw[c + 4] + raw[c - w * 4] + raw[c + w * 4])
      data[i + 3] = clamp((raw[i + 3] - 54) * 1.58, 0, 255)
    }
    j.putImageData(pixels, 0, 0)
    if (tinted) {
      let tint = document.createElement('canvas')
      tint.width = w
      tint.height = sheet.height
      let c = tint.getContext('2d')
      c.filter = 'hue-rotate(115deg) brightness(.76)'
      c.drawImage(sheet, 0, 0)
      sheet = tint
    }
    scales.set(id, sheet)
  }
  im = scales.get(id)
  g.save()
  g.translate(round(x), round(y))
  g.scale(face, 1)
  if (sway) g.rotate(sway)
  let l = -round(w / 2),
    t = -round(h)
  if (stride && name !== 'mage') {
    let ankle = round(im.height * 0.8),
      split = round(w * (name === 'hero' ? 0.49 : 0.5)),
      leg = im.height - ankle
    g.drawImage(im, 0, 0, w, ankle, l, t, w, ankle)
    for (let j = 0; j < leg; j++) {
      let shift = round(((stride * j) / leg) * 3)
      g.drawImage(im, 0, ankle + j, split, 1, l + shift, t + ankle + j, split, 1)
      g.drawImage(im, split, ankle + j, w - split, 1, l + split - shift, t + ankle + j, w - split, 1)
    }
  } else g.drawImage(im, l, t, w, round(h))
  g.restore()
}
function text(str, x, y, color = '#fff', size = 12) {
  g.font = size + 'px Jersey'
  g.textAlign = 'center'
  g.fillStyle = color
  g.lineWidth = 2
  g.strokeStyle = '#121327'
  g.strokeText(str, round(x), round(y))
  g.fillText(str, round(x), round(y))
}
function gem(x, y, col = '#ffda51', r = 6) {
  for (let c of ['#301e1b', col, '#fff6af']) {
    g.fillStyle = c
    g.beginPath()
    g.moveTo(x, y - r)
    g.lineTo(x + r * 0.82, y)
    g.lineTo(x, y + r)
    g.lineTo(x - r * 0.82, y)
    g.fill()
    r -= 2
  }
}
function shadow(x, y, w) {
  oval(x, y, w, w * 0.39, '#10223442')
  oval(x, y, w * 0.72, w * 0.24, '#1415284f')
}
function fence(x, y, n, dir = 1) {
  for (let i = 0; i < n; i++) {
    let X = x + i * dir * 19,
      A = y + i * 9
    if (i < n - 1)
      for (let j = 0; j < 19; j++) {
        let b = A + Math.floor(j / 2)
        g.fillStyle = '#24312470'
        g.fillRect(X + j * dir, b, 1, 4)
        for (let k of [-11, -5]) {
          g.fillStyle = '#4a2b20'
          g.fillRect(X + j * dir, b + k, 1, 4)
          g.fillStyle = '#b67437'
          g.fillRect(X + j * dir, b + k, 1, 3)
          g.fillStyle = '#ffca71'
          g.fillRect(X + j * dir, b + k, 1, 1)
        }
      }
    g.fillStyle = '#452b22'
    g.fillRect(X - 3, A - 15, 6, 17)
    g.fillStyle = '#986039'
    g.fillRect(X - 2, A - 14, 4, 14)
    g.fillStyle = '#edab5b'
    g.fillRect(X - 2, A - 14, 2, 14)
    g.fillStyle = '#ffdd91'
    g.fillRect(X - 2, A - 15, 4, 2)
  }
}
function drawPlot(x, y) {
  let ripe = s.crop && s.crop <= Date.now()
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) {
      let u = x + (i - j) * 15,
        v = y - 18 + (i + j) * 7
      oval(u, v, 13, 7, '#6d3824')
      oval(u, v - 2, 12, 6, '#935132')
      oval(u, v - 2, 7, 3, '#6e3626')
      if (s.crop) sprite('berries', u, v + 2, ripe ? 17 : 8)
      else {
        g.fillStyle = '#ffc66b'
        g.fillRect(u, v - 4, 3, 2)
      }
    }
}
function drawObject(o) {
  let { x, y, h, kind: k } = o
  if (k === 'plot') return drawPlot(x, y)
  let tree = ['pine', 'oak', 'gold'].includes(k),
    large = tree || ['gate', 'house', 'crystal', 'market', 'well', 'pillar'].includes(k)
  g.save()
  if (large && [p, ally].some((a) => a && abs(a.x - x) < h * 0.46 && a.y < y && a.y > y - h - 14))
    g.globalAlpha = 0.37
  let ash = tree && zone(x, y) === 3 && x < -299
  let bob = sin(time * 3 + x)
  if (k === 'house') {
    for (let q = 0; q < 6; q++) {
      let f = (time * 0.4 + q / 6) % 1
      oval(
        x + 24 + f * 11 + sin(time * 2 + f * 3) * 3,
        y - h - f * 26,
        3 + f * 3,
        4 + f * 3,
        'rgba(240,249,255,' + (1 - f) * 0.25 + ')',
      )
    }
  }
  sprite(
    k,
    x,
    y,
    k === 'fire' ? h + bob * 2 : h,
    o.flip ? -1 : 1,
    k === 'fire' ? 0.044 * sin(time * 7) : 0,
    0,
    ash,
  )
  g.restore()
  if (k === 'lamp') glow(x + (o.flip ? -9 : 9), y - h * 0.57, 19, '#ff981d')
  if (k === 'crystal' || k === 'gate') {
    let lit = s.lit.includes(o.id),
      c = k === 'gate' ? '#b533ff' : lit ? '#ffd050' : '#38dcff'
    glow(x, y - h * 0.65, 36 + bob * 5, c)
    if (lit) gem(x, y - h - 5, '#ffc145')
    for (let q = 0; q < 7; q++) {
      g.fillStyle = c
      g.fillRect(x + sin(time + q * 6.7) * 23, y - ((time * 14 + q * 27) % h), 1, 2)
    }
  }
  if (k === 'fire') {
    glow(x, y - 17, 41 + bob * 4, '#ff630e')
    for (let i = 0; i < 15; i++) {
      let m = (time * 26 + i * 23.8) % 52
      g.fillStyle = m > 38 ? '#ff8923' : '#ffec68'
      g.fillRect(x + sin(i * 7.7 + time * 2) * 8, y - m - 9, 1, 2)
    }
  }
  if (
    (k === 'ranger' && !s.quest) ||
    (o.act === 'altar' &&
      !s.lit.includes(o.id) &&
      (o.id < 3 || s.lit.length === 3) &&
      !s.ending &&
      active < 0)
  ) {
    if (k === 'ranger') text('!', x, y - h - 5 + bob * 2, '#ffda36', 24)
    else gem(x, y - h - 13 + bob * 2)
  }
  if (k === 'chest' && sin(time * 4) > 0.1) text('✦', x + 5, y - h - 1, '#fffac7', 9)
}
function drawActor(a) {
  let npc = a === pet,
    player = a === p || a === ally,
    en = !npc && !player
  let k = npc ? 'fox' : player ? (a.aim < -0.45 && a.aim > -2.72 ? 'back' : 'hero') : a.type
  let h = npc ? 20 : player ? 39 : k === 'king' ? 74 : (k === 'mage' ? 37 : 28) * (a.elite ? 1.38 : 1)
  let { x, y } = a
  if (a.hp <= 0) return
  let bob = en && k === 'mage' ? 3 + sin(time * 4) * 3 : a.walk ? abs(sin(a.walk)) * 3 : sin(time * 3) * 0.6
  shadow(x, y, h * 0.43)
  g.save()
  if (en && [p, ally].some((b) => b && b.y <= y && y - b.y < h * 0.83 && abs(x - b.x) < h * 0.38))
    g.globalAlpha = 0.56
  if (a === ally) g.filter = 'hue-rotate(170deg)'
  if (a.freeze > 0) g.filter = 'brightness(1.5) hue-rotate(-61deg)'
  if (a.flash > 0) g.filter = 'brightness(2.8)'
  if (a.ifr > 0 && a.dash <= 0) g.globalAlpha = 0.76
  let swing = a.swing > 0 ? sin(a.swing * 14) * 0.27 : 0
  sprite(k, x, y - bob, h, a.face, swing + sin(a.walk || 0) * 0.06, sin(a.walk || 0))
  g.restore()
  if (a.elite) gem(x, y - h - 14, '#ec98ff', 5)
  if (a.shield) {
    oval(x, y - 31, 45, 49, '#a541ff4c')
    oval(x, y - 31, 45, 49, '#efb8ff', 2)
    for (let e of enemies)
      if (e !== a && e.group === 3) {
        g.strokeStyle = '#f482ff'
        g.lineWidth = 1
        g.beginPath()
        g.moveTo(x, y - 31)
        g.lineTo(e.x, e.y - 14)
        g.stroke()
      }
  }
  if (a.charged > 0) glow(x, y - 18, 27, '#35ddcc')
  if (a.freeze > 0) glow(x, y - 15, 24, '#3dbdff')
  if (en && a.hp < a.max && k !== 'king') {
    g.fillStyle = '#110f1e'
    g.fillRect(round(x) - 14, round(y - h - 9), 28, 5)
    g.fillStyle = '#fa5458'
    g.fillRect(round(x) - 13, round(y - h - 8), (26 * a.hp) / a.max, 3)
  }
  if (ally && player) text(a === p ? 'P1' : 'P2', x, y - 43, a === p ? '#ffdf77' : '#8bffff', 11)
}
function warning(e) {
  if (e.wind <= 0 || e.freeze > 0) return
  let b = xy(e.x, e.y),
    r = e.type === 'king' ? (e.pattern === 'rush' ? 58 : 94) : e.elite ? 51 : 34
  if (e.pattern === 'rush') move(b, e.dir, e.reach)
  if (e.pattern === 'shot') {
    g.lineWidth = 2
    g.strokeStyle = '#ff648295'
    for (let j = -1; j <= 1; j++) {
      let end = xy(b.x, b.y)
      move(end, e.dir + j * 0.24, 188)
      g.beginPath()
      g.moveTo(b.x, b.y)
      g.lineTo(end.x, end.y)
      g.stroke()
    }
  } else {
    oval(b.x, b.y, r, r * Y, '#f4214350')
    oval(b.x, b.y, r, r * Y, '#ff6757', 1.5)
    let k = r * (1 - e.wind / e.delay)
    oval(b.x, b.y, k, k * Y, '#ffcc96', 1)
  }
}
function drawFX(f) {
  let { x, y, kind, color, t, d } = f,
    v = 1 - t / d
  g.save()
  g.globalAlpha = Math.min(1, t * 6)
  if (kind === 'trail') {
    g.strokeStyle = color
    g.lineWidth = 9
    g.beginPath()
    g.moveTo(x, y - 10)
    g.lineTo(x + cos(f.dir) * f.reach, y - 10 + sin(f.dir) * Y * f.reach)
    g.stroke()
  }
  if (kind === 'ghost') {
    g.globalAlpha = t * 2.5
    sprite('hero', x, y, 38, f.face)
  }
  if (kind === 'spark') {
    g.fillStyle = color
    let l = d - t
    g.fillRect(round(x + f.vx * l), round(y - f.z + f.vy * l + 85 * l * l), 2, 2)
  }
  if (kind === 'text') text(f.text, x, y - 35 - v * 23, color, 16)
  if (kind === 'ring' || kind === 'ice') {
    let r = f.radius * (1 - (1 - v) ** 3)
    oval(x, y, r, r * Y, color, 2)
    if (kind === 'ice') {
      oval(x, y, r, r * Y, '#696aff4a')
      for (let i = 0; i < 22; i++) {
        let a = (i * TAU) / 22,
          X = x + cos(a) * r,
          B = y + sin(a) * r * Y
        g.fillStyle = i % 2 ? '#60daff' : '#c6ffff'
        g.beginPath()
        g.moveTo(X - 6, B)
        g.lineTo(X + 6, B)
        g.lineTo(X + cos(a) * 12, B - 29 * (1 - v))
        g.fill()
      }
    }
  }
  if (kind === 'slash') {
    g.translate(x, y - 13)
    g.scale(1, Y)
    g.rotate(f.a)
    if (f.rev) g.scale(1, -1)
    for (let i = 0; i < 17; i++) {
      let a = v * (f.fin ? 6 : 3.5) - (f.fin ? 3 : 1.7) - i * 0.102
      g.beginPath()
      g.arc(0, 0, f.fin ? 53 : 43, a, a + 0.13)
      g.lineWidth = 10 - i * 0.55
      g.strokeStyle = i < 5 ? '#fff' : color
      g.stroke()
    }
  }
  g.restore()
}
let edge
function render() {
  let w = canvas.width,
    h = canvas.height
  let left = round(cam.x - w / 2 + shake * (random() - 0.5)),
    top = round(cam.y - h * 0.54 + shake * (random() - 0.5))
  g.setTransform(1, 0, 0, 1, -left, -top)
  terrain(g, left, top, w, h)
  let visible = objs.filter(
    (o) =>
      o.x > left - 100 &&
      o.x < left + w + 100 &&
      o.y > top - 15 &&
      o.y < top + h + 151 &&
      !(o.act === 'chest' && s.looted.includes(o.id)),
  )
  let list = duel
    ? [p, ally]
    : [
        p,
        pet,
        ...enemies.filter(
          (a) => a.hp > 0 && a.x > left - 60 && a.x < left + w + 60 && a.y > top - 40 && a.y < top + h + 80,
        ),
        ...(ally ? [ally] : []),
      ]
  for (let i = 0; i < 100; i++) {
    let x = left + ((((i * 97 + sin(i) * 78 + time * 8) % w) + w) % w),
      y = 178 + 0.38 * x + 22 * sin(x * 0.021) + sin(i * 9) * 29
    if (y > top && y < top + h && !bridge(x, y)) {
      g.fillStyle = '#cbffffa6'
      g.fillRect(round(x), round(y), round(4 + sin(time * 3 + i) * 3), 1)
    }
  }
  if (duel) oval(0, 0, 151, 151 * Y, '#ffd868', 2)
  for (let o of visible) {
    let tree = ['pine', 'oak', 'gold'].includes(o.kind)
    if (tree) oval(o.x + 10, o.y + 3, o.h * 0.48, o.h * 0.23, '#082a3642')
    if (o.kind !== 'plot') shadow(o.x, o.y - 3, o.h * (tree ? 0.32 : o.kind === 'lamp' ? 0.18 : 0.43))
  }
  fence(-104, 64, 4, -1)
  fence(-202, -16, 4, -1)
  fence(132, 54, 5)
  fence(14, -73, 3)
  if (s.ending && s.ending !== 'choice' && !duel) {
    for (let [x, y, f] of [
      [-110, 1, 1],
      [-310, 29, -1],
      [293, 8, -1],
      [188, 100, -1],
    ]) {
      if (x < left - 20 || x > left + w + 20) continue
      shadow(x, y, 12)
      sprite('ranger', x, y, 27 + sin(x) * 3, f)
      glow(x, y - 13, 15, '#ff9b1b')
    }
  }
  if (!duel)
    for (let t of turrets.slice(0, s.towers || 0)) {
      sprite('crystal', t.x, t.y, 33)
      glow(t.x, t.y - 20, 13, '#44efff')
    }

  for (let e of list) if (e.type) warning(e)
  if (goal) {
    oval(goal.x, goal.y, 10, 5, '#fff4ac', 1)
    gem(goal.x, goal.y, '#ffe798', 4)
  }
  for (let o of visible.concat(list).sort((a, b) => a.y - b.y)) o.kind ? drawObject(o) : drawActor(o)
  for (let b of shots) {
    let x = b.x,
      y = b.y - 14,
      c = b.type === 'hex' ? '#ff32fc' : b.type === 'fire' ? '#ff670c' : '#49eafa'
    glow(x, y, 18, c)
    for (let i = 5; i >= 0; i--)
      oval(x - cos(b.a) * i * 2, y - sin(b.a) * i * Y * 2, 6 - i, 6 - i, i ? c : '#fff8c9')
  }
  effects.forEach(drawFX)
  // Drifting pollen, ambient motes and an edge vignette.
  g.setTransform(1, 0, 0, 1, 0, 0)
  for (let i = 0; i < 57; i++) {
    let x = (((i * 151.1 - time * 6 - left * 0.83) % w) + w) % w,
      y = (((i * 43.6 + sin(i * 7.8) * 83 + time * 6 - top * 0.83) % h) + h) % h
    x += sin(time + i * 29) * 6
    if (i % 6 === 0) {
      glow(x, y, 6, '#fca523')
      g.fillStyle = '#fff8b1'
    } else g.fillStyle = i % 2 ? '#ffe07cad' : '#ffffb099'
    g.fillRect(x | 0, y | 0, 2, 1)
  }
  if (!edge || edge.w !== w || edge.h !== h) {
    let grad = g.createRadialGradient(w / 2, h / 2, h * 0.21, w / 2, h / 2, hypot(w, h) * 0.54)
    grad.addColorStop(0, '#0b102300')
    grad.addColorStop(0.55, '#09102713')
    grad.addColorStop(1, '#020a21a0')
    edge = { w, h, grad }
  }
  g.fillStyle = edge.grad
  g.fillRect(0, 0, w, h)
  if (p.flash > 0) {
    g.fillStyle = '#ff443822'
    g.fillRect(0, 0, w, h)
  }
}
function objective() {
  if (!s.quest) return { ...objs.find((o) => o.act === 'ranger'), name: 'Mira in Briar Glen' }
  if (s.ending) return sites[4]
  if (active >= 0) return sites[active]
  if (s.lit.length === 3) return sites[3]
  return sites
    .slice(0, 3)
    .filter((v, i) => !s.lit.includes(i))
    .sort((a, b) => dist(p, a) - dist(p, b))[0]
}
let chart
function drawChart() {
  chart = document.createElement('canvas')
  chart.width = 1140
  chart.height = 720
  let j = chart.getContext('2d'),
    r = rng(56231)
  j.scale(0.5, 0.5)
  j.translate(1140, 720)
  j.fillStyle = '#193a4b'
  j.fillRect(-1140, -720, 2280, 1440)
  const colors = ['#ab7d3d', '#547f91', '#42746d', '#594660', '#539445']
  for (let y = -700; y < 700; y += 12)
    for (let x = -1100; x < 1100; x += 12) {
      let z = zone(x + sin(y / 24) * 24 + r() * 20, y + cos(x / 37) * 24 + r() * 20)
      j.fillStyle = colors[z]
      j.fillRect(x, y, 12, 12)
      j.fillStyle = 'rgba(0,12,24,' + r() * 0.1 + ')'
      j.fillRect(x, y, 12, 12)
    }
  for (let o of objs)
    if (['pine', 'oak', 'gold'].includes(o.kind)) {
      let { x, y } = o
      j.fillStyle = '#092c3759'
      j.beginPath()
      j.arc(x, y, 39, 0, TAU)
      j.fill()
      for (let col of ['#183841', '#326055']) {
        j.fillStyle = col
        j.beginPath()
        j.moveTo(x, y - 25)
        j.lineTo(x + 19, y + 15)
        j.lineTo(x - 19, y + 15)
        j.fill()
        y -= 7
      }
    }
  j.beginPath()
  for (let x = -1100; x < 1100; x += 10) j.lineTo(x, 178 + 0.38 * x + 22 * sin(x * 0.021))
  j.strokeStyle = '#194658'
  j.lineWidth = 83
  j.stroke()
  j.strokeStyle = '#45aabe'
  j.lineWidth = 66
  j.stroke()
  for (let path of roads) {
    j.beginPath()
    path.forEach(([x, y]) => j.lineTo(x, y))
    j.strokeStyle = '#876642'
    j.lineWidth = 29
    j.stroke()
    j.strokeStyle = '#ebbe7d'
    j.lineWidth = 17
    j.stroke()
  }
  for (let o of objs)
    if (o.kind === 'market' || o.kind === 'house' || o.kind === 'well')
      j.drawImage(sprites[o.kind], o.x - 39, o.y - 48, 78, 78)
}
function atlas(c, full = false) {
  let j = c.getContext('2d'),
    w = c.width,
    h = c.height,
    z = full ? w / 2280 : w / 950
  j.setTransform(z, 0, 0, z, w / 2 - (full ? 0 : p.x * z), h / 2 - (full ? 0 : p.y * z))
  if (!chart) drawChart()
  const dot = (a, r, color) => {
    j.fillStyle = color
    j.beginPath()
    j.arc(a.x, a.y, r / z, 0, TAU)
    j.fill()
  }
  j.fillStyle = '#193a4b'
  j.fillRect(-2400, -1800, 4800, 3600)
  j.drawImage(chart, -1140, -720, 2280, 1440)
  for (let a of sites) {
    if (!full && a === sites[4]) continue
    dot(a, 7, '#171b25')
    dot(a, 5, a === sites[3] ? '#c47afd' : s.lit.includes(sites.indexOf(a)) ? '#ffdc5c' : '#8cfaff')
  }
  for (let e of enemies)
    if (e.hp > 0 && (!full || dist(p, e) < 370)) {
      dot(e, 4, '#511c31')
      dot(e, 2.8, '#ff6561')
    }
  let a = objective(),
    r = atan2(a.y - p.y, a.x - p.x),
    d = Math.min(hypot(a.x - p.x, a.y - p.y), (w * 0.415) / z)
  j.save()
  j.translate(full ? a.x : p.x + cos(r) * d, full ? a.y : p.y + sin(r) * d)
  j.rotate(Math.PI / 4)
  j.fillStyle = '#37212b'
  j.fillRect(-7 / z, -7 / z, 14 / z, 14 / z)
  j.fillStyle = '#ffd146'
  j.fillRect(-5 / z, -5 / z, 10 / z, 10 / z)
  j.restore()
  if (ally) dot(ally, 5, '#95efff')
  j.save()
  j.translate(p.x, p.y)
  j.rotate(p.aim)
  j.scale(1 / z, 1 / z)
  j.beginPath()
  j.moveTo(10, 0)
  j.lineTo(-7, -7)
  j.lineTo(-4, 0)
  j.lineTo(-7, 7)
  j.closePath()
  j.lineWidth = 3
  j.strokeStyle = '#242235'
  j.stroke()
  j.fillStyle = '#fff'
  j.fill()
  j.restore()
  if (full)
    for (let a of sites) {
      j.font = '66px Jersey'
      j.textAlign = 'center'
      j.lineWidth = 12
      j.strokeStyle = '#111929'
      j.fillStyle = '#fff0c5'
      j.strokeText(a.name, a.x, a.y - 64)
      j.fillText(a.name, a.x, a.y - 64)
    }
}
const actions = ['Strike', 'Dash', 'Fireball', 'Frost Nova', 'Potion'],
  keys = ['J', 'Space', 'Q', 'E', 'R'],
  padkeys = ['X', 'A', 'RT', 'Y', 'LB']
let held = {},
  touch = {},
  stick = xy(),
  finger,
  anchor,
  buttons = [],
  padPrev = [],
  menuButtons = [],
  focus = 0
function drawKeys() {
  buttons.forEach((b, i) => (b.querySelector('kbd').textContent = (gamepad ? padkeys : keys)[i]))
  $('map').lastElementChild.textContent = gamepad ? 'View' : 'M'
  $('bag').lastElementChild.textContent = gamepad ? 'RS' : 'B'
}
actions.forEach((v, i) => {
  let b = document.createElement('button')
  b.className = 'slot'
  b.title = v + (costs[i] ? ' · ' + costs[i] + ' mana' : '')
  b.ariaLabel = v
  b.innerHTML =
    '<span class="skill" style="background-position:' +
    (i % 3) * 50 +
    '% ' +
    (i < 3 ? 0 : 100) +
    '%"></span><em></em><small></small><kbd></kbd>'
  b.onpointerdown = (e) => {
    unlock()
    b.setPointerCapture(e.pointerId)
    touch[i] = true
    queue(i)
  }
  b.onlostpointercapture = () => (touch[i] = false)
  $('hotbar').append(b)
  buttons.push(b)
})
drawKeys()
function setText(el, t) {
  if (el.textContent !== String(t)) el.textContent = t
}
const labels = {
  ranger: 'Speak to Mira',
  sign: 'Read sign',
  fire: 'Campfire',
  home: 'Hearth lodge',
  well: 'Draw healing water',
  market: 'Trade',
  chest: 'Open chest',
  farm: 'Plant sunberries',
  berries: 'Pick fruit',
  altar: 'Awaken shrine',
}
function prompt(o) {
  if (!o) return ''
  if (o.act === 'altar')
    return o.id === 3 ? 'The Ashen Gate' : s.lit.includes(o.id) ? 'Recall memory' : 'Awaken shrine'
  if (o.act === 'farm' && s.crop) return s.crop <= Date.now() ? 'Harvest berries' : 'Tend crop'
  return labels[o.act]
}
let mapTime = 0
function hud() {
  let a = guest && ally ? ally : p
  for (let [k, id, n] of [
    ['hp', 'health', maxHP()],
    ['mp', 'mana', maxMP()],
  ]) {
    $(id).style.width = clamp(a[k] / n, 0, 1) * 100 + '%'
    setText($(id).nextElementSibling, Math.ceil(a[k]) + ' / ' + n)
  }
  setText($('level'), 'Lv. ' + s.lv)
  $('xp').firstElementChild.style.width = (s.xp / nextXP()) * 100 + '%'
  setText($('purse').lastElementChild, s.gold)
  let z = zone(a.x, a.y)
  $('hud').classList.toggle('battle', active >= 0 || !!defense || duel)
  setText($('location'), duel ? 'Sparring Ring' : sites[z].name)
  let title = defense
    ? 'Firewatch'
    : duel
      ? 'Friendly Duel'
      : s.ending
        ? 'After the Dawn'
        : 'The Hollow Crown'
  let task = defense
    ? 'Hearth   ' + Math.max(0, defense.hp) + '%'
    : duel
      ? 'Last one standing'
      : s.ending
        ? 'Rest at the campfire'
        : !s.quest
          ? 'Speak to Mira'
          : active === 3
            ? 'Defeat the king'
            : active >= 0
              ? 'Defeat the shadows'
              : s.lit.length < 3
                ? 'Restore flames   ' + s.lit.length + '/3'
                : 'Enter the Ashen Gate'
  let str = '<strong>' + title + '</strong>' + task
  if ($('task').innerHTML !== str) $('task').innerHTML = str
  buttons.forEach((b, i) => {
    let cd = a.cd[i],
      em = b.children[1]
    setText(em, cd > 0.08 && i !== 0 ? cd.toFixed(1) : a.mp < costs[i] ? '–' : '')
    if (i === 4) setText(b.children[2], duel ? '' : s.pots)
  })
  $('use').style.display = near && !duel && !guest ? 'flex' : 'none'
  if (near) {
    let t = '<kbd>' + (gamepad ? 'B' : 'F') + '</kbd>' + prompt(near)
    if ($('use').innerHTML !== t) $('use').innerHTML = t
  }
  boss = enemies.find((e) => e.type === 'king' && e.hp > 0)
  if (boss)
    $('boss').innerHTML =
      (boss.shield ? 'Defeat the guards' : 'The Hollow King') +
      '<i style="width:' +
      Number((boss.hp / boss.max) * 100) +
      '%"></i>'
  else setText($('boss'), '')
  setText($('ally'), ally ? (guest ? 'P1  ' + Math.ceil(p.hp) : 'P2  ' + Math.ceil(ally.hp)) + ' HP' : '')
  if ((mapTime -= dt) < 0) {
    atlas($('mini'))
    mapTime = 0.12
  }
}
function audioIcon() {
  $('sound').innerHTML =
    '<svg viewBox="0 0 24 24"><path d="M2 9h4l6-5v16l-6-5H2Z"/><path d="' +
    (s.mute ? 'M15 9l6 6m0-6l-6 6' : 'M15 8q4 4 0 8M18 5q7 7 0 14') +
    '" fill="none" stroke="currentColor" stroke-width="2"/></svg>'
  $('sound').ariaLabel = s.mute ? 'Enable sound' : 'Mute'
}
$('sound').onclick = () => {
  unlock()
  s.mute = !s.mute
  audioIcon()
  tone(660)
  save()
}
$('map').onclick = $('radar').onclick = () => worldMap()
$('task').onclick = () => journal()
$('pause').onclick = () => pauseMenu()
$('bag').onclick = () => bag()
$('use').onclick = () => interact(near)
let queued = {}
function queue(i) {
  queued[i] = true
}
function touchMode(on) {
  document.body.classList.toggle('touch', on)
}
touchMode(navigator.maxTouchPoints > 0)
function point(e) {
  return xy(
    cam.x + (e.clientX / innerWidth - 0.5) * canvas.width,
    cam.y + (e.clientY / innerHeight - 0.54) * canvas.height,
  )
}
canvas.onpointerdown = (e) => {
  if (scene) return
  unlock()
  canvas.setPointerCapture(e.pointerId)
  if (e.pointerType === 'touch') {
    touchMode(true)
    if (e.clientX < innerWidth * 0.46 && e.clientY > innerHeight * 0.53) {
      finger = e.pointerId
      anchor = xy(e.clientX, e.clientY)
      goal = null
      return
    }
  }
  let a = point(e),
    o = pick(a, true),
    v = nearest(xy(a.x, a.y + 13), targets(guest ? ally : p), 42)
  if (active >= 0 || defense) o = null
  if (e.button === 2) {
    queued.aim = angle(guest ? ally : p, a)
    queue(2)
    return
  }
  if (v || duel || guest) {
    held.mouse = true
    queue(0)
    goal = null
    if (v && !guest && !duel) goal = { ...xy(v.x, v.y), enemy: v }
  } else if (o && dist(p, o) < 64) interact(o)
  else goal = o ? { x: o.x, y: o.y, obj: o } : a
}
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.onpointermove = (e) => {
  if (finger === e.pointerId) {
    let x = e.clientX - anchor.x,
      y = e.clientY - anchor.y,
      m = Math.max(34, hypot(x, y))
    stick = xy(x / m, y / m)
    $('stick').firstElementChild.style.transform = 'translate(' + stick.x * 65 + '%,' + stick.y * 65 + '%)'
  }
}
canvas.onlostpointercapture = (e) => {
  if (e.pointerId === finger) {
    finger = null
    stick = xy()
    $('stick').firstElementChild.style.transform = ''
  }
  held.mouse = false
}
function clearInput() {
  held = {}
  queued = {}
  touch = {}
  stick = xy()
  goal = null
  finger = null
  $('stick').firstElementChild.style.transform = ''
}
function navigate(n) {
  if (menuButtons.length) {
    focus = (focus + n + menuButtons.length) % menuButtons.length
    menuButtons[focus].focus()
  }
}
function back() {
  if (!scene) return pauseMenu()
  if (!locked) closeMenu()
}
window.onkeydown = (e) => {
  let k = e.key.toLowerCase()
  if (e.target.tagName === 'INPUT' && !['escape', 'enter'].includes(k)) return
  if (e.metaKey || e.ctrlKey || e.altKey || k === 'f11' || k === 'f5') return
  unlock()
  if (gamepad) {
    gamepad = false
    drawKeys()
  }
  if (k === ' ' || k.startsWith('arrow') || k === 'enter') e.preventDefault()
  if (e.repeat) return
  if (k === 'escape') return back()
  if (scene) {
    if (['arrowup', 'arrowleft', 'w'].includes(k)) navigate(-1)
    if (['arrowdown', 'arrowright', 's'].includes(k)) navigate(1)
    if (['enter', ' '].includes(k)) menuButtons[focus]?.click()
    if ((k === 'm' && scene === 'map') || (k === 'b' && scene === 'bag')) closeMenu()
    return
  }
  held[k] = true
  let i = ['j', ' ', 'q', 'e', 'r'].indexOf(k)
  if (i >= 0) queue(i)
  if (k === 'f' || k === 'enter') interact(near)
  if (k === 'm') worldMap()
  if (k === 'b') bag()
  if (k === 'p') pauseMenu()
  if (k === 'h') guide()
}
window.onkeyup = (e) => (held[e.key.toLowerCase()] = false)
window.onblur = () => {
  clearInput()
  if (guest && roomPeer) sendKeys({}, roomPeer)
  if (!net && !scene && walked > 5) pauseMenu()
}
function padInput(pad) {
  if (!pad) return {}
  let b = (i) => !!pad.buttons[i]?.pressed,
    a = (i) => (abs(pad.axes[i]) > 0.2 ? pad.axes[i] : 0)
  return {
    x: a(0) || +b(15) - b(14),
    y: a(1) || +b(13) - b(12),
    aim: a(2) || a(3) ? atan2(a(3), a(2)) : undefined,
    hit: b(2) || b(5),
    dash: b(0),
    ice: b(3),
    fire: b(7),
    pot: b(4),
  }
}
function controllers() {
  let pads = Array.from(navigator.getGamepads?.() || []).filter(Boolean),
    pad = pads[0]
  if (!pad) {
    padPrev = []
    if (gamepad) {
      gamepad = false
      drawKeys()
    }
    return [{}, {}]
  }
  let b = pad.buttons.map((x) => x.pressed)
  b[16] = pad.axes[1] < -0.6
  b[17] = pad.axes[1] > 0.6
  let down = (i) => b[i] && !padPrev[i]
  if ((b.some(Boolean) || abs(pad.axes[0]) > 0.3) && !gamepad) {
    gamepad = true
    drawKeys()
    unlock()
  }
  if (down(9)) back()
  else if (scene) {
    if (down(16) || down(12) || down(14)) navigate(-1)
    if (down(17) || down(13) || down(15)) navigate(1)
    if (down(0)) menuButtons[focus]?.click()
    else if (down(1)) back()
  } else {
    if (down(1)) interact(near)
    if (down(8)) worldMap()
    if (down(11)) bag()
  }
  padPrev = b
  return pads.length === 1 && ally && !net ? [{}, padInput(pad)] : [padInput(pad), padInput(pads[1])]
}
function pick(a, click = false) {
  let out = null,
    d = click ? 34 : 56
  for (let o of objs) {
    if (
      !o.act ||
      (o.act === 'chest' && s.looted.includes(o.id)) ||
      (o.act === 'berries' && picked.has(o.id)) ||
      (o.act === 'altar' && active >= 0)
    )
      continue
    let r = dist(a, click ? xy(o.x, clamp(a.y, o.y - o.h * 0.85, o.y)) : o)
    if (click && o.act === 'home') r *= 0.8
    if (r < d) {
      out = o
      d = r
    }
  }
  return out
}
const picked = new Set()
function inputs(pad) {
  let arrows = !(ally && !net)
  let x = stick.x + (held.d ? 1 : 0) - (held.a ? 1 : 0) + (pad.x || 0),
    y = stick.y + (held.s ? 1 : 0) - (held.w ? 1 : 0) + (pad.y || 0)
  if (arrows) {
    x += (held.arrowright ? 1 : 0) - (held.arrowleft ? 1 : 0)
    y += (held.arrowdown ? 1 : 0) - (held.arrowup ? 1 : 0)
  }
  let auto = false
  if (x || y) goal = null
  if (goal) {
    let v = goal.enemy || goal
    if (goal.enemy && (v.hp <= 0 || v.shield || !enemies.includes(v))) goal = null
    else if (dist(p, v) < (goal.obj ? 36 : goal.enemy ? 39 : 5)) {
      if (goal.obj) interact(goal.obj)
      if (goal?.enemy) auto = true
      else goal = null
    } else {
      x = cos(angle(p, v))
      y = sin(angle(p, v))
    }
  }
  let use = (i) => touch[i] || queued[i]
  let u = {
    x,
    y,
    aim: queued.aim ?? pad.aim,
    hit: auto || held.j || held.mouse || use(0) || pad.hit,
    dash: use(1) || pad.dash,
    fire: held.q || use(2) || pad.fire,
    ice: use(3) || pad.ice,
    pot: queued[4] || pad.pot,
  }
  queued = {}
  return u
}
function tick() {
  let [pad, pad2] = controllers()
  if (scene) return
  let u = inputs(pad)
  if (scene) return
  time += dt
  if ((toastTime -= dt) <= 0) setText($('notice'), '')
  soundtrack()
  if (guest) {
    sendInput(u)
    return
  }
  drive(p, u)
  if (ally) {
    let v = net
      ? remote
      : {
          ...pad2,
          x: pad2.x || (held.arrowright ? 1 : 0) - (held.arrowleft ? 1 : 0),
          y: pad2.y || (held.arrowdown ? 1 : 0) - (held.arrowup ? 1 : 0),
          hit: held.l || pad2.hit,
          fire: held.o || pad2.fire,
          ice: held.i || pad2.ice,
          dash: held.k || pad2.dash,
        }
    drive(ally, v)
  }
  combat()
  effects = effects.filter((f) => (f.t -= dt) > 0)
  shake = Math.max(0, shake - dt * 16)
  let follow = ally && ally.hp > 0 ? xy((p.x + ally.x) / 2, (p.y + ally.y) / 2) : p
  cam.x += (follow.x - cam.x) * Math.min(1, dt * 12)
  cam.y += (follow.y - cam.y) * Math.min(1, dt * 12)
  near = defense || active >= 0 ? null : pick(p)
  if ((lastSave -= dt) < 0) {
    save()
    lastSave = 2
  }
}
let last = 0
function frame(now) {
  dt = Math.min(0.05, (now - last) / 1000)
  last = now
  tick()
  if (!scene) {
    render()
    hud()
  }
  if (net && !guest) broadcast()
  requestAnimationFrame(frame)
}
// Modal screens share a focus order between keyboard, touch and controller.
let locked = false,
  installPrompt
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  installPrompt = e
})
function menu(id, title, body, choices = [], required = false) {
  if (guest && roomPeer) sendKeys({}, roomPeer)
  scene = id
  locked = required
  clearInput()
  let el = $('panel')
  $('shade').hidden = false
  el.innerHTML = '<h1>' + title + '</h1>' + body
  menuButtons = []
  focus = 0
  for (let [name, action, disabled] of choices) {
    let b = document.createElement('button')
    b.className = 'choice'
    b.innerHTML = name
    b.disabled = !!disabled
    b.onclick = () => {
      unlock()
      tone(430, 0.09, 'triangle', 0.045, 621)
      action()
    }
    if (!disabled) menuButtons.push(b)
    el.append(b)
  }
  if (!required) {
    let b = document.createElement('button')
    b.className = 'close'
    b.textContent = '×'
    b.ariaLabel = 'Close'
    b.onclick = closeMenu
    el.append(b)
    menuButtons.push(b)
  }
  for (let [i, b] of menuButtons.entries()) b.onfocus = () => (focus = i)
  if (
    [
      'mira',
      'arena',
      'gift',
      'ending',
      'victory',
      'camp',
      'shop',
      'build',
      'cards',
      'fell',
      'cycle',
      'score',
      'memory',
    ].includes(id)
  ) {
    let k = {
      mira: 'ranger',
      arena: near?.id === 3 ? 'king' : 'crystal',
      gift: 'crystal',
      ending: 'king',
      victory: 'fox',
      camp: 'fire',
      shop: 'market',
      build: 'house',
      cards: 'ranger',
      fell: 'fox',
      cycle: 'gate',
      score: 'coin',
      memory: 'crystal',
    }[id]
    let c = document.createElement('canvas'),
      im = sprites[k]
    c.width = round((im.width / im.height) * 72)
    c.height = 72
    c.className = 'badge'
    let j = c.getContext('2d')
    j.imageSmoothingQuality = 'high'
    j.drawImage(im, 0, 0, c.width, c.height)
    el.prepend(c)
  }
  if (gamepad) menuButtons[0]?.focus()
  el.scrollTop = 0
}
function closeMenu() {
  scene = ''
  locked = false
  $('shade').hidden = true
  clearInput()
  menuButtons = []
  save()
}
function pauseMenu() {
  let items = [
    ['Resume', closeMenu],
    ['How to play', guide],
    ['World map', worldMap],
    ['Party & duels', party],
    ['Journal', journal],
    [
      document.fullscreenElement ? 'Windowed mode' : 'Fullscreen',
      async () => {
        try {
          if (document.fullscreenElement) await document.exitFullscreen()
          else await document.documentElement.requestFullscreen()
        } catch {
          toast('Fullscreen unavailable')
        }
        pauseMenu()
      },
    ],
  ]
  if (installPrompt)
    items.push([
      'Install Emberwake',
      async () => {
        await installPrompt.prompt()
        installPrompt = null
        pauseMenu()
      },
    ])
  if (!guest && !duel)
    items.push([
      'Return to camp',
      () => {
        stopDefense()
        home()
      },
    ])
  items.push([
    'Exit game',
    () => {
      save()
      location.assign('/')
    },
  ])
  menu(
    'pause',
    'Emberwake',
    '<p>' +
      (saveError
        ? 'Storage unavailable · Progress is temporary'
        : guest
          ? 'Guest · The host keeps the save'
          : 'Journey ' + (s.cycle + 1) + '   ·   ' + (duel ? 'Duel in progress' : 'Autosave on')) +
      '</p>',
    items,
  )
}
function guide() {
  menu(
    'guide',
    'Field guide',
    '<p><b>Move</b> with WASD, arrows, left stick or touch joystick. Click a destination or enemy to approach. Tap objects or use F / B nearby.</p><p><b>Strike</b> J / X   ·   <b>Dash</b> Space / A<br><b>Fireball</b> Q / RT   ·   <b>Frost Nova</b> E / Y<br><b>Heal</b> R / LB   ·   <b>Pause</b> Esc / Start</p><p>Hold Strike for a sweeping third cut. Hits restore mana. Freeze enemies to amplify damage, then dash through red warnings. A perfect dodge doubles your next strike for 2 seconds. Skills aim at the closest foe or use the right stick.</p><p><b>Map</b> M / View   ·   <b>Pack</b> B / right stick click<br>Menus use arrows and Enter or D-pad and A. Esc or B goes back.</p>',
    [['Got it', closeMenu]],
  )
}
function bag(msg = '') {
  let cost = 10 + s.fox * 4,
    blade = 15 + s.sword * 15,
    ward = 14 + s.ward * 14
  function buy(k, c) {
    if (s.gold < c) return
    s.gold -= c
    s[k]++
    if (k === 'ward') p.hp += 15
    if (k === 'fox') s.fruit--
    save()
    chime()
    bag(k === 'fox' ? 'Pip learned a stronger bite!' : 'Gear upgraded!')
  }
  menu(
    'bag',
    'Travel pack',
    '<img src="./art/bag.png"><p><b>' +
      s.gold +
      ' gold   ·   ' +
      s.fruit +
      (s.fruit === 1 ? ' berry' : ' berries') +
      '   ·   ' +
      s.pots +
      '/3 potions</b></p><p>Lv. ' +
      s.lv +
      '   ·   ' +
      s.xp +
      ' / ' +
      nextXP() +
      ' XP<br>Blade +' +
      s.sword +
      '   ·   Mail +' +
      s.ward +
      '   ·   Pip Lv. ' +
      s.fox +
      '</p><p>' +
      (msg || 'Gifts   ·   ' + (s.boons.join(' · ') || 'Restore a flame to choose one')) +
      '</p>',
    guest || duel
      ? []
      : [
          ['Temper blade   +17%   ·   ' + blade + ' gold', () => buy('sword', blade), s.gold < blade],
          ['Reinforce mail   +15 HP   ·   ' + ward + ' gold', () => buy('ward', ward), s.gold < ward],
          [
            'Train Pip   ·   1 berry + ' + cost + ' gold',
            () => buy('fox', cost),
            s.fruit < 1 || s.gold < cost,
          ],
          ['Card collection   ·   ' + s.deck.length + '/6', collection],
        ],
  )
}
function journal() {
  let line = !s.quest
    ? 'A fox brought you to this sleeping village. Find Mira under the yellow mark, east of the fire.'
    : s.ending
      ? 'The village is awake. Explore at leisure or begin another journey from the fire.'
      : s.lit.length === 3
        ? 'The king waits at the Ashen Gate, across the southwest bridge.'
        : 'Wake each shrine and protect its flame from the shades. A gold diamond marks the closest one.'
  menu(
    'journal',
    'The Hollow Crown',
    '<p>' +
      line +
      '</p>' +
      sites
        .slice(0, 3)
        .map(
          (v, i) =>
            '<p><b>' +
            (s.lit.includes(i) ? '◆' : '◇') +
            ' ' +
            v.name +
            '   ·   ' +
            v.gift +
            '</b><br>' +
            (s.lit.includes(i) ? v.line : ['Northeast', 'Northwest', 'Southeast'][i]) +
            '</p>',
        )
        .join(''),
    [
      ['World map', worldMap],
      ['Field guide', guide],
    ],
  )
}
function worldMap() {
  let items = []
  if (!duel && !guest && active < 0 && !defense) {
    items = [
      ['Return to Briar Glen', home],
      ...s.lit.map((i) => [
        'Travel to ' + sites[i].name,
        () => {
          p.x = sites[i].x
          p.y = sites[i].y + 42
          Object.assign(pet, xy(p.x - 25, p.y + 10))
          if (ally) Object.assign(ally, xy(p.x + 31, p.y))
          cam = xy(p.x, p.y)
          shots = []
          closeMenu()
        },
      ]),
    ]
  }
  menu(
    'map',
    'The Ember Vale',
    '<canvas id="atlas" width="780" height="490"></canvas><p><b>◆</b> ' +
      objective().name +
      '   ·   White arrow marks your party</p>',
    items,
  )
  atlas($('atlas'), true)
}
function interact(o) {
  if (guest || duel || scene || defense) return
  if (active >= 0) return
  if (!o) return toast('Approach a landmark to interact')
  goal = null
  let act = o.act
  if (act === 'ranger') {
    if (!s.quest)
      menu(
        'mira',
        'Mira, the keeper',
        '<p>“Pip found you! The king promised us a winter without sorrow. Come morning, every door was barred from within. No one would wake.”</p><p>“He hid three stolen flames in the forest. Bring them to the Ashen Gate and we can end this sleep.”</p>',
        [
          [
            'I’ll find the flames',
            () => {
              s.quest = true
              closeMenu()
              chime()
              worldMap()
            },
          ],
        ],
      )
    else
      menu(
        'mira',
        'Mira, the keeper',
        '<p>' +
          (s.ending
            ? '“Listen. I missed the noise of this place.”'
            : '“Give Pip sunberries and he’ll fight for you. There’s a plot beside the south trail.”') +
          '</p>',
        [
          ['Read journal', journal],
          ['Play Crownfall', cards],
          ['Trade cards', collection],
        ],
      )
  }
  if (act === 'sign')
    menu(
      'sign',
      'Briar crossroads',
      '<p>Northwest   ·   Frostpine Vale<br>Northeast   ·   Sunfall Wood<br>Southeast   ·   Violet Ruins<br>Southwest   ·   The Ashen Gate</p><p>West   ·   Trading post<br>East   ·   Healing well<br>South garden   ·   Sunberries</p>',
      [['Open map', worldMap]],
    )
  if (act === 'fire' || act === 'home') camp()
  if (act === 'market') shop()
  if (act === 'well') {
    p.hp = maxHP()
    p.mp = maxMP()
    chime()
    toast('Health and mana restored')
  }
  if (act === 'farm') {
    if (!s.crop) {
      s.crop = Date.now() + 45000
      toast('Sunberries planted   ·   45s until harvest')
    } else if (s.crop > Date.now()) {
      s.crop = Math.max(Date.now(), s.crop - 5000)
      toast('Watered   ·   ' + Math.ceil((s.crop - Date.now()) / 1000) + 's until harvest')
    } else {
      s.crop = 0
      s.fruit += 4
      xp(12)
      chime()
      toast('Harvested 4 sunberries   ·   +12 XP')
    }
  }
  if (act === 'berries' && !picked.has(o.id)) {
    picked.add(o.id)
    s.fruit++
    toast('+1 sunberry   ·   Train Pip from your pack')
    tone(770)
  }
  if (act === 'chest' && !s.looted.includes(o.id)) {
    s.looted.push(o.id)
    s.gold += 20
    xp(15)
    s.pots = Math.min(3, s.pots + 1)
    chime()
    sparks(o, '#ffe354', 24)
    toast('Treasure   ·   +20 gold   +15 XP')
  }
  if (act === 'altar') {
    let i = o.id
    if (s.lit.includes(i))
      menu('memory', sites[i].gift, '<p>' + sites[i].line + '</p>', [['Open map', worldMap]])
    else if (i === 3 && s.ending) camp()
    else if (i === 3 && s.lit.length !== 3)
      menu(
        'gate',
        'The Ashen Gate',
        '<p>Three flames will open the way. You have ' + s.lit.length + '.</p>',
        [['Find a shrine', worldMap]],
      )
    else if (!defense && active < 0)
      menu(
        'arena',
        i === 3 ? 'Beyond the gate' : sites[i].name,
        i === 3
          ? '<p>A crown of thorns. A king who cannot wake. Dodge his charges and slip between the waves of fire.</p>'
          : '<p>The flame of <b>' +
              sites[i].gift +
              '</b> flickers. Hold your ground against ' +
              (s.lit.length + 3) +
              ' shades to reclaim it.</p>',
        [
          [
            i === 3 ? 'Face the king' : 'Light the flame',
            () => {
              closeMenu()
              arena(i)
            },
          ],
        ],
      )
  }
  save()
}
function camp() {
  if (defense) return toast('Protect the fire!')
  let opts = [
    [
      'Rest and refill potions',
      () => {
        home()
        chime()
        toast('Fully rested')
      },
    ],
    ['Build defenses', build],
    ['Play Crownfall', cards],
    ['Trade supplies', shop],
    ['Travel', worldMap],
  ]
  if (s.ending)
    opts.unshift([
      'New journey   ·   Difficulty +1',
      () =>
        menu(
          'cycle',
          'Another winter',
          '<p>Keep your gear, levels, fox and cards. The flames and gifts reset, with stronger enemies and different patrols.</p>',
          [['Begin journey ' + (s.cycle + 2), cycle]],
        ),
    ])
  menu('camp', 'Hearth lodge', '<p>The fire is warm. Pip curls up at your feet.</p>', opts)
}
function shop() {
  menu(
    'shop',
    'Trading post',
    '<p><b>' +
      s.gold +
      ' gold   ·   ' +
      s.fruit +
      (s.fruit === 1 ? ' berry' : ' berries') +
      '   ·   ' +
      s.pots +
      '/3 potions</b></p>',
    [
      [
        'Sell a berry   ·   +6 gold',
        () => {
          s.fruit--
          s.gold += 6
          save()
          shop()
        },
        !s.fruit,
      ],
      [
        'Buy potion   ·   5 gold',
        () => {
          s.pots++
          s.gold -= 5
          save()
          shop()
        },
        s.gold < 5 || s.pots >= 3,
      ],
      ['Trade cards', collection],
      ['Upgrade gear', () => bag()],
    ],
  )
}
const cardsList = ['Oak sentinel', 'Moon witch', 'Sun wolf', 'Thorn stag', 'Mist owl', 'Ash dragon']
function cardName(i) {
  return cardsList[i] + '   ·   ' + ['Leaf', 'Tide', 'Flame'][i % 3] + ' ' + (i < 3 ? 2 : 3)
}
function collection() {
  let options = s.deck.map((i) => {
    let j = (i % 3) + 3
    return [
      cardName(i) + (i < 3 && !s.deck.includes(j) ? '   →   ' + cardsList[j] + '  (12g)' : ''),
      () => {
        s.gold -= 12
        s.deck.push(j)
        save()
        collection()
      },
      i >= 3 || s.deck.includes(j) || s.gold < 12,
    ]
  })
  menu(
    'collection',
    'Card binder',
    '<p>Trade 12 gold for a stronger companion to each starter. <b>' + s.gold + ' gold</b></p>',
    options,
  )
}
function cards() {
  let hand = [...s.deck],
    bot = [0, 1, 2, 3, 4, 5].sort(() => random() - 0.5).slice(0, 3),
    a = 0,
    b = 0
  function roundMenu(msg = '') {
    if (!bot.length) {
      if (a > b) {
        s.wins++
        s.gold += 12
        xp(8)
        chime()
        save()
      }
      return menu(
        'score',
        a > b ? 'Victory   ·   +12 gold' : a === b ? 'A draw' : 'Mira wins',
        '<p>' + msg + '</p><p>' + a + ' to ' + b + '   ·   ' + s.wins + ' matches won</p>',
        [
          ['Rematch', cards],
          ['Trade cards', collection],
        ],
      )
    }
    let e = bot[0]
    menu(
      'cards',
      'Crownfall   ' + a + ' – ' + b,
      '<p>Leaf beats Tide. Tide beats Flame. Flame beats Leaf. Advantage adds 2 power. Win the most of three rounds.</p><p>' +
        msg +
        '</p><p>Mira hints   ·   <b>' +
        ['Leaf', 'Tide', 'Flame'][e % 3] +
        '</b></p>',
      hand.map((i) => [
        cardName(i),
        () => {
          let value = (v, w) => (v < 3 ? 2 : 3) + ((w - v + 6) % 3 === 1 ? 2 : 0),
            u = value(i, e),
            v = value(e, i)
          a += +(u > v)
          b += +(v > u)
          hand.splice(hand.indexOf(i), 1)
          bot.shift()
          roundMenu(cardsList[i] + ' ' + u + ' vs ' + cardsList[e] + ' ' + v)
        },
      ]),
    )
  }
  roundMenu()
}
let defense = null
const fire = objs.find((o) => o.act === 'fire'),
  turrets = [xy(-51, 49), xy(91, -49), xy(138, 55)]
function build() {
  let n = s.towers || 0
  menu(
    'build',
    'Firewatch',
    '<p>Guard the hearth against two waves. Build up to three sentry stones to shoot nearby shades.</p><p><b>' +
      n +
      ' sentries   ·   ' +
      s.gold +
      ' gold</b></p>',
    [
      [
        'Build sentry   ·   10 gold',
        () => {
          s.towers = n + 1
          s.gold -= 10
          save()
          build()
        },
        n === 3 || s.gold < 10,
      ],
      [
        'Start defense   ·   Win 25 gold',
        () => {
          closeMenu()
          defense = { hp: 100, wave: 0, cd: 0 }
          wave()
        },
      ],
    ],
  )
}
function wave() {
  defense.wave++
  for (let i = 0; i < defense.wave + 2; i++) {
    let a = (TAU * i) / (defense.wave + 2) + defense.wave
    monster('wolf', fire.x + cos(a) * 196, fire.y + sin(a) * 134, -2)
  }
  toast('Wave ' + defense.wave + ' of 2   ·   Defend the hearth')
}
function stopDefense() {
  defense = null
  enemies = enemies.filter((e) => e.group !== -2)
}
function guard() {
  let attackers = enemies.filter((e) => e.group === -2 && e.hp > 0)
  if (defense.hp <= 0 || dist(p, fire) > 310) {
    stopDefense()
    toast('The hearth went out   ·   Try again')
    return
  }
  if (!attackers.length) {
    if (defense.wave === 1) wave()
    else {
      stopDefense()
      s.gold += 25
      chime()
      toast('Hearth secured   ·   +25 gold')
      save()
    }
  } else if ((defense.cd -= dt) <= 0) {
    defense.cd = 1.3
    for (let t of turrets.slice(0, s.towers || 0)) {
      let e = nearest(t, attackers, 153)
      if (e) shoot(t, angle(t, e), 265, 16, 'bolt')
    }
  }
}
// Two players share one simulation. A visitor sends controls only.
let roomPeer = '',
  beforeGuest = null,
  netClock = 0,
  roomVersion = 0,
  sendState,
  sendKeys,
  preDuel,
  netWait = 0
function party() {
  if (net || ally) {
    menu(
      'party',
      'Party',
      '<p>' + (net ? 'Online' : 'Couch') + '   ·   ' + (guest ? 'Guest' : 'Host') + '</p>',
      [
        ...(guest
          ? []
          : [
              [
                duel ? 'End duel' : 'Start equal-stat duel',
                () => (duel ? endDuel() : startDuel()),
                active >= 0 || !!defense,
              ],
            ]),
        ['Leave party', disconnect],
      ],
    )
    return
  }
  menu(
    'party',
    'Party & duels',
    '<p>Player 2 uses a gamepad or arrow keys with L strike, K dash, O fire and I frost. With two pads, each player takes one.</p><p>Online uses WebRTC. The host leads interactions, menus and story progress.</p>',
    [
      [
        'Couch co-op',
        () => {
          joinAlly()
          closeMenu()
        },
      ],
      [
        'Couch duel',
        () => {
          joinAlly()
          startDuel()
        },
        active >= 0 || !!defense,
      ],
      ['Host online', () => lobby(false)],
      ['Join online', () => lobby(true)],
    ],
  )
}
function joinAlly() {
  ally = hero(p.x - 36, p.y)
  ally.hp = maxHP()
  ally.mp = maxMP()
  toast('Player 2 joined')
}
function startDuel() {
  preDuel = { p, ally, shots, enemies, pet, cam }
  duel = true
  enemies = []
  shots = []
  effects = []
  cam = xy()
  p = hero(-62, 0)
  ally = hero(62, 0)
  ally.face = -1
  ally.aim = Math.PI
  closeMenu()
  toast('Duel   ·   No potions or gear bonuses')
}
function endDuel(winner) {
  if (!duel) return
  ;({ p, ally, shots, enemies, pet, cam } = preDuel)
  duel = false
  effects = []
  closeMenu()
  toast(winner ? winner + ' wins the duel' : 'Duel ended')
}
function disconnect() {
  roomVersion++
  let old = net
  net = null
  roomPeer = ''
  remote = {}
  if (guest) {
    ;({ s, p, cam, pet, enemies, shots, effects, active, defense } = beforeGuest)
    guest = false
    duel = false
    near = pick(p)
    audioIcon()
  } else if (duel) endDuel()
  ally = null
  old?.leave()
  closeMenu()
  toast('Party closed')
}
function lobby(join) {
  let code = Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) =>
    n.toString(16).padStart(2, '0'),
  ).join('')
  if (join) {
    menu(
      'code',
      'Join a journey',
      '<p>Enter the host’s room code.</p><input id="code" maxlength="12" aria-label="Room code" autocomplete="off">',
      [
        [
          'Connect',
          () => {
            let value = $('code').value.trim().toLowerCase()
            if (/^[0-9a-f]{12}$/.test(value)) connect(value, true)
            else $('code').placeholder = '12 characters'
          },
        ],
      ],
    )
    $('code').focus()
  } else connect(code, false)
}
async function connect(code, join) {
  let version = ++roomVersion
  menu(
    'waiting',
    'Online party',
    '<p>Room code</p><b id="room">' +
      code +
      '</b><p id="status">Waiting for ' +
      (join ? 'the host' : 'a second player') +
      '…</p><p>Only share this code with a trusted friend. Both players need a connection to public matchmaking relays.</p>',
    [['Cancel', disconnect]],
    true,
  )
  try {
    let { joinRoom } = await import('./trystero.js')
    if (roomVersion !== version) return
    net = joinRoom({ appId: 'emberwake:vale', password: code }, 'emberwake:' + code)
    let [out, onState] = net.makeAction('emberwake:s'),
      [input, onKeys] = net.makeAction('emberwake:k')
    sendState = out
    sendKeys = input
    net.onPeerJoin((id) => {
      if (roomPeer || version !== roomVersion) return
      roomPeer = id
      netClock = 0
      if (join) {
        beforeGuest = { s, p, cam, pet, enemies, shots, effects, active, defense }
        guest = true
      } else {
        joinAlly()
        closeMenu()
      }
    })
    net.onPeerLeave((id) => {
      if (roomPeer === id && version === roomVersion) disconnect()
    })
    onKeys((u, id) => {
      if (join || id !== roomPeer || version !== roomVersion || !u) return
      remote = {
        x: clamp(+u.x || 0, -1, 1),
        y: clamp(+u.y || 0, -1, 1),
        aim: Number.isFinite(u.aim) ? u.aim : undefined,
        hit: !!u.hit,
        dash: !!u.dash,
        fire: !!u.fire,
        ice: !!u.ice,
      }
    })
    onState((st, id) => {
      if (!join || id !== roomPeer || version !== roomVersion || !st?.ally) return
      if (scene === 'waiting') closeMenu()
      ;({ p, ally, enemies, pet, shots, active, duel, cam, effects, defense, time } = st)
      if (
        !['lv', 'xp', 'sword', 'ward', 'fox', 'pots', 'gold', 'fruit', 'wins', 'cycle'].every((k) =>
          Number.isSafeInteger(st.s[k]),
        ) ||
        !Array.isArray(st.s.lit)
      )
        return disconnect()
      s = { ...st.s, mute: beforeGuest.s.mute, boons: st.s.boons.filter((b) => Object.hasOwn(boons, b)) }
      if (st.msg) toast(st.msg)
      else setText($('notice'), '')
    })
    setTimeout(() => {
      if (version === roomVersion && scene === 'waiting')
        $('status').textContent = 'Still searching. Check the code and relay access, or try couch play.'
    }, 20000)
  } catch {
    if (version === roomVersion) $('status').textContent = 'Unable to start WebRTC in this browser.'
  }
}
function broadcast() {
  if (!roomPeer || !ally || performance.now() < netClock) return
  netClock = performance.now() + 45
  sendState(
    {
      s,
      p,
      cam,
      pet,
      ally,
      enemies: enemies.filter((e) => dist(e, p) < 525),
      effects,
      shots,
      active,
      defense,
      time,
      duel,
      msg: scene ? 'Host is in a menu' : $('notice').textContent,
    },
    roomPeer,
  )
}
function sendInput(u) {
  if (performance.now() >= netWait || u.dash || u.fire || u.ice || u.hit) {
    netWait = performance.now() + 36
    sendKeys(u, roomPeer)
  }
}
await loadArt()
await document.fonts.load('22px Jersey')
populate()
audioIcon()
near = pick(p)
render()
hud()
if (s.offers) offer()
else if (s.ending === 'choice') ending()
requestAnimationFrame(frame)
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {})

// A read-only snapshot for browser automation and accessibility tooling.
window.emberwake = () =>
  JSON.parse(
    JSON.stringify({
      player: guest ? ally : p,
      companion: pet,
      player2: ally,
      chapter: s,
      objective: objective(),
      location: $('location').textContent,
      interaction: prompt(near),
      notice: $('notice').textContent,
      menu: scene,
      choices: menuButtons.map((b) => b.textContent),
      focused: focus,
      encounter: active,
      defense,
      duel,
      guest,
      online: !!roomPeer,
      enemies: enemies.filter((e) => dist(p, e) < 360),
      shots,
      landmarks: objs.filter(
        (o) => o.act && o.act !== 'berries' && !(o.act === 'chest' && s.looted.includes(o.id)),
      ),
      view: { width: canvas.width, height: canvas.height, x: cam.x, y: cam.y },
    }),
  )
