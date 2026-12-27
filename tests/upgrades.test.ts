import { expect, test } from 'bun:test'
import { Kit, upgrades } from '../src/game/upgrades'
import { weapons } from '../src/game/equipment'
import { Random } from '../src/game/math'

test('modifying a weapon is local to its run and rank bonuses add from base stats', () => {
  const base = { ...weapons.shotgun }
  const kit = new Kit('shotgun')
  for (let i = 0; i < 6; i++) kit.apply('rounds')
  expect(kit.apply('rounds')).toBe(false)
  expect(kit.ranks.rounds).toBe(5)
  expect(kit.weapon.damage).toBe(Math.round(base.damage * 1.9))
  kit.apply('magazine')
  expect(kit.weapon.clip).toBe(Math.round(base.clip * 1.4))
  expect(weapons.shotgun).toEqual(base)
  expect(new Kit('shotgun').weapon).toEqual(base)
})

test('a long deployment always has three distinct useful offers', () => {
  const rng = new Random(73)
  const kit = new Kit('smg')
  for (let wave = 0; wave < 120; wave++) {
    const choices = kit.offer(rng)
    expect(new Set(choices).size).toBe(3)
    for (const k of choices) expect(kit.ranks[k]).toBeLessThan(upgrades[k].limit)
    expect(kit.apply(choices[0])).toBe(true)
  }
  expect(kit.offer(rng).sort()).toEqual(['bonus', 'flight', 'repair'])
})
