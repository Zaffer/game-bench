// VIGIL — the table screen (id 'cards'): lobby, match, deck, rules, result. Built on the shared Nav so keyboard,
// gamepad, mouse and touch all drive it the same way. All sizes hang off --u in the "cards" block of static/ui.css.
import { G } from '../core/game';
import type { UIScreen, UiAction } from '../core/types';
import { nav, Nav, keyFor } from '../ui/widgets';
import { el, icon, sfx, firstFrame } from '../ui/dom';
import { CARDS, CARD_LIST, KEYWORDS, OPPONENT, RULES_TEXT, TABLE } from './data';
import type { CardArt, CardDef, OpponentDef, OpponentTier } from './data';
import { chooseMove } from './ai';
import {
  DECK_SIZE, LANE_CAP, LANE_NAMES, ROUNDS, STATE_NAMES, cardPower, cloneMatch, deckProblem, def, findCard, laneOpen, laneTotal,
  newMatch, nextRound, playRound, score,
} from './rules';
import type { Beat, Match, Score } from './rules';

export const SCREEN_CARDS = 'cards';
type View = 'lobby' | 'match' | 'deck' | 'rules' | 'result';

interface Fx { cls: string; text?: string }
interface Table {
  opp: OpponentDef; tier: OpponentTier & { rematch: boolean };
  m: Match; shown: Match;
  stage: 'hand' | 'busy' | 'over';
  sel: number;
  /** uid of the opponent's card that is still face down */
  hide: number;
  fx: Record<number, Fx>; laneFx: number;
  line: string; say: string;
  teach: boolean;
  result: 'win' | 'lose' | 'draw' | ''; reward: string; sc: Score | null;
}

let root: HTMLElement | null = null;
let nv: Nav = nav();
let view: View = 'lobby';
let back: View = 'lobby';
let T: Table | null = null;
let draft: string[] = [];
let gen = 0;
let direct = '';
let focusKey = '';
let foldArmed = 0;
let msg = '';
let pendingStory = '';
let shownView = '';

const COACH = [
  '',
  'Vigil, quickly: five rounds, one card each round. Pick a card from your hand.',
  'You both laid a card face down and turned over together. Lead a lane by 3 when a round ends and it tips: a Lit lane gives Light cards +1, a Gloamed lane gives Shade cards +1.',
  'The word on a card does the work. Kindle lifts your card beside it, Snuff cuts theirs, Wax grows every round. Rest on a card to read it.',
  'A lane holds three cards a side. Two lanes take the table, so one lane can be let go. Choose which.',
  'Last round. Vesper cards are worth +3 now, and nothing can answer what you lay.',
];

function wait(ms: number): Promise<boolean> {
  const g = gen;
  return new Promise(res => { setTimeout(() => res(g === gen && !!root), G.cards.fast ? 0 : ms); });
}
function artEl(art: CardArt, glyph: string): HTMLElement {
  const box = el('div', 'vg-art');
  const f = firstFrame(art.frame, ...(art.alt || []));
  if (f) box.appendChild(icon(f, 1)); else box.appendChild(el('span', 'vg-glyph', glyph));
  return box;
}
function kwLine(d: CardDef): string {
  const kind = d.kind === 'light' ? 'Light' : 'Shade';
  return d.kw ? `${d.name}: ${d.power} ${kind}. ${KEYWORDS[d.kw].name}: ${KEYWORDS[d.kw].text}` : `${d.name}: ${d.power} ${kind}. No tricks, just weight.`;
}
/** A card face. `power` overrides the printed number (board cards). */
function cardEl(id: string, o: { mini?: boolean; power?: number; fx?: Fx; count?: string } = {}): HTMLElement {
  const d = def(id);
  const c = el('div', `vg-card vg-${d.kind} vg-r-${d.rarity}` + (o.mini ? ' vg-mini' : '') + (o.fx ? ' vg-fx-' + o.fx.cls : ''));
  c.appendChild(artEl(d.art, d.name[0]));
  const pv = o.power === undefined ? d.power : o.power;
  c.appendChild(el('div', 'vg-pow' + (pv > d.power ? ' vg-up' : pv < d.power ? ' vg-down' : ''), String(pv)));
  if (!o.mini) c.appendChild(el('div', 'vg-name', d.name));
  c.appendChild(el('div', 'vg-kw' + (d.kw ? '' : ' vg-kw-none'), d.kw ? KEYWORDS[d.kw].name : d.kind === 'light' ? 'Light' : 'Shade'));
  if (o.fx && o.fx.text) c.appendChild(el('div', 'vg-float', o.fx.text));
  if (o.count) c.appendChild(el('div', 'vg-count', o.count));
  return c;
}
function backEl(): HTMLElement { const c = el('div', 'vg-card vg-mini vg-back vg-fx-in'); c.appendChild(el('span', 'vg-glyph', 'V')); return c; }

function head(title: string, sub: string, onBack: (() => void) | null, backLabel = 'Back'): HTMLElement {
  const h = el('div', 'vg-head');
  const t = el('div', 'vg-head-t'); t.appendChild(el('div', 'vg-title', title)); if (sub) t.appendChild(el('div', 'vg-sub', sub));
  h.appendChild(t);
  if (onBack) {
    const b = el('button', 'gw-panel-close vg-back-btn');
    b.appendChild(keyFor('cancel')); b.appendChild(el('span', '', backLabel));
    b.addEventListener('click', ev => { ev.stopPropagation(); sfx('ui_back'); onBack(); });
    h.appendChild(b);
  }
  return h;
}
function btn(parent: HTMLElement, label: string, onPick: () => void, o: { group?: number; kind?: string; desc?: string; key?: string } = {}): void {
  const b = el('div', 'gw-btn vg-btn' + (o.kind ? ' gw-btn-' + o.kind : ''), label);
  parent.appendChild(b);
  const key = o.key || 'btn:' + label;
  nv.add(b, { onPick, group: o.group, desc: o.desc, onFocus: () => { focusKey = key; if (o.desc) setLine(o.desc); } });
  keys.push(key);
}
let keys: string[] = [];
let lineEl: HTMLElement | null = null;
function setLine(t: string): void { if (lineEl && lineEl.textContent !== t) lineEl.textContent = t; }

function render(): void {
  if (!root) return;
  root.textContent = '';
  nv = nav({ wrap: false }); keys = []; lineEl = null;
  const box = el('div', 'vg vg-v-' + view + (shownView !== view ? ' vg-enter' : ''));
  shownView = view;
  root.appendChild(box);
  if (view === 'lobby') lobby(box); else if (view === 'match') match(box); else if (view === 'deck') deck(box);
  else if (view === 'rules') rules(box); else result(box);
  const i = keys.indexOf(focusKey);
  nv.ready(i >= 0 ? i : 0);
}
function go(v: View): void { view = v; focusKey = ''; msg = ''; render(); }

// ------------------------------------------------------------------------------------------------ lobby
function lobby(box: HTMLElement): void {
  const st = G.cards.state;
  box.appendChild(head('Vigil', 'The card table at the Guttered Candle. Five rounds, three lanes. A hand takes three minutes.', close, 'Leave'));
  const list = el('div', 'vg-opps'); box.appendChild(list);
  TABLE.forEach((id, k) => {
    const o = OPPONENT[id], t = G.cards.tier(id), key = t.rematch ? id + '+' : id;
    const won = st.wins[key] || 0;
    const row = el('div', 'vg-opp');
    row.appendChild(artEl(o.portrait, o.name[0]));
    const tx = el('div', 'vg-opp-t');
    tx.appendChild(el('div', 'vg-opp-n', o.name + (t.rematch ? ' (has been practising)' : '')));
    tx.appendChild(el('div', 'vg-opp-s', o.title));
    tx.appendChild(el('div', 'vg-opp-r' + (won ? ' vg-won' : ''), won ? `Beaten ${won === 1 ? 'once' : won + ' times'}` : `Plays for: ${def(t.ante).name}`));
    row.appendChild(tx);
    row.appendChild(el('div', 'vg-opp-d', ['Gentle', 'Friendly', 'Sly', 'Sharp'][k] || ''));
    list.appendChild(row);
    nv.add(row, { group: 10 + (k >> 1), onPick: () => startMatch(id), sound: 'card_flip', onFocus: () => { focusKey = 'opp:' + id; setLine(`"${t.taunts[0]}"`); } });
    keys.push('opp:' + id);
  });
  lineEl = el('div', 'vg-line'); box.appendChild(lineEl);
  const row = el('div', 'gw-btnrow vg-btnrow'); box.appendChild(row);
  btn(row, `Your deck (${st.deck.length})`, () => { draft = st.deck.slice(); go('deck'); }, { group: 90, desc: `You hold ${Object.values(st.own).reduce((a, b) => a + b, 0)} cards. New ones are won at this table and found out in the valley.` });
  btn(row, 'How to play', () => { back = 'lobby'; go('rules'); }, { group: 90, desc: 'The whole game on one page.' });
}

// ------------------------------------------------------------------------------------------------ match
function startMatch(id: string): void {
  const opp = OPPONENT[id] || OPPONENT.sabine, t = G.cards.tier(opp.id);
  const m = newMatch(G.cards.state.deck, t.deck, Math.random);
  const teach = !G.cards.state.taught;
  T = { opp, tier: t, m, shown: cloneMatch(m), stage: 'hand', sel: -1, hide: 0, fx: {}, laneFx: -1, line: '', say: t.taunts[0], teach, result: '', reward: '', sc: null };
  foldArmed = 0;
  go('match');
}
function coach(t: Table): string {
  if (!t.teach || t.stage !== 'hand') return '';
  if (t.m.round === 1 && t.sel >= 0) return 'Now pick a lane for it. The big number is its power. After round five the higher total takes each lane: take two lanes and the table is yours.';
  return COACH[t.m.round] || '';
}
function match(box: HTMLElement): void {
  const t = T; if (!t) return;
  const m = t.shown, live = t.stage === 'hand';
  // what is face up: the opponent's fresh card stays out of the sums until it turns over
  const disp = cloneMatch(m); let hidLane = -1;
  if (t.hide) { const at = findCard(disp, t.hide); if (at) { hidLane = at.lane; disp.sides[at.p].lanes[at.lane].splice(at.slot, 1); } }

  const top = el('div', 'vg-top'); box.appendChild(top);
  const who = el('div', 'vg-who');
  who.appendChild(artEl(t.opp.portrait, t.opp.name[0]));
  const wt = el('div', 'vg-who-t'); wt.appendChild(el('div', 'vg-opp-n', t.opp.name)); wt.appendChild(el('div', 'vg-say', t.say ? `"${t.say}"` : ''));
  who.appendChild(wt); top.appendChild(who);
  const rd = el('div', 'vg-round');
  rd.appendChild(el('div', 'vg-round-t', m.over ? 'Counted' : `Round ${Math.min(m.round, ROUNDS)} of ${ROUNDS}`));
  const pips = el('div', 'vg-pips'); for (let i = 1; i <= ROUNDS; i++) pips.appendChild(el('i', i < m.round ? 'vg-done' : i === m.round ? 'vg-now' : ''));
  rd.appendChild(pips); top.appendChild(rd);
  const tb = el('div', 'vg-topbtns'); top.appendChild(tb);
  if (live) {
    btn(tb, 'Rules', () => { back = 'match'; go('rules'); }, { group: 1, desc: 'The whole game on one page. The hand waits.' });
    btn(tb, 'Fold', fold, { group: 1, desc: 'Give up this hand. It counts as a loss.' });
  }

  const board = el('div', 'vg-board'); box.appendChild(board);
  // focus rows for pad/keys, top to bottom: their cards, the lanes, your cards (then the hand). Focusing a board card reads its rules.
  const themRow: (() => void)[] = [], laneRow: (() => void)[] = [], meRow: (() => void)[] = [];
  for (let l = 0; l < 3; l++) {
    const a = laneTotal(disp, 0, l), b = laneTotal(disp, 1, l);
    const open = laneOpen(t.m, 0, l);
    const lane = el('div', `vg-lane vg-st-${disp.state[l]}` + (t.laneFx === l ? ' vg-tip' : '') + (live && t.sel >= 0 && open ? ' vg-target' : '') + (live && !open ? ' vg-full' : ''));
    const rowOf = (p: number): HTMLElement => {
      const r = el('div', 'vg-row ' + (p ? 'vg-them' : 'vg-me'));
      const cs = disp.sides[p].lanes[l];
      for (let i = 0; i < LANE_CAP; i++) {
        if (i < cs.length) {
          const ce = cardEl(cs[i].id, { mini: true, power: cardPower(disp, p, l, i), fx: t.fx[cs[i].uid] });
          const d = def(cs[i].id);
          const pw = cardPower(disp, p, l, i), key = 'bd:' + p + ':' + l + ':' + i;
          const info = (p ? t.opp.name + "'s " : 'Your ') + kwLine(d) + (pw !== d.power ? ` Worth ${pw} here.` : '');
          ce.addEventListener('pointerenter', () => setLine(info));
          if (live) (p ? themRow : meRow).push(() => {
            nv.add(ce, { group: p ? 20 : 21, sound: '', onFocus: () => { focusKey = key; setLine(info); }, onPick: () => { setLine(info); sfx('ui_move'); } });
            keys.push(key);
          });
          r.appendChild(ce);
        } else if (p === 1 && i === cs.length && hidLane === l) r.appendChild(backEl());
        else r.appendChild(el('div', 'vg-slot'));
      }
      return r;
    };
    lane.appendChild(rowOf(1));
    const mid = el('div', 'vg-mid');
    mid.appendChild(el('div', 'vg-tot vg-tot-them' + (b > a ? ' vg-lead' : ''), String(b)));
    const nm = el('div', 'vg-lane-n'); nm.appendChild(el('b', '', LANE_NAMES[l])); nm.appendChild(el('span', '', STATE_NAMES[disp.state[l]]));
    mid.appendChild(nm);
    mid.appendChild(el('div', 'vg-tot vg-tot-me' + (a > b ? ' vg-lead' : ''), String(a)));
    lane.appendChild(mid);
    lane.appendChild(rowOf(0));
    board.appendChild(lane);
    if (live) laneRow.push(() => {
      const stTxt = disp.state[l] === 1 ? 'Lit: Light cards here have +1.' : disp.state[l] === 2 ? 'Gloamed: Shade cards here have +1.' : 'Dusk: lead it by 3 at the end of a round to tip it.';
      nv.add(lane, {
        group: 2, sound: '',
        onFocus: () => { focusKey = 'lane:' + l; setLine(`${LANE_NAMES[l]}. You ${a}, ${t.opp.name} ${b}. ${stTxt}` + (open ? '' : ' Your side is full.')); },
        onPick: () => pickLane(l),
      });
      keys.push('lane:' + l);
    });
  }
  for (const f of themRow) f(); for (const f of laneRow) f(); for (const f of meRow) f();

  const c = coach(t);
  if (c) box.appendChild(el('div', 'vg-coach', c));
  lineEl = el('div', 'vg-line', t.line || (live ? (t.sel >= 0 ? 'Pick a lane.' : 'Pick a card.') : '')); box.appendChild(lineEl);

  const hand = el('div', 'vg-hand'); box.appendChild(hand);
  const hs = t.shown.sides[0].hand;
  for (let i = 0; i < hs.length; i++) {
    const d = def(hs[i]);
    const ce = cardEl(hs[i]);
    if (i === t.sel) ce.classList.add('vg-sel');
    hand.appendChild(ce);
    if (live) {
      nv.add(ce, { group: 3, sound: '', onFocus: () => { focusKey = 'hand:' + i; setLine(kwLine(d)); }, onPick: () => pickCard(i) });
      keys.push('hand:' + i);
    }
  }
  const dk = el('div', 'vg-deckpile'); dk.appendChild(el('b', '', String(t.shown.sides[0].deck.length))); dk.appendChild(el('span', '', 'to draw')); hand.appendChild(dk);
  if (live && !focusKey) focusKey = 'hand:0';
}
function pickCard(i: number): void {
  const t = T; if (!t || t.stage !== 'hand') return;
  if (t.sel === i) { t.sel = -1; sfx('ui_back'); render(); return; }
  t.sel = i; t.line = ''; sfx('card_flip');
  // step the focus up to the lanes: the closest fight that still has room
  let best = -1, bg = 1e9;
  for (let l = 0; l < 3; l++) if (laneOpen(t.m, 0, l)) { const g = Math.abs(laneTotal(t.m, 0, l) - laneTotal(t.m, 1, l)) + l * 0.01; if (g < bg) { bg = g; best = l; } }
  focusKey = 'lane:' + (best < 0 ? 0 : best);
  render();
}
function pickLane(l: number): void {
  const t = T; if (!t || t.stage !== 'hand') return;
  if (t.sel < 0) { sfx('ui_error'); setLine('Pick a card from your hand first, then a lane for it.'); return; }
  if (!laneOpen(t.m, 0, l)) { sfx('ui_error'); setLine('That lane is full on your side. Three cards is the limit.'); return; }
  void playOut(t, t.sel, l);
}
function fold(): void {
  const t = T; if (!t || t.stage !== 'hand') return;
  if (performance.now() - foldArmed > 4000) { foldArmed = performance.now(); sfx('ui_error'); setLine('Fold this hand? It counts as a loss. Press again to fold.'); return; }
  t.result = 'lose'; t.sc = score(t.m); t.stage = 'over';
  t.reward = G.cards.finish(t.opp.id, 'lose');
  sfx('card_lose'); go('result');
}
function nameOf(m: Match, uid: number): string { const at = findCard(m, uid); return at ? def(m.sides[at.p].lanes[at.lane][at.slot].id).name : 'a card'; }

async function playOut(t: Table, card: number, lane: number): Promise<void> {
  t.stage = 'busy'; t.sel = -1; focusKey = '';
  // the opponent chooses from what is on the table now; it never sees your pick
  const reply = chooseMove(t.m, 1, t.opp.personality, t.tier.skill, Math.random);
  const rec: Beat[] = [];
  const round = t.m.round;
  playRound(t.m, { card, lane }, reply, rec);
  const over = t.m.over;
  const rec2: Beat[] = [];
  if (!over) nextRound(t.m, rec2);
  const theirs = rec.find(b => b.ev.t === 'play' && b.ev.p === 1);
  t.hide = theirs && theirs.ev.t === 'play' ? theirs.ev.uid : 0;
  const me = 'You', them = t.opp.name;
  for (const b of rec.concat(rec2)) {
    const ev = b.ev; let ms = 620;
    t.shown = b.m; t.fx = {}; t.laneFx = -1;
    if (ev.t === 'play') {
      if (ev.p === 0) { t.fx[ev.uid] = { cls: 'in' }; t.line = `You lay ${def(ev.id).name} on the ${LANE_NAMES[ev.lane]}. ${them} lays one face down.`; sfx('card_play'); ms = 760; }
      else { t.hide = 0; t.fx[ev.uid] = { cls: 'flip' }; t.line = `${them} turns over ${def(ev.id).name} on the ${LANE_NAMES[ev.lane]}.`; sfx('card_flip'); ms = 820; }
    } else if (ev.t === 'kw') {
      t.fx[ev.src] = { cls: 'act' };
      t.fx[ev.target] = { cls: ev.delta > 0 ? 'up' : 'down', text: (ev.delta > 0 ? '+' : '') + ev.delta };
      const verb = ev.kw === 'kindle' ? 'kindles' : ev.kw === 'snuff' ? 'snuffs' : 'rings for';
      t.line = ev.kw === 'vesper' ? `Vesper: ${nameOf(b.m, ev.src)} gains 3 on the last bell.` : `${nameOf(b.m, ev.src)} ${verb} ${nameOf(b.m, ev.target)}: ${ev.delta > 0 ? '+' : ''}${ev.delta}.`;
      sfx(ev.kw === 'snuff' ? 'snuff' : 'kindle'); ms = 780;
    } else if (ev.t === 'lure') {
      t.fx[ev.src] = { cls: 'act' }; t.fx[ev.target] = { cls: 'in' };
      t.line = `${nameOf(b.m, ev.src)} lures ${nameOf(b.m, ev.target)} from the ${LANE_NAMES[ev.from]} to the ${LANE_NAMES[ev.to]}.`; sfx('card_play'); ms = 820;
    } else if (ev.t === 'fizzle') {
      t.fx[ev.src] = { cls: 'act' }; t.line = `${nameOf(b.m, ev.src)} finds nothing to ${ev.kw}.`; ms = 520;
    } else if (ev.t === 'tip') {
      t.laneFx = ev.lane;
      t.line = `${ev.by === 0 ? me : them} led the ${LANE_NAMES[ev.lane]} by 3: it tips ${STATE_NAMES[ev.to]}. ${ev.to === 1 ? 'Light' : 'Shade'} cards there have +1.`;
      sfx(ev.to === 1 ? 'shine' : 'lamp_out'); ms = 900;
    } else if (ev.t === 'tick') {
      t.fx[ev.uid] = { cls: ev.delta > 0 ? 'up' : 'down', text: (ev.delta > 0 ? '+' : '') + ev.delta };
      t.line = `The bell. ${nameOf(b.m, ev.uid)} ${ev.delta > 0 ? 'waxes' : 'wanes'}.`; ms = 420;
    } else if (ev.t === 'draw') {
      if (ev.p !== 0) continue;
      t.line = `You draw ${def(ev.id).name}.`; sfx('page'); ms = 380;
    }
    if (view === 'match') render();
    if (!(await wait(ms))) return;
    while (view !== 'match') { if (!(await wait(200))) return; }
  }
  t.shown = cloneMatch(t.m); t.fx = {}; t.laneFx = -1; t.hide = 0;
  if (over) {
    const sc = score(t.m); t.sc = sc; t.stage = 'over';
    t.result = sc.winner === 0 ? 'win' : sc.winner === 1 ? 'lose' : 'draw';
    t.line = t.result === 'win' ? 'The count is yours.' : t.result === 'lose' ? `The count goes to ${them}.` : 'Dead level.';
    render();
    if (!(await wait(900))) return;
    t.reward = G.cards.finish(t.opp.id, t.result);
    if (t.result === 'win' && t.opp.id === 'finch' && (G.cards.state.wins.finch || 0) === 1) pendingStory = 'side_cards_won';
    sfx(t.result === 'win' ? 'card_win' : 'card_lose');
    go('result');
    return;
  }
  if (round === 2 || round === 3) t.say = t.tier.taunts[round - 1];
  t.line = ''; t.stage = 'hand'; focusKey = 'hand:0';
  render();
}

// ------------------------------------------------------------------------------------------------ result
function result(box: HTMLElement): void {
  const t = T; if (!t) return;
  const sc = t.sc || score(t.m), r = t.result;
  box.appendChild(head(r === 'win' ? 'The table is yours' : r === 'lose' ? `${t.opp.name} takes the table` : 'A dead heat', '', null));
  const lanes = el('div', 'vg-res-lanes'); box.appendChild(lanes);
  for (let l = 0; l < 3; l++) {
    const e = el('div', 'vg-res-lane ' + (sc.lanes[l] === 0 ? 'vg-mine' : sc.lanes[l] === 1 ? 'vg-theirs' : ''));
    e.appendChild(el('b', '', LANE_NAMES[l]));
    e.appendChild(el('span', '', `${sc.laneTotals[0][l]} : ${sc.laneTotals[1][l]}`));
    e.appendChild(el('i', '', sc.lanes[l] === 0 ? 'yours' : sc.lanes[l] === 1 ? 'theirs' : 'level'));
    lanes.appendChild(e);
  }
  const who = el('div', 'vg-who vg-res-who');
  who.appendChild(artEl(t.opp.portrait, t.opp.name[0]));
  const wt = el('div', 'vg-who-t'); wt.appendChild(el('div', 'vg-opp-n', t.opp.name));
  wt.appendChild(el('div', 'vg-say', `"${r === 'win' ? t.tier.lose : r === 'lose' ? t.tier.win : 'Level. I did not think you had it in you. Again?'}"`));
  who.appendChild(wt); box.appendChild(who);
  if (t.reward) {
    const rw = el('div', 'vg-reward');
    rw.appendChild(cardEl(t.reward));
    const tx = el('div', 'vg-reward-t');
    tx.appendChild(el('div', 'vg-title', 'New card'));
    tx.appendChild(el('div', 'vg-sub', kwLine(def(t.reward))));
    tx.appendChild(el('div', 'vg-sub', `And ${t.tier.wax} wax, a penny a point. Put the card in your deck from the table.`));
    rw.appendChild(tx); box.appendChild(rw);
  }
  lineEl = el('div', 'vg-line'); box.appendChild(lineEl);
  const row = el('div', 'gw-btnrow vg-btnrow'); box.appendChild(row);
  btn(row, 'Another hand', () => startMatch(t.opp.id), { group: 5, kind: 'primary', desc: `Deal again against ${t.opp.name}.` });
  btn(row, 'The table', () => go('lobby'), { group: 5, desc: 'Pick another opponent, or change your deck.' });
  btn(row, 'Leave', close, { group: 5, desc: 'Back to the inn.' });
}

// ------------------------------------------------------------------------------------------------ deck
const DECK_COLS = 8;
function deck(box: HTMLElement): void {
  const st = G.cards.state;
  const why = deckProblem(draft, st.own);
  box.appendChild(head(`Your deck: ${draft.length} of ${DECK_SIZE}`, why || 'Lit cards are in the deck. Pick a card to put it in or take it out.', leaveDeck, 'Done'));
  const g = el('div', 'vg-grid'); g.style.gridTemplateColumns = `repeat(${DECK_COLS},1fr)`; box.appendChild(g);
  nv.cols = DECK_COLS;
  const inDraft: Record<string, number> = {}; for (const id of draft) inDraft[id] = (inDraft[id] || 0) + 1;
  for (const d of CARD_LIST) {
    const n = st.own[d.id] || 0;
    for (let k = 0; k < n; k++) {
      const isIn = k < (inDraft[d.id] || 0);
      const ce = cardEl(d.id); ce.classList.add(isIn ? 'vg-in' : 'vg-out');
      g.appendChild(ce);
      const key = `own:${d.id}:${k}`;
      nv.add(ce, { sound: '', onFocus: () => { focusKey = key; setLine(kwLine(d) + ' ' + d.flavour); }, onPick: () => toggleDeck(d.id, isIn) });
      keys.push(key);
    }
  }
  lineEl = el('div', 'vg-line', msg); box.appendChild(lineEl);
}
function toggleDeck(id: string, isIn: boolean): void {
  if (isIn) { draft.splice(draft.lastIndexOf(id), 1); sfx('ui_back'); msg = ''; }
  else {
    if (draft.length >= DECK_SIZE) { sfx('ui_error'); setLine('The deck is full. Take a card out first.'); return; }
    const d = CARDS[id];
    if (d.rarity === 'rare' && draft.filter(x => CARDS[x].rarity === 'rare').length >= 2) { sfx('ui_error'); setLine('No more than two rare cards in a deck.'); return; }
    draft.push(id); sfx('card_play'); msg = '';
  }
  render();
}
function leaveDeck(): void {
  const why = G.cards.setDeck(draft);
  if (why) { sfx('ui_error'); setLine(why); return; }
  go('lobby');
}

// ------------------------------------------------------------------------------------------------ rules
let rulesBody: HTMLElement | null = null;
function rules(box: HTMLElement): void {
  box.appendChild(head('How Vigil is played', '', () => go(back)));
  const b = el('div', 'vg-rules'); rulesBody = b; box.appendChild(b);
  for (const p of RULES_TEXT) b.appendChild(el('p', '', p));
  const kw = el('div', 'vg-kwlist'); b.appendChild(kw);
  for (const k of Object.keys(KEYWORDS) as (keyof typeof KEYWORDS)[]) {
    const r = el('div', 'vg-kwrow'); r.appendChild(el('b', '', KEYWORDS[k].name)); r.appendChild(el('span', '', KEYWORDS[k].text)); kw.appendChild(r);
  }
  const row = el('div', 'gw-btnrow vg-btnrow'); box.appendChild(row);
  btn(row, back === 'match' ? 'Back to the hand' : 'Back', () => go(back), { kind: 'primary' });
}

// ------------------------------------------------------------------------------------------------ screen
function close(): void { G.ui.closeScreen(SCREEN_CARDS); }
function onCancel(): boolean {
  if (view === 'match') {
    const t = T;
    if (t && t.stage === 'hand') { if (t.sel >= 0) { t.sel = -1; focusKey = 'hand:0'; sfx('ui_back'); render(); } else fold(); }
    return true;
  }
  if (view === 'deck') { leaveDeck(); return true; }
  if (view === 'rules') { sfx('ui_back'); go(back); return true; }
  if (view === 'result') { sfx('ui_back'); if (direct) close(); else go('lobby'); return true; }
  return false;
}

/** What the table is showing (tests and agents). */
export function peekTable(): { view: string; stage: string; round: number; result: string; opponent: string } {
  return { view: root ? view : '', stage: T ? T.stage : '', round: T ? T.m.round : 0, result: T ? T.result : '', opponent: T ? T.opp.id : '' };
}

export function registerCardScreen(): void {
  const screen: UIScreen = {
    id: SCREEN_CARDS,
    pauses: true,
    open(elm, arg) {
      gen++; root = elm; T = null; pendingStory = ''; shownView = '';
      direct = String((arg as { opponent?: string } | undefined)?.opponent || '');
      try { G.audio.music('cards'); } catch { /* */ }
      if (direct) startMatch(direct); else go('lobby');
      return () => {
        gen++; root = null; T = null; lineEl = null; rulesBody = null;
        try { G.audio.music(G.area && G.area.id !== 'vale' ? 'dungeon' : 'village'); } catch { /* */ }
        if (pendingStory) {
          const id = pendingStory; pendingStory = '';
          const s = (G as unknown as { story?: { busy: boolean; has(id: string): boolean; run(id: string): unknown } }).story;
          let tries = 0;
          const go2 = (): void => { if (!s || !s.has(id)) return; if (s.busy && tries++ < 40) { setTimeout(go2, 250); return; } try { void s.run(id); } catch { /* */ } };
          setTimeout(go2, 400);
        }
      };
    },
    onAction(a: UiAction) {
      if (!root) return false;
      if (a === 'cancel') return onCancel();
      if (view === 'match' && T && T.stage !== 'hand') return true;
      if (view === 'rules' && rulesBody && (a === 'up' || a === 'down')) { rulesBody.scrollBy(0, a === 'up' ? -80 : 80); return true; }
      if (a === 'menu' || a === 'journal') return true;
      return nv.handle(a);
    },
  };
  G.ui.registerScreen(screen);
}
