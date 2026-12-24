// BAD PENNY — SCRAM: push-your-luck reactor dice. Dice are fuel rods; three heat in one turn trips the reactor.
// Top half of this file is pure logic (no DOM) so it can be simulated headless; bottom half is the table UI.
import { el, ui } from './ui.js';
import { S, save, addScrap } from '../core/save.js';
import { audio } from '../core/audio.js';
import { input } from '../core/input.js';
import * as PORT from './portraits.js';
import * as SCRIPT from '../story/script.js';

// ══ LOGIC ═══════════════════════════════════════════════════════════════════
// Face symbols: number = output pips · 'S' spike (+1 heat, rod locks) · 'SS' double spike (+2 heat) · 'K' spent (locks, no heat)
// 'C' coolant (−1 heat) · 'X' doubles this roll's pips · 'E' echo (copies best other rod) · 'B' strongbox (+5 straight to score)
// 'L' lien (opponent starts next turn at 1 heat)
export const MAX_HEAT = 3, CLEAN_BONUS = 3, BOX_VALUE = 5, ROUND_CAP = 12;
export const DICE_DEFS = {
  d_std:    { name: 'Fuel Rod',       rarity: 'common',    faces: [1, 2, 3, 4, 5, 'S'], show: 4, desc: 'Standard issue. Five honest faces and one that wants you dead.', hint: 'Standard issue.' },
  d_heavy:  { name: 'Lead Rod',       rarity: 'common',    faces: [1, 1, 2, 2, 'K', 'K'], show: 3, desc: 'Never spikes. Low output, and two faces just go quietly inert. Safe ballast.', hint: 'Turns up in winnings. Nobody misses lead.' },
  d_cool:   { name: 'Coolant Rod',    rarity: 'uncommon',  faces: [1, 2, 3, 4, 'C', 'S'], show: 4, desc: 'The frost face bleeds 1 heat off the core. It can pull you back from the edge.', hint: 'Win it off the table. Any table.' },
  d_bank:   { name: 'Strongbox Rod',  rarity: 'uncommon',  faces: [2, 3, 4, 'B', 'B', 'S'], show: 3, desc: `Lock faces pay ${BOX_VALUE} straight to your score. Safe even if the reactor trips.`, hint: 'Win it off the table. Misers leave them behind.' },
  d_twin:   { name: 'Twin Rod',       rarity: 'uncommon',  faces: [3, 4, 5, 6, 'S', 'S'], mult: 2, show: 2, desc: 'Two rods welded into one. Pips count double. So does the paperwork: two spikes.', hint: "Beat Tam. She welded it herself." },
  d_hot:    { name: 'Hot Rod',        rarity: 'uncommon',  faces: [8, 8, 9, 9, 'S', 'S'], show: 3, desc: 'Enormous output on four faces. Spikes on the other two. Laz calls that balance.', hint: "Beat Laz. He'll pretend he let you." },
  d_lucky:  { name: "Biscuit's Die",  rarity: 'rare',      faces: [1, 2, 3, 4, 'X', 'S'], show: 4, desc: "Cat-chewed. The paw face doubles every pip in the roll. The Admiral accepts no liability.", hint: 'Somebody has been chewing on it. Ask the Admiral nicely.' },
  d_echo:   { name: 'Echo Die',       rarity: 'rare',      faces: ['E', 'E', 'E', 'E', 1, 'S'], show: 0, desc: 'Copies the best other rod in the roll. With nothing to copy, it echoes the alarm instead.', hint: 'Rare drop from table winnings. It was in someone else\'s pocket first.' },
  d_kettle: { name: "Kettle's Die",   rarity: 'rare',      faces: [2, 3, 3, 4, 4, 'S'], show: 2, desc: 'Statistically unremarkable. But while it is in your bag, Kettle tells you the bust odds.', hint: 'Beat KETTLE. It will say it expected this.' },
  d_ace:    { name: 'Navy Issue',     rarity: 'rare',      faces: [3, 4, 4, 5, 5, 'S'], show: 4, desc: "The Captain's own. No low faces, no tricks, no excuses.", hint: 'Beat Captain Vane. She does not lose it lightly.' },
  d_fuse:   { name: 'Short Fuse',     rarity: 'rare',      faces: [5, 6, 7, 8, 9, 'SS'], show: 5, desc: 'Five magnificent faces. The sixth is two spikes at once.', hint: 'Rare drop from table winnings. Handle with tongs.' },
  d_lien:   { name: 'Lien Rod',       rarity: 'legendary', faces: [2, 3, 4, 5, 'L', 'S'], show: 4, desc: 'Combine issue. The § face starts your opponent\'s next turn at 1 heat. Per clause nine.', hint: 'Beat the Collections Kiosk. Keep the receipt.' },
};
export const DICE_IDS = Object.keys(DICE_DEFS);
export const OPPONENTS = {
  laz:    { name: 'Laz',     title: 'Quartermaster · ex-card-sharp', target: 150, sig: 'd_hot',    bag: ['d_hot', 'd_std', 'd_std', 'd_std', 'd_std'] },
  tam:    { name: 'Tam',     title: 'Engineer · counts everything',  target: 150, sig: 'd_twin',   bag: ['d_twin', 'd_heavy', 'd_std', 'd_std', 'd_std'] },
  kettle: { name: 'KETTLE',  title: "Ship's AI · currently a kettle", target: 180, sig: 'd_kettle', bag: ['d_cool', 'd_cool', 'd_kettle', 'd_ace', 'd_std'] },
  oda:    { name: 'Capt. Vane', title: 'Captain · reads the table',  target: 180, sig: 'd_ace',    bag: ['d_ace', 'd_echo', 'd_lucky', 'd_cool', 'd_ace'] },
  voss:   { name: 'Collections Kiosk', title: 'Meridian Combine · automated · "Adj. K. Voss"', target: 220, sig: 'd_lien', bag: ['d_lien', 'd_lien', 'd_ace', 'd_fuse', 'd_cool'] },
};
export const LADDER = Object.keys(OPPONENTS);

/** Pure: what a set of rolled faces does at a given heat. */
export function resolveRoll(ids, faces, heat) {
  const n = ids.length, vals = new Array(n).fill(0), locks = new Array(n).fill(false);
  let spikes = 0, cool = 0, safe = 0, lien = 0, dbl = false, best = 0;
  for (let i = 0; i < n; i++) {
    const f = faces[i];
    if (typeof f === 'number') { vals[i] = f * (DICE_DEFS[ids[i]].mult || 1); if (vals[i] > best) best = vals[i]; }
    else if (f === 'S') { spikes++; locks[i] = true; }
    else if (f === 'SS') { spikes += 2; locks[i] = true; }
    else if (f === 'K') locks[i] = true;
    else if (f === 'C') cool++;
    else if (f === 'B') safe += BOX_VALUE;
    else if (f === 'L') lien++;
    else if (f === 'X') dbl = true;
  }
  for (let i = 0; i < n; i++) if (faces[i] === 'E') { if (best > 0) vals[i] = best; else { spikes++; locks[i] = true; } }
  let pips = 0; for (let i = 0; i < n; i++) pips += vals[i];
  if (dbl) pips *= 2;
  const h = Math.max(0, heat + spikes - cool);
  return { vals, locks, pips, spikes, cool, safe, lien, dbl, heat: Math.min(MAX_HEAT, h), bust: h >= MAX_HEAT, clean: n === 5 && !locks.includes(true) };
}

const statCache = new Map();
/** Exact odds for rolling the given live rods at this heat: {pBust, eGain (pips, 0 when bust), pClean, eSafe}. */
export function pushStats(ids, heat) {
  const key = [...ids].sort().join(',') + '|' + heat;
  let r = statCache.get(key); if (r) return r;
  const n = ids.length, total = 6 ** n, faces = new Array(n);
  let bust = 0, gain = 0, clean = 0, safe = 0;
  for (let c = 0; c < total; c++) {
    let x = c; for (let i = 0; i < n; i++) { faces[i] = DICE_DEFS[ids[i]].faces[x % 6]; x = (x / 6) | 0; }
    const o = resolveRoll(ids, faces, heat);
    safe += o.safe;
    if (o.bust) bust++; else { gain += o.pips; if (o.clean) clean++; }
  }
  r = { pBust: n ? bust / total : 0, eGain: gain / total, pClean: clean / total, eSafe: safe / total };
  statCache.set(key, r); return r;
}

export function newTurn(bag, startHeat = 0) {
  return { dice: bag.map((id) => ({ id, locked: false, face: null, val: 0 })), heat: Math.min(MAX_HEAT - 1, startHeat), pot: 0, rolls: 0, chain: 0, bust: false };
}
export const liveIds = (t) => t.dice.filter((d) => !d.locked).map((d) => d.id);
/** Roll every live rod, mutate the turn, return the event for display. */
export function rollTurn(t, rng = Math.random) {
  const idx = []; t.dice.forEach((d, i) => { if (!d.locked) idx.push(i); });
  const ids = idx.map((i) => t.dice[i].id);
  const faces = ids.map((id) => DICE_DEFS[id].faces[(rng() * 6) | 0]);
  const r = resolveRoll(ids, faces, t.heat);
  idx.forEach((di, k) => { const d = t.dice[di]; d.face = faces[k]; d.val = r.vals[k]; d.locked = r.locks[k]; });
  const heatBefore = t.heat; t.heat = r.heat; t.rolls++;
  let bonus = 0, lost = 0;
  if (r.bust) { t.bust = true; lost = t.pot; t.pot = 0; }
  else { if (r.clean) { t.chain++; bonus = CLEAN_BONUS * t.chain; } t.pot += r.pips + bonus; }
  return { ...r, idx, faces, heatBefore, bonus, lost };
}

/** AI: ctx = {my, opp, target, final (this is my answering/last turn: beat opp or lose)}. Returns {act:'push'|'bank', pBust, why}. */
export function aiDecide(who, t, ctx, rng = Math.random) {
  const ids = liveIds(t);
  if (!ids.length) return { act: 'bank', pBust: 0, why: 'spent' };
  const st = pushStats(ids, t.heat), total = ctx.my + t.pot, pB = st.pBust;
  if (ctx.final) return total > ctx.opp ? { act: 'bank', pBust: pB, why: 'closing' } : { act: 'push', pBust: pB, why: 'must' };
  const gain = st.eGain + st.pClean * CLEAN_BONUS * (t.chain + 1) + st.eSafe;
  const lead = ctx.my - ctx.opp;
  let k = 1;
  if (who === 'laz') { k = 0.32; if (t.pot < 20 && pB < 0.72) return { act: 'push', pBust: pB, why: 'greed' }; if (pB < 0.6 && rng() < 0.25) return { act: 'push', pBust: pB, why: 'greed' }; }
  else if (who === 'tam') { k = 1.2; if (t.pot >= 22 && pB > 0.16) return { act: 'bank', pBust: pB, why: 'thrift' }; }
  else if (who === 'kettle') k = 0.92;
  else if (who === 'oda') k = lead > 14 ? 1.45 : lead < -14 ? 0.55 : 0.95;
  else if (who === 'voss') k = lead > 25 ? 1.15 : lead < -25 ? 0.7 : 0.9;
  else if (typeof who === 'number') k = who;
  return gain - k * pB * t.pot > 0 ? { act: 'push', pBust: pB, why: 'ev' } : { act: 'bank', pBust: pB, why: 'ev' };
}

/** Headless match. Policies: fn(turn, ctx) -> 'push'|'bank'. A goes first; whoever banks the target first, the other gets one answering turn. */
export function simMatch(polA, bagA, polB, bagB, target, rng = Math.random) {
  const sc = [0, 0], pol = [polA, polB], bags = [bagA, bagB], startHeat = [0, 0];
  let round = 1, turns = 0, closer = -1, done = false;
  for (; round <= 40; round++) {
    for (let p = 0; p < 2; p++) {
      const t = newTurn(bags[p], startHeat[p]); startHeat[p] = 0; turns++;
      for (let guard = 0; guard < 200; guard++) {
        const ev = rollTurn(t, rng);
        sc[p] += ev.safe; if (ev.lien) startHeat[1 - p] = 1;
        if (t.bust) break;
        if (!liveIds(t).length) break;
        if (pol[p](t, { my: sc[p], opp: sc[1 - p], target, final: (closer >= 0 && closer !== p) || (p === 1 && round >= ROUND_CAP) }) === 'bank') break;
      }
      sc[p] += t.pot;
      if (closer >= 0 && closer !== p) { if (sc[0] !== sc[1]) { done = true; break; } closer = -1; }
      else if (closer < 0 && sc[p] >= target) closer = p;
      if (p === 1 && closer < 0 && round >= ROUND_CAP && sc[0] !== sc[1]) { done = true; break; }
    }
    if (done) break;
  }
  return { a: sc[0], b: sc[1], winner: sc[0] > sc[1] ? 0 : 1, rounds: round, turns };
}
export const aiPolicy = (who, rng) => (t, ctx) => aiDecide(who, t, ctx, rng).act;

/** Payout multiplier for a win streak (streak = wins already in a row before this one). */
export const streakMult = (n) => 1 + Math.min(5, Math.max(0, n | 0)) * 0.1;
// ══ END LOGIC ═══════════════════════════════════════════════════════════════

// ── persistent state helpers ────────────────────────────────────────────────
function D() {
  if (!S.dice || typeof S.dice !== 'object') S.dice = {};
  const d = S.dice;
  d.wins ||= {}; d.losses ||= {}; d.streak = d.streak | 0;
  if (!Array.isArray(d.owned)) d.owned = [];
  if (!Array.isArray(d.bag)) d.bag = [];
  if (!S.flags) S.flags = {};
  // sanitise the bag: five rods, one of each special, only ones we own
  const seen = new Set(), bag = [];
  for (const id of d.bag) { if (bag.length >= 5) break; if (id !== 'd_std' && DICE_DEFS[id] && d.owned.includes(id) && !seen.has(id)) { seen.add(id); bag.push(id); } else bag.push('d_std'); }
  while (bag.length < 5) bag.push('d_std');
  d.bag = bag;
  return d;
}
const ownsDie = (id) => id === 'd_std' || D().owned.includes(id);
export function diceStatus() {
  const d = D();
  return { owned: DICE_IDS.filter((id) => id === 'd_std' || d.owned.includes(id)).length, total: DICE_IDS.length, beaten: LADDER.filter((id) => S.flags['dice_beat_' + id]) };
}

// ── text ────────────────────────────────────────────────────────────────────
const FALLBACK = {
  laz:    { intro: ["Sit. Roll. Try not to melt my table."], win: ["The house thanks you. The house is me."], lose: ["Beginner's luck. I'd know, I sell it."], playerBust: ["Oh, that's the sound of my rent."], selfBust: ["…That was a practice turn."], bigRoll: ["Now that's a roll worth lying about."], taunt: ["Go on. One more. What's the worst that could happen?"] },
  tam:    { intro: ["Fine. But if you scratch the rods you're buying them."], win: ["Tolerances, pilot. Learn them."], lose: ["Huh. Didn't hate that."], playerBust: ["That's what greedy sounds like."], selfBust: ["Bollocking thing was within spec!"], bigRoll: ["That's a clean burn. Lovely."], taunt: ["You going to bank that or frame it?"] },
  kettle: { intro: ["I have modelled this match. You may still play it."], win: ["As projected. I took no pleasure in it. (I took some.)"], lose: ["Recalibrating. This is not a boil. It is a simmer."], playerBust: ["I did calculate that. I chose not to say."], selfBust: ["A statistically blameless outcome."], bigRoll: ["Above the mean. Noted."], taunt: ["Your odds are available. To me."] },
  oda:    { intro: ["Deal me in. Captain's privilege: I go second."], win: ["Don't take it hard. I've been losing at this longer than you've been flying."], lose: ["Well flown. Drinks are on the chart drawer."], playerBust: ["Seen braver. Seen smarter, too."], selfBust: ["And that's why they took my commission."], bigRoll: ["Now we're burning."], taunt: ["Your call, pilot. It's always your call."] },
  voss:   { intro: ["WELCOME, VALUED DEBTOR. Per policy, the kiosk always collects."], win: ["Your loss has been logged. Thank you for choosing Meridian."], lose: ["This outcome will be escalated. Have a compliant day."], playerBust: ["Reactor trip noted. A fee applies."], selfBust: ["The kiosk is experiencing a scheduled irregularity."], bigRoll: ["Output exceeds forecast. Adjusting your terms."], taunt: ["Per my last roll."] },
};
function line(id, key) {
  let arr = null;
  try { arr = SCRIPT.DICE_BANTER && SCRIPT.DICE_BANTER[id] && SCRIPT.DICE_BANTER[id][key]; } catch { arr = null; }
  if (!Array.isArray(arr) || !arr.length) arr = (FALLBACK[id] || FALLBACK.laz)[key] || [''];
  const v = arr[(Math.random() * arr.length) | 0];
  return (v && typeof v === 'object' ? v.text : v) || '';
}
function portraitSVG(id, mood) {
  try { if (typeof PORT.portrait === 'function') { const s = PORT.portrait(id, mood); if (s) return s; } } catch { /* fall through */ }
  return `<svg viewBox="0 0 200 240"><rect width="200" height="240" fill="#141a24"/><circle cx="100" cy="95" r="46" fill="#2b3442"/><path d="M30 240c0-60 30-90 70-90s70 30 70 90z" fill="#2b3442"/><text x="100" y="112" text-anchor="middle" font-size="48" font-weight="700" fill="#e8b04a" font-family="sans-serif">${(OPPONENTS[id]?.name || '?')[0]}</text></svg>`;
}
const sfx = (n, o) => { try { audio.sfx(n, o); } catch { /* silent */ } };
const ri = (n) => (Math.random() * n) | 0;

// ── dice drawing ────────────────────────────────────────────────────────────
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8], 7: [0, 2, 3, 4, 5, 6, 8], 8: [0, 1, 2, 3, 5, 6, 7, 8], 9: [0, 1, 2, 3, 4, 5, 6, 7, 8] };
const BOLT = '<path d="M13.5 1.5 4.5 13.5h5.2L8.2 22.5l10.3-12.6h-5.6z"/>';
const ICON = {
  S: `<svg viewBox="0 0 24 24" class="ic bolt">${BOLT}</svg>`,
  SS: `<svg viewBox="0 0 34 24" class="ic bolt"><g transform="translate(-2 0)">${BOLT}</g><g transform="translate(12 0)">${BOLT}</g></svg>`,
  K: '<svg viewBox="0 0 24 24" class="ic line"><circle cx="12" cy="12" r="7.5"/><path d="M6.5 17.5 17.5 6.5"/></svg>',
  C: '<svg viewBox="0 0 24 24" class="ic line"><path d="M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8 20.2 7.2M9.5 3.6 12 6l2.5-2.4M9.5 20.4 12 18l2.5 2.4M3.2 10.6l3.3-.9-.9-3.3M20.8 13.4l-3.3.9.9 3.3M3.2 13.4l3.3.9-.9 3.3M20.8 10.6l-3.3-.9.9-3.3"/></svg>',
  X: '<svg viewBox="0 0 24 24" class="ic fill"><ellipse cx="12" cy="15.6" rx="4.6" ry="3.8"/><circle cx="5.6" cy="10.6" r="2.1"/><circle cx="9.6" cy="6.4" r="2.2"/><circle cx="14.4" cy="6.4" r="2.2"/><circle cx="18.4" cy="10.6" r="2.1"/></svg><b class="fx2" data-t="×2"></b>',
  E: '<svg viewBox="0 0 24 24" class="ic line"><circle cx="12" cy="12" r="2.2"/><circle cx="12" cy="12" r="5.8" opacity=".75"/><circle cx="12" cy="12" r="9.4" opacity=".45"/></svg>',
  B: '<svg viewBox="0 0 24 24" class="ic fill"><path d="M5 10.5h14v10H5z"/><path d="M8 10.5V7.6a4 4 0 0 1 8 0v2.9" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="15.4" r="1.7" class="hole"/></svg>',
  L: '<svg viewBox="0 0 24 24" class="ic fill"><text x="12" y="19.5" text-anchor="middle" font-size="22" font-weight="700" font-family="Georgia,\'Times New Roman\',serif">§</text></svg>',
};
function faceHTML(id, f, val) {
  if (f == null) return '<span class="q" data-t="?"></span>'; // glyph text comes from CSS (data-t) so a rod's innerText stays empty and its aria-label speaks
  if (typeof f === 'number') {
    const on = PIPS[Math.min(9, f)] || [];
    let h = '<span class="pips">'; for (let i = 0; i < 9; i++) h += on.includes(i) ? '<i></i>' : '<u></u>'; h += '</span>';
    return h + ((DICE_DEFS[id].mult || 1) > 1 ? '<b class="fx2" data-t="×2"></b>' : '');
  }
  if (f === 'E' && val) return `${ICON.E}<b class="num" data-t="${val}"></b>`;
  return ICON[f] || '';
}
const faceKind = (f) => (typeof f === 'number' ? 'p' : f);
function setFace(e, id, f, val) { e.dataset.k = faceKind(f); e.firstChild.innerHTML = faceHTML(id, f, val); }
function dieEl(id, f, cls = '') {
  const e = el('div.die' + cls, { dataset: { die: id } }, el('span.face'));
  setFace(e, id, f === undefined ? DICE_DEFS[id].faces[DICE_DEFS[id].show] : f);
  return e;
}
const RARITY_TAG = { common: 't0', uncommon: 't1', rare: 't2', legendary: 't3' };
const FACE_NOTE = { S: 'spike: +1 heat, rod locks', SS: 'double spike: +2 heat', K: 'spent: locks, no heat', C: 'coolant: −1 heat', X: 'doubles the roll', E: 'copies best other rod', B: `+${BOX_VALUE} safe to score`, L: 'foe starts at 1 heat' };

// In-match rod labels. NOTE: the agent API matches buttons by words, so these avoid "roll", "push", "bank", "table".
const ROD_TAG = { d_heavy: 'LEAD', d_cool: 'COOLANT', d_bank: 'STRONGBOX', d_twin: 'TWIN ×2', d_hot: 'HOT', d_lucky: 'BISCUIT’S', d_echo: 'ECHO', d_kettle: 'KETTLE’S', d_ace: 'NAVY', d_fuse: 'SHORT FUSE', d_lien: 'LIEN' };
const ROD_NOTE = {
  d_std: 'Faces 1–5 and one ⚡ spike.',
  d_heavy: 'Never spikes. Low pips; two faces just go inert and lock.',
  d_cool: 'The ❄ face takes 1 heat off the core.',
  d_bank: `The lock face pays +${BOX_VALUE} straight to your score, safe even if the reactor trips.`,
  d_twin: 'Its pips count double. Two ⚡ faces.',
  d_hot: 'Four faces of 8s and 9s. ⚡ on the other two.',
  d_lucky: 'The paw face doubles every pip of this throw.',
  d_echo: 'Copies the best other rod. With nothing to copy, it spikes.',
  d_kettle: 'While it is in your bag, Kettle shows the bust odds.',
  d_ace: 'No low faces: 3–5 and one ⚡.',
  d_fuse: 'Five faces of 5–9. The sixth is a double ⚡⚡.',
  d_lien: 'The § face starts your opponent’s next turn at 1 heat.',
};
const FACE_SAY = { S: '⚡ spike, locked', SS: '⚡⚡ double spike, locked', K: 'spent, locked', C: '❄ coolant', X: 'paw ×2', E: 'echo', B: `strongbox +${BOX_VALUE}`, L: '§ lien' };
const RULES_LINE = `Pips go in the pot · <b class="sc-or">⚡</b> = +1 heat and locks that rod · <b class="sc-or">3 heat = SCRAM</b>, pot lost · all five clean = <b>+${CLEAN_BONUS}</b> bonus (+${CLEAN_BONUS * 2}, +${CLEAN_BONUS * 3}… while it stays clean)`;

// ══ UI ══════════════════════════════════════════════════════════════════════
const ANTES = [0, 20, 60, 150];

export function openDice(container, { opponent = 'laz', onClose } = {}) {
  const oid = OPPONENTS[opponent] ? opponent : 'laz';
  const O = OPPONENTS[oid];
  const d = D();
  const root = el('div.scram', { dataset: { opp: oid } });
  container.append(root);
  let closed = false, gen = 0, screen = 'pre', m = null, pending = null, lastAnte = -1, confirming = false, skipRoll = false;
  const waits = new Set();

  // waits that OK / tap can hurry along, and that die with the screen
  const wait = (ms, hurry = true) => new Promise((res) => {
    const w = { res, hurry, t: setTimeout(() => { waits.delete(w); res(); }, ms) };
    waits.add(w);
  });
  const hurryUp = () => { skipRoll = true; for (const w of [...waits]) if (w.hurry) { clearTimeout(w.t); waits.delete(w); w.res(); } };
  const flush = () => { for (const w of [...waits]) { clearTimeout(w.t); w.res(); } waits.clear(); if (pending) { const p = pending; pending = null; p(null); } };

  const pop = ui.pushScope(root, {
    onBack: () => back(),
    onEvent: (ev) => {
      if (ev !== 'ok' || screen !== 'match' || !m || m.phase === 'over') return false;
      if (m.phase !== 'you') { hurryUp(); return true; } // OK skips the tumble / hurries the other reactor along
      const a = document.activeElement; // OK on an inspected rod hands focus back to the big buttons
      if (a && a.classList && a.classList.contains('sc-rod')) { ui.refocus('.sc-push'); return true; }
      return false;
    },
  });
  function close() {
    if (closed) return; closed = true; gen++; flush(); pop(); root.remove();
  }
  function leave() { close(); if (onClose) onClose(); }
  async function back() {
    if (closed || confirming) return;
    if (screen === 'bag') return showPre();
    if (screen === 'match' && m && m.phase !== 'over') {
      confirming = true;
      const txt = m.ante ? `Walk away from the table? Your <b class="amber">${m.ante} scrap</b> ante stays with ${O.name}.` : 'Walk away from the table? It goes down as a loss.';
      const yes = await ui.confirm(txt, 'Forfeit', 'Keep playing');
      confirming = false;
      if (closed) return;
      if (yes && screen === 'match' && m && m.phase !== 'over') { d.losses[oid] = (d.losses[oid] || 0) + 1; if (m.ante) d.streak = 0; save(); showPre(); }
      else if (m && m.phase === 'you') ui.refocus('.sc-push');
      return;
    }
    if (screen === 'match') return showPre();
    leave();
  }
  function swap(node, focusSel) {
    gen++; flush();
    root.dataset.heat = 0;
    root.replaceChildren(node);
    requestAnimationFrame(() => { if (!closed) ui.refocus(focusSel); });
  }
  const miniBag = (bag) => el('div.sc-minibag', bag.map((id) => dieEl(id, undefined, '.mini')));

  // ── pre-match ──────────────────────────────────────────────────────────────
  function showPre(sayKey = 'intro') {
    screen = 'pre'; m = null;
    const w = d.wins[oid] || 0, l = d.losses[oid] || 0, beaten = !!S.flags['dice_beat_' + oid];
    let ante = lastAnte >= 0 && lastAnte <= S.scrap ? lastAnte : (S.scrap >= 20 ? 20 : 0);
    const anteBtns = ANTES.map((a) => el('button.btn.sc-ante', { disabled: a > S.scrap, dataset: { a }, onclick: () => { ante = a; lastAnte = a; paint(); } },
      el('b', { text: a ? String(a) : 'FRIENDLY' }), el('small', { text: a ? `win ${Math.round(a * 2 * streakMult(d.streak))}` : 'no stake' })));
    const paint = () => anteBtns.forEach((b) => b.classList.toggle('on', +b.dataset.a === ante));
    paint();
    const st = diceStatus();
    const node = el('div.sc-pre',
      el('div.sc-head',
        el('div', el('h1', { text: 'SCRAM' }), el('span.sc-sub', { text: 'reactor dice · house rules' })),
        el('div.sc-scrap.mono', { html: `<small>SCRAP</small> ${S.scrap}` })),
      el('div.sc-pregrid',
        el('div.panel.sc-oppcard',
          el('div.portrait.sc-port', { html: portraitSVG(oid, 'neutral') }),
          el('div.sc-oppinfo',
            el('h2', { text: O.name }), el('div.dim.sc-title', { text: O.title }),
            el('div.sc-bubble', { text: line(oid, sayKey) }),
            el('div.sc-rec.mono', { html: `<span>RECORD <b>${w}</b>–<b>${l}</b></span><span>FIRST TO <b class="amber">${O.target}</b></span>` }),
            el('div.sc-lbl', { text: beaten ? 'Their rods' : `Their rods · beat them to win the ${DICE_DEFS[O.sig].name}` }),
            miniBag(O.bag))),
        el('div.panel.sc-setup',
          el('ol.sc-how',
            el('li', { html: 'Roll your five rods. <b>Pips</b> go in the pot.' }),
            el('li', { html: `Every <b class="sc-or">⚡ spike</b> is +1 heat and locks that rod. <b class="sc-or">3 heat = SCRAM</b>: the pot is gone.` }),
            el('li', { html: '<b>PUSH</b> to re-roll the rods still live, or <b>BANK</b> the pot and end your turn.' }),
            el('li', { html: `First to bank <b class="amber">${O.target}</b> calls it; the other gets one turn to answer. Five clean rods = bonus.` })),
          el('div.sc-lbl', { html: `Ante${d.streak > 0 ? ` · <span class="sc-or">hot streak ×${streakMult(d.streak).toFixed(1)}</span>` : ''}${S.scrap < 20 ? ' · <span class="dim">you\'re broke: friendly games only</span>' : ''}` }),
          el('div.sc-antes', anteBtns),
          el('div.sc-lbl', { text: `Your rods · locker ${st.owned}/${st.total}` }),
          el('div.sc-bagline', miniBag(d.bag), el('button.btn.sc-edit', { text: 'Rod locker', onclick: showBag })),
          el('div.sc-prebtns',
            el('button.btn.primary.sc-start', { text: 'Start', onclick: () => { lastAnte = ante; startMatch(ante); } }),
            el('button.btn.back', { text: 'Leave', onclick: leave })))));
    swap(node, '.sc-start');
  }

  // ── rod locker (collection + bag editor) ───────────────────────────────────
  function showBag() {
    screen = 'bag';
    const node = el('div.sc-bag');
    const draw = (focusId) => {
      const st = diceStatus();
      const specials = d.bag.filter((id) => id !== 'd_std');
      const cards = DICE_IDS.map((id) => {
        const def = DICE_DEFS[id], have = ownsDie(id), inBag = d.bag.includes(id), std = id === 'd_std';
        const strip = el('div.sc-strip', def.faces.map((f) => { const e = dieEl(id, have ? f : null, '.tiny'); if (have && FACE_NOTE[f]) e.title = FACE_NOTE[f]; return e; }));
        return el('button.sc-card' + (have ? '' : '.unknown') + (inBag ? '.in' : ''), { dataset: { id, silent: have && !std ? '1' : null }, onclick: () => toggle(id) },
          el('div.sc-cardin', el('div.sc-cardtop', dieEl(id, have ? undefined : null, '.mid'),
            el('div.sc-cardname', el('b', { text: have ? def.name : '— unknown rod —' }), el('span.tag.' + RARITY_TAG[def.rarity], { text: def.rarity }),
              std ? el('span.sc-in', { text: `×${d.bag.filter((x) => x === 'd_std').length} in bag` }) : inBag ? el('span.sc-in', { text: '✔ in bag' }) : null)),
          el('p.sc-desc', { text: have ? def.desc : def.hint }), strip));
      });
      node.replaceChildren(
        el('div.sc-head',
          el('div', el('h1', { text: 'Rod Locker' }), el('span.sc-sub', { text: `${st.owned}/${st.total} found · pick five · one of each special, Fuel Rods fill the gaps` })),
          el('button.btn.primary.sc-done', { text: 'Done', onclick: showPre })),
        el('div.sc-slots', d.bag.map((id, i) => el('div.sc-slot', dieEl(id, undefined, '.mid'), el('small', { text: DICE_DEFS[id].name }))),
          el('div.sc-slotnote.dim', { text: specials.length ? `${specials.length} special rod${specials.length > 1 ? 's' : ''} loaded` : 'All standard. Win specials off the crew.' })),
        el('div.sc-cards.scroll', cards));
      if (focusId) requestAnimationFrame(() => ui.refocus(`.sc-card[data-id="${focusId}"]`));
    };
    const toggle = (id) => {
      if (id === 'd_std') return;
      if (!ownsDie(id)) { sfx('ui_deny'); return; }
      const i = d.bag.indexOf(id);
      if (i >= 0) d.bag[i] = 'd_std';
      else { const j = d.bag.indexOf('d_std'); if (j < 0) { sfx('ui_deny'); ui.toast('Bag is full of specials. Pull one first.', 'bad'); return; } d.bag[j] = id; }
      d.bag.sort((a, b) => (a === 'd_std') - (b === 'd_std'));
      sfx(i >= 0 ? 'ui_back' : 'ui_ok'); save(); draw(id);
    };
    draw();
    swap(node, '.sc-card:not(.unknown):not([data-id="d_std"])');
  }

  // ── match table ────────────────────────────────────────────────────────────
  function startMatch(ante) {
    screen = 'match';
    if (ante > S.scrap) ante = 0;
    if (ante) addScrap(-ante);
    const hasOdds = d.bag.includes('d_kettle');
    m = { ante, you: 0, opp: 0, round: 1, target: O.target, phase: 'intro', t: null, turn: 'you', startHeat: { you: 0, opp: 0 }, bags: { you: d.bag.slice(), opp: O.bag.slice() }, shown: { you: 0, opp: 0 } };
    const $ = {};
    const gauge = (who, label) => {
      const g = el('div.sc-gauge.' + who, el('span.sc-glabel', { text: label }),
        el('div.sc-track', $[who + 'Fill'] = el('i.fill'), $[who + 'Ghost'] = el('i.ghost'), el('i.tick')),
        $[who + 'Num'] = el('b.sc-gnum.mono', { text: '0' }));
      $[who + 'Gauge'] = g; return g;
    };
    const node = el('div.sc-match', { dataset: { heat: 0, turn: 'you' }, onclick: (e) => { if (!e.target.closest('button')) hurryUp(); } },
      el('div.sc-side',
        $.port = el('div.portrait.sc-port', { html: portraitSVG(oid, 'neutral') }),
        el('div.sc-name', el('b', { text: O.name }), $.round = el('span.mono.dim', { text: '' })),
        $.bubble = el('div.sc-bubble', { text: '' })),
      el('div.sc-main',
        el('div.sc-gauges', gauge('opp', O.name), gauge('you', 'You'), el('div.sc-target.mono', { html: `<small>TARGET</small>${O.target}` })),
        $.table = el('div.sc-table.panel',
          $.turnlbl = el('div.sc-turnlbl', { text: '' }),
          $.tray = el('div.sc-tray'),
          $.rodinfo = el('div.sc-rodinfo', { text: '' }),
          el('div.sc-status',
            el('div.sc-heat', el('small', { text: 'HEAT' }), $.lamps = el('div.sc-lamps', el('i'), el('i'), el('i'))),
            el('div.sc-pot', el('small', { text: 'POT' }), $.pot = el('b.mono', { text: '0' })),
            el('div.sc-tally', $.call = el('div.sc-call', { text: '' }), $.math = el('div.sc-math.mono', { text: '' }))),
          el('div.sc-rules', { html: RULES_LINE }),
          $.stamp = el('div.sc-stamp', { text: 'SCRAM' })),
        el('div.sc-actions',
          $.push = el('button.btn.sc-big.sc-push', { dataset: { silent: 1 }, onclick: () => act('push') }, el('b', { text: 'ROLL' }), el('small', { text: '' })),
          $.bank = el('button.btn.sc-big.sc-bank', { dataset: { silent: 1 }, onclick: () => act('bank') }, el('b', { text: 'BANK' }), el('small', { text: '' })),
          $.odds = el('div.sc-odds.mono', { text: '' }))));
    swap(node, '.sc-push');
    const g = gen, alive = () => g === gen && !closed;
    const act = (a) => { if (pending && m.phase === 'you') { const p = pending; pending = null; p(a); } else if (m.phase === 'busy' || m.phase === 'opp') hurryUp(); };
    const nextAction = () => new Promise((res) => { pending = res; });

    let moodT = 0;
    const mood = (mo, hold = 2600) => { $.port.innerHTML = portraitSVG(oid, mo); clearTimeout(moodT); if (mo !== 'neutral' && hold) moodT = setTimeout(() => { if (alive()) $.port.innerHTML = portraitSVG(oid, 'neutral'); }, hold); };
    const say = (text, mo) => { if (!text) return; $.bubble.textContent = text; $.bubble.classList.remove('pop'); void $.bubble.offsetWidth; $.bubble.classList.add('pop'); if (mo) mood(mo); };
    const callout = (text, kind = '') => { $.call.textContent = text; $.call.className = 'sc-call ' + kind; void $.call.offsetWidth; $.call.classList.add('show'); };
    const countTo = (e, from, to, ms = 260) => {
      const t0 = performance.now(), tok = (e._ct = (e._ct | 0) + 1);
      const step = (now) => { if (!alive() || e._ct !== tok) return; const k = Math.min(1, (now - t0) / ms); e.textContent = Math.round(from + (to - from) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
      setTimeout(() => { if (alive() && e._ct === tok) { e._ct++; e.textContent = to; } }, ms + 60); // never leave a readout mid-count (throttled frames)
    };
    const pct = (v) => Math.min(100, (v / m.target) * 100) + '%';
    const paintGauges = () => {
      for (const who of ['you', 'opp']) {
        const sc = m[who], pot = m.turn === who && m.t ? m.t.pot : 0;
        $[who + 'Fill'].style.width = pct(sc); $[who + 'Ghost'].style.width = pct(sc + pot);
        if (m.shown[who] !== sc) { countTo($[who + 'Num'], m.shown[who], sc); m.shown[who] = sc; }
        $[who + 'Gauge'].classList.toggle('active', m.turn === who);
        $[who + 'Gauge'].classList.toggle('lead', sc > m[who === 'you' ? 'opp' : 'you']);
      }
      $.round.textContent = `ROUND ${Math.min(m.round, 99)}${m.round > ROUND_CAP ? ' · SUDDEN DEATH' : '/' + ROUND_CAP}`;
    };
    const paintHeat = () => {
      const h = m.t ? m.t.heat : 0;
      node.dataset.heat = h; root.dataset.heat = h;
      [...$.lamps.children].forEach((l, i) => l.classList.toggle('on', i < h));
    };
    const paintButtons = () => {
      const t = m.t, mine = m.phase === 'you', live = t ? liveIds(t) : [];
      const first = mine && t && t.rolls === 0;
      $.push.disabled = !mine || (!first && !live.length);
      $.bank.disabled = !mine || first;
      $.push.firstChild.textContent = first || !mine ? 'ROLL' : 'PUSH';
      $.push.lastChild.textContent = !mine ? `${O.name} is at the rods…` : first ? `${live.length} rods${t.heat ? ' · you start HOT' : ''}` : live.length ? `re-roll ${live.length} live rod${live.length > 1 ? 's' : ''}` : 'no live rods';
      const canBank = mine && !first;
      $.bank.firstChild.textContent = canBank ? `BANK +${t.pot}` : 'BANK';
      $.bank.lastChild.textContent = canBank ? (m.final && m.you + t.pot <= m.opp ? `score ${m.you} + ${t.pot} = ${m.you + t.pot} · need ${m.opp - m.you - t.pot + 1} more to win` : `score ${m.you} + ${t.pot} = ${m.you + t.pot}`) : mine ? 'nothing in the pot' : `${input.glyph('ok')} to hurry`;
      node.classList.toggle('waiting', !mine);
      let o = '';
      if (mine && !first && live.length) {
        if (hasOdds) { const p = Math.round(pushStats(live, t.heat).pBust * 100); o = `KETTLE · bust chance next push: <b class="${p >= 40 ? 'red' : p >= 20 ? 'amber' : 'green'}">${p}%</b>`; }
        else o = '<span class="mute">no odds · gut feel only</span>';
      }
      $.odds.innerHTML = o;
    };
    const buildTray = (who) => {
      m.turn = who; node.dataset.turn = who;
      $.turnlbl.textContent = who === 'you' ? 'YOUR REACTOR' : `${O.name.toUpperCase()}'S REACTOR`;
      $.dice = m.t.dice.map((x) => dieEl(x.id, null, '.big.idle'));
      $.rods = m.t.dice.map((x, i) => el('div.sc-rod', { tabindex: '0', role: 'img', dataset: { tag: ROD_TAG[x.id] || '', silent: 1 },
        onmouseenter: () => rodInfo(i), onfocus: () => rodInfo(i), onclick: () => rodInfo(i), onmouseleave: () => { rodInfo(-1); if (document.activeElement === $.rods[i] && m.phase === 'you' && !$.push.disabled) $.push.focus({ preventScroll: true }); }, onblur: () => rodInfo(-1) }, $.dice[i]));
      $.tray.replaceChildren(...$.rods);
      m.t.dice.forEach((x, i) => rodLabel(i));
      rodInfo(-1);
      $.pot._ct = ($.pot._ct | 0) + 1; $.pot.textContent = '0'; $.pot.parentNode.classList.remove('lost', 'banked', 'bump'); $.call.className = 'sc-call'; $.stamp.classList.remove('show');
      $.math.innerHTML = who === 'you' ? '<span class="mute">roll to light the rods</span>' : '';
      paintHeat(); paintGauges();
    };
    // what each rod is and does: shown on hover / focus / tap, and read out to assistive tech + the agent API
    const rodLabel = (i) => {
      const x = m.t.dice[i], def = DICE_DEFS[x.id], f = x.face;
      const shows = f == null ? 'not thrown yet' : typeof f === 'number' ? `shows ${f}${(def.mult || 1) > 1 ? ` ×${def.mult} = ${x.val}` : ''}` : f === 'E' && x.val ? `echo copies ${x.val}` : FACE_SAY[f] || '';
      $.rods[i].setAttribute('aria-label', `${def.name} (${shows}) — ${ROD_NOTE[x.id] || ''}`);
    };
    const rodInfo = (i) => {
      if (!m.t || !$.rods) return;
      $.rods.forEach((r, k) => r.classList.toggle('sel', k === i));
      const x = i >= 0 ? m.t.dice[i] : null;
      if (x) { $.rodinfo.innerHTML = `<b>${DICE_DEFS[x.id].name}</b> ${ROD_NOTE[x.id] || ''}`; $.rodinfo.classList.add('on'); return; }
      const sp = [...new Set(m.t.dice.map((y) => y.id).filter((id) => id !== 'd_std'))];
      $.rodinfo.classList.remove('on');
      $.rodinfo.innerHTML = sp.length ? `${m.turn === 'you' ? 'Your' : 'Their'} specials: ${sp.map((id) => `<b>${DICE_DEFS[id].name}</b>`).join(' · ')} <span class="mute">— ${document.documentElement.dataset.device === 'touch' ? 'tap' : 'point at'} a rod to see what it does</span>` : `<span class="mute">Five standard Fuel Rods${m.turn === 'you' ? ' · win special rods off the crew' : ''}</span>`;
    };
    const rodPop = (i, text, kind) => { const r = $.rods[i]; if (!text) { delete r.dataset.pop; r.classList.remove('pop', 'good', 'bad'); return; } r.dataset.pop = text; r.classList.remove('pop', 'good', 'bad'); void r.offsetWidth; r.classList.add('pop', kind || 'good'); };
    const steam = () => {
      for (let i = 0; i < 16; i++) {
        const p = el('i.sc-steam', { style: { left: 8 + Math.random() * 84 + '%', '--dx': (Math.random() * 6 - 3).toFixed(2) + 'rem', '--s': (0.8 + Math.random() * 1.6).toFixed(2), animationDelay: (Math.random() * 0.18).toFixed(2) + 's' } });
        p.style.setProperty('--dx', (Math.random() * 6 - 3).toFixed(2) + 'rem'); p.style.setProperty('--s', (0.8 + Math.random() * 1.6).toFixed(2));
        $.table.append(p); setTimeout(() => p.remove(), 1300);
      }
    };

    /** Tumble the rolled rods, settle them one by one, then apply heat/pot. OK / tap skips the tumble. */
    async function showRoll(ev, who) {
      const t = m.t, els = ev.idx.map((i) => $.dice[i]);
      const opp = who === 'opp', tense = ev.heatBefore >= MAX_HEAT - 1 && els.length > 1; // one spike from a SCRAM: the last rod hangs
      skipRoll = false;
      sfx('dice_roll');
      const potBefore = t.bust ? ev.lost : t.pot - ev.pips - ev.bonus;
      ev.idx.forEach((i) => rodPop(i, ''));
      const timers = els.map((e, k) => {
        const id = t.dice[ev.idx[k]].id, faces = DICE_DEFS[id].faces;
        e.classList.remove('idle', 'land', 'scored'); e.classList.add('rolling'); e.style.setProperty('--r', (ri(2) ? 1 : -1) * (160 + ri(140)) + 'deg');
        return setInterval(() => setFace(e, id, faces[ri(6)]), 60);
      });
      const coolWorks = ev.heatBefore + ev.spikes > 0;
      for (let k = 0; k < els.length; k++) {
        if (!skipRoll) await wait((k === 0 ? (opp ? (t.rolls > 1 ? 140 : 200) : 250) : (opp ? 45 : 60)) + (tense && k === els.length - 1 ? 100 : 0));
        if (!alive()) { timers.forEach(clearInterval); return; }
        clearInterval(timers[k]);
        const di = ev.idx[k], x = t.dice[di], e = els[k], f = x.face;
        setFace(e, x.id, f, x.val);
        e.classList.remove('rolling'); e.classList.add('land');
        if (x.locked) { e.classList.add('locked'); if (f !== 'K') { e.classList.add('spiked'); sfx('ui_deny', { vol: 0.5 }); } }
        else if (f === 'C') e.classList.add('cooled');
        // name the special doing its thing, right on the rod
        if (typeof f === 'number') { if ((DICE_DEFS[x.id].mult || 1) > 1) rodPop(di, `TWIN ×2 = ${x.val}`); }
        else if (f === 'C') rodPop(di, coolWorks ? 'COOLANT −1 HEAT' : 'COOLANT · NO HEAT');
        else if (f === 'X') rodPop(di, 'PAW ×2 ALL');
        else if (f === 'B') rodPop(di, `STRONGBOX +${BOX_VALUE}`);
        else if (f === 'L') rodPop(di, who === 'you' ? 'LIEN SERVED' : 'LIEN ON YOU', who === 'you' ? 'good' : 'bad');
        else if (f === 'E') rodPop(di, x.val ? `ECHO COPIES ${x.val}` : 'ECHO · ALARM', x.val ? 'good' : 'bad');
        else if (f === 'SS') rodPop(di, '⚡⚡ +2 HEAT', 'bad');
        else if (f === 'K') rodPop(di, 'SPENT', 'bad');
        rodLabel(di);
      }
      if (!skipRoll) await wait(60);
      if (!alive()) return;
      paintHeat();
      if (ev.safe) { m[who] += ev.safe; }
      if (ev.lien) m.startHeat[who === 'you' ? 'opp' : 'you'] = 1;
      // the sum, spelled out: rod values, bonus, and what the pot is now
      const terms = [];
      ev.idx.forEach((di, k) => { const x = t.dice[di], mult = DICE_DEFS[x.id].mult || 1; if (ev.vals[k]) terms.push(typeof x.face === 'number' && mult > 1 ? `${x.face}×${mult}` : String(ev.vals[k])); });
      let sum = terms.length ? terms.join(' + ') : '0';
      if (ev.dbl && terms.length) sum = `(${sum}) ×2`;
      sum = terms.length > 1 || ev.dbl || /×/.test(sum) ? `${sum} = <b>${ev.pips}</b> pips` : `<b>${ev.pips}</b> pips`;
      $.pot._ct = ($.pot._ct | 0) + 1; // cancel any running count: the pot readout is always the real pot
      if (t.bust) {
        sfx('dice_bust'); node.classList.remove('shake'); void node.offsetWidth; node.classList.add('shake');
        $.stamp.classList.add('show'); steam(); $.pot.textContent = '0'; $.pot.parentNode.classList.add('lost');
        callout(ev.lost ? `SCRAM · −${ev.lost} lost` : 'SCRAM · reactor tripped', 'bad');
        $.math.innerHTML = `<span class="sc-or">${MAX_HEAT} heat</span> · pot ${ev.lost} <span class="arr">→</span> <b>0</b>${ev.safe ? ` · strongbox +${ev.safe} kept` : ''}`;
      } else {
        els.forEach((e, k) => { if (!t.dice[ev.idx[k]].locked) e.classList.add('scored'); });
        $.pot.textContent = String(t.pot); $.pot.parentNode.classList.remove('lost'); $.pot.parentNode.classList.remove('bump'); void $.pot.offsetWidth; $.pot.parentNode.classList.add('bump');
        const gain = ev.pips + ev.bonus;
        $.math.innerHTML = `${sum}${ev.bonus ? ` <span class="green">+ ${ev.bonus} clean burn</span>` : ''} <span class="arr">→</span> pot ${potBefore} + ${gain} = <b class="amber">${t.pot}</b>${ev.safe ? ` <span class="green">· +${ev.safe} safe, straight to score</span>` : ''}`;
        const bits = [];
        if (ev.clean) bits.push(`CLEAN BURN${t.chain > 1 ? ' ×' + t.chain : ''} +${ev.bonus}`);
        if (ev.dbl) bits.push('PAW ×2');
        if (ev.idx.some((di) => typeof t.dice[di].face === 'number' && (DICE_DEFS[t.dice[di].id].mult || 1) > 1)) bits.push('TWIN ×2');
        if (ev.idx.some((di) => t.dice[di].face === 'E' && t.dice[di].val)) bits.push('ECHO');
        if (ev.cool && coolWorks) bits.push('COOLANT −' + Math.min(ev.cool, ev.heatBefore + ev.spikes) + ' HEAT');
        if (ev.safe) bits.push(`STRONGBOX +${ev.safe} SAFE`);
        if (ev.lien) bits.push(who === 'you' ? `LIEN · ${O.name} starts hot` : 'LIEN · you start next turn at 1 heat');
        const heatUp = t.heat - ev.heatBefore;
        if (bits.length) { callout(bits.join(' · '), ev.lien && who === 'opp' ? 'bad' : 'good'); if (ev.clean || ev.dbl) sfx('pickup_rare', { vol: 0.5 }); }
        else callout(`+${ev.pips} pips${heatUp > 0 ? ` · ⚡ +${heatUp} heat` : ''}`, heatUp > 0 ? 'bad' : '');
      }
      paintGauges();
    }
    async function doBank(who, forced) {
      const t = m.t, pot = t.pot;
      m[who] += pot; t.pot = 0;
      sfx('dice_bank');
      $.pot.parentNode.classList.add('banked'); callout(forced ? `RODS SPENT · banked +${pot}` : `BANKED +${pot}`, 'good');
      $[who + 'Gauge'].classList.remove('chunk'); void $[who + 'Gauge'].offsetWidth; $[who + 'Gauge'].classList.add('chunk');
      $.math.innerHTML = `score ${m[who] - pot} + ${pot} = <b class="amber">${m[who]}</b>`;
      countTo($.pot, pot, 0, 240); paintGauges();
      await wait(who === 'opp' ? 380 : 450); $.pot.parentNode.classList.remove('banked');
    }

    async function playerTurn() {
      m.t = newTurn(m.bags.you, m.startHeat.you); m.startHeat.you = 0;
      buildTray('you');
      if (m.final) callout(`LAST TURN · beat ${m.opp} or lose the table`, 'bad');
      else if (m.t.heat) callout('LIEN SERVED · you start at 1 heat', 'bad');
      m.phase = 'you'; paintButtons();
      if (!root.contains(document.activeElement) || document.activeElement.disabled) ui.refocus('.sc-push');
      const t = m.t;
      for (;;) {
        const a = await nextAction(); if (!alive() || !a) return;
        if (a === 'bank') { if (t.rolls === 0) { m.phase = 'you'; continue; } m.phase = 'busy'; paintButtons(); await doBank('you'); return; }
        m.phase = 'busy'; node.classList.add('rollingnow');
        const ev = rollTurn(t); await showRoll(ev, 'you'); if (!alive()) return;
        node.classList.remove('rollingnow');
        if (t.bust) { say(line(oid, 'playerBust'), 'happy'); paintButtons(); await wait(1250); return; }
        if (ev.pips >= 20) say(line(oid, 'bigRoll'), 'worried');
        else if (t.heat === 2 && Math.random() < 0.4) say(line(oid, 'taunt'), 'neutral');
        if (!liveIds(t).length) { paintButtons(); await wait(380); await doBank('you', true); return; }
        m.phase = 'you'; paintButtons();
        if (document.activeElement === document.body || !root.contains(document.activeElement)) ui.refocus('.sc-push');
      }
    }
    async function oppTurn() {
      m.t = newTurn(m.bags.opp, m.startHeat.opp); m.startHeat.opp = 0;
      m.phase = 'opp'; buildTray('opp'); paintButtons();
      if (m.final && m.you >= m.target) callout(`${O.name} gets one turn to beat ${m.you}`, '');
      const t = m.t;
      const lbl = `${O.name.toUpperCase()}'S REACTOR`;
      await wait(180); if (!alive()) return;
      for (;;) {
        $.turnlbl.textContent = lbl;
        const ev = rollTurn(t); await showRoll(ev, 'opp'); if (!alive()) return;
        if (t.bust) { say(line(oid, 'selfBust'), 'angry'); await wait(950); return; } // banter never holds the game up, the SCRAM stamp does
        if (ev.pips >= 20 && Math.random() < 0.7) say(line(oid, 'bigRoll'), 'happy');
        if (!liveIds(t).length) { await wait(350); await doBank('opp', true); return; }
        const dec = aiDecide(oid, t, { my: m.opp, opp: m.you, target: m.target, final: m.final });
        const p = Math.round(dec.pBust * 100);
        if (oid === 'kettle' && Math.random() < 0.75) say(dec.act === 'push' ? [`Bust probability ${p}%. Acceptable. Pushing.`, `${p}% chance of failure. I like those odds. I computed them.`, `Pushing at ${p}%. You would have guessed. I did not.`][ri(3)] : [`Bust probability ${p}%. Banking. Obviously.`, `${p}%. No. Banking, like an adult appliance.`, `At ${p}% I bank. Some of us read the manual.`][ri(3)], p >= 35 && dec.act === 'push' ? 'worried' : 'neutral');
        else if (dec.why === 'must' && Math.random() < 0.5) mood('worried');
        else if (dec.why === 'greed' && p >= 35 && Math.random() < 0.6) say(line(oid, 'taunt'), 'happy');
        $.turnlbl.textContent = `${lbl} · ${dec.act === 'push' ? 'PUSHES ON…' : 'BANKS'}`; // the roll's own callout + sum stay readable
        await wait(dec.act === 'push' ? Math.max(230, 380 - 45 * (t.rolls - 1)) : 300); if (!alive()) return; // one readable beat per decision, quicker deep into a long turn
        if (dec.act === 'bank') { await doBank('opp'); return; }
      }
    }
    (async () => {
      paintGauges(); paintButtons();
      say(line(oid, 'intro'));
      let closer = null;
      for (;;) {
        m.final = closer === 'opp';
        await playerTurn(); if (!alive()) return;
        if (closer === 'opp') { if (m.you !== m.opp) break; closer = null; } else if (!closer && m.you >= m.target) closer = 'you';
        await wait(220); if (!alive()) return;
        m.final = closer === 'you' || (!closer && m.round >= ROUND_CAP);
        await oppTurn(); if (!alive()) return;
        if (closer === 'you') { if (m.you !== m.opp) break; closer = null; } else if (!closer && m.opp >= m.target) closer = 'opp';
        if (!closer && m.round >= ROUND_CAP && m.you !== m.opp) break;
        m.round++;
        await wait(150); if (!alive()) return;
      }
      finish();
    })();

    function finish() {
      m.phase = 'over'; paintButtons();
      const won = m.you > m.opp, lines = [];
      let drop = null, first = false;
      if (won) {
        d.wins[oid] = (d.wins[oid] || 0) + 1;
        if (m.ante) {
          const mult = streakMult(d.streak), pay = Math.round(m.ante * 2 * mult);
          addScrap(pay); d.streak++;
          lines.push(`<span>Payout</span><b class="amber">+${pay} scrap</b>`);
          if (mult > 1) lines.push(`<span>Hot streak</span><b class="sc-or">×${mult.toFixed(1)}</b>`);
        } else lines.push('<span>Friendly game</span><b class="dim">no stake</b>');
        if (!S.flags['dice_beat_' + oid]) {
          S.flags['dice_beat_' + oid] = true; first = true;
          if (!d.owned.includes(O.sig)) { d.owned.push(O.sig); drop = O.sig; }
        } else if (m.ante && Math.random() < 0.35) {
          const sigs = LADDER.map((k) => OPPONENTS[k].sig);
          const poolA = DICE_IDS.filter((id) => id !== 'd_std' && !d.owned.includes(id) && !sigs.includes(id));
          if (poolA.length) { drop = poolA[ri(poolA.length)]; d.owned.push(drop); }
        }
      } else {
        d.losses[oid] = (d.losses[oid] || 0) + 1;
        if (m.ante) { d.streak = 0; lines.push(`<span>Ante lost</span><b class="red">−${m.ante} scrap</b>`); } else lines.push('<span>Friendly game</span><b class="dim">nothing lost</b>');
      }
      save();
      say(line(oid, won ? 'lose' : 'win'), won ? 'angry' : 'happy'); mood(won ? 'angry' : 'happy', 0);
      sfx(won ? 'level_up' : 'dice_bust');
      if (drop) { setTimeout(() => sfx('pickup_rare'), 500); ui.toast(`New rod: <b>${DICE_DEFS[drop].name}</b>${first ? ` · won from ${O.name}` : ''}`, 'rare'); }
      const canRe = m.ante <= S.scrap;
      const res = el('div.sc-result.panel' + (won ? '.won' : '.lost'),
        el('div.sc-restitle', { text: won ? 'REACTOR STABLE' : 'REACTOR COLD' }),
        el('div.sc-ressub', { text: won ? `You beat ${O.name}${first ? ' for the first time' : ''}.` : `${O.name} takes the table.` }),
        el('div.sc-resscore.mono', { html: `<b>${m.you}</b><span>–</span><b>${m.opp}</b>` }),
        el('div.sc-reslines', lines.map((h) => el('div', { html: h }))),
        drop ? el('div.sc-drop', dieEl(drop, undefined, '.mid'), el('div', el('small.violet.up', { text: first ? 'Signature rod won' : 'Left on the table' }), el('b', { text: DICE_DEFS[drop].name }), el('p.dim', { text: DICE_DEFS[drop].desc }))) : null,
        d.streak > 1 && won ? el('div.sc-streak.sc-or', { text: `Hot streak: ${d.streak} wins · next payout ×${streakMult(d.streak).toFixed(1)}` }) : null,
        el('div.sc-resbtns',
          el('button.btn.primary.sc-rematch', { text: canRe ? (m.ante ? `Rematch · ${m.ante}` : 'Rematch') : 'Rematch · friendly', onclick: () => startMatch(canRe ? m.ante : 0) }),
          drop ? el('button.btn', { text: 'Rod locker', onclick: showBag }) : null,
          el('button.btn', { text: 'Table', onclick: () => showPre(won ? 'lose' : 'win') }),
          el('button.btn.back', { text: 'Leave', onclick: leave })));
      node.append(el('div.sc-resultwrap', res));
      requestAnimationFrame(() => { if (alive()) ui.refocus('.sc-rematch'); });
    }
  }

  showPre();
  return { close };
}
