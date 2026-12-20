// Session 13: phone-landscape touch layout and 1080p.
import { open, brief } from './lib';
{
  const j = await open({ viewport: { width: 844, height: 390 }, touch: true });
  await j.sleep(1200); await j.shot('13_touch_title'); console.log('touch title', (await j.ui()).text.slice(0, 200));
  const box = await j.ev<any>(`(()=>{const els=[...document.querySelectorAll('*')].filter(e=>e.children.length===0&&/Continue/.test(e.textContent||''));const r=els[0]?.getBoundingClientRect();return r?{x:r.x+r.width/2,y:r.y+r.height/2}:null})()`);
  console.log('continue at', JSON.stringify(box));
  if (box) await j.page.touchscreen.tap(box.x, box.y); else await j.page.touchscreen.tap(422, 200);
  await j.sleep(2000); await j.shot('13_touch_play'); let o = await j.obs(); console.log('touch play', brief(o).slice(0, 200), '| ui:', (await j.ui()).text.slice(0, 200));
  // drag the left stick
  const cdp = await j.page.context().newCDPSession(j.page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 110, y: 290, id: 1 }] }); await j.sleep(80);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 160, y: 260, id: 1 }] }); await j.sleep(900); await j.shot('13_touch_stick');
  const o2 = await j.obs(); console.log('moved by stick', (o2.players[0].x - o.players[0].x).toFixed(2), (o2.players[0].y - o.players[0].y).toFixed(2));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await j.sleep(200);
  // menu button top right-ish
  const btns = await j.ev<any>(`[...document.querySelectorAll('button,[role=button]')].map(e=>{const r=e.getBoundingClientRect();return {t:(e.textContent||e.getAttribute('aria-label')||'').slice(0,20),x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2),w:Math.round(r.width),h:Math.round(r.height)}}).filter(b=>b.w>0)`);
  console.log('touch buttons', JSON.stringify(btns).slice(0, 1500));
  await j.ev(`window.gloamwick.ui.actions(['journal'])`); await j.sleep(600); await j.shot('13_touch_journal'); console.log('journal', (await j.ui()).text.slice(0, 200));
  await j.ev(`window.gloamwick.ui.actions(['tabR'])`); await j.sleep(400); await j.shot('13_touch_map');
  await j.ev(`window.gloamwick.ui.actions(['cancel'])`); await j.sleep(400);
  await j.close();
}
{
  const j = await open({ viewport: { width: 1920, height: 1080 }, query: 'agent=1' });
  await j.sleep(1000); await j.shot('13_1080_title');
  await j.ev(`window.gloamwick.ui.actions(['confirm'])`); await j.ev(`window.gloamwick.advance(800)`); await j.shot('13_1080_play');
  const t0 = Date.now(); await j.ev(`window.gloamwick.advance(200000)`); let o = await j.obs(); console.log('1080 after wait', brief(o).slice(0, 300), 'wall', Date.now() - t0);
  await j.shot('13_1080_night');
  await j.ev(`window.gloamwick.press('Lantern', 600)`); await j.shot('13_1080_night_shuttered'); await j.ev(`window.gloamwick.press('Lantern', 300)`);
  await j.ev(`window.gloamwick.setStepLock(false)`); await j.sleep(500);
  console.log('fps 1080', await j.ev(`new Promise(r=>{let n=0;const t=performance.now();const f=()=>{n++;if(performance.now()-t<1000)requestAnimationFrame(f);else r(n)};requestAnimationFrame(f)})`));
  await j.ev(`window.gloamwick.setStepLock(true)`);
  await j.ev(`window.gloamwick.ui.actions(['journal'])`); await j.ev(`window.gloamwick.advance(300)`); await j.shot('13_1080_journal');
  await j.close();
}
