import {
  DASH_COOLDOWN,
  DASH_DURATION,
  DASH_IFRAMES,
  PARRY_COOLDOWN,
  PARRY_WINDOW,
  RIPOSTE_WINDOW,
  WEAPONS,
  WORLD_SIZE,
  type ElementType,
  type WeaponId,
} from '../config';
import type { AudioEngine } from '../core/audio';
import type { PlayerInputState } from '../core/input';
import { angleDiff, clamp, dist, normalize, screenDirToWorldDir } from '../core/math';
import type {
  EnemyEntity,
  FloatingText,
  InventoryState,
  Particle,
  PetEntity,
  PlayerEntity,
  Projectile,
  SlashArcVfx,
  SurfaceHazard,
  TileKind,
  WorldProp,
} from '../entities/types';
import {
  applyElementToEntity,
  isTileWet,
  spawnHazard,
  triggerArcLightning,
  triggerBlazeExplosion,
  triggerThermalShatter,
  type ChemistryContext,
} from '../world/elements';
import { isTileWalkable } from '../world/worldGen';

export interface CombatContext {
  tiles: TileKind[];
  props: WorldProp[];
  players: PlayerEntity[];
  enemies: EnemyEntity[];
  pets: PetEntity[];
  projectiles: Projectile[];
  hazards: SurfaceHazard[];
  particles: Particle[];
  slashes: SlashArcVfx[];
  texts: FloatingText[];
  inventory: InventoryState;
  audio: AudioEngine;
  friendlyFire: boolean;
  damageNumbers: boolean;
  onCameraShake: (amount: number) => void;
  onHitstop: (sec: number) => void;
  onRumble: (slot: number, strong: number, weak: number, ms: number) => void;
  onEnemyKilled: (enemy: EnemyEntity, killer: PlayerEntity | null) => void;
  onPlayerDowned: (player: PlayerEntity) => void;
  chem: ChemistryContext;
}

let projSeq = 1;

export function createPlayer(slot: number, name: string, x: number, y: number, isRemote = false): PlayerEntity {
  return {
    id: `player_${slot}`,
    slot,
    name,
    isRemote,
    x,
    y,
    vx: 0,
    vy: 0,
    facingX: 0.7,
    facingY: 0.7,
    hp: 120,
    maxHp: 120,
    stamina: 100,
    maxStamina: 100,
    energy: 50,
    potions: 3,
    maxPotions: 3,
    weaponIndex: 0,
    loadout: ['ashblade', 'stormsling'],
    runes: ['cinder_step'],
    bladeOil: 'none',
    bladeOilTimer: 0,
    hearthBuffTimer: 0,
    hearthBuffName: '',
    state: 'idle',
    stateTimer: 0,
    comboStep: 0,
    comboResetTimer: 0,
    attackHitApplied: false,
    dashCooldown: 0,
    parryCooldown: 0,
    skillCooldown: 0,
    invulnTimer: 0,
    hurtFlash: 0,
    reviveProgress: 0,
    stepTimer: 0,
    animTime: 0,
    team: 0,
    kills: 0,
    pvpScore: 0,
  };
}

export function getActiveWeapon(p: PlayerEntity) {
  return WEAPONS[p.loadout[p.weaponIndex]];
}

export function moveWithCollisions(
  tiles: TileKind[],
  props: WorldProp[],
  entity: { x: number; y: number; radius?: number },
  dx: number,
  dy: number
): void {
  const r = entity.radius ?? 0.36;
  const tryMove = (nx: number, ny: number): boolean => {
    const cx = clamp(nx, 3.2, WORLD_SIZE - 3.2);
    const cy = clamp(ny, 3.2, WORLD_SIZE - 3.2);
    const t = tiles[Math.floor(cy) * WORLD_SIZE + Math.floor(cx)];
    if (!isTileWalkable(t)) return false;
    for (let i = 0; i < props.length; i++) {
      const pr = props[i];
      if (!pr.solid) continue;
      if (Math.abs(pr.x - cx) > 2.2 || Math.abs(pr.y - cy) > 2.2) continue;
      if (dist(cx, cy, pr.x, pr.y) < r + pr.radius) return false;
    }
    entity.x = cx;
    entity.y = cy;
    return true;
  };

  if (!tryMove(entity.x + dx, entity.y + dy)) {
    // Crisp wall sliding along X then Y!
    if (!tryMove(entity.x + dx, entity.y)) {
      tryMove(entity.x, entity.y + dy);
    }
  }
}

export function spawnBurstParticles(
  particles: Particle[],
  x: number,
  y: number,
  color: string,
  count: number,
  speed = 2.4,
  emissive = false
): void {
  if (particles.length > 260) particles.splice(0, count);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = speed * (0.4 + Math.random() * 0.8);
    particles.push({
      x,
      y,
      z: 6 + Math.random() * 8,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      vz: 10 + Math.random() * 16,
      size: 2 + (i % 2),
      color,
      alpha: 1,
      life: 0.25 + Math.random() * 0.28,
      maxLife: 0.53,
      emissive,
      gravity: 34,
    });
  }
}

export function updatePlayer(
  ctx: CombatContext,
  p: PlayerEntity,
  input: PlayerInputState,
  dt: number
): void {
  p.animTime += dt;
  p.dashCooldown = Math.max(0, p.dashCooldown - dt);
  p.parryCooldown = Math.max(0, p.parryCooldown - dt);
  p.skillCooldown = Math.max(0, p.skillCooldown - dt);
  p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  p.hurtFlash = Math.max(0, p.hurtFlash - dt);
  p.bladeOilTimer = Math.max(0, p.bladeOilTimer - dt);
  if (p.bladeOilTimer <= 0) p.bladeOil = 'none';
  p.hearthBuffTimer = Math.max(0, p.hearthBuffTimer - dt);
  if (p.hearthBuffTimer <= 0) p.hearthBuffName = '';
  p.comboResetTimer = Math.max(0, p.comboResetTimer - dt);
  if (p.comboResetTimer <= 0) p.comboStep = 0;

  // Handle downed state (fast co-op revive or solo respawn at Oakhaven Hearth!)
  if (p.state === 'downed') {
    const livingAllies = ctx.players.filter((o) => o.id !== p.id && o.team === p.team && o.state !== 'downed');
    let beingRevived = false;
    for (const ally of livingAllies) {
      if (dist(p.x, p.y, ally.x, ally.y) < 1.9) {
        beingRevived = true;
        p.reviveProgress += dt * 0.65;
        if (Math.random() < 0.25) spawnBurstParticles(ctx.particles, p.x, p.y, '#ffe27a', 1, 0.8, true);
        if (p.reviveProgress >= 1) {
          p.hp = Math.round(p.maxHp * 0.65);
          p.stamina = p.maxStamina;
          p.state = 'idle';
          p.invulnTimer = 1.4;
          p.reviveProgress = 0;
          ctx.audio.playQuestChime();
          ctx.texts.push({ x: p.x, y: p.y - 0.6, text: 'REKINDLED!', color: '#ffe27a', life: 1.0, maxLife: 1.0, scale: 1.15 });
        }
      }
    }
    if (!beingRevived && livingAllies.length > 0) {
      p.reviveProgress = Math.max(0, p.reviveProgress - dt * 0.2);
    }
    return;
  }

  // Natural stamina & subtle hearth regen
  const stamRegen = p.hearthBuffTimer > 0 ? 38 : 29;
  if (p.state === 'idle' || p.state === 'move') {
    p.stamina = Math.min(p.maxStamina, p.stamina + stamRegen * dt);
  }
  if (p.hearthBuffTimer > 0 && p.hp < p.maxHp) {
    p.hp = Math.min(p.maxHp, p.hp + 2.2 * dt);
  }

  // Convert screen input to world-space iso direction
  const moveDir = screenDirToWorldDir(input.moveX, input.moveY);
  const isMoving = Math.hypot(input.moveX, input.moveY) > 0.08;
  const aimDir = input.hasAimVector ? screenDirToWorldDir(input.aimX, input.aimY) : moveDir;

  // Instant weapon hot-swap
  if (input.swapBuffer > 0 && (p.state === 'idle' || p.state === 'move')) {
    input.swapBuffer = 0;
    p.weaponIndex = p.weaponIndex === 0 ? 1 : 0;
    ctx.audio.playUiClick();
    ctx.texts.push({
      x: p.x,
      y: p.y - 0.5,
      text: getActiveWeapon(p).name,
      color: '#ffe07d',
      life: 0.75,
      maxLife: 0.75,
      scale: 0.9,
    });
  }

  // Quick Hearth Flask (Potion)
  if (input.potionBuffer > 0 && p.potions > 0 && p.hp < p.maxHp) {
    input.potionBuffer = 0;
    p.potions--;
    const heal = Math.round(p.maxHp * 0.55);
    p.hp = Math.min(p.maxHp, p.hp + heal);
    ctx.audio.playPetHappy();
    spawnBurstParticles(ctx.particles, p.x, p.y, '#93ba6a', 12, 1.8, true);
    ctx.texts.push({ x: p.x, y: p.y - 0.6, text: `+${heal} HP`, color: '#93ba6a', life: 0.9, maxLife: 0.9, scale: 1.05 });
  }

  // Cancel windows: Dash or Parry can cancel out of late attack recovery for ultra-responsive feel!
  const wep = getActiveWeapon(p);
  const canCancelAttack =
    p.state === 'attack' && p.attackHitApplied && p.stateTimer <= wep.recovery * 0.85;

  // Trigger Dash (with i-frames + Cinder-Step rune!)
  if (
    input.dashBuffer > 0 &&
    p.dashCooldown <= 0 &&
    p.stamina >= 16 &&
    (p.state === 'idle' || p.state === 'move' || canCancelAttack)
  ) {
    input.dashBuffer = 0;
    p.stamina -= 16;
    p.state = 'dash';
    p.stateTimer = DASH_DURATION;
    p.dashCooldown = DASH_COOLDOWN;
    p.invulnTimer = Math.max(p.invulnTimer, DASH_IFRAMES);
    const dir = isMoving ? moveDir : normalize(p.facingX, p.facingY);
    p.facingX = dir.x;
    p.facingY = dir.y;
    p.vx = dir.x * 13.5;
    p.vy = dir.y * 13.5;
    ctx.audio.playDash();
    spawnBurstParticles(ctx.particles, p.x, p.y, '#dfd9e2', 7, 1.4, false);
    if (p.runes.includes('cinder_step')) {
      spawnHazard(ctx.chem, p.x, p.y, 1.15, 'fire', 3.2, p.team);
    }
    return;
  }

  // Trigger Parry / Deflect
  if (
    input.parryBuffer > 0 &&
    p.parryCooldown <= 0 &&
    (p.state === 'idle' || p.state === 'move' || canCancelAttack)
  ) {
    input.parryBuffer = 0;
    p.state = 'parry';
    p.stateTimer = PARRY_WINDOW;
    p.parryCooldown = PARRY_COOLDOWN;
    if (input.hasAimVector) {
      p.facingX = aimDir.x;
      p.facingY = aimDir.y;
    }
    ctx.audio.playSwing(1.35);
    return;
  }

  // Trigger Weapon Skill (Q / Y)
  if (
    input.skillBuffer > 0 &&
    p.skillCooldown <= 0 &&
    p.energy >= 25 &&
    (p.state === 'idle' || p.state === 'move' || canCancelAttack)
  ) {
    input.skillBuffer = 0;
    p.energy -= 25;
    p.state = 'skill';
    p.stateTimer = 0.24;
    p.skillCooldown = 1.6;
    if (input.hasAimVector) {
      p.facingX = aimDir.x;
      p.facingY = aimDir.y;
    } else if (isMoving) {
      p.facingX = moveDir.x;
      p.facingY = moveDir.y;
    }
    executeWeaponSkill(ctx, p);
    return;
  }

  // Trigger Attack (Buffered OR held for seamless combo chains!)
  if (
    (input.attackBuffer > 0 || input.attackHeld) &&
    p.stamina >= wep.staminaCost &&
    (p.state === 'idle' || p.state === 'move')
  ) {
    input.attackBuffer = 0;
    p.stamina = Math.max(0, p.stamina - wep.staminaCost);
    p.state = 'attack';
    p.attackHitApplied = false;
    p.comboStep = (p.comboStep % 3) + 1;
    p.comboResetTimer = 0.72;
    const isFinisher = p.comboStep === 3;
    p.stateTimer = wep.windup + wep.active + (isFinisher ? wep.recovery * 1.15 : wep.recovery);

    if (input.hasAimVector) {
      p.facingX = aimDir.x;
      p.facingY = aimDir.y;
    } else if (isMoving) {
      p.facingX = moveDir.x;
      p.facingY = moveDir.y;
    }
    // Slight forward combat step on melee swing for physical weight!
    if (!wep.ranged) {
      p.vx = p.facingX * (isFinisher ? 5.2 : 3.1);
      p.vy = p.facingY * (isFinisher ? 5.2 : 3.1);
    }
    ctx.audio.playSwing(isFinisher ? 0.82 : 1.0 + p.comboStep * 0.08);
    return;
  }

  // ---- State Machine Execution ----
  if (p.state === 'dash') {
    p.stateTimer -= dt;
    moveWithCollisions(ctx.tiles, ctx.props, p, p.vx * dt, p.vy * dt);
    if (p.runes.includes('cinder_step') && Math.random() < 0.45) {
      spawnBurstParticles(ctx.particles, p.x, p.y, '#ff9c2a', 1, 0.8, true);
    }
    if (p.stateTimer <= 0) {
      p.state = 'idle';
      p.vx = 0;
      p.vy = 0;
    }
    return;
  }

  if (p.state === 'parry') {
    p.stateTimer -= dt;
    // Reflect incoming enemy projectiles during active parry window!
    for (const pr of ctx.projectiles) {
      if (pr.team === p.team || !pr.reflectable) continue;
      if (dist(p.x, p.y, pr.x, pr.y) < 1.35) {
        pr.team = p.team;
        pr.ownerId = p.id;
        pr.vx = -pr.vx * 1.45;
        pr.vy = -pr.vy * 1.45;
        pr.damage = Math.round(pr.damage * 2.2);
        pr.color = '#ffe27a';
        pr.life = pr.maxLife;
        onParrySuccess(ctx, p, null);
      }
    }
    if (p.stateTimer <= 0) p.state = 'idle';
    return;
  }

  if (p.state === 'attack') {
    p.stateTimer -= dt;
    moveWithCollisions(ctx.tiles, ctx.props, p, p.vx * dt, p.vy * dt);
    p.vx *= 0.82;
    p.vy *= 0.82;
    const hitPoint = wep.active + (p.comboStep === 3 ? wep.recovery * 1.15 : wep.recovery);
    if (!p.attackHitApplied && p.stateTimer <= hitPoint) {
      p.attackHitApplied = true;
      executePlayerAttackHit(ctx, p, wep.id, p.comboStep === 3);
    }
    if (p.stateTimer <= 0) p.state = 'idle';
    return;
  }

  if (p.state === 'skill' || p.state === 'hurt' || p.state === 'petting') {
    p.stateTimer -= dt;
    moveWithCollisions(ctx.tiles, ctx.props, p, p.vx * dt, p.vy * dt);
    p.vx *= 0.84;
    p.vy *= 0.84;
    if (p.stateTimer <= 0) p.state = 'idle';
    return;
  }

  // ---- Crisp 0-Lag Free Movement ----
  const baseSpeed = p.hearthBuffTimer > 0 ? 6.15 : 5.55;
  const wetSlow = isTileWet(ctx.tiles, p.x, p.y) ? 0.86 : 1.0;
  if (isMoving) {
    p.state = 'move';
    p.vx = moveDir.x * baseSpeed * wetSlow;
    p.vy = moveDir.y * baseSpeed * wetSlow;
    if (!input.hasAimVector || !getActiveWeapon(p).ranged) {
      p.facingX = moveDir.x;
      p.facingY = moveDir.y;
    } else {
      p.facingX = aimDir.x;
      p.facingY = aimDir.y;
    }
    moveWithCollisions(ctx.tiles, ctx.props, p, p.vx * dt, p.vy * dt);
    p.stepTimer -= dt;
    if (p.stepTimer <= 0) {
      p.stepTimer = 0.29;
      const t = ctx.tiles[Math.floor(p.y) * WORLD_SIZE + Math.floor(p.x)];
      ctx.audio.playStep(t === 'water' || t === 'mire' ? 'water' : t === 'cobble' || t === 'barrow' ? 'stone' : 'grass');
      ctx.particles.push({
        x: p.x,
        y: p.y,
        z: 1,
        vx: -p.vx * 0.15,
        vy: -p.vy * 0.15,
        vz: 3,
        size: 2,
        color: t === 'water' ? '#96d1e3' : '#b5aebc',
        alpha: 0.45,
        life: 0.25,
        maxLife: 0.25,
      });
    }
  } else {
    p.state = 'idle';
    p.vx = 0;
    p.vy = 0;
    if (input.hasAimVector) {
      p.facingX = aimDir.x;
      p.facingY = aimDir.y;
    }
  }
}

function executePlayerAttackHit(
  ctx: CombatContext,
  p: PlayerEntity,
  weaponId: WeaponId,
  isFinisher: boolean
): void {
  const wep = WEAPONS[weaponId];
  const upg = ctx.inventory.weaponUpgrades[weaponId] ?? 0;
  const dmgMult = (1 + upg * 0.2) * (isFinisher ? 1.45 : 1) * (p.hearthBuffTimer > 0 ? 1.15 : 1);
  const el: ElementType = p.bladeOil !== 'none' ? p.bladeOil : wep.element;
  const angle = Math.atan2(p.facingY, p.facingX);

  if (wep.ranged) {
    // Twin-stick Storm-Sling projectile!
    ctx.projectiles.push({
      id: `pr_${projSeq++}`,
      x: p.x + p.facingX * 0.45,
      y: p.y + p.facingY * 0.45,
      vx: p.facingX * 15.5,
      vy: p.facingY * 15.5,
      radius: 0.28,
      damage: Math.round(wep.damage * dmgMult),
      poiseDamage: wep.poiseDamage * (isFinisher ? 1.4 : 1),
      element: el,
      team: p.team,
      ownerId: p.id,
      life: 0.65,
      maxLife: 0.65,
      color: el === 'fire' ? '#ff9c2a' : el === 'frost' ? '#b0dbf5' : wep.color,
      pierce: isFinisher ? 2 : 0,
      reflectable: true,
      hitIds: new Set(),
    });
    spawnBurstParticles(ctx.particles, p.x + p.facingX * 0.5, p.y + p.facingY * 0.5, wep.color, 5, 1.5, true);
    return;
  }

  // Crisp visual slash arc!
  ctx.slashes.push({
    x: p.x,
    y: p.y,
    angle,
    arc: wep.arc,
    radius: wep.range * (isFinisher ? 1.15 : 1),
    color: el === 'fire' ? '#ff9c2a' : el === 'frost' ? '#96e8ff' : wep.color,
    life: 0.14,
    maxLife: 0.14,
  });

  // Check interactive oil barrels!
  for (let i = ctx.props.length - 1; i >= 0; i--) {
    const pr = ctx.props[i];
    if (pr.kind !== 'oilbarrel') continue;
    const d = dist(p.x, p.y, pr.x, pr.y);
    if (d <= wep.range + 0.6) {
      ctx.props.splice(i, 1);
      if (el === 'fire') {
        triggerBlazeExplosion(ctx.chem, pr.x, pr.y, 3.0, p.team);
      } else {
        spawnHazard(ctx.chem, pr.x, pr.y, 2.4, 'oil', 12, p.team);
        ctx.audio.playElement('water');
        ctx.texts.push({ x: pr.x, y: pr.y - 0.5, text: 'OIL SPILLED!', color: '#c48f5a', life: 0.9, maxLife: 0.9, scale: 1 });
      }
    }
  }

  // Check Enemies in melee arc
  let landed = false;
  for (const e of ctx.enemies) {
    if (e.hp <= 0 || e.team === p.team) continue;
    const d = dist(p.x, p.y, e.x, e.y);
    if (d > wep.range + e.radius) continue;
    const toE = Math.atan2(e.y - p.y, e.x - p.x);
    if (Math.abs(angleDiff(angle, toE)) > wep.arc * 0.55 && d > 0.9) continue;

    // Riposte multiplier against staggered enemies!
    const isRiposte = e.aiState === 'staggered';
    const finalDmg = Math.round(wep.damage * dmgMult * (isRiposte ? 2.1 : 1));
    const finalPoise = wep.poiseDamage * (isFinisher ? 1.5 : 1);
    const kb = normalize(e.x - p.x, e.y - p.y);

    // Shield Vanguard front-block check (rewards flanking or heavy poise breaks!)
    const facingPlayer = e.facingX * -kb.x + e.facingY * -kb.y > 0.35;
    if (e.kind === 'vanguard' && !isFinisher && !isRiposte && facingPlayer && e.aiState !== 'windup') {
      damageEnemy(ctx, e, Math.round(finalDmg * 0.45), finalPoise * 0.8, el, kb.x * 1.5, kb.y * 1.5, p);
      ctx.texts.push({ x: e.x, y: e.y - 0.6, text: 'GUARDED', color: '#b5aebc', life: 0.65, maxLife: 0.65, scale: 0.85 });
    } else {
      if (isRiposte) {
        ctx.texts.push({ x: e.x, y: e.y - 0.8, text: 'RIPOSTE!', color: '#ffe27a', life: 0.95, maxLife: 0.95, scale: 1.3 });
        if (p.runes.includes('vampiric_ember')) healCoopAllies(ctx, p, 20);
      }
      damageEnemy(ctx, e, finalDmg, finalPoise, el, kb.x * (isFinisher ? 5.5 : 3.2), kb.y * (isFinisher ? 5.5 : 3.2), p);
      if (weaponId === 'emberknives') e.status.bleeding = Math.max(e.status.bleeding, 4);
    }
    landed = true;
  }

  // PvP / Friendly-Fire player hits!
  for (const other of ctx.players) {
    if (other.id === p.id || other.state === 'downed') continue;
    const hostile = other.team !== p.team;
    if (!hostile && !ctx.friendlyFire) continue;
    const d = dist(p.x, p.y, other.x, other.y);
    if (d > wep.range + 0.45) continue;
    const toO = Math.atan2(other.y - p.y, other.x - p.x);
    if (Math.abs(angleDiff(angle, toO)) > wep.arc * 0.55) continue;
    const mult = hostile ? 0.7 : 0.35;
    damagePlayer(ctx, other, Math.round(wep.damage * dmgMult * mult), el, p);
    landed = true;
  }

  // Twin-Echo Rune triggers a bonus spectral follow-up on 3rd combo hit!
  if (isFinisher && p.runes.includes('twin_echo')) {
    ctx.slashes.push({
      x: p.x + p.facingX * 0.6,
      y: p.y + p.facingY * 0.6,
      angle,
      arc: wep.arc * 1.15,
      radius: wep.range * 1.25,
      color: '#d482ff',
      life: 0.22,
      maxLife: 0.22,
    });
    for (const e of ctx.enemies) {
      if (e.hp > 0 && dist(p.x, p.y, e.x, e.y) <= wep.range + 1.1) {
        damageEnemy(ctx, e, Math.round(wep.damage * 0.75), 18, 'none', 0, 0, p);
      }
    }
  }

  if (landed) {
    p.energy = Math.min(100, p.energy + (isFinisher ? 18 : 11));
    ctx.audio.playHit(isFinisher);
    ctx.onHitstop(isFinisher ? 0.065 : 0.036);
    ctx.onCameraShake(isFinisher ? 5.5 : 2.6);
    ctx.onRumble(p.slot, isFinisher ? 0.65 : 0.25, isFinisher ? 0.45 : 0.2, isFinisher ? 110 : 55);
  }
}

function executeWeaponSkill(ctx: CombatContext, p: PlayerEntity): void {
  const wep = getActiveWeapon(p);
  const upg = ctx.inventory.weaponUpgrades[wep.id] ?? 0;
  const mult = 1 + upg * 0.22;

  if (wep.id === 'ashblade') {
    // Hearth-Cleave fiery shockwave!
    ctx.audio.playElement('fire');
    ctx.projectiles.push({
      id: `pr_${projSeq++}`,
      x: p.x + p.facingX * 0.5,
      y: p.y + p.facingY * 0.5,
      vx: p.facingX * 11,
      vy: p.facingY * 11,
      radius: 0.85,
      damage: Math.round(40 * mult),
      poiseDamage: 42,
      element: 'fire',
      team: p.team,
      ownerId: p.id,
      life: 0.55,
      maxLife: 0.55,
      color: '#ff9c2a',
      pierce: 4,
      reflectable: false,
      hitIds: new Set(),
    });
    spawnHazard(ctx.chem, p.x + p.facingX * 1.4, p.y + p.facingY * 1.4, 1.3, 'fire', 3.5, p.team);
  } else if (wep.id === 'emberknives') {
    // Cinder-Blink: oil drop + explosive dash forward!
    ctx.audio.playDash();
    spawnHazard(ctx.chem, p.x, p.y, 1.9, 'oil', 7, p.team);
    p.vx = p.facingX * 16;
    p.vy = p.facingY * 16;
    p.invulnTimer = 0.28;
    spawnBurstParticles(ctx.particles, p.x, p.y, '#ff9c2a', 14, 3, true);
  } else if (wep.id === 'halberd') {
    // Earthshaker 360° posture slam!
    ctx.audio.playHit(true);
    ctx.onCameraShake(7);
    ctx.slashes.push({
      x: p.x,
      y: p.y,
      angle: 0,
      arc: Math.PI * 2,
      radius: 2.9,
      color: '#b0dbf5',
      life: 0.22,
      maxLife: 0.22,
    });
    spawnHazard(ctx.chem, p.x, p.y, 2.5, 'frost', 4.5, p.team);
    for (const e of ctx.enemies) {
      if (e.hp > 0 && e.team !== p.team && dist(p.x, p.y, e.x, e.y) <= 3.1) {
        const kb = normalize(e.x - p.x, e.y - p.y);
        damageEnemy(ctx, e, Math.round(46 * mult), 75, 'frost', kb.x * 6, kb.y * 6, p);
      }
    }
  } else {
    // Storm-Sling Tempest 3-bolt lightning fan!
    ctx.audio.playElement('lightning');
    const base = Math.atan2(p.facingY, p.facingX);
    for (const off of [-0.24, 0, 0.24]) {
      const a = base + off;
      ctx.projectiles.push({
        id: `pr_${projSeq++}`,
        x: p.x + Math.cos(a) * 0.5,
        y: p.y + Math.sin(a) * 0.5,
        vx: Math.cos(a) * 16,
        vy: Math.sin(a) * 16,
        radius: 0.34,
        damage: Math.round(30 * mult),
        poiseDamage: 26,
        element: 'lightning',
        team: p.team,
        ownerId: p.id,
        life: 0.65,
        maxLife: 0.65,
        color: '#b0dbf5',
        pierce: 2,
        reflectable: true,
        hitIds: new Set(),
      });
    }
  }

  // Rune Synergy hooks on Skill cast!
  if (p.runes.includes('bramble_nova')) {
    spawnHazard(ctx.chem, p.x, p.y, 2.6, 'thorns', 5.5, p.team);
  }
  if (p.runes.includes('chain_spark')) {
    triggerArcLightning(ctx.chem, p.x + p.facingX * 2.2, p.y + p.facingY * 2.2, 4.0, p.team);
    // Bounce off active Hearth-Kin companion too!
    for (const pet of ctx.pets) {
      if (pet.active && pet.ownerSlot === p.slot) {
        triggerArcLightning(ctx.chem, pet.x, pet.y, 3.2, p.team);
      }
    }
  }
}

export function onParrySuccess(ctx: CombatContext, p: PlayerEntity, attacker: EnemyEntity | null): void {
  ctx.audio.playParry();
  ctx.onHitstop(0.088);
  ctx.onCameraShake(6.5);
  ctx.onRumble(p.slot, 0.85, 0.7, 140);
  p.energy = Math.min(100, p.energy + 30);
  p.stamina = Math.min(p.maxStamina, p.stamina + 35);
  p.invulnTimer = Math.max(p.invulnTimer, 0.35);
  spawnBurstParticles(ctx.particles, p.x, p.y, '#ffe27a', 18, 3.8, true);
  ctx.texts.push({ x: p.x, y: p.y - 0.8, text: 'PERFECT PARRY!', color: '#ffe27a', life: 0.95, maxLife: 0.95, scale: 1.3 });

  if (attacker) {
    attacker.poise = 0;
    attacker.aiState = 'staggered';
    attacker.stateTimer = RIPOSTE_WINDOW;
    const kb = normalize(attacker.x - p.x, attacker.y - p.y);
    attacker.vx = kb.x * 5;
    attacker.vy = kb.y * 5;
  }

  if (p.runes.includes('frost_aegis')) {
    ctx.audio.playElement('frost');
    spawnHazard(ctx.chem, p.x, p.y, 2.8, 'frost', 4.5, p.team);
    for (const e of ctx.enemies) {
      if (e.hp > 0 && dist(p.x, p.y, e.x, e.y) <= 3.2) {
        e.status.frosted = Math.max(e.status.frosted, 4.5);
        damageEnemy(ctx, e, 20, 35, 'frost', 0, 0, p);
      }
    }
  }
}

export function healCoopAllies(ctx: CombatContext, source: PlayerEntity, amount: number): void {
  for (const ally of ctx.players) {
    if (ally.team !== source.team || ally.state === 'downed') continue;
    if (dist(source.x, source.y, ally.x, ally.y) < 8) {
      ally.hp = Math.min(ally.maxHp, ally.hp + amount);
      spawnBurstParticles(ctx.particles, ally.x, ally.y, '#93ba6a', 6, 1.2, true);
    }
  }
}

export function damageEnemy(
  ctx: CombatContext,
  e: EnemyEntity,
  dmg: number,
  poiseDmg: number,
  el: ElementType,
  kbX: number,
  kbY: number,
  attacker: PlayerEntity | null
): void {
  if (e.hp <= 0) return;
  // Thermal shatter if frosted and hit heavily!
  if (e.status.frosted > 0 && (dmg >= 32 || el === 'fire')) {
    triggerThermalShatter(ctx.chem, e);
  }
  const shockMult = e.status.shocked > 0 ? 1.25 : 1;
  const finalDmg = Math.max(1, Math.round(dmg * shockMult));
  e.hp -= finalDmg;
  e.hurtFlash = 0.14;
  e.alertTimer = 8;

  if (!e.isBoss || e.aiState === 'staggered') {
    e.vx += kbX;
    e.vy += kbY;
  }

  e.poise -= poiseDmg;
  if (e.poise <= 0 && e.aiState !== 'staggered') {
    e.aiState = 'staggered';
    e.stateTimer = e.isBoss ? 1.55 : RIPOSTE_WINDOW;
    e.poise = e.maxPoise;
    ctx.audio.playParry();
    ctx.texts.push({ x: e.x, y: e.y - 0.75, text: 'STAGGERED!', color: '#ffe07d', life: 0.9, maxLife: 0.9, scale: 1.15 });
  }

  if (ctx.damageNumbers) {
    ctx.texts.push({
      x: e.x + (Math.random() - 0.5) * 0.4,
      y: e.y - 0.55,
      text: `${finalDmg}`,
      color: el === 'fire' ? '#ff9c2a' : el === 'lightning' ? '#96e8ff' : el === 'frost' ? '#b0dbf5' : '#fff8e8',
      life: 0.65,
      maxLife: 0.65,
      scale: finalDmg >= 38 ? 1.15 : 0.92,
    });
  }

  spawnBurstParticles(
    ctx.particles,
    e.x,
    e.y,
    el === 'fire' ? '#ff9c2a' : el === 'lightning' ? '#b0dbf5' : '#eb6c75',
    6,
    2.2,
    el !== 'none'
  );
  applyElementToEntity(ctx.chem, e, el, attacker?.team ?? 0);

  if (e.hp <= 0) {
    e.hp = 0;
    if (attacker) {
      attacker.kills++;
      if (attacker.runes.includes('vampiric_ember')) healCoopAllies(ctx, attacker, 12);
    }
    ctx.onEnemyKilled(e, attacker);
  }
}

export function damagePlayer(
  ctx: CombatContext,
  p: PlayerEntity,
  dmg: number,
  el: ElementType,
  attacker?: PlayerEntity | EnemyEntity
): void {
  if (p.state === 'downed' || p.invulnTimer > 0) return;
  if (p.state === 'parry') {
    onParrySuccess(ctx, p, attacker && 'kind' in attacker ? attacker : null);
    return;
  }

  p.hp = Math.max(0, p.hp - dmg);
  p.hurtFlash = 0.22;
  p.invulnTimer = 0.45;
  ctx.audio.playHurt();
  ctx.onCameraShake(4.8);
  ctx.onRumble(p.slot, 0.7, 0.5, 130);
  spawnBurstParticles(ctx.particles, p.x, p.y, '#eb6c75', 8, 2.2, false);
  if (ctx.damageNumbers) {
    ctx.texts.push({ x: p.x, y: p.y - 0.6, text: `-${dmg}`, color: '#ff6b78', life: 0.75, maxLife: 0.75, scale: 1.05 });
  }
  if (el === 'fire') spawnBurstParticles(ctx.particles, p.x, p.y, '#ff9c2a', 5, 1.5, true);

  if (p.hp <= 0) {
    p.state = 'downed';
    p.reviveProgress = 0;
    if (attacker && 'pvpScore' in attacker) attacker.pvpScore++;
    ctx.onPlayerDowned(p);
  }
}

export function updateProjectiles(ctx: CombatContext, dt: number): void {
  for (let i = ctx.projectiles.length - 1; i >= 0; i--) {
    const pr = ctx.projectiles[i];
    pr.life -= dt;
    if (pr.life <= 0) {
      ctx.projectiles.splice(i, 1);
      continue;
    }

    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;

    // Wall collision
    const tx = Math.floor(pr.x);
    const ty = Math.floor(pr.y);
    if (tx < 2 || ty < 2 || tx >= WORLD_SIZE - 2 || ty >= WORLD_SIZE - 2 || !isTileWalkable(ctx.tiles[ty * WORLD_SIZE + tx])) {
      spawnBurstParticles(ctx.particles, pr.x, pr.y, pr.color, 5, 1.5, true);
      ctx.projectiles.splice(i, 1);
      continue;
    }

    // Oil barrel ignition!
    for (let k = ctx.props.length - 1; k >= 0; k--) {
      const prop = ctx.props[k];
      if (prop.kind === 'oilbarrel' && dist(pr.x, pr.y, prop.x, prop.y) < prop.radius + pr.radius) {
        ctx.props.splice(k, 1);
        triggerBlazeExplosion(ctx.chem, prop.x, prop.y, 3.0, pr.team);
        pr.life = 0;
        break;
      }
    }
    if (pr.life <= 0) {
      ctx.projectiles.splice(i, 1);
      continue;
    }

    // Hit enemies
    const owner = ctx.players.find((pl) => pl.id === pr.ownerId) ?? null;
    let consumed = false;
    for (const e of ctx.enemies) {
      if (e.hp <= 0 || e.team === pr.team || pr.hitIds.has(e.id)) continue;
      if (dist(pr.x, pr.y, e.x, e.y) <= e.radius + pr.radius) {
        pr.hitIds.add(e.id);
        const kb = normalize(pr.vx, pr.vy);
        damageEnemy(ctx, e, pr.damage, pr.poiseDamage, pr.element, kb.x * 2.5, kb.y * 2.5, owner);
        ctx.audio.playHit(false);
        if (pr.pierce > 0) pr.pierce--;
        else {
          consumed = true;
          break;
        }
      }
    }
    if (consumed) {
      ctx.projectiles.splice(i, 1);
      continue;
    }

    // Hit players
    for (const p of ctx.players) {
      if (p.state === 'downed' || p.id === pr.ownerId) continue;
      const hostile = p.team !== pr.team;
      if (!hostile && !ctx.friendlyFire) continue;
      if (dist(pr.x, pr.y, p.x, p.y) <= 0.48 + pr.radius) {
        if (p.state === 'parry' && pr.reflectable) {
          pr.team = p.team;
          pr.ownerId = p.id;
          pr.vx = -pr.vx * 1.45;
          pr.vy = -pr.vy * 1.45;
          pr.damage = Math.round(pr.damage * 2.2);
          pr.color = '#ffe27a';
          onParrySuccess(ctx, p, null);
        } else {
          damagePlayer(ctx, p, pr.damage, pr.element, owner ?? undefined);
          ctx.projectiles.splice(i, 1);
        }
        break;
      }
    }
  }
}
