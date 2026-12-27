import { missions } from './game/level'
import type { Level } from './game/level'
import type { Profile } from './profile'

export const objectives = {
  train: { type: 'Interdiction', par: 34 },
  rescue: { type: 'Rescue', par: 37 },
  raid: { type: 'Sabotage', par: 25 },
  capture: { type: 'Capture', par: 38 },
  escort: { type: 'Escort', par: 30 },
  armor: { type: 'Siege', par: 26 },
}

export function timeText(t: number) {
  t += 1e-7 // Ignore accumulated fixed-step roundoff at whole seconds.
  return [Math.floor(t / 60), Math.floor(t % 60)].map((v) => String(v).padStart(2, '0')).join(':')
}

export function beatsPar(time: number, par: number) {
  return time > 0 && time + 1e-7 < par
}

export function awards(level: Level, complete: boolean, time: number, veteran: boolean, credited = false) {
  const kind = level.assignment.kind
  if (kind === 'waves' || kind === 'practice') return []
  const { par } = objectives[kind]
  const fast = beatsPar(time, par)
  return [
    { label: 'Extract', earned: complete },
    { label: credited && !fast ? 'Speed' : 'Under ' + timeText(par), earned: complete && (credited || fast) },
    { label: 'Veteran', earned: complete && veteran },
  ]
}

const total = missions.length
const levels = missions.map((create) => create())

/** Each uniform corresponds to one permanently recorded milestone.
 * Derive rewards from records so existing players get full credit. */
export const uniforms = {
  dune: { name: 'Dune', hue: '#edbd72', goal: 'Standard issue', metric: 'clears', needed: 0 },
  canopy: { name: 'Canopy', hue: '#91c267', goal: 'Extract on any mission', metric: 'clears', needed: 1 },
  frost: { name: 'Frost', hue: '#e3f3ff', goal: 'Earn 6 campaign stars', metric: 'stars', needed: 6 },
  flight: { name: 'Aviator', hue: '#6abadb', goal: 'Clear wave 5 in Survival', metric: 'waves', needed: 5 },
  night: { name: 'Nightfall', hue: '#9b98d6', goal: 'Extract on every mission', metric: 'clears', needed: total },
  honor: {
    name: 'Honor Guard',
    hue: '#ffcc31',
    goal: 'Earn all ' + total * 3 + ' stars',
    metric: 'stars',
    needed: total * 3,
  },
} as const

export type Outfit = keyof typeof uniforms
export const outfits = Object.keys(uniforms) as Outfit[]

export function progress(p: Profile) {
  let clears = 0,
    stars = 0
  for (const level of levels) {
    const id = level.id
    if (!p.records[id]) continue
    clears++
    stars += awards(level, true, p.fastest[id], p.veteran[id], p.speed[id]).filter((a) => a.earned).length
  }
  return { clears, stars, waves: p.bestWave }
}

export type Progress = ReturnType<typeof progress>
export function available(key: Outfit, stats: Progress) {
  const { metric, needed } = uniforms[key]
  return stats[metric] >= needed
}

export function earnedSince(before: Progress, now: Progress) {
  return outfits.filter((k) => !available(k, before) && available(k, now))
}
