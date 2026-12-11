// Progression, Stat Calculation, Leveling, Salvaging, Forging, Tempering & Alchemy
import { CONSTELLATION_NODES } from '../data/skills.js';
import { CONSUMABLES, forgeRecipes, generateEquipment } from '../data/items.js';
import { audio } from '../core/audio.js';

export function xpForLevel(level) {
  // Generous, fun curve — zero grind! Every expedition yields exciting levels & constellation points.
  return Math.round(75 + (level - 1) * 55 + Math.pow(level - 1, 1.45) * 18);
}

export function computePlayerStats(game) {
  const p = game.player;
  const stats = {
    maxHp: 110 + (p.level - 1) * 18,
    maxMp: 65 + (p.level - 1) * 8,
    atk: 10 + (p.level - 1) * 3,
    def: 4 + (p.level - 1) * 1.5,
    crit: 0.08,
    cdr: 0,
    leech: 0,
    speedBonus: 0,
    luck: 0,
    mpRegen: 6.5,
    staminaRegen: 26,
    skillDmg: 0,
    elemBonus: 0,
    petPower: 0,
    dodgeCd: 0,
    flaskBonus: 0,
    keystones: new Set(),
  };

  // Equipment bonuses (+ tempering upgrades!)
  for (const slot of ['weapon', 'armor', 'relic']) {
    const it = game.equipment[slot];
    if (!it) continue;
    const upgMult = 1 + (it.upgrade || 0) * 0.14;
    stats.atk += Math.round((it.atk || 0) * upgMult);
    stats.def += Math.round((it.def || 0) * upgMult);
    stats.maxHp += Math.round((it.hp || 0) * upgMult);
    stats.maxMp += Math.round((it.mp || 0) * upgMult);
    stats.crit += it.crit || 0;
    stats.cdr += it.cdr || 0;
    stats.leech += it.leech || 0;
    stats.speedBonus += it.speedBonus || 0;
    stats.luck += it.luck || 0;
    if (it.powerId === 'ember_surge') stats.skillDmg += 0.15;
    if (it.powerId === 'ashen_sovereign') {
      stats.elemBonus += 0.25;
      stats.flaskBonus += 1;
    }
  }

  // Constellation Passive Nodes
  for (const nodeId of game.constellation) {
    const node = CONSTELLATION_NODES.find((n) => n.id === nodeId);
    if (!node) continue;
    const s = node.stats || {};
    stats.maxHp += s.hp || 0;
    stats.maxMp += s.mp || 0;
    stats.atk += s.atk || 0;
    stats.def += s.def || 0;
    stats.crit += s.crit || 0;
    stats.cdr += s.cdr || 0;
    stats.leech += s.leech || 0;
    stats.speedBonus += s.speedBonus || 0;
    stats.luck += s.luck || 0;
    stats.mpRegen += s.mpRegen || 0;
    stats.staminaRegen += s.staminaRegen || 0;
    stats.skillDmg += s.skillDmg || 0;
    stats.elemBonus += s.elemBonus || 0;
    stats.petPower += s.petPower || 0;
    stats.dodgeCd += s.dodgeCd || 0;
    stats.flaskBonus += s.flaskBonus || 0;
    if (node.keystone) stats.keystones.add(node.keystone);
  }

  if (stats.keystones.has('glass_cannon')) {
    stats.maxHp = Math.round(stats.maxHp * 0.85);
  }

  // Active Alchemy / Food Buffs
  if (p.buffs.fury > 0) {
    stats.atk += 14;
    stats.crit += 0.15;
  }
  if (p.buffs.wellFed > 0) {
    stats.maxHp += 25;
  }
  if (p.buffs.haste > 0) {
    stats.speedBonus += 0.25;
  }

  stats.def = Math.round(stats.def);
  stats.maxFlasks = 3 + stats.flaskBonus;
  stats.moveSpeed = 4.65 * (1 + stats.speedBonus);
  return stats;
}

export function grantXp(game, amount) {
  const p = game.player;
  p.xp += amount;
  let leveled = false;
  while (p.xp >= xpForLevel(p.level)) {
    p.xp -= xpForLevel(p.level);
    p.level += 1;
    p.skillPoints += 1;
    leveled = true;
  }
  if (leveled) {
    const stats = game.getPlayerStats();
    p.hp = stats.maxHp;
    p.mp = stats.maxMp;
    p.stamina = 100;
    p.flasks = stats.maxFlasks;
    audio.play('levelup');
    game.spawnParticles(p.x, p.y, '#ffdf5e', 28);
    game.addFloatText(p.x, p.y, `LEVEL ${p.level}!`, '#ffdf5e', true);
    game.showToast(`Level ${p.level} reached! +1 Constellation Star Point (Press [U]!)`);
  }
}

export function canUnlockNode(game, nodeId) {
  if (game.constellation.includes(nodeId)) return false;
  if (game.player.skillPoints <= 0) return false;
  const node = CONSTELLATION_NODES.find((n) => n.id === nodeId);
  if (!node) return false;
  if (node.req.length === 0) return true;
  return node.req.some((r) => game.constellation.includes(r));
}

export function unlockNode(game, nodeId) {
  if (!canUnlockNode(game, nodeId)) return false;
  game.constellation.push(nodeId);
  game.player.skillPoints -= 1;
  audio.play('levelup');
  const stats = game.getPlayerStats();
  game.player.hp = Math.min(stats.maxHp, game.player.hp + 20);
  game.saveAuto();
  return true;
}

export function respecConstellation(game) {
  const refunded = Math.max(0, game.constellation.length - 1);
  if (refunded <= 0) return false;
  game.constellation = ['core'];
  game.player.skillPoints += refunded;
  audio.play('ui');
  game.showToast(`Respecced! Refunded ${refunded} Constellation points.`);
  return true;
}

export function equipItem(game, itemId) {
  const idx = game.inventory.findIndex((i) => i.id === itemId);
  if (idx === -1) return false;
  const item = game.inventory[idx];
  const prev = game.equipment[item.slot];
  game.equipment[item.slot] = item;
  game.inventory.splice(idx, 1);
  if (prev) game.inventory.push(prev);
  audio.play('ui');
  game.saveAuto();
  return true;
}

export function salvageItem(game, itemId) {
  const idx = game.inventory.findIndex((i) => i.id === itemId);
  if (idx === -1) return false;
  const item = game.inventory[idx];
  game.inventory.splice(idx, 1);
  const dust = item.rarity === 'legendary' || item.rarity === 'mythic' ? 3 : item.rarity === 'rare' ? 2 : 1;
  const gold = Math.round((item.value || 15) * 0.6);
  game.player.gold += gold;
  game.giveItemMaterial('ember_dust', dust);
  audio.play('forge');
  game.showToast(`Salvaged ${item.name}: +${gold}g & +${dust} Ember Dust`);
  return true;
}

export function temperEquipped(game, slot) {
  const item = game.equipment[slot];
  if (!item) return false;
  const costDust = 1 + (item.upgrade || 0);
  const costGold = 25 + (item.upgrade || 0) * 20;
  if ((game.materials.ember_dust || 0) < costDust || game.player.gold < costGold) {
    audio.play('error');
    game.showToast(`Need ${costDust} Ember Dust & ${costGold}g to temper!`);
    return false;
  }
  game.materials.ember_dust -= costDust;
  game.player.gold -= costGold;
  item.upgrade = (item.upgrade || 0) + 1;
  audio.play('forge');
  game.showToast(`Tempered ${item.name} to +${item.upgrade}!`);
  game.saveAuto();
  return true;
}

export function craftForgeRecipe(game, recipeId) {
  const rec = forgeRecipes().find((r) => r.id === recipeId);
  if (!rec) return false;
  if (game.player.gold < rec.gold) {
    audio.play('error');
    game.showToast(`Need ${rec.gold} Gold!`);
    return false;
  }
  for (const [m, qty] of Object.entries(rec.cost)) {
    if ((game.materials[m] || 0) < qty) {
      audio.play('error');
      game.showToast(`Missing materials (${m})!`);
      return false;
    }
  }
  game.player.gold -= rec.gold;
  for (const [m, qty] of Object.entries(rec.cost)) game.materials[m] -= qty;

  if (rec.materialOut) {
    game.giveItemMaterial(rec.materialOut.id, rec.materialOut.qty);
    audio.play('forge');
    game.showToast(`Crafted ${rec.materialOut.qty}x Spirit Bells!`);
    return true;
  }

  const rarity = rec.rarity === 'rare' && Math.random() < 0.2 ? 'legendary' : rec.rarity;
  const item = generateEquipment(game.player.level, rarity, rec.slot);
  game.inventory.push(item);
  audio.play(rarity === 'legendary' ? 'loot_legendary' : 'forge');
  game.showToast(`Forged ${item.name}!`);
  game.saveAuto();
  return true;
}

export function brewConsumable(game, consId) {
  const c = CONSUMABLES[consId];
  if (!c) return false;
  for (const [m, qty] of Object.entries(c.recipe)) {
    if ((game.materials[m] || 0) < qty) {
      audio.play('error');
      game.showToast('Not enough ingredients!');
      return false;
    }
  }
  for (const [m, qty] of Object.entries(c.recipe)) game.materials[m] -= qty;
  game.consumables[consId] = (game.consumables[consId] || 0) + 1;
  audio.play('heal');
  game.showToast(`Brewed ${c.name}!`);
  game.saveAuto();
  return true;
}

export function useConsumable(game, consId) {
  const c = CONSUMABLES[consId];
  if (!c || (game.consumables[consId] || 0) <= 0) return false;
  game.consumables[consId] -= 1;
  const p = game.player;
  const stats = game.getPlayerStats();

  if (c.category === 'oil') {
    p.weaponOil = { id: c.id, name: c.name, family: c.family, bonusPct: c.bonusPct, timer: c.duration };
    audio.play('heal');
    game.showToast(`Applied ${c.name} (${c.duration}s)!`);
  } else if (c.category === 'buff') {
    p.buffs.fury = c.duration;
    audio.play('heal');
    game.showToast(`Drank ${c.name}! +14 ATK & +15% Crit`);
  } else if (c.category === 'heal') {
    p.buffs.wellFed = 120;
    const newStats = game.getPlayerStats();
    p.hp = newStats.maxHp;
    p.mp = newStats.maxMp;
    p.stamina = 100;
    audio.play('heal');
    game.showToast('Ate Hearty Fish Stew! Full restore +25 Max HP!');
  }
  return true;
}
