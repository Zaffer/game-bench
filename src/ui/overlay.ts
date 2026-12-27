import { blinking, hop } from '../view/supplies'
import { fragPath, healthPath } from './icons'
import type { Hud } from './hud'
import { placePin } from './placement'
import type { Salvo } from '../game/armor'
import { EXTRACT_RADIUS } from '../game/battle'
import { STRIKE_COUNT, STRIKE_GAP, STRIKE_START } from '../game/equipment'
import type { BattleEvent } from '../game/battle'
import type { Playback } from '../game/replay'
import { along, clamp, distance, hitBox, TAU } from '../game/math'
import type { Point, Rect } from '../game/math'
import type { Input } from '../input'
import { FIRE_HEIGHT, TILT } from '../view/projection'
import type { Stage } from '../view/stage'

const white = '#fff7df',
  orange = '#ff8a23',
  gold = '#ffd349'
const dark = '#121d22',
  danger = '#ff412f',
  blue = '#5ee6ef'
const supplyIcons = { medkit: new Path2D(healthPath), frag: new Path2D(fragPath) }
const up = -Math.PI / 2
type Screen = { x: number; y: number }
type Fleck = BattleEvent & { age: number; life: number }

export class Overlay {
  replay?: Playback
  private ctx: CanvasRenderingContext2D
  private floating: Fleck[] = []
  private hit = 0
  private kill = false
  private recoil = 0
  private hurt = 0
  private shade = document.getElementById('shade')!
  private wound = document.getElementById('wound')!
  private ui = 1
  private panels: Rect[] = []
  constructor(
    private canvas: HTMLCanvasElement,
    private stage: Stage,
    private input: Input,
    private hud: Hud,
  ) {
    this.ctx = canvas.getContext('2d')!
    this.wound.style.opacity = '0'
    this.resize()
  }

  resize() {
    const ratio = Math.min(2, window.devicePixelRatio)
    this.canvas.width = innerWidth * ratio
    this.canvas.height = innerHeight * ratio
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    this.ui = clamp(Math.min(innerWidth / 1366, innerHeight / 820), 0.78, 1.41)
  }

  rewind(clip: Playback) {
    this.replay = clip
    this.floating.length = 0
    this.hit = this.hurt = this.recoil = 0
    this.wound.style.opacity = '0'
  }

  event(e: BattleEvent) {
    if (e.type === 'rescued') this.floating.push({ ...e, age: 0, life: 1.17 })
    if (e.type === 'rear') this.floating.push({ ...e, age: 0, life: 0.67 })
    if (
      e.type === 'kill' ||
      e.type === 'medkit' ||
      e.type === 'resupply' ||
      e.type === 'relay' ||
      e.type === 'captured' ||
      e.type === 'barricade' ||
      e.type === 'disabled' ||
      e.type === 'tank'
    ) {
      this.floating.push({ ...e, age: 0, life: 0.91 })
    }
    if (e.type === 'confirm' && (!this.hit || !this.kill || e.value)) {
      this.hit = e.value ? 0.207 : 0.157
      this.kill = !!e.value
    }
    if (e.type === 'frag' || e.type === 'blast') this.floating.push({ ...e, age: 0, life: 0.405 })
    if (e.type === 'covering' || e.type === 'shot' || e.type === 'enemyShot' || e.type === 'cannon') {
      this.floating.push({ ...e, age: 0, life: 0.062 })
      if (e.type === 'shot') this.recoil = 1
    }
    if (e.type === 'drone') this.floating.push({ ...e, age: 0, life: 0.129 })
    if (e.type === 'hurt') {
      this.hurt = 1
      this.wound.style.background = 'linear-gradient(' + -e.yaw + 'rad, transparent 46%, #ef0a1bc2)'
    }
  }

  private circle(pos: Screen, r: number, color: string, width = 0, part = 1) {
    const c = this.ctx
    c.beginPath()
    c.arc(pos.x, pos.y, r, up, up + TAU * part)
    if (width) {
      c.strokeStyle = color
      c.lineWidth = width
      c.stroke()
    } else {
      c.fillStyle = color
      c.fill()
    }
  }

  private line(a: Screen, b: Screen, color: string, width: number) {
    const c = this.ctx
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.moveTo(a.x, a.y)
    c.lineTo(b.x, b.y)
    c.stroke()
  }

  private glow(pos: Screen, r: number, tint: string, alpha: number) {
    const c = this.ctx
    c.save()
    c.globalCompositeOperation = 'lighter'
    c.globalAlpha *= alpha
    const grad = c.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, r)
    grad.addColorStop(0, tint)
    grad.addColorStop(1, tint + '00')
    c.fillStyle = grad
    c.fillRect(pos.x - r, pos.y - r, r * 2, r * 2)
    c.restore()
  }

  private text(pos: Screen, value: string, color: string, size: number) {
    const c = this.ctx
    c.font = '700 ' + size * this.ui + 'px "Barlow Condensed", sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.lineJoin = 'round'
    c.lineWidth = 3.5 * this.ui
    c.strokeStyle = '#0f1b20db'
    c.strokeText(value, pos.x, pos.y)
    c.fillStyle = color
    c.fillText(value, pos.x, pos.y)
  }

  private tracer() {
    const { stage } = this
    const c = this.ctx
    c.lineCap = 'round'
    for (const r of stage.battle.rounds) {
      const { x, z } = r.velocity
      const head = stage.screen(r, FIRE_HEIGHT)
      const travel = distance(r, r.origin)
      const start = r.friendly ? 1.53 : r.owner ? 2.27 : 0.813
      if (travel < start) continue
      const time = Math.min(r.friendly ? 0.039 : 0.072, (travel - start) / Math.hypot(x, z))
      const tail = stage.screen({ x: r.x - x * time, z: r.z - z * time }, FIRE_HEIGHT)
      const w = r.heavy ? 1.46 : 1
      if (r.owner === 'ally') {
        this.line(tail, head, '#12515fb1', 4.24)
        this.line(tail, head, '#86fff1', 2.53)
      } else if (r.friendly) {
        this.line(tail, head, '#9143228c', w * 4.7)
        this.line(tail, head, '#fff5af', w * 2.55)
        this.glow(head, 10 * w, '#ff6e16', 0.7)
      } else {
        this.glow(head, 18 * w, '#ff1c0c', 0.77)
        this.line(tail, head, '#90132f', w * 9.1)
        this.line(tail, head, '#ff4322', w * 6.76)
        this.circle(head, 4 * w, '#fff8ad')
        this.line(tail, head, '#ffd674', w * 2.2)
      }
    }
    c.lineCap = 'butt'
    for (const g of stage.battle.grenades) {
      const at = stage.screen(g.to, 0)
      const t = g.time / g.duration
      this.circle(at, 16 * this.ui, dark, 5)
      this.circle(at, 16 * this.ui, gold, 3, t)
      this.circle(at, 3 * this.ui, gold)
      const h = stage.screen(g, (1 - t) * 1.4 + Math.sin(Math.PI * t) * 3.25)
      this.glow(h, 10, gold, 0.75)
    }
  }

  private incoming(salvos: Salvo[]) {
    const c = this.ctx
    for (const drop of salvos) {
      const base = this.stage.screen(drop, 0)
      const t = drop.time / drop.duration
      const r = this.stage.scale * drop.radius
      const at = { x: 0, y: 0 }
      c.save()
      c.translate(base.x, base.y)
      c.scale(1, Math.sin(TILT))
      this.circle(at, r, '#fe1d1d39')
      this.circle(at, r, '#460d25c7', 4)
      this.circle(at, r, danger, 2.5)
      this.circle(at, r * (1 - t), t > 0.76 ? '#fff7b4' : '#ff8562', 2.44)
      c.rotate(t * 2.56)
      for (let i = 0; i < 4; i++) {
        this.line({ x: r * 0.79, y: 0 }, { x: r * 1.1, y: 0 }, '#931031', 6)
        this.line({ x: r * 0.79, y: 0 }, { x: r * 1.1, y: 0 }, '#ff734e', 3.25)
        c.rotate(Math.PI / 2)
      }
      c.restore()
      this.glow(base, r * 0.71, danger, 0.39 + 0.37 * Math.sin(39 * t))
      this.text(base, '!', white, 28)
    }
    // Several rings can overlap directly on the player. Fade the combined
    // warning layer once, keeping its full outline and countdown outside the rig.
    const { stage } = this
    const { x, y } = stage.screen(stage.battle.player, 1.39)
    const radius = stage.scale * 1.28
    const mask = c.createRadialGradient(x, y, 0, x, y, radius)
    mask.addColorStop(0, '#000')
    mask.addColorStop(0.47, '#000e')
    mask.addColorStop(1, '#0000')
    c.save()
    c.globalCompositeOperation = 'destination-out'
    c.fillStyle = mask
    c.fillRect(x - radius, y - radius, 2 * radius, 2 * radius)
    c.restore()
  }

  private railway() {
    const { stage, ui, ctx: c } = this
    const { battle: b } = stage
    const train = b.train
    if (!train) return
    for (const m of b.level.cover) {
      if (m.kind !== 'mast') continue
      const light = stage.screen({ x: m.x, z: m.z + 0.56 }, 4.011)
      const intensity = 0.62 + 0.253 * Math.sin(b.elapsed * 5.1 + m.x)
      this.glow(light, 19 * ui, '#ff3316', intensity)
      this.circle(light, 3 * ui, '#ff813c')
    }
    const engine = train.cars[0]
    if (engine.hp > 0) {
      for (const s of [-1, 1]) {
        const light = stage.screen({ x: engine.x - 3.46, z: engine.z + s * 1.018 }, 1.812)
        this.glow(light, 37 * ui, '#ffac3b', 0.846)
        this.circle(light, 3.72 * ui, white)
      }
    }
    // Telegraph the actual trajectories. End at the first obstacle, so
    // guards behind walls never appear to be in the line of fire.
    for (const g of train.guns) {
      if (!g.warning || g.car.kind !== 'railgun') continue
      if (g.type === 'howitzer') {
        this.glow(stage.screen(along(g.car, g.yaw, 1.77), 4.34), 33 * ui, orange, 0.814)
        continue
      }
      const fan = g.type === 'fan' ? (b.mode === 'recruit' ? 2 : 3) : 0
      const muzzle = stage.screen(along(g.car, g.yaw, 3.648), 2.57)
      this.glow(muzzle, 37 * ui, danger, 0.79)
      c.save()
      c.setLineDash([7 * ui, 5 * ui])
      c.lineDashOffset = -b.elapsed * 32
      for (let i = -fan; i <= fan; i++) {
        const yaw = g.yaw + 0.218 * i
        const end = along(g.car, yaw, 17.44)
        let frac = 1
        for (const obj of b.level.cover) {
          if (obj === g.car || obj.hp <= 0) continue
          frac = Math.min(frac, hitBox(g.car, end.x - g.car.x, end.z - g.car.z, obj, 0.035))
        }
        if (frac * 17.44 <= 2.27) continue
        const start = stage.screen(along(g.car, yaw, 2.27), FIRE_HEIGHT)
        const target = stage.screen(along(g.car, yaw, frac * 17.44), FIRE_HEIGHT)
        this.line(start, target, g.warning < 0.28 ? '#ffe196c7' : '#ff695184', fan ? 1.4 : 2.198)
      }
      c.restore()
    }
  }

  private status() {
    const { stage, ui } = this,
      { battle } = stage
    const p = battle.player
    const threats: Screen[] = []
    for (const e of battle.enemies) {
      if (e.warning > 0) {
        const start = stage.screen(e, FIRE_HEIGHT)
        const path = along(e, e.yaw, 21)
        let limit = 1
        for (const b of battle.level.cover)
          if (b.hp > 0) {
            limit = Math.min(limit, hitBox(e, path.x - e.x, path.z - e.z, b))
          }
        const end = stage.screen(along(e, e.yaw, 21 * limit), FIRE_HEIGHT)
        this.line(start, end, '#95102a77', 4)
        this.line(start, end, e.warning < 0.36 ? '#fff2ba' : '#ff253e', 1.8)
        this.glow(start, 34, danger, 0.8)
      }
      if (!e.awake && distance(e, p) > 12) continue
      if (e.awake) threats.push(stage.screen(e, FIRE_HEIGHT))
      const at = stage.screen(e, e.role === 'heavy' ? 3.34 : 2.72)
      const w = (e.role === 'heavy' ? 51 : 29) * ui
      this.ctx.fillStyle = '#15131be6'
      this.ctx.fillRect(at.x - w / 2 - 1, at.y - 1, w + 2, 5 * ui)
      this.ctx.fillStyle = '#ff4435'
      this.ctx.fillRect(at.x - w / 2, at.y, (w * e.hp) / e.maxHp, 3 * ui)
    }
    if (this.input.device === 'mouse') threats.push(this.input.pointer)
    this.hud.reveal(threats, stage.scale * 0.56)
    if (battle.patrol) {
      for (const r of battle.patrol.team) {
        if (r.progress !== 1) continue
        const pos = stage.screen(r, 2.94)
        const left = { x: pos.x - 6 * ui, y: pos.y - 3 * ui }
        const right = { x: pos.x + 6 * ui, y: pos.y - 3 * ui }
        for (const [tint, width] of [
          [dark, 6],
          [blue, 3],
        ] as const) {
          this.line(left, pos, tint, width * ui)
          this.line(right, pos, tint, width * ui)
        }
      }
    }
    const radius = stage.scale * 0.865
    if (p.reload) {
      const mid = stage.screen(p, 1.43)
      this.text({ x: mid.x, y: mid.y + radius * 1.8 }, 'RELOADING', white, 15)
      this.circle(mid, radius * 1.29, '#14151888', 5)
      this.circle(mid, radius * 1.29, gold, 3, 1 - p.reload / battle.weapon.reload)
    }
  }

  private supplies() {
    const { stage, ui, ctx: c } = this
    const { battle } = stage
    const p = battle.player
    for (const item of battle.supplies) {
      if (blinking(item)) continue
      const health = item.kind === 'medkit'
      const needed = health ? p.hp < p.maxHp : p.grenades < battle.kit.capacity
      const color = health ? '#8affad' : gold
      const base = stage.screen(item, 0)
      const near = distance(p, item) < 1.45
      if (near && !needed) continue
      const pos = stage.screen(item, 0.51 + hop(item))
      pos.y -= (24 + 2 * Math.sin(battle.elapsed * 4)) * ui
      c.save()
      c.globalAlpha = needed ? 1 : 0.8
      this.glow(base, 25 * ui, color, needed ? 0.44 : 0.24)
      this.circle(pos, 13 * ui, dark)
      this.circle(pos, 13 * ui, color, 1.62 * ui)
      const scale = ui * (health ? 0.731 : 0.882)
      c.translate(pos.x, pos.y)
      c.scale(scale, scale)
      c.translate(-12, -12)
      c.fillStyle = color
      c.fill(supplyIcons[item.kind])
      if (!health) this.circle({ x: 6.4, y: 4.3 }, 2.1, color, 1.39)
      c.restore()
    }
  }

  private indicator(p: Point, label: string, color: string, hp?: number, height = 0) {
    const { stage, ui } = this
    const c = this.ctx
    const target = stage.screen(p, height)
    const mid = { x: stage.width / 2, y: stage.height / 2 }
    const dx = target.x - mid.x,
      dy = target.y - mid.y
    const { inset, x, y } = placePin(stage.width, stage.height, ui, target, this.panels)
    const body = stage.screen(p, 1.61)
    const showHealth =
      hp !== undefined &&
      (inset === 1 ||
        (stage.battle.train && body.x >= 0 && body.x <= stage.width && body.y >= 0 && body.y <= stage.height))
    this.panels.push({ x, z: y + 8 * ui, w: (showHealth ? 68 : 37) * ui, d: 61 * ui })
    c.save()
    c.translate(x, y)
    c.scale(ui, ui)
    c.lineWidth = 2.2
    c.strokeStyle = color
    c.fillStyle = '#13212bee'
    c.beginPath()
    c.moveTo(0, -18)
    c.lineTo(18, 0)
    c.lineTo(0, 18)
    c.lineTo(-18, 0)
    c.closePath()
    c.fill()
    c.stroke()
    if (inset < 1) {
      c.save()
      c.rotate(Math.atan2(dy, dx))
      c.fillStyle = color
      c.strokeStyle = '#2a2323b3'
      c.beginPath()
      c.moveTo(20, -7)
      c.lineTo(30, 0)
      c.lineTo(20, 7)
      c.closePath()
      c.stroke()
      c.fill()
      c.restore()
    }
    c.font = '700 19px "Barlow Condensed", sans-serif'
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    c.fillStyle = white
    c.fillText(label, 0, -0.5)
    if (showHealth) {
      c.fillStyle = dark
      c.fillRect(-34, 22, 68, 7)
      c.fillStyle = color
      c.fillRect(-32, 24, 64 * hp, 3)
    }
    c.restore()
    if (inset < 1 && !showHealth) {
      this.text({ x, y: y + 31 * ui }, Math.round(distance(stage.battle.player, p)) + ' M', white, 15)
    }
  }

  private objectives() {
    const { stage } = this
    const { battle } = stage
    this.panels = [...this.hud.reserved]
    if (this.input.device === 'touch') {
      for (const i of [0, 1]) {
        const at = this.stickCenter(i)
        this.panels.push({ x: at.x, z: at.y, w: this.input.stickSize * 1.96, d: this.input.stickSize * 1.96 })
      }
    }
    if (!battle.exfil) {
      for (const m of battle.orders.markers) {
        if (m.radius && distance(m, battle.player) < m.radius) continue
        if (battle.armor) {
          const at = stage.screen(m, 1.35)
          if (at.x > 0 && at.y > 0 && at.x < stage.width && at.y < stage.height) continue
        }
        this.indicator(m, m.id, gold, m.progress, m.height)
      }
    } else {
      const field = battle.level.extract
      if (distance(field, battle.player) > EXTRACT_RADIUS) this.indicator(field, 'H', blue)
    }
  }

  private flashes(dt: number) {
    for (let i = this.floating.length - 1; i >= 0; i--) {
      const f = this.floating[i]
      const t = f.age / f.life
      if (t >= 1) {
        this.floating.splice(i, 1)
        continue
      }
      f.age += dt
      const c = this.ctx
      c.save()
      c.globalAlpha = 1 - t * t
      if (f.type === 'frag' || f.type === 'blast') {
        const at = this.stage.screen(f, 0.69)
        this.glow(at, (0.65 + t) * f.value * this.stage.scale, orange, 0.47 * (1 - t))
        c.translate(at.x, at.y)
        c.scale(1, Math.sin(TILT))
        this.circle({ x: 0, y: 0 }, Math.sqrt(t + 0.01) * f.value * this.stage.scale, '#ffefc289', 7 * (1 - t))
      } else if (f.type === 'rescued') {
        const pos = this.stage.screen(f, 3.56)
        pos.y -= t * 46 * this.ui
        this.text(pos, 'SQUAD +1', blue, 20)
      } else if (f.type === 'rear') {
        const pos = this.stage.screen(f, 2.12)
        pos.y -= t * 19 * this.ui
        this.text(pos, 'REAR HIT ×2', gold, 18)
      } else if (f.type === 'drone') {
        const origin = this.stage.screen(f, 2.79)
        const target = this.stage.screen(along(f, f.yaw, f.value), FIRE_HEIGHT)
        this.line(origin, target, '#28d4f798', 6)
        this.line(origin, target, '#efffff', 2)
        this.glow(origin, 16, blue, 0.82)
      } else if (f.type === 'covering' || f.type === 'shot' || f.type === 'enemyShot' || f.type === 'cannon') {
        const pos = this.stage.screen(
          along(f, f.yaw, f.type === 'cannon' ? 1.97 : 1.72),
          f.type === 'cannon' ? 2.39 : FIRE_HEIGHT,
        )
        this.glow(pos, 43 * this.ui, orange, 0.932)
        c.translate(pos.x, pos.y)
        c.rotate(Math.atan2(Math.sin(f.yaw), -Math.cos(f.yaw) * Math.sin(TILT)))
        c.beginPath()
        c.moveTo(0, -26 * this.ui)
        c.lineTo(6, 2)
        c.lineTo(-6, 2)
        c.fillStyle = '#ffffbd'
        c.fill()
      } else {
        const at = this.stage.screen(f, 2.49)
        at.y -= t * 45 * this.ui
        const message =
          f.type === 'medkit' ? '+' + f.value + ' HP' : f.type === 'resupply' ? '+1 FRAG' : '+' + f.value
        this.text(at, message, f.type === 'medkit' ? '#a2ffbc' : gold, 22)
      }
      c.restore()
    }
  }

  private damagePath() {
    const { ctx, stage, ui } = this
    const hit = stage.battle.lastHit
    if (!hit) return
    const age = stage.battle.elapsed - hit.time
    if (age > 0.71) return
    const area = hit.source === 'artillery' || hit.source === 'mortar' || hit.source === 'barrel'
    const origin = stage.screen(hit.from, area ? 0.21 : FIRE_HEIGHT)
    const end = stage.screen(hit.at, FIRE_HEIGHT)
    ctx.save()
    ctx.globalAlpha = clamp((0.71 - age) / 0.24, 0, 1)
    ctx.setLineDash([6 * ui, 5 * ui])
    this.line(origin, end, '#3b0b0e', 4 * ui)
    this.line(origin, end, '#ff785d', 2 * ui)
    ctx.setLineDash([])
    this.circle(origin, 8 * ui, '#390d12', 4 * ui)
    this.circle(origin, 8 * ui, '#ffb591', 2 * ui)
    this.circle(end, 3 * ui, '#fff6ca')
    ctx.restore()
  }

  private reticle() {
    const { input, ui, stage } = this
    if (input.order?.dragged && !input.fireStick) return
    const p = stage.battle.player
    const cursor = this.replay
      ? stage.screen(this.replay.command?.target ?? along(p, p.yaw, 4.35), FIRE_HEIGHT)
      : input.device === 'mouse'
        ? input.pointer
        : stage.screen(along(p, p.yaw, 4.35), FIRE_HEIGHT)
    const c = this.ctx
    const gap = 6 + this.recoil * 4
    c.save()
    c.translate(cursor.x, cursor.y)
    c.scale(ui, ui)
    c.lineCap = 'square'
    if (this.hit) c.rotate(Math.PI / 4)
    const tint = this.hit ? (this.kill ? danger : gold) : white
    for (let i = 0; i < 4; i++) {
      this.line({ x: gap, y: 0 }, { x: gap + 8, y: 0 }, '#13161cdd', 4)
      this.line({ x: gap, y: 0 }, { x: gap + 8, y: 0 }, tint, 2.153)
      c.rotate(Math.PI / 2)
    }
    this.circle({ x: 0, y: 0 }, 2.714, dark)
    this.circle({ x: 0, y: 0 }, 1.7, tint)
    c.restore()
  }

  private stickCenter(i: number) {
    const s = i ? this.input.fireStick : this.input.moveStick
    const radius = this.input.stickSize
    const x = Math.min(innerWidth * 0.25, radius * 1.74)
    const y = innerHeight - Math.min(innerHeight * 0.428, radius * 1.104 + Math.max(74, innerHeight * 0.137))
    return s ? { x: s.cx, y: s.cy } : { x: !!i !== this.input.swapTouch ? innerWidth - x : x, y }
  }

  private touch() {
    const radius = this.input.stickSize
    for (const i of [0, 1]) {
      const s = i ? this.input.fireStick : this.input.moveStick
      const at = this.stickCenter(i)
      this.circle(at, radius, '#1320274f')
      this.circle(at, radius, '#fff6d89a', 2)
      if (s) {
        this.circle({ x: at.x + s.value.x * radius, y: at.y + s.value.z * radius }, radius * 0.438, '#ffebbbd9')
      } else this.text(at, i ? 'FIRE' : 'MOVE', white, 17)
    }
  }

  private preview() {
    const { stage, ui, ctx: c } = this
    const order = this.input.order
    const b = stage.battle
    if (!order || (!order.dragged && b.elapsed - order.start < 0.15)) return
    const { yaw, range, action, cancel, touch } = order
    const p = b.player
    if (touch) this.circle({ x: touch.cx, y: touch.cy }, 31 * ui, cancel ? danger : gold, 2.2)
    if (cancel) {
      this.text(touch ? { x: touch.cx, y: touch.cy - 52 * ui } : stage.screen(p, 4.6), 'RELEASE TO CANCEL', white, 16)
      return
    }
    c.save()
    const guide = (a: Point, d: Point) => {
      const from = stage.screen(a, 0),
        to = stage.screen(d, 0)
      this.line(from, to, '#171f27bb', 4.3)
      this.line(from, to, gold, 2.21)
    }
    if (action === 'grenade') {
      const at = along(p, yaw, range),
        target = stage.screen(at, 0)
      const radius = stage.scale * b.kit.radius
      c.save()
      c.translate(target.x, target.y)
      c.scale(1, Math.sin(TILT))
      const center = { x: 0, y: 0 }
      this.circle(center, radius, '#ffd0431f')
      this.circle(center, radius, '#251918a1', 4.32)
      this.circle(center, radius, '#fff58ede', 1.91)
      c.restore()
      c.setLineDash([6, 4])
      guide(along(p, yaw, 0.9), at)
      c.setLineDash([])
      this.circle(target, 10.7, dark)
      this.circle(target, 9.38, gold, 2.2)
      this.circle(target, 3.12, white)
      this.text({ x: target.x, y: target.y - 20 }, range.toFixed(1) + ' M', white, 17)
    } else {
      const end = STRIKE_START + (STRIKE_COUNT - 1) * STRIKE_GAP
      c.setLineDash([9, 4])
      for (const s of [-1, 1]) {
        const edge = along(p, yaw + (s * Math.PI) / 2, 2.33)
        guide(along(edge, yaw, 1.6), along(edge, yaw, end + 1.3))
      }
      c.setLineDash([])
      for (let i = 0; i < STRIKE_COUNT; i++) {
        const at = along(p, yaw, STRIKE_START + i * STRIKE_GAP)
        for (const s of [-1, 1]) guide(along(at, yaw + s * 2.21, 0.816), at)
      }
    }
    c.restore()
  }

  draw(dt: number) {
    const { ctx: c, stage } = this
    const { width: w, height: h } = stage
    c.clearRect(0, 0, w, h)
    this.hit = Math.max(0, this.hit - dt)
    this.recoil *= Math.exp(-dt * 14)
    this.hurt *= Math.exp(-dt * 4)
    this.shade.classList.toggle('critical', stage.battle.player.hp <= 25)
    if (this.hurt > 0) {
      if (this.hurt < 0.024) this.hurt = 0
      this.wound.style.opacity = String(this.hurt)
    }
    if (stage.battle.salvos?.length) this.incoming(stage.battle.salvos)
    this.supplies()
    if (stage.battle.train) this.railway()
    this.status()
    this.tracer()
    if (!this.replay) this.objectives()
    this.flashes(dt)
    if (this.replay) this.damagePath()
    this.reticle()
    if (this.replay) return
    if (this.input.device === 'touch') this.touch()
    this.preview()
  }
}
