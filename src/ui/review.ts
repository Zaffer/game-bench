import type { Playback } from '../game/replay'
import type { Mixer } from '../audio'
import type { Overlay } from './overlay'
import type { Stage } from '../view/stage'
import { STEP } from '../game/battle'
import { timeText } from '../progress'
import { icon } from './icons'

const labels = {
  rifle: 'Rifleman',
  sniper: 'Sniper',
  heavy: 'Heavy gunner',
  rusher: 'Rusher',
  tank: 'Tank',
  railgun: 'Train gun',
  mortar: 'Mortar',
  artillery: 'Artillery',
  barrel: 'Fuel drum',
}

// The report keeps the real battle. Only this player can step the copy.
export class Review {
  private panel = document.createElement('section')
  private rate = 1
  private stopped = false
  private accumulator = 0
  private bar: HTMLInputElement
  private play: HTMLButtonElement
  private speed: HTMLButtonElement
  private timer: HTMLElement
  private hp: HTMLElement
  private clock: HTMLElement
  private source: HTMLElement

  constructor(
    private clip: Playback,
    private stage: Stage,
    private overlay: Overlay,
    private audio: Mixer,
    exit: () => void,
  ) {
    this.panel.className = 'review'
    const marks = clip.marks
      .map(
        (m) => '<i class="' + (m.hurt ? 'loss' : 'kill') + '" style="left:' + (m.at / clip.frames) * 100 + '%"></i>',
      )
      .join('')
    this.panel.innerHTML = `
      <div class="review-head">
        <div><strong>${icon('play')}Replay</strong><b>${clip.battle.level.name}</b><time></time></div>
        <button aria-label="Back to report" title="Back to report (Esc)" data-review="exit">${icon('close')}</button>
      </div>
      <div class="hit-source" hidden>${icon('crosshair')}<span></span></div>
      <div class="transport">
        <div class="readout"><strong>${icon('health')}<span></span></strong>
          <span class="replay-key"><i class="loss"></i>Hit taken<i class="kill"></i>Kill</span>
          <output></output>
        </div>
        <div class="transport-controls">
          <button data-review="play" title="Play or pause (Space)"></button>
          <button data-review="restart" title="Start over (R)" aria-label="Start replay over">${icon('reset')}</button>
          <div class="track">
            <div>${marks}</div>
            <input aria-label="Replay position" type="range" min="0" max="${clip.frames}" value="0" step="1">
          </div>
          <button data-review="speed" title="Change playback speed (Up / Down)" aria-label="Change playback speed">1×</button>
        </div>
      </div>`
    this.timer = this.panel.querySelector('output')!
    this.source = this.panel.querySelector('.hit-source span')!
    this.clock = this.panel.querySelector('time')!
    this.hp = this.panel.querySelector('.readout strong span')!
    this.bar = this.panel.querySelector('input')!
    this.bar.oninput = () => this.seek(Number(this.bar.value))
    this.play = this.panel.querySelector('[data-review="play"]')!
    this.play.onclick = () => this.toggle()
    this.speed = this.panel.querySelector('[data-review="speed"]')!
    this.speed.onclick = () => this.cycle(1)
    this.panel.querySelector<HTMLButtonElement>('[data-review="exit"]')!.onclick = exit
    this.panel.querySelector<HTMLButtonElement>('[data-review="restart"]')!.onclick = () => this.seek(0, false)
    document.body.append(this.panel)
    this.redraw()
  }

  private redraw() {
    this.accumulator = 0
    const { clip } = this
    this.stage.review(clip.battle, clip.airTime)
    this.overlay.rewind(clip)
    this.overlay.draw(0)
    this.refresh()
  }

  private refresh() {
    const { battle, tick, frames } = this.clip
    const hp = String(battle.player.hp)
    if (this.hp.textContent !== hp) {
      this.hp.textContent = hp
      this.hp.classList.toggle('low', battle.player.hp <= 25)
    }
    const label = timeText(battle.elapsed)
    const hit = battle.lastHit
    const cause = hit && battle.elapsed - hit.time < 1.31 ? labels[hit.source] + '   −' + hit.damage + ' HP' : ''
    if (this.source.textContent !== cause) {
      this.source.textContent = cause
      this.source.parentElement!.hidden = !cause
    }
    if (this.clock.textContent !== label) this.clock.textContent = label
    this.timer.textContent = (tick * STEP).toFixed(2) + ' / ' + (frames * STEP).toFixed(2)
    this.bar.value = String(tick)
    this.bar.setAttribute('aria-valuetext', (tick * STEP).toFixed(2) + ' seconds')
    this.bar.parentElement!.style.setProperty('--played', (tick / frames) * 100 + '%')
    const action = this.stopped ? 'Play' : 'Pause'
    if (this.play.getAttribute('aria-label') !== action) {
      this.play.innerHTML = icon(this.stopped ? 'play' : 'pause')
      this.play.setAttribute('aria-label', action)
    }
  }

  private seek(tick: number, stop = true) {
    this.clip.seek(tick)
    this.stopped = stop
    this.redraw()
  }

  private cycle(dir: number) {
    const rates = [1, 0.5, 0.25]
    this.rate = rates[(rates.indexOf(this.rate) + dir + rates.length) % rates.length]
    this.speed.textContent = this.rate + '×'
  }

  toggle() {
    if (this.clip.ended) this.seek(0, false)
    else {
      this.stopped = !this.stopped
      this.refresh()
    }
  }

  pause() {
    this.stopped = true
    this.refresh()
  }

  move(v: number, h: number) {
    if (h) this.seek(this.clip.tick + h * Math.round(0.5 / STEP))
    else if (v) this.cycle(v)
  }

  key(e: KeyboardEvent) {
    const key = e.code
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (key === 'Space' || (key === 'Enter' && !(document.activeElement instanceof HTMLButtonElement))) {
      if (!e.repeat) this.toggle()
    } else if (key === 'KeyR') this.seek(0, false)
    else if (key === 'ArrowLeft' || key === 'ArrowRight') this.move(0, key === 'ArrowLeft' ? -1 : 1)
    else if (key === 'ArrowUp' || key === 'ArrowDown') this.move(key === 'ArrowUp' ? -1 : 1, 0)
    else if (key === 'Period' || key === 'Comma') this.seek(this.clip.tick + (key === 'Period' ? 1 : -1))
    else return
    e.preventDefault()
  }

  advance(dt: number) {
    if (this.stopped) return
    const { clip } = this
    const b = clip.battle
    this.accumulator += dt * this.rate
    let elapsed = 0
    while (this.accumulator >= STEP && !clip.ended) {
      clip.next()
      elapsed += STEP
      this.accumulator -= STEP
    }
    if (!elapsed) return
    for (const e of b.events) {
      if (e.type !== 'lost' && e.type !== 'won') this.audio.event(e, b)
      this.stage.fx.event(e, b.level)
      this.overlay.event(e)
    }
    b.events.length = 0
    this.stage.render(elapsed)
    this.overlay.draw(elapsed)
    this.stopped = clip.ended
    this.refresh()
  }

  close() {
    this.panel.remove()
  }
}
