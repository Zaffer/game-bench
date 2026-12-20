// Dev build: walk up to the inn card table, play Vigil through the real interaction with ui actions (1080p) and taps (phone),
// check the first-win reward lands once, fold = loss, deck editor, and save -> reload keeps the collection.
import { openGame } from '../harness';
const DIR = process.env.GW_DIR || '.cache/dev-cards';
const fails: string[] = [];
const ok = (c: unknown, what: string) => { console.log((c ? '  ok   ' : '  FAIL ') + what); if (!c) fails.push(what); };

async function boot(viewport: { width: number; height: number }, touch: boolean) {
  const s = await openGame({ dir: DIR, query: 'agent=1', viewport, touch, mobile: touch });
  const A = <T>(code: string) => s.eval<T>(`(async()=>{ const A=window.gloamwick, D=window.__dbg, G=D.G, C=G.cards; ${code} })()`);
  return { s, A };
}
async function toPlaying(s: any, A: any) {
  await s.sleep(800); await A(`await A.ui.actions(['confirm'])`); await A(`await A.advance(2500)`);
  for (let i = 0; i < 14; i++) { const o = await A(`return A.observe()`); if (o.phase === 'dialog') await A(`await A.ui.actions(['confirm'])`); else if (o.phase === 'playing') break; await A(`await A.advance(200)`); }
}
async function toTable(s: any, A: any) {
  await A(`const r=G.world.object('card_table:inn'); D.tp(r.obj.x+1.0, r.obj.y+0.4); await A.advance(400)`);
  const o = await A(`return A.observe()`);
  console.log('  prompt at table:', JSON.stringify(o.prompt || o.prompts || null));
  await A(`await A.press('Interact',150)`); await s.sleep(300);
  return A(`return G.ui.currentScreen()`);
}
const peek = (A: any) => A(`return C.peek()`);
async function waitStage(s: any, A: any, want: (p: any) => boolean, ms = 30000) { const t0 = Date.now(); for (;;) { const p = await peek(A); if (want(p)) return p; if (Date.now() - t0 > ms) return p; await s.sleep(60); } }
/** play the focused card into the suggested lane until the hand is counted */
async function playHand(s: any, A: any, shots: string[] = []) {
  for (let r = 0; r < 6; r++) {
    const p = await waitStage(s, A, q => q.stage === 'hand' || q.view === 'result');
    if (p.view === 'result') return p;
    if (shots[r]) { await s.sleep(350); await s.screenshot(shots[r]); }
    await A(`await A.ui.actions(['confirm'])`); await s.sleep(40);
    if (r === 0 && shots.length) await s.screenshot(shots[0] + '-lane');
    await A(`await A.ui.actions(['confirm'])`);
    await waitStage(s, A, q => q.stage !== 'hand' || q.round !== p.round);
  }
  return waitStage(s, A, q => q.view === 'result');
}

// ---------------------------------------------------------------- 1080p, keyboard / pad path
{
  const { s, A } = await boot({ width: 1920, height: 1080 }, false);
  await toPlaying(s, A);
  ok((await toTable(s, A)) === 'cards', 'Interact at the inn table opens the cards screen');
  ok(await A(`return G.ui.blocking`), 'world is paused while the table is open');
  await s.sleep(300); await s.screenshot('cards-lobby-1080');
  await A(`await A.ui.actions(['confirm'])`);           // Tam, first row
  let p = await peek(A); ok(p.view === 'match' && p.opponent === 'tam', 'picked Tam -> match ' + JSON.stringify(p));
  const t0 = Date.now();
  p = await playHand(s, A, ['cards-r1-1080', '', 'cards-r3-1080', '', 'cards-r5-1080']);
  const paced = (Date.now() - t0) / 1000;
  await s.sleep(400); await s.screenshot('cards-result-1080');
  ok(p.view === 'result' && p.result, `full paced match finished: ${p.result} in ${paced.toFixed(1)} s of bot play (no reading time)`);
  ok(await A(`return C.state.taught`), 'walkthrough marked done after the first match');
  // fast: win twice against Tam, the Pip card must land exactly once
  await A(`C.fast=true`);
  let wins = p.result === 'win' ? 1 : 0, games = 1;
  while (wins < 2 && games < 14) { await A(`await A.ui.actions(['confirm'])`); p = await playHand(s, A); games++; if (p.result === 'win') wins++; if (wins === 1) ok((await A(`return C.state.own.pip`)) === 1, 'first win vs Tam grants Pip'); }
  const st1 = await A<any>(`return JSON.parse(JSON.stringify(C.state))`);
  ok(wins >= 2 && st1.own.pip === 1, `two wins vs Tam in ${games} hands, Pip owned x${st1.own.pip} (granted once)`);
  // back to the table, Sabine, fold = loss
  await A(`await A.ui.actions(['right','confirm'])`); p = await peek(A); ok(p.view === 'lobby', 'result -> The table');
  await s.sleep(200); await s.screenshot('cards-lobby2-1080');
  await A(`await A.ui.actions(['down','right','confirm'])`); p = await peek(A);
  ok(p.view === 'match', 'second opponent picked: ' + p.opponent);
  const opp2 = p.opponent;
  await A(`await A.ui.actions(['cancel'])`); await A(`await A.ui.actions(['cancel'])`); p = await peek(A);
  ok(p.view === 'result' && p.result === 'lose' && (await A<number>(`return C.state.losses['${opp2}']`)) === 1, 'fold (cancel twice) counts as a loss');
  await s.sleep(200); await s.screenshot('cards-lose-1080');
  // deck editor: swap Mourner out, Pip in
  await A(`await A.ui.actions(['cancel'])`); await A(`await A.ui.actions(['down','down','confirm'])`); p = await peek(A);
  ok(p.view === 'deck', 'deck editor opens: ' + p.view);
  await A(`const find=(id,cls)=>[...document.querySelectorAll('.vg-grid .vg-card')].find(e=>e.querySelector('.vg-name').textContent===id && e.classList.contains(cls)); find('Mourner','vg-in').click(); await A.advance(50); find('Pip','vg-out').click();`);
  await s.sleep(250); await s.screenshot('cards-deck-1080');
  await A(`await A.ui.actions(['cancel'])`); p = await peek(A);
  const deck = await A<string[]>(`return C.state.deck`);
  ok(p.view === 'lobby' && deck.includes('pip') && !deck.includes('mourner') && deck.length === 10, 'deck saved with Pip in, Mourner out');
  await A(`await A.ui.actions(['down','down','right','confirm'])`); await s.sleep(200); await s.screenshot('cards-rules-1080');
  await A(`await A.ui.actions(['cancel'])`); await A(`await A.ui.actions(['cancel'])`); await s.sleep(200);
  ok((await A(`return G.ui.currentScreen()`)) == null, 'cancel from the lobby leaves the table');
  // rewards from the world: boss card once
  await A(`G.events.emit('bossDead',{bossId:'choirmaster',def:'boss_choirmaster'}); G.events.emit('bossDead',{bossId:'choirmaster',def:'boss_choirmaster'});`); await s.sleep(3000);
  ok((await A(`return C.state.own.choirmaster`)) === 1, 'Choirmaster card granted once on bossDead');
  // NPC hook path
  ok((await A(`return C.startCardMatch('finch')`)) === true && (await peek(A)).opponent === 'finch', 'story hook startCardMatch(finch) opens straight into a match');
  await A(`G.ui.closeScreen('cards'); G.save.save(true)`); await s.sleep(300);
  await s.page.reload(); await s.waitFor(`!!window.gloamwick && !!window.__dbg`, 20000); await s.sleep(1200);
  await A(`await A.ui.actions(['confirm'])`); await A(`await A.advance(1500)`); await s.sleep(500);
  const st2 = await A<any>(`return JSON.parse(JSON.stringify(C.state))`);
  ok(st2.own.pip === 1 && st2.own.choirmaster === 1 && st2.deck.includes('pip') && st2.wins.tam >= 2 && st2.taught, 'save -> reload -> Continue keeps collection, deck, wins: ' + JSON.stringify({ own: Object.keys(st2.own).length, wins: st2.wins, losses: st2.losses }));
  console.log('ERRORS 1080', s.errors.slice(0, 8).join('\n').slice(0, 1200));
  ok(s.pageErrors.length === 0, 'no page errors at 1080p');
  await s.close();
}
// ---------------------------------------------------------------- phone landscape, taps only
{
  const { s, A } = await boot({ width: 844, height: 390 }, true);
  await toPlaying(s, A);
  ok((await toTable(s, A)) === 'cards', 'phone: table opens');
  await s.sleep(300); await s.screenshot('cards-lobby-phone');
  await s.page.tap('.vg-opp:nth-child(4)'); await s.sleep(200);
  let p = await peek(A); ok(p.view === 'match' && p.opponent === 'sabine', 'phone: tap Sabine -> match');
  await s.screenshot('cards-r1-phone');
  for (let r = 0; r < 5; r++) {
    p = await waitStage(s, A, q => q.stage === 'hand' || q.view === 'result'); if (p.view === 'result') break;
    await s.page.tap('.vg-hand .vg-card:nth-child(2)'); await s.sleep(120);
    if (r === 2) await s.screenshot('cards-r3-phone');
    const lane = await A<number>(`return [...document.querySelectorAll('.vg-lane')].findIndex(e=>e.classList.contains('vg-target'))`);
    await s.page.tap(`.vg-lane:nth-child(${lane + 1}) .vg-mid`);
    if (r === 3) { await s.sleep(900); await s.screenshot('cards-reveal-phone'); }
    await waitStage(s, A, q => q.stage !== 'hand' || q.round !== p.round);
  }
  p = await waitStage(s, A, q => q.view === 'result'); await s.sleep(400); await s.screenshot('cards-result-phone');
  ok(p.view === 'result' && !!p.result, 'phone: full match by taps finished: ' + p.result);
  console.log('ERRORS phone', s.errors.slice(0, 8).join('\n').slice(0, 1200));
  ok(s.pageErrors.length === 0, 'no page errors on phone');
  await s.close();
}
console.log(fails.length ? `CARDS: ${fails.length} FAILED\n - ` + fails.join('\n - ') : 'CARDS: all checks passed');
process.exit(fails.length ? 1 : 0);
