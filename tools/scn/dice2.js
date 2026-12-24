export default async ({ page, shot, log, sleep }) => {
  const bp = (fn, ...a) => page.evaluate(([fn, a]) => window.badPenny[fn](...a), [fn, a]);
  await sleep(2500);
  await page.evaluate((s) => localStorage.setItem('bad-penny:save', s), process.env.BP_SAVE); await page.reload(); await sleep(2500);
  await bp('click', 'Continue'); await sleep(2500);
  await bp('click', 'MESS'); await sleep(900); await shot('d2_mess');
  const ui = await bp('ui'); const laz = ui.find((u) => /^LAZ .*W\d/.test(u.text) || /House rules\. His house/.test(u.text)); log(JSON.stringify(laz));
  await bp('click', laz.i); await sleep(1000); await bp('click', 'START'); await sleep(1500);
  await bp('click', 'ROLL'); await sleep(1800); await shot('d2_roll1'); log(JSON.stringify((await bp('ui')).map((u) => u.text)).slice(0, 700));
  await bp('click', 'PUSH'); await sleep(1800); await shot('d2_roll2');
  await bp('click', 'BANK'); await sleep(4500); await shot('d2_ai');
};
