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

export const PET_ELEMENT_LABEL: Record<'fire' | 'water' | 'lightning' | 'none', string> = {
  fire: 'Flame',
  water: 'Tide',
  lightning: 'Storm',
  none: 'Iron',
};

export const SPECIES_BURST: Record<PetSpecies, { name: string; status: 'burn' | 'soak' | 'shock' | 'stagger'; desc: string }> = {
  fox: { name: 'Ember Nova', status: 'burn', desc: 'Scorches rival + Burn DoT' },
  toad: { name: 'Spore Surge', status: 'soak', desc: 'Drenches rival + self-heals' },
  owl: { name: 'Arc Feather', status: 'shock', desc: 'Pierces Guard + Shock' },
  pup: { name: 'Iron Fang Rush', status: 'stagger', desc: 'Crushes Charge + Stagger' },
};

export interface PetBattleState {
  petId: string;
  petName: string;
  petSpecies: PetSpecies;
  petSprite: string;
  petElement: 'fire' | 'water' | 'lightning' | 'none';
  petElementLabel: string;
  petBurstName: string;
  petHp: number;
  petMaxHp: number;
  petFocus: number; // 0..100, Signature Burst costs 35
  petGuarding: boolean;
  petBuffed: boolean;
  rival: PetBattleRival;
  rivalElementLabel: string;
  rivalBurn: number;
  rivalStaggered: boolean;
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
  if (atk === 'fire' && def === 'lightning') return 1.4;
  // Symmetric elemental triangle resistances!
  if (atk === 'fire' && def === 'water') return 0.76;
  if (atk === 'water' && def === 'lightning') return 0.76;
  if (atk === 'lightning' && def === 'fire') return 0.76;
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
    petSpecies: pet.species,
    petSprite: `pet_${pet.species}${pet.evolved ? '_apex' : ''}_r_0`,
    petElement: meta.element,
    petElementLabel: PET_ELEMENT_LABEL[meta.element],
    petBurstName: SPECIES_BURST[pet.species].name,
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
    rivalElementLabel: PET_ELEMENT_LABEL[pick.element],
    rivalBurn: 0,
    rivalStaggered: false,
    turn: 1,
    log: [`Pip rings the brass bell! ${pet.name} (${PET_ELEMENT_LABEL[meta.element]}) faces ${pick.name} (${PET_ELEMENT_LABEL[pick.element]})!`],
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
    const critChance = Math.max(0.08, Math.min(0.35, 0.12 + (pet.agility - r.agility) * 0.025));
    const isCrit = Math.random() < critChance;
    const dmg = Math.max(6, Math.round((pet.power * 1.15 + pet.agility * 0.45) * buffMult * rivalGuardMult * (isCrit ? 1.45 : 1)));
    r.hp = Math.max(0, r.hp - dmg);
    battle.petFocus = Math.min(100, battle.petFocus + 28);
    battle.lastFlash = 'rival';
    lines.push(`${pet.name} pounces for ${dmg} DMG!${isCrit ? ' ★ AGI CRIT!' : ''} (+28 Focus)`);
  } else if (move === 'element') {
    if (battle.petFocus < 35) {
      lines.push(`Not enough Focus (need 35) — ${pet.name} uses Quick Strike instead!`);
      const dmg = Math.max(5, Math.round(pet.power * 1.0 * rivalGuardMult));
      r.hp = Math.max(0, r.hp - dmg);
      battle.petFocus = Math.min(100, battle.petFocus + 20);
    } else {
      battle.petFocus -= 35;
      const spec = SPECIES_BURST[pet.species];
      const mult = elementalMultiplier(battle.petElement, r.element);
      const pierceGuard = spec.status === 'shock' ? 1.0 : rivalGuardMult;
      const dmg = Math.max(10, Math.round((pet.focus * 1.55 + pet.power * 0.6) * mult * buffMult * pierceGuard));
      r.hp = Math.max(0, r.hp - dmg);
      battle.lastFlash = 'rival';
      const tag = mult > 1.1 ? ' SUPER EFFECTIVE!' : mult < 0.9 ? ' (Resisted)' : '';
      let extra = '';
      if (spec.status === 'burn') {
        battle.rivalBurn = 2;
        extra = ' · Burned!';
      } else if (spec.status === 'soak') {
        const heal = Math.round(battle.petMaxHp * 0.14);
        battle.petHp = Math.min(battle.petMaxHp, battle.petHp + heal);
        extra = ` · +${heal} HP!`;
      } else if (spec.status === 'shock') {
        extra = ' · Pierced Guard!';
      } else if (spec.status === 'stagger' && r.nextIntent === 'heavy') {
        battle.rivalStaggered = true;
        extra = ' · INTERRUPTED CHARGE!';
      }
      lines.push(`${pet.name} unleashes ${spec.name} for ${dmg} DMG!${tag}${extra}`);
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

  // Tick Burn DoT before rival acts!
  if (battle.rivalBurn > 0 && r.hp > 0) {
    battle.rivalBurn--;
    const bd = Math.max(4, Math.round(r.maxHp * 0.08));
    r.hp = Math.max(0, r.hp - bd);
    lines.push(`${r.name} suffers ${bd} Burn damage!`);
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
  }

  // 2. Rival executes its telegraphed move (unless staggered by Iron Fang Rush!)
  if (battle.rivalStaggered) {
    battle.rivalStaggered = false;
    lines.push(`${r.name} is Staggered and loses its turn!`);
  } else if (r.nextIntent === 'guard') {
    const rheal = Math.round(r.maxHp * 0.1);
    r.hp = Math.min(r.maxHp, r.hp + rheal);
    lines.push(`${r.name} held guard and caught its breath (+${rheal} HP).`);
  } else {
    const evadeChance = Math.max(0.04, Math.min(0.26, 0.06 + (pet.agility - r.agility) * 0.022));
    if (!battle.petGuarding && Math.random() < evadeChance) {
      lines.push(`${pet.name} nimbly DODGED ${r.name}’s attack! (High Agility!)`);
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
