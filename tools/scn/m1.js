import { runBot } from './bot.js';
export default async ({ page, shot, log, sleep }) => {
  await sleep(2500);
  await page.evaluate(() => window.badPenny.click('New game'));
  await sleep(1200); await page.evaluate(() => window.badPenny.press('ok'));
  await sleep(1500);
  let r = await runBot(page, { maxSim: 70 }); log(r.log.join('\n')); await shot('m1_a');
  r = await runBot(page, { maxSim: 60 }); log(r.log.join('\n')); await shot('m1_b');
  r = await runBot(page, { maxSim: 500 }); log(r.log.join('\n'));
  log(JSON.stringify(r.last).slice(0, 1800)); log('scene', r.scene, 'sim', r.sim, 'real', r.real);
  await sleep(1500); await shot('m1_end');
};
