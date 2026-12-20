// VIGIL balance simulator. Run: bun tests/scratch/cards/sim.ts [matchesPerPair]
import { CARDS, CARD_LIST, OPPONENTS, STARTER_DECK, STARTER_COLLECTION, KEYWORDS } from '../../../src/cards/data';
import type { Personality, Skill } from '../../../src/cards/data';
import { newMatch, playRound, nextRound, score, cloneMatch, legalMoves, deckProblem, ROUNDS } from '../../../src/cards/rules';
import type { Match, Move } from '../../../src/cards/rules';
import { chooseMove, NEUTRAL } from '../../../src/cards/ai';

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const rand = mulberry(20261220);
const PER = Number(process.argv[2] || 60);

interface Player { name: string; deck: string[]; skill: Skill; pers: Personality }
interface Result { winner: number; flip: boolean; live: boolean; played: [string[], string[]]; r5: [string, string]; margin: number }

function playMatch(a: Player, b: Player): Result {
  const m = newMatch(a.deck, b.deck, rand);
  const played: [string[], string[]] = [[], []];
  let leaderBefore = -1, liveR5 = false; const r5: [string, string] = ['', ''];
  while (!m.over) {
    const ma = chooseMove(m, 0, a.pers, a.skill, rand), mb = chooseMove(m, 1, b.pers, b.skill, rand);
    played[0].push(m.sides[0].hand[ma.card]); played[1].push(m.sides[1].hand[mb.card]);
    if (m.round === ROUNDS) {
      leaderBefore = score(m).winner;
      r5[0] = m.sides[0].hand[ma.card]; r5[1] = m.sides[1].hand[mb.card];
      // was the outcome still open? try every alternative last card for each side against the other's real pick
      const real = cloneMatch(m); playRound(real, ma, mb); const rw = score(real).winner;
      const alt = (p: number, fixed: Move): boolean => {
        for (const mv of legalMoves(m, p)) {
          const s = cloneMatch(m); if (p === 0) playRound(s, mv, fixed); else playRound(s, fixed, mv);
          if (score(s).winner !== rw) return true;
        }
        return false;
      };
      liveR5 = alt(0, mb) || alt(1, ma);
    }
    playRound(m, ma, mb);
    if (!m.over) nextRound(m);
  }
  const s = score(m);
  return { winner: s.winner, flip: leaderBefore !== s.winner, live: liveR5, played, r5, margin: s.totals[0] - s.totals[1] };
}

// ---------- sanity: data ----------
let bad = 0;
const chk = (ok: boolean, msg: string) => { if (!ok) { bad++; console.log('  DATA PROBLEM: ' + msg); } };
for (const o of OPPONENTS) {
  chk(deckProblem(o.deck) === '', `${o.id} deck: ${deckProblem(o.deck)}`);
  chk(o.deck.includes(o.ante) || o.id === 'x', `${o.id} ante ${o.ante} not in deck`);
  for (const t of [...o.taunts, o.win, o.lose]) chk(t.length <= 80, `${o.id} line too long (${t.length}): ${t}`);
  if (o.rematch) {
    chk(deckProblem(o.rematch.deck) === '', `${o.id} rematch deck: ${deckProblem(o.rematch.deck)}`);
    for (const t of [...o.rematch.taunts, o.rematch.win, o.rematch.lose]) chk(t.length <= 80, `${o.id} rematch line too long (${t.length}): ${t}`);
  }
}
chk(deckProblem(STARTER_DECK, STARTER_COLLECTION) === '', 'starter deck: ' + deckProblem(STARTER_DECK, STARTER_COLLECTION));
chk(Object.values(STARTER_COLLECTION).reduce((a, b) => a + b, 0) === 12, 'starter collection is not 12 cards');
for (const d of CARD_LIST) { chk(d.power >= 1 && d.power <= 7, `${d.id} power out of range`); chk(d.flavour.length > 0 && d.flavour.length <= 70, `${d.id} flavour length ${d.flavour.length}`); }
console.log(`cards: ${CARD_LIST.length} (${CARD_LIST.filter(d => d.kind === 'light').length} light / ${CARD_LIST.filter(d => d.kind === 'shade').length} shade; rare ${CARD_LIST.filter(d => d.rarity === 'rare').length}, fine ${CARD_LIST.filter(d => d.rarity === 'fine').length}); keywords ${Object.keys(KEYWORDS).length}; data problems: ${bad}`);

// ---------- 1. deck round-robin, every seat played by the same flawless neutral AI ----------
const decks: Player[] = [{ name: 'starter', deck: STARTER_DECK, skill: 'hard', pers: NEUTRAL }];
for (const o of OPPONENTS) {
  decks.push({ name: o.id, deck: o.deck, skill: 'hard', pers: NEUTRAL });
  if (o.rematch) decks.push({ name: o.id + '+', deck: o.rematch.deck, skill: 'hard', pers: NEUTRAL });
}
const W = decks.map(() => 0), N = decks.map(() => 0);
const card: Record<string, { n: number; w: number; r5: number; r5w: number }> = {};
for (const d of CARD_LIST) card[d.id] = { n: 0, w: 0, r5: 0, r5w: 0 };
let total = 0, draws = 0, flips = 0, lives = 0, absMargin = 0;
const t0 = performance.now();
for (let i = 0; i < decks.length; i++) for (let j = i + 1; j < decks.length; j++) {
  for (let k = 0; k < PER; k++) {
    const swap = k % 2 === 1, a = swap ? decks[j] : decks[i], b = swap ? decks[i] : decks[j];
    const r = playMatch(a, b);
    const ai = swap ? j : i, bi = swap ? i : j;
    total++; N[ai]++; N[bi]++;
    const wa = r.winner === 0 ? 1 : r.winner === -1 ? 0.5 : 0;
    W[ai] += wa; W[bi] += 1 - wa;
    if (r.winner === -1) draws++; if (r.flip) flips++; if (r.live) lives++; absMargin += Math.abs(r.margin);
    for (let p = 0; p < 2; p++) {
      const w = p === 0 ? wa : 1 - wa;
      for (const id of new Set(r.played[p])) { card[id].n++; card[id].w += w; }
      card[r.r5[p]].r5++; card[r.r5[p]].r5w += w;
    }
  }
}
const ms = performance.now() - t0;
console.log(`\n== deck round-robin (flawless neutral AI both seats): ${total} matches in ${ms.toFixed(0)} ms ==`);
decks.map((d, i) => ({ name: d.name, wr: W[i] / N[i] })).sort((a, b) => b.wr - a.wr)
  .forEach(d => console.log(`  ${d.name.padEnd(10)} ${(d.wr * 100).toFixed(1)}%${d.wr > 0.6 || d.wr < 0.4 ? '   <-- outside 40-60' : ''}`));
console.log(`  draws ${(draws / total * 100).toFixed(1)}%  (aim < 8)`);
console.log(`  last round still open ${(lives / total * 100).toFixed(1)}%  (a different last card from either side changes who wins; aim > 45)`);
console.log(`  lead changed hands in the last round ${(flips / total * 100).toFixed(1)}%`);
console.log(`  mean |total power margin| ${(absMargin / total).toFixed(1)}`);

console.log('\n== per-card: win rate of the side that played it (n = matches played in) ==');
const rows = CARD_LIST.map(d => ({ d, ...card[d.id] })).filter(r => r.n > 0).sort((a, b) => b.w / b.n - a.w / a.n);
for (const r of rows) {
  const wr = r.w / r.n, flag = r.n >= 80 && (wr > 0.58 || wr < 0.42) ? '  <-- outlier' : '';
  console.log(`  ${r.d.name.padEnd(17)} ${String(r.d.power).padStart(1)} ${(r.d.kw || '-').padEnd(7)} ${r.d.rarity.padEnd(6)} n=${String(r.n).padStart(4)}  win ${(wr * 100).toFixed(1)}%  last-round plays ${String(r.r5).padStart(3)}${flag}`);
}
const unplayed = CARD_LIST.filter(d => card[d.id].n === 0).map(d => d.id);
if (unplayed.length) console.log('  never in a tested deck: ' + unplayed.join(', '));

// ---------- 2. the real table: a competent stranger with the starter deck vs each opponent as they actually play ----------
console.log('\n== starter deck (medium neutral AI as the player) vs each opponent at their real skill ==');
const me: Player = { name: 'you', deck: STARTER_DECK, skill: 'medium', pers: NEUTRAL };
for (const o of OPPONENTS) {
  const tiers: Player[] = [{ name: o.id, deck: o.deck, skill: o.skill, pers: o.personality }];
  if (o.rematch) tiers.push({ name: o.id + '+', deck: o.rematch.deck, skill: o.rematch.skill, pers: o.personality });
  for (const t of tiers) {
    let w = 0; const n = 200;
    for (let k = 0; k < n; k++) { const r = k % 2 ? playMatch(t, me) : playMatch(me, t); const mine = k % 2 ? 1 : 0; w += r.winner === mine ? 1 : r.winner === -1 ? 0.5 : 0; }
    console.log(`  vs ${t.name.padEnd(10)} (${t.skill.padEnd(6)}) player wins ${(w / n * 100).toFixed(0)}%`);
  }
}

// ---------- 3. skill ladder: same deck, different skill ----------
console.log('\n== skill ladder (sabine deck mirror): row skill vs hard ==');
for (const sk of ['veasy', 'easy', 'medium', 'hard'] as Skill[]) {
  let w = 0; const n = 300; const d = OPPONENTS.find(o => o.id === 'sabine')!.deck;
  for (let k = 0; k < n; k++) {
    const a: Player = { name: sk, deck: d, skill: sk, pers: NEUTRAL }, b: Player = { name: 'hard', deck: d, skill: 'hard', pers: NEUTRAL };
    const r = k % 2 ? playMatch(b, a) : playMatch(a, b); const mine = k % 2 ? 1 : 0; w += r.winner === mine ? 1 : r.winner === -1 ? 0.5 : 0;
  }
  console.log(`  ${sk.padEnd(7)} ${(w / n * 100).toFixed(0)}%`);
}
void CARDS;
