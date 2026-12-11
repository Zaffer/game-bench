// Real-Time Tactical ARPG Combat System
// Combines Diablo/PoE skills & elemental reactions with Elden Ring Dodge i-frames, Timed Parry & Riposte, and Lords of the Fallen Spectral Veil!

import { dist, normalize, clamp, randInt, uid } from '../core/math.js';
import { audio } from '../core/audio.js';
import { ACTIVE_SKILLS, SUPPORT_RUNES } from '../data/skills.js';
import { isTileWalkable } from '../world/worldgen.js';

export function performBasicAttack(game, actor) {
  if (actor.attackCd > 0 || actor.dodgeTimer > 0) return false;
  const stats = actor.isP2 ? actor.stats : game.getPlayerStats();
  const weapon = actor.isP2 ? { range: 2.0, elem: 'frost', speed: 1.1 } : game.equipment.weapon;
  const range = (weapon?.range || 2.0) + 0.35;
  actor.attackCd = Math.max(0.18, 0.38 / (weapon?.speed || 1));
  actor.attackAnim = 0.2;
  audio.play('slash');

  // Auto-assist aim toward nearest enemy in front/range if not explicitly mouse aiming
  let dirX = actor.facingX || 1;
  let dirY = actor.facingY || 0;
  let nearest = null;
  let bestD = range + 1.4;
  for (const e of game.enemies) {
    if (e.dead || e.worldId !== game.activeWorld.id) continue;
    const d = dist(actor.x, actor.y, e.x, e.y);
    if (d < bestD) { bestD = d; nearest = e; }
  }
  if (nearest) {
    const n = normalize(nearest.x - actor.x, nearest.y - actor.y);
    dirX = n.x;
    dirY = n.y;
    actor.facingX = dirX;
    actor.facingY = dirY;
  }

  // Hit enemies in cleave cone
  let hitCount = 0;
  for (const e of game.enemies) {
    if (e.dead || e.worldId !== game.activeWorld.id) continue;
    const d = dist(actor.x, actor.y, e.x, e.y);
    if (d > range + (e.isBoss ? 0.6 : 0.2)) continue;
    const n = normalize(e.x - actor.x, e.y - actor.y);
    const dot = n.x * dirX + n.y * dirY;
    if (d < 1.35 || dot > 0.15) {
      let dmg = stats.atk * (actor.comboStep === 2 ? 1.38 : 1.0);
      let isRiposte = false;
      if (e.staggerTimer > 0) {
        dmg *= stats.keystones.has('parry_master') ? 2.4 : 1.85;
        e.staggerTimer = 0;
        isRiposte = true;
      }
      damageEnemy(game, e, dmg, weapon?.elem || 'phys', {
        actor,
        forceCrit: actor.guaranteedCrit || isRiposte,
        isRiposte,
        knockback: actor.comboStep === 2 ? 0.55 : 0.25,
      });
      hitCount++;
    }
  }

  // Break Zelda-style bushes & pots!
  for (const p of game.activeWorld.props) {
    if (p.removed || p.type !== 'destructible') continue;
    if (dist(actor.x, actor.y, p.x, p.y) <= range + 0.4) {
      p.removed = true;
      audio.play('hit');
      game.spawnParticles(p.x, p.y, '#9be070', 8);
      if (Math.random() < 0.65) {
        game.spawnLootDrop(p.x, p.y, { kind: 'gold', amount: randInt(4, 12), rarity: 'common', name: 'Gold' });
      } else {
        game.player.hp = Math.min(stats.maxHp, game.player.hp + 15);
        game.addFloatText(p.x, p.y, '+15 HP', '#7dff9c');
      }
    }
  }

  // Dawnbreaker unique solar wave!
  if (!actor.isP2 && game.equipment.weapon?.powerId === 'solar_wave') {
    game.projectiles.push({
      id: uid('proj'), friendly: true, actor, x: actor.x, y: actor.y,
      vx: dirX * 11, vy: dirY * 11, dmg: stats.atk * 0.75, elem: 'fire',
      color: '#ffbe4f', size: 5.5, life: 0.45,
    });
  }

  if (hitCount > 0) {
    actor.guaranteedCrit = false;
    actor.mp = Math.min(stats.maxMp, actor.mp + 5 * hitCount);
  }
  actor.comboStep = (actor.comboStep + 1) % 3;
  return true;
}

export function performDodge(game, actor, moveVec) {
  if (actor.dodgeCd > 0 || actor.stamina < 22) return false;
  const stats = actor.isP2 ? actor.stats : game.getPlayerStats();
  actor.stamina -= 22;
  actor.dodgeTimer = 0.26;
  actor.invulnTimer = 0.32;
  actor.dodgeCd = Math.max(0.32, 0.62 + (stats.dodgeCd || 0));
  const dir = moveVec.active ? normalize(moveVec.x, moveVec.y) : { x: actor.facingX || 1, y: actor.facingY || 0 };
  actor.dodgeVx = dir.x * 11.5;
  actor.dodgeVy = dir.y * 11.5;
  audio.play('dodge');
  game.spawnParticles(actor.x, actor.y, '#d6eaff', 7);

  if (!actor.isP2 && stats.keystones.has('phantom_tempo')) {
    actor.attackCd = 0;
    actor.guaranteedCrit = true;
    game.addFloatText(actor.x, actor.y, 'PHANTOM CRIT!', '#7ff7ff');
  }
  return true;
}

export function performParry(game, actor) {
  if (actor.parryCd > 0 || actor.stamina < 15) return false;
  const stats = actor.isP2 ? actor.stats : game.getPlayerStats();
  actor.stamina -= 15;
  actor.parryTimer = stats.keystones.has('parry_master') ? 0.46 : 0.32;
  actor.parryCd = 0.75;
  audio.play('ui');
  game.spawnParticles(actor.x, actor.y, '#ffea61', 6);
  return true;
}

export function castActiveSkill(game, actor, slotIdx) {
  const skillId = actor.isP2
    ? ['frost_nova', 'chain_lightning'][slotIdx] || 'frost_nova'
    : game.loadout.skills[slotIdx];
  const skill = ACTIVE_SKILLS[skillId];
  if (!skill) return false;
  if ((actor.skillCds[slotIdx] || 0) > 0) return false;

  const stats = actor.isP2 ? actor.stats : game.getPlayerStats();
  const supportId = actor.isP2 ? 'none' : (game.loadout.supports[slotIdx] || 'none');
  const support = SUPPORT_RUNES[supportId] || SUPPORT_RUNES.none;

  const manaCost = Math.round(skill.mana * (support.manaMult || 1));
  if (actor.mp < manaCost) {
    if (!actor.isP2) game.addFloatText(actor.x, actor.y, 'Low Mana', '#66b2ff');
    audio.play('error');
    return false;
  }

  actor.mp -= manaCost;
  const cdr = clamp((stats.cdr || 0) + (supportId === 'haste' ? 0.28 : 0), 0, 0.6);
  actor.skillCds[slotIdx] = skill.cd * (1 - cdr);

  const dmgMult = skill.mult * (1 + (stats.skillDmg || 0) + (supportId === 'overload' ? 0.35 : 0));
  const extraCrit = supportId === 'overload' ? 0.15 : 0;
  const leechPct = supportId === 'leech' ? 0.14 : 0;
  const echo = supportId === 'multistrike';

  // Aim toward nearest enemy or facing direction
  let dirX = actor.facingX || 1;
  let dirY = actor.facingY || 0;
  let target = null;
  let bestD = 9.5;
  for (const e of game.enemies) {
    if (e.dead || e.worldId !== game.activeWorld.id) continue;
    const d = dist(actor.x, actor.y, e.x, e.y);
    if (d < bestD) { bestD = d; target = e; }
  }
  if (target) {
    const n = normalize(target.x - actor.x, target.y - actor.y);
    dirX = n.x;
    dirY = n.y;
    actor.facingX = dirX;
    actor.facingY = dirY;
  }

  if (skill.id === 'cinder_wave') {
    audio.play('fire');
    const angles = echo ? [-0.28, 0, 0.28] : [-0.14, 0.14];
    const baseAng = Math.atan2(dirY, dirX);
    for (const a of angles) {
      const ang = baseAng + a;
      game.projectiles.push({
        id: uid('proj'), friendly: true, actor, x: actor.x, y: actor.y,
        vx: Math.cos(ang) * 10.5, vy: Math.sin(ang) * 10.5,
        dmg: stats.atk * dmgMult * (echo ? 0.8 : 0.9), elem: 'fire',
        color: '#ff6a2b', size: 6, life: 0.58, extraCrit, leechPct, lightsBraziers: true,
      });
    }
    game.spawnParticles(actor.x, actor.y, '#ff8c42', 12);
    // Also light nearby braziers immediately!
    game.checkFireBrazierHit(actor.x + dirX * 2, actor.y + dirY * 2, 3.2);
  } else if (skill.id === 'frost_nova') {
    audio.play('frost');
    const radius = skill.radius * (echo ? 1.28 : 1.0);
    game.telegraphs.push({ x: actor.x, y: actor.y, radius, duration: 0.28, remaining: 0.28, friendly: true });
    game.spawnParticles(actor.x, actor.y, '#7ff7ff', 22);
    for (const e of game.enemies) {
      if (e.dead || e.worldId !== game.activeWorld.id) continue;
      if (dist(actor.x, actor.y, e.x, e.y) <= radius) {
        damageEnemy(game, e, stats.atk * dmgMult, 'frost', { actor, extraCrit, leechPct, knockback: 0.5 });
      }
    }
  } else if (skill.id === 'chain_lightning') {
    audio.play('lightning');
    const maxChains = skill.chains + (echo ? 2 : 0);
    const hitSet = new Set();
    let curX = actor.x;
    let curY = actor.y;
    for (let i = 0; i < maxChains; i++) {
      let next = null;
      let nd = i === 0 ? skill.range : 4.5;
      for (const e of game.enemies) {
        if (e.dead || e.worldId !== game.activeWorld.id || hitSet.has(e.id)) continue;
        const d = dist(curX, curY, e.x, e.y);
        if (d < nd) { nd = d; next = e; }
      }
      if (!next) break;
      hitSet.add(next.id);
      damageEnemy(game, next, stats.atk * dmgMult * Math.pow(0.9, i), 'shock', { actor, extraCrit, leechPct });
      game.spawnParticles((curX + next.x) * 0.5, (curY + next.y) * 0.5, '#fff05c', 8);
      game.spawnParticles(next.x, next.y, '#fff05c', 10);
      curX = next.x;
      curY = next.y;
    }
    if (hitSet.size === 0) {
      game.spawnParticles(actor.x + dirX * 2, actor.y + dirY * 2, '#fff05c', 12);
    }
  } else if (skill.id === 'shadow_step') {
    audio.play('dodge');
    const stepDist = skill.range;
    for (let s = stepDist; s >= 0.8; s -= 0.5) {
      const nx = actor.x + dirX * s;
      const ny = actor.y + dirY * s;
      if (isTileWalkable(game.activeWorld, Math.floor(nx), Math.floor(ny), actor.lanternOn)) {
        actor.x = nx;
        actor.y = ny;
        break;
      }
    }
    actor.invulnTimer = Math.max(actor.invulnTimer, 0.3);
    game.spawnParticles(actor.x, actor.y, '#c46cff', 16);
    for (const e of game.enemies) {
      if (e.dead || e.worldId !== game.activeWorld.id) continue;
      if (dist(actor.x, actor.y, e.x, e.y) <= (echo ? 2.9 : 2.3)) {
        damageEnemy(game, e, stats.atk * dmgMult, 'phys', { actor, forceCrit: true, leechPct });
      }
    }
  } else if (skill.id === 'whirlwind') {
    audio.play('heavy');
    const radius = skill.radius * (echo ? 1.28 : 1.0);
    game.renderer.addShake(5);
    game.spawnParticles(actor.x, actor.y, '#e2f5ff', 22);
    for (const e of game.enemies) {
      if (e.dead || e.worldId !== game.activeWorld.id) continue;
      const d = dist(actor.x, actor.y, e.x, e.y);
      if (d <= radius + 0.6) {
        // Pull slightly inward & detonate Burn into FIRESTORM reaction!
        const pull = normalize(actor.x - e.x, actor.y - e.y);
        e.x += pull.x * 0.45;
        e.y += pull.y * 0.45;
        let bonus = 1;
        if (e.statuses.burn > 0) {
          bonus = 1.65 + (stats.elemBonus || 0);
          e.statuses.burn = 0;
          game.addFloatText(e.x, e.y, 'FIRESTORM!', '#ff6a2b', true);
          game.spawnParticles(e.x, e.y, '#ff6a2b', 18);
          audio.play('fire');
        }
        damageEnemy(game, e, stats.atk * dmgMult * bonus, 'phys', { actor, extraCrit, leechPct });
      }
    }
  } else if (skill.id === 'sun_ward') {
    audio.play('heal');
    actor.shield = Math.round(stats.maxHp * (echo ? 0.48 : 0.35));
    const healAmt = Math.round(stats.maxHp * 0.18);
    actor.hp = Math.min(stats.maxHp, actor.hp + healAmt);
    game.addFloatText(actor.x, actor.y, `+${healAmt} HP & WARD`, '#7ff7ff');
    game.spawnParticles(actor.x, actor.y, '#ffe97d', 20);
    const radius = skill.radius * (echo ? 1.25 : 1.0);
    for (const e of game.enemies) {
      if (e.dead || e.worldId !== game.activeWorld.id) continue;
      if (dist(actor.x, actor.y, e.x, e.y) <= radius) {
        damageEnemy(game, e, stats.atk * dmgMult, 'arcane', { actor, extraCrit, leechPct, knockback: 0.7 });
      }
    }
  }
  return true;
}

export function damageEnemy(game, e, rawDmg, elem = 'phys', opts = {}) {
  if (e.dead) return 0;
  const actor = opts.actor || game.player;
  const stats = actor.isP2 ? actor.stats : game.getPlayerStats();

  let dmg = rawDmg;

  // Spectral enemy resistance when Astral Lantern is OFF (Lords of the Fallen mechanic!)
  if (e.spectral && !game.player.lanternOn) {
    dmg *= 0.45;
    if (Math.random() < 0.3) game.addFloatText(e.x, e.y, 'VEILED! Use Lantern [L]', '#8ce7ff');
  }

  // Witcher-style Weapon Oil bonus vs Monster Family!
  if (!actor.isP2 && actor.weaponOil && actor.weaponOil.timer > 0 && actor.weaponOil.family === e.family) {
    dmg *= 1 + actor.weaponOil.bonusPct / 100;
  }

  // Elemental weakness & Elemental Reactions (DotA/Genshin/PoE tactical synergy!)
  if (e.weak === elem) {
    dmg *= 1.3;
  }
  if (elem === 'shock' && e.statuses.chill > 0) {
    dmg *= 1.6 + (stats.elemBonus || 0);
    e.statuses.chill = 0;
    game.addFloatText(e.x, e.y, 'SHATTER!', '#7ff7ff', true);
    game.spawnParticles(e.x, e.y, '#7ff7ff', 14);
    audio.play('crit');
  } else if (elem === 'fire' && e.statuses.chill > 0) {
    dmg *= 1.45 + (stats.elemBonus || 0);
    e.statuses.chill = 0;
    game.addFloatText(e.x, e.y, 'MELT!', '#ff944d', true);
  }

  // Apply statuses
  if (elem === 'fire') e.statuses.burn = 4.5;
  if (elem === 'frost') e.statuses.chill = 4.0;
  if (elem === 'shock') e.statuses.shock = 3.0;

  // Crit roll
  const critChance = clamp((stats.crit || 0.08) + (opts.extraCrit || 0), 0, 0.95);
  const isCrit = !!opts.forceCrit || Math.random() < critChance;
  if (isCrit) dmg *= 1.65;

  // Defense mitigation
  const finalDmg = Math.max(1, Math.round(dmg - e.def * 0.45));
  e.hp -= finalDmg;
  e.hitFlash = 0.12;
  e.posture = Math.max(0, e.posture - (isCrit ? 18 : 9));

  // Posture break stagger!
  if (e.posture <= 0 && e.staggerTimer <= 0 && !opts.isRiposte) {
    e.staggerTimer = 2.5;
    e.posture = e.maxPosture;
    e.attackWindup = 0;
    game.addFloatText(e.x, e.y, 'POSTURE BROKEN!', '#ffdf5e', true);
  }

  // Knockback
  if (opts.knockback && !e.isBoss) {
    const n = normalize(e.x - actor.x, e.y - actor.y);
    const nx = e.x + n.x * opts.knockback;
    const ny = e.y + n.y * opts.knockback;
    if (isTileWalkable(game.activeWorld, Math.floor(nx), Math.floor(ny), game.player.lanternOn)) {
      e.x = nx;
      e.y = ny;
    }
  }

  // Life Leech
  const totalLeech = (stats.leech || 0) + (opts.leechPct || 0);
  if (totalLeech > 0 && !actor.isP2) {
    const heal = Math.max(1, Math.round(finalDmg * totalLeech));
    actor.hp = Math.min(stats.maxHp, actor.hp + heal);
  }

  // Juice: sound, hitstop, shake, floating damage number
  if (opts.isRiposte) {
    audio.play('crit');
    game.hitstop = 0.07;
    game.renderer.addShake(9);
    game.input.rumble(0, 140, 0.6, 0.9);
    game.addFloatText(e.x, e.y, `RIPOSTE ${finalDmg}!`, '#ffea61', true);
  } else if (isCrit) {
    audio.play('crit');
    game.hitstop = 0.035;
    game.renderer.addShake(4.5);
    game.addFloatText(e.x, e.y, `${finalDmg}!`, '#ffdf5e', true);
  } else {
    audio.play('hit');
    const col = elem === 'fire' ? '#ff8547' : elem === 'frost' ? '#7ff7ff' : elem === 'shock' ? '#fff05c' : elem === 'arcane' ? '#d98aff' : '#ffffff';
    game.addFloatText(e.x, e.y, `${finalDmg}`, col, false);
  }

  game.spawnParticles(e.x, e.y, isCrit ? '#ffdf5e' : '#ff6b52', isCrit ? 10 : 5);

  // Boss Phase 2 Transition (Malakor!)
  if (e.isFinalBoss && e.phase === 1 && e.hp > 0 && e.hp <= e.maxHp * 0.5) {
    e.phase = 2;
    e.speed *= 1.18;
    e.atk = Math.round(e.atk * 1.15);
    audio.play('boss');
    game.renderer.addShake(12);
    game.showToast('MALAKOR AWAKENS PHASE II: THE ASHEN TEMPEST!');
    game.spawnParticles(e.x, e.y, '#ff4036', 36);
  }

  if (e.hp <= 0) {
    game.onEnemyKilled(e);
  }
  return finalDmg;
}

export function damagePlayer(game, actor, rawDmg, attacker = null, parryable = true) {
  if (actor.dead || actor.invulnTimer > 0) return false;

  // TIMED PARRY CHECK! (Elden Ring magic!)
  if (actor.parryTimer > 0 && parryable) {
    audio.play('parry');
    game.hitstop = 0.095;
    game.renderer.addShake(8);
    game.input.rumble(actor.isP2 ? 1 : 0, 150, 0.5, 0.95);
    actor.parryTimer = 0;
    actor.invulnTimer = 0.45;
    actor.stamina = Math.min(100, actor.stamina + 45);
    game.addFloatText(actor.x, actor.y, 'PARRY!', '#ffea61', true);
    game.spawnParticles(actor.x, actor.y, '#ffea61', 20);
    if (attacker && !attacker.dead) {
      attacker.staggerTimer = 3.0;
      attacker.attackWindup = 0;
      attacker.posture = attacker.maxPosture;
      // Legendary Aegis of the Sunken Stag frost parry power!
      if (!actor.isP2 && game.equipment.armor?.powerId === 'frost_parry') {
        const stats = game.getPlayerStats();
        actor.hp = Math.min(stats.maxHp, actor.hp + Math.round(stats.maxHp * 0.18));
        damageEnemy(game, attacker, stats.atk * 1.6, 'frost', { actor });
      }
    }
    return false;
  }

  const stats = actor.isP2 ? actor.stats : game.getPlayerStats();
  let dmg = Math.max(2, Math.round(rawDmg - (stats.def || 0) * 0.5));

  if (actor.shield > 0) {
    const absorb = Math.min(actor.shield, dmg);
    actor.shield -= absorb;
    dmg -= absorb;
    if (dmg <= 0) {
      game.addFloatText(actor.x, actor.y, 'WARDED', '#7ff7ff');
      return false;
    }
  }

  actor.hp -= dmg;
  actor.hitFlash = 0.18;
  actor.invulnTimer = 0.35;
  audio.play('hurt');
  game.renderer.addShake(6);
  game.input.rumble(actor.isP2 ? 1 : 0, 110, 0.4, 0.7);
  game.addFloatText(actor.x, actor.y, `-${dmg}`, '#ff4d4d', true);
  game.spawnParticles(actor.x, actor.y, '#ff4d4d', 10);

  if (attacker && attacker.affix?.id === 'vampiric') {
    attacker.hp = Math.min(attacker.maxHp, attacker.hp + Math.round(dmg * 1.2));
  }

  if (actor.hp <= 0) {
    if (actor.isP2) {
      actor.hp = Math.round(actor.stats.maxHp * 0.5);
      actor.x = game.player.x;
      actor.y = game.player.y;
      game.showToast('P2 rallied back into the fray!');
    } else {
      game.onPlayerDefeated();
    }
  }
  return true;
}

export function updateEnemies(game, dt) {
  const world = game.activeWorld;
  const targets = [game.player];
  if (game.player2 && game.player2.active && !game.player2.dead) targets.push(game.player2);

  for (const e of game.enemies) {
    if (e.worldId !== world.id) continue;
    if (e.dead) {
      if (!e.isBoss && world.id === 'overworld') {
        e.respawnTimer -= dt;
        if (e.respawnTimer <= 0) {
          e.dead = false;
          e.hp = e.maxHp;
          e.x = e.homeX;
          e.y = e.homeY;
          e.statuses = { burn: 0, chill: 0, shock: 0, poison: 0 };
        }
      }
      continue;
    }

    if (e.hitFlash > 0) e.hitFlash -= dt;
    if (e.attackCd > 0) e.attackCd -= dt;
    if (e.specialCd > 0) e.specialCd -= dt;

    // Status DoTs
    if (e.statuses.burn > 0) {
      e.statuses.burn -= dt;
      e._burnTick = (e._burnTick || 0) + dt;
      if (e._burnTick >= 0.75) {
        e._burnTick = 0;
        e.hp -= Math.max(2, Math.round(e.maxHp * 0.025));
        game.addFloatText(e.x, e.y, 'BURN', '#ff6a2b');
        if (e.hp <= 0) { game.onEnemyKilled(e); continue; }
      }
    }
    if (e.statuses.chill > 0) e.statuses.chill -= dt;
    if (e.statuses.shock > 0) e.statuses.shock -= dt;
    if (e.statuses.poison > 0) e.statuses.poison -= dt;

    if (e.staggerTimer > 0) {
      e.staggerTimer -= dt;
      e.vx = 0;
      e.vy = 0;
      continue;
    }

    // Choose nearest player
    let target = targets[0];
    let bestD = dist(e.x, e.y, target.x, target.y);
    for (let i = 1; i < targets.length; i++) {
      const d = dist(e.x, e.y, targets[i].x, targets[i].y);
      if (d < bestD) { bestD = d; target = targets[i]; }
    }

    // Attack windup completion
    if (e.attackWindup > 0) {
      e.attackWindup -= dt;
      e.vx = 0;
      e.vy = 0;
      if (e.attackWindup <= 0) {
        executeEnemyStrike(game, e, target);
      }
      continue;
    }

    if (bestD > e.aggro) {
      // Gently return toward home leash
      const hd = dist(e.x, e.y, e.homeX, e.homeY);
      if (hd > 1.5) {
        const n = normalize(e.homeX - e.x, e.homeY - e.y);
        e.x += n.x * e.speed * 0.6 * dt;
        e.y += n.y * e.speed * 0.6 * dt;
      }
      e.vx = 0;
      e.vy = 0;
      continue;
    }

    const n = normalize(target.x - e.x, target.y - e.y);
    e.facingX = n.x;

    // Boss special AoE pattern!
    if (e.isBoss && e.specialCd <= 0 && bestD < 8.5) {
      e.specialCd = e.phase === 2 ? 3.8 : 5.2;
      const radius = e.isFinalBoss ? 3.2 : 2.7;
      const dur = 0.95;
      game.telegraphs.push({
        x: target.x, y: target.y, radius, duration: dur, remaining: dur,
        friendly: false, parryable: false, dmg: Math.round(e.atk * 1.4), attacker: e,
      });
      if (e.isFinalBoss && e.phase === 2) {
        // Ring of fireballs!
        for (let a = 0; a < 8; a++) {
          const ang = (a / 8) * Math.PI * 2;
          game.projectiles.push({
            id: uid('eproj'), friendly: false, attacker: e, x: e.x, y: e.y,
            vx: Math.cos(ang) * 5.2, vy: Math.sin(ang) * 5.2,
            dmg: Math.round(e.atk * 0.85), color: '#ff4036', size: 5.5, life: 1.5,
          });
        }
      }
      audio.play('boss');
      continue;
    }

    // Start attack if in range
    if (bestD <= e.range + 0.25 && e.attackCd <= 0) {
      e.attackWindup = e.windupDur * (e.statuses.chill > 0 ? 1.35 : 1);
      e.attackTargetX = target.x;
      e.attackTargetY = target.y;
      e.attackParryable = e.attackStyle !== 'aoe';
      if (e.attackStyle === 'slam' || e.attackStyle === 'aoe') {
        game.telegraphs.push({
          x: e.x, y: e.y, radius: e.range + 0.6, duration: e.attackWindup, remaining: e.attackWindup,
          friendly: false, parryable: e.attackParryable, dmg: 0, visualOnly: true,
        });
      }
      continue;
    }

    // Move toward target
    const slow = e.statuses.chill > 0 ? 0.55 : 1.0;
    const spd = e.speed * slow;
    const nx = e.x + n.x * spd * dt;
    const ny = e.y + n.y * spd * dt;
    if (isTileWalkable(world, Math.floor(nx), Math.floor(e.y), false)) e.x = nx;
    if (isTileWalkable(world, Math.floor(e.x), Math.floor(ny), false)) e.y = ny;
    e.vx = n.x * spd;
    e.vy = n.y * spd;
  }
}

function executeEnemyStrike(game, e, target) {
  e.attackCd = e.isBoss ? 1.25 : 1.35;
  const d = dist(e.x, e.y, target.x, target.y);

  if (e.attackStyle === 'ranged' || e.affix?.id === 'arcane') {
    const n = normalize(target.x - e.x, target.y - e.y);
    game.projectiles.push({
      id: uid('eproj'), friendly: false, attacker: e, x: e.x, y: e.y,
      vx: n.x * 6.5, vy: n.y * 6.5, dmg: e.atk,
      color: e.spectral ? '#7ff7ff' : '#ff6a42', size: 4.5, life: 1.5,
    });
    return;
  }

  if (e.attackStyle === 'lunge') {
    const n = normalize(e.attackTargetX - e.x, e.attackTargetY - e.y);
    const nx = e.x + n.x * 1.2;
    const ny = e.y + n.y * 1.2;
    if (isTileWalkable(game.activeWorld, Math.floor(nx), Math.floor(ny), false)) {
      e.x = nx; e.y = ny;
    }
  }

  const hitRad = e.attackStyle === 'slam' || e.attackStyle === 'aoe' ? e.range + 0.8 : e.range + 0.55;
  if (dist(e.x, e.y, target.x, target.y) <= hitRad) {
    damagePlayer(game, target, e.atk, e, e.attackParryable);
  }
  if (e.affix?.id === 'molten') {
    game.spawnParticles(e.x, e.y, '#ff6a2b', 10);
  }
}
