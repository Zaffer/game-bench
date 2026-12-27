import { harness } from './harness.mjs'
import { mkdir, writeFile } from 'node:fs/promises'

const args = process.argv.slice(2)
const [width, height] = (process.env.VIEW || '1440x900').split('x').map(Number)
const { browser, url, close } = await harness()
try {
  await mkdir('test-results', { recursive: true })
  const page = await browser.newPage({ viewport: { width, height } })
  page.on('console', (m) => console.log(m.type(), m.text().slice(0, 720)))
  page.on('pageerror', (error) => console.error('Page error', error.message, error.stack))
  if (args.includes('record'))
    await page.addInitScript(() => {
      const connect = AudioNode.prototype.connect
      AudioNode.prototype.connect = function (...args) {
        if (args[0] === this.context.destination && !window.capture) {
          const dest = this.context.createMediaStreamDestination()
          const recorder = new MediaRecorder(dest.stream)
          const chunks = []
          recorder.ondataavailable = (event) => chunks.push(event.data)
          connect.call(this, dest)
          window.capture = () =>
            new Promise((resolve) => {
              recorder.onstop = async () => {
                const reader = new FileReader()
                reader.onload = () => resolve(reader.result.split(',')[1])
                reader.readAsDataURL(new Blob(chunks))
              }
              recorder.stop()
            })
          recorder.start()
        }
        return connect.apply(this, args)
      }
    })
  await page.goto(url)
  console.log(
    await page.evaluate(async () => {
      const a = await navigator.gpu?.requestAdapter()
      return [a?.info.vendor, a?.info.architecture, a?.info.device, a?.info.description, a?.info.isFallbackAdapter]
    }),
  )
  if (!args.length) {
    await page.waitForSelector('[data-backend]', { state: 'attached', timeout: 10000 })
    console.log(await page.locator('canvas#battlefield').getAttribute('data-backend'))
    await page.waitForTimeout(1700)
    await page.screenshot({ path: 'test-results/scene.png' })
  }
  for (const arg of args) {
    const [action, value] = arg.split('=')
    if (action === 'snap') await page.screenshot({ path: 'test-results/' + value + '.png' })
    if (action === 'wait') await page.waitForTimeout(Number(value))
    if (action === 'click') await page.locator(value).click({ timeout: 4500 })
    if (action === 'choose') await page.locator('[data-action="' + value + '"]:visible').click({ timeout: 4500 })
    if (action === 'move') await page.mouse.move(...value.split(',').map(Number))
    if (action === 'down') await page.mouse.down({ button: value || 'left' })
    if (action === 'up') await page.mouse.up({ button: value || 'left' })
    if (action === 'hold') await page.keyboard.down(value)
    if (action === 'release') await page.keyboard.up(value)
    if (action === 'view') {
      const [width, height] = value.split('x').map(Number)
      await page.setViewportSize({ width, height })
    }
    if (action === 'fps') {
      console.log(
        await page.evaluate(
          (length) =>
            new Promise((resolve) => {
              const start = performance.now()
              const entries = []
              const frame = (now) => {
                entries.push(now)
                if (now - start < length) requestAnimationFrame(frame)
                else
                  resolve({
                    frames: entries.length,
                    dt: now - start,
                    fps: (1000 * entries.length) / (now - start),
                    timer: document.querySelector('[data-field=timer]').textContent,
                  })
              }
              requestAnimationFrame(frame)
            }),
          Number(value),
        ),
      )
    }
    if (action === 'press') await page.keyboard.press(value)
  }
  if (args.includes('record')) {
    const data = await page.evaluate(() => window.capture())
    await writeFile('test-results/mix.webm', Buffer.from(data, 'base64'))
  }
} finally {
  await close()
}
