// Time reinforcement spikes separately from frame presentation. Each set
// introduces sixteen soldiers, then clears them all in two bursts.
import { harness } from './harness.mjs'
import assert from 'node:assert/strict'

const { browser, url, close } = await harness()
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 640 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(url + 'tests/scenes.html')
  const stats = await page.evaluate(async () => {
    const { Battle } = await import('/src/game/battle.ts')
    const { flightDeck } = await import('/src/game/level.ts')
    const { Stage } = await import('/src/view/stage.ts')
    const b = new Battle(flightDeck())
    b.player.z = 0
    const stage = new Stage(document.querySelector('#battlefield'), b, { pixelRatio: 1, shadows: 0, msaa: false })
    await stage.init()
    const timings = [],
      frames = []
    const measure = () => {
      const { geometries, textures, total } = stage.renderer.info.memory
      return { geometries, textures, kb: Math.round(total / 1024), calls: stage.renderer.info.render.drawCalls }
    }
    const tick = async () => {
      await new Promise(requestAnimationFrame)
      b.elapsed += 0.1
      const t = performance.now()
      stage.render(0.1)
      return performance.now() - t
    }
    let peak, settled
    for (let wave = 0; wave < 24; wave++) {
      const roles = ['rusher', 'heavy', 'sniper', 'rifle']
      for (let i = 0; i < 16; i++) {
        const x = ((i % 4) - 1.5) * 3.8,
          z = (Math.floor(i / 4) - 1.5) * 3.9
        b.spawn({ x, z }, roles[(i + wave) % roles.length], true)
      }
      timings.push(await tick())
      if (wave === 1) peak = measure()
      frames.push(await tick())
      for (let i = 0; i < 2; i++) {
        for (const e of b.enemies.splice(0, 8)) {
          e.hp = 0
          e.impact = { time: b.elapsed, yaw: e.yaw + Math.PI, force: 0.9 }
        }
        frames.push(await tick())
      }
      for (let n = 0; n < 9; n++) frames.push(await tick())
      if (wave === 1) settled = measure()
    }
    const samples = (values) => {
      const measured = values.slice(2).sort((a, b) => a - b)
      const quantile = (q) => +measured[Math.floor(q * measured.length)].toFixed(2)
      return { median: quantile(0.5), p90: quantile(0.9) }
    }
    return { spawnMs: samples(timings), renderMs: samples(frames), peak, settled, final: measure() }
  })
  console.log(JSON.stringify(stats))
  assert.deepEqual(errors, [])
  assert.equal(stats.settled.geometries, stats.final.geometries)
  assert.equal(stats.settled.calls, stats.final.calls)
  assert.ok(stats.final.kb - stats.settled.kb < 256)
} finally {
  await close()
}
