import { EXTRACT_RADIUS } from '../game/battle'
import type { Battle, Enemy } from '../game/battle'
import type { Point } from '../game/math'
import { clamp, distance, TAU } from '../game/math'
import type { Level } from '../game/level'
import { bank, stream, bridges, bridgeWidth } from '../game/river'
import { TRACK } from '../game/train'
import { fragPath, healthPath } from './icons'

export const contact = (p: Point, e: Enemy) => e.awake || distance(p, e) <= 13

const gold = '#ffd259',
  white = '#fff5d7',
  ink = '#0d1c21',
  aqua = '#6de7e6'
const width = 540
const half = width / 2
export const trailColor = '#82f3ff'
const scaleFor = (level: Level) => (width - 63) / Math.max(level.width, level.depth)

export function chartPoint(level: Level, x: number, z: number) {
  return {
    x: clamp(x, 1 - level.width / 2, level.width / 2 - 1),
    z: clamp(z, 1 - level.depth / 2, level.depth / 2 - 1),
  }
}

export function locate(canvas: HTMLCanvasElement, level: Level, e: MouseEvent) {
  const r = canvas.getBoundingClientRect()
  const s = (r.width / width) * scaleFor(level)
  return chartPoint(level, (e.clientX - r.left - r.width / 2) / s, (e.clientY - r.top - r.height / 2) / s)
}

/** The chart and radar are both north-up and share the same contact rules.
 * Draw in map metres, scaling unit symbols separately so they stay legible. */
export function chart(canvas: HTMLCanvasElement, b: Battle, cursor?: Point) {
  const ctx = canvas.getContext('2d')!
  const { width: w, depth: d, assignment: order } = b.level
  const s = scaleFor(b.level)
  const p = b.player
  canvas.width = canvas.height = width * 2
  ctx.scale(2, 2)
  ctx.translate(half, half)

  const rect = (x: number, z: number, w: number, d: number, color: string) => {
    ctx.fillStyle = color
    ctx.fillRect(x - w / 2, z - d / 2, w, d)
  }
  const ring = (x: number, z: number, r: number, fill: string, line = '', stroke = 1, portion = 1) => {
    ctx.beginPath()
    ctx.arc(x, z, r, -Math.PI / 2, TAU * portion - Math.PI / 2)
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill()
    }
    if (line) {
      ctx.lineWidth = stroke
      ctx.strokeStyle = line
      ctx.stroke()
    }
  }
  const path = (points: number[][], color: string, stroke = 0) => {
    ctx.beginPath()
    for (const [x, z] of points) ctx.lineTo(x, z)
    if (stroke) {
      ctx.strokeStyle = color
      ctx.lineWidth = stroke
      ctx.stroke()
    } else {
      ctx.closePath()
      ctx.fillStyle = color
      ctx.fill()
    }
  }
  const symbol = (p: Point, draw: () => void) => {
    ctx.save()
    ctx.translate(p.x * s, p.z * s)
    draw()
    ctx.restore()
  }
  const text = (label: string, x: number, y: number, color: string, size = 15) => {
    ctx.font = size + 'px "JetBrains Mono", monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = color
    ctx.fillText(label, x, y)
  }
  const a = (w * s) / 2,
    h = (d * s) / 2
  rect(0, 0, width, width, '#0d181c')
  // Fine mask outside the playable perimeter.
  ctx.save()
  ctx.rotate(-0.72)
  for (let y = -384; y < 385; y += 9) rect(0, y, 792, 1, '#6f9a9c22')
  ctx.restore()
  rect(0, 0, 2 * a, 2 * h, '#1e3739')

  if (order.kind === 'rescue') {
    const banks = [-1, 1].map((side) =>
      Array.from({ length: 151 }, (_, i) => {
        const x = w * (i / 150 - 0.5)
        return [x * s, (stream(x) + side * bank(x)) * s]
      }),
    )
    path([...banks[0], ...banks[1].reverse()], '#174f65')
    for (const edge of banks) path(edge, '#59acc58f', 1.8)
    for (const x of bridges) {
      rect(x * s, stream(x) * s, bridgeWidth * s, 6.75 * s, '#857552')
      for (let i = -6; i <= 6; i++) rect(x * s, (stream(x) + i * 0.5) * s, bridgeWidth * s, 1, '#242f30')
    }
  } else if (order.kind === 'escort') {
    rect(0, 0, 8.04 * s, d * s, '#354444')
    for (let z = -d / 2 + 2; z < d / 2; z += 3.33) rect(0, z * s, 2, 1.3 * s, '#edc6738c')
    for (const x of [-3.82, 3.82]) rect(x * s, 0, 2, d * s, '#edc67365')
  } else if (order.kind === 'train') {
    for (let x = -w / 2 + 0.54; x < w / 2; x += 0.92) rect(x * s, TRACK * s, 2, s * 3.18, '#617578')
    for (const z of [-1, 1]) rect(0, (TRACK + z) * s, w * s, 2, '#adc1b3')
  }

  const cols = Math.round(w / 9),
    rows = Math.round(d / 9)
  for (let i = 0; i < cols; i++)
    text(String.fromCharCode(65 + i), a * (((i + 0.5) / cols) * 2 - 1), -h - 15, '#7d9c9b', 14)
  for (let i = 0; i < rows; i++) text(String(i + 1), -a - 15, h * (((i + 0.5) / rows) * 2 - 1), '#7d9c9b', 14)
  for (let i = 0; i <= cols * 4; i++) rect(a * (i / (2 * cols) - 1), 0, 1, h * 2, i % 4 ? '#a8dcd20b' : '#b5ebdf48')
  for (let i = 0; i <= rows * 4; i++) rect(0, h * (i / (2 * rows) - 1), a * 2, 1, i % 4 ? '#a8dcd20b' : '#b5ebdf48')
  for (const x of [-1, 1])
    for (const y of [-1, 1]) {
      path(
        [
          [(a - 12) * x, h * y],
          [a * x, h * y],
          [a * x, (h - 12) * y],
        ],
        '#b1cbc3',
        2,
      )
    }
  path(
    [
      [238, -214],
      [249, -245],
      [260, -214],
      [249, -221],
    ],
    white,
  )
  text('N', 249, -256, white, 16)
  const scale = 5 * s
  path(
    [
      [251 - scale, 248],
      [251 - scale, 255],
      [251, 255],
      [251, 248],
    ],
    '#afccc6',
    2,
  )
  text('5 M', 251 - scale / 2, 237, '#afccc6', 13)

  for (const c of b.level.cover) {
    if (c.hp <= 0) continue
    const cw = c.w * s,
      ch = c.d * s
    symbol(c, () => {
      switch (c.kind) {
        case 'pine':
        case 'palm':
          ring(0, 0, s * 0.83, '#426053', '#77937b', 1)
          ring(0, 0, s * 0.312, '#afbf92')
          break
        case 'barrel':
          rect(0, 0, cw, cw, '#e5884b')
          rect(0, 0, cw * 0.55, cw * 0.55, ink)
          break
        case 'rock':
          ctx.scale(cw, ch)
          path(
            [
              [-0.5, -0.25],
              [-0.32, -0.5],
              [0.29, -0.5],
              [0.5, -0.24],
              [0.45, 0.31],
              [0.18, 0.5],
              [-0.33, 0.49],
              [-0.5, 0.27],
            ],
            '#6d837e',
          )
          break
        case 'crate':
          rect(0, 0, cw, ch, '#d2ac72')
          for (const side of [-1, 1])
            path(
              [
                [-cw * 0.38, side * ch * 0.38],
                [cw * 0.38, -side * ch * 0.38],
              ],
              '#605241',
              1.7,
            )
          break
        default: {
          const vehicle = c.kind === 'tank' || c.kind === 'railgun' || c.kind === 'gate'
          const friendly = c.kind === 'carrier'
          rect(0, 0, cw, ch, vehicle ? '#f78056' : friendly ? aqua : '#9db1a9')
          rect(0, 0, cw - 3, ch - 3, vehicle ? '#853f34' : friendly ? '#31616c' : '#526765')
          if (c.kind === 'hut') {
            rect(0, 0, cw * 0.88, 2, '#a9bcb2')
            rect(0, 0, 2, ch * 0.85, '#a9bcb2')
          } else if (c.kind === 'container' || c.kind === 'wreck') {
            if (cw > ch) ctx.rotate(Math.PI / 2)
            const edge = Math.max(cw, ch) / 2
            for (let y = 6 - edge; y < edge - 3; y += 6) rect(0, y, Math.min(cw, ch) - 6, 1.7, '#788e89')
          } else if (c.kind === 'truck' || friendly) rect(0, -ch * 0.253, cw * 0.73, ch * 0.24, '#b2cdc3')
          if (c.kind === 'tank') rect(0, -ch * 0.46, cw * 0.73, 5, gold)
        }
      }
    })
  }

  const pad = b.level.extract
  if (!b.waves || b.exfil)
    symbol(pad, () => {
      if (!b.exfil) ctx.setLineDash([5, 4])
      ring(0, 0, s * EXTRACT_RADIUS, '#61ece725', aqua, b.exfil ? 3 : 2)
      ctx.setLineDash([])
      text('H', 0, 1, aqua, 24)
    })
  for (const m of b.orders.markers)
    symbol(m, () => {
      if (m.radius) {
        ring(0, 0, m.radius * s, '#ffd44b26', gold, 1.6)
        if (m.progress) ring(0, 0, m.radius * s, '', gold, 5, m.progress)
      }
      ctx.rotate(Math.PI / 4)
      rect(0, 0, 26, 26, gold)
      rect(0, 0, 21.5, 21.5, ink)
      ctx.rotate(-Math.PI / 4)
      text(m.id, 0, 1, white, 18)
      if (!m.radius && m.progress < 1) {
        rect(0, 23, 40, 6, ink)
        rect(18 * (m.progress - 1), 23, 36 * m.progress, 3, gold)
      }
    })
  for (const r of b.patrol?.team ?? [])
    if (r.progress === 1)
      symbol(r, () => {
        path(
          [
            [-8, -4],
            [0, 3],
            [8, -4],
          ],
          ink,
          7,
        )
        path(
          [
            [-8, -4],
            [0, 3],
            [8, -4],
          ],
          aqua,
          4,
        )
      })
  for (const c of b.supplies)
    symbol(c, () => {
      const aid = c.kind === 'medkit',
        color = aid ? '#a3ff9c' : gold
      ring(0, 0, 11, ink, color, 1.6)
      ctx.scale(0.744, 0.744)
      ctx.translate(-12, -12)
      ctx.fillStyle = color
      ctx.fill(new Path2D(aid ? healthPath : fragPath))
    })
  for (const e of b.enemies)
    if (contact(p, e))
      symbol(e, () => {
        ring(0, 0, 6, '#ff6250', '#481d21', 1.6)
        if (e.role === 'heavy') ring(0, 0, 8.7, '', '#ff7e64', 1.65)
        if (e.warning) {
          ctx.rotate(Math.PI - e.yaw)
          path(
            [
              [0, 0],
              [0, -distance(p, e) * s],
            ],
            '#ff5f5194',
            2,
          )
        }
      })
  for (const m of b.salvos ?? []) ring(m.x * s, m.z * s, m.radius * s, '#fc594f57', '#ff6955', 2)
  const end = b.trail.at(-1)
  if (end) {
    const line = [p, ...b.trail].map((pt) => [pt.x * s, pt.z * s])
    path(line, '#061c2291', 5.8)
    ctx.setLineDash([7, 4])
    path(line, trailColor, 3.1)
    ctx.setLineDash([])
    symbol(end, () => {
      ring(0, 0, 12.5, '', ink, 5)
      ring(0, 0, 12.5, '', trailColor, 3)
      ring(0, 0, 4.4, trailColor, ink, 2)
    })
  }
  symbol(p, () => {
    ctx.rotate(Math.PI - p.yaw)
    const arrow = [
      [0, -17],
      [11, 11],
      [0, 7],
      [-11, 11],
      [0, -17],
    ]
    ring(0, 0, 20, '#fff5d732', white, 1.36)
    path(arrow, ink, 5)
    path(arrow, white)
  })
  if (cursor)
    symbol(cursor, () => {
      ring(0, 0, 15, '#ff912038', '#ff8f31', 2)
      for (let i = 0; i < 4; i++) {
        rect(0, -13, 6, 17, ink)
        rect(0, -13, 2.9, 14, '#ff9b37')
        ctx.rotate(Math.PI / 2)
      }
    })
}
