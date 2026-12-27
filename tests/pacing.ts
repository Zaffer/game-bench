// Run repeatable input-only simulations to flag extreme balance shifts.
// A pilot can know the level perfectly, so these are not player win rates.
import { trial } from './pilot'
import { missions } from '../src/game/level'
import { weapons } from '../src/game/equipment'
import type { Loadout } from '../src/game/equipment'

const count = Math.max(1, Number(process.argv[2]) || 8)
for (const create of missions) {
  if (process.argv[3] && create().id !== process.argv[3]) continue
  for (const [mode, habit] of [
    ['recruit', 'rookie'],
    ['recruit', 'regular'],
    ['recruit', 'expert'],
    ['regular', 'regular'],
    ['regular', 'expert'],
    ['veteran', 'expert'],
  ] as const) {
    const times: number[] = []
    const clears = []
    for (const gun of Object.keys(weapons) as Loadout[]) {
      const victories = Array.from({ length: count }, (_, i) => trial(gun, habit, i + 1, create, mode)).filter(
        (r) => r.result === 'won',
      )
      times.push(...victories.map((r) => r.time))
      clears.push(victories.length)
    }
    times.sort((a, b) => a - b)
    const quantiles = [0.1, 0.5, 0.9].map((n) => times[Math.floor(times.length * n)]?.toFixed(1))
    console.log(
      create().id,
      mode,
      habit,
      clears.join('/'),
      'win%',
      Math.round((times.length * 100) / (count * 4)),
      'p10/50/90',
      quantiles.join('/'),
    )
  }
}
