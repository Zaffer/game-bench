// Non-Adrenaline Open-World Activities: Fishing Mini-Game, Gathering (Herbalism/Mining), Chests, Shrines, Zelda Brazier Puzzle
import { dist, randInt } from '../core/math.js';
import { audio } from '../core/audio.js';
import { generateEquipment, MATERIALS } from '../data/items.js';
import { TCG_CARDS } from '../data/cards.js';

export function startFishingSession(game, prop) {
  audio.play('splash');
  game.fishing = {
    active: true,
    biome: prop.biome || 'havenbrook',
    cursor: 0.1,
    dir: 1,
    speed: 1.15,
    zoneStart: 0.36 + Math.random() * 0.22,
    zoneWidth: 0.22,
    hint: 'Press [SPACE / E / CLICK / A] when the golden hook enters the teal zone!',
  };
}

export function updateFishing(game, dt) {
  const f = game.fishing;
  if (!f || !f.active) return;
  f.cursor += f.dir * f.speed * dt;
  if (f.cursor >= 1) { f.cursor = 1; f.dir = -1; }
  if (f.cursor <= 0) { f.cursor = 0; f.dir = 1; }
}

export function reelFishing(game) {
  const f = game.fishing;
  if (!f || !f.active) return null;
  f.active = false;
  const hit = f.cursor >= f.zoneStart && f.cursor <= f.zoneStart + f.zoneWidth;
  if (!hit) {
    audio.play('error');
    game.showToast('The fish slipped away! Cast again at the pier.');
    return { ok: false };
  }

  audio.play('splash');
  audio.play('loot_rare');
  const roll = Math.random() + (f.biome === 'marsh' ? 0.18 : f.biome === 'woods' ? 0.08 : 0);
  const fishId = roll > 0.92 ? 'fish_abyss' : roll > 0.56 ? 'fish_ember' : 'fish_silver';
  game.giveItemMaterial(fishId, 1);
  game.stats.fishCaught = (game.stats.fishCaught || 0) + 1;
  game.grantXp(22);

  // Check Fishing Bounty contract!
  game.checkBounties('fish', null);

  let extra = '';
  if (fishId === 'fish_abyss' && !game.tcg.collection.includes('golden_koi')) {
    game.tcg.collection.push('golden_koi');
    extra = ' + Unlocked Golden Ember Koi TCG Card!';
  }
  const msg = `Caught ${MATERIALS[fishId].name}!${extra}`;
  game.showToast(msg);
  game.addFloatText(game.player.x, game.player.y, `🎣 ${MATERIALS[fishId].name}!`, '#7ff7ff', true);
  game.saveAuto();
  return { ok: true, fishId, msg };
}

export function interactWithProp(game, prop) {
  if (!prop) return false;

  if (prop.type === 'shrine') {
    const first = !game.discoveredShrines.includes(prop.shrineId);
    if (first) {
      game.discoveredShrines.push(prop.shrineId);
      game.grantXp(40);
      game.showToast(`Discovered ${prop.label}! Fast Travel unlocked [M]!`);
    } else {
      game.showToast(`Rested at ${prop.label} — Full HP/MP/Flasks & Saved!`);
    }
    game.refillFlasks();
    game.saveAuto();
    audio.play('heal');
    game.spawnParticles(prop.x, prop.y, '#6cf0ff', 22);
    if (prop.shrineId === 'woods') game.checkMainQuestProgress();
    return true;
  }

  if (prop.type === 'chest') {
    if (prop.opened) {
      game.showToast('This chest is already empty.');
      return true;
    }
    prop.opened = true;
    audio.play('chest');
    const item = generateEquipment(game.player.level + 1, prop.rarity || 'rare');
    game.inventory.push(item);
    const gold = randInt(35, 85);
    game.player.gold += gold;
    game.giveItemMaterial('ember_dust', 2);
    let extra = '';
    if (prop.card && !game.tcg.collection.includes(prop.card)) {
      game.tcg.collection.push(prop.card);
      extra = ` + Card: ${TCG_CARDS[prop.card].name}!`;
    }
    game.spawnParticles(prop.x, prop.y, '#ffdf5e', 24);
    game.showToast(`Chest Opened: ${item.name}, ${gold}g, 2x Ember Dust${extra}`);
    game.saveAuto();
    return true;
  }

  if (prop.type === 'gather') {
    const stats = game.getPlayerStats();
    const qty = stats.keystones.has('alchemist') ? 2 : (Math.random() < 0.35 ? 2 : 1);
    game.giveItemMaterial(prop.mat, qty);
    prop.removed = true;
    prop.respawnAt = performance.now() + 35000;
    audio.play(prop.mat.includes('ore') ? 'forge' : 'loot_common');
    game.spawnParticles(prop.x, prop.y, prop.mat.includes('ore') ? '#7ff7ff' : '#8cff9e', 12);
    game.addFloatText(prop.x, prop.y, `+${qty} ${MATERIALS[prop.mat].name}`, '#a3f7b5');
    game.grantXp(15);
    return true;
  }

  if (prop.type === 'fishing') {
    startFishingSession(game, prop);
    return true;
  }

  if (prop.type === 'brazier') {
    if (!prop.lit) {
      lightBrazier(game, prop);
    } else {
      game.showToast('This ancient brazier burns warmly.');
    }
    return true;
  }

  if (prop.type === 'portal') {
    if (prop.action === 'exit_rift') {
      game.returnToOverworld();
    } else {
      game.ui.openModal('rift');
    }
    return true;
  }

  if (prop.type === 'raid_bell') {
    game.ui.openModal('homestead');
    return true;
  }

  if (prop.type === 'signpost') {
    game.showToast(prop.text || 'Wayfarer Signpost');
    return true;
  }

  return false;
}

export function lightBrazier(game, prop) {
  if (prop.lit) return;
  prop.lit = true;
  audio.play('fire');
  game.spawnParticles(prop.x, prop.y, '#ff8c42', 20);
  game.addFloatText(prop.x, prop.y, 'BRAZIER LIT!', '#ffbe4f', true);

  const group = game.activeWorld.props.filter((p) => p.type === 'brazier' && p.puzzleId === prop.puzzleId);
  const litCount = group.filter((p) => p.lit).length;
  if (litCount >= group.length) {
    if (!game.quest.shards.includes('shard_woods')) {
      game.collectEmberShard('shard_woods', 'Glade Ember Shard');
      const reward = generateEquipment(game.player.level + 1, 'legendary');
      game.inventory.push(reward);
      game.showToast(`PUZZLE SOLVED! Claimed Glade Ember Shard & ${reward.name}!`);
      audio.play('quest');
    }
  } else {
    game.showToast(`Ancient Brazier lit (${litCount}/${group.length})!`);
  }
}

export function checkFireBrazierHit(game, wx, wy, radius = 2.6) {
  for (const p of game.activeWorld.props) {
    if (p.type === 'brazier' && !p.lit && dist(wx, wy, p.x, p.y) <= radius) {
      lightBrazier(game, p);
    }
  }
}
