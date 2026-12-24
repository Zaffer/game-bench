export default async ({ page, log, sleep }) => {
  await sleep(4000);
  const r = await page.evaluate(async () => { const reg = await navigator.serviceWorker.getRegistration(); const keys = await caches.keys(); const c = keys.length ? await (await caches.open(keys[0])).keys() : []; const m = await (await fetch('manifest.webmanifest')).json(); return { scope: reg && reg.scope, active: !!(reg && reg.active), caches: keys, cached: c.map((q) => new URL(q.url).pathname), manifest: { name: m.name, display: m.display, start: m.start_url, scope: m.scope, icons: m.icons.length }, ls: Object.keys(localStorage) }; });
  log(JSON.stringify(r));
  await page.context().setOffline(true); await page.reload(); await sleep(5000);
  log('offline reload →', JSON.stringify(await page.evaluate(() => ({ title: document.title, hasApi: !!window.badPenny, scene: window.badPenny && window.badPenny.state().scene }))));
  await page.context().setOffline(false);
};
