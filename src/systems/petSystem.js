// Spirit Familiar System: Overworld Companion AI, Wild Capture, Monster Rancher Training/Evolution, and Pet Battle Arena
import { dist, normalize, randInt } from '../core/math.js';
import { audio } from '../core/audio.js';
import { PET_SPECIES, ELEM_ADVANTAGE, createPetInstance, getPetCombatStats } from '../data/pets.js';
import { damageEnemy } from './combat.js';

export function updateActivePet(game, dt) {
  const activePetData = game.pets.find((p) => p.id === game.activePetId);
  if (!activePetData) {
    game.activePet = null;
    return;
  }

  if (!game.activePet || game.activePet.dataId !== activePetData.id) {
    game.activePet = {
      dataId: activePetData.id,
      sprite: activePetData.sprite,
      evolved: activePetData.evolved,
      worldId: game.activeWorld.id,
      x: game.player.x - 1.2,
      y: game.player.y + 0.8,
      attackCd: 0,
      skillCd: 0,
    };
  }

  const pet = game.activePet;
  pet.evolved = activePetData.evolved;
  if (pet.worldId !== game.activeWorld.id) {
    pet.worldId = game.activeWorld.id;
    pet.x = game.player.x - 1.0;
    pet.y = game.player.y + 1.0;
  }

  if (pet.attackCd > 0) pet.attackCd -= dt;
  if (pet.skillCd > 0) pet.skillCd -= dt;

  const pStats = getPetCombatStats(activePetData);
  const heroStats = game.getPlayerStats();

  // Auto-fetch nearby gold drops! (QoL ARPG pet joy)
  for (let i = game.lootDrops.length - 1; i >= 0; i--) {
    const l = game.lootDrops[i];
    if (l.worldId === game.activeWorld.id && l.kind === 'gold' && dist(pet.x, pet.y, l.x, l.y) < 3.5) {
      game.collectLootDrop(i);
    }
  }

  // Find nearby enemy to assist in combat
  let target = null;
  let bestD = 6.5;
  for (const e of game.enemies) {
    if (e.dead || e.worldId !== game.activeWorld.id) continue;
    const d = dist(game.player.x, game.player.y, e.x, e.y);
    if (d < bestD) { bestD = d; target = e; }
  }

  if (target) {
    const ed = dist(pet.x, pet.y, target.x, target.y);
    if (ed > 1.5) {
      const n = normalize(target.x - pet.x, target.y - pet.y);
      pet.x += n.x * 5.2 * dt;
      pet.y += n.y * 5.2 * dt;
    } else if (pet.attackCd <= 0) {
      pet.attackCd = 1.45;
      const dmg = Math.round(pStats.atk * (0.85 + (heroStats.petPower || 0)));
      damageEnemy(game, target, dmg, activePetData.elem, { actor: game.player });
      game.spawnParticles(target.x, target.y, '#ffe066', 6);
    }
  } else {
    // Orbit gently behind player
    const tx = game.player.x - 1.25;
    const ty = game.player.y + 0.85;
    const d = dist(pet.x, pet.y, tx, ty);
    if (d > 7) {
      pet.x = tx;
      pet.y = ty;
    } else if (d > 0.35) {
      const n = normalize(tx - pet.x, ty - pet.y);
      pet.x += n.x * Math.min(d, 5.5 * dt);
      pet.y += n.y * Math.min(d, 5.5 * dt);
    }
  }
}

export function triggerPetCompanionSkill(game) {
  const data = game.pets.find((p) => p.id === game.activePetId);
  if (!data || !game.activePet) return false;
  if (game.activePet.skillCd > 0) {
    game.addFloatText(game.player.x, game.player.y, `Pet Skill ${game.activePet.skillCd.toFixed(1)}s`, '#ffe066');
    return false;
  }
  game.activePet.skillCd = 7.0;
  audio.play('pet');
  const pStats = getPetCombatStats(data);
  const heroStats = game.getPlayerStats();
  const power = Math.round(pStats.atk * 1.9 * (1 + (heroStats.petPower || 0)));

  if (data.speciesId === 'dewkit') {
    const heal = Math.round(heroStats.maxHp * 0.16);
    game.player.hp = Math.min(heroStats.maxHp, game.player.hp + heal);
    game.addFloatText(game.player.x, game.player.y, `DEW MEND +${heal}!`, '#7ff7ff', true);
  } else if (data.speciesId === 'mossling') {
    game.player.shield += Math.round(heroStats.maxHp * 0.25);
    game.addFloatText(game.player.x, game.player.y, 'BRIAR WARD!', '#8cff9e', true);
  } else {
    game.addFloatText(game.activePet.x, game.activePet.y, `${pStats.displayName.toUpperCase()}!`, '#ffe066', true);
  }

  game.spawnParticles(game.activePet.x, game.activePet.y, '#ffe066', 18);
  for (const e of game.enemies) {
    if (e.dead || e.worldId !== game.activeWorld.id) continue;
    if (dist(game.activePet.x, game.activePet.y, e.x, e.y) <= 4.5) {
      damageEnemy(game, e, power, data.elem, { actor: game.player });
      if (data.speciesId === 'ironcub') e.staggerTimer = 2.0;
    }
  }
  data.bond = Math.min(100, (data.bond || 0) + 2);
  return true;
}

export function tryCaptureWildPet(game, enemy) {
  if (!enemy || !enemy.catchable || enemy.dead) return false;
  if (enemy.hp / enemy.maxHp > 0.65) {
    game.showToast(`Weaken ${enemy.name} below 65% HP first to bond!`);
    return false;
  }
  if ((game.materials.spirit_bell || 0) < 1) {
    game.showToast('You need a Spirit Bell (craft at Orin Forge)!');
    return false;
  }
  game.materials.spirit_bell -= 1;
  const speciesId = enemy.catchablePet || 'emberpup';
  const newPet = createPetInstance(speciesId, Math.max(1, game.player.level));
  game.pets.push(newPet);
  if (!game.activePetId) game.activePetId = newPet.id;
  enemy.dead = true;
  enemy.respawnTimer = 45;
  audio.play('pet');
  audio.play('levelup');
  game.spawnParticles(enemy.x, enemy.y, '#9cf0ff', 26);
  game.showToast(`Bonded with ${newPet.name}! Visit Pet Ranch [P] to train & battle!`);
  game.saveAuto();
  return true;
}

// Monster Rancher style Training, Feeding & Evolution (zero adrenaline cozy progression!)
export function trainPet(game, petId, drill) {
  const pet = game.pets.find((p) => p.id === petId);
  if (!pet) return { ok: false, msg: 'Pet not found' };
  if (pet.energy < 25) return { ok: false, msg: `${pet.name} is tired! Feed or Rest first.` };

  pet.energy = Math.max(0, pet.energy - 25);
  pet.xp += 35;
  pet.bond = Math.min(100, (pet.bond || 0) + 8);
  let msg = '';
  if (drill === 'atk') { pet.bonusAtk += 3; msg = 'Strength Drill! +3 ATK, +35 XP, +8 Bond'; }
  else if (drill === 'hp') { pet.bonusHp += 10; msg = 'Endurance Run! +10 Max HP, +35 XP, +8 Bond'; }
  else if (drill === 'def') { pet.bonusDef += 3; msg = 'Guard Spar! +3 DEF, +35 XP, +8 Bond'; }

  while (pet.xp >= 60 + pet.level * 25) {
    pet.xp -= 60 + pet.level * 25;
    pet.level += 1;
    msg += ` ★ LEVEL ${pet.level}!`;
  }
  audio.play('pet');
  game.saveAuto();
  return { ok: true, msg };
}

export function feedPet(game, petId, foodId) {
  const pet = game.pets.find((p) => p.id === petId);
  if (!pet) return { ok: false, msg: 'Pet not found' };
  if (foodId === 'rest') {
    pet.energy = 100;
    pet.bond = Math.min(100, (pet.bond || 0) + 4);
    audio.play('heal');
    return { ok: true, msg: `${pet.name} rested soundly! Energy restored to 100%.` };
  }
  if ((game.materials[foodId] || 0) < 1) return { ok: false, msg: 'You do not have that treat (try Fishing!).' };
  game.materials[foodId] -= 1;
  pet.energy = 100;
  const bondGain = foodId === 'fish_abyss' ? 35 : foodId === 'fish_ember' ? 22 : 14;
  const xpGain = foodId === 'fish_abyss' ? 90 : foodId === 'fish_ember' ? 55 : 30;
  pet.bond = Math.min(100, (pet.bond || 0) + bondGain);
  pet.xp += xpGain;
  if (foodId === 'fish_ember') pet.bonusAtk += 2;
  if (foodId === 'fish_abyss') { pet.bonusAtk += 4; pet.bonusHp += 15; }
  while (pet.xp >= 60 + pet.level * 25) {
    pet.xp -= 60 + pet.level * 25;
    pet.level += 1;
  }
  audio.play('pet');
  game.saveAuto();
  return { ok: true, msg: `Fed ${pet.name}! Energy 100%, +${bondGain} Bond, +${xpGain} XP!` };
}

export function evolvePet(game, petId) {
  const pet = game.pets.find((p) => p.id === petId);
  if (!pet) return { ok: false, msg: 'Pet not found' };
  if (pet.evolved) return { ok: false, msg: 'Already evolved!' };
  if (pet.level < 3 && pet.bond < 40) return { ok: false, msg: 'Reach Level 3 or 40 Bond to Evolve!' };
  pet.evolved = true;
  const sp = PET_SPECIES[pet.speciesId];
  pet.name = sp.evolvedName;
  audio.play('levelup');
  game.saveAuto();
  return { ok: true, msg: `EVOLUTION! Your Spirit Familiar evolved into ${sp.evolvedName}!` };
}

// Turn-based Tactical Pet Arena Battle Engine
export function startPetBattle(game, tier = 1) {
  const myPet = game.pets.find((p) => p.id === game.activePetId) || game.pets[0];
  if (!myPet) return null;
  const myStats = getPetCombatStats(myPet);

  const oppSpecies = ['voltowl', 'mossling', 'dewkit', 'shadewisp', 'ironcub', 'emberpup'];
  const foeSp = oppSpecies[(tier - 1 + Math.floor(Math.random() * oppSpecies.length)) % oppSpecies.length];
  const foePet = createPetInstance(foeSp, Math.max(1, myPet.level + tier - 1));
  if (tier >= 3) foePet.evolved = true;
  const foeStats = getPetCombatStats(foePet);

  return {
    tier,
    over: false,
    winner: null,
    turn: 1,
    log: [`Pet Arena Tier ${tier}: ${myStats.displayName} vs ${foeStats.displayName}!`],
    player: {
      petId: myPet.id, name: myStats.displayName, sprite: myPet.sprite, elem: myPet.elem,
      hp: myStats.maxHp, maxHp: myStats.maxHp, atk: myStats.atk, def: myStats.def,
      atkBuff: 1, defBuff: 1, moves: myStats.moves, cds: [0, 0, 0],
    },
    enemy: {
      name: foeStats.displayName, sprite: foePet.sprite, elem: foePet.elem,
      hp: foeStats.maxHp, maxHp: foeStats.maxHp, atk: foeStats.atk, def: foeStats.def,
      atkBuff: 1, defBuff: 1, moves: foeStats.moves, cds: [0, 0, 0],
    },
  };
}

export function stepPetBattle(game, battle, moveIdx) {
  if (!battle || battle.over) return battle;
  const p = battle.player;
  const e = battle.enemy;
  const move = p.moves[moveIdx] || p.moves[0];
  if ((p.cds[moveIdx] || 0) > 0) {
    battle.log.unshift(`${move.name} is on cooldown!`);
    return battle;
  }

  const execMove = (attacker, defender, mv, idx) => {
    if (mv.cd) attacker.cds[idx] = mv.cd + 1;
    if (mv.heal) {
      const amt = Math.round(mv.heal * (attacker.maxHp / 60));
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + amt);
      battle.log.unshift(`${attacker.name} used ${mv.name} (+${amt} HP)!`);
      audio.play('heal');
      return;
    }
    if (mv.buff === 'atk') {
      attacker.atkBuff = Math.min(1.6, attacker.atkBuff + 0.3);
      battle.log.unshift(`${attacker.name} used ${mv.name}! ATK surged!`);
      audio.play('pet');
      return;
    }
    if (mv.buff === 'def') {
      attacker.defBuff = Math.min(1.6, attacker.defBuff + 0.35);
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + 10);
      battle.log.unshift(`${attacker.name} used ${mv.name}! Fortified & +10 HP!`);
      audio.play('ui');
      return;
    }

    const adv = ELEM_ADVANTAGE[mv.elem] === defender.elem ? 1.35 : 1.0;
    const raw = (mv.power + attacker.atk * 0.75) * attacker.atkBuff * adv;
    const dmg = Math.max(4, Math.round(raw - defender.def * defender.defBuff * 0.42 + randInt(-2, 3)));
    defender.hp = Math.max(0, defender.hp - dmg);
    battle.log.unshift(`${attacker.name} used ${mv.name} for ${dmg} dmg${adv > 1 ? ' (SUPER EFFECTIVE!)' : ''}!`);
    if (mv.drain) {
      const h = Math.round(dmg * 0.5);
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + h);
    }
    audio.play(adv > 1 ? 'crit' : 'hit');
  };

  // Player turn
  execMove(p, e, move, moveIdx);
  if (e.hp <= 0) {
    battle.over = true;
    battle.winner = 'player';
    const gold = 35 + battle.tier * 25;
    game.player.gold += gold;
    const pet = game.pets.find((x) => x.id === p.petId);
    if (pet) { pet.xp += 45; pet.bond = Math.min(100, pet.bond + 12); }
    game.stats.petWins = (game.stats.petWins || 0) + 1;
    battle.log.unshift(`VICTORY! Won ${gold}g, +45 Pet XP & +12 Bond!`);
    audio.play('levelup');
    game.saveAuto();
    return battle;
  }

  // Enemy AI turn
  const avail = e.moves.map((m, i) => ({ m, i })).filter(({ i }) => (e.cds[i] || 0) <= 0);
  const chosen = avail.find((x) => x.m.heal && e.hp < e.maxHp * 0.45)
    || avail.find((x) => x.m.cd)
    || avail[0];
  execMove(e, p, chosen.m, chosen.i);
  if (p.hp <= 0) {
    battle.over = true;
    battle.winner = 'enemy';
    battle.log.unshift('DEFEAT! Train at the Ranch and try again!');
    audio.play('hurt');
    return battle;
  }

  p.cds = p.cds.map((c) => Math.max(0, c - 1));
  e.cds = e.cds.map((c) => Math.max(0, c - 1));
  battle.turn += 1;
  return battle;
}
