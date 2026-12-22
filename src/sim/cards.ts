import type { Rng } from "../core/math";
/**
 * Hearth and Frost. Three hearths, five turns, both hands face up on the table.
 * Each turn both players pick a card and a hearth in secret, then show together.
 * Whoever is warmer at two of the three hearths at the end wins.
 */
export interface CardDef { id: string; name: string; w: number; text: string; art: string }
const D = (id: string, name: string, w: number, text: string, art = id): CardDef => ({ id, name, w, text, art });
export const DECK: Record<string, CardDef> = Object.fromEntries([
  D("coal", "Live Coal", 4, "Warm. That is all it has to be."),
  D("hare", "Snow Hare", 2, "+4 if nobody else came here this turn."),
  D("nipper", "Nipper", 1, "Takes up to 3 from the card played against it."),
  D("wolf", "Rimewolf", 3, "+2 for each other wolf of yours here."),
  D("snuffer", "Snuffer", 1, "The card played against it goes out."),
  D("firedog", "Firedog", 3, "Your other cards here are 1 warmer."),
  D("hollow", "Hearthless", 7, "Loses 1 at the end of every turn."),
  D("suet", "Suet", 1, "As warm as your warmest card here. Good dog.", "dog"),
  D("warden", "Warden", 4, "Cannot be robbed, snuffed or chilled."),
  D("ox", "Rime Ox", 6, "You cannot play at this hearth next turn."),
  D("heron", "Rime Heron", 4, "Lands wherever you are furthest behind."),
  D("tam", "Tam Orrin", 3, "+3 if you are behind here when he arrives.", "n:tamfolk"),
  D("marrow", "Isolde Marrow", 1, "+1 for every other card you have on the table.", "n:marrow"),
  D("abbot", "The Grey Abbot", 4, "The next card played against him here loses 3."),
  D("vesper", "Sister Vesper", 2, "Your cards here cannot get colder.", "n:vesper"),
  D("mother", "The Mere-mother", 4, "Everyone else's warmth here is halved, yours too."),
].map((c) => [c.id, c]));
export const START = ["coal", "coal", "coal", "hare", "hare", "nipper", "wolf", "wolf", "snuffer", "firedog"];
export const RIVALS: Record<string, { deck: string[]; prize: string; skill: number }> = {
  bettany: { deck: ["coal", "coal", "coal", "hare", "suet", "suet", "firedog", "firedog", "hare", "nipper"], prize: "suet", skill: 0.2 },
  pip: { deck: ["nipper", "nipper", "nipper", "hare", "hare", "hare", "snuffer", "coal", "coal", "suet"], prize: "nipper", skill: 0.45 },
  mags: { deck: ["ox", "ox", "coal", "coal", "hollow", "hollow", "hollow", "snuffer", "wolf", "wolf"], prize: "ox", skill: 0.55 },
  una: { deck: ["firedog", "firedog", "firedog", "coal", "coal", "warden", "warden", "hollow", "heron", "coal"], prize: "warden", skill: 0.7 },
  nessa: { deck: ["wolf", "wolf", "wolf", "wolf", "hare", "hare", "heron", "heron", "nipper", "snuffer"], prize: "heron", skill: 0.75 },
  dagny: { deck: ["hollow", "hollow", "ox", "warden", "warden", "snuffer", "snuffer", "tam", "nipper", "coal"], prize: "hollow", skill: 0.8 },
  marrow: { deck: ["marrow", "marrow", "coal", "coal", "firedog", "warden", "snuffer", "suet", "heron", "vesper"], prize: "marrow", skill: 0.9 },
  vesper: { deck: ["vesper", "abbot", "abbot", "heron", "heron", "tam", "mother", "snuffer", "coal", "coal"], prize: "abbot", skill: 1 },
  tam: { deck: ["tam", "tam", "hare", "firedog", "firedog", "vesper", "suet", "coal", "coal", "nipper"], prize: "tam", skill: 0.8 },
};
export interface Laid { c: string; w: number; t: number; tag?: string }
export type Lane = [Laid[], Laid[]];
export interface Pick { c: number; l: number }
export interface Board { lanes: Lane[]; turn: number; ban: [number, number]; mark: [number[], number[]] }
export const board = (): Board => ({ lanes: [[[], []], [[], []], [[], []]], turn: 1, ban: [-1, -1], mark: [[], []] });
const copy = (b: Board): Board => ({ turn: b.turn, ban: [b.ban[0], b.ban[1]], mark: [b.mark[0].slice(), b.mark[1].slice()], lanes: b.lanes.map((l) => [l[0].map((q) => ({ ...q })), l[1].map((q) => ({ ...q }))] as Lane) });
/** What one laid card is worth where it lies. */
export function worth(L: Laid[], i: number): number {
  const q = L[i]!; if (q.w < 0) return 0; let w = q.w; if (q.c === "wolf") w += 2 * (L.filter((o) => o.c === "wolf").length - 1); for (let k = 0; k < L.length; k++) if (k !== i && L[k]!.c === "firedog" && L[k]!.w >= 0) w++;
  if (q.c === "suet") { let m = 1; L.forEach((o, k) => { if (k !== i && o.c !== "suet") m = Math.max(m, worth(L, k)); }); w = m; } return Math.max(0, w);
}
export const total = (L: Laid[]) => L.reduce((s, _q, i) => s + worth(L, i), 0);
export function wins(b: Board): [number, number] { let a = 0, c = 0; for (const l of b.lanes) { const d = total(l[0]) - total(l[1]); if (d > 0) a++; else if (d < 0) c++; } return [a, c]; }
/** Lay both cards and let everything they do happen. Returns the new board; `note` hears what happened. */
export function lay(b0: Board, cards: [string | null, string | null], at: [number, number], note?: (s: number, l: number, i: number, k: string) => void): Board {
  const b = copy(b0), put: ({ q: Laid; l: number; s: number } | null)[] = [null, null]; const warm = (s: number, l: number) => b.lanes[l]![s]!.some((o) => o.c === "vesper" && o.w >= 0);
  const at2 = at.slice(); for (const s of [0, 1]) if (cards[s] === "heron") { let bd = -1e9; for (let l = 0; l < 3; l++) { const d = total(b.lanes[l]![1 - s]!) - total(b.lanes[l]![s]!) + (l === at[s] ? 0.5 : 0); if (d > bd) { bd = d; at2[s] = l; } } }
  const before = [0, 1].map((s) => total(b.lanes[at2[s]!]![s]!) - total(b.lanes[at2[s]!]![1 - s]!));
  for (const s of [0, 1]) { const c = cards[s]; if (!c) continue; const q: Laid = { c, w: DECK[c]!.w, t: b.turn }; b.lanes[at2[s]!]![s]!.push(q); put[s] = { q, l: at2[s]!, s }; }
  const say = (s: number, k: string) => { const p = put[s]!; if (note) note(s, p.l, b.lanes[p.l]![s]!.length - 1, k); };
  b.ban = [-1, -1]; const met = put[0] && put[1] && put[0].l === put[1].l;
  for (const s of [0, 1]) { const p = put[s]; if (!p) continue; const o = met ? put[1 - s]! : null; const c = p.q.c;
    if (b.mark[1 - s]!.includes(p.l) && !(c === "warden")) { if (!warm(s, p.l)) { p.q.w = Math.max(0, p.q.w - 3); say(s, "-3"); } b.mark[1 - s] = b.mark[1 - s]!.filter((x) => x !== p.l); }
    if (c === "hare" && !o) { p.q.w += 4; say(s, "+4"); } if (c === "tam" && before[s]! < 0) { p.q.w += 3; say(s, "+3"); } if (c === "marrow") { const n = b.lanes.reduce((k, l) => k + l[s]!.length, 0) - 1; p.q.w += n; if (n) say(s, "+" + n); } if (c === "ox") b.ban[s] = p.l; if (c === "abbot") b.mark[s]!.push(p.l); }
  if (met) for (const s of [0, 1]) { const p = put[s]!, o = put[1 - s]!; if (o.q.c === "warden" || warm(1 - s, o.l)) continue; if (p.q.c === "nipper") { const k = Math.min(3, Math.max(0, o.q.w)); o.q.w -= k; p.q.w += k; if (k) { say(s, "+" + k); say(1 - s, "-" + k); } } if (p.q.c === "snuffer") { o.q.w = -1; say(1 - s, "out"); } }
  for (const s of [0, 1]) { const p = put[s]; if (p?.q.c === "mother" && p.q.w >= 0) for (const k of [0, 1]) b.lanes[p.l]![k]!.forEach((o, i) => { if (o !== p.q && o.w > 0 && o.c !== "warden" && !warm(k, p.l)) { o.w = Math.floor(o.w / 2); note?.(k, p.l, i, "½"); } }); }
  for (let l = 0; l < 3; l++) for (const s of [0, 1]) b.lanes[l]![s]!.forEach((o, i) => { if (o.c === "hollow" && o.w > 0 && !warm(s, l)) { o.w--; if (o.t !== b.turn) note?.(s, l, i, "-1"); } });
  b.turn++; return b;
}
/** How good the table looks for side 0, before the end. */
function feel(b: Board): number { const left = 6 - b.turn; if (left <= 0) { const [a, c] = wins(b); let m = 0; for (const l of b.lanes) m += total(l[0]) - total(l[1]); return a === c ? 0.02 * Math.sign(m) : a > c ? 3 : -3; } let v = 0; for (const l of b.lanes) v += Math.tanh((total(l[0]) - total(l[1])) / (2.2 + left * 1.7)); return v; }
export const legal = (b: Board, s: 0 | 1, hand: string[]) => { const o: Pick[] = []; const seen = new Set<string>(); hand.forEach((c, i) => { for (let l = 0; l < 3; l++) if (b.ban[s] !== l && !seen.has(c + l)) { seen.add(c + l); o.push({ c: i, l }); } }); return o; };
/** Both hands are open, so this is a game of reading each other: play it as one. Fictitious play over the whole table of replies. */
export function think(b: Board, me: 0 | 1, mine: string[], theirs: string[], skill: number, rng: Rng): Pick {
  const A = legal(b, me, mine), B = legal(b, (1 - me) as 0 | 1, theirs); if (!B.length) B.push({ c: -1, l: 0 }); const sg = me ? -1 : 1;
  const M = A.map((p) => B.map((q) => { const cs: [string | null, string | null] = me ? [theirs[q.c] ?? null, mine[p.c]!] : [mine[p.c]!, theirs[q.c] ?? null], at: [number, number] = me ? [q.l, p.l] : [p.l, q.l]; return sg * feel(lay(b, cs, at)); }));
  const ca = A.map(() => 0), cb = B.map(() => 0), ua = A.map(() => 0), ub = B.map(() => 0); let i = 0, j = 0; const N = Math.round(20 + 260 * skill); for (let n = 0; n < N; n++) { ca[i]!++; cb[j]!++; for (let k = 0; k < A.length; k++) ua[k]! += M[k]![j]!; for (let k = 0; k < B.length; k++) ub[k]! -= M[i]![k]!; i = 0; for (let k = 1; k < A.length; k++) if (ua[k]! > ua[i]!) i = k; j = 0; for (let k = 1; k < B.length; k++) if (ub[k]! > ub[j]!) j = k; }
  const pw = A.map((_, k) => ca[k]! / N + (1 - skill) * 1.6 / A.length); let r = rng.range(0, pw.reduce((x, y) => x + y, 0)); for (let k = 0; k < A.length; k++) if ((r -= pw[k]!) <= 0) return A[k]!; return A[0]!;
}

export interface Seat { id: number; name: string; who: string; deck: string[]; hand: string[]; pick: Pick | null }
export interface Table { rival: string; s: [Seat, Seat]; b: Board; phase: "pick" | "show" | "over"; t: number; shown: [Pick, Pick] | null; notes: { s: number; l: number; i: number; k: string }[]; win: number; prize: string; n: number }
const shuffle = (a: string[], r: Rng) => { const o = a.slice(); for (let i = o.length - 1; i > 0; i--) { const k = Math.floor(r.range(0, i + 0.999)); [o[i], o[k]] = [o[k]!, o[i]!]; } return o; };
export function deal(rival: string, a: { id: number; name: string; who: string; deck: string[] }, b: { id: number; name: string; who: string; deck: string[] }, r: Rng): Table {
  const seat = (q: typeof a): Seat => { const d = shuffle(q.deck, r); return { id: q.id, name: q.name, who: q.who, hand: d.splice(0, 4), deck: d, pick: null }; }; return { rival, s: [seat(a), seat(b)], b: board(), phase: "pick", t: 0, shown: null, notes: [], win: -1, prize: "", n: 0 };
}
/** Advances a table. Returns what just happened, for sound and story. */
export function stepTable(T: Table, dt: number, r: Rng): "" | "show" | "turn" | "over" {
  T.t += dt; if (T.phase === "pick") {
    const A = T.s[0], B = T.s[1]; if (!B.id && !B.pick && T.t > 0.6) B.pick = think(T.b, 1, B.hand, A.hand, RIVALS[T.rival]?.skill ?? 0.6, r); if (!A.pick || !B.pick || T.t < 0.7) return "";
    const pk: [Pick, Pick] = [A.pick, B.pick]; T.notes = []; T.b = lay(T.b, [A.hand[pk[0].c]!, B.hand[pk[1].c]!], [pk[0].l, pk[1].l], (s, l, i, k) => T.notes.push({ s, l, i, k })); T.shown = pk; for (const q of T.s) { q.hand.splice(q.pick!.c, 1); q.pick = null; } T.phase = "show"; T.t = 0; T.n++; return "show";
  }
  if (T.phase === "show" && T.t > 2.1) { T.t = 0; if (T.b.turn > 5) { const [a, b] = wins(T.b); let m = 0; for (const l of T.b.lanes) m += total(l[0]) - total(l[1]); T.win = a === b ? (m > 0 ? 0 : m < 0 ? 1 : -2) : a > b ? 0 : 1; T.phase = "over"; T.n++; return "over"; } for (const q of T.s) if (q.deck.length) q.hand.push(q.deck.shift()!); T.phase = "pick"; T.shown = null; T.n++; return "turn"; }
  return "";
}
