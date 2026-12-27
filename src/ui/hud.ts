import { keyName, fireKeys, moveKeys } from '../bindings'
import type { Bindings } from '../bindings'
import type { Rect } from '../game/math'
import type { Battle } from '../game/battle'
import type { Input } from '../input'
import { icon } from './icons'
import { scoreText, timeText } from './campaign'
import { contact, trailColor } from './chart'

export class Hud {
  private fields = new Map<string, HTMLElement>()
  private bounds?: (Rect & { element: HTMLElement; selective: boolean })[]
  private lessonUntil = 0
  private lesson = ''
  private layout?: Bindings
  private autoFire = true
  private radar: CanvasRenderingContext2D
  constructor(private el: HTMLElement) {
    el.innerHTML = `
      <div class="brief plate">
        ${icon('target')}<div><small data-field="mission"></small>
          <b data-field="task"></b></div>
        <strong data-field="progress"></strong>
        <div class="boss" data-field="boss" hidden><div data-field="armor"></div></div>
      </div>
      <div class="comms" data-field="comms" hidden><strong data-field="source"></strong><span data-field="caption" role="status"></span></div>
      <div class="points">
        <span data-field="timer"></span>
        <b data-field="score"></b>
        <em data-field="combo"></em>
      </div>
      <div class="map">
        <canvas width="272" height="272" aria-label="Radar"></canvas>
        <button aria-label="Pause" title="Pause and view tactical map" class="square" id="pause">${icon('pause')}</button>
      </div>
      <div class="vitals plate">
        <div>${icon('health')}<b data-field="hp"></b></div>
        <div class="segments"><div data-field="hpBar"></div></div>
      </div>
      <div class="personal-time plate"><small>Best time</small><b data-field="bestTime"></b></div>
      <div class="mag plate">
        <div class="gun">${icon('armory')}<small data-field="name"></small></div>
        <div><b data-field="ammo"></b><span data-field="clip"></span></div>
        <div class="segments"><div data-field="rounds"></div></div>
        <button data-trigger="reload" title="Reload" aria-label="Reload">${icon('reset')}</button>
      </div>
      <div class="supplies">
        <button data-trigger="grenade">${icon('frag')}<b data-field="grenades"></b><kbd data-field="fragKey"></kbd></button>
        <button data-trigger="roll">${icon('roll')}<i data-field="cooldown"></i><kbd data-field="rollKey"></kbd></button>
        <button data-trigger="strike" data-field="strike" aria-label="Airstrike">${icon('jet')}<i data-field="charge"></i>
          <kbd data-field="strikeKey"></kbd><span data-field="ready"></span>
        </button>
      </div>
      <div class="tutorial" data-field="tips"></div>`
    for (const item of el.querySelectorAll<HTMLElement>('[data-field]')) this.fields.set(item.dataset.field!, item)
    this.radar = el.querySelector('canvas')!.getContext('2d')!
    const invalidate = new ResizeObserver(() => {
      this.bounds = undefined
    })
    invalidate.observe(el)
    for (const panel of el.children) invalidate.observe(panel)
  }

  rangeRecord(best?: number) {
    this.fields.get('bestTime')!.textContent = best ? best.toFixed(2) + ' s' : '—'
  }

  teach(b: Battle) {
    if (this.lesson) return
    if (b.events.some((e) => e.type === 'treat')) this.lesson = 'Hold the ring to bring a rifleman into your squad.'
    else if (b.events.some((e) => e.type === 'online')) this.lesson = 'Leaving the ring keeps your progress.'
    else if (b.events.some((e) => e.type === 'phase')) this.lesson = 'Shoot the yellow rear grille for double damage.'
    else if (b.events.some((e) => e.type === 'artillery')) this.lesson = 'Destroy gun B to stop the artillery.'
    if (this.lesson) this.lessonUntil = b.elapsed + 5.1
  }

  get reserved() {
    if (!this.bounds) {
      this.bounds = [...this.el.children].flatMap((panel) => {
        if (!(panel instanceof HTMLElement)) return []
        const r = panel.getBoundingClientRect()
        return r.width
          ? [
              {
                element: panel,
                selective: panel.matches('.plate,.comms'),
                x: r.left + r.width * 0.5,
                z: r.top + r.height * 0.5,
                w: r.width,
                d: r.height,
              },
            ]
          : []
      })
    }
    return this.bounds
  }

  reveal(points: { x: number; y: number }[], padding: number) {
    const radius = Math.round(Math.max(padding * 1.91, 24))
    for (const r of this.reserved) {
      let overlap = false,
        masks = ''
      for (const p of points) {
        if (Math.abs(p.x - r.x) >= r.w * 0.5 + padding || Math.abs(p.y - r.z) >= r.d * 0.5 + padding) continue
        overlap = true
        if (!r.selective) break
        // Cut away only the area a player is trying to track. Leave
        // the rest of the objective, radio line or health plate legible.
        const x = Math.round(p.x - r.x + r.w * 0.5),
          y = Math.round(p.y - r.z + r.d * 0.5)
        if (masks) masks += ','
        masks += 'radial-gradient(circle ' + radius + 'px at ' + x + 'px ' + y + 'px, #0009 29%, #000 100%)'
      }
      if (r.selective && (masks || r.element.style.maskImage)) r.element.style.maskImage = masks
      r.element.classList.toggle('overlap', overlap)
    }
  }

  private plot(b: Battle) {
    const ctx = this.radar
    const { width: w, depth: h } = b.level
    const s = 240 / Math.max(w, h)
    ctx.clearRect(0, 0, 272, 272)
    ctx.save()
    ctx.translate(136, 136)
    ctx.scale(s, s)
    ctx.lineWidth = 0.27
    ctx.strokeStyle = '#f8eab02b'
    ctx.strokeRect(-w / 2, -h / 2, w, h)
    ctx.fillStyle = '#b9bcb142'
    for (const item of b.level.cover) {
      if (item.hp > 0) ctx.fillRect(item.x - item.w / 2, item.z - item.d / 2, item.w, item.d)
    }
    const p = b.player
    ctx.fillStyle = '#ff5542'
    for (const e of b.enemies) {
      if (!contact(p, e)) continue
      ctx.beginPath()
      ctx.arc(e.x, e.z, 0.86, 0, Math.PI * 2)
      ctx.fill()
    }
    if (b.patrol) {
      ctx.fillStyle = '#84ffe8'
      for (const r of b.patrol.team) {
        if (r.progress === 1) ctx.fillRect(r.x - 1.04, r.z - 1.04, 2.08, 2.08)
      }
    }
    ctx.fillStyle = '#ffd24e'
    for (const r of b.orders.markers) {
      ctx.save()
      ctx.translate(r.x, r.z)
      ctx.rotate(Math.PI * 0.25)
      ctx.fillRect(-1.58, -1.58, 3.16, 3.16)
      ctx.restore()
    }
    if (b.exfil) {
      ctx.strokeStyle = '#58f3d9'
      ctx.lineWidth = 0.915
      ctx.beginPath()
      ctx.arc(b.level.extract.x, b.level.extract.z, 3.25, 0, Math.PI * 2)
      ctx.stroke()
    }
    const end = b.trail.at(-1)
    if (end) {
      ctx.strokeStyle = trailColor
      ctx.lineWidth = 0.472
      ctx.beginPath()
      ctx.moveTo(p.x, p.z)
      for (const m of b.trail) ctx.lineTo(m.x, m.z)
      ctx.stroke()
      ctx.lineWidth = 0.78
      ctx.beginPath()
      ctx.arc(end.x, end.z, 1.31, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.translate(p.x, p.z)
    ctx.rotate(Math.PI - p.yaw)
    ctx.fillStyle = '#fff6d4'
    ctx.beginPath()
    ctx.moveTo(0, -2.85)
    ctx.lineTo(2.16, 2.16)
    ctx.lineTo(0, 1.42)
    ctx.lineTo(-2.16, 2.16)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }

  update(b: Battle, input: Input, caption = '') {
    const mob = input.device === 'touch',
      pad = input.device === 'pad'
    const swap = pad ? input.swapPad : mob && input.swapTouch
    const keys = input.keys
    if (
      this.layout !== keys ||
      this.autoFire !== input.autoFire ||
      this.el.dataset.device !== input.device ||
      this.el.classList.contains('swapped') !== swap
    ) {
      this.layout = keys
      this.autoFire = input.autoFire
      const move = moveKeys.map((k) => keyName(keys[k])).join('')
      const fire = fireKeys.map((k) => keyName(keys[k])).join('')
      const roll = keyName(keys.roll)
      this.el.classList.toggle('swapped', swap)
      this.bounds = undefined
      this.el.dataset.device = input.device
      this.fields.get('tips')!.innerHTML = pad
        ? '<kbd>' +
          (swap ? 'RS' : 'LS') +
          '</kbd> Move <kbd>' +
          (swap ? 'LS' : 'RS') +
          (input.autoFire ? '' : '</kbd> Aim <kbd>RT') +
          '</kbd> Fire <kbd>LB</kbd> Roll <kbd>RB</kbd> Frag'
        : input.device === 'keys'
          ? `<kbd>${move}</kbd> Move <kbd>${fire === '↑←↓→' ? 'Arrows' : fire}</kbd> Fire <kbd>${roll}</kbd> Roll <kbd>${keyName(keys.grenade)}</kbd> Frag`
          : `<kbd>${move}</kbd> Move <kbd>LMB</kbd> Fire <kbd>${roll}</kbd> Roll <kbd>RMB</kbd> Frag`
    }
    const p = b.player
    const text = (key: string, value: string | number) => {
      const node = this.fields.get(key)!
      if (node.textContent !== String(value)) node.textContent = String(value)
    }
    const bar = (key: string, n: number) => (this.fields.get(key)!.style.transform = 'scaleX(' + n + ')')
    const range = b.practice
    this.el.classList.toggle('practice', !!range)
    text('mission', b.level.name)
    if (b.elapsed === 0) {
      this.lesson = ''
      this.lessonUntil = 0
    }
    const disarmed = b.train?.guns[1].car.kind === 'wreck'
    const lesson =
      range && !b.shots ? b.level.briefing : b.elapsed < this.lessonUntil && !b.exfil && !disarmed ? this.lesson : ''
    // A new caption can be taller than the last one. Reserve its space
    // on this frame, before ResizeObserver delivers the next callback.
    if (this.fields.get('caption')!.textContent !== (caption || lesson)) this.bounds = undefined
    this.fields.get('comms')!.hidden = !caption && !lesson
    text('source', caption ? 'HQ' : 'Tip')
    text('caption', caption || lesson)
    const hold = b.patrol ? 'Defend pad' : 'Hold position'
    text('task', !b.exfil ? b.orders.task : b.extraction > 0 ? hold : 'Reach extraction')
    text(
      'progress',
      !b.exfil
        ? b.orders.status
        : b.patrol
          ? Math.ceil(b.extractionTime - b.extraction) + 's'
          : Math.floor((b.extraction / b.extractionTime) * 100) + '%',
    )
    const boss = this.fields.get('boss')!
    if (b.armor && !b.armor.cleared && !b.exfil) {
      const t = b.armor.tank
      boss.hidden = false
      bar('armor', t.hp / t.maxHp)
    } else boss.hidden = true
    text('score', range ? range.time.toFixed(2) + ' s' : scoreText(b.score))
    text('timer', range ? 'Time' : timeText(b.elapsed))
    text('combo', b.chain > 1 ? '×' + b.chain + ' streak' : '')
    text('hp', p.hp)
    bar('hpBar', p.hp / p.maxHp)
    this.fields.get('hpBar')!.classList.toggle('danger', p.hp <= 25)
    text('name', b.weapon.name)
    text('ammo', String(p.ammo).padStart(2, '0'))
    text('clip', ' / ' + b.weapon.clip)
    bar('rounds', p.reload ? 1 - p.reload / b.weapon.reload : p.ammo / b.weapon.clip)
    text('grenades', p.grenades)
    text('fragKey', pad ? 'RB' : keyName(keys.grenade))
    text('rollKey', pad ? 'LB' : keyName(keys.roll))
    bar('cooldown', 1 - p.rollCooldown / b.kit.cooldown)
    const charged = b.support >= b.kit.requiredKills
    text('strikeKey', pad ? 'Y' : keyName(keys.strike))
    this.fields.get('strike')!.classList.toggle('ready', charged)
    text('ready', charged ? (mob ? 'Strike' : 'Airstrike ready') : b.support + '/' + b.kit.requiredKills)
    bar('charge', b.support / b.kit.requiredKills)
    this.fields.get('tips')!.hidden = mob || !!range || b.elapsed > 7
    if (!range) this.plot(b)
  }
}
