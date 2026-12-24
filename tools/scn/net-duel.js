// Online duel test (bun tools/net-test.js tools/scn/net-duel.js): host opens a duel room, guest joins, duel auto-starts,
// guest input drives player 2 on the host, guest disconnect sends the host home without errors.
export default async ({ host, guest, sleep, check, log, rtc }) => {
  await sleep(3000);
  await host.bp('click', 'Continue'); await guest.bp('click', 'Continue'); await sleep(1800);
  await host.bp('click', 'SIM POD'); await sleep(600);
  await host.bp('click', 'Host online room'); await sleep(500);
  const code = await host.page.evaluate(() => { const b = document.getElementById('net-badge'); return b ? b.dataset.code : null; });
  check(/^[A-Z]{4}$/.test(code || ''), 'duel room code', String(code));
  await guest.bp('click', 'SIM POD'); await sleep(600);
  await guest.bp('click', 'Join online room'); await sleep(500);
  for (const ch of code) { await guest.page.evaluate((c) => { const b = [...document.querySelectorAll('.code-k')].find((k) => k.textContent.trim() === c); b && b.click(); }, ch); await sleep(60); }
  await guest.bp('click', 'Connect');
  if (rtc) { for (let i = 0; i < 58; i++) { if ((await guest.info()).linked) { log('linked after ~' + i + 's'); break; } await sleep(1000); } }
  await sleep(3500);
  for (let i = 0; i < 12; i++) { await host.bp('act', { ms: 250 }); await sleep(60); }
  await sleep(600);
  let hi = await host.info(), gi = await guest.info(); const hs = await host.bp('state');
  log('host', JSON.stringify(hi).slice(0, 400)); log('guest', JSON.stringify(gi).slice(0, 400));
  check(hi.state === 'play' && hs.mission && hs.mission.id === 'duel', 'duel auto-started on the host', hi.state);
  check(hi.players.length === 2 && hi.players[1].remote, 'player 2 is the remote guest');
  check(gi.state === 'net' && gi.me && gi.me.index === 1, 'guest is in the duel as player 2');
  const x0 = hi.players[1].x;
  await guest.bp('act', { move: [-1, 0], aim: [-1, 0], fire: true, ms: 100 });
  for (let i = 0; i < 8; i++) { await host.bp('act', { ms: 250 }); await sleep(50); }
  await sleep(300);
  hi = await host.info(); gi = await guest.info();
  check(x0 - hi.players[1].x > 5, 'guest flies its duel ship on the host', `dx=${(hi.players[1].x - x0).toFixed(1)}`);
  check(gi.bullets > 0 || hi.bullets > 0, 'guest fire produces bullets', `${hi.bullets}/${gi.bullets}`);
  await host.shot('net_duel_host'); await guest.shot('net_duel_guest');
  // rival leaves → host is sent home, no throw
  await guest.bp('press', 'start'); await sleep(300); await guest.bp('click', 'Leave session'); await sleep(3000);
  hi = await host.info(); gi = await guest.info();
  check(hi.state === 'hub' && hi.guests === 0, 'host returned to hub after rival left', hi.state + ' ' + hi.guests);
  check(gi.state === 'hub' && gi.role === null, 'guest back in hub', gi.state);
};
