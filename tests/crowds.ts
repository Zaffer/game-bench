import { Battle, STEP } from '../src/game/battle'
import { neutral } from '../src/game/controls'
import { distance } from '../src/game/math'
import { outpost } from '../src/game/level'

// Deterministic crowd fixtures. Hold the defending operator in place so the
// same narrow gap can be measured over time with and without cover.
export function crowd(seed: number, where: 'wall' | 'pad') {
  const level = outpost()
  level.guards = []
  const wall = where === 'wall'
  level.start = wall ? { x: 0, z: -4 } : { x: 1.4, z: -18.31 }
  if (wall) {
    level.cover = level.cover.filter((c) => c.kind === 'relay')
    level.cover.push({ x: 0, z: 0, w: 6, d: 1, kind: 'sandbags', hp: Infinity, maxHp: Infinity, flash: 0 })
  }
  const b = new Battle(level, 'carbine', seed)
  b.player.invulnerable = 60
  for (let i = 0; i < 8; i++) {
    const x = wall ? (i % 2) * 1.4 - 0.23 : 4.865 + (i % 2) * 1.24
    const z = (wall ? 3.5 : -12.66) + Math.floor(i / 2) * 1.31
    b.spawn({ x, z }, 'rifle', true)
  }
  const stats = []
  let near = 0,
    line = 0,
    left = 0,
    right = 0,
    shots = 0,
    samples = 0
  const cmd = { ...neutral(), move: { x: 0.00001, z: 0 } }
  for (let tick = 1; tick <= STEP ** -1 * 6; tick++) {
    b.step(cmd)
    shots += b.events.filter((e) => e.type === 'enemyShot').length
    b.events.length = 0
    if (tick % 24) continue
    let seen = 0,
      packed = 0
    for (const e of b.enemies) {
      if (b.clear(e, b.player)) {
        seen++
        if (e.x < 0) left++
        else right++
      }
      if (b.enemies.some((a) => a !== e && distance(a, e) < 1.15)) packed++
    }
    near += packed
    line += seen
    samples++
    if (tick % 120 === 0)
      stats.push([
        tick * STEP,
        seen,
        packed,
        b.enemies.map((e) => [e.x.toFixed(1), e.z.toFixed(1)].join(',')).join('  '),
      ])
  }
  return { near: near / samples, line: line / samples, left: left / samples, right: right / samples, shots, stats }
}
if (import.meta.main) {
  for (const where of ['wall', 'pad'] as const) {
    const runs = Array.from({ length: 12 }, (_, i) => crowd(1 + i, where))
    const average = (key: keyof Omit<ReturnType<typeof crowd>, 'stats'>) =>
      Number((runs.reduce((n, v) => n + v[key], 0) / runs.length).toFixed(2))
    console.log(
      where,
      'packed',
      average('near'),
      'clear',
      average('line'),
      'left',
      average('left'),
      'right',
      average('right'),
      'shots',
      average('shots'),
    )
    if (process.env.DETAIL) for (const row of runs[0].stats) console.log(...row)
  }
}
