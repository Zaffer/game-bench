import { TILE_H, TILE_W, WORLD_SIZE } from '../config';
import { clamp, dist, lerp, worldDirToFacing4, worldToIso } from '../core/math';
import { DEFENSES } from '../entities/homestead';
import type {
  DefenseNode,
  EnemyEntity,
  FarmPlot,
  FloatingText,
  LightningArcVfx,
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
  weather: 'clear' | 'mist' | 'rain' | 'ash' | 'gust';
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
  lightningArcs?: LightningArcVfx[];
  texts: FloatingText[];
  loots: LootDrop[];
  landmarks: WorldLandmark[];
  story: StoryState;
  pvpActive: boolean;
  hideWorldOverlays: boolean;
  hasActiveToast?: boolean;
  colorblindMode?: boolean;
  reducedFlash?: boolean;
  decals?: Array<{ x: number; y: number; kind: 'scorch' | 'frost'; life: number; maxLife: number }>;
  activeRiftMutators?: string[];
  weaponUpgrades?: Record<string, number>;
  hearthLevel?: number;
  uniqueCardCount?: number;
  readLoreTags?: Set<string>;
  interactPillScreen?: { x: number; y: number } | null;
  alpha?: number;
  currentBiome: string;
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
  private maskStamp: HTMLCanvasElement;
  private lightStampCache = new Map<string, HTMLCanvasElement>();
  private vignetteCanvas: HTMLCanvasElement;
  private vignetteW = 0;
  private vignetteH = 0;

  vw = 480;
  vh = 270;
  private baseVw = 480;
  private baseVh = 270;
  scale = 2;
  private ambientLeaves: Array<{ x: number; y: number; vx: number; vy: number; color: string; size: number }> = [];
  private fireflies: Array<{ x: number; y: number; phase: number; speed: number }> = [];
  private lastWeatherTime = 0;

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
    this.maskStamp = this.buildRadialStamp('#ffffff', true);
    this.vignetteCanvas = document.createElement('canvas');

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

    const aspect = this.canvas.width / this.canvas.height;
    if (aspect < 0.85) {
      // Portrait Mobile: strictly preserve 1:1 square pixels (ZERO horizontal aspect stretching!) with generous tactical FOV!
      this.baseVw = mode === 'wide' ? 300 : mode === 'crisp' ? 244 : 268;
      this.baseVh = Math.round(this.baseVw / aspect);
      this.scale = Math.max(1, this.canvas.width / this.baseVw);
    } else {
      const targetH = mode === 'wide' ? 320 : mode === 'crisp' ? 240 : cssH < 520 ? 235 : 270;
      this.scale = Math.max(1, Math.round(this.canvas.height / targetH));
      this.baseVh = Math.max(180, Math.round(this.canvas.height / this.scale));
      this.baseVw = Math.max(240, Math.round(this.baseVh * aspect));
    }
    this.vw = this.baseVw;
    this.vh = this.baseVh;

    // Pre-allocate offscreen buffers at max zoom-out (0.80x) ONCE on resize — ZERO mid-combat GPU texture reallocations!
    const maxVw = Math.ceil(this.baseVw / 0.8);
    const maxVh = Math.ceil(this.baseVh / 0.8);
    for (const buf of [this.sceneCanvas, this.emCanvas, this.lightCanvas]) {
      buf.width = maxVw;
      buf.height = maxVh;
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

  private drawPixelRing(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    fillCol: string | null,
    strokeCol: string | null,
    dash = false
  ): void {
    if (rx < 2 || ry < 1) return;
    if (fillCol) {
      ctx.fillStyle = fillCol;
      for (let dy = -ry; dy <= ry; dy += 2) {
        const span = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry + 0.01))));
        if (span > 0) ctx.fillRect(cx - span, cy + dy, span * 2, 2);
      }
    }
    if (strokeCol) {
      ctx.fillStyle = strokeCol;
      const pts = Math.max(16, Math.round((rx + ry) * 1.4));
      for (let i = 0; i < pts; i++) {
        if (dash && (i >> 1) % 2 === 1) continue;
        const a = (Math.PI * 2 * i) / pts;
        ctx.fillRect(Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry), 1, 1);
      }
    }
  }

  private drawContactShadow(ctx: CanvasRenderingContext2D, sx: number, sy: number, rx: number, ry: number): void {
    this.drawPixelRing(ctx, sx, sy + 1, Math.round(rx), Math.max(2, Math.round(ry)), 'rgba(12, 8, 18, 0.44)', null);
  }

  render(st: RenderState): void {
    if (!this.atlas.ready || !this.atlas.diffuse) return;
    // True Borderless Dynamic Co-op & Boss Camera Zoom using pre-allocated buffers (ZERO reallocation hitches!)
    const zoom = clamp(st.cameraZoom || 1, 0.8, 1.0);
    this.vw = Math.min(this.sceneCanvas.width, Math.round(this.baseVw / zoom));
    this.vh = Math.min(this.sceneCanvas.height, Math.round(this.baseVh / zoom));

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
          // Fade foreground walls softly when a Warden or Enemy fights right behind them (Crucible Ring & Thornwatch)!
          let occluding = false;
          for (const pl of st.players) {
            if (pl.x <= tx + 0.6 && pl.y <= ty + 0.6 && tx - pl.x < 2.2 && ty - pl.y < 2.2 && Math.abs((tx - pl.x) - (ty - pl.y)) < 1.6) {
              occluding = true;
              break;
            }
          }
          if (!occluding) {
            for (const en of st.enemies) {
              if (en.hp > 0 && en.x <= tx + 0.6 && en.y <= ty + 0.6 && tx - en.x < 2.1 && ty - en.y < 2.1 && Math.abs((tx - en.x) - (ty - en.y)) < 1.5) {
                occluding = true;
                break;
              }
            }
          }
          drawList.push({
            depth: tx + ty + 1.0,
            draw: (c) => {
              if (occluding) {
                c.save();
                c.globalAlpha = 0.46;
              }
              this.drawSprite(c, spName, isoX, isoY + 4);
              if (occluding) c.restore();
            },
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

    // 2. Persistent Battle Ground Decals (Blaze Scorch Marks & Frost Shatter Cracks!)
    if (st.decals && st.decals.length > 0) {
      for (const dc of st.decals) {
        const p = worldToIso(dc.x, dc.y);
        const sx = Math.round(p.x + ox);
        const sy = Math.round(p.y + oy);
        if (sx < -40 || sx > vw + 40 || sy < -40 || sy > vh + 40) continue;
        const a = clamp((dc.life / dc.maxLife) * 0.65, 0, 0.65);
        sctx.save();
        sctx.globalAlpha = a;
        if (dc.kind === 'scorch') {
          this.drawPixelRing(sctx, sx, sy, 14, 7, '#1a1216', '#3d221c', true);
        } else {
          this.drawPixelRing(sctx, sx, sy, 13, 6, 'rgba(138,216,255,0.22)', '#c5ecff', true);
        }
        sctx.restore();
      }
    }

    // 2b. Ground Surface Hazards (Fire, Oil, Water, Frost, Thorns, Steam)
    for (const h of st.hazards) {
      const p = worldToIso(h.x, h.y);
      const sx = Math.round(p.x + ox);
      const sy = Math.round(p.y + oy);
      if (sx < -64 || sx > vw + 64 || sy < -64 || sy > vh + 64) continue;
      const rx = Math.round(h.radius * 14);
      const ry = Math.round(h.radius * 7);
      const fade = Math.min(1, h.life / Math.min(1, h.maxLife));
      sctx.save();
      sctx.globalAlpha = fade * (h.kind === 'steam' ? 0.48 : h.kind === 'fire' ? 0.44 : 0.62);
      // Crisp Pixel-Art Elemental Ground Hazards (sleek semi-translucent ground beds so hero/boss silhouettes NEVER get buried!)
      const step = 2;
      const baseCol =
        h.kind === 'fire'
          ? '#6e1d10'
          : h.kind === 'oil'
            ? '#1b141a'
            : h.kind === 'frost'
              ? '#5c93bf'
              : h.kind === 'thorns'
                ? '#2d4a34'
                : h.kind === 'steam'
                  ? '#dce6ee'
                  : '#2a6385';
      const hiCol =
        h.kind === 'fire'
          ? '#ff9c2a'
          : h.kind === 'oil'
            ? '#473654'
            : h.kind === 'frost'
              ? '#c5ecff'
              : h.kind === 'thorns'
                ? '#4c7344'
                : h.kind === 'steam'
                  ? '#ffffff'
                  : '#6cb8d4';
      // Pixel-stepped isometric ground bed (wispy translucent vapor for steam — ZERO opaque white ellipses!)
      if (h.kind === 'steam') sctx.globalAlpha = fade * 0.34;
      for (let dy = -ry; dy <= ry; dy += step) {
        if (h.kind === 'steam' && Math.abs(dy) % 4 === 2) continue;
        const span = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / Math.max(1, ry * ry))));
        if (span <= 0) continue;
        const jag = ((Math.abs(dy * 7 + Math.round(h.x * 13)) % 3) - 1) * 2;
        sctx.fillStyle = baseCol;
        sctx.fillRect(sx - span + jag, sy + dy, Math.max(2, span * 2 - jag), step);
      }
      if (h.kind === 'steam') sctx.globalAlpha = fade * 0.56;
      // Animated pixel details per element
      const count = Math.max(4, Math.min(9, Math.round(rx * 0.36)));
      for (let k = 0; k < count; k++) {
        const ang = (k / count) * Math.PI * 2 + (h.x + h.y);
        const rad = ((k * 37) % 100) / 100;
        const px = Math.round(sx + Math.cos(ang) * rx * 0.72 * rad);
        const py = Math.round(sy + Math.sin(ang) * ry * 0.72 * rad);
        if (h.kind === 'fire') {
          // Sleek tapering translucent pixel flame licks + rising ember motes (ZERO opaque yellow blocks!)
          const sway = Math.round(Math.sin(st.time * 13 + k * 2.1) * 1.3);
          const fh = 3 + ((k * 3 + Math.floor(st.time * 10)) % 3);
          sctx.globalAlpha = fade * 0.78;
          sctx.fillStyle = '#c43a1a';
          sctx.fillRect(px - 1, py - 1, 3, 2);
          sctx.fillStyle = '#f57c20';
          sctx.fillRect(px - 1, py - fh, 2, fh);
          sctx.fillStyle = '#ffe67d';
          sctx.fillRect(px + Math.round(sway * 0.5), py - fh - 1, 1, Math.max(1, fh - 1));
          ectx.fillStyle = '#ff9c2a';
          ectx.fillRect(px, py - fh, 1, Math.max(2, fh - 1));
        } else if (h.kind === 'frost') {
          sctx.fillStyle = hiCol;
          sctx.fillRect(px, py - 3, 2, 4);
          sctx.fillRect(px - 1, py - 1, 4, 1);
          ectx.fillStyle = '#b0e6ff';
          ectx.fillRect(px, py - 2, 1, 2);
        } else if (h.kind === 'oil') {
          const bub = Math.floor(st.time * 4 + k) % 3 === 0;
          sctx.fillStyle = bub ? '#6f5285' : hiCol;
          sctx.fillRect(px, py, bub ? 3 : 2, 1);
        } else if (h.kind === 'steam') {
          const rise = Math.round(((st.time * 10 + k * 5) % 10));
          sctx.fillStyle = hiCol;
          sctx.fillRect(px - 2, py - rise, 4, 3);
        } else {
          sctx.fillStyle = hiCol;
          sctx.fillRect(px, py - 2, 2, 3);
        }
      }
      sctx.restore();
      if (h.kind === 'fire') lights.push({ sx, sy, radius: rx + 28, color: '#ff8a24', intensity: 0.72 });
      else if (h.kind === 'frost') lights.push({ sx, sy, radius: rx + 18, color: '#8ad8ff', intensity: 0.42 });
    }

    // 3. Crisp Pixel-Stepped Directional Combat Telegraphs (ZERO anti-aliased vector mixels!)
    const drawPixelRing = (
      cx: number,
      cy: number,
      rx: number,
      ry: number,
      fillCol: string | null,
      strokeCol: string,
      dash = false
    ) => {
      if (rx < 2 || ry < 1) return;
      if (fillCol) {
        sctx.fillStyle = fillCol;
        for (let dy = -ry; dy <= ry; dy += 2) {
          const span = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry + 0.01))));
          if (span > 0) sctx.fillRect(cx - span, cy + dy, span * 2, 2);
        }
      }
      sctx.fillStyle = strokeCol;
      const pts = Math.max(16, Math.round((rx + ry) * 1.4));
      for (let i = 0; i < pts; i++) {
        if (dash && (i >> 1) % 2 === 1) continue;
        const a = (Math.PI * 2 * i) / pts;
        const px = Math.round(cx + Math.cos(a) * rx);
        const py = Math.round(cy + Math.sin(a) * ry);
        sctx.fillRect(px, py, 1, 1);
      }
    };

    for (const e of st.enemies) {
      if (e.hp <= 0) continue;
      // Searing Active Sweeping Molten Furnace Beam (Vesper Phase I & II — raycast-clipped & unmistakably visible!)
      if (e.aiState === 'attack' && e.attackType === 'beam' && (e.beamSweepTimer ?? 0) > 0) {
        const len = e.beamLength ?? 8.4;
        const p0 = worldToIso(e.x, e.y);
        const p1 = worldToIso(e.x + Math.cos(e.telegraphAngle) * len, e.y + Math.sin(e.telegraphAngle) * len);
        const x0 = Math.round(p0.x + ox);
        const y0 = Math.round(p0.y + oy - 12);
        const x1 = Math.round(p1.x + ox);
        const y1 = Math.round(p1.y + oy - 8);
        this.drawPixelLine(sctx, x0, y0, x1, y1, 'rgba(220, 56, 22, 0.78)', 10, false);
        this.drawPixelLine(sctx, x0, y0, x1, y1, '#ff9c2a', 6, false);
        this.drawPixelLine(sctx, x0, y0, x1, y1, '#fff8cf', 2, false);
        this.drawPixelLine(ectx, x0, y0, x1, y1, '#ff9c2a', 6, false);
        this.drawPixelLine(ectx, x0, y0, x1, y1, '#fff8cf', 2, false);
        drawPixelRing(x1, y1, 9, 5, 'rgba(255, 160, 48, 0.75)', '#fff8cf');
        lights.push({ sx: Math.round((x0 + x1) * 0.5), sy: Math.round((y0 + y1) * 0.5), radius: 64, color: '#ff8a24', intensity: 0.9 });
        continue;
      }
      if (e.aiState !== 'windup') continue;
      const pulse = 0.5 + 0.35 * Math.sin(st.time * 30);
      if (e.attackType === 'aoe' || e.attackType === 'heal' || e.attackType === 'burrow') {
        const p = worldToIso(e.telegraphX, e.telegraphY);
        const sx = Math.round(p.x + ox);
        const sy = Math.round(p.y + oy);
        const rx = Math.round(e.telegraphRadius * 14);
        const ry = Math.round(e.telegraphRadius * 7);
        const isBurrow = e.attackType === 'burrow';
        const strokeCol = e.attackType === 'heal' ? '#d482ff' : isBurrow ? '#a7d962' : '#ff5247';
        const fillCol =
          e.attackType === 'heal'
            ? 'rgba(196,94,240,0.22)'
            : isBurrow
              ? `rgba(143, 214, 86, ${(pulse * 0.28).toFixed(2)})`
              : `rgba(255,82,71,${(pulse * 0.3).toFixed(2)})`;
        drawPixelRing(sx, sy, rx, ry, fillCol, strokeCol);
        const prog = clamp(1 - e.stateTimer / 0.85, 0.14, 1);
        drawPixelRing(sx, sy, Math.round(rx * prog), Math.round(ry * prog), null, '#ffe27a');
      } else if (e.attackType === 'frost_ring') {
        // 4 glowing pixel-stepped icy diamond pillar markers forming the Frost-Pillar Prison Ring!
        for (let k = 0; k < 4; k++) {
          const a = (Math.PI * 2 * k) / 4 + 0.4;
          const pt = worldToIso(e.telegraphX + Math.cos(a) * 2.1, e.telegraphY + Math.sin(a) * 2.1);
          drawPixelRing(Math.round(pt.x + ox), Math.round(pt.y + oy), 16, 8, `rgba(138, 216, 255, ${(pulse * 0.34).toFixed(2)})`, '#c5ecff');
        }
      } else if (e.attackType === 'beam') {
        // Blistering molten Furnace Beam corridor preview!
        const p0 = worldToIso(e.x, e.y);
        const p1 = worldToIso(e.x + Math.cos(e.telegraphAngle) * 8.4, e.y + Math.sin(e.telegraphAngle) * 8.4);
        this.drawPixelLine(sctx, Math.round(p0.x + ox), Math.round(p0.y + oy - 8), Math.round(p1.x + ox), Math.round(p1.y + oy - 8), `rgba(255, 110, 32, ${(pulse * 0.52).toFixed(2)})`, 8, false);
        this.drawPixelLine(sctx, Math.round(p0.x + ox), Math.round(p0.y + oy - 8), Math.round(p1.x + ox), Math.round(p1.y + oy - 8), '#fff5b8', 2, true);
      } else if (e.attackType === 'parry_stance') {
        // Unmistakable golden pixel-stepped Counter-Parry halo + star glint over Vaelen / Ser Aldric!
        const p = worldToIso(e.x, e.y);
        const sx = Math.round(p.x + ox);
        const sy = Math.round(p.y + oy - 16);
        drawPixelRing(sx, sy, Math.round(13 + pulse * 3), Math.round(15 + pulse * 2), null, '#ffe27a');
        ectx.fillStyle = '#ffe27a';
        ectx.fillRect(sx - 6, sy - 1, 12, 2);
        ectx.fillRect(sx - 1, sy - 6, 2, 12);
      } else if (e.attackType === 'summon') {
        if (e.kind === 'boss_vesper') {
          // Accurate 3 molten magma vent eruption rings around Vesper's target!
          for (let k = 0; k < 3; k++) {
            const a = (Math.PI * 2 * k) / 3;
            const pt = worldToIso(e.telegraphX + Math.cos(a) * 2.1, e.telegraphY + Math.sin(a) * 2.1);
            drawPixelRing(
              Math.round(pt.x + ox),
              Math.round(pt.y + oy),
              21,
              10,
              `rgba(255, 110, 32, ${(pulse * 0.34).toFixed(2)})`,
              '#ffe27a',
              true
            );
          }
        } else if (e.kind === 'boss_revenant') {
          // Bespoke Shadow-Blink Frost-Violet Vortex around Revenant + pulsing arrival glyph!
          const p0 = worldToIso(e.x, e.y);
          const shrink = clamp(e.stateTimer / 0.65, 0.25, 1.0);
          drawPixelRing(
            Math.round(p0.x + ox),
            Math.round(p0.y + oy),
            Math.round(24 * shrink),
            Math.round(12 * shrink),
            'rgba(126, 206, 255, 0.22)',
            '#96e8ff',
            true
          );
          const pDest = worldToIso(e.telegraphX, e.telegraphY);
          drawPixelRing(
            Math.round(pDest.x + ox),
            Math.round(pDest.y + oy),
            Math.round(10 + (1 - shrink) * 10),
            Math.round(5 + (1 - shrink) * 5),
            'rgba(182, 128, 255, 0.28)',
            '#d2a8ff',
            true
          );
        } else {
          // Captain Vaelen's 3-wave crimson shockwave fan along his exact telegraphed angle!
          const p0 = worldToIso(e.x, e.y);
          for (const off of [-0.36, 0, 0.36]) {
            const a = e.telegraphAngle + off;
            const p1 = worldToIso(e.x + Math.cos(a) * 5.2, e.y + Math.sin(a) * 5.2);
            this.drawPixelLine(sctx, Math.round(p0.x + ox), Math.round(p0.y + oy - 8), Math.round(p1.x + ox), Math.round(p1.y + oy - 8), '#ff9c2a', 2, true);
          }
        }
      } else if (e.attackType === 'ranged') {
        const p0 = worldToIso(e.x, e.y);
        const p1 = worldToIso(e.x + Math.cos(e.telegraphAngle) * 8.0, e.y + Math.sin(e.telegraphAngle) * 8.0);
        this.drawPixelLine(sctx, Math.round(p0.x + ox), Math.round(p0.y + oy - 12), Math.round(p1.x + ox), Math.round(p1.y + oy - 12), '#ffe07d', 1, true);
      } else if (e.attackType === 'charge') {
        // Pixel-stepped directional charge corridor lane!
        const p0 = worldToIso(e.x, e.y);
        const p1 = worldToIso(e.x + Math.cos(e.telegraphAngle) * 5.8, e.y + Math.sin(e.telegraphAngle) * 5.8);
        this.drawPixelLine(sctx, Math.round(p0.x + ox), Math.round(p0.y + oy), Math.round(p1.x + ox), Math.round(p1.y + oy), `rgba(255, 110, 56, ${(pulse * 0.42).toFixed(2)})`, 10, false);
        this.drawPixelLine(sctx, Math.round(p0.x + ox), Math.round(p0.y + oy), Math.round(p1.x + ox), Math.round(p1.y + oy), '#ffe27a', 1, true);
      } else {
        // Hades-Grade Filled Pixel-Stepped Isometric Danger Sector + Expanding Timing Wave (ZERO spiderweb spokes!)
        const p = worldToIso(e.x, e.y);
        const sx = Math.round(p.x + ox);
        const sy = Math.round(p.y + oy);
        const halfArc = e.attackType === 'heavy' ? 1.08 : 0.85;
        const fillCol = `rgba(235, 62, 54, ${(0.2 + pulse * 0.16).toFixed(2)})`;
        const waveCol = `rgba(255, 226, 122, ${(0.58 + pulse * 0.36).toFixed(2)})`;
        const edgeCol = `rgba(255, 178, 84, ${Math.min(1, pulse + 0.25).toFixed(2)})`;
        const fillProgress = clamp(1 - e.stateTimer / (e.attackType === 'heavy' ? 0.65 : 0.44), 0.15, 1.0);
        const segs = 12;
        // Soft translucent pixel-stepped polygon fill (snapped to virtual pixel grid!)
        sctx.save();
        sctx.fillStyle = fillCol;
        sctx.beginPath();
        sctx.moveTo(sx, sy);
        for (let k = 0; k <= segs; k++) {
          const a = e.telegraphAngle - halfArc + (halfArc * 2 * k) / segs;
          const pt = worldToIso(e.x + Math.cos(a) * e.telegraphRadius, e.y + Math.sin(a) * e.telegraphRadius);
          sctx.lineTo(Math.round(pt.x + ox), Math.round(pt.y + oy));
        }
        sctx.closePath();
        sctx.fill();
        sctx.restore();
        // Crisp pixel-stepped outer rim, side edges & expanding Parry-timing inner wave!
        let prevOuter: { x: number; y: number } | null = null;
        let prevWave: { x: number; y: number } | null = null;
        for (let k = 0; k <= segs; k++) {
          const a = e.telegraphAngle - halfArc + (halfArc * 2 * k) / segs;
          const pt = worldToIso(e.x + Math.cos(a) * e.telegraphRadius, e.y + Math.sin(a) * e.telegraphRadius);
          const rx = Math.round(pt.x + ox);
          const ry = Math.round(pt.y + oy);
          if (k === 0 || k === segs) this.drawPixelLine(sctx, sx, sy, rx, ry, edgeCol, 1, false);
          if (prevOuter) this.drawPixelLine(sctx, prevOuter.x, prevOuter.y, rx, ry, edgeCol, 1, false);
          prevOuter = { x: rx, y: ry };
          const wpt = worldToIso(e.x + Math.cos(a) * e.telegraphRadius * fillProgress, e.y + Math.sin(a) * e.telegraphRadius * fillProgress);
          const wx = Math.round(wpt.x + ox);
          const wy = Math.round(wpt.y + oy);
          if (prevWave) this.drawPixelLine(sctx, prevWave.x, prevWave.y, wx, wy, waveCol, 2, false);
          prevWave = { x: wx, y: wy };
        }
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
      // Pixel-stepped tactical range ring when player is near a defense post!
      const p0Near = st.players[0] && dist(st.players[0].x, st.players[0].y, dn.x, dn.y) < 3.4;
      if (dn.kind && p0Near) {
        const range = DEFENSES[dn.kind].range;
        this.drawPixelRing(sctx, sx, sy, Math.round(range * 14), Math.round(range * 7), null, 'rgba(245, 206, 91, 0.38)', true);
      }
      if (!dn.kind) {
        this.drawPixelRing(sctx, sx, sy, 10, 5, null, 'rgba(245, 206, 91, 0.48)', true);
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
            // Show structure HP bar neatly positioned right above the structure silhouette!
            if (dn.hp < dn.maxHp && dn.hp > 0) {
              const barY = sy - (dn.kind === 'barricade' || dn.kind === 'oiltrap' ? 22 : 36);
              c.fillStyle = '#120e17';
              c.fillRect(sx - 11, barY, 22, 4);
              c.fillStyle = '#f5ce5b';
              c.fillRect(sx - 10, barY + 1, Math.max(1, Math.round((dn.hp / dn.maxHp) * 20)), 2);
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
        const crown = st.story.endingChoice === 'cinder_crown';
        const hl = st.hearthLevel ?? 1;
        lights.push({
          sx,
          sy: sy - 16,
          radius: 118 + (hl - 1) * 34 + Math.sin(st.time * 7) * 5,
          color: crown ? '#c86ef0' : hl >= 3 ? '#ffe27a' : '#ff9b38',
          intensity: Math.min(1, 0.94 + (hl - 1) * 0.04),
        });
      } else if (pr.kind === 'wayshrine') {
        lights.push({ sx, sy: sy - 20, radius: 52, color: '#7cc9f5', intensity: 0.65 });
      } else if (pr.kind === 'chest' || pr.kind === 'petcage') {
        lights.push({ sx, sy: sy - 10, radius: 34, color: '#ffe27a', intensity: 0.5 });
      } else if (pr.kind === 'brazier_on') {
        lights.push({ sx, sy: sy - 14, radius: 58 + Math.sin(st.time * 9 + pr.x) * 3, color: '#ff9c2a', intensity: 0.72 });
      } else if (pr.kind === 'cottage') {
        lights.push({ sx: sx + 8, sy: sy - 12, radius: 46, color: '#ffc966', intensity: 0.55 });
      } else if (pr.kind === 'obelisk') {
        lights.push({ sx, sy: sy - 24, radius: 58, color: '#bf5ced', intensity: 0.65 });
      } else if (pr.kind === 'lorestone') {
        lights.push({ sx, sy: sy - 14, radius: 34, color: '#7cc9f5', intensity: 0.45 });
      } else if (pr.kind === 'furnace' && st.story.vesperDefeated && !st.story.storyCompleted) {
        lights.push({ sx, sy: sy - 18, radius: 74 + Math.sin(st.time * 6) * 8, color: '#ffe27a', intensity: 0.95 });
      } else if (pr.tag?.startsWith('secret_wall') || pr.kind === 'secret_wall') {
        // Warm golden ancient fissure beacon so observant players spot breakable secret walls on sight!
        lights.push({ sx, sy: sy - 14, radius: 38, color: '#ffe27a', intensity: 0.54 + Math.sin(st.time * 4.5 + pr.x) * 0.16 });
      } else if (pr.kind === 'oilbarrel' && pr.tag === 'quench_urn') {
        // Glacial Quench Urn in Boss Rush Stage 4: crisp frosty cyan beacon!
        lights.push({ sx, sy: sy - 12, radius: 36, color: '#96e8ff', intensity: 0.62 + Math.sin(st.time * 5 + pr.x) * 0.15 });
      }
      const shadowR = pr.kind === 'cottage' ? 30 : pr.kind === 'hearth' ? 24 : pr.kind === 'secret_wall' ? 14 : pr.kind.startsWith('birch') || pr.kind === 'pine' ? 15 : 9;
      const tallHeight =
        pr.kind === 'obelisk' || pr.kind === 'cairn'
          ? 34
          : pr.kind === 'birch0' || pr.kind === 'birch1' || pr.kind === 'pine' || pr.kind === 'ashtree'
            ? 46
            : pr.kind === 'cottage' || pr.kind === 'waterwheel' || pr.kind === 'gatehouse' || pr.kind === 'furnace'
              ? 62
              : 0;
      const tallHalfW = pr.kind === 'obelisk' || pr.kind === 'cairn' ? 14 : pr.kind === 'cottage' || pr.kind === 'gatehouse' ? 30 : 20;
      let occludesActor = false;
      if (tallHeight > 0) {
        const pDepth = pr.x + pr.y;
        const checkBehind = (ax: number, ay: number) => {
          if (ax + ay >= pDepth - 0.15) return false;
          const ap = worldToIso(ax, ay);
          const asx = ap.x + ox;
          const asy = ap.y + oy;
          return Math.abs(asx - sx) < tallHalfW && sy - asy > 2 && sy - asy < tallHeight;
        };
        occludesActor =
          st.players.some((pl) => checkBehind(pl.x, pl.y)) ||
          st.enemies.some((en) => en.hp > 0 && (en.isBoss || en.isPvpBot) && checkBehind(en.x, en.y));
      }
      drawList.push({
        depth: pr.x + pr.y,
        draw: (c, em) => {
          this.drawContactShadow(c, sx, pr.kind === 'cottage' ? sy - 5 : sy, shadowR, Math.round(shadowR * 0.44));
          // Subtle wind sway on birch trees (amplified during Amber Wind-Gusts!) + smooth foreground occlusion fade!
          const sway = pr.kind.startsWith('birch')
            ? Math.round(Math.sin(st.time * (st.weather === 'gust' ? 4.4 : 1.8) + pr.x) * (st.weather === 'gust' ? 1.8 : 0.7))
            : 0;
          if (occludesActor) {
            c.save();
            em.save();
            c.globalAlpha = 0.42;
            em.globalAlpha = 0.42;
            this.drawSprite(c, sp, sx + sway, sy);
            this.drawEmissive(em, sp, sx + sway, sy);
            c.restore();
            em.restore();
          } else {
            this.drawSprite(c, sp, sx + sway, sy);
            this.drawEmissive(em, sp, sx + sway, sy);
          }
          // Orbiting golden ruin sparkle mote above Cracked Secret Ruin Monoliths (sprite already has carved golden fissures!)
          if (pr.tag?.startsWith('secret_wall') || pr.kind === 'secret_wall') {
            const sparkX = Math.round(sx + Math.cos(st.time * 2.6 + pr.x) * 10);
            const sparkY = Math.round(sy - 18 + Math.sin(st.time * 3.4 + pr.y) * 5);
            em.fillStyle = '#fffbe0';
            em.fillRect(sparkX, sparkY, 2, 2);
            const sparkX2 = Math.round(sx - Math.cos(st.time * 2.1 + pr.y) * 9);
            const sparkY2 = Math.round(sy - 24 + Math.sin(st.time * 2.8 + pr.x) * 4);
            em.fillStyle = '#ffe27a';
            em.fillRect(sparkX2, sparkY2, 2, 2);
          }
          // Unread Lore Stone bobbing cyan rune mote (dims once read — diegetic exploration tracker!)
          if (pr.kind === 'lorestone' && pr.tag && !st.readLoreTags?.has(pr.tag)) {
            const bob = Math.round(Math.sin(st.time * 3.2 + pr.x) * 2.5);
            const my = sy - 27 + bob;
            c.fillStyle = '#8ad8ff';
            c.fillRect(sx - 1, my - 2, 3, 5);
            c.fillRect(sx - 2, my - 1, 5, 3);
            em.fillStyle = '#c2f0ff';
            em.fillRect(sx - 1, my - 1, 3, 3);
          }
          // Glacial Quench Urn icy frost crown & shimmer motes (Boss Rush Stage 4 Vesper Shield counterplay!)
          if (pr.kind === 'oilbarrel' && pr.tag === 'quench_urn') {
            this.drawPixelRing(c, sx, sy - 2, 9, 5, null, '#96e8ff');
            const fy = sy - 16 + Math.round(Math.sin(st.time * 4 + pr.x) * 2);
            c.fillStyle = '#c2f0ff';
            c.fillRect(sx - 4, fy, 8, 2);
            em.fillStyle = '#96e8ff';
            em.fillRect(sx - 2, fy - 2, 4, 4);
          }
          // Post-Anomaly Visual World Transformation: Thornwatch Bastion banners switch to radiant Oakhaven Gold once reclaimed!
          if (pr.kind === 'banner' && st.story.thornwatchReclaimed && pr.x > 80 && pr.y < 52) {
            c.fillStyle = '#e8b84b';
            c.fillRect(sx - 3, sy - 22, 6, 11);
            c.fillStyle = '#fff3b0';
            c.fillRect(sx - 1, sy - 19, 2, 5);
            em.fillStyle = '#ffe27a';
            em.fillRect(sx - 1, sy - 19, 2, 5);
          }
          // Cozy drifting pixel chimney smoke above Oakhaven cottages!
          if (pr.kind === 'cottage') {
            for (let k = 0; k < 3; k++) {
              const ph = (st.time * 0.55 + k * 0.33 + pr.x * 0.1) % 1;
              const smX = Math.round(sx + 15 + Math.sin(st.time * 1.8 + k * 2.1) * (2 + ph * 4));
              const smY = Math.round(sy - 76 - ph * 18);
              c.save();
              c.globalAlpha = (1 - ph) * 0.52;
              c.fillStyle = '#e8e2d8';
              c.fillRect(smX, smY, ph > 0.5 ? 4 : 3, ph > 0.5 ? 3 : 2);
              c.restore();
            }
          }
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
          this.drawContactShadow(c, sx, sy, 5, 2);
          const sp = `loot_${l.kind}`;
          if (this.atlas.get(sp)) {
            this.drawSprite(c, sp, sx, sy + bob);
            this.drawEmissive(em, sp, sx, sy + bob);
          } else {
            c.fillStyle = col;
            c.fillRect(sx - 2, sy - 6 + bob, 4, 4);
            em.fillStyle = col;
            em.fillRect(sx - 2, sy - 6 + bob, 4, 4);
          }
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
        },
      });
    }

    const alpha = clamp(st.alpha ?? 1, 0, 1);
    for (const pet of st.pets) {
      if (st.pvpActive) continue;
      if (!pet.unlocked || (!pet.active && !pet.stationedAtBase)) continue;
      const rx = pet.prevX !== undefined ? lerp(pet.prevX, pet.x, alpha) : pet.x;
      const ry = pet.prevY !== undefined ? lerp(pet.prevY, pet.y, alpha) : pet.y;
      const p = worldToIso(rx, ry);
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

    // Physical Oakhaven Beast Cup Trophies gleaming beside Pip's Pen as you win Bronze / Silver / Gold Cups!
    const cupsWon = st.story.petCupsWon ?? [];
    if (cupsWon.length > 0) {
      const trophyCols: Record<number, string> = { 1: '#d98c4a', 2: '#d9e3f0', 3: '#ffe27a' };
      for (const tier of cupsWon) {
        const tx = 58.2 + (tier - 1) * 0.85;
        const ty = 64.2;
        const tp = worldToIso(tx, ty);
        const tsx = Math.round(tp.x + ox);
        const tsy = Math.round(tp.y + oy);
        if (isOnScreen(tsx, tsy, 24)) {
          const col = trophyCols[tier] ?? '#ffe27a';
          drawList.push({
            depth: tx + ty,
            draw: (c, em) => {
              this.drawContactShadow(c, tsx, tsy, 4, 2);
              c.fillStyle = '#3c3347';
              c.fillRect(tsx - 3, tsy - 5, 6, 5);
              c.fillStyle = col;
              c.fillRect(tsx - 3, tsy - 10, 6, 4);
              c.fillRect(tsx - 1, tsy - 6, 2, 2);
              em.fillStyle = col;
              em.fillRect(tsx - 2, tsy - 9, 4, 2);
            },
          });
        }
      }
    }

    // Diegetic Oakhaven Mastery Monuments (zero-clutter physical milestones in the village square!)
    if (dist(st.cameraX, st.cameraY, 64, 64) < 22) {
      // 1. Crucible Champion / Boss Rush Medal Standard (SE plaza flank, cleanly clear of Old Orin, Mira & Crucible Brazier!)
      if (st.story.pvpWins > 0 || (st.story.bestBossRushSec ?? 0) > 0) {
        const bp = worldToIso(70.4, 67.8);
        const bsx = Math.round(bp.x + ox);
        const bsy = Math.round(bp.y + oy);
        if (isOnScreen(bsx, bsy, 32)) {
          const secs = st.story.bestBossRushSec ?? 999;
          const medalCol = secs <= 90 ? '#ffe27a' : secs <= 135 ? '#d9e3f0' : secs <= 210 ? '#e0a26b' : '#eb6c75';
          lights.push({ sx: bsx, sy: bsy - 18, radius: 24, color: medalCol, intensity: 0.34 });
          drawList.push({
            depth: 70.4 + 67.8,
            draw: (c, em) => {
              this.drawContactShadow(c, bsx, bsy, 5, 2);
              c.fillStyle = '#3c3347';
              c.fillRect(bsx - 3, bsy - 3, 6, 3);
              c.fillStyle = '#5c4030';
              c.fillRect(bsx - 1, bsy - 24, 2, 21);
              c.fillStyle = medalCol;
              c.fillRect(bsx + 1, bsy - 22, 7, 10);
              c.fillStyle = '#fff8cf';
              c.fillRect(bsx + 3, bsy - 19, 3, 4);
              em.fillStyle = medalCol;
              em.fillRect(bsx + 2, bsy - 20, 5, 6);
            },
          });
        }
      }
      // 2. Grandmaster Sigil-Slate Prism Pedestal beside Old Orin (12+ unique slates; radiant gold at 18/18!)
      if ((st.uniqueCardCount ?? 0) >= 12) {
        const sp = worldToIso(66.2, 66.2);
        const ssx = Math.round(sp.x + ox);
        const ssy = Math.round(sp.y + oy);
        if (isOnScreen(ssx, ssy, 26)) {
          const isMaster = (st.uniqueCardCount ?? 0) >= 18;
          const prismCol = isMaster ? '#ffe27a' : '#8ad8ff';
          const bob = Math.round(Math.sin(st.time * 3.4) * 1.5);
          lights.push({ sx: ssx, sy: ssy - 12, radius: 22, color: prismCol, intensity: 0.38 });
          drawList.push({
            depth: 66.2 + 66.2,
            draw: (c, em) => {
              this.drawContactShadow(c, ssx, ssy, 4, 2);
              c.fillStyle = '#474154';
              c.fillRect(ssx - 3, ssy - 6, 6, 6);
              c.fillStyle = prismCol;
              c.fillRect(ssx - 2, ssy - 13 + bob, 4, 5);
              c.fillStyle = '#ffffff';
              c.fillRect(ssx - 1, ssy - 12 + bob, 2, 2);
              em.fillStyle = prismCol;
              em.fillRect(ssx - 2, ssy - 13 + bob, 4, 5);
            },
          });
        }
      }
      // 3. Post-Story Monumental Hearthfire Aura around (64, 64) after Chapter I Completion!
      if (st.story.storyCompleted) {
        const hp = worldToIso(64, 64);
        const hsx = Math.round(hp.x + ox);
        const hsy = Math.round(hp.y + oy);
        if (isOnScreen(hsx, hsy, 40)) {
          const auraCol = st.story.endingChoice === 'cinder_crown' ? '#ff6a3d' : '#ffe27a';
          const pulse = Math.round(Math.sin(st.time * 3.2) * 1.5);
          drawList.push({
            depth: 64 + 64 - 0.6,
            draw: (c, em) => {
              this.drawPixelRing(c, hsx, hsy + 2, 26 + pulse, 13 + Math.round(pulse * 0.5), null, auraCol);
              this.drawPixelRing(em, hsx, hsy + 2, 26 + pulse, 13 + Math.round(pulse * 0.5), null, auraCol, true);
            },
          });
        }
      }
    }

    // Oakhaven Hearthfire Tier 2 & 3 Visual Town Progression: Grounded Pixel-Art Timber Posts + Seamless Continuous North Backdrop Lantern Garlands!
    if ((st.hearthLevel ?? 1) >= 2 && dist(st.cameraX, st.cameraY, 64, 64) < 22) {
      const garlands: Array<[number, number, number, number]> = [
        [60.2, 61.0, 64.0, 60.6],
        [64.0, 60.6, 66.8, 60.2],
      ];
      if ((st.hearthLevel ?? 1) >= 3) {
        // Seamless shared corner posts along the north courtyard rim (ZERO double posts, clear of Bram's anvil AND 100% clear of Mira & her nameplate!)
        garlands.push([57.2, 61.8, 60.2, 61.0], [66.8, 60.2, 69.6, 59.6]);
      }
      // Draw grounded pixel-art timber lantern poles at each garland anchor
      const postKeys = new Set<string>();
      for (const [x1, y1, x2, y2] of garlands) {
        for (const [px, py] of [
          [x1, y1],
          [x2, y2],
        ]) {
          const pk = `${px.toFixed(1)},${py.toFixed(1)}`;
          if (postKeys.has(pk)) continue;
          postKeys.add(pk);
          const pp = worldToIso(px, py);
          const psx = Math.round(pp.x + ox);
          const psy = Math.round(pp.y + oy);
          if (!isOnScreen(psx, psy, 36)) continue;
          drawList.push({
            depth: px + py,
            draw: (c) => {
              this.drawContactShadow(c, psx, psy, 4, 2);
              c.fillStyle = '#241a16';
              c.fillRect(psx - 2, psy - 28, 4, 28);
              c.fillStyle = '#694732';
              c.fillRect(psx - 1, psy - 27, 2, 26);
              c.fillStyle = '#3c3347';
              c.fillRect(psx - 3, psy - 3, 6, 3);
            },
          });
        }
      }
      for (const [x1, y1, x2, y2] of garlands) {
        const p1 = worldToIso(x1, y1);
        const p2 = worldToIso(x2, y2);
        const sx1 = Math.round(p1.x + ox);
        const sy1 = Math.round(p1.y + oy - 26);
        const sx2 = Math.round(p2.x + ox);
        const sy2 = Math.round(p2.y + oy - 26);
        const mx = Math.round((sx1 + sx2) * 0.5);
        const my = Math.round((sy1 + sy2) * 0.5 + 6);
        if (!isOnScreen(mx, my, 90)) continue;
        lights.push({ sx: mx, sy: my, radius: 34, color: '#ffcf6b', intensity: 0.32 });
        drawList.push({
          depth: Math.max(x1 + y1, x2 + y2) + 0.5,
          draw: (c, em) => {
            // Strictly integer pixel-stepped sagged rope segments (ZERO anti-aliased mixels!)
            let prevX = sx1;
            let prevY = sy1;
            for (let s = 1; s <= 6; s++) {
              const t = s / 6;
              const inv = 1 - t;
              const nx = Math.round(inv * inv * sx1 + 2 * inv * t * mx + t * t * sx2);
              const ny = Math.round(inv * inv * sy1 + 2 * inv * t * my + t * t * sy2);
              this.drawPixelLine(c, prevX, prevY, nx, ny, '#3b2920', 1, false);
              prevX = nx;
              prevY = ny;
            }
            for (let k = 1; k <= 3; k++) {
              const t = k / 4;
              const inv = 1 - t;
              const bx = Math.round(inv * inv * sx1 + 2 * inv * t * mx + t * t * sx2);
              const by = Math.round(inv * inv * sy1 + 2 * inv * t * my + t * t * sy2);
              const glow = Math.sin(st.time * 4.2 + k * 1.4 + x1) > -0.2 ? '#ffe68c' : '#ffad42';
              // Pixel-art iron lantern cap + warm amber bulb
              c.fillStyle = '#241a16';
              c.fillRect(bx - 2, by, 5, 1);
              c.fillRect(bx - 2, by + 4, 5, 1);
              c.fillStyle = glow;
              c.fillRect(bx - 1, by + 1, 3, 3);
              em.fillStyle = glow;
              em.fillRect(bx - 1, by + 1, 3, 3);
            }
          },
        });
      }
    }

    for (const pl of st.players) {
      const rx = pl.prevX !== undefined ? lerp(pl.prevX, pl.x, alpha) : pl.x;
      const ry = pl.prevY !== undefined ? lerp(pl.prevY, pl.y, alpha) : pl.y;
      const p = worldToIso(rx, ry);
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
          // Crisp dash afterimage ghosts!
          for (const tr of pl.dashTrail) {
            const tp = worldToIso(tr.x, tr.y);
            c.save();
            c.globalAlpha = tr.alpha * 0.45;
            this.drawSprite(c, sp, Math.round(tp.x + ox), Math.round(tp.y + oy));
            c.restore();
          }
          this.drawContactShadow(c, sx, sy, 8, 4);
          if (st.players.length > 1) {
            const pCols = st.colorblindMode
              ? ['#4ce0ff', '#ffb347', '#f078e8', '#e6e2eb']
              : ['#eb6c75', '#7db0eb', '#93ba6a', '#f5ce5b'];
            this.drawPixelRing(c, sx, sy + 1, 10, 5, null, pCols[pl.slot % 4]);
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
            this.drawHeldWeapon(c, em, pl, sx, sy, st.time, st.weaponUpgrades?.[pl.loadout[pl.weaponIndex]] ?? 0);
          }
          // Glowing Pixel-Stepped Hold-Charge Heavy Stance Aura!
          if (pl.chargeRatio > 0) {
            const cr = Math.round(10 + pl.chargeRatio * 6);
            this.drawPixelRing(c, sx, sy - 12, cr, Math.round(cr * 0.55), null, pl.chargeRatio >= 0.95 ? '#fff8d6' : '#ffae3b');
            em.fillStyle = '#ffe27a';
            em.fillRect(sx - 2, sy - 16, 4, 4);
          }
          if (pl.state === 'parry') {
            this.drawPixelRing(c, sx, sy - 15, 13, 15, null, '#ffe27a');
            this.drawPixelRing(em, sx, sy - 15, 13, 15, null, '#ffe27a', true);
          }
          // Glowing Golden Shadow-Charged Momentum Aura after landing SHADOW-STEP Perfect Dodge!
          if ((pl.shadowChargeTimer ?? 0) > 0) {
            this.drawPixelRing(c, sx, sy + 1, 13, 6, null, '#ffe27a');
            this.drawPixelRing(em, sx, sy + 1, 13, 6, null, '#ffe27a', true);
          }
          // Shimmering Silver-Gold Flash-Swap Strike Aura while 1.35s swap-cancel momentum is armed!
          if ((pl.flashSwapTimer ?? 0) > 0) {
            const fPulse = Math.sin(st.time * 18) > 0 ? '#fff6c8' : '#b8e7ff';
            this.drawPixelRing(c, sx, sy - 10, 12, 8, null, fPulse);
            this.drawPixelRing(em, sx, sy - 10, 12, 8, null, fPulse, true);
          }
        },
      });
    }

    for (const e of st.enemies) {
      if (e.hp <= 0) continue;
      const rx = e.prevX !== undefined ? lerp(e.prevX, e.x, alpha) : e.x;
      const ry = e.prevY !== undefined ? lerp(e.prevY, e.y, alpha) : e.y;
      const p = worldToIso(rx, ry);
      const sx = Math.round(p.x + ox);
      const sy = Math.round(p.y + oy);
      if (!isOnScreen(sx, sy, 90)) continue;
      const side = e.facingX - e.facingY >= 0 ? 'r' : 'l';
      const ef = e.aiState === 'windup' || e.aiState === 'attack' ? 2 : Math.floor(e.animTime * 4.5) % 2;
      const sp = e.customSprite ? `${e.customSprite}_${side}_${ef}` : enemySpriteName(e.kind, side, ef);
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
          // Physically Submerged Silt-Dive State (Mire-Matriarch dives under black silt!)
          if (e.submerged) {
            const bub = Math.round(Math.sin(st.time * 18) * 2);
            this.drawPixelRing(c, sx, sy + 1, 18 + bub, 9, 'rgba(65, 92, 48, 0.72)', st.colorblindMode ? '#4ce0ff' : '#a7d962', true);
            this.drawPixelRing(em, sx, sy + 1, 14, 7, null, st.colorblindMode ? '#4ce0ff' : '#a7d962', true);
            return;
          }
          this.drawContactShadow(c, sx, sy, shR, Math.round(shR * 0.44));
          // Silhouette animation offsets for windup lean-back & stagger wobble!
          const poseX = e.aiState === 'staggered' ? Math.round(Math.sin(st.time * 38) * 1.8) : 0;
          const poseY = e.aiState === 'windup' ? -2 : 0;

          // Boss Phase II pulsing pixel-stepped ground aura ring + Unmistakable Violet Rift Echo Aura + Crucible Champion Hostile Ring!
          if (e.isRift && e.isBoss) {
            const pulseR = shR + 5 + Math.round(Math.sin(st.time * 7) * 1.5);
            const rCol = st.colorblindMode ? '#f078e8' : '#d273ff';
            this.drawPixelRing(c, sx, sy + 1, pulseR, Math.round(pulseR * 0.46), 'rgba(130, 48, 196, 0.22)', rCol);
            this.drawPixelRing(em, sx, sy + 1, pulseR, Math.round(pulseR * 0.46), null, rCol, true);
            for (let m = 0; m < 3; m++) {
              const ma = st.time * 2.8 + (m * Math.PI * 2) / 3;
              const mx = Math.round(sx + Math.cos(ma) * (shR + 4));
              const my = Math.round(sy - 14 - ((st.time * 16 + m * 11) % 22));
              c.fillStyle = rCol;
              c.fillRect(mx, my, 2, 2);
              em.fillStyle = rCol;
              em.fillRect(mx, my, 2, 2);
            }
          } else if (e.isBoss && e.phase === 2) {
            const pCol = st.colorblindMode
              ? '#ffb347'
              : e.kind === 'boss_revenant'
                ? '#8ad8ff'
                : e.kind === 'boss_matriarch'
                  ? '#a7d962'
                  : '#ff8a24';
            this.drawPixelRing(c, sx, sy + 1, shR + 5, Math.round((shR + 5) * 0.46), null, pCol);
            this.drawPixelRing(em, sx, sy + 1, shR + 5, Math.round((shR + 5) * 0.46), null, pCol, true);
          } else if (e.isPvpBot) {
            // Distinct crimson-violet hostile ring under Crucible Champions so P1 (red cloak) & Nyx NEVER visually merge!
            const pvpCol = st.colorblindMode ? '#ffb347' : '#ff4d6d';
            this.drawPixelRing(c, sx, sy + 1, 11, 5, 'rgba(220, 45, 82, 0.16)', pvpCol);
          } else if (e.eliteAffix) {
            // Affixed Rift Elite Aura Ring + Floating Pixel Crown!
            const aCol = e.eliteAffix === 'molten' ? '#ff8a24' : e.eliteAffix === 'frost_warded' ? '#8ad8ff' : '#ffe27a';
            this.drawPixelRing(c, sx, sy + 1, shR + 3, Math.round((shR + 3) * 0.46), null, aCol);
            this.drawPixelRing(em, sx, sy + 1, shR + 3, Math.round((shR + 3) * 0.46), null, aCol, true);
            c.fillStyle = aCol;
            c.fillRect(sx - 4, sy - 38, 9, 2);
            c.fillRect(sx - 4, sy - 40, 2, 2);
            c.fillRect(sx - 1, sy - 41, 3, 3);
            c.fillRect(sx + 3, sy - 40, 2, 2);
            em.fillStyle = aCol;
            em.fillRect(sx - 1, sy - 41, 3, 2);
          }

          this.drawSprite(c, sp, sx + poseX, sy + poseY, e.hurtFlash > 0 || (e.aiState === 'windup' && Math.floor(st.time * 16) % 2 === 0));
          // Sekiro / Hyper Light Drifter 0.15s Anticipation Glint right before melee strike connects (makes Perfect Parry feel psychic!)
          if (e.aiState === 'windup' && e.stateTimer <= 0.16 && e.stateTimer > 0 && e.attackType !== 'parry_stance' && e.attackType !== 'heal') {
            const gx = sx + (side === 'r' ? 8 : -8);
            const gy = sy - (e.isBoss ? 22 : 14);
            const gCol = e.attackType === 'heavy' || e.attackType === 'charge' ? '#ffe27a' : '#ffffff';
            c.fillStyle = gCol;
            c.fillRect(gx - 5, gy, 11, 1);
            c.fillRect(gx, gy - 5, 1, 11);
            c.fillRect(gx - 2, gy - 2, 5, 5);
            em.fillStyle = gCol;
            em.fillRect(gx - 4, gy, 9, 1);
            em.fillRect(gx, gy - 4, 1, 9);
          }
          this.drawEmissive(em, sp, sx + poseX, sy + poseY);
          // Powder-Keg Siege Sapper carries a glowing sparking keg overhead so players immediately spot & intercept!
          if (e.isSapper) {
            const spark = Math.sin(st.time * 24) > 0;
            c.fillStyle = '#3d2118';
            c.fillRect(sx + poseX - 4, sy + poseY - 26, 8, 6);
            c.fillStyle = '#c43a1a';
            c.fillRect(sx + poseX - 3, sy + poseY - 25, 6, 4);
            c.fillStyle = spark ? '#fff8cf' : '#ff9c2a';
            c.fillRect(sx + poseX, sy + poseY - 28, 2, 2);
            em.fillStyle = '#ff9c2a';
            em.fillRect(sx + poseX - 1, sy + poseY - 28, 3, 3);
          }

          // Crisp Pixel-Stepped In-World Visual Boss Shields (Chapter-I open-world bosses ONLY — never unbreakable on Rift Echoes or Boss Rush!)
          const hasSilt = !e.isRift && !e.isPvpBot && e.kind === 'boss_matriarch' && st.story.millValvesTurned < 3;
          const hasVeil = !e.isRift && !e.isPvpBot && e.kind === 'boss_revenant' && st.story.barrowBraziersLit < 3;
          const hasKiln = e.kind === 'boss_vesper' && Boolean(e.kilnShieldActive);
          if (hasSilt || hasVeil || hasKiln) {
            const shieldCol = st.colorblindMode
              ? hasSilt
                ? '#4ce0ff'
                : hasVeil
                  ? '#f078e8'
                  : '#ffb347'
              : hasSilt
                ? '#a7d962'
                : hasVeil
                  ? '#96e8ff'
                  : '#ff9c2a';
            const rX = Math.round(23 + Math.sin(st.time * 5) * 1.5);
            const rY = Math.round(25 + Math.cos(st.time * 5) * 1.5);
            this.drawPixelRing(c, sx, sy - 24, rX, rY, null, shieldCol, true);
            this.drawPixelRing(em, sx, sy - 24, rX, rY, null, shieldCol, true);
          }

          const topY = sy - (e.isBoss ? 62 : e.kind === 'brute' ? 46 : 38);
          if (e.aiState === 'staggered') {
            // Crisp pulsing Sekiro/Souls 4-corner golden Riposte Diamond Reticle over chest!
            const rcy = sy - (e.isBoss ? 22 : 13);
            const pulse = 7 + Math.round(Math.sin(st.time * 12) * 1.5);
            const drawCorner = (g: CanvasRenderingContext2D, col: string) => {
              g.fillStyle = col;
              // Top, Bottom, Left, Right crisp diamond chevrons
              g.fillRect(sx - 1, rcy - pulse, 3, 2);
              g.fillRect(sx - 1, rcy + pulse - 1, 3, 2);
              g.fillRect(sx - pulse, rcy - 1, 2, 3);
              g.fillRect(sx + pulse - 1, rcy - 1, 2, 3);
              // Radiant golden core dot
              g.fillRect(sx - 1, rcy - 1, 3, 3);
            };
            drawCorner(c, '#ffe27a');
            drawCorner(em, '#fff3b0');
            // Crisp orbiting golden stagger stars (no blurry low-res canvas text!)
            for (let k = 0; k < 3; k++) {
              const a = st.time * 7 + (k * Math.PI * 2) / 3;
              const stx = Math.round(sx + Math.cos(a) * 9);
              const sty = Math.round(topY - 6 + Math.sin(a) * 3);
              c.fillStyle = '#ffe27a';
              c.fillRect(stx, sty, 2, 2);
              em.fillStyle = '#ffe27a';
              em.fillRect(stx, sty, 2, 2);
            }
          }
          // Diegetic Co-op / Pet Hearth-Link Combo Primer Diamond: pulses above primed foes whenever synergyCooldown <= 0!
          const hasPrimerStatus =
            e.status.oiled > 0 || e.status.burning > 0 || e.status.wet > 0 || e.status.shocked > 0 || e.status.frosted > 0;
          const primedByPartnerOrPet =
            hasPrimerStatus &&
            (e.synergyCooldown ?? 0) <= 0 &&
            Boolean(e.lastElementApplierId) &&
            e.lastElementApplierId !== st.players[0]?.id;
          if (primedByPartnerOrPet) {
            const isPetPrime = e.lastElementApplierId!.startsWith('pet_');
            const pulse = Math.sin(st.time * 9) > 0;
            const py = topY - (e.aiState === 'staggered' ? 12 : 7);
            const col = isPetPrime ? '#96e8ff' : '#ffe27a';
            c.fillStyle = '#120e17';
            c.fillRect(sx - 2, py - 2, 5, 5);
            c.fillStyle = pulse ? '#fff8e8' : col;
            c.fillRect(sx, py - 2, 1, 5);
            c.fillRect(sx - 2, py, 5, 1);
            c.fillRect(sx - 1, py - 1, 3, 3);
            em.fillStyle = col;
            em.fillRect(sx - 1, py - 1, 3, 3);
          }

          if (!e.isBoss && (e.hp < e.maxHp || e.isPvpBot)) {
            const bw = e.isPvpBot ? 26 : 18;
            const showPoise = e.isPvpBot || e.kind === 'brute' || e.kind === 'vanguard';
            c.fillStyle = '#120e17';
            c.fillRect(sx - bw / 2 - 1, topY - 1, bw + 2, showPoise ? 6 : 4);
            c.fillStyle = e.status.frosted > 0 ? '#7cc9f5' : e.status.burning > 0 ? '#ff9c2a' : '#d94854';
            c.fillRect(sx - bw / 2, topY, Math.max(1, Math.round((e.hp / e.maxHp) * bw)), 2);
            if (showPoise) {
              c.fillStyle = '#ffe07d';
              c.fillRect(sx - bw / 2, topY + 3, Math.max(0, Math.round((e.poise / Math.max(1, e.maxPoise)) * bw)), 1);
            }
            // Crisp diegetic elemental status pips right above/beside HP bar (fire/wet/frost/oil/shock)!
            const pips: string[] = [];
            if (e.status.burning > 0) pips.push('#ff9c2a');
            if (e.status.wet > 0) pips.push('#5ec5ff');
            if (e.status.frosted > 0) pips.push('#b0dbf5');
            if (e.status.oiled > 0) pips.push('#c48f5a');
            if (e.status.shocked > 0) pips.push('#ffe27a');
            for (let pi = 0; pi < pips.length; pi++) {
              const px = Math.round(sx + bw / 2 + 3 + pi * 4);
              c.fillStyle = '#120e17';
              c.fillRect(px - 1, topY - 1, 4, 4);
              c.fillStyle = pips[pi];
              c.fillRect(px, topY, 2, 2);
              em.fillStyle = pips[pi];
              em.fillRect(px, topY, 2, 2);
            }
          }
        },
      });
    }

    drawList.sort((a, b) => a.depth - b.depth);
    for (let i = 0; i < drawList.length; i++) drawList[i].draw(sctx, ectx);

    // 4b. Anti-Occlusion Silhouette & Feet Halo when a Warden steps behind a towering boss (Barrow Revenant / Vesper / Matriarch)!
    for (const pl of st.players) {
      if (pl.state === 'downed') continue;
      const prx = pl.prevX !== undefined ? lerp(pl.prevX, pl.x, alpha) : pl.x;
      const pry = pl.prevY !== undefined ? lerp(pl.prevY, pl.y, alpha) : pl.y;
      const pp = worldToIso(prx, pry);
      const psx = Math.round(pp.x + ox);
      const psy = Math.round(pp.y + oy);
      let occludedByBoss = false;
      for (const e of st.enemies) {
        if (!e.isBoss || e.hp <= 0 || e.submerged) continue;
        if (pl.x + pl.y >= e.x + e.y) continue;
        const ep = worldToIso(e.x, e.y);
        const esx = Math.round(ep.x + ox);
        const esy = Math.round(ep.y + oy);
        if (Math.abs(psx - esx) < 28 && psy <= esy + 6 && psy >= esy - 54) {
          occludedByBoss = true;
          break;
        }
      }
      if (occludedByBoss) {
        const pCols = st.colorblindMode
          ? ['#4ce0ff', '#ffb347', '#f078e8', '#e6e2eb']
          : ['#ff7d88', '#8ad8ff', '#93ba6a', '#f5ce5b'];
        const col = pCols[pl.slot % 4];
        // Translucent hero ghost silhouette over towering bosses using REAL atlas sprite key (ZERO whiteFlash bug!)
        const ghostSp = `hero${pl.slot % 4}_${worldDirToFacing4(pl.facingX, pl.facingY)}_${playerPoseName(pl)}`;
        sctx.save();
        sctx.globalAlpha = 0.56;
        this.drawSprite(sctx, ghostSp, psx, psy, false);
        sctx.restore();
        this.drawPixelRing(sctx, psx, psy + 1, 11, 5, null, '#fff3cf');
        this.drawPixelRing(ectx, psx, psy + 1, 11, 5, null, col, true);
        // Crisp head-crown chevron above ghost silhouette
        sctx.fillStyle = '#fff3cf';
        sctx.fillRect(psx - 3, psy - 30, 7, 1);
        sctx.fillRect(psx - 2, psy - 29, 5, 1);
        sctx.fillRect(psx - 1, psy - 28, 3, 1);
        ectx.fillStyle = col;
        ectx.fillRect(psx - 2, psy - 30, 5, 2);
      }
    }

    // 5. Crisp Pixel-Stepped Smeared Sword Crescents (ZERO anti-aliased mixels!)
    for (const sl of st.slashes) {
      const p = worldToIso(sl.x, sl.y);
      const sx = Math.round(p.x + ox);
      const sy = Math.round(p.y + oy - 13);
      const vx = Math.cos(sl.angle);
      const vy = Math.sin(sl.angle);
      const isoAng = Math.atan2((vx + vy) * 0.5, vx - vy);
      const alpha = clamp(sl.life / sl.maxLife, 0, 1);
      const outerR = sl.radius * 13.5;
      const steps = 16;
      const startA = isoAng - sl.arc * 0.48;
      const endA = isoAng + sl.arc * 0.48;

      sctx.save();
      ectx.save();
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        const a = startA + (endA - startA) * t;
        const taper = Math.sin(t * Math.PI); // thick center, crisp razor tips!
        const thick = Math.max(1, Math.round(taper * 5 * alpha));
        const px = Math.round(sx + Math.cos(a) * outerR);
        const py = Math.round(sy + Math.sin(a) * outerR * 0.62);
        sctx.globalAlpha = alpha * 0.78;
        sctx.fillStyle = sl.color;
        sctx.fillRect(px - thick, py - thick, thick * 2, thick * 2);
        sctx.globalAlpha = alpha;
        sctx.fillStyle = '#fff8e2';
        sctx.fillRect(px - Math.max(1, thick - 2), py - Math.max(1, thick - 2), Math.max(2, thick), Math.max(2, thick));
        ectx.globalAlpha = alpha * 0.9;
        ectx.fillStyle = sl.color;
        ectx.fillRect(px - thick, py - thick, thick * 2, thick * 2);
      }
      sctx.restore();
      ectx.restore();
    }

    // 6. Crisp Pixel-Stepped Glowing Projectiles + Launched Spinning Oil Kegs + Jagged Electric Chain Bolts!
    for (const pr of st.projectiles) {
      const p = worldToIso(pr.x, pr.y);
      const prev = worldToIso(pr.x - pr.vx * 0.04, pr.y - pr.vy * 0.04);
      const sx = Math.round(p.x + ox);
      const sy = Math.round(p.y + oy - 12);
      if (pr.isOilKeg) {
        this.drawContactShadow(sctx, sx, Math.round(p.y + oy), 8, 4);
        const hop = Math.round(Math.abs(Math.sin(st.time * 18)) * 5);
        this.drawSprite(sctx, 'prop_oilbarrel', sx, Math.round(p.y + oy) - hop);
        continue;
      }
      this.drawPixelLine(sctx, Math.round(prev.x + ox), Math.round(prev.y + oy - 12), sx, sy, pr.color, 2, false);
      sctx.fillStyle = '#ffffff';
      sctx.fillRect(sx - 2, sy - 2, 4, 4);
      ectx.fillStyle = pr.color;
      ectx.fillRect(sx - 3, sy - 3, 6, 6);
      lights.push({ sx, sy, radius: 24, color: pr.color, intensity: 0.52 });
    }

    if (st.lightningArcs) {
      for (const arc of st.lightningArcs) {
        const a1 = worldToIso(arc.x1, arc.y1);
        const a2 = worldToIso(arc.x2, arc.y2);
        const x1 = Math.round(a1.x + ox);
        const y1 = Math.round(a1.y + oy - 14);
        const x2 = Math.round(a2.x + ox);
        const y2 = Math.round(a2.y + oy - 14);
        const segs = 5;
        let lx = x1;
        let ly = y1;
        const fadeA = clamp(arc.life / arc.maxLife, 0, 1);
        sctx.save();
        ectx.save();
        sctx.globalAlpha = fadeA;
        ectx.globalAlpha = fadeA;
        for (let s = 1; s <= segs; s++) {
          const t = s / segs;
          const j = s < segs ? (((Math.floor(st.time * 40) + s * 17) % 9) - 4) * 1.5 : 0;
          const nx = Math.round(lerp(x1, x2, t) + j);
          const ny = Math.round(lerp(y1, y2, t) - j * 0.6);
          this.drawPixelLine(sctx, lx, ly, nx, ny, '#ffffff', 1, false);
          this.drawPixelLine(ectx, lx, ly, nx, ny, arc.color, 2, false);
          lx = nx;
          ly = ny;
        }
        sctx.restore();
        ectx.restore();
      }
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

    // 8. Atmospheric Weather + Dusk Fireflies + In-World Rising Horizon Smoke Plumes!
    this.renderWeather(sctx, ectx, st);
    this.renderLandmarkSmokePlumes(sctx, ectx, st, ox, oy);

    // 9. Dynamic Lighting & Atmospheric Vignette
    this.renderLightingPass(sctx, ectx, st, lights);

    // 10. Blit Nearest-Neighbor Pixel World 100% Edge-to-Edge to Native Display Canvas (ZERO black letterbox bars!)
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.drawImage(this.sceneCanvas, 0, 0, vw, vh, 0, 0, this.canvas.width, this.canvas.height);

    // Dramatic Boss Phase II Arena Rim Mood Shift + Low-HP Rhythmic Heartbeat / Hurt Danger Pulse!
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const p2Boss = st.enemies.find((e) => e.isBoss && e.phase === 2 && e.hp > 0 && dist(e.x, e.y, st.cameraX, st.cameraY) < 18);
    if (p2Boss && !st.reducedFlash) {
      const p2Rgb =
        p2Boss.kind === 'boss_revenant'
          ? '72,135,235'
          : p2Boss.kind === 'boss_matriarch'
            ? '92,188,82'
            : p2Boss.kind === 'boss_vesper'
              ? '255,112,32'
              : '215,52,64';
      const pulse = 0.14 + Math.sin(st.time * 3.4) * 0.04;
      const g2 = this.ctx.createRadialGradient(cw * 0.5, ch * 0.5, ch * 0.38, cw * 0.5, ch * 0.5, cw * 0.68);
      g2.addColorStop(0, `rgba(${p2Rgb},0)`);
      g2.addColorStop(1, `rgba(${p2Rgb},${pulse.toFixed(3)})`);
      this.ctx.fillStyle = g2;
      this.ctx.fillRect(0, 0, cw, ch);
    }
    const p0 = st.players[0];
    const lowHpPulse =
      p0 && p0.hp > 0 && p0.state !== 'downed' && p0.hp <= p0.maxHp * 0.25 && !st.reducedFlash
        ? 0.12 + Math.max(0, Math.sin(st.time * 5.2)) * 0.14
        : 0;
    const dangerA = Math.max(p0 && p0.hurtFlash > 0 ? clamp(p0.hurtFlash * 1.6, 0, 0.35) : 0, lowHpPulse);
    if (dangerA > 0.01) {
      const g = this.ctx.createRadialGradient(cw * 0.5, ch * 0.5, ch * 0.34, cw * 0.5, ch * 0.5, cw * 0.65);
      g.addColorStop(0, 'rgba(220,38,48,0)');
      g.addColorStop(1, `rgba(220,38,48,${dangerA.toFixed(3)})`);
      this.ctx.fillStyle = g;
      this.ctx.fillRect(0, 0, cw, ch);
    }

    // 11. Crisp Native-DPI Overlays (Suppressed cleanly on Title / Sigil-Board / Ending!)
    if (!st.hideWorldOverlays) {
      this.renderCrispNativeOverlays(st, ox, oy, 1);
    }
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
    // 100% Pixel-Stepped Isometric Biome Fringe Blending (eliminates sawtooth diamond zig-zags & smooth vector strokes!)
    const get = (x: number, y: number): TileKind =>
      x < 0 || y < 0 || x >= WORLD_SIZE || y >= WORLD_SIZE ? kind : tiles[y * WORLD_SIZE + x];

    const nN = get(tx, ty - 1);
    const nW = get(tx - 1, ty);
    const nS = get(tx, ty + 1);
    const nE = get(tx + 1, ty);

    const drawPixelEdge = (x0: number, y0: number, x1: number, y1: number, col: string, step = 2, w = 2, h = 1) => {
      ctx.fillStyle = col;
      const count = Math.max(2, Math.floor(Math.abs(x1 - x0) / step));
      for (let i = 1; i < count; i++) {
        const t = i / count;
        const jitter = ((tx * 7 + ty * 13 + i * 5) % 3) - 1;
        ctx.fillRect(Math.round(lerp(x0, x1, t)), Math.round(lerp(y0, y1, t)) + jitter, w, h);
      }
    };

    if (kind === 'magma') {
      // Seamless glowing volcanic lava trench shoreline (feathered charred basalt banks + gentle shimmering ember filaments!)
      const glow = Math.sin(time * 3.6 + tx * 0.6 + ty * 0.4) > 0 ? '#ff7d26' : '#c93818';
      const mh = ((tx * 2654435761) ^ (ty * 2246822519)) >>> 0;
      if (mh % 5 === 0) {
        ctx.fillStyle = '#ffe585';
        ctx.fillRect(isoX + ((mh >> 5) % 9) - 4, isoY + ((mh >> 9) % 5) - 2, 4, 1);
      }
      if (nN !== 'magma') {
        drawPixelEdge(isoX, isoY - 9, isoX + 16, isoY - 1, '#312738', 2, 3, 2);
        drawPixelEdge(isoX, isoY - 7, isoX + 15, isoY, '#1c1522', 2, 3, 2);
        drawPixelEdge(isoX + 1, isoY - 6, isoX + 14, isoY + 1, glow, 3, 2, 1);
      }
      if (nW !== 'magma') {
        drawPixelEdge(isoX, isoY - 9, isoX - 16, isoY - 1, '#312738', 2, 3, 2);
        drawPixelEdge(isoX, isoY - 7, isoX - 15, isoY, '#1c1522', 2, 3, 2);
        drawPixelEdge(isoX - 1, isoY - 6, isoX - 14, isoY + 1, glow, 3, 2, 1);
      }
      if (nS !== 'magma') {
        drawPixelEdge(isoX - 16, isoY + 2, isoX, isoY + 9, '#312738', 2, 3, 2);
        drawPixelEdge(isoX - 15, isoY + 1, isoX, isoY + 8, '#1c1522', 2, 3, 2);
        drawPixelEdge(isoX - 14, isoY, isoX, isoY + 7, '#8f2514', 3, 2, 1);
      }
      if (nE !== 'magma') {
        drawPixelEdge(isoX + 16, isoY + 2, isoX, isoY + 9, '#312738', 2, 3, 2);
        drawPixelEdge(isoX + 15, isoY + 1, isoX, isoY + 8, '#1c1522', 2, 3, 2);
        drawPixelEdge(isoX + 14, isoY, isoX, isoY + 7, '#8f2514', 3, 2, 1);
      }
      return;
    }

    if (kind === 'water' || kind === 'mire') {
      // Soft mossy shoreline bank dithering + gentle animated shoreline glint (dissolves jagged mire triangles!)
      const bankCol = kind === 'mire' ? '#2c422c' : '#3a4f45';
      const foam = kind === 'water' ? '#96d1e3' : '#649154';
      const wave = Math.sin(time * 2.8 + tx + ty) > 0 ? 1 : 0;
      if (nN !== kind && nN !== 'bridge') {
        drawPixelEdge(isoX + 1, isoY - 7, isoX + 14, isoY - 1, bankCol, 3, 3, 2);
        drawPixelEdge(isoX + 2, isoY - 6 + wave, isoX + 13, isoY + wave, foam, 5, 2, 1);
      }
      if (nW !== kind && nW !== 'bridge') {
        drawPixelEdge(isoX - 1, isoY - 7, isoX - 14, isoY - 1, bankCol, 3, 3, 2);
        drawPixelEdge(isoX - 2, isoY - 6 + wave, isoX - 13, isoY + wave, foam, 5, 2, 1);
      }
      if (nS !== kind && nS !== 'bridge') drawPixelEdge(isoX - 14, isoY + 1, isoX - 1, isoY + 7, bankCol, 3, 3, 2);
      if (nE !== kind && nE !== 'bridge') drawPixelEdge(isoX + 14, isoY + 1, isoX + 1, isoY + 7, bankCol, 3, 3, 2);
      return;
    }

    if (kind === 'cobble' || kind === 'barrow') {
      // Soft weathered curb stone border (eliminates bright white zig-zag sawtooth edges!)
      if (nN !== kind) drawPixelEdge(isoX, isoY - 8, isoX + 16, isoY, '#6e6875', 3, 2, 1);
      if (nW !== kind) drawPixelEdge(isoX, isoY - 8, isoX - 16, isoY, '#6e6875', 3, 2, 1);
      if (nS !== kind) drawPixelEdge(isoX - 15, isoY, isoX, isoY + 8, '#302938', 3, 2, 1);
      if (nE !== kind) drawPixelEdge(isoX + 15, isoY, isoX, isoY + 8, '#302938', 3, 2, 1);
      return;
    }

    // Organic feathered multi-row dithered pixel tufts blending ALL natural terrain seams (dissolves 45° sawtooth edges!)
    const fringeColor = (nb: TileKind): string | null => {
      if (nb === kind || nb === 'wall' || nb === 'palisade' || nb === 'bridge') return null;
      if (nb === 'grass') return '#3d633d';
      if (nb === 'autumn') return '#8c4b24';
      if (nb === 'road') return '#7a593d';
      if (nb === 'mud') return '#4d3629';
      if (nb === 'mire') return '#2a4530';
      if (nb === 'crag') return '#5c5866';
      if (nb === 'basalt') return '#2e2736';
      if (nb === 'magma') return '#8a2b14';
      return null;
    };
    const drawDitheredSeam = (x0: number, y0: number, x1: number, y1: number, inX: number, inY: number, col: string) => {
      ctx.fillStyle = col;
      const count = 8;
      for (let i = 1; i < count; i++) {
        const t = i / count;
        const bx = Math.round(lerp(x0, x1, t));
        const by = Math.round(lerp(y0, y1, t));
        const j = ((tx * 7 + ty * 13 + i * 5) % 3) - 1;
        // Row 1 right on edge + Row 2 staggered organically 2-3px inward!
        ctx.fillRect(bx, by + j, 3, 2);
        if ((tx + ty + i) % 2 === 0) {
          ctx.fillRect(bx + inX * 2, by + inY * 2 + j, 2, 2);
        }
        if ((tx * 3 + ty + i) % 3 === 0) {
          ctx.fillRect(bx + inX * 4, by + inY * 3, 2, 1);
        }
      }
    };
    const cN = fringeColor(nN);
    const cW = fringeColor(nW);
    const cS = fringeColor(nS);
    const cE = fringeColor(nE);
    if (cN) drawDitheredSeam(isoX + 1, isoY - 7, isoX + 14, isoY - 1, -1, 1, cN);
    if (cW) drawDitheredSeam(isoX - 1, isoY - 7, isoX - 14, isoY - 1, 1, 1, cW);
    if (cS) drawDitheredSeam(isoX - 13, isoY + 1, isoX - 1, isoY + 7, 1, -1, cS);
    if (cE) drawDitheredSeam(isoX + 13, isoY + 1, isoX + 1, isoY + 7, -1, -1, cE);

    // Subtle non-colliding painterly micro-clutter (wildflowers, autumn leaves, pebbles) so every open stretch feels handcrafted!
    const clHash = ((tx * 374761393 + ty * 668265263) ^ (tx * ty)) >>> 0;
    if (kind === 'grass' && clHash % 11 === 0) {
      const fx = isoX + ((clHash >> 4) % 9) - 4;
      const fy = isoY + ((clHash >> 8) % 5) - 2;
      ctx.fillStyle = '#2a4530';
      ctx.fillRect(fx - 1, fy, 3, 1);
      ctx.fillStyle = clHash % 22 === 0 ? '#f7be45' : '#f7ead5';
      ctx.fillRect(fx, fy - 1, 1, 1);
      if (clHash % 3 === 0) ctx.fillRect(fx + 2, fy, 1, 1);
    } else if (kind === 'autumn' && clHash % 9 === 0) {
      const lx = isoX + ((clHash >> 5) % 10) - 5;
      const ly = isoY + ((clHash >> 9) % 5) - 2;
      ctx.fillStyle = clHash % 18 === 0 ? '#e6872e' : '#bf5724';
      ctx.fillRect(lx, ly, 2, 1);
      ctx.fillStyle = '#f7be45';
      ctx.fillRect(lx + 3, ly + 1, 1, 1);
    } else if (kind === 'crag' && clHash % 13 === 0) {
      const px = isoX + ((clHash >> 3) % 8) - 4;
      const py = isoY + ((clHash >> 7) % 4) - 2;
      ctx.fillStyle = '#877f91';
      ctx.fillRect(px, py, 2, 1);
      ctx.fillStyle = '#2c2736';
      ctx.fillRect(px, py + 1, 2, 1);
    }
  }

  private drawHeldWeapon(
    c: CanvasRenderingContext2D,
    em: CanvasRenderingContext2D,
    pl: PlayerEntity,
    sx: number,
    sy: number,
    time: number,
    temperLevel = 0
  ): void {
    const wep = pl.loadout[pl.weaponIndex];
    const isoDirX = pl.facingX - pl.facingY;
    const isoDirY = (pl.facingX + pl.facingY) * 0.5;
    const baseAng = Math.atan2(isoDirY, isoDirX);
    const side = isoDirX >= 0 ? 1 : -1;
    const handX = sx + side * 6;
    const handY = sy - 13;

    // Swing offset during attack/charge/parry!
    let swingOff = 0;
    if (pl.state === 'attack' || pl.state === 'skill') {
      swingOff = (pl.attackHitApplied ? 0.95 : -0.85) * side;
    } else if (pl.chargeRatio > 0) {
      swingOff = -0.75 * pl.chargeRatio * side;
    } else if (pl.state === 'parry') {
      swingOff = -0.35 * side;
    } else {
      swingOff = Math.sin(time * 4 + pl.slot) * 0.08;
    }

    const ang = baseAng + swingOff;
    const drawPixelSeg = (
      x0: number,
      y0: number,
      x1: number,
      y1: number,
      col: string,
      thick = 1,
      glow?: string,
      highlight?: string
    ) => {
      const steps = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
      c.fillStyle = '#120e17';
      for (let i = 0; i <= steps; i++) {
        const px = Math.round(lerp(x0, x1, i / steps));
        const py = Math.round(lerp(y0, y1, i / steps));
        c.fillRect(px - 1, py - 1, thick + 2, thick + 2);
      }
      c.fillStyle = col;
      for (let i = 0; i <= steps; i++) {
        const px = Math.round(lerp(x0, x1, i / steps));
        const py = Math.round(lerp(y0, y1, i / steps));
        c.fillRect(px, py, thick, thick);
        if (highlight && i > 1) {
          c.fillStyle = highlight;
          c.fillRect(px, py, 1, 1);
          c.fillStyle = col;
        }
        if (glow) {
          em.fillStyle = glow;
          em.fillRect(px, py, thick, thick);
        }
      }
    };

    const oilGlow =
      pl.bladeOil === 'fire'
        ? '#ff8a24'
        : pl.bladeOil === 'frost'
          ? '#8ad8ff'
          : pl.bladeOil === 'lightning'
            ? '#ffe27a'
            : undefined;
    const temperGlow = temperLevel >= 2 ? (wep === 'stormsling' ? '#8ad8ff' : wep === 'halberd' ? '#b0dbf5' : '#ff9c2a') : undefined;
    const activeGlow = oilGlow ?? (pl.chargeRatio > 0.3 ? '#ffe27a' : temperGlow);

    if (wep === 'ashblade') {
      // Sculpted 2px beveled frontier broadsword with ember fuller & brass crossguard!
      const idleTilt = pl.state === 'idle' || pl.state === 'move' ? -0.58 * side : 0;
      const a2 = ang + idleTilt;
      const hx = sx + side * 6;
      const hy = sy - 11;
      const tipX = hx + Math.cos(a2) * 11 + side * 2;
      const tipY = hy + Math.sin(a2) * 6 - 8;
      drawPixelSeg(hx, hy, tipX, tipY, '#b5aebc', 2, activeGlow, '#fffbe0');
      // Brass crossguard & pommel
      c.fillStyle = '#cf982b';
      c.fillRect(Math.round(hx - 2), Math.round(hy - 1), 5, 2);
      c.fillStyle = '#f5ce5b';
      c.fillRect(Math.round(hx - 1), Math.round(hy - 1), 3, 1);
    } else if (wep === 'emberknives') {
      // Twin chunky 2px curved glowing ember-daggers with dark iron hilts!
      const drawBlade = (bx: number, by: number, dx: number, dy: number) => {
        c.fillStyle = '#433d4f';
        c.fillRect(Math.round(bx - 1), Math.round(by - 1), 2, 2);
        for (let i = 1; i <= 6; i++) {
          const t = i / 6;
          const px = Math.round(bx + dx * t);
          const py = Math.round(by + dy * t - Math.sin(t * Math.PI) * 1.5);
          c.fillStyle = i >= 4 ? '#ffe27a' : '#e85f1c';
          c.fillRect(px, py, i < 5 ? 2 : 1, i < 5 ? 2 : 1);
          em.fillStyle = activeGlow ?? '#ff9c2a';
          em.fillRect(px, py, 1, 1);
        }
      };
      const fdx = Math.cos(ang);
      const fdy = Math.sin(ang);
      drawBlade(sx + side * 6, sy - 11, fdx * 6 + side * 2, fdy * 3 + 3);
      drawBlade(sx - side * 5, sy - 10, fdx * 5 - side * 1, fdy * 3 + 3);
    } else if (wep === 'halberd') {
      // Thick 2px ashwood pole + beveled crescent poleaxe blade & gleaming spear tip!
      const backX = handX - Math.cos(ang) * 6;
      const backY = handY - Math.sin(ang) * 4 + 3;
      const tipX = handX + Math.cos(ang) * 15;
      const tipY = handY + Math.sin(ang) * 11 - 5;
      drawPixelSeg(backX, backY, tipX, tipY, '#8f5d40', 2, undefined, '#ba865c');
      drawPixelSeg(
        tipX - Math.cos(ang) * 4,
        tipY - Math.sin(ang) * 3,
        tipX + Math.cos(ang + 0.5) * 5,
        tipY + Math.sin(ang + 0.5) * 5,
        '#b5aebc',
        3,
        activeGlow,
        '#edf9ff'
      );
    } else {
      // Sculpted Storm-Sling crossbow with steel prod limbs & glowing nocked storm-bolt!
      const tx = handX + Math.cos(ang) * 10;
      const ty = handY + Math.sin(ang) * 6;
      drawPixelSeg(handX, handY, tx, ty, '#8f5d40', 2);
      const px = Math.cos(ang + Math.PI * 0.5) * 5;
      const py = Math.sin(ang + Math.PI * 0.5) * 3.5;
      drawPixelSeg(tx - px, ty - py, tx + px, ty + py, '#b0dbf5', 2, activeGlow ?? '#7cc9f5', '#edf9ff');
      // Glowing nocked lightning bolt tip
      em.fillStyle = '#edf9ff';
      em.fillRect(Math.round(tx), Math.round(ty), 2, 2);
    }
  }

  private renderLandmarkSmokePlumes(
    sctx: CanvasRenderingContext2D,
    ectx: CanvasRenderingContext2D,
    st: RenderState,
    ox: number,
    oy: number
  ): void {
    if (st.pvpActive) return;
    for (const lm of st.landmarks) {
      if (!lm.smokeColor || lm.id === 'oakhaven') continue;
      if (lm.id === 'mill' && st.story.millPurified) continue;
      if (lm.id === 'thornwatch' && st.story.thornwatchReclaimed) continue;
      if (lm.id === 'barrow' && st.story.barrowUnlocked) continue;
      if (lm.id === 'kiln' && st.story.vesperDefeated) continue;
      const p = worldToIso(lm.x, lm.y);
      const sx = Math.round(p.x + ox);
      const sy = Math.round(p.y + oy - 22);
      if (sx < -60 || sx > this.vw + 60 || sy < -140 || sy > this.vh + 160) continue;
      // Rising BotW-style diegetic smoke column (8 drifting pixel puffs)
      for (let i = 0; i < 8; i++) {
        const phase = (st.time * 0.45 + i / 8) % 1;
        const py = Math.round(sy - phase * 115);
        const px = Math.round(sx + Math.sin(st.time * 1.4 + i * 1.1) * (3 + phase * 12));
        const sz = Math.round(3 + phase * 6);
        sctx.save();
        sctx.globalAlpha = (1 - phase) * 0.48;
        sctx.fillStyle = lm.smokeColor;
        sctx.fillRect(px - (sz >> 1), py - (sz >> 1), sz, sz);
        if (i % 2 === 0) {
          ectx.globalAlpha = (1 - phase) * 0.35;
          ectx.fillStyle = lm.smokeColor;
          ectx.fillRect(px - 1, py - 1, 2, 2);
        }
        sctx.restore();
      }
      ectx.globalAlpha = 1;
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
    // Frame-rate independent delta time (60Hz / 120Hz / 240Hz identical weather speed!)
    const wdt = this.lastWeatherTime > 0 ? clamp(st.time - this.lastWeatherTime, 0, 0.05) : 0.016;
    this.lastWeatherTime = st.time;
    for (const lf of this.ambientLeaves) {
      const speedMult = st.weather === 'rain' ? 4.2 : st.weather === 'gust' ? 2.8 : st.weather === 'ash' ? 1.8 : 1.0;
      lf.x += lf.vx * wdt * (st.weather === 'gust' ? speedMult * 1.8 : speedMult);
      lf.y += lf.vy * wdt * speedMult;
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
      } else if (st.weather === 'gust') {
        // Sweeping Amber Wind-Gust golden leaves + crisp translucent air streak!
        const gx = Math.round(lf.x);
        const gy = Math.round(lf.y);
        sctx.fillStyle = lf.color;
        sctx.fillRect(gx, gy, lf.size + 1, lf.size);
        if (lf.size > 1) {
          sctx.fillStyle = 'rgba(255, 240, 200, 0.22)';
          sctx.fillRect(gx + 3, gy, 7, 1);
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
    const hasActiveRift = (st.activeRiftMutators?.length ?? 0) > 0 && st.enemies.some((e) => e.isRift && e.hp > 0);
    const barrowRestored = inBarrow && st.story.barrowUnlocked && !hasActiveRift;
    const darkness = st.story.siegeActive
      ? 0.52
      : hasActiveRift
        ? 0.46
        : inKiln
          ? 0.54
          : inBarrow
            ? barrowRestored
              ? 0.24
              : 0.45
            : lerp(0.48, 0.14, duskWave);

    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, vw, vh);
    const riftStormFlash =
      hasActiveRift &&
      !st.reducedFlash &&
      st.activeRiftMutators?.includes('mut_storm_squall') &&
      Math.sin(st.time * 2.1) > 0.96;
    lctx.fillStyle = riftStormFlash
      ? 'rgba(130, 178, 235, 0.18)'
      : hasActiveRift
        ? st.activeRiftMutators?.includes('mut_storm_squall')
          ? `rgba(14, 24, 52, ${darkness})`
          : `rgba(46, 16, 44, ${darkness})`
        : inKiln
          ? `rgba(38, 16, 26, ${darkness})`
          : st.story.siegeActive
            ? `rgba(34, 15, 38, ${darkness})`
            : barrowRestored
              ? `rgba(28, 36, 58, ${darkness})`
              : `rgba(18, 16, 36, ${darkness})`;
    lctx.fillRect(0, 0, vw, vh);

    // Pre-baked cached light stamps — ZERO per-frame createRadialGradient allocations!
    lctx.globalCompositeOperation = 'destination-out';
    for (const l of lights) {
      lctx.globalAlpha = clamp(l.intensity, 0.05, 1);
      lctx.drawImage(this.maskStamp, Math.round(l.sx - l.radius), Math.round(l.sy - l.radius), Math.round(l.radius * 2), Math.round(l.radius * 2));
    }
    lctx.globalAlpha = 1;

    sctx.drawImage(this.lightCanvas, 0, 0);

    sctx.save();
    sctx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      const stamp = this.getColorLightStamp(l.color);
      const r = Math.round(l.radius * 0.72);
      sctx.globalAlpha = clamp(l.intensity * 0.24, 0.02, 0.35);
      sctx.drawImage(stamp, Math.round(l.sx - r), Math.round(l.sy - r), r * 2, r * 2);
    }
    sctx.globalAlpha = 0.88;
    sctx.drawImage(this.emCanvas, 0, 0);
    sctx.restore();

    // Cached atmospheric corner vignette framing the hearth world!
    if (this.vignetteW !== vw || this.vignetteH !== vh) {
      this.vignetteW = vw;
      this.vignetteH = vh;
      this.vignetteCanvas.width = vw;
      this.vignetteCanvas.height = vh;
      const vctx = this.vignetteCanvas.getContext('2d')!;
      const vig = vctx.createRadialGradient(vw * 0.5, vh * 0.5, vh * 0.36, vw * 0.5, vh * 0.5, vw * 0.68);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(10,7,14,0.34)');
      vctx.fillStyle = vig;
      vctx.fillRect(0, 0, vw, vh);
    }
    sctx.drawImage(this.vignetteCanvas, 0, 0);
  }

  private buildRadialStamp(color: string, isMask: boolean): HTMLCanvasElement {
    const size = 64;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    const half = size * 0.5;
    const g = ctx.createRadialGradient(half, half, isMask ? half * 0.12 : 2, half, half, half);
    if (isMask) {
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.55, 'rgba(255,255,255,0.55)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
    } else {
      g.addColorStop(0, hexAlpha(color, 1));
      g.addColorStop(1, 'rgba(0,0,0,0)');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return c;
  }

  private getColorLightStamp(color: string): HTMLCanvasElement {
    let stamp = this.lightStampCache.get(color);
    if (!stamp) {
      stamp = this.buildRadialStamp(color, false);
      this.lightStampCache.set(color, stamp);
    }
    return stamp;
  }

  private drawPixelLine(
    ctx: CanvasRenderingContext2D,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    color: string,
    thick = 1,
    dashed = false
  ): void {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / Math.max(1, thick > 2 ? 2 : 1)));
    const half = Math.floor(thick * 0.5);
    ctx.fillStyle = color;
    for (let i = 0; i <= steps; i++) {
      if (dashed && Math.floor(i / 3) % 2 === 1) continue;
      const px = Math.round(x0 + (dx * i) / steps);
      const py = Math.round(y0 + (dy * i) / steps);
      ctx.fillRect(px - half, py - half, thick, thick);
    }
  }

  private renderCrispNativeOverlays(st: RenderState, ox: number, oy: number, zoom = 1): void {
    const ctx = this.ctx;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const scaleX = (cw * zoom) / this.vw;
    const scaleY = (ch * zoom) / this.vh;
    const offX = (cw - cw * zoom) * 0.5;
    const offY = (ch - ch * zoom) * 0.5;
    // Match resize() backing-store cap (max 2) so 3x Retina phones NEVER mis-scale canvas native overlays!
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const isNarrow = window.innerWidth <= 720;
    const toScreenX = (vx: number) => offX + vx * scaleX;
    const toScreenY = (vy: number) => offY + vy * scaleY;

    ctx.save();
    ctx.textBaseline = 'middle';

    // Subtle Storm-Sling ground aim reticle when ranged weapon equipped!
    const p0 = st.players[0];
    if (p0 && p0.state !== 'downed' && p0.loadout[p0.weaponIndex] === 'stormsling') {
      const aimIso = worldToIso(p0.x + p0.facingX * 3.4, p0.y + p0.facingY * 3.4);
      const ax = toScreenX(aimIso.x + ox);
      const ay = toScreenY(aimIso.y + oy);
      ctx.strokeStyle = 'rgba(150, 232, 255, 0.7)';
      ctx.lineWidth = 1.5 * dpr;
      ctx.beginPath();
      ctx.moveTo(ax, ay - 6 * dpr);
      ctx.lineTo(ax + 10 * dpr, ay);
      ctx.lineTo(ax, ay + 6 * dpr);
      ctx.lineTo(ax - 10 * dpr, ay);
      ctx.closePath();
      ctx.stroke();
    }

    // A. Crisp NPC Nameplates (only when close & never colliding with top-left/top-right HUD cards!)
    const npcBoxes: Array<{ x: number; y: number; w: number; h: number }> = [];
    const hudFrameL = Math.max(0, (cw - 1760 * dpr) * 0.5);
    const hudFrameR = cw - hudFrameL;
    const topLeftHudW = hudFrameL + (st.players.length > 1 ? 248 : 222) * dpr;
    const topLeftHudH = (st.players.length > 1 ? 232 : 146) * dpr;
    const topRightHudW = 258 * dpr;
    const topRightHudH = 118 * dpr;
    if (p0) {
      ctx.font = `700 ${Math.round(11 * dpr)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textAlign = 'center';
      for (const npc of st.npcs) {
        if (!st.players.some((pl) => dist(pl.x, pl.y, npc.x, npc.y) < 9.5)) continue;
        const p = worldToIso(npc.x, npc.y);
        const nx = toScreenX(p.x + ox);
        const ny = toScreenY(p.y + oy - 40);
        if (nx < 30 || nx > cw - 30 || ny < 30 || ny > ch - 30) continue;
        const tw = ctx.measureText(npc.name).width + 12 * dpr;
        const th = 17 * dpr;
        // Skip nameplate if it would sit behind the top-left player card or top-right quick-action bar!
        if (nx - tw * 0.5 < topLeftHudW && ny - th * 0.5 < topLeftHudH) continue;
        if (nx + tw * 0.5 > hudFrameR - topRightHudW && ny - th * 0.5 < topRightHudH) continue;
        npcBoxes.push({ x: nx, y: ny, w: tw, h: th });
        ctx.fillStyle = 'rgba(18, 14, 23, 0.84)';
        ctx.fillRect(nx - tw / 2, ny - th / 2, tw, th);
        ctx.strokeStyle = 'rgba(209, 165, 92, 0.55)';
        ctx.lineWidth = Math.max(1, dpr);
        ctx.strokeRect(nx - tw / 2, ny - th / 2, tw, th);
        ctx.fillStyle = '#ffe07d';
        ctx.fillText(npc.name, nx, ny + 0.5 * dpr);
      }
    }

    // B. True Outer-Rim Compass Chevrons (pinned cleanly to the true outer viewport rim on ALL monitors including 2560x1080 Ultrawide!)
    if (!st.pvpActive && !(isNarrow && st.hasActiveToast)) {
      const shortLabels: Record<string, string> = {
        mill: 'MILL',
        thornwatch: 'KEEP',
        barrow: 'BARROW',
        kiln: 'KILN',
      };
      const arrows = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
      const isShortLandscape = !isNarrow && window.innerHeight <= 460;
      const padX = (isNarrow ? 12 : 16) * dpr;
      const padTop = (isNarrow ? 116 : isShortLandscape ? 14 : 20) * dpr;
      const padBot = (isNarrow ? 228 : isShortLandscape ? 18 : 20) * dpr;
      // Keep directional compass wayfinders genuinely peripheral on 21:9 Ultrawide while staying clear of outer bezels!
      const rimPad = Math.max(0, hudFrameL * 0.35);
      const rimL = rimPad;
      const rimR = cw - rimPad;
      const rimW = Math.max(320, rimR - rimL);
      const hasTopCenterBanner = Boolean(st.hasActiveToast || st.story.siegeActive || st.enemies.some((e) => e.isBoss && e.hp > 0 && dist(e.x, e.y, st.cameraX, st.cameraY) < 15));
      const topCenterHalf = (st.hasActiveToast ? 312 : 235) * dpr;
      const topCenterL = cw * 0.5 - topCenterHalf;
      const topCenterR = cw * 0.5 + topCenterHalf;
      const topCenterH = (st.hasActiveToast ? 104 : 88) * dpr;
      const placed: Array<{ x: number; y: number }> = [];
      // Collect on-screen architectural focal boxes (cottages, hearth, waterwheel, furnace) so compass badges NEVER stamp over doors/flames!
      const focalBoxes: Array<{ x: number; y: number; r: number }> = [];
      for (const pr of st.props) {
        if (pr.kind === 'cottage' || pr.kind === 'hearth' || pr.kind === 'brazier_on' || pr.kind === 'waterwheel' || pr.kind === 'furnace' || pr.kind === 'boulder') {
          const pi = worldToIso(pr.x, pr.y);
          const fx = toScreenX(pi.x + ox);
          const fy = toScreenY(pi.y + oy - (pr.kind === 'cottage' ? 18 : pr.kind === 'boulder' ? 4 : 10));
          if (fx >= -40 && fx <= cw + 40 && fy >= -40 && fy <= ch + 40) {
            focalBoxes.push({ x: fx, y: fy, r: (pr.kind === 'cottage' ? 48 : pr.kind === 'boulder' ? 22 : 26) * dpr });
          }
        }
      }
      // Also guard ALL on-screen NPCs so edge compass pills (like → KEEP) NEVER stamp over Mira, Bram, Pip, or Orin!
      for (const npc of st.npcs) {
        const ni = worldToIso(npc.x, npc.y);
        const nx = toScreenX(ni.x + ox);
        const ny = toScreenY(ni.y + oy - 16);
        if (nx >= -20 && nx <= cw + 20 && ny >= -20 && ny <= ch + 20) {
          focalBoxes.push({ x: nx, y: ny, r: 34 * dpr });
        }
      }

      const drawEdgeBadge = (wx: number, wy: number, color: string, label: string) => {
        const iso = worldToIso(wx, wy);
        const sx = toScreenX(iso.x + ox);
        const sy = toScreenY(iso.y + oy);
        // Suppress whenever the target is ALREADY entering or visible on screen (prevents double-tagging edge raiders!)
        if (sx >= -22 * dpr && sx <= cw + 22 * dpr && sy >= -22 * dpr && sy <= ch + 22 * dpr) return;
        const dx = sx - cw * 0.5;
        const dy = sy - ch * 0.5;
        const angle = Math.atan2(dy, dx);
        const arrow = arrows[((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8];
        const halfW = Math.max(40, rimW * 0.5 - padX);
        const halfH = Math.max(40, (ch - padTop - padBot) * 0.5);
        const cyMid = padTop + halfH;
        const tx = Math.abs(dx) > 0.001 ? halfW / Math.abs(dx) : 1e6;
        const ty = Math.abs(dy) > 0.001 ? halfH / Math.abs(dy) : 1e6;
        const t = Math.min(tx, ty);
        let bx = cw * 0.5 + dx * t;
        let by = cyMid + dy * t;
        // On narrow mobile portrait screens, pin badges strictly to outer left/right rails so they NEVER float mid-playfield!
        if (isNarrow) {
          bx = dx < 0 ? padX + 26 * dpr : cw - padX - 26 * dpr;
          by = clamp(cyMid + (dy / Math.max(1, Math.abs(dx) + Math.abs(dy))) * halfH * 0.85, padTop + 14 * dpr, ch - padBot - 14 * dpr);
        }

        const txt = `${arrow} ${label}`;
        ctx.font = `700 ${Math.round(10 * dpr)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.textAlign = 'center';
        const tw = ctx.measureText(txt).width + 12 * dpr;
        const th = 18 * dpr;
        const botClear = (xPos: number) => {
          if (isNarrow) return padBot;
          if (isShortLandscape) {
            // On 844x390 Mobile Landscape, stay clear of compact thumbstick + quick pills AND bottom-right touch arc!
            if (xPos < 195 * dpr) return 195 * dpr;
            if (xPos > cw - 210 * dpr) return 176 * dpr;
            return 16 * dpr;
          }
          return (xPos >= hudFrameL && xPos <= hudFrameL + 500 * dpr) || (xPos <= hudFrameR && xPos >= hudFrameR - 460 * dpr)
            ? 118 * dpr
            : padBot;
        };
        bx = clamp(bx, rimL + tw * 0.5 + 10 * dpr, rimR - tw * 0.5 - 10 * dpr);
        by = clamp(by, padTop, ch - botClear(bx));

        // Route cleanly around top-center toast/boss bar ONLY when one is active, THEN check top-left & top-right HUD boxes!
        if (!isNarrow && hasTopCenterBanner && bx > topCenterL && bx < topCenterR && by < topCenterH) {
          bx = bx < cw * 0.5 ? topCenterL - tw * 0.6 : topCenterR + tw * 0.6;
        }
        if (bx - tw * 0.5 < topLeftHudW && bx + tw * 0.5 > hudFrameL && by - th * 0.5 < topLeftHudH) {
          by = Math.max(by, topLeftHudH + th * 0.7);
        }
        if (bx + tw * 0.5 > hudFrameR - topRightHudW && bx - tw * 0.5 < hudFrameR && by - th * 0.5 < topRightHudH) {
          if (isShortLandscape) return; // On compact landscape phones, cleanly suppress instead of floating mid-courtyard!
          by = Math.max(by, topRightHudH + th * 0.7);
        }
        for (const nb of npcBoxes) {
          if (Math.abs(bx - nb.x) < nb.w * 0.5 + tw * 0.5 + 16 * dpr && Math.abs(by - nb.y) < 42 * dpr) {
            return;
          }
        }
        for (const fb of focalBoxes) {
          if (Math.hypot(bx - fb.x, by - fb.y) < fb.r + tw * 0.45) {
            const onHorizontalEdge = by <= padTop + 14 * dpr || by >= ch - botClear(bx) - 14 * dpr;
            if (onHorizontalEdge) bx = bx < fb.x ? fb.x - fb.r - tw * 0.65 : fb.x + fb.r + tw * 0.65;
            else by = by < fb.y ? fb.y - fb.r - th : fb.y + fb.r + th;
          }
        }
        bx = clamp(bx, rimL + tw * 0.5 + 10 * dpr, rimR - tw * 0.5 - 10 * dpr);
        by = clamp(by, padTop, ch - botClear(bx));
        for (const prev of placed) {
          if (Math.hypot(bx - prev.x, by - prev.y) < 34 * dpr) return;
        }
        placed.push({ x: bx, y: by });

        ctx.fillStyle = 'rgba(18, 14, 23, 0.86)';
        ctx.fillRect(bx - tw / 2, by - th / 2, tw, th);
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(1.2, 1.2 * dpr);
        ctx.strokeRect(bx - tw / 2, by - th / 2, tw, th);
        ctx.fillStyle = color;
        ctx.fillText(txt, bx, by + 0.5 * dpr);
      };

      const hasActiveBoss = st.enemies.some((e) => e.isBoss && e.hp > 0 && dist(e.x, e.y, st.cameraX, st.cameraY) < 18);
      if (st.story.siegeActive) {
        let count = 0;
        const pulseCol = Math.sin(st.time * 10) > 0 ? '#ff645c' : '#ffe27a';
        for (const e of st.enemies) {
          if (e.isRaider && e.hp > 0 && count < 4) {
            drawEdgeBadge(e.x, e.y, pulseCol, e.isSapper ? 'SAPPER!' : 'RAID');
            count++;
          }
        }
      } else if (!hasActiveBoss) {
        for (const lm of st.landmarks) {
          if (!lm.smokeColor || lm.id === 'oakhaven') continue;
          // Suppress badge for the landmark/biome we are ALREADY inside!
          if (st.currentBiome === lm.id || (p0 && dist(p0.x, p0.y, lm.x, lm.y) < 18)) continue;
          if (lm.id === 'mill' && st.story.millPurified) continue;
          if (lm.id === 'thornwatch' && st.story.thornwatchReclaimed) continue;
          if (lm.id === 'barrow' && st.story.barrowUnlocked) continue;
          if (lm.id === 'kiln' && st.story.vesperDefeated) continue;
          const cbColor: Record<string, string> = { mill: '#4ce0ff', thornwatch: '#ffb347', barrow: '#e6e2eb', kiln: '#f078e8' };
          drawEdgeBadge(lm.x, lm.y, st.colorblindMode ? cbColor[lm.id] ?? '#ffe27a' : lm.smokeColor, shortLabels[lm.id] ?? 'WAY');
        }
      }
      // Off-screen Co-op Teammate directional compass chevrons (with pulsing rose-gold ♥ DOWN beacon!)
      for (const rp of st.players) {
        if ((rp.isRemote || rp.state === 'downed') && rp.slot !== (p0?.slot ?? 0) && rp.team === (p0?.team ?? 0)) {
          const downCol = Math.sin(st.time * 10) > 0 ? '#ff645c' : '#ffe27a';
          drawEdgeBadge(rp.x, rp.y, rp.state === 'downed' ? downCol : '#7db0eb', rp.state === 'downed' ? `♥ P${rp.slot + 1} DOWN!` : rp.name.slice(0, 10));
        }
      }
    }

    // B1b. On-Screen Pulsing Revive Beacon above any downed Co-op Buddy!
    if (st.players.length > 1) {
      ctx.textAlign = 'center';
      ctx.font = `800 ${Math.round(10 * dpr)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      for (const dp of st.players) {
        if (dp.state !== 'downed') continue;
        const pp = worldToIso(dp.x, dp.y);
        const dx = toScreenX(pp.x + ox);
        const dy = toScreenY(pp.y + oy - 36 - Math.sin(st.time * 8) * 3);
        if (dx < 20 || dx > cw - 20 || dy < 36 || dy > ch - 36) continue;
        const lbl = `♥ P${dp.slot + 1} · REVIVE [E]`;
        const tw = ctx.measureText(lbl).width + 10 * dpr;
        const th = 16 * dpr;
        ctx.fillStyle = 'rgba(28, 12, 20, 0.9)';
        ctx.fillRect(dx - tw / 2, dy - th / 2, tw, th);
        ctx.strokeStyle = Math.sin(st.time * 10) > 0 ? '#ff645c' : '#ffe27a';
        ctx.lineWidth = Math.max(1.2, 1.4 * dpr);
        ctx.strokeRect(dx - tw / 2, dy - th / 2, tw, th);
        ctx.fillStyle = '#ffe6c7';
        ctx.fillText(lbl, dx, dy + 0.5 * dpr);
      }
    }

    // B2. Crisp High-DPI Affix Tags above Crowned Rift Elites (MOLTEN / FROST / STORM)
    ctx.textAlign = 'center';
    for (const e of st.enemies) {
      if (e.hp <= 0 || !e.eliteAffix) continue;
      const ep = worldToIso(e.x, e.y);
      const ex = toScreenX(ep.x + ox);
      const ey = toScreenY(ep.y + oy - 44);
      const maxAffixY = isNarrow ? ch - 220 * dpr : ch - 48 * dpr;
      if (ex < 24 * dpr || ex > cw - 24 * dpr || ey < 48 * dpr || ey > maxAffixY) continue;
      const tag = e.isEmberRunner ? '★ RUNNER' : e.eliteAffix === 'molten' ? 'MOLTEN' : e.eliteAffix === 'frost_warded' ? 'FROST' : 'STORM';
      const col = e.isEmberRunner ? '#ffe27a' : e.eliteAffix === 'molten' ? '#ff9c2a' : e.eliteAffix === 'frost_warded' ? '#8ad8ff' : '#ffe27a';
      ctx.font = `800 ${Math.round(9 * dpr)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      const tw = ctx.measureText(tag).width + 8 * dpr;
      const th = 13 * dpr;
      ctx.fillStyle = 'rgba(18, 14, 23, 0.88)';
      ctx.fillRect(ex - tw / 2, ey - th / 2, tw, th);
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(1, dpr);
      ctx.strokeRect(ex - tw / 2, ey - th / 2, tw, th);
      ctx.fillStyle = col;
      ctx.fillText(tag, ex, ey + 0.5 * dpr);
    }

    // C. Width-Aware Vertically De-Stacked High-DPI Floating Combat Numbers (lifted cleanly above HP bars + Boss/Toast safe-zone protection!)
    ctx.textAlign = 'center';
    const hasTopBossHud = st.pvpActive || st.story.siegeActive || st.enemies.some((e) => e.isBoss && e.hp > 0 && dist(e.x, e.y, st.cameraX, st.cameraY) < 18);
    const centerTopSafe = (hasTopBossHud && st.hasActiveToast ? 160 : hasTopBossHud || st.hasActiveToast ? 96 : 52) * dpr;
    const placedTexts: Array<{ x: number; y: number; w: number }> = [];
    // Reserve the active in-world interact pill rectangle so floating pings/combat callouts NEVER stamp over '[E] Oakhaven Hearthfire'!
    if (st.interactPillScreen) {
      placedTexts.push({ x: st.interactPillScreen.x * dpr, y: (st.interactPillScreen.y - 34) * dpr, w: 265 * dpr });
      placedTexts.push({ x: st.interactPillScreen.x * dpr, y: (st.interactPillScreen.y - 18) * dpr, w: 265 * dpr });
      placedTexts.push({ x: st.interactPillScreen.x * dpr, y: (st.interactPillScreen.y - 2) * dpr, w: 265 * dpr });
    }
    // Prioritize big reaction/parry callouts first so damage numbers gracefully step aside around them!
    const orderedTexts = [...st.texts].sort((a, b) => (b.scale > 1.05 ? 1 : 0) - (a.scale > 1.05 ? 1 : 0));
    for (const ft of orderedTexts) {
      const p = worldToIso(ft.x, ft.y);
      let sx = toScreenX(p.x + ox);
      const lift = ft.scale > 1.05 ? 56 : 44;
      const rawSy = toScreenY(p.y + oy - lift - (1 - ft.life / ft.maxLife) * 14);
      // Reject off-screen floating combat texts BEFORE clamping so distant burn ticks NEVER leak onto viewport borders!
      if (sx < -60 * dpr || sx > cw + 60 * dpr || rawSy < -12 * dpr || rawSy > ch + 12 * dpr) continue;
      let sy = rawSy;
      ctx.font = `800 ${Math.round(14 * ft.scale * dpr)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      const tw = ctx.measureText(ft.text).width;
      const inCenterHudBand = Math.abs(sx - cw * 0.5) < 280 * dpr;
      const inTopLeftHudBand = sx - tw * 0.5 < topLeftHudW + 8 * dpr;
      const inTopRightHudBand = sx + tw * 0.5 > hudFrameR - topRightHudW - 8 * dpr;
      let minY = inCenterHudBand ? centerTopSafe : 52 * dpr;
      if (inTopLeftHudBand) minY = Math.max(minY, topLeftHudH + 14 * dpr);
      if (inTopRightHudBand) minY = Math.max(minY, topRightHudH + 14 * dpr);
      if (sy < minY) sy = minY;
      // Guarantee floating callouts/pings (like '★ GROUP UP!') lift cleanly ABOVE the DOM '[E]' interact pill with generous daylight!
      if (st.interactPillScreen) {
        const px = st.interactPillScreen.x * dpr;
        const py = st.interactPillScreen.y * dpr;
        if (Math.abs(sx - px) < (tw + 280 * dpr) * 0.5 && sy > py - 68 * dpr && sy < py + 16 * dpr) {
          const aboveY = py - 72 * dpr;
          sy = aboveY >= minY ? aboveY : py + 20 * dpr;
        }
      }
      // Prefer lateral separation first & cap vertical drift to ±28*dpr so combat numbers NEVER drift up onto peaceful NPCs!
      const origSx = sx;
      const origSy = sy;
      const stepDir = sy <= minY + 26 * dpr ? 1 : -1;
      let tries = 0;
      let collided = false;
      while (tries < 7) {
        const hit = placedTexts.find(
          (prev) => Math.abs(sx - prev.x) < (tw + prev.w) * 0.5 + 12 * dpr && Math.abs(sy - prev.y) < 22 * dpr
        );
        if (!hit) {
          collided = false;
          break;
        }
        collided = true;
        if (tries < 4) {
          const ring = Math.ceil((tries + 1) / 2);
          const sign = tries % 2 === 0 ? 1 : -1;
          sx = origSx + sign * ring * 44 * dpr;
        } else {
          sx = origSx;
          sy = clamp(hit.y + stepDir * 24 * dpr, Math.max(minY, origSy - 28 * dpr), origSy + 28 * dpr);
        }
        tries++;
      }
      // Drop excess low-priority numbers if still crowded rather than stamping over major callouts!
      if (collided && ft.scale <= 1.0) continue;
      placedTexts.push({ x: sx, y: sy, w: tw });
      if (sx < -80 || sx > cw + 80 || sy < minY - 4 || sy > ch - 44 * dpr) continue;
      ctx.globalAlpha = clamp((ft.life / ft.maxLife) / 0.3, 0, 1);
      ctx.strokeStyle = '#0d0912';
      ctx.lineWidth = 3.6 * dpr;
      ctx.lineJoin = 'round';
      ctx.strokeText(ft.text, sx, sy);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, sx, sy);
    }

    ctx.restore();
  }
}

function tileSpriteName(kind: TileKind, variant: number, f3: number): string {
  const m = Math.abs(variant) % 10;
  const organicV = m < 5 ? 0 : m < 7 ? 1 : m < 9 ? 2 : 3;
  switch (kind) {
    case 'grass':
      return `tile_grass_${organicV}`;
    case 'autumn':
      return `tile_autumn_${organicV}`;
    case 'road':
      return `tile_road_${organicV}`;
    case 'cobble':
      return `tile_cobble_${Math.abs(variant) % 4}`;
    case 'soil_dry':
      return 'tile_soil_dry';
    case 'soil_wet':
      return 'tile_soil_wet';
    case 'water':
      return `tile_water_${f3}`;
    case 'mire':
      return `tile_mire_${f3}`;
    case 'mud':
      return `tile_mud_${organicV}`;
    case 'crag':
      return `tile_crag_${variant % 4}`;
    case 'barrow':
      return `tile_barrow_${variant % 4}`;
    case 'basalt':
      return `tile_basalt_${variant % 4}`;
    case 'magma':
      return `tile_magma_${(f3 + Math.abs(variant)) % 3}`;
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
  if (p.state === 'heavy_windup') return 'atk0';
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
