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
  petHpMap: Record<string, number>;
  petAgility: number;
  petFocus: number; // 0..100, Signature Burst costs 35
  petGuarding: boolean;
  petBuffed: boolean;
  cupTier: 1 | 2 | 3;
  cupName: string;
  bout: number;
  totalBouts: number;
  awaitingNextBout?: boolean;
  awaitingForcedSwitch?: boolean;
  rivalFocus: number;
  rival: PetBattleRival;
  rivalElementLabel: string;
  rivalBurn: number;
  rivalDrench?: number;
  rivalShock?: number;
  rivalStaggered: boolean;
  turn: number;
  log: string[];
  lastFlash: 'none' | 'pet' | 'rival';
  finished: boolean;
  won: boolean;
  rewardSummary: string;
  participatedPetIds?: string[];
}

const CUP_TIERS: Record<
  1 | 2 | 3,
  { name: string; bouts: number; hpBonus: number; powBonus: number; agiBonus: number; rewardEmbers: number }
> = {
  1: { name: 'Bronze Meadow Cup', bouts: 2, hpBonus: 0, powBonus: 0, agiBonus: 0, rewardEmbers: 22 },
  2: { name: 'Silver Bastion Cup', bouts: 2, hpBonus: 26, powBonus: 4, agiBonus: 3, rewardEmbers: 36 },
  3: { name: 'Gold Hearth Championship', bouts: 3, hpBonus: 54, powBonus: 8, agiBonus: 6, rewardEmbers: 58 },
};

function buildCupRival(cupTier: 1 | 2 | 3, bout: number, excludeSpecies?: PetSpecies): PetBattleRival {
  const cup = CUP_TIERS[cupTier];
  const basePool = cupTier === 3 ? RIVALS.slice(1) : cupTier === 2 ? RIVALS : RIVALS.slice(0, 4);
  const filtered = excludeSpecies ? basePool.filter((x) => x.species !== excludeSpecies) : basePool;
  const pick = (filtered.length > 0 ? filtered : basePool)[Math.floor(Math.random() * (filtered.length || basePool.length))];
  const tierLevel = (cupTier === 1 ? 1 : cupTier === 2 ? 3 : 5) + (bout - 1);
  const evolved = Boolean(pick.evolved || cupTier === 3 || bout >= 3);
  const rivalMaxHp = 54 + tierLevel * 13 + (evolved ? 20 : 0) + cup.hpBonus;
  const rivalAgi = 9 + tierLevel * 2 + cup.agiBonus;
  return {
    name: bout === cup.bouts ? `Finalist ${pick.name}` : pick.name,
    species: pick.species,
    evolved,
    sprite: `pet_${pick.species}${evolved ? '_apex' : ''}_l_0`,
    element: pick.element,
    hp: rivalMaxHp,
    maxHp: rivalMaxHp,
    power: 10 + tierLevel * 3 + (evolved ? 4 : 0) + cup.powBonus,
    agility: rivalAgi,
    nextIntent: 'strike',
  };
}

export function advancePetCupBout(battle: PetBattleState, pet: PetEntity, benchPets: PetEntity[] = []): void {
  if (!battle.awaitingNextBout) return;
  battle.bout++;
  battle.awaitingNextBout = false;
  // Heal active fighter + living bench companions (+35% of each pet's OWN true maxHp) between Cup Bouts!
  const recover = Math.round(battle.petMaxHp * 0.35);
  battle.petHp = Math.min(battle.petMaxHp, battle.petHp + recover);
  battle.petHpMap[battle.petId] = battle.petHp;
  for (const bp of benchPets) {
    if (!bp.unlocked || bp.id === battle.petId) continue;
    const prev = battle.petHpMap[bp.id];
    if (prev !== undefined && prev > 0) {
      const bMax = 58 + bp.level * 14 + Math.round(bp.power * 1.4 + bp.focus * 0.8);
      battle.petHpMap[bp.id] = Math.min(bMax, prev + Math.round(bMax * 0.35));
    }
  }
  battle.petFocus = Math.min(100, battle.petFocus + 25);
  battle.rival = buildCupRival(battle.cupTier, battle.bout, battle.rival.species);
  battle.rivalElementLabel = PET_ELEMENT_LABEL[battle.rival.element];
  battle.rivalFocus = 25;
  battle.rivalBurn = 0;
  battle.rivalDrench = 0;
  battle.rivalShock = 0;
  battle.rivalStaggered = false;
  battle.turn = 1;
  battle.log = [
    `Bout ${battle.bout}/${battle.totalBouts}! ${pet.name} catches breath (+${recover} HP) as ${battle.rival.name} (${battle.rivalElementLabel}, AGI ${battle.rival.agility}) enters the ring!`,
  ];
}

export function switchPetBattleFighter(
  battle: PetBattleState,
  nextPet: PetEntity,
  benchPets: PetEntity[] = []
): { embersEarned: number } {
  if (battle.finished || battle.petId === nextPet.id) return { embersEarned: 0 };
  const meta = PET_META[nextPet.species];
  // Save outgoing pet's exact HP independently & restore incoming pet's own HP (ZERO shared-HP bug!)
  battle.petHpMap[battle.petId] = battle.petHp;
  const newMaxHp = 58 + nextPet.level * 14 + Math.round(nextPet.power * 1.4 + nextPet.focus * 0.8);
  const incomingHp = battle.petHpMap[nextPet.id] !== undefined ? battle.petHpMap[nextPet.id] : newMaxHp;
  if (incomingHp <= 0) return { embersEarned: 0 };
  battle.petId = nextPet.id;
  battle.petName = nextPet.name;
  battle.petSpecies = nextPet.species;
  battle.petSprite = `pet_${nextPet.species}${nextPet.evolved ? '_apex' : ''}_r_0`;
  battle.petElement = meta.element;
  battle.petElementLabel = PET_ELEMENT_LABEL[meta.element];
  battle.petBurstName = nextPet.evolved ? `Apex ${SPECIES_BURST[nextPet.species].name}` : SPECIES_BURST[nextPet.species].name;
  battle.petMaxHp = newMaxHp;
  battle.petHp = Math.min(newMaxHp, incomingHp);
  battle.petHpMap[nextPet.id] = battle.petHp;
  if (!battle.participatedPetIds) battle.participatedPetIds = [battle.petId];
  if (!battle.participatedPetIds.includes(nextPet.id)) battle.participatedPetIds.push(nextPet.id);
  battle.petAgility = nextPet.agility;
  battle.petGuarding = false;
  if (battle.awaitingForcedSwitch) {
    // Forced replacement after a faint is FREE — new Hearth-Kin enters cleanly ready for the next turn!
    battle.awaitingForcedSwitch = false;
    battle.petFocus = Math.max(40, battle.petFocus);
    battle.turn++;
    battle.log = [`🐾 ${nextPet.name} (${PET_ELEMENT_LABEL[meta.element]}, HP ${battle.petHp}/${newMaxHp}) leaps into the Ring!`];
    return { embersEarned: 0 };
  }
  // Voluntary Tag-Switch consumes the turn (ZERO infinite Focus farming!) — rival immediately takes its telegraphed turn!
  const lines = [`★ Tagged in ${nextPet.name} (${PET_ELEMENT_LABEL[meta.element]}, HP ${battle.petHp}/${newMaxHp})!`];
  return resolveRivalAndTurnEnd(battle, nextPet, lines, false, benchPets);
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

export function createPetBattle(pet: PetEntity, cupTier: 1 | 2 | 3 = 1): PetBattleState {
  const meta = PET_META[pet.species];
  const cup = CUP_TIERS[cupTier];
  const petMaxHp = 58 + pet.level * 14 + Math.round(pet.power * 1.4 + pet.focus * 0.8);
  const rival = buildCupRival(cupTier, 1);
  const faster = pet.agility >= rival.agility;

  return {
    petId: pet.id,
    petName: pet.name,
    petSpecies: pet.species,
    petSprite: `pet_${pet.species}${pet.evolved ? '_apex' : ''}_r_0`,
    petElement: meta.element,
    petElementLabel: PET_ELEMENT_LABEL[meta.element],
    petBurstName: pet.evolved ? `Apex ${SPECIES_BURST[pet.species].name}` : SPECIES_BURST[pet.species].name,
    petHp: petMaxHp,
    petMaxHp,
    petHpMap: { [pet.id]: petMaxHp },
    petAgility: pet.agility,
    petFocus: 50,
    petGuarding: false,
    petBuffed: false,
    cupTier,
    cupName: cup.name,
    bout: 1,
    totalBouts: cup.bouts,
    awaitingNextBout: false,
    rivalFocus: 25,
    rival,
    rivalElementLabel: PET_ELEMENT_LABEL[rival.element],
    rivalBurn: 0,
    rivalStaggered: false,
    turn: 1,
    log: [
      `${cup.name} (Bout 1/${cup.bouts})! ${pet.name} (${PET_ELEMENT_LABEL[meta.element]}, AGI ${pet.agility}) vs ${rival.name} (${PET_ELEMENT_LABEL[rival.element]}, AGI ${rival.agility}) — ${faster ? `${pet.name} holds Initiative!` : `${rival.name} is faster!`}`,
    ],
    lastFlash: 'none',
    finished: false,
    won: false,
    rewardSummary: '',
    participatedPetIds: [pet.id],
  };
}

export function executePetBattleMove(
  battle: PetBattleState,
  pet: PetEntity,
  move: PetMoveKind,
  benchPets: PetEntity[] = []
): { embersEarned: number } {
  if (battle.finished || battle.awaitingForcedSwitch || battle.awaitingNextBout) return { embersEarned: 0 };
  battle.petGuarding = move === 'guard';
  const r = battle.rival;
  const lines: string[] = [];

  // REAL Agility-Based Turn Initiative!
  // Guard & Cinder-Hound Pup's Iron Fang Charge-Interrupt ALWAYS gain Priority Initiative so slower Pups can interrupt Heavy Charges!
  const pupChargeInterrupt = pet.species === 'pup' && move === 'element' && battle.petFocus >= 35 && r.nextIntent === 'heavy';
  const rivalGoesFirst = r.agility > pet.agility && move !== 'guard' && !pupChargeInterrupt && !battle.rivalStaggered;
  if (rivalGoesFirst) {
    lines.push(`⚡ ${r.name} (AGI ${r.agility}) strikes first!`);
    const ko = executeRivalTurn(battle, pet, lines, benchPets);
    if (ko) return ko;
    // If active pet fainted and a bench companion auto-tagged in, still tick Rival status debuffs & re-roll intent cleanly!
    if (battle.petId !== pet.id) {
      if (!battle.participatedPetIds) battle.participatedPetIds = [pet.id];
      if (!battle.participatedPetIds.includes(battle.petId)) battle.participatedPetIds.push(battle.petId);
      if (battle.rivalBurn > 0 && r.hp > 0) {
        const burnDmg = Math.max(4, Math.round(r.maxHp * 0.08));
        r.hp = Math.max(0, r.hp - burnDmg);
        battle.rivalBurn--;
        lines.push(`🔥 ${r.name} takes ${burnDmg} Burn damage!`);
        if (r.hp <= 0) {
          const cupReward = battle.cupTier === 3 ? 50 : battle.cupTier === 2 ? 32 : 20;
          const cupXp = battle.cupTier === 3 ? 85 : battle.cupTier === 2 ? 55 : 35;
          const activeFighter = benchPets.find((p) => p.id === battle.petId) ?? pet;
          if (battle.bout < battle.totalBouts) {
            battle.awaitingNextBout = true;
            grantPetXp(activeFighter, Math.round(cupXp * 0.5), 6);
            battle.log = [...lines, `★ BOUT ${battle.bout}/${battle.totalBouts} CLEARED! Advance to the next Cup Challenger!`];
            return { embersEarned: 8 };
          }
          battle.finished = true;
          battle.won = true;
          const evolved = grantPetXp(activeFighter, cupXp, 14);
          for (const ally of benchPets) {
            if (ally.id !== activeFighter.id && battle.participatedPetIds?.includes(ally.id)) {
              grantPetXp(ally, Math.round(cupXp * 0.65), 8);
              ally.drillsThisLevel = 0;
            }
          }
          battle.rewardSummary =
            evolved && activeFighter.evolved
              ? `🏆 ${battle.cupName.toUpperCase()} CHAMPION! ${activeFighter.name} EVOLVED into ${PET_META[activeFighter.species].apexTitle}! (+${cupReward}🔥)`
              : `🏆 ${battle.cupName.toUpperCase()} CHAMPION! ${activeFighter.name} gained +${cupXp} XP, +14♥ & +${cupReward} Embers!`;
          battle.log = [...lines, battle.rewardSummary];
          return { embersEarned: cupReward };
        }
      }
      if ((battle.rivalDrench ?? 0) > 0) battle.rivalDrench = Math.max(0, (battle.rivalDrench ?? 0) - 1);
      if ((battle.rivalShock ?? 0) > 0) battle.rivalShock = Math.max(0, (battle.rivalShock ?? 0) - 1);
      const rivalBurstReady = (battle.rivalFocus ?? 0) >= 35;
      r.nextIntent = rivalBurstReady && Math.random() < 0.4 ? 'heavy' : Math.random() < 0.35 ? 'guard' : 'strike';
      battle.turn++;
      battle.log = lines.slice(-3);
      return { embersEarned: 0 };
    }
  }

  // Player Hearth-Kin executes chosen command!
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
        battle.rivalDrench = 2;
        extra = ` · Drenched (-20% ATK) & +${heal} HP!`;
      } else if (spec.status === 'shock') {
        battle.rivalShock = 2;
        battle.rivalFocus = Math.max(0, (battle.rivalFocus ?? 25) - 15);
        extra = ' · Pierced Guard & Shocked (-15 FOC)!';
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

  // Check Bout / Cup Victory!
  const cupReward = CUP_TIERS[battle.cupTier ?? 1].rewardEmbers;
  const cupXp = 42 + ((battle.cupTier ?? 1) - 1) * 14;
  if (r.hp <= 0) {
    if (battle.bout < battle.totalBouts) {
      battle.awaitingNextBout = true;
      grantPetXp(pet, Math.round(cupXp * 0.5), 6);
      battle.log = [...lines, `★ BOUT ${battle.bout}/${battle.totalBouts} CLEARED! Advance to the next Cup Challenger!`];
      return { embersEarned: 8 };
    }
    battle.finished = true;
    battle.won = true;
    const evolved = grantPetXp(pet, cupXp, 14);
    // Share Cup XP & affection (65%) with every tagged-in teammate who fought in this Cup!
    for (const bp of benchPets) {
      if (bp.id !== pet.id && battle.participatedPetIds?.includes(bp.id)) {
        grantPetXp(bp, Math.round(cupXp * 0.65), 8);
      }
    }
    battle.rewardSummary =
      evolved && pet.evolved
        ? `🏆 ${battle.cupName.toUpperCase()} CHAMPION! ${pet.name} EVOLVED into ${PET_META[pet.species].apexTitle}! (+${cupReward}🔥)`
        : `🏆 ${battle.cupName.toUpperCase()} CHAMPION! ${pet.name} gained +${cupXp} XP, +14♥ & +${cupReward} Embers!`;
    battle.log = [...lines, battle.rewardSummary];
    return { embersEarned: cupReward };
  }

  return resolveRivalAndTurnEnd(battle, pet, lines, rivalGoesFirst, benchPets);
}

function executeRivalTurn(
  battle: PetBattleState,
  pet: PetEntity,
  lines: string[],
  benchPets: PetEntity[] = []
): { embersEarned: number } | null {
  const r = battle.rival;
  if (battle.rivalStaggered) {
    battle.rivalStaggered = false;
    lines.push(`${r.name} is Staggered and loses its turn!`);
  } else if (r.nextIntent === 'guard') {
    const rheal = Math.round(r.maxHp * 0.1);
    r.hp = Math.min(r.maxHp, r.hp + rheal);
    battle.rivalFocus = Math.min(100, (battle.rivalFocus ?? 25) + 30);
    lines.push(`${r.name} held guard and caught its breath (+${rheal} HP).`);
  } else {
    if (r.nextIntent === 'heavy') battle.rivalFocus = Math.max(0, (battle.rivalFocus ?? 25) - 35);
    else battle.rivalFocus = Math.min(100, (battle.rivalFocus ?? 25) + 25);
    const evadeChance = Math.max(0.04, Math.min(0.26, 0.06 + (pet.agility - r.agility) * 0.022));
    if (!battle.petGuarding && Math.random() < evadeChance) {
      lines.push(`${pet.name} nimbly DODGED ${r.name}’s attack! (High Agility!)`);
    } else {
      const rElMult = r.nextIntent === 'heavy' ? elementalMultiplier(r.element, battle.petElement) : 1.0;
      const debuffMult = ((battle.rivalDrench ?? 0) > 0 ? 0.8 : 1.0) * ((battle.rivalShock ?? 0) > 0 ? 0.85 : 1.0);
      const raw = (r.nextIntent === 'heavy' ? r.power * 1.5 : r.power * 1.0) * rElMult * debuffMult;
      const guardCut = battle.petGuarding ? 0.35 : 1.0;
      const incoming = Math.max(3, Math.round(raw * guardCut));
      battle.petHp = Math.max(0, battle.petHp - incoming);
      battle.lastFlash = 'pet';
      const rSpec = SPECIES_BURST[r.species].name;
      lines.push(
        r.nextIntent === 'heavy'
          ? `${r.name} unleashes ${rSpec} for ${incoming} DMG!${rElMult > 1.1 ? ' (Super Effective!)' : ''}${battle.petGuarding ? ' (Blocked!)' : ''}`
          : `${r.name} strikes back for ${incoming} DMG!`
      );
    }
  }
  if (battle.petHp <= 0) {
    battle.petHpMap[pet.id] = 0;
    // Check ALL living unlocked bench Hearth-Kin!
    const livingBackups = benchPets.filter((b) => {
      if (!b.unlocked || b.id === pet.id) return false;
      const bMax = 58 + b.level * 14 + Math.round(b.power * 1.4 + b.focus * 0.8);
      const bHp = battle.petHpMap[b.id] !== undefined ? battle.petHpMap[b.id] : bMax;
      return bHp > 0;
    });
    if (livingBackups.length >= 2) {
      // Tactical Player Agency: 2+ bench companions alive -> let player choose their elemental counter!
      battle.awaitingForcedSwitch = true;
      battle.log = [...lines, `💔 ${pet.name} fainted! Choose your next Hearth-Kin to send into the Ring!`].slice(-3);
      return { embersEarned: 0 };
    }
    const backup = livingBackups[0];
    if (backup) {
      const bMeta = PET_META[backup.species];
      const bMax = 58 + backup.level * 14 + Math.round(backup.power * 1.4 + backup.focus * 0.8);
      const bHp = battle.petHpMap[backup.id] !== undefined ? battle.petHpMap[backup.id] : bMax;
      battle.petId = backup.id;
      battle.petName = backup.name;
      battle.petSpecies = backup.species;
      battle.petSprite = `pet_${backup.species}${backup.evolved ? '_apex' : ''}_r_0`;
      battle.petElement = bMeta.element;
      battle.petElementLabel = PET_ELEMENT_LABEL[bMeta.element];
      battle.petBurstName = backup.evolved ? `Apex ${SPECIES_BURST[backup.species].name}` : SPECIES_BURST[backup.species].name;
      battle.petMaxHp = bMax;
      battle.petHp = Math.min(bMax, bHp);
      battle.petHpMap[backup.id] = battle.petHp;
      battle.petAgility = backup.agility;
      battle.petFocus = Math.max(40, battle.petFocus);
      battle.petGuarding = false;
      lines.push(`💔 ${pet.name} fainted! 🐾 ${backup.name} leaps from the bench into the Ring (${battle.petHp}/${bMax} HP)!`);
      return null;
    }
    battle.finished = true;
    battle.won = false;
    grantPetXp(pet, 18, 5);
    battle.rewardSummary = `${pet.name} gave it all! (+18 XP, +5♥, +5 Embers) — Guard during Heavy Charges!`;
    battle.log = [...lines, battle.rewardSummary];
    return { embersEarned: 5 };
  }
  return null;
}

function resolveRivalAndTurnEnd(
  battle: PetBattleState,
  pet: PetEntity,
  lines: string[],
  rivalAlreadyActed = false,
  benchPets: PetEntity[] = []
): { embersEarned: number } {
  const r = battle.rival;
  const cupReward = CUP_TIERS[battle.cupTier ?? 1].rewardEmbers;
  const cupXp = 42 + ((battle.cupTier ?? 1) - 1) * 14;

  // Tick Burn DoT & Drench/Shock debuffs with full tier-accurate Cup rewards!
  if ((battle.rivalDrench ?? 0) > 0) battle.rivalDrench = Math.max(0, (battle.rivalDrench ?? 0) - 1);
  if ((battle.rivalShock ?? 0) > 0) battle.rivalShock = Math.max(0, (battle.rivalShock ?? 0) - 1);
  if (battle.rivalBurn > 0 && r.hp > 0) {
    battle.rivalBurn--;
    const bd = Math.max(4, Math.round(r.maxHp * 0.08));
    r.hp = Math.max(0, r.hp - bd);
    lines.push(`${r.name} suffers ${bd} Burn damage!`);
    if (r.hp <= 0) {
      if (battle.bout < battle.totalBouts) {
        battle.awaitingNextBout = true;
        grantPetXp(pet, Math.round(cupXp * 0.5), 6);
        battle.log = [...lines, `★ BOUT ${battle.bout}/${battle.totalBouts} CLEARED! Advance to the next Cup Challenger!`];
        return { embersEarned: 8 };
      }
      battle.finished = true;
      battle.won = true;
      const evolved = grantPetXp(pet, cupXp, 14);
      // Share 65% Cup Victory XP & Affection with every tag-switched partner who fought in this Cup!
      for (const ally of benchPets) {
        if (ally.id !== pet.id && battle.participatedPetIds?.includes(ally.id)) {
          grantPetXp(ally, Math.round(cupXp * 0.65), 8);
          ally.drillsThisLevel = 0;
        }
      }
      battle.rewardSummary =
        evolved && pet.evolved
          ? `🏆 ${battle.cupName.toUpperCase()} CHAMPION! ${pet.name} EVOLVED into ${PET_META[pet.species].apexTitle}! (+${cupReward}🔥)`
          : `🏆 ${battle.cupName.toUpperCase()} CHAMPION! ${pet.name} gained +${cupXp} XP, +14♥ & +${cupReward} Embers!`;
      battle.log = [...lines, battle.rewardSummary];
      return { embersEarned: cupReward };
    }
  }

  if (!rivalAlreadyActed) {
    const ko = executeRivalTurn(battle, pet, lines, benchPets);
    if (ko) return ko;
  }

  // Reactive Tactical Rival AI: reads player Focus, HP & elemental matchup instead of blind RNG!
  battle.petHpMap[battle.petId] = battle.petHp;
  battle.turn++;
  const prevIntent = r.nextIntent;
  const roll = Math.random();
  const hasAdvantage = elementalMultiplier(r.element, battle.petElement) > 1.1;
  const playerLow = battle.petHp < battle.petMaxHp * 0.42;
  const playerBurstReady = battle.petFocus >= 35;
  const rivalBurstReady = (battle.rivalFocus ?? 0) >= 35;
  if (playerBurstReady && r.hp < r.maxHp * 0.72 && prevIntent !== 'guard' && roll < 0.52) {
    r.nextIntent = 'guard';
  } else if (rivalBurstReady && (playerLow || hasAdvantage) && prevIntent !== 'heavy' && roll < 0.62) {
    r.nextIntent = 'heavy';
  } else if (prevIntent === 'guard') {
    r.nextIntent = rivalBurstReady && roll < 0.55 ? 'heavy' : 'strike';
  } else {
    r.nextIntent = rivalBurstReady && roll < 0.34 ? 'heavy' : roll < 0.54 ? 'guard' : 'strike';
  }
  battle.log = lines.slice(-3);
  return { embersEarned: 0 };
}
