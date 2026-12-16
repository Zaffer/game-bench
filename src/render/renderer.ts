import { TILE_H, TILE_W, WORLD_SIZE } from '../config';
import { clamp, dist, lerp, worldDirToFacing4, worldToIso } from '../core/math';
import type {
  DefenseNode,
  EnemyEntity,
  FarmPlot,
  FloatingText,
  LootDrop,
  NPCEntity,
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
import type { WorldLandmark } from '../world/worldGen';
import type { SpriteAtlas } from './atlas';

export interface RenderState {
  time: number;
  dayPhase: number; // 0..1 (0.25 noon, 0.72 dusk, 0.9 midnight)
  weather: 'clear' | 'mist' | 'rain' | 'ash';
  tiles: TileKind[];
  tileVariant: Uint8Array;
  props: WorldProp[];
  npcs: NPCEntity[];
  farmPlots: FarmPlot[];
  defenseNodes: DefenseNode[];
  players: PlayerEntity[];
  enemies: EnemyEntity[];
  pets: PetEntity[];
  projectiles: Projectile[];
  hazards: SurfaceHazard[];
  particles: Particle[];
  slashes: SlashArcVfx[];
  texts: FloatingText[];
  loots: LootDrop[];
  landmarks: WorldLandmark[];
  story: StoryState;
  cameraX: number;
  cameraY: number;
  cameraZoom: number;
  shakeX: number;
  shakeY: number;
  interactPrompt: { x: number; y: number; text: string } | null;
}

interface DrawItem {
  depth: number;
  draw: (ctx: CanvasRenderingContext2D, emCtx: CanvasRenderingContext2D) => void;
}

interface LightSource {
  sx: number;
  sy: number;
  radius: number;
  color: string;
  intensity: number;
}

export class IsoRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sceneCanvas: HTMLCanvasElement;
  private sceneCtx: CanvasRenderingContext2D;
  private emCanvas: HTMLCanvasElement;
  private emCtx: CanvasRenderingContext2D;
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private atlas: SpriteAtlas;

  vw = 480;
  vh = 270;
  scale = 2;
  private ambientLeaves: Array<{ x: number; y: number; vx: number; vy: number; color: string; size: number }> = [];

  constructor(canvas: HTMLCanvasElement, atlas: SpriteAtlas) {
    this.canvas = canvas;
    const c = canvas.getContext('2d', { alpha: false });
    if (!c) throw new Error('Canvas2D context unavailable');
    this.ctx = c;
    this.atlas = atlas;

    this.sceneCanvas = document.createElement('canvas');
    this.sceneCtx = this.sceneCanvas.getContext('2d', { alpha: false })!;
    this.emCanvas = document.createElement('canvas');
    this.emCtx = this.emCanvas.getContext('2d')!;
    this.lightCanvas = document.createElement('canvas');
    this.lightCtx = this.lightCanvas.getContext('2d')!;

    for (let i = 0; i < 42; i++) {
      this.ambientLeaves.push({
        x: Math.random() * 640,
        y: Math.random() * 360,
        vx: -10 - Math.random() * 14,
        vy: 12 + Math.random() * 14,
        color: i % 3 === 0 ? '#f7be45' : i % 3 === 1 ? '#e6872e' : '#bf5724',
        size: i % 4 === 0 ? 2 : 1,
      });
    }
    this.resize('auto');
  }

  resize(mode: 'auto' | 'crisp' | 'wide'): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cssW = Math.max(320, window.innerWidth);
    const cssH = Math.max(240, window.innerHeight);
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);

    // Smart pixel-scale selection across Mobile, 1280x720, Ultrawide, and 4K TV!
    // Keeps crisp pixel art while expanding panoramic view on ultrawide monitors without stretching.
    const targetH = mode === 'wide' ? 320 : mode === 'crisp' ? 240 : cssH < 520 ? 230 : 270;
    this.scale = Math.max(1, Math.round(this.canvas.height / targetH));
    this.vw = Math.max(240, Math.ceil(this.canvas.width / this.scale));
    this.vh = Math.max(180, Math.ceil(this.canvas.height / this.scale));

    for (const buf of [this.sceneCanvas, this.emCanvas, this.lightCanvas]) {
      buf.width = this.vw;
      buf.height = this.vh;
    }
    this.sceneCtx.imageSmoothingEnabled = false;
    this.emCtx.imageSmoothingEnabled = false;
    this.ctx.imageSmoothingEnabled = false;
  }

  worldToScreenCss(wx: number, wy: number, camX: number, camY: number): { x: number; y: number } {
    const iso = worldToIso(wx, wy);
    const camIso = worldToIso(camX, camY);
    const vx = Math.round(iso.x - camIso.x + this.vw * 0.5);
    const vy = Math.round(iso.y - camIso.y + this.vh * 0.5);
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (vx / this.vw) * rect.width,
      y: (vy / this.vh) * rect.height,
    };
  }

  render(st: RenderState): void {
    if (!this.atlas.ready || !this.atlas.diffuse) return;
    const sctx = this.sceneCtx;
    const ectx = this.emCtx;
    const { vw, vh } = this;

    // Integer-snapped camera in isometric virtual pixel space (zero pixel swimming!)
    const camIso = worldToIso(st.cameraX, st.cameraY);
    const ox = Math.round(vw * 0.5 - camIso.x + st.shakeX);
    const oy = Math.round(vh * 0.5 - camIso.y + st.shakeY);

    sctx.fillStyle = '#120e17';
    sctx.fillRect(0, 0, vw, vh);
    ectx.clearRect(0, 0, vw, vh);

    const lights: LightSource[] = [];
    const animFrame3 = Math.floor(st.time * 4) % 3;
    const animFrame2 = Math.floor(st.time * 4.5) % 2;

    // 1. Frustum-culled Isometric Terrain Tile Pass
    const centerTileX = Math.floor(st.cameraX);
    const centerTileY = Math.floor(st.cameraY);
    const spanX = Math.ceil(vw / TILE_W) + 8;
    const spanY = Math.ceil(vh / TILE_H) + 8;
    const radius = Math.max(spanX, spanY);

    const minX = clamp(centerTileX - radius, 0, WORLD_SIZE - 1);
    const maxX = clamp(centerTileX + radius, 0, WORLD_SIZE - 1);
    const minY = clamp(centerTileY - radius, 0, WORLD_SIZE - 1);
    const maxY = clamp(centerTileY + radius, 0, WORLD_SIZE - 1);

    const drawList: DrawItem[] = [];

    for (let ty = minY; ty <= maxY; ty++) {
      for (let tx = minX; tx <= maxX; tx++) {
        const isoX = Math.round((tx - ty) * (TILE_W * 0.5) + ox);
        const isoY = Math.round((tx + ty) * (TILE_H * 0.5) + oy);
        if (isoX < -TILE_W || isoX > vw + TILE_W || isoY < -TILE_H * 2 || isoY > vh + TILE_H * 2) continue;

        const idx = ty * WORLD_SIZE + tx;
        const kind = st.tiles[idx];
        const variant = st.tileVariant[idx];

        if (kind === 'wall' || kind === 'palisade') {
          const spName = kind === 'wall' ? 'tile_wall' : 'tile_palisade';
          drawList.push({
            depth: tx + ty + 0.5,
            draw: (c) => this.drawSprite(c, spName, isoX, isoY + 4),
          });
          continue;
        }

        const spName = tileSpriteName(kind, variant, animFrame3);
        this.drawSprite(sctx, spName, isoX, isoY);
        if (kind === 'magma' || kind === 'mire') {
          this.drawEmissive(ectx, spName, isoX, isoY);
          if (kind === 'magma' && (tx + ty) % 3 === 0) {
            lights.push({ sx: isoX, sy: isoY, radius: 34, color: '#ff6d1f', intensity: 0.45 });
          }
        }
      }
    }

    // 2. Ground Surface Hazards (Fire, Oil, Water, Frost, Thorns, Steam)
    for (const h of st.hazards) {
      const p = worldToIso(h.x, h.y);
      const sx = Math.round(p.x + ox);
      const sy = Math.round(p.y + oy);
      if (sx < -64 || sx > vw + 64 || sy < -64 || sy > vh + 64) continue;
      const rx = Math.round(h.radius * 14);
      const ry = Math.round(h.radius * 7);
      sctx.save();
      sctx.globalAlpha = Math.min(0.8, h.life / Math.min(1, h.maxLife)) * 0.65;
      sctx.fillStyle =
        h.kind === 'fire'
          ? '#e85f1c'
          : h.kind === 'oil'
            ? '#1d151c'
            : h.kind === 'frost'
              ? '#6ca1c9'
              : h.kind === 'thorns'
                ? '#2d4a34'
                : h.kind === 'steam'
                  ? '#dce6ee'
                  : '#2a6385';
      sctx.beginPath();
      sctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
      sctx.fill();
      sctx.restore();
      if (h.kind === 'fire') {
        lights.push({ sx, sy, radius: rx + 26, color: '#ff8a24', intensity: 0.7 });
      } else if (h.kind === 'frost') {
        lights.push({ sx, sy, radius: rx + 18, color: '#8ad8ff', intensity: 0.4 });
      }
    }

    // 3. Tactical Enemy Attack Telegraphs (clear readable ground cues for reaction combat!)
    for (const e of st.enemies) {
      if (e.hp <= 0 || e.aiState !== 'windup') continue;
      const pulse = 0.45 + 0.35 * Math.sin(st.time * 28);
      if (e.attackType === 'aoe' || e.attackType === 'heal') {
        const p = worldToIso(e.telegraphX, e.telegraphY);
        const sx = Math.round(p.x + ox);
        const sy = Math.round(p.y + oy);
        const rx = Math.round(e.telegraphRadius * 14);
        const ry = Math.round(e.telegraphRadius * 7);
        sctx.save();
        sctx.strokeStyle = e.attackType === 'heal' ? '#d482ff' : '#ff5247';
        sctx.fillStyle = e.attackType === 'heal' ? 'rgba(196,94,240,0.22)' : `rgba(255,82,71,${pulse * 0.36})`;
        sctx.lineWidth = 1;
        sctx.beginPath();
        sctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
        sctx.fill();
        sctx.stroke();
        sctx.restore();
      } else if (e.attackType === 'ranged') {
        const p0 = worldToIso(e.x, e.y);
        const p1 = worldToIso(
          e.x + Math.cos(e.telegraphAngle) * 7.5,
          e.y + Math.sin(e.telegraphAngle) * 7.5
        );
        sctx.save();
        sctx.strokeStyle = `rgba(255, 224, 125, ${pulse})`;
        sctx.setLineDash([3, 3]);
        sctx.beginPath();
        sctx.moveTo(Math.round(p0.x + ox), Math.round(p0.y + oy - 12));
        sctx.lineTo(Math.round(p1.x + ox), Math.round(p1.y + oy - 12));
        sctx.stroke();
        sctx.restore();
      } else {
        const p = worldToIso(e.x, e.y);
        const sx = Math.round(p.x + ox);
        const sy = Math.round(p.y + oy);
        const rx = Math.round(e.telegraphRadius * 13);
        const ry = Math.round(e.telegraphRadius * 6.5);
        sctx.save();
        sctx.strokeStyle = `rgba(255, 110, 72, ${pulse + 0.2})`;
        sctx.fillStyle = `rgba(255, 82, 71, ${pulse * 0.25})`;
        sctx.beginPath();
        sctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
        sctx.fill();
        sctx.stroke();
        sctx.restore();
      }
    }

    // 4. Collect Y-Sorted Entities & Props
    const isOnScreen = (sx: number, sy: number, pad = 72) =>
      sx >= -pad && sx <= vw + pad && sy >= -pad && sy <= vh + pad;

    // Farm Plots Crops
    for (const pl of st.farmPlots) {
      if (!pl.crop) continue;
      const p = worldToIso(pl.x, pl.y);
      const sx = Math.round(p.x + ox);
      const sy = Math.round(p.y + oy);
      if (!isOnScreen(sx, sy, 32)) continue;
      const sp = pl.growth >= 1 ? `crop_${pl.crop}` : 'crop_seed';
      drawList.push({
        depth: pl.x + pl.y,
        draw: (c, em) => {
          this.drawSprite(c, sp, sx, sy);
          if (pl.growth >= 1) this.drawEmissive(em, sp, sx, sy);
        },
      });
    }

    // Tactical Defense Nodes (empty build pad OR active defense structure!)
    for (const dn of st.defenseNodes) {
      const p = worldToIso(dn.x, dn.y);
      const sx = Math.round(p.x + ox);
      const sy = Math.round(p.y + oy);
      if (!isOnScreen(sx, sy, 48)) continue;
      if (!dn.kind) {
        sctx.save();
        sctx.strokeStyle = 'rgba(245, 206, 91, 0.45)';
        sctx.setLineDash([2, 2]);
        sctx.beginPath();
        sctx.ellipse(sx, sy, 10, 5, 0, 0, Math.PI * 2);
        sctx.stroke();
        sctx.restore();
      } else {
        const sp = `def_${dn.kind}`;
        if (dn.kind === 'flametower') lights.push({ sx, sy: sy - 20, radius: 52, color: '#ff9630', intensity: 0.72 });
        if (dn.kind === 'frostward') lights.push({ sx, sy: sy - 20, radius: 44, color: '#7cc9f5', intensity: 0.55 });
        if (dn.kind === 'healshrine') lights.push({ sx, sy: sy - 16, radius: 48, color: '#93ba6a', intensity: 0.55 });
        drawList.push({
          depth: dn.x + dn.y,
          draw: (c, em) => {
            this.drawSprite(c, sp, sx, sy);
            this.drawEmissive(em, sp, sx, sy);
          },
        });
      }
    }

    // World Props
    for (const pr of st.props) {
      const p = worldToIso(pr.x, pr.y);
      const sx = Math.round(p.x + ox);
      const sy = Math.round(p.y + oy);
      if (!isOnScreen(sx, sy, 80)) continue;
      const sp = propSpriteName(pr.kind, animFrame3, animFrame2);
      if (pr.kind === 'hearth') {
        lights.push({
          sx,
          sy: sy - 16,
          radius: 105 + Math.sin(st.time * 7) * 5,
          color: '#ff9b38',
          intensity: 0.95,
        });
      } else if (pr.kind === 'brazier_on') {
        lights.push({
          sx,
          sy: sy - 14,
          radius: 56 + Math.sin(st.time * 9 + pr.x) * 3,
          color: '#ff9c2a',
          intensity: 0.72,
        });
      } else if (pr.kind === 'cottage') {
        lights.push({ sx: sx + 8, sy: sy - 12, radius: 42, color: '#ffc966', intensity: 0.5 });
      } else if (pr.kind === 'obelisk') {
        lights.push({ sx, sy: sy - 24, radius: 54, color: '#bf5ced', intensity: 0.65 });
      }
      drawList.push({
        depth: pr.x + pr.y,
        draw: (c, em) => {
          this.drawSprite(c, sp, sx, sy);
          this.drawEmissive(em, sp, sx, sy);
        },
      });
    }

    // Loot Drops (glowing pickup orbs)
    for (const l of st.loots) {
      const p = worldToIso(l.x, l.y);
      const sx = Math.round(p.x + ox);
      const sy = Math.round(p.y + oy + Math.sin(st.time * 6 + l.x) * 2);
      if (!isOnScreen(sx, sy, 24)) continue;
      const col =
        l.kind === 'rune'
          ? '#d482ff'
          : l.kind === 'card'
            ? '#7cc9f5'
            : l.kind === 'potion'
              ? '#eb5e6b'
              : l.kind === 'ember'
                ? '#ffae3b'
                : '#dfd9e2';
      drawList.push({
        depth: l.x + l.y,
        draw: (c, em) => {
          c.fillStyle = '#120e17';
          c.fillRect(sx - 3, sy - 6, 6, 6);
          c.fillStyle = col;
          c.fillRect(sx - 2, sy - 5, 4, 4);
          em.fillStyle = col;
          em.fillRect(sx - 2, sy - 5, 4, 4);
        },
      });
    }

    // NPCs
    for (const npc of st.npcs) {
      const p = worldToIso(npc.x, npc.y);
      const sx = Math.round(p.x + ox);
      const sy = Math.round(p.y + oy);
      if (!isOnScreen(sx, sy, 48)) continue;
      const sp = `npc_${npc.sprite}_${animFrame2}`;
      drawList.push({
        depth: npc.x + npc.y,
        draw: (c, em) => {
          this.drawSprite(c, sp, sx, sy);
          this.drawEmissive(em, sp, sx, sy);
          // Subtle diegetic name tag when close
          if (st.players[0] && dist(st.players[0].x, st.players[0].y, npc.x, npc.y) < 5.5) {
            c.font = 'bold 6px monospace';
            c.textAlign = 'center';
            c.fillStyle = '#120e17';
            c.fillText(npc.name, sx + 1, sy - 37);
            c.fillStyle = '#ffe07d';
            c.fillText(npc.name, sx, sy - 38);
          }
        },
      });
    }

    // Hearth-Kin Companion Pets!
    for (const pet of st.pets) {
      if (!pet.unlocked || (!pet.active && !pet.stationedAtBase)) continue;
      const p = worldToIso(pet.x, pet.y);
      const sx = Math.round(p.x + ox);
      const sy = Math.round(p.y + oy);
      if (!isOnScreen(sx, sy, 36)) continue;
      const side = pet.facingX >= 0 ? 'r' : 'l';
      const pf = Math.floor(pet.animTime * 5) % 2;
      const sp = `pet_${pet.species}${pet.evolved ? '_apex' : ''}_${side}_${pf}`;
      if (pet.species === 'owl' || pet.species === 'fox') {
        lights.push({ sx, sy: sy - 8, radius: pet.species === 'owl' ? 46 : 28, color: '#ffb54c', intensity: 0.5 });
      }
      drawList.push({
        depth: pet.x + pet.y,
        draw: (c, em) => {
          this.drawSprite(c, sp, sx, sy);
          this.drawEmissive(em, sp, sx, sy);
          if (pet.moodIcon === 'heart') {
            c.fillStyle = '#ff7da0';
            c.font = 'bold 7px monospace';
            c.textAlign = 'center';
            c.fillText('♥', sx, sy - 23 - Math.sin(st.time * 6) * 2);
          } else if (pet.moodIcon === 'sleep') {
            c.fillStyle = '#b0dbf5';
            c.font = '6px monospace';
            c.textAlign = 'center';
            c.fillText('zZz', sx + 4, sy - 21 - Math.sin(st.time * 2) * 2);
          }
        },
      });
    }

    // Players (up to 4 co-op wardens!)
    for (const pl of st.players) {
      const p = worldToIso(pl.x, pl.y);
      const sx = Math.round(p.x + ox);
      const sy = Math.round(p.y + oy);
      const facing = worldDirToFacing4(pl.facingX, pl.facingY);
      const pose = playerPoseName(pl);
      const sp = `hero${pl.slot % 4}_${facing}_${pose}`;

      // Warm belt hearth-lantern light!
      lights.push({
        sx,
        sy: sy - 12,
        radius: pl.state === 'downed' ? 28 : 66,
        color: pl.bladeOil === 'frost' ? '#8ad8ff' : pl.bladeOil === 'lightning' ? '#b8f0ff' : '#ffb454',
        intensity: pl.state === 'downed' ? 0.4 : 0.72,
      });

      drawList.push({
        depth: pl.x + pl.y,
        draw: (c, em) => {
          // Subtle player ring in co-op/PvP so everyone tracks their hero effortlessly!
          if (st.players.length > 1) {
            c.save();
            c.strokeStyle = ['#eb6c75', '#7db0eb', '#93ba6a', '#f5ce5b'][pl.slot % 4];
            c.globalAlpha = 0.7;
            c.beginPath();
            c.ellipse(sx, sy + 1, 9, 4.5, 0, 0, Math.PI * 2);
            c.stroke();
            c.restore();
          }
          if (pl.state === 'downed') {
            c.save();
            c.globalAlpha = 0.55;
            this.drawSprite(c, sp, sx, sy + 5);
            c.restore();
            // Revive progress ring
            c.fillStyle = '#120e17';
            c.fillRect(sx - 10, sy - 26, 20, 4);
            c.fillStyle = '#ffe27a';
            c.fillRect(sx - 9, sy - 25, Math.round(18 * pl.reviveProgress), 2);
          } else {
            this.drawSprite(c, sp, sx, sy, pl.hurtFlash > 0);
            this.drawEmissive(em, sp, sx, sy);
          }
          if (pl.state === 'parry') {
            c.strokeStyle = '#ffe27a';
            c.beginPath();
            c.ellipse(sx, sy - 14, 12, 14, 0, 0, Math.PI * 2);
            c.stroke();
          }
        },
      });
    }

    // Enemies & Multi-Phase Bosses
    for (const e of st.enemies) {
      if (e.hp <= 0) continue;
      const p = worldToIso(e.x, e.y);
      const sx = Math.round(p.x + ox);
      const sy = Math.round(p.y + oy);
      if (!isOnScreen(sx, sy, 84)) continue;
      const side = e.facingX - e.facingY >= 0 ? 'r' : 'l';
      const ef = Math.floor(e.animTime * (e.aiState === 'windup' ? 9 : 4.5)) % 2;
      const sp = enemySpriteName(e.kind, side, ef);
      if (e.isBoss) {
        lights.push({
          sx,
          sy: sy - 22,
          radius: 72,
          color: e.kind === 'boss_revenant' ? '#7cc9f5' : e.kind === 'boss_matriarch' ? '#8cd962' : '#ff7a2b',
          intensity: e.phase === 2 ? 0.85 : 0.55,
        });
      }
      drawList.push({
        depth: e.x + e.y,
        draw: (c, em) => {
          this.drawSprite(c, sp, sx, sy, e.hurtFlash > 0);
          this.drawEmissive(em, sp, sx, sy);
          // Status badges (burning, frosted, oiled, shocked, staggered)
          const topY = sy - (e.isBoss ? 56 : 36);
          if (e.aiState === 'staggered') {
            c.fillStyle = '#ffe27a';
            c.font = 'bold 6px monospace';
            c.textAlign = 'center';
            c.fillText('★ STAGGER', sx, topY - 6);
          }
          // Compact diegetic HP bar (shown only when damaged or boss/pvpBot)
          if (!e.isBoss && (e.hp < e.maxHp || e.isPvpBot)) {
            const bw = e.isPvpBot ? 24 : 18;
            c.fillStyle = '#120e17';
            c.fillRect(sx - bw / 2 - 1, topY - 1, bw + 2, 4);
            c.fillStyle = e.status.frosted > 0 ? '#7cc9f5' : e.status.burning > 0 ? '#ff9c2a' : '#d94854';
            c.fillRect(sx - bw / 2, topY, Math.max(1, Math.round((e.hp / e.maxHp) * bw)), 2);
          }
        },
      });
    }

    // Execute Depth-Sorted Draw Pass!
    drawList.sort((a, b) => a.depth - b.depth);
    for (let i = 0; i < drawList.length; i++) {
      drawList[i].draw(sctx, ectx);
    }

    // 5. Crisp Slash Arc VFX & Projectiles
    for (const sl of st.slashes) {
      const p = worldToIso(sl.x, sl.y);
      const sx = Math.round(p.x + ox);
      const sy = Math.round(p.y + oy - 12);
      // Map world angle to iso angle
      const vx = Math.cos(sl.angle);
      const vy = Math.sin(sl.angle);
      const isoAng = Math.atan2((vx + vy) * 0.5, vx - vy);
      sctx.save();
      sctx.globalAlpha = sl.life / sl.maxLife;
      sctx.strokeStyle = sl.color;
      sctx.lineWidth = 3;
      sctx.beginPath();
      sctx.arc(sx, sy, sl.radius * 12, isoAng - sl.arc * 0.45, isoAng + sl.arc * 0.45);
      sctx.stroke();
      ectx.save();
      ectx.globalAlpha = sl.life / sl.maxLife;
      ectx.strokeStyle = sl.color;
      ectx.lineWidth = 2;
      ectx.beginPath();
      ectx.arc(sx, sy, sl.radius * 12, isoAng - sl.arc * 0.45, isoAng + sl.arc * 0.45);
      ectx.stroke();
      ectx.restore();
      sctx.restore();
    }

    for (const pr of st.projectiles) {
      const p = worldToIso(pr.x, pr.y);
      const sx = Math.round(p.x + ox);
      const sy = Math.round(p.y + oy - 12);
      sctx.fillStyle = '#ffffff';
      sctx.fillRect(sx - 2, sy - 2, 4, 4);
      sctx.fillStyle = pr.color;
      sctx.fillRect(sx - 3, sy - 1, 6, 2);
      ectx.fillStyle = pr.color;
      ectx.fillRect(sx - 3, sy - 3, 6, 6);
      lights.push({ sx, sy, radius: 22, color: pr.color, intensity: 0.5 });
    }

    // 6. Particles (Embers, Sparks, Splash, Pet Hearts)
    for (const pt of st.particles) {
      const p = worldToIso(pt.x, pt.y);
      const sx = Math.round(p.x + ox);
      const sy = Math.round(p.y + oy - pt.z);
      if (!isOnScreen(sx, sy, 16)) continue;
      const a = clamp((pt.life / pt.maxLife) * pt.alpha, 0, 1);
      sctx.globalAlpha = a;
      sctx.fillStyle = pt.color;
      sctx.fillRect(sx, sy, pt.size, pt.size);
      if (pt.emissive) {
        ectx.globalAlpha = a;
        ectx.fillStyle = pt.color;
        ectx.fillRect(sx, sy, pt.size, pt.size);
      }
    }
    sctx.globalAlpha = 1;
    ectx.globalAlpha = 1;

    // 7. Atmospheric Autumn Leaves / Rain / Ash-Storm Particles
    this.renderWeather(sctx, st);

    // 8. Dynamic Lighting & Day/Dusk/Night Color Grading Pass!
    this.renderLightingPass(sctx, ectx, st, lights);

    // 9. Diegetic Distant Horizon Smoke Pointers (no immersion-breaking GPS arrows!)
    this.renderHorizonSmokeCues(sctx, st, ox, oy);

    // 10. Crisp In-World Floating Combat Numbers & Interact Prompt
    for (const ft of st.texts) {
      const p = worldToIso(ft.x, ft.y);
      const sx = Math.round(p.x + ox);
      const sy = Math.round(p.y + oy - 24 - (1 - ft.life / ft.maxLife) * 14);
      if (!isOnScreen(sx, sy, 48)) continue;
      sctx.save();
      sctx.globalAlpha = clamp((ft.life / ft.maxLife) * 1.4, 0, 1);
      sctx.font = `bold ${Math.round(7 * ft.scale)}px monospace`;
      sctx.textAlign = 'center';
      sctx.fillStyle = '#120e17';
      sctx.fillText(ft.text, sx + 1, sy + 1);
      sctx.fillStyle = ft.color;
      sctx.fillText(ft.text, sx, sy);
      sctx.restore();
    }

    if (st.interactPrompt) {
      const p = worldToIso(st.interactPrompt.x, st.interactPrompt.y);
      const sx = Math.round(p.x + ox);
      const sy = Math.round(p.y + oy - 40);
      const txt = st.interactPrompt.text;
      sctx.font = 'bold 6px monospace';
      const tw = Math.ceil(sctx.measureText(txt).width) + 8;
      sctx.fillStyle = 'rgba(18, 14, 23, 0.88)';
      sctx.fillRect(Math.round(sx - tw / 2), sy - 8, tw, 11);
      sctx.strokeStyle = '#cf982b';
      sctx.lineWidth = 1;
      sctx.strokeRect(Math.round(sx - tw / 2) + 0.5, sy - 7.5, tw - 1, 10);
      sctx.fillStyle = '#fff3cf';
      sctx.textAlign = 'center';
      sctx.fillText(txt, sx, sy);
    }

    // 11. Blit Crisp Nearest-Neighbor Virtual Framebuffer to Display Canvas!
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.drawImage(this.sceneCanvas, 0, 0, vw, vh, 0, 0, this.canvas.width, this.canvas.height);
  }

  private drawSprite(
    ctx: CanvasRenderingContext2D,
    name: string,
    sx: number,
    sy: number,
    whiteFlash = false
  ): void {
    const r = this.atlas.get(name);
    if (!r || !this.atlas.diffuse) return;
    const dx = Math.round(sx - r.ax);
    const dy = Math.round(sy - r.ay);
    ctx.drawImage(this.atlas.diffuse, r.x, r.y, r.w, r.h, dx, dy, r.w, r.h);
    if (whiteFlash) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.65;
      ctx.drawImage(this.atlas.diffuse, r.x, r.y, r.w, r.h, dx, dy, r.w, r.h);
      ctx.restore();
    }
  }

  private drawEmissive(ctx: CanvasRenderingContext2D, name: string, sx: number, sy: number): void {
    const r = this.atlas.get(name);
    if (!r || !this.atlas.emissive) return;
    ctx.drawImage(this.atlas.emissive, r.x, r.y, r.w, r.h, Math.round(sx - r.ax), Math.round(sy - r.ay), r.w, r.h);
  }

  private renderWeather(sctx: CanvasRenderingContext2D, st: RenderState): void {
    const { vw, vh } = this;
    for (const lf of this.ambientLeaves) {
      const speedMult = st.weather === 'rain' ? 4.2 : st.weather === 'ash' ? 1.8 : 1.0;
      lf.x += lf.vx * 0.016 * speedMult;
      lf.y += lf.vy * 0.016 * speedMult;
      if (lf.x < -8) lf.x = vw + 8;
      if (lf.y > vh + 8) {
        lf.y = -8;
        lf.x = Math.random() * vw;
      }
      if (st.weather === 'rain') {
        sctx.fillStyle = 'rgba(150, 209, 227, 0.45)';
        sctx.fillRect(Math.round(lf.x), Math.round(lf.y), 1, 5);
      } else if (st.weather === 'ash') {
        sctx.fillStyle = lf.size > 1 ? '#ff9c2a' : '#877f91';
        sctx.fillRect(Math.round(lf.x), Math.round(lf.y), lf.size, lf.size);
      } else {
        // Golden drifting autumn birch leaves!
        sctx.fillStyle = lf.color;
        sctx.fillRect(Math.round(lf.x + Math.sin(st.time * 2 + lf.y * 0.1) * 3), Math.round(lf.y), lf.size + 1, lf.size);
      }
    }
  }

  private renderLightingPass(
    sctx: CanvasRenderingContext2D,
    ectx: CanvasRenderingContext2D,
    st: RenderState,
    lights: LightSource[]
  ): void {
    const { vw, vh } = this;
    const lctx = this.lightCtx;

    // Ambient twilight curve: warm golden noon -> amber dusk -> moody indigo night (never pitch black!)
    const duskWave = Math.sin(st.dayPhase * Math.PI * 2 - Math.PI * 0.5) * 0.5 + 0.5; // 0 night, 1 day
    const inKiln = dist(st.cameraX, st.cameraY, 106, 88) < 25;
    const inBarrow = dist(st.cameraX, st.cameraY, 24, 102) < 22;
    const darkness = st.story.siegeActive
      ? 0.54
      : inKiln
        ? 0.56
        : inBarrow
          ? 0.48
          : lerp(0.52, 0.14, duskWave);

    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, vw, vh);
    // Cool indigo night shadow vs warm volcanic twilight
    lctx.fillStyle = inKiln
      ? `rgba(38, 16, 26, ${darkness})`
      : st.story.siegeActive
        ? `rgba(34, 15, 38, ${darkness})`
        : `rgba(18, 16, 36, ${darkness})`;
    lctx.fillRect(0, 0, vw, vh);

    // Carve warm quantized light halos out of ambient shadow!
    lctx.globalCompositeOperation = 'destination-out';
    for (const l of lights) {
      const g = lctx.createRadialGradient(l.sx, l.sy, l.radius * 0.12, l.sx, l.sy, l.radius);
      g.addColorStop(0, `rgba(255,255,255,${l.intensity})`);
      g.addColorStop(0.55, `rgba(255,255,255,${l.intensity * 0.55})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      lctx.fillStyle = g;
      lctx.fillRect(l.sx - l.radius, l.sy - l.radius, l.radius * 2, l.radius * 2);
    }

    sctx.drawImage(this.lightCanvas, 0, 0);

    // Subtle warm colored light tint + glowing emissive sprites!
    sctx.save();
    sctx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      const g = sctx.createRadialGradient(l.sx, l.sy, 2, l.sx, l.sy, l.radius * 0.72);
      g.addColorStop(0, hexAlpha(l.color, l.intensity * 0.22));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      sctx.fillStyle = g;
      sctx.fillRect(l.sx - l.radius, l.sy - l.radius, l.radius * 2, l.radius * 2);
    }
    sctx.globalAlpha = 0.85;
    sctx.drawImage(this.emCanvas, 0, 0);
    sctx.restore();
  }

  private renderHorizonSmokeCues(sctx: CanvasRenderingContext2D, st: RenderState, ox: number, oy: number): void {
    const { vw, vh } = this;
    for (const lm of st.landmarks) {
      if (!lm.smokeColor || lm.id === 'oakhaven') continue;
      if (lm.id === 'mill' && st.story.millPurified) continue;
      if (lm.id === 'thornwatch' && st.story.thornwatchReclaimed) continue;
      if (lm.id === 'barrow' && st.story.barrowUnlocked) continue;
      if (lm.id === 'kiln' && st.story.vesperDefeated) continue;

      const iso = worldToIso(lm.x, lm.y);
      const sx = iso.x + ox;
      const sy = iso.y + oy;
      if (sx >= 16 && sx <= vw - 16 && sy >= 16 && sy <= vh - 16) continue;

      // Subtle wisp of colored smoke at screen edge indicating distant landmark direction!
      const dx = sx - vw * 0.5;
      const dy = sy - vh * 0.5;
      const len = Math.hypot(dx, dy) || 1;
      const px = clamp(vw * 0.5 + (dx / len) * (vw * 0.44), 14, vw - 14);
      const py = clamp(vh * 0.5 + (dy / len) * (vh * 0.41), 16, vh - 16);
      sctx.save();
      sctx.globalAlpha = 0.55 + Math.sin(st.time * 3 + lm.x) * 0.2;
      sctx.fillStyle = lm.smokeColor;
      sctx.fillRect(Math.round(px - 2), Math.round(py - 2), 4, 4);
      sctx.fillRect(Math.round(px - 1), Math.round(py - 5), 2, 2);
      sctx.restore();
    }
  }
}

function tileSpriteName(kind: TileKind, variant: number, f3: number): string {
  switch (kind) {
    case 'grass':
      return `tile_grass_${variant % 4}`;
    case 'autumn':
      return `tile_autumn_${variant % 3}`;
    case 'road':
      return `tile_road_${variant % 2}`;
    case 'cobble':
      return 'tile_cobble_0';
    case 'soil_dry':
      return 'tile_soil_dry';
    case 'soil_wet':
      return 'tile_soil_wet';
    case 'water':
      return `tile_water_${f3}`;
    case 'mire':
      return `tile_mire_${f3}`;
    case 'mud':
      return 'tile_mud_0';
    case 'crag':
      return 'tile_crag_0';
    case 'barrow':
      return 'tile_barrow_0';
    case 'basalt':
      return 'tile_basalt_0';
    case 'magma':
      return `tile_magma_${f3}`;
    case 'bridge':
      return 'tile_bridge_0';
    default:
      return 'tile_grass_0';
  }
}

function propSpriteName(kind: WorldProp['kind'], f3: number, f2: number): string {
  if (kind === 'hearth') return `prop_hearth_${f3}`;
  if (kind === 'brazier_on') return `prop_brazier_on_${f2}`;
  if (kind === 'birch0') return 'prop_birch_0';
  if (kind === 'birch1') return 'prop_birch_1';
  return `prop_${kind}`;
}

function playerPoseName(p: PlayerEntity): string {
  if (p.state === 'dash') return 'dash';
  if (p.state === 'parry') return 'guard';
  if (p.state === 'attack' || p.state === 'skill') return p.attackHitApplied ? 'atk1' : 'atk0';
  if (p.state === 'move') return `run${Math.floor(p.animTime * 9) % 4}`;
  return `idle${Math.floor(p.animTime * 2.5) % 2}`;
}

function enemySpriteName(kind: EnemyEntity['kind'], side: 'l' | 'r', f: number): string {
  if (kind === 'stag') return `wildlife_stag_${side}_${f}`;
  if (kind.startsWith('boss_')) return `${kind}_${side}_${f}`;
  return `enemy_${kind}_${side}_${f}`;
}

function hexAlpha(hex: string, a: number): string {
  const s = hex.startsWith('#') ? hex.slice(1) : hex;
  const r = parseInt(s.slice(0, 2), 16) || 255;
  const g = parseInt(s.slice(2, 4), 16) || 200;
  const b = parseInt(s.slice(4, 6), 16) || 120;
  return `rgba(${r},${g},${b},${clamp(a, 0, 1).toFixed(3)})`;
}
