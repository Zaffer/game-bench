import { difficulty } from './game/difficulty'
import type { Difficulty } from './game/difficulty'
import { operations,missions } from './game/level'
import { weapons } from './game/equipment'
import type { Loadout } from './game/equipment'

export interface Profile {
  best: number
  bestWave:number
  mission: number
  mode: Difficulty
  records: Record<string,number>
  loadout: Loadout
  muted: boolean
  music: number
  effects: number
  radio: number
  captions: boolean
  shake: boolean
  assist: boolean
}
const key = 'dustline.v1'
const initial: Profile = {best:0,bestWave:0, mission:0, mode:'regular', records:{}, loadout:'carbine', muted:false, music:.56, effects:.78, radio:.86, captions:true, shake:true, assist:true}

export function readProfile(): Profile {
  const profile = { ...initial }
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? '{}')
    for (const [k,v] of Object.entries(initial)) {
      if (typeof raw[k] === typeof v) Object.assign(profile,{[k]:raw[k]})
    }
    for(const k of ['best','bestWave'] as const) {
      if(!Number.isSafeInteger(profile[k]) || profile[k]<0) profile[k]=0
    }
    for(const k of ['music','effects','radio'] as const) {
      if(!(profile[k]>=0&&profile[k]<=1)) profile[k]=initial[k]
    }
    if (!Object.hasOwn(difficulty,profile.mode)) profile.mode='regular'
    if (!Number.isInteger(profile.mission) || !missions[profile.mission]) profile.mission=0
    profile.records = Object.fromEntries(operations.map(create=>{
      const id=create().id
      const score=profile.records?.[id]
      return [id,Number.isSafeInteger(score) && score>0 ? score : 0]
    }))
    if (!Object.hasOwn(weapons,profile.loadout)) profile.loadout = 'carbine'
  } catch { /* Local progress is optional. */ }
  return profile
}

export function saveProfile(data: Profile) {
  try { localStorage.setItem(key,JSON.stringify(data)) } catch { /* Private mode may deny storage. */ }
}
