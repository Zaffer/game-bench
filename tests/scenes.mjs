import { operations, SURVIVAL } from '../src/game/level.ts'
import { harness } from './harness.mjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const { browser, url, close } = await harness()
const errors = []
try {
  const dir = 'test-results/' + (process.env.RUN || 'scenes')
  const [width, height] = (process.env.VIEW || '960x640').split('x').map(Number)
  await mkdir(dir, { recursive: true })
  const page = await browser.newPage({ viewport: { width, height } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 260))
    if (m.type() === 'warning') console.log(m.text().slice(0, 290))
  })
  await page.goto(url + 'tests/scenes.html' + (process.env.HIGH ? '?high' : ''))
  const args = process.argv.slice(2)
  const fixtures = [
    'practice-0',
    'jet-' + SURVIVAL,
    'fall290-' + SURVIVAL,
    'fall590-' + SURVIVAL,
    'supply-' + SURVIVAL,
    'supply-3',
    'tank-3',
    'artillery-3',
    'rear-3',
    'uplink-1',
    'river-4',
    'rescue-4',
    'boarding-4',
    'train-5',
    'engine-5',
    'damage-5',
    'palm-0',
    'threat-0',
    'cursor-0',
    'close-0',
    'smoke49-3',
    ...operations.map((_, i) => 'exfil-' + i),
  ]
  for (const spec of args.length ? args : fixtures) {
    const [id, index] = spec.split('-')
    await page.evaluate(([id, index]) => window.scene(id, index), [id, Number(index)])
    console.log(spec, await page.locator('#battlefield').getAttribute('data-backend'))
    if (id === 'cursor' || id === 'threat' || id === 'close') await page.waitForTimeout(155)
    if (width === 960 && height === 640) {
      if (id === 'threat') {
        assert.equal(await page.locator('.map.overlap,.points.overlap').count(), 2)
        assert.equal(await page.locator('.brief.overlap').count(), 0)
      }
      if (id === 'cursor') assert.equal(await page.locator('.brief.overlap').count(), 1)
      if (id === 'close') {
        const masks = await page
          .locator('.brief,.comms,.vitals,.mag')
          .evaluateAll((panels) =>
            panels.map((p) => [
              getComputedStyle(p).opacity,
              getComputedStyle(p).maskImage.startsWith('radial-gradient'),
            ]),
          )
        assert.deepEqual(
          masks,
          Array.from({ length: 4 }, () => ['1', true]),
        )
      }
      if (id === 'palm') assert.equal(await page.locator('.map.overlap,.points.overlap').count(), 0)
    }
    await page.screenshot({ path: dir + '/' + spec + '.png' })
  }
} finally {
  await close()
  assert.deepEqual(errors, [])
}
