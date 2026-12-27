import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { harness } from './harness.mjs'

const { browser, url, close } = await harness()
const errors = []
try {
  await mkdir('test-results/menu', { recursive: true })
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  const shot = (name) => page.screenshot({ path: 'test-results/menu/' + name + '.png' })
  const button = (key) => page.locator('[data-action="' + key + '"]:visible')
  const click = (key) => button(key).click()
  const key = (name) => page.keyboard.press(name)
  const focus = () => page.evaluate(() => document.activeElement?.dataset.action)
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text().slice(0, 250))
  })
  await page.goto(url)
  await click('settings')
  await page.waitForSelector('[data-backend]', { state: 'attached', timeout: 12000 })
  assert.match(await page.locator('.backend b').innerText(), /^web(gpu|gl 2)$/i)
  await click('mode-veteran')
  await click('switch-captions')
  await click('switch-shake')
  await click('switch-rumble')
  await page.locator('input[name=radio]').fill('43')
  await key('Escape')
  await click('armory')
  await click('gun-marksman')
  await click('equip')
  await page.reload()
  await click('settings')
  assert.equal(await button('switch-shake').getAttribute('aria-pressed'), 'false')
  assert.equal(await button('switch-rumble').getAttribute('aria-pressed'), 'false')
  assert.equal(await button('switch-captions').getAttribute('aria-pressed'), 'false')
  assert.equal(await button('mode-veteran').getAttribute('aria-pressed'), 'true')
  assert.equal(await page.locator('input[name=radio]').inputValue(), '43')
  await shot('settings')
  await key('Escape')
  await click('missions')
  await button('mode-recruit').focus()
  for (const [direction, where] of [
    ['Down', 0],
    ['Right', 1],
    ['Down', 4],
    ['Left', 3],
    ['Up', 0],
  ]) {
    await key('Arrow' + direction)
    assert.equal(await focus(), 'launch-' + where)
  }
  await page.mouse.move(2, 2)
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height] of [
    [1440, 900],
    [1280, 720],
    [1024, 768],
    [768, 1024],
    [844, 390],
    [390, 844],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height })
    const layout = await page.evaluate(() => {
      const panel = document.querySelector('.panel')
      const sub = Array.from(panel.querySelectorAll('button,.briefing,.stars'))
      return {
        extra: panel.scrollHeight - panel.clientHeight,
        overflow: Math.max(
          ...sub.map((el) => el.scrollWidth - el.clientWidth),
          panel.scrollWidth - panel.clientWidth,
        ),
      }
    })
    console.log(width, height, layout)
    assert.ok(layout.overflow < 2)
    if (width >= 768 && height >= 720) assert.ok(layout.extra < 2)
    await shot('missions-' + width)
  }
  await button('launch-0').focus()
  await key('ArrowDown')
  assert.equal(await focus(), 'launch-1')
  await page.setViewportSize({ width: 1280, height: 720 })
  await key('Enter')
  await page.waitForSelector('#menu[hidden]', { state: 'attached', timeout: 10000 })
  await page.waitForTimeout(665)
  assert.equal(await page.locator('[data-field="name"]').textContent(), 'SR-7')
  assert.equal(await page.locator('[data-field="mission"]').textContent(), 'Ghost Harbor')
  assert.ok(!(await page.locator('.comms').isVisible()))
  await key('Escape')
  await click('settings')
  assert.equal(await button('mode-recruit').count(), 0, 'Mid-run difficulty change unavailable')
  await key('Escape')
  await click('home')
  assert.equal(await button('deploy').locator('small').textContent(), 'Ghost Harbor')
  assert.match(await button('deploy').getAttribute('title'), /SR-7/)
  for (const [width, height] of [
    [1280, 720],
    [1024, 768],
    [844, 390],
    [390, 844],
    [320, 568],
    [568, 320],
  ]) {
    await page.setViewportSize({ width, height })
    const room = await button('deploy').evaluate(
      (el) =>
        el.querySelector('i').getBoundingClientRect().left - el.querySelector('small').getBoundingClientRect().right,
    )
    assert.ok(room > 0, 'Mission shortcut should fit at ' + width + 'x' + height + ', margin ' + room)
    await shot('shortcut-' + width)
  }
  await page.setViewportSize({ width: 1280, height: 720 })
  await click('deploy')
  await page.waitForSelector('#menu[hidden]', { state: 'attached' })
  assert.equal(await page.locator('[data-field="mission"]').textContent(), 'Ghost Harbor')
  await key('Escape')
  await click('home')
  const exit = page.getByRole('link', { name: 'Exit game' })
  assert.equal(await exit.getAttribute('href'), '/')
  const root = new URL('/', url).href
  await page.route(root, (route) => route.fulfill({ contentType: 'text/html', body: '<title>Site home</title>' }))
  await button('deploy').focus()
  await key('ArrowUp')
  assert.ok(await exit.evaluate((link) => link === document.activeElement))
  await key('Enter')
  await page.waitForFunction(() => document.title === 'Site home')
  assert.equal(page.url(), root)
  assert.equal(await page.title(), 'Site home')
  assert.deepEqual(errors, [])
  console.log('PASS settings, navigation, responsive mission cards, deployment and replay')
} finally {
  await close()
}
