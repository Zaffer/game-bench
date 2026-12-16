import { WORLD_SIZE } from '../config';
import { dist, normalize } from '../core/math';
import type {
  CropId,
  DefenseKind,
  DefenseNode,
  FarmPlot,
  InventoryState,
  PlayerEntity,
  StoryState,
  TileKind,
} from './types';
import { damageEnemy, spawnBurstParticles, stereoPan, type CombatContext } from '../systems/combat';
import { spawnHazard } from '../world/elements';
import { createEnemy } from '../world/worldGen';

export interface CropDef {
  id: CropId;
  name: string;
  growSeconds: number;
  seedCostEmbers: number;
  yieldAmount: number;
  desc: string;
}

export const CROPS: Record<CropId, CropDef> = {
  sunberry: {
    id: 'sunberry',
    name: 'Sun-Berry',
    growSeconds: 26,
    seedCostEmbers: 6,
    yieldAmount: 3,
    desc: 'Sweet golden berries for Hearth Stew & Hearth-Kin pet treats.',
  },
  frostmint: {
    id: 'frostmint',
    name: 'Frost-Mint',
    growSeconds: 30,
    seedCostEmbers: 8,
    yieldAmount: 2,
    desc: 'Cool silvery leaves brewed into Frost Blade Oil & Frost-Wards.',
  },
  emberroot: {
    id: 'emberroot',
    name: 'Ember-Root',
    growSeconds: 32,
    seedCostEmbers: 10,
    yieldAmount: 2,
    desc: 'Spicy crimson root distilled into Fire Blade Oil & Flame Braziers.',
  },
  ironwheat: {
    id: 'ironwheat',
    name: 'Iron-Wheat',
    growSeconds: 28,
    seedCostEmbers: 8,
    yieldAmount: 3,
    desc: 'Hearty frontier grain baked into Stamina Loaves & fortifies barricades.',
  },
};

export interface DefenseDef {
  kind: DefenseKind;
  name: string;
  wood: number;
  iron: number;
  embers: number;
  maxHp: number;
  range: number;
  cooldown: number;
  desc: string;
}

export const DEFENSES: Record<DefenseKind, DefenseDef> = {
  watchtower: {
    kind: 'watchtower',
    name: 'Arrow Watchtower',
    wood: 10,
    iron: 4,
    embers: 12,
    maxHp: 150,
    range: 9.5,
    cooldown: 0.95,
    desc: 'High-perch ballista firing rapid piercing bolts at raiders.',
  },
  flametower: {
    kind: 'flametower',
    name: 'Flame Brazier Turret',
    wood: 8,
    iron: 6,
    embers: 18,
    maxHp: 140,
    range: 7.5,
    cooldown: 1.8,
    desc: 'Lobs fiery embers that ignite oil spills into Blaze Detonations!',
  },
  frostward: {
    kind: 'frostward',
    name: 'Frost-Ward Pillar',
    wood: 6,
    iron: 8,
    embers: 20,
    maxHp: 160,
    range: 6.5,
    cooldown: 2.0,
    desc: 'Chills encroaching foes, slowing rushes & priming Thermal Shatter.',
  },
  barricade: {
    kind: 'barricade',
    name: 'Spike Barricade',
    wood: 8,
    iron: 4,
    embers: 6,
    maxHp: 280,
    range: 2.2,
    cooldown: 0.7,
    desc: 'Sturdy timber wall that blocks raiders & inflicts thorn bleed.',
  },
  healshrine: {
    kind: 'healshrine',
    name: 'Healing Hearth-Shrine',
    wood: 8,
    iron: 5,
    embers: 22,
    maxHp: 140,
    range: 6.5,
    cooldown: 2.2,
    desc: 'Radiates warm golden light, steadily healing nearby players & pets.',
  },
  oiltrap: {
    kind: 'oiltrap',
    name: 'Oil Spill Dispenser',
    wood: 6,
    iron: 4,
    embers: 10,
    maxHp: 130,
    range: 5.5,
    cooldown: 3.2,
    desc: 'Coats raiders in flammable oil—pair with Flame Turrets or Fire attacks!',
  },
};

let defProjSeq = 1;

export function updateFarmPlots(
  plots: FarmPlot[],
  tiles: TileKind[],
  millPurified: boolean,
  dt: number,
  isRaining = false,
  hearthLevel = 1
): void {
  const hearthMult = 1 + Math.max(0, hearthLevel - 1) * 0.25;
  const speedMult = (millPurified ? 1.85 : 1.0) * hearthMult;
  for (const pl of plots) {
    if (isRaining && pl.crop && !pl.watered) pl.watered = true;
    const tx = Math.floor(pl.x);
    const ty = Math.floor(pl.y);
    tiles[ty * WORLD_SIZE + tx] = pl.watered ? 'soil_wet' : 'soil_dry';
    if (!pl.crop || pl.growth >= 1) continue;
    const def = CROPS[pl.crop];
    const rate = (pl.watered ? 1.6 : 1.0) * speedMult;
    pl.growth = Math.min(1, pl.growth + (dt * rate) / def.growSeconds);
  }
}

export function harvestPlot(pl: FarmPlot, inv: InventoryState): string | null {
  if (!pl.crop || pl.growth < 1) return null;
  const def = CROPS[pl.crop];
  inv[pl.crop] += def.yieldAmount;
  inv.herbs += 1;
  pl.crop = null;
  pl.growth = 0;
  pl.watered = false;
  return `Harvested +${def.yieldAmount} ${def.name}!`;
}

export function updateDefenseNodes(
  ctx: CombatContext,
  nodes: DefenseNode[],
  dt: number
): void {
  for (const n of nodes) {
    if (!n.kind || n.hp <= 0) continue;
    n.cooldown = Math.max(0, n.cooldown - dt);
    const def = DEFENSES[n.kind];
    if (n.cooldown > 0) continue;

    // Healing Hearth-Shrine heals wounded nearby wardens & refreshes nearby Hearth-Kin companions!
    if (n.kind === 'healshrine') {
      let healed = false;
      for (const p of ctx.players) {
        if (p.state !== 'downed' && p.hp < p.maxHp && dist(n.x, n.y, p.x, p.y) <= def.range) {
          const healAmt = 12 * n.level;
          p.hp = Math.min(p.maxHp, p.hp + healAmt);
          if (p.isRemote) ctx.onNetPartyBuff?.(p.id, 'heal', healAmt);
          spawnBurstParticles(ctx.particles, p.x, p.y, '#93ba6a', 5, 1.1, true);
          healed = true;
        }
      }
      for (const pet of ctx.pets) {
        if (pet.unlocked && (pet.active || pet.stationedAtBase) && pet.abilityCooldown > 0 && dist(n.x, n.y, pet.x, pet.y) <= def.range) {
          pet.abilityCooldown = Math.max(0, pet.abilityCooldown - 1.8 * n.level);
          spawnBurstParticles(ctx.particles, pet.x, pet.y, '#ff94a8', 4, 1.0, true);
          healed = true;
        }
      }
      if (healed) n.cooldown = def.cooldown;
      continue;
    }

    // Find closest hostile enemy in range (Spike Barricades thorn raiders physically pressing against their 1.05+0.44 radius!)
    let target = null as (typeof ctx.enemies)[number] | null;
    let bestD = n.kind === 'barricade' ? 1.92 : def.range;
    for (const e of ctx.enemies) {
      if (e.hp <= 0 || e.isWildlife || e.team === 0) continue;
      const d = dist(n.x, n.y, e.x, e.y);
      if (d < bestD) {
        bestD = d;
        target = e;
      }
    }
    if (!target) continue;

    n.cooldown = def.cooldown;
    const dir = normalize(target.x - n.x, target.y - n.y);

    if (n.kind === 'barricade') {
      damageEnemy(ctx, target, 14 * n.level, 20, 'none', dir.x * 2.2, dir.y * 2.2, null);
      target.status.bleeding = Math.max(target.status.bleeding, 3.5);
      spawnBurstParticles(ctx.particles, target.x, target.y, '#eb6c75', 6, 1.8, false);
    } else if (n.kind === 'oiltrap') {
      spawnHazard(ctx.chem, target.x, target.y, 2.2, 'oil', 9, 0);
      spawnBurstParticles(ctx.particles, target.x, target.y, '#66402e', 7, 1.6, false);
    } else if (n.kind === 'frostward') {
      spawnHazard(ctx.chem, target.x, target.y, 2.0, 'frost', 4.5, 0);
      damageEnemy(ctx, target, 16 * n.level, 22, 'frost', 0, 0, null);
      ctx.audio.playElement('frost', stereoPan(ctx, target.x, target.y));
    } else {
      // Arrow Watchtower or Flame Brazier projectile!
      const isFire = n.kind === 'flametower';
      ctx.projectiles.push({
        id: `dp_${defProjSeq++}`,
        x: n.x,
        y: n.y,
        vx: dir.x * (isFire ? 10 : 15),
        vy: dir.y * (isFire ? 10 : 15),
        radius: isFire ? 0.45 : 0.25,
        damage: (isFire ? 24 : 18) * n.level,
        poiseDamage: isFire ? 24 : 14,
        element: isFire ? 'fire' : 'none',
        team: 0,
        ownerId: n.id,
        life: 0.9,
        maxLife: 0.9,
        color: isFire ? '#ff9c2a' : '#ffe27a',
        pierce: isFire ? 0 : 1,
        reflectable: false,
        hitIds: new Set(),
      });
      ctx.audio.playSwing(isFire ? 0.85 : 1.5, stereoPan(ctx, n.x, n.y));
    }
  }
}

export function spawnSiegeWave(
  ctx: CombatContext,
  story: StoryState,
  waveNum: number,
  endless = false
): void {
  // Aligned 1:1 with the Oakhaven Defense Blueprint's NW / NE / SW / SE raid arrows (9.5-10.5 tiles out -> immediate dramatic ON-SCREEN turret & barricade clashes!)
  const dirs = [
    [55, 55],
    [73, 55],
    [55, 73],
    [73, 73],
  ];
  const count = 4 + waveNum * 2;
  const scale = 1 + (waveNum - 1) * 0.16 + (endless ? 0.25 : 0);
  const pool = ['hound', 'flanker', 'vanguard', 'arbalest', 'acolyte', 'brute'] as const;

  for (let i = 0; i < count; i++) {
    const [bx, by] = dirs[i % dirs.length];
    const kind = pool[(i + waveNum) % (waveNum >= 2 ? pool.length : 4)];
    const en = createEnemy(
      kind,
      bx + (Math.random() - 0.5) * 2.4,
      by + (Math.random() - 0.5) * 2.4,
      `sq_siege_${waveNum}_${i % 2}`,
      { isRaider: true, scale }
    );
    if (i === 1) {
      en.name = 'Powder-Keg Sapper';
      en.isSapper = true;
    }
    ctx.enemies.push(en);
  }
  if (waveNum >= 3 || endless) {
    const cap = createEnemy('brute', 74, 54, `sq_siege_cap_${waveNum}`, { isRaider: true, scale: scale * 1.28 });
    cap.name = 'Ash-Tide Siege Captain';
    ctx.enemies.push(cap);
  }
  ctx.audio.playQuestChime();
  ctx.texts.push({
    x: 64,
    y: 62,
    text: endless ? `ENDLESS SIEGE WAVE ${waveNum}!` : `DUSK-TIDE SIEGE — WAVE ${waveNum}/3!`,
    color: '#ff9c2a',
    life: 2.2,
    maxLife: 2.2,
    scale: 1.4,
  });
}

export function cookHearthRecipe(
  recipe: 'stew' | 'loaf' | 'fire_oil' | 'frost_oil' | 'storm_oil' | 'flask',
  inv: InventoryState,
  players: PlayerEntity[]
): string | null {
  if (recipe === 'stew') {
    if (inv.sunberry < 2) return null;
    inv.sunberry -= 2;
    for (const p of players) {
      p.hearthBuffName = 'Sun-Berry Stew';
      p.hearthBuffTimer = 180;
      p.hp = p.maxHp;
      p.stamina = p.maxStamina;
    }
    return 'Cooked Sun-Berry Stew! Full HP + 3 min regen & speed buff.';
  }
  if (recipe === 'loaf') {
    if (inv.ironwheat < 1 && inv.embers < 12) return null;
    if (inv.ironwheat >= 1) inv.ironwheat -= 1;
    else inv.embers -= 12;
    for (const p of players) {
      p.loafBuffTimer = 210;
      p.maxStamina = 125;
      p.stamina = p.maxStamina;
    }
    return 'Baked Iron-Wheat Stamina Loaf! +25 Max Stamina & +38% stamina recovery for 3.5 min (stacks with Stew)!';
  }
  if (recipe === 'fire_oil') {
    if (inv.emberroot < 1 && inv.embers < 12) return null;
    if (inv.emberroot >= 1) inv.emberroot -= 1;
    else inv.embers -= 12;
    for (const p of players) {
      p.bladeOil = 'fire';
      p.bladeOilTimer = 150;
    }
    return 'Applied Ember Blade Oil (ignites oiled foes for Blaze Detonations!).';
  }
  if (recipe === 'frost_oil') {
    if (inv.frostmint < 1 && inv.embers < 12) return null;
    if (inv.frostmint >= 1) inv.frostmint -= 1;
    else inv.embers -= 12;
    for (const p of players) {
      p.bladeOil = 'frost';
      p.bladeOilTimer = 150;
    }
    return 'Applied Frost Blade Oil (chills & primes Thermal Shatter!).';
  }
  if (recipe === 'storm_oil') {
    if (inv.herbs < 1 && inv.embers < 14) return null;
    if (inv.herbs >= 1) inv.herbs -= 1;
    else inv.embers -= 14;
    for (const p of players) {
      p.bladeOil = 'lightning';
      p.bladeOilTimer = 150;
    }
    return 'Applied Storm Blade Oil (chains lightning through wet foes & puddles!).';
  }
  if (recipe === 'flask') {
    if (inv.herbs < 2 && inv.embers < 12) return null;
    if (inv.herbs >= 2) inv.herbs -= 2;
    else inv.embers -= 12;
    for (const p of players) {
      p.potions = Math.max(p.potions, p.maxPotions + 1);
      p.energy = 100;
    }
    return 'Brewed Hearth Overfill Tonic! (+1 Overfill Flask above cap & 100% Ember Energy!)';
  }
  return null;
}
