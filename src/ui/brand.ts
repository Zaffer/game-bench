import { Random, TAU } from '../game/math'

/** Print the title at twice layout resolution, with worn edges and ink loss. */
export async function printTitle(canvas: HTMLCanvasElement) {
  await document.fonts.load('400 224px Anton', 'DUSTLINE')
  const ctx = canvas.getContext('2d')!
  const rng = new Random(37143)
  const font = '400 224px Anton'
  ctx.font = font
  const m = ctx.measureText('DUSTLINE')
  const h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent
  canvas.width = Math.ceil(m.width + h * 0.138 + 8)
  canvas.height = Math.ceil(h + 6)
  ctx.font = font
  ctx.transform(1, 0, -0.13, 1, 4 + h * 0.13, 0)
  ctx.fillStyle = '#fff2d6'
  ctx.fillText('DUSTLINE', 0, m.actualBoundingBoxAscent + 3)
  ctx.resetTransform()
  ctx.globalCompositeOperation = 'destination-out'
  ctx.fillStyle = '#000'
  const speck = (x: number, y: number, r: number) => {
    ctx.beginPath()
    for (let j = 0; j < 6; j++) {
      const t = (j * TAU) / 6
      ctx.lineTo(x + Math.cos(t) * rng.range(0.51, 1.4) * r, y + Math.sin(t) * rng.range(0.42, 1.1) * r)
    }
    ctx.fill()
  }
  for (let i = 0; i < 12500; i++) {
    ctx.globalAlpha = rng.range(0.19, 0.97)
    const x = rng.range(0, canvas.width),
      y = rng.range(0, h)
    speck(x, y, rng.range(0.15, 0.943))
    if (i < 430) {
      const scale = rng.range(1.4, 4.5)
      speck(x, y, scale * 0.69)
      for (let n = 0; n < 19; n++) {
        const ox = rng.range(-scale, scale) * 3.32
        speck(x + ox, y + rng.range(-scale, scale) - ox * 0.36, rng.range(0.24, 1.54))
      }
    }
    if (i < 390) speck(x, rng.pick([3, h + 3]), rng.range(0.45, 2.332))
  }
  canvas.classList.add('printed')
}
