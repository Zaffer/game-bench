import { grantPetXp, PET_META } from './pets';
import type { PetEntity, PetSpecies } from './types';

export type PetMoveKind = 'strike' | 'element' | 'guard' | 'cheer';

export interface PetBattleRival {
  name: string;
  species: PetSpecies;
  evolved: boolean;
  sprite: string;
  element: 'fire' | 'water' | 'lightning' | 'none';
  hp: number;
  maxHp: number;
  power: number;
  agility: number;
  nextIntent: 'strike' | 'heavy' | 'guard';
}

export interface PetBattleState {
  petId: string;
  petName: string;
  petSprite: string;
  petElement: 'fire' | 'water' | 'lightning' | 'none';
  petHp: number;
  petMaxHp: number;
  petFocus: number; // 0..100, Elemental Burst costs 35
  petGuarding: boolean;
  petBuffed: boolean;
  rival: PetBattleRival;
  turn: number;
  log: string[];
  lastFlash: 'none' | 'pet' | 'rival';
  finished: boolean;
  won: boolean;
  rewardSummary: string;
}

const RIVALS: Array<{ name: string; species: PetSpecies; element: PetBattleRival['element']; evolved?: boolean }> = [
  { name: 'Wild Ember-Kit', species: 'fox', element: 'fire' },
  { name: 'Mire-Spore Toad', species: 'toad', element: 'water' },
  { name: 'Crag Lantern-Owl', species: 'owl', element: 'lightning' },
  { name: 'Ironback Pup', species: 'pup', element: 'none' },
  { name: 'Apex Solar Vixen', species: 'fox', element: 'fire', evolved: true },
];

function elementalMultiplier(
  atk: 'fire' | 'water' | 'lightning' | 'none',
  def: 'fire' | 'water' | 'lightning' | 'none'
): number {
  if (atk === 'water' && def === 'fire') return 1.45;
  if (atk === 'lightning' && def === 'water') return 1.45;
  if (atk === 'fire' && def === 'lightning') return 1.35;
  if (atk === 'fire' && def === 'water') return 0.78;
  return 1.0;
}

export function createPetBattle(pet: PetEntity): PetBattleState {
  const meta = PET_META[pet.species];
  const pool = pet.level >= 3 ? RIVALS : RIVALS.slice(0, 4);
  const pick = pool[Math.floor(Math.random() * pool.length)];
  const petMaxHp = 58 + pet.level * 14 + Math.round(pet.power * 1.4 + pet.focus * 0.8);
  const rivalMaxHp = 54 + pet.level * 13 + (pick.evolved ? 28 : 0);

  return {
    petId: pet.id,
    petName: pet.name,
    petSprite: `pet_${pet.species}${pet.evolved ? '_apex' : ''}_r_0`,
    petElement: meta.element,
    petHp: petMaxHp,
    petMaxHp,
    petFocus: 50,
    petGuarding: false,
    petBuffed: false,
    rival: {
      name: pick.name,
      species: pick.species,
      evolved: Boolean(pick.evolved),
      sprite: `pet_${pick.species}${pick.evolved ? '_apex' : ''}_l_0`,
      element: pick.element,
      hp: rivalMaxHp,
      maxHp: rivalMaxHp,
      power: 10 + pet.level * 3 + (pick.evolved ? 6 : 0),
      agility: 10 + pet.level * 2,
      nextIntent: 'strike',
    },
    turn: 1,
    log: [`Pip rings the brass bell! ${pet.name} faces ${pick.name}!`],
    lastFlash: 'none',
    finished: false,
    won: false,
    rewardSummary: '',
  };
}

export function executePetBattleMove(
  battle: PetBattleState,
  pet: PetEntity,
  move: PetMoveKind
): { embersEarned: number } {
  if (battle.finished) return { embersEarned: 0 };
  battle.petGuarding = false;
  const r = battle.rival;
  const lines: string[] = [];

  // 1. Player Hearth-Kin executes chosen command!
  const buffMult = battle.petBuffed ? 1.4 : 1.0;
  battle.petBuffed = false;
  const rivalGuardMult = r.nextIntent === 'guard' ? 0.5 : 1.0;

  if (move === 'strike') {
    const dmg = Math.max(6, Math.round((pet.power * 1.15 + pet.agility * 0.45) * buffMult * rivalGuardMult));
    r.hp = Math.max(0, r.hp - dmg);
    battle.petFocus = Math.min(100, battle.petFocus + 28);
    battle.lastFlash = 'rival';
    lines.push(`${pet.name} pounces for ${dmg} DMG! (+28 Focus)`);
  } else if (move === 'element') {
    if (battle.petFocus < 35) {
      lines.push(`Not enough Focus (need 35) — ${pet.name} uses Quick Strike instead!`);
      const dmg = Math.max(5, Math.round(pet.power * 1.0 * rivalGuardMult));
      r.hp = Math.max(0, r.hp - dmg);
      battle.petFocus = Math.min(100, battle.petFocus + 20);
    } else {
      battle.petFocus -= 35;
      const mult = elementalMultiplier(battle.petElement, r.element);
      const dmg = Math.max(10, Math.round((pet.focus * 1.55 + pet.power * 0.6) * mult * buffMult * rivalGuardMult));
      r.hp = Math.max(0, r.hp - dmg);
      battle.lastFlash = 'rival';
      const tag = mult > 1.1 ? ' SUPER EFFECTIVE!' : mult < 0.9 ? ' (Resisted)' : '';
      lines.push(`${pet.name} unleashes ${battle.petElement.toUpperCase()} BURST for ${dmg} DMG!${tag}`);
    }
  } else if (move === 'guard') {
    battle.petGuarding = true;
    battle.petFocus = Math.min(100, battle.petFocus + 35);
    const heal = Math.round(battle.petMaxHp * 0.14);
    battle.petHp = Math.min(battle.petMaxHp, battle.petHp + heal);
    lines.push(`${pet.name} braces in Bristle Guard! (+${heal} HP, +35 Focus, -65% incoming DMG)`);
  } else if (move === 'cheer') {
    battle.petBuffed = true;
    const heal = Math.round(battle.petMaxHp * 0.22);
    battle.petHp = Math.min(battle.petMaxHp, battle.petHp + heal);
    lines.push(`You cheer warmly! ${pet.name} heals +${heal} HP & empowers its next attack (+40%)!`);
  }

  // Check Victory!
  if (r.hp <= 0) {
    battle.finished = true;
    battle.won = true;
    const evolved = grantPetXp(pet, 42, 14);
    battle.rewardSummary =
      evolved && pet.evolved
        ? `★ VICTORY! ${pet.name} EVOLVED into ${PET_META[pet.species].apexTitle}! (+18 Embers)`
        : `★ VICTORY! ${pet.name} gained +42 XP, +14♥ Affection & +18 Embers!`;
    battle.log = [...lines, battle.rewardSummary];
    return { embersEarned: 18 };
  }

  // 2. Rival executes its telegraphed move!
  if (r.nextIntent === 'guard') {
    const rheal = Math.round(r.maxHp * 0.1);
    r.hp = Math.min(r.maxHp, r.hp + rheal);
    lines.push(`${r.name} held guard and caught its breath (+${rheal} HP).`);
  } else {
    const raw = r.nextIntent === 'heavy' ? r.power * 1.55 : r.power * 1.0;
    const guardCut = battle.petGuarding ? 0.35 : 1.0;
    const incoming = Math.max(3, Math.round(raw * guardCut));
    battle.petHp = Math.max(0, battle.petHp - incoming);
    battle.lastFlash = 'pet';
    lines.push(
      r.nextIntent === 'heavy'
        ? `${r.name} lunges with a HEAVY CHARGE for ${incoming} DMG!${battle.petGuarding ? ' (Blocked!)' : ''}`
        : `${r.name} strikes back for ${incoming} DMG!`
    );
  }

  // Check Defeat
  if (battle.petHp <= 0) {
    battle.finished = true;
    battle.won = false;
    grantPetXp(pet, 18, 5);
    battle.rewardSummary = `${pet.name} gave it all! (+18 XP, +5♥, +5 Embers) — Guard during Heavy Charges!`;
    battle.log = [...lines, battle.rewardSummary];
    return { embersEarned: 5 };
  }

  // Telegraph rival's next intent clearly so players can counter strategically!
  battle.turn++;
  const roll = Math.random();
  r.nextIntent = roll < 0.34 ? 'heavy' : roll < 0.56 ? 'guard' : 'strike';
  battle.log = lines.slice(-3);
  return { embersEarned: 0 };
}
