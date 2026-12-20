// VIGIL — the card game played at the Guttered Candle. Pure rules engine: plain data in, plain data out.
// No DOM, no G, no wall clock: the same code runs in the UI, the AI search and the balance simulator.
import { CARDS } from './data';
import type { CardDef } from './data';

export const LANE_NAMES = ['Road', 'Marsh', 'Rise'] as const;
export const ROUNDS = 5;
export const LANE_CAP = 3;
export const HAND_START = 4;
export const DECK_SIZE = 10;
/** lead needed at the end of a round to tip a lane */
export const TIP_LEAD = 3;
export const PACK_CAP = 2;

export const DUSK = 0, LIT = 1, GLOAMED = 2;
export type LaneState = 0 | 1 | 2;
export const STATE_NAMES = ['Dusk', 'Lit', 'Gloamed'] as const;

/** A card on the table. `mod` holds every permanent change (Kindle, Snuff, Wax, Wane, Vesper). */
export interface BoardCard { id: string; mod: number; uid: number; r: number }
export interface MatchSide { deck: string[]; hand: string[]; lanes: BoardCard[][] }
export interface Match {
  /** 1..5 while playing; 6 once scored */
  round: number;
  over: boolean;
  sides: [MatchSide, MatchSide];
  state: LaneState[];
  uid: number;
}
export interface Move { card: number; lane: number }   // card = index into hand

export type MatchEvent =
  | { t: 'play'; p: number; lane: number; slot: number; uid: number; id: string }
  | { t: 'kw'; p: number; kw: 'kindle' | 'snuff' | 'vesper'; src: number; target: number; delta: number }
  | { t: 'lure'; p: number; src: number; target: number; from: number; to: number }
  | { t: 'fizzle'; p: number; kw: string; src: number }
  | { t: 'tip'; lane: number; from: LaneState; to: LaneState; by: number }
  | { t: 'tick'; p: number; uid: number; delta: number }
  | { t: 'draw'; p: number; id: string };
/** One animation beat: what happened and what the table looks like afterwards. */
export interface Beat { ev: MatchEvent; m: Match }

export function def(id: string): CardDef {
  const d = CARDS[id];
  if (!d) throw new Error('vigil: unknown card ' + id);
  return d;
}

export function newMatch(deckA: readonly string[], deckB: readonly string[], rand: () => number): Match {
  const mk = (deck: readonly string[]): MatchSide => {
    const d = deck.slice();
    for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); const t = d[i]; d[i] = d[j]; d[j] = t; }
    const hand = d.splice(0, HAND_START);
    return { deck: d, hand, lanes: [[], [], []] };
  };
  return { round: 1, over: false, sides: [mk(deckA), mk(deckB)], state: [DUSK, DUSK, DUSK], uid: 1 };
}

export function cloneMatch(m: Match): Match {
  const cs = (s: MatchSide): MatchSide => ({
    deck: s.deck.slice(), hand: s.hand.slice(),
    lanes: [cl(s.lanes[0]), cl(s.lanes[1]), cl(s.lanes[2])],
  });
  return { round: m.round, over: m.over, sides: [cs(m.sides[0]), cs(m.sides[1])], state: m.state.slice() as LaneState[], uid: m.uid };
}
function cl(a: BoardCard[]): BoardCard[] {
  const o: BoardCard[] = new Array(a.length);
  for (let i = 0; i < a.length; i++) { const c = a[i]; o[i] = { id: c.id, mod: c.mod, uid: c.uid, r: c.r }; }
  return o;
}

function packCount(s: MatchSide): number {
  let n = 0;
  for (let l = 0; l < 3; l++) { const a = s.lanes[l]; for (let i = 0; i < a.length; i++) if (def(a[i].id).kw === 'pack') n++; }
  return n;
}

/** What a card is worth right now, everything included. */
export function cardPower(m: Match, p: number, lane: number, slot: number): number {
  const mine = m.sides[p], c = mine.lanes[lane][slot], d = def(c.id);
  let v = d.power + c.mod; if (v < 0) v = 0;
  if (d.kw === 'flank' && mine.lanes[lane].length < m.sides[1 - p].lanes[lane].length) v += 2;
  else if (d.kw === 'pack') { const n = packCount(mine) - 1; v += n > PACK_CAP ? PACK_CAP : n; }
  const st = m.state[lane];
  if ((st === LIT && d.kind === 'light') || (st === GLOAMED && d.kind === 'shade')) v += 1;
  return v;
}
export function laneTotal(m: Match, p: number, lane: number): number {
  let t = 0; const n = m.sides[p].lanes[lane].length;
  for (let i = 0; i < n; i++) t += cardPower(m, p, lane, i);
  return t;
}
export function sideTotal(m: Match, p: number): number { return laneTotal(m, p, 0) + laneTotal(m, p, 1) + laneTotal(m, p, 2); }

export interface Score { lanes: number[]; totals: [number, number]; lanesWon: [number, number]; laneTotals: [number[], number[]]; winner: number }
/** winner: 0 | 1 | -1 (draw). lanes[i]: 0 | 1 | -1 (level). Valid mid-match too ("who is ahead"). */
export function score(m: Match): Score {
  const lanes: number[] = [0, 0, 0], lt: [number[], number[]] = [[0, 0, 0], [0, 0, 0]], won: [number, number] = [0, 0];
  let ta = 0, tb = 0;
  for (let l = 0; l < 3; l++) {
    const a = laneTotal(m, 0, l), b = laneTotal(m, 1, l);
    lt[0][l] = a; lt[1][l] = b; ta += a; tb += b;
    lanes[l] = a > b ? 0 : b > a ? 1 : -1;
    if (a > b) won[0]++; else if (b > a) won[1]++;
  }
  let winner = -1;
  if (won[0] !== won[1]) winner = won[0] > won[1] ? 0 : 1;
  else if (ta !== tb) winner = ta > tb ? 0 : 1;
  return { lanes, totals: [ta, tb], lanesWon: won, laneTotals: lt, winner };
}

export function legalMoves(m: Match, p: number): Move[] {
  const out: Move[] = [], s = m.sides[p];
  for (let c = 0; c < s.hand.length; c++) for (let l = 0; l < 3; l++) if (s.lanes[l].length < LANE_CAP) out.push({ card: c, lane: l });
  return out;
}
export function laneOpen(m: Match, p: number, lane: number): boolean { return m.sides[p].lanes[lane].length < LANE_CAP; }

function find(m: Match, uid: number): { p: number; lane: number; slot: number } | null {
  for (let p = 0; p < 2; p++) for (let l = 0; l < 3; l++) {
    const a = m.sides[p].lanes[l];
    for (let i = 0; i < a.length; i++) if (a[i].uid === uid) return { p, lane: l, slot: i };
  }
  return null;
}
export function findCard(m: Match, uid: number): { p: number; lane: number; slot: number } | null { return find(m, uid); }

/** Who reveals first: the lighter card; level cards -> whoever is behind; still level -> challenger on odd rounds. */
export function initiative(m: Match, idA: string, idB: string, before: Score): number {
  const a = def(idA).power, b = def(idB).power;
  if (a !== b) return a < b ? 0 : 1;
  if (before.lanesWon[0] !== before.lanesWon[1]) return before.lanesWon[0] < before.lanesWon[1] ? 0 : 1;
  if (before.totals[0] !== before.totals[1]) return before.totals[0] < before.totals[1] ? 0 : 1;
  return m.round % 2 === 1 ? 0 : 1;
}

function reveal(m: Match, p: number, uid: number, rec: Beat[] | null): void {
  const at = find(m, uid); if (!at) return;
  const lane = at.lane, mine = m.sides[p], foe = m.sides[1 - p];
  const c = mine.lanes[lane][at.slot], d = def(c.id);
  let ev: MatchEvent | null = null;
  switch (d.kw) {
    case 'kindle': {
      const ally = at.slot > 0 ? mine.lanes[lane][at.slot - 1] : null;
      if (ally) { ally.mod += 2; ev = { t: 'kw', p, kw: 'kindle', src: uid, target: ally.uid, delta: 2 }; }
      else ev = { t: 'fizzle', p, kw: 'kindle', src: uid };
      break;
    }
    case 'snuff': {
      let best = -1, bv = -1; const a = foe.lanes[lane];
      for (let i = 0; i < a.length; i++) {
        if (def(a[i].id).kw === 'guard') continue;
        const v = cardPower(m, 1 - p, lane, i);
        if (v > bv) { bv = v; best = i; }
      }
      if (best >= 0 && bv > 0) {
        const tcard = a[best], td = def(tcard.id);
        const raw = td.power + tcard.mod, cut = raw < 2 ? (raw > 0 ? raw : 0) : 2;
        tcard.mod -= cut;
        ev = { t: 'kw', p, kw: 'snuff', src: uid, target: tcard.uid, delta: -cut };
      } else ev = { t: 'fizzle', p, kw: 'snuff', src: uid };
      break;
    }
    case 'lure': {
      let bl = -1, bi = -1, bv = 1e9;
      if (foe.lanes[lane].length < LANE_CAP) {
        for (let l = 0; l < 3; l++) {
          if (l !== lane - 1 && l !== lane + 1) continue;
          const a = foe.lanes[l];
          for (let i = 0; i < a.length; i++) {
            if (def(a[i].id).kw === 'guard') continue;
            const v = cardPower(m, 1 - p, l, i);
            if (v < bv) { bv = v; bl = l; bi = i; }
          }
        }
      }
      if (bl >= 0) {
        const moved = foe.lanes[bl].splice(bi, 1)[0];
        foe.lanes[lane].push(moved);
        ev = { t: 'lure', p, src: uid, target: moved.uid, from: bl, to: lane };
      } else ev = { t: 'fizzle', p, kw: 'lure', src: uid };
      break;
    }
    case 'vesper': {
      if (m.round === ROUNDS) { c.mod += 3; ev = { t: 'kw', p, kw: 'vesper', src: uid, target: uid, delta: 3 }; }
      break;
    }
    default: break;
  }
  if (ev && rec) rec.push({ ev, m: cloneMatch(m) });
}

/** Which way would this lane tip right now? Returns the new state (may equal the old one). */
export function tipOf(m: Match, lane: number): { to: LaneState; by: number } {
  const a = laneTotal(m, 0, lane), b = laneTotal(m, 1, lane);
  const cur = m.state[lane];
  if (a - b < TIP_LEAD && b - a < TIP_LEAD) return { to: cur, by: -1 };
  const p = a > b ? 0 : 1, row = m.sides[p].lanes[lane];
  let nl = 0, ns = 0, pl = 0, ps = 0;
  for (let i = 0; i < row.length; i++) {
    const d = def(row[i].id); let v = d.power + row[i].mod; if (v < 0) v = 0;
    if (d.kind === 'light') { nl++; pl += v; } else { ns++; ps += v; }
  }
  let to: LaneState = cur;
  if (nl !== ns) to = nl > ns ? LIT : GLOAMED;
  else if (pl !== ps) to = pl > ps ? LIT : GLOAMED;
  return { to, by: p };
}

/**
 * Resolve one round: both cards go down together, reveal effects run in initiative order, then lanes tip.
 * Mutates `m`. If `rec` is given, pushes one Beat per visible step (for the reveal animation).
 */
export function playRound(m: Match, moveA: Move, moveB: Move, rec: Beat[] | null = null): void {
  if (m.over) return;
  const before = score(m);
  const moves = [moveA, moveB], uids = [0, 0], ids = ['', ''];
  for (let p = 0; p < 2; p++) {
    const s = m.sides[p], mv = moves[p];
    if (mv.card < 0 || mv.card >= s.hand.length || mv.lane < 0 || mv.lane > 2 || s.lanes[mv.lane].length >= LANE_CAP) throw new Error('vigil: illegal move');
    const id = s.hand.splice(mv.card, 1)[0];
    const bc: BoardCard = { id, mod: 0, uid: m.uid++, r: m.round };
    s.lanes[mv.lane].push(bc); uids[p] = bc.uid; ids[p] = id;
  }
  if (rec) for (let p = 0; p < 2; p++) rec.push({ ev: { t: 'play', p, lane: moves[p].lane, slot: m.sides[p].lanes[moves[p].lane].length - 1, uid: uids[p], id: ids[p] }, m: cloneMatch(m) });
  const first = initiative(m, ids[0], ids[1], before);
  reveal(m, first, uids[first], rec);
  reveal(m, 1 - first, uids[1 - first], rec);
  // lanes tip on the totals everyone can see, all three judged before any of them changes
  const tips = [tipOf(m, 0), tipOf(m, 1), tipOf(m, 2)];
  for (let l = 0; l < 3; l++) {
    const from = m.state[l], t = tips[l];
    if (t.to !== from) { m.state[l] = t.to; if (rec) rec.push({ ev: { t: 'tip', lane: l, from, to: t.to, by: t.by }, m: cloneMatch(m) }); }
  }
  if (m.round >= ROUNDS) { m.round = ROUNDS + 1; m.over = true; }
}

/** The bell between rounds: Wax grows, Wane fades, each side draws one. Mutates `m`. */
export function nextRound(m: Match, rec: Beat[] | null = null): void {
  if (m.over) return;
  m.round++;
  for (let p = 0; p < 2; p++) for (let l = 0; l < 3; l++) {
    const a = m.sides[p].lanes[l];
    for (let i = 0; i < a.length; i++) {
      const c = a[i], d = def(c.id);
      if (d.kw === 'wax') { c.mod += 1; if (rec) rec.push({ ev: { t: 'tick', p, uid: c.uid, delta: 1 }, m: cloneMatch(m) }); }
      else if (d.kw === 'wane' && d.power + c.mod > 0) { c.mod -= 1; if (rec) rec.push({ ev: { t: 'tick', p, uid: c.uid, delta: -1 }, m: cloneMatch(m) }); }
    }
  }
  for (let p = 0; p < 2; p++) {
    const s = m.sides[p];
    if (s.deck.length) { const id = s.deck.shift() as string; s.hand.push(id); if (rec) rec.push({ ev: { t: 'draw', p, id }, m: cloneMatch(m) }); }
  }
}

/** Deck-builder rule check. Returns '' when legal, else a short reason. */
export function deckProblem(deck: readonly string[], owned?: Record<string, number>): string {
  if (deck.length !== DECK_SIZE) return `A deck is ${DECK_SIZE} cards. You have ${deck.length}.`;
  const n: Record<string, number> = {}; let rare = 0;
  for (const id of deck) {
    const d = CARDS[id]; if (!d) return 'Unknown card.';
    n[id] = (n[id] || 0) + 1;
    if (n[id] > 2) return `No more than two of ${d.name}.`;
    if (owned && n[id] > (owned[id] || 0)) return `You do not own that many of ${d.name}.`;
    if (d.rarity === 'rare') rare++;
  }
  if (rare > 2) return 'No more than two rare cards.';
  return '';
}
