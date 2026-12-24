export default async ({ page, log, sleep }) => {
  await sleep(2500);
  const foc = () => page.evaluate(() => document.activeElement && document.activeElement.innerText.replace(/\s+/g, ' ').slice(0, 40));
  await page.keyboard.press('ArrowDown'); await sleep(200); log('focus', await foc());
  await page.keyboard.press('Enter'); await sleep(700); log('in settings? focus', await foc(), await page.evaluate(() => document.querySelectorAll('#ui .menu').length));
  // go to a toggle: find 'Controller vibration' row button and focus it via keys
  for (let i = 0; i < 14; i++) { await page.keyboard.press('ArrowDown'); await sleep(60); const t = await page.evaluate(() => document.activeElement.closest('.set-row')?.querySelector('label')?.innerText); if (/vibration/i.test(t || '')) break; }
  log('row', await page.evaluate(() => document.activeElement.closest('.set-row')?.innerText.replace(/\s+/g, ' ')));
  await page.keyboard.press('Enter'); await sleep(300);
  log('after 1 enter', await page.evaluate(() => document.activeElement.closest('.set-row')?.innerText.replace(/\s+/g, ' ')));
  await page.keyboard.press('Enter'); await sleep(300);
  log('after 2 enters', await page.evaluate(() => document.activeElement.closest('.set-row')?.innerText.replace(/\s+/g, ' ')));
  // fast down+enter on title
  await page.keyboard.press('Escape'); await sleep(500); log('title focus', await foc());
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowUp'); log('fast nav focus (sync?)', await foc());
};
