import {serve} from './server.js'
const {server,url}=serve()
import {chromium} from 'playwright-core'
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-dev-shm-usage']})
const page=await browser.newPage({viewport:{width:+process.argv[2]||1280,height:+process.argv[3]||720},hasTouch:!!process.argv[4]})
page.on('pageerror',e=>console.error(e))
page.on('console',e=>console.log(e.text()))
await page.goto(url)
await page.waitForTimeout(980)
await page.screenshot({path:'/tmp/vale.png'})
await browser.close();server.stop()
