// Online co-op protocol test (run with: bun tools/net-test.js tools/scn/net.js). Host + guest pages, BroadcastChannel transport.
export default async ({ host, guest, sleep, check, log, rtc }) => {
  await sleep(3000);
  await host.bp('click', 'Continue'); await guest.bp('click', 'Continue'); await sleep(1800);
  // host opens a co-op room from the SIM POD
  await host.bp('click', 'SIM POD'); await sleep(600);
  let r = await host.bp('click', 'Host online co-op'); await sleep(500);
  const code = await host.page.evaluate(() => { const b = document.getElementById('net-badge'); return b ? b.dataset.code : null; });
  check(/^[A-Z]{4}$/.test(code || ''), 'host shows a 4-letter room code', String(code) + ' ' + JSON.stringify(r));
  // guest joins with the code
  await guest.bp('click', 'SIM POD'); await sleep(600);
  await guest.bp('click', 'Join online co-op'); await sleep(500);
  for (const ch of code) { await guest.page.evaluate((c) => { const b = [...document.querySelectorAll('.code-k')].find((k) => k.textContent.trim() === c); b && b.click(); }, ch); await sleep(60); }
  r = await guest.bp('click', 'Connect'); await sleep(rtc ? 100 : 1200);
  if (rtc) { for (let i = 0; i < 40; i++) { if ((await guest.info()).linked) break; await sleep(1000); } await sleep(1000); }
  let hi = await host.info(), gi = await guest.info();
  check(hi.guests === 1, 'host sees 1 guest', JSON.stringify(hi).slice(0, 160));
  check(gi.linked && gi.role === 'guest', 'guest linked', JSON.stringify(gi).slice(0, 160));
  const waitTxt = await guest.page.evaluate(() => (document.getElementById('net-wait') || {}).textContent);
  check(/Connected to ROOM/.test(waitTxt || ''), 'guest shows waiting modal', waitTxt);
  await guest.shot('net_guest_wait');
  if (!gi.linked) return;
  // host launches a contract from the bridge
  await host.bp('press', 'back'); await sleep(400);
  await host.bp('click', 'BRIDGE'); await sleep(700);
  r = await host.bp('click', 'Take contract'); log('launch:', JSON.stringify(r).slice(0, 120));
  await sleep(2500);
  for (let i = 0; i < 6; i++) { await host.bp('act', { ms: 250 }); await sleep(60); }
  await sleep(800);
  hi = await host.info(); gi = await guest.info();
  log('host', JSON.stringify(hi)); log('guest', JSON.stringify(gi));
  check(hi.state === 'play' && hi.players.length === 2 && hi.players[1].remote, 'host spawned a remote ship for the guest');
  check(gi.state === 'net' && gi.ready, 'guest entered replica state');
  check(gi.players.length === 2 && !!gi.me, 'guest has replica players incl. its own ship');
  check(gi.rocks > 10 && gi.rocks === hi.rocks, 'guest has the rock field', `${gi.rocks} vs ${hi.rocks}`);
  check(gi.me && gi.me.index === 1, 'guest owns player index 1');
  // guest input moves its ship on the HOST
  const before = (await host.bp('state')).partner; const g0 = (await guest.info()).me;
  await guest.bp('act', { move: [1, 0], aim: [0, 1], fire: true, ms: 100 });
  for (let i = 0; i < 8; i++) { await host.bp('act', { ms: 250 }); await sleep(50); }
  await sleep(300);
  const after = (await host.bp('state')).partner; const g1 = (await guest.info()).me;
  hi = await host.info();
  log('partner before/after', JSON.stringify(before), JSON.stringify(after), 'guest me', JSON.stringify(g0), JSON.stringify(g1));
  check(after && before && after.x - before.x > 5, 'guest stick moved its ship on the host', `dx=${after && before ? (after.x - before.x).toFixed(1) : '?'}`);
  check(g1 && g0 && g1.x - g0.x > 5, 'guest sees its own ship move', `dx=${g1 && g0 ? (g1.x - g0.x).toFixed(1) : '?'}`);
  check(Math.abs(hi.players[1].aim - Math.PI / 2) < 0.2, 'guest aim reached the host', `aim=${hi.players[1].aim}`);
  check(Math.abs(g1.x - after.x) < 2.5, 'replica position tracks the host', `${g1.x} vs ${after.x}`);
  // host fights for a while; guest keeps replicating (enemies, bullets, HUD)
  await guest.bp('act', { move: [0, 0], fire: false, ms: 50 });
  let maxE = 0, maxB = 0;
  for (let i = 0; i < 24; i++) { const o = await host.bp('act', { ms: 250, fire: true }); const e = (o.enemies || [])[0]; if (e) await host.bp('act', { aimAt: e.id, fire: true, ms: 50 }); await sleep(40); if (i % 4 === 3) { gi = await guest.info(); maxE = Math.max(maxE, gi.enemies); maxB = Math.max(maxB, gi.bullets); } }
  await sleep(300);
  hi = await host.info(); gi = await guest.info();
  log('host', JSON.stringify(hi).slice(0, 300)); log('guest', JSON.stringify(gi).slice(0, 300));
  check(maxE > 0, 'guest saw enemies', `max ${maxE}`);
  check(maxB > 0, 'guest saw bullets', `max ${maxB}`);
  check(gi.obj && gi.obj === hi.obj, 'objective text replicated', gi.obj);
  check(Math.abs(gi.time - hi.time) < 1, 'sim clock replicated', `${gi.time} vs ${hi.time}`);
  await host.shot('net_host'); await guest.shot('net_guest');
  // guest pause menu opens and resumes
  await guest.bp('press', 'start'); await sleep(300);
  const gm = await guest.bp('ui'); check(gm.some((u) => /Leave session/i.test(u.text)), 'guest pause menu offers Leave session', JSON.stringify(gm.map((u) => u.text)));
  await guest.bp('click', 'Resume'); await sleep(200);
  // host abandons → guest returns to hub, still linked
  await host.bp('press', 'start'); await sleep(400);
  await host.bp('click', 'Abandon'); await sleep(400); await host.bp('click', 'Leave'); await sleep(2600);
  hi = await host.info(); gi = await guest.info();
  check(hi.state === 'hub' && hi.guests === 1, 'host back in hub with guest still linked', hi.state + ' ' + hi.guests);
  check(gi.state === 'hub' && gi.linked, 'guest back in hub, still linked', gi.state);
  // relaunch → guest pulled in again
  await host.bp('click', 'BRIDGE'); await sleep(700);
  await host.bp('click', 'Take contract'); await sleep(2500);
  for (let i = 0; i < 4; i++) { await host.bp('act', { ms: 250 }); await sleep(60); }
  await sleep(600);
  gi = await guest.info(); check(gi.state === 'net' && !!gi.me, 'guest pulled into the second mission', JSON.stringify(gi).slice(0, 120));
  // guest leaves mid-mission → host removes the ship and keeps playing
  await guest.bp('press', 'start'); await sleep(300); await guest.bp('click', 'Leave session'); await sleep(1500);
  for (let i = 0; i < 4; i++) { await host.bp('act', { ms: 250 }); await sleep(60); }
  hi = await host.info(); gi = await guest.info();
  check(hi.guests === 0 && hi.players.length === 1 && hi.state === 'play', 'host dropped the guest ship and plays on', JSON.stringify(hi).slice(0, 160));
  check(gi.state === 'hub' && gi.role === null, 'guest is back in its hub, unlinked', gi.state + ' ' + gi.role);
  // late join: guest re-joins while the host is mid-mission
  await guest.bp('click', 'SIM POD'); await sleep(600); await guest.bp('click', 'Join online co-op'); await sleep(500);
  for (const ch of code) { await guest.page.evaluate((c) => { const b = [...document.querySelectorAll('.code-k')].find((k) => k.textContent.trim() === c); b && b.click(); }, ch); await sleep(60); }
  await guest.bp('click', 'Connect'); await sleep(1500);
  for (let i = 0; i < 6; i++) { await host.bp('act', { ms: 250 }); await sleep(80); }
  await sleep(800);
  hi = await host.info(); gi = await guest.info();
  check(hi.players.length === 2 && gi.state === 'net' && !!gi.me && gi.rocks === hi.rocks, 'late join: guest spawned into the running mission', JSON.stringify(gi).slice(0, 200));
  await guest.shot('net_guest_late');
  // host closes the room → guest returns to hub with a toast, nothing throws
  await host.page.evaluate(() => 0);
  await host.bp('press', 'start'); await sleep(300); await host.bp('click', 'Abandon'); await sleep(300); await host.bp('click', 'Leave'); await sleep(2600);
  await host.bp('click', 'SIM POD'); await sleep(600); await host.bp('click', 'Host online co-op'); await sleep(400); await host.bp('click', 'Close room'); await sleep(1500);
  hi = await host.info(); gi = await guest.info();
  check(hi.role === null, 'host closed the room'); check(gi.role === null && gi.state === 'hub', 'guest dropped to hub when the host left', gi.state + ' ' + gi.role);
  // re-hosting works
  await host.bp('click', 'Host online co-op'); await sleep(400);
  hi = await host.info(); check(hi.role === 'host' && /^[A-Z]{4}$/.test(hi.code), 're-hosting opens a fresh room', hi.code);
};
