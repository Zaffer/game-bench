// SIGIL-BOARD — Final Fantasy VIII Triple Triad-inspired 3x3 tactical frontier card game!
export type CardElement = 'none' | 'fire' | 'water' | 'frost' | 'blight';

export interface SigilCard {
  id: string;
  name: string;
  tier: 1 | 2 | 3 | 4;
  top: number; // 1..10 (10 displays as 'A')
  right: number;
  bottom: number;
  left: number;
  element: CardElement;
  sprite: string;
  distillEmbers: number;
}

export const SIGIL_CARDS: SigilCard[] = [
  { id: 'c_fox', name: 'Ember-Fox', tier: 1, top: 4, right: 5, bottom: 3, left: 4, element: 'fire', sprite: 'pet_fox_r_0', distillEmbers: 10 },
  { id: 'c_toad', name: 'Moss-Toad', tier: 1, top: 3, right: 4, bottom: 5, left: 4, element: 'water', sprite: 'pet_toad_r_0', distillEmbers: 10 },
  { id: 'c_owl', name: 'Lantern-Owl', tier: 1, top: 5, right: 3, bottom: 4, left: 4, element: 'frost', sprite: 'pet_owl_r_0', distillEmbers: 12 },
  { id: 'c_pup', name: 'Cinder-Pup', tier: 1, top: 4, right: 4, bottom: 4, left: 4, element: 'none', sprite: 'pet_pup_r_0', distillEmbers: 10 },
  { id: 'c_stag', name: 'Birch Stag', tier: 1, top: 3, right: 5, bottom: 2, left: 5, element: 'none', sprite: 'wildlife_stag_r_0', distillEmbers: 10 },
  { id: 'c_hound', name: 'Ash-Hound', tier: 1, top: 5, right: 4, bottom: 3, left: 5, element: 'fire', sprite: 'enemy_hound_r_0', distillEmbers: 12 },
  { id: 'c_mire', name: 'Mire-Stalker', tier: 2, top: 4, right: 6, bottom: 6, left: 3, element: 'water', sprite: 'enemy_mire_r_0', distillEmbers: 18 },
  { id: 'c_vanguard', name: 'Vanguard', tier: 2, top: 6, right: 5, bottom: 4, left: 6, element: 'none', sprite: 'enemy_vanguard_r_0', distillEmbers: 18 },
  { id: 'c_flanker', name: 'Flanker', tier: 2, top: 5, right: 7, bottom: 3, left: 5, element: 'none', sprite: 'enemy_flanker_r_0', distillEmbers: 18 },
  { id: 'c_arbalest', name: 'Arbalest', tier: 2, top: 7, right: 4, bottom: 5, left: 4, element: 'fire', sprite: 'enemy_arbalest_r_0', distillEmbers: 18 },
  { id: 'c_acolyte', name: 'Acolyte', tier: 2, top: 5, right: 6, bottom: 6, left: 5, element: 'blight', sprite: 'enemy_acolyte_r_0', distillEmbers: 20 },
  { id: 'c_brute', name: 'Thorn-Brute', tier: 3, top: 7, right: 7, bottom: 5, left: 5, element: 'none', sprite: 'enemy_brute_r_0', distillEmbers: 28 },
  { id: 'c_spectral', name: 'Spectral Knight', tier: 3, top: 6, right: 5, bottom: 7, left: 7, element: 'frost', sprite: 'enemy_spectral_r_0', distillEmbers: 28 },
  { id: 'c_bram', name: 'Smith Bram', tier: 3, top: 7, right: 6, bottom: 7, left: 6, element: 'fire', sprite: 'npc_bram_0', distillEmbers: 30 },
  { id: 'c_matriarch', name: 'Mire-Matriarch', tier: 4, top: 8, right: 7, bottom: 8, left: 6, element: 'water', sprite: 'boss_matriarch_r_0', distillEmbers: 45 },
  { id: 'c_vaelen', name: 'Capt. Vaelen', tier: 4, top: 9, right: 7, bottom: 6, left: 8, element: 'fire', sprite: 'boss_vaelen_r_0', distillEmbers: 45 },
  { id: 'c_revenant', name: 'Barrow King', tier: 4, top: 7, right: 8, bottom: 9, left: 7, element: 'frost', sprite: 'boss_revenant_r_0', distillEmbers: 45 },
  { id: 'c_vesper', name: 'Architect Vesper', tier: 4, top: 10, right: 8, bottom: 7, left: 9, element: 'blight', sprite: 'boss_vesper_r_0', distillEmbers: 65 },
];

export function getCardById(id: string): SigilCard {
  return SIGIL_CARDS.find((c) => c.id === id) ?? SIGIL_CARDS[0];
}

export function formatRank(n: number): string {
  return n >= 10 ? 'A' : String(n);
}

export interface BoardCell {
  card: SigilCard | null;
  owner: 0 | 1 | null; // 0 = Player 1 (Gold/Blue), 1 = Opponent / P2 (Crimson)
  element: CardElement;
  justFlipped?: boolean;
}

export interface CardMatchState {
  board: BoardCell[]; // 9 cells (3x3)
  hands: [SigilCard[], SigilCard[]];
  turn: 0 | 1;
  selectedHandIdx: number;
  mode: 'ai' | 'local2p';
  difficulty: 1 | 2 | 3;
  opponentName: string;
  lastComboText: string;
  finished: boolean;
  winner: 0 | 1 | 'draw' | null;
  rewardCardId?: string;
}

export function createCardMatch(
  playerCollection: string[],
  mode: 'ai' | 'local2p',
  difficulty: 1 | 2 | 3,
  opponentName: string,
  customDeck?: string[]
): CardMatchState {
  // Use player's custom 5-card deck if chosen, filling any open slots with strongest collected cards
  const owned = playerCollection.map(getCardById).sort((a, b) => b.tier - a.tier);
  const p1Hand: SigilCard[] = [];
  if (customDeck && customDeck.length > 0) {
    for (const cid of customDeck.slice(0, 5)) p1Hand.push(getCardById(cid));
  }
  let fillIdx = 0;
  while (p1Hand.length < 5) {
    p1Hand.push(owned[fillIdx % owned.length] ?? SIGIL_CARDS[fillIdx]);
    fillIdx++;
  }

  // Build opponent hand scaled to difficulty
  const pool = SIGIL_CARDS.filter((c) => c.tier <= difficulty + 1);
  const p2Hand: SigilCard[] = [];
  for (let i = 0; i < 5; i++) {
    p2Hand.push(pool[(i * 3 + difficulty * 2) % pool.length]);
  }

  const els: CardElement[] = ['none', 'fire', 'water', 'frost', 'blight'];
  const board: BoardCell[] = Array.from({ length: 9 }, (_, i) => ({
    card: null,
    owner: null,
    element: i % 2 === 0 ? els[(i / 2 + difficulty) % els.length] : 'none',
  }));

  return {
    board,
    hands: [p1Hand, p2Hand],
    turn: 0,
    selectedHandIdx: 0,
    mode,
    difficulty,
    opponentName,
    lastComboText: 'Rules: Directional Rank · SAME · PLUS · Elemental Tile (+1)',
    finished: false,
    winner: null,
  };
}

function effRank(card: SigilCard, cellEl: CardElement, base: number): number {
  if (cellEl !== 'none' && card.element === cellEl) return base + 1;
  return base;
}

export function placeSigilCard(match: CardMatchState, cellIdx: number, handIdx: number): boolean {
  if (match.finished) return false;
  if (cellIdx < 0 || cellIdx >= 9 || match.board[cellIdx].card !== null) return false;
  const hand = match.hands[match.turn];
  if (handIdx < 0 || handIdx >= hand.length) return false;

  const card = hand.splice(handIdx, 1)[0];
  const owner = match.turn;
  for (const c of match.board) c.justFlipped = false;

  match.board[cellIdx].card = card;
  match.board[cellIdx].owner = owner;

  const row = Math.floor(cellIdx / 3);
  const col = cellIdx % 3;
  const neighbors: Array<{ idx: number; myVal: number; theirVal: number }> = [];

  const checkDir = (nr: number, nc: number, mySide: 'top' | 'right' | 'bottom' | 'left', oppSide: 'top' | 'right' | 'bottom' | 'left') => {
    if (nr < 0 || nr > 2 || nc < 0 || nc > 2) return;
    const ni = nr * 3 + nc;
    const nb = match.board[ni];
    if (!nb.card) return;
    neighbors.push({
      idx: ni,
      myVal: effRank(card, match.board[cellIdx].element, card[mySide]),
      theirVal: effRank(nb.card, nb.element, nb.card[oppSide]),
    });
  };

  checkDir(row - 1, col, 'top', 'bottom');
  checkDir(row, col + 1, 'right', 'left');
  checkDir(row + 1, col, 'bottom', 'top');
  checkDir(row, col - 1, 'left', 'right');

  const toFlip = new Set<number>();
  const combos: string[] = [];

  // 1. Standard higher-rank capture
  for (const n of neighbors) {
    if (match.board[n.idx].owner !== owner && n.myVal > n.theirVal) {
      toFlip.add(n.idx);
    }
  }

  // 2. SAME rule (2+ neighbors have equal opposing ranks -> flip those enemy neighbors!)
  const sameMatches = neighbors.filter((n) => n.myVal === n.theirVal);
  if (sameMatches.length >= 2) {
    let flippedAny = false;
    for (const n of sameMatches) {
      if (match.board[n.idx].owner !== owner) {
        toFlip.add(n.idx);
        flippedAny = true;
      }
    }
    if (flippedAny) combos.push('SAME!');
  }

  // 3. PLUS rule (2+ neighbors share identical sum -> flip!)
  const sumMap = new Map<number, typeof neighbors>();
  for (const n of neighbors) {
    const s = n.myVal + n.theirVal;
    const arr = sumMap.get(s) ?? [];
    arr.push(n);
    sumMap.set(s, arr);
  }
  for (const group of sumMap.values()) {
    if (group.length >= 2) {
      let flippedAny = false;
      for (const n of group) {
        if (match.board[n.idx].owner !== owner) {
          toFlip.add(n.idx);
          flippedAny = true;
        }
      }
      if (flippedAny) combos.push('PLUS!');
    }
  }

  for (const fi of toFlip) {
    match.board[fi].owner = owner;
    match.board[fi].justFlipped = true;
  }

  match.lastComboText =
    combos.length > 0
      ? `${combos.join(' + ')} Flipped ${toFlip.size} slate${toFlip.size === 1 ? '' : 's'}!`
      : toFlip.size > 0
        ? `Captured ${toFlip.size} slate${toFlip.size === 1 ? '' : 's'}!`
        : `${card.name} placed.`;

  // Check game end (all 9 cells filled)
  const filled = match.board.every((c) => c.card !== null);
  if (filled) {
    match.finished = true;
    const scores = getCardScores(match);
    if (scores[0] > scores[1]) {
      match.winner = 0;
      const prizePool = SIGIL_CARDS.filter((c) => c.tier <= match.difficulty + 1);
      match.rewardCardId = prizePool[Math.floor(Math.random() * prizePool.length)].id;
    } else if (scores[1] > scores[0]) {
      match.winner = 1;
    } else {
      match.winner = 'draw';
    }
  } else {
    match.turn = owner === 0 ? 1 : 0;
    match.selectedHandIdx = 0;
  }
  return true;
}

export function getCardScores(match: CardMatchState): [number, number] {
  let s0 = match.hands[0].length;
  let s1 = match.hands[1].length;
  for (const c of match.board) {
    if (c.owner === 0) s0++;
    if (c.owner === 1) s1++;
  }
  return [s0, s1];
}

// Tactical AI move evaluator (scores captures + SAME/PLUS combos + corner safety!)
export function computeBestAIMove(match: CardMatchState): { cellIdx: number; handIdx: number } | null {
  const hand = match.hands[1];
  if (hand.length === 0) return null;
  let best = { cellIdx: -1, handIdx: 0, score: -999 };

  for (let cellIdx = 0; cellIdx < 9; cellIdx++) {
    if (match.board[cellIdx].card !== null) continue;
    for (let hi = 0; hi < hand.length; hi++) {
      // Simulate clone placement quickly
      const sim: CardMatchState = {
        ...match,
        board: match.board.map((c) => ({ ...c })),
        hands: [[...match.hands[0]], [...match.hands[1]]],
      };
      const before = getCardScores(sim)[1];
      placeSigilCard(sim, cellIdx, hi);
      const after = getCardScores(sim)[1];
      let score = (after - before) * 10;
      // Elemental bonus & corner preference on higher difficulties
      if (match.difficulty >= 2 && match.board[cellIdx].element === hand[hi].element) score += 2.5;
      if (match.difficulty >= 3 && (cellIdx === 0 || cellIdx === 2 || cellIdx === 6 || cellIdx === 8)) score += 1.5;
      score += Math.random() * (4 - match.difficulty);
      if (score > best.score) best = { cellIdx, handIdx: hi, score };
    }
  }
  return best.cellIdx >= 0 ? { cellIdx: best.cellIdx, handIdx: best.handIdx } : null;
}
