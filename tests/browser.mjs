import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'

const args = process.argv.slice(2)
const [width, height] = (process.env.VIEW || '1440x900').split('x').map(Number)
const browser = await chromium.launch({
  channel: process.env.CHANNEL || 'chrome',
  args: process.env.DEFAULT_GPU ? [] : ['--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-features=Vulkan','--use-vulkan=swiftshader'],
})
try {
  await mkdir('test-results',{recursive:true})
  const page = await browser.newPage({viewport:{width,height}})
  page.on('console', m => console.log(m.type(), m.text().slice(0,720)))
  page.on('pageerror', error => console.error('Page error',error.message,error.stack))
  await page.goto(process.env.URL || 'http://127.0.0.1:5173/')
  console.log(await page.evaluate(async () => {const a = await navigator.gpu?.requestAdapter(); return [a?.info.vendor,a?.info.architecture,a?.info.device,a?.info.description,a?.info.isFallbackAdapter]}))
  if (!args.length) {
    await page.waitForSelector('[data-backend]',{timeout:10000})
    console.log(await page.locator('canvas#battlefield').getAttribute('data-backend'))
    await page.waitForTimeout(1700)
    await page.screenshot({path:'test-results/scene.png'})
  }
  for (const arg of args) {
    const [action,value] = arg.split('=')
    if (action === 'snap') await page.screenshot({path:'test-results/' + value + '.png'})
    if (action === 'wait') await page.waitForTimeout(Number(value))
    if (action === 'click') await page.locator(value).click()
    if (action === 'press') await page.keyboard.press(value)
  }
} finally {
  await browser.close()
}
