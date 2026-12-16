import { WORLD_SIZE, type ElementType } from '../config';
import type { AudioEngine } from '../core/audio';
import { dist } from '../core/math';
import type {
  EnemyEntity,
  FloatingText,
  LightningArcVfx,
  Particle,
  PlayerEntity,
  StatusEffects,
  SurfaceHazard,
  TileKind,
  WorldProp,
} from '../entities/types';

export interface ChemistryContext {
  tiles: TileKind[];
  hazards: SurfaceHazard[];
  particles: Particle[];
  lightningArcs?: LightningArcVfx[];
  texts: FloatingText[];
  players: PlayerEntity[];
  enemies: EnemyEntity[];
  props?: WorldProp[];
  audio: AudioEngine;
  cameraX?: number;
  cameraY?: number;
  cinderCrown?: boolean;
  reactionDamageMult?: number;
  onCameraShake: (amount: number) => void;
  onHitstop: (sec: number) => void;
  onSpawnDecal?: (x: number, y: number, kind: 'scorch' | 'frost') => void;
  onSecretBroken?: (x: number, y: number, propId: string) => void;
  onPropRemoved?: (propId: string) => void;
  onNetHazard?: (x: number, y: number, radius: number, kind: SurfaceHazard['kind'], life: number, team: number) => void;
  onReactionDiscovered?: (id: 'blaze' | 'arc' | 'shatter' | 'steam' | 'frozen' | 'hearthlink') => void;
  damageEnemy: (
    e: EnemyEntity,
    dmg: number,
    poise: number,
    el: ElementType,
    kbX: number,
    kbY: number,
    sourceTeam?: number,
    skipReaction?: boolean
  ) => void;
  damagePlayer: (p: PlayerEntity, dmg: number, el: ElementType, unparryable?: boolean) => void;
}

let hazardSeq = 1;
let reactionDepth = 0;

export function spawnHazard(
  ctx: ChemistryContext,
  x: number,
  y: number,
  radius: number,
  kind: SurfaceHazard['kind'],
  life: number,
  team = -1
): SurfaceHazard {
  if (team >= 0 && ctx.onNetHazard) {
    ctx.onNetHazard(x, y, radius, kind, life, team);
  }
  // Complete symmetric cross-element reaction matrix against existing overlapping hazards!
  if (kind === 'fire') {
    for (const h of ctx.hazards) {
      if (h.life <= 0) continue;
      if (dist(x, y, h.x, h.y) <= radius + h.radius + 0.4) {
        if (h.kind === 'oil') {
          h.life = 0;
          triggerBlazeExplosion(ctx, h.x, h.y, h.radius + 1.8, team);
        } else if (h.kind === 'water' || h.kind === 'frost') {
          h.life = Math.min(h.life, 0.2);
          spawnSteam(ctx, (x + h.x) * 0.5, (y + h.y) * 0.5);
        }
      }
    }
  } else if (kind === 'water') {
    for (const h of ctx.hazards) {
      if (h.life <= 0) continue;
      if (dist(x, y, h.x, h.y) <= radius + h.radius + 0.4) {
        if (h.kind === 'fire') {
          h.life = Math.min(h.life, 0.2);
          spawnSteam(ctx, (x + h.x) * 0.5, (y + h.y) * 0.5);
        } else if (h.kind === 'frost') {
          h.radius = Math.min(3.4, h.radius + 0.45);
          h.life = Math.max(h.life, 4.5);
          ctx.audio.playElement('frost', chemPan(ctx, h.x, h.y));
          return h;
        }
      }
    }
  } else if (kind === 'frost') {
    for (const h of ctx.hazards) {
      if (h.life <= 0) continue;
      if (dist(x, y, h.x, h.y) <= radius + h.radius + 0.4) {
        if (h.kind === 'fire') {
          h.life = Math.min(h.life, 0.2);
          spawnSteam(ctx, (x + h.x) * 0.5, (y + h.y) * 0.5);
        } else if (h.kind === 'water') {
          h.kind = 'frost';
          h.radius = Math.min(3.4, Math.max(h.radius, radius) + 0.35);
          h.life = Math.max(h.life, 4.8);
          h.maxLife = Math.max(h.maxLife, h.life);
          ctx.audio.playElement('frost', chemPan(ctx, h.x, h.y));
          ctx.onSpawnDecal?.(h.x, h.y, 'frost');
        }
      }
    }
  } else if (kind === 'oil') {
    for (const h of ctx.hazards) {
      if (h.kind === 'fire' && h.life > 0 && dist(x, y, h.x, h.y) <= radius + h.radius + 0.4) {
        triggerBlazeExplosion(ctx, x, y, radius + 1.8, team);
        return h;
      }
    }
  }

  // Cap total active hazards to preserve 60fps
  if (ctx.hazards.length > 90) ctx.hazards.shift();
  const h: SurfaceHazard = {
    id: `hz_${hazardSeq++}`,
    x,
    y,
    radius,
    kind,
    life,
    maxLife: life,
    team,
    tickTimer: 0,
  };
  ctx.hazards.push(h);
  return h;
}

function getReactionMult(ctx: ChemistryContext, team: number): number {
  const charm = ctx.players.some((p) => p.team === team && p.charm === 'charm_storm') ? 1.3 : 1.0;
  const crown = ctx.cinderCrown && team === 0 ? 1.15 : 1.0;
  const codex = team === 0 && ctx.reactionDamageMult ? ctx.reactionDamageMult : 1.0;
  return charm * crown * codex;
}

function chemPan(ctx: ChemistryContext, x: number, y: number): number {
  if (ctx.cameraX === undefined || ctx.cameraY === undefined) return 0;
  const isoDx = (x - ctx.cameraX) - (y - ctx.cameraY);
  return Math.max(-0.85, Math.min(0.85, isoDx * 0.085));
}

export function triggerBlazeExplosion(
  ctx: ChemistryContext,
  x: number,
  y: number,
  radius: number,
  team: number
): void {
  if (reactionDepth >= 2) return;
  reactionDepth++;
  try {
    const reactMult = getReactionMult(ctx, team);
    ctx.onReactionDiscovered?.('blaze');
    ctx.audio.playElement('explosion', chemPan(ctx, x, y));
    ctx.onCameraShake(9);
    ctx.onHitstop(0.065);
    ctx.onSpawnDecal?.(x, y, 'scorch');
    const existingBlaze = ctx.texts.find((t) => t.text.startsWith('BLAZE DETONATION') && dist(t.x, t.y, x, y) < 6.5 && t.life > 0.35);
    if (existingBlaze) {
      existingBlaze.text = 'BLAZE DETONATION ×2!';
      existingBlaze.life = existingBlaze.maxLife;
      existingBlaze.scale = 1.28;
    } else {
      ctx.texts.push({
        x,
        y: y - 0.6,
        text: 'BLAZE DETONATION!',
        color: '#ffae3b',
        life: 1.0,
        maxLife: 1.0,
        scale: 1.18,
      });
    }

    for (let i = 0; i < 28; i++) {
      const a = (Math.PI * 2 * i) / 28 + Math.random() * 0.25;
      const sp = 1.6 + Math.random() * 3.8;
      ctx.particles.push({
        x,
        y,
        z: 4,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        vz: 14 + Math.random() * 24,
        size: 2 + Math.floor(Math.random() * 3),
        color: i % 2 === 0 ? '#ff9c2a' : '#ffe27a',
        alpha: 1,
        life: 0.4 + Math.random() * 0.35,
        maxLife: 0.75,
        emissive: true,
        gravity: 38,
      });
    }

    for (const e of ctx.enemies) {
      if (e.hp <= 0 || (team !== -1 && e.team === team)) continue;
      const d = dist(x, y, e.x, e.y);
      if (d <= radius + e.radius) {
        const nx = (e.x - x) / Math.max(0.1, d);
        const ny = (e.y - y) / Math.max(0.1, d);
        ctx.damageEnemy(e, Math.round(58 * reactMult), Math.round(52 * reactMult), 'fire', nx * 6, ny * 6, team, true);
        e.status.burning = Math.max(e.status.burning, 4.5);
      }
    }
    for (const p of ctx.players) {
      if (p.hp <= 0 || p.state === 'downed' || (team !== -1 && p.team === team)) continue;
      if (dist(x, y, p.x, p.y) <= radius) ctx.damagePlayer(p, Math.round(24 * reactMult), 'fire', true);
    }
    // Blaze Detonations shatter Cracked Secret Ruin Walls AND chain-detonate adjacent Oil Barrels (BotW/Divinity cascades)!
    if (ctx.props) {
      const chainBarrels: Array<{ x: number; y: number }> = [];
      for (let i = ctx.props.length - 1; i >= 0; i--) {
        const pr = ctx.props[i];
        if (ctx.onSecretBroken && pr.tag?.startsWith('secret_wall') && dist(x, y, pr.x, pr.y) <= radius + 0.75) {
          ctx.props.splice(i, 1);
          ctx.onPropRemoved?.(pr.id);
          ctx.onSecretBroken(pr.x, pr.y, pr.id);
        } else if (pr.kind === 'oilbarrel' && pr.tag !== 'quench_urn' && dist(x, y, pr.x, pr.y) <= radius + 0.85) {
          ctx.props.splice(i, 1);
          ctx.onPropRemoved?.(pr.id);
          chainBarrels.push({ x: pr.x, y: pr.y });
        }
      }
      for (const cb of chainBarrels) {
        triggerBlazeExplosion(ctx, cb.x, cb.y, 3.0, team);
      }
    }

    // Lingering fire patch
    ctx.hazards.push({
      id: `hz_${hazardSeq++}`,
      x,
      y,
      radius: radius * 0.65,
      kind: 'fire',
      life: 4.5,
      maxLife: 4.5,
      team,
      tickTimer: 0,
    });
  } finally {
    reactionDepth--;
  }
}

export function triggerArcLightning(
  ctx: ChemistryContext,
  originX: number,
  originY: number,
  radius: number,
  team: number
): void {
  if (reactionDepth >= 2) return;
  reactionDepth++;
  try {
    const reactMult = getReactionMult(ctx, team);
    ctx.audio.playElement('lightning', chemPan(ctx, originX, originY));
    ctx.onReactionDiscovered?.('arc');
    ctx.onCameraShake(5);
    ctx.onHitstop(0.055);
    if (!ctx.texts.some((t) => t.text === 'ARC CONDUCT!' && dist(t.x, t.y, originX, originY) < 4.5 && t.life > 0.45)) {
      ctx.texts.push({
        x: originX,
        y: originY - 0.5,
        text: 'ARC CONDUCT!',
        color: '#96e8ff',
        life: 0.95,
        maxLife: 0.95,
        scale: 1.15,
      });
    }

    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * radius;
      ctx.particles.push({
        x: originX + Math.cos(a) * r,
        y: originY + Math.sin(a) * r,
        z: 8 + Math.random() * 14,
        vx: (Math.random() - 0.5) * 2,
        vy: (Math.random() - 0.5) * 2,
        vz: 4,
        size: 2,
        color: i % 2 === 0 ? '#b0dbf5' : '#ffffff',
        alpha: 1,
        life: 0.22 + Math.random() * 0.18,
        maxLife: 0.4,
        emissive: true,
      });
    }

    let prevX = originX;
    let prevY = originY;
    for (const e of ctx.enemies) {
      if (e.hp <= 0 || (team !== -1 && e.team === team)) continue;
      const d = dist(originX, originY, e.x, e.y);
      const inConductiveMist = ctx.hazards.some((h) => (h.kind === 'water' || h.kind === 'steam') && dist(e.x, e.y, h.x, h.y) <= h.radius + 0.6);
      if (d <= radius && (e.status.wet > 0 || isTileWet(ctx.tiles, e.x, e.y) || inConductiveMist || d < 2.2)) {
        // Spawn a jagged glowing pixel lightning bolt linking chained wet/steam targets!
        ctx.lightningArcs?.push({ x1: prevX, y1: prevY, x2: e.x, y2: e.y, color: '#96e8ff', life: 0.24, maxLife: 0.24 });
        prevX = e.x;
        prevY = e.y;
        // skipReaction = true prevents infinite wet->lightning->arc->wet recursion insta-kills!
        ctx.damageEnemy(e, Math.round(42 * reactMult), Math.round(48 * reactMult), 'lightning', 0, 0, team, true);
        e.status.shocked = Math.max(e.status.shocked, 2.2);
      }
    }
    for (const p of ctx.players) {
      if (p.hp <= 0 || p.state === 'downed' || (team !== -1 && p.team === team)) continue;
      if (dist(originX, originY, p.x, p.y) <= radius * 0.75 && isTileWet(ctx.tiles, p.x, p.y)) {
        ctx.damagePlayer(p, Math.round(16 * reactMult), 'lightning', true);
      }
    }
  } finally {
    reactionDepth--;
  }
}

export function triggerThermalShatter(ctx: ChemistryContext, e: EnemyEntity, team = 0): void {
  if (reactionDepth >= 2) return;
  reactionDepth++;
  try {
    ctx.audio.playElement('frost', chemPan(ctx, e.x, e.y));
    ctx.onReactionDiscovered?.('shatter');
    ctx.onCameraShake(7);
    ctx.onHitstop(0.075);
    ctx.onSpawnDecal?.(e.x, e.y, 'frost');
    e.status.frosted = 0;
    if (!ctx.texts.some((t) => t.text === 'SHATTER!' && dist(t.x, t.y, e.x, e.y) < 3.5 && t.life > 0.45)) {
      ctx.texts.push({
        x: e.x,
        y: e.y - 0.6,
        text: 'SHATTER!',
        color: '#b3f0ff',
        life: 1.0,
        maxLife: 1.0,
        scale: 1.3,
      });
    }
    for (let i = 0; i < 18; i++) {
      const a = (Math.PI * 2 * i) / 18;
      ctx.particles.push({
        x: e.x,
        y: e.y,
        z: 10,
        vx: Math.cos(a) * 3.2,
        vy: Math.sin(a) * 3.2,
        vz: 16 + Math.random() * 14,
        size: 2,
        color: i % 2 === 0 ? '#b0dbf5' : '#edf9ff',
        alpha: 1,
        life: 0.4,
        maxLife: 0.4,
        emissive: true,
        gravity: 40,
      });
    }
    const reactMult = getReactionMult(ctx, team);
    ctx.damageEnemy(e, Math.round((45 + e.maxHp * 0.12) * reactMult), Math.round(75 * reactMult), 'none', 0, 0, team, true);
  } finally {
    reactionDepth--;
  }
}

function spawnSteam(ctx: ChemistryContext, x: number, y: number): void {
  ctx.onReactionDiscovered?.('steam');
  const existing = ctx.hazards.find((h) => h.kind === 'steam' && h.life > 1.8 && dist(h.x, h.y, x, y) < 2.6);
  if (existing) {
    existing.life = Math.max(existing.life, 4.0);
    return;
  }
  ctx.hazards.push({
    id: `hz_${hazardSeq++}`,
    x,
    y,
    radius: 2.2,
    kind: 'steam',
    life: 4.0,
    maxLife: 4.0,
    team: -1,
    tickTimer: 0,
  });
  if (!ctx.texts.some((t) => t.text === 'STEAM CLOUD' && dist(t.x, t.y, x, y) < 4.5 && t.life > 0.2)) {
    ctx.texts.push({ x, y: y - 0.4, text: 'STEAM CLOUD', color: '#dfe8f0', life: 0.85, maxLife: 0.85, scale: 0.95 });
  }
}

export function isTileWet(tiles: TileKind[], x: number, y: number): boolean {
  const tx = Math.floor(x);
  const ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= WORLD_SIZE || ty >= WORLD_SIZE) return false;
  const t = tiles[ty * WORLD_SIZE + tx];
  return t === 'water' || t === 'mire' || t === 'mud';
}

export function applyElementToEntity(
  ctx: ChemistryContext,
  e: EnemyEntity,
  el: ElementType,
  team: number
): void {
  if (el === 'none') return;
  if (el === 'water') {
    e.status.wet = Math.max(e.status.wet, 5);
    if (e.status.burning > 0) {
      e.status.burning = 0;
      spawnSteam(ctx, e.x, e.y);
    }
  } else if (el === 'oil') {
    e.status.oiled = Math.max(e.status.oiled, 7);
    if (e.status.burning > 0) {
      e.status.oiled = 0;
      triggerBlazeExplosion(ctx, e.x, e.y, 2.5, team);
    }
  } else if (el === 'fire') {
    if (e.status.oiled > 0) {
      e.status.oiled = 0;
      triggerBlazeExplosion(ctx, e.x, e.y, 2.6, team);
    } else if (e.status.frosted > 0) {
      triggerThermalShatter(ctx, e, team);
    } else if (e.status.wet > 0) {
      e.status.wet = 0;
      spawnSteam(ctx, e.x, e.y);
    } else {
      e.status.burning = Math.max(e.status.burning, 3.8);
    }
  } else if (el === 'frost') {
    if (e.status.burning > 0) {
      // Symmetric Thermal Shatter: Frost hitting Burning explodes just like Fire hitting Frosted!
      e.status.burning = 0;
      triggerThermalShatter(ctx, e, team);
    } else if (e.status.wet > 0 || isTileWet(ctx.tiles, e.x, e.y)) {
      e.status.frosted = Math.max(e.status.frosted, 5.5);
      if (!e.isBoss && e.status.rooted <= 0) {
        e.status.rooted = 1.1;
        ctx.onReactionDiscovered?.('frozen');
        ctx.texts.push({ x: e.x, y: e.y - 0.85, text: 'FROZEN!', color: '#96e8ff', life: 0.75, maxLife: 0.75, scale: 0.96 });
      }
    } else {
      e.status.frosted = Math.max(e.status.frosted, 3.5);
    }
  } else if (el === 'lightning') {
    const inSteamOrWater = ctx.hazards.some((h) => (h.kind === 'water' || h.kind === 'steam') && dist(e.x, e.y, h.x, h.y) <= h.radius + 0.5);
    if (e.status.wet > 0 || isTileWet(ctx.tiles, e.x, e.y) || inSteamOrWater) {
      triggerArcLightning(ctx, e.x, e.y, 3.8, team);
    } else {
      e.status.shocked = Math.max(e.status.shocked, 1.4);
    }
  }
}

export function tickStatuses(st: StatusEffects, dt: number): { burnTick: boolean; bleedTick: boolean } {
  const prevBurn = Math.floor(st.burning * 2);
  const prevBleed = Math.floor(st.bleeding * 2);
  st.wet = Math.max(0, st.wet - dt);
  st.oiled = Math.max(0, st.oiled - dt);
  st.burning = Math.max(0, st.burning - dt);
  st.frosted = Math.max(0, st.frosted - dt);
  st.shocked = Math.max(0, st.shocked - dt);
  st.bleeding = Math.max(0, st.bleeding - dt);
  st.rooted = Math.max(0, st.rooted - dt);
  return {
    burnTick: st.burning > 0 && Math.floor(st.burning * 2) !== prevBurn,
    bleedTick: st.bleeding > 0 && Math.floor(st.bleeding * 2) !== prevBleed,
  };
}

export function updateHazards(ctx: ChemistryContext, dt: number): void {
  for (let i = ctx.hazards.length - 1; i >= 0; i--) {
    const h = ctx.hazards[i];
    h.life -= dt;
    if (h.life <= 0) {
      ctx.hazards.splice(i, 1);
      continue;
    }

    // Visual ambiance particles
    if (Math.random() < (h.kind === 'fire' ? 0.45 : h.kind === 'steam' ? 0.35 : 0.15)) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * h.radius;
      const col =
        h.kind === 'fire'
          ? Math.random() > 0.4
            ? '#ff9c2a'
            : '#ffe27a'
          : h.kind === 'frost'
            ? '#b0dbf5'
            : h.kind === 'steam'
              ? '#dce6ee'
              : h.kind === 'thorns'
                ? '#668f52'
                : '#362d38';
      ctx.particles.push({
        x: h.x + Math.cos(a) * r,
        y: h.y + Math.sin(a) * r,
        z: 2,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        vz: h.kind === 'fire' || h.kind === 'steam' ? 14 + Math.random() * 10 : 4,
        size: h.kind === 'steam' ? 4 : 2,
        color: col,
        alpha: h.kind === 'steam' ? 0.45 : 0.9,
        life: 0.45,
        maxLife: 0.45,
        emissive: h.kind === 'fire' || h.kind === 'frost',
      });
    }

    h.tickTimer -= dt;
    if (h.tickTimer > 0) continue;
    h.tickTimer = 0.35;

    for (const e of ctx.enemies) {
      if (e.hp <= 0) continue;
      if (h.team !== -1 && e.team === h.team) continue;
      if (dist(h.x, h.y, e.x, e.y) <= h.radius + e.radius) {
        if (h.kind === 'fire') {
          ctx.damageEnemy(e, 7, 4, 'fire', 0, 0, h.team, false);
        } else if (h.kind === 'oil') {
          e.status.oiled = Math.max(e.status.oiled, 5);
        } else if (h.kind === 'frost') {
          applyElementToEntity(ctx, e, 'frost', h.team);
        } else if (h.kind === 'thorns') {
          e.status.rooted = Math.max(e.status.rooted, 1.4);
          e.status.bleeding = Math.max(e.status.bleeding, 2.5);
          ctx.damageEnemy(e, 6, 6, 'none', 0, 0, h.team, true);
        } else if (h.kind === 'water') {
          applyElementToEntity(ctx, e, 'water', h.team);
        } else if (h.kind === 'steam' && e.status.burning > 0) {
          e.status.burning = 0;
        }
      }
    }

    // Hazards genuinely threaten players too — while Steam Clouds grant a tactical SMOKE-VEIL ambush window!
    for (const p of ctx.players) {
      if (p.hp <= 0 || p.state === 'downed') continue;
      if (h.kind === 'steam' && dist(h.x, h.y, p.x, p.y) <= h.radius + 0.45) {
        p.shadowChargeTimer = Math.max(p.shadowChargeTimer ?? 0, 0.75);
        continue;
      }
      if (p.state === 'dash' || p.invulnTimer > 0) continue;
      if (h.team !== -1 && p.team === h.team) continue;
      if (dist(h.x, h.y, p.x, p.y) <= h.radius + 0.35) {
        if (h.kind === 'fire') {
          ctx.damagePlayer(p, 7, 'fire', true);
        } else if (h.kind === 'frost') {
          ctx.damagePlayer(p, 4, 'frost', true);
          p.stamina = Math.max(0, p.stamina - 8);
        } else if (h.kind === 'thorns') {
          ctx.damagePlayer(p, 5, 'none', true);
        }
      }
    }

    // Fire gently spreads onto dry autumn leaf-litter grass!
    if (h.kind === 'fire' && h.life > 2.2 && ctx.hazards.length < 48 && Math.random() < 0.08) {
      const a = Math.random() * Math.PI * 2;
      const nx = h.x + Math.cos(a) * 1.4;
      const ny = h.y + Math.sin(a) * 1.4;
      const tx = Math.floor(nx);
      const ty = Math.floor(ny);
      if (tx > 2 && ty > 2 && tx < WORLD_SIZE - 2 && ty < WORLD_SIZE - 2) {
        const t = ctx.tiles[ty * WORLD_SIZE + tx];
        if (t === 'autumn') {
          spawnHazard(ctx, nx, ny, 1.0, 'fire', 2.6, h.team);
        }
      }
    }
  }
}
