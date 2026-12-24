// Real-time keyboard+mouse path (no agent mode): title nav by keys, fly, shoot, tether, kick, vent, pause, settings.
export default async ({ page, shot, log, sleep }) => {
  await sleep(2500);
  const foc = () => page.evaluate(() => document.activeElement && document.activeElement.innerText);
  log('focus0', await foc());
  await page.keyboard.press('ArrowDown'); await sleep(150); log('focus1', await foc());
  await page.keyboard.press('ArrowUp'); await sleep(150);
  await page.keyboard.press('Enter'); await sleep(1500); await page.keyboard.press('Enter'); await sleep(2500);
  await page.mouse.move(900, 300);
  await page.keyboard.down('KeyD'); await sleep(1200); await page.keyboard.up('KeyD');
  await page.mouse.down(); await sleep(1500); await shot('k_fire'); await page.mouse.up();
  await page.keyboard.press('Space'); await sleep(300); await page.keyboard.press('KeyF'); await sleep(600);
  await page.mouse.down({ button: 'right' }); await sleep(500); await page.mouse.up({ button: 'right' });
  log('hint', await page.evaluate(() => document.querySelector('.hud-hint')?.innerText), '| obj', await page.evaluate(() => document.querySelector('.hud-obj-t')?.innerText), '| cursor', await page.evaluate(() => getComputedStyle(document.body).cursor));
  await page.mouse.wheel(0, 600); await sleep(800); await shot('k_zoomout');
  await page.mouse.wheel(0, -1500); await sleep(900); await shot('k_zoomin');
  await page.keyboard.press('Escape'); await sleep(600); await shot('k_pause'); log('pause focus', await foc());
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await sleep(600); await shot('k_settings');
  await page.keyboard.press('Escape'); await sleep(400); await page.keyboard.press('Escape'); await sleep(400);
  log('resumed?', await page.evaluate(() => document.querySelectorAll('#ui .menu').length));
};
