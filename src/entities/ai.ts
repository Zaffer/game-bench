import { WORLD_SIZE, type ElementType } from '../config';
import { angleDiff, clamp, dist, normalize } from '../core/math';
import type { DefenseNode, EnemyEntity, PlayerEntity } from '../entities/types';
import {
  damageEnemy,
  damagePlayer,
  hasMeleeLineOfSight,
  moveWithCollisions,
  spawnBurstParticles,
  stereoPan,
  type CombatContext,
} from '../systems/combat';
import { applyElementToEntity, isTileWet, spawnHazard, tickStatuses, triggerBlazeExplosion } from '../world/elements';
import { findGridPath } from '../world/pathfinding';
import { createEnemy, isTileWalkable } from '../world/worldGen';

let aiProjSeq = 1;
const bossIntroSpoken = new Set<string>();

export function resetBossIntroState(): void {
  bossIntroSpoken.clear();
}

export function updateEnemiesAI(ctx: CombatContext, dt: number): void {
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

    const hasteRate = e.isRift && ctx.riftMutators?.includes('mut_ash_haste') ? 1.18 : 1;
    e.animTime += dt;
    e.hurtFlash = Math.max(0, e.hurtFlash - dt);
    e.poiseImmuneTimer = Math.max(0, (e.poiseImmuneTimer ?? 0) - dt);
    e.attackCooldown = Math.max(0, e.attackCooldown - dt * hasteRate);
    if (hasteRate > 1 && (e.aiState === 'windup' || e.aiState === 'recover')) {
      e.stateTimer = Math.max(0, e.stateTimer - dt * (hasteRate - 1));
    }
    e.alertTimer = Math.max(0, e.alertTimer - dt);
    if (e.evadeCooldown && e.evadeCooldown > 0) e.evadeCooldown = Math.max(0, e.evadeCooldown - dt);
    if (e.pathTimer && e.pathTimer > 0) e.pathTimer = Math.max(0, e.pathTimer - dt);
    if (e.retreatCooldown && e.retreatCooldown > 0) e.retreatCooldown = Math.max(0, e.retreatCooldown - dt);

    // Active Sweeping Molten Furnace Beam (deterministic 0.08s tick + solid wall/pillar raycast clipping!)
    if (e.aiState === 'attack' && e.attackType === 'beam' && (e.beamSweepTimer ?? 0) > 0) {
      e.beamSweepTimer = Math.max(0, (e.beamSweepTimer ?? 0) - dt);
      e.telegraphAngle += (e.beamSweepDir ?? 1) * 1.55 * dt;
      const a = e.telegraphAngle;
      // Raycast-clip the beam against solid walls & pillars so cover genuinely blocks Vesper's laser!
      let clipLen = 8.4;
      for (let r = 0.9; r <= 8.4; r += 0.45) {
        const rx = e.x + Math.cos(a) * r;
        const ry = e.y + Math.sin(a) * r;
        const tx = clamp(Math.floor(rx), 0, WORLD_SIZE - 1);
        const ty = clamp(Math.floor(ry), 0, WORLD_SIZE - 1);
        const tile = ctx.tiles[ty * WORLD_SIZE + tx];
        if (!isTileWalkable(tile)) {
          clipLen = r;
          break;
        }
        const hitProp = ctx.props.some((pr) => pr.solid && dist(rx, ry, pr.x, pr.y) < pr.radius + 0.15);
        if (hitProp) {
          clipLen = r;
          break;
        }
      }
      e.beamLength = clipLen;
      e.beamTickTimer = (e.beamTickTimer ?? 0) - dt;
      if (e.beamTickTimer <= 0) {
        e.beamTickTimer = 0.08;
        if (Math.floor((e.beamSweepTimer ?? 0) * 12) % 2 === 0) {
          ctx.audio.playBeamSizzle(stereoPan(ctx, e.x, e.y));
        }
        for (let r = 1.0; r <= clipLen; r += 1.15) {
          const bx = e.x + Math.cos(a) * r;
          const by = e.y + Math.sin(a) * r;
          spawnBurstParticles(ctx.particles, bx, by, '#ff9c2a', 1, 1.3, true);
          for (const p of ctx.players) {
            if (p.team !== e.team && p.state !== 'downed' && dist(bx, by, p.x, p.y) <= 1.15) {
              damagePlayer(ctx, p, Math.round(e.damage * 0.48), 'fire', e);
            }
          }
        }
        if (clipLen >= 3.2) {
          const hx = e.x + Math.cos(a) * Math.min(clipLen - 0.5, 4.5);
          const hy = e.y + Math.sin(a) * Math.min(clipLen - 0.5, 4.5);
          spawnHazard(ctx.chem, hx, hy, 1.15, 'fire', 3.4, e.team);
        }
      }
      if (e.beamSweepTimer <= 0) {
        e.aiState = 'recover';
        e.stateTimer = e.phase === 2 ? 0.55 : 0.78;
      }
      continue;
    }

    // Simulationist Terrain Chemistry: standing in water/mire/cisterns genuinely wets enemies (& quenches burning into Steam!)
    if ((e.synergyCooldown ?? 0) > 0) e.synergyCooldown = Math.max(0, (e.synergyCooldown ?? 0) - dt);
    if ((e.magmaTickTimer ?? 0) > 0) e.magmaTickTimer = Math.max(0, (e.magmaTickTimer ?? 0) - dt);
    if (!e.submerged && isTileWet(ctx.tiles, e.x, e.y)) {
      if (e.status.burning > 0) applyElementToEntity(ctx.chem, e, 'water', -1);
      else e.status.wet = Math.max(e.status.wet, 1.5);
    }
    // Simulationist Reciprocity: enemies knocked into Sunken Kiln magma trenches burn & stagger just like players!
    const standTile = ctx.tiles[Math.floor(e.y) * WORLD_SIZE + Math.floor(e.x)];
    if (
      !e.submerged &&
      standTile === 'magma' &&
      e.kind !== 'boss_vesper' &&
      e.kind !== 'cinder_golem' &&
      e.kind !== 'ash_slinger' &&
      e.kind !== 'slag_hound' &&
      (e.magmaTickTimer ?? 0) <= 0
    ) {
      e.magmaTickTimer = 0.75;
      damageEnemy(ctx, e, 14, 26, 'fire', 0, 0, null);
      spawnBurstParticles(ctx.particles, e.x, e.y, '#ff9c2a', 7, 2.2, true);
      ctx.texts.push({ x: e.x, y: e.y - 0.9, text: 'LAVA BURN!', color: '#ff9c2a', life: 0.75, maxLife: 0.75, scale: 0.92 });
      if (e.hp <= 0) continue;
    }

    // Simulationist Vesper Phase II Overheated Shield: cooling him with Water/Frost OR luring him into the Kiln Quench Cisterns shatters his shield!
    if (e.kind === 'boss_vesper' && e.kilnShieldActive && (e.status.frosted > 0 || e.status.wet > 0)) {
      e.kilnShieldActive = false;
      e.aiState = 'staggered';
      e.stateTimer = 2.4;
      e.poise = 0;
      ctx.audio.playElement('frost', stereoPan(ctx, e.x, e.y));
      ctx.onCameraShake(9);
      ctx.onHitstop(0.08);
      spawnBurstParticles(ctx.particles, e.x, e.y, '#dce6ee', 26, 3.8, true);
      ctx.texts.push({ x: e.x, y: e.y - 1.0, text: 'QUENCHED! SHIELD SHATTERED!', color: '#96e8ff', life: 1.5, maxLife: 1.5, scale: 1.3 });
      continue;
    }

    const { burnTick, bleedTick } = tickStatuses(e.status, dt);
    if (burnTick) damageEnemy(ctx, e, 6, 0, 'none', 0, 0, null);
    if (bleedTick) damageEnemy(ctx, e, 5, 0, 'none', 0, 0, null);
    if (e.hp <= 0) continue;

    // Active Rift Elite Affix periodic arena pressure (Molten ember trail & Frost-Warded chill pulse!)
    if (e.eliteAffix && e.aiState !== 'staggered') {
      const prevT = Math.floor((e.animTime - dt) * 10);
      const curT = Math.floor(e.animTime * 10);
      if (e.eliteAffix === 'molten' && curT !== prevT && curT % 16 === 0 && (e.aiState === 'approach' || e.aiState === 'flank')) {
        spawnHazard(ctx.chem, e.x, e.y, 1.1, 'fire', 2.8, e.team);
      } else if (e.eliteAffix === 'frost_warded' && curT !== prevT && curT % 44 === 0) {
        const nearP = ctx.players.some((pl) => pl.team !== e.team && pl.state !== 'downed' && dist(e.x, e.y, pl.x, pl.y) < 4.5);
        if (nearP) {
          spawnHazard(ctx.chem, e.x, e.y, 2.2, 'frost', 3.0, e.team);
          spawnBurstParticles(ctx.particles, e.x, e.y, '#8ad8ff', 10, 2.5, true);
          ctx.audio.playElement('frost', stereoPan(ctx, e.x, e.y));
        }
      }
    }

    // Active Dash/Charge sweeping hit detection (noSlide=true for bosses so diagonal Wall-Crash into walls & pillars ALWAYS staggers Vaelen!)
    if (e.aiState === 'attack' && e.attackType === 'charge') {
      e.stateTimer -= dt;
      const moved = moveWithCollisions(ctx.tiles, ctx.props, e, e.vx * dt, e.vy * dt, undefined, e.isBoss);
      if (!moved && e.isBoss) {
        // Baited Vaelen into crashing into a solid wall/pillar -> Staggers himself for a Riposte!
        e.vx = 0;
        e.vy = 0;
        e.aiState = 'staggered';
        e.stateTimer = 2.0;
        ctx.audio.playParry(stereoPan(ctx, e.x, e.y));
        ctx.onCameraShake(8);
        ctx.texts.push({ x: e.x, y: e.y - 0.9, text: 'WALL CRASH! STAGGERED!', color: '#ffe27a', life: 1.3, maxLife: 1.3, scale: 1.25 });
        continue;
      }
      for (const p of ctx.players) {
        if (p.team !== e.team && p.state !== 'downed' && dist(e.x, e.y, p.x, p.y) < e.radius + 0.72) {
          damagePlayer(ctx, p, Math.round(e.damage * 1.25), 'fire', e);
          if ((e.aiState as string) === 'staggered') break; // Player parried the charge!
        }
      }
      if ((e.aiState as string) === 'staggered') continue;
      if (Math.random() < 0.5) spawnBurstParticles(ctx.particles, e.x, e.y, '#ff9c2a', 1, 1.2, true);
      if (e.stateTimer <= 0) {
        e.vx = 0;
        e.vy = 0;
        // Captain Vaelen Phase II 2-Move Combo: Charge chains into a fast telegraphed Heavy Cleave!
        if (e.kind === 'boss_vaelen' && e.phase === 2 && !e.comboFollowup) {
          const t = findBestTarget(ctx, e);
          if (t && dist(e.x, e.y, t.x, t.y) <= e.attackRange + 2.2) {
            e.comboFollowup = true;
            e.attackType = 'heavy';
            e.telegraphAngle = Math.atan2(t.y - e.y, t.x - e.x);
            e.telegraphRadius = e.attackRange + 0.85;
            e.aiState = 'windup';
            e.stateTimer = 0.45;
            ctx.audio.playEnemyWindup('heavy', stereoPan(ctx, e.x, e.y));
            continue;
          }
        }
        e.comboFollowup = false;
        e.aiState = 'recover';
        e.stateTimer = 0.65;
      }
      continue;
    }

    if (Math.hypot(e.vx, e.vy) > 0.15) {
      moveWithCollisions(ctx.tiles, ctx.props, e, e.vx * dt, e.vy * dt);
      e.vx *= 0.82;
      e.vy *= 0.82;
    }

    if (e.aiState === 'staggered') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) e.aiState = 'recover';
      continue;
    }

    // ---- REAL TOWER DEFENSE SIEGE RAIDER LOGIC ----
    if (e.isRaider) {
      const defTarget = findBlockingDefense(ctx.defenseNodes, e);
      const playerTarget = findBestTarget(ctx, e);
      const nearPlayer = playerTarget && dist(e.x, e.y, playerTarget.x, playerTarget.y) < 4.5 ? playerTarget : null;

      if (!nearPlayer && defTarget) {
        const dd = dist(e.x, e.y, defTarget.x, defTarget.y);
        if (dd <= e.attackRange + 0.95) {
          // Real Powder-Keg Siege Sapper: detonates on fortifications unless intercepted!
          if (e.isSapper) {
            defTarget.hp = Math.max(0, defTarget.hp - 125);
            triggerBlazeExplosion(ctx.chem, defTarget.x, defTarget.y, 2.8, e.team);
            ctx.texts.push({ x: defTarget.x, y: defTarget.y - 0.9, text: 'SAPPER BREACH! -125', color: '#ff6b57', life: 1.2, maxLife: 1.2, scale: 1.15 });
            if (defTarget.hp <= 0) {
              ctx.texts.push({ x: defTarget.x, y: defTarget.y - 0.6, text: 'DEFENSE DESTROYED!', color: '#ff6b78', life: 1.2, maxLife: 1.2, scale: 1.05 });
              defTarget.kind = null;
              ctx.onDefenseDestroyed?.();
            }
            e.hp = 0;
            ctx.onEnemyKilled(e, null);
            continue;
          }
          if (e.attackCooldown <= 0) {
            e.attackCooldown = 1.35;
            const ang = Math.atan2(defTarget.y - e.y, defTarget.x - e.x);
            ctx.slashes.push({ x: e.x, y: e.y, angle: ang, arc: 1.6, radius: e.attackRange + 0.4, color: '#ff6b57', life: 0.16, maxLife: 0.16 });
            defTarget.hp = Math.max(0, defTarget.hp - e.damage);
            spawnBurstParticles(ctx.particles, defTarget.x, defTarget.y, '#ff9c2a', 7, 2.0, false);
            if (defTarget.hp <= 0) {
              ctx.texts.push({ x: defTarget.x, y: defTarget.y - 0.6, text: 'DEFENSE DESTROYED!', color: '#ff6b78', life: 1.2, maxLife: 1.2, scale: 1.05 });
              defTarget.kind = null;
              ctx.onDefenseDestroyed?.();
            }
          }
        } else {
          steerWithWallAvoidance(ctx, e, defTarget.x, defTarget.y, e.speed * 0.9, dt, false);
        }
        continue;
      }

      if (!nearPlayer && dist(e.x, e.y, 64, 64) < 3.0) {
        if (e.attackCooldown <= 0) {
          e.attackCooldown = 1.5;
          ctx.onHearthDamaged(e.damage);
          spawnBurstParticles(ctx.particles, 64, 64, '#ff6b57', 8, 2.2, true);
        }
        continue;
      }
      if (!nearPlayer) {
        steerWithWallAvoidance(ctx, e, 64, 64, e.speed * 0.9, dt, true);
        continue;
      }
    }

    const target = findBestTarget(ctx, e);

    if (e.isWildlife) {
      updateWildlife(ctx, e, target, dt);
      continue;
    }

    if (!target) {
      // Never allow Mire-Matriarch to stay permanently submerged/invincible if targets leave aggro mid-dive!
      if (e.submerged) {
        e.submerged = false;
        e.aiState = 'idle';
        e.stateTimer = 0;
      }
      if (e.kind === 'hound') {
        const stag = ctx.enemies.find((o) => o.isWildlife && o.hp > 0 && dist(e.x, e.y, o.x, o.y) < 10);
        if (stag) steerWithWallAvoidance(ctx, e, stag.x, stag.y, e.speed * 0.65, dt, true);
        else patrolHome(ctx, e, dt);
      } else {
        patrolHome(ctx, e, dt);
      }
      continue;
    }

    const d = dist(e.x, e.y, target.x, target.y);
    const toTarget = normalize(target.x - e.x, target.y - e.y);
    // Smooth angular turn-rate & locked facing during windup/recover so solo players can legitimately dash behind shields/parries!
    const facingLocked =
      e.aiState === 'windup' ||
      e.aiState === 'recover' ||
      (e.aiState === 'attack' && e.attackType === 'charge');
    if (!facingLocked) {
      const curAng = Math.atan2(e.facingY, e.facingX);
      const wantAng = Math.atan2(toTarget.y, toTarget.x);
      const diff = angleDiff(curAng, wantAng);
      const turnRate =
        e.kind === 'vanguard' || e.kind === 'brute' || e.kind === 'cinder_golem'
          ? 3.1
          : e.isBoss
            ? 4.4
            : 6.2;
      const maxStep = turnRate * dt;
      const nextAng = curAng + Math.max(-maxStep, Math.min(maxStep, diff));
      e.facingX = Math.cos(nextAng);
      e.facingY = Math.sin(nextAng);
    }

    if (e.alertTimer <= 0) {
      e.alertTimer = 5;
      for (const mate of ctx.enemies) {
        if (mate.squadId === e.squadId && mate.hp > 0) mate.alertTimer = 6;
      }
    }

    if (e.isBoss) {
      updateBespokeBossAI(ctx, e, target, d, dt);
      continue;
    }

    if (e.isPvpBot && e.pvpWeapon) {
      updatePvpBotAI(ctx, e, target, d, dt);
      continue;
    }

    // Wandering Covenant Ember-Runner (Diablo-style frontier treasure runner — sprints away dropping golden sparks!)
    if (e.isEmberRunner) {
      if (Math.random() < 0.25) {
        spawnBurstParticles(ctx.particles, e.x, e.y, '#ffe27a', 1, 1.0, true);
      }
      if (d < 10.5) {
        e.aiState = 'flee';
        const away = normalize(e.x - target.x, e.y - target.y);
        const jitter = Math.sin(e.animTime * 2.2) * 0.45;
        const fx = away.x - away.y * jitter;
        const fy = away.y + away.x * jitter;
        steerWithWallAvoidance(ctx, e, e.x + fx * 4.5, e.y + fy * 4.5, e.speed * (e.status.frosted > 0 ? 0.55 : 1.08), dt, true);
      } else {
        e.aiState = 'patrol';
        patrolHome(ctx, e, dt);
      }
      continue;
    }

    const moveMult =
      (e.status.frosted > 0 ? 0.55 : 1) *
      (e.status.shocked > 0 ? 0.65 : 1) *
      (e.status.rooted > 0 ? 0.08 : 1);

    if (e.aiState === 'windup') {
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        executeEnemyStrike(ctx, e);
        // CRITICAL FIX: Never overwrite 'staggered' set by Perfect Parry!
        if ((e.aiState as string) !== 'staggered') {
          e.aiState = 'recover';
          e.stateTimer = 0.52;
        }
      }
      continue;
    }

    if (e.aiState === 'recover') {
      e.stateTimer -= dt;
      steerWithWallAvoidance(
        ctx,
        e,
        e.x - toTarget.y * e.flankSide * 2,
        e.y + toTarget.x * e.flankSide * 2,
        e.speed * 0.35 * moveMult,
        dt,
        true
      );
      if (e.stateTimer <= 0) e.aiState = 'idle';
      continue;
    }

    // Wounded intelligent foes execute a TIMED 1.9s tactical retreat (with 9s cooldown — NEVER permanently wall-locked!)
    const isIntelligent = e.role !== 'wildlife' && e.kind !== 'mire';
    if (isIntelligent && e.hp < e.maxHp * 0.28 && d < 6.5 && !e.isRaider && (e.retreatCooldown ?? 0) <= 0) {
      if ((e.retreatTimer ?? 0) <= 0) e.retreatTimer = 1.9;
      e.retreatTimer = Math.max(0, (e.retreatTimer ?? 0) - dt);
      e.aiState = 'retreat';
      // Smart Tactical Retreat: steer toward an allied Acolyte healer if nearby, else kite away from player!
      const alliedHealer = ctx.enemies.find(
        (m) => m.id !== e.id && m.hp > 0 && m.team === e.team && m.role === 'caller' && dist(e.x, e.y, m.x, m.y) < 10
      );
      const retX = alliedHealer ? alliedHealer.x : e.x - toTarget.x * 4;
      const retY = alliedHealer ? alliedHealer.y : e.y - toTarget.y * 4;
      steerWithWallAvoidance(ctx, e, retX, retY, e.speed * 0.92 * moveMult, dt, true);
      if (e.retreatTimer <= 0) {
        e.retreatCooldown = 9.0;
        e.aiState = 'idle';
      }
      continue;
    }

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
      // Real Squad Combo: Cinder-Acolytes prioritize igniting oil puddles under players for enemy Blaze Detonations!
      const oiledTarget = ctx.players.find(
        (pl) =>
          pl.state !== 'downed' &&
          pl.team !== e.team &&
          dist(e.x, e.y, pl.x, pl.y) <= e.attackRange + 1.5 &&
          ctx.hazards.some((h) => h.kind === 'oil' && dist(h.x, h.y, pl.x, pl.y) <= h.radius + 1.0)
      );
      const aimTarget = oiledTarget ?? target;
      const callerObscured = isLineObscuredBySteam(ctx, e.x, e.y, aimTarget.x, aimTarget.y);
      if (d < 4.5 && !oiledTarget) {
        e.aiState = 'kite';
        steerWithWallAvoidance(ctx, e, e.x - toTarget.x * 3, e.y - toTarget.y * 3, e.speed * 0.85 * moveMult, dt, true);
      } else if (!callerObscured && dist(e.x, e.y, aimTarget.x, aimTarget.y) <= e.attackRange + 1.2 && e.attackCooldown <= 0) {
        e.attackType = 'aoe';
        e.telegraphX = aimTarget.x + aimTarget.vx * 0.3;
        e.telegraphY = aimTarget.y + aimTarget.vy * 0.3;
        e.telegraphRadius = 1.65;
        e.aiState = 'windup';
        e.stateTimer = 0.75;
        e.attackCooldown = 2.8;
        ctx.audio.playEnemyWindup('aoe', stereoPan(ctx, e.x, e.y));
      } else {
        steerWithWallAvoidance(ctx, e, target.x, target.y, e.speed * 0.7 * moveMult, dt, true);
      }
      continue;
    }

    if (e.role === 'marksman') {
      // Steam cloud AND solid stone pillars/palisades genuinely block sniper line-of-sight!
      const obscured = isLineObscuredBySteam(ctx, e.x, e.y, target.x, target.y);
      const clearShot = !obscured && hasMeleeLineOfSight(ctx.tiles, e.x, e.y, target.x, target.y, ctx.props);
      if (d < 4.2) {
        e.aiState = 'kite';
        steerWithWallAvoidance(
          ctx,
          e,
          e.x - toTarget.x * 3 + toTarget.y * e.flankSide * 1.5,
          e.y - toTarget.y * 3 - toTarget.x * e.flankSide * 1.5,
          e.speed * 0.92 * moveMult,
          dt,
          true
        );
      } else if (clearShot && d <= e.attackRange && e.attackCooldown <= 0) {
        e.attackType = 'ranged';
        e.telegraphAngle = Math.atan2(target.y - e.y, target.x - e.x);
        e.telegraphX = target.x;
        e.telegraphY = target.y;
        e.aiState = 'windup';
        e.stateTimer = 0.62;
        e.attackCooldown = 2.1;
        ctx.audio.playEnemyWindup('sniper', stereoPan(ctx, e.x, e.y));
      } else {
        steerWithWallAvoidance(
          ctx,
          e,
          target.x + toTarget.y * e.flankSide * 3.4,
          target.y - toTarget.x * e.flankSide * 3.4,
          e.speed * 0.85 * moveMult,
          dt,
          true
        );
      }
      continue;
    }

    if (e.role === 'flanker') {
      const targetAngle = Math.atan2(target.facingY, target.facingX);
      const behindAngle = targetAngle + Math.PI + e.flankSide * 0.55;
      const flankSpotX = target.x + Math.cos(behindAngle) * 1.75;
      const flankSpotY = target.y + Math.sin(behindAngle) * 1.75;
      const distToFlank = dist(e.x, e.y, flankSpotX, flankSpotY);

      if (d <= e.attackRange + 0.25 && e.attackCooldown <= 0) {
        e.attackType = 'melee';
        e.telegraphAngle = Math.atan2(target.y - e.y, target.x - e.x);
        e.telegraphRadius = e.attackRange + 0.25;
        e.aiState = 'windup';
        e.stateTimer = 0.42;
        e.attackCooldown = 1.35;
      } else if (distToFlank > 1.2 && d < 7.5) {
        e.aiState = 'flank';
        steerWithWallAvoidance(ctx, e, flankSpotX, flankSpotY, e.speed * 1.05 * moveMult, dt, true);
      } else {
        e.aiState = 'approach';
        steerWithWallAvoidance(ctx, e, target.x, target.y, e.speed * moveMult, dt, true);
      }
      continue;
    }

    const currentAgg = squadAggressors.get(e.squadId) ?? 0;
    // Vanguard Screening: if a backline caller/marksman squadmate is hurt, shield vanguard steps between them and the player!
    const vulnerableMate =
      e.role === 'vanguard' && d > 2.4
        ? ctx.enemies.find(
            (m) =>
              m.id !== e.id &&
              m.squadId === e.squadId &&
              m.hp > 0 &&
              m.hp < m.maxHp * 0.6 &&
              (m.role === 'caller' || m.role === 'marksman') &&
              dist(e.x, e.y, m.x, m.y) < 7
          )
        : null;

    if (d <= e.attackRange + 0.15 && e.attackCooldown <= 0) {
      e.attackType = e.kind === 'brute' || e.kind === 'cinder_golem' ? 'heavy' : 'melee';
      e.telegraphAngle = Math.atan2(target.y - e.y, target.x - e.x);
      e.telegraphRadius = e.attackRange + 0.35;
      e.aiState = 'windup';
      e.stateTimer = e.kind === 'brute' || e.kind === 'cinder_golem' ? 0.78 : 0.52;
      e.attackCooldown = e.kind === 'brute' || e.kind === 'cinder_golem' ? 2.2 : 1.5;
      squadAggressors.set(e.squadId, currentAgg + 1);
      if (e.attackType === 'heavy') ctx.audio.playEnemyWindup('heavy', stereoPan(ctx, e.x, e.y));
    } else if (vulnerableMate) {
      const screenX = (vulnerableMate.x + target.x) * 0.5;
      const screenY = (vulnerableMate.y + target.y) * 0.5;
      e.aiState = 'approach';
      steerWithWallAvoidance(ctx, e, screenX, screenY, e.speed * 1.05 * moveMult, dt, true);
    } else if (currentAgg < 2 || d < 3.4) {
      e.aiState = 'approach';
      squadAggressors.set(e.squadId, currentAgg + 1);
      steerWithWallAvoidance(ctx, e, target.x, target.y, e.speed * moveMult, dt, true);
    } else {
      e.aiState = 'stalk';
      const orbX = target.x + toTarget.y * e.flankSide * 3.6 - toTarget.x * 2.8;
      const orbY = target.y - toTarget.x * e.flankSide * 3.6 - toTarget.y * 2.8;
      steerWithWallAvoidance(ctx, e, orbX, orbY, e.speed * 0.72 * moveMult, dt, true);
    }
  }
}

function findBlockingDefense(nodes: DefenseNode[], e: EnemyEntity): DefenseNode | null {
  let best: DefenseNode | null = null;
  let bestD = 7.5;
  for (const n of nodes) {
    if (!n.kind || n.hp <= 0) continue;
    const d = dist(e.x, e.y, n.x, n.y);
    // Prioritize barricades & turrets between raider and Oakhaven Hearth!
    const score = n.kind === 'barricade' ? d * 0.72 : d;
    if (score < bestD) {
      bestD = score;
      best = n;
    }
  }
  return best;
}

function isLineObscuredBySteam(ctx: CombatContext, ax: number, ay: number, bx: number, by: number): boolean {
  const mx = (ax + bx) * 0.5;
  const my = (ay + by) * 0.5;
  for (const h of ctx.hazards) {
    if (h.kind === 'steam' && (dist(mx, my, h.x, h.y) < h.radius + 0.6 || dist(bx, by, h.x, h.y) < h.radius)) {
      return true;
    }
  }
  return false;
}

function findBestTarget(ctx: CombatContext, e: EnemyEntity): PlayerEntity | null {
  let best: PlayerEntity | null = null;
  let bestDist = e.alertTimer > 0 ? e.aggroRange * 1.45 : e.aggroRange;
  if (e.isPvpBot || e.isRift) bestDist = 40;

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

// Multi-angle wall-feeler + hazard-aware steering (navigates palisade gates & ruins smoothly!)
function steerWithWallAvoidance(
  ctx: CombatContext,
  e: EnemyEntity,
  tx: number,
  ty: number,
  speed: number,
  dt: number,
  avoidHazards: boolean
): void {
  let dir = normalize(tx - e.x, ty - e.y);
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
  if (avoidHazards) {
    for (const h of ctx.hazards) {
      if (h.kind !== 'fire' && h.kind !== 'thorns') continue;
      const d = dist(e.x, e.y, h.x, h.y);
      if (d < h.radius + 1.4 && d > 0.05) {
        sepX += ((e.x - h.x) / d) * 2.2;
        sepY += ((e.y - h.y) / d) * 2.2;
      }
    }
    // Non-fire-immune enemies softly steer around molten magma tiles instead of wading straight through lava!
    const fireImmune =
      e.kind === 'boss_vesper' ||
      e.kind === 'cinder_golem' ||
      e.kind === 'acolyte' ||
      e.kind === 'slag_hound' ||
      e.kind === 'ash_slinger';
    if (!fireImmune) {
      const probeX = Math.floor(e.x + dir.x * 0.9);
      const probeY = Math.floor(e.y + dir.y * 0.9);
      if (probeX >= 0 && probeY >= 0 && probeX < WORLD_SIZE && probeY < WORLD_SIZE && ctx.tiles[probeY * WORLD_SIZE + probeX] === 'magma') {
        sepX += -dir.y * e.flankSide * 2.4 - dir.x * 1.4;
        sepY += dir.x * e.flankSide * 2.4 - dir.y * 1.4;
      }
    }
  }

  dir = normalize(dir.x + sepX, dir.y + sepY);
  const blockDefs = e.isRaider ? ctx.defenseNodes : undefined;

  // Invalidate stale A* path cache whenever the moving target shifts > 2.2 tiles from cached goal!
  if (
    e.pathCache &&
    e.pathCache.length > 0 &&
    e.pathGoalX !== undefined &&
    e.pathGoalY !== undefined &&
    dist(tx, ty, e.pathGoalX, e.pathGoalY) > 2.2
  ) {
    e.pathCache = [];
  }

  // Use cached A* waypoints when navigating around fortress walls, cottages, or Crucible pillars!
  if (e.pathCache && e.pathCache.length > 0) {
    const wp = e.pathCache[0];
    if (dist(e.x, e.y, wp.x, wp.y) < 0.7) {
      e.pathCache.shift();
    } else {
      const pDir = normalize(wp.x - e.x + sepX * 0.4, wp.y - e.y + sepY * 0.4);
      if (moveWithCollisions(ctx.tiles, ctx.props, e, pDir.x * speed * dt, pDir.y * speed * dt, blockDefs)) return;
    }
  }

  // Only take direct step when line-of-sight is clear and unblocked (no wall-slide bypass of A* around Thornwatch palisades!)
  if (
    hasMeleeLineOfSight(ctx.tiles, e.x, e.y, tx, ty) &&
    moveWithCollisions(ctx.tiles, ctx.props, e, dir.x * speed * dt, dir.y * speed * dt, blockDefs, true)
  ) {
    return;
  }

  // Direct line blocked -> compute fast bounded A* detour around obstacle!
  if (!e.pathTimer || e.pathTimer <= 0) {
    e.pathTimer = 0.55;
    const path = findGridPath(ctx.navGrid, e.x, e.y, tx, ty, { ignoreBarricades: !e.isRaider, maxNodes: 380 });
    if (path.length > 0) {
      e.pathCache = path;
      e.pathGoalX = tx;
      e.pathGoalY = ty;
      const wp = path[0];
      const pDir = normalize(wp.x - e.x, wp.y - e.y);
      if (moveWithCollisions(ctx.tiles, ctx.props, e, pDir.x * speed * dt, pDir.y * speed * dt, blockDefs)) return;
    }
  }

  // Fallback smooth wall-slide if A* had no alternate route
  if (moveWithCollisions(ctx.tiles, ctx.props, e, dir.x * speed * dt, dir.y * speed * dt, blockDefs)) return;

  // Fallback angled feeler rays (±45°, ±80°) for micro-sliding
  const baseAng = Math.atan2(dir.y, dir.x);
  for (const off of [0.75 * e.flankSide, -0.75 * e.flankSide, 1.35 * e.flankSide, -1.35 * e.flankSide]) {
    const nx = Math.cos(baseAng + off);
    const ny = Math.sin(baseAng + off);
    if (moveWithCollisions(ctx.tiles, ctx.props, e, nx * speed * dt, ny * speed * dt, blockDefs)) return;
  }
}

function patrolHome(ctx: CombatContext, e: EnemyEntity, dt: number): void {
  e.stateTimer -= dt;
  if (e.stateTimer <= 0) {
    e.stateTimer = 2.2 + Math.random() * 2.5;
    e.telegraphX = e.homeX + (Math.random() - 0.5) * 5;
    e.telegraphY = e.homeY + (Math.random() - 0.5) * 5;
  }
  if (dist(e.x, e.y, e.telegraphX, e.telegraphY) > 0.6) {
    steerWithWallAvoidance(ctx, e, e.telegraphX, e.telegraphY, e.speed * 0.38, dt, true);
  }
}

function updateWildlife(ctx: CombatContext, e: EnemyEntity, threat: PlayerEntity | null, dt: number): void {
  let fx = 0;
  let fy = 0;
  if (threat && dist(e.x, e.y, threat.x, threat.y) < 9.5) {
    fx += e.x - threat.x;
    fy += e.y - threat.y;
  }
  for (const o of ctx.enemies) {
    if (o.hp <= 0 || o.isWildlife) continue;
    const spookD = o.kind === 'hound' || o.aiState === 'windup' || o.aiState === 'attack' ? 9.5 : 5.5;
    if (dist(e.x, e.y, o.x, o.y) < spookD) {
      fx += e.x - o.x;
      fy += e.y - o.y;
    }
  }
  for (const h of ctx.hazards) {
    if (h.kind === 'fire' && h.life > 0 && dist(e.x, e.y, h.x, h.y) < 8.5) {
      fx += e.x - h.x;
      fy += e.y - h.y;
    }
  }
  if (Math.hypot(fx, fy) > 0.1) {
    e.aiState = 'flee';
    steerWithWallAvoidance(ctx, e, e.x + fx * 3, e.y + fy * 3, e.speed, dt, true);
  } else {
    e.aiState = 'patrol';
    patrolHome(ctx, e, dt);
  }
}

function executeEnemyStrike(ctx: CombatContext, e: EnemyEntity): void {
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
    const isOilLob = e.kind === 'ash_slinger';
    const isWaterLob = e.kind === 'silt_spitter';
    // Oil Jar & Silt Glob spill physically on impact/landing (inside updateProjectiles) so dodging or parrying prevents instant status!
    ctx.audio.playSwing(isOilLob || isWaterLob ? 1.15 : 1.4, stereoPan(ctx, e.x, e.y));
    ctx.projectiles.push({
      id: `ep_${aiProjSeq++}`,
      x: e.x + Math.cos(a) * 0.5,
      y: e.y + Math.sin(a) * 0.5,
      vx: Math.cos(a) * (isOilLob || isWaterLob ? 9.6 : 11.8),
      vy: Math.sin(a) * (isOilLob || isWaterLob ? 9.6 : 11.8),
      radius: isOilLob || isWaterLob ? 0.36 : 0.28,
      damage: e.damage,
      poiseDamage: 15,
      element:
        e.pvpWeapon === 'stormsling'
          ? 'lightning'
          : e.kind === 'boss_vesper'
            ? 'fire'
            : e.kind === 'boss_revenant'
              ? 'frost'
              : isOilLob
                ? 'oil'
                : isWaterLob
                  ? 'water'
                  : 'none',
      team: e.team,
      ownerId: e.id,
      life: 1.1,
      maxLife: 1.1,
      color:
        e.pvpWeapon === 'stormsling'
          ? '#96e8ff'
          : e.kind === 'boss_revenant'
            ? '#b0dbf5'
            : isOilLob
              ? '#9668c7'
              : isWaterLob
                ? '#5ec5ff'
                : '#ff9c2a',
      pierce: 0,
      reflectable: true,
      hitIds: new Set(),
    });
    return;
  }

  if (e.attackType === 'aoe') {
    const el: ElementType =
      e.kind === 'boss_vesper' ? 'fire' : e.kind === 'boss_revenant' ? 'frost' : e.kind === 'boss_matriarch' ? 'oil' : 'fire';
    ctx.audio.playElement(el === 'frost' ? 'frost' : 'fire', stereoPan(ctx, e.telegraphX, e.telegraphY));
    spawnHazard(
      ctx.chem,
      e.telegraphX,
      e.telegraphY,
      e.telegraphRadius,
      el === 'frost' ? 'frost' : el === 'oil' ? 'oil' : 'fire',
      4.2,
      e.team
    );
    for (const p of ctx.players) {
      if (p.team !== e.team && dist(p.x, p.y, e.telegraphX, e.telegraphY) <= e.telegraphRadius + 0.35) {
        damagePlayer(ctx, p, e.damage, el, e);
      }
    }
    return;
  }

  ctx.audio.playSwing(e.attackType === 'heavy' ? 0.72 : 0.95, stereoPan(ctx, e.x, e.y));
  ctx.slashes.push({
    x: e.x,
    y: e.y,
    angle: e.telegraphAngle,
    arc: e.attackType === 'heavy' ? 2.3 : 1.7,
    radius: e.telegraphRadius,
    color: e.isBoss ? '#ff6b57' : '#eb6c75',
    life: 0.17,
    maxLife: 0.17,
  });

  const hitHalfArc = e.attackType === 'heavy' ? 1.08 : 0.85;
  for (const p of ctx.players) {
    if (p.team === e.team || p.state === 'downed') continue;
    const d = dist(e.x, e.y, p.x, p.y);
    if (d > e.telegraphRadius + 0.35) continue;
    const ang = Math.atan2(p.y - e.y, p.x - e.x);
    if ((Math.abs(angleDiff(e.telegraphAngle, ang)) <= hitHalfArc || d < 0.55) && hasMeleeLineOfSight(ctx.tiles, e.x, e.y, p.x, p.y, ctx.props)) {
      const meleeEl: ElementType =
        e.pvpWeapon === 'emberknives' || e.kind === 'slag_hound'
          ? 'fire'
          : e.pvpWeapon === 'halberd' && e.attackType === 'heavy'
            ? 'frost'
            : 'none';
      damagePlayer(ctx, p, e.attackType === 'heavy' ? Math.round(e.damage * 1.35) : e.damage, meleeEl, e);
      // Nyx's Cinder-Knives & Kiln Slag-Hounds spark ground oil slicks for real elemental combos!
      if (e.pvpWeapon === 'emberknives' || e.kind === 'slag_hound') {
        spawnHazard(ctx.chem, p.x, p.y, 1.0, 'fire', 2.0, e.team);
      }
    }
  }
}

// ============================================================================
// 4 TRULY BESPOKE MULTI-PHASE BOSS ENCOUNTERS (with atmospheric 1-line barks!)
// ============================================================================
function updateBespokeBossAI(
  ctx: CombatContext,
  e: EnemyEntity,
  target: PlayerEntity,
  d: number,
  dt: number
): void {
  // Speak brief atmospheric intro bark once on first engagement!
  if (!bossIntroSpoken.has(e.id) && d < 13) {
    bossIntroSpoken.add(e.id);
    if (e.isRift) {
      ctx.onBossBark(`The Ashen Rift fractures—an empowered ${e.name} tears into the Barrow!`);
    } else {
      const intros: Partial<Record<EnemyEntity['kind'], string>> = {
        boss_matriarch: 'The sluice waters churn—the Mire-Matriarch rises from the black silt!',
        boss_vaelen: 'Captain Vaelen: “Oakhaven’s hearth is dead weight. Draw steel, Warden.”',
        boss_revenant: 'Barrow Revenant: “Cold stone remembers what the Architect broke...”',
        boss_vesper: 'Vesper: “One eternal Kiln saves the valley—step aside or burn with Oakhaven!”',
      };
      if (intros[e.kind]) ctx.onBossBark(intros[e.kind]!);
    }
  }

  // Phase II transition with bespoke mechanics & bark!
  if (e.phase === 1 && e.hp <= e.maxHp * 0.55) {
    e.phase = 2;
    ctx.audio.playBossPhaseSting();
    ctx.audio.playElement('explosion', stereoPan(ctx, e.x, e.y));
    ctx.onCameraShake(9.5);
    ctx.onHitstop(0.085);
    spawnBurstParticles(ctx.particles, e.x, e.y, e.kind === 'boss_revenant' ? '#b0dbf5' : '#ff9c2a', 28, 4.5, true);

    if (e.kind === 'boss_matriarch') {
      ctx.onBossBark('Mire-Matriarch sheds toxic broodlings across the flooded mill!');
      for (const ox of [2.5, -2.5]) {
        const probe = { x: e.x + ox, y: e.y, radius: 0.48 };
        const sx = moveWithCollisions(ctx.tiles, ctx.props, probe, 0, 0) ? probe.x : e.x;
        const sy = moveWithCollisions(ctx.tiles, ctx.props, probe, 0, 0) ? probe.y : e.y;
        const add = createEnemy('mire', sx, sy, e.squadId, { isRift: e.isRift });
        if (e.isPvpBot) {
          add.isPvpBot = true;
          add.team = e.team;
        }
        ctx.enemies.push(add);
      }
    } else if (e.kind === 'boss_vaelen') {
      ctx.onBossBark('Captain Vaelen: “Ignite the edge! Break their line!”');
    } else if (e.kind === 'boss_revenant') {
      ctx.onBossBark('Barrow Revenant shatters the frost into a freezing ring!');
      spawnHazard(ctx.chem, e.x, e.y, 3.6, 'frost', 6, e.team);
    } else if (e.kind === 'boss_vesper') {
      e.kilnShieldActive = true;
      const unbrokenWards =
        !e.isRift && !e.isPvpBot && !ctx.story.millPurified && !ctx.story.thornwatchReclaimed && !ctx.story.barrowUnlocked;
      if (unbrokenWards) {
        for (let k = 0; k < 3; k++) {
          const a = (Math.PI * 2 * k) / 3;
          spawnHazard(ctx.chem, e.x + Math.cos(a) * 3.0, e.y + Math.sin(a) * 3.0, 1.5, 'fire', 6.5, e.team);
        }
        ctx.onBossBark('Vesper: “You marched past all three unbroken Wards?! Taste the Kiln’s full wrath!”');
      } else {
        ctx.onBossBark('Vesper: “BEHOLD THE FURNACE HEART! Cool my flame with Frost or Water if you dare!”');
      }
    }
  }

  // Vesper Phase II Final Desperation: re-ignites Overheated Kiln Shield once at <= 25% HP!
  if (e.kind === 'boss_vesper' && e.phase === 2 && !e.kilnShieldActive && !e.kilnShieldReignited && e.hp <= e.maxHp * 0.25) {
    e.kilnShieldActive = true;
    e.kilnShieldReignited = true;
    ctx.audio.playBossPhaseSting();
    spawnBurstParticles(ctx.particles, e.x, e.y, '#ff9c2a', 24, 4.0, true);
    ctx.onBossBark('Vesper surges the Crucible Core — his Overheated Shield RE-IGNITES!');
  }

  if (e.aiState === 'windup') {
    e.stateTimer -= dt;
    if (e.stateTimer <= 0) {
      if (e.attackType === 'parry_stance') {
        // Parry stance ended without being triggered -> follow-up slash!
        e.attackType = 'melee';
        executeEnemyStrike(ctx, e);
      } else if (e.attackType === 'charge') {
        const a = e.telegraphAngle;
        e.vx = Math.cos(a) * 15.5;
        e.vy = Math.sin(a) * 15.5;
        e.aiState = 'attack';
        e.stateTimer = 0.36;
        ctx.audio.playDash(stereoPan(ctx, e.x, e.y));
        return;
      } else if (e.attackType === 'burrow') {
        // Mire-Matriarch physically resurfaces at telegraphed spot; geyser hazard & damage ALWAYS align 1:1 with the green ring!
        e.submerged = false;
        const gx = e.telegraphX;
        const gy = e.telegraphY;
        const probe = { x: gx, y: gy, radius: e.radius };
        if (moveWithCollisions(ctx.tiles, ctx.props, probe, 0, 0)) {
          e.x = gx;
          e.y = gy;
        }
        ctx.audio.playElement('water', stereoPan(ctx, gx, gy));
        ctx.onCameraShake(7.5);
        spawnHazard(ctx.chem, gx, gy, 2.6, 'oil', 7, e.team);
        spawnBurstParticles(ctx.particles, gx, gy, '#a7d962', 22, 3.6, true);
        for (const p of ctx.players) {
          if (p.team !== e.team && dist(gx, gy, p.x, p.y) <= 2.7) {
            damagePlayer(ctx, p, Math.round(e.damage * 1.15), 'oil', e);
          }
        }
      } else if (e.attackType === 'frost_ring') {
        // Barrow Revenant conjures a Frost-Pillar Prison Ring around target!
        ctx.audio.playElement('frost', stereoPan(ctx, e.telegraphX, e.telegraphY));
        for (let k = 0; k < 4; k++) {
          const a = (Math.PI * 2 * k) / 4 + 0.4;
          spawnHazard(ctx.chem, e.telegraphX + Math.cos(a) * 2.1, e.telegraphY + Math.sin(a) * 2.1, 1.35, 'frost', 5.5, e.team);
        }
        for (const p of ctx.players) {
          if (p.team !== e.team && dist(e.telegraphX, e.telegraphY, p.x, p.y) <= 2.5) {
            damagePlayer(ctx, p, Math.round(e.damage * 0.9), 'frost', e);
          }
        }
      } else if (e.attackType === 'beam') {
        // Vesper sweeps a blistering Molten Furnace Beam smoothly across a 1.15 rad arc!
        ctx.audio.playElement('fire', stereoPan(ctx, e.x, e.y));
        ctx.onCameraShake(8);
        e.aiState = 'attack';
        e.beamSweepTimer = e.phase === 2 ? 0.82 : 0.68;
        e.beamSweepDir = Math.random() < 0.5 ? 1 : -1;
        e.telegraphAngle -= e.beamSweepDir * 0.55;
        return;
      } else if (e.kind === 'boss_revenant' && e.attackType === 'summon') {
        // Safe walkable shadow-blink behind player -> FAIR 0.44s telegraphed windup before frost cleave!
        const backA = Math.atan2(target.facingY, target.facingX) + Math.PI;
        for (const tryOff of [0, 0.8, -0.8, 1.6, -1.6]) {
          const bx = target.x + Math.cos(backA + tryOff) * 2.6;
          const by = target.y + Math.sin(backA + tryOff) * 2.6;
          const probe = { x: bx, y: by, radius: e.radius };
          if (bx > 6 && by > 6 && bx < 122 && by < 122 && moveWithCollisions(ctx.tiles, ctx.props, probe, 0, 0)) {
            e.x = bx;
            e.y = by;
            break;
          }
        }
        e.telegraphAngle = Math.atan2(target.y - e.y, target.x - e.x);
        e.telegraphRadius = e.attackRange + 0.7;
        spawnBurstParticles(ctx.particles, e.x, e.y, '#b0dbf5', 18, 3.2, true);
        if (e.phase === 2 && ctx.enemies.filter((m) => m.kind === 'spectral' && m.squadId === e.squadId && m.hp > 0).length < 2) {
          const probe = { x: e.x + 2, y: e.y - 1.5, radius: 0.52 };
          const ok = moveWithCollisions(ctx.tiles, ctx.props, probe, 0, 0);
          const add = createEnemy('spectral', ok ? probe.x : e.x, ok ? probe.y : e.y, e.squadId, { scale: 0.7, isRift: e.isRift });
          if (e.isPvpBot) {
            add.isPvpBot = true;
            add.team = e.team;
          }
          ctx.enemies.push(add);
        }
        e.attackType = 'blink_strike';
        e.aiState = 'windup';
        e.stateTimer = 0.44;
        ctx.audio.playEnemyWindup('boss', stereoPan(ctx, e.x, e.y));
        return;
      } else if (e.attackType === 'blink_strike') {
        executeEnemyStrike(ctx, e);
      } else if (e.kind === 'boss_vaelen' && e.attackType === 'summon') {
        // Vaelen unleashes a directional 3-wave crimson shockwave fan along his EXACT telegraphed angle!
        ctx.audio.playElement('fire', stereoPan(ctx, e.x, e.y));
        const base = e.telegraphAngle;
        for (const off of [-0.36, 0, 0.36]) {
          const a = base + off;
          ctx.projectiles.push({
            id: `bp_${aiProjSeq++}`,
            x: e.x + Math.cos(a) * 0.9,
            y: e.y + Math.sin(a) * 0.9,
            vx: Math.cos(a) * 11.5,
            vy: Math.sin(a) * 11.5,
            radius: 0.42,
            damage: Math.round(e.damage * 0.9),
            poiseDamage: 24,
            element: 'fire',
            team: e.team,
            ownerId: e.id,
            life: 1.1,
            maxLife: 1.1,
            color: '#ff9c2a',
            pierce: 1,
            reflectable: true,
            hitIds: new Set(),
          });
        }
      } else if (e.kind === 'boss_vesper' && e.attackType === 'summon') {
        // Cascading magma vents erupting at the EXACT 3 telegraphed walkable spots!
        for (let k = 0; k < 3; k++) {
          const a = (Math.PI * 2 * k) / 3;
          let vx = e.telegraphX + Math.cos(a) * 2.1;
          let vy = e.telegraphY + Math.sin(a) * 2.1;
          const tTile = ctx.tiles[clamp(Math.floor(vy), 0, WORLD_SIZE - 1) * WORLD_SIZE + clamp(Math.floor(vx), 0, WORLD_SIZE - 1)];
          if (tTile === 'wall' || tTile === 'magma' || tTile === 'water') {
            vx = e.telegraphX;
            vy = e.telegraphY;
          }
          spawnHazard(ctx.chem, vx, vy, 1.75, 'fire', 5, e.team);
          for (const pl of ctx.players) {
            if (pl.state !== 'downed' && dist(pl.x, pl.y, vx, vy) <= 1.75) {
              damagePlayer(ctx, pl, Math.round(e.damage * 0.85), 'fire', e);
            }
          }
        }
        ctx.audio.playElement('fire', stereoPan(ctx, e.x, e.y));
      } else {
        executeEnemyStrike(ctx, e);
      }
      if ((e.aiState as string) !== 'staggered') {
        // Phase II Bespoke 2-Move Signature Combos (learnable 1-2 rhythm — NEVER infinite!)
        if (e.phase === 2 && !e.comboFollowup) {
          if (e.kind === 'boss_matriarch' && e.attackType === 'burrow') {
            e.comboFollowup = true;
            e.attackType = 'aoe';
            e.telegraphX = target.x + target.vx * 0.2;
            e.telegraphY = target.y + target.vy * 0.2;
            e.telegraphRadius = 2.3;
            e.aiState = 'windup';
            e.stateTimer = 0.56;
            ctx.audio.playEnemyWindup('aoe', stereoPan(ctx, e.x, e.y));
            return;
          }
          if (e.kind === 'boss_revenant' && e.attackType === 'blink_strike') {
            e.comboFollowup = true;
            e.attackType = 'frost_ring';
            e.telegraphX = target.x;
            e.telegraphY = target.y;
            e.telegraphRadius = 2.3;
            e.aiState = 'windup';
            e.stateTimer = 0.58;
            ctx.audio.playEnemyWindup('boss', stereoPan(ctx, e.x, e.y));
            return;
          }
          if (e.kind === 'boss_vesper' && e.attackType === 'summon' && d <= 8.5) {
            e.comboFollowup = true;
            e.attackType = 'beam';
            e.telegraphAngle = Math.atan2(target.y - e.y, target.x - e.x);
            e.aiState = 'windup';
            e.stateTimer = 0.58;
            ctx.texts.push({ x: e.x, y: e.y - 1.0, text: 'FURNACE BEAM!', color: '#ff9c2a', life: 0.75, maxLife: 0.75, scale: 1.05 });
            ctx.audio.playEnemyWindup('boss', stereoPan(ctx, e.x, e.y));
            return;
          }
        }
        e.comboFollowup = false;
        e.aiState = 'recover';
        e.stateTimer = e.phase === 2 ? 0.48 : 0.7;
      }
    }
    return;
  }

  if (e.aiState === 'recover') {
    e.stateTimer -= dt;
    if (e.stateTimer <= 0) e.aiState = 'idle';
    return;
  }

  // Tight Boss Arena Leashing (~10.5 tiles) keeps every boss framed squarely inside its signature landmark architecture!
  const homeDist = dist(e.x, e.y, e.homeX, e.homeY);
  if (homeDist > 10.5) {
    steerWithWallAvoidance(ctx, e, e.homeX, e.homeY, e.speed * 1.25, dt, false);
    if (e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.04 * dt);
    return;
  }

  // Bespoke 4-Boss Tactical Setpieces (with lastAttackType anti-repeat so no boss ever spams one move!)
  if (e.attackCooldown <= 0) {
    const r = Math.random();
    const prev = e.lastAttackType;
    e.comboFollowup = false;
    if (e.kind === 'boss_vaelen') {
      if (d <= 3.0 && r < 0.34 && prev !== 'parry_stance') {
        // Directional Iron Parry Stance (punishes greedy light spam; broken by Heavy Charge/flank!)
        e.attackType = 'parry_stance';
        e.telegraphAngle = Math.atan2(target.y - e.y, target.x - e.x);
        e.aiState = 'windup';
        e.stateTimer = 0.85;
        e.attackCooldown = 2.4;
        ctx.texts.push({ x: e.x, y: e.y - 1.0, text: 'PARRY STANCE!', color: '#ffe07d', life: 0.85, maxLife: 0.85, scale: 1.05 });
      } else if (d > 3.2 && r < 0.68 && prev !== 'charge') {
        e.attackType = 'charge';
        e.telegraphAngle = Math.atan2(target.y - e.y, target.x - e.x);
        e.aiState = 'windup';
        e.stateTimer = 0.56;
        e.attackCooldown = 2.1;
      } else if (d <= e.attackRange + 0.6 && prev !== 'heavy') {
        e.attackType = 'heavy';
        e.telegraphAngle = Math.atan2(target.y - e.y, target.x - e.x);
        e.telegraphRadius = e.attackRange + 0.7;
        e.aiState = 'windup';
        e.stateTimer = e.phase === 2 ? 0.56 : 0.7;
        e.attackCooldown = 1.6;
      } else {
        e.attackType = prev === 'summon' && d <= e.attackRange + 1.0 ? 'heavy' : 'summon';
        e.telegraphAngle = Math.atan2(target.y - e.y, target.x - e.x);
        e.telegraphRadius = e.attackRange + 0.7;
        e.aiState = 'windup';
        e.stateTimer = 0.58;
        e.attackCooldown = 2.1;
      }
    } else if (e.kind === 'boss_matriarch') {
      // Distance-gated Matriarch moveset + anti-repeat!
      const clampToHome = (tx: number, ty: number) => {
        const hd = dist(tx, ty, e.homeX, e.homeY);
        if (hd <= 9.5) return { x: tx, y: ty };
        const n = normalize(tx - e.homeX, ty - e.homeY);
        return { x: e.homeX + n.x * 9.5, y: e.homeY + n.y * 9.5 };
      };
      if (d <= e.attackRange + 1.4 && r < 0.44 && prev !== 'heavy') {
        e.attackType = 'heavy';
        e.telegraphAngle = Math.atan2(target.y - e.y, target.x - e.x);
        e.telegraphRadius = e.attackRange + 0.85;
        e.aiState = 'windup';
        e.stateTimer = 0.7;
        e.attackCooldown = 1.8;
      } else if (r < 0.54 && prev !== 'burrow') {
        e.attackType = 'burrow'; // Physical Submerged Silt Burrow Dive (clamped inside home arena leash!)
        e.submerged = true;
        const bc = clampToHome(target.x + target.vx * 0.25, target.y + target.vy * 0.25);
        e.telegraphX = bc.x;
        e.telegraphY = bc.y;
        e.telegraphRadius = 2.6;
        e.aiState = 'windup';
        e.stateTimer = 0.82;
        e.attackCooldown = 2.6;
        ctx.texts.push({ x: e.x, y: e.y - 0.9, text: 'SILT DIVE!', color: '#a7d962', life: 0.8, maxLife: 0.8, scale: 1.05 });
      } else {
        e.attackType = prev === 'aoe' ? 'burrow' : 'aoe';
        if (e.attackType === 'burrow') {
          e.submerged = true;
          ctx.texts.push({ x: e.x, y: e.y - 0.9, text: 'SILT DIVE!', color: '#a7d962', life: 0.8, maxLife: 0.8, scale: 1.05 });
        }
        const bc = e.attackType === 'burrow' ? clampToHome(target.x + target.vx * 0.25, target.y + target.vy * 0.25) : { x: target.x + target.vx * 0.25, y: target.y + target.vy * 0.25 };
        e.telegraphX = bc.x;
        e.telegraphY = bc.y;
        e.telegraphRadius = e.attackType === 'burrow' ? 2.6 : 2.4;
        e.aiState = 'windup';
        e.stateTimer = e.attackType === 'burrow' ? 0.82 : 0.72;
        e.attackCooldown = e.attackType === 'burrow' ? 2.6 : 1.95;
      }
    } else if (e.kind === 'boss_revenant') {
      // Distance-gated Barrow Revenant moveset + anti-repeat!
      if (d <= e.attackRange + 1.5 && r < 0.44 && prev !== 'heavy') {
        e.attackType = 'heavy';
        e.telegraphAngle = Math.atan2(target.y - e.y, target.x - e.x);
        e.telegraphRadius = e.attackRange + 0.8;
        e.aiState = 'windup';
        e.stateTimer = 0.66;
        e.attackCooldown = 1.8;
      } else if (r < 0.56 && prev !== 'frost_ring') {
        e.attackType = 'frost_ring'; // Frost-Pillar Prison Ring!
        e.telegraphX = target.x;
        e.telegraphY = target.y;
        e.telegraphRadius = 2.4;
        e.aiState = 'windup';
        e.stateTimer = 0.72;
        e.attackCooldown = 2.4;
      } else {
        e.attackType = prev === 'summon' ? 'frost_ring' : 'summon';
        e.telegraphX = target.x;
        e.telegraphY = target.y;
        e.telegraphRadius = 2.4;
        e.telegraphAngle = Math.atan2(target.y - e.y, target.x - e.x);
        e.aiState = 'windup';
        e.stateTimer = 0.65;
        e.attackCooldown = e.phase === 2 ? 2.2 : 2.8;
      }
    } else {
      // Distance-gated Vesper, Cinder-Architect moveset + anti-repeat!
      if (d <= e.attackRange + 1.5 && r < 0.44 && prev !== 'heavy') {
        e.attackType = 'heavy';
        e.telegraphAngle = Math.atan2(target.y - e.y, target.x - e.x);
        e.telegraphRadius = e.attackRange + 0.9;
        e.aiState = 'windup';
        e.stateTimer = 0.62;
        e.attackCooldown = 1.65;
      } else if (d <= 8.5 && r < 0.58 && prev !== 'beam') {
        e.attackType = 'beam'; // Range-gated Sweeping Molten Furnace Beam (NEVER whiffs at 14 tiles!)
        e.telegraphAngle = Math.atan2(target.y - e.y, target.x - e.x);
        e.aiState = 'windup';
        e.stateTimer = e.phase === 2 ? 0.62 : 0.75;
        e.attackCooldown = 2.5;
        ctx.texts.push({ x: e.x, y: e.y - 1.0, text: 'FURNACE BEAM!', color: '#ff9c2a', life: 0.85, maxLife: 0.85, scale: 1.1 });
      } else {
        e.attackType = prev === 'summon' && d <= 8.5 ? 'beam' : 'summon';
        e.telegraphX = target.x;
        e.telegraphY = target.y;
        e.telegraphAngle = Math.atan2(target.y - e.y, target.x - e.x);
        e.aiState = 'windup';
        e.stateTimer = e.phase === 2 ? 0.66 : 0.78;
        e.attackCooldown = e.phase === 2 ? 2.0 : 2.5;
        if (e.attackType === 'beam') {
          ctx.texts.push({ x: e.x, y: e.y - 1.0, text: 'FURNACE BEAM!', color: '#ff9c2a', life: 0.85, maxLife: 0.85, scale: 1.1 });
        }
      }
    }
    e.lastAttackType = e.attackType;
    ctx.audio.playEnemyWindup(
      e.attackType === 'beam' || e.attackType === 'burrow' || e.attackType === 'frost_ring' ? 'boss' : 'heavy',
      stereoPan(ctx, e.x, e.y)
    );
    return;
  }

  steerWithWallAvoidance(ctx, e, target.x, target.y, e.speed * (e.phase === 2 ? 1.15 : 1), dt, false);
}

// Distinct Smart Crucible PvP Champion AI (including real Parry-Knight Ser Aldric + Evade Cooldown!)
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
      if (e.attackType === 'heal') {
        // Interruptible Crucible Champion Hearth Flask (1 per round!)
        const heal = Math.round(e.maxHp * 0.34);
        e.hp = Math.min(e.maxHp, e.hp + heal);
        ctx.audio.playFlaskDrink(stereoPan(ctx, e.x, e.y));
        spawnBurstParticles(ctx.particles, e.x, e.y, '#93ba6a', 12, 2.0, true);
        ctx.texts.push({ x: e.x, y: e.y - 0.85, text: `+${heal} FLASK`, color: '#93ba6a', life: 0.85, maxLife: 0.85, scale: 0.95 });
      } else if (e.attackType === 'parry_stance') {
        e.attackType = 'melee';
        executeEnemyStrike(ctx, e);
      } else if (e.pvpWeapon === 'stormsling' && Math.random() < 0.45) {
        const base = e.telegraphAngle;
        for (const off of [-0.22, 0, 0.22]) {
          e.telegraphAngle = base + off;
          executeEnemyStrike(ctx, e);
        }
      } else if (e.pvpWeapon === 'halberd' && e.attackType === 'heavy') {
        spawnHazard(ctx.chem, e.x, e.y, 2.3, 'frost', 4, e.team);
        executeEnemyStrike(ctx, e);
      } else {
        executeEnemyStrike(ctx, e);
      }
      if ((e.aiState as string) !== 'staggered') {
        e.aiState = 'recover';
        e.stateTimer = 0.34;
      }
    }
    return;
  }
  if (e.aiState === 'recover') {
    e.stateTimer -= dt;
    const perp = normalize(-(target.y - e.y), target.x - e.x);
    moveWithCollisions(ctx.tiles, ctx.props, e, perp.x * e.flankSide * 4.0 * dt, perp.y * e.flankSide * 4.0 * dt);
    if (e.stateTimer <= 0) {
      e.aiState = 'idle';
      if (Math.random() < 0.5) e.flankSide = e.flankSide === 1 ? -1 : 1;
    }
    return;
  }

  // Interruptible Crucible Champion Hearth Flask once per round at <34% HP (can be Heavy/Stagger interrupted!)
  if (e.hp <= e.maxHp * 0.34 && !e.pvpFlaskUsed && d > 2.2) {
    e.pvpFlaskUsed = true;
    e.attackType = 'heal';
    e.aiState = 'windup';
    e.stateTimer = 0.85;
    ctx.audio.playEnemyWindup('aoe', stereoPan(ctx, e.x, e.y));
    ctx.texts.push({ x: e.x, y: e.y - 0.95, text: 'HEARTH FLASK!', color: '#93ba6a', life: 0.85, maxLife: 0.85, scale: 0.95 });
    return;
  }

  // Ser Aldric ("Parry-Knight") plants a fair, readable Parry Stance at neutral range (NEVER frame-1 input-reading!)
  if (
    e.pvpWeapon === 'ashblade' &&
    target.state !== 'attack' &&
    d >= 1.8 &&
    d <= 3.6 &&
    (!e.evadeCooldown || e.evadeCooldown <= 0)
  ) {
    e.evadeCooldown = 4.6;
    e.attackType = 'parry_stance';
    e.telegraphAngle = Math.atan2(target.y - e.y, target.x - e.x);
    e.aiState = 'windup';
    e.stateTimer = 0.72;
    ctx.texts.push({ x: e.x, y: e.y - 1.1, text: 'PARRY STANCE', color: '#ffe07d', life: 0.6, maxLife: 0.6, scale: 0.8 });
    return;
  }

  // Fair cooldown-gated dash-evade (reacts to telegraphed Heavy windup/charge or spacing after strikes — NEVER frame-1 light input-read!)
  if (
    (target.state === 'heavy_windup' || target.chargeRatio > 0.25 || (d < 2.2 && e.attackCooldown > 0.35)) &&
    d < 3.0 &&
    (!e.evadeCooldown || e.evadeCooldown <= 0)
  ) {
    e.evadeCooldown = 3.6;
    const away = normalize(e.x - target.x, e.y - target.y);
    e.vx = away.x * 10;
    e.vy = away.y * 10;
    if (e.pvpWeapon === 'emberknives') spawnHazard(ctx.chem, e.x, e.y, 1.4, 'oil', 5, e.team);
    spawnBurstParticles(ctx.particles, e.x, e.y, '#dfd9e2', 6, 1.6, false);
    return;
  }

  if (e.pvpWeapon === 'stormsling') {
    // Smart Crucible Arena barrel awareness + Pillar LOS check so Orla never fires bolts straight into stone obelisks!
    const hotBarrel = ctx.props.find(
      (pr) =>
        pr.kind === 'oilbarrel' &&
        dist(pr.x, pr.y, target.x, target.y) <= 2.65 &&
        hasMeleeLineOfSight(ctx.tiles, e.x, e.y, pr.x, pr.y, ctx.props)
    );
    const hasClearTargetLos = hasMeleeLineOfSight(ctx.tiles, e.x, e.y, target.x, target.y, ctx.props);
    if (hotBarrel && e.attackCooldown <= 0) {
      e.attackType = 'ranged';
      e.telegraphAngle = Math.atan2(hotBarrel.y - e.y, hotBarrel.x - e.x);
      e.aiState = 'windup';
      e.stateTimer = 0.34;
      e.attackCooldown = 1.15;
      ctx.texts.push({ x: e.x, y: e.y - 1.05, text: 'BARREL SHOT!', color: '#96e8ff', life: 0.65, maxLife: 0.65, scale: 0.82 });
    } else if (d < 4.5) {
      steerWithWallAvoidance(ctx, e, e.x - (target.x - e.x), e.y - (target.y - e.y), e.speed, dt, true);
    } else if (hasClearTargetLos && e.attackCooldown <= 0) {
      e.attackType = 'ranged';
      e.telegraphAngle = Math.atan2(target.y - e.y, target.x - e.x);
      e.aiState = 'windup';
      e.stateTimer = 0.38;
      e.attackCooldown = 1.1;
    } else {
      const perp = normalize(-(target.y - e.y), target.x - e.x);
      steerWithWallAvoidance(ctx, e, e.x + perp.x * e.flankSide * 3.4, e.y + perp.y * e.flankSide * 3.4, e.speed * 0.95, dt, true);
    }
  } else {
    if (d <= e.attackRange + 0.25 && e.attackCooldown <= 0) {
      e.attackType = Math.random() < 0.35 ? 'heavy' : 'melee';
      e.telegraphAngle = Math.atan2(target.y - e.y, target.x - e.x);
      e.telegraphRadius = e.attackRange + 0.35;
      e.aiState = 'windup';
      e.stateTimer = 0.38;
      e.attackCooldown = 0.95;
    } else {
      const perp = normalize(-(target.y - e.y), target.x - e.x);
      steerWithWallAvoidance(ctx, e, target.x + perp.x * e.flankSide * 1.4, target.y + perp.y * e.flankSide * 1.4, e.speed, dt, true);
    }
  }
}
