// Layout shots: phone landscape (touch), ultrawide, TV. Usage: bun tests/play/shots.ts [dir]
import { openGame, launch } from '../harness';
const dir = process.argv[2];
const browser = await launch();
const cases = [
  { name: 'phone', viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, touch: true, mobile: true },
  { name: 'ultrawide', viewport: { width: 3440, height: 1440 } },
  { name: 'tv', viewport: { width: 1920, height: 1080 } },
];
for (const c of cases) {
  const s = await openGame({ ...c, browser, dir } as any);
  await s.sleep(800);
  if (c.touch) { await s.page.touchscreen.tap(422, 200); await s.sleep(300); }
  await s.eval(`(async()=>{ const g=window.gloamwick; await g.ui.actions(['confirm']); })()`);
  await s.sleep(2500);
  for (let i = 0; i < 6; i++) { await s.eval(`window.gloamwick.ui.actions(['confirm'])`); await s.sleep(250); }
  await s.sleep(500);
  await s.screenshot('shot-' + c.name);
  console.log(c.name, 'errors:', s.errors.slice(0, 5).join(' | ').slice(0, 600));
  await s.context.close();
}
await browser.close(); process.exit(0);
