// VIGIL — opponent AI. One-ply expected-value search over (card, lane) against an imagined reply.
// It only ever looks at what a person at the table could see: the board, its own hand, the round.
// It never reads the other side's hand, deck order or face-down pick.
import { MISTAKE_RATE } from './data';
import type { Keyword, Personality, Skill } from './data';
import { ROUNDS, LANE_CAP, LIT, GLOAMED, PACK_CAP, cloneMatch, def, laneOpen, legalMoves, playRound, score } from './rules';
import type { Match, Move } from './rules';

export const NEUTRAL: Personality = { aggression: 0, laneFocus: [0, 0, 0], bluff: 0, kw: {} };

/** Lane totals as they are likely to stand at the end: Wax still to grow, Wane still to fade. */
function projected(m: Match, p: number, lane: number, ticks: number): number {
  const mine = m.sides[p], row = mine.lanes[lane], foeN = m.sides[1 - p].lanes[lane].length;
  let packN = 0;
  for (let l = 0; l < 3; l++) { const a = mine.lanes[l]; for (let i = 0; i < a.length; i++) if (def(a[i].id).kw === 'pack') packN++; }
  const st = m.state[lane];
  let t = 0;
  for (let i = 0; i < row.length; i++) {
    const c = row[i], d = def(c.id);
    let v = d.power + c.mod;
    if (d.kw === 'wax') v += ticks; else if (d.kw === 'wane') v -= ticks;
    if (v < 0) v = 0;
    if (d.kw === 'flank' && row.length < foeN) v += 2;
    else if (d.kw === 'pack') v += Math.min(PACK_CAP, packN - 1);
    if ((st === LIT && d.kind === 'light') || (st === GLOAMED && d.kind === 'shade')) v += 1;
    t += v;
  }
  return t;
}

/** 0..1: how good the table looks for `p` after this round has resolved. */
export function evaluate(m: Match, p: number): number {
  if (m.over) {
    const s = score(m);
    const base = s.winner === p ? 1 : s.winner === -1 ? 0.5 : 0;
    return base + 0.002 * (s.totals[p] - s.totals[1 - p]);
  }
  const ticks = ROUNDS - m.round;              // bells still to ring == cards each side still has to play
  const scale = 1.3 + 1.5 * ticks;
  const q = [0, 0, 0]; let tm = 0;
  for (let l = 0; l < 3; l++) {
    let mg = projected(m, p, l, ticks) - projected(m, 1 - p, l, ticks);
    tm += mg;
    // a lane with no room left for one side can only move one way
    const myRoom = LANE_CAP - m.sides[p].lanes[l].length, foeRoom = LANE_CAP - m.sides[1 - p].lanes[l].length;
    if (myRoom === 0 && foeRoom > 0) mg -= 1.5; else if (foeRoom === 0 && myRoom > 0) mg += 1.5;
    q[l] = 1 / (1 + Math.exp(-mg / scale));
  }
  const two = q[0] * q[1] * q[2] + q[0] * q[1] * (1 - q[2]) + q[0] * (1 - q[1]) * q[2] + (1 - q[0]) * q[1] * q[2];
  return two + 0.003 * tm;
}

export interface Scored { move: Move; value: number }

/**
 * Rank every legal (card, lane) for player `p`. The reply is imagined as a plain card of the kind the
 * opponent has shown most, dropped into each lane that has room (likelier where the fight is close).
 */
export function rankMoves(m: Match, p: number, pers: Personality, skill: Skill, rand: () => number): Scored[] {
  const moves = legalMoves(m, p), foe = 1 - p, out: Scored[] = [];
  const last = m.round === ROUNDS;
  // what kind does the other side seem to be playing?
  let nl = 0, ns = 0;
  for (let l = 0; l < 3; l++) { const a = m.sides[foe].lanes[l]; for (let i = 0; i < a.length; i++) { if (def(a[i].id).kind === 'light') nl++; else ns++; } }
  const k = ns > nl ? 's' : 'l';
  const pows = last ? [4, 7] : skill === 'hard' ? [3, 5] : [4];
  const pw = last ? [0.5, 0.5] : skill === 'hard' ? [0.5, 0.5] : [1];
  const cur = score(m);
  const lw = [0, 0, 0]; let lsum = 0;
  for (let l = 0; l < 3; l++) {
    if (!laneOpen(m, foe, l)) continue;
    const gap = Math.abs(cur.laneTotals[0][l] - cur.laneTotals[1][l]);
    lw[l] = 0.5 + Math.exp(-gap / 3.5); lsum += lw[l];
  }
  // which Vesper card is worth keeping for the last bell?
  const hand = m.sides[p].hand; let bestVesper = -1, bv = -1;
  for (let i = 0; i < hand.length; i++) { const d = def(hand[i]); if (d.kw === 'vesper' && d.power > bv) { bv = d.power; bestVesper = i; } }
  const careful = skill === 'veasy' ? 0 : skill === 'easy' ? 0.5 : 1;

  for (let i = 0; i < moves.length; i++) {
    const mv = moves[i], d = def(hand[mv.card]);
    let ev = 0;
    for (let l = 0; l < 3; l++) {
      if (lw[l] === 0) continue;
      for (let j = 0; j < pows.length; j++) {
        const sim = cloneMatch(m);
        sim.sides[foe].hand = [`_${k}${pows[j]}`];
        const reply: Move = { card: 0, lane: l };
        if (p === 0) playRound(sim, mv, reply); else playRound(sim, reply, mv);
        ev += (lw[l] / lsum) * pw[j] * evaluate(sim, p);
      }
    }
    // ---- table sense a one-ply search cannot see ----
    if (!last) {
      if (d.kw === 'vesper' && mv.card === bestVesper) ev -= 0.16 * careful;            // keep it for the last bell
      if (d.kw === 'kindle' && m.sides[p].lanes[mv.lane].length === 0) ev -= 0.06 * careful; // nobody to kindle
      if (d.kw === 'snuff' && m.sides[foe].lanes[mv.lane].length === 0) ev -= 0.06 * careful;
      if (d.kw === 'lure') {
        let any = false;
        for (let l = 0; l < 3; l++) if ((l === mv.lane - 1 || l === mv.lane + 1) && m.sides[foe].lanes[l].length > 0) any = true;
        if (!any) ev -= 0.05 * careful;
      }
      if (d.kw === 'wane') ev -= 0.012 * (ROUNDS - m.round) * careful;                    // big cards are worth more later, when you know where
    }
    // ---- personality ----
    ev += 0.02 * pers.laneFocus[mv.lane];
    const kwp = d.kw ? pers.kw[d.kw as Keyword] : 0;
    if (kwp) ev += 0.02 * kwp;
    ev += 0.02 * pers.aggression * (m.sides[foe].lanes[mv.lane].length > 0 ? 1 : -1);
    if (pers.bluff > 0) ev += rand() * 0.05 * pers.bluff;
    out.push({ move: mv, value: ev });
  }
  out.sort((a, b) => b.value - a.value);
  return out;
}

/** Pick a move. Deliberate mistakes: sometimes a plausible second-best instead of the best. */
export function chooseMove(m: Match, p: number, pers: Personality, skill: Skill, rand: () => number): Move {
  const ranked = rankMoves(m, p, pers, skill, rand);
  if (ranked.length === 0) throw new Error('vigil: no legal move');
  if (ranked.length > 1 && rand() < MISTAKE_RATE[skill]) {
    const hi = Math.min(ranked.length - 1, skill === 'veasy' ? 9 : 6);
    return ranked[1 + Math.floor(rand() * hi)].move;
  }
  return ranked[0].move;
}
