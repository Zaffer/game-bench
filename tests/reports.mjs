// Simulate the last instant in the landing circle to check the real
// debrief UI and record transitions. tests/field.mjs runs full battles.
import { harness } from './harness.mjs'
import { mkdir } from 'node:fs/promises'
import { missions } from '../src/game/level.ts'
import assert from 'node:assert/strict'
const { browser, url, close } = await harness()
const errors = []
try {
  const dir = 'test-results/reports'
  await mkdir(dir, { recursive: true })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.setDefaultTimeout(14000)
  page.on('pageerror', (e) => errors.push(e.message))
  const click = (name) => page.locator('[data-action="' + name + '"]:visible').click()
  await page.goto(url)
  const boot = async (data) => {
    if (data) {
      await page.evaluate((data) => localStorage.setItem('dustline.v1', JSON.stringify(data)), data)
      await page.reload()
    }
    await page.waitForSelector('[data-backend]', { state: 'attached' })
    await page.evaluate(async () => {
      const path = performance.getEntriesByType('resource').find((r) => r.name.includes('/src/input.ts')).name
      const { Input } = await import(path)
      const read = Input.prototype.read
      Input.prototype.read = function (stage, b) {
        window.battle = b
        window.outfit = stage.outfit
        return read.call(this, stage, b)
      }
    })
  }
  const finish = async (won = true) => {
    await page.waitForFunction(() => window.battle?.state === 'active')
    await page.evaluate((won) => {
      const b = window.battle
      b.elapsed = 30.61
      b.kills = 19
      b.shots = 126
      b.hits = 76
      b.award(11950)
      if (!won) b.hurt(1000, 0)
      else {
        b.exfil = true
        Object.assign(b.player, b.level.extract)
        b.extraction = b.extractionTime - 0.002
      }
    }, won)
    if (won) {
      await page.waitForSelector('.airborne')
      await page.keyboard.press('Escape')
    }
    await page.waitForSelector('.result')
    await page.waitForFunction(() =>
      [...document.querySelectorAll('.result img')].every((img) => img.naturalWidth > 0),
    )
    await page.waitForTimeout(480)
  }
  const snap = async (name) => {
    await page.mouse.move(2, 2)
    await page.screenshot({ path: dir + '/' + name + '.png' })
    const size = await page
      .locator('.result')
      .evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight])
    console.log(name, size)
    assert.deepEqual(size, [0, 0])
  }
  await boot()
  await click('deploy')
  await finish()
  await snap('won')
  assert.equal(await page.locator('.unlock').count(), 1)
  await click('issue-canopy')
  await snap('worn')
  await click('launch-1')
  await finish(false)
  assert.equal(await page.evaluate(() => window.outfit), 'canopy')
  await snap('lost')
  const ids = missions.map((fn) => fn().id)
  const earned = (n) => Object.fromEntries(ids.slice(0, n).map((id) => [id, 13600]))
  const mission = missions.length - 1
  await boot({ mission, records: earned(mission) })
  await click('deploy')
  await finish()
  assert.equal(await page.locator('.result h2').textContent(), 'Campaign complete')
  assert.equal(await page.locator('.unlock').count(), 2)
  for (const [width, height] of [
    [1280, 720],
    [1024, 768],
    [844, 390],
    [667, 375],
    [390, 844],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height })
    await snap('campaign-' + width)
  }
  await page.setViewportSize({ width: 1280, height: 720 })
  await boot({
    mission,
    mode: 'veteran',
    records: earned(ids.length),
    fastest: Object.fromEntries(ids.map((id) => [id, 27])),
    veteran: Object.fromEntries(ids.slice(0, mission).map((id) => [id, true])),
  })
  await click('deploy')
  await finish()
  await snap('honor')
  assert.equal(await page.locator('.result h2').textContent(), 'All stars earned')
  await click('issue-honor')
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('dustline.v1')).outfit), 'honor')
  assert.deepEqual(errors, [])
  console.log('PASS mission rewards, next deployment, defeat, campaign and every star')
} finally {
  await close()
}
