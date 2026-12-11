// "Crown & Ember" — In-Game Tactical 3-Lane Trading Card Game Engine
import { TCG_CARDS, TCG_OPPONENTS } from '../data/cards.js';
import { audio } from '../core/audio.js';

export const LANES = ['vanguard', 'arcane', 'wild'];

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function createCardMatch(game, opponentId = 'mira') {
  const opp = TCG_OPPONENTS.find((o) => o.id === opponentId) || TCG_OPPONENTS[0];
  const pDeck = shuffle(game.tcg.deck.length >= 8 ? game.tcg.deck : opp.deck);
  const eDeck = shuffle(opp.deck);

  return {
    opponent: opp,
    turn: 1,
    maxTurns: 5,
    over: false,
    winner: null,
    playerDeck: pDeck.slice(5),
    playerHand: pDeck.slice(0, 5),
    enemyDeck: eDeck.slice(5),
    enemyHand: eDeck.slice(0, 5),
    board: {
      player: { vanguard: [], arcane: [], wild: [] },
      enemy: { vanguard: [], arcane: [], wild: [] },
    },
    log: [`Crown & Ember vs ${opp.name}! Win 2 of 3 Lanes across 5 turns.`],
  };
}

export function lanePower(cards) {
  return cards.reduce((sum, c) => sum + Math.max(0, c.curPower), 0);
}

function applyCardToLane(match, side, cardId, lane) {
  const def = TCG_CARDS[cardId];
  if (!def) return;
  const oppSide = side === 'player' ? 'enemy' : 'player';
  const myLane = match.board[side][lane];
  const foeLane = match.board[oppSide][lane];

  const inst = { ...def, curPower: def.power };
  // Home lane synergy (+1 bonus if played in matching specialty lane!)
  if (def.lane === lane) inst.curPower += 1;
  myLane.push(inst);

  const actorName = side === 'player' ? 'You' : match.opponent.name.split(' ')[0];
  match.log.unshift(`${actorName} played ${def.name} (${inst.curPower}) in ${lane.toUpperCase()}.`);

  // Trigger tactical card abilities!
  switch (def.ability) {
    case 'guard':
      if (lane === 'vanguard') inst.curPower += 2;
      break;
    case 'snipe':
      if (foeLane.length) {
        const t = foeLane[foeLane.length - 1];
        if (t.ability !== 'armor') t.curPower = Math.max(0, t.curPower - 2);
      }
      break;
    case 'pack':
      inst.curPower += Math.max(0, myLane.length - 1) * 2;
      break;
    case 'bless':
      match.board[side].arcane.forEach((c) => { c.curPower += 1; });
      break;
    case 'weaken':
      if (foeLane.length) {
        const strong = [...foeLane].sort((a, b) => b.curPower - a.curPower)[0];
        if (strong.ability !== 'armor') strong.curPower = Math.max(0, strong.curPower - 2);
      }
      break;
    case 'chain':
      LANES.forEach((ln) => {
        const arr = match.board[oppSide][ln];
        if (arr.length && arr[0].ability !== 'armor') arr[0].curPower = Math.max(0, arr[0].curPower - 1);
      });
      break;
    case 'ambush':
      if (foeLane.length > 0) inst.curPower += 3;
      break;
    case 'siphon':
      if (match.board[oppSide].arcane.length) {
        const t = match.board[oppSide].arcane[0];
        if (t.ability !== 'armor') { t.curPower = Math.max(0, t.curPower - 2); inst.curPower += 2; }
      }
      break;
    case 'burn':
      if (match.board[oppSide].vanguard.length) {
        const t = match.board[oppSide].vanguard[0];
        if (t.ability !== 'armor') t.curPower = Math.max(0, t.curPower - 3);
      }
      break;
    case 'fortune':
      LANES.filter((l) => l !== lane).forEach((ln) => {
        match.board[side][ln].forEach((c) => { c.curPower += 2; });
      });
      break;
    case 'reveal':
      myLane.forEach((c) => { if (c !== inst) c.curPower += 3; });
      break;
    case 'forge':
      match.board[side].vanguard.forEach((c) => { c.curPower += 2; });
      break;
    case 'elixir': {
      const weakest = [...LANES].sort((a, b) => lanePower(match.board[side][a]) - lanePower(match.board[side][b]))[0];
      match.board[side][weakest].forEach((c) => { c.curPower += 2; });
      break;
    }
    case 'rally':
      if (lane === 'wild') inst.curPower += 2;
      if (foeLane.length && foeLane[0].ability !== 'armor') foeLane[0].curPower = Math.max(0, foeLane[0].curPower - 2);
      break;
    case 'frost_ring':
      match.board[oppSide].wild.forEach((c) => { if (c.ability !== 'armor') c.curPower = Math.max(0, c.curPower - 3); });
      break;
    case 'quake':
      match.board[oppSide].vanguard.forEach((c) => { if (c.ability !== 'armor') c.curPower = Math.max(0, c.curPower - 3); });
      break;
    case 'sovereign':
      LANES.forEach((ln) => {
        match.board[oppSide][ln].forEach((c) => { if (c.ability !== 'armor') c.curPower = Math.max(0, c.curPower - 2); });
        match.board[side][ln].forEach((c) => { c.curPower += 2; });
      });
      break;
    case 'wisdom':
      LANES.forEach((ln) => { match.board[side][ln].forEach((c) => { c.curPower += 2; }); });
      break;
  }
}

export function playCardTurn(game, match, handIdx, lane) {
  if (!match || match.over) return match;
  if (handIdx < 0 || handIdx >= match.playerHand.length) return match;

  const cardId = match.playerHand.splice(handIdx, 1)[0];
  audio.play('card');
  applyCardToLane(match, 'player', cardId, lane);

  // Smart AI picks best card + lane
  if (match.enemyHand.length > 0) {
    let bestScore = -999;
    let bestIdx = 0;
    let bestLane = 'vanguard';
    match.enemyHand.forEach((cid, idx) => {
      const def = TCG_CARDS[cid];
      LANES.forEach((ln) => {
        const myP = lanePower(match.board.enemy[ln]);
        const pP = lanePower(match.board.player[ln]);
        const matchBonus = def.lane === ln ? 2.5 : 0;
        const contestBonus = pP >= myP && pP - myP < def.power + 3 ? 4 : 0;
        const sc = def.power + matchBonus + contestBonus + Math.random() * 1.5;
        if (sc > bestScore) { bestScore = sc; bestIdx = idx; bestLane = ln; }
      });
    });
    const eCard = match.enemyHand.splice(bestIdx, 1)[0];
    applyCardToLane(match, 'enemy', eCard, bestLane);
  }

  // Draw 1 each
  if (match.playerDeck.length > 0) match.playerHand.push(match.playerDeck.shift());
  if (match.enemyDeck.length > 0) match.enemyHand.push(match.enemyDeck.shift());

  if (match.turn >= match.maxTurns || match.playerHand.length === 0) {
    finishCardMatch(game, match);
  } else {
    match.turn += 1;
  }
  return match;
}

function finishCardMatch(game, match) {
  match.over = true;
  let pWins = 0;
  let eWins = 0;
  let pTotal = 0;
  let eTotal = 0;
  for (const ln of LANES) {
    const pp = lanePower(match.board.player[ln]);
    const ep = lanePower(match.board.enemy[ln]);
    pTotal += pp;
    eTotal += ep;
    if (pp > ep) pWins++;
    else if (ep > pp) eWins++;
  }
  const won = pWins > eWins || (pWins === eWins && pTotal >= eTotal);
  match.winner = won ? 'player' : 'enemy';
  if (won) {
    const gold = match.opponent.rewardGold;
    game.player.gold += gold;
    game.stats.cardWins = (game.stats.cardWins || 0) + 1;
    let msg = `VICTORY (${pWins}-${eWins} lanes, ${pTotal} vs ${eTotal})! +${gold}g`;
    const rCard = match.opponent.rewardCard;
    if (rCard && !game.tcg.collection.includes(rCard)) {
      game.tcg.collection.push(rCard);
      msg += ` & Unlocked Card: ${TCG_CARDS[rCard].name}!`;
    }
    match.log.unshift(msg);
    audio.play('levelup');
    game.saveAuto();
  } else {
    match.log.unshift(`DEFEAT (${pWins}-${eWins} lanes, ${pTotal} vs ${eTotal}). Tweak your deck and rematch!`);
    audio.play('error');
  }
}
