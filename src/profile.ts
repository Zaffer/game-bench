import { defaultKeys, readKeys } from './bindings'
import type { Bindings } from './bindings'
import { difficulty } from './game/difficulty'
import type { Difficulty } from './game/difficulty'
import { operations, missions } from './game/level'
import { weapons } from './game/equipment'
import type { Loadout } from './game/equipment'
import type { Battle } from './game/battle'
import { available, beatsPar, objectives, progress, uniforms } from './progress'
import type { Outfit } from './progress'

export interface Profile {
  best: number
  bestWave: number
  mission: number
  mode: Difficulty
  records: Record<string, number>
  fastest: Record<string, number>
  speed: Record<string, boolean>
  range: Partial<Record<Loadout, number>>
  veteran: Record<string, boolean>
  loadout: Loadout
  outfit: Outfit
  muted: boolean
  music: number
  effects: number
  radio: number
  captions: boolean
  shake: boolean
  lead: boolean
  assist: boolean
  rumble: boolean
  swapTouch: boolean
  swapPad: boolean
  autoFire: boolean
  deadzone: number
  keys: Bindings
  graphics: Graphics
}
export const presets = ['auto', 'performance', 'high'] as const
export type Graphics = (typeof presets)[number]
const key = 'dustline.v1'
const initial: Profile = {
  best: 0,
  bestWave: 0,
  mission: 0,
  mode: 'regular',
  records: {},
  fastest: {},
  speed: {},
  range: {},
  veteran: {},
  loadout: 'carbine',
  outfit: 'dune',
  muted: false,
  music: 0.56,
  effects: 0.78,
  radio: 0.86,
  captions: true,
  shake: true,
  lead: true,
  assist: true,
  rumble: true,
  swapTouch: false,
  swapPad: false,
  autoFire: true,
  deadzone: 0.19,
  keys: defaultKeys,
  graphics: 'auto',
}

// Preserve speed stars and the uniforms they unlocked before the par times changed.
const originalPars = { train: 55, rescue: 37, raid: 35, capture: 55, escort: 45, armor: 50 }

export function profileStorage() {
  try {
    return globalThis.localStorage
  } catch {
    return undefined
  }
}

export function readProfile(storage: Pick<Storage, 'getItem'> | undefined = profileStorage()): Profile {
  const profile: Profile = {
    ...initial,
    keys: { ...defaultKeys },
    records: {},
    fastest: {},
    speed: {},
    range: {},
    veteran: {},
  }
  if (globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
    profile.lead = profile.shake = profile.rumble = false
  try {
    const raw = JSON.parse(storage?.getItem(key) ?? '{}')
    profile.keys = readKeys(raw.keys)
    for (const [k, v] of Object.entries(initial)) {
      if (typeof v !== 'object' && typeof raw[k] === typeof v) Object.assign(profile, { [k]: raw[k] })
    }
    for (const k of ['best', 'bestWave'] as const) {
      if (!Number.isSafeInteger(profile[k]) || profile[k] < 0) profile[k] = 0
    }
    for (const k of ['music', 'effects', 'radio'] as const) {
      if (!(profile[k] >= 0 && profile[k] <= 1)) profile[k] = initial[k]
    }
    if (!(profile.deadzone >= 0.05 && profile.deadzone <= 0.4)) profile.deadzone = initial.deadzone
    if (!Object.hasOwn(difficulty, profile.mode)) profile.mode = 'regular'
    if (!Number.isInteger(profile.mission) || !missions[profile.mission]) profile.mission = 0
    for (const create of operations) {
      const {
        id,
        assignment: { kind },
      } = create()
      const score = raw.records?.[id]
      const time = raw.fastest?.[id]
      if (!Number.isSafeInteger(score) || score <= 0) continue
      profile.records[id] = score
      if (Number.isFinite(time) && time > 0) profile.fastest[id] = time
      if (kind !== 'waves' && kind !== 'practice') {
        profile.speed[id] =
          raw.speed === undefined
            ? beatsPar(profile.fastest[id], originalPars[kind])
            : raw.speed?.[id] === true || beatsPar(profile.fastest[id], objectives[kind].par)
      }
      profile.veteran[id] = raw.veteran?.[id] === true
    }
    if (!Object.hasOwn(weapons, profile.loadout)) profile.loadout = 'carbine'
    for (const k of Object.keys(weapons) as Loadout[]) {
      const time = raw.range?.[k]
      if (Number.isFinite(time) && time > 0) profile.range[k] = time
    }
    if (!presets.includes(profile.graphics)) profile.graphics = 'auto'
    if (!Object.hasOwn(uniforms, profile.outfit) || !available(profile.outfit, progress(profile)))
      profile.outfit = 'dune'
  } catch {
    /* Local progress is optional. */
  }
  return profile
}

export function saveProfile(data: Profile) {
  try {
    localStorage.setItem(key, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}

/** Preserve campaign personal bests across replays. Last Stand banks each
 * cleared wave immediately, even if the player never makes it to the pad. */
export function recordRun(profile: Profile, b: Battle) {
  if (b.practice) {
    if (b.state === 'won' && b.practice.time > 0) {
      profile.range[b.loadout] = Math.min(profile.range[b.loadout] ?? Infinity, b.practice.time)
    }
    return
  }
  const { id } = b.level
  const score = b.score
  profile.best = Math.max(profile.best, score)
  if (b.waves) profile.bestWave = Math.max(profile.bestWave, b.waves.completed)
  else if (b.state !== 'won') return
  else {
    profile.fastest[id] = Math.min(profile.fastest[id] ?? Infinity, b.elapsed)
    const kind = b.level.assignment.kind
    if (kind !== 'waves' && kind !== 'practice' && beatsPar(b.elapsed, objectives[kind].par)) profile.speed[id] = true
    if (b.mode === 'veteran') profile.veteran[id] = true
  }
  profile.records[id] = Math.max(profile.records[id] || 0, score)
}
