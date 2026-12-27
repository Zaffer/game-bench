import { paintTerminal, freight } from './terminal'
import { paintRange, firingLine } from './range'
import { jungle, earth } from './delta'
import { hull, paintDeck } from './deck'
import { paintSummit, ridgeline } from './summit'
import { CanvasTexture, Mesh, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace } from 'three/webgpu'
import type { Level } from '../game/level'
import { Random, TAU } from '../game/math'
import { bakeShadows } from './shadows'
import { paintRoad, cliffs } from './canyon'
import { dockside, paintPort } from './harbor'
import { scrub } from './planting'
import { Kit } from './geometry'
import { boulder } from './scenery'

/** Paint the earth once, at map scale, including tracks and contact shading. */
export function surface(level: Level, fixed: Mesh[]) {
  const winter = level.id === 'summit'
  const port = level.id === 'harbor' || level.id === 'deck'
  const size = Math.max(level.depth, level.width) + (port ? 2 : 42)
  const canvas = document.createElement('canvas')
  const pixels = (canvas.width = canvas.height = 2048)
  // This canvas is a texture generator. The grain pass must read every pixel.
  const c = canvas.getContext('2d', { willReadFrequently: true })!
  const rng = new Random(4477)
  c.scale(pixels / size, pixels / size)
  c.translate(size / 2, size / 2)
  const bounds = size / 2
  const spot = () => rng.range(-bounds, bounds)
  c.fillStyle = '#DCA26A'
  c.fillRect(-bounds, -bounds, size, size)

  function patch(x: number, z: number, w: number, d: number, color: string) {
    const grad = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    grad.addColorStop(0, color)
    grad.addColorStop(1, color.slice(0, 7) + '00')
    c.save()
    c.translate(x, z)
    c.scale(w, d)
    c.fillStyle = grad
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
  if (level.id === 'range') {
    paintRange(c)
  } else if (level.id === 'terminal') {
    paintTerminal(c, level)
  } else if (level.id === 'delta') {
    earth(c)
  } else if (level.id === 'deck') {
    paintDeck(c, level)
  } else if (port) {
    paintPort(c, level)
  } else if (winter) {
    paintSummit(c)
  } else if (level.id === 'canyon') {
    paintRoad(c, level)
  } else {
    for (let i = 0; i < 470; i++) {
      patch(
        spot(),
        spot(),
        rng.range(1, 11),
        rng.range(1, 7),
        rng.pick(['#642f1837', '#ffc88270', '#ffe6ab46', '#9a542d36', '#b14f2014']),
      )
    }
    for (let i = 0; i < 3600; i++) {
      const x = spot(),
        z = spot(),
        radius = rng.range(0.064, 1.963)
      c.fillStyle = rng.pick(['#7e48200d', '#ffeda113', '#7e452209', '#fff3c412'])
      c.beginPath()
      for (let j = 0; j < 8; j++) {
        const t = (TAU * j) / 8
        c.lineTo(x + Math.sin(t) * radius * rng.range(0.4, 1), z + Math.cos(t) * radius * rng.range(0.25, 0.68))
      }
      c.fill()
    }
    // A weathered service road running north through the site.
    function road(x: number, z: number, yaw: number, length: number) {
      c.save()
      c.translate(x, z)
      c.rotate(yaw)
      c.fillStyle = '#70493238'
      c.fillRect(-3.7, 0, 7.4, length)
      c.fillStyle = '#563e384f'
      c.fillRect(-3.3, 0, 6.6, length)
      for (const side of [-1, 1]) {
        c.fillStyle = '#ffe6a6a0'
        c.fillRect(side * 3.15, 0, 0.11, length)
        for (let i = 0; i < 750; i++) {
          c.fillStyle = rng.pick(['#68351b1a', '#ffd48c63', '#ffc78149'])
          c.fillRect(side * rng.range(2.8, 3.9), rng.range(0, length), rng.range(0.04, 0.45), rng.range(0.02, 0.55))
        }
      }
      for (let i = 0; i < length; i += 3.4) {
        c.fillStyle = '#ffe49988'
        c.fillRect(-0.076, i, 0.152, 1.7)
      }
      c.restore()
    }
    road(-1.2, 8, 0.094, 25)
    road(-19, -0.6, -1.63, 35)
    function track(x: number, z: number, yaw: number, length: number, curve: number) {
      c.save()
      c.translate(x, z)
      c.rotate(yaw)
      for (let i = 0; i < length; i += 0.218) {
        c.rotate(curve * 0.218)
        for (const side of [-1, 1]) {
          c.fillStyle = '#4a261b20'
          c.fillRect(side * 1.166 - 0.212, 0, 0.424, 0.222)
          if (rng.next() > 0.09) {
            c.fillStyle = '#54281937'
            c.fillRect(side * 1.166 - 0.22, 0, 0.44, 0.085)
            c.fillStyle = '#ffe3a61f'
            c.fillRect(side * 1.166 - 0.223, 0.133, 0.446, 0.058)
          }
        }
        c.translate(0, 0.218)
      }
      c.restore()
    }
    track(-0.7, 9, 0.105, 19, 0.001)
    track(13, -1, 1.503, 31, 0.004)
    track(-12.3, 9, -1.426, 21, 0.105)
    track(7, -22, 0.08, 23, 0.001)
    track(-16, -6, -0.074, 26, -0.016)
    track(10.24, 18.75, -0.22, 13, -0.012)
    // Mark the approach to the checkpoint. Distress the paint with short chips.
    c.save()
    c.translate(-1.762, 16.572)
    c.rotate(0.094)
    c.fillStyle = '#ffe4a593'
    c.fillRect(-3.06, 0, 6.12, 0.254)
    for (let i = -2; i <= 2; i++) {
      c.save()
      c.translate(i * 0.851, 0.698)
      c.rotate(0.554)
      c.fillRect(-0.179, -0.351, 0.358, 0.702)
      c.restore()
    }
    c.fillStyle = '#98704e91'
    for (let i = 0; i < 145; i++)
      c.fillRect(rng.range(-3.25, 3.25), rng.range(-0.055, 1.027), rng.range(0.017, 0.179), 0.028)
    c.restore()
  }
  // Landing pad
  if (level.id !== 'range') {
    c.save()
    c.translate(level.extract.x, level.extract.z)
    c.fillStyle = '#5146448e'
    c.fillRect(-4.5, -4.5, 9, 9)
    c.strokeStyle = '#ffecb788'
    c.lineWidth = 0.174
    c.beginPath()
    c.arc(0, 0, 3.33, 0, TAU)
    c.stroke()
    c.fillStyle = '#ffecb78f'
    for (const side of [-1, 1]) c.fillRect(side * 1.115 - 0.247, -1.742, 0.494, 3.484)
    c.fillRect(-1.25, -0.242, 2.5, 0.484)
    c.restore()
  }
  // Dirt over the pavement and gravel exposed by wind
  for (let i = 0; !port && !winter && level.id !== 'terminal' && i < 33000; i++) {
    const x = spot(),
      z = spot()
    c.fillStyle = rng.pick(['#7e482030', '#ffeda529', '#763a2027', '#fff3c434'])
    c.fillRect(x, z, rng.range(0.022, 0.25), rng.range(0.027, 0.097))
  }
  for (const b of level.cover) {
    if (b.kind === 'plate') continue
    if (b.kind === 'carrier' || b.kind === 'tank' || b.kind === 'engine' || b.kind === 'railgun') continue
    patch(
      b.x,
      b.z,
      b.w * 0.74 + 1.2,
      b.d * 0.74 + 1.2,
      port || winter || level.id === 'terminal' ? '#12182ca1' : '#572a1c86',
    )
    patch(
      b.x,
      b.z,
      b.w * 0.72 + 0.3,
      b.d * 0.72 + 0.3,
      port || winter || level.id === 'terminal' ? '#0b1835af' : '#38241db6',
    )
  }
  if (fixed.length) bakeShadows(c, fixed)
  const img = c.getImageData(0, 0, pixels, pixels)
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rng.next() + rng.next() - 1) * 18
    img.data[i] += n
    img.data[i + 1] += n
    img.data[i + 2] += n
  }
  c.putImageData(img, 0, 0)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  const floor = new Mesh(new PlaneGeometry(size, size), new MeshLambertMaterial({ map: texture }))
  if (port) floor.scale.set((level.width + 0.35) / size, (level.depth + 0.35) / size, 1)
  if (port) {
    const sx = (level.width + 0.35) / size,
      sy = (level.depth + 0.35) / size
    texture.repeat.set(sx, sy)
    texture.offset.set((1 - sx) / 2, (1 - sy) / 2)
  }
  floor.rotation.x = -Math.PI / 2
  return floor
}

function grass(k: Kit, rng: Random, height: number) {
  for (let i = 0; i < 11; i++) {
    const x = rng.range(-0.24, 0.24),
      z = rng.range(-0.24, 0.24)
    const tip = height * rng.range(0.48, 1)
    const color = rng.pick([0x958048, 0xb68143, 0x8c814d, 0xc59741, 0xe9bc5b])
    k.face([x - 0.062, -0.036, z], [x + 0.062, -0.036, z], [x * 2.65, tip, z * 2.68], color)
    k.face([x + 0.062, -0.036, z], [x - 0.062, -0.036, z], [x * 2.65, tip, z * 2.68], color)
  }
}

function perimeter(k: Kit, length: number) {
  const n = Math.ceil(length / 3.4)
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) * length) / n - length * 0.5
    const w = length / n - 0.079
    k.box(x, 0.232, 0, w, 0.451, 0.814, 0x887463, 0.087, 0.97)
    k.box(x, 0.774, 0, w, 0.823, 0.534, 0xb09a7e, 0.062, 0.797)
    for (const s of [-1, 1]) {
      k.box(x + w * s * 0.31, 1.197, 0, 0.282, 0.035, 0.403, 0x383538)
      k.box(x + w * s * 0.214, 1.197, 0, 0.274, 0.035, 0.403, 0xf8b02b)
    }
  }
}

export function dressing(level: Level) {
  if (level.id === 'harbor') return dockside(level)
  if (level.id === 'deck') return hull(level)
  const rng = new Random(713)
  const k = new Kit()
  const w = level.width / 2,
    d = level.depth / 2
  for (const s of [-1, 1]) {
    k.transform([0, 0, s * (d + 0.42)], [0, 0, 0], () => perimeter(k, level.width))
    if (level.id !== 'terminal')
      k.transform([s * (w + 0.42), 0, 0], [0, Math.PI / 2, 0], () => perimeter(k, level.depth + 0.5))
  }
  if (level.id === 'terminal') {
    freight(k, level, rng)
    return k.build()
  }
  if (level.id === 'range') firingLine(k)
  if (level.id === 'delta') {
    jungle(k, level, rng)
    return k.build()
  }
  if (level.id === 'summit') {
    ridgeline(k, rng, level)
    return k.build()
  }
  if (level.id === 'canyon') cliffs(k, level, rng)
  for (let i = 0; i < 140; i++) {
    const x = rng.range(-w - 12, w + 12),
      z = rng.range(-d - 12, d + 12)
    if (Math.abs(x) < w + 3 && Math.abs(z) < d + 3) continue
    const size = rng.range(1.4, 5.34)
    k.transform([x, 0, z], [0, rng.range(0, 5), 0], () => boulder(k, rng, size, size * 0.876, size * 0.531))
  }
  for (let i = 0; i < 170; i++) {
    const x = rng.range(-w - 5, w + 5),
      z = rng.range(-d - 5, d + 5)
    if (level.id === 'range' ? Math.abs(x) < w + 1 && Math.abs(z) < d + 1 : Math.abs(x) < 4.56 && (z > 4 || z < -15))
      continue
    k.transform([x, 0, z], [0, rng.range(-0.6, 0.6), 0], () => {
      if (rng.next() < 0.51) grass(k, rng, rng.range(0.18, 0.51))
      for (let j = 0; j < 5; j++) {
        const r = rng.range(0.035, 0.128)
        k.drum(
          rng.range(-0.9, 0.9),
          0.025,
          rng.range(-0.67, 0.67),
          r,
          r * 0.911,
          rng.pick([0x916147, 0xb4885a, 0xb48254, 0xd8ad6f]),
          5,
          0.73,
        )
      }
    })
  }
  for (const b of level.cover) {
    if (b.kind === 'palm' || b.kind === 'rock') {
      for (let i = 0; i < 4; i++) {
        const a = (i * TAU) / 4 + rng.range(-0.4, 0.4)
        k.transform([b.x + Math.cos(a) * b.w * 0.483, 0, b.z + Math.sin(a) * b.d * 0.434], [0, a, 0], () =>
          scrub(k, rng, rng.range(0.46, 0.891)),
        )
      }
    }
  }
  return k.build()
}
