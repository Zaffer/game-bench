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
  DefenseNode,
  EnemyEntity,
  FarmPlot,
  FloatingText,
  InventoryState,
  Particle,
  PetEntity,
  PlayerEntity,
  Projectile,
  SlashArcVfx,
  StoryState,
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
  defenseNodes: DefenseNode[];
  farmPlots?: FarmPlot[];
  navGrid: Uint8Array;
  players: PlayerEntity[];
  enemies: EnemyEntity[];
  pets: PetEntity[];
  projectiles: Projectile[];
  hazards: SurfaceHazard[];
  particles: Particle[];
  slashes: SlashArcVfx[];
  texts: FloatingText[];
  inventory: InventoryState;
  story: StoryState;
  audio: AudioEngine;
  cameraX: number;
  cameraY: number;
  friendlyFire: boolean;
  damageNumbers: boolean;
  onCameraShake: (amount: number) => void;
  onHitstop: (sec: number) => void;
  onRumble: (slot: number, strong: number, weak: number, ms: number) => void;
  onEnemyKilled: (enemy: EnemyEntity, killer: PlayerEntity | null) => void;
  onPlayerDowned: (player: PlayerEntity) => void;
  onHearthDamaged: (dmg: number) => void;
  onBossBark: (line: string) => void;
  onCrateBroken: (x: number, y: number) => void;
  onSecretBroken?: (x: number, y: number, propId: string) => void;
  onBrazierIgnited?: (propId: string) => void;
  onPropRemoved?: (propId: string) => void;
  onDefenseDestroyed?: () => void;
  onSpawnDecal?: (x: number, y: number, kind: 'scorch' | 'frost') => void;
  onNetHit?: (
    kind: 'enemy_hit' | 'pvp_hit' | 'player_hit' | 'parry_stagger',
    targetId: string,
    dmg: number,
    poise: number,
    el: ElementType,
    sourceX?: number,
    sourceY?: number,
    sourceId?: string
  ) => void;
  onNetRevive?: (targetId: string) => void;
  onNetProjectile?: (
    x: number,
    y: number,
    vx: number,
    vy: number,
    dmg: number,
    poise: number,
    el: ElementType,
    color: string,
    pierce: number,
    breaksGuard?: boolean,
    volleyTag?: string
  ) => void;
  onNetReflect?: (projId: string, x: number, y: number, vx: number, vy: number, dmg: number) => void;
  onNetPartyBuff?: (targetId: string, action: 'heal' | 'stew' | 'loaf' | 'oil' | 'flask' | 'wayshrine', amount: number, el?: ElementType) => void;
  onNetSlash?: (x: number, y: number, angle: number, color: string) => void;
  onNetSynergy?: (x: number, y: number, fromX?: number, fromY?: number, isPet?: boolean) => void;
  onNetPropHit?: (propId: string, dmg: number, el: ElementType, px: number, py: number) => void;
  isNetClient?: boolean;
  pvpModifier?: 'standard' | 'oil_chaos' | 'sekiro_parry';
  riftBoons?: string[];
  riftMutators?: string[];
  chem: ChemistryContext;
}

let projSeq = 1;

export function stereoPan(ctx: CombatContext, x: number, y: number): number {
  return clamp(((x - ctx.cameraX) - (y - ctx.cameraY)) * 0.085, -0.82, 0.82);
}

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
    charm: null,
    chargeRatio: 0,
    lastElementApplied: 'none',
    dashTrail: [],
    bladeOil: 'none',
    bladeOilTimer: 0,
    hearthBuffTimer: 0,
    hearthBuffName: '',
    loafBuffTimer: 0,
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

// Fast 3-sample tile + solid pillar LOS guard preventing melee/PvP attacks from clipping through walls, palisades & Crucible obelisks!
export function hasMeleeLineOfSight(
  tiles: TileKind[],
  ax: number,
  ay: number,
  bx: number,
  by: number,
  props?: WorldProp[]
): boolean {
  for (const t of [0.25, 0.5, 0.75]) {
    const wx = ax + (bx - ax) * t;
    const wy = ay + (by - ay) * t;
    const sx = Math.floor(wx);
    const sy = Math.floor(wy);
    if (sx < 0 || sy < 0 || sx >= WORLD_SIZE || sy >= WORLD_SIZE) return false;
    const tile = tiles[sy * WORLD_SIZE + sx];
    if (tile === 'wall' || tile === 'palisade') return false;
    if (props) {
      for (const pr of props) {
        if (!pr.solid || pr.kind === 'oilbarrel' || pr.kind === 'crate') continue;
        if (dist(wx, wy, pr.x, pr.y) < pr.radius + 0.12) return false;
      }
    }
  }
  return true;
}

// Accurate circle-vs-tile-grid + circle-vs-prop + optional solid Spike Barricade wall sliding!
export function moveWithCollisions(
  tiles: TileKind[],
  props: WorldProp[],
  entity: { x: number; y: number; radius?: number },
  dx: number,
  dy: number,
  solidDefenseNodes?: DefenseNode[],
  noSlide = false
): boolean {
  const r = entity.radius ?? 0.34;
  const sampleOff = r * 0.72;
  const isPointFree = (cx: number, cy: number): boolean => {
    if (cx < 3.2 || cy < 3.2 || cx > WORLD_SIZE - 3.2 || cy > WORLD_SIZE - 3.2) return false;
    // Check 4 footprint corners against wall/palisade tiles
    for (const [ox, oy] of [
      [-sampleOff, -sampleOff],
      [sampleOff, -sampleOff],
      [-sampleOff, sampleOff],
      [sampleOff, sampleOff],
    ]) {
      const t = tiles[Math.floor(cy + oy) * WORLD_SIZE + Math.floor(cx + ox)];
      if (!isTileWalkable(t)) return false;
    }
    for (let i = 0; i < props.length; i++) {
      const pr = props[i];
      if (!pr.solid) continue;
      if (Math.abs(pr.x - cx) > 2.2 || Math.abs(pr.y - cy) > 2.2) continue;
      if (dist(cx, cy, pr.x, pr.y) < r + pr.radius) return false;
    }
    if (solidDefenseNodes) {
      for (let i = 0; i < solidDefenseNodes.length; i++) {
        const n = solidDefenseNodes[i];
        if (n.kind !== 'barricade' || n.hp <= 0) continue;
        if (Math.abs(n.x - cx) > 2.2 || Math.abs(n.y - cy) > 2.2) continue;
        if (dist(cx, cy, n.x, n.y) < r + 1.05) return false;
      }
    }
    return true;
  };

  if (isPointFree(entity.x + dx, entity.y + dy)) {
    entity.x += dx;
    entity.y += dy;
    return true;
  }
  if (noSlide) return false;
  if (isPointFree(entity.x + dx, entity.y)) {
    entity.x += dx;
    return true;
  }
  if (isPointFree(entity.x, entity.y + dy)) {
    entity.y += dy;
    return true;
  }
  return false;
}

export function separateActors(ctx: CombatContext, dt: number): void {
  const pushRate = Math.min(1, dt * 10);
  // Soft Player <-> Player separation so co-op Wardens never fuse into one overlapping sprite!
  for (let i = 0; i < ctx.players.length; i++) {
    const a = ctx.players[i];
    if (a.state === 'downed') continue;
    for (let j = i + 1; j < ctx.players.length; j++) {
      const b = ctx.players[j];
      if (b.state === 'downed') continue;
      const d = dist(a.x, a.y, b.x, b.y);
      const minD = 0.92;
      if (d < minD && d > 0.001) {
        const nx = (a.x - b.x) / d;
        const ny = (a.y - b.y) / d;
        const push = (minD - d) * 0.5 * pushRate;
        moveWithCollisions(ctx.tiles, ctx.props, a, nx * push, ny * push);
        moveWithCollisions(ctx.tiles, ctx.props, b, -nx * push, -ny * push);
      }
    }
  }
  // Soft Player <-> Enemy/Boss separation so P1 & Ser Aldric / bosses keep crisp silhouettes (skip submerged Matriarch!)
  for (const p of ctx.players) {
    if (p.state === 'downed' || p.state === 'dash') continue;
    for (const e of ctx.enemies) {
      if (e.hp <= 0 || e.submerged) continue;
      const minD = 0.55 + e.radius;
      const d = dist(p.x, p.y, e.x, e.y);
      if (d < minD && d > 0.001) {
        const nx = (p.x - e.x) / d;
        const ny = (p.y - e.y) / d;
        const push = (minD - d) * 0.55 * pushRate;
        moveWithCollisions(ctx.tiles, ctx.props, p, nx * push, ny * push);
        if (!e.isBoss) moveWithCollisions(ctx.tiles, ctx.props, e, -nx * push * 0.5, -ny * push * 0.5);
      }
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
  p.flashSwapTimer = Math.max(0, (p.flashSwapTimer ?? 0) - dt);
  p.invulnTimer = Math.max(0, p.invulnTimer - dt);
  p.perfectDodgeCooldown = Math.max(0, (p.perfectDodgeCooldown ?? 0) - dt);
  p.shadowChargeTimer = Math.max(0, (p.shadowChargeTimer ?? 0) - dt);
  p.hurtFlash = Math.max(0, p.hurtFlash - dt);
  p.bladeOilTimer = Math.max(0, p.bladeOilTimer - dt);
  if (p.bladeOilTimer <= 0) p.bladeOil = 'none';
  p.hearthBuffTimer = Math.max(0, p.hearthBuffTimer - dt);
  if (p.hearthBuffTimer <= 0) p.hearthBuffName = '';
  p.loafBuffTimer = Math.max(0, (p.loafBuffTimer ?? 0) - dt);
  // Dynamically reconcile Max Stamina so Iron-Wheat Loaf buff cleanly expires instead of leaking permanently!
  const targetMaxStam = p.loafBuffTimer > 0 ? 125 : 100;
  if (p.maxStamina !== targetMaxStam) {
    p.maxStamina = targetMaxStam;
    p.stamina = Math.min(p.stamina, p.maxStamina);
  }
  p.comboResetTimer = Math.max(0, p.comboResetTimer - dt);
  if (p.comboResetTimer <= 0) p.comboStep = 0;

  // Fade dash afterimages
  for (let i = p.dashTrail.length - 1; i >= 0; i--) {
    p.dashTrail[i].alpha -= dt * 4.5;
    if (p.dashTrail[i].alpha <= 0) p.dashTrail.splice(i, 1);
  }

  // Reset hold-charge cleanly if hurt, downed, or parrying (prevents phantom Heavy release after staggering!)
  if (p.state === 'downed' || p.state === 'hurt' || p.state === 'parry') {
    input.attackChargeTime = 0;
    input.chargeReleaseBuffer = 0;
    p.chargeRatio = 0;
  }
  // Visible Hold-Charge Heavy Stance ratio (0..1) + Crisp Charge-Ready Bell Chime (synced at 0.48s & during heavy_windup!)
  const prevCharge = p.chargeRatio;
  if (p.state === 'heavy_windup') {
    p.chargeRatio = clamp(1 - p.stateTimer / 0.3, 0.2, 1);
  } else if (p.state !== 'downed' && p.state !== 'hurt' && p.state !== 'parry') {
    p.chargeRatio = input.attackHeld && input.attackChargeTime >= 0.22 ? clamp((input.attackChargeTime - 0.22) / 0.28, 0.12, 1) : 0;
  }
  if (prevCharge < 0.95 && p.chargeRatio >= 0.95) {
    ctx.audio.playChargeReady(stereoPan(ctx, p.x, p.y));
    spawnBurstParticles(ctx.particles, p.x, p.y, '#ffe27a', 6, 1.5, true);
  }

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
          triggerPhoenixRekindle(ctx, p, ally);
          ctx.onNetRevive?.(p.id);
        }
      }
    }
    if (!beingRevived && livingAllies.length > 0) {
      p.reviveProgress = Math.max(0, p.reviveProgress - dt * 0.2);
    }
    return;
  }

  const loafBonus = p.loafBuffTimer > 0 ? 1.38 : p.hearthBuffTimer > 0 ? 1.25 : 1.0;
  const spurBonus = p.charm === 'charm_spur' ? 1.32 : 1.0;
  const goldenBlessingBonus = !ctx.pvpModifier && ctx.story.endingChoice === 'rekindle' ? 1.12 : 1.0;
  const stamRegen = 34 * loafBonus * spurBonus * goldenBlessingBonus;
  p.staminaRegenDelay = Math.max(0, (p.staminaRegenDelay ?? 0) - dt);
  if ((p.state === 'idle' || p.state === 'move') && p.staminaRegenDelay <= 0) {
    p.stamina = Math.min(p.maxStamina, p.stamina + stamRegen * dt);
  }
  if (p.hearthBuffTimer > 0 && p.hp < p.maxHp) {
    p.hp = Math.min(p.maxHp, p.hp + 2.4 * dt);
  }

  // Deterministic Magma floor hazard tick (0.45s cadence — fair & predictable!)
  const standTile = ctx.tiles[Math.floor(p.y) * WORLD_SIZE + Math.floor(p.x)];
  if (standTile === 'magma' && p.state !== 'dash') {
    p.magmaTickTimer = (p.magmaTickTimer ?? 0.25) - dt;
    if (p.magmaTickTimer <= 0 && p.invulnTimer <= 0) {
      p.magmaTickTimer = 0.45;
      damagePlayer(ctx, p, 6, 'fire', undefined, true);
    }
  } else {
    p.magmaTickTimer = 0.2;
  }

  const moveDir = screenDirToWorldDir(input.moveX, input.moveY);
  const isMoving = Math.hypot(input.moveX, input.moveY) > 0.08;
  const aimDir = input.hasAimVector ? screenDirToWorldDir(input.aimX, input.aimY) : moveDir;

  // Weapon-Swap Cancel (R/Tab/RB): silky flow out of late attack/skill recovery -> arms Hades/DMC FLASH-SWAP STRIKE!
  const canSwapCancel = (p.state === 'attack' || p.state === 'skill') && p.stateTimer <= 0.16;
  if (input.swapBuffer > 0 && (p.state === 'idle' || p.state === 'move' || canSwapCancel)) {
    input.swapBuffer = 0;
    p.weaponIndex = p.weaponIndex === 0 ? 1 : 0;
    if (canSwapCancel) {
      p.state = 'idle';
      p.stateTimer = 0;
      p.flashSwapTimer = 1.35;
      ctx.audio.playFlashSwap(stereoPan(ctx, p.x, p.y));
      spawnBurstParticles(ctx.particles, p.x, p.y, '#ffe27a', 10, 2.5, true);
      ctx.texts.push({
        x: p.x,
        y: p.y - 0.72,
        text: `FLASH-SWAP · ${getActiveWeapon(p).name}!`,
        color: '#ffe27a',
        life: 0.82,
        maxLife: 0.82,
        scale: 1.02,
      });
    } else {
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
  }

  if (input.potionBuffer > 0) {
    input.potionBuffer = 0;
    if (p.potions <= 0) {
      ctx.audio.playStaminaEmpty(stereoPan(ctx, p.x, p.y));
      if (!ctx.texts.some((t) => t.text === 'NO FLASKS' && t.life > 0.35)) {
        ctx.texts.push({ x: p.x, y: p.y - 0.75, text: 'NO FLASKS', color: '#eb6c75', life: 0.6, maxLife: 0.6, scale: 0.85 });
      }
    } else if (p.hp < p.maxHp) {
      p.potions--;
      const heal = Math.round(p.maxHp * 0.55);
      p.hp = Math.min(p.maxHp, p.hp + heal);
      ctx.audio.playFlaskDrink(stereoPan(ctx, p.x, p.y));
      spawnBurstParticles(ctx.particles, p.x, p.y, '#93ba6a', 12, 1.8, true);
      ctx.texts.push({ x: p.x, y: p.y - 0.6, text: `+${heal} HP`, color: '#93ba6a', life: 0.9, maxLife: 0.9, scale: 1.05 });
    }
  }

  const wep = getActiveWeapon(p);
  const canCancelAttack =
    (p.state === 'attack' && p.attackHitApplied && p.stateTimer <= wep.recovery * 0.85) ||
    (p.state === 'skill' && p.stateTimer <= 0.11) ||
    (p.state === 'heavy_windup' && p.stateTimer >= 0.08);
  // Early melee windup cancel (first 65% of swing startup) lets Halberd/Ashblade cancel cleanly into clutch Dash or Parry!
  const canWindupCancel =
    p.state === 'attack' && !p.attackHitApplied && p.stateTimer >= wep.active + wep.recovery + wep.windup * 0.35;
  const canComboChain =
    p.state === 'attack' && p.attackHitApplied && p.comboStep < 3 && p.stateTimer <= wep.recovery * 0.52;
  const canDashAttack = p.state === 'dash' && p.stateTimer <= DASH_DURATION * 0.45;

  // Dash (i-frames + Cinder-Step + cancels recovery & early melee windup + afterimage ghosts + non-stalling low-stamina cue!)
  const dashCd = p.charm === 'charm_spur' ? DASH_COOLDOWN * 0.78 : DASH_COOLDOWN;
  if (
    input.dashBuffer > 0 &&
    p.dashCooldown <= 0 &&
    (p.state === 'idle' || p.state === 'move' || canCancelAttack || canWindupCancel)
  ) {
    if (p.stamina < 15) {
      input.dashBuffer = 0;
      ctx.audio.playStaminaEmpty(stereoPan(ctx, p.x, p.y));
      if (!ctx.texts.some((t) => t.text === 'LOW STM' && t.life > 0.3)) {
        ctx.texts.push({ x: p.x, y: p.y - 0.8, text: 'LOW STM', color: '#eb6c75', life: 0.5, maxLife: 0.5, scale: 0.8 });
      }
    } else {
      input.dashBuffer = 0;
      p.stamina -= 15;
      p.staminaRegenDelay = 0.36;
      p.state = 'dash';
      p.stateTimer = DASH_DURATION;
      p.dashCooldown = dashCd;
      p.invulnTimer = Math.max(p.invulnTimer, DASH_IFRAMES);
      const dir = isMoving ? moveDir : normalize(p.facingX, p.facingY);
      p.facingX = dir.x;
      p.facingY = dir.y;
      p.vx = dir.x * 13.8;
      p.vy = dir.y * 13.8;
      p.dashTrail.push({ x: p.x, y: p.y, alpha: 0.72 });
      ctx.audio.playDash(stereoPan(ctx, p.x, p.y));
      spawnBurstParticles(ctx.particles, p.x, p.y, '#dfd9e2', 7, 1.4, false);
      const blazeDashRank = Math.min(3, (ctx.riftBoons ?? []).filter((b) => b === 'boon_blaze_dash').length);
      if (p.runes.includes('cinder_step') || blazeDashRank > 0) {
        const bRad = 1.25 + Math.max(0, blazeDashRank - 1) * 0.4;
        const bDur = 3.4 + Math.max(0, blazeDashRank - 1) * 1.2;
        spawnHazard(ctx.chem, p.x, p.y, bRad, 'fire', bDur, p.team);
      }
      return;
    }
  }

  // Directional Sekiro/Elden Ring Parry (10 Stamina cost, refunded + bonus on Perfect Parry; cancels early windup!)
  if (
    input.parryBuffer > 0 &&
    p.parryCooldown <= 0 &&
    (p.state === 'idle' || p.state === 'move' || canCancelAttack || canWindupCancel)
  ) {
    if (p.stamina < 10) {
      input.parryBuffer = 0;
      ctx.audio.playStaminaEmpty(stereoPan(ctx, p.x, p.y));
      if (!ctx.texts.some((t) => t.text === 'LOW STM' && t.life > 0.3)) {
        ctx.texts.push({ x: p.x, y: p.y - 0.8, text: 'LOW STM', color: '#eb6c75', life: 0.5, maxLife: 0.5, scale: 0.8 });
      }
    } else {
      input.parryBuffer = 0;
      p.stamina -= 10;
      p.staminaRegenDelay = 0.32;
      p.state = 'parry';
      p.stateTimer = p.charm === 'charm_oak' ? PARRY_WINDOW * 1.25 : PARRY_WINDOW;
      p.parryCooldown = PARRY_COOLDOWN + 0.14;
      if (input.hasAimVector) {
        p.facingX = aimDir.x;
        p.facingY = aimDir.y;
      } else if (isMoving) {
        p.facingX = moveDir.x;
        p.facingY = moveDir.y;
      }
      ctx.audio.playSwing(1.35, stereoPan(ctx, p.x, p.y));
      return;
    }
  }

  // Weapon Signature Skill
  if (
    input.skillBuffer > 0 &&
    p.skillCooldown <= 0 &&
    (p.state === 'idle' || p.state === 'move' || canCancelAttack)
  ) {
    if (p.energy < 25) {
      input.skillBuffer = 0;
      ctx.audio.playStaminaEmpty(stereoPan(ctx, p.x, p.y));
      if (!ctx.texts.some((t) => t.text === 'LOW EMB' && t.life > 0.35)) {
        ctx.texts.push({ x: p.x, y: p.y - 0.8, text: 'LOW EMB', color: '#ffae3b', life: 0.5, maxLife: 0.5, scale: 0.8 });
      }
    } else {
      input.skillBuffer = 0;
      p.energy -= 25;
      p.state = 'skill';
      p.stateTimer = 0.22;
      p.skillCooldown = 1.5;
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
  }

  // TRUE Charged Heavy Attack: Hold-Release unleashes immediately; dedicated Shift+LMB/L/RT enters 0.30s heavy_windup (NEVER re-triggers mid-heavy_windup!)
  const heavyCost = wep.staminaCost * 1.25;
  if (
    (input.heavyBuffer > 0 || input.chargeReleaseBuffer > 0 || input.attackReleased) &&
    p.state !== 'heavy_windup' &&
    (p.state === 'idle' || p.state === 'move' || canComboChain || canCancelAttack)
  ) {
    if (p.stamina < heavyCost) {
      input.heavyBuffer = 0;
      input.chargeReleaseBuffer = 0;
      ctx.audio.playStaminaEmpty(stereoPan(ctx, p.x, p.y));
      if (!ctx.texts.some((t) => t.text === 'LOW STM' && t.life > 0.3)) {
        ctx.texts.push({ x: p.x, y: p.y - 0.8, text: 'LOW STM', color: '#eb6c75', life: 0.55, maxLife: 0.55, scale: 0.82 });
      }
    } else {
      const fromHoldRelease = input.chargeReleaseBuffer > 0 || input.attackReleased;
      input.heavyBuffer = 0;
      input.chargeReleaseBuffer = 0;
      input.attackBuffer = 0;
      p.stamina = Math.max(0, p.stamina - heavyCost);
      p.staminaRegenDelay = 0.45;
      if (input.hasAimVector) {
        p.facingX = aimDir.x;
        p.facingY = aimDir.y;
      } else if (isMoving) {
        p.facingX = moveDir.x;
        p.facingY = moveDir.y;
      }
      if (fromHoldRelease) {
        p.state = 'skill';
        p.stateTimer = 0.28;
        executeChargedHeavy(ctx, p);
      } else {
        p.state = 'heavy_windup';
        p.stateTimer = 0.3;
        ctx.audio.playSwing(0.68, stereoPan(ctx, p.x, p.y));
        spawnBurstParticles(ctx.particles, p.x, p.y, '#ffe27a', 5, 1.4, true);
      }
      return;
    }
  }

  // Crisp Tap-Combo Chain + Dash-Attack + Subtle Isometric Melee Aim-Magnetism!
  if (
    input.attackBuffer > 0 &&
    (p.state === 'idle' || p.state === 'move' || canComboChain || canDashAttack)
  ) {
    if (p.stamina < wep.staminaCost) {
      input.attackBuffer = 0;
      ctx.audio.playStaminaEmpty(stereoPan(ctx, p.x, p.y));
      if (!ctx.texts.some((t) => t.text === 'LOW STM' && t.life > 0.3)) {
        ctx.texts.push({ x: p.x, y: p.y - 0.8, text: 'LOW STM', color: '#eb6c75', life: 0.55, maxLife: 0.55, scale: 0.82 });
      }
    } else {
      const isDashStrike = canDashAttack;
      input.attackBuffer = 0;
      p.stamina = Math.max(0, p.stamina - wep.staminaCost);
      p.staminaRegenDelay = 0.34;
      p.state = 'attack';
      p.attackHitApplied = false;
      p.attackHitIds = new Set();
      // Latch Flash-Swap buff across ALL active frames of multi-frame melee swings (never whiffs on frame 2+!)
      if ((p.flashSwapTimer ?? 0) > 0) {
        p.flashSwapTimer = 0;
        p.flashSwapSwingActive = true;
        spawnBurstParticles(ctx.particles, p.x, p.y, '#ffe27a', 10, 2.6, true);
        ctx.texts.push({ x: p.x, y: p.y - 0.95, text: 'FLASH-SWAP!', color: '#ffe27a', life: 0.72, maxLife: 0.72, scale: 1.08 });
      } else {
        p.flashSwapSwingActive = false;
      }
      p.comboStep = isDashStrike ? 2 : (p.comboStep % 3) + 1;
      // Scale combo continuation window by weapon swing duration so heavy Halberd combos feel silky-smooth!
      p.comboResetTimer = wep.windup + wep.active + wep.recovery + 0.52;
      const isFinisher = p.comboStep === 3;
      p.stateTimer = wep.windup + wep.active + (isFinisher ? wep.recovery * 1.08 : wep.recovery);

      if (input.hasAimVector) {
        p.facingX = aimDir.x;
        p.facingY = aimDir.y;
      } else if (isMoving) {
        p.facingX = moveDir.x;
        p.facingY = moveDir.y;
      }
      // Subtle Isometric Melee Aim-Magnetism: gently locks onto nearby foe in front cone so diagonal swings feel super crisp!
      if (!wep.ranged && !input.hasAimVector) {
        let bestE: EnemyEntity | null = null;
        let bestD = 3.1;
        const fAng = Math.atan2(p.facingY, p.facingX);
        for (const e of ctx.enemies) {
          if (e.hp <= 0 || e.submerged || e.team === p.team) continue;
          const d = dist(p.x, p.y, e.x, e.y);
          if (d < bestD && Math.abs(angleDiff(fAng, Math.atan2(e.y - p.y, e.x - p.x))) < 1.25) {
            bestD = d;
            bestE = e;
          }
        }
        if (bestE) {
          const snap = normalize(bestE.x - p.x, bestE.y - p.y);
          p.facingX = snap.x;
          p.facingY = snap.y;
        }
      }
      if (!wep.ranged) {
        const lunge = isDashStrike ? 7.2 : isFinisher ? 5.6 : 3.4;
        p.vx = p.facingX * lunge;
        p.vy = p.facingY * lunge;
      }
      ctx.audio.playWeaponAttack(wep.id, p.comboStep, stereoPan(ctx, p.x, p.y));
      return;
    }
  }

  // ---- State Machine ----
  if (p.state === 'heavy_windup') {
    p.stateTimer -= dt;
    if (isMoving) {
      moveWithCollisions(ctx.tiles, ctx.props, p, moveDir.x * 1.8 * dt, moveDir.y * 1.8 * dt);
    }
    if (input.hasAimVector) {
      p.facingX = aimDir.x;
      p.facingY = aimDir.y;
    }
    if (p.stateTimer <= 0) {
      p.state = 'skill';
      p.stateTimer = 0.28;
      p.chargeRatio = 0;
      executeChargedHeavy(ctx, p);
    }
    return;
  }

  if (p.state === 'dash') {
    p.stateTimer -= dt;
    const prevX = p.x;
    const prevY = p.y;
    moveWithCollisions(ctx.tiles, ctx.props, p, p.vx * dt, p.vy * dt);
    // Multi-ghost Hades/HLD dash afterimage ribbon!
    const lastGhost = p.dashTrail[p.dashTrail.length - 1];
    if (!lastGhost || dist(lastGhost.x, lastGhost.y, prevX, prevY) > 0.42) {
      p.dashTrail.push({ x: prevX, y: prevY, alpha: 0.72 });
      if (p.dashTrail.length > 5) p.dashTrail.shift();
    }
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
    for (const pr of ctx.projectiles) {
      if (pr.team === p.team || !pr.reflectable) continue;
      if (dist(p.x, p.y, pr.x, pr.y) < 1.55) {
        tryReflectProjectile(ctx, p, pr);
      }
    }
    if (p.stateTimer <= 0) {
      // Dedicated brief 0.14s parry recovery beat (no fake 'hurt' state!)
      p.state = 'parry_recovery';
      p.stateTimer = 0.14;
      p.vx = 0;
      p.vy = 0;
    }
    return;
  }

  if (p.state === 'attack') {
    p.stateTimer -= dt;
    // Twin-Stick Ranged Strafe! Firing Storm-Sling lets you strafe smoothly at 64% walk speed instead of rooting!
    if (wep.ranged) {
      if (isMoving) {
        const strafeSpd = 5.65 * (p.charm === 'charm_spur' ? 1.16 : 1) * 0.64;
        moveWithCollisions(ctx.tiles, ctx.props, p, moveDir.x * strafeSpd * dt, moveDir.y * strafeSpd * dt);
      }
      if (input.hasAimVector) {
        p.facingX = aimDir.x;
        p.facingY = aimDir.y;
      }
    } else {
      moveWithCollisions(ctx.tiles, ctx.props, p, p.vx * dt, p.vy * dt);
      p.vx *= 0.82;
      p.vy *= 0.82;
    }
    const recLen = p.comboStep === 3 ? wep.recovery * 1.08 : wep.recovery;
    const hitStart = wep.active + recLen;
    if (wep.ranged) {
      if (!p.attackHitApplied && p.stateTimer <= hitStart) {
        p.attackHitApplied = true;
        executePlayerAttackHit(ctx, p, wep.id, p.comboStep === 3, true);
      }
    } else if (p.stateTimer <= hitStart && p.stateTimer >= recLen) {
      // Multi-frame active melee sweeping hitbox (evaluates across the entire active window with per-swing hitIds!)
      const firstActiveFrame = !p.attackHitApplied;
      p.attackHitApplied = true;
      executePlayerAttackHit(ctx, p, wep.id, p.comboStep === 3, firstActiveFrame);
    }
    if (p.stateTimer <= 0) {
      p.state = 'idle';
      p.flashSwapSwingActive = false;
      p.attackHitIds?.clear();
    }
    return;
  }

  if (p.state === 'skill' || p.state === 'hurt' || p.state === 'parry_recovery' || p.state === 'petting') {
    p.stateTimer -= dt;
    moveWithCollisions(ctx.tiles, ctx.props, p, p.vx * dt, p.vy * dt);
    p.vx *= 0.84;
    p.vy *= 0.84;
    // Active multi-frame sweeping hitbox for Sunder Thrust, Blazing Cyclone & Blazing Lunge!
    if (p.state === 'skill' && p.activeLunge) {
      const lg = p.activeLunge;
      const hx = p.x + p.facingX * 0.65;
      const hy = p.y + p.facingY * 0.65;
      let hitAny = false;
      for (const e of ctx.enemies) {
        if (e.hp <= 0 || e.submerged || e.team === p.team || lg.hitIds.has(e.id)) continue;
        if (dist(hx, hy, e.x, e.y) <= lg.radius + e.radius && hasMeleeLineOfSight(ctx.tiles, p.x, p.y, e.x, e.y, ctx.props)) {
          lg.hitIds.add(e.id);
          if (lg.breaksGuard && e.aiState === 'windup' && e.attackType === 'parry_stance') {
            shatterParryStance(ctx, e, p);
          }
          damageEnemy(ctx, e, lg.dmg, lg.poise, lg.el, p.facingX * lg.kb, p.facingY * lg.kb, p);
          if (lg.bleed) e.status.bleeding = Math.max(e.status.bleeding, 5);
          hitAny = true;
        }
      }
      if (hitAny) {
        ctx.audio.playHit(true, stereoPan(ctx, p.x, p.y), p.loadout[p.weaponIndex]);
        ctx.onCameraShake(5.5);
        ctx.onHitstop(0.05);
      }
      hitPlayersAndPropsInRadius(ctx, p, hx, hy, lg.radius, lg.dmg, lg.poise, lg.el, lg.hitIds);
    }
    if (p.stateTimer <= 0) {
      p.state = 'idle';
      p.activeLunge = null;
    }
    return;
  }

  // Zero-lag responsive movement (Quicksilver Spur + slow walk during Charge Stance!)
  const charmSpeed = p.charm === 'charm_spur' ? 1.16 : 1.0;
  const chargeSlow = p.chargeRatio > 0 ? 0.58 : 1.0;
  const baseSpeed = (p.hearthBuffTimer > 0 ? 6.2 : 5.65) * charmSpeed * chargeSlow;
  const wetSlow = isTileWet(ctx.tiles, p.x, p.y) ? 0.88 : 1.0;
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
      p.stepTimer = 0.28;
      ctx.audio.playStep(
        standTile === 'water' || standTile === 'mire' ? 'water' : standTile === 'cobble' || standTile === 'barrow' ? 'stone' : 'grass',
        stereoPan(ctx, p.x, p.y)
      );
      ctx.particles.push({
        x: p.x,
        y: p.y,
        z: 1,
        vx: -p.vx * 0.14,
        vy: -p.vy * 0.14,
        vz: 3,
        size: 2,
        color: standTile === 'water' ? '#96d1e3' : '#b5aebc',
        alpha: 0.45,
        life: 0.24,
        maxLife: 0.24,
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

export function burstGlacialQuenchUrn(ctx: CombatContext, x: number, y: number, team: number): void {
  spawnHazard(ctx.chem, x, y, 3.0, 'water', 11, team);
  spawnHazard(ctx.chem, x, y, 2.5, 'frost', 7.5, team);
  ctx.audio.playElement('frost', stereoPan(ctx, x, y));
  spawnBurstParticles(ctx.particles, x, y, '#96e8ff', 22, 3.6, true);
  ctx.texts.push({ x, y: y - 0.65, text: 'GLACIAL QUENCH!', color: '#96e8ff', life: 0.95, maxLife: 0.95, scale: 1.12 });
  for (const e of ctx.enemies) {
    if (e.hp <= 0 || e.submerged || e.team === team) continue;
    if (dist(x, y, e.x, e.y) <= 4.3) {
      damageEnemy(ctx, e, 24, 38, 'frost', 0, 0, null, false, team);
    }
  }
}

function hitPlayersAndPropsInRadius(
  ctx: CombatContext,
  p: PlayerEntity,
  cx: number,
  cy: number,
  radius: number,
  dmg: number,
  poise: number,
  el: ElementType,
  hitIds?: Set<string>
): void {
  // Smash Oil Barrels, Supply Crates, Cracked Secret Boulders & Ignite Barrow Braziers with Fire Heavies/Skills!
  for (let i = ctx.props.length - 1; i >= 0; i--) {
    const pr = ctx.props[i];
    if (el === 'fire' && pr.interactable === 'brazier' && !pr.activated && dist(cx, cy, pr.x, pr.y) <= radius + 0.85) {
      ctx.onBrazierIgnited?.(pr.id);
      continue;
    }
    const isSecretWall = Boolean(pr.tag?.startsWith('secret_wall') && dmg >= 34);
    if (pr.kind !== 'oilbarrel' && pr.kind !== 'crate' && !isSecretWall) continue;
    if (dist(cx, cy, pr.x, pr.y) <= radius + 0.55) {
      if (ctx.isNetClient && ctx.onNetPropHit) {
        ctx.onNetPropHit(pr.id, dmg, el, p.x, p.y);
        continue;
      }
      ctx.props.splice(i, 1);
      ctx.onPropRemoved?.(pr.id);
      if (isSecretWall) {
        ctx.onSecretBroken?.(pr.x, pr.y, pr.id);
      } else if (pr.kind === 'oilbarrel' && pr.tag === 'quench_urn') {
        burstGlacialQuenchUrn(ctx, pr.x, pr.y, p.team);
      } else if (pr.kind === 'oilbarrel') {
        if (el === 'fire') triggerBlazeExplosion(ctx.chem, pr.x, pr.y, 3.1, p.team);
        else if (dmg >= 34) {
          // BotW / Divinity-Grade Physical Chemistry: Heavy Attacks launch Oil Kegs sliding across the arena into foes!
          const dir = normalize(pr.x - p.x || p.facingX, pr.y - p.y || p.facingY);
          ctx.projectiles.push({
            id: `pr_${projSeq++}`,
            x: pr.x + dir.x * 0.4,
            y: pr.y + dir.y * 0.4,
            vx: dir.x * 11.2,
            vy: dir.y * 11.2,
            radius: 0.56,
            damage: 34,
            poiseDamage: 52,
            element: 'oil',
            team: p.team,
            ownerId: p.id,
            life: 0.72,
            maxLife: 0.72,
            color: '#c48f5a',
            pierce: 0,
            reflectable: false,
            isOilKeg: true,
            hitIds: new Set(),
          });
          ctx.audio.playHeavyRelease(stereoPan(ctx, pr.x, pr.y));
          ctx.texts.push({ x: pr.x, y: pr.y - 0.6, text: 'KEG LAUNCHED!', color: '#ffe07d', life: 0.85, maxLife: 0.85, scale: 1.05 });
        } else {
          spawnHazard(ctx.chem, pr.x, pr.y, 2.4, 'oil', 12, p.team);
          ctx.audio.playElement('water', stereoPan(ctx, pr.x, pr.y));
          ctx.texts.push({ x: pr.x, y: pr.y - 0.5, text: 'OIL SPILLED!', color: '#c48f5a', life: 0.9, maxLife: 0.9, scale: 1 });
        }
      } else {
        ctx.audio.playHit(false, stereoPan(ctx, pr.x, pr.y));
        spawnBurstParticles(ctx.particles, pr.x, pr.y, '#ba865c', 10, 2.2, false);
        ctx.onCrateBroken(pr.x, pr.y);
      }
    }
  }
  // Full PvP / Friendly-Fire hit parity for Charged Heavies, Skills & Runes (with strict hitIds dedup + Pillar/Wall LOS!)
  for (const other of ctx.players) {
    if (other.id === p.id || other.state === 'downed' || (hitIds && hitIds.has(other.id))) continue;
    const hostile = other.team !== p.team;
    if (!hostile && !ctx.friendlyFire) continue;
    if (dist(cx, cy, other.x, other.y) <= radius + 0.4 && hasMeleeLineOfSight(ctx.tiles, p.x, p.y, other.x, other.y, ctx.props)) {
      hitIds?.add(other.id);
      const pdmg = Math.round(dmg * (hostile ? 0.68 : 0.3));
      damagePlayer(ctx, other, pdmg, el, p);
      if (hostile && other.isRemote && !p.isRemote && ctx.onNetHit) ctx.onNetHit('pvp_hit', other.id, pdmg, poise, el);
    }
  }
}

function shatterParryStance(ctx: CombatContext, e: EnemyEntity, p: PlayerEntity): void {
  e.poise = 0;
  e.aiState = 'staggered';
  e.stateTimer = 1.65;
  const kb = normalize(e.x - p.x, e.y - p.y);
  e.vx = kb.x * 5.2;
  e.vy = kb.y * 5.2;
  ctx.audio.playParry(stereoPan(ctx, e.x, e.y));
  ctx.onHitstop(0.075);
  ctx.onCameraShake(7.0);
  spawnBurstParticles(ctx.particles, e.x, e.y, '#ffe27a', 20, 3.6, true);
  ctx.texts.push({ x: e.x, y: e.y - 1.15, text: 'GUARD SHATTERED!', color: '#ffe27a', life: 1.0, maxLife: 1.0, scale: 1.25 });
  if (ctx.isNetClient && !p.isRemote && ctx.onNetHit) {
    ctx.onNetHit('parry_stagger', e.id, 0, 100, 'none', p.x, p.y, p.id);
  }
}

function executeChargedHeavy(ctx: CombatContext, p: PlayerEntity): void {
  const wep = getActiveWeapon(p);
  const upg = ctx.inventory.weaponUpgrades[wep.id] ?? 0;
  const charmDmg = p.charm === 'charm_ember' ? 1.22 : 1.0;
  const isShadowHeavy = (p.shadowChargeTimer ?? 0) > 0;
  if (isShadowHeavy) {
    p.shadowChargeTimer = 0;
    ctx.audio.playFlankCrit(stereoPan(ctx, p.x, p.y));
    spawnBurstParticles(ctx.particles, p.x, p.y, '#ffe27a', 16, 3.4, true);
    ctx.texts.push({ x: p.x, y: p.y - 1.1, text: 'SHADOW HEAVY CRIT!', color: '#ffe27a', life: 0.9, maxLife: 0.9, scale: 1.22 });
  }
  const isFlashSwap = (p.flashSwapTimer ?? 0) > 0;
  if (isFlashSwap) {
    p.flashSwapTimer = 0;
    ctx.texts.push({ x: p.x, y: p.y - 1.0, text: 'FLASH-SWAP!', color: '#ffe27a', life: 0.75, maxLife: 0.75, scale: 1.1 });
  }
  const stormPoise = (p.charm === 'charm_storm' ? 1.3 : 1.0) * (isShadowHeavy ? 1.35 : 1.0) * (isFlashSwap ? 1.35 : 1.0);
  const cardArchiveMult = !ctx.pvpModifier && new Set(ctx.inventory.collectedCards).size >= 18 ? 1.1 : 1.0;
  const mult = (1 + upg * 0.22) * charmDmg * cardArchiveMult * (isShadowHeavy ? 1.45 : 1.0) * (isFlashSwap ? 1.25 : 1.0);
  const el: ElementType = p.bladeOil !== 'none' ? p.bladeOil : wep.element;
  const angle = Math.atan2(p.facingY, p.facingX);
  ctx.audio.playHeavyRelease(stereoPan(ctx, p.x, p.y));
  if (!p.isRemote) ctx.onNetSlash?.(p.x + p.facingX * 0.7, p.y + p.facingY * 0.7, angle, '#ffe27a');

  if (wep.id === 'ashblade') {
    // SUNDER THRUST — sweeping multi-frame shield-shattering lunge (hits along entire travel path, hitstop ONLY on impact!)
    p.vx = p.facingX * 12.5;
    p.vy = p.facingY * 12.5;
    ctx.texts.push({ x: p.x, y: p.y - 0.8, text: 'SUNDER THRUST!', color: '#ffe27a', life: 0.8, maxLife: 0.8, scale: 1.1 });
    ctx.slashes.push({ x: p.x + p.facingX * 0.8, y: p.y + p.facingY * 0.8, angle, arc: 1.2, radius: 2.6, color: '#ffe27a', life: 0.22, maxLife: 0.22 });
    p.activeLunge = {
      dmg: Math.round(48 * mult),
      poise: Math.round(90 * stormPoise),
      el,
      radius: 1.85,
      breaksGuard: true,
      kb: 6,
      hitIds: new Set(),
    };
  } else if (wep.id === 'emberknives') {
    // BLAZING CYCLONE — sweeping 360° fiery bleed whirlwind!
    p.vx = p.facingX * 9.5;
    p.vy = p.facingY * 9.5;
    ctx.texts.push({ x: p.x, y: p.y - 0.8, text: 'BLAZING CYCLONE!', color: '#ff9c2a', life: 0.8, maxLife: 0.8, scale: 1.1 });
    ctx.slashes.push({ x: p.x, y: p.y, angle: 0, arc: Math.PI * 2, radius: 2.4, color: '#ff9c2a', life: 0.22, maxLife: 0.22 });
    spawnHazard(ctx.chem, p.x, p.y, 1.8, 'fire', 3.5, p.team);
    p.activeLunge = {
      dmg: Math.round(38 * mult),
      poise: Math.round(50 * stormPoise),
      el: 'fire',
      radius: 2.35,
      bleed: true,
      breaksGuard: true,
      kb: 2.5,
      hitIds: new Set(),
    };
  } else if (wep.id === 'halberd') {
    // CRATER CLEAVE — massive seismic overhead smash (hitstop & heavy shake strictly on impact!)
    ctx.texts.push({ x: p.x, y: p.y - 0.8, text: 'CRATER CLEAVE!', color: '#dfd9e2', life: 0.8, maxLife: 0.8, scale: 1.15 });
    ctx.slashes.push({ x: p.x + p.facingX * 0.7, y: p.y + p.facingY * 0.7, angle, arc: 2.6, radius: 3.2, color: '#ffe07d', life: 0.22, maxLife: 0.22 });
    let hitAny = false;
    for (const e of ctx.enemies) {
      if (e.hp > 0 && !e.submerged && e.team !== p.team && dist(p.x, p.y, e.x, e.y) <= 3.4 && hasMeleeLineOfSight(ctx.tiles, p.x, p.y, e.x, e.y, ctx.props)) {
        if (e.aiState === 'windup' && e.attackType === 'parry_stance') {
          shatterParryStance(ctx, e, p);
        }
        const kb = normalize(e.x - p.x, e.y - p.y);
        damageEnemy(ctx, e, Math.round(62 * mult), Math.round(110 * stormPoise), el, kb.x * 7, kb.y * 7, p);
        hitAny = true;
      }
    }
    if (hitAny) {
      ctx.audio.playHit(true, stereoPan(ctx, p.x, p.y), 'halberd');
      ctx.onCameraShake(7.0);
      ctx.onHitstop(0.06);
    } else {
      ctx.onCameraShake(2.5);
    }
    hitPlayersAndPropsInRadius(ctx, p, p.x, p.y, 3.3, Math.round(62 * mult), Math.round(110 * stormPoise), el);
  } else {
    // RAIL-BOLT — hyper-velocity piercing lightning lance!
    ctx.texts.push({ x: p.x, y: p.y - 0.8, text: 'RAIL-BOLT!', color: '#96e8ff', life: 0.8, maxLife: 0.8, scale: 1.1 });
    ctx.audio.playElement('lightning', stereoPan(ctx, p.x, p.y));
    const railDmg = Math.round(46 * mult);
    const railPoise = Math.round(65 * stormPoise);
    const railPierce = 5 + (p.charm === 'charm_storm' ? 1 : 0);
    ctx.projectiles.push({
      id: `pr_${projSeq++}`,
      x: p.x + p.facingX * 0.5,
      y: p.y + p.facingY * 0.5,
      vx: p.facingX * 22,
      vy: p.facingY * 22,
      radius: 0.42,
      damage: railDmg,
      poiseDamage: railPoise,
      element: 'lightning',
      team: p.team,
      ownerId: p.id,
      life: 0.65,
      maxLife: 0.65,
      color: '#b0dbf5',
      pierce: railPierce,
      reflectable: false,
      breaksGuard: true,
      isClientPredicted: Boolean(!p.isRemote && ctx.isNetClient),
      hitIds: new Set(),
    });
    if (!p.isRemote && ctx.isNetClient && ctx.onNetProjectile) {
      ctx.onNetProjectile(p.x + p.facingX * 0.5, p.y + p.facingY * 0.5, p.facingX * 22, p.facingY * 22, railDmg, railPoise, 'lightning', '#b0dbf5', railPierce, true);
    }
  }

  // Boss-Forged Relic: Silt-Fang Core — Charged Heavies burst a conductive oil-silt pool!
  if (p.relic === 'relic_silt_fang') {
    const sx = p.x + p.facingX * 1.4;
    const sy = p.y + p.facingY * 1.4;
    spawnHazard(ctx.chem, sx, sy, 2.2, 'oil', 6.5, p.team);
    spawnBurstParticles(ctx.particles, sx, sy, '#a7d962', 12, 2.5, true);
    for (const e of ctx.enemies) {
      if (e.hp > 0 && !e.submerged && e.team !== p.team && dist(sx, sy, e.x, e.y) <= 2.6) {
        damageEnemy(ctx, e, 16, 20, 'oil', 0, 0, p);
      }
    }
  }
}

function executePlayerAttackHit(
  ctx: CombatContext,
  p: PlayerEntity,
  weaponId: WeaponId,
  isFinisher: boolean,
  isFirstFrame = true
): void {
  const wep = WEAPONS[weaponId];
  const upg = ctx.inventory.weaponUpgrades[weaponId] ?? 0;
  const charmDmg = p.charm === 'charm_ember' ? 1.22 : 1.0;
  const cardArchiveMult = !ctx.pvpModifier && new Set(ctx.inventory.collectedCards).size >= 18 ? 1.1 : 1.0;
  const isFlashSwap = Boolean(p.flashSwapSwingActive);
  const dmgMult =
    (1 + upg * 0.2) *
    (isFinisher ? 1.5 : 1) *
    (p.hearthBuffTimer > 0 ? 1.15 : 1) *
    charmDmg *
    cardArchiveMult *
    (isFlashSwap ? 1.25 : 1.0);
  const el: ElementType = p.bladeOil !== 'none' ? p.bladeOil : wep.element;
  // Distinct 3-hit directional slash choreography (step 1 forehand, step 2 backhand, step 3 wide golden finisher!)
  const angleOffset = p.comboStep === 1 ? -0.18 : p.comboStep === 2 ? 0.22 : 0;
  const angle = Math.atan2(p.facingY, p.facingX) + angleOffset;
  const hitSet = p.attackHitIds ?? (p.attackHitIds = new Set());

  if (wep.ranged) {
    // Full SHADOW-STEP / Smoke-Veil parity for Twin-Stick Storm-Sling!
    const shadowEmpowered = (p.shadowChargeTimer ?? 0) > 0;
    if (shadowEmpowered) {
      p.shadowChargeTimer = 0;
      ctx.audio.playFlankCrit(stereoPan(ctx, p.x, p.y));
      ctx.texts.push({ x: p.x, y: p.y - 0.95, text: 'SHADOW BOLT!', color: '#ffe27a', life: 0.72, maxLife: 0.72, scale: 1.08 });
    }
    const twinBoonRank = Math.min(3, (ctx.riftBoons ?? []).filter((b) => b === 'boon_twin_bolts').length);
    const tripleShot = twinBoonRank >= 3 && p.comboStep % 2 === 0;
    const twinShot = !tripleShot && (twinBoonRank >= 2 || ((upg >= 2 || twinBoonRank >= 1) && p.comboStep % 2 === 0));
    const angles = tripleShot ? [angle - 0.16, angle, angle + 0.16] : twinShot ? [angle - 0.11, angle + 0.11] : [angle];
    for (const a of angles) {
      const boltDmg = Math.round(wep.damage * dmgMult * (tripleShot ? 0.72 : twinShot ? 0.8 : 1) * (shadowEmpowered ? 1.45 : 1));
      const boltPoise =
        wep.poiseDamage *
        (isFinisher ? 1.45 : 1) *
        (p.charm === 'charm_storm' ? 1.3 : 1) *
        (shadowEmpowered ? 1.35 : 1) *
        (isFlashSwap ? 1.35 : 1);
      const boltCol = shadowEmpowered ? '#ffe27a' : el === 'fire' ? '#ff9c2a' : el === 'frost' ? '#b0dbf5' : wep.color;
      const boltPierce = (isFinisher ? 2 : 0) + (p.charm === 'charm_storm' ? 1 : 0) + (shadowEmpowered ? 2 : 0);
      const spd = shadowEmpowered ? 20 : 16;
      ctx.projectiles.push({
        id: `pr_${projSeq++}`,
        x: p.x + Math.cos(a) * 0.45,
        y: p.y + Math.sin(a) * 0.45,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        radius: shadowEmpowered ? 0.36 : 0.3,
        damage: boltDmg,
        poiseDamage: boltPoise,
        element: el,
        team: p.team,
        ownerId: p.id,
        life: 0.65,
        maxLife: 0.65,
        color: boltCol,
        pierce: boltPierce,
        reflectable: !shadowEmpowered,
        isClientPredicted: Boolean(!p.isRemote && ctx.isNetClient),
        hitIds: new Set(),
      });
      if (!p.isRemote && ctx.isNetClient && ctx.onNetProjectile) {
        ctx.onNetProjectile(p.x + Math.cos(a) * 0.45, p.y + Math.sin(a) * 0.45, Math.cos(a) * spd, Math.sin(a) * spd, boltDmg, boltPoise, el, boltCol, boltPierce);
      }
    }
    spawnBurstParticles(ctx.particles, p.x + p.facingX * 0.5, p.y + p.facingY * 0.5, shadowEmpowered ? '#ffe27a' : wep.color, shadowEmpowered ? 10 : 5, 2.0, true);
    return;
  }

  if (isFirstFrame) {
    ctx.slashes.push({
      x: p.x,
      y: p.y,
      angle,
      arc: wep.arc * (isFinisher ? 1.22 : p.comboStep === 2 ? 0.92 : 1.0),
      radius: wep.range * (isFinisher ? 1.24 : 1),
      color: isFinisher ? '#ffe27a' : el === 'fire' ? '#ff9c2a' : el === 'frost' ? '#96e8ff' : wep.color,
      life: isFinisher ? 0.2 : 0.16,
      maxLife: isFinisher ? 0.2 : 0.16,
    });
    // +4 Masterwork Tempering Weapon-Trail Afterglow!
    if (upg >= 4) {
      for (let m = -1; m <= 1; m++) {
        const ma = angle + m * 0.42;
        spawnBurstParticles(ctx.particles, p.x + Math.cos(ma) * (wep.range * 0.72), p.y + Math.sin(ma) * (wep.range * 0.72), '#ffe27a', 1, 1.4, true);
      }
    }
  }

  // Simulationist World Interaction: Water/Frost swings physically water dry Oakhaven farm plots!
  if ((el === 'water' || el === 'frost') && ctx.farmPlots) {
    for (const pl of ctx.farmPlots) {
      if (!pl.watered && dist(p.x + p.facingX * 0.9, p.y + p.facingY * 0.9, pl.x, pl.y) <= wep.range + 0.5) {
        pl.watered = true;
        spawnBurstParticles(ctx.particles, pl.x, pl.y, '#96e8ff', 6, 1.4, true);
      }
    }
  }

  // Smash Oil Barrels, Supply Crates & Diegetically Ignite Barrow Ward Braziers with Fire attacks!
  for (let i = ctx.props.length - 1; i >= 0; i--) {
    const pr = ctx.props[i];
    if (el === 'fire' && pr.interactable === 'brazier' && !pr.activated && dist(p.x + p.facingX * 0.9, p.y + p.facingY * 0.9, pr.x, pr.y) <= wep.range + 0.85) {
      ctx.onBrazierIgnited?.(pr.id);
      continue;
    }
    if (pr.kind !== 'oilbarrel' && pr.kind !== 'crate') continue;
    const dProp = dist(p.x, p.y, pr.x, pr.y);
    const toProp = Math.atan2(pr.y - p.y, pr.x - p.x);
    if (dProp <= wep.range + 0.65 && (Math.abs(angleDiff(angle, toProp)) <= wep.arc * 0.68 || dProp <= 0.85)) {
      if (ctx.isNetClient && ctx.onNetPropHit) {
        ctx.onNetPropHit(pr.id, Math.round(wep.damage * dmgMult), el, p.x, p.y);
        continue;
      }
      ctx.props.splice(i, 1);
      ctx.onPropRemoved?.(pr.id);
      if (pr.kind === 'oilbarrel' && pr.tag === 'quench_urn') {
        burstGlacialQuenchUrn(ctx, pr.x, pr.y, p.team);
      } else if (pr.kind === 'oilbarrel') {
        if (el === 'fire') triggerBlazeExplosion(ctx.chem, pr.x, pr.y, 3.1, p.team);
        else {
          spawnHazard(ctx.chem, pr.x, pr.y, 2.4, 'oil', 12, p.team);
          ctx.audio.playElement('water', stereoPan(ctx, pr.x, pr.y));
          ctx.texts.push({ x: pr.x, y: pr.y - 0.5, text: 'OIL SPILLED!', color: '#c48f5a', life: 0.9, maxLife: 0.9, scale: 1 });
        }
      } else {
        ctx.audio.playHit(false, stereoPan(ctx, pr.x, pr.y));
        spawnBurstParticles(ctx.particles, pr.x, pr.y, '#ba865c', 10, 2.2, false);
        ctx.onCrateBroken(pr.x, pr.y);
      }
    }
  }

  let landed = false;
  let barrowShardFired = false;
  for (const e of ctx.enemies) {
    if (e.hp <= 0 || e.submerged || e.team === p.team || hitSet.has(e.id)) continue;
    const d = dist(p.x, p.y, e.x, e.y);
    if (d > wep.range + e.radius + 0.15) continue;
    const toE = Math.atan2(e.y - p.y, e.x - p.x);
    if (Math.abs(angleDiff(angle, toE)) > wep.arc * 0.6 && d > 0.95) continue;
    if (!hasMeleeLineOfSight(ctx.tiles, p.x, p.y, e.x, e.y, ctx.props)) continue;
    hitSet.add(e.id);

    const isRiposte = e.aiState === 'staggered';
    const isShadowCrit = (p.shadowChargeTimer ?? 0) > 0;
    const kb = normalize(e.x - p.x, e.y - p.y);
    const faceDot = e.facingX * -kb.x + e.facingY * -kb.y;
    // Directional Parry-Stance Counter Check (Captain Vaelen & Ser Aldric ONLY parry frontal attacks — backstabs punish them!)
    const facingPlayer = faceDot > 0.25;
    const isFlankCrit = !isRiposte && !isShadowCrit && !e.isWildlife && faceDot < -0.22;
    const critMult = isRiposte ? 2.15 : isShadowCrit ? 1.45 : isFlankCrit ? 1.35 : 1;
    const finalDmg = Math.round(wep.damage * dmgMult * critMult);
    const finalPoise =
      wep.poiseDamage *
      (isFinisher ? 1.55 : 1) *
      (isShadowCrit ? 1.4 : isFlankCrit ? 1.25 : 1) *
      (p.charm === 'charm_storm' ? 1.3 : 1) *
      (isFlashSwap ? 1.35 : 1);

    if (e.aiState === 'windup' && e.attackType === 'parry_stance' && !isFinisher && facingPlayer) {
      ctx.audio.playParry(stereoPan(ctx, e.x, e.y));
      ctx.onHitstop(0.06);
      ctx.texts.push({ x: e.x, y: e.y - 0.85, text: 'PARRIED!', color: '#ff9c2a', life: 0.85, maxLife: 0.85, scale: 1.25 });
      damagePlayer(ctx, p, Math.round(e.damage * 0.85), 'none', e);
      e.aiState = 'recover';
      e.stateTimer = 0.45;
      landed = true;
      continue;
    }

    // Shield Vanguard / Captain Vaelen / Ser Aldric directional front-guard check!
    const isShielded =
      (e.kind === 'vanguard' || e.kind === 'boss_vaelen') &&
      !isFinisher &&
      !isRiposte &&
      facingPlayer &&
      e.aiState !== 'windup';

    if (isShielded) {
      ctx.audio.playGuardClank(stereoPan(ctx, e.x, e.y));
      damageEnemy(ctx, e, Math.round(finalDmg * 0.45), finalPoise * 0.85, el, kb.x * 1.4, kb.y * 1.4, p);
      ctx.texts.push({ x: e.x, y: e.y - 0.6, text: 'GUARDED', color: '#b5aebc', life: 0.65, maxLife: 0.65, scale: 0.85 });
    } else {
      if (isRiposte) {
        ctx.audio.playRiposteCrit(stereoPan(ctx, e.x, e.y));
        ctx.onHitstop(0.105);
        ctx.onCameraShake(8.5);
        ctx.onRumble(p.slot, 0.85, 0.65, 145);
        p.stamina = Math.min(p.maxStamina, p.stamina + 18);
        ctx.slashes.push({ x: e.x, y: e.y, angle: 0, arc: Math.PI * 2, radius: 2.1, color: '#ffe27a', life: 0.2, maxLife: 0.2 });
        spawnBurstParticles(ctx.particles, e.x, e.y, '#ffe27a', 18, 3.8, true);
        if (!ctx.texts.some((t) => t.text === '★ RIPOSTE!' && dist(t.x, t.y, e.x, e.y) < 2.8 && t.life > 0.5)) {
          ctx.texts.push({ x: e.x, y: e.y - 0.9, text: '★ RIPOSTE!', color: '#ffe27a', life: 1.0, maxLife: 1.0, scale: 1.36 });
        }
        if (p.runes.includes('vampiric_ember')) healCoopAllies(ctx, p, 20);
      } else if (isShadowCrit) {
        p.shadowChargeTimer = 0;
        ctx.audio.playFlankCrit(stereoPan(ctx, e.x, e.y));
        spawnBurstParticles(ctx.particles, e.x, e.y, '#ffe27a', 14, 3.2, true);
        ctx.texts.push({ x: e.x, y: e.y - 0.95, text: 'SHADOW CRIT!', color: '#ffe27a', life: 0.85, maxLife: 0.85, scale: 1.18 });
      } else if (isFlankCrit) {
        ctx.audio.playFlankCrit(stereoPan(ctx, e.x, e.y));
        spawnBurstParticles(ctx.particles, e.x, e.y, '#ffe27a', 9, 2.8, true);
        ctx.texts.push({ x: e.x, y: e.y - 0.9, text: 'FLANK CRIT!', color: '#ffe27a', life: 0.72, maxLife: 0.72, scale: 1.08 });
      }
      damageEnemy(ctx, e, finalDmg, finalPoise, el, kb.x * (isFinisher ? 5.6 : 3.2), kb.y * (isFinisher ? 5.6 : 3.2), p);
      // Boss-Forged Relic: Barrow Soul-Heart — Frost strikes & Ripostes launch a piercing Glacial Soul-Shard (once per swing + WebRTC synced!)
      if (!barrowShardFired && p.relic === 'relic_barrow_heart' && (isRiposte || el === 'frost')) {
        barrowShardFired = true;
        const sx = p.x + p.facingX * 0.5;
        const sy = p.y + p.facingY * 0.5;
        const svx = p.facingX * 15.5;
        const svy = p.facingY * 15.5;
        ctx.projectiles.push({
          id: `pr_${projSeq++}`,
          x: sx,
          y: sy,
          vx: svx,
          vy: svy,
          radius: 0.42,
          damage: 26,
          poiseDamage: 24,
          element: 'frost',
          team: p.team,
          ownerId: p.id,
          life: 0.65,
          maxLife: 0.65,
          color: '#8ad8ff',
          pierce: 2,
          reflectable: false,
          isClientPredicted: Boolean(!p.isRemote && ctx.isNetClient),
          hitIds: new Set(),
        });
        if (!p.isRemote && ctx.isNetClient && ctx.onNetProjectile) {
          ctx.onNetProjectile(sx, sy, svx, svy, 26, 24, 'frost', '#8ad8ff', 2);
        }
      }
      // Boss-Forged Relic: Vesper's Kiln-Spark — 3rd Combo Finishers erupt a molten magma vent!
      if (p.relic === 'relic_kiln_spark' && isFinisher) {
        spawnHazard(ctx.chem, e.x, e.y, 1.8, 'fire', 4.0, p.team);
        spawnBurstParticles(ctx.particles, e.x, e.y, '#ff9c2a', 14, 3.0, true);
        damageEnemy(ctx, e, 28, 30, 'fire', 0, 0, p, true);
      }
      if (weaponId === 'emberknives') {
        e.status.bleeding = Math.max(e.status.bleeding, 4);
        // Temper +2 Ember-Knives Mastery Perk (Viper Flurry): bleed strikes restore +8 Stamina!
        if (upg >= 2) p.stamina = Math.min(p.maxStamina, p.stamina + 8);
      }
    }
    landed = true;
  }

  // Temper +2 Ashblade & Halberd Mastery Perks on 3rd Combo Finisher!
  if (isFirstFrame && isFinisher && upg >= 2 && weaponId === 'ashblade') {
    const waveDmg = Math.round(28 * dmgMult);
    ctx.projectiles.push({
      id: `pr_${projSeq++}`,
      x: p.x + p.facingX * 0.6,
      y: p.y + p.facingY * 0.6,
      vx: p.facingX * 12,
      vy: p.facingY * 12,
      radius: 0.65,
      damage: waveDmg,
      poiseDamage: 30,
      element: 'fire',
      team: p.team,
      ownerId: p.id,
      life: 0.42,
      maxLife: 0.42,
      color: '#ff9c2a',
      pierce: 3,
      reflectable: false,
      isClientPredicted: Boolean(!p.isRemote && ctx.isNetClient),
      hitIds: new Set(),
    });
    if (!p.isRemote && ctx.isNetClient && ctx.onNetProjectile) {
      ctx.onNetProjectile(p.x + p.facingX * 0.6, p.y + p.facingY * 0.6, p.facingX * 12, p.facingY * 12, waveDmg, 30, 'fire', '#ff9c2a', 3);
    }
  } else if (isFirstFrame && isFinisher && upg >= 2 && weaponId === 'halberd') {
    ctx.onCameraShake(5.5);
    for (const e of ctx.enemies) {
      if (e.hp > 0 && !e.submerged && e.team !== p.team && dist(p.x, p.y, e.x, e.y) <= 3.0 && hasMeleeLineOfSight(ctx.tiles, p.x, p.y, e.x, e.y, ctx.props)) {
        damageEnemy(ctx, e, Math.round(22 * dmgMult), 55, el, 0, 0, p);
      }
    }
  }

  // PvP / Friendly-Fire hits (deduplicated per swing via hitSet + Crucible Pillar/Wall LOS!)
  for (const other of ctx.players) {
    if (other.id === p.id || other.state === 'downed' || hitSet.has(other.id)) continue;
    const hostile = other.team !== p.team;
    if (!hostile && !ctx.friendlyFire) continue;
    const d = dist(p.x, p.y, other.x, other.y);
    if (d > wep.range + 0.5) continue;
    const toO = Math.atan2(other.y - p.y, other.x - p.x);
    if (Math.abs(angleDiff(angle, toO)) > wep.arc * 0.55) continue;
    if (!hasMeleeLineOfSight(ctx.tiles, p.x, p.y, other.x, other.y, ctx.props)) continue;
    hitSet.add(other.id);
    damagePlayer(ctx, other, Math.round(wep.damage * dmgMult * (hostile ? 0.72 : 0.35)), el, p);
    if (hostile && other.isRemote && !p.isRemote && ctx.onNetHit) ctx.onNetHit('pvp_hit', other.id, Math.round(wep.damage * dmgMult * 0.72), wep.poiseDamage, el);
    landed = true;
  }

  if (isFirstFrame && isFinisher && p.runes.includes('twin_echo')) {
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
      if (e.hp <= 0 || e.submerged || e.team === p.team) continue;
      const de = dist(p.x, p.y, e.x, e.y);
      if (de > wep.range + 1.15) continue;
      const toE = Math.atan2(e.y - p.y, e.x - p.x);
      if (de > 1.0 && Math.abs(angleDiff(angle, toE)) > wep.arc * 0.68) continue;
      if (!hasMeleeLineOfSight(ctx.tiles, p.x, p.y, e.x, e.y, ctx.props)) continue;
      damageEnemy(ctx, e, Math.round(wep.damage * 0.78), 18, 'none', 0, 0, p);
    }
    hitPlayersAndPropsInRadius(ctx, p, p.x, p.y, wep.range + 1.0, Math.round(wep.damage * 0.78), 18, 'none');
  }

  if (landed) {
    const crownBoost = !ctx.pvpModifier && ctx.story.endingChoice === 'cinder_crown' ? 1.25 : 1;
    const energyGain = (isFinisher ? 18 : 11) * (p.charm === 'charm_ember' ? 1.35 : 1) * crownBoost;
    p.energy = Math.min(100, p.energy + energyGain);
    ctx.audio.playHit(isFinisher, stereoPan(ctx, p.x, p.y), weaponId);
    ctx.onHitstop(isFinisher ? 0.068 : 0.038);
    ctx.onCameraShake(isFinisher ? 5.8 : 2.8);
    ctx.onRumble(p.slot, isFinisher ? 0.65 : 0.25, isFinisher ? 0.45 : 0.2, isFinisher ? 110 : 55);
  }
}

function executeWeaponSkill(ctx: CombatContext, p: PlayerEntity): void {
  const wep = getActiveWeapon(p);
  const upg = ctx.inventory.weaponUpgrades[wep.id] ?? 0;
  const cardArchiveMult = !ctx.pvpModifier && new Set(ctx.inventory.collectedCards).size >= 18 ? 1.1 : 1.0;
  const crownMult = !ctx.pvpModifier && ctx.story.endingChoice === 'cinder_crown' ? 1.15 : 1.0;
  const isFlashSkill = (p.flashSwapTimer ?? 0) > 0;
  if (isFlashSkill) {
    p.flashSwapTimer = 0;
    spawnBurstParticles(ctx.particles, p.x, p.y, '#ffe27a', 12, 2.8, true);
    ctx.texts.push({ x: p.x, y: p.y - 1.0, text: 'FLASH-SWAP SKILL!', color: '#ffe27a', life: 0.8, maxLife: 0.8, scale: 1.12 });
  }
  const emberSurgeRank = Math.min(3, (ctx.riftBoons ?? []).filter((b) => b === 'boon_ember_surge').length);
  const surgeSkillMult = emberSurgeRank >= 2 ? 1 + (emberSurgeRank - 1) * 0.15 : 1.0;
  const mult = (1 + upg * 0.22) * cardArchiveMult * crownMult * surgeSkillMult * (isFlashSkill ? 1.25 : 1.0);
  const flashPoise = isFlashSkill ? 1.35 : 1.0;
  if (!p.isRemote) ctx.onNetSlash?.(p.x, p.y, Math.atan2(p.facingY, p.facingX), wep.color);

  if (wep.id === 'ashblade') {
    ctx.audio.playElement('fire', stereoPan(ctx, p.x, p.y));
    const fireDmg = Math.round(42 * mult);
    const firePoise = Math.round(44 * flashPoise);
    ctx.projectiles.push({
      id: `pr_${projSeq++}`,
      x: p.x + p.facingX * 0.5,
      y: p.y + p.facingY * 0.5,
      vx: p.facingX * 11.5,
      vy: p.facingY * 11.5,
      radius: 0.85,
      damage: fireDmg,
      poiseDamage: firePoise,
      element: 'fire',
      team: p.team,
      ownerId: p.id,
      life: 0.55,
      maxLife: 0.55,
      color: '#ff9c2a',
      pierce: 4,
      reflectable: false,
      isClientPredicted: Boolean(!p.isRemote && ctx.isNetClient),
      hitIds: new Set(),
    });
    if (!p.isRemote && ctx.isNetClient && ctx.onNetProjectile) {
      ctx.onNetProjectile(p.x + p.facingX * 0.5, p.y + p.facingY * 0.5, p.facingX * 11.5, p.facingY * 11.5, fireDmg, firePoise, 'fire', '#ff9c2a', 4);
    }
    spawnHazard(ctx.chem, p.x + p.facingX * 1.4, p.y + p.facingY * 1.4, 1.3, 'fire', 3.5, p.team);
  } else if (wep.id === 'emberknives') {
    // Blazing Lunge Cleave + Oil Trap (sweeping hitbox tracks across ENTIRE dash travel!)
    ctx.audio.playDash(stereoPan(ctx, p.x, p.y));
    ctx.audio.playWeaponAttack('emberknives', 3, stereoPan(ctx, p.x, p.y));
    spawnHazard(ctx.chem, p.x, p.y, 1.9, 'oil', 7, p.team);
    p.vx = p.facingX * 16;
    p.vy = p.facingY * 16;
    p.invulnTimer = 0.28;
    const tx = p.x + p.facingX * 1.4;
    const ty = p.y + p.facingY * 1.4;
    ctx.slashes.push({ x: tx, y: ty, angle: Math.atan2(p.facingY, p.facingX), arc: 2.1, radius: 2.1, color: '#ff9c2a', life: 0.2, maxLife: 0.2 });
    p.activeLunge = {
      dmg: Math.round(34 * mult),
      poise: Math.round(32 * flashPoise),
      el: 'fire',
      radius: 1.9,
      bleed: true,
      kb: 3,
      hitIds: new Set(),
    };
    spawnBurstParticles(ctx.particles, p.x, p.y, '#ff9c2a', 14, 3, true);
  } else if (wep.id === 'halberd') {
    ctx.audio.playHit(true, stereoPan(ctx, p.x, p.y), 'halberd');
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
    const halberdPoise = Math.round(78 * flashPoise);
    for (const e of ctx.enemies) {
      if (e.hp > 0 && !e.submerged && e.team !== p.team && dist(p.x, p.y, e.x, e.y) <= 3.1 && hasMeleeLineOfSight(ctx.tiles, p.x, p.y, e.x, e.y, ctx.props)) {
        const kb = normalize(e.x - p.x, e.y - p.y);
        damageEnemy(ctx, e, Math.round(48 * mult), halberdPoise, 'frost', kb.x * 6, kb.y * 6, p);
      }
    }
    hitPlayersAndPropsInRadius(ctx, p, p.x, p.y, 3.0, Math.round(48 * mult), halberdPoise, 'frost');
  } else {
    // True 5-Bolt Storm Volley (shared volleyHitCounts prevents point-blank 5x boss-melting while keeping spread AoE awesome!)
    ctx.audio.playElement('lightning', stereoPan(ctx, p.x, p.y));
    const base = Math.atan2(p.facingY, p.facingX);
    const volleyDmg = Math.round(27 * mult);
    const volleyPoise = Math.round(24 * flashPoise);
    const volleyHitCounts = new Map<string, number>();
    const volleyTag = `v_${p.id}_${projSeq}`;
    for (const off of [-0.36, -0.18, 0, 0.18, 0.36]) {
      const a = base + off;
      ctx.projectiles.push({
        id: `pr_${projSeq++}`,
        x: p.x + Math.cos(a) * 0.5,
        y: p.y + Math.sin(a) * 0.5,
        vx: Math.cos(a) * 16.5,
        vy: Math.sin(a) * 16.5,
        radius: 0.34,
        damage: volleyDmg,
        poiseDamage: volleyPoise,
        element: 'lightning',
        team: p.team,
        ownerId: p.id,
        life: 0.65,
        maxLife: 0.65,
        color: '#b0dbf5',
        pierce: 2,
        reflectable: true,
        isClientPredicted: Boolean(!p.isRemote && ctx.isNetClient),
        volleyHitCounts,
        hitIds: new Set(),
      });
      if (!p.isRemote && ctx.isNetClient && ctx.onNetProjectile) {
        ctx.onNetProjectile(p.x + Math.cos(a) * 0.5, p.y + Math.sin(a) * 0.5, Math.cos(a) * 16.5, Math.sin(a) * 16.5, volleyDmg, volleyPoise, 'lightning', '#b0dbf5', 2, false, volleyTag);
      }
    }
  }

  if (p.runes.includes('bramble_nova')) {
    spawnHazard(ctx.chem, p.x, p.y, 2.6, 'thorns', 5.5, p.team);
  }
  if (p.runes.includes('chain_spark')) {
    triggerArcLightning(ctx.chem, p.x + p.facingX * 2.2, p.y + p.facingY * 2.2, 4.0, p.team);
    for (const pet of ctx.pets) {
      if (pet.active && pet.ownerSlot === p.slot) {
        triggerArcLightning(ctx.chem, pet.x, pet.y, 3.2, p.team);
      }
    }
  }
}

export function onParrySuccess(ctx: CombatContext, p: PlayerEntity, attacker: EnemyEntity | null): void {
  ctx.story.parriesCount = (ctx.story.parriesCount ?? 0) + 1;
  ctx.audio.playParry(stereoPan(ctx, p.x, p.y));
  ctx.onHitstop(0.088);
  ctx.onCameraShake(6.5);
  ctx.onRumble(p.slot, 0.85, 0.7, 140);
  p.energy = Math.min(100, p.energy + 30);
  p.stamina = Math.min(p.maxStamina, p.stamina + 35);
  p.invulnTimer = Math.max(p.invulnTimer, 0.35);
  spawnBurstParticles(ctx.particles, p.x, p.y, '#ffe27a', 18, 3.8, true);
  // Crisp golden Sekiro/HLD Parry Clang shockwave ring!
  ctx.slashes.push({ x: p.x, y: p.y, angle: 0, arc: Math.PI * 2, radius: 1.85, color: '#ffe27a', life: 0.16, maxLife: 0.16 });
  ctx.texts.push({ x: p.x, y: p.y - 0.8, text: 'PERFECT PARRY!', color: '#ffe27a', life: 0.95, maxLife: 0.95, scale: 1.3 });

  // Only stagger/knock back melee attackers within 3.6 tiles (long-range beams deflect without teleport-staggering Vesper!)
  if (attacker && dist(p.x, p.y, attacker.x, attacker.y) <= 3.6) {
    attacker.poise = 0;
    attacker.beamSweepTimer = 0;
    attacker.aiState = 'staggered';
    attacker.stateTimer = RIPOSTE_WINDOW;
    const kb = normalize(attacker.x - p.x, attacker.y - p.y);
    attacker.vx = kb.x * 5;
    attacker.vy = kb.y * 5;
    if (attacker.kind === 'boss_vesper' && attacker.kilnShieldActive) {
      attacker.kilnShieldActive = false;
      ctx.audio.playElement('water', stereoPan(ctx, attacker.x, attacker.y));
      spawnBurstParticles(ctx.particles, attacker.x, attacker.y, '#96e8ff', 22, 3.8, true);
      ctx.texts.push({ x: attacker.x, y: attacker.y - 1.25, text: 'PARRY QUENCH!', color: '#96e8ff', life: 1.05, maxLife: 1.05, scale: 1.18 });
    }
    if (ctx.isNetClient && ctx.onNetHit) {
      ctx.onNetHit('parry_stagger', attacker.id, 0, 100, 'none', p.x, p.y, p.id);
    }
  }

  // Boss-Forged Relic: Vaelen's Iron Crest — Perfect Parries unleash a blazing crimson war-shockwave!
  if (p.relic === 'relic_vaelen_crest') {
    ctx.audio.playElement('fire', stereoPan(ctx, p.x, p.y));
    ctx.slashes.push({ x: p.x, y: p.y, angle: 0, arc: Math.PI * 2, radius: 3.1, color: '#eb6c75', life: 0.24, maxLife: 0.24 });
    spawnBurstParticles(ctx.particles, p.x, p.y, '#ff8a24', 20, 3.6, true);
    for (const e of ctx.enemies) {
      if (e.hp > 0 && !e.submerged && e.team !== p.team && dist(p.x, p.y, e.x, e.y) <= 3.3 && hasMeleeLineOfSight(ctx.tiles, p.x, p.y, e.x, e.y, ctx.props)) {
        const kb = normalize(e.x - p.x, e.y - p.y);
        damageEnemy(ctx, e, 32, 55, 'fire', kb.x * 5, kb.y * 5, p);
      }
    }
    hitPlayersAndPropsInRadius(ctx, p, p.x, p.y, 3.1, 24, 45, 'fire');
  }

  if (p.runes.includes('frost_aegis')) {
    ctx.audio.playElement('frost', stereoPan(ctx, p.x, p.y));
    spawnHazard(ctx.chem, p.x, p.y, 2.8, 'frost', 4.5, p.team);
    for (const e of ctx.enemies) {
      if (e.hp > 0 && !e.submerged && e.team !== p.team && dist(p.x, p.y, e.x, e.y) <= 3.2 && hasMeleeLineOfSight(ctx.tiles, p.x, p.y, e.x, e.y, ctx.props)) {
        e.status.frosted = Math.max(e.status.frosted, 4.5);
        damageEnemy(ctx, e, 20, 35, 'frost', 0, 0, p);
      }
    }
    hitPlayersAndPropsInRadius(ctx, p, p.x, p.y, 3.0, 20, 35, 'frost');
  }
}

export function triggerPhoenixRekindle(ctx: CombatContext, revived: PlayerEntity, reviver?: PlayerEntity | null): void {
  // Heroic Co-op Phoenix Rekindle Shockwave: blasts back & staggers nearby foes + grants brief invulnerability to BOTH Wardens!
  revived.invulnTimer = Math.max(revived.invulnTimer, 1.4);
  if (reviver && reviver.state !== 'downed') {
    reviver.invulnTimer = Math.max(reviver.invulnTimer, 1.2);
  }
  ctx.audio.playQuestChime();
  ctx.audio.playElement('fire', stereoPan(ctx, revived.x, revived.y));
  ctx.onCameraShake(5.2);
  ctx.slashes.push({ x: revived.x, y: revived.y, angle: 0, arc: Math.PI * 2, radius: 3.2, color: '#ffe27a', life: 0.26, maxLife: 0.26 });
  spawnBurstParticles(ctx.particles, revived.x, revived.y, '#ffe27a', 24, 3.8, true);
  ctx.texts.push({ x: revived.x, y: revived.y - 0.72, text: '★ PHOENIX REKINDLE!', color: '#ffe27a', life: 1.1, maxLife: 1.1, scale: 1.18 });
  for (const e of ctx.enemies) {
    if (e.hp <= 0 || e.submerged || e.team === revived.team) continue;
    if (dist(revived.x, revived.y, e.x, e.y) <= 3.4) {
      const kb = normalize(e.x - revived.x || 1, e.y - revived.y || 0);
      damageEnemy(ctx, e, 18, 55, 'fire', kb.x * 6.5, kb.y * 6.5, reviver ?? revived);
    }
  }
}

export function healCoopAllies(ctx: CombatContext, source: PlayerEntity, amount: number): void {
  for (const ally of ctx.players) {
    if (ally.team !== source.team || ally.state === 'downed') continue;
    if (dist(source.x, source.y, ally.x, ally.y) < 8) {
      ally.hp = Math.min(ally.maxHp, ally.hp + amount);
      if (ally.isRemote) ctx.onNetPartyBuff?.(ally.id, 'heal', amount);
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
  attacker: PlayerEntity | null,
  skipReaction = false,
  sourceTeam?: number,
  applierId?: string
): void {
  if (e.hp <= 0 || e.submerged) return;

  // Landmark Puzzle -> Boss Armor / Veil Mechanics (strictly Chapter-I open-world bosses, NEVER unbreakable on Rift Echoes!)
  let armorMult = 1.0;
  if (e.isBoss && dist(e.x, e.y, e.homeX, e.homeY) > 10.5) {
    armorMult *= 0.25; // Anti-leash kiting guard aligned tightly with ai.ts home leash (10.5 tiles)!
  }
  if (!e.isRift && !e.isPvpBot && e.kind === 'boss_matriarch' && ctx.story.millValvesTurned < 3) {
    armorMult *= 0.42;
  } else if (!e.isRift && !e.isPvpBot && e.kind === 'boss_revenant' && ctx.story.barrowBraziersLit < 3) {
    armorMult *= 0.42;
  } else if (e.kind === 'boss_vesper') {
    if (!e.isRift && !e.isPvpBot) {
      const unresolved =
        (ctx.story.millPurified ? 0 : 1) +
        (ctx.story.thornwatchReclaimed ? 0 : 1) +
        (ctx.story.barrowUnlocked ? 0 : 1);
      if (unresolved > 0) {
        armorMult *= Math.max(0.46, 1 - unresolved * 0.18);
      }
    }
    if (e.kilnShieldActive) {
      if (el === 'frost' || el === 'water') {
        e.kilnShieldActive = false;
        armorMult *= 1.45;
        poiseDmg *= 2.4;
        ctx.audio.playElement('water', stereoPan(ctx, e.x, e.y));
        spawnBurstParticles(ctx.particles, e.x, e.y, '#96e8ff', 22, 3.8, true);
        ctx.texts.push({ x: e.x, y: e.y - 1.15, text: 'SHIELD QUENCHED!', color: '#96e8ff', life: 1.1, maxLife: 1.1, scale: 1.15 });
      } else {
        // Real Overheated Kiln Shield: 55% damage reduction + poise immunity until cooled by Frost/Water!
        armorMult *= 0.45;
        poiseDmg = 0;
      }
    } else if (e.phase === 2 && (el === 'frost' || el === 'water')) {
      armorMult *= 1.25;
      poiseDmg *= 1.6;
    }
  }
  // Real Diablo/Hades Rift Elite Affix combat behaviors!
  if (e.eliteAffix === 'frost_warded' && el !== 'fire' && e.status.burning <= 0) {
    armorMult *= 0.7;
    if (attacker && dist(e.x, e.y, attacker.x, attacker.y) < 2.4) {
      spawnBurstParticles(ctx.particles, attacker.x, attacker.y, '#8ad8ff', 5, 1.8, true);
    }
  } else if (e.eliteAffix === 'storm_linked' && !skipReaction && Math.random() < 0.38) {
    ctx.audio.playElement('lightning', stereoPan(ctx, e.x, e.y));
    spawnBurstParticles(ctx.particles, e.x, e.y, '#ffe27a', 9, 2.8, true);
    for (const pl of ctx.players) {
      if (pl.team !== e.team && pl.state !== 'downed' && dist(e.x, e.y, pl.x, pl.y) <= 2.9) {
        damagePlayer(ctx, pl, 10, 'lightning', e);
      }
    }
  }

  const titanPoiseRank = Math.min(3, (ctx.riftBoons ?? []).filter((b) => b === 'boon_titan_poise').length);
  if (titanPoiseRank > 0) poiseDmg *= 1 + 0.45 + (titanPoiseRank - 1) * 0.3;
  const executeRank = Math.min(3, (ctx.riftBoons ?? []).filter((b) => b === 'boon_execute_edge').length);
  if (executeRank > 0 && e.hp <= e.maxHp * 0.45) dmg *= 1 + 0.38 + (executeRank - 1) * 0.22;
  const vampRank = Math.min(3, (ctx.riftBoons ?? []).filter((b) => b === 'boon_vampiric').length);
  if (vampRank > 0 && attacker && attacker.hp < attacker.maxHp) {
    attacker.hp = Math.min(attacker.maxHp, attacker.hp + 2 * vampRank);
  }

  // Host-Authoritative Online WebRTC: ONLY Clients emit enemy_hit (raw un-armored dmg) AND show crisp predicted damage numbers locally!
  if (ctx.isNetClient && attacker && !attacker.isRemote && ctx.onNetHit) {
    ctx.onNetHit('enemy_hit', e.id, Math.round(dmg), poiseDmg, el);
    e.hurtFlash = 0.14;
    spawnBurstParticles(ctx.particles, e.x, e.y, el === 'fire' ? '#ff9c2a' : el === 'lightning' ? '#96e8ff' : '#ffe27a', 5, 1.8, true);
    if (ctx.damageNumbers) {
      const predDmg = Math.max(1, Math.round(dmg * (e.status.shocked > 0 ? 1.25 : 1) * armorMult));
      ctx.texts.push({
        x: e.x + (Math.random() - 0.5) * 0.65,
        y: e.y - 0.78,
        text: `${predDmg}`,
        color: el === 'fire' ? '#ff9c2a' : el === 'lightning' ? '#96e8ff' : el === 'frost' ? '#b0dbf5' : '#fff8e8',
        life: 0.56,
        maxLife: 0.56,
        scale: predDmg >= 38 ? 1.08 : 0.88,
      });
    }
    return;
  }

  // Host-Authoritative Bidirectional Hearth-Link Resonance Burst (Co-op Partner <-> Partner AND Player <-> Hearth-Kin Pet!)
  const actorId = applierId ?? attacker?.id;
  if (actorId && el !== 'none') {
    const primerId = e.lastElementApplierId;
    const isPetLink = Boolean(
      primerId &&
        primerId !== actorId &&
        (primerId.startsWith('pet_') || actorId.startsWith('pet_'))
    );
    const isPartnerLink = Boolean(primerId && !isPetLink && primerId !== actorId && ctx.players.length > 1);
    const isSynergyPair =
      (el === 'fire' && e.status.oiled > 0) ||
      (el === 'oil' && e.status.burning > 0) ||
      (el === 'lightning' && e.status.wet > 0) ||
      (el === 'water' && e.status.shocked > 0) ||
      (el === 'fire' && e.status.frosted > 0) ||
      (el === 'frost' && e.status.burning > 0);
    if ((isPartnerLink || isPetLink) && (e.synergyCooldown ?? 0) <= 0 && isSynergyPair) {
      e.synergyCooldown = 2.6;
      poiseDmg += 35;
      ctx.story.coopSynergiesCount = (ctx.story.coopSynergiesCount ?? 0) + 1;
      ctx.chem.onReactionDiscovered?.('hearthlink');
      ctx.onHitstop(0.082);
      ctx.onCameraShake(5.5);
      ctx.slashes.push({ x: e.x, y: e.y, angle: 0, arc: Math.PI * 2, radius: 2.3, color: isPetLink ? '#96e8ff' : '#ffe27a', life: 0.22, maxLife: 0.22 });
      ctx.texts.push({
        x: e.x,
        y: e.y - 1.15,
        text: isPetLink ? '★ PET HEARTH-LINK! +8🔥' : '★ HEARTH-LINK! +8🔥',
        color: isPetLink ? '#96e8ff' : '#ffe27a',
        life: 1.05,
        maxLife: 1.05,
        scale: 1.15,
      });
      ctx.inventory.embers += 8;
      for (const pl of ctx.players) {
        pl.energy = Math.min(100, pl.energy + 18);
        pl.stamina = Math.min(pl.maxStamina, pl.stamina + 25);
      }
      const resolveActor = (id: string) =>
        id.startsWith('pet_') ? ctx.pets.find((pt) => pt.id === id) : ctx.players.find((pl) => pl.id === id && pl.state !== 'downed');
      const primerActor = resolveActor(primerId!);
      const finisherActor = resolveActor(actorId) ?? attacker;
      if (primerActor && finisherActor) {
        ctx.chem.lightningArcs?.push({
          x1: primerActor.x,
          y1: primerActor.y,
          x2: finisherActor.x,
          y2: finisherActor.y,
          color: isPetLink ? '#96e8ff' : '#ffe27a',
          life: 0.34,
          maxLife: 0.34,
        });
      }
      ctx.audio.playQuestChime();
      ctx.onNetSynergy?.(finisherActor?.x ?? e.x, finisherActor?.y ?? e.y, primerActor?.x ?? e.x, primerActor?.y ?? e.y, isPetLink);
    }
    e.lastElementApplierId = actorId;
  }

  if (!skipReaction && e.status.frosted > 0 && (dmg >= 32 || el === 'fire')) {
    triggerThermalShatter(ctx.chem, e, sourceTeam ?? attacker?.team ?? 0);
  }
  const shockMult = e.status.shocked > 0 ? 1.25 : 1;
  const sekiroRiposteMult = ctx.pvpModifier === 'sekiro_parry' && e.aiState === 'staggered' ? 1.6 : 1.0;
  if (ctx.pvpModifier === 'sekiro_parry') poiseDmg = Math.round(poiseDmg * 2.0);
  const finalDmg = Math.max(1, Math.round(dmg * shockMult * armorMult * sekiroRiposteMult));
  e.hp -= finalDmg;
  e.hurtFlash = 0.14;
  e.alertTimer = 8;

  if (!e.isBoss || e.aiState === 'staggered') {
    e.vx += kbX;
    e.vy += kbY;
    // Kinetic Wall-Slam Physics! Knocking a regular foe hard into a solid wall/pillar deals bonus impact & poise break!
    const kbMag = Math.hypot(kbX, kbY);
    if (!e.isBoss && kbMag >= 3.2) {
      const testEnt = { x: e.x, y: e.y, radius: e.radius };
      const blocked = !moveWithCollisions(ctx.tiles, ctx.props, testEnt, (kbX / kbMag) * 0.65, (kbY / kbMag) * 0.65);
      if (blocked) {
        e.hp -= 22;
        poiseDmg += 45;
        ctx.audio.playGuardClank(stereoPan(ctx, e.x, e.y));
        ctx.onCameraShake(4.2);
        spawnBurstParticles(ctx.particles, e.x, e.y, '#dfd9e2', 10, 2.4, false);
        ctx.texts.push({ x: e.x, y: e.y - 1.0, text: 'WALL SLAM! +22', color: '#ffe27a', life: 0.85, maxLife: 0.85, scale: 1.05 });
      }
    }
  }

  // Boss post-stagger poise armor (3.5s) prevents infinite stagger-locking!
  if ((e.poiseImmuneTimer ?? 0) <= 0) {
    e.poise -= poiseDmg;
  }
  if (e.poise <= 0 && e.aiState !== 'staggered') {
    e.aiState = 'staggered';
    e.stateTimer = e.isBoss ? 1.65 : RIPOSTE_WINDOW;
    e.poise = e.maxPoise;
    if (e.isBoss) e.poiseImmuneTimer = 5.2; // 1.65s stagger + 3.55s post-stagger poise armor!
    ctx.audio.playParry(stereoPan(ctx, e.x, e.y));
    if (!ctx.texts.some((t) => t.text === 'STAGGERED!' && dist(t.x, t.y, e.x, e.y) < 3.0 && t.life > 0.35)) {
      ctx.texts.push({ x: e.x, y: e.y - 1.18, text: 'STAGGERED!', color: '#ffe07d', life: 0.8, maxLife: 0.8, scale: 1.02 });
    }
  }

  if (ctx.damageNumbers) {
    // Cap concurrent floating numbers near each actor to max 2 so bosses/heroes are NEVER buried under text!
    const nearbyNums = ctx.texts.filter((t) => Math.abs(t.x - e.x) < 1.35 && Math.abs(t.y - e.y) < 1.35);
    if (nearbyNums.length < 2) {
      ctx.texts.push({
        x: e.x + (Math.random() - 0.5) * 0.75,
        y: e.y - 0.75 - nearbyNums.length * 0.35,
        text: `${finalDmg}`,
        color: el === 'fire' ? '#ff9c2a' : el === 'lightning' ? '#96e8ff' : el === 'frost' ? '#b0dbf5' : '#fff8e8',
        life: 0.56,
        maxLife: 0.56,
        scale: finalDmg >= 38 ? 1.08 : 0.88,
      });
    }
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
  if (!skipReaction) {
    applyElementToEntity(ctx.chem, e, el, sourceTeam ?? attacker?.team ?? 0);
  }

  if (e.hp <= 0) {
    e.hp = 0;
    // Credit party kill count even for DoT, Pet, and Defense Turret kills!
    const credit = attacker ?? ctx.players[0] ?? null;
    if (credit) {
      credit.kills++;
      if (attacker && attacker.runes.includes('vampiric_ember')) healCoopAllies(ctx, attacker, 12);
    }
    // Crisp ember/ash death dissolve burst + dedicated death SFX!
    ctx.audio.playEnemyDeath(e.isBoss, stereoPan(ctx, e.x, e.y));
    spawnBurstParticles(ctx.particles, e.x, e.y, e.isBoss ? '#ffe27a' : '#d6534a', e.isBoss ? 36 : 16, 3.6, true);
    ctx.onEnemyKilled(e, attacker);
  }
}

export function triggerPerfectDodge(ctx: CombatContext, p: PlayerEntity): void {
  if ((p.perfectDodgeCooldown ?? 0) > 0) return;
  p.perfectDodgeCooldown = 0.55;
  ctx.story.shadowStepsCount = (ctx.story.shadowStepsCount ?? 0) + 1;
  p.shadowChargeTimer = 1.85;
  p.stamina = Math.min(p.maxStamina, p.stamina + 18);
  p.energy = Math.min(100, p.energy + 12);
  ctx.audio.playShadowStep(stereoPan(ctx, p.x, p.y));
  ctx.onHitstop(0.032);
  ctx.onRumble(p.slot, 0.25, 0.45, 70);
  spawnBurstParticles(ctx.particles, p.x, p.y, '#ffe27a', 14, 3.2, true);
  ctx.texts.push({ x: p.x, y: p.y - 0.9, text: 'SHADOW-STEP!', color: '#ffe27a', life: 0.78, maxLife: 0.78, scale: 1.15 });
}

export function damagePlayer(
  ctx: CombatContext,
  p: PlayerEntity,
  dmg: number,
  el: ElementType,
  attacker?: PlayerEntity | EnemyEntity,
  unparryable = false
): void {
  if (p.state === 'downed') return;
  // In Online WebRTC PvP, let the remote defender authoritatively evaluate their own local parry/dash i-frames!
  if (p.isRemote && attacker && 'pvpScore' in attacker) {
    p.hurtFlash = 0.16;
    spawnBurstParticles(ctx.particles, p.x, p.y, '#eb6c75', 6, 2.0, false);
    return;
  }
  // Hades-style Perfect Dodge (SHADOW-STEP!) when dashing cleanly through an enemy attack during i-frames!
  if (p.invulnTimer > 0) {
    if (p.state === 'dash' && dmg > 0 && attacker && !unparryable) {
      triggerPerfectDodge(ctx, p);
    }
    return;
  }
  // Forbid parrying floor magma / ground DoT hazards (unparryable || !attacker)!
  if (p.state === 'parry' && !unparryable && attacker) {
    let canParry = true;
    const wepId = p.loadout[p.weaponIndex];
    const parryHalfArc = wepId === 'ashblade' ? 1.9 : 1.58;
    const faceAng = Math.atan2(p.facingY, p.facingX);
    const toAtk = Math.atan2(attacker.y - p.y, attacker.x - p.x);
    if (Math.abs(angleDiff(faceAng, toAtk)) > parryHalfArc) canParry = false;
    if (canParry) {
      onParrySuccess(ctx, p, 'kind' in attacker ? attacker : null);
      // Human PvP Parry Stagger (and full Sekiro Parry Duel parity!): briefly stagger human attacker so defender can riposte!
      if ('pvpScore' in attacker && attacker.state !== 'downed') {
        attacker.state = 'hurt';
        attacker.stateTimer = ctx.pvpModifier === 'sekiro_parry' ? 0.85 : 0.62;
        attacker.hurtFlash = 0.35;
        ctx.texts.push({ x: attacker.x, y: attacker.y - 0.9, text: 'STAGGERED!', color: '#ffe27a', life: 0.85, maxLife: 0.85, scale: 1.1 });
      }
      p.state = 'idle';
      p.stateTimer = 0;
      p.parryCooldown = 0.25;
      return;
    }
  }

  // Sekiro Parry Duel modifier applies 1.6x riposte counter damage against staggered human Wardens too!
  const sekiroPvpCounter = ctx.pvpModifier === 'sekiro_parry' && p.state === 'hurt' ? 1.6 : 1.0;
  const finalPlayerDmg = Math.max(1, Math.round(dmg * sekiroPvpCounter));
  p.hp = Math.max(0, p.hp - finalPlayerDmg);
  p.hurtFlash = 0.22;
  // Broadcast Host AI/hazard hits to remote WebRTC co-op clients (PvP player-vs-player uses dedicated pvp_hit to prevent double-damage!)
  if (p.isRemote && ctx.onNetHit && (!attacker || 'kind' in attacker)) {
    ctx.onNetHit('player_hit', p.id, finalPlayerDmg, 0, el, attacker?.x, attacker?.y, attacker?.id);
  }
  p.invulnTimer = 0.45;
  // Tactile directional hurt recoil!
  if (attacker) {
    const kb = normalize(p.x - attacker.x, p.y - attacker.y);
    moveWithCollisions(ctx.tiles, ctx.props, p, kb.x * 0.36, kb.y * 0.36);
  }
  ctx.audio.playHurt(stereoPan(ctx, p.x, p.y));
  ctx.onCameraShake(4.8);
  ctx.onRumble(p.slot, 0.7, 0.5, 130);
  spawnBurstParticles(ctx.particles, p.x, p.y, '#eb6c75', 8, 2.2, false);
  if (ctx.damageNumbers) {
    ctx.texts.push({ x: p.x, y: p.y - 0.65, text: `-${finalPlayerDmg}`, color: '#ff9ca6', life: 0.72, maxLife: 0.72, scale: 1.02 });
  }
  if (el === 'fire') spawnBurstParticles(ctx.particles, p.x, p.y, '#ff9c2a', 5, 1.5, true);

  if (p.hp <= 0) {
    p.state = 'downed';
    p.reviveProgress = 0;
    if (attacker && 'pvpScore' in attacker) attacker.pvpScore++;
    ctx.onPlayerDowned(p);
  }
}

function tryReflectProjectile(ctx: CombatContext, p: PlayerEntity, pr: Projectile): boolean {
  if (!pr.reflectable || pr.team === p.team) return false;
  const faceAng = Math.atan2(p.facingY, p.facingX);
  const toPr = Math.atan2(pr.y - p.y, pr.x - p.x);
  if (Math.abs(angleDiff(faceAng, toPr)) > 1.62) return false;
  const wasNetSynced = pr.ownerId === 'net';
  pr.team = p.team;
  pr.ownerId = p.id;
  pr.vx = -pr.vx * 1.5;
  pr.vy = -pr.vy * 1.5;
  pr.damage = Math.round(pr.damage * 2.2);
  pr.color = '#ffe27a';
  pr.life = pr.maxLife;
  pr.hitIds.clear();
  onParrySuccess(ctx, p, null);
  if (!p.isRemote && ctx.isNetClient) {
    pr.isClientPredicted = true;
    if (wasNetSynced && ctx.onNetReflect) {
      ctx.onNetReflect(pr.id, pr.x, pr.y, pr.vx, pr.vy, pr.damage);
    } else if (ctx.onNetProjectile) {
      ctx.onNetProjectile(pr.x, pr.y, pr.vx, pr.vy, pr.damage, 30, pr.element, '#ffe27a', 1);
    }
  }
  return true;
}

export function updateProjectiles(ctx: CombatContext, dt: number): void {
  for (let i = ctx.projectiles.length - 1; i >= 0; i--) {
    const pr = ctx.projectiles[i];
    pr.life -= dt;
    if (pr.life <= 0) {
      if (pr.element === 'oil') {
        spawnHazard(ctx.chem, pr.x, pr.y, pr.isOilKeg ? 2.6 : 2.0, 'oil', 9, pr.team);
        ctx.audio.playElement('water', stereoPan(ctx, pr.x, pr.y));
        ctx.texts.push({ x: pr.x, y: pr.y - 0.5, text: pr.isOilKeg ? 'KEG SMASHED!' : 'OIL JAR!', color: '#c48f5a', life: 0.75, maxLife: 0.75, scale: 0.92 });
      } else if (pr.element === 'water' && pr.team !== 0) {
        spawnHazard(ctx.chem, pr.x, pr.y, 1.9, 'water', 8, pr.team);
        ctx.audio.playElement('water', stereoPan(ctx, pr.x, pr.y));
      }
      ctx.projectiles.splice(i, 1);
      continue;
    }

    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;

    const tx = Math.floor(pr.x);
    const ty = Math.floor(pr.y);
    if (tx < 2 || ty < 2 || tx >= WORLD_SIZE - 2 || ty >= WORLD_SIZE - 2 || !isTileWalkable(ctx.tiles[ty * WORLD_SIZE + tx])) {
      if (pr.element === 'oil') {
        spawnHazard(ctx.chem, pr.x, pr.y, pr.isOilKeg ? 2.6 : 2.0, 'oil', 9, pr.team);
        ctx.audio.playElement('water', stereoPan(ctx, pr.x, pr.y));
      } else if (pr.element === 'water' && pr.team !== 0) {
        spawnHazard(ctx.chem, pr.x, pr.y, 1.9, 'water', 8, pr.team);
        ctx.audio.playElement('water', stereoPan(ctx, pr.x, pr.y));
      }
      spawnBurstParticles(ctx.particles, pr.x, pr.y, pr.color, 5, 1.5, true);
      ctx.projectiles.splice(i, 1);
      continue;
    }

    // Mid-Flight BotW/Divinity Projectile-over-Hazard Chemistry: Fire ignites oil puddles; Lightning conducts across water/steam!
    if (!pr.isClientPredicted && (pr.element === 'fire' || pr.element === 'lightning')) {
      for (let hi = ctx.hazards.length - 1; hi >= 0; hi--) {
        const hz = ctx.hazards[hi];
        if (dist(pr.x, pr.y, hz.x, hz.y) > hz.radius + 0.35) continue;
        if (pr.element === 'fire' && hz.kind === 'oil') {
          ctx.hazards.splice(hi, 1);
          triggerBlazeExplosion(ctx.chem, hz.x, hz.y, 2.8, pr.team);
          break;
        } else if (pr.element === 'lightning' && (hz.kind === 'water' || hz.kind === 'steam') && !pr.hitIds.has(hz.id)) {
          pr.hitIds.add(hz.id);
          triggerArcLightning(ctx.chem, hz.x, hz.y, 3.6, pr.team);
          break;
        }
      }
    }

    for (let k = ctx.props.length - 1; k >= 0; k--) {
      const prop = ctx.props[k];
      if (!prop.solid) continue;
      if (dist(pr.x, pr.y, prop.x, prop.y) < prop.radius + pr.radius) {
        if (pr.isClientPredicted) {
          spawnBurstParticles(ctx.particles, pr.x, pr.y, pr.color, 5, 1.8, true);
          pr.life = 0;
          break;
        }
        if (pr.element === 'fire' && prop.interactable === 'brazier' && !prop.activated) {
          ctx.onBrazierIgnited?.(prop.id);
        } else if (prop.tag?.startsWith('secret_wall') && pr.damage >= 34) {
          // Charged Storm-Sling Rail-Bolt shatters Cracked Secret Ruin Walls just like melee Charged Heavies!
          ctx.props.splice(k, 1);
          ctx.onPropRemoved?.(prop.id);
          ctx.onSecretBroken?.(prop.x, prop.y, prop.id);
        } else if (prop.kind === 'oilbarrel' || prop.kind === 'crate') {
          ctx.props.splice(k, 1);
          ctx.onPropRemoved?.(prop.id);
          if (prop.kind === 'oilbarrel' && prop.tag === 'quench_urn') {
            burstGlacialQuenchUrn(ctx, prop.x, prop.y, pr.team);
          } else if (prop.kind === 'oilbarrel') {
            if (pr.element === 'fire' || pr.element === 'lightning') {
              triggerBlazeExplosion(ctx.chem, prop.x, prop.y, 3.0, pr.team);
            } else {
              spawnHazard(ctx.chem, prop.x, prop.y, 2.4, 'oil', 12, pr.team);
              ctx.audio.playElement('water', stereoPan(ctx, prop.x, prop.y));
              ctx.texts.push({ x: prop.x, y: prop.y - 0.5, text: 'OIL SPILLED!', color: '#c48f5a', life: 0.9, maxLife: 0.9, scale: 1 });
            }
          } else {
            ctx.onCrateBroken(prop.x, prop.y);
          }
        } else {
          // Solid cover pillars (Crucible Ring!), cottages, and trees physically block projectiles!
          spawnBurstParticles(ctx.particles, pr.x, pr.y, '#dfd9e2', 6, 2.0, true);
        }
        if (pr.element === 'oil') {
          spawnHazard(ctx.chem, pr.x, pr.y, pr.isOilKeg ? 2.6 : 2.0, 'oil', 9, pr.team);
        } else if (pr.element === 'water' && pr.team !== 0) {
          spawnHazard(ctx.chem, pr.x, pr.y, 1.9, 'water', 8, pr.team);
          ctx.audio.playElement('water', stereoPan(ctx, pr.x, pr.y));
        }
        pr.life = 0;
        break;
      }
    }
    if (pr.life <= 0) {
      // Direct Lightning-on-Water/Steam-Puddle ground arc conduction (even when shooting straight into a puddle!)
      if (!pr.isClientPredicted && pr.element === 'lightning') {
        const overWaterPuddle =
          isTileWet(ctx.tiles, pr.x, pr.y) ||
          ctx.hazards.some((h) => (h.kind === 'water' || h.kind === 'steam') && dist(pr.x, pr.y, h.x, h.y) <= h.radius + 0.5);
        if (overWaterPuddle) {
          triggerArcLightning(ctx.chem, pr.x, pr.y, 3.6, pr.team);
        }
      }
      ctx.projectiles.splice(i, 1);
      continue;
    }

    const owner = ctx.players.find((pl) => pl.id === pr.ownerId) ?? null;
    let consumed = false;
    for (const e of ctx.enemies) {
      if (e.hp <= 0 || e.submerged || e.team === pr.team || pr.hitIds.has(e.id)) continue;
      if (dist(pr.x, pr.y, e.x, e.y) <= e.radius + pr.radius) {
        if (pr.isClientPredicted) {
          // Visual tracer impact + local Client ranged Ember Energy parity (Host's authoritative cpr_ applies 1x damage & chemistry!)
          pr.hitIds.add(e.id);
          if (owner && !owner.isRemote && !pr.volleyHitCounts) {
            const crownBoost = !ctx.pvpModifier && ctx.story.endingChoice === 'cinder_crown' ? 1.25 : 1;
            const baseGain = pr.breaksGuard || pr.damage >= 35 ? 14 : 8;
            const gain = baseGain * (owner.charm === 'charm_ember' ? 1.35 : 1) * crownBoost;
            owner.energy = Math.min(100, owner.energy + gain);
          }
          spawnBurstParticles(ctx.particles, pr.x, pr.y, pr.color, 5, 1.8, true);
          if (pr.pierce > 0) pr.pierce--;
          else {
            consumed = true;
            break;
          }
          continue;
        }
        // Guard-Breaking Charged Heavies (Rail-Bolt!) shatter Parry Stance; regular bolts deflect!
        if (e.aiState === 'windup' && e.attackType === 'parry_stance') {
          if (pr.breaksGuard && owner) {
            shatterParryStance(ctx, e, owner);
          } else {
            const fromAng = Math.atan2(pr.y - e.y, pr.x - e.x);
            if (Math.abs(angleDiff(e.telegraphAngle, fromAng)) <= 1.25) {
              pr.team = e.team;
              pr.vx = -pr.vx * 1.25;
              pr.vy = -pr.vy * 1.25;
              pr.color = '#ffe27a';
              pr.hitIds.clear();
              ctx.audio.playGuardClank(stereoPan(ctx, e.x, e.y));
              spawnBurstParticles(ctx.particles, e.x, e.y, '#ffe27a', 8, 2.2, true);
              break;
            }
          }
        }
        pr.hitIds.add(e.id);
        const kb = normalize(pr.vx, pr.vy);
        let boltDmg = pr.damage;
        let boltPoise = pr.poiseDamage;
        if (pr.volleyHitCounts) {
          const priorHits = pr.volleyHitCounts.get(e.id) ?? 0;
          const drTable = [1.0, 0.72, 0.52, 0.4, 0.32];
          const dr = drTable[Math.min(priorHits, drTable.length - 1)];
          boltDmg = Math.max(1, Math.round(boltDmg * dr));
          boltPoise = Math.max(1, Math.round(boltPoise * dr));
          pr.volleyHitCounts.set(e.id, priorHits + 1);
        }
        damageEnemy(ctx, e, boltDmg, boltPoise, pr.element, kb.x * 2.5, kb.y * 2.5, owner);
        // Ranged Twin-Stick Ember Energy Parity: Storm-Sling bolts & Rail-Bolts charge Q Skill gauge on hit!
        if (owner && !pr.volleyHitCounts) {
          const crownBoost = !ctx.pvpModifier && ctx.story.endingChoice === 'cinder_crown' ? 1.25 : 1;
          const baseGain = pr.breaksGuard || pr.damage >= 35 ? 14 : 8;
          const gain = baseGain * (owner.charm === 'charm_ember' ? 1.35 : 1) * crownBoost;
          owner.energy = Math.min(100, owner.energy + gain);
        }
        if (pr.element === 'oil') {
          spawnHazard(ctx.chem, e.x, e.y, pr.isOilKeg ? 2.6 : 2.0, 'oil', 9, pr.team);
          ctx.audio.playElement('water', stereoPan(ctx, e.x, e.y));
        }
        ctx.audio.playHit(false, stereoPan(ctx, e.x, e.y), pr.element === 'lightning' ? 'stormsling' : undefined);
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

    for (const p of ctx.players) {
      if (p.state === 'downed' || p.id === pr.ownerId) continue;
      const hostile = p.team !== pr.team;
      if (!hostile && !ctx.friendlyFire) continue;
      if (dist(pr.x, pr.y, p.x, p.y) <= 0.48 + pr.radius) {
        if (p.state === 'parry' && tryReflectProjectile(ctx, p, pr)) {
          // Reflected cleanly with directional guard check + WebRTC sync!
        } else if (p.state === 'dash' && p.invulnTimer > 0) {
          // Phase cleanly through enemy bolts during Dash i-frames -> SHADOW-STEP!
          triggerPerfectDodge(ctx, p);
        } else {
          // Host-Authoritative WebRTC: Clients do NOT locally double-damage on Host-synced ('net') or predicted projectiles; Host sends authoritative pvp_hit/player_hit!
          const skipClientDupDmg = Boolean(ctx.isNetClient && (pr.ownerId === 'net' || p.isRemote || pr.isClientPredicted));
          if (!skipClientDupDmg) {
            damagePlayer(ctx, p, pr.damage, pr.element, owner ?? undefined);
            if (pr.element === 'oil') {
              spawnHazard(ctx.chem, p.x, p.y, pr.isOilKeg ? 2.6 : 2.0, 'oil', 9, pr.team);
            } else if (pr.element === 'water' && pr.team !== 0) {
              spawnHazard(ctx.chem, p.x, p.y, 1.9, 'water', 8, pr.team);
            }
            if (hostile && p.isRemote && ctx.onNetHit && owner && !owner.isRemote) {
              ctx.onNetHit('pvp_hit', p.id, pr.damage, pr.poiseDamage, pr.element);
            }
          }
          ctx.projectiles.splice(i, 1);
        }
        break;
      }
    }
  }
}
