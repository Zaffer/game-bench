// VIGIL at the Guttered Candle: collection, deck, rewards, save section and the way in.
// The table itself is ./ui (screen id 'cards'); the rules live in ./rules, the opponents in ./ai + ./data.
import { G } from '../core/game';
import { BOSS_CARDS, CARDS, OPPONENT, STARTER_COLLECTION, STARTER_DECK, TABLE } from './data';
export { TABLE };
import type { OpponentDef, OpponentTier } from './data';
import { DECK_SIZE, deckProblem } from './rules';
import { registerCardScreen, peekTable, SCREEN_CARDS } from './ui';

/** Single switch: false leaves the table in the inn as furniture and the NPC "deal me in" options politely closed. */
export const CARDS_ENABLED = true;

/** Cards found at lore stones, one per new stone read, in this order. */
const LORE_CARDS: string[] = ['low_fog', 'hound', 'thornwolf', 'wailer', 'pallbearer', 'tam'];

export interface CardsState {
  own: Record<string, number>;
  deck: string[];
  wins: Record<string, number>;
  losses: Record<string, number>;
  /** the first-match walkthrough has been played to the end */
  taught: boolean;
  boss: string[];
  lore: string[];
}
export interface CardsApi {
  readonly state: CardsState;
  /** open the table straight into a match against `opponent` (story hook `open_cards`). Returns false when closed. */
  startCardMatch(opponent?: string): boolean | undefined;
  /** open the table: pick an opponent, edit the deck, read the rules */
  open(): boolean;
  /** add a card to the collection; returns false if it is unknown or you already hold two */
  grant(id: string, why?: string): boolean;
  /** the seat an opponent takes tonight (their sharper self after enough wins) */
  tier(id: string): OpponentTier & { rematch: boolean };
  /** record a finished match; hands out the first-win card. Returns the reward card id or '' */
  finish(opponent: string, result: 'win' | 'lose' | 'draw'): string;
  setDeck(deck: string[]): string;
  /** what the table shows right now: view '' when closed; stage 'hand' means it is your move */
  peek(): { view: string; stage: string; round: number; result: string; opponent: string };
  /** dev/tests: no animation delays */
  fast: boolean;
}
declare module '../core/types' {
  interface Game { cards: CardsApi }
  interface GameEvents {
    cardMatchEnd: { opponent: string; result: 'win' | 'lose' | 'draw'; reward: string };
    cardGained: { id: string; why: string };
  }
}

function fresh(): CardsState {
  return { own: { ...STARTER_COLLECTION }, deck: STARTER_DECK.slice(), wins: {}, losses: {}, taught: false, boss: [], lore: [] };
}
const st: CardsState = fresh();

function grant(id: string, why = ''): boolean {
  const d = CARDS[id];
  if (!d || id[0] === '_' || (st.own[id] || 0) >= 2) return false;
  st.own[id] = (st.own[id] || 0) + 1;
  try {
    G.events.emit('cardGained', { id, why });
    if (why) G.ui.toast(`Vigil card: ${d.name}. ${why}`, { kind: 'good', icon: 'icon/lantern', ms: 4200 });
    G.audio?.play('pickup_rare');
  } catch { /* headless */ }
  if (G.save) G.save.save();
  return true;
}

function tier(id: string): OpponentTier & { rematch: boolean } {
  const o: OpponentDef = OPPONENT[id] || OPPONENT.sabine;
  const r = o.rematch;
  if (r && (st.wins[o.id] || 0) >= r.afterWins) return { ...r, rematch: true };
  return { skill: o.skill, deck: o.deck, ante: o.ante, wax: o.wax, taunts: o.taunts, win: o.win, lose: o.lose, rematch: false };
}

function finish(opponent: string, result: 'win' | 'lose' | 'draw'): string {
  const o = OPPONENT[opponent]; if (!o) return '';
  const t = tier(opponent);
  let reward = '';
  if (result === 'win') {
    const key = t.rematch ? opponent + '+' : opponent;
    const first = !(st.wins[key] > 0);
    st.wins[key] = (st.wins[key] || 0) + 1;
    if (t.rematch) st.wins[opponent] = (st.wins[opponent] || 0) + 1;
    if (first) {
      if (grant(t.ante)) reward = t.ante;
      for (const q of G.players || []) if (q.player) q.player.wax += t.wax;
    }
  } else if (result === 'lose') st.losses[opponent] = (st.losses[opponent] || 0) + 1;
  st.taught = true;
  try { G.events.emit('cardMatchEnd', { opponent, result, reward }); } catch { /* */ }
  if (G.save) G.save.save(true);
  return reward;
}

function setDeck(deck: string[]): string {
  const why = deckProblem(deck, st.own);
  if (!why) { st.deck = deck.slice(); if (G.save) G.save.save(); }
  return why;
}

function closed(): boolean {
  if (CARDS_ENABLED) return false;
  try { G.ui.toast('The cards are put away tonight.', { kind: 'info' }); } catch { /* */ }
  return true;
}

export function initCards(): void {
  const api: CardsApi = {
    state: st, fast: false, grant, tier, finish, setDeck, peek: peekTable,
    open() {
      if (closed()) return false;
      if (G.ui.currentScreen() !== SCREEN_CARDS) G.ui.openScreen(SCREEN_CARDS, { opponent: '' });
      return true;
    },
    startCardMatch(opponent) {
      if (closed()) return undefined;
      const id = opponent && OPPONENT[opponent] ? opponent : '';
      if (G.ui.currentScreen() === SCREEN_CARDS) G.ui.closeScreen(SCREEN_CARDS);
      G.ui.openScreen(SCREEN_CARDS, { opponent: id });
      return true;
    },
  };
  G.cards = api;
  registerCardScreen();

  if (G.save) G.save.register('cards', {
    serialize: () => ({ v: 1, own: st.own, deck: st.deck, wins: st.wins, losses: st.losses, taught: st.taught, boss: st.boss, lore: st.lore }),
    deserialize: (d) => {
      const o = (d && typeof d === 'object' ? d : {}) as Partial<CardsState>;
      Object.assign(st, fresh());
      if (o.own && typeof o.own === 'object') {
        const own: Record<string, number> = {};
        for (const k of Object.keys(o.own)) if (CARDS[k] && k[0] !== '_') own[k] = Math.max(0, Math.min(2, Number(o.own[k]) | 0));
        // the starter cards can never be lost
        for (const k of Object.keys(STARTER_COLLECTION)) own[k] = Math.max(own[k] || 0, STARTER_COLLECTION[k]);
        st.own = own;
      }
      if (Array.isArray(o.deck) && o.deck.length === DECK_SIZE && !deckProblem(o.deck.map(String), st.own)) st.deck = o.deck.map(String);
      const num = (r: unknown): Record<string, number> => { const out: Record<string, number> = {}; if (r && typeof r === 'object') for (const k of Object.keys(r)) out[k] = Number((r as Record<string, unknown>)[k]) | 0; return out; };
      st.wins = num(o.wins); st.losses = num(o.losses); st.taught = !!o.taught;
      st.boss = Array.isArray(o.boss) ? o.boss.map(String) : [];
      st.lore = Array.isArray(o.lore) ? o.lore.map(String) : [];
    },
    reset: () => { Object.assign(st, fresh()); },
  });

  // the card table in the inn (the world runtime shows the prompt and emits objectUse; the story runtime relays it as storyOpen)
  (G.events as unknown as { on(n: string, f: (p: { what?: string; opponent?: string }) => void): void }).on('storyOpen', (p) => {
    if (!p || p.what !== 'cards') return;
    // the NPC hook calls startCardMatch right after this event; the table itself does not, so open the lobby for it
    queueMicrotask(() => { if (!G.ui.currentScreen()) api.open(); });
  });

  // cards are found in the world, never bought: each boss leaves its own, the first lore stones each hide one
  G.events.on('bossDead', (p: { bossId?: string }) => {
    const id = String(p?.bossId || ''), card = BOSS_CARDS[id];
    if (!card || st.boss.indexOf(id) >= 0) return;
    st.boss.push(id);
    setTimeout(() => { grant(card, 'It was lying where the thing fell.'); }, 2600);
  });
  G.events.on('objectUse', (p: { obj?: { type?: string; id?: string } }) => {
    const o = p?.obj; if (!o || o.type !== 'lore' || !o.id) return;
    if (st.lore.indexOf(o.id) >= 0 || st.lore.length >= LORE_CARDS.length) return;
    const card = LORE_CARDS[st.lore.length];
    st.lore.push(o.id);
    setTimeout(() => { grant(card, 'Somebody wedged it behind the stone.'); }, 1200);
  });

  if (G.dev) (globalThis as unknown as { __cards?: CardsApi }).__cards = api;
}
