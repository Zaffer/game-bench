import type { WeaponId } from '../config';

export interface AgentObservation {
  screen: string;
  storyCompleted: boolean;
  endingChoice: string;
  biome: string;
  diegeticHint: string;
  players: Array<{
    slot: number;
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    stamina: number;
    energy: number;
    potions: number;
    maxPotions: number;
    weapon: WeaponId;
    state: string;
    kills: number;
  }>;
  activePet: {
    name: string;
    species: string;
    level: number;
    affection: number;
    evolved: boolean;
  } | null;
  inventory: {
    embers: number;
    wood: number;
    iron: number;
    sunberry: number;
    cards: number;
    weapons: WeaponId[];
    runes: string[];
    hearthLevel?: number;
    unlockedRelics?: string[];
    secretsFound?: number;
  };
  story: {
    millPurified: boolean;
    millValvesTurned: number;
    thornwatchReclaimed: boolean;
    barrowUnlocked: boolean;
    barrowBraziersLit: number;
    siegeActive: boolean;
    siegeCleared: boolean;
    vesperDefeated: boolean;
    storyCompleted: boolean;
    endingChoice: string;
    activeRiftMutators?: string[];
  };
  nearbyEnemies: Array<{
    id: string;
    name: string;
    isBoss: boolean;
    x: number;
    y: number;
    hp: number;
    maxHp: number;
    aiState: string;
    submerged?: boolean;
    dist: number;
  }>;
  nearbyInteractables: Array<{
    id: string;
    label: string;
    x: number;
    y: number;
    dist: number;
  }>;
  landmarks: Array<{ id: string; name: string; x: number; y: number }>;
  hazards?: Array<{ kind: string; x: number; y: number; radius: number }>;
  projectiles?: Array<{ x: number; y: number; team: number }>;
  defenseNodes?: Array<{ id: string; label: string; kind: string | null; hp: number; level: number }>;
  cardMatch?: { turn: number; finished: boolean; winner: number | 'draw' | null } | null;
  petBattle?: { turn: number; petHp: number; rivalHp: number; finished: boolean; won: boolean } | null;
  fps: number;
  saveBytes: number;
}

export interface KindlefellAgentAPI {
  version: string;
  getState: () => AgentObservation;
  startGame: () => void;
  setMove: (dx: number, dy: number) => void;
  setAim: (dx: number, dy: number) => void;
  moveTo: (wx: number, wy: number) => void;
  stopMove: () => void;
  action: (act: 'attack' | 'heavy' | 'dash' | 'parry' | 'skill' | 'interact' | 'swap' | 'potion' | 'pet') => void;
  openModal: (modal: string | null) => void;
  chooseEnding: (choice: 'rekindle' | 'cinder_crown') => void;
  addLocalCoopPlayer: () => void;
  startPvpDuel: (champId?: string) => void;
  startBossRush: () => void;
  startCardGame: (difficulty?: 1 | 2 | 3) => void;
}

declare global {
  interface Window {
    KINDLEFELL?: KindlefellAgentAPI;
  }
}
