export interface Weapon {
  name: string
  type: string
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
    name: 'MX-4', type: 'Assault rifle', damage: 23, interval: .09,
    clip: 32, reload: 1.25, spread: .04, speed: 41, pellets: 1,
  },
  shotgun: {
    name: 'Breach 12', type: 'Shotgun', damage: 16, interval: .54,
    clip: 8, reload: 1.65, spread: .265, speed: 35, pellets: 9,
  },
  smg: {
    name: 'Viper', type: 'Submachine gun', damage: 16, interval: .055,
    clip: 42, reload: 1.15, spread: .078, speed: 37, pellets: 1,
  },
  marksman: {
    name: 'SR-7', type: 'Marksman rifle', damage: 86, interval: .35,
    clip: 12, reload: 1.5, spread: .008, speed: 68, pellets: 1,
  },
} satisfies Record<string, Weapon>
export type Loadout = keyof typeof weapons
export const ROLL_TIME = .28
export const ROLL_COOLDOWN = 1.6
export const MAX_GRENADES = 3
export const FRAG_RADIUS = 4.4
