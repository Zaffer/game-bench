// Profile damage, supplies and time under pressure without adding counters to
// the runtime. Only the controller input changes the outcome of each trial.
import { Battle, STEP } from '../src/game/battle'
import { flightDeck } from '../src/game/level'
import type { Loadout } from '../src/game/equipment'
import type { Difficulty } from '../src/game/difficulty'
import { Pilot, resupply } from './pilot'
import type { Habit } from './pilot'

const limit = Number(process.argv[2]) || 30,
  n = Number(process.argv[3]) || 5
const mode = (process.argv[4] || 'regular') as Difficulty
const habit = (process.argv[5] || 'regular') as Habit
function metrics() {
  return {
    attempts: 0,
    clears: 0,
    duration: 0,
    lowest: 0,
    incoming: 0,
    damage: 0,
    medkits: 0,
    medic: 0,
    resupply: 0,
    strikes: 0,
    hits: 0,
    kills: 0,
  }
}
const data = Array.from({ length: limit }, metrics)
const guns: Loadout[] = ['carbine', 'shotgun', 'smg', 'marksman']
const totals: Record<string, number> = {}

for (let seed = 1; seed <= n; seed++) {
  const b = new Battle(flightDeck(), guns[(seed - 1) % guns.length], 23 * seed, mode)
  const w = b.waves!
  const pilot = new Pilot(b, habit, seed)
  let low = b.player.hp
  data[0].attempts++
  while (b.state === 'active' && b.elapsed < limit * 48) {
    const m = data[w.wave - 1]
    if (w.choices.length) {
      m.lowest += low
      m.clears++
      if (w.completed === limit) break
      const hp = b.player.hp
      w.choose(b, resupply(b, limit))
      low = b.player.hp
      m.resupply += low - hp
      data[w.wave - 1].attempts++
    }
    const cmd = pilot.update(STEP)
    const hp = b.player.hp
    const row = data[w.wave - 1]
    b.step(cmd)
    cmd.grenade = cmd.reload = cmd.roll = cmd.strike = false
    row.duration += STEP
    low = Math.min(low, b.player.hp)
    let heals = 0
    for (const e of b.events) {
      if (e.type === 'hurt') {
        row.hits++
        row.damage += e.value
      }
      if (e.type === 'medkit') {
        row.medkits += e.value
        heals += e.value
      }
      if (e.type === 'enemyShot' || e.type === 'cannon') row.incoming++
      if (e.type === 'strike') row.strikes++
      if (e.type === 'kill') row.kills++
    }
    row.medic += Math.max(0, b.player.hp - hp - heals)
    b.events.length = 0
  }
  totals[w.completed] = (totals[w.completed] ?? 0) + 1
}
console.log('wave', ...Object.keys(data[0]))
for (const [i, row] of data.entries()) {
  if (!row.attempts) break
  console.log(
    i + 1,
    ...Object.entries(row).map(([k, v]) =>
      k === 'attempts' || k === 'clears' ? v : Math.round((v / row.attempts) * 10) / 10,
    ),
  )
}
console.log('waves cleared', totals)
