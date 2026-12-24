export default async ({ page, shot, log, sleep }) => {
  const bp = (fn, ...a) => page.evaluate(([fn, a]) => window.badPenny[fn](...a), [fn, a]);
  await sleep(2500);
  await page.evaluate((s) => localStorage.setItem('bad-penny:save', s), process.env.BP_SAVE); await page.reload(); await sleep(2500);
  await bp('click', 'Continue'); await sleep(2500);
  const tag = process.env.TAG || 's';
  await bp('click', 'HANGAR'); await sleep(700); await bp('click', 'FITTING'); await sleep(1200); await shot(tag + '_hangar'); log(JSON.stringify(await bp('ui')).slice(0, 900));
  await bp('press', 'tabR'); await sleep(800); await shot(tag + '_fab');
  await bp('press', 'back'); await sleep(600); await bp('press', 'back'); await sleep(600);
  await bp('click', 'MESS'); await sleep(700); await bp('click', 'LAZ House'); await sleep(1200); await shot(tag + '_dice0'); log(JSON.stringify(await bp('ui')).slice(0, 700));
  await bp('click', 'START'); await sleep(2500); await shot(tag + '_dice1'); log(JSON.stringify(await bp('ui')).slice(0, 500));
  await bp('click', 'PUSH'); await sleep(2500); await shot(tag + '_dice2');
  await bp('press', 'back'); await sleep(500); log(JSON.stringify(await bp('ui')).slice(0, 300));
};
