import type { Battle } from '../game/battle'
import type { Upgrade } from '../game/upgrades'
import { upgrades } from '../game/upgrades'
import type { Icon } from './icons'
import { icon } from './icons'

const symbols: Record<Upgrade, Icon> = {
  rounds: 'crosshair',
  magazine: 'magazine',
  vest: 'defense',
  boots: 'roll',
  medic: 'health',
  frags: 'frag',
  radio: 'jet',
  action: 'time',
  drone: 'drone',
  repair: 'health',
  flight: 'jet',
  bonus: 'trophy',
}

export function refit(b: Battle) {
  const w = b.waves!
  const choices = w.choices.map((k, i) => {
    const def = upgrades[k]
    const rank = b.kit.ranks[k] + 1
    const permanent = def.limit !== Infinity
    return `<button data-action="pick-${i}">
      <kbd>${i + 1}</kbd>
      ${icon(symbols[k])}
      <div><small>${permanent ? 'Rank ' + rank + ' / ' + def.limit : 'One use'}</small>
      <b>${def.name}</b><p>${def.note}</p></div>
    </button>`
  })
  const exit = w.canLeave
    ? `<button class="choice evac" data-action="pick-3">
    ${icon('jet')}Call for extraction${icon('next')}</button>`
    : ''
  return `<section class="panel refit">
      <small>Last Stand &nbsp; // &nbsp; Wave ${String(w.completed).padStart(2, '0')} cleared</small>
      <h2>Choose an upgrade</h2>
      <p>${w.canLeave ? 'Continue with a field upgrade or fight your way to the landing pad.' : 'Each wave restores 15 HP, one grenade and a full magazine.'}</p>
      <div class="offers">${choices.join('')}</div>
      ${exit}
    </section>`
}
