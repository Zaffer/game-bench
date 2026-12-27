import { FRAG_RADIUS, MAX_GRENADES, ROLL_COOLDOWN, SUPPORT_KILLS, weapons } from './equipment'
import type { Loadout, Weapon } from './equipment'
import type { Random } from './math'

export const upgrades = {
  rounds: { name: 'Hot rounds', note: 'Deal 18% more base damage per hit.', limit: 5 },
  magazine: { name: 'Drum magazine', note: 'Add 40% of the original magazine size.', limit: 3 },
  vest: { name: 'Armor plate', note: 'Add 25 max HP and recover all health.', limit: 4 },
  boots: { name: 'Light rig', note: 'Move 8% faster. Roll again 0.2 seconds sooner.', limit: 3 },
  medic: { name: 'Combat medic', note: 'Recover 2 HP every third kill.', limit: 3 },
  frags: { name: 'Blast pack', note: 'Carry one extra frag. Increase its damage and radius by 20%.', limit: 3 },
  radio: { name: 'Air control', note: 'Earn airstrikes one kill sooner.', limit: 3 },
  action: { name: 'Quick action', note: 'Increase firing and reload speed by 15%.', limit: 4 },
  drone: { name: 'Wingman', note: 'Deploy a support drone. Further ranks increase its fire rate.', limit: 3 },
  repair: { name: 'Refit', note: 'Recover all HP and refill grenades.', limit: Infinity },
  flight: { name: 'Air support', note: 'Start the wave with an airstrike ready.', limit: Infinity },
  bonus: { name: 'Hazard pay', note: 'Earn 2,000 extra points before the next wave.', limit: Infinity },
} as const
export type Upgrade = keyof typeof upgrades

/** Ranks and weapon values belong to this deployment only. The catalog is
 * shared with the armory and stays independent of mid-run upgrades. */
export class Kit {
  readonly ranks: Record<Upgrade, number> = {
    rounds: 0,
    magazine: 0,
    vest: 0,
    boots: 0,
    medic: 0,
    frags: 0,
    radio: 0,
    action: 0,
    drone: 0,
    repair: 0,
    flight: 0,
    bonus: 0,
  }
  readonly weapon: Weapon

  constructor(private primary: Loadout) {
    this.weapon = { ...weapons[primary] }
  }

  get cooldown() {
    return ROLL_COOLDOWN - 0.2 * this.ranks.boots
  }
  get requiredKills() {
    return SUPPORT_KILLS - this.ranks.radio
  }
  get capacity() {
    return MAX_GRENADES + this.ranks.frags
  }
  get radius() {
    return FRAG_RADIUS * (1 + 0.2 * this.ranks.frags)
  }
  get power() {
    return 240 * (1 + 0.2 * this.ranks.frags)
  }
  get speed() {
    return 1 + this.ranks.boots * 0.08
  }
  get health() {
    return 100 + this.ranks.vest * 25
  }

  offer(rng: Random) {
    const choices = (Object.keys(upgrades) as Upgrade[]).filter(
      (k) => upgrades[k].limit !== Infinity && this.ranks[k] < upgrades[k].limit,
    )
    if (choices.length < 3) choices.push('repair', 'flight', 'bonus')
    const slots: Upgrade[] = []
    while (slots.length < 3) {
      const key = rng.pick(choices)
      choices.splice(choices.indexOf(key), 1)
      slots.push(key)
    }
    return slots
  }

  apply(key: Upgrade) {
    if (this.ranks[key] >= upgrades[key].limit) return false
    this.ranks[key]++
    const base = weapons[this.primary]
    this.weapon.damage = Math.round(base.damage * (1 + 0.18 * this.ranks.rounds))
    this.weapon.clip = Math.round(base.clip * (1 + 0.4 * this.ranks.magazine))
    this.weapon.interval = base.interval / (1 + 0.15 * this.ranks.action)
    this.weapon.reload = base.reload / (1 + 0.15 * this.ranks.action)
    return true
  }
}
