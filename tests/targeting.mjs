import { harness } from './harness.mjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

const { browser, url, close } = await harness()
const errors = []
try {
  const folder = 'test-results/targeting'
  await mkdir(folder, { recursive: true })
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  page.on('pageerror', (e) => errors.push(e.message))
  const client = await page.context().newCDPSession(page)
  page.setDefaultTimeout(7000)
  await page.goto(url)
  await page.waitForSelector('[data-backend]', { state: 'attached', timeout: 12000 })
  await page.evaluate(async () => {
    const path = performance.getEntriesByType('resource').find((r) => r.name.includes('/src/input.ts')).name
    const { Input } = await import(path)
    const read = Input.prototype.read
    Input.prototype.read = function (stage, b) {
      if (!window.battle) {
        window.battle = b
        window.input = this
        // Isolate touch handling. Keep the operator still during targeting.
        for (const e of b.enemies) e.hp = 0
        b.support = b.kit.requiredKills
      }
      return read.call(this, stage, b)
    }
  })
  await page.locator('[data-action=deploy]').tap()
  await page.waitForFunction(() => window.battle?.elapsed > 0.15)
  const send = (type, x, y) =>
    client.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: x === undefined ? [] : [{ id: 1, x, y }],
    })
  const start = async (key) => {
    const box = await page.locator('[data-trigger="' + key + '"]').boundingBox()
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2
    await send('touchStart', x, y)
    return (dx, dy) => send('touchMove', x + dx, y + dy)
  }
  const shot = async (name) => {
    await page.waitForTimeout(144)
    await page.screenshot({ path: folder + '/' + name + '.png' })
  }
  const release = () => send('touchEnd')
  const move = await start('grenade')
  await move(0, -27)
  await page.waitForFunction(() => window.input.order?.dragged)
  const range = await page.evaluate(() => window.input.order.range)
  assert.ok(range > 4 && range < 7)
  await shot('frag')
  assert.equal(await page.evaluate(() => window.battle.player.grenades), 3)
  await release()
  await page.waitForFunction(() => window.battle.player.grenades === 2)
  const frag = await page.evaluate(() => window.battle.grenades[0])
  assert.ok(Math.abs(frag.from.z - frag.to.z - range) < 0.02)
  assert.ok(Math.abs(frag.from.x - frag.to.x) < 0.02)
  await page.waitForTimeout(751)
  const aim = await start('grenade')
  await aim(41, -23)
  await aim(0, 0)
  await page.waitForFunction(() => window.input.order?.cancel)
  await shot('cancel')
  await release()
  await page.waitForTimeout(195)
  assert.equal(
    await page.evaluate(() => window.battle.player.grenades),
    2,
    'Cancelling the gesture should preserve the frag',
  )
  await page.setViewportSize({ width: 844, height: 390 })
  const strike = await start('strike')
  await strike(58, -17)
  await page.waitForFunction(() => window.input.order?.dragged)
  await shot('strike')
  await send('touchCancel')
  await page.waitForTimeout(141)
  assert.equal(await page.evaluate(() => window.battle.support), 7, 'System gesture should never spend an airstrike')
  const jet = await start('strike')
  await jet(-52, 0)
  await page.waitForFunction(() => window.input.order?.dragged)
  await release()
  await page.waitForFunction(() => window.battle.strike)
  const yaw = await page.evaluate(() => window.battle.strike.yaw)
  assert.ok(Math.abs(yaw + Math.PI / 2) < 0.01, 'Airstrike should fly west')
  assert.equal(await page.evaluate(() => window.battle.support), 0)
  assert.deepEqual(errors, [])
  console.log('PASS manual range', range.toFixed(2), 'm, cancel, system interruption and westbound strike')
} finally {
  await close()
}
