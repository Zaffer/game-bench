import { actionsByCode, defaultKeys, fireKeys, moveKeys } from './bindings'
import type { Bindings, KeyAction } from './bindings'
import type { Battle } from './game/battle'
import type { Command } from './game/controls'
import { angle, along, clamp, distance } from './game/math'
import { assistShot, assistThrow } from './game/aim'
import { FRAG_DEFAULT, FRAG_RANGE } from './game/equipment'
import { unprojectStick, TILT } from './view/projection'
import type { Point } from './game/math'
import type { Stage } from './view/stage'
import { Haptics } from './haptics'

export type Device = 'mouse' | 'keys' | 'touch' | 'pad'
interface Stick {
  id: number
  cx: number
  cy: number
  value: Point
}
interface AimOrder {
  touch?: { id: number; cx: number; cy: number }
  action: 'grenade' | 'strike'
  yaw: number
  range: number
  start: number
  dragged: boolean
  cancel: boolean
}

interface Actions {
  pause: () => void
  mapOpen?: () => boolean
  activate: () => void
  cycle: (vertical: number, horizontal: number) => void
}
type Trigger = 'roll' | 'grenade' | 'reload' | 'strike'
const deadzone = 0.19

function stick(x: number, z: number, threshold = deadzone) {
  const magnitude = Math.hypot(x, z)
  const length = clamp((magnitude - threshold) / (1 - threshold), 0, 1)
  const ratio = magnitude ? length / magnitude : 0
  return { x: x * ratio, z: z * ratio }
}

export class Input {
  device: Device = 'mouse'
  active = false
  pointer = { x: innerWidth * 0.5, y: innerHeight * 0.3 }
  moveStick?: Stick
  fireStick?: Stick
  order?: AimOrder
  private down = new Set<KeyAction>()
  private keyMap = actionsByCode(defaultKeys)
  keys = defaultKeys

  bind(keys: Bindings) {
    this.keys = keys
    this.keyMap = actionsByCode(keys)
  }
  private shots = false
  private tap = false
  private keyAim?: Point
  private keepAimUntil = 0
  private padBlocked = false
  private haptics = new Haptics()
  private actuator?: GamepadHapticActuator
  private repeatIn = 0
  private direction = 0
  private stage?: Stage
  private atPress?: Command['atPress']
  private triggers = new Set<Trigger>()
  private buttons: boolean[] = []
  private padMove: Point = { x: 0, z: 0 }
  private padAim: Point = { x: 0, z: 0 }
  assist = true
  swapTouch = false
  swapPad = false
  autoFire = true
  threshold = deadzone
  leftTilt = -1
  rightTilt = -1

  constructor(
    el: HTMLElement,
    private actions: Actions,
  ) {
    if (matchMedia('(pointer: coarse)').matches) this.device = 'touch'
    window.addEventListener('keydown', (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      const action = this.keyMap.get(e.code)
      if (
        e.code === 'Escape' ||
        (action === 'map' &&
          (this.active || (actions.mapOpen?.() && !e.code.startsWith('Arrow') && e.code !== 'Space')))
      ) {
        actions.pause()
        return
      }
      if (!this.active || !action) return
      e.preventDefault()
      this.down.add(action)
      if (fireKeys.includes(action)) {
        this.device = 'keys'
        this.keyAim = this.arrow()
      } else if (moveKeys.includes(action) && this.device !== 'mouse') this.device = 'keys'
      else if (action === 'roll' || action === 'grenade' || action === 'strike' || action === 'reload')
        this.press(action)
    })
    window.addEventListener('keyup', (e) => {
      const action = this.keyMap.get(e.code)
      if (action) this.down.delete(action)
    })
    el.addEventListener('contextmenu', (e) => e.preventDefault())
    // Pointer down/up only represent the *first* button pressed and the
    // *last* released. Mouse events preserve each button in a chord.
    el.addEventListener('mousedown', (e) => {
      if (!this.active || (e.target instanceof Element && e.target.closest('button'))) return
      e.preventDefault()
      this.device = 'mouse'
      this.pointer = { x: e.clientX, y: e.clientY }
      if (e.button === 0) {
        this.shots = this.tap = true
        if (this.stage) {
          const target = this.stage.unproject(e.clientX, e.clientY)
          const p = this.stage.battle.player
          this.atPress ??= {}
          this.atPress.shotYaw = distance(p, target) > 0.12 ? angle(p, target) : p.yaw
        }
      }
      if (e.button === 2) this.press('grenade')
    })
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.shots = false
    })
    el.addEventListener('pointerdown', (e) => {
      if (!this.active || (e.target instanceof Element && e.target.closest('button'))) return
      if (e.pointerType === 'touch') {
        e.preventDefault()
        this.device = 'touch'
        const side = e.clientX < innerWidth * 0.5 !== this.swapTouch ? 'moveStick' : 'fireStick'
        if (!this[side]) {
          this[side] = { id: e.pointerId, cx: e.clientX, cy: e.clientY, value: { x: 0, z: 0 } }
          el.setPointerCapture(e.pointerId)
        }
      }
    })
    window.addEventListener('pointermove', (e) => {
      if (!this.active) return
      if (e.pointerType === 'touch') {
        if (e.pointerId === this.order?.touch?.id) this.dragOrder(e, this.order)
        for (const s of [this.moveStick, this.fireStick])
          if (s?.id === e.pointerId) {
            const r = this.stickSize
            s.value = stick((e.clientX - s.cx) / r, (e.clientY - s.cy) / r, 0.115)
          }
      } else {
        this.device = 'mouse'
        this.pointer = { x: e.clientX, y: e.clientY }
      }
    })
    const release = (e: PointerEvent) => {
      if (this.order?.touch?.id === e.pointerId) this.finishOrder(e.type === 'pointerup')
      if (this.moveStick?.id === e.pointerId) this.moveStick = undefined
      if (this.fireStick?.id === e.pointerId) this.fireStick = undefined
      if (e.pointerType !== 'touch' && (e.type === 'pointercancel' || !(e.buttons & 1))) this.shots = false
    }
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)
    el.addEventListener('lostpointercapture', release)
    for (const b of el.querySelectorAll<HTMLElement>('[data-trigger]')) {
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault()
        if (!this.active) return
        const action = b.dataset.trigger as Trigger
        if (e.pointerType === 'touch' && (action === 'grenade' || action === 'strike')) {
          if (this.beginOrder(action, e)) el.setPointerCapture(e.pointerId)
        } else this.press(action)
      })
    }
  }

  get stickSize() {
    return clamp(Math.min(innerWidth / 9, innerHeight / 6.2), 43, 75)
  }

  activate(stage: Stage) {
    this.reset()
    this.stage = stage
    this.active = true
  }

  reset() {
    this.haptics.stop()
    this.order = undefined
    this.moveStick = this.fireStick = undefined
    this.shots = this.tap = false
    this.keyAim = undefined
    this.keepAimUntil = 0
    this.down.clear()
    this.triggers.clear()
    this.atPress = undefined
  }

  feedback(b: Battle) {
    if (this.device === 'pad' && this.active) this.haptics.respond(b, this.actuator)
  }

  poll() {
    if (this.padBlocked) return
    let pad: Gamepad | null | undefined
    try {
      pad = navigator.getGamepads?.().find((p) => p?.connected && p.mapping === 'standard' && p.axes.length >= 4)
    } catch {
      // Embedded sites can disallow the gamepad API via Permissions Policy.
      this.padBlocked = true
    }
    this.actuator = pad?.vibrationActuator
    if (!pad) {
      this.leftTilt = this.rightTilt = -1
      if (this.order && !this.order.touch) this.order = undefined
      if (this.device === 'pad') {
        this.device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse'
        if (this.active) this.actions.pause()
      }
      this.padMove = this.padAim = { x: 0, z: 0 }
      this.buttons = []
      return
    }
    const held = pad.buttons.map((b) => b.pressed)
    const tapped = (i: number) => held[i] && !this.buttons[i]
    // Menu navigation always uses the physical left stick or the D-pad.
    const swap = this.active && this.swapPad
    this.leftTilt = Math.min(100, Math.round(100 * Math.hypot(pad.axes[0], pad.axes[1])))
    this.rightTilt = Math.min(100, Math.round(100 * Math.hypot(pad.axes[2], pad.axes[3])))
    const left = stick(pad.axes[0], pad.axes[1], this.threshold),
      right = stick(pad.axes[2], pad.axes[3], this.threshold)
    this.padMove = swap ? right : left
    this.padAim = swap ? left : right
    if (this.padMove.x || this.padMove.z || this.padAim.x || this.padAim.z || held.some(Boolean)) this.device = 'pad'
    if (tapped(9) || tapped(1) || tapped(8)) this.actions.pause()
    else if (this.active) {
      this.direction = 0
      if (tapped(0) || tapped(4)) this.press('roll')
      if (tapped(6)) this.beginOrder('grenade')
      if (this.order && !this.order.touch) {
        if (held[6]) this.aimWithPad(this.order)
        else this.finishOrder(true)
      } else if (tapped(5)) this.press('grenade')
      if (tapped(3)) this.press('strike')
      if (tapped(2)) this.press('reload')
    } else {
      const vertical =
        Number(!!held[13]) - Number(!!held[12]) || (Math.abs(this.padMove.z) > 0.6 ? Math.sign(this.padMove.z) : 0)
      const horizontal =
        Number(!!held[15]) - Number(!!held[14]) || (Math.abs(this.padMove.x) > 0.6 ? Math.sign(this.padMove.x) : 0)
      const dir = vertical || horizontal * 2
      if (tapped(0)) this.actions.activate()
      else if (dir && (this.direction !== dir || performance.now() >= this.repeatIn)) {
        this.actions.cycle(vertical, vertical ? 0 : horizontal)
        this.repeatIn = performance.now() + (this.direction === dir ? 161 : 414)
      }
      this.direction = dir
    }
    this.buttons = held
  }

  private arrow() {
    const key = (code: KeyAction) => Number(this.down.has(code))
    return { x: key('fireRight') - key('fireLeft'), z: key('fireDown') - key('fireUp') }
  }

  private sample(stage: Stage, battle: Battle, arrow: Point) {
    const key = (code: KeyAction) => Number(this.down.has(code))
    const move = { x: key('east') - key('west'), z: key('south') - key('north') }
    const analog = this.device === 'pad'
    const walk = this.moveStick ? unprojectStick(this.moveStick.value) : analog ? unprojectStick(this.padMove) : move
    const direction = this.fireStick
      ? unprojectStick(this.fireStick.value)
      : analog
        ? unprojectStick(this.padAim)
        : arrow
    const mouse = this.device === 'mouse' && !(arrow.x || arrow.z)
    const manual = analog && this.order && !this.order.touch
    const aim = this.assist && !mouse && !manual ? assistShot(direction, battle, this.device === 'keys') : direction
    const target = mouse ? stage.unproject(this.pointer.x, this.pointer.y) : undefined
    return { walk, aim, target, analog, manual }
  }

  private bearing(stage: Stage, action: Trigger) {
    const { walk, aim, target } = this.sample(stage, stage.battle, this.arrow())
    const p = stage.battle.player
    const range = target ? distance(p, target) : FRAG_DEFAULT
    const yaw = target && range > 0.12 ? angle(p, target) : aim.x || aim.z ? Math.atan2(aim.x, aim.z) : p.yaw
    if (action === 'grenade' && !target && this.assist) return assistThrow(yaw, stage.battle, this.device === 'keys')
    if (action === 'roll' && (walk.x || walk.z)) return { yaw: Math.atan2(walk.x, walk.z), range }
    return { yaw, range }
  }

  private press(action: Trigger) {
    this.triggers.add(action)
    if (!this.stage || action === 'reload') return
    const { yaw, range } = this.bearing(this.stage, action)
    this.atPress ??= {}
    if (action === 'grenade') this.atPress.grenade = { yaw, range }
    if (action === 'strike') this.atPress.strikeYaw = yaw
    if (action === 'roll') this.atPress.rollYaw = yaw
  }

  private beginOrder(action: AimOrder['action'], e?: PointerEvent) {
    if (!this.stage || this.order) return false
    const b = this.stage.battle
    if (action === 'strike' ? b.support < b.kit.requiredKills : !b.player.grenades) return false
    if (e) this.device = 'touch'
    this.order = {
      touch: e ? { id: e.pointerId, cx: e.clientX, cy: e.clientY } : undefined,
      action,
      start: b.elapsed,
      ...this.bearing(this.stage, action),
      dragged: false,
      cancel: false,
    }
    return true
  }

  private finishOrder(released: boolean) {
    if (!this.order) return
    const { action, yaw, range, cancel } = this.order
    this.order = undefined
    if (!released || !this.active || cancel) return
    this.triggers.add(action)
    this.atPress ??= {}
    if (action === 'grenade') this.atPress.grenade = { yaw, range }
    else this.atPress.strikeYaw = yaw
  }

  private aimWithPad(order: AimOrder) {
    const { x, z } = unprojectStick(this.padAim)
    const magnitude = Math.hypot(x, z)
    order.cancel = order.dragged && magnitude < 0.09
    if (magnitude < 0.09) return
    order.dragged = true
    order.yaw = Math.atan2(x, z)
    order.range = clamp(magnitude, 0.1, 1) * FRAG_RANGE
  }

  // Tap for a quick throw. Drag away from the button for manual aim,
  // then drag back to cancel. Preserve full reach near the bottom edge.
  private dragOrder(e: PointerEvent, order: AimOrder) {
    if (!order.touch) return
    const { cx, cy } = order.touch
    const dx = e.clientX - cx,
      dy = e.clientY - cy
    const r = Math.hypot(dx, dy)
    order.cancel = order.dragged && r < 8
    if (r < 8) return
    order.dragged = true
    order.yaw = Math.atan2(dx, dy / Math.sin(TILT))
    const available = dy > 0 ? ((innerHeight - cy - 3) * r) / dy : Infinity
    const reach = clamp(available, 16, this.stickSize)
    order.range = clamp((r - 5) / (reach - 5), 0.1, 1) * FRAG_RANGE
  }

  read(stage: Stage, battle: Battle): Command {
    const { walk, aim, target, analog, manual } = this.sample(stage, battle, this.keyAim ?? this.arrow())
    this.keyAim = undefined
    // Allow a thumb to leave the aim stick and tap a button without
    // snapping the throw across the arena in the walking direction.
    const aiming = !!(aim.x || aim.z)
    if (aiming) this.keepAimUntil = battle.elapsed + 0.36
    else if (target) this.keepAimUntil = 0
    const yaw = battle.player.yaw
    const retain = !aiming && battle.elapsed < this.keepAimUntil
    const command = {
      atPress: this.atPress,
      move: walk,
      aim: retain ? { x: Math.sin(yaw), z: Math.cos(yaw) } : aim,
      target,
      fire:
        !manual &&
        (this.shots || this.tap || (aiming && (!analog || this.autoFire)) || (analog && !!this.buttons[7])),
      strike: this.triggers.has('strike'),
      grenade: this.triggers.has('grenade'),
      reload: this.triggers.has('reload'),
      roll: this.triggers.has('roll'),
    }
    this.tap = false
    this.triggers.clear()
    this.atPress = undefined
    stage.aim(target ?? along(battle.player, aim.x || aim.z ? Math.atan2(aim.x, aim.z) : battle.player.yaw, 6))
    return command
  }
}
