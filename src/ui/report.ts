import { assetURL } from '../asset'
import type { Battle } from '../game/battle'
import { missions } from '../game/level'
import { uniforms, progress, earnedSince } from '../progress'
import type { Outfit } from '../progress'
import type { Profile } from '../profile'
import { advice, photo, resultStars, scoreText, timeText } from './campaign'
import { icon } from './icons'

export function portrait(key: Outfit) {
  return (
    '<img class="portrait" alt="" width="256" height="256" style="--swatch:' +
    uniforms[key].hue +
    '" src="' +
    assetURL('art/portraits/' + key + '.webp') +
    '">'
  )
}

export function baseline(p: Profile) {
  return { stats: progress(p), records: { ...p.records }, times: { ...p.fastest } }
}

export function report(b: Battle, p: Profile, before: ReturnType<typeof baseline>) {
  const now = progress(p)
  const earned = earnedSince(before.stats, now)
  const won = b.state === 'won'
  const id = b.level.id
  const finish = won && !b.waves && now.clears === missions.length && before.stats.clears < now.clears
  const perfect = won && !b.waves && now.stars === missions.length * 3 && before.stats.stars < now.stars
  const title = perfect
    ? 'All stars earned'
    : finish
      ? 'Campaign complete'
      : won
        ? 'Extracted'
        : b.waves
          ? 'Overrun'
          : 'Mission failed'
  const score = (won || b.waves) && b.score > (before.records[id] || 0)
  const faster = won && !b.waves && b.elapsed < (before.times[id] ?? Infinity)
  const fields = [
    ['Score', scoreText(b.score), score],
    ['Kills', b.kills, false],
    ['Accuracy', Math.round((b.hits / Math.max(1, b.shots)) * 100) + '%', false],
    ['Time', timeText(b.elapsed), faster],
  ] as const
  const records = fields
    .map(
      ([k, v, improved]) =>
        '<div><dt>' + k + (improved ? '<span class="pb">New best</span>' : '') + '</dt><dd>' + v + '</dd></div>',
    )
    .join('')
  const rewards = earned
    .map((key) => {
      const active = p.outfit === key
      return (
        '<button class="unlock" data-action="issue-' +
        key +
        '" aria-pressed="' +
        active +
        '">' +
        portrait(key) +
        '<span><em>Uniform unlocked</em>' +
        uniforms[key].name +
        '</span><b>' +
        (active ? icon('check') + 'Equipped' : 'Equip') +
        '</b></button>'
      )
    })
    .join('')
  const service = b.waves ? 'Waves cleared ' + b.waves.completed : now.clears + ' / ' + missions.length + ' missions'
  const info = b.mode + ' • ' + b.weapon.name + ' • ' + service
  const banner = won
    ? '<div class="victory">' + photo(id) + '<small>' + b.level.name + '</small><h2>' + title + '</h2></div>'
    : '<small>After action report &nbsp; // &nbsp; ' + b.level.name + '</small><h2>' + title + '</h2>'
  const stars = won && !b.waves ? resultStars(b) : ''
  const tip = won ? '' : '<p class="advice">' + advice(b) + '</p>'
  return {
    stats:
      banner +
      '<p class="result-mode"><span>' +
      info +
      '</span><button class="watch" data-action="review" title="Watch the final seconds">' +
      icon('play') +
      ' Replay</button></p><dl class="summary">' +
      records +
      '</dl>' +
      stars +
      tip,
    rewards,
  }
}
