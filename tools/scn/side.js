// Side salvage: tag a crate in M2 by keeping it on the cable.
export default async ({ page, shot, log, sleep }) => {
  const bp = (fn, ...a) => page.evaluate(([fn, a]) => window.badPenny[fn](...a), [fn, a]);
  await sleep(2500);
  await page.evaluate((s) => localStorage.setItem('bad-penny:save', s), process.env.BP_SAVE); await page.reload(); await sleep(2500);
  await bp('click', 'Continue'); await sleep(2500);
  await bp('click', 'BRIDGE'); await sleep(600); await bp('click', 'LAUNCH'); await sleep(3000);
  let o = await bp('state');
  for (let i = 0; i < 300; i++) {
    if (o.scene !== 'play') break;
    if (o.mission.cutscene) { o = await bp('act', { ms: 500 }); continue; }
    const c = (o.props || []).filter((q) => q.kind === 'cargo').sort((a, b) => a.dist - b.dist)[0];
    if (!c) { log('no cargo in view', JSON.stringify((o.props || []).map((q) => q.kind))); break; }
    o = await bp('act', { moveTo: c.id, stopAt: 6, aimAt: c.id, tether: c.dist < 11, ms: 200 });
    if (i % 15 === 0) log(i, 'crate dist', Math.round(c.dist), 'scrap', o.mission.scrap ?? o.scrap, 'tether', JSON.stringify(o.player.tether));
    if (!(o.props || []).some((q) => q.id === c.id)) { log('crate gone at step', i, 'cargo left', (o.props || []).filter((q) => q.kind === 'cargo').length, 'comms', JSON.stringify((o.comms || []).slice(-1))); await shot('side'); break; }
  }
};
