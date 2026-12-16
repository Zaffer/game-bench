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
  dayPhase: number;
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
  private fireflies: Array<{ x: number; y: number; phase: number; speed: number }> = [];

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

    for (let i = 0; i < 44; i++) {
      this.ambientLeaves.push({
        x: Math.random() * 640,
        y: Math.random() * 360,
        vx: -10 - Math.random() * 14,
        vy: 12 + Math.random() * 14,
        color: i % 3 === 0 ? '#f7be45' : i % 3 === 1 ? '#e6872e' : '#bf5724',
        size: i % 4 === 0 ? 2 : 1,
      });
    }
    for (let i = 0; i < 18; i++) {
      this.fireflies.push({
        x: Math.random() * 640,
        y: Math.random() * 360,
        phase: Math.random() * Math.PI * 2,
        speed: 0.9 + Math.random() * 1.4,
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

    const targetH = mode === 'wide' ? 320 : mode === 'crisp' ? 240 : cssH < 520 ? 235 : 270;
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

  worldToScreenCss(wx: number, wy: number, camX: number, camY: number, zOffset = 0): { x: number; y: number } {
    const iso = worldToIso(wx, wy);
    const camIso = worldToIso(camX, camY);
    const vx = Math.round(iso.x - camIso.x + this.vw * 0.5);
    const vy = Math.round(iso.y - camIso.y + this.vh * 0.5 - zOffset);
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (vx / this.vw) * rect.width,
      y: (vy / this.vh) * rect.height,
    };
  }

  private drawContactShadow(ctx: CanvasRenderingContext2D, sx: number, sy: number, rx: number, ry: number): void {
    ctx.save();
    ctx.fillStyle = 'rgba(12, 8, 18, 0.44)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 1, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  render(st: RenderState): void {
    if (!this.atlas.ready || !this.atlas.diffuse) return;
    const sctx = this.sceneCtx;
    const ectx = this.emCtx;
    const { vw, vh } = this;

    const camIso = worldToIso(st.cameraX, st.cameraY);
    const ox = Math.round(vw * 0.5 - camIso.x + st.shakeX);
    const oy = Math.round(vh * 0.5 - camIso.y + st.shakeY);

    sctx.fillStyle = '#120e17';
    sctx.fillRect(0, 0, vw, vh);
    ectx.clearRect(0, 0, vw, vh);

    const lights: LightSource[] = [];
    const animFrame3 = Math.floor(st.time * 4) % 3;
    const animFrame2 = Math.floor(st.time * 4.5) % 2;

    // 1. Frustum-culled Isometric Terrain Pass + Soft Autotile Border Transitions!
    const centerTileX = Math.floor(st.cameraX);
    const centerTileY = Math.floor(st.cameraY);
    const radius = Math.max(Math.ceil(vw / TILE_W), Math.ceil(vh / TILE_H)) + 8;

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

        // Organic Border Transition Trim (eliminates harsh jagged diamond seams!)
        this.drawTileEdgeTransitions(sctx, st.tiles, tx, ty, kind, isoX, isoY, st.time);

        if (kind === 'magma' || kind === 'mire') {
          this.drawEmissive(ectx, spName, isoX, isoY);
          if (kind === 'magma' && (tx + ty) % 3 === 0) {
            lights.push({ sx: isoX, sy: isoY, radius: 36, color: '#ff6d1f', intensity: 0.48 });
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
      const fade = Math.min(1, h.life / Math.min(1, h.maxLife));
      sctx.save();
      sctx.globalAlpha = fade * (h.kind === 'steam' ? 0.52 : 0.68);
      sctx.fillStyle =
        h.kind === 'fire'
          ? '#e85f1c'
          : h.kind === 'oil'
            ? '#1b141a'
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
      if (h.kind === 'fire') {
        sctx.fillStyle = '#ffe27a';
        sctx.globalAlpha = fade * 0.45;
        sctx.beginPath();
        sctx.ellipse(sx, sy, rx * 0.55, ry * 0.55, 0, 0, Math.PI * 2);
        sctx.fill();
      } else if (h.kind === 'oil') {
        sctx.strokeStyle = '#483b54';
        sctx.lineWidth = 1;
        sctx.stroke();
      }
      sctx.restore();
      if (h.kind === 'fire') lights.push({ sx, sy, radius: rx + 28, color: '#ff8a24', intensity: 0.72 });
      else if (h.kind === 'frost') lights.push({ sx, sy, radius: rx + 18, color: '#8ad8ff', intensity: 0.42 });
    }

    // 3. Accurate Directional Combat Telegraphs (Wedges, Charge Lanes, Sniper Glints, AoE Rings!)
    for (const e of st.enemies) {
      if (e.hp <= 0 || e.aiState !== 'windup') continue;
      const pulse = 0.5 + 0.35 * Math.sin(st.time * 30);
      if (e.attackType === 'aoe' || e.attackType === 'heal') {
        const p = worldToIso(e.telegraphX, e.telegraphY);
        const sx = Math.round(p.x + ox);
        const sy = Math.round(p.y + oy);
        const rx = Math.round(e.telegraphRadius * 14);
        const ry = Math.round(e.telegraphRadius * 7);
        sctx.save();
        sctx.strokeStyle = e.attackType === 'heal' ? '#d482ff' : '#ff5247';
        sctx.fillStyle = e.attackType === 'heal' ? 'rgba(196,94,240,0.24)' : `rgba(255,82,71,${pulse * 0.36})`;
        sctx.lineWidth = 1;
        sctx.beginPath();
        sctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
        sctx.fill();
        sctx.stroke();
        // Expanding inner danger progress ring!
        const prog = clamp(1 - e.stateTimer / 0.85, 0.1, 1);
        sctx.strokeStyle = '#ffe27a';
        sctx.beginPath();
        sctx.ellipse(sx, sy, rx * prog, ry * prog, 0, 0, Math.PI * 2);
        sctx.stroke();
        sctx.restore();
      } else if (e.attackType === 'ranged') {
        const p0 = worldToIso(e.x, e.y);
        const p1 = worldToIso(e.x + Math.cos(e.telegraphAngle) * 8.0, e.y + Math.sin(e.telegraphAngle) * 8.0);
        sctx.save();
        sctx.strokeStyle = `rgba(255, 224, 125, ${pulse})`;
        sctx.setLineDash([4, 3]);
        sctx.beginPath();
        sctx.moveTo(Math.round(p0.x + ox), Math.round(p0.y + oy - 12));
        sctx.lineTo(Math.round(p1.x + ox), Math.round(p1.y + oy - 12));
        sctx.stroke();
        sctx.restore();
      } else if (e.attackType === 'charge') {
        // Directional charge corridor lane!
        const p0 = worldToIso(e.x, e.y);
        const p1 = worldToIso(e.x + Math.cos(e.telegraphAngle) * 5.8, e.y + Math.sin(e.telegraphAngle) * 5.8);
        sctx.save();
        sctx.strokeStyle = `rgba(255, 110, 56, ${pulse + 0.15})`;
        sctx.lineWidth = 14;
        sctx.lineCap = 'round';
        sctx.globalAlpha = 0.34;
        sctx.beginPath();
        sctx.moveTo(Math.round(p0.x + ox), Math.round(p0.y + oy));
        sctx.lineTo(Math.round(p1.x + ox), Math.round(p1.y + oy));
        sctx.stroke();
        sctx.globalAlpha = 0.85;
        sctx.lineWidth = 1;
        sctx.strokeStyle = '#ffe27a';
        sctx.setLineDash([3, 3]);
        sctx.stroke();
        sctx.restore();
      } else {
        // Accurate directional melee cleave wedge!
        const p = worldToIso(e.x, e.y);
        const sx = Math.round(p.x + ox);
        const sy = Math.round(p.y + oy);
        const halfArc = e.attackType === 'heavy' ? 1.15 : 0.85;
        sctx.save();
        sctx.fillStyle = `rgba(255, 82, 64, ${pulse * 0.34})`;
        sctx.strokeStyle = `rgba(255, 198, 92, ${pulse + 0.15})`;
        sctx.lineWidth = 1;
        sctx.beginPath();
        sctx.moveTo(sx, sy);
        const steps = 8;
        for (let k = 0; k <= steps; k++) {
          const a = e.telegraphAngle - halfArc + (halfArc * 2 * k) / steps;
          const pt = worldToIso(e.x + Math.cos(a) * e.telegraphRadius, e.y + Math.sin(a) * e.telegraphRadius);
          sctx.lineTo(Math.round(pt.x + ox), Math.round(pt.y + oy));
        }
        sctx.closePath();
        sctx.fill();
        sctx.stroke();
        sctx.restore();
      }
    }

    // 4. Collect Y-Sorted Entities & Props (ALL with grounded contact shadows!)
    const isOnScreen = (sx: number, sy: number, pad = 76) =>
      sx >= -pad && sx <= vw + pad && sy >= -pad && sy <= vh + pad;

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
          this.drawContactShadow(c, sx, sy, 6, 3);
          this.drawSprite(c, sp, sx, sy);
          if (pl.growth >= 1) this.drawEmissive(em, sp, sx, sy);
        },
      });
    }

    for (const dn of st.defenseNodes) {
      const p = worldToIso(dn.x, dn.y);
      const sx = Math.round(p.x + ox);
      const sy = Math.round(p.y + oy);
      if (!isOnScreen(sx, sy, 48)) continue;
      if (!dn.kind) {
        sctx.save();
        sctx.strokeStyle = 'rgba(245, 206, 91, 0.42)';
        sctx.setLineDash([2, 2]);
        sctx.beginPath();
        sctx.ellipse(sx, sy, 10, 5, 0, 0, Math.PI * 2);
        sctx.stroke();
        sctx.restore();
      } else {
        const sp = `def_${dn.kind}`;
        if (dn.kind === 'flametower') lights.push({ sx, sy: sy - 20, radius: 54, color: '#ff9630', intensity: 0.72 });
        if (dn.kind === 'frostward') lights.push({ sx, sy: sy - 20, radius: 46, color: '#7cc9f5', intensity: 0.55 });
        if (dn.kind === 'healshrine') lights.push({ sx, sy: sy - 16, radius: 50, color: '#93ba6a', intensity: 0.55 });
        drawList.push({
          depth: dn.x + dn.y,
          draw: (c, em) => {
            this.drawContactShadow(c, sx, sy, 13, 6);
            this.drawSprite(c, sp, sx, sy);
            this.drawEmissive(em, sp, sx, sy);
            // Show structure HP bar when damaged!
            if (dn.hp < dn.maxHp && dn.hp > 0) {
              c.fillStyle = '#120e17';
              c.fillRect(sx - 11, sy - 42, 22, 4);
              c.fillStyle = '#f5ce5b';
              c.fillRect(sx - 10, sy - 41, Math.max(1, Math.round((dn.hp / dn.maxHp) * 20)), 2);
            }
          },
        });
      }
    }

    for (const pr of st.props) {
      const p = worldToIso(pr.x, pr.y);
      const sx = Math.round(p.x + ox);
      const sy = Math.round(p.y + oy);
      if (!isOnScreen(sx, sy, 84)) continue;
      const sp = propSpriteName(pr.kind, animFrame3, animFrame2);
      if (pr.kind === 'hearth') {
        lights.push({ sx, sy: sy - 16, radius: 112 + Math.sin(st.time * 7) * 5, color: '#ff9b38', intensity: 0.95 });
      } else if (pr.kind === 'brazier_on') {
        lights.push({ sx, sy: sy - 14, radius: 58 + Math.sin(st.time * 9 + pr.x) * 3, color: '#ff9c2a', intensity: 0.72 });
      } else if (pr.kind === 'cottage') {
        lights.push({ sx: sx + 8, sy: sy - 12, radius: 46, color: '#ffc966', intensity: 0.55 });
      } else if (pr.kind === 'obelisk') {
        lights.push({ sx, sy: sy - 24, radius: 58, color: '#bf5ced', intensity: 0.65 });
      } else if (pr.kind === 'lorestone') {
        lights.push({ sx, sy: sy - 14, radius: 34, color: '#7cc9f5', intensity: 0.45 });
      }
      const shadowR = pr.kind === 'cottage' || pr.kind === 'hearth' ? 24 : pr.kind.startsWith('birch') || pr.kind === 'pine' ? 15 : 9;
      drawList.push({
        depth: pr.x + pr.y,
        draw: (c, em) => {
          this.drawContactShadow(c, sx, sy, shadowR, Math.round(shadowR * 0.44));
          // Subtle wind sway on birch trees!
          const sway = pr.kind.startsWith('birch') ? Math.round(Math.sin(st.time * 1.8 + pr.x) * 0.7) : 0;
          this.drawSprite(c, sp, sx + sway, sy);
          this.drawEmissive(em, sp, sx + sway, sy);
        },
      });
    }

    for (const l of st.loots) {
      const p = worldToIso(l.x, l.y);
      const sx = Math.round(p.x + ox);
      const sy = Math.round(p.y + oy);
      const bob = Math.round(Math.sin(st.time * 6 + l.x) * 2);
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
          this.drawContactShadow(c, sx, sy, 4, 2);
          c.fillStyle = '#120e17';
          c.fillRect(sx - 3, sy - 7 + bob, 6, 6);
          c.fillStyle = col;
          c.fillRect(sx - 2, sy - 6 + bob, 4, 4);
          em.fillStyle = col;
          em.fillRect(sx - 2, sy - 6 + bob, 4, 4);
        },
      });
    }

    for (const npc of st.npcs) {
      const p = worldToIso(npc.x, npc.y);
      const sx = Math.round(p.x + ox);
      const sy = Math.round(p.y + oy);
      if (!isOnScreen(sx, sy, 48)) continue;
      const sp = `npc_${npc.sprite}_${animFrame2}`;
      drawList.push({
        depth: npc.x + npc.y,
        draw: (c, em) => {
          this.drawContactShadow(c, sx, sy, 8, 4);
          this.drawSprite(c, sp, sx, sy);
          this.drawEmissive(em, sp, sx, sy);
          if (st.players[0] && dist(st.players[0].x, st.players[0].y, npc.x, npc.y) < 6) {
            c.font = 'bold 6px monospace';
            c.textAlign = 'center';
            c.fillStyle = '#120e17';
            c.fillText(npc.name, sx + 1, sy - 39);
            c.fillStyle = '#ffe07d';
            c.fillText(npc.name, sx, sy - 40);
          }
        },
      });
    }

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
        lights.push({ sx, sy: sy - 8, radius: pet.species === 'owl' ? 50 : 30, color: '#ffb54c', intensity: 0.52 });
      }
      drawList.push({
        depth: pet.x + pet.y,
        draw: (c, em) => {
          this.drawContactShadow(c, sx, sy, 7, 3);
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

    for (const pl of st.players) {
      const p = worldToIso(pl.x, pl.y);
      const sx = Math.round(p.x + ox);
      const sy = Math.round(p.y + oy);
      const facing = worldDirToFacing4(pl.facingX, pl.facingY);
      const pose = playerPoseName(pl);
      const sp = `hero${pl.slot % 4}_${facing}_${pose}`;

      lights.push({
        sx,
        sy: sy - 12,
        radius: pl.state === 'downed' ? 30 : 72,
        color: pl.bladeOil === 'frost' ? '#8ad8ff' : pl.bladeOil === 'lightning' ? '#b8f0ff' : '#ffb454',
        intensity: pl.state === 'downed' ? 0.42 : 0.74,
      });

      drawList.push({
        depth: pl.x + pl.y,
        draw: (c, em) => {
          this.drawContactShadow(c, sx, sy, 8, 4);
          if (st.players.length > 1) {
            c.save();
            c.strokeStyle = ['#eb6c75', '#7db0eb', '#93ba6a', '#f5ce5b'][pl.slot % 4];
            c.globalAlpha = 0.75;
            c.beginPath();
            c.ellipse(sx, sy + 1, 10, 5, 0, 0, Math.PI * 2);
            c.stroke();
            c.restore();
          }
          if (pl.state === 'downed') {
            c.save();
            c.globalAlpha = 0.55;
            this.drawSprite(c, sp, sx, sy + 5);
            c.restore();
            c.fillStyle = '#120e17';
            c.fillRect(sx - 10, sy - 28, 20, 4);
            c.fillStyle = '#ffe27a';
            c.fillRect(sx - 9, sy - 27, Math.round(18 * pl.reviveProgress), 2);
          } else {
            this.drawSprite(c, sp, sx, sy, pl.hurtFlash > 0);
            this.drawEmissive(em, sp, sx, sy);
          }
          if (pl.state === 'parry') {
            c.save();
            c.strokeStyle = '#ffe27a';
            c.lineWidth = 1.5;
            c.beginPath();
            c.ellipse(sx, sy - 15, 13, 15, 0, 0, Math.PI * 2);
            c.stroke();
            c.restore();
          }
        },
      });
    }

    for (const e of st.enemies) {
      if (e.hp <= 0) continue;
      const p = worldToIso(e.x, e.y);
      const sx = Math.round(p.x + ox);
      const sy = Math.round(p.y + oy);
      if (!isOnScreen(sx, sy, 90)) continue;
      const side = e.facingX - e.facingY >= 0 ? 'r' : 'l';
      const ef = Math.floor(e.animTime * (e.aiState === 'windup' ? 9 : 4.5)) % 2;
      const sp = enemySpriteName(e.kind, side, ef);
      if (e.isBoss) {
        lights.push({
          sx,
          sy: sy - 24,
          radius: 78,
          color: e.kind === 'boss_revenant' ? '#7cc9f5' : e.kind === 'boss_matriarch' ? '#8cd962' : '#ff7a2b',
          intensity: e.phase === 2 ? 0.88 : 0.58,
        });
      }
      const shR = e.isBoss ? 21 : e.kind === 'brute' ? 13 : 8;
      drawList.push({
        depth: e.x + e.y,
        draw: (c, em) => {
          this.drawContactShadow(c, sx, sy, shR, Math.round(shR * 0.44));
          this.drawSprite(c, sp, sx, sy, e.hurtFlash > 0);
          this.drawEmissive(em, sp, sx, sy);
          const topY = sy - (e.isBoss ? 60 : e.kind === 'brute' ? 46 : 38);
          if (e.aiState === 'staggered') {
            c.fillStyle = '#ffe27a';
            c.font = 'bold 6px monospace';
            c.textAlign = 'center';
            c.fillText('★ STAGGER', sx, topY - 5);
          }
          if (!e.isBoss && (e.hp < e.maxHp || e.isPvpBot)) {
            const bw = e.isPvpBot ? 26 : 18;
            c.fillStyle = '#120e17';
            c.fillRect(sx - bw / 2 - 1, topY - 1, bw + 2, 4);
            c.fillStyle = e.status.frosted > 0 ? '#7cc9f5' : e.status.burning > 0 ? '#ff9c2a' : '#d94854';
            c.fillRect(sx - bw / 2, topY, Math.max(1, Math.round((e.hp / e.maxHp) * bw)), 2);
          }
        },
      });
    }

    drawList.sort((a, b) => a.depth - b.depth);
    for (let i = 0; i < drawList.length; i++) drawList[i].draw(sctx, ectx);

    // 5. Tapered Multi-Layered Smeared Sword Crescents (Hades / Hyper Light Drifter style!)
    for (const sl of st.slashes) {
      const p = worldToIso(sl.x, sl.y);
      const sx = Math.round(p.x + ox);
      const sy = Math.round(p.y + oy - 13);
      const vx = Math.cos(sl.angle);
      const vy = Math.sin(sl.angle);
      const isoAng = Math.atan2((vx + vy) * 0.5, vx - vy);
      const alpha = clamp(sl.life / sl.maxLife, 0, 1);
      const outerR = sl.radius * 13.5;
      const innerR = outerR * (0.58 + (1 - alpha) * 0.25);
      const startA = isoAng - sl.arc * 0.48;
      const endA = isoAng + sl.arc * 0.48;

      const drawCrescent = (c: CanvasRenderingContext2D, col: string, al: number, rOut: number, rIn: number) => {
        c.save();
        c.globalAlpha = al;
        c.fillStyle = col;
        c.beginPath();
        c.arc(sx, sy, rOut, startA, endA);
        c.arc(sx, sy, rIn, endA, startA, true);
        c.closePath();
        c.fill();
        c.restore();
      };

      drawCrescent(sctx, sl.color, alpha * 0.65, outerR, innerR);
      drawCrescent(sctx, '#fff8e2', alpha * 0.92, outerR, outerR - Math.max(2, (outerR - innerR) * 0.38));
      drawCrescent(ectx, sl.color, alpha * 0.85, outerR, innerR);
    }

    // 6. Crisp Glowing Projectiles with velocity trails
    for (const pr of st.projectiles) {
      const p = worldToIso(pr.x, pr.y);
      const prev = worldToIso(pr.x - pr.vx * 0.04, pr.y - pr.vy * 0.04);
      const sx = Math.round(p.x + ox);
      const sy = Math.round(p.y + oy - 12);
      sctx.save();
      sctx.strokeStyle = pr.color;
      sctx.lineWidth = 2;
      sctx.beginPath();
      sctx.moveTo(Math.round(prev.x + ox), Math.round(prev.y + oy - 12));
      sctx.lineTo(sx, sy);
      sctx.stroke();
      sctx.fillStyle = '#ffffff';
      sctx.fillRect(sx - 2, sy - 2, 4, 4);
      ectx.fillStyle = pr.color;
      ectx.fillRect(sx - 3, sy - 3, 6, 6);
      sctx.restore();
      lights.push({ sx, sy, radius: 24, color: pr.color, intensity: 0.52 });
    }

    // 7. Particles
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

    // 8. Atmospheric Weather + Dusk Fireflies
    this.renderWeather(sctx, ectx, st);

    // 9. Dynamic Lighting & Atmospheric Vignette
    this.renderLightingPass(sctx, ectx, st, lights);

    // 10. Diegetic Horizon Smoke Cues
    this.renderHorizonSmokeCues(sctx, st, ox, oy);

    // 11. Floating Combat Numbers
    for (const ft of st.texts) {
      const p = worldToIso(ft.x, ft.y);
      const sx = Math.round(p.x + ox);
      const sy = Math.round(p.y + oy - 26 - (1 - ft.life / ft.maxLife) * 14);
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

    // 12. Blit Nearest-Neighbor to Display Canvas
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.drawImage(this.sceneCanvas, 0, 0, vw, vh, 0, 0, this.canvas.width, this.canvas.height);
  }

  private drawTileEdgeTransitions(
    ctx: CanvasRenderingContext2D,
    tiles: TileKind[],
    tx: number,
    ty: number,
    kind: TileKind,
    isoX: number,
    isoY: number,
    time: number
  ): void {
    // Soften jagged transitions along cobble curbs, shorelines, and grass-to-road edges!
    const get = (x: number, y: number): TileKind =>
      x < 0 || y < 0 || x >= WORLD_SIZE || y >= WORLD_SIZE ? kind : tiles[y * WORLD_SIZE + x];

    const nN = get(tx, ty - 1);
    const nW = get(tx - 1, ty);
    const nS = get(tx, ty + 1);
    const nE = get(tx + 1, ty);

    // Water & Mire animated shoreline foam along land borders!
    if (kind === 'water' || kind === 'mire') {
      const foam = kind === 'water' ? 'rgba(182, 234, 248, 0.55)' : 'rgba(167, 217, 98, 0.42)';
      const wave = Math.sin(time * 3 + tx + ty) > 0 ? 1 : 0;
      ctx.strokeStyle = foam;
      ctx.lineWidth = 1;
      if (nN !== kind && nN !== 'bridge') {
        ctx.beginPath();
        ctx.moveTo(isoX, isoY - 7 + wave);
        ctx.lineTo(isoX + 14, isoY + wave);
        ctx.stroke();
      }
      if (nW !== kind && nW !== 'bridge') {
        ctx.beginPath();
        ctx.moveTo(isoX, isoY - 7 + wave);
        ctx.lineTo(isoX - 14, isoY + wave);
        ctx.stroke();
      }
      return;
    }

    // Stone curb trim separating cobble/barrow plazas from grass/road!
    if (kind === 'cobble' || kind === 'barrow') {
      ctx.strokeStyle = 'rgba(215, 209, 214, 0.35)';
      ctx.lineWidth = 1;
      if (nN !== kind) {
        ctx.beginPath();
        ctx.moveTo(isoX, isoY - 8);
        ctx.lineTo(isoX + 16, isoY);
        ctx.stroke();
      }
      if (nW !== kind) {
        ctx.beginPath();
        ctx.moveTo(isoX, isoY - 8);
        ctx.lineTo(isoX - 16, isoY);
        ctx.stroke();
      }
      if (nS !== kind) {
        ctx.strokeStyle = 'rgba(26, 43, 32, 0.45)';
        ctx.beginPath();
        ctx.moveTo(isoX - 15, isoY);
        ctx.lineTo(isoX, isoY + 8);
        ctx.stroke();
      }
      if (nE !== kind) {
        ctx.strokeStyle = 'rgba(26, 43, 32, 0.45)';
        ctx.beginPath();
        ctx.moveTo(isoX + 15, isoY);
        ctx.lineTo(isoX, isoY + 8);
        ctx.stroke();
      }
      return;
    }

    // Organic grass/autumn overhang tufts softening dirt roads & mud borders!
    if (kind === 'road' || kind === 'mud') {
      if (nN === 'grass' || nN === 'autumn') {
        ctx.fillStyle = nN === 'autumn' ? '#bf5724' : '#426942';
        ctx.fillRect(isoX + 3, isoY - 6, 3, 2);
        ctx.fillRect(isoX + 9, isoY - 3, 2, 2);
      }
      if (nW === 'grass' || nW === 'autumn') {
        ctx.fillStyle = nW === 'autumn' ? '#bf5724' : '#426942';
        ctx.fillRect(isoX - 6, isoY - 6, 3, 2);
        ctx.fillRect(isoX - 11, isoY - 3, 2, 2);
      }
    }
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

  private renderWeather(sctx: CanvasRenderingContext2D, ectx: CanvasRenderingContext2D, st: RenderState): void {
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
        if (lf.size > 1) {
          ectx.fillStyle = '#ff9c2a';
          ectx.fillRect(Math.round(lf.x), Math.round(lf.y), lf.size, lf.size);
        }
      } else {
        sctx.fillStyle = lf.color;
        sctx.fillRect(Math.round(lf.x + Math.sin(st.time * 2 + lf.y * 0.1) * 3), Math.round(lf.y), lf.size + 1, lf.size);
      }
    }

    // Gentle golden fireflies in clear/misty biomes!
    if (st.weather === 'clear' || st.weather === 'mist') {
      for (const ff of this.fireflies) {
        const fx = (ff.x + Math.sin(st.time * ff.speed + ff.phase) * 18 + vw) % vw;
        const fy = (ff.y + Math.cos(st.time * ff.speed * 0.7 + ff.phase) * 12 + vh) % vh;
        const glow = Math.sin(st.time * 3 + ff.phase) * 0.5 + 0.5;
        if (glow > 0.35) {
          ectx.fillStyle = st.weather === 'mist' ? '#b0dbf5' : '#ffe27a';
          ectx.fillRect(Math.round(fx), Math.round(fy), 2, 2);
        }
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

    const duskWave = Math.sin(st.dayPhase * Math.PI * 2 - Math.PI * 0.5) * 0.5 + 0.5;
    const inKiln = dist(st.cameraX, st.cameraY, 106, 88) < 25;
    const inBarrow = dist(st.cameraX, st.cameraY, 24, 102) < 22;
    const darkness = st.story.siegeActive
      ? 0.52
      : inKiln
        ? 0.54
        : inBarrow
          ? 0.45
          : lerp(0.48, 0.14, duskWave);

    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, vw, vh);
    lctx.fillStyle = inKiln
      ? `rgba(38, 16, 26, ${darkness})`
      : st.story.siegeActive
        ? `rgba(34, 15, 38, ${darkness})`
        : `rgba(18, 16, 36, ${darkness})`;
    lctx.fillRect(0, 0, vw, vh);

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

    sctx.save();
    sctx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      const g = sctx.createRadialGradient(l.sx, l.sy, 2, l.sx, l.sy, l.radius * 0.72);
      g.addColorStop(0, hexAlpha(l.color, l.intensity * 0.22));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      sctx.fillStyle = g;
      sctx.fillRect(l.sx - l.radius, l.sy - l.radius, l.radius * 2, l.radius * 2);
    }
    sctx.globalAlpha = 0.88;
    sctx.drawImage(this.emCanvas, 0, 0);
    sctx.restore();

    // Subtle atmospheric corner vignette framing the hearth world!
    const vig = sctx.createRadialGradient(vw * 0.5, vh * 0.5, vh * 0.36, vw * 0.5, vh * 0.5, vw * 0.68);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(10,7,14,0.34)');
    sctx.fillStyle = vig;
    sctx.fillRect(0, 0, vw, vh);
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

      const dx = sx - vw * 0.5;
      const dy = sy - vh * 0.5;
      const len = Math.hypot(dx, dy) || 1;
      const px = clamp(vw * 0.5 + (dx / len) * (vw * 0.44), 14, vw - 14);
      const py = clamp(vh * 0.5 + (dy / len) * (vh * 0.4), 18, vh - 18);
      sctx.save();
      sctx.globalAlpha = 0.62 + Math.sin(st.time * 3 + lm.x) * 0.2;
      sctx.fillStyle = '#120e17';
      sctx.fillRect(Math.round(px - 3), Math.round(py - 3), 6, 6);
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
