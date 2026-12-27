import { expect, test } from 'bun:test'
import { weapons } from '../src/game/equipment'
import type { Loadout } from '../src/game/equipment'
import { trial } from './pilot'

for (const gun of Object.keys(weapons) as Loadout[]) {
  test('can complete the raid with ' + gun, () => {
    // The pilot only supplies commands. No teleports, damage overrides or time skips.
    const runs = [1, 2, 3].map((seed) => trial(gun, 'regular', seed))
    expect(runs.some((r) => r.result === 'won' && r.relays === 2 && r.hp > 0)).toBe(true)
  })
}
