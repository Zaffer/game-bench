from local import BASE
from playwright.sync_api import sync_playwright
from tempfile import TemporaryDirectory
with sync_playwright() as pw, TemporaryDirectory(prefix='brine-chrome-') as path:
 ctx=pw.chromium.launch_persistent_context(path,executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--disable-dev-shm-usage'])
 p=ctx.pages[0]
 p.goto(BASE)
 p.wait_for_function('!!navigator.serviceWorker.controller')
 result=ctx.new_cdp_session(p).send('Page.getInstallabilityErrors')
 print(result)
 assert not result['installabilityErrors']
 ctx.close()
