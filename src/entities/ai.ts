import { WORLD_SIZE, type ElementType } from '../config';
import { angleDiff, dist, normalize } from '../core/math';
import type { EnemyEntity, PlayerEntity } from '../entities/types';
import {
  damageEnemy,
  damagePlayer,
  moveWithCollisions,
  spawnBurstParticles,
  type CombatContext,
} from '../systems/combat';
import { spawnHazard, tickStatuses } from '../world/elements';

let aiProjSeq = 1;

// Hybrid Squad Director + Utility AI + Spatial EQS + Wildlife Ecology + 4 Multi-Phase Bosses!
export function updateEnemiesAI(ctx: CombatContext, dt: number): void {
  // 1. Squad Director pass: budget frontline aggressors per squad (max 2 simultaneously)
  const squadAggressors = new Map<string, number>();
  for (const e of ctx.enemies) {
    if (e.hp <= 0) continue;
    if (e.aiState === 'approach' || e.aiState === 'windup' || e.aiState === 'attack') {
      squadAggressors.set(e.squadId, (squadAggressors.get(e.squadId) ?? 0) + 1);
    }
  }

  for (let i = 0; i < ctx.enemies.length; i++) {
    const e = ctx.enemies[i];
    if (e.hp <= 0) continue;

    e.animTime += dt;
    e.hurtFlash = Math.max(0, e.hurtFlash - dt);
    e.attackCooldown = Math.max(0, e.attackCooldown - dt);
    e.alertTimer = Math.max(0, e.alertTimer - dt);

    // Tick elemental statuses (burn / bleed DoTs + frost slow + shock/root)
    const { burnTick, bleedTick } = tickStatuses(e.status, dt);
    if (burnTick) damageEnemy(ctx, e, 6, 0, 'none', 0, 0, null);
    if (bleedTick) damageEnemy(ctx, e, 5, 0, 'none', 0, 0, null);
    if (e.hp <= 0) continue;

    // Apply knockback decay
    if (Math.hypot(e.vx, e.vy) > 0.15) {
      moveWithCollisions(ctx.tiles, ctx.props, e, e.vx * dt, e.vy * dt);
      e.vx *= 0.82;
      e.vy *= 0.82;
    }

    // Staggered or Rooted / Shocked interrupt
    if (e.aiState === 'staggered') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) e.aiState = 'recover';
      continue;
    }

    // Find nearest valid target (players OR Oakhaven hearth/defenses for siege raiders!)
    const target = findBestTarget(ctx, e);

    // ---- Wildlife Ecology (Stags graze & flee from threats!) ----
    if (e.isWildlife) {
      updateWildlife(ctx, e, target, dt);
      continue;
    }

    // No target in range -> Patrol / Idle / Ecology (Ash-Hounds hunt nearby stags!)
    if (!target) {
      if (e.isRaider) {
        // Raiders march toward Oakhaven Hearth (64,64)!
        steerTowards(ctx, e, 64, 64, e.speed * 0.85, dt, true);
      } else if (e.kind === 'hound') {
        const stag = ctx.enemies.find((o) => o.isWildlife && o.hp > 0 && dist(e.x, e.y, o.x, o.y) < 10);
        if (stag) steerTowards(ctx, e, stag.x, stag.y, e.speed * 0.65, dt, true);
        else patrolHome(ctx, e, dt);
      } else {
        patrolHome(ctx, e, dt);
      }
      continue;
    }

    const d = dist(e.x, e.y, target.x, target.y);
    const toTarget = normalize(target.x - e.x, target.y - e.y);
    e.facingX = toTarget.x;
    e.facingY = toTarget.y;

    // Alert nearby squadmates!
    if (e.alertTimer <= 0) {
      e.alertTimer = 5;
      for (const mate of ctx.enemies) {
        if (mate.squadId === e.squadId && mate.hp > 0) mate.alertTimer = 6;
      }
    }

    // ---- Multi-Phase Boss Brain ----
    if (e.isBoss) {
      updateBossAI(ctx, e, target, d, dt);
      continue;
    }

    // ---- Smart PvP Champion AI Bot Brain ----
    if (e.isPvpBot) {
      updatePvpBotAI(ctx, e, target, d, dt);
      continue;
    }

    const moveMult =
      (e.status.frosted > 0 ? 0.55 : 1) *
      (e.status.shocked > 0 ? 0.65 : 1) *
      (e.status.rooted > 0 ? 0.08 : 1);

    // ---- Execute Windup / Attack / Recover ----
    if (e.aiState === 'windup') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        executeEnemyStrike(ctx, e, target);
        e.aiState = 'recover';
        e.stateTimer = 0.55;
      }
      continue;
    }

    if (e.aiState === 'recover') {
      e.stateTimer -= dt;
      // Subtle tactical strafe during recovery instead of standing like a statue!
      steerTowards(ctx, e, e.x - toTarget.y * e.flankSide * 2, e.y + toTarget.x * e.flankSide * 2, e.speed * 0.35 * moveMult, dt, true);
      if (e.stateTimer <= 0) e.aiState = 'idle';
      continue;
    }

    // ---- Utility AI + Squad Role Tactical Decisions ----
    // 1. Wounded intelligent foes retreat behind allies!
    const isIntelligent = e.role !== 'wildlife' && e.kind !== 'mire';
    if (isIntelligent && e.hp < e.maxHp * 0.28 && d < 6.5 && !e.isRaider) {
      e.aiState = 'retreat';
      steerTowards(ctx, e, e.x - toTarget.x * 4, e.y - toTarget.y * 4, e.speed * 0.9 * moveMult, dt, true);
      continue;
    }

    // 2. Horn-Caller / Acolyte: heals wounded squadmates OR drops tactical ground hex!
    if (e.role === 'caller') {
      const woundedAlly = ctx.enemies.find(
        (m) => m.id !== e.id && m.hp > 0 && m.hp < m.maxHp * 0.65 && dist(e.x, e.y, m.x, m.y) < 9
      );
      if (woundedAlly && e.attackCooldown <= 0) {
        e.attackType = 'heal';
        e.telegraphX = woundedAlly.x;
        e.telegraphY = woundedAlly.y;
        e.telegraphRadius = 1.6;
        e.aiState = 'windup';
        e.stateTimer = 0.72;
        e.attackCooldown = 4.2;
        continue;
      }
      if (d < 4.5) {
        e.aiState = 'kite';
        steerTowards(ctx, e, e.x - toTarget.x * 3, e.y - toTarget.y * 3, e.speed * 0.85 * moveMult, dt, true);
      } else if (d <= e.attackRange && e.attackCooldown <= 0) {
        e.attackType = 'aoe';
        e.telegraphX = target.x + target.vx * 0.35;
        e.telegraphY = target.y + target.vy * 0.35;
        e.telegraphRadius = 1.65;
        e.aiState = 'windup';
        e.stateTimer = 0.75;
        e.attackCooldown = 2.8;
      } else {
        steerTowards(ctx, e, target.x, target.y, e.speed * 0.7 * moveMult, dt, true);
      }
      continue;
    }

    // 3. Marksman (Arbalest): maintains ideal kiting distance + clear laser glint telegraph!
    if (e.role === 'marksman') {
      if (d < 4.2) {
        e.aiState = 'kite';
        steerTowards(
          ctx,
          e,
          e.x - toTarget.x * 3 + toTarget.y * e.flankSide * 1.5,
          e.y - toTarget.y * 3 - toTarget.x * e.flankSide * 1.5,
          e.speed * 0.92 * moveMult,
          dt,
          true
        );
      } else if (d <= e.attackRange && e.attackCooldown <= 0) {
        e.attackType = 'ranged';
        e.telegraphAngle = Math.atan2(target.y - e.y, target.x - e.x);
        e.telegraphX = target.x;
        e.telegraphY = target.y;
        e.aiState = 'windup';
        e.stateTimer = 0.62;
        e.attackCooldown = 2.1;
      } else {
        steerTowards(ctx, e, target.x + toTarget.y * e.flankSide * 3, target.y - toTarget.x * e.flankSide * 3, e.speed * 0.8 * moveMult, dt, true);
      }
      continue;
    }

    // 4. Flanker (Covenant Flanker / Ash-Hound): circles 105° around player's back when Vanguard engages!
    if (e.role === 'flanker') {
      const targetAngle = Math.atan2(target.facingY, target.facingX);
      const behindAngle = targetAngle + Math.PI + e.flankSide * 0.55;
      const flankSpotX = target.x + Math.cos(behindAngle) * 1.75;
      const flankSpotY = target.y + Math.sin(behindAngle) * 1.75;
      const distToFlank = dist(e.x, e.y, flankSpotX, flankSpotY);

      if (d <= e.attackRange + 0.25 && e.attackCooldown <= 0) {
        e.attackType = 'melee';
        e.telegraphAngle = Math.atan2(target.y - e.y, target.x - e.x);
        e.telegraphRadius = e.attackRange + 0.2;
        e.aiState = 'windup';
        e.stateTimer = 0.42;
        e.attackCooldown = 1.35;
      } else if (distToFlank > 1.2 && d < 7.5) {
        e.aiState = 'flank';
        steerTowards(ctx, e, flankSpotX, flankSpotY, e.speed * 1.05 * moveMult, dt, true);
      } else {
        e.aiState = 'approach';
        steerTowards(ctx, e, target.x, target.y, e.speed * moveMult, dt, true);
      }
      continue;
    }

    // 5. Vanguard / Brute: checks squad aggressor budget before rushing in; otherwise circles menacingly!
    const currentAgg = squadAggressors.get(e.squadId) ?? 0;
    if (d <= e.attackRange + 0.15 && e.attackCooldown <= 0) {
      e.attackType = e.kind === 'brute' ? 'heavy' : 'melee';
      e.telegraphAngle = Math.atan2(target.y - e.y, target.x - e.x);
      e.telegraphRadius = e.attackRange + 0.35;
      e.aiState = 'windup';
      e.stateTimer = e.kind === 'brute' ? 0.78 : 0.52;
      e.attackCooldown = e.kind === 'brute' ? 2.2 : 1.5;
    } else if (currentAgg < 2 || d < 3.4) {
      e.aiState = 'approach';
      steerTowards(ctx, e, target.x, target.y, e.speed * moveMult, dt, true);
    } else {
      // Stalk/orbit at perimeter waiting for opening!
      e.aiState = 'stalk';
      const orbX = target.x + toTarget.y * e.flankSide * 3.6 - toTarget.x * 2.8;
      const orbY = target.y - toTarget.x * e.flankSide * 3.6 - toTarget.y * 2.8;
      steerTowards(ctx, e, orbX, orbY, e.speed * 0.72 * moveMult, dt, true);
    }
  }
}

function findBestTarget(ctx: CombatContext, e: EnemyEntity): PlayerEntity | null {
  let best: PlayerEntity | null = null;
  let bestDist = e.alertTimer > 0 ? e.aggroRange * 1.45 : e.aggroRange;
  if (e.isRaider || e.isPvpBot || e.isRift) bestDist = 45;

  for (const p of ctx.players) {
    if (p.state === 'downed' || p.team === e.team) continue;
    const d = dist(e.x, e.y, p.x, p.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

// Hazard-aware steering with separation so enemies NEVER stack into blobs or walk blindly into fire!
function steerTowards(
  ctx: CombatContext,
  e: EnemyEntity,
  tx: number,
  ty: number,
  speed: number,
  dt: number,
  avoidHazards: boolean
): void {
  let dir = normalize(tx - e.x, ty - e.y);

  // Soft separation from other enemies
  let sepX = 0;
  let sepY = 0;
  for (const o of ctx.enemies) {
    if (o.id === e.id || o.hp <= 0) continue;
    const d = dist(e.x, e.y, o.x, o.y);
    const minD = e.radius + o.radius + 0.35;
    if (d < minD && d > 0.01) {
      sepX += ((e.x - o.x) / d) * (minD - d) * 1.8;
      sepY += ((e.y - o.y) / d) * (minD - d) * 1.8;
    }
  }

  // Intelligent hazard avoidance (enemies step around fire & thorns!)
  if (avoidHazards) {
    for (const h of ctx.hazards) {
      if (h.kind !== 'fire' && h.kind !== 'thorns') continue;
      const d = dist(e.x, e.y, h.x, h.y);
      if (d < h.radius + 1.4 && d > 0.05) {
        sepX += ((e.x - h.x) / d) * 2.2;
        sepY += ((e.y - h.y) / d) * 2.2;
      }
    }
  }

  dir = normalize(dir.x + sepX, dir.y + sepY);
  moveWithCollisions(ctx.tiles, ctx.props, e, dir.x * speed * dt, dir.y * speed * dt);
}

function patrolHome(ctx: CombatContext, e: EnemyEntity, dt: number): void {
  e.stateTimer -= dt;
  if (e.stateTimer <= 0) {
    e.stateTimer = 2.2 + Math.random() * 2.5;
    e.telegraphX = e.homeX + (Math.random() - 0.5) * 5;
    e.telegraphY = e.homeY + (Math.random() - 0.5) * 5;
  }
  if (dist(e.x, e.y, e.telegraphX, e.telegraphY) > 0.6) {
    steerTowards(ctx, e, e.telegraphX, e.telegraphY, e.speed * 0.38, dt, true);
  }
}

function updateWildlife(ctx: CombatContext, e: EnemyEntity, threat: PlayerEntity | null, dt: number): void {
  // Check nearby hunting Ash-Hounds too!
  let fx = 0;
  let fy = 0;
  if (threat && dist(e.x, e.y, threat.x, threat.y) < 6.5) {
    fx += e.x - threat.x;
    fy += e.y - threat.y;
  }
  for (const o of ctx.enemies) {
    if (o.kind === 'hound' && o.hp > 0 && dist(e.x, e.y, o.x, o.y) < 6) {
      fx += e.x - o.x;
      fy += e.y - o.y;
    }
  }
  if (Math.hypot(fx, fy) > 0.1) {
    e.aiState = 'flee';
    steerTowards(ctx, e, e.x + fx * 3, e.y + fy * 3, e.speed, dt, true);
  } else {
    e.aiState = 'patrol';
    patrolHome(ctx, e, dt);
  }
}

function executeEnemyStrike(ctx: CombatContext, e: EnemyEntity, target: PlayerEntity): void {
  if (e.attackType === 'heal') {
    const ally = ctx.enemies.find(
      (m) => m.id !== e.id && m.hp > 0 && m.hp < m.maxHp && dist(e.x, e.y, m.x, m.y) < 9.5
    );
    if (ally) {
      const amt = Math.round(ally.maxHp * 0.25);
      ally.hp = Math.min(ally.maxHp, ally.hp + amt);
      spawnBurstParticles(ctx.particles, ally.x, ally.y, '#c45ef0', 10, 1.5, true);
      ctx.texts.push({ x: ally.x, y: ally.y - 0.6, text: `+${amt}`, color: '#e69cff', life: 0.8, maxLife: 0.8, scale: 0.95 });
    }
    return;
  }

  if (e.attackType === 'ranged') {
    const a = e.telegraphAngle;
    ctx.audio.playSwing(1.4);
    ctx.projectiles.push({
      id: `ep_${aiProjSeq++}`,
      x: e.x + Math.cos(a) * 0.5,
      y: e.y + Math.sin(a) * 0.5,
      vx: Math.cos(a) * 11.5,
      vy: Math.sin(a) * 11.5,
      radius: 0.28,
      damage: e.damage,
      poiseDamage: 15,
      element: e.kind === 'boss_vesper' ? 'fire' : e.kind === 'boss_revenant' ? 'frost' : 'none',
      team: e.team,
      ownerId: e.id,
      life: 1.1,
      maxLife: 1.1,
      color: e.kind === 'boss_revenant' ? '#b0dbf5' : '#ff9c2a',
      pierce: 0,
      reflectable: true,
      hitIds: new Set(),
    });
    return;
  }

  if (e.attackType === 'aoe') {
    const el: ElementType =
      e.kind === 'boss_vesper' ? 'fire' : e.kind === 'boss_revenant' ? 'frost' : e.kind === 'boss_matriarch' ? 'oil' : 'fire';
    ctx.audio.playElement(el === 'frost' ? 'frost' : 'fire');
    spawnHazard(
      ctx.chem,
      e.telegraphX,
      e.telegraphY,
      e.telegraphRadius,
      el === 'frost' ? 'frost' : el === 'oil' ? 'oil' : 'fire',
      3.8,
      e.team
    );
    for (const p of ctx.players) {
      if (p.team !== e.team && dist(p.x, p.y, e.telegraphX, e.telegraphY) <= e.telegraphRadius + 0.35) {
        damagePlayer(ctx, p, e.damage, el, e);
      }
    }
    return;
  }

  // Melee / Heavy cleave check
  ctx.audio.playSwing(e.attackType === 'heavy' ? 0.75 : 0.95);
  ctx.slashes.push({
    x: e.x,
    y: e.y,
    angle: e.telegraphAngle,
    arc: e.attackType === 'heavy' ? 2.4 : 1.7,
    radius: e.telegraphRadius,
    color: e.isBoss ? '#ff6b57' : '#eb6c75',
    life: 0.16,
    maxLife: 0.16,
  });

  for (const p of ctx.players) {
    if (p.team === e.team || p.state === 'downed') continue;
    const d = dist(e.x, e.y, p.x, p.y);
    if (d > e.telegraphRadius + 0.4) continue;
    const ang = Math.atan2(p.y - e.y, p.x - e.x);
    if (Math.abs(angleDiff(e.telegraphAngle, ang)) <= 1.25 || d < 1.1) {
      damagePlayer(ctx, p, e.attackType === 'heavy' ? Math.round(e.damage * 1.35) : e.damage, 'none', e);
    }
  }
}

function updateBossAI(
  ctx: CombatContext,
  e: EnemyEntity,
  target: PlayerEntity,
  d: number,
  dt: number
): void {
  // Phase 2 transition at 55% HP!
  if (e.phase === 1 && e.hp <= e.maxHp * 0.55) {
    e.phase = 2;
    ctx.audio.playElement('explosion');
    ctx.onCameraShake(9);
    ctx.onHitstop(0.08);
    spawnBurstParticles(ctx.particles, e.x, e.y, e.kind === 'boss_revenant' ? '#b0dbf5' : '#ff9c2a', 26, 4.5, true);
    ctx.texts.push({
      x: e.x,
      y: e.y - 1.1,
      text: `${e.name.toUpperCase()} — PHASE II!`,
      color: '#ffae3b',
      life: 1.6,
      maxLife: 1.6,
      scale: 1.35,
    });
  }

  if (e.aiState === 'windup') {
    e.stateTimer -= dt;
    if (e.stateTimer <= 0) {
      if (e.attackType === 'charge') {
        const a = e.telegraphAngle;
        e.vx = Math.cos(a) * 14;
        e.vy = Math.sin(a) * 14;
        executeEnemyStrike(ctx, e, target);
      } else if (e.attackType === 'summon') {
        // Radial signature volley!
        const bolts = e.phase === 2 ? 10 : 6;
        const base = Math.atan2(target.y - e.y, target.x - e.x);
        ctx.audio.playElement(e.kind === 'boss_revenant' ? 'frost' : 'fire');
        for (let b = 0; b < bolts; b++) {
          const a = base + (Math.PI * 2 * b) / bolts;
          ctx.projectiles.push({
            id: `bp_${aiProjSeq++}`,
            x: e.x + Math.cos(a) * 0.8,
            y: e.y + Math.sin(a) * 0.8,
            vx: Math.cos(a) * (e.phase === 2 ? 10.5 : 8.5),
            vy: Math.sin(a) * (e.phase === 2 ? 10.5 : 8.5),
            radius: 0.34,
            damage: Math.round(e.damage * 0.78),
            poiseDamage: 18,
            element: e.kind === 'boss_vesper' ? 'fire' : e.kind === 'boss_revenant' ? 'frost' : 'oil',
            team: e.team,
            ownerId: e.id,
            life: 1.35,
            maxLife: 1.35,
            color: e.kind === 'boss_revenant' ? '#b0dbf5' : e.kind === 'boss_matriarch' ? '#a7d962' : '#ff9c2a',
            pierce: 0,
            reflectable: true,
            hitIds: new Set(),
          });
        }
      } else {
        executeEnemyStrike(ctx, e, target);
      }
      e.aiState = 'recover';
      e.stateTimer = e.phase === 2 ? 0.55 : 0.78;
    }
    return;
  }

  if (e.aiState === 'recover') {
    e.stateTimer -= dt;
    if (e.stateTimer <= 0) e.aiState = 'idle';
    return;
  }

  // Choose varied, telegraphed boss pattern!
  if (e.attackCooldown <= 0) {
    const roll = Math.random();
    if (d <= e.attackRange + 0.5 && roll < 0.52) {
      e.attackType = 'heavy';
      e.telegraphAngle = Math.atan2(target.y - e.y, target.x - e.x);
      e.telegraphRadius = e.attackRange + 0.75;
      e.aiState = 'windup';
      e.stateTimer = e.phase === 2 ? 0.62 : 0.78;
      e.attackCooldown = e.phase === 2 ? 1.55 : 2.0;
    } else if (roll < 0.78) {
      e.attackType = 'aoe';
      e.telegraphX = target.x + target.vx * 0.25;
      e.telegraphY = target.y + target.vy * 0.25;
      e.telegraphRadius = e.phase === 2 ? 2.6 : 2.1;
      e.aiState = 'windup';
      e.stateTimer = e.phase === 2 ? 0.72 : 0.88;
      e.attackCooldown = e.phase === 2 ? 1.8 : 2.4;
    } else if (d > 3.8 && e.kind === 'boss_vaelen') {
      e.attackType = 'charge';
      e.telegraphAngle = Math.atan2(target.y - e.y, target.x - e.x);
      e.telegraphRadius = 2.6;
      e.aiState = 'windup';
      e.stateTimer = 0.6;
      e.attackCooldown = 2.2;
    } else {
      e.attackType = 'summon';
      e.telegraphRadius = 2.4;
      e.aiState = 'windup';
      e.stateTimer = 0.75;
      e.attackCooldown = e.phase === 2 ? 2.4 : 3.2;
    }
    return;
  }

  steerTowards(ctx, e, target.x, target.y, e.speed * (e.phase === 2 ? 1.16 : 1), dt, false);
}

// Smart Crucible PvP Champion AI Bot (spaces, dodges, flanks, shoots/combos!)
function updatePvpBotAI(
  ctx: CombatContext,
  e: EnemyEntity,
  target: PlayerEntity,
  d: number,
  dt: number
): void {
  if (e.aiState === 'windup') {
    e.stateTimer -= dt;
    if (e.stateTimer <= 0) {
      executeEnemyStrike(ctx, e, target);
      e.aiState = 'recover';
      e.stateTimer = 0.35;
    }
    return;
  }
  if (e.aiState === 'recover') {
    e.stateTimer -= dt;
    // Dash-strafe after swinging!
    const perp = normalize(-(target.y - e.y), target.x - e.x);
    moveWithCollisions(ctx.tiles, ctx.props, e, perp.x * e.flankSide * 3.8 * dt, perp.y * e.flankSide * 3.8 * dt);
    if (e.stateTimer <= 0) {
      e.aiState = 'idle';
      if (Math.random() < 0.5) e.flankSide = e.flankSide === 1 ? -1 : 1;
    }
    return;
  }

  // Reactive dash-evade if player swings nearby!
  if (target.state === 'attack' && d < 2.4 && e.attackCooldown < 0.6 && Math.random() < 0.08) {
    const away = normalize(e.x - target.x, e.y - target.y);
    e.vx = away.x * 9;
    e.vy = away.y * 9;
    spawnBurstParticles(ctx.particles, e.x, e.y, '#dfd9e2', 5, 1.5, false);
    return;
  }

  const isRanged = e.pvpWeapon === 'stormsling';
  if (isRanged) {
    if (d < 4.5) {
      steerTowards(ctx, e, e.x - (target.x - e.x), e.y - (target.y - e.y), e.speed, dt, true);
    } else if (e.attackCooldown <= 0) {
      e.attackType = 'ranged';
      e.telegraphAngle = Math.atan2(target.y - e.y, target.x - e.x);
      e.aiState = 'windup';
      e.stateTimer = 0.38;
      e.attackCooldown = 1.1;
    } else {
      const perp = normalize(-(target.y - e.y), target.x - e.x);
      steerTowards(ctx, e, e.x + perp.x * e.flankSide * 3, e.y + perp.y * e.flankSide * 3, e.speed * 0.9, dt, true);
    }
  } else {
    if (d <= e.attackRange + 0.25 && e.attackCooldown <= 0) {
      e.attackType = Math.random() < 0.3 ? 'heavy' : 'melee';
      e.telegraphAngle = Math.atan2(target.y - e.y, target.x - e.x);
      e.telegraphRadius = e.attackRange + 0.3;
      e.aiState = 'windup';
      e.stateTimer = 0.36;
      e.attackCooldown = 0.95;
    } else {
      const perp = normalize(-(target.y - e.y), target.x - e.x);
      steerTowards(ctx, e, target.x + perp.x * e.flankSide * 1.4, target.y + perp.y * e.flankSide * 1.4, e.speed, dt, true);
    }
  }
}
