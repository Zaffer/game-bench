import { chromium } from 'playwright'
const browser = await chromium.launch({
  channel:'chrome',
  args: process.env.DEFAULT_GPU ? [] : ['--enable-unsafe-webgpu','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-features=Vulkan','--use-vulkan=swiftshader'],
})
const [width,height] = (process.env.VIEW || '1440x900').split('x').map(Number)
const url = process.env.URL || 'http://127.0.0.1:5173/'
const matrix = process.argv.slice(2)
try {
  for (const spec of matrix) {
    const [msaa,shadow,ratio,extra] = spec.split(',')
    const page = await browser.newPage({viewport:{width,height}})
    page.on('pageerror',e=>console.log(e.message))
    await page.goto(url+'tests/perf.html?msaa='+msaa+'&shadow='+shadow+'&ratio='+ratio+'&'+(extra || ''))
    await page.waitForFunction(()=>document.body.dataset.result,undefined,{timeout:35000})
    console.log(spec,await page.getAttribute('#battlefield','data-backend'),await page.getAttribute('body','data-result'))
    await page.close()
  }
} finally { await browser.close() }
