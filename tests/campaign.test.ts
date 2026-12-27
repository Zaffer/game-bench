import { expect, test } from 'bun:test'
import { Battle } from '../src/game/battle'
import { flightDeck, missions, outpost } from '../src/game/level'
import { recordRun,readProfile } from '../src/profile'
import { awards } from '../src/ui/campaign'

test('failed campaign runs do not grant stars or overwrite extraction records',()=>{
  const p=readProfile()
  const b=new Battle(outpost(),'marksman',25,'veteran')
  b.elapsed=24
  b.state='lost'
  b.award(1000)
  recordRun(p,b)
  expect(p.best).toBe(1500)
  expect(p.fastest.relay).toBeUndefined()
  expect(p.veteran.relay).toBeFalsy()
  expect(awards(b.level,false,b.elapsed,true).every(a=>!a.earned)).toBe(true)
})

test('records combine the best time, score and difficulty across successful attempts',()=>{
  const p=readProfile()
  const veteran=new Battle(outpost(),'shotgun',8,'veteran')
  veteran.elapsed=53
  veteran.state='won'
  veteran.award(5000)
  recordRun(p,veteran)
  const faster=new Battle(outpost())
  faster.elapsed=24
  faster.state='won'
  faster.award(6000)
  recordRun(p,faster)
  expect(p.records.relay).toBe(7500)
  expect(p.fastest.relay).toBe(24)
  expect(p.veteran.relay).toBe(true)
  expect(awards(faster.level,true,p.fastest.relay,p.veteran.relay).every(a=>a.earned)).toBe(true)
  expect(awards(faster.level,true,35,false).filter(a=>a.earned)).toHaveLength(1)
  expect(readProfile().fastest.relay).toBeUndefined()
})

test('an old save with scores alone has exactly one extraction star per mission',()=>{
  for (const create of missions) {
    expect(awards(create(),true,0,false).filter(a=>a.earned)).toHaveLength(1)
  }
})

test('survival waves and high scores are banked before extraction',()=>{
  const p=readProfile()
  const b=new Battle(flightDeck())
  b.waves!.completed=3
  b.award(7300)
  recordRun(p,b)
  expect(p.records.deck).toBe(7300)
  expect(p.bestWave).toBe(3)
  expect(p.fastest.deck).toBeUndefined()
  expect(awards(b.level,true,12,true)).toHaveLength(0)
})
