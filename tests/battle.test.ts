import { describe, expect, test } from 'bun:test'
import { Battle, EXTRACTION_TIME, STEP } from '../src/game/battle'
import { neutral } from '../src/game/controls'
import { outpost } from '../src/game/level'
import { hitBox, hitCircle } from '../src/game/math'

function skirmish() {
  const level = outpost()
  level.guards = []
  level.cover = level.cover.filter((b) => b.kind === 'relay')
  level.start = { x: 0, z: 0 }
  return new Battle(level)
}

function run(game: Battle, seconds: number, command = neutral()) {
  for (let i = 0; i < Math.round(seconds / STEP); i++) game.step(command)
}

describe('swept projectiles', () => {
  test('fast bullets do not skip thin barriers', () => {
    const box = { x: 5, z: 0, w: 0.4, d: 0.1 }
    expect(hitBox({ x: 0, z: 0 }, 10, 0, box)).toBeCloseTo(0.48)
    expect(hitBox({ x: 10, z: 0 }, -10, 0, box)).toBeCloseTo(0.48)
    expect(hitBox({ x: 5, z: 0 }, 0, 0, box)).toBe(0)
    expect(hitBox({ x: 5, z: 2 }, 0, 0, box)).toBe(Infinity)
    expect(hitCircle({ x: 0, z: 0 }, 10, 0, box, 0.5)).toBeCloseTo(0.45)
    expect(hitCircle({ x: 0, z: 0 }, -10, 0, box, 0.5)).toBe(Infinity)
  })
  test('hits closest enemy, even when inserted last', () => {
    const b = skirmish()
    b.spawn({ x: 0, z: 6 }, 'rifle')
    b.spawn({ x: 0, z: 3 }, 'rifle')
    const cmd = neutral()
    cmd.fire = true
    cmd.aim.z = 1
    run(b, 0.26, cmd)
    expect(b.kills).toBe(1)
    expect(b.hits).toBe(3)
    expect(b.enemies.length).toBe(1)
    expect(b.enemies[0].hp).toBe(b.enemies[0].maxHp)
    expect(b.events.filter((e) => e.type === 'confirm').map((e) => e.value)).toEqual([0, 0, 1])
  })
  test('allied fire and hits on solid walls leave the reticle alone', () => {
    const b = skirmish()
    b.spawn({ x: 0, z: -3 }, 'rifle')
    b.shoot(b.player, Math.PI, 60, 66, true, 'ally')
    b.level.cover.push({ kind: 'hut', hp: Infinity, maxHp: Infinity, flash: 0, x: 0, z: 3, w: 5, d: 2 })
    b.shoot(b.player, 0, 60, 30, true)
    run(b, 0.1)
    expect(b.hits).toBe(0)
    expect(b.kills).toBe(1)
    expect(b.events.filter((e) => e.type === 'confirm')).toHaveLength(0)
    expect(b.events.filter((e) => e.type === 'spark').map((e) => e.value)).toEqual([0])
    b.shoot(b.relays[0], 0, 60, 20, true)
    b.step(neutral())
    expect(b.events.filter((e) => e.type === 'confirm').map((e) => e.value)).toEqual([0])
    expect(b.hits).toBe(1)
  })
})

describe('operator', () => {
  test('moves diagonally at normal speed and keeps aim independent', () => {
    const b = skirmish(),
      cmd = neutral()
    cmd.aim.x = 1
    cmd.move.x = -1
    cmd.move.z = 1
    run(b, 1, cmd)
    expect(b.player.x).toBeCloseTo(-b.player.z)
    expect(Math.hypot(b.player.x, b.player.z)).toBeLessThan(6.15)
    expect(b.player.yaw).toBe(Math.PI / 2)
  })
  test('automatic reload has a finite lockout and automatically resumes', () => {
    const b = skirmish()
    const cmd = { ...neutral(), fire: true }
    run(b, 3, cmd)
    expect(b.player.ammo).toBe(0)
    expect(b.player.reload).toBeGreaterThan(0)
    expect(b.shots).toBe(b.weapon.clip)
    run(b, 1.5, cmd)
    expect(b.shots).toBeGreaterThan(b.weapon.clip)
    expect(b.player.reload).toBe(0)
  })
  test('roll cannot be chained through solid cover', () => {
    const b = skirmish()
    b.level.cover.push({ kind: 'sandbags', hp: Infinity, maxHp: Infinity, flash: 0, x: 0, z: -2, w: 5, d: 1 })
    run(b, 1, { ...neutral(), roll: true })
    expect(b.player.z).toBeCloseTo(-1.05)
    expect(b.events.filter((e) => e.type === 'roll').length).toBe(1)
  })
  test('a frag goes over cover and has limited supply', () => {
    const b = skirmish()
    b.spawn({ x: 0, z: -7 }, 'rifle')
    b.level.cover.push({ kind: 'sandbags', hp: Infinity, maxHp: Infinity, flash: 0, x: 0, z: -2, w: 5, d: 1 })
    b.step({ ...neutral(), grenade: true })
    run(b, 1)
    expect(b.player.grenades).toBe(2)
    expect(b.kills).toBe(1)
    expect(b.level.cover.at(-1)?.hp).toBe(Infinity)
  })
})

describe('objective state', () => {
  test('requires all relays and a sustained hold, only awards extraction once', () => {
    const b = skirmish()
    Object.assign(b.player, b.level.extract)
    run(b, EXTRACTION_TIME + 0.1)
    expect(b.state).toBe('active')
    expect(b.extraction).toBe(0)
    b.relays.forEach((r) => (r.hp = 0))
    run(b, EXTRACTION_TIME - 0.1)
    expect(b.state).toBe('active')
    run(b, 0.2)
    expect(b.state).toBe('won')
    const score = b.score
    run(b, 10)
    expect(b.score).toBe(score)
  })
  test('an idle player is vulnerable on the starting map', () => {
    const b = new Battle(outpost())
    run(b, 45)
    expect(b.state).toBe('lost')
    expect(b.player.hp).toBe(0)
    expect(b.events.filter((e) => e.type === 'lost')).toHaveLength(1)
  })
})

describe('support and specialist weapons', () => {
  test('support is earned, locked to the call direction, and spent only once', () => {
    const b = skirmish()
    const cmd = neutral()
    cmd.strike = true
    b.step(cmd)
    expect(b.strike).toBeUndefined()
    for (let i = 0; i < 7; i++) {
      b.spawn({ x: 0, z: -3 }, 'rusher')
      run(b, 0.28, { ...neutral(), fire: true, aim: { x: 0, z: -1 } })
    }
    expect(b.support).toBe(7)
    expect(b.events.filter((e) => e.type === 'ready')).toHaveLength(1)
    b.spawn({ x: 0, z: -7 }, 'heavy')
    b.step(cmd)
    expect(b.strike).toBeDefined()
    expect(b.support).toBe(0)
    run(b, 2.35, { ...cmd, aim: { x: 1, z: 0 } })
    expect(b.strike).toBeUndefined()
    expect(b.events.filter((e) => e.type === 'strike')).toHaveLength(1)
    expect(b.events.filter((e) => e.type === 'frag')).toHaveLength(7)
    expect(b.kills).toBe(8)
    expect(b.support).toBe(0)
  })

  test('piercing rounds hit separate targets but count as one hit for accuracy', () => {
    const b = new Battle(skirmish().level, 'marksman')
    for (let i = 0; i < 4; i++) b.spawn({ x: 0, z: -2 - i * 2 }, 'rifle')
    run(b, 0.2, { ...neutral(), fire: true })
    expect(b.shots).toBe(1)
    expect(b.hits).toBe(1)
    expect(b.kills).toBe(3)
    expect(b.events.filter((e) => e.type === 'confirm')).toHaveLength(3)
  })
})

describe('difficulty', () => {
  test('recruit regenerates only to 60 health and only after a quiet interval', () => {
    const b = new Battle(skirmish().level, 'carbine', 1, 'recruit')
    b.player.hp = 54
    b.rounds.push({
      origin: { x: 0, z: -0.51 },
      x: 0,
      z: -0.51,
      velocity: { x: 0, z: 13 },
      friendly: false,
      damage: 10,
      life: 1,
      heavy: false,
    })
    run(b, 1)
    expect(b.player.hp).toBe(48)
    run(b, 4)
    expect(b.player.hp).toBe(48)
    run(b, 5)
    expect(b.player.hp).toBe(60)
  })
  test('difficulty bonuses apply to kills and mission rewards equally', () => {
    for (const [mode, reward] of [
      ['recruit', 75],
      ['regular', 100],
      ['veteran', 150],
    ] as const) {
      const b = new Battle(skirmish().level, 'carbine', 1, mode)
      expect(b.award(100)).toBe(reward)
      expect(b.score).toBe(reward)
    }
  })
})
