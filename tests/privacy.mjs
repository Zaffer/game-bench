// Browsers can disable persistence, device APIs or audio in private or
// embedded contexts. A player should still be able to complete a session.
import { harness } from './harness.mjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const { browser, url, close } = await harness()
const errors = []
try {
  const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1152, height: 720 } })
  page.setDefaultTimeout(13000)
  page.on('pageerror', (e) => errors.push(e.message))
  const click = (k) => page.locator('[data-action="' + k + '"]:visible').click()
  const key = (k) => page.keyboard.press(k)
  await page.addInitScript(() => {
    function unavailable() {
      throw new DOMException('Unavailable in this embed', 'NotAllowedError')
    }
    Object.defineProperty(window, 'localStorage', { get: unavailable })
    Object.defineProperty(navigator, 'getGamepads', { value: unavailable })
    window.AudioContext = unavailable
  })
  await page.goto(url)
  await page.waitForSelector('[data-backend]', { state: 'attached' })
  assert.equal(await page.textContent('.record span'), 'Session only')
  await click('settings')
  assert.equal(await page.isVisible('.storage-note'), true)
  assert.match(await page.innerText('.panel'), /Audio is unavailable/i)
  for (const option of ['shake', 'lead', 'rumble'])
    assert.equal(await page.getAttribute('[data-action=switch-' + option + ']', 'aria-pressed'), 'false')
  await click('mode-recruit')
  await key('Escape')
  await click('armory')
  await click('gun-smg')
  await click('equip')
  await click('deploy')
  await page.waitForSelector('#menu[hidden]', { state: 'attached' })
  assert.equal(await page.locator('[data-field=name]').textContent(), 'Viper')
  await page.keyboard.down('ArrowUp')
  await page.waitForFunction(() => Number(document.querySelector('[data-field=ammo]').textContent) < 41)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await page.waitForSelector('[data-view=paused]:visible')
  await page.keyboard.up('ArrowUp')
  const count = await page.locator('[data-field=ammo]').textContent()
  await click('resume')
  await page.waitForTimeout(260)
  assert.equal(await page.locator('[data-field=ammo]').textContent(), count)
  await key('Escape')
  await click('home')
  await mkdir('test-results/privacy', { recursive: true })
  await page.screenshot({ path: 'test-results/privacy/denied.png' })
  assert.deepEqual([...new Set(errors)], [])
  await click('settings')
  assert.equal(await page.getAttribute('[data-action=mode-recruit]', 'aria-pressed'), 'true')
  await page.screenshot({ path: 'test-results/privacy/settings.png' })
  console.log('PASS blocked audio, storage and gamepad, reduced motion, in-memory settings, blur and recovery')
} finally {
  await close()
}
