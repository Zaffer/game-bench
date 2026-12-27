import { weapons } from './game/equipment'
import type { Loadout } from './game/equipment'

export interface Profile {
  best: number
  loadout: Loadout
  muted: boolean
  music: number
  effects: number
  shake: boolean
  assist: boolean
}
const key = 'dustline.v1'
const initial: Profile = {best:0, loadout:'carbine', muted:false, music:.56, effects:.78, shake:true, assist:true}

export function readProfile(): Profile {
  const profile = { ...initial }
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? '{}')
    for (const [k,v] of Object.entries(initial)) {
      if (typeof raw[k] === typeof v) Object.assign(profile,{[k]:raw[k]})
    }
    if (!Object.hasOwn(weapons,profile.loadout)) profile.loadout = 'carbine'
  } catch { /* Local progress is optional. */ }
  return profile
}

export function saveProfile(data: Profile) {
  try { localStorage.setItem(key,JSON.stringify(data)) } catch { /* Private mode may deny storage. */ }
}
