import { keyboard, KeyEditor } from './keyboard'
import { assignKey, defaultKeys } from '../bindings'
import { campaign, photo, scoreText } from './campaign'
import { baseline, portrait, report } from './report'
import { refit } from './refit'
import type { Battle } from '../game/battle'
import { difficulty } from '../game/difficulty'
import type { Difficulty } from '../game/difficulty'
import { missions, SURVIVAL } from '../game/level'
import { weapons } from '../game/equipment'
import type { Loadout } from '../game/equipment'
import { presets } from '../profile'
import type { Graphics, Profile } from '../profile'
import type { Device } from '../input'
import { available, outfits, progress, uniforms } from '../progress'
import type { Outfit } from '../progress'
import { icon } from './icons'
import type { Icon } from './icons'
import { printTitle } from './brand'
import { chart, chartPoint, locate } from './chart'
import { copy, distance } from '../game/math'
import type { Point } from '../game/math'
import { timeText, objectives } from '../progress'

export type Screen =
  | 'home'
  | 'missions'
  | 'armory'
  | 'controls'
  | 'settings'
  | 'paused'
  | 'won'
  | 'lost'
  | 'live'
  | 'review'
  | 'loading'
  | 'error'
  | 'survival'
  | 'supply'
type ControlPage = 'desktop' | 'pad' | 'touch'
type Toggle = 'shake' | 'lead' | 'assist' | 'muted' | 'captions' | 'rumble'
interface Callbacks {
  device: () => Device
  noAudio: () => boolean
  select: (option: number) => void
  deploy: (index?: number | 'range', weapon?: Loadout) => void
  resume: () => void
  review: () => void
  home: () => void
  settings: () => void
}

const button = (action: string, ico: Icon, label: string, primary = false) =>
  '<button class="choice ' +
  (primary ? 'primary' : '') +
  '" data-action="' +
  action +
  '">' +
  icon(ico) +
  '<span>' +
  label +
  '</span>' +
  (primary ? '<i></i>' : '') +
  '</button>'
const square = (action: string, ico: Icon, label: string) =>
  '<button class="square" data-action="' +
  action +
  '" aria-label="' +
  label +
  '" title="' +
  label +
  '">' +
  icon(ico) +
  '</button>'
const controls = {
  desktop: [] as string[][],
  pad: [
    ['Move', 'Left stick', 'Right stick'],
    ['Aim & fire', 'Right stick', 'Left stick'],
    ['Combat roll', 'LB / A'],
    ['Quick frag', 'RB'],
    ['Aim frag', 'LT + right stick', 'LT + left stick'],
    ['Airstrike', 'Y'],
    ['Reload', 'X'],
    ['Pause & map', 'Start'],
    ['Menu', 'D-pad + A'],
  ],
  touch: [
    ['Move', 'Drag left side', 'Drag right side'],
    ['Aim & fire', 'Drag right side', 'Drag left side'],
    ['Combat roll', 'Double chevron'],
    ['Throw frag', 'Tap or drag grenade'],
    ['Airstrike', 'Tap or drag jet'],
    ['Reload', 'Tap ammo / Auto'],
    ['Pause & map', 'Pause button'],
  ],
}

const tips: Record<ControlPage, string> = {
  desktop:
    'Roll through fire and break crates for supplies. Seven kills earn an airstrike. Aim down the lane you want to hit, then call it in.',
  pad: 'Hold LT and tilt the right stick to set throw distance. Release LT to throw, or center the stick first to cancel. Seven kills earn an airstrike.',
  touch:
    'Tap to use your last aim. Drag from the grenade or jet to line up a strike. Release to fire, or drag back to cancel. Seven kills earn an airstrike.',
}

export class Shell {
  private menu: HTMLElement
  private content: HTMLElement
  private editor: KeyEditor
  private controls: ControlPage = matchMedia('(pointer: coarse)').matches ? 'touch' : 'desktop'
  private parent: 'home' | 'paused' = 'home'
  private retry?: number
  private last?: Battle
  private cursor?: Point
  private before: ReturnType<typeof baseline>
  private previousTime?: number
  private selected: Loadout
  private preview?: Outfit
  screen: Screen = 'home'
  private backend = 'Detecting…'

  private temporary = false
  set sessionOnly(value: boolean) {
    if (value === this.temporary) return
    this.temporary = value
    const record = this.menu.querySelector<HTMLElement>('.record span')!
    record.textContent = value ? 'Session only' : 'Best score'
    record.title = value ? 'Browser storage unavailable. Progress will be lost on reload.' : ''
    const message = this.content.querySelector<HTMLElement>('.storage-note')
    if (message) message.hidden = !value
  }

  set renderer(label: string) {
    this.backend = label
    const field = this.content.querySelector('.backend b')
    if (field) field.textContent = label
  }

  constructor(
    private profile: Profile,
    private callbacks: Callbacks,
  ) {
    this.before = baseline(profile)
    this.selected = profile.loadout
    this.menu = document.querySelector('#menu')!
    this.menu.innerHTML = `
      <div class="poster"></div>
      <div class="embers" aria-hidden="true"></div>
      <div class="utility"></div>
      <section class="home">
        <div class="mast">
          <div class="operation"><i></i><span>Operation</span><i></i></div>
          <h1><span>Dustline</span><canvas id="logo" aria-hidden="true"></canvas></h1>
        </div>
        <nav class="choices" aria-label="Main">
          ${button('deploy', 'play', 'Deploy', true)}
          ${button('missions', 'map', 'Missions')}
          ${button('survival', 'defense', 'Survival')}
          ${button('armory', 'armory', 'Armory')}
          ${button('controls', 'controls', 'Controls')}
          ${button('settings', 'settings', 'Settings')}
        </nav>
      </section>
      <div class="record">${icon('trophy')}<span>Best score</span><b></b></div>
      <div class="panel-slot"></div>`
    void printTitle(document.querySelector('#logo')!)
    this.menu.querySelector('.home .primary')!.append(document.createElement('small'))
    this.content = this.menu.querySelector('.panel-slot')!
    this.editor = new KeyEditor(this.content, (action, code) => {
      this.profile.keys = assignKey(this.profile.keys, action, code)
      this.callbacks.settings()
      const panel = this.content.querySelector('.panel')!
      const scroll = panel.scrollTop
      this.controlPanel()
      this.content.querySelector('.panel')!.scrollTop = scroll
    })
    const sparks = this.menu.querySelector('.embers')!
    for (let i = 0; i < 34; i++) {
      const ember = document.createElement('i')
      ember.style.cssText =
        'left:' +
        Math.random() * 100 +
        '%;top:' +
        (36 + Math.random() * 71) +
        '%;animation-delay:-' +
        Math.random() * 8 +
        's;animation-duration:' +
        (4 + Math.random() * 5) +
        's'
      sparks.append(ember)
    }
    this.menu.addEventListener('pointerdown', () => this.menu.classList.remove('navigating'))
    this.menu.addEventListener('click', (e) => {
      if (!(e.target instanceof Element)) return
      const target = e.target.closest<HTMLElement>('[data-action]')
      if (!target) return
      const name = target.dataset.action!
      const screen = this.screen
      this.action(name)
      // Tab, mode and toggle changes replace their own panel. Transfer
      // keyboard/controller focus to the new control in the same position.
      if (e.detail === 0 && this.screen === screen && !target.isConnected) {
        this.menu.querySelector<HTMLElement>('[data-action="' + name + '"]')?.focus()
      }
    })
    this.menu.addEventListener('input', (e) => {
      const input = e.target
      if (
        input instanceof HTMLInputElement &&
        (input.name === 'music' || input.name === 'effects' || input.name === 'radio' || input.name === 'deadzone')
      ) {
        this.profile[input.name] = Number(input.value) / 100
        input.nextElementSibling!.textContent = input.value + '%'
        this.callbacks.settings()
      }
    })
    document.addEventListener('fullscreenchange', () => this.utility())
    this.show('home')
  }

  private utility() {
    const muted = this.profile.muted
    const expanded = !!document.fullscreenElement
    this.menu.querySelector('.utility')!.innerHTML =
      square('mute', muted ? 'muted' : 'speaker', muted ? 'Enable sound' : 'Mute sound') +
      (document.fullscreenEnabled
        ? square('fullscreen', expanded ? 'shrink' : 'expand', expanded ? 'Exit fullscreen' : 'Fullscreen')
        : '') +
      (this.screen === 'home'
        ? `<a class="square exit-game" href="/" target="_top" title="Return to site home">${icon('back')}Exit game</a>`
        : '')
  }

  private panel(title: string, body: string, tag = 'Field kit', action = '') {
    this.content.innerHTML = `<section class="panel">
      <header><div><small>${tag}</small><h2>${title}</h2></div>${action}${square('back', 'close', 'Back')}</header>
      ${body}</section>`
  }

  private difficultyTabs() {
    const tabs = (Object.keys(difficulty) as Difficulty[])
      .map(
        (mode) =>
          '<button data-action="mode-' +
          mode +
          '" aria-pressed="' +
          (mode === this.profile.mode) +
          '">' +
          mode +
          '</button>',
      )
      .join('')
    return `<div class="difficulty"><div class="tabs" aria-label="Difficulty">${tabs}</div>
    <p>${difficulty[this.profile.mode].note}</p></div>`
  }

  private missionPanel() {
    const { tag, cards } = campaign(this.profile)
    this.panel('Missions', this.difficultyTabs() + cards, tag)
  }

  private survivalPanel() {
    this.panel(
      'Last Stand',
      `
      ${this.difficultyTabs()}
      <div class="recon">${photo('deck')}</div>
      <div class="stand">
        ${icon('defense')}
        <div><b>Flight deck</b>
        <p>Fight endless waves and take an upgrade after each one. Destroy a tank every fifth wave to earn the option to extract.</p></div>
      </div>
      <dl class="summary">
        <div><dt>Waves cleared</dt><dd>${this.profile.bestWave}</dd></div>
        <div><dt>Best score</dt><dd>${scoreText(this.profile.records.deck || 0)}</dd></div>
      </dl>
      ${button('launch-' + SURVIVAL, 'play', 'Deploy', true)}`,
      'Survival',
    )
  }

  sticks(left: number, right: number) {
    if (this.controls !== 'pad') return
    const label = this.content.querySelector<HTMLElement>('[data-tilt]')
    if (!label) return
    const text = left < 0 ? 'Press a controller button to connect' : 'Left ' + left + '%   /   Right ' + right + '%'
    if (label.textContent !== text) label.textContent = text
  }

  private controlPanel() {
    const { swapPad, swapTouch, autoFire, deadzone } = this.profile
    const swapped = this.controls === 'pad' ? swapPad : this.controls === 'touch' && swapTouch
    const manual = this.controls === 'pad' && !autoFire
    const bindings = controls[this.controls]
      .map(([label, value, alternate]) =>
        manual && label === 'Aim & fire'
          ? ['Aim & fire', 'Right stick + RT', 'Left stick + RT']
          : [label, value, alternate],
      )
      .map(
        ([label, value, alternate]) =>
          '<div><dt>' + label + '</dt><dd>' + (swapped && alternate ? alternate : value) + '</dd></div>',
      )
      .join('')
    const tip = swapped ? tips[this.controls].replace('right stick', 'left stick') : tips[this.controls]
    const swap =
      this.controls === 'desktop'
        ? ''
        : `<button class="option" data-action="swap-${this.controls}" aria-pressed="${swapped}">
      Swap sticks<span>${swapped ? 'On' : 'Off'}<i></i></span></button>`
    const percent = Math.round(deadzone * 100)
    const tuning =
      this.controls !== 'pad'
        ? swap
        : `<div class="controller-pair">${swap}
    <button class="option" data-action="auto-fire" aria-pressed="${autoFire}">Fire on aim<span>${autoFire ? 'On' : 'Off'}<i></i></span></button></div>
    <label class="option">Dead zone<input type="range" min="5" max="40" name="deadzone" value="${percent}"><b>${percent}%</b></label>
    <div class="meter"><span>Stick input</span><output data-tilt></output></div>`
    const tabs = (Object.keys(controls) as ControlPage[])
      .map(
        (k, i) =>
          '<button data-action="tab-' +
          k +
          '" aria-pressed="' +
          (this.controls === k) +
          '">' +
          ['Keyboard', 'Controller', 'Touch'][i] +
          '</button>',
      )
      .join('')
    this.panel(
      'Controls',
      `<div class="tabs">${tabs}</div>${tuning}${this.controls === 'desktop' ? keyboard(this.profile.keys) : '<dl class="binds">' + bindings + '</dl>'}
      <p>${tip}</p>`,
      'Field manual',
    )
  }

  private settingsPanel() {
    const graphics = presets
      .map(
        (name) =>
          '<button data-action="graphics-' +
          name +
          '" aria-pressed="' +
          (this.profile.graphics === name) +
          '">' +
          name +
          '</button>',
      )
      .join('')
    const toggle = (key: Toggle, label: string) => {
      const enabled = key === 'muted' ? !this.profile.muted : this.profile[key]
      return `<button class="option" data-action="switch-${key}" aria-pressed="${enabled}">
        ${label}<span>${enabled ? 'On' : 'Off'}<i></i></span></button>`
    }
    const slider = (key: 'effects' | 'music' | 'radio', label: string) => {
      const value = Math.round(this.profile[key] * 100)
      return `<label class="option">${label}<input name="${key}" type="range" min="0" max="100" value="${value}"/><b>${value}%</b></label>`
    }
    this.panel(
      'Settings',
      `${this.parent === 'home' ? this.difficultyTabs() : ''}<div class="options">
      ${toggle('muted', 'Sound')}${slider('music', 'Music')}${slider('effects', 'Effects')}
      ${slider('radio', 'Radio')}${toggle('captions', 'Radio captions')}
      ${toggle('shake', 'Camera shake')}${toggle('lead', 'Camera follows aim')}${toggle('assist', 'Stick aim assist')}
      ${toggle('rumble', 'Controller vibration')}
      </div>
      <div class="quality"><b>Graphics</b><span>Applies on next deployment</span></div>
      <div class="tabs" aria-label="Graphics quality">${graphics}</div>
      <div class="backend">Renderer <b>${this.backend}</b></div>
      <p class="storage-note" ${this.temporary ? '' : 'hidden'}>Browser storage is unavailable. Reloading will clear this session’s progress.</p>
      ${this.callbacks.noAudio() ? '<p>Audio is unavailable in this browser. Radio captions still work.</p>' : ''}`,
      'System',
    )
  }

  get selection() {
    return this.selected
  }
  get uniform() {
    return this.preview
  }

  private uniformPanel(outfit: Outfit) {
    const stats = progress(this.profile)
    const options = outfits
      .map((key) => {
        const u = uniforms[key]
        const unlocked = available(key, stats)
        const equipped = key === this.profile.outfit
        const status = equipped ? 'Equipped' : unlocked ? 'Unlocked' : u.goal
        return `<button data-action="wear-${key}" aria-pressed="${key === outfit}">
        ${portrait(key)}<span>${u.name}<em>${status}</em></span>
        ${equipped ? icon('check') : unlocked ? '' : icon('lock')}</button>`
      })
      .join('')
    const u = uniforms[outfit]
    const count = stats[u.metric]
    const changed = this.profile.loadout !== this.selected
    const equip = available(outfit, stats)
      ? button(
          'issue',
          'check',
          changed ? 'Equip loadout' : this.profile.outfit === outfit ? 'Equipped' : 'Equip uniform',
          true,
        )
      : `<div class="locked">${icon('lock')}<span>${u.goal}</span><b>${count} / ${u.needed}</b></div>`
    this.panel(
      'Armory',
      `<div class="locker">
      <div class="weapon-model" role="img" aria-label="Operator wearing ${u.name} with ${weapons[this.selected].name}">
        <span>${icon('reset')}Drag to rotate</span>
      </div>
      <div class="uniforms">${options}</div>
      ${equip}
      </div>`,
      'Uniforms',
      `<button class="inspect" data-action="weapons">${icon('armory')}Weapons</button>`,
    )
  }

  private armoryPanel() {
    if (this.preview) return this.uniformPanel(this.preview)
    const tabs = (Object.keys(weapons) as Loadout[])
      .map(
        (k) =>
          '<button data-action="gun-' +
          k +
          '" aria-pressed="' +
          (this.selected === k) +
          '">' +
          weapons[k].name +
          '</button>',
      )
      .join('')
    const w = weapons[this.selected]
    const value = (label: string, stat: string | number) => '<div><dt>' + label + '</dt><dd>' + stat + '</dd></div>'
    this.panel(
      'Armory',
      `<div class="tabs">${tabs}</div>
      <div class="weapon-model" role="img" aria-label="3D model of ${w.name}">
        <span>${icon('reset')}Drag to rotate</span>
      </div>
      <div class="weapon-label"><div><b>${w.name}</b><span>${w.type}</span></div>
        <p>${w.trait}</p></div>
      <dl class="stats">
        ${value('Damage', w.pellets > 1 ? w.damage + ' × ' + w.pellets : w.damage)}
        ${value('Rate of fire', Math.round(60 / w.interval) + ' RPM')}
        ${value('Magazine', w.clip + ' RDS')}
        ${value('Reload', w.reload + ' S')}
      </dl><nav class="choices range-actions">
        ${button('practice', 'crosshair', 'Firing range')}
        ${button('equip', 'check', this.profile.loadout === this.selected ? 'Equipped' : 'Equip weapon', true)}
      </nav>`,
      'Primary weapon',
      `<button class="inspect" data-action="uniforms">${icon('jacket')}Uniforms</button>`,
    )
  }

  private rangePanel(b: Battle) {
    const r = b.practice!
    const done = b.state === 'won'
    const time = r.time.toFixed(2) + ' s'
    const best = this.profile.range[b.loadout]
    const accuracy = Math.round((100 * b.hits) / Math.max(1, b.shots)) + '%'
    const record = done && r.time < (this.previousTime ?? Infinity)
    const summary = `<dl class="summary">
      <div><dt>Time ${record ? '<span class="pb">New best</span>' : ''}</dt><dd>${time}</dd></div>
      <div><dt>Best time</dt><dd>${best ? best.toFixed(2) + ' s' : '—'}</dd></div>
      <div><dt>Targets</dt><dd>${r.status}</dd></div>
      <div><dt>Accuracy</dt><dd>${accuracy}</dd></div>
    </dl>`
    this.content.innerHTML = `<section class="panel drill">
      <small>Firing range &nbsp; / &nbsp; ${b.weapon.name}</small>
      <h2>${done ? 'Range clear' : 'Paused'}</h2>
      ${done ? '' : '<p>' + b.level.briefing + '</p>'}
      ${summary}
      <nav class="choices">
        ${done ? button('practice', 'reset', 'Run again', true) : button('resume', 'play', 'Resume', true)}
        ${
          done
            ? b.loadout !== this.profile.loadout
              ? button('equip', 'check', 'Equip ' + b.weapon.name)
              : ''
            : button('controls', 'controls', 'Controls') + button('settings', 'settings', 'Settings')
        }
        ${button('return', 'armory', 'Back to Armory')}
        ${done ? button('home', 'home', 'Main menu') : ''}
      </nav>
    </section>`
  }

  private result(battle: Battle) {
    if (battle.practice) return this.rangePanel(battle)
    const won = battle.state === 'won'
    const next = won && !battle.waves && this.profile.mission + 1 < missions.length
    this.last = battle
    const { stats, rewards } = report(battle, this.profile, this.before)
    this.content.innerHTML = `<section class="panel result">
      <div>${stats}</div><div class="debrief-actions">${rewards}
      <nav class="choices">${next ? button('launch-' + (this.profile.mission + 1), 'play', 'Next mission', true) : ''}
        ${button('deploy', 'reset', won ? 'Play again' : 'Retry', !next)}
        ${!won && this.profile.mode !== 'recruit' ? button('ease', 'medal', 'Retry on Recruit') : ''}${button('home', 'home', 'Main menu')}</nav>
      </div></section>`
  }

  private pausePanel(b: Battle) {
    if (b.practice) return this.rangePanel(b)
    const { kind } = b.level.assignment
    const text = b.exfil
      ? 'Reach the landing pad and hold the ring for ' + b.extractionTime + ' seconds while the helicopter boards.'
      : b.level.briefing
    const task = b.exfil ? 'Extract' : b.orders.task
    const status = b.exfil ? Math.floor((100 * b.extraction) / b.extractionTime) + '%' : b.orders.status
    const target =
      kind === 'waves'
        ? b.waves!.name
        : kind === 'practice'
          ? b.weapon.name
          : 'Under ' + timeText(objectives[kind].par)
    this.content.innerHTML = `<section class="panel pause">
      <div class="pause-menu">
        <small>${b.level.name} &nbsp; / &nbsp; ${b.mode}</small>
        <div class="pause-title"><h2>Paused</h2><button class="plot" data-action="plot"></button></div>
        <div class="clock">${icon('time')}${timeText(b.elapsed)}
          <span>${kind === 'waves' ? icon('defense') : icon('star')}${target}</span>
        </div>
        <div class="orders">
          <div>${icon('target')}${task}<b>${status}</b></div>
          <p>${text}</p>
        </div>
        <nav class="choices">
          ${button('resume', 'play', 'Resume', true)}
          ${button('controls', 'controls', 'Controls')}${button('settings', 'settings', 'Settings')}
          ${button('home', 'home', 'Main menu')}
        </nav>
      </div>
      <div class="chart">
        <canvas aria-label="Tactical map of ${b.level.name}. Select a location to mark a route."></canvas>
        <div class="legend">
          <span><i></i>You</span><span><i></i>Enemy</span>
          <span>${icon('health')}Aid</span><span>${icon('frag')}Frag</span>
          ${b.waves && !b.exfil ? '' : '<span><b>H</b>Evac</span>'}
        </div>
      </div>
    </section>`
    const canvas = this.content.querySelector('canvas')!
    canvas.addEventListener('click', (e) => {
      b.plot(locate(canvas, b.level, e))
      this.cursor = undefined
      this.drawMap()
    })
    this.drawMap()
  }

  private drawMap() {
    const b = this.last!
    chart(this.content.querySelector('canvas')!, b, this.cursor)
    const button = this.content.querySelector<HTMLButtonElement>('.plot')!
    const meters = b.trail.reduce((total, p, i) => total + distance(p, b.trail[i - 1] ?? b.player), 0)
    const label = meters ? 'Clear ' + Math.ceil(meters) + ' m' : this.cursor ? 'Set mark' : 'Plot route'
    button.innerHTML = icon(meters ? 'close' : this.cursor ? 'crosshair' : 'map') + label
    button.title = meters ? 'Remove route' : 'Select any point on the map or use the arrow keys'
    button.classList.toggle('editing', !!this.cursor)
    button.classList.toggle('marked', !!meters)
  }

  show(screen: Screen, battle?: Battle) {
    this.editor.cancel()
    this.cursor = undefined
    this.screen = screen
    this.menu.hidden = screen === 'live' || screen === 'review'
    if (this.menu.hidden) {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      return
    }
    this.menu.dataset.view = screen
    if (screen === 'home' || screen === 'loading') this.last = undefined
    if (screen === 'loading') this.before = baseline(this.profile)
    if (screen === 'home') {
      this.retry = undefined
      const { mission, mode, loadout, best } = this.profile
      const name = missions[mission]().name
      const deploy = this.menu.querySelector<HTMLButtonElement>('.home .primary')!
      deploy.title = name + ' • ' + mode + ' • ' + weapons[loadout].name
      deploy.querySelector('small')!.textContent = mission || best ? name : ''
    }
    if (battle) this.retry = battle.waves ? SURVIVAL : this.profile.mission
    if (screen === 'paused' || screen === 'home') this.parent = screen
    this.menu.classList.toggle(
      'in-game',
      this.parent === 'paused' || screen === 'lost' || screen === 'won' || screen === 'supply',
    )
    this.content.innerHTML = ''
    this.utility()
    this.menu.querySelector('.record b')!.textContent = scoreText(this.profile.best)
    if (screen === 'controls') this.controlPanel()
    if (screen === 'missions') this.missionPanel()
    if (screen === 'survival') this.survivalPanel()
    if (screen === 'supply' && battle) this.content.innerHTML = refit(battle)
    if (screen === 'settings') this.settingsPanel()
    if (screen === 'armory') this.armoryPanel()
    if (screen === 'paused') {
      if (battle) this.last = battle
      this.pausePanel(this.last!)
    }
    if ((screen === 'won' || screen === 'lost') && battle) this.result(battle)
    if (screen === 'loading') this.content.innerHTML = '<div class="loading">Deploying<i></i></div>'
    if (screen === 'error')
      this.panel(
        'Renderer offline',
        '<p>Enable hardware acceleration and reload in a browser with WebGPU or WebGL 2 support.</p>',
        'Graphics',
      )
  }

  private action(name: string) {
    if (name.startsWith('key-')) return this.editor.listen(name)
    this.editor.cancel()
    if (name === 'defaults') {
      this.profile.keys = { ...defaultKeys }
      this.callbacks.settings()
      this.controlPanel()
      return
    }
    if (name === 'plot' && this.last) {
      if (this.cursor || this.last.trail.length) {
        this.last.plot(this.cursor)
        this.cursor = undefined
      } else {
        const b = this.last
        this.cursor = copy(b.orders.markers[0] ?? (b.exfil ? b.level.extract : { x: 0, z: 0 }))
      }
      this.drawMap()
    } else if (name.startsWith('issue-') && this.last) {
      const key = name.slice(6) as Outfit
      if (!available(key, progress(this.profile))) return
      this.profile.outfit = key
      this.callbacks.settings()
      this.result(this.last)
    } else if (name === 'review') this.callbacks.review()
    else if (name === 'practice') {
      this.previousTime = this.profile.range[this.selected]
      this.callbacks.deploy('range', this.selected)
    } else if (name === 'return') {
      this.callbacks.home()
      this.show('armory')
    } else if (name.startsWith('pick-')) this.callbacks.select(Number(name.slice(5)))
    else if (name === 'deploy') this.callbacks.deploy(this.retry)
    else if (name === 'ease') {
      this.profile.mode = 'recruit'
      this.callbacks.deploy(this.retry)
    } else if (name.startsWith('graphics-')) {
      this.profile.graphics = name.slice(9) as Graphics
      this.callbacks.settings()
      this.settingsPanel()
    } else if (name.startsWith('mode-')) {
      this.profile.mode = name.slice(5) as Difficulty
      this.callbacks.settings()
      if (this.screen === 'missions') this.missionPanel()
      else if (this.screen === 'survival') this.survivalPanel()
      else this.settingsPanel()
    } else if (name.startsWith('launch-')) this.callbacks.deploy(Number(name.slice(7)))
    else if (name === 'home') this.callbacks.home()
    else if (name === 'resume') this.callbacks.resume()
    else if (name === 'back') this.show(this.parent)
    else if (name === 'mute') {
      this.profile.muted = !this.profile.muted
      this.callbacks.settings()
      this.utility()
      if (this.screen === 'settings') this.settingsPanel()
    } else if (name === 'fullscreen') {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
      else void document.documentElement.requestFullscreen().catch(() => {})
    } else if (name === 'uniforms' || name === 'weapons' || name.startsWith('wear-')) {
      this.preview =
        name === 'weapons' ? undefined : name === 'uniforms' ? this.profile.outfit : (name.slice(5) as Outfit)
      this.armoryPanel()
    } else if (name === 'equip' || name === 'issue') {
      if (name === 'issue' && this.preview && available(this.preview, progress(this.profile)))
        this.profile.outfit = this.preview
      this.profile.loadout = this.selected
      this.callbacks.settings()
      this.callbacks.home()
    } else if (name.startsWith('gun-')) {
      this.selected = name.slice(4) as Loadout
      this.armoryPanel()
    } else if (name === 'swap-pad' || name === 'swap-touch' || name === 'auto-fire') {
      const key = name === 'auto-fire' ? 'autoFire' : name === 'swap-touch' ? 'swapTouch' : 'swapPad'
      this.profile[key] = !this.profile[key]
      this.callbacks.settings()
      this.controlPanel()
    } else if (name.startsWith('tab-')) {
      this.controls = name.slice(4) as ControlPage
      this.controlPanel()
    } else if (name.startsWith('switch-')) {
      const key = name.slice(7) as Toggle
      this.profile[key] = !this.profile[key]
      this.callbacks.settings()
      this.show('settings')
    } else {
      if (name === 'armory') {
        this.selected = this.profile.loadout
        this.preview = undefined
      }
      if (name === 'controls') {
        const device = this.callbacks.device()
        this.controls = device === 'pad' || device === 'touch' ? device : 'desktop'
      }
      this.show(name as Screen)
    }
  }

  back() {
    if (this.cursor) {
      this.cursor = undefined
      this.drawMap()
    } else if (this.screen === 'paused') this.callbacks.resume()
    else if (['controls', 'settings', 'armory', 'missions', 'survival', 'error'].includes(this.screen))
      this.show(this.parent)
    else if (this.screen === 'won' || this.screen === 'lost') this.callbacks.home()
  }

  navigate(offset: number, adjust: number) {
    this.menu.classList.add('navigating')
    if (this.cursor && this.last) {
      if (!offset && !adjust) this.action('plot')
      else {
        this.cursor = chartPoint(this.last.level, this.cursor.x + adjust * 2, this.cursor.z + offset * 2)
        this.drawMap()
      }
      return
    }
    const items = [
      ...this.menu.querySelectorAll<HTMLElement>(
        '.choices button, .panel button, .panel input, .utility button, .utility a',
      ),
    ]
      .filter((el) => el.offsetWidth > 0 && !el.matches(':disabled'))
      .sort(
        (a, b) =>
          Number(!!a.closest('.utility,header,.unlock,.plot,.watch')) -
          Number(!!b.closest('.utility,header,.unlock,.plot,.watch')),
      )
    if (!items.length) return
    const current = items.indexOf(document.activeElement as HTMLElement)
    const el = items[current]
    if (adjust && el instanceof HTMLInputElement) {
      el.value = String(Number(el.value) + adjust * 5)
      el.dispatchEvent(new Event('input', { bubbles: true }))
    } else if (this.screen === 'missions' && offset && el && !el.closest('.utility,header')) {
      // Follow the actual rows. The phone layout uses a single column.
      const here = el.getBoundingClientRect()
      const candidates = items
        .filter((item) => !item.closest('.utility,header'))
        .map((item) => {
          const there = item.getBoundingClientRect()
          const dx = Math.abs(here.left + here.width / 2 - there.left - there.width / 2)
          const dy = (there.top - here.top) * offset
          return { item, dx, dy }
        })
        .filter((v) => v.dy > 1)
        .sort((a, b) => a.dy - b.dy || a.dx - b.dx)
      const next = candidates[0]?.item ?? this.menu.querySelector<HTMLElement>('.panel header button')
      next?.focus()
    } else {
      const i = current < 0 ? 0 : (current + offset + adjust + items.length) % items.length
      items[i].focus()
      if (!offset && !adjust) items[i].click()
    }
  }
}
