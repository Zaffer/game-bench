// VIGIL per-card strength, free of deck confounds: random legal decks, flawless neutral AI both seats.
// Run: bun tests/scratch/cards/cardsim.ts [matches]
import { CARD_LIST } from '../../../src/cards/data';
import { newMatch, playRound, nextRound, score, deckProblem } from '../../../src/cards/rules';
import { chooseMove, NEUTRAL } from '../../../src/cards/ai';
function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const rand = mulberry(7781);
const NM = Number(process.argv[2] || 4000);
function randomDeck(): string[] {
  for (;;) {
    const d: string[] = [];
    while (d.length < 10) d.push(CARD_LIST[Math.floor(rand() * CARD_LIST.length)].id);
    if (deckProblem(d) === '') return d;
  }
}
const st: Record<string, { n: number; w: number; dn: number; dw: number }> = {};
for (const d of CARD_LIST) st[d.id] = { n: 0, w: 0, dn: 0, dw: 0 };
const kw: Record<string, { n: number; w: number }> = {};
for (let g = 0; g < NM; g++) {
  const da = randomDeck(), db = randomDeck();
  const m = newMatch(da, db, rand); const played: string[][] = [[], []];
  while (!m.over) {
    const a = chooseMove(m, 0, NEUTRAL, 'hard', rand), b = chooseMove(m, 1, NEUTRAL, 'hard', rand);
    played[0].push(m.sides[0].hand[a.card]); played[1].push(m.sides[1].hand[b.card]);
    playRound(m, a, b); if (!m.over) nextRound(m);
  }
  const w = score(m).winner;
  for (let p = 0; p < 2; p++) {
    const v = w === p ? 1 : w === -1 ? 0.5 : 0;
    for (const id of new Set(played[p])) { st[id].n++; st[id].w += v; }
    for (const id of new Set(p ? db : da)) { st[id].dn++; st[id].dw += v; }
  }
}
const rows = CARD_LIST.map(d => ({ d, ...st[d.id] })).sort((a, b) => b.w / b.n - a.w / a.n);
console.log(`random-deck tournament, ${NM} matches. played% = win rate when the card hit the table; deck% = when merely in the deck; use = how often it gets played when in the deck`);
for (const r of rows) {
  const wr = r.w / r.n, dr = r.dw / r.dn;
  const k = r.d.kw || '-'; (kw[k] ||= { n: 0, w: 0 }).n += r.n; kw[k].w += r.w;
  console.log(`  ${r.d.name.padEnd(17)} ${r.d.power} ${k.padEnd(7)} ${r.d.kind.padEnd(5)} ${r.d.rarity.padEnd(6)} played ${(wr * 100).toFixed(1)}%  deck ${(dr * 100).toFixed(1)}%  use ${(r.n / r.dn * 100).toFixed(0)}%${wr > 0.56 || wr < 0.44 ? '  <-- outlier' : ''}`);
}
console.log('by keyword: ' + Object.entries(kw).map(([k, v]) => `${k} ${(v.w / v.n * 100).toFixed(1)}%`).join('  '));
