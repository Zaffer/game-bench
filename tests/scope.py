"""Nested-directory install, upgrade, offline boot and origin isolation."""
from tempfile import TemporaryDirectory
from pathlib import Path
import shutil
from local import serve
from playwright.sync_api import sync_playwright
bundle=Path(__file__).resolve().parents[1]/'dist'
with TemporaryDirectory(prefix='brine-scope-') as tmp,sync_playwright() as pw:
 root=Path(tmp)
 static=root/'apps'/'games'/'brinewake'
 shutil.copytree(bundle,static)
 (root/'index.html').write_text('<title>Origin home</title>')
 base=serve(root)
 url=base+'apps/games/brinewake/'
 browser=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
 p=browser.new_page()
 errors=[]
 p.on('pageerror',lambda ex:errors.append(str(ex)))
 p.goto(base)
 p.evaluate("""async()=>{
   localStorage.setItem('fixture:sentinel','unchanged')
   await caches.open('fixture:sentinel')
   await caches.open('brinewake:obsolete')
 }""")
 p.goto(url+'index.html')
 p.wait_for_function('navigator.serviceWorker.controller!=null')
 assert p.evaluate("navigator.serviceWorker.ready.then(r=>r.scope)")==url
 before=p.evaluate('caches.keys()')
 assert len(before)==2 and 'fixture:sentinel' in before and 'brinewake:obsolete' not in before
 p.keyboard.press('Enter')
 p.wait_for_function('!!localStorage.getItem("brinewake:save")')
 # Change the cache version only in the temporary deployment.
 worker=static/'sw.js'
 current=next(c for c in before if c.startswith('brinewake:'))
 worker.write_text(worker.read_text().replace(current,'brinewake:fixture-next'))
 p.evaluate('''async()=>{
   const reg=await navigator.serviceWorker.ready
   const activated=new Promise(r=>navigator.serviceWorker.addEventListener('controllerchange',()=>r(true),{once:true}))
   await reg.update()
   return Promise.race([activated,new Promise((_,reject)=>setTimeout(()=>reject(Error("Upgrade timeout")),10000))])
 }''')
 for i in range(100):
  if current not in p.evaluate('caches.keys()'):break
  p.wait_for_timeout(50)
 assert set(p.evaluate('caches.keys()'))=={'fixture:sentinel','brinewake:fixture-next'}
 p.context.set_offline(True)
 p.goto(url+'?demo=1')
 p.wait_for_selector('#mainMenu button')
 assert p.locator('#mainMenu button').first.inner_text()=='Continue'
 p.keyboard.press('Enter')
 p.wait_for_function('window["brinewake:status"]().screen==="field"')
 p.context.set_offline(False)
 p.keyboard.press('Escape')
 p.locator('#modal button').last.click()
 p.get_by_text('Exit',exact=True).click()
 p.wait_for_url(base,timeout=5000)
 assert p.title()=='Origin home'
 assert p.evaluate('navigator.serviceWorker.controller===null')
 assert p.evaluate('localStorage.getItem("fixture:sentinel")')=='unchanged'
 keys=p.evaluate('Object.keys(localStorage)')
 assert all(k.startswith('brinewake:') or k=='fixture:sentinel' for k in keys)
 assert not errors,errors
 print('Subpath, upgrade to next worker, offline play, exit to root and unrelated state passed.',keys)
 browser.close()
