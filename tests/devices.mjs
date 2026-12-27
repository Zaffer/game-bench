import { harness } from './harness.mjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

const folder='test-results/devices'
await mkdir(folder,{recursive:true})
const {browser,url,close}=await harness()
const args=process.argv.slice(2)
const errors=[]
const failures=[]
const action=(page,key)=>page.locator('[data-action="'+key+'"]:visible')
const field=(page,key)=>page.locator('[data-field="'+key+'"]')
const capture=(page,name)=>page.screenshot({path:folder+'/'+name+'.png'})
const waitActive=async page=>{
  await page.waitForSelector('#game:not([hidden])',{timeout:12000})
  await page.waitForSelector('#menu[hidden]',{state:'attached',timeout:10000})
  console.log('renderer',await page.locator('#battlefield').getAttribute('data-backend'))
}

function monitor(page) {
  page.setDefaultTimeout(4500)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text().slice(0,230))})
}

async function touch(width,height) {
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1})
  monitor(page)
  const client=await page.context().newCDPSession(page)
  const tag=width+'x'+height
  const points=[]
  const change=async(type,id,x,y)=>{
    const i=points.findIndex(p=>p.id===id)
    if(type==='touchStart') points.push({id,x,y})
    if(type==='touchEnd') points.splice(i,1)
    if(type==='touchMove') Object.assign(points[i],{x,y})
    await client.send('Input.dispatchTouchEvent',{type,touchPoints:[...points]})
  }
  try {
    await page.goto(url)
    await page.waitForSelector('[data-backend]',{state:'attached',timeout:12000})
    await capture(page,tag+'-home')
    await action(page,'deploy').tap()
    await waitActive(page)
    await page.waitForTimeout(218)
    await capture(page,tag+'-play')
    assert.equal(await page.locator('#hud').getAttribute('data-device'),'touch')
    const cx=Math.min(76,Math.max(47,width/11))*1.72
    const cy=height-Math.min(76,Math.max(47,width/11))*2.166
    await change('touchStart',1,cx,cy)
    await change('touchMove',1,cx,cy-58)
    await change('touchStart',2,width-cx,cy)
    await change('touchMove',2,width-cx-11,cy-65)
    await page.waitForTimeout(482)
    await capture(page,tag+'-sticks')
    console.log(tag,'ammo',await field(page,'ammo').innerText())
    assert.ok(Number(await field(page,'ammo').innerText())<32,'Right thumb initiates shooting')
    for (const key of ['grenade','roll']) {
      const box=await page.locator('[data-trigger="'+key+'"]').boundingBox()
      await change('touchStart',3,box.x+box.width/2,box.y+box.height/2)
      await page.waitForTimeout(141)
      await change('touchEnd',3)
    }
    assert.equal(await field(page,'grenades').innerText(),'2')
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    await page.waitForTimeout(121)
    const ammo=await field(page,'ammo').innerText()
    await page.waitForTimeout(302)
    assert.equal(await field(page,'ammo').innerText(),ammo,'Lifting thumbs stops fire')
    await page.locator('#pause').tap()
    await page.waitForSelector('[data-view=paused]')
    await capture(page,tag+'-pause')
    await action(page,'resume').tap()
    await waitActive(page)
    const size=await page.locator('#battlefield').boundingBox()
    assert.equal(size.width,width)
    assert.equal(size.height,height)
  } finally { await page.close() }
}

try {
  for(const spec of (args.length?args:['390x844','844x390','768x1024','1024x768'])){
    try {
      const [width,height]=spec.split('x').map(Number)
      await touch(width,height)
      console.log('PASS',spec)
    }catch(e){
      console.error('FAIL',spec,e.message)
      failures.push(spec)
    }
  }
} finally { await close() }
assert.deepEqual(errors,[])
assert.deepEqual(failures,[])
