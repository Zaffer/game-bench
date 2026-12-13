// Havenbrook Homestead: Farming Crops + Minecraft/Fallout-Inspired Base Defense Building & Live Raid Waves
import { dist, normalize, uid } from '../core/math.js';
import { audio } from '../core/audio.js';
import { spawnEnemyInstance } from '../world/worldgen.js';
import { generateEquipment } from '../data/items.js';
import { damageEnemy } from './combat.js';

export const CROP_TYPES = {
  sunwheat:  { id: 'sunwheat', name: 'Sunwheat', icon: '🌾', seedCost: 10, growTime: 18, yieldMat: 'sunwheat', yieldQty: 2, goldSell: 28, desc: 'Fast-growing golden grain. Harvest for cooking, Pet food, or 28g!' },
  emberroot: { id: 'emberroot', name: 'Emberroot', icon: '🌿', seedCost: 14, growTime: 22, yieldMat: 'emberroot', yieldQty: 3, desc: 'Fiery alchemy root for Beastbane Oils & Elixirs.' },
  moonpetal: { id: 'moonpetal', name: 'Moonpetal', icon: '🌸', seedCost: 16, growTime: 24, yieldMat: 'moonpetal', yieldQty: 3, desc: 'Lunar blossom for Spectral Oil & Spirit Bells.' },
  starbloom: { id: 'starbloom', name: 'Starbloom', icon: '🌟', seedCost: 30, growTime: 32, yieldMat: 'starbloom', yieldQty: 2, desc: 'Luminous rare flower! Grants Ember Dust & massive Pet Bond.' },
};

export const DEFENSE_TYPES = {
  barricade: {
    id: 'barricade', name: 'Ironwood Barricade', icon: '🧱', sprite: 'barricade',
    cost: { timber: 2, iron_ore: 1 }, gold: 20,
    maxHp: 220, range: 1.8, atk: 8, fireRate: 1.5, elem: 'phys',
    desc: 'Sturdy settlement wall that taunts, slows, and thorns invading raiders.',
  },
  turret_flame: {
    id: 'turret_flame', name: 'Flame Brazier Turret', icon: '🔥', sprite: 'turret_flame',
    cost: { timber: 2, ember_dust: 1 }, gold: 35,
    maxHp: 130, range: 6.5, atk: 18, fireRate: 1.25, elem: 'fire',
    desc: 'Auto-fires searing fireballs across the eastern bridge, igniting raiders!',
  },
  turret_frost: {
    id: 'turret_frost', name: 'Frost Obelisk', icon: '❄', sprite: 'turret_frost',
    cost: { iron_ore: 2, moonpetal: 1 }, gold: 40,
    maxHp: 140, range: 5.8, atk: 14, fireRate: 1.5, elem: 'frost',
    desc: 'Blasts icy pulses that chill & slow raiders—sets up huge Shatter combos!',
  },
  turret_tesla: {
    id: 'turret_tesla', name: 'Arcane Tesla Pylon', icon: '⚡', sprite: 'turret_tesla',
    cost: { mythril_ore: 1, ember_dust: 2 }, gold: 65,
    maxHp: 150, range: 7.2, atk: 24, fireRate: 1.35, elem: 'shock',
    desc: 'High-tech Fallout-style arc turret chaining lightning across 3 raiders!',
  },
  beacon_heal: {
    id: 'beacon_heal', name: 'Hearth Healing Beacon', icon: '💚', sprite: 'beacon_heal',
    cost: { timber: 2, moonpetal: 2 }, gold: 45,
    maxHp: 160, range: 6.0, atk: 0, fireRate: 2.0, elem: 'arcane',
    desc: 'Radiates warm restorative pulses healing heroes and repairing nearby turrets.',
  },
};

export function createInitialHomestead() {
  // 6 sunlit farm plots in south-east Havenbrook
  const plotCoords = [
    [14, 42], [15, 42], [16, 42],
    [14, 43], [15, 43], [16, 43],
  ];
  const plots = plotCoords.map(([x, y], i) => ({
    id: `plot_${i}`, x, y,
    crop: i === 0 ? 'sunwheat' : null,
    progress: i === 0 ? 1.0 : 0, // 1 plot ready to harvest right away so players feel instant joy!
    watered: false,
  }));

  // 6 Bastion defense pads flanking the eastern bridge entrance into Havenbrook
  const padCoords = [
    [23, 35], [24, 36], [24, 38],
    [23, 39], [22, 35], [22, 39],
  ];
  const defenses = padCoords.map(([x, y], i) => ({
    id: `pad_${i}`, x, y,
    type: i === 1 ? 'turret_flame' : null, // 1 starter Flame Turret standing guard!
    level: 1,
    hp: i === 1 ? 130 : 0,
    maxHp: i === 1 ? 130 : 0,
    cd: 0,
  }));

  return {
    plots,
    defenses,
    bestWave: 0,
    raid: {
      active: false,
      wave: 0,
      remainingToSpawn: 0,
      spawnTimer: 0,
      raiderIds: [],
    },
  };
}

export function plantCrop(game, plotId, cropId) {
  const plot = game.homestead.plots.find((p) => p.id === plotId);
  const crop = CROP_TYPES[cropId];
  if (!plot || !crop) return { ok: false, msg: 'Invalid plot or seed.' };
  if (plot.crop) return { ok: false, msg: 'Plot already has a crop growing!' };
  if (game.player.gold < crop.seedCost) {
    audio.play('error');
    return { ok: false, msg: `Need ${crop.seedCost}g for ${crop.name} seeds.` };
  }
  game.player.gold -= crop.seedCost;
  plot.crop = crop.id;
  plot.progress = 0.05;
  plot.watered = true;
  audio.play('loot_common');
  game.spawnParticles(plot.x, plot.y, '#8cff9e', 8);
  game.saveAuto();
  return { ok: true, msg: `Planted ${crop.name}! Watered & growing.` };
}

export function waterPlot(game, plotId) {
  const plot = game.homestead.plots.find((p) => p.id === plotId);
  if (!plot || !plot.crop) return { ok: false, msg: 'Nothing planted here.' };
  plot.watered = true;
  plot.progress = Math.min(1, plot.progress + 0.35);
  audio.play('splash');
  game.spawnParticles(plot.x, plot.y, '#7ff7ff', 10);
  return { ok: true, msg: `Watered ${CROP_TYPES[plot.crop].name} (${Math.round(plot.progress * 100)}%)!` };
}

export function harvestPlot(game, plotId) {
  const plot = game.homestead.plots.find((p) => p.id === plotId);
  if (!plot || !plot.crop) return { ok: false, msg: 'Empty plot.' };
  if (plot.progress < 1) return { ok: false, msg: `Still growing (${Math.round(plot.progress * 100)}%). Water to speed up!` };
  const crop = CROP_TYPES[plot.crop];
  game.giveItemMaterial(crop.yieldMat, crop.yieldQty);
  if (crop.id === 'starbloom') game.giveItemMaterial('ember_dust', 2);
  game.stats.cropsHarvested = (game.stats.cropsHarvested || 0) + 1;
  game.grantXp(24);
  plot.crop = null;
  plot.progress = 0;
  plot.watered = false;
  audio.play('loot_rare');
  game.spawnParticles(plot.x, plot.y, '#ffdf5e', 14);
  game.addFloatText(plot.x, plot.y, `+${crop.yieldQty} ${crop.name}!`, '#a3f7b5', true);
  game.saveAuto();
  return { ok: true, msg: `Harvested ${crop.yieldQty}x ${crop.name}!` };
}

export function harvestAllReady(game) {
  let count = 0;
  for (const pl of game.homestead.plots) {
    if (pl.crop && pl.progress >= 1) {
      harvestPlot(game, pl.id);
      count++;
    }
  }
  return count;
}

export function buildDefense(game, padId, typeId) {
  const pad = game.homestead.defenses.find((d) => d.id === padId);
  const def = DEFENSE_TYPES[typeId];
  if (!pad || !def) return { ok: false, msg: 'Invalid defense slot or blueprint.' };
  if (game.player.gold < def.gold) {
    audio.play('error');
    return { ok: false, msg: `Need ${def.gold}g to build ${def.name}.` };
  }
  for (const [m, qty] of Object.entries(def.cost)) {
    if ((game.materials[m] || 0) < qty) {
      audio.play('error');
      return { ok: false, msg: `Need ${qty} ${m.replace('_', ' ')} to build ${def.name}.` };
    }
  }
  game.player.gold -= def.gold;
  for (const [m, qty] of Object.entries(def.cost)) game.materials[m] -= qty;
  pad.type = def.id;
  pad.level = 1;
  pad.maxHp = def.maxHp;
  pad.hp = def.maxHp;
  pad.cd = 0;
  audio.play('forge');
  game.spawnParticles(pad.x, pad.y, '#ffdf5e', 16);
  game.saveAuto();
  return { ok: true, msg: `Built ${def.name} on Havenbrook Bastion!` };
}

export function upgradeDefense(game, padId) {
  const pad = game.homestead.defenses.find((d) => d.id === padId);
  if (!pad || !pad.type) return { ok: false, msg: 'Empty defense pad.' };
  if (pad.level >= 3) return { ok: false, msg: 'Already Max Tier (Lv3)!' };
  const costGold = 45 * pad.level;
  const costTimber = 2;
  if (game.player.gold < costGold || (game.materials.timber || 0) < costTimber) {
    audio.play('error');
    return { ok: false, msg: `Need ${costGold}g & ${costTimber} Timber to upgrade.` };
  }
  game.player.gold -= costGold;
  game.materials.timber -= costTimber;
  pad.level += 1;
  const base = DEFENSE_TYPES[pad.type];
  pad.maxHp = Math.round(base.maxHp * (1 + (pad.level - 1) * 0.45));
  pad.hp = pad.maxHp;
  audio.play('forge');
  game.spawnParticles(pad.x, pad.y, '#7ff7ff', 18);
  game.saveAuto();
  return { ok: true, msg: `Upgraded ${base.name} to Tier ${pad.level}!` };
}

export function repairAllDefenses(game) {
  let repaired = 0;
  for (const d of game.homestead.defenses) {
    if (d.type && d.hp < d.maxHp) {
      d.hp = d.maxHp;
      repaired++;
    }
  }
  if (repaired > 0) audio.play('forge');
  return repaired;
}

export function startDefenseWave(game, waveNum = null) {
  if (game.activeWorld.id !== 'overworld') {
    game.returnToOverworld();
  }
  const raid = game.homestead.raid;
  if (raid.active) return { ok: false, msg: `Wave ${raid.wave} is already underway!` };

  const w = waveNum || Math.max(1, (game.homestead.bestWave || 0) + 1);
  repairAllDefenses(game);
  raid.active = true;
  raid.wave = w;
  raid.remainingToSpawn = 4 + w * 2;
  raid.spawnTimer = 0.5;
  raid.raiderIds = [];

  // Move hero near the Bastion bridge if far away so you jump straight into the action!
  if (dist(game.player.x, game.player.y, 23, 37) > 12) {
    game.player.x = 22;
    game.player.y = 37;
    game.player.moveTarget = null;
  }

  audio.play('boss');
  game.showToast(`⚔ DEFEND HAVENBROOK — RAID WAVE ${w} INCOMING ACROSS THE BRIDGE!`);
  return { ok: true, wave: w };
}

export function updateHomestead(game, dt) {
  const h = game.homestead;
  if (!h) return;

  // 1. Real-time Crop Growth (grows gently even while you adventure!)
  for (const pl of h.plots) {
    if (!pl.crop || pl.progress >= 1) continue;
    const crop = CROP_TYPES[pl.crop];
    const rate = (pl.watered ? 1.55 : 0.75) / crop.growTime;
    pl.progress = Math.min(1, pl.progress + rate * dt);
  }

  // Only run live turret combat & raid spawning on overworld
  if (game.activeWorld.id !== 'overworld') return;

  // 2. Live Raid Wave Spawning & Completion Check
  const raid = h.raid;
  if (raid.active) {
    if (raid.remainingToSpawn > 0) {
      raid.spawnTimer -= dt;
      if (raid.spawnTimer <= 0) {
        raid.spawnTimer = Math.max(1.2, 2.6 - raid.wave * 0.15);
        raid.remainingToSpawn -= 1;
        const pool = raid.wave >= 3 ? ['goblin', 'wolf', 'wraith', 'bandit', 'golem'] : ['goblin', 'wolf', 'slime'];
        const isLast = raid.remainingToSpawn === 0;
        const typeId = isLast && raid.wave >= 2 ? 'golem' : pool[Math.floor(Math.random() * pool.length)];
        const mob = spawnEnemyInstance(typeId, 30.5, 36 + Math.random() * 2.5, 'overworld', Math.max(1, game.player.level + raid.wave - 1), isLast);
        mob.isRaider = true;
        mob.aggro = 26; // March straight toward Havenbrook Bastion!
        mob.homeX = 21;
        mob.homeY = 37;
        game.enemies.push(mob);
        raid.raiderIds.push(mob.id);
      }
    } else {
      // Check if all raiders from this wave are defeated
      const alive = game.enemies.filter((e) => !e.dead && raid.raiderIds.includes(e.id));
      if (alive.length === 0) {
        raid.active = false;
        const w = raid.wave;
        h.bestWave = Math.max(h.bestWave || 0, w);
        const rewardGold = 55 + w * 35;
        game.player.gold += rewardGold;
        game.giveItemMaterial('timber', 3 + w);
        game.giveItemMaterial('iron_ore', 2);
        game.giveItemMaterial('ember_dust', 1 + Math.floor(w / 2));
        game.grantXp(90 + w * 45);
        const loot = generateEquipment(game.player.level + 1, w >= 2 ? 'rare' : 'magic');
        game.inventory.push(loot);
        audio.play('levelup');
        game.showToast(`🛡 WAVE ${w} DEFENDED! +${rewardGold}g, +${3 + w} Timber & ${loot.name}!`);
        // Clean up dead raiders so enemy array stays lean
        game.enemies = game.enemies.filter((e) => !e.isRaider || !e.dead);
        game.saveAuto();
      }
    }
  }

  // 3. Automated Base Defense Structures (Turrets fire, Frost chills, Tesla chains, Beacon heals!)
  for (const pad of h.defenses) {
    if (!pad.type || pad.hp <= 0) continue;
    const def = DEFENSE_TYPES[pad.type];
    if (pad.cd > 0) { pad.cd -= dt; continue; }

    const tierMult = 1 + (pad.level - 1) * 0.4;

    if (pad.type === 'beacon_heal') {
      const heroStats = game.getPlayerStats();
      if (dist(pad.x, pad.y, game.player.x, game.player.y) <= def.range) {
        const heal = Math.round(12 * tierMult);
        if (game.player.hp < heroStats.maxHp) {
          game.player.hp = Math.min(heroStats.maxHp, game.player.hp + heal);
          game.addFloatText(game.player.x, game.player.y, `+${heal}`, '#7dff9c');
        }
      }
      for (const other of h.defenses) {
        if (other.type && other.hp > 0 && other.hp < other.maxHp && dist(pad.x, pad.y, other.x, other.y) <= def.range) {
          other.hp = Math.min(other.maxHp, other.hp + Math.round(15 * tierMult));
        }
      }
      pad.cd = def.fireRate;
      continue;
    }

    // Find nearest enemy in turret range
    let target = null;
    let bestD = def.range;
    for (const e of game.enemies) {
      if (e.dead || e.worldId !== 'overworld') continue;
      const d = dist(pad.x, pad.y, e.x, e.y);
      if (d < bestD) { bestD = d; target = e; }
    }
    if (!target) continue;

    pad.cd = def.fireRate / (1 + (pad.level - 1) * 0.15);
    const dmg = Math.round(def.atk * tierMult);

    if (pad.type === 'barricade') {
      target.statuses.chill = Math.max(target.statuses.chill, 1.5);
      damageEnemy(game, target, dmg, 'phys', { actor: game.player });
    } else if (pad.type === 'turret_flame') {
      const n = normalize(target.x - pad.x, target.y - pad.y);
      game.projectiles.push({
        id: uid('tproj'), friendly: true, actor: game.player,
        x: pad.x, y: pad.y, vx: n.x * 9.5, vy: n.y * 9.5,
        dmg, elem: 'fire', color: '#ff7b33', size: 5.5, life: 0.9,
      });
      game.spawnParticles(pad.x, pad.y, '#ff8c42', 5);
    } else if (pad.type === 'turret_frost') {
      game.spawnParticles(pad.x, pad.y, '#7ff7ff', 12);
      for (const e of game.enemies) {
        if (!e.dead && e.worldId === 'overworld' && dist(pad.x, pad.y, e.x, e.y) <= def.range) {
          damageEnemy(game, e, dmg, 'frost', { actor: game.player });
        }
      }
    } else if (pad.type === 'turret_tesla') {
      // Chain lightning up to 3 enemies!
      const targets = game.enemies
        .filter((e) => !e.dead && e.worldId === 'overworld' && dist(pad.x, pad.y, e.x, e.y) <= def.range)
        .sort((a, b) => dist(pad.x, pad.y, a.x, a.y) - dist(pad.x, pad.y, b.x, b.y))
        .slice(0, 3);
      for (const t of targets) {
        damageEnemy(game, t, dmg, 'shock', { actor: game.player });
        game.spawnParticles(t.x, t.y, '#fff05c', 8);
      }
    }
  }
}
