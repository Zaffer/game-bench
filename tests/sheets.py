"""Ensure whole atlases and cached harbour pieces load with either path."""
from browser import *
for fallback in [False,True]:
 page=connect(debug=True)
 if fallback:page.add_init_script("window.createImageBitmap=undefined;window.requestIdleCallback=undefined;")
 def hook(route):
    resp=route.fetch()
    route.fulfill(response=resp,body=resp.text()+"\nwindow.loaded=()=>[sheets.filter(Boolean).length,atlasCache.size];")
 page.route("**/render.js",hook)
 page.reload()
 page.wait_for_function("loaded()[0]===4&&loaded()[1]>=12")
 print(fallback,page.evaluate('loaded()'))
 page.keyboard.press("Enter")
 snap(page,"harbour"+str(int(fallback)),700)
 page.close()
browser.close();pw.stop();assert not errors,errors
