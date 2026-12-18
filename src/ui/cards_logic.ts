// Tidelines — pure rules, card data and AI. No DOM access: safe to import headless (tools/test/cards_sim.ts).
//
// THE GAME
//   Three lanes run from shore to sea: the Teeth (0), the Flats (1), the Channel (2). Five berths a side in each.
//   A match is one tide: six rounds. Each round both players lay two cards (one at a time), then the tide moves one
//   lane and a BELL rings in the lane the waterline just crossed:
//     rounds 1-3 the tide floods Channel -> Flats -> Teeth  : that lane is counted with WET numbers
//     rounds 4-6 the tide drains Teeth -> Flats -> Channel  : that lane is counted with DRY numbers
//   Higher total takes the bell (level totals: nobody's). Most bells after six wins; level on bells -> the last bell
//   that was won decides. Who lays first swaps each round; in the last two rounds whoever is ahead on bells lays first
//   (so the one behind gets the last word). These turn-order and tie rules were picked by simulation for seat fairness.

export type Side = 0 | 1;
export const LANES = 3, BERTHS = 5, ROUNDS = 6, DECK_SIZE = 12, HAND_SIZE = 4;
export const LANE_NAMES = ['The Teeth', 'The Flats', 'The Channel'];
/** lane rung by the bell that ends round r, and whether it is a flood (wet) bell */
export const BELL_LANE = [2, 1, 0, 0, 1, 2];
export const bellWet = (r: number) => r < 3;
const FLOOD_AT = [2, 1, 0], EBB_AT = [3, 4, 5];

export enum Kw { None, Dug, Tie, Acid, Spines, Shock, Drift, Shove, Reach, Lure, Aura, Drag, Double, Ferry, FarLure, Salvage }
export interface CardDef { id: string; name: string; dry: number; wet: number; kw: Kw; rule: string; tier: 0 | 1 | 2; rate: number }
const C = (id: string, name: string, dry: number, wet: number, kw: Kw, rule: string, tier: 0 | 1 | 2, rate: number): CardDef => ({ id, name, dry, wet, kw, rule, tier, rate });
export const CARDS: CardDef[] = [
  // --- starter sailors (everyone owns these; plain numbers) ---
  C('deckhand', 'Deckhand', 3, 2, Kw.None, '', 0, 40),
  C('wader', 'Kelp Wader', 2, 3, Kw.None, '', 0, 40),
  C('mender', 'Net Mender', 3, 3, Kw.None, '', 0, 50),
  C('bosun', 'Bosun', 4, 2, Kw.None, '', 0, 45),
  C('diver', 'Pearl Diver', 2, 4, Kw.None, '', 0, 45),
  // --- creatures (first kill in the world) ---
  C('scuttler', 'Scuttler', 3, 3, Kw.Dug, 'Dug in: cannot be moved or taken.', 1, 52),
  C('gull', 'Gull', 3, 2, Kw.Tie, 'Snatches tied bells here.', 1, 58),
  C('spitter', 'Spitter', 1, 2, Kw.Acid, 'Acid: strongest foe here loses 2.', 1, 62),
  C('urchin', 'Urchin', 1, 2, Kw.Spines, 'Spines: every foe here loses 1.', 1, 62),
  C('eel', 'Lash-Eel', 2, 3, Kw.Shock, 'Flood bell: strongest foe here counts nothing.', 1, 59),
  C('jelly', 'Drifter', 0, 4, Kw.Drift, 'Drifts shoreward after each flood bell.', 1, 58),
  C('wearer', 'Wearer', 3, 4, Kw.None, '', 1, 56),
  C('brute', 'Brute', 3, 2, Kw.Shove, 'Shoves the strongest foe here seaward.', 1, 66),
  C('harpooner', 'Harpooner', 2, 1, Kw.Reach, 'Reach: +1 to your neighbouring lanes.', 1, 67),
  C('lampbearer', 'Lamp-Bearer', 2, 2, Kw.Lure, 'Lure: strongest foe next door is drawn here.', 1, 54),
  C('angler', 'Angler', 2, 4, Kw.Lure, 'Lure: strongest foe next door is drawn here.', 1, 61),
  C('hullback', 'Hullback', 4, 3, Kw.Dug, 'Dug in: cannot be moved or taken.', 1, 71),
  C('captain', 'The Captain', 2, 1, Kw.Aura, 'Your other cards here get +1.', 1, 75),
  C('matron', 'The Matron', 3, 5, Kw.Shock, 'Flood bell: strongest foe here counts nothing.', 1, 76),
  C('undertow', 'The Undertow', 1, 3, Kw.Drag, 'Drags the strongest foe here under.', 1, 80),
  // --- won from tavern regulars ---
  C('bellringer', 'Bell-Ringer', 3, 2, Kw.Double, 'The next bell here counts double.', 2, 63),
  C('ferryman', 'Ferryman', 2, 2, Kw.Ferry, 'After a bell here, rows to the next bell.', 2, 55),
  C('keeper', 'The Keeper', 2, 3, Kw.FarLure, 'False light: strongest foe anywhere is drawn here.', 2, 57),
  C('hale', 'Harbour-Mistress', 1, 2, Kw.Salvage, 'Salvage: weakest foe here joins your side.', 2, 78),
];
export const CARD: Record<string, CardDef> = {}; const IDX: Record<string, number> = {};
CARDS.forEach((c, i) => { CARD[c.id] = c; IDX[c.id] = i; });
const DRY = CARDS.map((c) => c.dry), WET = CARDS.map((c) => c.wet), KW = CARDS.map((c) => c.kw);

export const STARTER = ['deckhand', 'deckhand', 'deckhand', 'wader', 'wader', 'wader', 'mender', 'mender', 'bosun', 'bosun', 'diver', 'diver'];
export const CREATURE_IDS = CARDS.filter((c) => c.tier === 1).map((c) => c.id);

export interface Opponent { id: string; name: string; line: string; ai: number; deck: string[]; stake: number; bonus: number; reward: string }
export const OPPONENTS: Opponent[] = [
  { id: 'tar', name: 'Old Tar', line: 'Forty years at sea. Still counts on his fingers.', ai: 1, stake: 4, bonus: 15, reward: 'bellringer',
    deck: ['deckhand', 'deckhand', 'deckhand', 'wader', 'wader', 'wader', 'mender', 'bosun', 'bosun', 'diver', 'diver', 'bellringer'] },
  { id: 'sal', name: 'Quick Sal', line: 'Mends nets by day. Empties purses by night.', ai: 2, stake: 8, bonus: 30, reward: 'ferryman',
    deck: ['ferryman', 'jelly', 'eel', 'gull', 'diver', 'diver', 'wader', 'wader', 'mender', 'mender', 'bosun', 'deckhand'] },
  { id: 'wick', name: 'Wick', line: 'Trims the lamps. Knows what a light is for.', ai: 3, stake: 12, bonus: 50, reward: 'keeper',
    deck: ['keeper', 'lampbearer', 'angler', 'harpooner', 'spitter', 'scuttler', 'bosun', 'bosun', 'diver', 'diver', 'mender', 'mender'] },
  { id: 'reeve', name: 'The Reeve', line: 'Collects what the town is owed. Never loses politely.', ai: 4, stake: 20, bonus: 80, reward: 'hale',
    deck: ['hale', 'captain', 'hullback', 'brute', 'harpooner', 'urchin', 'spitter', 'gull', 'wearer', 'eel', 'bellringer', 'bosun'] },
];

/** Everything a character can put in a deck: 12 starter sailors + collected creatures + cards won at the table. */
export function ownedPool(creatures: string[] | undefined, won: string[] | undefined): string[] {
  const out = STARTER.slice(); const seen = new Set<string>();
  for (const id of [...(creatures ?? []), ...(won ?? [])]) if (CARD[id] && CARD[id].tier > 0 && !seen.has(id)) { seen.add(id); out.push(id); }
  return out;
}
/** Best 12 from a pool, keeping at least four cards that are good wet and four that are good dry. */
export function autoDeck(pool: string[]): string[] {
  const sorted = pool.filter((id) => CARD[id]).map((id, i) => ({ id, i })).sort((a, b) => CARD[b.id].rate - CARD[a.id].rate || b.i - a.i);
  const deck = sorted.slice(0, DECK_SIZE), rest = sorted.slice(DECK_SIZE);
  for (const want of ['wet', 'dry'] as const) {
    for (let guard = 0; guard < 4; guard++) {
      if (deck.filter((d) => CARD[d.id][want] >= 3).length >= 4) break;
      const inIdx = rest.findIndex((d) => CARD[d.id][want] >= 3); if (inIdx < 0) break;
      let outIdx = -1; for (let k = deck.length - 1; k >= 0; k--) if (CARD[deck[k].id][want] < 3) { outIdx = k; break; }
      if (outIdx < 0) break;
      const [inn] = rest.splice(inIdx, 1); rest.push(deck[outIdx]); deck[outIdx] = inn;
    }
  }
  return deck.map((d) => d.id);
}
/** A saved deck checked against what is actually owned; falls back to the auto deck. */
export function validDeck(saved: unknown, pool: string[]): string[] {
  if (!Array.isArray(saved) || saved.length !== DECK_SIZE) return autoDeck(pool);
  const left = pool.slice();
  for (const id of saved) { const k = left.indexOf(id); if (k < 0) return autoDeck(pool); left.splice(k, 1); }
  return saved.slice();
}

// ------------------------------------------------------------------ state
// A unit on the board is an int: token | (mod + 32) << 6. A token (0..23) is one physical card of the match: side * 12 + n.
const tokOf = (u: number) => u & 63, modOf = (u: number) => (u >> 6) - 32, mk = (tok: number, mod: number) => tok | ((mod + 32) << 6);
export interface Unit { tok: number; card: CardDef; mod: number }
export interface State {
  cof: number[];            // token -> card index (fixed for the match)
  L: number[][];            // L[lane * 2 + side] = units, in order laid
  hand: number[][]; deck: number[][];
  round: number;            // 0..5, 6 = over
  step: number;             // 0..3 within the round
  lead: Side;               // who lays first this round
  bells: [number, number]; res: number[]; // res[r]: -2 not rung, -1 tie, 0/1 winner
  dbl: number[];            // lane -> next bell there counts double
  lastW: number;            // side that won the most recent decided bell (-1 none)
  gone: number[];           // tokens dragged under
}
export type Ev =
  | { t: 'play'; side: Side; tok: number; lane: number }
  | { t: 'toss'; side: Side; tok: number }
  | { t: 'mod'; tok: number; d: number }
  | { t: 'move'; tok: number; side: Side; from: number; to: number; why: 'lure' | 'shove' | 'drift' | 'ferry' }
  | { t: 'gone'; tok: number }
  | { t: 'steal'; tok: number; lane: number; to: Side }
  | { t: 'dbl'; lane: number }
  | { t: 'draw'; side: Side; tok: number }
  | { t: 'bell'; r: number; lane: number; wet: boolean; tot: [number, number]; winner: number; pts: number }
  | { t: 'round'; round: number; lead: Side }
  | { t: 'end'; winner: number };

export function mulberry(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function shuffle<T>(a: T[], rnd: () => number): T[] { for (let i = a.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

export function newMatch(deckA: string[], deckB: string[], seed: number, first: Side = 0): State {
  const rnd = mulberry(seed); const cof: number[] = []; const hand: number[][] = [[], []], deck: number[][] = [[], []];
  [deckA, deckB].forEach((d, s) => {
    const toks: number[] = []; d.slice(0, DECK_SIZE).forEach((id, i) => { cof[s * DECK_SIZE + i] = IDX[id] ?? 0; toks.push(s * DECK_SIZE + i); });
    shuffle(toks, rnd); hand[s] = toks.splice(0, HAND_SIZE); deck[s] = toks;
  });
  return { cof, L: [[], [], [], [], [], []], hand, deck, round: 0, step: 0, lead: first, bells: [0, 0], res: [-2, -2, -2, -2, -2, -2], dbl: [0, 0, 0], lastW: -1, gone: [] };
}
export function clone(s: State): State {
  const L = s.L; return { cof: s.cof, L: [L[0].slice(), L[1].slice(), L[2].slice(), L[3].slice(), L[4].slice(), L[5].slice()], hand: [s.hand[0].slice(), s.hand[1].slice()], deck: [s.deck[0].slice(), s.deck[1].slice()], round: s.round, step: s.step, lead: s.lead, bells: [s.bells[0], s.bells[1]], res: s.res.slice(), dbl: s.dbl.slice(), lastW: s.lastW, gone: s.gone.slice() };
}
export const over = (s: State) => s.round >= ROUNDS;
/** Whose turn: the round leader alternates each round; inside a round the order is leader, other, other, leader. */
/** Whose turn: players alternate, round leader first (leader, other, leader, other). */
export function turnOf(s: State): Side { return ((s.step & 1) === 0 ? s.lead : 1 - s.lead) as Side; }
/** 1 wet / 0 dry: how lane counts at its next bell (dead lanes count dry) */
export const nextWet = (round: number, lane: number) => round <= FLOOD_AT[lane];
export const laneLive = (round: number, lane: number) => round <= EBB_AT[lane];
/** index (0..5) of the next bell to ring in a lane, or -1 when both have rung */
export const nextBell = (round: number, lane: number) => (round <= FLOOD_AT[lane] ? FLOOD_AT[lane] : round <= EBB_AT[lane] ? EBB_AT[lane] : -1);
/** number of lanes under water at the start of round r (0..3) */
export const tideLevel = (round: number) => (round <= 3 ? round : 6 - round);
/** 0 / 1, or -1 for a dead-level match (only possible if no bell was ever won) */
export function winnerOf(s: State): number { return s.bells[0] !== s.bells[1] ? (s.bells[0] > s.bells[1] ? 0 : 1) : s.lastW; }

function uval(s: State, u: number, wet: boolean): number { const c = s.cof[tokOf(u)]; const v = (wet ? WET[c] : DRY[c]) + modOf(u); return v > 0 ? v : 0; }
const vals: number[] = [];
/** total of one side of a lane as a bell would count it */
export function sideTotal(s: State, lane: number, side: number, wet: boolean): number {
  const us = s.L[lane * 2 + side]; const n = us.length; let t = 0, aura = 0;
  for (let i = 0; i < n; i++) if (KW[s.cof[tokOf(us[i])]] === Kw.Aura) aura++;
  for (let i = 0; i < n; i++) { const u = us[i]; const v = uval(s, u, wet) + (aura ? aura - (KW[s.cof[tokOf(u)]] === Kw.Aura ? 1 : 0) : 0); vals[i] = v; t += v; }
  if (wet && n) { const en = s.L[lane * 2 + 1 - side]; let sh = 0; for (let i = 0; i < en.length; i++) if (KW[s.cof[tokOf(en[i])]] === Kw.Shock) sh++;
    while (sh-- > 0) { let bi = -1, bv = 0; for (let i = 0; i < n; i++) if (vals[i] > bv) { bv = vals[i]; bi = i; } if (bi < 0) break; t -= bv; vals[bi] = 0; } }
  if (lane > 0) { const a = s.L[(lane - 1) * 2 + side]; for (let i = 0; i < a.length; i++) if (KW[s.cof[tokOf(a[i])]] === Kw.Reach) t++; }
  if (lane < 2) { const a = s.L[(lane + 1) * 2 + side]; for (let i = 0; i < a.length; i++) if (KW[s.cof[tokOf(a[i])]] === Kw.Reach) t++; }
  return t;
}
/** units of one side of a lane, with the number each shows for the lane's next bell (for the UI) */
export function laneUnits(s: State, lane: number, side: number): (Unit & { val: number; shocked: boolean })[] {
  const wet = nextWet(s.round, lane); sideTotal(s, lane, side, wet); const us = s.L[lane * 2 + side];
  const raw = us.map((u) => { let aura = 0; for (const o of us) if (o !== u && KW[s.cof[tokOf(o)]] === Kw.Aura) aura++; return uval(s, u, wet) + aura; });
  return us.map((u, i) => ({ tok: tokOf(u), card: CARDS[s.cof[tokOf(u)]], mod: modOf(u), val: vals[i], shocked: vals[i] === 0 && raw[i] > 0 }));
}
export const cardOfTok = (s: State, tok: number) => CARDS[s.cof[tok]];
function hasKw(s: State, lane: number, side: number, kw: Kw) { const us = s.L[lane * 2 + side]; for (let i = 0; i < us.length; i++) if (KW[s.cof[tokOf(us[i])]] === kw) return true; return false; }

/** index of the strongest (or weakest) enemy unit in a lane that can be moved; -1 if none */
function pick(s: State, lane: number, side: number, weakest: boolean, movableOnly: boolean): number {
  const us = s.L[lane * 2 + side]; const wet = nextWet(s.round, lane); let bi = -1, bv = weakest ? 1e9 : -1;
  for (let i = 0; i < us.length; i++) { if (movableOnly && KW[s.cof[tokOf(us[i])]] === Kw.Dug) continue; const v = uval(s, us[i], wet); if (weakest ? v < bv : v > bv) { bv = v; bi = i; } }
  return bi;
}

export interface Move { tok: number; lane: number }
export function legalMoves(s: State): Move[] {
  const out: Move[] = []; if (over(s)) return out; const p = turnOf(s); const seen: number[] = [];
  for (const tok of s.hand[p]) { const c = s.cof[tok]; if (seen.includes(c)) continue; seen.push(c); for (let l = 0; l < LANES; l++) if (s.L[l * 2 + p].length < BERTHS) out.push({ tok, lane: l }); }
  if (!out.length && s.hand[p].length) out.push({ tok: s.hand[p][0], lane: -1 }); // no berth anywhere: the card is thrown back
  return out;
}

/** Lay a card. Mutates s. Resolves its rule, draws, and rings the bell when the round's fourth card lands. */
export function play(s: State, tok: number, lane: number, log?: Ev[], noBell = false): boolean {
  if (over(s)) return false; const p = turnOf(s), e = 1 - p; const hi = s.hand[p].indexOf(tok);
  if (lane < 0) { // only when every berth is taken (cannot happen with one Harbour-Mistress a deck)
    if (hi < 0 || noBell) return false; for (let l = 0; l < LANES; l++) if (s.L[l * 2 + p].length < BERTHS) return false;
    s.hand[p].splice(hi, 1); s.gone.push(tok); log?.push({ t: 'toss', side: p, tok }); if (s.deck[p].length) { const d = s.deck[p].shift()!; s.hand[p].push(d); log?.push({ t: 'draw', side: p, tok: d }); }
    if (++s.step >= 4) { s.step = 0; ring(s, log); } return true;
  }
  const mine = s.L[lane * 2 + p]; if (hi < 0 || mine.length >= BERTHS) return false;
  s.hand[p].splice(hi, 1); mine.push(mk(tok, 0)); log?.push({ t: 'play', side: p, tok, lane });
  const foes = s.L[lane * 2 + e];
  switch (KW[s.cof[tok]]) {
    case Kw.Acid: { const i = pick(s, lane, e, false, false); if (i >= 0) { foes[i] = mk(tokOf(foes[i]), modOf(foes[i]) - 2); log?.push({ t: 'mod', tok: tokOf(foes[i]), d: -2 }); } break; }
    case Kw.Spines: for (let i = 0; i < foes.length; i++) { foes[i] = mk(tokOf(foes[i]), modOf(foes[i]) - 1); log?.push({ t: 'mod', tok: tokOf(foes[i]), d: -1 }); } break;
    case Kw.Shove: { if (lane < 2 && s.L[(lane + 1) * 2 + e].length < BERTHS) { const i = pick(s, lane, e, false, true); if (i >= 0) { const u = foes.splice(i, 1)[0]; s.L[(lane + 1) * 2 + e].push(u); log?.push({ t: 'move', tok: tokOf(u), side: e as Side, from: lane, to: lane + 1, why: 'shove' }); } } break; }
    case Kw.Lure: case Kw.FarLure: {
      if (foes.length >= BERTHS) break; const far = KW[s.cof[tok]] === Kw.FarLure; let bl = -1, bi = -1, bv = -1;
      for (let l = 2; l >= 0; l--) { if (l === lane || (!far && Math.abs(l - lane) !== 1) || !laneLive(s.round, l)) continue; const i = pick(s, l, e, false, true); if (i < 0) continue; const v = uval(s, s.L[l * 2 + e][i], nextWet(s.round, l)); if (v > bv) { bv = v; bl = l; bi = i; } }
      if (bl >= 0) { const u = s.L[bl * 2 + e].splice(bi, 1)[0]; foes.push(u); log?.push({ t: 'move', tok: tokOf(u), side: e as Side, from: bl, to: lane, why: 'lure' }); }
      break; }
    case Kw.Drag: { const i = pick(s, lane, e, false, true); if (i >= 0) { const u = foes.splice(i, 1)[0]; s.gone.push(tokOf(u)); log?.push({ t: 'gone', tok: tokOf(u) }); } break; }
    case Kw.Salvage: { if (mine.length < BERTHS) { const i = pick(s, lane, e, true, true); if (i >= 0) { const u = foes.splice(i, 1)[0]; mine.push(u); log?.push({ t: 'steal', tok: tokOf(u), lane, to: p }); } } break; }
    case Kw.Double: if (laneLive(s.round, lane)) { s.dbl[lane] = 1; log?.push({ t: 'dbl', lane }); } break;
  }
  if (s.deck[p].length) { const d = s.deck[p].shift()!; s.hand[p].push(d); log?.push({ t: 'draw', side: p, tok: d }); }
  if (noBell) return true; // preview: lay the card and resolve its rule only
  if (++s.step >= 4) { s.step = 0; ring(s, log); }
  return true;
}
function ring(s: State, log?: Ev[]) {
  const r = s.round, lane = BELL_LANE[r], wet = bellWet(r); const a = sideTotal(s, lane, 0, wet), b = sideTotal(s, lane, 1, wet);
  let w = a > b ? 0 : b > a ? 1 : -1;
  if (w < 0) { const g0 = hasKw(s, lane, 0, Kw.Tie), g1 = hasKw(s, lane, 1, Kw.Tie); if (g0 !== g1) w = g0 ? 0 : 1; }
  const pts = s.dbl[lane] ? 2 : 1; s.dbl[lane] = 0; if (w >= 0) { s.bells[w] += pts; s.lastW = w; } s.res[r] = w;
  log?.push({ t: 'bell', r, lane, wet, tot: [a, b], winner: w, pts });
  afterBell(s, r, log);
  // leaders alternate; from the fifth round the player ahead on bells must lay first
  s.lead = (r >= 3 && s.bells[0] !== s.bells[1] ? (s.bells[0] > s.bells[1] ? 0 : 1) : 1 - s.lead) as Side;
  s.round++; log?.push({ t: 'round', round: s.round, lead: s.lead }); if (over(s)) log?.push({ t: 'end', winner: winnerOf(s) });
}
/** Replay one logged event onto a (lagging) copy of the state — lets a UI animate a move step by step. */
export function applyEv(s: State, e: Ev) {
  const take = (tok: number): number => { for (const a of s.L) for (let i = 0; i < a.length; i++) if (tokOf(a[i]) === tok) return a.splice(i, 1)[0]; return mk(tok, 0); };
  switch (e.t) {
    case 'play': { const i = s.hand[e.side].indexOf(e.tok); if (i >= 0) s.hand[e.side].splice(i, 1); s.L[e.lane * 2 + e.side].push(mk(e.tok, 0)); s.step++; break; }
    case 'toss': { const i = s.hand[e.side].indexOf(e.tok); if (i >= 0) s.hand[e.side].splice(i, 1); s.gone.push(e.tok); s.step++; break; }
    case 'mod': for (const a of s.L) for (let i = 0; i < a.length; i++) if (tokOf(a[i]) === e.tok) a[i] = mk(e.tok, modOf(a[i]) + e.d); break;
    case 'move': s.L[e.to * 2 + e.side].push(take(e.tok)); break;
    case 'gone': take(e.tok); s.gone.push(e.tok); break;
    case 'steal': s.L[e.lane * 2 + e.to].push(take(e.tok)); break;
    case 'dbl': s.dbl[e.lane] = 1; break;
    case 'draw': { const i = s.deck[e.side].indexOf(e.tok); if (i >= 0) s.deck[e.side].splice(i, 1); s.hand[e.side].push(e.tok); break; }
    case 'bell': s.res[e.r] = e.winner; s.dbl[e.lane] = 0; if (e.winner >= 0) { s.bells[e.winner] += e.pts; s.lastW = e.winner; } break;
    case 'round': s.round = e.round; s.step = 0; s.lead = e.lead; break;
    case 'end': break;
  }
}
/** drifters ride the flood shoreward; the ferry rows to wherever the next bell will ring */
function afterBell(s: State, r: number, log?: Ev[]) {
  const lane = BELL_LANE[r], wet = bellWet(r);
  for (let side = 0; side < 2; side++) {
    const us = s.L[lane * 2 + side];
    for (let i = us.length - 1; i >= 0; i--) {
      const k = KW[s.cof[tokOf(us[i])]]; if (k !== Kw.Drift && k !== Kw.Ferry) continue; let to = -1, why: 'drift' | 'ferry' = 'drift';
      if (k === Kw.Drift) { if (wet && lane > 0) to = lane - 1; }
      else if (r < ROUNDS - 1 && BELL_LANE[r + 1] !== lane) { to = BELL_LANE[r + 1]; why = 'ferry'; }
      if (to >= 0 && s.L[to * 2 + side].length < BERTHS) { const u = us.splice(i, 1)[0]; s.L[to * 2 + side].push(u); log?.push({ t: 'move', tok: tokOf(u), side: side as Side, from: lane, to, why }); }
    }
  }
}

// ------------------------------------------------------------------ AI
// Evaluation: play the remaining bells forward on the board as it stands, turn each margin into a win chance that is
// softer the more cards can still land before that bell, and add what the cards still in hand could be worth.
const scratch: State = { cof: [], L: [[], [], [], [], [], []], hand: [[], []], deck: [[], []], round: 0, step: 0, lead: 0, bells: [0, 0], res: [], dbl: [0, 0, 0], lastW: -1, gone: [] };
export const TUNE = { s0: 2.0, s1: 0.85, tempo: 1.3, hand: 0.07, last: 0.7 };
export function evaluate(s: State, p: number, handW: number): number {
  if (over(s)) { const w = winnerOf(s); return (w === p ? 20 : w < 0 ? 0 : -20) + (s.bells[p] - s.bells[1 - p]); }
  const t = scratch; t.cof = s.cof; for (let i = 0; i < 6; i++) { const a = t.L[i], b = s.L[i]; a.length = b.length; for (let j = 0; j < b.length; j++) a[j] = b[j]; }
  t.dbl[0] = s.dbl[0]; t.dbl[1] = s.dbl[1]; t.dbl[2] = s.dbl[2];
  const lead = s.lead; const used = (who: number) => { let n = 0; for (let k = 0; k < s.step; k++) if (((k & 1) === 0 ? lead : 1 - lead) === who) n++; return n; };
  const myLeft = 2 - used(p), opLeft = 2 - used(1 - p);
  let v = s.bells[p] - s.bells[1 - p]; let lastSign = 0;
  for (let r = s.round; r < ROUNDS; r++) {
    const lane = BELL_LANE[r], wet = bellWet(r); const a = sideTotal(t, lane, p, wet), b = sideTotal(t, lane, 1 - p, wet); let m = a - b;
    if (m === 0) { const g0 = hasKw(t, lane, p, Kw.Tie), g1 = hasKw(t, lane, 1 - p, Kw.Tie); if (g0 !== g1) m = g0 ? 0.6 : -0.6; }
    const k = r - s.round; const mine = myLeft + 2 * k, theirs = opLeft + 2 * k; const n = (mine + theirs) * 0.5;
    const pts = t.dbl[lane] ? 2 : 1; let x: number;
    if (n === 0) x = m > 0 ? 1 : m < 0 ? -1 : 0; else { const adj = (m + TUNE.tempo * (mine - theirs)) / (TUNE.s0 + TUNE.s1 * n); x = adj / (1 + Math.abs(adj)); }
    v += pts * x; lastSign = x;
    t.dbl[lane] = 0; afterBell(t, r); // drifters and the ferry move as they would
  }
  v += TUNE.last * lastSign; // the last bell breaks level matches
  if (handW) {
    const h = s.hand[p]; let hv = 0;
    for (let i = 0; i < h.length; i++) { const c = s.cof[h[i]]; let best = 0; for (let l = 0; l < LANES; l++) { if (!laneLive(s.round, l)) continue; const pot = (s.round <= FLOOD_AT[l] ? WET[c] : 0) + DRY[c]; if (pot > best) best = pot; } hv += best; }
    v += handW * hv;
  }
  return v;
}

/** Hide what `p` cannot know: reshuffle the opponent's hand+deck together and p's own undrawn deck. */
function determinize(s: State, p: number, rnd: () => number): State {
  const d = clone(s); const e = 1 - p; const pool = shuffle(d.hand[e].concat(d.deck[e]), rnd); const n = d.hand[e].length; d.hand[e] = pool.slice(0, n); d.deck[e] = pool.slice(n); shuffle(d.deck[p], rnd); return d;
}
function greedy(s: State, handW: number, noise: number, rnd: () => number): Move | null {
  const p = turnOf(s); const ms = legalMoves(s); let best: Move | null = null, bv = -1e9;
  for (const m of ms) { const c = clone(s); play(c, m.tok, m.lane); const v = evaluate(c, p, handW) + (noise ? (rnd() + rnd() - 1) * noise : 0); if (v > bv) { bv = v; best = m; } }
  return best;
}
function scoreWithReply(s: State, m: Move, p: number, rnd: () => number, samples: number): number {
  let tot = 0;
  for (let k = 0; k < samples; k++) {
    const d = determinize(s, p, rnd); play(d, m.tok, m.lane);
    // let the opponent answer greedily until the turn comes back (or the bell rings)
    let guard = 0; const r0 = d.round; while (!over(d) && turnOf(d) !== p && d.round === r0 && guard++ < 3) { const om = greedy(d, TUNE.hand, 0, rnd); if (!om) break; play(d, om.tok, om.lane); }
    tot += evaluate(d, p, TUNE.hand);
  }
  return tot / samples;
}
function rollout(s: State, p: number, rnd: () => number): number {
  let guard = 0; while (!over(s) && guard++ < 40) { const m = greedy(s, TUNE.hand, 0.25, rnd); if (!m) break; play(s, m.tok, m.lane); }
  const w = winnerOf(s); return (w === p ? 1 : w < 0 ? 0.5 : 0) + 0.04 * (s.bells[p] - s.bells[1 - p]);
}
/**
 * Pick a move for the side to play. Levels:
 *  0 random · 1 greedy and careless (Old Tar) · 2 greedy, saves the right cards for the right tide (Quick Sal)
 *  3 also weighs your best answer (Wick) · 4 plays the tide out to the last bell many times over (the Reeve)
 * The AI never reads the opponent's hand or either deck's order; it does count which cards have been laid.
 */
export function chooseMove(s: State, level: number, rnd: () => number): Move | null {
  const ms = legalMoves(s); if (!ms.length) return null; const p = turnOf(s);
  if (level <= 0) return ms[(rnd() * ms.length) | 0];
  if (level === 1) return greedy(s, 0, 1.3, rnd);
  if (level === 2) return greedy(s, TUNE.hand, 0.12, rnd);
  const scored = ms.map((m) => ({ m, v: scoreWithReply(s, m, p, rnd, 2) })).sort((a, b) => b.v - a.v);
  const cfg = ROLL[level >= 4 ? 4 : 3]; const top = scored.slice(0, cfg.k); if (top.length === 1) return top[0].m;
  let best = top[0].m, bv = -1e9;
  for (const c of top) { let tot = 0; for (let k = 0; k < cfg.n; k++) { const d = determinize(s, p, rnd); play(d, c.m.tok, c.m.lane); tot += rollout(d, p, rnd); } const v = tot / cfg.n + cfg.prior * c.v; if (v > bv) { bv = v; best = c.m; } }
  return best;
}
export const ROLL: Record<number, { k: number; n: number; prior: number }> = { 3: { k: 3, n: 3, prior: 0.05 }, 4: { k: 5, n: 12, prior: 0.02 } };

/** AI vs AI, no DOM. deckA's side always leads the first round. */
export function simulateMatch(deckA: string[], deckB: string[], seed: number, aiA: number, aiB: number): { winner: 0 | 1 | -1; turns: number } {
  const s = newMatch(deckA, deckB, seed, 0); const rnd = mulberry((seed ^ 0x9e3779b9) >>> 0); let turns = 0;
  while (!over(s)) {
    const m = chooseMove(s, turnOf(s) === 0 ? aiA : aiB, rnd); if (!m || !play(s, m.tok, m.lane)) throw new Error('tidelines: no legal move');
    if (++turns > 200) throw new Error('tidelines: match did not end');
  }
  return { winner: winnerOf(s) as 0 | 1 | -1, turns };
}
