import { mk } from './bot';
// A: 1920x1080 real time (no step-lock) fight on the road
{
  const b = await mk({ viewport: { width: 1920, height: 1080 } });
  const { g, s, shot } = b as any;
  await b.s.tap('Enter'); await b.s.sleep(800);
  let burst = 0; const t0 = Date.now(); let hits = 0, hp0 = 110;
  await b.run('rt-fight', 55000, async (o: any) => {
    const near = (o.entities || []).filter((e: any) => e.hostile && e.dist < 2.5);
    if (near.length && burst < 3 && Date.now() - t0 > 9000 + burst * 2500) { burst++; await shot('c_1080_fight' + burst); console.log('  shot', burst, near.map((e: any) => e.def + ':' + e.anim).join(',')); }
    const p = o.players?.[0]; if (p && p.hp < hp0) { hits++; hp0 = p.hp; }
    return false;
  });
  const fps = await b.s.eval(`new Promise(r=>{let n=0;const t0=performance.now();const f=()=>{n++;if(performance.now()-t0>2000)r(n/2);else requestAnimationFrame(f)};requestAnimationFrame(f)})`);
  console.log('1080 fps', fps, 'times hurt', hits);
  await shot('c_1080_end');
  console.log('errors', JSON.stringify(b.s.errors).slice(0, 300));
  await b.s.close();
}
// B: touch 844x390
{
  const b = await mk({ viewport: { width: 844, height: 390 }, touch: true, mobile: true });
  const { shot } = b; const page = b.s.page;
  await b.s.sleep(1000); await shot('d_touch_title');
  console.log('touch title', JSON.stringify(await b.ui()).slice(0, 300));
  // tap New Game by text
  const pos: any = await b.s.eval(`(()=>{const els=[...document.querySelectorAll('*')].filter(e=>e.children.length===0&&/new game/i.test(e.textContent||''));const r=els[0]?.getBoundingClientRect();return r?{x:r.x+r.width/2,y:r.y+r.height/2,n:els.length}:null})()`);
  console.log('newgame el', JSON.stringify(pos));
  if (pos) await page.touchscreen.tap(pos.x, pos.y); else await page.touchscreen.tap(422, 200);
  await b.s.sleep(1500);
  let o = await b.s.observe(); console.log('touch phase', o.phase);
  if (o.phase === 'title') { await page.touchscreen.tap(pos?.x ?? 422, pos?.y ?? 200); await b.s.sleep(1200); o = await b.s.observe(); console.log('touch phase2', o.phase); }
  await shot('d_touch_play');
  // drag left stick via CDP touch
  const cdp = await page.context().newCDPSession(page);
  const x0 = o.players?.[0]?.x;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 110, y: 290, id: 1 }] });
  await b.s.sleep(100);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 50, y: 290, id: 1 }] });
  await b.s.sleep(1500);
  await shot('d_touch_move');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  o = await b.s.observe(); console.log('touch moved x', x0, '->', o.players?.[0]?.x);
  const btns: any = await b.s.eval(`(()=>[...document.querySelectorAll('button,[role=button],[class*=touch] *')].map(e=>{const r=e.getBoundingClientRect();return r.width>8?(e.textContent||e.className||'').toString().slice(0,14)+'@'+Math.round(r.width)+'x'+Math.round(r.height):null}).filter(Boolean).slice(0,30))()`);
  console.log('touch controls', JSON.stringify(btns));
  console.log('errors', JSON.stringify(b.s.errors).slice(0, 300));
  await b.s.close();
}
