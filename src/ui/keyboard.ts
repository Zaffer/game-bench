import type { Bindings, KeyAction } from '../bindings'
import { canBind, fireKeys, keyName, moveKeys } from '../bindings'
import { icon } from './icons'

const labels: Record<KeyAction, string> = {
  north: 'Move up',
  west: 'Move left',
  south: 'Move down',
  east: 'Move right',
  fireUp: 'Fire up',
  fireLeft: 'Fire left',
  fireDown: 'Fire down',
  fireRight: 'Fire right',
  grenade: 'Throw frag',
  roll: 'Combat roll',
  strike: 'Airstrike',
  reload: 'Reload',
  map: 'Pause and map',
}

const guide = 'Select a key to change it. Occupied keys swap.'

export function keyboard(keys: Bindings) {
  const cap = (k: KeyAction) => {
    const label = labels[k]
    return `<button class="keycap" data-action="key-${k}" aria-label="${label}, ${keyName(keys[k])}" title="${label}">${keyName(keys[k])}</button>`
  }
  const row = (name: string, actions: KeyAction[], prefix = '') =>
    `<div><dt>${name}</dt><dd>${prefix}${actions.map(cap).join('')}</dd></div>`
  return `<div class="key-tools"><span role="status">${guide}</span>
      <button data-action="defaults">${icon('reset')}Reset</button></div>
    <dl class="binds keyboard">
      ${row('Move', moveKeys)}
      ${row('Fire', fireKeys)}
      ${row('Mouse aim & fire', [], 'Mouse + LMB')}
      ${row('Combat roll', ['roll'])}
      ${row('Throw frag', ['grenade'], 'RMB / ')}
      ${row('Airstrike', ['strike'])}
      ${row('Reload', ['reload'])}
      ${row('Pause & map', ['map'], 'Esc / ')}
    </dl>`
}

export class KeyEditor {
  private pending?: HTMLButtonElement
  constructor(
    private container: HTMLElement,
    private save: (action: KeyAction, code: string) => void,
  ) {
    window.addEventListener(
      'keydown',
      (e) => {
        const key = this.pending
        if (!key?.isConnected || e.ctrlKey || e.metaKey || e.altKey) return
        e.preventDefault()
        e.stopImmediatePropagation()
        if (e.repeat) return
        if (e.code === 'Escape') return this.cancel()
        if (!canBind(e.code)) {
          this.guide.textContent = 'Use a letter, number, arrow, symbol, Shift or Space.'
          return
        }
        const name = key.dataset.action!
        this.pending = undefined
        this.save(name.slice(4) as KeyAction, e.code)
        this.container.querySelector<HTMLElement>('[data-action="' + name + '"]')?.focus({ preventScroll: true })
      },
      true,
    )
    window.addEventListener('blur', () => this.cancel())
  }
  private get guide() {
    return this.container.querySelector<HTMLElement>('.key-tools span')!
  }
  cancel() {
    if (!this.pending) return
    if (this.pending.isConnected) {
      this.pending.classList.remove('listening')
      this.pending.textContent = this.pending.dataset.label!
      this.guide.textContent = guide
    }
    this.pending = undefined
  }
  listen(name: string) {
    const button = this.container.querySelector<HTMLButtonElement>('[data-action="' + name + '"]')!
    const same = button === this.pending
    this.cancel()
    if (same) return
    this.pending = button
    button.classList.add('listening')
    button.dataset.label = button.textContent!
    button.textContent = '…'
    this.guide.textContent = button.title + ' • Press a key or Esc to cancel.'
  }
}
