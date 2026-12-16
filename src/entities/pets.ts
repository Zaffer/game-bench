import { dist, normalize } from '../core/math';
import type { PetEntity, PetSpecies, PlayerEntity } from './types';
import {
  damageEnemy,
  moveWithCollisions,
  spawnBurstParticles,
  stereoPan,
  type CombatContext,
} from '../systems/combat';
import { spawnHazard, triggerArcLightning } from '../world/elements';

export interface PetSpeciesMeta {
  species: PetSpecies;
  title: string;
  cuteDesc: string;
  combatRole: string;
  apexTitle: string;
  element: 'fire' | 'water' | 'lightning' | 'none';
}

export const PET_META: Record<PetSpecies, PetSpeciesMeta> = {
  fox: {
    species: 'fox',
    title: 'Ember-Fox',
    cuteDesc: 'Fluffy orange frontier kit whose tail sparks warmly when happy.',
    combatRole: 'Pounces foes with fire sparks, detonating oiled enemies!',
    apexTitle: 'Solar Vixen',
    element: 'fire',
  },
  toad: {
    species: 'toad',
    title: 'Moss-Toad',
    cuteDesc: 'Chubby garden toad sporting tiny red-capped mushrooms.',
    combatRole: 'Spits conductive mist to wet foes & pulses soothing healing spores!',
    apexTitle: 'Elder Spore-Toad',
    element: 'water',
  },
  owl: {
    species: 'owl',
    title: 'Lantern-Owl',
    cuteDesc: 'Plump horned owl carrying a glowing miniature brass lantern.',
    combatRole: 'Zaps distant enemies with lightning bolts & illuminates dark ruins!',
    apexTitle: 'Tempest Owl',
    element: 'lightning',
  },
  pup: {
    species: 'pup',
    title: 'Cinder-Hound Pup',
    cuteDesc: 'Floppy-eared sturdy pup wearing a red frontier bandana.',
    combatRole: 'Barks to stagger nearby enemies & intercepts flankers!',
    apexTitle: 'Ironclad Hound',
    element: 'none',
  },
};

export function createInitialPets(): PetEntity[] {
  return [
    {
      id: 'pet_fox',
      species: 'fox',
      name: 'Pippin',
      ownerSlot: 0,
      unlocked: true,
      active: true,
      stationedAtBase: false,
      evolved: false,
      level: 1,
      xp: 0,
      affection: 35,
      power: 12,
      agility: 14,
      focus: 11,
      x: 62.2,
      y: 66.7,
      vx: 0,
      vy: 0,
      facingX: 1,
      abilityCooldown: 1.5,
      moodTimer: 0,
      moodIcon: 'none',
      animTime: 0,
    },
    {
      id: 'pet_toad',
      species: 'toad',
      name: 'Bramble',
      ownerSlot: 0,
      unlocked: true,
      active: false,
      stationedAtBase: true,
      evolved: false,
      level: 1,
      xp: 0,
      affection: 25,
      power: 10,
      agility: 9,
      focus: 16,
      x: 60.5,
      y: 68.5,
      vx: 0,
      vy: 0,
      facingX: 1,
      abilityCooldown: 2,
      moodTimer: 0,
      moodIcon: 'none',
      animTime: 1,
    },
    {
      id: 'pet_owl',
      species: 'owl',
      name: 'Lumen',
      ownerSlot: 0,
      unlocked: false,
      active: false,
      stationedAtBase: false,
      evolved: false,
      level: 1,
      xp: 0,
      affection: 20,
      power: 11,
      agility: 13,
      focus: 17,
      x: 61.5,
      y: 68.5,
      vx: 0,
      vy: 0,
      facingX: 1,
      abilityCooldown: 2,
      moodTimer: 0,
      moodIcon: 'none',
      animTime: 2,
    },
    {
      id: 'pet_pup',
      species: 'pup',
      name: 'Tinder',
      ownerSlot: 0,
      unlocked: false,
      active: false,
      stationedAtBase: false,
      evolved: false,
      level: 1,
      xp: 0,
      affection: 25,
      power: 16,
      agility: 12,
      focus: 10,
      x: 59.0,
      y: 68.2,
      vx: 0,
      vy: 0,
      facingX: 1,
      abilityCooldown: 2,
      moodTimer: 0,
      moodIcon: 'none',
      animTime: 3,
    },
  ];
}

export function grantPetXp(pet: PetEntity, xp: number, affectionGain = 0): boolean {
  pet.xp += xp;
  pet.affection = Math.min(100, pet.affection + affectionGain);
  let leveled = false;
  while (pet.xp >= pet.level * 45) {
    pet.xp -= pet.level * 45;
    pet.level++;
    pet.drillsThisLevel = 0;
    pet.power += 3;
    pet.agility += 2;
    pet.focus += 3;
    leveled = true;
  }
  if (!pet.evolved && (pet.level >= 4 || pet.affection >= 80)) {
    pet.evolved = true;
    pet.power += 8;
    pet.agility += 6;
    pet.focus += 8;
    leveled = true;
  }
  return leveled;
}

export function petCompanion(ctx: CombatContext, p: PlayerEntity, pet: PetEntity): void {
  pet.moodIcon = 'heart';
  pet.moodTimer = 2.6;
  p.state = 'petting';
  p.stateTimer = 0.45;
  const leveled = grantPetXp(pet, 14, 12);
  ctx.audio.playPetHappy(pet.species, stereoPan(ctx, pet.x, pet.y));
  spawnBurstParticles(ctx.particles, pet.x, pet.y - 0.3, '#ff94a8', 10, 1.5, true);
  ctx.texts.push({
    x: pet.x,
    y: pet.y - 0.65,
    text: leveled && pet.evolved ? `${pet.name} EVOLVED!` : `♥ ${pet.name} is delighted!`,
    color: '#ffb0c4',
    life: 1.2,
    maxLife: 1.2,
    scale: 1.05,
  });
  p.stamina = p.maxStamina;
}

export function updatePets(ctx: CombatContext, dt: number): void {
  for (const pet of ctx.pets) {
    if (!pet.unlocked || (!pet.active && !pet.stationedAtBase)) continue;
    pet.animTime += dt;
    pet.abilityCooldown = Math.max(0, pet.abilityCooldown - dt);
    pet.moodTimer = Math.max(0, pet.moodTimer - dt);
    if (pet.moodTimer <= 0) pet.moodIcon = 'none';

    // Bramble the Moss-Toad happily waters dry Oakhaven farm plots when strolling past!
    if (pet.species === 'toad' && ctx.farmPlots) {
      for (const pl of ctx.farmPlots) {
        if (!pl.watered && dist(pet.x, pet.y, pl.x, pl.y) < 2.2) {
          pl.watered = true;
          spawnBurstParticles(ctx.particles, pl.x, pl.y, '#96e8ff', 5, 1.1, true);
        }
      }
    }

    const owner = ctx.players[pet.ownerSlot] ?? ctx.players[0];
    // Living Oakhaven Homestead Pets: stationed Hearth-Kin stroll cozy perimeter waypoints (never blocking Hearthfire or ticking while paused!)
    const roamPhase = Math.floor(pet.animTime / 6.5);
    const homeSpots: Record<string, Array<[number, number]>> = {
      fox: [[62.4, 66.2], [58.6, 65.8], [63.8, 67.2]],
      toad: [[58.2, 62.6], [61.2, 62.6], [59.8, 66.2]],
      owl: [[67.8, 65.2], [67.4, 62.0], [63.4, 61.6]],
      pup: [[58.8, 66.6], [62.2, 65.2], [65.4, 67.2]],
    };
    const spots = homeSpots[pet.species] ?? [[63.2, 66.5]];
    const [hx, hy] = spots[roamPhase % spots.length];
    const anchorX = pet.active && owner ? owner.x : hx;
    const anchorY = pet.active && owner ? owner.y : hy;

    const siegeNow = Boolean(ctx.story.siegeActive);
    if (siegeNow && pet.moodIcon === 'sleep') {
      pet.moodIcon = 'alert';
      pet.moodTimer = 1.2;
    }

    let targetEnemy = null as (typeof ctx.enemies)[number] | null;
    let bestD = siegeNow || (pet.stationedAtBase && !pet.active) ? 16 : 9.0;
    for (const e of ctx.enemies) {
      if (e.hp <= 0 || e.isWildlife || e.team === (owner?.team ?? 0)) continue;
      const d = dist(anchorX, anchorY, e.x, e.y);
      if (d < bestD) {
        bestD = d;
        targetEnemy = e;
      }
    }

    if (targetEnemy) {
      const dToEnemy = dist(pet.x, pet.y, targetEnemy.x, targetEnemy.y);
      const dir = normalize(targetEnemy.x - pet.x, targetEnemy.y - pet.y);
      pet.facingX = dir.x >= 0 ? 1 : -1;

      const idealRange = pet.species === 'owl' ? 4.8 : pet.species === 'toad' ? 3.5 : 1.3;
      if (dToEnemy > idealRange) {
        const sp = 4.4 + pet.agility * 0.08;
        // Fixed wall-collision movement (pets smoothly slide around walls & cottages!)
        moveWithCollisions(ctx.tiles, ctx.props, pet, dir.x * sp * dt, dir.y * sp * dt);
      }

      if (pet.abilityCooldown <= 0 && dToEnemy <= idealRange + 1.4) {
        const dmg = Math.round((pet.power * 1.15 + pet.level * 4) * (pet.evolved ? 1.45 : 1));
        pet.abilityCooldown = Math.max(1.1, 2.4 - pet.agility * 0.03);
        if (Math.random() < 0.45) ctx.audio.playPetVoice(pet.species, stereoPan(ctx, pet.x, pet.y));
        if (pet.species === 'fox') {
          damageEnemy(ctx, targetEnemy, dmg, 16, 'fire', dir.x * 2, dir.y * 2, owner, false, undefined, pet.id);
          spawnHazard(ctx.chem, targetEnemy.x, targetEnemy.y, 1.0, 'fire', 2.2, owner?.team ?? 0);
          spawnBurstParticles(ctx.particles, targetEnemy.x, targetEnemy.y, '#ff9c2a', 8, 2.2, true);
        } else if (pet.species === 'toad') {
          damageEnemy(ctx, targetEnemy, Math.round(dmg * 0.8), 14, 'water', 0, 0, owner, false, undefined, pet.id);
          spawnHazard(ctx.chem, targetEnemy.x, targetEnemy.y, 1.5, 'water', 4.5, owner?.team ?? 0);
          if (owner && owner.hp < owner.maxHp && owner.state !== 'downed') {
            const heal = 8 + Math.round(pet.focus * 0.45);
            owner.hp = Math.min(owner.maxHp, owner.hp + heal);
            if (owner.isRemote) ctx.onNetPartyBuff?.(owner.id, 'heal', heal);
            ctx.texts.push({ x: owner.x, y: owner.y - 0.6, text: `+${heal} (${pet.name})`, color: '#93ba6a', life: 0.8, maxLife: 0.8, scale: 0.85 });
          }
        } else if (pet.species === 'owl') {
          damageEnemy(ctx, targetEnemy, dmg, 20, 'lightning', 0, 0, owner, false, undefined, pet.id);
          if (pet.evolved) triggerArcLightning(ctx.chem, targetEnemy.x, targetEnemy.y, 2.8, owner?.team ?? 0);
          spawnBurstParticles(ctx.particles, targetEnemy.x, targetEnemy.y, '#b0dbf5', 9, 2.4, true);
        } else {
          damageEnemy(ctx, targetEnemy, Math.round(dmg * 1.1), 42, 'none', dir.x * 3.5, dir.y * 3.5, owner);
          spawnBurstParticles(ctx.particles, pet.x, pet.y, '#ffe07d', 7, 2.0, true);
        }
        grantPetXp(pet, 4, 0);
      }
    } else {
      const dToAnchor = dist(pet.x, pet.y, anchorX, anchorY);
      if (dToAnchor > 11.5) {
        pet.x = anchorX - 1.15;
        pet.y = anchorY + 0.75;
      } else if (dToAnchor < 0.95 && pet.active && owner) {
        // Gentle lateral separation so Pippin trots beside the hero instead of clipping fox ears behind P1's head!
        const away = dToAnchor > 0.05 ? normalize(pet.x - owner.x, pet.y - owner.y) : { x: -0.8, y: 0.6 };
        moveWithCollisions(ctx.tiles, ctx.props, pet, away.x * 2.8 * dt, away.y * 2.8 * dt);
      } else if (dToAnchor > (pet.active ? 1.85 : 0.45)) {
        const dir = normalize(anchorX - pet.x, anchorY - pet.y);
        pet.facingX = dir.x >= 0 ? 1 : -1;
        const sp = pet.active ? 4.6 + (dToAnchor > 4 ? 2.0 : 0) : 1.75;
        moveWithCollisions(ctx.tiles, ctx.props, pet, dir.x * sp * dt, dir.y * sp * dt);
      } else if (!siegeNow && dist(pet.x, pet.y, 64, 64) < 7 && pet.moodTimer <= 0 && Math.random() < 0.008) {
        pet.moodIcon = 'sleep';
        pet.moodTimer = 3.5;
      }
    }
  }
}
