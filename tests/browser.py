"""Local Chrome inspection. Serve dist at http://127.0.0.1:8761 first."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,time,os
SCREEN=Path('/tmp/brine-pics')
SCREEN.mkdir(exist_ok=True)
BASE=os.getenv('BRINE_URL','http://127.0.0.1:8761/')
pw=sync_playwright().start()
browser=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--disable-dev-shm-usage'])
errors=[]
def connect(w=1280,h=720,mobile=False,debug=False):
 page=browser.new_page(viewport={'width':w,'height':h},has_touch=mobile,is_mobile=mobile,service_workers='block' if debug else 'allow')
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
 if debug:
  def hook(route):
   response=route.fetch()
   route.fulfill(response=response,body=response.text()+'\nwindow.testing={get s(){return s},get screen(){return screen},view,hud,controls,crew,sendAction,resume,begin,action,tick,nav,events,settings,together,forge,pause,pack,ending,signal,map,help,title,save,opt};')
  page.route('**/main.js',hook)
 page.goto(BASE)
 page.wait_for_selector('#mainMenu button')
 page.evaluate('document.fonts.ready')
 return page
def snap(page,name,wait=200):
 page.wait_for_timeout(wait)
 page.screenshot(path=SCREEN/(name+'.png'))
def log(page):
 print(page.evaluate('''()=>{const {s,screen}=testing,a=s?.players[0];return{screen,x:a?.x,y:a?.y,hp:a?.hp,zone:a?.zone,msg:document.querySelector('#notice.show')?.textContent}}'''))
def views():
 for w,h in [(390,844),(844,390),(2560,1080),(1280,720),(360,640),(1024,768)]:
  p=connect(w,h,w<900,True)
  snap(p,f'title{w}')
  p.locator('#mainMenu button').first.click()
  snap(p,f'play{w}',450)
  for key,name in [('m','map'),('i','pack'),('Escape','pause')]:
    p.keyboard.press(key);snap(p,f'{name}{w}')
    p.keyboard.press('Escape')
  p.close()
def run():
 p=connect(debug=True)
 p.keyboard.press('Enter')
 p.wait_for_timeout(600)
 p.keyboard.down('a');p.keyboard.down('w');p.keyboard.down('j')
 for i in range(10):
  p.wait_for_timeout(720);log(p)
  if i%3==0:snap(p,f'run{i}')
 p.close()
def places():
 p=connect(debug=True)
 p.keyboard.press('Enter')
 for i,(x,y) in enumerate([(0,0),(0,245),(-360,-332),(450,-388),(-855,-716),(850,-739),(0,-792),(0,-1445),(-432,405),(1102,-304),(-1042,-250)]):
  p.evaluate(f'''()=>{{const {{s,view}}=testing;s.p.tide=2;Object.assign(s.players[0],{{x:{x},y:{y},inv:10}});view.init=false}}''')
  snap(p,'place'+str(i),800)
 p.close()
if __name__=='__main__':
 for name in sys.argv[1:]:globals()[name]()
 browser.close();pw.stop()
 print('Errors',errors)
 assert not errors
