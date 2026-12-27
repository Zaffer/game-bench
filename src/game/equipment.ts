export interface Weapon {
  name: string
  type: string
  trait: string
  damage: number
  interval: number
  clip: number
  reload: number
  spread: number
  speed: number
  pellets: number
}
export const weapons = {
  carbine: {
    name: 'MX-4',
    type: 'Assault rifle',
    trait: 'Steady fire at any range',
    damage: 23,
    interval: 0.09,
    clip: 32,
    reload: 1.25,
    spread: 0.04,
    speed: 41,
    pellets: 1,
  },
  shotgun: {
    name: 'Breach 12',
    type: 'Shotgun',
    trait: 'Knocks enemies back',
    damage: 18,
    interval: 0.54,
    clip: 8,
    reload: 1.65,
    spread: 0.265,
    speed: 35,
    pellets: 9,
  },
  smg: {
    name: 'Viper',
    type: 'Submachine gun',
    trait: 'Full speed while firing',
    damage: 16,
    interval: 0.055,
    clip: 42,
    reload: 1.15,
    spread: 0.078,
    speed: 37,
    pellets: 1,
  },
  marksman: {
    name: 'SR-7',
    type: 'Marksman rifle',
    trait: 'Pierces up to three targets',
    damage: 86,
    interval: 0.35,
    clip: 12,
    reload: 1.5,
    spread: 0.008,
    speed: 68,
    pellets: 1,
  },
} satisfies Record<string, Weapon>
export type Loadout = keyof typeof weapons
export const ROLL_TIME = 0.28
export const ROLL_COOLDOWN = 1.6
export const MAX_GRENADES = 3
export const FRAG_RADIUS = 4.4
export const FRAG_RANGE = 10
export const FRAG_DEFAULT = 7
export const flightTime = (range: number) => 0.43 + range * 0.035

export const SUPPORT_KILLS = 7
export const STRIKE_DELAY = 0.93
export const STRIKE_GAP = 2.58
export const STRIKE_START = 2.8
export const STRIKE_COUNT = 7
export const STRIKE_STEP = 0.087
