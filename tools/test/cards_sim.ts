// Headless check of the Tidelines card game (rules + AI). Run: bun tools/test/cards_sim.ts [--quick]
// Plays a few thousand AI-vs-AI matches and asserts: no exceptions, every match ends, card conservation,
// stronger AI levels win clearly more often, the first seat is fair, and creature decks beat the starter deck (not always).
import { simulateMatch } from '../../src/ui/cards';
import * as T from '../../src/ui/cards_logic';

const quick = process.argv.includes('--quick'); const scale = quick ? 0.35 : 1;
let total = 0, failed = 0; const t0 = performance.now();
const check = (ok: boolean, msg: string) => { console.log(`${ok ? '  ok  ' : ' FAIL '} ${msg}`); if (!ok) failed++; };
const pct = (x: number) => (x * 100).toFixed(1).padStart(5) + '%';

/** share of matches won by "A" (deckA, aiA), alternating seats every match; draws count half */
function duel(deckA: string[], deckB: string[], aiA: number, aiB: number, n: number, seed0: number): number {
  let w = 0;
  for (let i = 0; i < n; i++) {
    const swap = i & 1; const seed = (seed0 + i * 7919) | 0;
    const r = swap ? simulateMatch(deckB, deckA, seed, aiB, aiA) : simulateMatch(deckA, deckB, seed, aiA, aiB); total++;
    if (r.turns !== 24) throw new Error(`match took ${r.turns} lays, expected 24`);
    if (r.winner < 0) w += 0.5; else if ((r.winner === 0) !== !!swap) w++;
  }
  return w / n;
}
/** share of matches won by the seat that leads round one */
function firstSeat(deck: string[], ai: number, n: number, seed0: number): number {
  let w = 0; for (let i = 0; i < n; i++) { const r = simulateMatch(deck, deck, (seed0 + i * 104729) | 0, ai, ai); total++; w += r.winner === 0 ? 1 : r.winner < 0 ? 0.5 : 0; } return w / n;
}

const S = T.STARTER;
const few = T.autoDeck(T.ownedPool(['scuttler', 'gull', 'eel', 'jelly', 'wearer', 'angler'], []));
const mid = T.autoDeck(T.ownedPool(['scuttler', 'gull', 'spitter', 'urchin', 'eel', 'jelly', 'wearer', 'brute', 'harpooner'], ['bellringer']));
const full = T.autoDeck(T.ownedPool(T.CREATURE_IDS, []));
const all = T.autoDeck(T.ownedPool(T.CREATURE_IDS, ['bellringer', 'ferryman', 'keeper', 'hale']));
const decks = [S, few, mid, full];

// ---------------------------------------------------------------- 1. data + deck building
console.log('\n[1] cards and decks');
check(T.CARDS.length >= 20 && T.CARDS.length <= 24, `${T.CARDS.length} cards defined`);
check(T.CARDS.every((c) => c.rule.split(/\s+/).filter(Boolean).length <= 10), 'every rule is ten words or fewer');
check(['scuttler', 'gull', 'spitter', 'urchin', 'eel', 'jelly', 'wearer', 'brute', 'harpooner', 'lampbearer', 'angler', 'hullback', 'captain', 'matron', 'undertow'].every((id) => T.CARD[id]?.tier === 1), 'all 15 creature ids are cards');
check([S, few, mid, full, all, ...T.OPPONENTS.map((o) => o.deck)].every((d) => d.length === T.DECK_SIZE && d.every((id) => T.CARD[id])), 'starter, auto and opponent decks are 12 valid cards');
check(T.autoDeck(T.ownedPool([], [])).slice().sort().join() === S.slice().sort().join(), 'no creature cards -> auto deck is the starter deck');
check(T.validDeck(['undertow', ...S.slice(1)], T.ownedPool([], [])).includes('undertow') === false, 'a saved deck with an unowned card is replaced');
check(T.OPPONENTS.every((o) => T.CARD[o.reward]?.tier === 2) && new Set(T.OPPONENTS.map((o) => o.reward)).size === T.OPPONENTS.length, 'each opponent awards a unique table card');

// ---------------------------------------------------------------- 2. invariants on random play
console.log('\n[2] invariants (random decks, random skill, every event replayed)');
{
  const rnd = T.mulberry(4242); const ids = T.CARDS.map((c) => c.id); const n = Math.round(500 * scale); let bad = '';
  for (let i = 0; i < n && !bad; i++) {
    const mkDeck = () => Array.from({ length: 12 }, () => ids[(rnd() * ids.length) | 0]);
    const s = T.newMatch(mkDeck(), mkDeck(), 1000 + i, (i & 1) as T.Side); const vs = T.clone(s); const lv = [(rnd() * 3) | 0, (rnd() * 3) | 0]; let lays = 0; total++;
    while (!T.over(s)) {
      const p = T.turnOf(s); const m = T.chooseMove(s, lv[p], rnd); if (!m) { bad = 'no move'; break; }
      const log: T.Ev[] = []; if (!T.play(s, m.tok, m.lane, log)) { bad = 'illegal move chosen'; break; } for (const e of log) T.applyEv(vs, e);
      if (++lays > 24) { bad = 'too many lays'; break; }
      const onBoard = s.L.reduce((a, l) => a + l.length, 0); if (s.L.some((l) => l.length > T.BERTHS)) bad = 'berth overflow';
      if (onBoard + s.hand[0].length + s.hand[1].length + s.deck[0].length + s.deck[1].length + s.gone.length !== 24) bad = 'cards not conserved';
      if (JSON.stringify(vs.L) !== JSON.stringify(s.L) || JSON.stringify(vs.hand) !== JSON.stringify(s.hand) || vs.round !== s.round || vs.bells.join() !== s.bells.join() || vs.lead !== s.lead) bad = 'event replay diverged from state';
    }
    if (!bad && (lays !== 24 || s.bells[0] + s.bells[1] > 12 || s.res.some((r) => r < -1))) bad = 'bad end state';
  }
  check(!bad, `${n} matches: 24 lays each, berths <= 5, cards conserved, event log reproduces the state ${bad && '(' + bad + ')'}`);
}

// ---------------------------------------------------------------- 3. skill matrix
console.log('\n[3] skill: win share of row AI vs column AI (same deck both sides, seats alternate, four decks)');
{
  const M: number[][] = []; const nFor = (a: number, b: number) => Math.round((Math.max(a, b) >= 4 ? 64 : Math.max(a, b) >= 3 ? 160 : 400) * scale / 4) * 4;
  for (let a = 0; a <= 4; a++) { M[a] = []; for (let b = 0; b <= 4; b++) { if (b > a) continue; if (a === b) { M[a][b] = 0.5; continue; } const n = nFor(a, b); let w = 0; decks.forEach((d, k) => { w += duel(d, d, a, b, n / 4, 31 * a + 7 * b + k * 1000); }); M[a][b] = w / 4; } }
  for (let a = 0; a <= 4; a++) for (let b = a + 1; b <= 4; b++) M[a][b] = 1 - M[b][a];
  const names = ['L0 random', 'L1 Old Tar', 'L2 Quick Sal', 'L3 Wick', 'L4 the Reeve'];
  console.log('                 ' + [0, 1, 2, 3, 4].map((b) => ('vs L' + b).padStart(7)).join(''));
  for (let a = 0; a <= 4; a++) console.log('   ' + names[a].padEnd(14) + M[a].map((v, b) => (a === b ? '     — ' : pct(v).padStart(7))).join(''));
  for (let a = 1; a <= 4; a++) check(M[a][a - 1] >= 0.6, `L${a} beats L${a - 1} clearly (${pct(M[a][a - 1])})`);
  let mono = true; for (let a = 2; a <= 4; a++) for (let b = 0; b < a - 1; b++) if (M[a][b] < 0.7) mono = false;
  check(mono, 'every level beats all levels two or more below it at least 70% of the time');
}

// ---------------------------------------------------------------- 4. first-seat fairness
console.log('\n[4] first seat (leads round one), equal AI, equal decks');
for (const [lv, n] of [[1, 2000], [2, 2000], [3, 500]] as const) {
  const per = [S, mid, full].map((d, k) => firstSeat(d, lv, Math.round(n * scale / 3), 77 + k * 5000 + lv)); const avg = per.reduce((a, b) => a + b, 0) / per.length;
  check(avg >= 0.45 && avg <= 0.55, `L${lv} mirror: first seat wins ${pct(avg)}   (starter ${pct(per[0])}, mid ${pct(per[1])}, full ${pct(per[2])})`);
}

// ---------------------------------------------------------------- 5. decks
console.log('\n[5] collecting creatures matters (same AI both sides, seats alternate)');
{
  const n = Math.round(600 * scale / 2) * 2; const n3 = Math.round(300 * scale / 2) * 2;
  const one = duel([...S.slice(0, 11), 'gull'], S, 2, 2, n, 5), a2 = duel(few, S, 2, 2, n, 9), a3 = duel(few, S, 3, 3, n3, 13), f2 = duel(full, S, 2, 2, n, 17), fm = duel(full, mid, 2, 2, n, 21);
  console.log(`   one creature (gull) vs starter, L2:  ${pct(one)}`);
  console.log(`   six-creature deck vs starter:        L2 ${pct(a2)}   L3 ${pct(a3)}`);
  console.log(`   all fifteen vs starter, L2:          ${pct(f2)}      all fifteen vs nine-creature deck, L2: ${pct(fm)}`);
  check(a2 > 0.6 && a2 < 0.98 && a3 > 0.6 && a3 < 0.98, 'a six-creature deck beats the starter deck most of the time, but not always');
  check(f2 >= a2, 'more creatures is better still');
}

// ---------------------------------------------------------------- 6. the tavern ladder (report)
console.log('\n[6] the tavern: win share of a "player" (plays like L3) against each regular, by collection');
{
  const n = Math.round(60 * scale / 2) * 2;
  const stages: [string, string[]][] = [['starter', S], ['6 creatures', few], ['9 + 1 won', mid], ['all 15', full], ['everything', all]];
  console.log('   ' + ''.padEnd(13) + T.OPPONENTS.map((o) => o.name.padStart(11)).join(''));
  for (const [nm, d] of stages) console.log('   ' + nm.padEnd(13) + T.OPPONENTS.map((o, k) => pct(duel(d, o.deck, 3, o.ai, n, 300 + k)).padStart(11)).join(''));
}

console.log(`\n${total} matches in ${((performance.now() - t0) / 1000).toFixed(1)} s — ${failed ? failed + ' CHECK(S) FAILED' : 'all checks passed'}`);
if (failed) process.exit(1);
