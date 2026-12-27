import assert from 'node:assert/strict'
import { harness } from './harness.mjs'
import { mkdir } from 'node:fs/promises'

const { browser, url, close } = await harness()
const device = process.argv[3] || 'mouse'
const touch = device === 'touch'
const [width, height] = (process.argv[4] || (touch ? '844x390' : '960x640')).split('x').map(Number)
const dir = 'test-results/range' + (device === 'mouse' ? '' : '-' + device + '-' + width)
await mkdir(dir, { recursive: true })
const errors = []
try {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch })
  const client = await page.context().newCDPSession(page)
  if (device === 'pad')
    await page.addInitScript(() => {
      window.testPad = {
        connected: true,
        mapping: 'standard',
        axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
      }
      Object.defineProperty(navigator, 'getGamepads', { value: () => [window.testPad] })
    })
  const action = (k) => page.locator('[data-action="' + k + '"]:visible')
  const shot = (k) => page.screenshot({ path: dir + '/' + k + '.png' })
  const click = (k) => (touch ? action(k).tap() : action(k).click())
  const active = () => page.waitForSelector('#menu[hidden]', { state: 'attached' })
  const pause = () => (touch ? page.locator('#pause').tap() : page.keyboard.press('Escape'))
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('dustline.v1')))
  let overflow = false
  const layouts = async (name, selector) => {
    if (device !== 'mouse') return shot(name)
    for (const [width, height] of [
      [1280, 720],
      [844, 390],
      [667, 375],
      [568, 320],
      [390, 844],
      [320, 568],
    ]) {
      await page.setViewportSize({ width, height })
      await page.mouse.move(1, 1)
      await shot(name + '-' + width)
      const clip = await page
        .locator(selector)
        .evaluate((e) => [e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight])
      if (clip.some((v) => v > 1)) overflow = true
      console.log(name, width, clip)
    }
    await page.setViewportSize({ width: 960, height: 640 })
  }
  page.setDefaultTimeout(12000)
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(url)
  await page.waitForSelector('[data-backend]', { state: 'attached' })
  // Read the camera projection to steer real inputs. Only the mouse
  // pilot leads targets. Sticks and arrows rely on in-game aim assist.
  await page.evaluate(async () => {
    const module = performance.getEntriesByType('resource').find((r) => r.name.includes('/src/view/stage.ts'))
    const { Stage } = await import(module.name)
    const render = Stage.prototype.render
    Stage.prototype.render = function (dt) {
      window.stage = this
      return render.call(this, dt)
    }
    window.aimAtPlate = (device) => {
      const b = stage.battle,
        plate = b.targets[0]
      if (b.state !== 'active') return 'done'
      if (!plate) return
      if (device !== 'mouse') {
        const p = stage.screen(b.player, 1.35),
          t = stage.screen(plate, 1.35)
        const length = Math.hypot(t.x - p.x, t.y - p.y)
        return {
          x: (t.x - p.x) / length,
          y: (t.y - p.y) / length,
          diagonal: Math.abs(plate.x - b.player.x) > (b.player.z - plate.z) * Math.tan(Math.PI / 8),
        }
      }
      const delay = Math.hypot(plate.x - b.player.x, plate.z - b.player.z) / b.weapon.speed + 0.037
      const x = plate.x + b.practice.targets.get(plate).velocity * delay
      return stage.screen({ x, z: plate.z }, 1.35)
    }
  })
  const weapon = process.argv[2] ?? 'marksman'
  await click('armory')
  await click('gun-' + weapon)
  await page.waitForSelector('.weapon-model canvas')
  await layouts('armory', '.panel')
  await click('practice')
  await active()
  await layouts('first', '#game')
  assert.equal((await save()).loadout, 'carbine')
  assert.equal(await page.evaluate(() => stage.battle.practice.time), 0)
  let firing = false
  const held = new Set()
  const steer = async (hit) => {
    if (touch) {
      const x = width - 76,
        y = height - 121
      const send = (type, points) => client.send('Input.dispatchTouchEvent', { type, touchPoints: points })
      if (hit) {
        if (!firing) await send('touchStart', [{ id: 1, x, y }])
        await send('touchMove', [{ id: 1, x: x + hit.x * 58, y: y + hit.y * 58 }])
      } else if (firing) await send('touchEnd', [])
    } else if (device === 'pad') {
      await page.evaluate(({ x, y }) => (window.testPad.axes = [0, 0, x, y]), hit || { x: 0, y: 0 })
    } else if (device === 'keys') {
      const desired = new Set(hit ? ['ArrowUp'] : [])
      if (hit?.diagonal) desired.add(hit.x > 0 ? 'ArrowRight' : 'ArrowLeft')
      for (const key of held)
        if (!desired.has(key)) {
          await page.keyboard.up(key)
          held.delete(key)
        }
      for (const key of desired)
        if (!held.has(key)) {
          await page.keyboard.down(key)
          held.add(key)
        }
    } else if (hit) {
      await page.mouse.move(hit.x, hit.y)
      if (!firing) await page.mouse.down()
    } else if (firing) await page.mouse.up()
    firing = !!hit
  }
  const start = Date.now()
  let photos = 0
  while (Date.now() - start < 42000) {
    const hit = await page.evaluate((device) => window.aimAtPlate(device), device)
    if (hit === 'done') break
    await steer(hit)
    if (Date.now() - start > 2200 * (photos + 1)) await shot('test-' + ++photos)
    await page.waitForTimeout(19)
  }
  await steer()
  assert.equal(await page.locator('#hud').getAttribute('data-device'), device)
  await page.waitForSelector('[data-view=won] .drill')
  const stored = await save()
  console.log(weapon, stored.range, await page.locator('.summary').innerText())
  assert.ok(stored.range[weapon] > 2)
  assert.equal(stored.mission, 0)
  assert.equal(stored.best, 0)
  assert.equal(stored.loadout, 'carbine')
  await layouts('report', '.drill')
  await click('practice')
  await active()
  assert.equal(await page.locator('[data-field=bestTime]').textContent(), stored.range[weapon].toFixed(2) + ' s')
  await pause()
  await layouts('paused', '.drill')
  await click('return')
  assert.equal(await action('gun-' + weapon).getAttribute('aria-pressed'), 'true')
  await click('equip')
  await page.reload()
  await click('deploy')
  await active()
  assert.equal(await page.locator('[data-field=mission]').textContent(), 'Black Relay')
  assert.equal((await save()).loadout, weapon)
  assert.deepEqual(errors, [])
  assert.ok(!overflow)
} finally {
  await close()
}
