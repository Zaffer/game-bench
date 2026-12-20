// VIGIL balance simulator (bun, no browser): `bun run src/cards/sim.ts [games]`. Not imported by the game.
import { OPPONENTS, STARTER_DECK } from './data';
import type { OpponentDef, Skill } from './data';
import { NEUTRAL, chooseMove } from './ai';
import { ROUNDS, cardPower, def, laneTotal, legalMoves, newMatch, nextRound, playRound, score } from './rules';
import type { Match, Move } from './rules';

function rng(seed: number): () => number { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** A plain human-ish heuristic: biggest card into the closest lane it does not already win; save Vesper for last. */
export function heuristic(m: Match, p: number, rand: () => number): Move {
  const moves = legalMoves(m, p), hand = m.sides[p].hand; let best = moves[0], bv = -1e9;
  for (const mv of moves) {
    const d = def(hand[mv.card]); const gap = laneTotal(m, p, mv.lane) - laneTotal(m, 1 - p, mv.lane);
    let v = d.power + (d.kw === 'vesper' ? (m.round === ROUNDS ? 3 : -3) : 0);
    if (d.kw === 'kindle') v += m.sides[p].lanes[mv.lane].length ? 2 : -1;
    if (d.kw === 'snuff') v += m.sides[1 - p].lanes[mv.lane].length ? 2 : -1;
    v += gap > 4 ? -3 : gap < -7 ? -2 : 1.5; v += rand() * 0.5;
    if (v > bv) { bv = v; best = mv; }
  }
  return best;
}
const random = (m: Match, p: number, rand: () => number): Move => { const mv = legalMoves(m, p); return mv[Math.floor(rand() * mv.length)]; };
type Pick = (m: Match, p: number, rand: () => number) => Move;
const aiPick = (o: { personality: OpponentDef['personality']; skill: Skill }): Pick => (m, p, r) => chooseMove(m, p, o.personality, o.skill, r);

function run(n: number, deckA: string[], a: Pick, deckB: string[], b: Pick, seed: number): { a: number; b: number; d: number; margin: number } {
  let wa = 0, wb = 0, dr = 0, mg = 0;
  for (let g = 0; g < n; g++) {
    const rand = rng(seed + g * 7919), m = newMatch(deckA, deckB, rand);
    while (!m.over) { playRound(m, a(m, 0, rand), b(m, 1, rand)); if (!m.over) nextRound(m); }
    for (let l = 0; l < 3; l++) for (let p = 0; p < 2; p++) for (let i = 0; i < m.sides[p].lanes[l].length; i++) if (cardPower(m, p, l, i) < 0) throw new Error('negative power');
    const s = score(m); if (s.winner === 0) wa++; else if (s.winner === 1) wb++; else dr++; mg += s.totals[0] - s.totals[1];
  }
  return { a: wa, b: wb, d: dr, margin: mg / n };
}

if (import.meta.main) {
  const N = Number(process.argv[2]) || 200;
  const pct = (x: number) => (100 * x / N).toFixed(0).padStart(3) + '%';
  console.log(`VIGIL sim, ${N} games per row, ${ROUNDS} rounds each. player(starter deck) win / opp win / draw`);
  for (const o of OPPONENTS) for (const tier of o.rematch ? [o, { ...o, ...o.rematch, id: o.id + '+' }] : [o]) {
    const opp = aiPick(tier as OpponentDef);
    const h = run(N, STARTER_DECK, heuristic, tier.deck, opp, 11), r = run(N, STARTER_DECK, random, tier.deck, opp, 23);
    const hard = run(N, STARTER_DECK, aiPick({ personality: NEUTRAL, skill: 'hard' }), tier.deck, opp, 37);
    console.log(`${tier.id.padEnd(9)} ${tier.skill.padEnd(6)} heuristic ${pct(h.a)}/${pct(h.b)}/${pct(h.d)}  random ${pct(r.a)}/${pct(r.b)}/${pct(r.d)}  hardAI ${pct(hard.a)}/${pct(hard.b)}/${pct(hard.d)}  margin(h) ${h.margin.toFixed(1)}`);
  }
  const mirror = run(N, STARTER_DECK, aiPick({ personality: NEUTRAL, skill: 'hard' }), STARTER_DECK, aiPick({ personality: NEUTRAL, skill: 'hard' }), 5);
  console.log(`mirror hard-vs-hard starter: ${pct(mirror.a)}/${pct(mirror.b)}/${pct(mirror.d)} (seat bias check)`);
}
