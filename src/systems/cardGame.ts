// SIGIL-BOARD — Complete FFVIII Triple Triad-inspired 3x3 tactical card game
// Includes Directional Capture + SAME + PLUS + COMBO Chain Cascade + Elemental Tile (+1/-1) + Hover Preview!
export type CardElement = 'none' | 'fire' | 'water' | 'frost' | 'blight';

export interface SigilCard {
  id: string;
  name: string;
  tier: 1 | 2 | 3 | 4;
  top: number;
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
  return n >= 10 ? 'A' : String(Math.max(1, n));
}

export function getElementDelta(cardEl: CardElement, cellEl: CardElement): -1 | 0 | 1 {
  if (cellEl === 'none') return 0;
  return cardEl === cellEl ? 1 : -1;
}

export interface BoardCell {
  card: SigilCard | null;
  owner: 0 | 1 | null;
  element: CardElement;
  justFlipped?: boolean;
  flipBadge?: 'SAME' | 'PLUS' | 'COMBO';
}

export interface CardMatchState {
  board: BoardCell[];
  hands: [SigilCard[], SigilCard[]];
  turn: 0 | 1;
  selectedHandIdx: number;
  mode: 'ai' | 'local2p' | 'online_pvp';
  localSide?: 0 | 1;
  awaitingDeckSync?: boolean;
  difficulty: 1 | 2 | 3;
  opponentName: string;
  lastComboText: string;
  lastFlipCount?: number;
  finished: boolean;
  winner: 0 | 1 | 'draw' | null;
  rewardCardId?: string;
  prizeChoices?: string[];
  prizeClaimed?: boolean;
  opponentDeckIds?: string[];
  isSuddenDeath?: boolean;
}

// Themed varied AI decks (zero duplicate twin starter cards!)
const OPPONENT_DECKS: Record<1 | 2 | 3, string[]> = {
  1: ['c_owl', 'c_pup', 'c_stag', 'c_mire', 'c_flanker'],
  2: ['c_vanguard', 'c_arbalest', 'c_acolyte', 'c_brute', 'c_bram'],
  3: ['c_spectral', 'c_matriarch', 'c_vaelen', 'c_revenant', 'c_vesper'],
};

const NAMED_DECKS: Record<string, string[]> = {
  'Pip (Hearth-Kin)': ['c_fox', 'c_toad', 'c_owl', 'c_pup', 'c_stag'],
  'Mira (Mill & Frost)': ['c_toad', 'c_mire', 'c_arbalest', 'c_spectral', 'c_matriarch'],
  'Smith Bram (Iron)': ['c_vanguard', 'c_flanker', 'c_brute', 'c_bram', 'c_vaelen'],
  'Vesper Echo (Master)': ['c_spectral', 'c_matriarch', 'c_vaelen', 'c_revenant', 'c_vesper'],
};

export function createCardMatch(
  playerCollection: string[],
  mode: 'ai' | 'local2p' | 'online_pvp',
  difficulty: 1 | 2 | 3,
  opponentName: string,
  customDeck?: string[],
  isSuddenDeath = false
): CardMatchState {
  const uniqueOwned = Array.from(new Set(playerCollection))
    .map(getCardById)
    .sort((a, b) => b.tier - a.tier);
  const p1Hand: SigilCard[] = [];
  if (customDeck && customDeck.length > 0) {
    for (const cid of customDeck.slice(0, 5)) p1Hand.push(getCardById(cid));
  }
  let fillIdx = 0;
  while (p1Hand.length < 5) {
    p1Hand.push(uniqueOwned[fillIdx % uniqueOwned.length] ?? SIGIL_CARDS[fillIdx]);
    fillIdx++;
  }

  let p2Hand: SigilCard[];
  if (mode === 'local2p' || mode === 'online_pvp') {
    // Fair balanced PvP draft: shuffle P2's 5-card hand from unlocked cards (prioritizing cards not in P1's hand!)
    const p1Ids = new Set(p1Hand.map((c) => c.id));
    const nonOverlap = uniqueOwned.filter((c) => !p1Ids.has(c.id)).sort(() => Math.random() - 0.5);
    const overlap = uniqueOwned.filter((c) => p1Ids.has(c.id)).sort(() => Math.random() - 0.5);
    const shuffled = [...nonOverlap, ...overlap];
    p2Hand = [];
    for (let i = 0; i < 5; i++) {
      p2Hand.push(shuffled[i] ?? SIGIL_CARDS[(i + 5) % SIGIL_CARDS.length]);
    }
  } else {
    const oppList = NAMED_DECKS[opponentName] ?? OPPONENT_DECKS[difficulty];
    p2Hand = oppList.map(getCardById);
  }
  // Randomize 3-4 elemental sigil tiles per match (true Triple Triad board variety!)
  const els: CardElement[] = ['fire', 'water', 'frost', 'blight'];
  const board: BoardCell[] = Array.from({ length: 9 }, () => ({
    card: null,
    owner: null,
    element: 'none' as CardElement,
  }));
  const indices = [0, 1, 2, 3, 4, 5, 6, 7, 8].sort(() => Math.random() - 0.5);
  const elCount = isSuddenDeath ? 5 : 3 + (difficulty >= 2 ? 1 : 0);
  for (let i = 0; i < elCount; i++) {
    board[indices[i]].element = els[i % els.length];
  }

  return {
    board,
    hands: [p1Hand, p2Hand],
    turn: 0,
    selectedHandIdx: 0,
    mode,
    difficulty,
    opponentName,
    lastComboText: isSuddenDeath
      ? '⚡ SUDDEN DEATH! 5 Elemental Tiles · Winner claims +10 Bonus Embers & 1 Prize Slate!'
      : 'Rules: Rank · SAME · PLUS · COMBO Cascade · Elemental (+1 / -1)',
    finished: false,
    winner: null,
    opponentDeckIds: p2Hand.map((c) => c.id),
    isSuddenDeath,
  };
}

function effRank(card: SigilCard, cellEl: CardElement, base: number): number {
  return Math.max(1, base + getElementDelta(card.element, cellEl));
}

function getNeighbors(board: BoardCell[], cellIdx: number) {
  const row = Math.floor(cellIdx / 3);
  const col = cellIdx % 3;
  const res: Array<{ idx: number; mySide: 'top' | 'right' | 'bottom' | 'left'; oppSide: 'top' | 'right' | 'bottom' | 'left' }> = [];
  if (row > 0) res.push({ idx: (row - 1) * 3 + col, mySide: 'top', oppSide: 'bottom' });
  if (col < 2) res.push({ idx: row * 3 + (col + 1), mySide: 'right', oppSide: 'left' });
  if (row < 2) res.push({ idx: (row + 1) * 3 + col, mySide: 'bottom', oppSide: 'top' });
  if (col > 0) res.push({ idx: row * 3 + (col - 1), mySide: 'left', oppSide: 'right' });
  return res.filter((n) => board[n.idx].card !== null);
}

// Simulate & return exact cells captured if placing handIdx onto cellIdx (for live hover preview!)
export function previewCellCaptures(match: CardMatchState, cellIdx: number, handIdx: number): number[] {
  if (match.finished || match.board[cellIdx]?.card !== null) return [];
  const sim: CardMatchState = {
    ...match,
    board: match.board.map((c) => ({ ...c, justFlipped: false })),
    hands: [[...match.hands[0]], [...match.hands[1]]],
  };
  placeSigilCard(sim, cellIdx, handIdx);
  return sim.board.map((c, idx) => (c.justFlipped ? idx : -1)).filter((i) => i >= 0);
}

export function placeSigilCard(match: CardMatchState, cellIdx: number, handIdx: number): boolean {
  if (match.finished) return false;
  if (cellIdx < 0 || cellIdx >= 9 || match.board[cellIdx].card !== null) return false;
  const hand = match.hands[match.turn];
  if (handIdx < 0 || handIdx >= hand.length) return false;

  const card = hand.splice(handIdx, 1)[0];
  const owner = match.turn;
  for (const c of match.board) {
    c.justFlipped = false;
    c.flipBadge = undefined;
  }

  match.board[cellIdx].card = card;
  match.board[cellIdx].owner = owner;

  const neighbors = getNeighbors(match.board, cellIdx).map((n) => {
    const nb = match.board[n.idx];
    return {
      idx: n.idx,
      myVal: effRank(card, match.board[cellIdx].element, card[n.mySide]),
      theirVal: effRank(nb.card!, nb.element, nb.card![n.oppSide]),
    };
  });

  const toFlip = new Set<number>();
  const comboQueue: number[] = [];
  const tags: string[] = [];

  // 1. Standard directional rank capture
  for (const n of neighbors) {
    if (match.board[n.idx].owner !== owner && n.myVal > n.theirVal) toFlip.add(n.idx);
  }

  // 2. SAME rule (triggers COMBO cascade!)
  const sameMatches = neighbors.filter((n) => n.myVal === n.theirVal);
  if (sameMatches.length >= 2) {
    let any = false;
    for (const n of sameMatches) {
      if (match.board[n.idx].owner !== owner) {
        toFlip.add(n.idx);
        comboQueue.push(n.idx);
        match.board[n.idx].flipBadge = 'SAME';
        any = true;
      }
    }
    if (any) tags.push('SAME!');
  }

  // 3. PLUS rule (triggers COMBO cascade!)
  const sumMap = new Map<number, typeof neighbors>();
  for (const n of neighbors) {
    const s = n.myVal + n.theirVal;
    const arr = sumMap.get(s) ?? [];
    arr.push(n);
    sumMap.set(s, arr);
  }
  for (const group of sumMap.values()) {
    if (group.length >= 2) {
      let any = false;
      for (const n of group) {
        if (match.board[n.idx].owner !== owner) {
          toFlip.add(n.idx);
          comboQueue.push(n.idx);
          match.board[n.idx].flipBadge = 'PLUS';
          any = true;
        }
      }
      if (any) tags.push('PLUS!');
    }
  }

  for (const fi of toFlip) {
    match.board[fi].owner = owner;
    match.board[fi].justFlipped = true;
  }

  // 4. FFVIII COMBO CHAIN CASCADE (cards flipped by SAME/PLUS capture their weaker adjacent enemy cards!)
  let comboFlips = 0;
  const visited = new Set<number>(comboQueue);
  while (comboQueue.length > 0) {
    const curIdx = comboQueue.shift()!;
    const curCell = match.board[curIdx];
    if (!curCell.card) continue;
    for (const nbInfo of getNeighbors(match.board, curIdx)) {
      const nbCell = match.board[nbInfo.idx];
      if (!nbCell.card || nbCell.owner === owner) continue;
      const vMine = effRank(curCell.card, curCell.element, curCell.card[nbInfo.mySide]);
      const vTheirs = effRank(nbCell.card, nbCell.element, nbCell.card[nbInfo.oppSide]);
      if (vMine > vTheirs) {
        nbCell.owner = owner;
        nbCell.justFlipped = true;
        nbCell.flipBadge = 'COMBO';
        toFlip.add(nbInfo.idx);
        comboFlips++;
        if (!visited.has(nbInfo.idx)) {
          visited.add(nbInfo.idx);
          comboQueue.push(nbInfo.idx);
        }
      }
    }
  }
  if (comboFlips > 0) tags.push(`COMBO ×${comboFlips}!`);

  match.lastFlipCount = toFlip.size;
  const actorName = owner === (match.localSide ?? 0) ? 'You' : match.opponentName;
  match.lastComboText =
    tags.length > 0
      ? `${tags.join(' ')} ${actorName} flipped ${toFlip.size} slate${toFlip.size === 1 ? '' : 's'}!`
      : toFlip.size > 0
        ? `${actorName} captured ${toFlip.size} slate${toFlip.size === 1 ? '' : 's'}!`
        : `${actorName} placed ${card.name}.`;

  const filled = match.board.every((c) => c.card !== null);
  if (filled) {
    match.finished = true;
    const scores = getCardScores(match);
    if (scores[0] > scores[1]) {
      match.winner = 0;
      // True FFVIII Triple Triad Spoils: player hand-picks 1 prize slate straight from the defeated opponent's deck!
      const oppIds = match.opponentDeckIds && match.opponentDeckIds.length > 0 ? match.opponentDeckIds : OPPONENT_DECKS[match.difficulty];
      match.prizeChoices = Array.from(new Set(oppIds));
      match.prizeClaimed = false;
      match.rewardCardId = undefined;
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

export function computeBestAIMove(match: CardMatchState): { cellIdx: number; handIdx: number } | null {
  const hand = match.hands[1];
  if (hand.length === 0) return null;
  let best = { cellIdx: -1, handIdx: 0, score: -9999 };
  const useLookahead = match.difficulty >= 2;

  for (let cellIdx = 0; cellIdx < 9; cellIdx++) {
    if (match.board[cellIdx].card !== null) continue;
    for (let hi = 0; hi < hand.length; hi++) {
      const sim: CardMatchState = {
        ...match,
        board: match.board.map((c) => ({ ...c })),
        hands: [[...match.hands[0]], [...match.hands[1]]],
      };
      placeSigilCard(sim, cellIdx, hi);
      const [s0, s1] = getCardScores(sim);
      let score = (s1 - s0) * 10;
      score += getElementDelta(hand[hi].element, match.board[cellIdx].element) * 2.5;
      if (cellIdx === 0 || cellIdx === 2 || cellIdx === 6 || cellIdx === 8) score += 1.2;

      // 2-Ply Alpha-Beta Lookahead for Veteran & Master opponents (avoids exposing weak edges to SAME/PLUS/COMBO!)
      if (useLookahead && !sim.finished && sim.hands[0].length > 0) {
        let worstReply = 9999;
        for (let rCell = 0; rCell < 9; rCell++) {
          if (sim.board[rCell].card !== null) continue;
          for (let rHi = 0; rHi < sim.hands[0].length; rHi++) {
            const sim2: CardMatchState = {
              ...sim,
              board: sim.board.map((c) => ({ ...c })),
              hands: [[...sim.hands[0]], [...sim.hands[1]]],
            };
            placeSigilCard(sim2, rCell, rHi);
            const [r0, r1] = getCardScores(sim2);
            const val = (r1 - r0) * 10;
            if (val < worstReply) worstReply = val;
            if (score * 0.35 + worstReply * 0.65 <= best.score - 0.5) break; // Sound alpha-beta prune!
          }
          if (score * 0.35 + worstReply * 0.65 <= best.score - 0.5) break;
        }
        if (worstReply < 9999) score = score * 0.35 + worstReply * 0.65;
      }

      score += Math.random() * (match.difficulty === 1 ? 3.5 : match.difficulty === 2 ? 0.9 : 0.15);
      if (score > best.score) best = { cellIdx, handIdx: hi, score };
    }
  }
  return best.cellIdx >= 0 ? { cellIdx: best.cellIdx, handIdx: best.handIdx } : null;
}
