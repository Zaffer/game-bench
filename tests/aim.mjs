// Regression for changing aim between button down and the next game tick.
// Dispatch within a single browser task to avoid differences in frame rates.
import { harness } from './harness.mjs'
import assert from 'node:assert/strict'
const { browser, url, close } = await harness()
const errors = []
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 640 } })
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(url)
  await page.waitForSelector('[data-backend]', { state: 'attached' })
  await page.evaluate(async () => {
    const { Input } = await import(
      performance.getEntriesByType('resource').find((r) => r.name.includes('/src/input.ts')).name
    )
    const read = Input.prototype.read
    Input.prototype.read = function (stage, b) {
      window.game = b
      window.view = stage
      return read.call(this, stage, b)
    }
    window.key = (code, down = true) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code }))
    window.move = (clientX, clientY) =>
      window.dispatchEvent(new PointerEvent('pointermove', { clientX, clientY, pointerType: 'mouse' }))
    window.click = (button, clientX, clientY) => {
      document.querySelector('#game').dispatchEvent(new MouseEvent('mousedown', { button, clientX, clientY }))
      window.dispatchEvent(new MouseEvent('mouseup', { button, clientX, clientY }))
    }
    window.step = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  })
  await page.locator('[data-action=deploy]').click()
  await page.waitForFunction(() => window.game)
  const heading = await page.evaluate(async () => {
    game.support = game.kit.requiredKills
    game.enemies.length = 0
    move(930, 330)
    key('KeyQ')
    key('KeyQ', false)
    move(480, 120)
    key('KeyG')
    key('KeyG', false)
    move(31, 330)
    await step()
    const g = game.grenades[0]
    return {
      strike: game.strike.yaw,
      grenade: Math.atan2(g.to.x - g.from.x, g.to.z - g.from.z),
      rifle: game.player.yaw,
    }
  })
  await page.waitForTimeout(690)
  const second = await page.evaluate(async () => {
    click(2, 930, 330)
    move(31, 330)
    await step()
    const g = game.grenades.at(-1)
    return g.to.x - g.from.x
  })
  const roll = await page.evaluate(async () => {
    key('KeyD')
    key('Space')
    key('Space', false)
    key('KeyD', false)
    move(46, 330)
    await step()
    return game.player.rollYaw
  })
  console.log('headings', heading, 'RMB dx', second, 'roll heading', roll)
  assert.ok(heading.strike > 1.05 && heading.strike < 2.06, 'Strike launched to the right')
  assert.ok(Math.abs(heading.grenade) > 2.56, 'Frag thrown north')
  assert.ok(heading.rifle < -1.05, 'Aim remains independent')
  assert.ok(second > 6, 'Mouse button locks its own grenade')
  assert.ok(Math.abs(roll - Math.PI / 2) < 0.03, 'Roll follows the movement held at keydown')
  await page.waitForTimeout(425)
  const clicked = await page.evaluate(async () => {
    click(0, 930, 320)
    move(10, 320)
    await step()
    return { velocity: game.rounds.at(-1)?.velocity, aim: game.player.yaw }
  })
  assert.ok(
    clicked.velocity?.x > 34 && clicked.aim < -1,
    'First rifle round follows a quick click despite moving the cursor',
  )
  const remembered = await page.evaluate(async () => {
    key('KeyA')
    key('ArrowRight')
    await step()
    key('ArrowRight', false)
    const rounds = game.shots
    await step()
    key('KeyG')
    key('KeyG', false)
    await step()
    key('KeyA', false)
    return { heading: game.player.yaw, dx: game.grenades.at(-1).to.x - game.player.x, extra: game.shots - rounds }
  })
  console.log('Strafe left after firing right', remembered)
  assert.ok(remembered.dx > 6 && remembered.heading > 1, 'Tap throws along last stick aim while strafing')
  assert.equal(remembered.extra, 0, 'Retaining aim does not keep firing')
  const swing = () =>
    page.evaluate(async () => {
      const aim = async (x) => {
        move(x, 320)
        const end = game.elapsed + 0.76
        while (game.elapsed < end) await step()
        return view.screen(game.player, 1.35).x
      }
      return (await aim(10)) - (await aim(950))
    })
  const travel = await swing()
  console.log('Horizontal camera travel', travel.toFixed(2), 'CSS pixels at 960x640')
  assert.ok(
    travel >= 0 && travel <= 80,
    'Fast aim reversal should displace the scene by less than one twelfth of the viewport',
  )
  await page.keyboard.press('Escape')
  await page.locator('[data-action=settings]:visible').click()
  await page.locator('[data-action=switch-lead]:visible').click()
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  const off = await swing()
  console.log('Camera follows aim off', off.toFixed(2), 'CSS pixels')
  assert.ok(Math.abs(off) < 0.5)
  assert.deepEqual(errors, [])
} finally {
  await close()
}
