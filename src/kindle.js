// Glue between the action game and Kindle, the in-world card game (cards.js).
import { G } from './state.js';
import { el, pick, rng, chance } from './util.js';
import { panel, toast, ic, registerOverlay, banner } from './ui.js';
import { sfx, music, currentMusic } from './snd.js';
import { questEvent, isDone } from './quests.js';
import { makeCanvas } from './pixel.js';

let K = null; // the cards module
const ICON_ART = { spell_fire: 'sk_fire', spell_frost: 'sk_frost', spell_spark: 'sk_spark', spell_heal: 'flask', spell_ward: 'ps_iron', spell_gloam: 'essence', spell_growth: 'herb', spell_return: 'sk_step' };
const HUMAN_ART = { hero: null, elder: 'elder', keeper: 'keeper', smith: 'smith', husk: 'husk' };
const artCache = {};
function getArt(key) {
  if (artCache[key]) return artCache[key];
  const S = G.S; let src = null;
  if (key in HUMAN_ART) src = S.human[HUMAN_ART[key] || (G.player ? G.player.sprKey : 'player_blade')].fr.idle[0].c;
  else if (ICON_ART[key]) src = S.icon[ICON_ART[key]].c;
  else if (S.mon[key]) src = S.mon[key].r.move[0].c;
  if (!src) return null;
  const c = makeCanvas(src.width, src.height); c.getContext('2d').drawImage(src, 0, 0);
  if (key !== 'hero') artCache[key] = c;
  return c;
}
const ORDER = ['tavern_rook', 'fisher_pim', 'smith_brann', 'keeper_odo', 'merchant_sil', 'elder_maren', 'champion_vex'];

export async function initKindle() {
  try { K = await import('./cards.js'); } catch (e) { console.warn('Kindle unavailable', e); return; }
  G.kindle = K;
  G.cardsForFamily = (fam) => K.cardsForFamily(fam);
  G.addCard = (id, show) => { const p = G.player; if (!K.CARDS[id]) return; p.cards[id] = (p.cards[id] || 0) + 1; if (show) { toast('Kindle card: ' + K.CARDS[id].name, K.CARDS[id].rarity === 'legendary' ? 'r4' : K.CARDS[id].rarity === 'rare' ? 'r2' : 'r1', 'card'); sfx('cardFlip'); } };
  G.grantStarterDeck = () => { const p = G.player; if (p.deck && p.deck.length) return; const col = K.starterCollection(); for (const id in col) p.cards[id] = (p.cards[id] || 0) + col[id]; p.deck = K.starterDeck(); toast('Received a Kindle starter deck.', 'quest', 'card'); };
  G.openPack = () => {
    const p = G.player; if (!(p.mats.packCard > 0)) return;
    p.mats.packCard--;
    const pool = K.CARD_LIST.filter((c) => c.rarity !== 'legendary' || chance(0.25));
    const w = { common: 60, uncommon: 28, rare: 10, legendary: 2 };
    const got = [];
    for (let i = 0; i < 3; i++) { const c = rng.weighted(pool.map((x) => [x, w[x.rarity] || 10])); G.addCard(c.id, false); got.push(c.name); }
    sfx('cardDraw'); toast('Booster: ' + got.join(', '), 'r2', 'pack');
  };
  G.openDeck = () => {
    const p = G.player;
    if (!p.deck || !p.deck.length) { toast('You have no Kindle deck yet. Talk to Rook at the tavern in Emberrest.', 'warn'); return; }
    let reg = null;
    const ctl = K.openDeckBuilder({ root: document.getElementById('overlay-root'), collection: p.cards, deck: p.deck, getArt, sfx: (n) => sfx(n), onClose: (deck) => { p.deck = deck; if (reg) reg.close(); G.save && G.save(); } });
    reg = registerOverlay(ctl.el || document.getElementById('overlay-root').lastElementChild);
  };
  G.playKindle = (oppId, cb) => {
    const p = G.player, opp = K.OPPONENTS[oppId];
    if (!p.deck || !p.deck.length) G.grantStarterDeck();
    const first = !(G.cardWins[oppId] > 0) && !(G.cardPlayed && G.cardPlayed[oppId]);
    const prev = currentMusic();
    music('cards');
    K.setCardSpeed(G.agentMode || G.fastCards ? 0 : 1);
    let reg = null;
    const ctl = K.startCardMatch({ root: document.getElementById('overlay-root'), playerDeck: p.deck, opponentId: oppId, getArt, sfx: (n) => sfx(n), tutorial: !G.flags.kindleTutorial,
      onEnd: (r) => {
        if (reg) reg.close();
        music(prev);
        G.flags.kindleTutorial = true;
        (G.cardPlayed = G.cardPlayed || {})[oppId] = true;
        questEvent('cardplay', { id: oppId });
        if (r.win) {
          const firstWin = !(G.cardWins[oppId] > 0);
          G.cardWins[oppId] = (G.cardWins[oppId] || 0) + 1;
          const gold = opp.difficulty * (firstWin ? 40 : 12);
          p.gold += gold; p.gainXp(Math.round(G.xpToNext(p.level) * (firstWin ? 0.12 : 0.03) * opp.difficulty));
          toast(`You beat ${opp.name}! +${gold} gold`, 'quest', 'coin');
          if (firstWin) { const rw = (opp.rewardCards || []).slice(); for (let i = 0; i < 2 && rw.length; i++) G.addCard(rw.splice(Math.floor(Math.random() * rw.length), 1)[0], true); banner('KINDLE VICTORY', opp.name + ' concedes', 'done'); }
          else if (chance(0.5) && opp.rewardCards && opp.rewardCards.length) G.addCard(pick(opp.rewardCards), true);
          questEvent('cardwin', { id: oppId });
        } else toast(r.draw ? 'A draw. The lanterns gutter together.' : `${opp.name} wins this hand.`, 'info', 'card');
        G.save && G.save();
        if (cb) cb(r);
      } });
    reg = registerOverlay(ctl.el || document.getElementById('overlay-root').lastElementChild);
    G.kindleMatch = ctl;
  };
  G.openCardTable = () => {
    const p = G.player;
    if (!p.deck || !p.deck.length) { toast('Rook will deal you in. Talk to him first.', 'warn'); return; }
    panel({ title: 'Kindle — Choose an Opponent', cls: 'mid', icon: 'card', build: (b, api) => {
      const list = el('div', { class: 'list scroll' });
      let prevBeaten = true;
      for (const id of ORDER) {
        const o = K.OPPONENTS[id]; if (!o) continue;
        const wins = G.cardWins[id] || 0;
        const locked = id === 'champion_vex' ? !isDone('s_cards') : !prevBeaten;
        list.append(el('button', { class: 'li', 'data-k': id, disabled: locked, onclick: () => { api.close(); G.playKindle(id); } }, ic('card'), el('div', { class: 'grow' }, o.name + (o.title ? ' — ' + o.title : ''), el('small', {}, locked ? 'Beat the previous opponent first.' : o.blurb || '')), el('span', { class: 'r' }, '★'.repeat(o.difficulty), el('small', {}, wins ? wins + ' win' + (wins > 1 ? 's' : '') : 'unbeaten'))));
        prevBeaten = wins > 0;
      }
      const total = Object.values(p.cards).reduce((a, c) => a + (c > 0 ? 1 : 0), 0);
      b.append(el('div', { class: 'col', style: { height: '100%' } }, el('div', { class: 'row' }, el('span', { class: 'grow dim', style: { fontSize: '0.85rem' } }, `Collection: ${total}/${K.CARD_LIST.length} cards. Monsters drop the cards of their kind.`), el('button', { class: 'btn small', 'data-k': 'deck', onclick: () => { api.close(); G.openDeck(); } }, 'Edit deck'), p.mats.packCard > 0 ? el('button', { class: 'btn small gold', 'data-k': 'pack', onclick: () => { G.openPack(); api.refresh(); } }, `Open booster (${p.mats.packCard})`) : null), list));
    } });
  };
}
