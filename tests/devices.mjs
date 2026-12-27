import { harness } from './harness.mjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

const folder = 'test-results/devices'
await mkdir(folder, { recursive: true })
const { browser, url, close } = await harness()
const args = process.argv.slice(2)
const errors = []
const failures = []
const action = (page, key) => page.locator('[data-action="' + key + '"]:visible')
const field = (page, key) => page.locator('[data-field="' + key + '"]')
const capture = (page, name) => page.screenshot({ path: folder + '/' + name + '.png' })
const waitActive = async (page) => {
  await page.waitForSelector('#game:not([hidden])', { timeout: 12000 })
  await page.waitForSelector('#menu[hidden]', { state: 'attached', timeout: 10000 })
  console.log('renderer', await page.locator('#battlefield').getAttribute('data-backend'))
}

function monitor(page) {
  page.setDefaultTimeout(4500)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 230))
  })
}

async function touch(width, height) {
  const page = await browser.newPage({
    viewport: { width, height },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1,
  })
  monitor(page)
  const client = await page.context().newCDPSession(page)
  const tag = width + 'x' + height
  const points = []
  const change = async (type, id, x, y) => {
    const i = points.findIndex((p) => p.id === id)
    if (type === 'touchStart') points.push({ id, x, y })
    if (type === 'touchMove') Object.assign(points[i], { x, y })
    // Chrome's touchEnd lists the released contacts. An empty list
    // releases every finger, which would also interrupt both sticks.
    const touchPoints = type === 'touchEnd' ? points.splice(i, 1) : [...points]
    await client.send('Input.dispatchTouchEvent', { type, touchPoints })
  }
  try {
    await page.goto(url)
    await page.waitForSelector('[data-backend]', { state: 'attached', timeout: 12000 })
    if (process.env.TRACE_TOUCH) {
      page.on('console', (m) => console.log(m.text()))
      await page.evaluate(() => {
        for (const type of [
          'pointerdown',
          'pointerup',
          'pointermove',
          'pointercancel',
          'gotpointercapture',
          'lostpointercapture',
        ]) {
          window.addEventListener(type, (e) =>
            console.log(type, e.pointerId, e.target.tagName, e.target.dataset.trigger, e.clientX, e.clientY),
          )
        }
      })
    }
    await capture(page, tag + '-home')
    await action(page, 'deploy').tap()
    await waitActive(page)
    await page.waitForTimeout(218)
    await capture(page, tag + '-play')
    assert.equal(await page.locator('#hud').getAttribute('data-device'), 'touch')
    const cx = Math.min(76, Math.max(47, width / 11)) * 1.72
    const cy = height - Math.min(76, Math.max(47, width / 11)) * 2.166
    await change('touchStart', 1, cx, cy)
    await change('touchMove', 1, cx, cy - 58)
    await change('touchStart', 2, width - cx, cy)
    await change('touchMove', 2, width - cx - 11, cy - 65)
    await page.waitForTimeout(482)
    await capture(page, tag + '-sticks')
    console.log(tag, 'ammo', await field(page, 'ammo').innerText())
    assert.ok(Number(await field(page, 'ammo').innerText()) < 32, 'Right thumb initiates shooting')
    for (const key of ['grenade', 'roll']) {
      const box = await page.locator('[data-trigger="' + key + '"]').boundingBox()
      await change('touchStart', 3, box.x + box.width / 2, box.y + box.height / 2)
      await page.waitForTimeout(141)
      await change('touchEnd', 3)
    }
    assert.equal(await field(page, 'grenades').innerText(), '2')
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    points.length = 0
    await page.waitForTimeout(121)
    const ammo = await field(page, 'ammo').innerText()
    await page.waitForTimeout(302)
    assert.equal(await field(page, 'ammo').innerText(), ammo, 'Lifting thumbs stops fire')
    await page.locator('[data-trigger=reload]').tap()
    await page.waitForFunction(() => document.querySelector('[data-field=ammo]').textContent === '32')
    await page.locator('#pause').tap()
    await page.waitForSelector('[data-view=paused]')
    await capture(page, tag + '-pause')
    await page.locator('.chart canvas').tap()
    await page.waitForSelector('.plot.marked')
    await capture(page, tag + '-route')
    await action(page, 'controls').tap()
    await action(page, 'swap-touch').tap()
    assert.match(await page.locator('.binds').innerText(), /Drag left side/i)
    await action(page, 'tab-pad').tap()
    assert.equal(await action(page, 'swap-pad').getAttribute('aria-pressed'), 'false')
    await action(page, 'back').tap()
    await action(page, 'resume').tap()
    await waitActive(page)
    const size = await page.locator('#battlefield').boundingBox()
    assert.equal(size.width, width)
    assert.equal(size.height, height)
    await capture(page, tag + '-swapped')
    const flipped = await page.locator('[data-trigger=reload]').boundingBox()
    assert.ok(flipped.x < width / 2)
    await change('touchStart', 1, cx, cy)
    await change('touchMove', 1, cx, cy - 46)
    await page.waitForFunction(() => Number(document.querySelector('[data-field=ammo]').textContent) < 32)
    await change('touchEnd', 1)
    await page.reload()
    await action(page, 'controls').tap()
    assert.equal(await action(page, 'swap-touch').getAttribute('aria-pressed'), 'true')
  } finally {
    await page.close()
  }
}

async function controls() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  monitor(page)
  try {
    await page.goto(url)
    await action(page, 'deploy').click()
    await waitActive(page)
    await page.mouse.move(611, 191)
    await page.mouse.down()
    await page.waitForTimeout(245)
    await page.mouse.down({ button: 'right' })
    await page.waitForTimeout(112)
    await page.mouse.up({ button: 'left' })
    await page.waitForTimeout(182)
    await page.mouse.up({ button: 'right' })
    await page.waitForTimeout(207)
    const ammo = await field(page, 'ammo').innerText()
    await page.waitForTimeout(248)
    const after = await field(page, 'ammo').innerText()
    const frag = await field(page, 'grenades').innerText()
    console.log('chord', ammo, after, frag)
    assert.equal(after, ammo, 'Releasing LMB first must stop fire')
    assert.equal(frag, '2', 'Throw a frag while holding fire')
    await page.keyboard.down('d')
    await page.keyboard.down('ArrowUp')
    await page.waitForTimeout(261)
    await page.keyboard.up('ArrowUp')
    await page.keyboard.up('d')
    assert.ok(Number(await field(page, 'ammo').innerText()) < Number(after))
    await page.keyboard.press('r')
    await page.waitForFunction(() => {
      const bar = document.querySelector('[data-field=rounds]')
      return parseFloat(bar.style.transform.slice(7)) < 0.48
    })
    await page.keyboard.press('Escape')
    await page.waitForSelector('[data-view=paused]')
    await page.keyboard.press('Escape')
    await waitActive(page)
    await page.waitForFunction(() => document.querySelector('[data-field=ammo]').innerText === '32')
    assert.equal(await field(page, 'ammo').innerText(), '32')
    await page.mouse.click(591, 156)
    await page.waitForTimeout(223)
    assert.ok(Number(await field(page, 'ammo').innerText()) < 32, 'Quick clicks can fire between frames')
  } finally {
    await page.close()
  }
}

async function controller() {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  monitor(page)
  await page.addInitScript(() => {
    window.rumbles = []
    const pad = (window.pad = {
      index: 0,
      id: 'Standard controller',
      connected: true,
      mapping: 'standard',
      vibrationActuator: {
        playEffect: async (mode, effect) => {
          window.rumbles.push({ mode, ...effect })
          return 'complete'
        },
        reset: async () => {
          window.rumbles.push({ mode: 'reset' })
          return 'complete'
        },
      },
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    })
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad.connected ? pad : null] })
  })
  const press = async (key) =>
    page.evaluate(async (key) => {
      const twoFrames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      window.pad.buttons[key].pressed = true
      await twoFrames()
      window.pad.buttons[key].pressed = false
      await twoFrames()
    }, key)
  const focused = async () => page.evaluate(() => document.activeElement?.dataset.action)
  const focus = async (action) => {
    for (let i = 0; i < 13; i++) {
      if ((await focused()) === action) return
      await press(13)
    }
    assert.fail('D-pad could not focus ' + action)
  }
  const sticks = async (...axes) =>
    page.evaluate((axes) => {
      window.pad.axes = axes
    }, axes)
  try {
    await page.goto(url)
    await page.waitForSelector('[data-backend]', { state: 'attached', timeout: 14000 })
    await focus('armory')
    await press(0)
    await focus('gun-smg')
    await press(0)
    await capture(page, 'pad-armory')
    assert.equal(await focused(), 'gun-smg', 'Selection retains controller focus')
    await focus('equip')
    await press(0)
    await page.waitForSelector('[data-view=home]')
    await focus('deploy')
    await press(0)
    await waitActive(page)
    await sticks(0.76, -0.23, 0, -1)
    await page.waitForTimeout(426)
    await capture(page, 'pad-play')
    assert.equal(await page.locator('#hud').getAttribute('data-device'), 'pad')
    const ammo = Number(await field(page, 'ammo').innerText())
    assert.ok(ammo > 0 && ammo < 42, 'Independent right stick fire')
    const pulses = () => page.evaluate(() => window.rumbles)
    assert.ok((await pulses()).some((p) => p.mode === 'dual-rumble' && p.duration === 31))
    await press(5)
    await press(4)
    assert.equal(await field(page, 'grenades').innerText(), '2')
    await sticks(0, 0, 0.003, -0.108)
    await page.waitForTimeout(226)
    const released = await field(page, 'ammo').innerText()
    await page.waitForTimeout(216)
    assert.equal(await field(page, 'ammo').innerText(), released, 'Dead zone ignores stick drift')
    await page.waitForTimeout(240)
    const trigger = async (value) =>
      page.evaluate((value) => {
        window.pad.buttons[6].pressed = value
      }, value)
    await trigger(true)
    await sticks(0, 0, 0.576, -0.487)
    await page.waitForTimeout(178)
    await capture(page, 'pad-throw')
    assert.equal(await field(page, 'ammo').innerText(), released, 'Precision aim never fires the primary')
    await sticks(0, 0, 0, 0)
    await page.waitForTimeout(150)
    await trigger(false)
    await page.waitForTimeout(96)
    assert.equal(await field(page, 'grenades').innerText(), '2', 'Centering cancels the throw')
    await trigger(true)
    await sticks(0.49, 0, 0.091, -0.87)
    await page.waitForTimeout(147)
    await trigger(false)
    await page.waitForFunction(() => document.querySelector('[data-field=grenades]').textContent === '1')
    await sticks(0, 0, 0, 0)
    await press(9)
    await page.waitForSelector('[data-view=paused]')
    assert.equal((await pulses()).at(-1).mode, 'reset')
    await focus('plot')
    await press(0)
    await press(15)
    await press(13)
    await press(0)
    await page.waitForSelector('.plot.marked')
    await capture(page, 'pad-route')
    await press(8)
    await waitActive(page)
    await press(8)
    await page.waitForSelector('.plot.marked')
    await focus('plot')
    await press(0)
    await page.waitForSelector('.plot:not(.marked)')
    await focus('resume')
    await press(0)
    await waitActive(page)
    await press(9)
    await action(page, 'settings').click()
    await action(page, 'switch-rumble').click()
    await press(1)
    await action(page, 'resume').click()
    const count = (await pulses()).length
    await sticks(0, 0, 0.7, -0.7)
    await page.waitForTimeout(295)
    assert.equal((await pulses()).length, count, 'Disabled rumble')
    await page.evaluate(() => {
      window.pad.connected = false
    })
    await page.waitForSelector('[data-view=paused]:visible')
    await action(page, 'resume').click()
    await waitActive(page)
    await page.keyboard.down('ArrowUp')
    await page.waitForTimeout(253)
    assert.equal(await page.locator('#hud').getAttribute('data-device'), 'keys')
    await page.keyboard.up('ArrowUp')
    await page.keyboard.press('Escape')
    await action(page, 'home').click()
    await action(page, 'controls').click()
    await action(page, 'tab-pad').click()
    await action(page, 'swap-pad').click()
    assert.match(await page.locator('.binds').innerText(), /LT \+ left stick/i)
    await action(page, 'back').click()
    await page.evaluate(() => {
      window.pad.connected = true
    })
    await sticks(0, 0, 0, 0)
    await action(page, 'deploy').click()
    await waitActive(page)
    await sticks(0, 0, 0, -1)
    await page.waitForTimeout(280)
    assert.equal(await field(page, 'ammo').innerText(), '42')
    await sticks(0, -1, 0, 0)
    await page.waitForFunction(() => Number(document.querySelector('[data-field=ammo]').textContent) < 42)
    await capture(page, 'pad-swapped')
    await sticks(0, 0, 0, 0)
    await press(9)
    await action(page, 'home').click()
    await action(page, 'controls').click()
    await action(page, 'tab-pad').click()
    await page.locator('input[name=deadzone]').fill('35')
    await sticks(0, -0.29, 0.06, 0.08)
    await page.waitForFunction(() => document.querySelector('[data-tilt]').textContent.includes('Left 29%'))
    assert.match(await page.locator('[data-tilt]').textContent(), /Right 10%/)
    await capture(page, 'pad-tune')
    await action(page, 'back').click()
    await action(page, 'deploy').click()
    await waitActive(page)
    await page.waitForTimeout(350)
    assert.equal(await field(page, 'ammo').innerText(), '42', 'Adjusted dead zone ignores larger drift')
    await sticks(0, -0.45, 0, 0)
    await page.waitForFunction(() => Number(document.querySelector('[data-field=ammo]').textContent) < 42)
    await sticks(0, 0, 0, 0)
    await press(9)
    await action(page, 'controls').click()
    await action(page, 'tab-pad').click()
    await action(page, 'auto-fire').click()
    assert.match(await page.locator('.binds').innerText(), /Left stick \+ RT/i)
    await capture(page, 'pad-manual')
    await page.reload()
    await action(page, 'controls').click()
    await action(page, 'tab-pad').click()
    assert.equal(await action(page, 'auto-fire').getAttribute('aria-pressed'), 'false')
    assert.equal(await page.locator('input[name=deadzone]').inputValue(), '35')
    await action(page, 'back').click()
    await action(page, 'deploy').click()
    await waitActive(page)
    await sticks(0, -1, 0, 0)
    await page.waitForTimeout(310)
    assert.equal(await field(page, 'ammo').innerText(), '42', 'Manual aim does not fire')
    assert.match(await field(page, 'tips').textContent(), /RT/)
    await press(7)
    await page.waitForFunction(() => Number(document.querySelector('[data-field=ammo]').textContent) < 42)
    await capture(page, 'pad-trigger')
  } finally {
    await page.close()
  }
}

try {
  for (const spec of args.length
    ? args
    : ['390x844', '844x390', '768x1024', '1024x768', '320x568', '667x375', 'controller', 'controls']) {
    try {
      if (spec === 'controller') await controller()
      else if (spec === 'controls') await controls()
      else await touch(...spec.split('x').map(Number))
      console.log('PASS', spec)
    } catch (e) {
      console.error('FAIL', spec, e.message)
      failures.push(spec)
    }
  }
} finally {
  await close()
}
assert.deepEqual(errors, [])
assert.deepEqual(failures, [])
