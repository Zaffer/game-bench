import { routes } from './story.js'
import { sound } from './audio.js'
export const clamp = (a, l, h) => Math.max(l, Math.min(a, h))
const { sin, cos, atan2, hypot, random, PI } = Math
const dist = (a, b) => hypot(a.x - b.x, a.y - b.y)
const angle = (a, b) => atan2(b.y - a.y, b.x - a.x)
const turn = (a, b) => atan2(sin(b - a), cos(b - a))
const nearest = (p, list) =>
  list.reduce((a, b) => (b.hp > 0 && (!a || dist(p, b) < dist(p, a)) ? b : a), null)
const colors = ['#68eeff', '#ffae41', '#9bfd78', '#dc8aff']
export function pilot(i, build, w, h, duel, count) {
  const [power, plate, engine, flux, drones] = build.mods
  let max = 100 + 24 * plate,
    cap = 48 + plate * 8
  let t = (i * 2 * PI) / count
  return {
    i,
    x: duel ? w * (0.5 - 0.34 * cos(t)) : w / 2 + (i - (count - 1) / 2) * 90,
    y: duel ? h * (0.5 - 0.3 * sin(t)) : h * 0.62,
    a: duel ? t : -PI / 2,
    hp: max,
    max,
    cap,
    shield: cap,
    r: 17,
    vx: 0,
    vy: 0,
    gun: 0,
    inv: 0,
    hit: 0,
    regen: 0,
    dash: 0,
    pulse: 0,
    speed: 340 + engine * 24,
    dc: 1.7 - engine * 0.16,
    pc: 7 - flux * 0.68,
    range: 230 + flux * 29,
    rate: 1,
    damage: 1 + 0.2 * power,
    weapon: build.weapon,
    color: colors[i],
    drones,
    drone: 0,
    boost: 0,
    revive: 0,
  }
}
export function flight(level, builds, duel, ratio, difficulty) {
  let w = Math.round(Math.max(900, Math.min(2200, 900 * ratio))),
    h = Math.round(Math.max(900, Math.min(1600, w / ratio)))
  let mission = routes[level],
    waves = mission ? mission[3].split(' ') : []
  let g = {
    w,
    h,
    duel,
    gift: false,
    refit: false,
    hazards: [],
    salvo: 5,
    level,
    difficulty,
    waves,
    wave: 0,
    time: 0,
    delay: 0,
    kills: 0,
    cash: 0,
    combo: 0,
    chain: 0,
    best: 0,
    points: 0,
    players: builds.map((b, i) => pilot(i, b, w, h, duel, builds.length)),
    foes: [],
    bullets: [],
    items: [],
    events: [],
    rocks: [],
    nodes: [],
    end: '',
    timer: 0,
  }
  if (!duel) {
    if ([1, 3, 5, 7].includes(level))
      g.nodes = [
        [0.2, 0.36],
        [0.78, 0.68],
        [0.59, 0.23],
      ].map(([x, y]) => ({ x: x * w, y: y * h, progress: 0, hold: [3, 7].includes(level) }))
    if ([2, 6].includes(level)) g.cargo = { x: w * 0.5, y: h * 0.5, hp: 420, max: 420, r: 28, hit: 0, a: 0 }
  }
  for (let i = 0; i < 12; i++) {
    let a = i * 2.4
    let x = w * (0.5 + 0.46 * cos(a)),
      y = h * (0.5 + 0.45 * sin(a))
    g.rocks.push({ x, y, r: 16 + random() * 43, a, type: i % 3 })
  }
  if (!duel) spawn(g)
  return g
}
function event(g, type, p, color, size = 1) {
  g.events.push([type, p.x, p.y, color, size])
}
function spawn(g) {
  let n = g.wave++,
    level = g.level,
    stage = g.waves[n] || 'RRHST' + 'RRTS'.repeat(Math.min(3, n >> 1)) + (n % 4 === 3 ? 'B' : '')
  let pattern = stage + (g.players.length > 1 ? 'RS'.slice(0, g.players.length - 1) : '')
  if (n > 0)
    g.players.forEach((p) => {
      if (p.hp > 0 && !g.ace) {
        p.shield = Math.min(p.cap, p.shield + 22)
        p.hp = Math.min(p.max, p.hp + 8)
      }
    })
  let alive = g.players.filter((p) => p.hp > 0)
  for (let i = 0; i < pattern.length; i++) {
    let type = pattern[i],
      id = 'RSTBH'.indexOf(type),
      a = PI * 1.5 + (n === 0 ? 0.84 : 1.04) * (i - (pattern.length - 1) / 2) + n * 2.4
    let hp =
      [55, 84, 146, 1790, 77][id] *
      (1 + 0.105 * level + 0.054 * n) *
      (1 + 0.51 * (alive.length - 1)) *
      g.difficulty
    let r = [21, 25, 32, 79, 23][id]
    let pos
    for (let j = 0; j < 12; j++) {
      pos = { x: g.w * (0.5 + 0.41 * cos(a)), y: g.h * (0.5 + 0.36 * sin(a)) }
      if (alive.every((p) => dist(p, pos) > 270) && g.foes.every((e) => dist(pos, e) > 120)) break
      a += 0.48
    }
    g.foes.push({
      ...pos,
      type,
      hp,
      max: hp,
      r,
      a: angle(pos, nearest(pos, alive)),
      cd: 1 + random() * 1.4,
      age: 0,
      hit: 0,
      orbit: i % 2 ? 1 : -1,
      phase: 0,
      lock: 0,
      stun: 0,
      id: n * 100 + i,
      vx: 0,
      vy: 0,
    })
  }
}
function blast(g, p, a, speed, dmg, owner, kind = '', offset = 0, life = 2.4) {
  let l = owner < 0 ? Math.max(12, p.r * 0.8) : 16
  g.bullets.push({
    x: p.x + l * cos(a) - offset * sin(a),
    y: p.y + l * sin(a) + offset * cos(a),
    vx: cos(a) * speed,
    vy: sin(a) * speed,
    a,
    dmg,
    owner,
    kind,
    life,
    hit: [],
  })
}
function damage(g, p, dmg) {
  if (p.inv > 0 || p.hp <= 0) return
  if (p === g.cargo) {
    if (g.players.some((x) => x.hp > 0 && dist(p, x) < 170)) dmg *= 0.22
    p.hp -= dmg
    p.hit = 0.17
  } else {
    p.hp -= Math.max(0, dmg - p.shield)
    p.shield = Math.max(0, p.shield - dmg)
    p.inv = 0.21
    p.hit = 0.22
    p.regen = 3
    event(g, 'hit', p, p.color)
  }
  if (p.hp <= 0) {
    p.vx = p.vy = 0
    event(g, 'boom', p, '#ff823a', 2)
  }
}
function harm(g, e, dmg, source, ignore) {
  if (e.hp <= 0) return
  if (e.type === 'T' && !ignore && e.stun <= 0 && Math.abs(turn(e.a, angle(e, source))) < 1.08) dmg *= 0.29
  e.hp -= dmg
  e.hit = 0.07
  if (e.hp > 0) return
  let boss = e.type === 'B'
  event(g, 'boom', e, '#ff853d', boss ? 3 : 1)
  g.combo = g.chain > 0 ? g.combo + 1 : 1
  g.chain = 3.5
  g.best = Math.max(g.best, g.combo)
  g.kills++
  g.cash += boss ? 55 : 5
  g.points += (boss ? 1000 : 100) * Math.min(g.combo, 10)
  g.items.push({ x: e.x, y: e.y, t: 12, heal: !g.ace && (boss || g.kills % 6 === 0) })
}
function fly(g, p, input, dt) {
  if (p.hp <= 0) return
  if (!input) input = { x: 0, y: 0 }
  let { x, y, aim, fire, auto, dash, pulse } = input
  let targets = g.duel ? g.players.filter((o) => o !== p) : g.foes
  let near = nearest(p, targets)
  if (auto && near) {
    let d = dist(p, near) / [980, 800, 1540][p.weapon]
    aim = atan2(near.y - p.y + near.vy * d, near.x - p.x + near.vx * d)
  } else if (aim == null && hypot(x, y) > 0.15) aim = atan2(y, x)
  if (aim != null) p.a = aim
  let len = Math.max(1, hypot(x, y))
  x /= len
  y /= len
  for (let k of ['dash', 'boost', 'gun', 'pulse', 'hit', 'inv', 'regen', 'drone']) p[k] -= dt
  if (p.regen <= 0) p.shield = Math.min(p.cap, p.shield + 16 * dt)
  if (dash && p.dash <= 0) {
    let a = x || y ? atan2(y, x) : p.a
    p.dash = p.dc
    p.inv = 0.27
    p.boost = 0.15
    p.vx = cos(a) * 1280
    p.vy = sin(a) * 1280
    event(g, 'dash', p, p.color)
    for (let e of g.foes) e['ram' + p.i] = false
  }
  if (p.boost <= 0) {
    let f = 1 - Math.exp(-26 * dt)
    p.vx += (x * p.speed - p.vx) * f
    p.vy += (y * p.speed - p.vy) * f
  } else
    for (let e of g.foes) {
      if (!e['ram' + p.i] && dist(e, p) < e.r + 32) {
        e['ram' + p.i] = true
        harm(g, e, 70 * p.damage, p, true)
      }
    }
  p.x = clamp(p.x + p.vx * dt, 40, g.w - 40)
  p.y = clamp(p.y + p.vy * dt, 106, g.h - 96)
  if (pulse && p.pulse <= 0) {
    p.pulse = p.pc
    event(g, 'pulse', p, p.color, p.range)
    for (let b of g.bullets) {
      if ((b.owner < 0 || (g.duel && b.owner !== p.i)) && dist(p, b) < p.range) {
        let target = nearest(b, targets)
        b.owner = p.i
        b.a = target ? angle(b, target) : b.a + PI
        b.life = 1.5
        b.dmg = 48
        b.kind = 'return'
        b.vx = cos(b.a) * 940
        b.vy = sin(b.a) * 940
      }
    }
    for (let e of targets)
      if (dist(e, p) < p.range + e.r) {
        if (g.duel) damage(g, e, 22)
        else {
          e.stun = e.type === 'B' ? 0.32 : 1.7
          harm(g, e, 42 * p.damage, p, true)
        }
      }
  }
  if ((fire || (auto && near)) && p.gun <= 0) {
    if (!p.weapon) for (let off of [-10, 10]) blast(g, p, p.a, 980, 8 * p.damage, p.i, '', off)
    if (p.weapon === 1)
      for (let j = -3; j <= 3; j++)
        blast(g, p, p.a + j * 0.095, 800, 16 * p.damage, p.i, 'scatter', 0, 0.59)
    if (p.weapon === 2) blast(g, p, p.a, 1540, 78 * p.damage, p.i, 'rail')
    p.gun = [0.112, 0.455, 0.48][p.weapon] * p.rate
    event(g, p.weapon === 2 ? 'laser' : 'gun', p, p.color)
  }
  if (p.drones && p.drone <= 0 && near) {
    for (let j = 0; j < p.drones; j++) {
      let d = drone(p, j, g.time)
      blast(g, d, angle(d, near), 830, 10, p.i, 'drone')
    }
    p.drone = 0.5
  }
}
export function drone(p, i, t) {
  let a = t * 2 + (i * PI * 2) / p.drones
  return { x: p.x + cos(a) * 57, y: p.y + sin(a) * 57 }
}
function enemy(g, e, dt) {
  if (e.hp <= 0) return
  e.age += dt
  e.hit -= dt
  e.stun -= dt
  if (e.stun > 0 || e.age < 0.65) {
    e.vx = e.vy = 0
    return
  }
  let target = nearest(e, g.players)
  if (!target) return
  if (g.cargo && e.id % 3 === 1) target = g.cargo
  let d = dist(e, target),
    a = angle(e, target),
    { type } = e
  e.cd -= dt
  let r = type === 'R',
    s = type === 'S',
    b = type === 'B'
  let pace = 1 + Math.min(0.7, 0.034 * (g.level + g.wave))
  let speed = (r ? 152 : s ? 103 : b ? 63 : 84) * pace
  let range = r ? 180 : s ? 500 : b ? 325 : 265
  let z = clamp((d - range) / 125, -0.68, 1),
    side = e.orbit * (r ? 0.78 : 0.46) * Math.sin(e.age * 0.86 + e.id)
  if (type === 'H') {
    if (e.cd < 0.86 && e.cd > 0) {
      if (!e.lock) e.lock = a || 0.001
      a = e.lock
      side = z = 0
    } else if (e.cd <= 0) {
      a = e.lock
      z = 1
      side = 0
      speed = 950
      if (e.cd < -0.5) {
        e.cd = 1.8
        e.lock = 0
      }
    } else z = 0.7
  }
  if (s && e.cd < 0.88) {
    if (!e.lock) e.lock = a || 0.001
    a = e.lock
    side = z = 0
  }
  if (r && e.cd < 0.5) z = 0.8
  e.a += turn(e.a, a) * Math.min(1, dt * (r ? 11 : 4))
  e.vx = (cos(a) * z - sin(a) * side) * speed
  e.vy = (sin(a) * z + cos(a) * side) * speed
  for (let other of g.foes)
    if (other !== e) {
      let m = dist(e, other),
        k = e.r + other.r + 38 - m
      if (k > 0) {
        e.vx += ((e.x - other.x) * k * 3) / (m || 1)
        e.vy += ((e.y - other.y) * k * 3) / (m || 1)
      }
    }
  e.x = clamp(e.x + e.vx * dt, e.r, g.w - e.r)
  e.y = clamp(e.y + e.vy * dt, 55 + e.r, g.h - e.r - 29)
  if (e.cd <= 0 && type !== 'H') {
    let hit = (r ? 12 : s ? 27 : b ? 14 : 16) * g.difficulty
    if (b) {
      let spiral = e.phase % 4 !== 3
      if (spiral)
        for (let j = 0; j < 18; j++)
          blast(g, e, e.phase * 0.17 + (j * PI) / 9, 215 * pace, hit, -1, 'orb', 0, 4)
      else for (let j = -4; j <= 4; j++) blast(g, e, a + j * 0.14, 405, hit, -1)
      if (e.phase % 4 === 3) for (let p of g.players) if (p.hp > 0) targetZone(g, p, 125)
      e.phase++
      e.cd = e.hp < e.max / 2 ? 0.77 : 1.1
    } else if (s) {
      blast(g, e, e.lock, 1020, hit, -1, 'lance')
      e.cd = 3.2
      e.lock = 0
    } else {
      let n = r ? 0 : 2
      for (let j = -n; j <= n; j++) blast(g, e, a + j * 0.23, (r ? 277 : 225) * pace, hit, -1)
      e.cd = (r ? 1.72 : 2.4) / pace + random() * 0.4
    }
  }
  for (let p of g.players)
    if (dist(p, e) < p.r + e.r - 3 && p.inv <= 0 && p.hp > 0) {
      damage(g, p, type === 'H' ? 32 : 15)
      p.inv = 0.65
      let t = angle(p, e)
      e.x += cos(t) * 40
      e.y += sin(t) * 40
    }
}
function bullets(g, dt) {
  for (let b of g.bullets) {
    b.x += b.vx * dt
    b.y += b.vy * dt
    b.life -= dt
    if (b.owner < 0 || g.duel) {
      let list = g.cargo ? [...g.players, g.cargo] : g.players
      for (let p of list)
        if (b.owner !== p.i && p.hp > 0 && dist(b, p) < p.r + 5) {
          damage(g, p, b.dmg)
          b.life = 0
          break
        }
    } else
      for (let e of g.foes)
        if (e.hp > 0 && dist(e, b) < e.r + 8 && !b.hit.includes(e.id)) {
          harm(g, e, b.dmg, g.players[b.owner], b.kind === 'return')
          event(g, 'spark', b, '#ffd894')
          if (b.kind !== 'rail') {
            b.life = 0
            break
          }
          b.hit.push(e.id)
        }
  }
  g.bullets = g.bullets.filter((b) => b.life > 0 && b.x >= 0 && b.x < g.w && b.y >= 0 && b.y < g.h)
}
function targetZone(g, p, r) {
  g.hazards.push({ x: p.x, y: p.y, t: 1.52, r })
}
function mission(g, dt) {
  // Quarantine batteries track the last known pilot positions, then fire into the marked discs.
  if (g.level > 0 && g.foes.length) {
    g.salvo -= dt
    if (g.salvo < 0) {
      g.salvo = Math.max(3.75, 8 - g.level * 0.54)
      for (let p of g.players) if (p.hp > 0) targetZone(g, p, 100 + g.level * 4)
    }
  }
  for (let z of g.hazards) {
    z.t -= dt
    if (z.t <= 0) {
      event(g, 'boom', z, '#ff3c71', 1.27)
      for (let p of g.players) if (dist(p, z) < z.r) damage(g, p, 30 * g.difficulty)
      for (let e of g.foes) if (dist(e, z) < z.r + e.r) harm(g, e, 175, z, true)
    }
  }
  g.hazards = g.hazards.filter((z) => z.t > 0)

  if (g.cargo) {
    let c = g.cargo
    c.hit -= dt
    c.x = g.w * (0.5 + 0.26 * sin(0.21 * g.time))
    c.y = g.h * (0.51 + 0.21 * sin(0.42 * g.time))
    if (g.players.some((p) => p.hp > 0 && dist(p, c) < 170)) c.hp = Math.min(c.max, c.hp + dt * 4)
    c.a = atan2(g.h * 0.0882 * cos(0.42 * g.time), g.w * 0.0546 * cos(0.21 * g.time))
  }
  for (let it of g.items) {
    it.t -= dt
    let p = nearest(it, g.players)
    if (!p) continue
    let d = dist(it, p),
      a = angle(it, p)
    if (d < 175 || !g.foes.length) {
      it.x += cos(a) * dt * 550
      it.y += sin(a) * dt * 550
    }
    if (d < 35) {
      if (it.heal) p.hp = Math.min(p.max, p.hp + 32)
      else g.cash += 4
      it.t = 0
      event(g, 'cash', p, it.heal ? '#78ffa9' : '#ffbc47')
    }
  }
  g.items = g.items.filter((i) => i.t > 0)
  for (let n of g.nodes)
    if (n.progress < 1 && g.players.some((p) => p.hp > 0 && dist(p, n) < (n.hold ? 85 : 54))) {
      n.progress += n.hold ? dt / 3 : 1
      if (n.progress >= 1) {
        event(g, 'cash', n, '#ffb03a')
        g.cash += 20
      }
    }
  for (let p of g.players)
    if (p.hp <= 0) {
      let friend = nearest(p, g.players)
      if (friend && dist(p, friend) < 92) p.revive += dt
      if (p.revive > 1.5) {
        p.hp = p.max * 0.6
        p.inv = 2
        p.revive = 0
        event(g, 'cash', p, p.color)
      }
    }
}
export function tick(g, inputs, dt) {
  if (g.gift) return
  if (g.end) {
    g.timer += dt
    return
  }
  g.time += dt
  g.chain -= dt
  g.players.forEach((p, i) => fly(g, p, inputs[i], dt))
  for (let e of g.foes) enemy(g, e, dt)
  bullets(g, dt)
  g.foes = g.foes.filter((e) => e.hp > 0)
  let alive = g.players.filter((p) => p.hp > 0)
  if (g.duel) {
    if (alive.length < 2) g.end = alive.length ? 'Pilot ' + (alive[0].i + 1) + ' wins' : 'Draw'
    return
  }
  mission(g, dt)
  if (!alive.length || g.cargo?.hp <= 0) g.end = 'lost'
  else if (!g.foes.length) {
    g.delay += dt
    if (g.delay > 1.6) {
      if (g.level < routes.length && g.wave >= g.waves.length) {
        if (g.nodes.every((n) => n.progress >= 1)) g.end = 'won'
      } else if (!g.refit && g.wave === Math.ceil((g.waves.length || 7) / 2)) {
        g.gift = true
        g.refit = true
        g.bullets = []
        g.hazards = []
      } else {
        spawn(g)
        g.delay = 0
      }
    }
  }
}
