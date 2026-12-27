import { expect, test } from 'bun:test'
import { Battle } from '../src/game/battle'
import { flightDeck, missions, outpost } from '../src/game/level'
import { recordRun, readProfile } from '../src/profile'
import { available, awards, earnedSince, outfits, progress } from '../src/progress'

test('failed campaign runs do not grant stars or overwrite extraction records', () => {
  const p = readProfile()
  const b = new Battle(outpost(), 'marksman', 25, 'veteran')
  b.elapsed = 24
  b.state = 'lost'
  b.award(1000)
  recordRun(p, b)
  expect(p.best).toBe(1500)
  expect(p.fastest.relay).toBeUndefined()
  expect(p.veteran.relay).toBeFalsy()
  expect(awards(b.level, false, b.elapsed, true).every((a) => !a.earned)).toBe(true)
})

test('records combine the best time, score and difficulty across successful attempts', () => {
  const p = readProfile()
  const veteran = new Battle(outpost(), 'shotgun', 8, 'veteran')
  veteran.elapsed = 53
  veteran.state = 'won'
  veteran.award(5000)
  recordRun(p, veteran)
  const faster = new Battle(outpost())
  faster.elapsed = 24
  faster.state = 'won'
  faster.award(6000)
  recordRun(p, faster)
  expect(p.records.relay).toBe(7500)
  expect(p.fastest.relay).toBe(24)
  expect(p.veteran.relay).toBe(true)
  expect(awards(faster.level, true, p.fastest.relay, p.veteran.relay).every((a) => a.earned)).toBe(true)
  expect(awards(faster.level, true, 35, false).filter((a) => a.earned)).toHaveLength(1)
  expect(readProfile().fastest.relay).toBeUndefined()
})

test('an old save with scores alone has exactly one extraction star per mission', () => {
  for (const create of missions) {
    expect(awards(create(), true, 0, false).filter((a) => a.earned)).toHaveLength(1)
  }
})

test('survival waves and high scores are banked before extraction', () => {
  const p = readProfile()
  const b = new Battle(flightDeck())
  b.waves!.completed = 3
  b.award(7300)
  recordRun(p, b)
  expect(p.records.deck).toBe(7300)
  expect(p.bestWave).toBe(3)
  expect(p.fastest.deck).toBeUndefined()
  expect(awards(b.level, true, 12, true)).toHaveLength(0)
})

test('cosmetics are permanent and use prior records without a reset', () => {
  const p = readProfile()
  const before = progress(p)
  expect(p.outfit).toBe('dune')
  expect(outfits.filter((k) => available(k, before))).toEqual(['dune'])
  const extract = (i: number, expert = false) => {
    const b = new Battle(missions[i](), 'carbine', 18, expert ? 'veteran' : 'regular')
    b.elapsed = expert ? 24 : 68
    b.state = 'won'
    b.award(2000)
    recordRun(p, b)
  }
  extract(0)
  expect(earnedSince(before, progress(p))).toEqual(['canopy'])
  const first = progress(p)
  extract(0)
  expect(earnedSince(first, progress(p))).toEqual([])
  for (let i = 1; i < missions.length; i++) extract(i)
  expect(earnedSince(first, progress(p))).toEqual(['frost', 'night'])
  expect(progress(p).clears).toBe(6)
  const campaign = progress(p)
  p.bestWave = 5
  expect(earnedSince(campaign, progress(p))).toEqual(['flight'])
  const survivor = progress(p)
  for (let i = 0; i < missions.length; i++) extract(i, true)
  expect(progress(p).stars).toBe(18)
  expect(earnedSince(survivor, progress(p))).toEqual(['honor'])
  expect(outfits.every((k) => available(k, progress(p)))).toBe(true)
})

test('old speed medals persist through reload without granting new runs the old targets', () => {
  const read = (data: object) => readProfile({ getItem: () => JSON.stringify(data) })
  const old = read({ records: { relay: 1000 }, fastest: { relay: 30 } })
  expect(progress(old).stars).toBe(2)
  expect(progress(read(old)).stars).toBe(2)
  const profile = read({})
  const run = new Battle(outpost())
  run.state = 'won'
  run.award(1000)
  run.elapsed = 30
  recordRun(profile, run)
  expect(progress(read(profile)).stars).toBe(1)
  expect(awards(run.level, true, 30, false, old.speed.relay)[1]).toEqual({ label: 'Speed', earned: true })
  run.elapsed = 24
  recordRun(profile, run)
  expect(profile.speed.relay).toBe(true)
  expect(progress(read(profile)).stars).toBe(2)
})

test('speed stars require beating each target by at least one simulation tick', () => {
  const targets = [25, 38, 30, 26, 37, 34]
  missions.forEach((create, index) => {
    let elapsed = 0
    for (let i = 0; i < targets[index] * 120; i++) elapsed += 1 / 120
    expect(awards(create(), true, elapsed, false)[1].earned).toBe(false)
    expect(awards(create(), true, elapsed - 1 / 120, false)[1].earned).toBe(true)
  })
})
