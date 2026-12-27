import { harness } from './harness.mjs'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const {browser,url,close}=await harness()
const errors=[]
try {
  const dir='test-results/'+(process.env.RUN||'scenes')
  const [width,height]=(process.env.VIEW||'960x640').split('x').map(Number)
  await mkdir(dir,{recursive:true})
  const page=await browser.newPage({viewport:{width,height}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{
    if(m.type()==='error') errors.push(m.text().slice(0,260))
    if(m.type()==='warning') console.log(m.text().slice(0,290))
  })
  await page.goto(url+'tests/scenes.html'+(process.env.HIGH?'?high':''))
  const args=process.argv.slice(2)
  for(const spec of args.length?args:['jet-4','fall290-4','fall590-4','supply-4','supply-3','tank-3','rear-3','uplink-1','exfil-0','exfil-1','exfil-2','exfil-3','exfil-4']){
    const [id,index]=spec.split('-')
    await page.evaluate(([id,index])=>window.scene(id,index),[id,Number(index)])
    console.log(spec,await page.locator('#battlefield').getAttribute('data-backend'))
    await page.screenshot({path:dir+'/'+spec+'.png'})
  }
}finally{
  await close()
  assert.deepEqual(errors,[])
}
